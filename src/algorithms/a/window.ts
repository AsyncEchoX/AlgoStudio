import { array, define, ensure, fitsInt, table, word } from './shared'

const anagrams = define({
  id: 438, title: '找到字符串中所有字母异位词', slug: 'find-all-anagrams-in-a-string', topic: '滑动窗口', difficulty: '中等',
  params: [['s', 'String'], ['p', 'String']], method: 'findAnagrams',
  principle: '异位词必须长度相同且字符频次相同。维护一个长度不超过 p.length() 的窗口，右端加入字符、左端移出超长字符。频次表的 26 项全部匹配时记录起点。',
  variables: { need: '模式串里每个字母的次数', have: '当前窗口各字母的次数', r: '刚刚纳入窗口的位置', m: '目标长度', ans: '已匹配窗口的左端下标' },
  invariant: '每次比较前，have 恰好统计 s[max(0,r−m+1)..r]。每个长度为 m 的子串都且只会比较一次。',
  time: '设 n、m 为两串长度。统计模式需 O(m)，扫描的每个位置至多比较 26 项，总时间 O(m+26n)，固定字母表下为 O(n+m)。',
  space: '两张 26 项计数表占 O(1) 额外空间。若匹配 k 次，输出另需 O(k)。',
  mistakes: '不能把两组字母当集合比较，否则 aab 与 abb 无法区分。移出下标是 r−m，记录的窗口起点则是 r−m+1。',
  boundary: '只接受英文小写字母。模式比文本长时无结果。空模式按教学约定返回空列表。允许匹配区间重叠。',
  interview: '匹配只需频次，不需要考虑顺序。固定窗口长度后，每次只更新进出两个字母，利用字母表固定为 26 个将单次检查限制在常数时间。',
  template: 'for (int r = 0; r < s.length(); r++) {\n    have[s.charAt(r) - \'a\']++;\n    if (r >= m) have[s.charAt(r - m) - \'a\']--;\n    if (r + 1 >= m && Arrays.equals(have, need)) ans.add(r - m + 1);\n}',
  examples: [
    { input: { s: 'cbaebabacd', p: 'abc' }, expected: [0, 6] },
    { input: { s: 'abab', p: 'ab' }, expected: [0, 1, 2] },
    { input: { s: 'baa', p: 'aa' }, expected: [1] },
    { input: { s: 'ab', p: 'abc' }, expected: [] }
  ],
  source: `public List<Integer> findAnagrams(String s, String p) { // 返回所有异位词子串的起始位置。
    List<Integer> ans = new ArrayList<>(); // 初始化结果。
    int m = p.length(); // #start 窗口目标长度由模式决定。
    if (m == 0 || m > s.length()) return ans; // #empty 空模式或长度不足时没有候选窗口。
    int[] need = new int[26], have = new int[26]; // 两张表都以字母相对 a 的偏移为索引。
    for (int i = 0; i < m; i++) need[p.charAt(i) - 'a']++; // #pattern 逐个统计模式字母。
    for (int r = 0; r < s.length(); r++) { // 让窗口右端逐格前进。
        have[s.charAt(r) - 'a']++; // #add 新加入的右端字符计数加一。
        if (r >= m) have[s.charAt(r - m) - 'a']--; // #drop 超长时移除原窗口的首字符。
        if (r + 1 >= m && Arrays.equals(have, need)) { // #compare 只比较足长的窗口，检查所有 26 个计数。
            ans.add(r - m + 1); // #save 记录窗口左端，允许后续答案与它重叠。
        }
    }
    return ans; // #end 返回按起点递增的答案。
}`,
  trace({ s: raw, p: pattern }, show) {
    const s = raw as string, p = pattern as string, m = p.length
    ensure(/^[a-z]*$/.test(s) && /^[a-z]*$/.test(p), 's 和 p 仅支持英文小写字母。')
    const need = new Map<string, number>(), have = new Map<string, number>(), ans: number[] = []
    const view = (r?: number, left = 0, key?: string) => [
      word(s, r === undefined ? {} : { range: [left, r], active: [r], pointers: { r } }),
      table('字母 → 窗口数 / 目标数', Array.from(new Set([...need.keys(), ...have.keys()]), c =>
        [c, (have.get(c) ?? 0) + ' / ' + (need.get(c) ?? 0)]), key ? [key] : []),
      array(ans, { title: '匹配起点 ans' })
    ]
    show('start', 'init', '目标字母串为「' + p + '」，窗口长度为 ' + m + '。', { m, p }, view())
    if (m === 0 || m > s.length) {
      show('empty', 'return', '没有可比较的非空窗口。', { m, p }, view())
      return []
    }
    for (let i = 0; i < m; i++) {
      const c = p[i]
      need.set(c, (need.get(c) ?? 0) + 1)
      show('pattern', 'write', '模式中需字母 ' + c + ' 的次数增至 ' + need.get(c) + '。', { m, p, i }, view(undefined, 0, c))
    }
    for (let r = 0; r < s.length; r++) {
      const c = s[r], left = Math.max(0, r - m + 1)
      have.set(c, (have.get(c) ?? 0) + 1)
      show('add', 'write', '右端加入 ' + c + '。', { r, m, p }, view(r, Math.max(0, r - m), c))
      if (r >= m) {
        const gone = s[r - m]
        have.set(gone, have.get(gone)! - 1)
        show('drop', 'move', '移出位置 ' + (r - m) + ' 的 ' + gone + '，保持固定长度。', { r, m, p }, view(r, left, gone))
      }
      const hit = r + 1 >= m && [...need].every(([k, v]) => have.get(k) === v)
      show('compare', 'compare', r + 1 < m ? '长度尚不足，继续扩张。' : hit ? '所有字母的出现次数一致。' : '至少有一个字母频次不同。', { r, m, p }, view(r, left))
      if (hit) {
        ans.push(left)
        show('save', 'write', '找到「' + s.slice(left, r + 1) + '」，记录起点 ' + left + '。', { r, m, p }, view(r, left))
      }
    }
    show('end', 'return', '共找到 ' + ans.length + ' 个匹配窗口。', { m, ans }, view())
    return ans
  }
})

const subarraySum = define({
  id: 560, title: '和为 K 的子数组', slug: 'subarray-sum-equals-k', topic: '前缀和', difficulty: '中等',
  params: [['nums', 'int[]'], ['k', 'int']], method: 'subarraySum',
  principle: '非空区间 [l, r) 的和是前缀和 P[r] − P[l]。固定右端 r，历史中每次出现 P[r] − k 都能贡献一个不同左端。用频次表将查找从线性缩到期望常数。',
  variables: { sum: '当前前缀和 P[r]', freq: '严格早于 r 的前缀和出现次数', count: '以已经处理的任意位置结尾的合法区间数', k: '目标和' },
  invariant: '查询发生时 freq 恰好包含 P[0] 到 P[r−1] 的频次，因此只统计非空区间，且同一前缀和对应的不同下标会分别贡献答案。',
  time: '期望 O(n)。每个元素只做一次加法、一次频次查询和一次表更新。',
  space: 'O(n)。包括空前缀在内至多有 n+1 个不同前缀和。',
  mistakes: '不要把频次表写成集合，也不要先登记当前前缀，否则 k=0 时会误计空区间。包含负数时窗口和没有单调性。',
  boundary: '空数组结果为 0。全零且 k=0 时有 n(n+1)/2 个非空区间。前缀累加使用 long，计数按原题使用 int。',
  interview: '把区间条件改写成两个前缀和的差。枚举右端时查询需要的历史前缀个数，再写入当前前缀，负数也无需特殊处理。',
  template: 'freq.put(0L, 1);\nfor (int v : nums) {\n    sum += v;\n    count += freq.getOrDefault(sum - k, 0);\n    freq.merge(sum, 1, Integer::sum);\n}',
  examples: [
    { input: { nums: [1, 1, 1], k: 2 }, expected: 2 },
    { input: { nums: [1, -1, 0], k: 0 }, expected: 3 },
    { input: { nums: [0, 0, 0], k: 0 }, expected: 6 },
    { input: { nums: [], k: 5 }, expected: 0 }
  ],
  source: `public int subarraySum(int[] nums, int k) { // 统计和恰好等于 k 的非空连续区间。
    Map<Long, Integer> freq = new HashMap<>(); // 使用 long 前缀和作为键。
    freq.put(0L, 1); // #seed 空前缀出现一次，使从下标零开始的区间也能被统计。
    long sum = 0; // 当前前缀和。
    int count = 0; // #start 初始还没有非空区间。
    for (int v : nums) { // 每个元素依次作为最后一项。
        sum += v; // #sum 扩展前缀。
        count += freq.getOrDefault(sum - k, 0); // #count 每个历史同值前缀各贡献一个合法区间。
        freq.merge(sum, 1, Integer::sum); // #save 查询后再更新，排除空区间。
    }
    return count; // #end 所有右端的贡献之和。
}`,
  trace({ nums: raw, k: target }, show) {
    const nums = raw as number[], k = target as number
    const freq = new Map([[0, 1]])
    const prefix = [0]
    let sum = 0, count = 0
    const view = (i?: number, key?: number) => [
      array(nums, i === undefined ? {} : { active: [i], range: [0, i] }),
      array(prefix, { title: '前缀和 P · 首项为空前缀', active: prefix.flatMap((v, p) => p < prefix.length - 1 && v === key ? [p] : []) }),
      table('前缀和 → 已出现次数', freq, key === undefined ? [] : [key])
    ]
    show('seed', 'write', '先记录空前缀 P[0] = 0。', { k }, view(undefined, 0))
    show('start', 'init', '开始累计，目标为 ' + k + '。', { k, count, sum }, view())
    for (let i = 0; i < nums.length; i++) {
      const v = nums[i]
      sum += v
      prefix.push(sum)
      show('sum', 'update', '前缀加上 ' + v + ' 后为 ' + sum + '。', { k, v, sum, count }, view(i))
      const hits = freq.get(sum - k) ?? 0
      count = fitsInt(count + hits)
      show('count', 'compare', '历史前缀 ' + (sum - k) + ' 出现 ' + hits + ' 次，累计区间 ' + count + ' 个。', { k, v, sum, count }, view(i, sum - k))
      freq.set(sum, (freq.get(sum) ?? 0) + 1)
      show('save', 'write', '把当前前缀加入统计，供后面的右端使用。', { k, v, sum, count }, view(i, sum))
    }
    show('end', 'return', '合法非空子数组共 ' + count + ' 个。', { k, sum, count }, view())
    return count
  }
})

const slidingMax = define({
  id: 239, title: '滑动窗口最大值', slug: 'sliding-window-maximum', topic: '单调队列', difficulty: '困难',
  params: [['nums', 'int[]'], ['k', 'int']], method: 'maxSlidingWindow',
  principle: '用双端队列保存可能成为最大值的下标。左端淘汰过期位置，右端删去不比新值大的旧候选。新值既不小、又更晚过期，因此能完全替代它们。',
  variables: { q: '从队首到队尾，下标递增而对应值严格递减', r: '当前窗口的右端下标', k: '窗口宽度', ans: '每个完整窗口的最大值' },
  invariant: '本轮入队后，队列只含窗口内下标。每个被尾删的元素都有一个更新且不小的替代者，队首必为最大值。',
  time: 'O(n)。虽然存在内层循环，但每个下标只入队一次、至多从一个端点出队一次。',
  space: 'O(k)。候选队列至多包含窗口的 k 个下标。输出数组另需 n−k+1 个位置。',
  mistakes: '队列存下标才能判断过期。过期条件是下标 ≤ r−k。删除相同值时保留更新的那个，它过期更晚。',
  boundary: '需满足 1 ≤ k ≤ n。k=1 时每个窗口只有自身；k=n 时只输出全局最大值。',
  interview: '我从有效期和大小两个维度证明支配关系。旧候选若不大于新值，就永远没有机会成为唯一最大值，因此可以从尾部删除。',
  template: 'while (!q.isEmpty() && q.peekFirst() <= r - k) q.removeFirst();\nwhile (!q.isEmpty() && nums[q.peekLast()] <= nums[r]) q.removeLast();\nq.addLast(r);\nif (r >= k - 1) ans[r - k + 1] = nums[q.peekFirst()];',
  examples: [
    { input: { nums: [1, 3, -1, -3, 5, 3, 6, 7], k: 3 }, expected: [3, 3, 5, 5, 6, 7] },
    { input: { nums: [4, 4, 2, 2], k: 2 }, expected: [4, 4, 2] },
    { input: { nums: [1], k: 1 }, expected: [1] },
    { input: { nums: [9, 8, 7], k: 3 }, expected: [9] }
  ],
  source: `public int[] maxSlidingWindow(int[] nums, int k) { // 对每个长度为 k 的连续窗口求最大值。
    if (k < 1 || k > nums.length) throw new IllegalArgumentException(); // 排除无效窗口。
    int[] ans = new int[nums.length - k + 1]; // 每个合法起点对应一个答案。
    Deque<Integer> q = new ArrayDeque<>(); // #start 用双端队列保存下标。
    for (int r = 0; r < nums.length; r++) { // #scan 依次加入新的右端。
        while (!q.isEmpty() && q.peekFirst() <= r - k) { // 过期下标只会聚集在队首。
            q.removeFirst(); // #expire 移除离开窗口的旧候选。
        }
        while (!q.isEmpty() && nums[q.peekLast()] <= nums[r]) { // 新元素会更晚过期且值不小。
            q.removeLast(); // #prune 删除被支配的队尾。
        }
        q.addLast(r); // #add 插入后队列对应值严格递减。
        if (r >= k - 1) ans[r - k + 1] = nums[q.peekFirst()]; // #save 首个窗口形成后逐次记录队首。
    }
    return ans; // #end 按窗口起点返回。
}`,
  trace({ nums: raw, k: size }, show) {
    const nums = raw as number[], k = size as number
    ensure(k >= 1 && k <= nums.length, '窗口宽度 k 应在 1 和数组长度之间。')
    const q: number[] = [], ans: number[] = []
    const view = (r?: number) => [
      array(nums, r === undefined ? {} : { active: [r], range: [Math.max(0, r - k + 1), r], settled: q, pointers: { r } }),
      array(q.map(i => i + '→' + nums[i]), { title: '候选队列 · 下标 → 值', kind: 'deque', active: q.length ? [0] : [] }),
      array(ans, { title: '各窗口最大值' })
    ]
    show('start', 'init', '窗口宽度为 ' + k + '，队列左侧为队首。', { k, q }, view())
    for (let r = 0; r < nums.length; r++) {
      show('scan', 'move', '考察新值 ' + nums[r] + '，先检查旧候选是否过期。', { k, r, q }, view(r))
      while (q.length && q[0] <= r - k) {
        const i = q.shift()
        show('expire', 'pop', '下标 ' + i + ' 已离开窗口，从队首弹出。', { k, r, q }, view(r))
      }
      while (q.length && nums[q[q.length - 1]] <= nums[r]) {
        const i = q.pop()!
        show('prune', 'pop', '新值不小于 ' + nums[i] + ' 且过期更晚，删除队尾下标 ' + i + '。', { k, r, q }, view(r))
      }
      q.push(r)
      show('add', 'push', '下标 ' + r + ' 入队，队首对应当前最大值 ' + nums[q[0]] + '。', { k, r, q }, view(r))
      if (r >= k - 1) {
        ans.push(nums[q[0]])
        show('save', 'write', '完整窗口的最大值为 ' + nums[q[0]] + '。', { k, r, q, ans }, view(r))
      }
    }
    show('end', 'return', '共输出 ' + ans.length + ' 个窗口的最大值。', { k, q, ans }, view())
    return ans
  }
})

const minWindow = define({
  id: 76, title: '最小覆盖子串', slug: 'minimum-window-substring', topic: '滑动窗口', difficulty: '困难',
  params: [['s', 'String'], ['t', 'String']], method: 'minWindow',
  principle: '用差额表跟踪目标每个字符还缺几份。右端扩张直到缺口归零，左端持续收缩并更新最短答案，直到首次缺失。重复此过程即可找到最短完整覆盖。',
  variables: { debt: '目标频次减窗口频次，负值表示多余', missing: '所有正缺口之和，按字符出现次数计', left: '当前窗口左端', right: '当前窗口右端', start: '最短答案起点', best: '已知最小覆盖长度' },
  invariant: '每轮增删后，missing 始终等于需要补充的字符总数。等于零当且仅当窗口完整覆盖 t，缩到首次失效前已考察该右端值得检查的最短窗口。',
  time: '期望 O(m+n)。模式长度 m，文本长度 n。两指针各自最多前进 n 次，每次更新只需一次常数规模的哈希操作。',
  space: 'O(σ)。仅记录 t 中 σ 种不同字符的差额，返回的子串另占其自身长度。',
  mistakes: '连续两个相同字符可能是必需的，不能只记录出现与否。扩张前差额为正才减少 missing，移出后差额变正才增加 missing。',
  boundary: '目标为空、比文本长或无解均返回空串。同长度时保留最早的窗口。按 Java UTF-16 单元处理并区分大小写。',
  interview: '用一个 missing 汇总所有正差额，避免反复遍历频次表。每次覆盖完整就贪心地继续收缩，因此不会漏掉更短的窗口。',
  template: 'if (debt.containsKey(in) && debt.merge(in, -1, Integer::sum) >= 0) missing--;\nwhile (missing == 0) {\n    // 先更新长度，再移出左端\n    char out = s.charAt(left++);\n    if (debt.containsKey(out) && debt.merge(out, 1, Integer::sum) > 0) missing++;\n}',
  examples: [
    { input: { s: 'ADOBECODEBANC', t: 'ABC' }, expected: 'BANC' },
    { input: { s: 'a', t: 'aa' }, expected: '' },
    { input: { s: 'AAABBC', t: 'AABC' }, expected: 'AABBC' },
    { input: { s: 'a', t: 'a' }, expected: 'a' }
  ],
  source: `public String minWindow(String s, String t) { // 求最短的完整覆盖窗口。
    if (t.isEmpty() || t.length() > s.length()) return ""; // #empty 防止空目标使收缩循环永不失效。
    Map<Character, Integer> debt = new LinkedHashMap<>(); // 只为目标字符保留差额。
    for (int i = 0; i < t.length(); i++) debt.merge(t.charAt(i), 1, Integer::sum); // #seed 统计初始缺口。
    int left = 0, missing = t.length(); // 初始窗口为空，所有目标字符均缺失。
    int start = 0, best = s.length() + 1; // #start 用不可能的长度标记尚无答案。
    for (int right = 0; right < s.length(); right++) { // 右端只向前移动。
        char in = s.charAt(right); // #in 观察进入窗口的字符。
        if (debt.containsKey(in) && debt.merge(in, -1, Integer::sum) >= 0) missing--; // #expand 扣减后的差额非负才真正补足一份。
        while (missing == 0) { // #check 窗口有效时继续试探更短长度。
            if (right - left + 1 < best) { // 严格变短时才替换，保留最早答案。
                start = left; // 记录更短窗口的起点。
                best = right - left + 1; // #best 记录闭区间长度。
            }
            char out = s.charAt(left++); // #out 移出左边字符，推进左指针。
            if (debt.containsKey(out) && debt.merge(out, 1, Integer::sum) > 0) missing++; // #shrink 移出后出现正差额，窗口才失效。
        }
    }
    return best > s.length() ? "" : s.substring(start, start + best); // #end 右端切片位置不含在结果中。
}`,
  trace({ s: text, t: target }, show) {
    const s = text as string, t = target as string
    const debt = new Map<string, number>()
    let left = 0, missing = t.length, start = 0, best = s.length + 1
    const vars = () => ({ left, missing, start, best, t })
    const view = (right?: number, c?: string) => [
      word(s, {
        settled: best > s.length ? [] : Array.from({ length: best }, (_, i) => start + i),
        ...(right === undefined ? {} : { pointers: { left, right }, active: [right] }),
        ...(right !== undefined && left <= right ? { range: [left, right] as [number, number] } : {})
      }),
      table('目标「' + t + '」· 正数缺少，负数多余', debt, c ? [c] : [])
    ]
    if (!t.length || t.length > s.length) {
      show('empty', 'return', '目标为空或长度超过文本，返回空串。', { t }, view())
      return ''
    }
    for (let i = 0; i < t.length; i++) {
      const c = t[i]
      debt.set(c, (debt.get(c) ?? 0) + 1)
      show('seed', 'write', '字符 ' + c + ' 的需求增加一份。', { i, t }, view(undefined, c))
    }
    show('start', 'init', '初始缺少 ' + missing + ' 份字符，开始右移。', vars(), view())
    for (let right = 0; right < s.length; right++) {
      const c = s[right]
      const state = () => ({ ...vars(), right, in: c })
      show('in', 'read', '右端加入 ' + c + '。', state(), view(right, c))
      if (debt.has(c)) {
        debt.set(c, debt.get(c)! - 1)
        if (debt.get(c)! >= 0) missing--
      }
      show('expand', 'update', '更新缺口后还缺少 ' + missing + ' 份字符。', state(), view(right, c))
      while (missing === 0) {
        show('check', 'compare', '当前窗口完整覆盖，尝试缩短。', state(), view(right))
        if (right - left + 1 < best) {
          start = left
          best = right - left + 1
          show('best', 'write', '更短覆盖为「' + s.slice(start, start + best) + '」，长度 ' + best + '。', state(), view(right))
        }
        const out = s[left++]
        show('out', 'move', '左端移出 ' + out + '，检查是否还能覆盖。', { ...state(), out }, view(right, out))
        if (debt.has(out)) {
          debt.set(out, debt.get(out)! + 1)
          if (debt.get(out)! > 0) missing++
        }
        show('shrink', 'update', missing ? '失去必需字符，下一轮再扩张。' : '仍然覆盖，可以继续缩小。', { ...state(), out }, view(right, out))
      }
    }
    const answer = best > s.length ? '' : s.slice(start, start + best)
    show('end', 'return', answer ? '最短覆盖子串为「' + answer + '」。' : '没有完整覆盖，返回空串。', vars(), view())
    return answer
  }
})

export const windows = [anagrams, subarraySum, slidingMax, minWindow]
