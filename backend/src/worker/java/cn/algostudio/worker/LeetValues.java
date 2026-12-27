package cn.algostudio.worker;

import java.lang.reflect.Array;
import java.lang.reflect.Field;
import java.lang.reflect.Modifier;
import java.lang.reflect.ParameterizedType;
import java.lang.reflect.Type;
import java.lang.reflect.WildcardType;
import java.math.BigDecimal;
import java.math.BigInteger;
import java.util.*;

/** Explicit conversion between JSON-shaped values and LeetCode's strongly typed Java signatures. */
final class LeetValues {
    private static final int MAX = 32_768;
    private final Map<Integer, Object> treeValues = new HashMap<>();
    private final Set<Object> path = Collections.newSetFromMap(new IdentityHashMap<>());
    private int remaining = MAX;

    Object convert(Object value, Type target) throws ReflectiveOperationException {
        if (target instanceof WildcardType w) return convert(value, w.getUpperBounds()[0]);
        if (target instanceof ParameterizedType parameterized) {
            if (value == null) return null;
            Class<?> raw = (Class<?>) parameterized.getRawType();
            Type[] parameters = parameterized.getActualTypeArguments();
            if (Collection.class.isAssignableFrom(raw)) {
                var collection = collection(raw);
                for (Object item : array(value)) collection.add(convert(item, parameters[0]));
                return collection;
            }
            if (Map.class.isAssignableFrom(raw) && value instanceof Map<?, ?> map) {
                var result = map(raw);
                for (var entry : map.entrySet()) {
                    Object key = entry.getKey();
                    if (parameters[0] instanceof Class<?> k && Number.class.isAssignableFrom(k)) {
                        key = new BigDecimal(key.toString());
                    }
                    result.put(convert(key, parameters[0]), convert(entry.getValue(), parameters[1]));
                }
                return result;
            }
            return convert(value, raw);
        }
        if (!(target instanceof Class<?> type)) throw bad("暂不支持此泛型参数 " + target.getTypeName());
        if (value == null) {
            if (type.isPrimitive()) throw bad(type.getName() + " 不能接收 null");
            return null;
        }
        if (type.isInstance(value)) return value;
        if (type == char[].class && value instanceof String text) return text.toCharArray();
        if (type.isArray()) {
            List<?> values = array(value);
            Object out = Array.newInstance(type.getComponentType(), values.size());
            for (int i = 0; i < values.size(); i++) Array.set(out, i, convert(values.get(i), type.getComponentType()));
            return out;
        }
        if (type.getSimpleName().equals("ListNode")) return linked(value, type);
        if (type.getSimpleName().equals("TreeNode")) return tree(value, type);
        if (type.getSimpleName().equals("Node")) return randomLinks(array(value), type);
        if (type == String.class && value instanceof Character ch) return ch.toString();
        if ((type == boolean.class || type == Boolean.class) && value instanceof Boolean b) return b;
        if ((type == char.class || type == Character.class) && value instanceof String s && s.length() == 1) {
            return s.charAt(0);
        }
        if (value instanceof Number number) {
            var n = new BigDecimal(number.toString());
            try {
                if (type == int.class || type == Integer.class) return n.intValueExact();
                if (type == long.class || type == Long.class) return n.longValueExact();
                if (type == short.class || type == Short.class) return n.shortValueExact();
                if (type == byte.class || type == Byte.class) return n.byteValueExact();
                if (type == float.class || type == Float.class) return n.floatValue();
                if (type == double.class || type == Double.class) return n.doubleValue();
                if (type == BigInteger.class) return n.toBigIntegerExact();
                if (type == BigDecimal.class) return n;
            } catch (ArithmeticException ex) {
                throw bad("数值超出 " + type.getSimpleName() + " 范围，或不是整数");
            }
        }
        if (Collection.class.isAssignableFrom(type)) {
            var collection = collection(type);
            collection.addAll(array(value));
            return collection;
        }
        if (Map.class.isAssignableFrom(type) && value instanceof Map<?, ?> input) {
            var result = map(type);
            result.putAll(input);
            return result;
        }
        throw bad("参数不符合类型 " + type.getTypeName());
    }

    private Collection<Object> collection(Class<?> type) {
        if (type.isAssignableFrom(ArrayList.class)) return new ArrayList<>();
        if (type.isAssignableFrom(LinkedHashSet.class)) return new LinkedHashSet<>();
        if (type.isAssignableFrom(TreeSet.class)) return new TreeSet<>();
        if (type.isAssignableFrom(ArrayDeque.class)) return new ArrayDeque<>();
        if (type.isAssignableFrom(LinkedList.class)) return new LinkedList<>();
        if (type.isAssignableFrom(PriorityQueue.class)) return new PriorityQueue<>();
        if (type.isAssignableFrom(Stack.class)) return new Stack<>();
        throw bad("暂不支持的集合类型 " + type.getTypeName());
    }

    private Map<Object, Object> map(Class<?> type) {
        if (type.isAssignableFrom(LinkedHashMap.class)) return new LinkedHashMap<>();
        if (type.isAssignableFrom(TreeMap.class)) return new TreeMap<>();
        throw bad("暂不支持的映射类型 " + type.getTypeName());
    }

    private Object linked(Object value, Class<?> type) throws ReflectiveOperationException {
        int cycle = -1;
        if (value instanceof Map<?, ?> details) {
            if (details.containsKey("pos")) cycle = (int) convert(details.get("pos"), int.class);
            value = details.get("values");
        }
        List<?> numbers = array(value);
        if (cycle < -1 || cycle >= numbers.size()) throw bad("链表环入口下标越界");
        var next = field(type, "next");
        Object first = null, tail = null, loopStart = null;
        for (int i = 0; i < numbers.size(); i++) {
            Object element = node(type, numbers.get(i));
            if (tail == null) first = element;
            else next.set(tail, element);
            if (cycle == i) loopStart = element;
            tail = element;
        }
        if (tail != null && loopStart != null) next.set(tail, loopStart);
        return first;
    }

    private Object tree(Object value, Class<?> type) throws ReflectiveOperationException {
        if (value instanceof Number) {
            // A later TreeNode argument (such as p or q in LCA) can refer to an existing node by value.
            Object existing = treeValues.get(convert(value, int.class));
            if (existing == null || !type.isInstance(existing)) throw bad("在前一个层序树中找不到该节点值");
            return existing;
        }
        List<?> nodes = array(value);
        if (nodes.isEmpty() || (nodes.size() == 1 && nodes.getFirst() == null)) return null;
        var queue = new ArrayDeque<>();
        var sides = List.of(field(type, "left"), field(type, "right"));
        Object root = treeNode(type, nodes.getFirst());
        queue.add(root);
        for (int i = 1; i < nodes.size();) {
            if (queue.isEmpty()) throw bad("层序树中存在没有父节点的值");
            Object parent = queue.remove();
            for (var side : sides) {
                if (i == nodes.size()) break;
                Object v = nodes.get(i++);
                if (v == null) continue;
                Object child = treeNode(type, v);
                side.set(parent, child);
                queue.add(child);
            }
        }
        return root;
    }

    private Object treeNode(Class<?> type, Object value) throws ReflectiveOperationException {
        int key = (int) convert(value, int.class);
        Object instance = node(type, key);
        treeValues.putIfAbsent(key, instance);
        return instance;
    }

    private Object randomLinks(List<?> values, Class<?> type) throws ReflectiveOperationException {
        var next = field(type, "next");
        var random = field(type, "random");
        var nodes = new ArrayList<>();
        for (var pair : values) {
            var entry = array(pair);
            if (entry.size() != 2) throw bad("随机链表节点需要 [值, 随机下标或 null]");
            nodes.add(node(type, entry.get(0)));
        }
        for (int i = 0; i < nodes.size(); i++) {
            if (i + 1 < nodes.size()) next.set(nodes.get(i), nodes.get(i + 1));
            Object index = array(values.get(i)).get(1);
            if (index == null) continue;
            int pos = (int) convert(index, int.class);
            if (pos < 0 || pos >= nodes.size()) throw bad("随机指针下标越界");
            random.set(nodes.get(i), nodes.get(pos));
        }
        return nodes.isEmpty() ? null : nodes.getFirst();
    }

    private Object node(Class<?> type, Object v) throws ReflectiveOperationException {
        int value = (int) convert(v, int.class);
        try {
            var constructor = type.getDeclaredConstructor(int.class);
            constructor.setAccessible(true);
            return constructor.newInstance(value);
        } catch (NoSuchMethodException absent) {
            var constructor = type.getDeclaredConstructor();
            constructor.setAccessible(true);
            Object node = constructor.newInstance();
            field(type, "val").set(node, value);
            return node;
        }
    }

    Object normalize(Object value, Class<?> type) throws ReflectiveOperationException {
        if (--remaining < 0 || path.size() >= 40) throw bad("返回值过大或嵌套过深");
        if (value == null) {
            return switch (type.getSimpleName()) {
                case "TreeNode", "ListNode", "Node" -> List.of();
                default -> null;
            };
        }
        if (value instanceof String || value instanceof Boolean || value instanceof Number) return value;
        if (value instanceof Character c) return c.toString();
        if (!path.add(value)) throw bad("返回值含有循环引用");
        Class<?> actual = value.getClass();
        try {
            if (actual.getSimpleName().equals("ListNode")) return exportList(value, false);
            if (actual.getSimpleName().equals("Node")) return exportList(value, true);
            if (actual.getSimpleName().equals("TreeNode")) return exportTree(value);
            if (actual.isArray()) {
                var array = new ArrayList<>();
                for (int i = 0; i < Array.getLength(value); i++) {
                    array.add(normalize(Array.get(value, i), actual.getComponentType()));
                }
                return array;
            }
            if (value instanceof Iterable<?> iterable) {
                var list = new ArrayList<>();
                for (Object entry : iterable) list.add(normalize(entry, Object.class));
                return list;
            }
            var map = new LinkedHashMap<String, Object>();
            if (value instanceof Map<?, ?> entries) {
                for (var entry : entries.entrySet()) {
                    map.put(String.valueOf(entry.getKey()), normalize(entry.getValue(), Object.class));
                }
                return map;
            }
            if (actual.getClassLoader() != null && actual.getClassLoader() != ClassLoader.getPlatformClassLoader()) {
                for (Field field : actual.getDeclaredFields()) {
                    if (field.isSynthetic() || Modifier.isStatic(field.getModifiers())) continue;
                    field.setAccessible(true);
                    map.put(field.getName(), normalize(field.get(value), field.getType()));
                }
                return map;
            }
            throw bad("无法转为 JSON 的返回类型 " + actual.getTypeName());
        } finally {
            path.remove(value);
        }
    }

    private Object exportList(Object first, boolean randomLinks) throws ReflectiveOperationException {
        var type = first.getClass();
        var val = field(type, "val");
        var next = field(type, "next");
        var index = new IdentityHashMap<Object, Integer>();
        var ordered = new ArrayList<>();
        Object item = first;
        while (item != null && !index.containsKey(item)) {
            if (--remaining < 0) throw bad("返回的链表过长");
            index.put(item, index.size());
            ordered.add(item);
            item = next.get(item);
        }
        var values = new ArrayList<>();
        var random = randomLinks ? field(type, "random") : null;
        for (var node : ordered) {
            Object number = val.get(node);
            if (random == null) values.add(number);
            else values.add(Arrays.asList(number, index.get(random.get(node))));
        }
        return item == null ? values : Map.of("values", values, "pos", index.get(item));
    }

    private Object exportTree(Object root) throws ReflectiveOperationException {
        var type = root.getClass();
        var val = field(type, "val");
        var left = field(type, "left");
        var right = field(type, "right");
        var values = new ArrayList<>();
        var queue = new ArrayList<>();
        var seen = Collections.newSetFromMap(new IdentityHashMap<>());
        queue.add(root);
        for (int i = 0; i < queue.size(); i++) {
            var node = queue.get(i);
            if (node == null) {
                values.add(null);
                continue;
            }
            if (--remaining < 0) throw bad("返回的树过大");
            if (!seen.add(node)) throw bad("返回值并非一棵树，发现重复引用");
            values.add(val.get(node));
            queue.add(left.get(node));
            queue.add(right.get(node));
        }
        while (!values.isEmpty() && values.getLast() == null) values.removeLast();
        return values;
    }

    private static List<?> array(Object input) {
        if (input instanceof List<?> list) return list;
        throw bad("需要 JSON 数组");
    }

    private static Field field(Class<?> type, String name) throws NoSuchFieldException {
        var field = type.getDeclaredField(name);
        field.setAccessible(true);
        return field;
    }

    private static IllegalArgumentException bad(String message) {
        return new IllegalArgumentException(message);
    }
}
