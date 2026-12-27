import { array, define, ensure, indices, nonnegative } from '../a/shared'
import type { View } from '../../engine/types'

function jumps(nums: number[]) {
  nonnegative(nums)
  ensure(
    nums.every((n) => n <= 2147483647 - nums.length),
    '步长过大，i + nums[i] 会超出 int 范围。',
  )
}
export const jumpGame = define({
  id: 55,
  title: '跳跃游戏',
  slug: 'jump-game',
  topic: '贪心',
  difficulty: '中等',
  params: [['nums', 'int[]']],
  method: 'canJump',
  principle:
    '每个位置可以跳不超过给定步数的任意距离，因此所有能到达的位置组成连续前缀。用一个右端点概括这个前缀，逐个检查可达位置的最大贡献。',
  variables: { i: '正在考察的起跳点', far: '已知最远可达下标，可能越过终点' },
  invariant:
    '处理下标 i 前，从已扫描的可达点出发，能覆盖所有不超过 far 的合法下标。若 i > far，后面的任何位置都没有起跳机会。',
  time: 'O(n)。每个可达下标最多被检查一次，覆盖终点就能提前返回。',
  space: 'O(1)。只保留最远下标和扫描位置。',
  mistakes:
    '最大步数不要求恰好跳这么远。不要把当前位置的步数直接赋给 far，也不能从不可达的下标继续扩展。',
  boundary: '只有一个位置时已经到达。连续的零可能被跨过。教学扩展约定空数组没有终点，返回 false。',
  interview:
    '我维护可达前缀，访问每个位置前先检查它在前缀内，再用 i + nums[i] 扩张。扫描点一旦越过前缀就不可能补救。',
  template: `int far = 0;
for (int i = 0; i < nums.length; i++) {
    if (i > far) return false;
    far = Math.max(far, i + nums[i]);
    if (far >= nums.length - 1) return true;
}
return false;`,
  examples: [
    { input: { nums: [2, 3, 1, 1, 4] }, expected: true },
    { input: { nums: [3, 2, 1, 0, 4] }, expected: false },
    { input: { nums: [0] }, expected: true },
    { input: { nums: [0, 1] }, expected: false },
  ],
  source: `public boolean canJump(int[] nums) { // 判断是否存在到达最后位置的方案。
    int far = 0; // #init 非空时，起点在下标 0。
    for (int i = 0; i < nums.length; i++) { // 按起跳点从小到大依次扫描。
        if (i > far) return false; // #check 可达前缀外的第一个空隙无法跨过。
        far = Math.max(far, i + nums[i]); // #extend 合并当前跳跃能到达的终点。
        if (far >= nums.length - 1) return true; // #reach 能覆盖终点就不必再向后检查。
    }
    return false; // #empty 空数组没有可以到达的终点。
}`,
  trace({ nums: seq }, show) {
    const a = seq as number[]
    jumps(a)
    let far = 0
    const views = (i = 0): View[] => [
      array(a, {
        pointers: { i, far: Math.min(far, a.length) },
        active: [i],
        range: [0, Math.min(far, a.length - 1)],
        settled: indices(0, i),
      }),
    ]
    show('init', 'init', '从起点出发，最远可达下标为 0。', { far }, views())
    for (let i = 0; i < a.length; i++) {
      if (i > far) {
        show(
          'check',
          'return',
          `下标 ${i} 超出可达边界 ${far}，出现无法跨越的空隙。`,
          { i, far },
          views(i),
        )
        return false
      }
      show('check', 'compare', `${i} ≤ ${far}，可以从这里起跳。`, { i, far }, views(i))
      const before = far
      far = Math.max(far, i + a[i])
      show(
        'extend',
        'update',
        `max(${before}, ${i} + ${a[i]}) = ${far}，更新可达边界。`,
        { i, far },
        views(i),
      )
      if (far >= a.length - 1) {
        show('reach', 'return', '可达范围覆盖了终点，返回 true。', { i, far }, views(i))
        return true
      }
    }
    show('empty', 'return', '没有起点，返回 false。', { far }, views())
    return false
  },
})

export const jumpGameII = define({
  id: 45,
  title: '跳跃游戏 II',
  slug: 'jump-game-ii',
  topic: '贪心',
  difficulty: '中等',
  params: [['nums', 'int[]']],
  method: 'jump',
  principle:
    '把能在同样跳数内到达的位置看作一层。扫描当前层时统计下一层能到达的最远位置。到达层尾才增加跳数，相当于只保留层边界的广度优先搜索。',
  variables: {
    end: '已用 jumps 次跳跃可达的右端点',
    far: '再跳一次可到的最远位置',
    i: '正在枚举的起跳位置',
    jumps: '已跨过的层数',
  },
  invariant:
    '每次进入新一层，[0, end] 中的下标都能在 jumps 步之内到达。在扫描完 end 之前不能确定下一层的最终边界。',
  time: 'O(n)。各层扫描的下标互不重叠，末尾位置不参与起跳。',
  space: 'O(1)。用两个边界代替广度优先搜索的队列。',
  mistakes:
    '每次刷新 far 就增加跳数会重复计数。遍历到最后一个位置又可能多跳一次。遇到无法扩展的层需停止。',
  boundary: '长度为 1 时返回 0。原题保证终点可达，这里额外为不可达和空数组返回 -1。',
  interview:
    '我把贪心解释为按距离分层的 BFS。先汇总这一层所有位置的贡献，只有全部看完才把下一次跳跃计入答案，第一次覆盖终点的层数就是最少次数。',
  template: `int end = 0, far = 0, jumps = 0;
for (int i = 0; i < nums.length - 1; i++) {
    far = Math.max(far, i + nums[i]);
    if (i == end) { end = far; jumps++; }
}
return jumps;`,
  examples: [
    { input: { nums: [2, 3, 1, 1, 4] }, expected: 2 },
    { input: { nums: [1, 1, 1, 1] }, expected: 3 },
    { input: { nums: [0] }, expected: 0 },
    { input: { nums: [1, 0, 2] }, expected: -1 },
  ],
  source: `public int jump(int[] nums) { // 求到达最后位置所需的最少跳数。
    if (nums.length == 0) return -1; // #empty 额外定义空输入为无法到达。
    int jumps = 0, end = 0, far = 0; // #init 还未起跳，只能站在起点。
    for (int i = 0; i < nums.length - 1; i++) { // 终点无需再出发。
        far = Math.max(far, i + nums[i]); // #extend 汇总下一层最远能到哪里。
        if (i == end) { // #check 枚举完当前跳数能覆盖的所有起点。
            if (far == end) return -1; // #stuck 仍未前进，后续位置无法到达。
            jumps++; // #jump 进入下一层必须增加一次跳跃。
            end = far; // #next 确定下一层的右边界。
        }
    }
    return jumps; // #end 第一次覆盖终点时对应最小层数。
}`,
  trace({ nums }, show) {
    const a = nums as number[]
    jumps(a)
    let jumpsMade = 0,
      end = 0,
      far = 0
    const bounds = [0]
    const vars = (i: number) => ({ i, jumps: jumpsMade, end, far })
    const views = (i: number): View[] => [
      array(a, {
        active: [i],
        range: [0, Math.min(end, a.length - 1)],
        settled: indices(0, i),
        pointers: { i, end: Math.min(end, a.length), far: Math.min(far, a.length) },
      }),
      array(bounds, { title: '每层最远位置', kind: 'dp', active: [bounds.length - 1] }),
    ]
    if (!a.length) {
      show('empty', 'return', '空输入无法起跳。', {}, [array(a)])
      return -1
    }
    show('init', 'init', '第 0 层只包含起点。', { jumps: 0, end, far }, views(0))
    for (let i = 0; i < a.length - 1; i++) {
      far = Math.max(far, i + a[i])
      show(
        'extend',
        'update',
        `从 ${i} 出发最远到 ${i + a[i]}，下一层的边界暂为 ${far}。`,
        vars(i),
        views(i),
      )
      show(
        'check',
        'compare',
        i === end ? '当前层已扫描完。' : '当前层还有起点需要考察。',
        vars(i),
        views(i),
      )
      if (i === end) {
        if (far === end) {
          show('stuck', 'return', '这一层无法向前扩展，返回 -1。', vars(i), views(i))
          return -1
        }
        jumpsMade++
        show('jump', 'transition', `需要第 ${jumpsMade} 次跳跃。`, vars(i), views(i))
        end = far
        bounds.push(end)
        show('next', 'move', `新的层边界为 ${end}。`, vars(i), views(i))
      }
    }
    show(
      'end',
      'return',
      `到达终点最少需要 ${jumpsMade} 次跳跃。`,
      { jumps: jumpsMade, end, far },
      views(a.length - 1),
    )
    return jumpsMade
  },
})
