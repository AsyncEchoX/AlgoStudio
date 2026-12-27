import { array, define, ensure, grid, indices, word } from './shared'

const strStr = define({
  id: 28, title: '找出字符串中第一个匹配项的下标', slug: 'find-the-index-of-the-first-occurrence-in-a-string', topic: 'KMP', difficulty: '简单',
  params: [['haystack', 'String'], ['needle', 'String']], method: 'strStr',
  principle: '失配时，已匹配串的后缀仍可能等于模式的前缀。KMP 先为每个模式前缀计算最长相等真前后缀长度 π，再沿 π 回退模式指针，使文本指针永不后退。',
  variables: { pi: 'pi[i] 是模式前 i+1 个字符的最长相等真前后缀长度', i: '当前构表位置或文本位置', j: '已有的匹配长度，也是下一个模式下标', m: '模式长度' },
  invariant: '处理文本第 i 个字符之前，模式前 j 个字符等于文本前 i 个字符的后缀。失配将 j 改为 pi[j−1] 后，该关系仍成立。',
  time: 'O(m+n)。构表与扫描时，每次回退都使 j 减小，而 j 的增加次数分别不超过模式长度 m 与文本长度 n。',
  space: 'O(m)。前缀函数表存 m 个整数，扫描文本只需两个下标。',
  mistakes: '失配要沿 pi[j−1] 连续回退，不能只退一次，也不能同时跳过当前文本字符。完整匹配的位置是 i−m+1。',
  boundary: '空模式按约定匹配位置 0。文本为空但模式非空或匹配失败时返回 −1。下标使用 Java UTF-16 代码单元。',
  interview: '先解释失配后仍可复用的最长前后缀，再说明相同回退逻辑也可以构造前缀函数。这样既不重新读文本，也不漏重叠匹配。',
  template: 'for (int i = 0, j = 0; i < haystack.length(); i++) {\n    while (j > 0 && haystack.charAt(i) != needle.charAt(j)) j = pi[j - 1];\n    if (haystack.charAt(i) == needle.charAt(j)) j++;\n    if (j == m) return i - m + 1;\n}',
  examples: [
    { input: { haystack: 'abababca', needle: 'ababca' }, expected: 2 },
    { input: { haystack: 'sadbutsad', needle: 'sad' }, expected: 0 },
    { input: { haystack: 'leetcode', needle: 'leeto' }, expected: -1 },
    { input: { haystack: '', needle: '' }, expected: 0 }
  ],
  source: `public int strStr(String haystack, String needle) { // KMP 查找首个匹配位置。
    int m = needle.length(); // 记录完整匹配需要的长度。
    if (m == 0) return 0; // #empty 空模式在位置 0 就匹配。
    int[] pi = new int[m]; // #start 真前后缀比整个串短，故第一项为零。
    for (int i = 1, j = 0; i < m; i++) { // 从第二个字符开始扩展前缀函数。
        while (j > 0 && needle.charAt(i) != needle.charAt(j)) { // #buildCheck 比较新字符与候选前缀的下一位。
            j = pi[j - 1]; // #buildBack 失配时退到更短的相等前后缀。
        }
        if (needle.charAt(i) == needle.charAt(j)) j++; // #buildGrow 同字符可延长匹配长度。
        pi[i] = j; // #save 此时 j 即当前位置的最长相等真前后缀长度。
    }
    for (int i = 0, j = 0; i < haystack.length(); i++) { // #scan 文本从第一位开始，每轮前进一位。
        while (j > 0 && haystack.charAt(i) != needle.charAt(j)) { // #check 失配时继续尝试能复用的后缀。
            j = pi[j - 1]; // #back 文本位置不动，只回退模式位置。
        }
        if (haystack.charAt(i) == needle.charAt(j)) j++; // #grow 匹配成功，已匹配长度增加一。
        if (j == m) return i - m + 1; // #hit 用末尾位置倒推第一次匹配的起点。
    }
    return -1; // #miss 读完整段文本仍未完成匹配。
}`,
  trace({ haystack: text, needle: pattern }, show) {
    const haystack = text as string, needle = pattern as string, m = needle.length
    const pi = Array<number>(m).fill(0)
    const view = (i?: number, j = 0, building = false, k?: number, matched = false) => [
      word(haystack, {
        title: '文本 haystack',
        ...(!building && i !== undefined ? { active: [i], pointers: { i } } : {}),
        ...(!building && i !== undefined && j > 0 ? { range: [(matched ? i + 1 : i) - j, matched ? i : i - 1] as [number, number] } : {})
      }),
      word(needle, { title: '模式 needle', settled: indices(0, j),
        ...(i === undefined ? {} : building ? { active: [i], pointers: { i, j } } : { active: j < m ? [j] : [], pointers: { j } }) }),
      array(pi, { title: '前缀函数 π', kind: 'dp', active: k === undefined ? [] : [k] })
    ]
    if (m === 0) {
      show('empty', 'return', '空模式在文本开头匹配。', { m }, view())
      return 0
    }
    show('start', 'init', '先构造前缀函数，单字符的真前后缀长度为零。', { m }, view())
    for (let i = 1, j = 0; i < m; i++) {
      while (j > 0 && needle[i] !== needle[j]) {
        show('buildCheck', 'compare', '模式内部失配，尝试复用更短的前缀。', { m, i, j }, view(i, j, true, j - 1))
        const prev = j - 1
        j = pi[prev]
        show('buildBack', 'move', '读 π[' + prev + ']，候选长度回退至 ' + j + '。', { m, i, j }, view(i, j, true, prev))
      }
      const equal = needle[i] === needle[j]
      if (equal) j++
      show('buildGrow', 'compare', equal ? '相同字符使匹配长度增至 ' + j + '。' : '无法复用前缀，长度为零。', { m, i, j }, view(i, j, true))
      pi[i] = j
      show('save', 'write', '写入 π[' + i + '] = ' + j + '。', { m, i, j }, view(i, j, true, i))
    }
    for (let i = 0, j = 0; i < haystack.length; i++) {
      show('scan', 'read', '处理文本位置 ' + i + ' 的「' + haystack[i] + '」。', { m, i, j }, view(i, j))
      while (j > 0 && haystack[i] !== needle[j]) {
        show('check', 'compare', '「' + haystack[i] + '」和「' + needle[j] + '」不同，文本指针保持不动。', { m, i, j }, view(i, j, false, j - 1))
        const prev = j - 1
        j = pi[prev]
        show('back', 'move', '根据 π[' + prev + ']，保留 ' + j + ' 个已匹配字符。', { m, i, j }, view(i, j, false, prev))
      }
      const equal = haystack[i] === needle[j]
      if (equal) j++
      show('grow', 'compare', equal ? '匹配长度增至 ' + j + '。' : '当前字符无法作为模式开头。', { m, i, j }, view(i, j, false, undefined, true))
      if (j === m) {
        show('hit', 'return', '首次完整匹配，起点为 ' + (i - m + 1) + '。', { m, i, j }, view(i, j, false, undefined, true))
        return i - m + 1
      }
    }
    show('miss', 'return', '文本已结束，没有完整匹配。', { m }, view())
    return -1
  }
})

const carPooling = define({
  id: 1094, title: '拼车', slug: 'car-pooling', topic: '差分', difficulty: '中等',
  params: [['trips', 'int[][]'], ['capacity', 'int']], method: 'carPooling',
  principle: '每趟行程 [人数, 上车点, 下车点] 只在两个端点改变载客量。上车位置加人数，下车位置减人数。顺序累加差分后即可逐站检查车内人数。',
  variables: { diff: '各站点的净上车人数', trip: '当前处理的一趟行程', load: '当前站完成上下车后的载客量', capacity: '车辆允许的最大人数', stop: '当前检查的站点编号' },
  invariant: '处理完 stop 的差额后，load 等于所有满足上车点 ≤ stop < 下车点的行程人数之和。两个相邻事件之间载客量保持不变。',
  time: 'O(n+U)。n 趟行程各写两次差分，随后扫描从 0 到最大站号 U 的坐标范围。',
  space: 'O(U)。差分表只需覆盖站号，原题 U 不超过 1000。',
  mistakes: '乘客在下车站已经离开，减少人数的位置是终点本身。相同站点的下车与上车应先合并，再判断是否超载。',
  boundary: '站号需满足 0 ≤ 上车点 < 下车点 ≤ 1000，人数为正。载客量恰好等于容量合法。空行程返回 true。',
  interview: '把每趟乘车看成对半开区间统一加人数。用两次端点写入代替逐站修改，再用前缀和一次还原总人数。',
  template: 'for (int[] trip : trips) {\n    diff[trip[1]] += trip[0];\n    diff[trip[2]] -= trip[0];\n}\nfor (long change : diff) {\n    load += change;\n    if (load > capacity) return false;\n}',
  examples: [
    { input: { trips: [[2, 1, 5], [3, 3, 7]], capacity: 4 }, expected: false },
    { input: { trips: [[2, 1, 5], [3, 3, 7]], capacity: 5 }, expected: true },
    { input: { trips: [[4, 0, 3], [4, 3, 8]], capacity: 4 }, expected: true },
    { input: { trips: [], capacity: 0 }, expected: true }
  ],
  source: `public boolean carPooling(int[][] trips, int capacity) { // 判断全部行程是否都能满足。
    int last = 0; // 空行程时只需一个占位站。
    for (int[] trip : trips) last = Math.max(last, trip[2]); // 找出最远的下车站。
    long[] diff = new long[last + 1]; // #start 站号从零开始，因此长度要加一。
    for (int[] trip : trips) { // 每条记录依次为人数、上车点、下车点。
        diff[trip[1]] += trip[0]; // #on 从起点开始增加载客量。
        diff[trip[2]] -= trip[0]; // #off 到终点时该批乘客已下车。
    }
    long load = 0; // #seed 在首站前没有乘客。
    for (int stop = 0; stop <= last; stop++) { // 依站号顺序恢复载客量。
        load += diff[stop]; // #sum 同一站的上下车人数已经合并。
        if (load > capacity) return false; // #fail 任何一段超载都无法满足要求。
    }
    return true; // #ok 全程人数不超过允许容量。
}`,
  trace({ trips: raw, capacity: cap }, show) {
    const trips = raw as number[][], capacity = cap as number
    ensure(capacity >= 0, '车辆容量不能为负。')
    ensure(trips.every(row => row.length === 3 && row[0] > 0 && row[1] >= 0 && row[1] < row[2] && row[2] <= 1000),
      '每行应为 [正人数, 上车点, 下车点]，站号满足 0 ≤ 上车点 < 下车点 ≤ 1000。')
    const last = trips.reduce((n, trip) => Math.max(n, trip[2]), 0)
    const diff = Array<number>(last + 1).fill(0)
    const stops = last <= 20 ? indices(0, last + 1) : [...new Set(trips.flatMap(row => row.slice(1)))].sort((a, b) => a - b)
    const loads: (number | null)[] = stops.map(() => null)
    const view = (stop?: number, row?: number) => [
      grid(trips, row === undefined ? [] : [0, 1, 2].map(i => row + ',' + i), '行程 · 人数 / 上车 / 下车'),
      { ...grid([stops, stops.map(i => diff[i]), loads], stop === undefined ? [] : [0, 1, 2].map(i => i + ',' + stops.indexOf(stop)),
        last <= 20 ? '逐站累加' : '仅展示有上下车的站点'), rowLabels: ['站号', '净变动', '载客量'] }
    ]
    show('start', 'init', '建立差分表，同站的上下车变化相加。', { last, capacity }, view())
    for (const [i, trip] of trips.entries()) {
      const [count, from, to] = trip
      diff[from] += count
      show('on', 'write', '在 ' + from + ' 站增加 ' + count + ' 人。', { last, capacity, trip }, view(from, i))
      diff[to] -= count
      show('off', 'write', '在 ' + to + ' 站减少 ' + count + ' 人。', { last, capacity, trip }, view(to, i))
    }
    let load = 0
    show('seed', 'init', '差分写入完成，开始按站号累计。', { last, capacity, load }, view())
    for (let stop = 0; stop <= last; stop++) {
      load += diff[stop]
      const idx = stops.indexOf(stop)
      if (idx >= 0) {
        loads[idx] = load
        show('sum', 'update', stop + ' 站净变动 ' + diff[stop] + '，车内有 ' + load + ' 人。', { last, capacity, load, stop }, view(stop))
      }
      if (load > capacity) {
        show('fail', 'return', '在 ' + stop + ' 站超出容量 ' + (load - capacity) + ' 人，无法完成。', { last, capacity, load, stop }, view(stop))
        return false
      }
    }
    show('ok', 'return', '所有路段都未超载。', { last, capacity, load }, view())
    return true
  }
})

export const extras = [strStr, carPooling]
