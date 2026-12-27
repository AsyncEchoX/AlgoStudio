package cn.algostudio;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class LimitTest extends ApiTestSupport {
    private JsonNode run(String statement, boolean trace) throws Exception {
        var command = Map.of("mode", "acm", "debug", trace, "source",
                "public class Main {\n public static void main(String[] args) throws Exception {\n"
                        + statement + "\n }\n}");
        return success(authorized("run").POST(body(command)));
    }

    @Test void blocksFilesProcessesSocketsThreadsAndSessionEnvironment() throws Exception {
        var response = run("""
                int denied = 0;
                try { System.getenv("ALGO_TOKEN"); } catch (SecurityException e) { denied++; }
                try { java.nio.file.Files.readString(java.nio.file.Path.of("request.bin")); }
                catch (SecurityException e) { denied++; }
                try { java.nio.file.Files.writeString(java.nio.file.Path.of("test.txt"), "data"); }
                catch (SecurityException e) { denied++; }
                try { new ProcessBuilder("algostudio-not-a-real-command").start(); }
                catch (SecurityException e) { denied++; }
                try (var socket = new java.net.ServerSocket(0)) { }
                catch (SecurityException e) { denied++; }
                try { new Thread(() -> { }).start(); } catch (SecurityException e) { denied++; }
                System.out.print(denied);
                """, false);
        assertEquals("ok", response.get("status").asText(), response::toString);
        assertEquals("6", response.get("stdout").asText());
    }

    @Test void capsOutputEvenWhenStdoutAndStderrAreMixed() throws Exception {
        var response = run("System.err.print(\"x\".repeat(32000)); System.out.print(\"y\".repeat(65000));", false);
        assertEquals("limit", response.get("status").asText());
        assertTrue(response.get("stdout").asText().length() + response.get("stderr").asText().length() <= 65600);
        assertTrue(response.get("truncated").asBoolean());
    }

    @Test void childHeapIsLimited() throws Exception {
        var response = run("System.out.println(new byte[120_000_000].length);", false);
        assertEquals("limit", response.get("status").asText(), response::toString);
        assertTrue(response.get("stderr").asText().contains("内存"));
    }

    @Test void runawayProgramIsStoppedAndNextRunSucceeds() throws Exception {
        var response = run("for (;;) { }", false);
        assertEquals("timeout", response.get("status").asText(), response::toString);
        assertTrue(response.get("durationMs").asLong() < 25000);
        assertEquals("安全", run("System.out.print(\"安全\");", false).get("stdout").asText());
    }

    @Test void traceCapDetachesJdiAndFinishesProgram() throws Exception {
        var response = run("""
                int count = 0;
                for (int i = 0; i < 1500; i++) {
                    count++;
                }
                System.out.print(count);
                """, true);
        assertEquals("ok", response.get("status").asText(), () -> response.get("stderr").asText());
        assertEquals("1500", response.get("stdout").asText());
        assertTrue(response.get("truncated").asBoolean());
        assertEquals(1200, response.get("steps").size());
    }
}
