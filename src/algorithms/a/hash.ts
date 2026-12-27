import { array, define, table, word } from './shared'

const twoSum = define({
  id: 1, title: '两数之和', slug: 'two-sum', topic: '哈希表', difficulty: '简单',
  params: [['nums', 'int[]'], ['target', 'int']], method: 'twoSum',
  principle: '固定较晚出现的下标 i，要找的另一个值就唯一确定为 target − nums[i]。把历史值映射到下标，查询一次就能代替回头枚举。适合无序数组且需要保留原下标的情形。',
  variables: { seen: '值到最近一次出现下标的映射', i: '本轮配对的右端下标', need: '能与当前值配对的补数', j: '补数的历史下标，未命中时为空' },
  invariant: '进入第 i 轮时，seen 只记录区间 [0, i) 中的值。命中时必有 j < i，因此两个下标不会相同。',
  time: '期望 O(n)。至多扫描 n 项，每项做一次哈希查询和至多一次写入。',
  space: 'O(n)。在找到答案前，至多存储 n 个不同值和下标。',
  mistakes: '先存再查会把当前下标与自身配对。计算补数时先转 long，防止 int 溢出造成错误命中。',
  boundary: '重复值可配对。若输入为空、只有一个值或无解，教学扩展返回空数组。有多解时返回扫描中首先命中的一对。',
  interview: '双层枚举反复扫描前缀。我用哈希表给前缀建立索引，先找补数再插入当前项，这同时保证了两个位置不同。',
  template: 'Map<Long, Integer> seen = new HashMap<>();\nfor (int i = 0; i < nums.length; i++) {\n    Integer j = seen.get((long) target - nums[i]);\n    if (j != null) return new int[]{j, i};\n    seen.put((long) nums[i], i);\n}',
  examples: [
    { input: { nums: [2, 7, 11, 15], target: 9 }, expected: [0, 1] },
    { input: { nums: [3, 2, 4], target: 6 }, expected: [1, 2] },
    { input: { nums: [3, 3], target: 6 }, expected: [0, 1] },
    { input: { nums: [1], target: 2 }, expected: [] }
  ],
  source: `public int[] twoSum(int[] nums, int target) { // 返回两个不同位置的下标。
    Map<Long, Integer> seen = new HashMap<>(); // #start 以 long 保存键，使比较不会受补数溢出影响。
    for (int i = 0; i < nums.length; i++) { // 固定右端，向前寻找另一项。
        long need = (long) target - nums[i]; // #need 把加法条件变成补数查询。
        Integer j = seen.get(need); // #get 只在先前元素中查找。
        if (j != null) return new int[]{j, i}; // #hit 先前下标与当前下标构成答案。
        seen.put((long) nums[i], i); // #save 未命中时，把当前值留给后续轮次。
    }
    return new int[0]; // #miss 没有任何一对满足条件。
}`,
  trace({ nums: raw, target: t }, show) {
    const nums = raw as number[], target = t as number
    const seen = new Map<number, number>()
    const views = (i?: number, key?: number, j?: number) => [
      array(nums, i === undefined ? {} : {
        active: j === undefined ? [i] : [i, j], pointers: j === undefined ? { i } : { i, j }
      }),
      table('已扫描 · 值 → 下标', seen, key === undefined ? [] : [key])
    ]
    show('start', 'init', '目标和为 ' + target + '，从空表开始。', { target }, views())
    for (let i = 0; i < nums.length; i++) {
      const need = target - nums[i]
      show('need', 'read', '需要 ' + target + ' − (' + nums[i] + ') = ' + need + '。', { target, i, need }, views(i))
      const j = seen.get(need)
      const vars = { target, i, need, j: j ?? null }
      show('get', 'compare', j === undefined ? '前缀中还没有补数 ' + need + '。' : '补数出现在下标 ' + j + '。', vars, views(i, need, j))
      if (j !== undefined) {
        show('hit', 'return', '两个位置不同，返回 [' + j + ', ' + i + ']。', vars, views(i, need, j))
        return [j, i]
      }
      seen.set(nums[i], i)
      show('save', 'write', '记录 ' + nums[i] + ' 对应下标 ' + i + '。', vars, views(i, nums[i]))
    }
    show('miss', 'return', '扫描结束，未找到满足条件的数对。', { target }, views())
    return []
  }
})

const groupAnagrams = define({
  id: 49, title: '字母异位词分组', slug: 'group-anagrams', topic: '哈希表', difficulty: '中等',
  params: [['strs', 'String[]']], method: 'groupAnagrams',
  principle: '把字符串排序得到规范键。字母及出现次数完全一致时，两串的规范键必然相同。将原单词放进对应桶，保留第一次遇到各分组的顺序。',
  variables: { s: '当前原单词', chars: '单词的可排序字符副本', key: '排序后的分组标识', groups: '规范键到原单词列表的有序映射' },
  invariant: '每处理完一个单词，所有已读单词恰好出现一次，并且同桶内任意两词的字符多重集相等。',
  time: '设 n 为单词数，k 为最大词长。逐词排序至多 O(k log k)，散列与构造字符串需 O(k)，总期望时间 O(n·k log(k+1))，空词另需常数时间。',
  space: '保存每个不同键及 n 个单词引用，共 O(n·(k+1))。一次排序的字符副本长至多 k。',
  mistakes: '用字符集合当键会丢失重复次数，aab 与 abb 会被误分到同组。char[] 作为 Map 键按引用判等，应先构造字符串。',
  boundary: '空字符串组成一个独立分组。保留相同单词的所有出现次数。按 Java char 排序并区分大小写。',
  interview: '先证明排序串相同当且仅当每个字符频次相同，再用该串做哈希键。若题目固定 26 个字母，也可以改用带分隔符的频次数组键。',
  template: 'char[] chars = s.toCharArray();\nArrays.sort(chars);\nString key = new String(chars);\ngroups.computeIfAbsent(key, k -> new ArrayList<>()).add(s);',
  examples: [
    { input: { strs: ['eat', 'tea', 'tan', 'ate', 'nat', 'bat'] }, expected: [['eat', 'tea', 'ate'], ['tan', 'nat'], ['bat']] },
    { input: { strs: ['', 'a', ''] }, expected: [['', ''], ['a']] },
    { input: { strs: ['aab', 'abb', 'aba'] }, expected: [['aab', 'aba'], ['abb']] },
    { input: { strs: [] }, expected: [] }
  ],
  source: `public List<List<String>> groupAnagrams(String[] strs) { // 每个返回列表对应一组异位词。
    Map<String, List<String>> groups = new LinkedHashMap<>(); // #start 按键第一次出现的顺序保存分组。
    for (String s : strs) { // 依次处理原单词。
        char[] chars = s.toCharArray(); // #read 拷贝字符，不修改原单词。
        Arrays.sort(chars); // #sort 对字符排序，保留每个字符的重复次数。
        String key = new String(chars); // #key 构造按内容判等的键。
        groups.computeIfAbsent(key, k -> new ArrayList<>()).add(s); // #save 缺少桶时新建，然后加入原单词。
    }
    return new ArrayList<>(groups.values()); // #end 收集各桶中的原单词列表。
}`,
  trace({ strs: raw }, show) {
    const strs = raw as string[], groups = new Map<string, string[]>()
    const label = (s: string) => s || '""'
    const views = (i?: number, chars?: string, key?: string) => [
      array(strs.map(label), { title: '单词序列', active: i === undefined ? [] : [i] }),
      ...(chars === undefined ? [] : [word(chars, { title: '字符副本 chars' })]),
      table('排序键 → 原单词', Array.from(groups, ([k, words]) => [label(k), words.map(label).join('，')]), key === undefined ? [] : [label(key)])
    ]
    show('start', 'init', '一个规范键对应一组单词。', {}, views())
    for (let i = 0; i < strs.length; i++) {
      const s = strs[i]
      show('read', 'read', '复制单词 ' + label(s) + ' 的字符。', { s }, views(i, s))
      const key = s.split('').sort().join('')
      show('sort', 'update', '字符排序后得到 ' + label(key) + '。', { s, chars: key }, views(i, key))
      show('key', 'compare', groups.has(key) ? '规范键已有对应桶。' : '首次见到这个规范键。', { s, key }, views(i, key, key))
      if (!groups.has(key)) groups.set(key, [])
      groups.get(key)!.push(s)
      show('save', 'write', '把原单词加入键为 ' + label(key) + ' 的组。', { s, key }, views(i, key, key))
    }
    show('end', 'return', '按最早出现的顺序返回 ' + groups.size + ' 组。', { '组数': groups.size }, views())
    return [...groups.values()]
  }
})

const longestConsecutive = define({
  id: 128, title: '最长连续序列', slug: 'longest-consecutive-sequence', topic: '哈希表', difficulty: '中等',
  params: [['nums', 'int[]']], method: 'longestConsecutive',
  principle: '数组顺序不影响连续性。先去重，只让缺少前驱 x − 1 的数发起扩展。每条连续整数链恰有一个这样的起点，内部元素无需重复向右搜索。',
  variables: { set: '所有不同整数', x: '候选链首', end: '当前连续段的最右值', best: '已经确认的最大长度' },
  invariant: '向右扩展时，[x, end] 中的每个整数都在集合内，且 x − 1 不存在。循环结束时 end + 1 也不存在。',
  time: '期望 O(n)。建表扫描 n 项，每个不同值只做一次起点检查，所有扩展合起来至多走过 n 个值。',
  space: 'O(n)。去重集合保存至多 n 个整数，只有少量额外标量。',
  mistakes: '如果从每个值都向右数，在长度 n 的整条连续链上会退化为平方时间。还应遍历去重集合，避免重复起点。',
  boundary: '空数组返回 0，重复项不累加长度。用 long 计算相邻值，避免 int 两端错误地首尾相连。',
  interview: '把不同整数想成若干条互不相交的链。先用哈希集合找到没有前驱的链首，再逐条统计长度，用总访问数说明线性期望复杂度。',
  template: 'for (long x : set) {\n    if (set.contains(x - 1)) continue;\n    long end = x;\n    while (set.contains(end + 1)) end++;\n    best = Math.max(best, (int) (end - x + 1));\n}',
  examples: [
    { input: { nums: [100, 4, 200, 1, 3, 2] }, expected: 4 },
    { input: { nums: [0, -1, 0, 2, 1] }, expected: 4 },
    { input: { nums: [] }, expected: 0 },
    { input: { nums: [2147483647, -2147483648] }, expected: 1 }
  ],
  source: `public int longestConsecutive(int[] nums) { // 连续指值相邻，不要求原数组下标相邻。
    Set<Long> set = new LinkedHashSet<>(); // #start 使用有序哈希集合，便于按输入顺序展示。
    for (int v : nums) set.add((long) v); // #insert 一次扫描完成去重。
    int best = 0; // 空集合没有连续段。
    for (long x : set) { // 枚举每个不同的值。
        if (set.contains(x - 1)) continue; // #check 存在前驱时，交由真正的链首处理。
        long end = x; // #begin 链首自身构成长为 1 的连续段。
        while (set.contains(end + 1)) end++; // #grow 只要下一个整数存在就继续扩展。
        best = Math.max(best, (int) (end - x + 1)); // #best 闭区间长度要加一。
    }
    return best; // #end 返回全部链中的最大长度。
}`,
  trace({ nums: raw }, show) {
    const nums = raw as number[], set = new Set<number>()
    const views = (key?: number, start?: number, end?: number) => [
      array(nums, { active: nums.flatMap((n, i) => n === key ? [i] : []) }),
      table('集合 · 数值 → 当前段', Array.from(set, n => [n, start !== undefined && n >= start && n <= end! ? '在段内' : '存在']), key === undefined ? [] : [key])
    ]
    show('start', 'init', '先用集合去重，再按值查找连续段。', {}, views())
    for (const v of nums) {
      const existed = set.has(v)
      set.add(v)
      show('insert', 'write', existed ? '集合已有 ' + v + '，重复值只保留一次。' : '把 ' + v + ' 加入集合。', { v }, views(v))
    }
    let best = 0
    for (const x of set) {
      const skip = set.has(x - 1)
      show('check', 'compare', skip ? x + ' 已有前驱，跳过。' : x + ' 没有前驱，是新的起点。', { x, best }, views(x))
      if (skip) continue
      let end = x
      show('begin', 'update', '从单个整数 ' + x + ' 出发。', { x, end, best }, views(x, x, end))
      while (set.has(end + 1)) {
        end++
        show('grow', 'move', '找到相邻值 ' + end + '，长度变为 ' + (end - x + 1) + '。', { x, end, best }, views(end, x, end))
      }
      best = Math.max(best, end - x + 1)
      show('best', 'update', '序列在 ' + end + ' 结束，更新最长长度为 ' + best + '。', { x, end, best }, views(end, x, end))
    }
    show('end', 'return', '最长连续序列包含 ' + best + ' 个不同整数。', { best }, views())
    return best
  }
})

export const hashing = [twoSum, groupAnagrams, longestConsecutive]
