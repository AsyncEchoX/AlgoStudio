package cn.algostudio.worker;

import cn.algostudio.protocol.Wire;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;

public final class Worker {
    private Worker() {}

    public static void main(String[] args) {
        try {
            if (args[0].equals("compile")) {
                var result = new SourceCompiler().compile(args[1].equals("leetcode"));
                Wire.write(Path.of("compiled.bin"), result);
            } else {
                execute();
            }
        } catch (OutOfMemoryError error) {
            System.err.println("已超过子进程的内存限制");
            System.exit(73);
        } catch (Throwable ex) {
            Throwable cause = ex instanceof InvocationTargetException wrapper ? wrapper.getTargetException() : ex;
            if (cause instanceof OutOfMemoryError) {
                System.err.println("已超过子进程的内存限制");
                System.exit(73);
            }
            if (cause instanceof SecurityException) {
                System.err.println("本地练习已拦截敏感操作，程序只可使用标准输入输出和计算功能。");
            }
            cause.printStackTrace(System.err);
            System.exit(1);
        }
    }

    @SuppressWarnings("removal")
    private static void execute() throws Exception {
        if (!(System.getSecurityManager() instanceof Guard)) {
            throw new SecurityException("缺少子进程权限限制");
        }
        Map<?, ?> input = (Map<?, ?>) Wire.read(Path.of("request.bin"));
        URL classes = Path.of("classes").toUri().toURL();
        // Platform parent makes the worker implementation invisible to the user's classes.
        try (var loader = new URLClassLoader(new URL[]{classes}, ClassLoader.getPlatformClassLoader())) {
            Class<?> type = Class.forName((String) input.get("entry"), false, loader);
            Object result = null;
            if ("acm".equals(input.get("mode"))) {
                Method main;
                try {
                    main = type.getDeclaredMethod("main", String[].class);
                } catch (NoSuchMethodException absent) {
                    throw new IllegalArgumentException("ACM 模式需要 static void main(String[] args) 入口");
                }
                if (!Modifier.isStatic(main.getModifiers()) || main.getReturnType() != void.class) {
                    throw new IllegalArgumentException("main 必须声明为 static void");
                }
                main.setAccessible(true);
                main.invoke(null, (Object) new String[0]);
            } else {
                result = solve(type, input);
            }
            Wire.write(Path.of("result.bin"), result);
        }
    }

    private static Object solve(Class<?> type, Map<?, ?> input) throws ReflectiveOperationException {
        String method = (String) input.get("method");
        List<?> names = method.isBlank() ? (List<?>) input.get("methods") : List.of(method);
        List<?> arguments = (List<?>) input.get("args");
        String failure = "找不到与参数匹配的解题方法，请核对方法名和参数数量";
        for (Object name : names) {
            for (var candidate : type.getDeclaredMethods()) {
                if (!candidate.getName().equals(name) || candidate.isSynthetic()
                        || candidate.getParameterCount() != arguments.size()) continue;
                var adapter = new LeetValues();
                Object[] converted = new Object[arguments.size()];
                try {
                    for (int i = 0; i < converted.length; i++) {
                        converted[i] = adapter.convert(arguments.get(i), candidate.getGenericParameterTypes()[i]);
                    }
                } catch (IllegalArgumentException incompatible) {
                    failure = candidate.getName() + " 参数错误：" + incompatible.getMessage();
                    continue;
                }
                Object target = null;
                if (!Modifier.isStatic(candidate.getModifiers())) {
                    var constructor = type.getDeclaredConstructor();
                    constructor.setAccessible(true);
                    target = constructor.newInstance();
                }
                candidate.setAccessible(true);
                Object raw = candidate.invoke(target, converted);
                if (candidate.getReturnType() == void.class && converted.length > 0) {
                    return adapter.normalize(converted[0], candidate.getParameterTypes()[0]);
                }
                return adapter.normalize(raw, candidate.getReturnType());
            }
        }
        throw new IllegalArgumentException(failure);
    }
}
