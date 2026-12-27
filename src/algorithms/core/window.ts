import { array, define, ensure, indices, table, word } from '../a/shared'
import type { Json, View } from '../../engine/types'

export const reverseList = define({
  id: 206,
  title: '反转链表',
  slug: 'reverse-linked-list',
  topic: '链表',
  difficulty: '简单',
  params: [['head', 'ListNode']],
  method: 'reverseList',
  principle:
    '把链表看成两个部分。左边是已经反向的前缀，右边是未处理的后缀。每次取出后缀的第一个节点，接到前缀头部。只改引用，不搬运节点的值。',
  variables: { prev: '反转后前缀的头节点', cur: '本轮将反转的节点', next: '断开原边前暂存的后继引用' },
  invariant:
    '进入循环时，从 prev 可遍历已反转的前缀，从 cur 可遍历原顺序的后缀。两条链互不相交，节点总数不变。',
  time: 'O(n)。每个节点被访问一次，每轮只有常数次引用操作。',
  space: 'O(1)。只需 prev、cur 和 next 三个引用，没有创建新节点。',
  mistakes:
    '先改 cur.next 再取后继会丢失剩余节点。不要通过交换数值模拟反转，那会改变外部引用所见的内容。',
  boundary:
    '空链表返回空，单节点的 next 仍为空。允许重复值，图中以 # 编号区分同值节点。输入按无环链表处理。',
  interview:
    '我先保存后继，再让当前节点指回已经反转的部分。更新头指针后用暂存的后继继续。cur 为空时，prev 就是新头节点。',
  template: `ListNode prev = null;
while (head != null) {
    ListNode next = head.next;
    head.next = prev;
    prev = head;
    head = next;
}
return prev;`,
  examples: [
    { input: { head: [1, 2, 3, 4, 5] }, expected: [5, 4, 3, 2, 1] },
    { input: { head: [4, 4, 7] }, expected: [7, 4, 4] },
    { input: { head: [] }, expected: [] },
    { input: { head: [9] }, expected: [9] },
  ],
  source: `public ListNode reverseList(ListNode head) { // 从头开始逐个反转引用。
    ListNode prev = null, cur = head; // #init 已处理部分为空，未处理部分从 head 开始。
    while (cur != null) { // #test 检查未处理链表是否为空。
        ListNode next = cur.next; // #save 先备份原后继，保证能继续走下去。
        cur.next = prev; // #link 将当前节点的边改为指向反转前缀。
        prev = cur; // #prev 当前节点成为新前缀的头。
        cur = next; // #cur 回到尚未处理的后缀。
    }
    return prev; // #end 新的头是最后一个处理的节点。
}`,
  trace({ head }, show) {
    const a = head as number[],
      links = a.map((_, i) => (i + 1 < a.length ? i + 1 : -1))
    let prev = -1,
      cur = a.length ? 0 : -1
    const ref = (i: number) => (i < 0 ? 'null' : '#' + i + ' (' + a[i] + ')')
    const vars = (next?: number): Record<string, Json> => ({
      prev: ref(prev),
      cur: ref(cur),
      ...(next !== undefined ? { next: ref(next) } : {}),
    })
    const view = (next?: number, changing = false): View[] => [
      {
        kind: 'list',
        title: '单链表 · 引用方向',
        nodes: [
          ...a.map((n, i) => ({ id: String(i), label: String(n), detail: '#' + i })),
          { id: '-1', label: 'null' },
        ],
        edges: links.map((to, i) => ({
          from: String(i),
          to: String(to),
          directed: true,
          active: changing && i === cur,
        })),
        active: [cur],
        settled: prev < 0 ? [] : indices(0, prev + 1),
        pointers: { prev, cur, ...(next === undefined ? {} : { next }) },
      },
    ]
    show('init', 'init', '从头节点出发，prev 初始为空。', vars(), view())
    while (cur !== -1) {
      show('test', 'compare', '当前节点为 ' + ref(cur) + '，继续反转。', vars(), view())
      const next = links[cur]
      show('save', 'read', '保存后继 ' + ref(next) + '，改边后仍能找到它。', vars(next), view(next))
      links[cur] = prev
      show(
        'link',
        'write',
        '将 ' + ref(cur) + ' 的 next 改指向 ' + ref(prev) + '。',
        vars(next),
        view(next, true),
      )
      prev = cur
      show('prev', 'move', '让 prev 指向新的前缀头 ' + ref(prev) + '。', vars(next), view(next))
      cur = next
      show('cur', 'move', '沿暂存的引用前进到 ' + ref(cur) + '。', vars(next), view(next))
    }
    const out: number[] = []
    for (let x = prev; x !== -1; x = links[x]) out.push(a[x])
    show('end', 'return', '后缀已空，返回 ' + ref(prev) + '。', vars(), view())
    return out
  },
})

export const longest = define({
  id: 3,
  title: '无重复字符的最长子串',
  slug: 'longest-substring-without-repeating-characters',
  topic: '滑动窗口',
  difficulty: '中等',
  params: [['s', 'String']],
  method: 'lengthOfLongestSubstring',
  principle:
    '枚举连续子串的右端点，用哈希表定位同一字符上次出现的地方。若冲突还在窗口里，左边界可以直接跳过它。',
  variables: {
    left: '当前无重复窗口的起点',
    right: '新进入窗口的字符下标',
    last: '每个字符上次出现的下标',
    old: '当前字符上次的位置，未出现为 -1',
    best: '已找到的最大长度',
  },
  invariant:
    '处理 right 之前，[left, right) 没有重复字符。移走新字符的旧副本后，[left, right] 重新无重复，且是以 right 结尾的最长合法后缀。',
  time: '期望 O(n)。右边界每次前进一位，每个位置执行常数次哈希操作，左边界只向右跳。',
  space: 'O(min(n, Σ))。表中每个不同的 Java char 只记录一个下标，Σ 是字符集大小。',
  mistakes:
    '直接写 left = old + 1 会让左端回退。用 abba 可以暴露这个错误。子串必须连续，不能只统计字符种类数。',
  boundary:
    '空串返回 0，所有字符相同返回 1。空格也是字符。与 Java 代码一致，长度按 UTF-16 代码单元计数。',
  interview:
    '把右端固定后，只需排除新字符在窗口中的上一次出现。取两个左边界中的较大值，既清除冲突，也不会把先前排除的重复字符带回来。',
  template: `Map<Character,Integer> last = new HashMap<>();
int left = 0, best = 0;
for (int r = 0; r < s.length(); r++) {
    char c = s.charAt(r);
    left = Math.max(left, last.getOrDefault(c, -1) + 1);
    last.put(c, r);
    best = Math.max(best, r - left + 1);
}
return best;`,
  examples: [
    { input: { s: 'abcabcbb' }, expected: 3 },
    { input: { s: 'abba' }, expected: 2 },
    { input: { s: '我爱算法我' }, expected: 4 },
    { input: { s: '' }, expected: 0 },
  ],
  source: `public int lengthOfLongestSubstring(String s) { // 寻找连续且无重复字符的最长片段。
    Map<Character, Integer> last = new HashMap<>(); // 记录字符最近一次出现的下标。
    int left = 0, best = 0; // #init 空窗口和空答案。
    for (int right = 0; right < s.length(); right++) { // 右边界逐个吸收字符。
        char c = s.charAt(right); // #read 读取本轮新字符。
        int old = last.getOrDefault(c, -1); // #old 首次出现时使用 -1。
        left = Math.max(left, old + 1); // #move 排除窗口内部的旧副本，左端不能倒退。
        last.put(c, right); // #store 存下当前位置，供后续查找。
        best = Math.max(best, right - left + 1); // #best 两端均已计入，长度要加一。
    }
    return best; // #end 返回最长合法子串长度。
}`,
  trace({ s: raw }, show) {
    const s = raw as string,
      last = new Map<string, number>()
    let left = 0,
      best = 0
    const views = (r = -1) => [
      word(s, {
        pointers: r >= 0 ? { left, right: r } : { left },
        range: [left, r],
        muted: indices(0, left),
        active: r < 0 ? [] : [r],
      }),
      table('最近下标 last', last, [s[r] ?? '']),
    ]
    show('init', 'init', '窗口为空，尚未记录任何字符。', { left, best }, views())
    for (let right = 0; right < s.length; right++) {
      const c = s[right]
      show('read', 'read', '读入字符「' + c + '」。', { left, right, c, best }, views(right))
      const old = last.get(c) ?? -1
      const vars = () => ({ left, right, c, old, best })
      show(
        'old',
        'compare',
        old < left ? '窗口内没有相同字符。' : '窗口内的下标 ' + old + ' 已出现该字符。',
        vars(),
        views(right),
      )
      left = Math.max(left, old + 1)
      show(
        'move',
        'move',
        '左边界取当前值与 ' + (old + 1) + ' 的较大者，得到 ' + left + '。',
        vars(),
        views(right),
      )
      last.set(c, right)
      show('store', 'write', '记录「' + c + '」最近出现于 ' + right + '。', vars(), views(right))
      best = Math.max(best, right - left + 1)
      show(
        'best',
        'update',
        '当前子串「' +
          s.slice(left, right + 1) +
          '」长度为 ' +
          (right - left + 1) +
          '，历史最长 ' +
          best +
          '。',
        vars(),
        views(right),
      )
    }
    show('end', 'return', '扫描结束，最长长度是 ' + best + '。', { left, best }, views(s.length - 1))
    return best
  },
})

export const partitions = define({
  id: 763,
  title: '划分字母区间',
  slug: 'partition-labels',
  topic: '贪心',
  difficulty: '中等',
  params: [['s', 'String']],
  method: 'partitionLabels',
  principle:
    '先求每个字母最后一次出现的位置。某个字母一旦被读入，当前段就必须延伸到它的最后位置。满足所有已读字母的约束后立即切分。',
  variables: {
    last: '字母的最后下标',
    start: '当前段第一个下标',
    end: '当前段至少要覆盖到的位置',
    i: '扫描位置',
    ans: '已封闭的各段长度',
  },
  invariant:
    '扫描到 i 后，end 是 s[start..i] 中所有字母最后位置的最大值。若 i = end，当前段中没有字母会出现在后面。',
  time: 'O(n)。一次建立末次位置表，一次确定所有切点，两次都线性扫描字符串。',
  space: '除输出外 O(1)。题目只允许 26 个小写英文字母。',
  mistakes: 'end 必须取最大值，直接覆盖会遗忘尚未结束的字母。切段后下一段从 i + 1 开始。',
  boundary: '空字符串返回空列表，互不相同的字母各成一段，首尾相同的字符串只能整段保留。',
  interview:
    '任何合法切点都不能早于当前最远约束。第一次满足这个约束时就切下，留给后面的字符最多，所以段数最大。',
  template: `for (int i = 0; i < n; i++) last[s.charAt(i) - 'a'] = i;
for (int i = 0; i < n; i++) {
    end = Math.max(end, last[s.charAt(i) - 'a']);
    if (i == end) { ans.add(i - start + 1); start = i + 1; }
}`,
  examples: [
    { input: { s: 'ababcbacadefegdehijhklij' }, expected: [9, 7, 8] },
    { input: { s: 'eccbbbbdec' }, expected: [10] },
    { input: { s: 'abc' }, expected: [1, 1, 1] },
    { input: { s: '' }, expected: [] },
  ],
  source: `public List<Integer> partitionLabels(String s) { // 让每个小写字母只落在一个片段内。
    int[] last = new int[26]; // #init 按字母表顺序分配槽位。
    for (int i = 0; i < s.length(); i++) { // 正序覆盖能保留最后一次出现。
        last[s.charAt(i) - 'a'] = i; // #record 更新当前字母的末次下标。
    }
    List<Integer> ans = new ArrayList<>(); // 按顺序收集各段长度。
    int start = 0, end = 0; // #start 第一个片段从零开始。
    for (int i = 0; i < s.length(); i++) { // 逐步吸收当前段覆盖的所有字符。
        end = Math.max(end, last[s.charAt(i) - 'a']); // #extend 合并新字母带来的必须覆盖范围。
        if (i == end) { // #check 最远约束已满足，立即切分。
            ans.add(i - start + 1); // #cut 计算包含两端的片段长度。
            start = i + 1; // #next 新的一段紧随其后。
        }
    }
    return ans; // #end 返回由长度组成的列表。
}`,
  trace({ s: raw }, show) {
    const s = raw as string
    ensure(/^[a-z]*$/.test(s), '只接受小写英文字母 a 到 z。')
    const last = new Map<string, number>(),
      ans: number[] = []
    let start = 0,
      end = 0
    const views = (i = -1, second = true): View[] => [
      word(s, {
        active: i < 0 ? [] : [i],
        muted: indices(0, start),
        range: second ? [start, end] : undefined,
        pointers: i < 0 ? {} : second ? { start, i, end } : { i },
      }),
      table('最后位置 last', last, i < 0 ? [] : [s[i]]),
      array(ans, { title: '已划分的长度' }),
    ]
    show('init', 'init', '先找出每个字母最后一次出现的位置。', {}, views(-1, false))
    for (let i = 0; i < s.length; i++) {
      last.set(s[i], i)
      show('record', 'write', `记录 ${s[i]} 的最新下标 ${i}。`, { i }, views(i, false))
    }
    show('start', 'init', '从第一个字符开始，寻找可以切分的最早位置。', { start, end, ans }, views())
    for (let i = 0; i < s.length; i++) {
      const vars = () => ({ i, start, end, ans })
      end = Math.max(end, last.get(s[i])!)
      show('extend', 'update', `读到 ${s[i]}，本段至少延伸到下标 ${end}。`, vars(), views(i))
      show(
        'check',
        'compare',
        i === end ? '段内所有字母都不会再出现。' : '还有字母会在后面出现，继续扫描。',
        vars(),
        views(i),
      )
      if (i === end) {
        ans.push(i - start + 1)
        show('cut', 'push', `切出「${s.slice(start, i + 1)}」，长度 ${ans.at(-1)}。`, vars(), views(i))
        start = i + 1
        show('next', 'move', '下一段从 ' + start + ' 开始。', vars(), views())
      }
    }
    show('end', 'return', `总共划分出 ${ans.length} 段。`, { start, end, ans }, views())
    return ans
  },
})
