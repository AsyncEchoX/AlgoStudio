import { array, define, ensure, indices } from '../a/shared'
import type { Edge, NodeItem, View, Json } from '../../engine/types'

export const inorder = define({
  id: 94,
  title: '二叉树 DFS · 中序遍历',
  slug: 'binary-tree-inorder-traversal',
  topic: '二叉树',
  difficulty: '简单',
  params: [['root', 'TreeNode']],
  method: 'inorderTraversal',
  principle:
    '在每棵子树上依次做三件事，遍历左子树、访问当前节点、遍历右子树。调用栈保存尚未访问的祖先和返回位置。输入按力扣层序表示，null 表示缺失的子节点。',
  variables: {
    root: '整棵树的根',
    node: '本次调用对应的节点',
    ans: '已经按中序写入的值',
    depth: '递归深度，由调用栈计算',
  },
  invariant:
    'dfs(node) 的作用是把这棵子树的完整中序序列追加到 ans 末尾。空子树不产生任何元素，不会改变已经写入的前缀。',
  time: 'O(n)。每个节点访问一次，每条左右子边只进入一次。',
  space: '除结果外 O(h)。栈深取决于树高，平衡树约为 log₂ n，退化成链时为 n。',
  mistakes:
    '把写入结果放到左递归之前就成了前序。输入中的 null 不应当再分配孩子。重复的值不能当作唯一节点标识。',
  boundary:
    '空树返回空数组。只含右子树时先访问根。输入为紧凑层序，例如 [1,null,2,3] 中的 3 是 2 的左孩子。',
  interview:
    '我先定义辅助方法追加整棵子树的中序结果。空树直接返回，其余情况先处理左子树，再写根，最后处理右子树。递归栈承担了回到父节点的工作。',
  template: `void dfs(TreeNode node) {
    if (node == null) return;
    dfs(node.left);
    ans.add(node.val);
    dfs(node.right);
}`,
  examples: [
    { input: { root: [4, 2, 6, 1, 3, 5, 7] }, expected: [1, 2, 3, 4, 5, 6, 7] },
    { input: { root: [1, null, 2, 3] }, expected: [1, 3, 2] },
    { input: { root: [] }, expected: [] },
    { input: { root: [7, 7, 7] }, expected: [7, 7, 7] },
  ],
  source: `public List<Integer> inorderTraversal(TreeNode root) { // 以整棵树为初始子问题。
    List<Integer> ans = new ArrayList<>(); // #init 所有递归分支共用同一个结果列表。
    dfs(root, ans); // 递归访问整棵树。
    return ans; // #end 根调用返回后，结果已按中序排好。
}

private void dfs(TreeNode node, List<Integer> ans) { // #call 参数 node 确定本层的子树。
    if (node == null) return; // #empty 空子树不添加任何值。
    dfs(node.left, ans); // #left 先收集左子树，返回时左侧已全部写入。
    ans.add(node.val); // #visit 中序的访问动作位于两次递归之间。
    dfs(node.right, ans); // #right 最后收集右子树。
} // #exit 当前子树已完整追加，回到调用者。`,
  trace({ root }, show) {
    const a = root as (number | null)[],
      nodes: NodeItem[] = [],
      edges: Edge[] = [],
      children: number[][] = [],
      ans: number[] = [],
      visited: number[] = [],
      stack = ['inorderTraversal(root)']
    let next = 1
    for (let i = 0; i < a.length; i++) {
      if (a[i] === null) continue
      ensure(i < next, '层序输入存在没有父节点的非空节点。')
      nodes.push({ id: String(i), label: String(a[i]) })
      children[i] = [-1, -1]
      for (let side = 0; side < 2; side++, next++)
        if (a[next] != null) {
          children[i][side] = next
          edges.push({ from: String(i), to: String(next), directed: true, label: side ? '右' : '左' })
        }
    }
    const views = (i = -1): View[] => [
      {
        kind: 'tree',
        title: '二叉树 · 左 / 根 / 右',
        nodes,
        edges,
        active: i < 0 ? [] : [i],
        settled: visited,
      },
      array(ans, { title: '中序序列 ans', active: [ans.length - 1] }),
    ]
    show('init', 'init', '从根节点出发，先沿左边向下。', { ans }, views(), stack)
    function dfs(i: number) {
      const name = i < 0 ? 'null' : a[i] + ' (#' + i + ')'
      stack.push('dfs(' + name + ')')
      const vars = () => ({ node: name, depth: stack.length - 1, ans })
      if (i < 0) {
        show('empty', 'return', '遇到空节点，不写入结果，立即返回。', vars(), views(), stack)
        stack.pop()
        return
      }
      show('call', 'call', '进入以 ' + name + ' 为根的子树。', vars(), views(i), stack)
      show('left', 'call', '先遍历 ' + a[i] + ' 的左子树。', vars(), views(i), stack)
      dfs(children[i][0])
      ans.push(a[i]!)
      visited.push(i)
      show('visit', 'visit', '左子树已处理，将 ' + a[i] + ' 加入中序序列。', vars(), views(i), stack)
      show('right', 'call', '转向 ' + a[i] + ' 的右子树。', vars(), views(i), stack)
      dfs(children[i][1])
      show('exit', 'return', '当前子树已经遍历完毕。', vars(), views(i), stack)
      stack.pop()
    }
    dfs(a[0] == null ? -1 : 0)
    show('end', 'return', '遍历完成，共访问 ' + ans.length + ' 个节点。', { ans }, views(), stack)
    return ans
  },
})

export const combine = define({
  id: 77,
  title: '组合',
  slug: 'combinations',
  topic: '回溯',
  difficulty: '中等',
  params: [
    ['n', 'int'],
    ['k', 'int'],
  ],
  method: 'combine',
  principle:
    '从 1 到 n 中选 k 个不同的数。只沿严格递增的路径向下搜索，每个组合只有唯一的生成顺序。剩余数不足时提前剪枝。',
  variables: {
    n: '候选数字上界',
    k: '组合长度',
    start: '本层第一个可选数字',
    need: '还缺几个数',
    x: '本次尝试的数',
    path: '当前选择路径',
    ans: '已经保存的组合',
  },
  invariant:
    '进入 dfs(start) 时 path 严格递增，后续只允许选不小于 start 的数。每个递归分支返回后必须把 path 恢复到进入分支之前。',
  time: '设 C 为 C(n,k)。剪枝后每个可行前缀至少通往一个叶子，至多 (k + 1)·C 个前缀。复制每个答案需 O(k)，总计 O((k+1)·C)。',
  space: '除答案外 O(k)。路径和递归深度都与 k 成正比，结果需要 O(k·C(n,k))。',
  mistakes: '保存答案必须复制 path。递归返回后要撤销最后一个选择。下一层从 x + 1 开始，避免重复和排列。',
  boundary:
    '当 k = n 时只有一个答案，k = 0 时有一个空组合。为控制回溯历史，教学模式支持 0 ≤ k ≤ n ≤ 16，且组合总数不超过 240。',
  interview:
    '我让每个组合按升序生成，去掉排列造成的重复。还差 need 个数时，当前最多选到 n − need + 1，否则剩下的数不够。递归返回后弹出这个选择。',
  template: `if (path.size() == k) { ans.add(new ArrayList<>(path)); return; }
for (int x = start; x <= n - (k - path.size()) + 1; x++) {
    path.add(x);
    dfs(x + 1);
    path.remove(path.size() - 1);
}`,
  examples: [
    {
      input: { n: 4, k: 2 },
      expected: [
        [1, 2],
        [1, 3],
        [1, 4],
        [2, 3],
        [2, 4],
        [3, 4],
      ],
    },
    { input: { n: 1, k: 1 }, expected: [[1]] },
    { input: { n: 3, k: 3 }, expected: [[1, 2, 3]] },
    { input: { n: 3, k: 0 }, expected: [[]] },
  ],
  source: `public List<List<Integer>> combine(int n, int k) { // 枚举 1 到 n 的所有 k 元组合。
    List<List<Integer>> ans = new ArrayList<>(); // #init 每次解题使用新的结果列表。
    dfs(1, n, k, new ArrayList<>(), ans); // 从 1 开始，路径为空。
    return ans; // #end 所有递增分支均已搜索。
}

private void dfs(int start, int n, int k, // #call 本层只使用不小于 start 的数。
                 List<Integer> path, List<List<Integer>> ans) { // 共享一条路径和一个结果列表。
    int need = k - path.size(); // #need 计算距离目标长度还差几项。
    if (need == 0) { // 选满 k 个数，一个答案生成。
        ans.add(new ArrayList<>(path)); // #save 复制当前路径，避免后续回溯改变答案。
        return; // #ret 叶子节点无需再添加数字。
    }
    for (int x = start; x <= n - need + 1; x++) { // #try 即使选当前数字，后面也要能凑够 need − 1 项。
        path.add(x); // #push 将当前选择写入路径。
        dfs(x + 1, n, k, path, ans); // #next 只从更大的数中选择。
        path.remove(path.size() - 1); // #pop 撤销当前选择，恢复父层状态。
    }
} // #exit 结束本层的所有选择。`,
  trace(input, show) {
    const n = input.n as number,
      k = input.k as number
    ensure(n >= 0 && n <= 16 && k >= 0 && k <= n, '请满足 0 ≤ k ≤ n ≤ 16。')
    let count = 1
    for (let i = 1; i <= k; i++) count = (count * (n - i + 1)) / i
    ensure(count <= 240, '组合数超过 240，请缩小 n 或改变 k。')
    const path: number[] = [],
      ans: number[][] = [],
      nodes: NodeItem[] = [],
      edges: Edge[] = [],
      stack = ['combine(' + n + ', ' + k + ')']
    const views = (id?: string): View[] => [
      { kind: 'recursion', title: '选择树', nodes, edges, active: id ? [id] : [] },
      array(path, { kind: 'stack', title: '当前路径 path', active: [path.length - 1] }),
      array(
        ans.map((a) => '[' + a.join(',') + ']'),
        { title: '组合结果 ans', active: [ans.length - 1] },
      ),
    ]
    show('init', 'init', `从 1 到 ${n} 中选择 ${k} 个数。`, { n, k, ans }, views(), stack)
    function dfs(start: number, parent?: string) {
      const id = String(nodes.length)
      nodes.push({ id, label: path.length ? String(path.at(-1)) : '∅' })
      if (parent !== undefined) edges.push({ from: parent, to: id, directed: true })
      stack.push('dfs(' + start + ', [' + path + '])')
      const need = k - path.length
      const vars = (x?: number): Record<string, Json> => ({
        start,
        need,
        path,
        n,
        k,
        ...(x !== undefined ? { x } : {}),
        已保存: ans.length,
      })
      show('need', 'call', `当前路径 [${path}]，还需选择 ${need} 个数。`, vars(), views(id), stack)
      if (need === 0) {
        ans.push([...path])
        show('save', 'write', `复制并保存组合 [${path}]。`, vars(), views(id), stack)
        show('ret', 'return', '返回上一层，尝试其他选择。', vars(), views(id), stack)
      } else {
        for (let x = start; x <= n - need + 1; x++) {
          show('try', 'compare', `剩余 ${n - x + 1} 个数足够，尝试 ${x}。`, vars(x), views(id), stack)
          path.push(x)
          show('push', 'push', '选择 ' + x + '，路径变为 [' + path + ']。', vars(x), views(id), stack)
          show('next', 'call', '下一层从 ' + (x + 1) + ' 开始。', vars(x), views(id), stack)
          dfs(x + 1, id)
          path.pop()
          show('pop', 'pop', '撤销 ' + x + '，恢复路径 [' + path + ']。', vars(x), views(id), stack)
        }
        show('exit', 'return', '本层已无满足剩余数量的候选，返回。', vars(), views(id), stack)
      }
      stack.pop()
    }
    dfs(1)
    show('end', 'return', '搜索完成，共生成 ' + ans.length + ' 个组合。', { n, k, ans }, views(), stack)
    return ans
  },
})
