package cn.algostudio.worker;

import com.sun.source.tree.ClassTree;
import com.sun.source.tree.CompilationUnitTree;
import com.sun.source.tree.MethodTree;
import com.sun.source.tree.Tree;
import com.sun.source.util.JavacTask;
import com.sun.source.util.Trees;
import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import javax.lang.model.SourceVersion;
import javax.lang.model.element.Modifier;
import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.SimpleJavaFileObject;
import javax.tools.ToolProvider;

/** Use the compiler's syntax tree for entry discovery. No source-pattern interpretation. */
final class SourceCompiler {
    private static final List<String> OPTIONS = List.of(
            "-proc:none", "-g:lines,vars,source", "-encoding", "UTF-8", "-parameters", "-Xmaxerrs", "24",
            "-classpath", "classes", "-sourcepath", "classes", "-d", "classes");
    private static final String IMPORTS = "import java.util.*;import java.io.*;import java.math.*;"
            + "import java.util.stream.*;import java.util.function.*;";
    private static final Map<String, String> NODES = Map.of(
            "ListNode", """
                    class ListNode {
                        public int val;
                        public ListNode next;
                        public ListNode() {}
                        public ListNode(int val) { this.val = val; }
                        public ListNode(int val, ListNode next) { this.val = val; this.next = next; }
                    }
                    """,
            "TreeNode", """
                    class TreeNode {
                        public int val;
                        public TreeNode left, right;
                        public TreeNode() {}
                        public TreeNode(int val) { this.val = val; }
                        public TreeNode(int val, TreeNode left, TreeNode right) {
                            this.val = val; this.left = left; this.right = right;
                        }
                    }
                    """,
            "Node", """
                    class Node {
                        public int val;
                        public Node next, random, left, right;
                        public java.util.List<Node> neighbors = new java.util.ArrayList<>(), children = new java.util.ArrayList<>();
                        public Node() {}
                        public Node(int val) { this.val = val; }
                        public Node(int val, java.util.List<Node> neighbors) { this.val = val; this.neighbors = neighbors; }
                        public Node(int val, Node left, Node right, Node next) {
                            this.val = val; this.left = left; this.right = right; this.next = next;
                        }
                    }
                    """);

    private final JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();

    Map<String, Object> compile(boolean solution) throws IOException {
        if (compiler == null) throw new IllegalStateException("运行环境缺少 jdk.compiler 模块");
        String source = Files.readString(Path.of("source.txt"), StandardCharsets.UTF_8);
        Files.createDirectories(Path.of("classes"));
        Structure original = parse(source);
        int insertion = 0;
        String added = "";
        if (solution) {
            insertion = Math.min(original.afterImports, source.length());
            boolean wrap = original.types.isEmpty();
            // No newlines are inserted before the program: JDI and javac see the editor's line numbers.
            added = IMPORTS + (wrap ? "class Solution {" : "");
            source = source.substring(0, insertion) + added + source.substring(insertion) + (wrap ? "\n}" : "");
        }
        Structure unit = solution ? parse(source) : original;
        List<String> names = unit.types.stream().map(c -> c.getSimpleName().toString()).toList();
        String preferred = solution ? "Solution" : "Main";
        ClassTree entry = unit.types.stream().filter(c -> c.getSimpleName().contentEquals(preferred))
                .findFirst().orElseGet(() -> unit.types.stream()
                        .filter(c -> methods(c).stream().anyMatch(m -> !solution && m.equals("main")))
                        .findFirst().orElse(unit.types.isEmpty() ? null : unit.types.getFirst()));
        String file = unit.types.stream().filter(c -> c.getModifiers().getFlags().contains(Modifier.PUBLIC))
                .map(c -> c.getSimpleName().toString()).findFirst()
                .orElse(entry == null ? preferred : entry.getSimpleName().toString());
        var sources = new ArrayList<JavaFileObject>();
        sources.add(new Source(SourceVersion.isIdentifier(file) ? file : preferred, source));
        if (solution) {
            String prefix = unit.packageName.isEmpty() ? "" : "package " + unit.packageName + ";";
            NODES.forEach((name, text) -> {
                if (!names.contains(name)) sources.add(new Source(name, prefix + text));
            });
        }

        var errors = new DiagnosticCollector<JavaFileObject>();
        boolean success;
        try (var manager = compiler.getStandardFileManager(errors, Locale.SIMPLIFIED_CHINESE, StandardCharsets.UTF_8)) {
            success = compiler.getTask(null, manager, errors, OPTIONS, null, sources).call();
        }
        var diagnostics = new ArrayList<Map<String, Object>>();
        for (var item : errors.getDiagnostics()) {
            if (item.getKind() != Diagnostic.Kind.ERROR) continue;
            long line = Math.max(1, item.getLineNumber());
            long column = Math.max(1, item.getColumnNumber());
            long pos = item.getPosition();
            if (pos >= insertion + added.length() && pos - column < insertion) {
                column = Math.max(1, column - added.length());
            }
            diagnostics.add(Map.of("line", line, "column", column,
                    "message", item.getMessage(Locale.SIMPLIFIED_CHINESE)));
        }
        if (success && entry == null) {
            diagnostics.add(Map.of("line", 1, "column", 1, "message", "找不到可执行的 Java 类"));
            success = false;
        }
        String prefix = unit.packageName.isEmpty() ? "" : unit.packageName + ".";
        return Map.of(
                "ok", success, "diagnostics", diagnostics,
                "entry", entry == null ? "" : prefix + entry.getSimpleName(),
                "methods", entry == null ? List.of() : methods(entry),
                "classes", names.stream().map(n -> prefix + n).toList(),
                "implicitConstructors", unit.implicitConstructors);
    }

    private List<String> methods(ClassTree type) {
        return type.getMembers().stream().filter(MethodTree.class::isInstance).map(MethodTree.class::cast)
                .filter(method -> method.getReturnType() != null)
                .sorted(Comparator.comparing(method -> !method.getModifiers().getFlags().contains(Modifier.PUBLIC)))
                .map(m -> m.getName().toString()).distinct().toList();
    }

    private Structure parse(String source) throws IOException {
        var sink = new DiagnosticCollector<JavaFileObject>();
        try (var files = compiler.getStandardFileManager(sink, Locale.SIMPLIFIED_CHINESE, StandardCharsets.UTF_8)) {
            var task = (JavacTask) compiler.getTask(null, files, sink, OPTIONS, null, List.of(new Source("Input", source)));
            CompilationUnitTree unit = task.parse().iterator().next();
            var positions = Trees.instance(task).getSourcePositions();
            List<ClassTree> classes = unit.getTypeDecls().stream().filter(ClassTree.class::isInstance)
                    .map(ClassTree.class::cast).filter(c -> SourceVersion.isIdentifier(c.getSimpleName()))
                    // javac 21 models a method fragment as an implicit class named after the source
                    // file. Its synthetic header has no end position and starts inside its first member.
                    .filter(c -> !(c.getSimpleName().contentEquals("Input") && positions.getEndPosition(unit, c) < 0
                            && !c.getMembers().isEmpty() && positions.getStartPosition(unit, c.getMembers().getFirst())
                                    <= positions.getStartPosition(unit, c)))
                    .toList();
            Tree last = unit.getImports().isEmpty() ? unit.getPackage() : unit.getImports().getLast();
            long offset = last == null ? 0 : Trees.instance(task).getSourcePositions().getEndPosition(unit, last);
            String packageName = unit.getPackageName() == null ? "" : unit.getPackageName().toString();
            var implicit = new LinkedHashMap<String, Integer>();
            for (var cls : classes) {
                if (cls.getMembers().stream().anyMatch(m -> m instanceof MethodTree method
                        && method.getReturnType() == null)) continue;
                long pos = positions.getStartPosition(unit, cls);
                if (pos < 0) continue;
                String name = (packageName.isEmpty() ? "" : packageName + ".") + cls.getSimpleName();
                implicit.put(name, (int) unit.getLineMap().getLineNumber(pos));
            }
            return new Structure(classes, packageName, (int) Math.max(0, offset), implicit);
        }
    }

    private record Structure(List<ClassTree> types, String packageName, int afterImports,
                             Map<String, Integer> implicitConstructors) {}

    private static final class Source extends SimpleJavaFileObject {
        private final String text;

        Source(String file, String text) {
            super(URI.create("string:///" + file + ".java"), Kind.SOURCE);
            this.text = text;
        }

        @Override public CharSequence getCharContent(boolean ignoreEncodingErrors) {
            return text;
        }
    }
}
