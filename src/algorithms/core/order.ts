import type { Json, View, NodeItem, Edge } from '../../engine/types'
import { array, ascending, define, ensure, indices } from '../a/shared'

export const binarySearch = define({
  id: 704,
  title: '二分查找',
  slug: 'binary-search',
  topic: '二分查找',
  difficulty: '简单',
  params: [
    ['nums', 'int[]'],
    ['target', 'int'],
  ],
  method: 'search',
  principle:
    '在有序数组上排除不可能的半边。这里寻找第一个不小于 target 的位置，再判断是否相等。有重复值时也能稳定返回最左下标。',
  variables: {
    left: '候选区间的第一格',
    right: '候选区间右侧第一格，不参与比较',
    mid: '本轮检查的位置',
    target: '需要定位的数值',
  },
  invariant:
    '始终保持 [0, left) 全部小于目标，[right, n) 全部大于或等于目标。候选区间是 [left, right)。两端重合时，left 就是插入点。',
  time: 'O(log n)。每次比较后，未决长度至多是原来的一半，最多执行 ⌊log₂ n⌋ + 1 轮。',
  space: 'O(1)。只有边界、目标和中点，未复制候选区间。',
  mistakes:
    '右边界不包含在区间内，向左收缩要写 right = mid。循环结束时 left 可能等于 n，访问前必须检查。',
  boundary: '空数组、单个元素、目标在两端外侧以及重复元素。输入必须非递减。',
  interview:
    '我先找第一个满足 nums[i] ≥ target 的位置。比目标小就连同中点排除，否则保留中点作为可能的插入位置。最后检验插入点上的值。',
  template: `int l = 0, r = nums.length;
while (l < r) {
    int m = l + (r - l) / 2;
    if (nums[m] < target) l = m + 1;
    else r = m;
}
return l < nums.length && nums[l] == target ? l : -1;`,
  examples: [
    { input: { nums: [2, 5, 8, 12, 16, 23, 38, 42, 56, 72], target: 16 }, expected: 4 },
    { input: { nums: [1, 3, 4, 9], target: 10 }, expected: -1 },
    { input: { nums: [2, 2, 2, 5], target: 2 }, expected: 0 },
    { input: { nums: [], target: 1 }, expected: -1 },
  ],
  source: `public int search(int[] nums, int target) { // 返回目标的最左下标，找不到时返回 -1。
    int left = 0, right = nums.length; // #start 右端越过最后一个有效下标。
    while (left < right) { // #test 只要候选区间非空就能继续折半。
        int mid = left + (right - left) / 2; // #mid 先求差，避免两个大下标相加溢出。
        if (nums[mid] < target) { // #check 中点左侧都不大于它。
            left = mid + 1; // #left 中点确定过小，连同左半边一起排除。
        } else { // 中点可能是最靠左的匹配位置。
            right = mid; // #right 记录这个上界，继续向左找。
        }
    }
    return left < nums.length && nums[left] == target ? left : -1; // #end 先检查下标，再验证相等。
}`,
  trace({ nums: n, target: t }, show) {
    const nums = n as number[],
      target = t as number
    ascending(nums)
    let left = 0,
      right = nums.length
    const vars = (mid?: number) =>
      mid === undefined
        ? ({ left, right, target } as Record<string, Json>)
        : { left, right, mid, target }
    const views = (mid?: number, answer?: number): View[] => [
      array(nums, {
        pointers: mid === undefined ? ({ left, right } as Record<string, number>) : { left, right, mid },
        muted: [...indices(0, left), ...indices(right, nums.length)].filter((i) => i !== answer),
        range: [left, right - 1],
        active: mid === undefined ? [] : [mid],
        settled: answer !== undefined && answer !== -1 ? [answer] : [],
      }),
    ]
    show('start', 'init', `在左闭右开区间 [0, ${right}) 中查找 ${target}。`, vars(), views())
    while (left < right) {
      show('test', 'compare', `候选区间还有 ${right - left} 个数，继续折半。`, vars(), views())
      const mid = left + Math.floor((right - left) / 2)
      show('mid', 'read', `取中点 ${mid}，读出 nums[${mid}] = ${nums[mid]}。`, vars(mid), views(mid))
      const smaller = nums[mid] < target
      show(
        'check',
        'compare',
        `${nums[mid]} ${smaller ? '<' : '≥'} ${target}，${smaller ? '排除中点及左侧。' : '把中点作为新的右边界。'}`,
        vars(mid),
        views(mid),
      )
      if (smaller) left = mid + 1
      else right = mid
      show(
        smaller ? 'left' : 'right',
        'move',
        `${smaller ? 'left' : 'right'} 移到 ${smaller ? left : right}。新区间为 [${left}, ${right})。`,
        vars(mid),
        views(),
      )
    }
    show('test', 'compare', '左右边界重合，二分结束。', vars(), views())
    const result = nums[left] === target ? left : -1
    show(
      'end',
      'return',
      result < 0 ? '插入点越界或数值不同，返回 -1。' : '找到最左侧匹配，下标为 ' + result + '。',
      { ...vars(), result },
      views(undefined, result),
    )
    return result
  },
})

export const quickSort = define({
  id: 912,
  title: '快速排序',
  slug: 'sort-an-array',
  topic: '排序',
  difficulty: '中等',
  params: [['nums', 'int[]']],
  method: 'sortArray',
  principle:
    '用区间中间元素的值作基准，扫描一次把元素分到小于、等于和大于基准的三个区域。重复值一次归位，两个外侧子区间独立递归。',
  variables: {
    lo: '当前区间起点',
    hi: '当前区间终点的下一位',
    pivot: '本轮基准值，交换后仍保持不变',
    lt: '等值区的左端',
    i: '下一格待分类的位置',
    gt: '大于区的左端，不在待分类区域内',
  },
  invariant:
    '[lo, lt) 小于基准，[lt, i) 等于基准，[i, gt) 还未检查，[gt, hi) 大于基准。每一轮未分类长度恰好减一。',
  time: '平均 O(n log n)。分区一次线性扫描，均衡时约 log₂ n 层。若反复选到极值，代价为 n + (n − 1) + …，最坏 O(n²)。全相同只扫描一轮。',
  space: '原地交换占 O(1)。递归调用栈平均 O(log n)，极端不均衡时为 O(n)。',
  mistakes:
    '交换右侧元素回来后不能立刻增加 i，因为换来的值尚未分类。基准必须保留为数值，不能每次重新读取原位置。',
  boundary:
    '空数组和单元素直接返回。包含负数、重复值或已经有序时仍能正确分区。教学动画对超长历史有上限。',
  interview:
    '我用三向划分减少重复元素触发的递归。每次把当前值划入一类，待处理区间缩短一格。最终等值段已经有序，只递归处理两侧。',
  template: `int p = a[lo + (hi - lo) / 2];
int lt = lo, i = lo, gt = hi;
while (i < gt) {
    if (a[i] < p) swap(a, lt++, i++);
    else if (a[i] > p) swap(a, i, --gt);
    else i++;
}
sort(a, lo, lt);
sort(a, gt, hi);`,
  examples: [
    {
      input: { nums: [42, 68, 24, 85, 16, 53, 31, 92, 47, 12, 76] },
      expected: [12, 16, 24, 31, 42, 47, 53, 68, 76, 85, 92],
    },
    { input: { nums: [3, -2, 3, 0, 3, -2] }, expected: [-2, -2, 0, 3, 3, 3] },
    { input: { nums: [7, 7, 7] }, expected: [7, 7, 7] },
    { input: { nums: [] }, expected: [] },
  ],
  source: `public int[] sortArray(int[] nums) { // 原地快速排序，返回同一个数组。
    sort(nums, 0, nums.length); // #start 首次调用覆盖整个数组。
    return nums; // #done 两侧递归都结束后数组已排好序。
}

private void sort(int[] a, int lo, int hi) { // #call 处理左闭右开区间 [lo, hi)。
    if (hi - lo < 2) return; // #base 至多一个元素时天然有序。
    int pivot = a[lo + (hi - lo) / 2]; // #pivot 保存基准值，之后交换不会改变它。
    int lt = lo, i = lo, gt = hi; // #ptr 初始没有元素被分类。
    while (i < gt) { // #test 只检查尚未处理的部分。
        if (a[i] < pivot) { // #less 尝试归入左侧。
            swap(a, lt++, i++); // #left 交换并让两个左侧游标前进。
        } else if (a[i] > pivot) { // #more 检查是否属于右侧。
            swap(a, i, --gt); // #right 收紧右边界，换回的元素留在原位继续检查。
        } else { // 既不小也不大，属于中间部分。
            i++; // #equal 等值区延长一格。
        }
    }
    sort(a, lo, lt); // #recurseL 递归排好所有较小值。
    sort(a, gt, hi); // #recurseR 递归排好所有较大值。
} // #finish 完成当前子区间并返回上一层。

private void swap(int[] a, int p, int q) { // 交换两个下标的值。
    int temp = a[p]; // 备份第一格，防止覆盖后丢失。
    a[p] = a[q]; // 把第二格放到第一格。
    a[q] = temp; // 把备份放入第二格。
}`,
  trace({ nums }, show) {
    const a = nums as number[]
    ensure(a.length <= 128, '快速排序教学最多展示 128 项。')
    const order = indices(0, a.length),
      fixed: number[] = [],
      nodes: NodeItem[] = [],
      edges: Edge[] = [],
      stack = ['sortArray(nums)']
    const exchange = (p: number, q: number) => {
      ;[a[p], a[q]] = [a[q], a[p]]
      ;[order[p], order[q]] = [order[q], order[p]]
    }
    const bars = (options: Partial<View> = {}) =>
      array(a, { title: '数组 nums', chart: 'bars', identities: order, settled: fixed, ...options })
    show('start', 'init', `对 ${a.length} 个元素进行三向快速排序。`, { nums: a }, [bars()], stack)
    function sort(lo: number, hi: number, parent?: string) {
      const id = String(nodes.length)
      const node: NodeItem = { id, label: `[${lo}, ${hi})` }
      nodes.push(node)
      if (parent !== undefined) edges.push({ from: parent, to: id, directed: true })
      stack.push(`sort(a, ${lo}, ${hi})`)
      const tree = (): View => ({ kind: 'recursion', title: '递归树', nodes, edges, active: [id] })
      const range: [number, number] = [lo, hi - 1]
      const init = () => [bars({ range }), tree()]
      show('call', 'call', `进入子区间 [${lo}, ${hi})，长度为 ${hi - lo}。`, { lo, hi }, init(), stack)
      if (hi - lo < 2) {
        if (hi > lo) fixed.push(lo)
        show(
          'base',
          'return',
          hi === lo ? '空区间，无需交换。' : '单个元素已在最终位置。',
          { lo, hi },
          init(),
          stack,
        )
        stack.pop()
        return
      }
      const m = lo + Math.floor((hi - lo) / 2),
        pivot = a[m]
      node.detail = '基准 ' + pivot
      show(
        'pivot',
        'read',
        `选择中间位置 a[${m}] = ${pivot} 作为基准值。`,
        { lo, hi, pivot },
        [bars({ pivot, active: [m], range }), tree()],
        stack,
      )
      let lt = lo,
        i = lo,
        gt = hi
      const vars = () => ({ pivot, lt, i, gt, lo, hi })
      const scene = (active: number[] = []) => [
        bars({ range, pivot, pointers: { lt, i, gt }, active }),
        tree(),
      ]
      show('ptr', 'move', `lt 和 i 从 ${lo} 出发，gt 指向区间右端 ${hi}。`, vars(), scene([i]), stack)
      while (i < gt) {
        show(
          'less',
          'compare',
          `比较 a[${i}] = ${a[i]} 与基准 ${pivot}，${a[i] < pivot ? '当前值更小，放入左侧。' : '当前值不小于基准。'}`,
          vars(),
          scene([i]),
          stack,
        )
        if (a[i] < pivot) {
          const p = lt,
            q = i
          exchange(lt++, i++)
          show(
            'left',
            p === q ? 'move' : 'swap',
            p === q
              ? '这一格已在左侧，lt 和 i 同步前进。'
              : `交换下标 ${p} 和 ${q}，扩展小于基准的区域。`,
            vars(),
            scene([p, q]),
            stack,
          )
        } else {
          show(
            'more',
            'compare',
            `${a[i]} ${a[i] > pivot ? '>' : '='} ${pivot}，${a[i] > pivot ? '需要移到右侧。' : '保留在等值区。'}`,
            vars(),
            scene([i]),
            stack,
          )
          if (a[i] > pivot) {
            const v = a[i]
            exchange(i, --gt)
            show(
              'right',
              'swap',
              `把 ${v} 换到下标 ${gt}。${i < gt ? '继续检查换回的 ' + a[i] + '。' : '待处理区间已空。'}`,
              vars(),
              scene([i, gt]),
              stack,
            )
          } else {
            i++
            show('equal', 'move', '当前值等于基准，i 右移一格。', vars(), scene([i - 1]), stack)
          }
        }
      }
      fixed.push(...indices(lt, gt))
      show(
        'test',
        'update',
        `待分类区为空，区间 [${lt}, ${gt}) 中的基准值已归位。`,
        vars(),
        scene(),
        stack,
      )
      show('recurseL', 'call', `处理左侧 [${lo}, ${lt})。`, vars(), scene(), stack)
      sort(lo, lt, id)
      show('recurseR', 'call', `处理右侧 [${gt}, ${hi})。`, vars(), scene(), stack)
      sort(gt, hi, id)
      show('finish', 'return', `区间 [${lo}, ${hi}) 排序完成，返回上一层。`, vars(), init(), stack)
      stack.pop()
    }
    sort(0, a.length)
    show(
      'done',
      'done',
      '所有分区均已完成，返回升序数组。',
      { nums: a },
      [bars(), { kind: 'recursion', title: '递归树', nodes, edges }],
      stack,
    )
    return a
  },
})
