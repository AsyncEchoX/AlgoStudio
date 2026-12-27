package cn.algostudio.execution;

import com.sun.jdi.*;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.*;

/**
 * Side-effect-free JDI inspection. Never calls toString(), collection iterators or other user
 * methods. Breadth-first expansion and identity references preserve aliases and cycles without
 * copying an entire heap on every line.
 */
final class HeapReader {
    private static final int MAX_OBJECTS = 64;
    private static final int MAX_ITEMS = 128;
    private static final int MAX_FIELDS = 32;
    private static final int MAX_TEXT = 512;
    private final Map<ReferenceType, Map<String, Field>> layouts;
    private final Deque<ObjectReference> pending = new ArrayDeque<>();
    private final Map<String, Lab.HeapObject> heap = new LinkedHashMap<>();
    private int cells = 512;

    HeapReader(Map<ReferenceType, Map<String, Field>> layouts) {
        this.layouts = layouts;
    }

    Lab.Frame frame(StackFrame frame) {
        var location = frame.location();
        var owner = location.declaringType();
        var locals = new LinkedHashMap<String, Object>();
        try {
            var visible = frame.visibleVariables();
            var selected = visible.subList(0, Math.min(visible.size(), MAX_FIELDS));
            var values = frame.getValues(selected);
            for (var variable : selected) locals.put(variable.name(), value(values.get(variable)));
            if (visible.size() > selected.size()) locals.put("…", "局部变量较多，已截断");
        } catch (AbsentInformationException ignored) {
            // Synthetic methods can have a valid line table but no local-variable table.
        }
        var self = frame.thisObject();
        if (self != null) locals.put("this", value(self));
        var statics = fields(owner).values().stream().filter(Field::isStatic)
                .filter(field -> !field.isSynthetic()).limit(12).toList();
        if (!statics.isEmpty()) {
            owner.getValues(statics).forEach((field, raw) -> locals.putIfAbsent(field.name(), value(raw)));
        }
        return new Lab.Frame(location.lineNumber(), location.method().name(), owner.name(), locals);
    }

    Map<String, Lab.HeapObject> heap() {
        while (!pending.isEmpty() && cells > 0) {
            var object = pending.removeFirst();
            String id = id(object);
            try {
                heap.put(id, inspect(object));
            } catch (ObjectCollectedException | ClassNotPreparedException ignored) {
                // Leave the bounded placeholder. Other captured roots remain useful.
            }
        }
        return heap;
    }

    private static String id(ObjectReference reference) {
        return Long.toString(reference.uniqueID());
    }

    private Object value(Value raw) {
        if (--cells < 0) return "…";
        return switch (raw) {
            case null -> null;
            case BooleanValue b -> b.value();
            case CharValue c -> String.valueOf(c.value());
            case ByteValue b -> b.value();
            case ShortValue s -> s.value();
            case IntegerValue n -> n.value();
            case LongValue n -> n.value();
            case FloatValue n -> Float.isFinite(n.value()) ? n.value() : n.toString();
            case DoubleValue n -> Double.isFinite(n.value()) ? n.value() : n.toString();
            case StringReference s -> string(s);
            case ObjectReference object -> {
                String name = object.referenceType().name();
                switch (name) {
                    case "java.lang.Byte", "java.lang.Short", "java.lang.Integer", "java.lang.Long",
                         "java.lang.Float", "java.lang.Double", "java.lang.Boolean", "java.lang.Character" -> {
                        yield value(get(object, "value"));
                    }
                    case "java.lang.StringBuilder", "java.lang.StringBuffer" -> {
                        yield string(object);
                    }
                    default -> {
                        String key = id(object);
                        if (!heap.containsKey(key)) {
                            if (heap.size() >= MAX_OBJECTS) yield "…";
                            heap.put(key, new Lab.HeapObject(name, "object", null, null, null, null, true));
                            pending.addLast(object);
                        }
                        yield new Lab.Reference(key);
                    }
                }
            }
            default -> "…";
        };
    }

    private String string(ObjectReference object) {
        // Reading StringReference.value() on a giant string can allocate more than the server heap.
        if (!(get(object, "value") instanceof ArrayReference data)) return "…";
        int stride = number(object, "coder") == 0 ? 1 : 2;
        int length = object instanceof StringReference ? data.length() / stride : number(object, "count");
        if (object instanceof StringReference text && length <= MAX_TEXT) return text.value();
        int bytes = Math.min(data.length(), Math.min(length, MAX_TEXT) * stride);
        byte[] result = new byte[bytes];
        var values = data.getValues(0, bytes);
        for (int i = 0; i < bytes; i++) result[i] = ((ByteValue) values.get(i)).value();
        var charset = stride == 1 ? StandardCharsets.ISO_8859_1 : ByteOrder.nativeOrder() == ByteOrder.LITTLE_ENDIAN
                ? StandardCharsets.UTF_16LE : StandardCharsets.UTF_16BE;
        return new String(result, charset) + (length > MAX_TEXT ? "…" : "");
    }

    private Map<String, Field> fields(ReferenceType type) {
        return layouts.computeIfAbsent(type, key -> {
            var layout = new LinkedHashMap<String, Field>();
            for (Field field : key.allFields()) layout.putIfAbsent(field.name(), field);
            return layout;
        });
    }

    private Value get(ObjectReference object, String name) {
        if (object == null) return null;
        var field = fields(object.referenceType()).get(name);
        return field == null ? null : object.getValue(field);
    }

    private int number(ObjectReference object, String field) {
        return get(object, field) instanceof PrimitiveValue n ? n.intValue() : 0;
    }

    private ObjectReference object(ObjectReference owner, String field) {
        return get(owner, field) instanceof ObjectReference ref ? ref : null;
    }

    private Lab.HeapObject inspect(ObjectReference ref) {
        String name = ref.referenceType().name();
        if (ref instanceof ArrayReference array) return sequence(name, "array", array, 0, array.length());
        return switch (name) {
            case "java.util.ArrayList" -> sequence(name, "list", get(ref, "elementData"), 0, number(ref, "size"));
            case "java.util.Vector", "java.util.Stack" ->
                    sequence(name, "list", get(ref, "elementData"), 0, number(ref, "elementCount"));
            case "java.util.Arrays$ArrayList" -> sequence(name, "list", get(ref, "a"), 0, -1);
            case "java.util.ImmutableCollections$ListN" -> sequence(name, "list", get(ref, "elements"), 0, -1);
            case "java.util.ImmutableCollections$List12", "java.util.ImmutableCollections$Set12" -> pair(name, ref);
            case "java.util.PriorityQueue" -> sequence(name, "list", get(ref, "queue"), 0, number(ref, "size"));
            case "java.util.ArrayDeque" -> {
                var array = get(ref, "elements");
                int head = number(ref, "head");
                int count = number(ref, "tail") - head;
                if (count < 0 && array instanceof ArrayReference data) count += data.length();
                yield sequence(name, "list", array, head, count);
            }
            case "java.util.LinkedList" -> linkedList(name, ref);
            case "java.util.HashMap", "java.util.LinkedHashMap", "java.util.TreeMap",
                 "java.util.ImmutableCollections$MapN", "java.util.ImmutableCollections$Map1" -> map(name, ref, false);
            case "java.util.HashSet", "java.util.LinkedHashSet" -> map(name, object(ref, "map"), true);
            case "java.util.TreeSet" -> map(name, object(ref, "m"), true);
            default -> ordinary(name, ref);
        };
    }

    private Lab.HeapObject ordinary(String name, ObjectReference ref) {
        var visible = fields(ref.referenceType()).values().stream().filter(field -> !field.isStatic())
                .filter(field -> !field.isSynthetic()).toList();
        var selected = visible.subList(0, Math.min(MAX_FIELDS, visible.size()));
        var properties = new LinkedHashMap<String, Object>();
        var raw = ref.getValues(selected);
        for (var field : selected) properties.put(field.name(), value(raw.get(field)));
        return new Lab.HeapObject(name, "object", visible.size(), null, null, properties,
                selected.size() < visible.size() || cells <= 0);
    }

    private Lab.HeapObject sequence(String name, String kind, Value raw, int start, int size) {
        var items = new ArrayList<>();
        if (raw instanceof ArrayReference array && start >= 0 && start <= array.length()) {
            if (size < 0) size = array.length();
            int count = Math.min(Math.min(MAX_ITEMS, Math.max(cells, 0)), Math.min(size, array.length()));
            int first = Math.min(count, array.length() - start);
            if (first > 0) for (var item : array.getValues(start, first)) items.add(value(item));
            if (count > first) for (var item : array.getValues(0, count - first)) items.add(value(item));
        }
        return new Lab.HeapObject(name, kind, size, items, null, null, items.size() != size || cells <= 0);
    }

    private Lab.HeapObject pair(String name, ObjectReference ref) {
        var items = new ArrayList<>();
        items.add(value(get(ref, "e0")));
        Value second = get(ref, "e1");
        if (second != null && !second.type().name().equals("java.lang.Object")) items.add(value(second));
        return new Lab.HeapObject(name, "list", items.size(), items, null, null, false);
    }

    private Lab.HeapObject linkedList(String name, ObjectReference ref) {
        int size = number(ref, "size");
        var items = new ArrayList<>();
        for (var node = object(ref, "first"); node != null && items.size() < MAX_ITEMS && cells > 0;
             node = object(node, "next")) items.add(value(get(node, "item")));
        return new Lab.HeapObject(name, "list", size, items, null, null, items.size() != size);
    }

    private Lab.HeapObject map(String name, ObjectReference ref, boolean set) {
        int size = number(ref, "size");
        var pairs = new ArrayList<Lab.Entry>();
        String impl = ref == null ? "" : ref.referenceType().name();
        switch (impl) {
            case "java.util.ImmutableCollections$Map1" -> {
                size = 1;
                pairs.add(new Lab.Entry(value(get(ref, "k0")), value(get(ref, "v0"))));
            }
            case "java.util.LinkedHashMap" -> {
                for (var node = object(ref, "head"); node != null && pairs.size() < MAX_ITEMS && cells > 0;
                     node = object(node, "after")) pairs.add(pairOf(node, set));
            }
            case "java.util.TreeMap" -> {
                var stack = new ArrayDeque<ObjectReference>();
                var current = object(ref, "root");
                while ((current != null || !stack.isEmpty()) && pairs.size() < MAX_ITEMS && cells > 0) {
                    while (current != null && stack.size() < MAX_ITEMS) {
                        stack.push(current);
                        current = object(current, "left");
                    }
                    current = stack.pop();
                    pairs.add(pairOf(current, set));
                    current = object(current, "right");
                }
            }
            default -> {
                if (get(ref, "table") instanceof ArrayReference table) {
                    var buckets = table.getValues(0, Math.min(1024, table.length()));
                    boolean flat = impl.equals("java.util.ImmutableCollections$MapN");
                    for (int i = 0; i < buckets.size() && pairs.size() < MAX_ITEMS && cells > 0; i += flat ? 2 : 1) {
                        if (!(buckets.get(i) instanceof ObjectReference first)) continue;
                        if (flat) {
                            pairs.add(new Lab.Entry(value(first), value(buckets.get(i + 1))));
                        } else {
                            for (var node = first; node != null && pairs.size() < MAX_ITEMS && cells > 0;
                                 node = object(node, "next")) pairs.add(pairOf(node, set));
                        }
                    }
                }
            }
        }
        boolean truncated = pairs.size() != size || cells <= 0;
        return set ? new Lab.HeapObject(name, "list", size, pairs.stream().map(Lab.Entry::key).toList(), null, null, truncated)
                : new Lab.HeapObject(name, "map", size, null, pairs, null, truncated);
    }

    private Lab.Entry pairOf(ObjectReference entry, boolean set) {
        return new Lab.Entry(value(get(entry, "key")), set ? null : value(get(entry, "value")));
    }
}
