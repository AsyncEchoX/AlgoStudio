package cn.algostudio.execution;

import java.io.IOException;
import java.time.Duration;
import java.util.concurrent.*;

import static java.util.concurrent.TimeUnit.NANOSECONDS;

/** One active child per desktop. No polling thread: deadlines fire even if JDI is blocked. */
final class RunGuard {
    static final Duration COMPILE = Duration.ofSeconds(15);
    static final Duration EXECUTE = Duration.ofSeconds(5);
    static final Duration DEBUG = Duration.ofSeconds(25);
    static final Duration IDLE = Duration.ofMinutes(2);

    enum Reason {
        TIMEOUT("timeout", "已达到时间上限，子进程已停止"),
        OUTPUT("limit", "输出超过 64 KiB，子进程已停止"),
        CANCELLED("cancelled", "已停止执行");

        final String status;
        final String text;
        Reason(String status, String text) {
            this.status = status;
            this.text = text;
        }
    }

    private final ScheduledExecutorService watchdog;
    final Lab.DebugControl control;
    private volatile Reason reason;
    private Process child;
    private ScheduledFuture<?> deadline;
    private long generation;
    private long due;
    private long remaining;
    private int outputBytes;

    RunGuard(ScheduledExecutorService watchdog, Lab.DebugControl control) {
        this.watchdog = watchdog;
        this.control = control;
    }

    synchronized Process launch(ProcessBuilder command, Duration budget) throws IOException {
        if (reason != null) throw new IOException(reason.text);
        child = command.start();
        arm(budget.toNanos());
        return child;
    }

    synchronized void finish() {
        ++generation;
        if (deadline != null) deadline.cancel(false);
        kill();
        child = null;
    }

    private void kill() {
        if (child == null || !child.isAlive()) return;
        child.descendants().forEach(ProcessHandle::destroyForcibly);
        child.destroyForcibly();
    }

    synchronized void abort(Reason why) {
        if (reason != null) return;
        reason = why;
        kill();
        if (control != null) control.stop();
    }

    Reason reason() {
        return reason;
    }

    synchronized int consume(int bytes) {
        int allowed = Math.min(65536 - outputBytes, bytes);
        outputBytes += allowed;
        if (allowed < bytes) abort(Reason.OUTPUT);
        return allowed;
    }

    Lab.Action pause(Lab.Step step) throws IOException, InterruptedException {
        synchronized (this) {
            if (reason != null) return Lab.Action.STOP;
            remaining = Math.max(0, due - System.nanoTime());
            arm(IDLE.toNanos());
        }
        try {
            return control.pause(step);
        } finally {
            synchronized (this) {
                if (reason == null) arm(remaining);
            }
        }
    }

    private void arm(long nanos) {
        if (deadline != null) deadline.cancel(false);
        long id = ++generation;
        due = System.nanoTime() + nanos;
        deadline = watchdog.schedule(() -> {
            synchronized (RunGuard.this) {
                if (generation == id) abort(Reason.TIMEOUT);
            }
        }, nanos, NANOSECONDS);
    }
}
