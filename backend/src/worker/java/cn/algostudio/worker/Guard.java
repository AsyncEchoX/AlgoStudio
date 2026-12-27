package cn.algostudio.worker;

/**
 * Additional Java 21 defence in depth for this local, single-threaded teaching environment.
 * The default SecurityManager permits threads in the caller's group. Require an explicit grant
 * instead, so a program cannot simply exhaust native threads outside the Java heap.
 */
@SuppressWarnings("removal")
public final class Guard extends SecurityManager {
    @Override public void checkAccess(ThreadGroup group) {
        checkPermission(new RuntimePermission("modifyThreadGroup"));
    }

    @Override public void checkAccess(Thread thread) {
        checkPermission(new RuntimePermission("modifyThread"));
    }
}
