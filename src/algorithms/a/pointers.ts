import { array, define, fitsInt, grid, indices, nonnegative } from './shared'

const moveZeroes = define({
  id: 283, title: '移动零', slug: 'move-zeroes', topic: '双指针', difficulty: '简单',
  params: [['nums', 'int[]']], method: 'simulate',
  principle: '用读指针寻找非零数，写指针指向最前面的空位。遇到非零数时与空位交换，读到的零会逐渐聚集在后面。适合原地、稳定过滤。',
  variables: { read: '正在检查的位置', write: '下一个非零元素应落到的位置', tmp: '交换时暂存的旧值' },
  invariant: '每轮开始时，[0, write) 恰好是已读部分按原顺序排列的非零数，[write, read) 只含零。',
  time: 'O(n)。read 从左到右访问每个位置一次，每轮至多交换一次。',
  space: 'O(1)。交换、读写指针只占用常数个变量，返回原数组引用。',
  mistakes: '把零和末尾元素交换会破坏非零数的相对顺序。读到零时不能推进写指针。',
  boundary: '全零时 write 不动，无零时两指针始终重合。原题提交 moveZeroes，演示入口 simulate 返回修改后的数组。',
  interview: '我维护一个已经稳定压缩的前缀和紧接其后的零区。遇到非零数便把它放进第一个零位，因此可以一趟完成。',
  template: 'int write = 0;\nfor (int read = 0; read < nums.length; read++) {\n    if (nums[read] == 0) continue;\n    int tmp = nums[write];\n    nums[write++] = nums[read];\n    nums[read] = tmp;\n}',
  examples: [
    { input: { nums: [0, 1, 0, 3, 12] }, expected: [1, 3, 12, 0, 0] },
    { input: { nums: [0, 0] }, expected: [0, 0] },
    { input: { nums: [-1, -2, 3] }, expected: [-1, -2, 3] },
    { input: { nums: [] }, expected: [] }
  ],
  source: `public void moveZeroes(int[] nums) { // 按原题要求修改输入数组。
    int write = 0; // #start 首个非零元素要写到下标 0。
    for (int read = 0; read < nums.length; read++) { // 依次扫描每个元素。
        if (nums[read] == 0) continue; // #check 遇到零只移动读指针。
        if (write != read) { // #different 跳过原地交换，减少写操作。
            int tmp = nums[write]; // #tmp 保存最左空位的零。
            nums[write] = nums[read]; // #write 把非零值写入空位。
            nums[read] = tmp; // #swap 在刚读过的位置补零。
        }
        write++; // #advance 已完成的非零前缀扩大一格。
    }
}

public int[] simulate(int[] nums) { // 教学入口，方便检查原地操作后的数组。
    moveZeroes(nums); // #call 调用原题方法。
    return nums; // #end 返回同一个数组。
}`,
  trace({ nums: raw }, show) {
    const nums = raw as number[], stack = ['simulate()', 'moveZeroes()']
    let write = 0
    const view = (read?: number) => [array(nums, {
      active: read === undefined ? [] : [read], settled: indices(0, write),
      pointers: read === undefined ? {} : { read, write }
    })]
    show('call', 'call', '进入原地移动过程。', {}, view())
    show('start', 'init', '非零前缀为空，写入位置从 0 开始。', { write }, view(), stack)
    for (let read = 0; read < nums.length; read++) {
      const zero = nums[read] === 0
      show('check', 'compare', zero ? '读到零，把它留作空位。' : '读到非零值 ' + nums[read] + '。', { read, write }, view(read), stack)
      if (zero) continue
      show('different', 'compare', write === read ? '读写位置重合，无需交换。' : '左侧已有空位，需要交换。', { read, write }, view(read), stack)
      if (write !== read) {
        const tmp = nums[write]
        show('tmp', 'read', '保存空位的零。', { tmp, write, read }, view(read), stack)
        nums[write] = nums[read]
        show('write', 'write', '将 ' + nums[read] + ' 追加到非零前缀。', { tmp, write, read }, view(read), stack)
        nums[read] = tmp
        show('swap', 'swap', '原读位置补零，交换完成。', { tmp, write, read }, view(read), stack)
      }
      write++
      show('advance', 'move', '前 ' + write + ' 项已按原序排好。', { write, read }, view(read), stack)
    }
    show('end', 'return', '非零元素共 ' + write + ' 个，剩余位置均为零。', {}, view())
    return nums
  }
})

const maxArea = define({
  id: 11, title: '盛最多水的容器', slug: 'container-with-most-water', topic: '双指针', difficulty: '中等',
  params: [['height', 'int[]']], method: 'maxArea',
  principle: '一对竖线所围的面积等于宽度乘以较短边高度。先取最宽的一对，计算后淘汰较短边，因为固定它再缩窄宽度不可能得到更大面积。',
  variables: { left: '候选左边界', right: '候选右边界', area: '两条竖线当前能围出的面积', best: '所有已检查边界对的最大面积' },
  invariant: '已经被指针排除的每一对边界，要么检查过，要么面积不超过 best。更优解只可能留在当前两端之间。',
  time: 'O(n)。每次比较将候选宽度减一，至多进行 n − 1 次。',
  space: 'O(1)。只保留两个边界与面积信息。',
  mistakes: '宽度是右下标减左下标，无需加一。移动高边无法提高水位上限。这里的内部高度不扣减面积。',
  boundary: '两边等高时可任意舍弃一边，此处移动左侧。少于两根竖线返回 0。高度非负，面积须在 int 范围内。',
  interview: '如果左边较矮，那么所有仍用左边且右边向内的组合，宽度更小、水位也不会更高。这样就能安全排除左边并保持线性复杂度。',
  template: 'while (left < right) {\n    best = Math.max(best, (right - left) * Math.min(height[left], height[right]));\n    if (height[left] <= height[right]) left++;\n    else right--;\n}',
  examples: [
    { input: { height: [1, 8, 6, 2, 5, 4, 8, 3, 7] }, expected: 49 },
    { input: { height: [1, 1] }, expected: 1 },
    { input: { height: [4, 3, 2, 1, 4] }, expected: 16 },
    { input: { height: [0, 0, 3] }, expected: 0 }
  ],
  source: `public int maxArea(int[] height) { // 返回两条竖线之间可容纳的最大面积。
    int left = 0, right = height.length - 1, best = 0; // #start 从最大间距出发。
    while (left < right) { // 至少有两条不同竖线时才能盛水。
        int area = (right - left) * Math.min(height[left], height[right]); // #area 短边决定水位上限。
        best = Math.max(best, area); // #best 在缩小候选区间之前更新最优值。
        if (height[left] <= height[right]) left++; // #left 左边不高于右边，淘汰它。
        else right--; // #right 右边更矮，淘汰右边。
    }
    return best; // #end 没有未处理的边界对。
}`,
  trace({ height: raw }, show) {
    const height = raw as number[]
    nonnegative(height, 'height')
    let left = 0, right = height.length - 1, best = 0
    let winners: number[] = []
    const view = (end = false) => [array(height, {
      title: '竖线高度 height', active: end ? winners : left < right ? [left, right] : [],
      settled: winners, muted: end ? [] : [...indices(0, left), ...indices(right + 1, height.length)],
      ...(!end && left < right ? { pointers: { left, right }, range: [left, right] as [number, number] } : {})
    })]
    show('start', 'init', '先尝试间距最大的两条边。', { left, right, best }, view())
    while (left < right) {
      const level = Math.min(height[left], height[right])
      const area = fitsInt((right - left) * level)
      show('area', 'compare', '宽度 ' + (right - left) + ' × 水位 ' + level + ' = ' + area + '。', { left, right, area, best }, view())
      if (area > best || !winners.length) winners = [left, right]
      best = Math.max(best, area)
      show('best', 'update', '已检查组合中最多可盛 ' + best + '。', { left, right, area, best }, view())
      if (height[left] <= height[right]) {
        left++
        show('left', 'move', '保留原左边只会让宽度缩小，故左指针右移。', { left, right, area, best }, view())
      } else {
        right--
        show('right', 'move', '右边更矮，向左寻找可能更高的边。', { left, right, area, best }, view())
      }
    }
    show('end', 'return', '候选区间耗尽，最大面积为 ' + best + '。', { left, right, best }, view(true))
    return best
  }
})

const threeSum = define({
  id: 15, title: '三数之和', slug: '3sum', topic: '双指针', difficulty: '中等',
  params: [['nums', 'int[]']], method: 'threeSum',
  principle: '先排序，再固定三元组中的最小值。剩余区间用左右指针根据总和符号调整，一次比较排除一批不可能的配对。按值跳过重复，避免用额外集合去重。',
  variables: { i: '固定的最小元素下标', left: '第二项的候选位置', right: '第三项的候选位置', sum: '当前三项的和，用 long 防溢出', ans: '确认的不重复三元组' },
  invariant: '固定 i 后，未排除的解都在 [left, right] 内。和过小时，与当前左值组合的其他右值只会更小，反之亦然。',
  time: 'O(n²)。排序 O(n log n)，每个固定位置的双指针共线性移动，合计 O(n²)。',
  space: '不计输出，排序通常使用 O(log n) 栈空间，双指针 O(1)。若有 k 个三元组，结果另占 O(k)。',
  mistakes: '不能在找到答案之前跳掉同值的第二项，否则漏掉 [-1, -1, 2]。三项相加前先把第一项提升为 long。',
  boundary: '不足三项直接得到空列表。全零只返回一次 [0, 0, 0]。最小值已为正时后面必无解。',
  interview: '排序后固定第一项，将问题化成有序两数之和。靠单调性移动指针，靠顺序跳过相同取值，分别解决效率和去重。',
  template: 'Arrays.sort(nums);\nfor (int i = 0; i + 2 < nums.length && nums[i] <= 0; i++) {\n    if (i > 0 && nums[i] == nums[i - 1]) continue;\n    int left = i + 1, right = nums.length - 1;\n    // 和小左移向右，和大右移向左，命中则记录并跳过同值\n}',
  examples: [
    { input: { nums: [-1, 0, 1, 2, -1, -4] }, expected: [[-1, -1, 2], [-1, 0, 1]] },
    { input: { nums: [0, 0, 0, 0] }, expected: [[0, 0, 0]] },
    { input: { nums: [0, 1, 1] }, expected: [] },
    { input: { nums: [-2, 0, 0, 2, 2] }, expected: [[-2, 0, 2]] }
  ],
  source: `public List<List<Integer>> threeSum(int[] nums) { // 收集按值不重复的零和三元组。
    Arrays.sort(nums); // #sort 升序排列，让两端移动具有单调性。
    List<List<Integer>> ans = new ArrayList<>(); // 创建答案列表。
    for (int i = 0; i + 2 < nums.length && nums[i] <= 0; i++) { // #fix 固定第一项，确保后面还有两项。
        if (i > 0 && nums[i] == nums[i - 1]) continue; // #skip 相同的第一项只处理一次。
        int left = i + 1, right = nums.length - 1; // #start 在未使用的后缀两端开始。
        while (left < right) { // 保证三个下标不同。
            long sum = (long) nums[i] + nums[left] + nums[right]; // #sum 提升为 long 再相加。
            if (sum < 0) left++; // #left 和过小，舍弃当前左值。
            else if (sum > 0) right--; // #right 和过大，舍弃当前右值。
            else { // 找到一种可行的值组合。
                ans.add(List.of(nums[i], nums[left], nums[right])); // #hit 按升序记录一次。
                int a = nums[left], b = nums[right]; // 保存要跳过的两个值。
                while (left < right && nums[left] == a) left++; // #skipL 跳过重复第二项。
                while (left < right && nums[right] == b) right--; // #skipR 跳过重复第三项。
            }
        }
    }
    return ans; // #end 不再有新的第一项。
}`,
  trace({ nums: raw }, show) {
    const nums = raw as number[], ans: number[][] = []
    const view = (i?: number, left?: number, right?: number) => [
      array(nums, i === undefined ? {} : left === undefined || right === undefined
        ? { pointers: { i }, active: [i] }
        : { pointers: { i, left, right }, active: [i, left, right] }),
      grid(ans, [], '不重复的三元组')
    ]
    nums.sort((a, b) => a - b)
    show('sort', 'init', '排序完成，右移左指针只会让和增大或不变。', {}, view())
    for (let i = 0; i + 2 < nums.length && nums[i] <= 0; i++) {
      show('fix', 'read', '固定最小值 ' + nums[i] + '。', { i }, view(i))
      if (i > 0 && nums[i] === nums[i - 1]) {
        show('skip', 'compare', '这个最小值已经枚举过。', { i }, view(i))
        continue
      }
      let left = i + 1, right = nums.length - 1
      show('start', 'move', '指向后缀两端，保证三个下标不同。', { i, left, right }, view(i, left, right))
      while (left < right) {
        const sum = nums[i] + nums[left] + nums[right]
        const vars = () => ({ i, left, right, sum })
        show('sum', 'compare', [nums[i], nums[left], nums[right]].join(' + ') + ' = ' + sum + '。', vars(), view(i, left, right))
        if (sum < 0) {
          left++
          show('left', 'move', '总和为负，提高第二项。', vars(), view(i, left, right))
        } else if (sum > 0) {
          right--
          show('right', 'move', '总和为正，减小第三项。', vars(), view(i, left, right))
        } else {
          const a = nums[left], b = nums[right]
          ans.push([nums[i], a, b])
          show('hit', 'write', '找到新的零和三元组，追加到结果。', vars(), view(i, left, right))
          while (left < right && nums[left] === a) {
            left++
            show('skipL', 'move', '跳过已记录的第二项 ' + a + '。', { ...vars(), a, b }, view(i, left, right))
          }
          while (left < right && nums[right] === b) {
            right--
            show('skipR', 'move', '跳过已记录的第三项 ' + b + '。', { ...vars(), a, b }, view(i, left, right))
          }
        }
      }
    }
    show('end', 'return', '共找到 ' + ans.length + ' 组不同的解。', { '组数': ans.length }, view())
    return ans
  }
})

const trap = define({
  id: 42, title: '接雨水', slug: 'trapping-rain-water', topic: '双指针', difficulty: '困难',
  params: [['height', 'int[]']], method: 'trap',
  principle: '一格能蓄水的高度由左右最高挡板的较小值决定。两端向内扫描，当左侧已知最高板较低，右侧已经足够高，就能直接结算当前左格，另一侧同理。',
  variables: { left: '最左未结算下标', right: '最右未结算下标', lm: '从左扫描到当前位置的最大高度', rm: '从右扫描到当前位置的最大高度', total: '已经结算的水量' },
  invariant: '每轮更新两侧最高板后，若 lm ≤ rm，当前左格右侧的真实最高板至少为 rm，所以左格水位恰为 lm。结算后区间外每一格的水量都已确定。',
  time: 'O(n)。每轮恰好结算一格，左右指针共移动 n 次。',
  space: 'O(1)。求解只用两端下标、最高板与总量。画布上的逐格水量仅供观察。',
  mistakes: '总水量取决于每一格的凹陷深度，不能直接把两端宽度乘以短板。先更新挡板高度再相减，避免负水量。',
  boundary: '少于三根柱、全等或单调排列时总量为零。只接受非负高度，累计水量须在 int 范围内。',
  interview: '从每格左右最高值的公式出发，观察到较低一侧的挡板已经能决定该侧水量，于是不用存整张前后缀最大值表。',
  template: 'while (left <= right) {\n    lm = Math.max(lm, height[left]);\n    rm = Math.max(rm, height[right]);\n    if (lm <= rm) total += lm - height[left++];\n    else total += rm - height[right--];\n}',
  examples: [
    { input: { height: [0, 1, 0, 2, 1, 0, 1, 3, 2, 1, 2, 1] }, expected: 6 },
    { input: { height: [4, 2, 0, 3, 2, 5] }, expected: 9 },
    { input: { height: [1, 2, 3] }, expected: 0 },
    { input: { height: [] }, expected: 0 }
  ],
  source: `public int trap(int[] height) { // 对每根柱所在位置单独计算积水。
    int left = 0, right = height.length - 1; // 未结算区间的两端。
    int lm = 0, rm = 0, total = 0; // #start 高度非负，零可作初始最高板。
    while (left <= right) { // 包含最后一个未处理位置。
        lm = Math.max(lm, height[left]); // #left 更新左侧最高板。
        rm = Math.max(rm, height[right]); // #right 更新右侧最高板。
        if (lm <= rm) { // #check 较低的一侧有足够高的对侧挡板。
            total += lm - height[left]; // #fillL 以左侧最高板为水面。
            left++; // #nextL 左端已结算。
        } else { // 右侧最高板较低。
            total += rm - height[right]; // #fillR 以右侧最高板为水面。
            right--; // #nextR 右端已结算。
        }
    }
    return total; // #end 所有位置均已处理。
}`,
  trace({ height: raw }, show) {
    const height = raw as number[], water: (number | null)[] = height.map(() => null)
    nonnegative(height, 'height')
    let left = 0, right = height.length - 1, lm = 0, rm = 0, total = 0
    const vars = () => ({ left, right, lm, rm, total })
    const view = (...active: number[]) => [
      array(height, { title: '柱高 height', active, pointers: left <= right ? { left, right } : {} }),
      array(water, { title: '每格积水 · 观察用', active, settled: water.flatMap((v, i) => v === null ? [] : [i]) })
    ]
    show('start', 'init', '从两端开始，逐格确定水位。', vars(), view())
    while (left <= right) {
      lm = Math.max(lm, height[left])
      show('left', 'update', '左侧已知最高板为 ' + lm + '。', vars(), view(left))
      rm = Math.max(rm, height[right])
      show('right', 'update', '右侧已知最高板为 ' + rm + '。', vars(), view(right))
      const useLeft = lm <= rm, i = useLeft ? left : right, level = Math.min(lm, rm)
      show('check', 'compare', useLeft ? '右侧足以挡水，结算左格。' : '左侧足以挡水，结算右格。', vars(), view(left, right))
      const amount = level - height[i]
      total = fitsInt(total + amount)
      water[i] = amount
      show(useLeft ? 'fillL' : 'fillR', 'write', '位置 ' + i + ' 可积水 ' + level + ' − ' + height[i] + ' = ' + amount + '。', vars(), view(i))
      if (useLeft) left++
      else right--
      show(useLeft ? 'nextL' : 'nextR', 'move', '未结算区间缩小一格。', vars(), view())
    }
    show('end', 'return', '所有凹陷填满，共接水 ' + total + '。', vars(), view())
    return total
  }
})

export const pointers = [moveZeroes, maxArea, threeSum, trap]
