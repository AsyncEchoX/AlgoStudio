package cn.algostudio;

import com.fasterxml.jackson.databind.JsonNode;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class RunApiTest extends ApiTestSupport {
    private JsonNode run(Map<String, ?> request) throws Exception {
        return success(authorized("run").POST(body(request)));
    }

    private JsonNode solve(String code, String jsonArgs, boolean debug) throws Exception {
        return run(Map.of("mode", "leetcode", "source", code, "args", json.readTree(jsonArgs), "debug", debug));
    }

    private static JsonNode object(JsonNode step, String name) {
        String id = step.at("/frames/0/locals/" + name + "/ref").textValue();
        assertNotNull(id, name + " 必须可解引用");
        return step.path("heap").path(id);
    }

    @Test void acmReadsRealStdinAndTracksOutput() throws Exception {
        var response = run(Map.of("mode", "acm", "debug", true, "stdin", "17 25\n", "source", """
                import java.io.*;
                import java.util.*;
                public class Sum {
                    public static void main(String[] args) throws Exception {
                        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
                        StringTokenizer st = new StringTokenizer(br.readLine());
                        int a = Integer.parseInt(st.nextToken());
                        int b = Integer.parseInt(st.nextToken());
                        PrintWriter out = new PrintWriter(System.out);
                        out.print("和为 " + (a+b));
                        out.flush();
                    }
                }
                """));
        assertTrue(response.path("ok").asBoolean(), response::toString);
        assertEquals("和为 42", response.path("stdout").asText());
        assertEquals("", response.path("stderr").asText());
        assertEquals(5, response.at("/steps/0/line").intValue());
        var last = response.path("steps").get(response.path("steps").size() - 1);
        assertEquals(17, last.at("/frames/0/locals/a").intValue());
        assertEquals(25, last.at("/frames/0/locals/b").intValue());
        assertEquals("Sum", last.at("/frames/0/owner").asText());
    }

    @Test void recursiveFramesHaveCallerLocalsAndBreakpointFlags() throws Exception {
        var response = run(Map.of("mode", "leetcode", "args", List.of(5), "debug", true,
                "breakpoints", List.of(4), "source", """
                class Solution {
                    public int f(int n) {
                        if (n <= 1) return 1;
                        int sub = f(n - 1);
                        return n * sub;
                    }
                }
                """));
        assertEquals("ok", response.path("status").asText(), response::toString);
        assertEquals(120, response.path("result").intValue());
        assertEquals(3, response.at("/steps/0/line").intValue(), "不应高亮编译器生成的隐式构造器");
        int depth = 0, stops = 0;
        for (var step : response.get("steps")) {
            depth = Math.max(depth, step.get("frames").size());
            if (step.path("breakpoint").asBoolean()) {
                assertEquals(4, step.get("line").intValue());
                stops++;
            }
        }
        assertEquals(5, depth);
        assertEquals(4, stops);
    }

    @Test void referenceAliasesMutableArraysAndCollectionsAreReal() throws Exception {
        var response = solve("""
                class Solution {
                    public int[] edit(int[] a) {
                        int[] alias = a;
                        var map = new LinkedHashMap<String, Integer>();
                        var queue = new ArrayDeque<Integer>();
                        var stack = new Stack<Integer>();
                        var text = new StringBuilder("你好");
                        List<String> notes = List.of("初始", "结束");
                        map.put("原数", a[0]);
                        queue.addLast(a[0]);
                        queue.addFirst(20);
                        stack.push(a[1]);
                        alias[0] += 7;
                        return a;
                    }
                }
                """, "[[3,4]]", true);
        assertEquals("ok", response.path("status").asText(), response::toString);
        assertEquals(json.readTree("[10,4]"), response.get("result"));
        var first = response.at("/steps/0");
        var last = response.get("steps").get(response.get("steps").size() - 1);
        assertEquals(json.readTree("[3,4]"), object(first, "a").get("items"));
        assertEquals(json.readTree("[10,4]"), object(last, "a").get("items"));
        assertEquals(first.at("/frames/0/locals/a"), last.at("/frames/0/locals/alias"));
        assertEquals("你好", last.at("/frames/0/locals/text").asText());
        assertEquals("原数", object(last, "map").at("/entries/0/key").asText());
        assertEquals(3, object(last, "map").at("/entries/0/value").intValue());
        assertEquals(json.readTree("[20,3]"), object(last, "queue").get("items"));
        assertEquals(json.readTree("[4]"), object(last, "stack").get("items"));
        assertEquals("结束", object(last, "notes").at("/items/1").asText());
    }

    @Test void explicitMethodAndNoTraceWhenDebugDisabled() throws Exception {
        var response = run(Map.of("mode", "leetcode", "method", "second", "args", List.of(5),
                "source", "class Solution { public int first(int x){return x;} public int second(int x){return x*x;} }"));
        assertEquals(25, response.path("result").intValue(), response::toString);
        assertTrue(response.path("steps").isEmpty());
    }

    @Test void methodFragmentsAndGenericArguments() throws Exception {
        var response = solve("""
                import java.util.List;
                public int total(List<List<Integer>> rows, Map<String, Integer> weights){
                    int total = 0;
                    for (var row : rows) total += row.stream().mapToInt(Integer::intValue).sum();
                    return total * weights.get("k");
                }
                """, "[[[1,2],[3,4]],{\"k\":5}]", true);
        assertEquals(50, response.path("result").intValue(), response::toString);
        assertEquals(3, response.at("/steps/0/line").intValue());
    }

    @Test void listsAndEmptyLists() throws Exception {
        String code = """
                class Solution {
                    public ListNode reverseList(ListNode head) {
                        ListNode previous = null;
                        while (head != null) {
                            ListNode next = head.next;
                            head.next = previous;
                            previous = head;
                            head = next;
                        }
                        return previous;
                    }
                }
                """;
        var response = solve(code, "[[3,4,5]]", true);
        assertEquals(json.readTree("[5,4,3]"), response.get("result"), response::toString);
        var first = response.at("/steps/0");
        assertEquals(3, object(first, "head").at("/fields/val").intValue());
        assertTrue(object(first, "head").at("/fields/next/ref").isTextual());
        assertEquals(json.readTree("[]"), solve(code, "[[]]", false).get("result"));
    }

    @Test void compactLevelOrderTreeAndExistingNodeReferences() throws Exception {
        var response = solve("""
                package exercise;
                public class Solution {
                    public TreeNode pick(TreeNode root, TreeNode p) {
                        if (root.right != p) throw new IllegalStateException("引用不同");
                        return p;
                    }
                }
                """, "[[7,null,3,2,5],3]", true);
        assertEquals(json.readTree("[3,2,5]"), response.get("result"), response::toString);
        var first = response.at("/steps/0");
        assertEquals("exercise.Solution", first.at("/frames/0/owner").asText());
        assertEquals(object(first, "root").at("/fields/right"), first.at("/frames/0/locals/p"));
    }

    @Test void charMatrixAndInPlaceVoidMethod() throws Exception {
        var response = solve("class Solution { public void edit(char[][] a){ a[0][0]='中'; } }",
                "[[\"aa\",\"bc\"]]", false);
        assertEquals(json.readTree("[[\"中\",\"a\"],[\"b\",\"c\"]]"), response.get("result"), response::toString);
    }

    @Test void diagnosticsReferToOriginalEditorColumns() throws Exception {
        String one = "class Solution {int fail(int arg) { return arg + ; }}";
        var response = solve(one, "[1]", false);
        assertEquals("compile_error", response.get("status").asText());
        assertEquals(1, response.at("/diagnostics/0/line").intValue());
        assertEquals(one.indexOf(';') + 1, response.at("/diagnostics/0/column").intValue());
        assertFalse(response.at("/diagnostics/0/message").asText().isBlank());
        assertTrue(response.get("steps").isEmpty());
        var broken = solve("class Solution {\n int calc(int n){\n return valueDoesNotExist;\n }\n}", "[]", true);
        assertEquals(3, broken.at("/diagnostics/0/line").intValue());
        assertEquals(9, broken.at("/diagnostics/0/column").intValue());
    }

    @Test void runtimeExceptionPreservesTraceAndUserLocation() throws Exception {
        var response = solve("class Solution {\n int f(int x) {\n return 1/x;\n }\n}", "[0]", true);
        assertEquals("runtime_error", response.path("status").asText());
        assertTrue(response.get("stderr").asText().contains("Solution.java:3"));
        assertEquals(3, response.at("/steps/0/line").intValue());
        assertFalse(response.get("ok").asBoolean());
    }

    @Test void refusesUnsupportedAndOversizedRequests() throws Exception {
        assertEquals("error", run(Map.of("mode", "unsupported", "source", "class C{}")).get("status").asText());
        assertEquals("error", solve(" ".repeat(131073) + "class C{}", "[]", false).get("status").asText());
        assertEquals("error", run(Map.of("mode", "acm", "source", "class C{}", "breakpoints", List.of(-1)))
                .get("status").asText());
        assertEquals(413, send(authorized("run").POST(body(Map.of("source", "a".repeat(2 << 20))))).statusCode());
    }
}
