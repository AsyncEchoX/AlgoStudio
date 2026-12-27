package cn.algostudio.execution;

import com.fasterxml.jackson.annotation.JsonInclude;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;

/** Public wire format shared by REST recording and interactive WebSocket debugging. */
public final class Lab {
    private Lab() {}

    public record Request(String source, String mode, String stdin, List<Object> args, String method,
                          boolean debug, List<Integer> breakpoints) {
        public Request {
            if (stdin == null) stdin = "";
            if (args == null) args = List.of();
            if (method == null) method = "";
            if (breakpoints == null) breakpoints = List.of();
        }

        void validate() {
            if (!"acm".equals(mode) && !"leetcode".equals(mode)) throw new IllegalArgumentException("请选择 Java 运行模式");
            if (source == null || source.isBlank()) throw new IllegalArgumentException("请输入 Java 源码");
            if (source.getBytes(StandardCharsets.UTF_8).length > 131072
                    || stdin.getBytes(StandardCharsets.UTF_8).length > 131072) {
                throw new IllegalArgumentException("源码和标准输入各自最多为 128 KiB");
            }
            if (method.length() > 256 || args.size() > 255 || !validLines(breakpoints)) {
                throw new IllegalArgumentException("方法名、参数或断点无效");
            }
        }

        public static boolean validLines(List<Integer> lines) {
            return lines != null && lines.size() <= 1024 && lines.stream()
                    .allMatch(line -> line != null && line > 0 && line <= 131072);
        }
    }

    public record Diagnostic(int line, int column, String message) {}
    public record Frame(int line, String method, String owner, Map<String, Object> locals) {}
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record HeapObject(String type, String kind, Integer size, List<Object> items,
                             List<Entry> entries, Map<String, Object> fields, boolean truncated) {}
    public record Entry(Object key, Object value) {}
    public record Reference(String ref) {}
    public record Step(int line, String method, List<Frame> frames, Map<String, HeapObject> heap,
                       boolean breakpoint, String stdout) {}

    public record Response(boolean ok, String status, String stdout, String stderr, Object result,
                           List<Diagnostic> diagnostics, List<Step> steps, boolean truncated, long durationMs) {
        public static Response failure(String message) {
            return new Response(false, "error", "", message, null, List.of(), List.of(), false, 0);
        }
    }

    public enum Action { INTO, OVER, OUT, CONTINUE, STOP }

    /** Memory and time budgets are also enforced while a debugger is connected. */
    public interface DebugControl {
        boolean breakpoint(int line);
        Action pause(Step step) throws IOException, InterruptedException;
        void stop();
    }
}
