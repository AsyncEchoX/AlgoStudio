package cn.algostudio.execution;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.sun.jdi.*;
import com.sun.jdi.connect.Connector;
import com.sun.jdi.connect.IllegalConnectorArgumentsException;
import com.sun.jdi.connect.ListeningConnector;
import com.sun.jdi.event.*;
import com.sun.jdi.request.EventRequest;
import java.io.IOException;
import java.util.*;

/**
 * The child connects back to a temporary IPv4 loopback listener. The listener disappears as soon
 * as it accepts the JVM. Source-line breakpoints are bound to every executable location in the
 * user's compilation unit, including nested types, rather than stepping into the JDK or the harness.
 */
final class JdiSession implements AutoCloseable {
    private static final int MAX_STEPS = 1200;
    private static final int MAX_HISTORY_BYTES = 6 << 20;
    private static final int MAX_LOCATIONS = 8192;
    private final ListeningConnector connector;
    private final Map<String, Connector.Argument> options;
    private final Set<String> classes;
    private final Map<?, ?> implicitConstructors;
    private final Set<ReferenceType> prepared = new HashSet<>();
    private final RunGuard guard;
    private final Set<Integer> breakpoints;
    private final CapturedOutput stdout;
    private final List<Lab.Step> steps;
    private final ObjectMapper json;
    private final String address;
    private final Map<ReferenceType, Map<String, Field>> layouts = new HashMap<>();
    private boolean listening;
    private boolean truncated;
    private int bytes;
    private int locations;
    private Lab.Action motion = Lab.Action.INTO;
    private int lastDepth;

    JdiSession(List<String> topLevelClasses, Map<?, ?> implicitConstructors, RunGuard guard, List<Integer> breakpoints,
               CapturedOutput stdout, List<Lab.Step> steps, ObjectMapper json) throws IOException {
        this.guard = guard;
        this.implicitConstructors = implicitConstructors;
        this.classes = new HashSet<>(topLevelClasses);
        this.breakpoints = new HashSet<>(breakpoints);
        this.stdout = stdout;
        this.steps = steps;
        this.json = json;
        connector = Bootstrap.virtualMachineManager().listeningConnectors().stream()
                .filter(c -> c.transport().name().equals("dt_socket")).findFirst()
                .orElseThrow(() -> new IOException("缺少 JDI SocketListen 连接器"));
        options = connector.defaultArguments();
        options.get("localAddress").setValue("127.0.0.1");
        options.get("port").setValue("0");
        options.get("timeout").setValue("7000");
        try {
            address = connector.startListening(options);
            listening = true;
        } catch (IllegalConnectorArgumentsException ex) {
            throw new IOException(ex);
        }
    }

    String argument() {
        return "-agentlib:jdwp=transport=dt_socket,server=n,suspend=y,address=" + address;
    }

    boolean truncated() {
        return truncated;
    }

    @Override public void close() throws IOException {
        if (!listening) return;
        listening = false;
        try {
            connector.stopListening(options);
        } catch (IllegalConnectorArgumentsException ex) {
            throw new IOException(ex);
        }
    }

    void collect() throws IOException, InterruptedException {
        VirtualMachine vm;
        try {
            vm = connector.accept(options);
        } catch (IllegalConnectorArgumentsException ex) {
            throw new IOException(ex);
        } finally {
            close();
        }
        try {
            for (String name : classes) {
                var request = vm.eventRequestManager().createClassPrepareRequest();
                request.addClassFilter(name + "*");
                request.setSuspendPolicy(EventRequest.SUSPEND_ALL);
                request.enable();
            }
            while (guard.reason() == null && !truncated) {
                var batch = vm.eventQueue().remove();
                for (var event : batch) {
                    switch (event) {
                        case ClassPrepareEvent prepare -> bind(vm, prepare.referenceType());
                        case BreakpointEvent point -> inspect(point);
                        case VMDeathEvent ignored -> { return; }
                        case VMDisconnectEvent ignored -> { return; }
                        default -> { /* VMStartEvent is resumed with its event set. */ }
                    }
                    if (truncated || guard.reason() != null) break;
                }
                batch.resume();
            }
        } catch (VMDisconnectedException ignored) {
            // Normal at process termination or when the watchdog kills a child.
        } catch (IncompatibleThreadStateException ex) {
            throw new IOException("无法读取已暂停程序的调试信息", ex);
        } finally {
            try {
                vm.dispose(); // Reaching a history limit detaches JDI and lets the bounded child finish.
            } catch (VMDisconnectedException ignored) {
                // VM already gone.
            }
        }
    }

    private boolean userType(String name) {
        if (classes.contains(name)) return true;
        for (int i = name.indexOf('$'); i >= 0; i = name.indexOf('$', i + 1)) {
            if (classes.contains(name.substring(0, i))) return true;
        }
        return false;
    }

    private void bind(VirtualMachine vm, ReferenceType type) {
        if (!userType(type.name()) || !prepared.add(type)) return;
        List<Location> lines;
        try {
            lines = type.allLineLocations();
        } catch (AbsentInformationException generatedClass) {
            // JVM-generated lambda proxy classes have the user's prefix but no source lines.
            return;
        }
        for (var line : lines) {
            if (line.lineNumber() < 1 || line.method().isBridge()) continue;
            if (line.method().isConstructor() && Objects.equals(
                    implicitConstructors.get(type.name()), line.lineNumber())) continue;
            if (++locations > MAX_LOCATIONS) {
                truncated = true;
                return;
            }
            var request = vm.eventRequestManager().createBreakpointRequest(line);
            request.setSuspendPolicy(EventRequest.SUSPEND_ALL);
            request.enable();
        }
    }

    private void inspect(BreakpointEvent event)
            throws IncompatibleThreadStateException, IOException, InterruptedException {
        int line = event.location().lineNumber();
        boolean breakpoint = guard.control == null ? breakpoints.contains(line) : guard.control.breakpoint(line);
        int depth = event.thread().frameCount();
        if (!breakpoint && (motion == Lab.Action.CONTINUE || motion == Lab.Action.OUT && depth >= lastDepth
                || motion == Lab.Action.OVER && depth > lastDepth)) return;
        if (steps.size() >= MAX_STEPS) {
            truncated = true;
            return;
        }

        var reader = new HeapReader(layouts);
        var frames = new ArrayList<Lab.Frame>();
        for (StackFrame frame : event.thread().frames(0, Math.min(depth, 48))) {
            var at = frame.location();
            if (userType(at.declaringType().name())) frames.add(reader.frame(frame));
        }
        var step = new Lab.Step(line, event.location().method().name(), frames, reader.heap(), breakpoint, stdout.text());
        bytes += json.writeValueAsBytes(step).length;
        if (bytes > MAX_HISTORY_BYTES) {
            truncated = true;
            return;
        }
        steps.add(step);
        if (guard.control != null) {
            lastDepth = depth;
            motion = guard.pause(step);
            if (motion == Lab.Action.STOP) guard.abort(RunGuard.Reason.CANCELLED);
        }
    }
}
