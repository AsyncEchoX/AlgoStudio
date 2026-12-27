package cn.algostudio.execution;

import cn.algostudio.protocol.Wire;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.annotation.PreDestroy;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicReference;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Service;

/**
 * Neither javac nor student bytecode runs inside Spring. The compiler and the program each receive
 * a fresh, bounded JVM. Only JSON-shaped data crosses the child-process boundary.
 */
@Service
public final class ExecutionService {
    private static final Logger LOG = LoggerFactory.getLogger(ExecutionService.class);
    private static final boolean WINDOWS = System.getProperty("os.name").startsWith("Windows");
    private static final String JAVA = Path.of(System.getProperty("java.home"), "bin", WINDOWS ? "java.exe" : "java")
            .toAbsolutePath().toString();
    private final ObjectMapper mapper;
    private final ScheduledThreadPoolExecutor watchdog = new ScheduledThreadPoolExecutor(1,
            Thread.ofPlatform().name("lab-deadline-", 0).daemon().factory());
    private final ExecutorService pumps = Executors.newFixedThreadPool(2,
            Thread.ofPlatform().name("lab-pipe-", 0).daemon().factory());
    private final AtomicReference<RunGuard> current = new AtomicReference<>();
    private volatile boolean closing;

    public ExecutionService(ObjectMapper mapper) {
        this.mapper = mapper;
        watchdog.setRemoveOnCancelPolicy(true);
    }

    public Lab.Response run(Lab.Request request, Lab.DebugControl control) {
        try {
            request.validate();
        } catch (IllegalArgumentException ex) {
            return Lab.Response.failure(ex.getMessage());
        }
        var guard = new RunGuard(watchdog, control);
        if (!current.compareAndSet(null, guard)) return Lab.Response.failure("已有程序在运行，请先停止它");
        Path directory = null;
        try {
            if (closing) return Lab.Response.failure("服务正在退出");
            directory = Files.createTempDirectory("algostudio-lab-");
            return new Job(request, directory, guard).execute();
        } catch (IOException ex) {
            return Lab.Response.failure("无法创建临时运行目录，请检查文件权限和剩余空间");
        } finally {
            guard.finish();
            if (directory != null) clean(directory);
            current.compareAndSet(guard, null);
        }
    }

    public void cancel(Lab.DebugControl owner) {
        var active = current.get();
        if (active != null && (owner == null || owner == active.control)) {
            active.abort(RunGuard.Reason.CANCELLED);
        }
    }

    @PreDestroy public void close() {
        closing = true;
        cancel(null);
        pumps.shutdownNow();
        watchdog.shutdownNow();
    }

    private static void clean(Path directory) {
        try (var files = Files.walk(directory)) {
            for (Path path : files.sorted(Comparator.reverseOrder()).toList()) Files.deleteIfExists(path);
        } catch (IOException ex) {
            LOG.warn("无法清理临时运行目录 {}", directory);
        }
    }

    private final class Job {
        private final Lab.Request request;
        private final Path directory;
        private final RunGuard guard;
        private final CapturedOutput stdout = new CapturedOutput();
        private final CapturedOutput stderr = new CapturedOutput();
        private final long started = System.nanoTime();
        private final List<Lab.Diagnostic> diagnostics = new ArrayList<>();
        private final List<Lab.Step> steps = new ArrayList<>();
        private boolean truncated;
        private Object result;

        Job(Lab.Request request, Path directory, RunGuard guard) {
            this.request = request;
            this.directory = directory;
            this.guard = guard;
        }

        Lab.Response execute() {
            try {
                Path jar = directory.resolve("worker.jar");
                try (var in = new ClassPathResource("worker.jar").getInputStream()) {
                    Files.copy(in, jar);
                }
                Files.writeString(directory.resolve("source.txt"), request.source());
                Files.writeString(directory.resolve("stdin.txt"), request.stdin());
                Files.writeString(directory.resolve("guard.policy"), """
                        grant codeBase "%s" { permission java.security.AllPermission; };
                        grant { permission java.util.PropertyPermission "*", "read"; };
                        """.formatted(jar.toUri().toASCIIString()));
                var compile = base(true);
                compile.addAll(List.of("-jar", "worker.jar", "compile", request.mode()));
                int compilerExit = process(compile, true, null);
                if (compilerExit != 0 || guard.reason() != null) {
                    return finish("compile_error", "编译子进程异常结束");
                }
                var metadata = (Map<?, ?>) Wire.read(directory.resolve("compiled.bin"));
                for (Object item : (List<?>) metadata.get("diagnostics")) {
                    diagnostics.add(mapper.convertValue(item, Lab.Diagnostic.class));
                }
                if (!Boolean.TRUE.equals(metadata.get("ok"))) return finish("compile_error", "");
                try {
                    Wire.write(directory.resolve("request.bin"), Map.of(
                            "args", request.args(), "mode", request.mode(), "method", request.method(),
                            "entry", metadata.get("entry"), "methods", metadata.get("methods")));
                } catch (IOException badInput) {
                    return finish("error", "参数过大或嵌套过深");
                }
                List<String> classes = ((List<?>) metadata.get("classes")).stream().map(String.class::cast).toList();
                boolean debug = request.debug() || guard.control != null;
                try (var debugger = debug ? new JdiSession(classes, (Map<?, ?>) metadata.get("implicitConstructors"),
                        guard, request.breakpoints(), stdout, steps, mapper) : null) {
                    var command = base(false);
                    if (debugger != null) command.add(debugger.argument());
                    command.addAll(List.of("-Djava.security.manager=cn.algostudio.worker.Guard",
                            "-Djava.security.policy==guard.policy", "-jar", "worker.jar", "run"));
                    int code = process(command, false, debugger);
                    if (debugger != null) truncated = debugger.truncated();
                    if (code == 73) return finish("limit", "达到内存限制");
                    if (code != 0 || guard.reason() != null) {
                        return finish("runtime_error", stderr.errorText().isBlank() ? "程序异常结束" : "");
                    }
                }
                result = Wire.read(directory.resolve("result.bin"));
                return finish("ok", "");
            } catch (InterruptedException ex) {
                Thread.currentThread().interrupt();
                guard.abort(RunGuard.Reason.CANCELLED);
                return finish("cancelled", "");
            } catch (Exception ex) {
                if (guard.reason() == null) LOG.warn("运行服务异常：{}", ex.getClass().getSimpleName());
                return finish("error", "运行服务异常，请检查 Java 21 编译及调试组件");
            }
        }

        private List<String> base(boolean compiler) {
            return new ArrayList<>(List.of(
                    JAVA, "-Xms8m", compiler ? "-Xmx128m" : "-Xmx64m", "-Xss512k", "-XX:+UseSerialGC",
                    "-XX:ActiveProcessorCount=2", "-XX:TieredStopAtLevel=1", "-XX:MaxDirectMemorySize=16m",
                    "-XX:MaxMetaspaceSize=96m", "-XX:ReservedCodeCacheSize=32m", "-XX:-UsePerfData",
                    "-XX:+DisableAttachMechanism", "-Dfile.encoding=UTF-8", "-Dstdout.encoding=UTF-8",
                    "-Dstderr.encoding=UTF-8", "-Duser.language=zh", "-Duser.country=CN",
                    "-Djava.io.tmpdir=" + directory, "-Duser.home=" + directory, "-Djava.awt.headless=true"));
        }

        private int process(List<String> command, boolean compiler, JdiSession debugger)
                throws IOException, InterruptedException, ExecutionException, TimeoutException {
            var builder = new ProcessBuilder(command).directory(directory.toFile())
                    .redirectInput(directory.resolve("stdin.txt").toFile());
            // Do not leak ALGO_TOKEN, deployment credentials or JVM injection flags to either child.
            var env = builder.environment();
            env.clear();
            if (WINDOWS) {
                for (String key : List.of("SystemRoot", "WINDIR")) {
                    if (System.getenv(key) != null) env.put(key, System.getenv(key));
                }
                env.put("TEMP", directory.toString());
                env.put("TMP", directory.toString());
            } else {
                env.put("LANG", "C.UTF-8");
                env.put("TMPDIR", directory.toString());
            }
            var duration = compiler ? RunGuard.COMPILE : debugger == null ? RunGuard.EXECUTE : RunGuard.DEBUG;
            Process child = guard.launch(builder, duration);
            try {
                Future<?> output = pumps.submit(() -> { stdout.read(child.getInputStream(), guard); return null; });
                Future<?> errors = pumps.submit(() -> { stderr.read(child.getErrorStream(), guard); return null; });
                if (debugger != null) debugger.collect();
                int code = child.waitFor();
                output.get(3, TimeUnit.SECONDS);
                errors.get(3, TimeUnit.SECONDS);
                return code;
            } finally {
                guard.finish();
                if (child.isAlive()) child.waitFor(2, TimeUnit.SECONDS);
            }
        }

        private Lab.Response finish(String status, String message) {
            RunGuard.Reason stop = guard.reason();
            if (stop != null) {
                status = stop.status;
                message = stop.text;
                truncated |= stop == RunGuard.Reason.OUTPUT;
            }
            String err = stderr.errorText();
            if (!message.isBlank()) err = err.isBlank() ? message : err.stripTrailing() + "\n" + message;
            return new Lab.Response("ok".equals(status), status, stdout.text(), err, result, diagnostics, steps,
                    truncated, TimeUnit.NANOSECONDS.toMillis(System.nanoTime() - started));
        }
    }
}
