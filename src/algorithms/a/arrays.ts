import { array, define, ensure, fitsInt, grid, indices } from './shared'

const maxSubArray = define({
  id: 53, title: '最大子数组和', slug: 'maximum-subarray', topic: '动态规划', difficulty: '中等',
  params: [['nums', 'int[]']], method: 'maxSubArray',
  principle: '把连续性转化为“必须在 i 结束”的约束。以 i 结尾的非空区间，要么只取当前数，要么把当前数接在上一个最优后缀后面。',
  variables: { end: '严格以当前位置结束的最优和', best: '到目前为止任意位置结束的最大和', i: '新增的右端位置' },
  invariant: '处理完位置 i，end 是 nums[0..i] 的最大非空后缀和，best 是前 i+1 项中任意非空连续子数组的最大和。',
  dp: [
    '定义 dp[i] 为必须以 nums[i] 结尾、长度至少为 1 的最大连续子数组和。',
    '转移 dp[i] = max(nums[i], dp[i−1] + nums[i])。若前一个后缀贡献为负，则从当前位置重新起步。',
    '初始化 dp[0] = nums[0]，全局最大值也从 nums[0] 开始，避免把空数组当成合法答案。',
    '按 i 从 1 到 n−1 遍历。每轮只依赖前一项，用 end 保存它即可。',
    '返回全部 dp[i] 中的最大值 best。以 [−2,1,−3] 为例，各状态为 −2、1、−2，结果为 1。'
  ],
  time: 'O(n)。每加入一个数只做一次延长或重开决策，并更新一次全局最大值。',
  space: 'O(1)。上一状态可以被新状态覆盖，无需完整 dp 数组。画布额外记录历史状态用于讲解。',
  mistakes: '把 best 初始化成 0 会在全负数组中误选空区间。end 是局部最优，返回最后一项会漏掉更早结束的最优段。',
  boundary: '要求至少一个数。单元素直接返回自身。全负数应取其中最大值。中间和须在 int 范围内。',
  interview: '我先限制子数组必须以当前元素结尾，从而只需在延长和重开之间比较。最后在所有结束位置取最大值，再把状态压缩成单个变量。',
  template: 'int end = nums[0], best = end;\nfor (int i = 1; i < nums.length; i++) {\n    end = Math.max(nums[i], end + nums[i]);\n    best = Math.max(best, end);\n}\nreturn best;',
  examples: [
    { input: { nums: [-2, 1, -3, 4, -1, 2, 1, -5, 4] }, expected: 6 },
    { input: { nums: [-5, -2, -7] }, expected: -2 },
    { input: { nums: [1] }, expected: 1 },
    { input: { nums: [5, 4, -1, 7, 8] }, expected: 23 }
  ],
  source: `public int maxSubArray(int[] nums) { // 求非空连续子数组的最大和。
    int end = nums[0], best = end; // #start 只有首项可选，局部和全局最优都等于它。
    for (int i = 1; i < nums.length; i++) { // 按下标递增顺序计算。
        end = Math.max(nums[i], end + nums[i]); // #step 在从头开始和接续最优后缀之间选择。
        best = Math.max(best, end); // #best 比较所有可能的结束位置。
    }
    return best; // #end 全局最大值不要求以末项结尾。
}`,
  trace({ nums: raw }, show) {
    const nums = raw as number[]
    ensure(nums.length, '非空子数组至少需要一个元素。')
    let end = nums[0], best = end, start = 0
    let segment: [number, number] = [0, 0]
    const dp: (number | null)[] = nums.map(() => null)
    dp[0] = end
    const view = (i?: number) => [
      array(nums, { range: i === undefined ? segment : [start, i], settled: indices(segment[0], segment[1] + 1),
        ...(i === undefined ? {} : { active: [i], pointers: { i } }) }),
      array(dp, { kind: 'dp', title: '各位置结尾的最大和 · 观察用', active: i === undefined ? [] : [i] })
    ]
    show('start', 'init', '首个非空子数组只能取 ' + end + '。', { end, best }, view(0))
    for (let i = 1; i < nums.length; i++) {
      const extend = fitsInt(end + nums[i]), reset = end < 0
      if (reset) start = i
      dp[i] = end = Math.max(nums[i], extend)
      show('step', 'transition', '重开为 ' + nums[i] + '，延长为 ' + extend + '，选择' + (reset ? '重开。' : '延长。'), { i, end, best }, view(i))
      if (end > best) segment = [start, i]
      best = Math.max(best, end)
      show('best', 'update', '已知最优区间 [' + segment.join(', ') + ']，和为 ' + best + '。', { i, end, best }, view(i))
    }
    show('end', 'return', '最优连续段的和为 ' + best + '。', { end, best }, view())
    return best
  }
})

const mergeIntervals = define({
  id: 56, title: '合并区间', slug: 'merge-intervals', topic: '区间合并', difficulty: '中等',
  params: [['intervals', 'int[][]']], method: 'merge',
  principle: '按起点升序排列后，当前区间若能和已有结果相交，必然只需尝试最后一段。存在交集时扩展终点，出现间隙时开启新段。',
  variables: { intervals: '按起点排序的闭区间', merged: '已经合并的区间序列', a: '当前输入区间', last: '结果中的最后一段' },
  invariant: '扫描前缀对应的结果已按起点排序、彼此不相交，且并集与该前缀完全相同。除最后一段外，已输出段不会再变化。',
  time: 'O(n log n)。排序是主要开销；单次扫描中每个区间最多追加或更新一次。',
  space: 'O(n)。对象数组排序可能使用线性临时空间，返回结果中至多 n 个闭区间。',
  mistakes: '端点相同的两个闭区间也相交。更新右端要取最大值，否则被包含的小区间可能意外缩短结果。排序不要直接用两个起点相减。',
  boundary: '每个区间恰有两个端点，左端不超过右端。允许负坐标、单点、完全包含关系和空输入。',
  interview: '先排序把任意两段相交的问题变成只看最后一段。新起点一旦大于上一终点，更晚的起点也无法再连接那段，可以放心封存。',
  template: 'Arrays.sort(intervals, Comparator.comparingInt(a -> a[0]));\nfor (int[] a : intervals) {\n    if (merged.isEmpty() || merged.getLast()[1] < a[0]) merged.add(a.clone());\n    else merged.getLast()[1] = Math.max(merged.getLast()[1], a[1]);\n}',
  examples: [
    { input: { intervals: [[1, 3], [2, 6], [8, 10], [15, 18]] }, expected: [[1, 6], [8, 10], [15, 18]] },
    { input: { intervals: [[4, 5], [1, 4]] }, expected: [[1, 5]] },
    { input: { intervals: [[1, 8], [2, 3], [8, 9]] }, expected: [[1, 9]] },
    { input: { intervals: [] }, expected: [] }
  ],
  source: `public int[][] merge(int[][] intervals) { // 返回并集的一组互不重叠的闭区间。
    Arrays.sort(intervals, Comparator.comparingInt(a -> a[0])); // #sort 只比较左端点，避免减法溢出。
    List<int[]> merged = new ArrayList<>(); // 用动态数组保存已合并区间。
    for (int[] a : intervals) { // 以起点非递减顺序扫描。
        if (merged.isEmpty() || merged.get(merged.size() - 1)[1] < a[0]) { // #check 前面没有区间或出现严格间隙。
            merged.add(a.clone()); // #add 复制端点，防止修改输入行的内容。
        } else { // 当前闭区间与末段有公共点。
            int[] last = merged.get(merged.size() - 1); // 取得唯一可能受影响的末段。
            last[1] = Math.max(last[1], a[1]); // #extend 保留两个区间中更靠右的终点。
        }
    }
    return merged.toArray(new int[0][]); // #end 转回二维数组。
}`,
  trace({ intervals: raw }, show) {
    const intervals = raw as number[][], merged: number[][] = []
    ensure(intervals.every(a => a.length === 2 && a[0] <= a[1]), '每个区间应为 [左端, 右端]，左端不能超过右端。')
    const view = (i?: number) => [
      { ...grid(intervals, i === undefined ? [] : [i + ',0', i + ',1'], '已排序的闭区间'), colLabels: ['左端', '右端'] },
      { ...grid(merged, merged.length ? [(merged.length - 1) + ',0', (merged.length - 1) + ',1'] : [], '合并结果'), colLabels: ['左端', '右端'] }
    ]
    intervals.sort((a, b) => a[0] - b[0])
    show('sort', 'init', '按左端点递增排列，后续只需检查结果末段。', {}, view())
    for (let i = 0; i < intervals.length; i++) {
      const a = intervals[i], last = merged[merged.length - 1]
      const separate = !last || last[1] < a[0]
      show('check', 'compare', !last ? '还没有已合并段。' : separate ? '当前左端超过上一个终点。' : '当前区间与上一段相交或相接。', { a }, view(i))
      if (separate) {
        merged.push([...a])
        show('add', 'push', '另起一段 [' + a.join(', ') + ']。', { a }, view(i))
      } else {
        const old = last[1]
        last[1] = Math.max(old, a[1])
        show('extend', 'write', '末段右端取 max(' + old + ', ' + a[1] + ') = ' + last[1] + '。', { a, last }, view(i))
      }
    }
    show('end', 'return', '整理出 ' + merged.length + ' 个互不重叠的区间。', { '段数': merged.length }, view())
    return merged
  }
})

const rotate = define({
  id: 189, title: '轮转数组', slug: 'rotate-array', topic: '数组', difficulty: '中等',
  params: [['nums', 'int[]'], ['k', 'int']], method: 'simulate',
  principle: '把数组分成 A 和长度为 k 的后缀 B。整体翻转得到逆序 B、逆序 A，再分别翻转这两块，就会得到所需的 B、A。',
  variables: { n: '数组长度', k: '向右轮转的有效步数', l: '反转区间左指针', r: '反转区间右指针', t: '交换临时值' },
  invariant: '反转时 [l, r] 之外的当前段元素都已放到镜像位置。一整块被反转两次后，块内相对顺序保持不变。',
  time: 'O(n)。一次翻转 n 项，再翻转长度为 k 和 n−k 的两块，访问总量与 2n 成正比。',
  space: 'O(1)。三次顺序调用同一个反转辅助方法，只需两个指针和临时交换变量。',
  mistakes: '先把 k 对 n 取余，避免下标越界。传入闭区间时第一段的右端应为 k−1，第二段从 k 开始。',
  boundary: '空数组直接返回以避免对零取余。k 必须非负。k 是数组长度的整数倍时不做交换。原题提交 rotate，演示入口返回修改后的数组。',
  interview: '我把轮转理解为两段交换位置，靠整体反转交换块序，再靠两次局部反转恢复每块的内部顺序。',
  template: 'if (nums.length == 0) return;\nk %= nums.length;\nreverse(nums, 0, nums.length - 1);\nreverse(nums, 0, k - 1);\nreverse(nums, k, nums.length - 1);',
  examples: [
    { input: { nums: [1, 2, 3, 4, 5, 6, 7], k: 3 }, expected: [5, 6, 7, 1, 2, 3, 4] },
    { input: { nums: [-1, -100, 3, 99], k: 6 }, expected: [3, 99, -1, -100] },
    { input: { nums: [1, 2], k: 0 }, expected: [1, 2] },
    { input: { nums: [], k: 2 }, expected: [] }
  ],
  source: `public void rotate(int[] nums, int k) { // 将原数组向右轮转 k 位。
    int n = nums.length; // #start 记录数组长度。
    if (n == 0) return; // #empty 避免除零。
    k %= n; // #mod 每轮转 n 次都会回到原状。
    if (k == 0) return; // #skip 没有有效位移时直接结束。
    reverse(nums, 0, n - 1); // #all 交换前后两块的位置，块内也会反转。
    reverse(nums, 0, k - 1); // #first 恢复原后缀的内部顺序。
    reverse(nums, k, n - 1); // #second 恢复原前缀的内部顺序。
}

private void reverse(int[] nums, int l, int r) { // 在闭区间内原地反转。
    while (l < r) { // #test 剩下一格或没有元素时结束。
        int t = nums[l]; // 暂存左值。
        nums[l] = nums[r]; // 右值写到左端。
        nums[r] = t; // #swap 交换完成。
        l++; // 左边界内移。
        r--; // #move 右边界内移。
    }
}

public int[] simulate(int[] nums, int k) { // 教学入口。
    rotate(nums, k); // #call 调用原题方法。
    return nums; // #end 返回原地轮转结果。
}`,
  trace({ nums: raw, k: input }, show) {
    const nums = raw as number[], n = nums.length, stack = ['simulate()', 'rotate()']
    let k = input as number
    ensure(k >= 0, '轮转步数不能为负数。')
    show('call', 'call', '将数组向右轮转 ' + k + ' 步。', { k }, [array(nums)])
    show('start', 'init', '原数组长度为 ' + n + '。', { n, k }, [array(nums)], stack)
    const reverse = (a: number, b: number, anchor: string, text: string) => {
      let l = a, r = b
      const calls = [...stack, 'reverse(' + a + ', ' + b + ')']
      const view = () => [array(nums, { range: [a, b], active: l < r ? [l, r] : [], pointers: { l, r } })]
      show(anchor, 'call', text, { n, k }, [array(nums, { range: [a, b] })], stack)
      while (l < r) {
        show('test', 'compare', '需要交换位置 ' + l + ' 和 ' + r + '。', { l, r }, view(), calls)
        const t = nums[l]
        nums[l] = nums[r]
        nums[r] = t
        show('swap', 'swap', '交换镜像位置上的两个值。', { l, r, t }, view(), calls)
        l++
        r--
        show('move', 'move', '两指针向内各走一步。', { l, r, t }, view(), calls)
      }
      show('test', 'return', '区间 [' + a + ', ' + b + '] 反转完毕。', { l, r }, view(), calls)
    }
    if (!n) {
      show('empty', 'return', '空数组无需调整。', { n, k }, [array(nums)], stack)
    } else {
      k %= n
      show('mod', 'update', '去掉整圈后有效步数为 ' + k + '。', { n, k }, [array(nums)], stack)
      if (k === 0) {
        show('skip', 'return', '完整轮转后顺序不变。', { n, k }, [array(nums)], stack)
      } else {
        reverse(0, n - 1, 'all', '先反转整个数组，把后缀移到前面。')
        reverse(0, k - 1, 'first', '再反转前 ' + k + ' 个元素。')
        reverse(k, n - 1, 'second', '反转剩下的 ' + (n - k) + ' 项。')
      }
    }
    show('end', 'return', '轮转结束，两块的相对位置已交换。', { k: input }, [array(nums)])
    return nums
  }
})

const product = define({
  id: 238, title: '除自身以外数组的乘积', slug: 'product-of-array-except-self', topic: '前缀和', difficulty: '中等',
  params: [['nums', 'int[]']], method: 'productExceptSelf',
  principle: '位置 i 的答案等于其左侧全部元素之积乘以右侧全部元素之积。先从左往右把左积存进答案数组，再反向扫描并乘上滚动维护的右积。',
  variables: { ans: '第一趟保存严格左积，第二趟逐个改为最终答案', right: '当前下标右侧所有元素的乘积', i: '正在计算的位置' },
  invariant: '第一趟结束后 ans[i] 是 [0, i) 上的乘积。第二趟处理位置 i 之前，right 是 (i, n) 上的乘积，右侧答案都已完成。',
  time: 'O(n)。先扫描 n−1 个位置建立左积，再倒序扫描 n 个位置补上右积。',
  space: '不计返回数组为 O(1)。右侧信息用一个标量维护，不需要再开后缀数组。',
  mistakes: '先写答案再更新 right，否则会乘上自身。不能用总积除当前值的办法处理零，题目也明确禁用除法。',
  boundary: '空积取 1，单元素返回 [1]。一个零只可能让零所在下标保留非零答案，两个零则全为零。前后缀与答案需适合 int。',
  interview: '利用乘法的结合律把需要排除的元素隔在两个积之间，第一趟复用输出数组存左积，第二趟用一个滚动右积即可处理零。',
  template: 'ans[0] = 1;\nfor (int i = 1; i < n; i++) ans[i] = ans[i - 1] * nums[i - 1];\nint right = 1;\nfor (int i = n - 1; i >= 0; i--) {\n    ans[i] *= right;\n    if (i > 0) right *= nums[i];\n}',
  examples: [
    { input: { nums: [1, 2, 3, 4] }, expected: [24, 12, 8, 6] },
    { input: { nums: [-1, 1, 0, -3, 3] }, expected: [0, 0, 9, 0, 0] },
    { input: { nums: [0, 4, 0] }, expected: [0, 0, 0] },
    { input: { nums: [5] }, expected: [1] }
  ],
  source: `public int[] productExceptSelf(int[] nums) { // 不使用除法计算排除自身的乘积。
    int n = nums.length; // 记录总长度。
    int[] ans = new int[n]; // #start 用返回数组暂存左积。
    if (n == 0) return ans; // #empty 空数组无需初始化首项。
    ans[0] = 1; // #seed 第一个位置左侧为空，空积等于一。
    for (int i = 1; i < n; i++) { // 依次构造严格左积。
        ans[i] = ans[i - 1] * nums[i - 1]; // #prefix 当前左积等于上一左积乘上前一项。
    }
    int right = 1; // #right 初始在最右侧，同样使用空积。
    for (int i = n - 1; i >= 0; i--) { // 从后向前补齐答案。
        ans[i] *= right; // #answer 左积乘以严格右积，排除当前项。
        if (i > 0) right *= nums[i]; // #suffix 只在后面有待处理位置时更新右积。
    }
    return ans; // #end 所有位置都已排除自身。
}`,
  trace({ nums: raw }, show) {
    const nums = raw as number[], n = nums.length, ans = Array<number>(n).fill(0)
    const view = (i?: number, done = n) => [
      array(nums, i === undefined ? {} : { active: [i], pointers: { i } }),
      array(ans, { title: '左积 → 最终答案', active: i === undefined ? [] : [i], settled: indices(done, n) })
    ]
    show('start', 'init', '先从左向右计算严格左积。', { n }, view())
    if (!n) {
      show('empty', 'return', '输入为空。', { n }, view())
      return []
    }
    ans[0] = 1
    show('seed', 'write', '最左一项左边没有数，空积为 1。', { n }, view(0))
    for (let i = 1; i < n; i++) {
      ans[i] = fitsInt(ans[i - 1] * nums[i - 1])
      show('prefix', 'write', '左积为 ' + ans[i - 1] + ' × ' + nums[i - 1] + ' = ' + ans[i] + '。', { n, i }, view(i))
    }
    let right = 1
    show('right', 'init', '改为反向扫描，右积从 1 开始。', { n, right }, view())
    for (let i = n - 1; i >= 0; i--) {
      const left = ans[i]
      ans[i] = fitsInt(left * right)
      show('answer', 'write', '位置 ' + i + ' 的答案为 ' + left + ' × ' + right + ' = ' + ans[i] + '。', { n, i, right }, view(i, i))
      if (i > 0) {
        right = fitsInt(right * nums[i])
        show('suffix', 'update', '将当前值纳入下一轮右积，得到 ' + right + '。', { n, i, right }, view(i, i))
      }
    }
    show('end', 'return', '左右两侧乘积已合并。', { n, right }, view(undefined, 0))
    return ans
  }
})

const missingPositive = define({
  id: 41, title: '缺失的第一个正数', slug: 'first-missing-positive', topic: '数组', difficulty: '困难',
  params: [['nums', 'int[]']], method: 'firstMissingPositive',
  principle: '长度 n 的数组最多装下 n 个不同正整数，因此答案只可能在 1 到 n+1 之间。利用原数组作为下标表，尽量把数 x 放到位置 x−1，再寻找首个错位。',
  variables: { n: '数组长度', i: '当前整理或检查的位置', j: '当前数的归位目标', t: '交换前的当前值' },
  invariant: '每次交换至少让一个数到达唯一正确槽位。已经放对的数不会再被其他值挤走，因此所有交换次数总和不超过 n。',
  time: 'O(n)。外层固定扫描 n 项，每次成功交换都永久增加一个正确槽位，最后再线性检查一次。',
  space: 'O(1)。直接在输入上交换，把“是否出现”的信息编码到原数组。',
  mistakes: '交换后要继续检查刚换回来的数。必须先限制数值范围再索引，并在目标位置已有相同值时停止，否则重复值会造成死循环。',
  boundary: '忽略零、负数以及超过 n 的数。空数组返回 1；若从 1 到 n 都已归位，则返回 n+1。',
  interview: '先靠抽屉原理缩小答案范围，再把数组自身当成存在性表。每次交换都能固定一个位置，解释了内层循环为何不会使总时间变成平方级。',
  template: 'for (int i = 0; i < n; i++) {\n    while (nums[i] >= 1 && nums[i] <= n && nums[nums[i] - 1] != nums[i]) {\n        int j = nums[i] - 1, t = nums[i];\n        nums[i] = nums[j]; nums[j] = t;\n    }\n}\nfor (int i = 0; i < n; i++) if (nums[i] != i + 1) return i + 1;\nreturn n + 1;',
  examples: [
    { input: { nums: [3, 4, -1, 1] }, expected: 2 },
    { input: { nums: [1, 2, 0] }, expected: 3 },
    { input: { nums: [1, 1] }, expected: 2 },
    { input: { nums: [1, 2, 3] }, expected: 4 }
  ],
  source: `public int firstMissingPositive(int[] nums) { // 原地标记哪些正整数出现过。
    int n = nums.length; // #start 只有 1 到 n 需要占据槽位。
    for (int i = 0; i < n; i++) { // 整理每个位置。
        while (nums[i] >= 1 && nums[i] <= n && nums[nums[i] - 1] != nums[i]) { // #check 有效且目标槽位尚未存放这个数时继续交换。
            int j = nums[i] - 1, t = nums[i]; // #target 先保存目标位置，避免交换后目标发生变化。
            nums[i] = nums[j]; // 把目标位置的旧值换回来，下一轮继续检查它。
            nums[j] = t; // #swap 将当前值放回正确槽位。
        }
    }
    for (int i = 0; i < n; i++) { // 按正整数从小到大的顺序检查。
        if (nums[i] != i + 1) return i + 1; // #missing 第一个错位就是缺失的最小正整数。
    }
    return n + 1; // #end 前 n 个正数都出现时，下一项必然缺失。
}`,
  trace({ nums: raw }, show) {
    const nums = raw as number[], n = nums.length
    const view = (i?: number, j?: number) => [
      array(nums, { settled: nums.flatMap((x, k) => x === k + 1 ? [k] : []), ...(i === undefined ? {} : {
        active: j === undefined ? [i] : [i, j], pointers: j === undefined ? { i } : { i, j }
      }) }),
      array(indices(1, n + 1), { title: '理想槽位中的值 · 观察用', active: i === undefined ? [] : [i] })
    ]
    show('start', 'init', '把有效数 x 放到槽位 x−1。', { n }, view())
    for (let i = 0; i < n; i++) {
      for (;;) {
        const t = nums[i], j = t - 1
        const valid = t >= 1 && t <= n, swap = valid && nums[j] !== t
        show('check', 'compare', !valid ? t + ' 超出槽位范围。' : swap ? t + ' 仍可归位。' : '目标槽位已经有相同值。', { n, i }, view(i))
        if (!swap) break
        show('target', 'move', '数 ' + t + ' 应放到下标 ' + j + '。', { n, i, j, t }, view(i, j))
        nums[i] = nums[j]
        nums[j] = t
        show('swap', 'swap', '完成归位，继续检查刚换回的 ' + nums[i] + '。', { n, i, j, t }, view(i, j))
      }
    }
    for (let i = 0; i < n; i++) {
      const miss = nums[i] !== i + 1
      show('missing', miss ? 'return' : 'compare', miss ? '首个空缺是 ' + (i + 1) + '。' : (i + 1) + ' 已归位。', { n, i }, view(i))
      if (miss) return i + 1
    }
    show('end', 'return', '所有槽位都正确，答案是 ' + (n + 1) + '。', { n }, view())
    return n + 1
  }
})

export const ordinary = [maxSubArray, mergeIntervals, rotate, product, missingPositive]
