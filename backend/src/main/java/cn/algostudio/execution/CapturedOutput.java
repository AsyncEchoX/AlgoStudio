package cn.algostudio.execution;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;

/** Drain both pipes concurrently, even when the debugger has suspended the child's main thread. */
final class CapturedOutput {
    private static final String NOTICE = """
            WARNING: A command line option has enabled the Security Manager
            WARNING: The Security Manager is deprecated and will be removed in a future release
            """;
    private final ByteArrayOutputStream bytes = new ByteArrayOutputStream();
    private String text = "";

    void read(InputStream source, RunGuard guard) throws IOException {
        byte[] buffer = new byte[4096];
        try (source) {
            for (int n; (n = source.read(buffer)) != -1;) {
                int allowed = guard.consume(n);
                synchronized (this) {
                    bytes.write(buffer, 0, allowed);
                    text = null;
                }
                if (guard.reason() != null) break;
            }
        } catch (IOException failure) {
            // destroyForcibly closes process pipes on Windows.
            if (guard.reason() == null) throw failure;
        }
    }

    synchronized String text() {
        if (text == null) text = bytes.toString(StandardCharsets.UTF_8);
        return text;
    }

    String errorText() {
        String output = text().replace("\r\n", "\n");
        return output.startsWith(NOTICE) ? output.substring(NOTICE.length()) : output;
    }
}
