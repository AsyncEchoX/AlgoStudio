package cn.algostudio.protocol;

import java.io.BufferedInputStream;
import java.io.BufferedOutputStream;
import java.io.DataInputStream;
import java.io.DataOutputStream;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Small, bounded interchange between the server and isolated child. Never deserialize Java objects
 * from the worker, and keep program output completely separate from protocol messages.
 */
public final class Wire {
    public static final int MAX_BYTES = 1 << 20;
    private static final int MAX_ITEMS = 65_536;
    private static final int MAX_DEPTH = 48;
    private int remaining = MAX_ITEMS;

    private Wire() {}

    public static void write(Path path, Object value) throws IOException {
        try (var out = new DataOutputStream(new BufferedOutputStream(Files.newOutputStream(path)))) {
            new Wire().writeValue(out, value, 0);
        }
    }

    public static Object read(Path path) throws IOException {
        if (Files.size(path) > MAX_BYTES) throw invalid();
        try (var in = new DataInputStream(new BufferedInputStream(Files.newInputStream(path)))) {
            var result = new Wire().readValue(in, 0);
            if (in.read() != -1) throw invalid();
            return result;
        }
    }

    private void writeValue(DataOutputStream out, Object value, int depth) throws IOException {
        if (--remaining < 0 || depth > MAX_DEPTH) throw invalid();
        switch (value) {
            case null -> out.writeByte('n');
            case Boolean b -> out.writeByte(b ? 't' : 'f');
            case Integer i -> { out.writeByte('i'); out.writeInt(i); }
            case Long l -> { out.writeByte('l'); out.writeLong(l); }
            case Float f -> { out.writeByte('d'); out.writeDouble(f); }
            case Double d -> { out.writeByte('d'); out.writeDouble(d); }
            case Number n -> { out.writeByte('b'); text(out, n.toString()); }
            case String s -> { out.writeByte('s'); text(out, s); }
            case List<?> list -> {
                out.writeByte('[');
                out.writeInt(list.size());
                for (var entry : list) writeValue(out, entry, depth + 1);
            }
            case Map<?, ?> map -> {
                out.writeByte('{');
                out.writeInt(map.size());
                for (var entry : map.entrySet()) {
                    text(out, (String) entry.getKey());
                    writeValue(out, entry.getValue(), depth + 1);
                }
            }
            default -> throw invalid();
        }
        if (out.size() > MAX_BYTES) throw invalid();
    }

    private Object readValue(DataInputStream in, int depth) throws IOException {
        if (--remaining < 0 || depth > MAX_DEPTH) throw invalid();
        return switch (in.readUnsignedByte()) {
            case 'n' -> null;
            case 't' -> true;
            case 'f' -> false;
            case 'i' -> in.readInt();
            case 'l' -> in.readLong();
            case 'd' -> in.readDouble();
            case 'b' -> new BigDecimal(text(in));
            case 's' -> text(in);
            case '[' -> {
                int count = count(in);
                var list = new ArrayList<>();
                for (int i = 0; i < count; ++i) list.add(readValue(in, depth + 1));
                yield list;
            }
            case '{' -> {
                int count = count(in);
                var map = new LinkedHashMap<String, Object>();
                for (int i = 0; i < count; ++i) map.put(text(in), readValue(in, depth + 1));
                yield map;
            }
            default -> throw invalid();
        };
    }

    private int count(DataInputStream in) throws IOException {
        int count = in.readInt();
        if (count < 0 || count > remaining) throw invalid();
        return count;
    }

    private static void text(DataOutputStream out, String text) throws IOException {
        if (text.length() > MAX_BYTES) throw invalid();
        byte[] bytes = text.getBytes(StandardCharsets.UTF_8);
        if (bytes.length > MAX_BYTES) throw invalid();
        out.writeInt(bytes.length);
        out.write(bytes);
    }

    private static String text(DataInputStream in) throws IOException {
        int length = in.readInt();
        if (length < 0 || length > MAX_BYTES || length > in.available()) throw invalid();
        byte[] bytes = new byte[length];
        in.readFully(bytes);
        return new String(bytes, StandardCharsets.UTF_8);
    }

    private static IOException invalid() {
        return new IOException("输入或返回值超出限制，或数据结构无效");
    }
}
