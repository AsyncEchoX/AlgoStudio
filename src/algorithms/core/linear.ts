import { array, define, ensure, indices, nonnegative } from '../a/shared'
import type { View } from '../../engine/types'

export const rob = define({
  id: 198,
  title: '打家劫舍',
  slug: 'house-robber',
  topic: '动态规划',
  difficulty: '中等',
  params: [['nums', 'int[]']],
  method: 'rob',
  principle:
    '相邻位置不能同时选择。考虑前 i 间的最优值时，最后一间只有选与不选两种情况。用两个滚动变量代替整张表，动画同时保留已算出的历史值便于核对。',
  variables: {
    prev2: '前 i − 2 间的最优值',
    prev1: '前 i − 1 间的最优值',
    current: '处理完本间的最优值',
    money: '当前房间的金额',
  },
  invariant: '每轮开始时，prev1 是已经处理过的所有房间的最优收益，prev2 是少考虑最后一间的最优收益。',
  dp: [
    '定义 dp[i] 为前 i 间房屋能取得的最大收益，数组下标从 0 开始。',
    '不选第 i 间得到 dp[i−1]，选它得到 dp[i−2] + nums[i−1]。两者取大。',
    'dp[0] 为 0，第一轮把不存在的前驱也当成 0，所以 dp[1] 为第一间金额。',
    '从左向右遍历。先算 current，再依次更新 prev2 和 prev1。',
    '以 [2,7,9,3,1] 为例，前缀最优值依次是 0、2、7、11、11、12，取最后一个。',
  ],
  time: 'O(n)。每个房间只计算一次取与舍的最大值。',
  space: 'O(1)。实现只保留两个前驱和一个临时值。动画里的历史表不参与求解。',
  mistakes:
    '先覆盖 prev1 再更新 prev2 会错误地允许相邻两间同时选择。比较的对象是前缀最优值，不能只比较相邻金额。',
  boundary: '空数组和全零都返回 0。一个元素返回它本身。教学输入为非负整数，结果必须落在 int 范围内。',
  interview:
    '我把末尾房间选不选作为互斥分类。选它就只能接上前两间之前的最优值，不选则保留上一个最优值。因为只依赖两项，可以压缩空间。',
  template: `int a = 0, b = 0;
for (int x : nums) {
    int next = Math.max(b, a + x);
    a = b;
    b = next;
}
return b;`,
  examples: [
    { input: { nums: [2, 7, 9, 3, 1] }, expected: 12 },
    { input: { nums: [1, 2, 3, 1] }, expected: 4 },
    { input: { nums: [2, 1, 1, 2] }, expected: 4 },
    { input: { nums: [] }, expected: 0 },
  ],
  source: `public int rob(int[] nums) { // 求不选相邻房间时的最大总额。
    int prev2 = 0, prev1 = 0; // #init 初始化两个空前缀。
    for (int money : nums) { // #read 考虑把当前房间加入前缀。
        int current = Math.max(prev1, prev2 + money); // #state 比较跳过当前房间与选取当前房间的总收益。
        prev2 = prev1; // #shift 先保存原来的最近一个前缀。
        prev1 = current; // #write 再把本轮结果变为新的最近前缀。
    }
    return prev1; // #end 完整前缀的最优值就是答案。
}`,
  trace({ nums }, show) {
    const a = nums as number[],
      dp = [0]
    nonnegative(a)
    let prev2 = 0,
      prev1 = 0
    const scene = (i = -1, written = false): View[] => [
      array(a, { active: i >= 0 ? [i] : [], settled: indices(0, i) }),
      {
        title: '前缀最优值 dp · 教学展开',
        kind: 'dp',
        values: [...dp, ...Array(a.length + 1 - dp.length).fill(null)],
        active: i < 0 ? [0] : written ? [i + 1] : [Math.max(0, i - 1), i],
        settled: indices(0, dp.length - 1),
      },
    ]
    show('init', 'init', '空前缀的收益为 0。', { prev2, prev1 }, scene())
    for (let i = 0; i < a.length; i++) {
      const money = a[i]
      show('read', 'read', `考察第 ${i + 1} 间，金额为 ${money}。`, { prev2, prev1, money }, scene(i))
      const current = Math.max(prev1, prev2 + money)
      ensure(current <= 2147483647, '前缀收益超出 int 范围。')
      dp.push(current)
      const vars = () => ({ prev2, prev1, money, current })
      show(
        'state',
        'transition',
        `跳过可得 ${prev1}，选取可得 ${prev2} + ${money} = ${prev2 + money}。取较大值 ${current}。`,
        vars(),
        scene(i, true),
      )
      prev2 = prev1
      show('shift', 'move', '将旧的 prev1 保存到 prev2。', vars(), scene(i, true))
      prev1 = current
      show('write', 'write', `更新 prev1，前 ${i + 1} 间最优收益为 ${prev1}。`, vars(), scene(i, true))
    }
    show('end', 'return', `答案为 ${prev1}。`, { prev2, prev1 }, scene(a.length - 1, true))
    return prev1
  },
})

export const temperatures = define({
  id: 739,
  title: '每日温度',
  slug: 'daily-temperatures',
  topic: '单调栈',
  difficulty: '中等',
  params: [['temperatures', 'int[]']],
  method: 'dailyTemperatures',
  principle:
    '把还没等到更高温的日期下标压入栈。读到更高温时，从栈顶开始依次结算等待天数。栈内温度从底到顶非递增。',
  variables: {
    i: '当前日期下标',
    j: '刚等到升温的那一天',
    stack: '还没有找到更暖日的下标',
    ans: '对应日期需要等待的天数',
  },
  invariant:
    '每个留在栈中的日期，到今天之前都没有遇到严格更高的温度。因此一旦被当前温度弹出，今天一定是它的第一个更暖日。',
  time: 'O(n)。每个日期入栈一次，最多出栈一次。内层循环总执行次数不超过 n。',
  space: '除结果外 O(n)。持续降温时所有下标都会留在栈里。',
  mistakes: '必须严格大于，温度相等不算升温。栈里保存的是下标，用 i − j 计算天数，不是温度差。',
  boundary: '最后一天一定为 0。全程降温、等温时答案全零。空输入返回空数组。',
  interview:
    '我不用为每一天向后搜索，而让每天解决之前还在等待的日期。单调性保证可以从栈顶连续弹出，且每个日期恰好结算一次。',
  template: `for (int i = 0; i < t.length; i++) {
    while (!st.isEmpty() && t[i] > t[st.peek()]) {
        int j = st.pop();
        ans[j] = i - j;
    }
    st.push(i);
}`,
  examples: [
    { input: { temperatures: [73, 74, 75, 71, 69, 72, 76, 73] }, expected: [1, 1, 4, 2, 1, 1, 0, 0] },
    { input: { temperatures: [40, 40, 42] }, expected: [2, 1, 0] },
    { input: { temperatures: [50, 40, 30] }, expected: [0, 0, 0] },
    { input: { temperatures: [] }, expected: [] },
  ],
  source: `public int[] dailyTemperatures(int[] temperatures) { // 计算每个位置到首个严格更大值的距离。
    int[] ans = new int[temperatures.length]; // Java 数组默认值为零，未匹配的日期无需另写。
    Deque<Integer> stack = new ArrayDeque<>(); // #init 用双端队列模拟栈。
    for (int i = 0; i < temperatures.length; i++) { // 从前往后扫描每日温度。
        while (!stack.isEmpty() && temperatures[i] > temperatures[stack.peek()]) { // #check 栈顶日期能否在今天结束等待。
            int j = stack.pop(); // #pop 移走最近一个得到答案的日期。
            ans[j] = i - j; // #write 记录等待的天数。
        }
        stack.push(i); // #push 当前日期从今天起开始等待。
    }
    return ans; // #end 未匹配的日期保持为零。
}`,
  trace({ temperatures: raw }, show) {
    const t = raw as number[],
      ans = Array(t.length).fill(0) as number[],
      stack: number[] = []
    const views = (i = -1, j = -1): View[] => [
      array(t, {
        title: '气温 temperatures',
        active: [i, j],
        pointers: i < 0 ? {} : j < 0 ? { i } : { i, j },
      }),
      {
        kind: 'stack',
        title: '等待栈 · 下标与温度',
        values: stack.map((v) => v + ' · ' + t[v] + '°'),
        active: [stack.length - 1],
      },
      array(ans, {
        title: '等待天数 ans',
        active: [j],
        settled: indices(0, ans.length).filter((x) => ans[x] > 0),
      }),
    ]
    show('init', 'init', '还没有日期在等待，结果先全部置零。', { stack, ans }, views())
    for (let i = 0; i < t.length; i++) {
      while (true) {
        const k = stack.at(-1)
        show(
          'check',
          'compare',
          k === undefined
            ? '等待栈为空。'
            : `比较今天 ${t[i]}° 和栈顶 ${t[k]}°，${t[i] > t[k] ? '温度更高。' : '仍需等待。'}`,
          { i, stack, ans },
          views(i, k),
        )
        if (k === undefined || t[i] <= t[k]) break
        const j = stack.pop()!
        show(
          'pop',
          'pop',
          '下标 ' + j + ' 的日期已等到升温，弹出栈顶。',
          { i, j, stack, ans },
          views(i, j),
        )
        ans[j] = i - j
        show(
          'write',
          'write',
          `写入 ans[${j}] = ${i} − ${j} = ${i - j}。`,
          { i, j, stack, ans },
          views(i, j),
        )
      }
      stack.push(i)
      show('push', 'push', '将下标 ' + i + ' 压入等待栈。', { i, stack, ans }, views(i))
    }
    show('end', 'return', '栈中剩余的日期未等到更高温，保留 0。', { ans, stack }, views())
    return ans
  },
})
