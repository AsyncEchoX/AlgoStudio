import type { Json, Lesson } from './types'

export type Mode = 'leetcode' | 'acm'

export function parameters(lesson: Lesson, input: Record<string, Json>) {
  return lesson.params.map(([name]) => input[name])
}

function toLine(s: Json) {
  return String(s).replaceAll('\\', '\\\\').replaceAll('\n', '\\n').replaceAll('\r', '\\r')
}
export function acmInput(lesson: Lesson, input: Record<string, Json>): string {
  const line = (values: Json[]) =>
    [values.length, ...values.map((v) => (v === null ? 'null' : v))].join(' ')
  return (
    lesson.params
      .map(([name, type]) => {
        const x = input[name]
        if (type === 'String') return toLine(x)
        if (type === 'int') return String(x)
        const a = (x ?? []) as Json[]
        if (type === 'String[]' || type === 'List<String>')
          return [a.length, ...a.map(toLine)].join('\n')
        if (type === 'int[][]') return [a.length, ...a.map((row) => line(row as Json[]))].join('\n')
        return line(a)
      })
      .join('\n') + '\n'
  )
}
export function inputFor(lesson: Lesson, input: Record<string, Json>, mode: Mode) {
  return mode === 'acm' ? acmInput(lesson, input) : JSON.stringify(parameters(lesson, input))
}

export const acmOffset = 2
const listDef = `class ListNode {
    int val;
    ListNode next;
    ListNode() {}
    ListNode(int v) { val = v; }
    ListNode(int v, ListNode n) { val = v; next = n; }
}`
const treeDef = `class TreeNode {
    int val;
    TreeNode left, right;
    TreeNode() {}
    TreeNode(int v) { val = v; }
    TreeNode(int v, TreeNode l, TreeNode r) { val = v; left = l; right = r; }
}`
export function supportClasses(lesson: Lesson) {
  return [
    /\bListNode\b/.test(lesson.java) && !/\bclass ListNode\b/.test(lesson.java) ? listDef : '',
    /\bTreeNode\b/.test(lesson.java) && !/\bclass TreeNode\b/.test(lesson.java) ? treeDef : '',
  ]
    .filter(Boolean)
    .join('\n')
}

const readers: Record<string, string> = {
  int: 'number()',
  String: 'text()',
  'String[]': 'strings()',
  'List<String>': 'Arrays.asList(strings())',
  'int[]': 'ints()',
  'int[][]': 'matrix()',
  ListNode: 'linked(ints())',
  TreeNode: 'tree()',
}

export function acmSource(lesson: Lesson, solution = lesson.java) {
  const has = (type: string) => lesson.params.some(([, t]) => t === type)
  const chunks = [
    `import java.io.*;
import java.util.*;
${solution}

${supportClasses(lesson)}
public class Main {
    static final BufferedReader in = new BufferedReader(new InputStreamReader(System.in));
    static StringTokenizer tokens = new StringTokenizer("");
    static String next() throws IOException {
        while (!tokens.hasMoreTokens()) {
            String line = in.readLine();
            if (line == null) throw new EOFException("输入不完整");
            tokens = new StringTokenizer(line);
        }
        return tokens.nextToken();
    }
    static int number() throws IOException { return Integer.parseInt(next()); }`,
  ]
  if (has('String') || has('String[]') || has('List<String>'))
    chunks.push(String.raw`    // 字符串独占一行，可使用空格及 \n、\r、\\ 转义。
    static String text() throws IOException {
        String line = in.readLine();
        if (line == null) throw new EOFException("缺少一行字符串");
        StringBuilder s = new StringBuilder();
        for (int i = 0; i < line.length(); i++) {
            char c = line.charAt(i);
            if (c == '\\' && i + 1 < line.length()) {
                char x = line.charAt(++i);
                c = x == 'n' ? '\n' : x == 'r' ? '\r' : x;
            }
            s.append(c);
        }
        return s.toString();
    }`)
  if (has('String[]') || has('List<String>'))
    chunks.push(`    static String[] strings() throws IOException {
        String[] a = new String[number()];
        for (int i = 0; i < a.length; i++) a[i] = text();
        return a;
    }`)
  if (has('int[]') || has('int[][]') || has('ListNode'))
    chunks.push(`    // 先读长度，再读指定数量的整数。
    static int[] ints() throws IOException {
        int[] a = new int[number()];
        for (int i = 0; i < a.length; i++) a[i] = number();
        return a;
    }`)
  if (has('int[][]'))
    chunks.push(`    static int[][] matrix() throws IOException {
        int[][] a = new int[number()][];
        for (int i = 0; i < a.length; i++) a[i] = ints();
        return a;
    }`)
  if (has('ListNode'))
    chunks.push(`    static ListNode linked(int[] a) {
        ListNode dummy = new ListNode(), tail = dummy;
        for (int v : a) tail = tail.next = new ListNode(v);
        return dummy.next;
    }`)
  if (has('TreeNode'))
    chunks.push(`    static TreeNode tree() throws IOException {
        int n = number();
        TreeNode[] nodes = new TreeNode[n];
        for (int i = 0; i < n; i++) {
            String s = next();
            if (!s.equals("null")) nodes[i] = new TreeNode(Integer.parseInt(s));
        }
        int p = 1;
        for (int i = 0; i < n && p < n; i++) if (nodes[i] != null) {
            nodes[i].left = nodes[p++];
            if (p < n) nodes[i].right = nodes[p++];
        }
        return n == 0 ? null : nodes[0];
    }`)
  chunks.push(String.raw`    // 统一输出标量、序列和嵌套结果。
    static String format(Object value) {
        if (value instanceof String || value instanceof Character) {
            StringBuilder s = new StringBuilder("\"");
            for (char ch : value.toString().toCharArray()) {
                if (ch == '"' || ch == '\\') s.append('\\');
                if (ch < 32) s.append(String.format("\\u%04x", (int)ch));
                else s.append(ch);
            }
            return s.append('"').toString();
        }
        StringJoiner j = new StringJoiner(",", "[", "]");`)
  if (lesson.java.includes('ListNode'))
    chunks.push(`        if (value instanceof ListNode p) {
            for (; p != null; p = p.next) j.add(String.valueOf(p.val));
            return j.toString();
        }`)
  if (lesson.java.includes('TreeNode'))
    chunks.push(`        if (value instanceof TreeNode root) {
            List<TreeNode> q = new ArrayList<>();
            q.add(root);
            for (int i = 0; i < q.size(); i++) {
                TreeNode u = q.get(i);
                if (u != null) { q.add(u.left); q.add(u.right); }
            }
            while (q.get(q.size() - 1) == null) q.remove(q.size() - 1);
            for (TreeNode u : q) j.add(u == null ? "null" : String.valueOf(u.val));
            return j.toString();
        }`)
  chunks.push(`        if (value instanceof Iterable<?> items) {
            for (Object item : items) j.add(format(item));
            return j.toString();
        }
        if (value != null && value.getClass().isArray()) {
            for (int i = 0; i < java.lang.reflect.Array.getLength(value); i++) {
                j.add(format(java.lang.reflect.Array.get(value, i)));
            }
            return j.toString();
        }
        return String.valueOf(value);
    }

    public static void main(String[] args) throws Exception {
        PrintWriter out = new PrintWriter(System.out);
${lesson.params.map(([name, type]) => '        ' + type + ' ' + name + ' = ' + readers[type] + ';').join('\n')}
        Object result = new Solution().${lesson.method}(${lesson.params.map(([name]) => name).join(', ')});
        out.println(${new RegExp('(ListNode|TreeNode)\\s+' + lesson.method + '\\s*\\(').test(lesson.java) ? 'result == null ? "[]" : ' : ''}format(result));
        out.flush();
    }
}`)
  return chunks.join('\n')
}

export function sourceFor(lesson: Lesson, mode: Mode) {
  return mode === 'acm' ? acmSource(lesson) : lesson.java
}
