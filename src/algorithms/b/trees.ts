import type { Atom, Edge, Json, Lesson, NodeItem, Operation, View } from '../../engine/types'
import { array, ensure, integer, lesson, nums, output, requireDistinct, seq, type Vars } from './author'

type Node = { id: string; val: number; left: Tree; right: Tree }
type Tree = Node | null
const topic = '二叉树'
const rootArg: [string, string][] = [['root', 'TreeNode']]

function node(value: Json, index: number): Node {
  return { val: integer(value, '节点值'), left: null, right: null, id: String(index) }
}

/** 力扣紧凑层序序列只为非空父节点分配左右子项。 */
function parse(input: Json): Tree {
  if (input === null) return null
  const values = array(input, 'root', 255)
  if (!values.length) return null
  if (values[0] === null) {
    ensure(values.length === 1, '空根节点后不能有其他节点。')
    return null
  }
  const root = node(values[0], 0)
  const queue = [root]
  for (let head = 0, i = 1; i < values.length; head++) {
    const parent = queue[head]
    ensure(parent, '层序数组含无法连接的节点，请去掉多余的空位。')
    for (const side of ['left', 'right'] as const) {
      if (i >= values.length) break
      const value = values[i++]
      if (value !== null) {
        const child = node(value, queue.length)
        parent[side] = child
        queue.push(child)
      }
    }
  }
  return root
}

function serialize(root: Tree): Atom[] {
  const values: Atom[] = []
  const queue = [root]
  for (let head = 0; head < queue.length; head++) {
    const item = queue[head]
    values.push(item?.val ?? null)
    if (item) queue.push(item.left, item.right)
  }
  while (values.at(-1) === null) values.pop()
  return values
}

function tree(root: Tree, focus: Tree[] = [], labels = new Map<string, string>()): View {
  const nodes: NodeItem[] = []
  const edges: Edge[] = []
  const seen = new Set<string>()
  function walk(item: Tree) {
    if (!item || seen.has(item.id)) return
    seen.add(item.id)
    nodes.push({ id: item.id, label: String(item.val), detail: labels.get(item.id) ?? '' })
    for (const [key, label] of [['left', '左'], ['right', '右']] as const) {
      const next = item[key]
      if (next) edges.push({ from: item.id, to: next.id, label, directed: true })
      walk(next)
    }
  }
  walk(root)
  return {
    title: '二叉树', kind: 'tree', nodes, edges,
    active: focus.flatMap(item => item ? [item.id] : []),
    settled: [...labels.keys()],
  }
}

const depth = lesson({
  id: 104, title: '二叉树的最大深度', slug: 'maximum-depth-of-binary-tree', topic,
  difficulty: '简单', params: rootArg, method: 'maxDepth',
  principle: '从根向下分解问题。一个非空节点只需等待两个孩子报告各自的高度，再选择较高的一侧并计入自己。适合整棵树的高度统计。',
  variables: { root: '当前子树的根', left: '左子树的节点层数', right: '右子树的节点层数' },
  invariant: 'maxDepth(x) 返回从 x 到最远叶子的路径上节点数。空树高度为 0，非空树高度为 1 + max(左高, 右高)。',
  time: 'O(n)。每个节点及其两个空或非空子指针只检查一次。',
  space: 'O(h)。同时存活的是一条根到当前节点的递归链，斜树时 h = n。',
  mistakes: '把叶子的高度记作 0 会让结果少一层。遇见空孩子时应返回 0，不能直接认定其父节点为叶子。',
  boundary: '空树为 0，单个节点为 1。只有一侧有孩子时仍沿该侧求深度。',
  interview: '先约定按节点数计深度。证明左右子树高度正确后，只需解释经过根的任一路径只能伸向一个孩子，因此取较大值再加一。',
  template: 'if (x == null) return 0;\nreturn 1 + Math.max(depth(x.left), depth(x.right));',
  source: `class Solution {
    public int maxDepth(TreeNode root) { // @start 定义子问题，返回以 root 为根的高度。
        if (root == null) return 0; // @empty 空位置不贡献层数。
        int left = maxDepth(root.left); // @left 先取得左子树高度。
        int right = maxDepth(root.right); // @right 再取得右子树高度。
        return 1 + Math.max(left, right); // @height 加上根所在的一层。
    }
}`,
  cases: [[[[3, 9, 20, null, null, 15, 7]], 3], [[[]], 0], [[[1, null, 2, null, 3, 4]], 4]],
  run(input, show) {
    const root = parse(input.root), labels = new Map<string, string>(), stack: string[] = []
    show('start', 'init', '按后序顺序标出每个非空节点的高度。', {}, [tree(root)])
    function visit(x: Tree, parent: Tree): number {
      stack.push(`maxDepth(${x?.val ?? 'null'})`)
      if (!x) {
        show('empty', parent ? 'return' : 'done', '空树返回 0。', { root: null, 高度: 0 },
          [tree(root, [parent], labels)], stack)
        stack.pop()
        return 0
      }
      show('left', 'call', `进入 ${x.val} 的左子树。`, { root: x.val }, [tree(root, [x], labels)], stack)
      const left = visit(x.left, x)
      show('right', 'call', `左高为 ${left}，接着计算右高。`, { root: x.val, left }, [tree(root, [x], labels)], stack)
      const right = visit(x.right, x), height = 1 + Math.max(left, right)
      labels.set(x.id, `高 ${height}`)
      show('height', parent ? 'return' : 'done', `节点 ${x.val} 的高度为 1 + max(${left}, ${right}) = ${height}。`,
        { root: x.val, left, right, 高度: height }, [tree(root, [x], labels)], stack)
      stack.pop()
      return height
    }
    return visit(root, null)
  },
})

const invert = lesson({
  id: 226, title: '翻转二叉树', slug: 'invert-binary-tree', topic,
  difficulty: '简单', params: rootArg, method: 'invertTree',
  principle: '整棵树的镜像由每个节点交换左右孩子得到。先交换，再分别递归翻转交换后的两个子树，可以复用原节点。',
  variables: { root: '当前要翻转的子树根', tmp: '交换前保存的左孩子引用' },
  invariant: 'invertTree(x) 保留 x 的身份，把它的两棵子树对调，并使两者内部也完成镜像。',
  time: 'O(n)。每个非空节点做一次常数时间的引用交换。',
  space: 'O(h)。没有额外创建树节点，递归深度等于树高加一。',
  mistakes: '先覆盖 left 再直接将 left 赋给 right 会丢失原左子树。若选择中序遍历，在交换后可能重复访问同一侧。',
  boundary: '空树直接返回。斜树会从全左变全右或反向，重复值不影响引用交换。',
  interview: '交换左右引用只处理了当前层。递归让两个新孩子分别完成镜像，最后仍返回原根，第二次翻转可以还原。',
  template: 'if (x == null) return null;\nTreeNode t = x.left;\nx.left = x.right; x.right = t;\ninvertTree(x.left); invertTree(x.right);\nreturn x;',
  source: `class Solution {
    public TreeNode invertTree(TreeNode root) { // @start 就地翻转并返回根。
        if (root == null) return null; // @empty 空位置无需交换。
        TreeNode tmp = root.left; // @save 保存即将被覆盖的旧左孩子。
        root.left = root.right; // @move 把旧右孩子接到左边。
        root.right = tmp; // @swap 再把旧左孩子接到右边。
        invertTree(root.left); // @left 递归翻转新的左子树。
        invertTree(root.right); // @right 递归翻转新的右子树。
        return root; // @end 当前子树已是原树的镜像。
    }
}`,
  cases: [
    [[[4, 2, 7, 1, 3, 6, 9]], [4, 7, 2, 9, 6, 3, 1]],
    [[[]], []], [[[1, null, 2, 3]], [1, 2, null, null, 3]],
  ],
  run(input, show) {
    const root = parse(input.root), labels = new Map<string, string>(), stack: string[] = []
    show('start', 'init', '每个非空节点恰好交换一次左右引用。', {}, [tree(root)])
    function visit(x: Tree, parent: Tree) {
      stack.push(`invertTree(${x?.val ?? 'null'})`)
      if (!x) {
        show('empty', parent ? 'return' : 'done', '没有子树，直接返回空引用。', { root: null }, [tree(root, [parent], labels)], stack)
        stack.pop()
        return
      }
      const tmp = x.left, vars = { root: x.val, tmp: tmp?.val ?? null }
      show('save', 'read', `暂存 ${x.val} 的左孩子 ${tmp?.val ?? 'null'}。`, vars, [tree(root, [x, tmp], labels)], stack)
      x.left = x.right
      x.right = tmp
      show('swap', 'swap', `交换完成，左侧为 ${x.left?.val ?? 'null'}，右侧为 ${x.right?.val ?? 'null'}。`,
        { ...vars, left: x.left?.val ?? null, right: x.right?.val ?? null }, [tree(root, [x, x.left, x.right], labels)], stack)
      show('left', 'call', '翻转交换后的左子树。', vars, [tree(root, [x, x.left], labels)], stack)
      visit(x.left, x)
      show('right', 'call', '继续处理新的右子树。', vars, [tree(root, [x, x.right], labels)], stack)
      visit(x.right, x)
      labels.set(x.id, '已翻转')
      show('end', parent ? 'return' : 'done', `以 ${x.val} 为根的部分已完成翻转。`,
        vars, [tree(root, [x], labels)], stack)
      stack.pop()
    }
    visit(root, null)
    return serialize(root)
  },
})

const symmetry = lesson({
  id: 101, title: '对称二叉树', slug: 'symmetric-tree', topic,
  difficulty: '简单', params: rootArg, method: 'isSymmetric',
  principle: '把根的左右两边当作一对镜像候选，同时递归检查外侧与内侧。必须同时匹配结构和值。',
  variables: { a: '镜像对中靠左的一端', b: '镜像对中靠右的一端', outer: '外侧孩子能否镜像配对' },
  invariant: 'mirror(a,b) 为真当且仅当两者同时为空，或值相同且 a.left 与 b.right、a.right 与 b.left 均镜像。',
  time: 'O(n)。每对镜像位置至多访问一次，发现不匹配时短路。',
  space: 'O(h)。嵌套调用每次向下一层。',
  mistakes: '左右都按原顺序遍历只能检验相同树。只比较同层非空值会漏掉偏向不同的空缺位置。',
  boundary: '空树和单节点都对称。一端为空而另一端非空时立即失败。',
  interview: '定义一个同时接收两个节点的辅助函数。先消掉空指针，再比较值，最后交叉检查两对孩子，并用短路减少无效遍历。',
  template: 'if (a == null || b == null) return a == b;\nreturn a.val == b.val && mirror(a.left,b.right) && mirror(a.right,b.left);',
  source: `class Solution {
    public boolean isSymmetric(TreeNode root) { // @start 检查根轴两侧是否互为镜像。
        return root == null || mirror(root.left, root.right); // @end 空树对称，否则比较根的两个孩子。
    }

    private boolean mirror(TreeNode a, TreeNode b) { // @pair 每次同时进入两个对称位置。
        if (a == null || b == null) return a == b; // @empty 两者都空才匹配。
        if (a.val != b.val) return false; // @value 非空节点必须同值。
        boolean outer = mirror(a.left, b.right); // @outer 先比较左侧的左孩子和右侧的右孩子。
        return outer && mirror(a.right, b.left); // @inner 外侧匹配时，再交叉比较内侧孩子。
    }
}`,
  cases: [[[[1, 2, 2, 3, 4, 4, 3]], true], [[[1, 2, 2, null, 3, null, 3]], false], [[[]], true]],
  run(input, show) {
    const root = parse(input.root), stack = ['isSymmetric()']
    show('start', 'init', '同一对位置从树轴向两边对应。', {}, [tree(root, [root])])
    function pair(a: Tree, b: Tree): boolean {
      const av = a?.val ?? null, bv = b?.val ?? null, vars = { a: av, b: bv }
      stack.push(`mirror(${av}, ${bv})`)
      function report(key: string, op: Operation, text: string, more: Vars = {}) {
        show(key, op, text, { ...vars, ...more }, [tree(root, [a, b])], stack)
      }
      let ok = false
      if (!a || !b) {
        ok = a === b
        report('empty', 'return', ok ? '两端都空，结构匹配。' : '只有一侧为空，结构不匹配。', { 匹配: ok })
      } else if (a.val !== b.val) {
        report('value', 'return', `节点值 ${av} 与 ${bv} 不相等。`, { 匹配: false })
      } else {
        report('value', 'compare', `两端值都是 ${av}，还要核对孩子的方向。`)
        report('outer', 'call', '交叉比较外侧的两个孩子。')
        const outer = pair(a.left, b.right)
        if (outer) {
          report('inner', 'call', '外侧匹配，接着检查内侧。', { outer })
          ok = pair(a.right, b.left)
        }
        report('inner', 'return', outer ? `该对位置的镜像检查结果为 ${ok}。` : '外侧已失败，跳过内侧。', { outer, 匹配: ok })
      }
      stack.pop()
      return ok
    }
    const ok = !root || pair(root.left, root.right)
    show('end', 'done', ok ? '所有镜像位置都匹配。' : '存在不匹配的镜像位置。', { 对称: ok }, [tree(root)])
    return ok
  },
})

const diameter = lesson({
  id: 543, title: '二叉树的直径', slug: 'diameter-of-binary-tree', topic,
  difficulty: '简单', params: rootArg, method: 'diameterOfBinaryTree',
  principle: '树上任意简单路径都有一个深度最小的节点。枚举该转折点，累加左右两边最长的向下边数，在一次后序遍历中维护全局最优。',
  variables: { left: '左子树高度，也就是向左能走的最长边数', right: '向右能走的最长边数', best: '目前枚举的最大路径边数' },
  invariant: 'height(x) 向父节点只返回单侧高度。以 x 为转折点的路径可以连接两侧，所以用 left + right 更新 best。',
  time: 'O(n)。每个节点利用两次已经完成的子问题返回值，避免重复算高。',
  space: 'O(h)。辅助变量为常数，递归占用树高对应的栈帧。',
  mistakes: '不能把 left + right 直接传给父节点，否则会出现分叉路径。最长路径未必经过整棵树的根。',
  boundary: '单节点与空树的直径为 0，长度按边数计算。重复调用时先清空全局答案。',
  interview: '区分“向上交付的高度”和“允许两侧拼接的直径”。每条路径都能在唯一的转折点被考虑，因此枚举一次足够。',
  template: 'if (x == null) return 0;\nint l = height(x.left), r = height(x.right);\nbest = Math.max(best, l + r);\nreturn 1 + Math.max(l, r);',
  source: `class Solution {
    private int best; // 跨子树保存最长路径边数。

    public int diameterOfBinaryTree(TreeNode root) { // 入口按边数返回直径。
        best = 0; // @start 初始化单节点也成立的答案。
        height(root); // @walk 后序收集每个转折点的候选。
        return best; // @end 返回跨全树的最大值。
    }

    private int height(TreeNode x) { // 高度按节点数返回。
        if (x == null) return 0; // @empty 空子树向该侧贡献零条边。
        int left = height(x.left); // @left 计算往左的最长路径。
        int right = height(x.right); // @right 计算往右的最长路径。
        best = Math.max(best, left + right); // @combine 左右两端可以在当前节点拼接。
        return 1 + Math.max(left, right); // @height 交给父节点的只能是一条向下的链。
    }
}`,
  cases: [[[[1, 2, 3, 4, 5]], 3], [[[1]], 0], [[[1, 2, null, 3, 4, 5, null, null, 6]], 4]],
  run(input, show) {
    const root = parse(input.root), labels = new Map<string, string>(), stack = ['diameterOfBinaryTree()']
    let best = 0
    show('start', 'init', '把每个节点轮流视为路径转折点。', { best }, [tree(root)])
    function height(x: Tree): number {
      stack.push(`height(${x?.val ?? 'null'})`)
      function report(key: string, op: Operation, text: string, more: Vars = {}) {
        show(key, op, text, { x: x?.val ?? null, best, ...more }, [tree(root, [x], labels)], stack)
      }
      if (!x) {
        report('empty', 'return', '空孩子向这一侧贡献 0 条边。')
        stack.pop()
        return 0
      }
      report('left', 'call', `计算节点 ${x.val} 左侧能向下走多远。`)
      const left = height(x.left)
      report('right', 'call', `左侧有 ${left} 条边，计算右侧。`, { left })
      const right = height(x.right)
      best = Math.max(best, left + right)
      report('combine', 'update', `经过 ${x.val} 的最长路径有 ${left} + ${right} = ${left + right} 条边。`, { left, right })
      const h = 1 + Math.max(left, right)
      labels.set(x.id, `高 ${h}`)
      report('height', 'return', `只选择较长的单侧，返回高度 ${h}。`, { left, right, 高度: h })
      stack.pop()
      return h
    }
    height(root)
    show('end', 'done', `树的直径为 ${best} 条边。`, { best }, [tree(root, [], labels)])
    return best
  },
})


const levels = lesson({
  id: 102, title: '二叉树的层序遍历', slug: 'binary-tree-level-order-traversal', topic,
  difficulty: '中等', params: rootArg, method: 'levelOrder',
  principle: '广度优先遍历用先进先出的队列维持发现顺序。每轮先冻结当前元素个数，再依次出队并追加下一层，天然得到按层分组的结果。',
  variables: { q: '待处理的节点，队首先出', size: '这一轮开始时的完整层宽', row: '当前层的输出', ans: '已完成的全部层' },
  invariant: '每次进入外层循环时，队列从左至右恰好保存同一层。移走 size 个节点后，留下的全是下一层。',
  time: 'O(n)。每个节点恰好入队、出队各一次。',
  space: 'O(w)。不计输出，队列同时保存相邻两层的部分节点，最多 2w 个，w 是最大层宽。',
  mistakes: '在 for 循环条件里反复读取变化的 q.size() 会把下一层穿插进来。ArrayDeque 不接受 null。',
  boundary: '空树返回空列表，单链每层恰有一项。缺失孩子时跳过该位置。',
  interview: '强调同层边界来自轮首快照。若只求普通 BFS 序列，可以去掉 size 分组；这里需要二维结果，因此保留。',
  template: 'while (!q.isEmpty()) {\n    int size = q.size();\n    List<Integer> row = new ArrayList<>();\n    while (size-- > 0) { /* 出队，记录，左右入队 */ }\n    ans.add(row);\n}',
  source: `import java.util.*;
class Solution {
    public List<List<Integer>> levelOrder(TreeNode root) { // 返回每层由左到右的值。
        List<List<Integer>> ans = new ArrayList<>(); // @start 先准备空的二维答案。
        Deque<TreeNode> q = new ArrayDeque<>(); // 用双端队列实现 FIFO。
        if (root != null) q.addLast(root); // @seed 根节点构成第一层。
        while (!q.isEmpty()) { // 每轮处理一整层。
            int size = q.size(); // @size 固定本层宽度，不让新入队的节点改变上界。
            List<Integer> row = new ArrayList<>(size); // 按层宽预分配当前层结果。
            for (int i = 0; i < size; i++) { // 恰好取出本层所有节点。
                TreeNode x = q.removeFirst(); // @pop 从队首取最靠左的未处理节点。
                row.add(x.val); // @append 写入本层结果。
                if (x.left != null) q.addLast(x.left); // @left 下一层同一父节点先放左孩子。
                if (x.right != null) q.addLast(x.right); // @right 右孩子紧随其后。
            }
            ans.add(row); // @row 提交完整的一层。
        }
        return ans; // @end 处理完最后一层即可返回。
    }
}`,
  cases: [[[[3, 9, 20, null, null, 15, 7]], [[3], [9, 20], [15, 7]]], [[[]], []], [[[1, 2, null, null, 3]], [[1], [2], [3]]]],
  run(input, show) {
    const root = parse(input.root), ans: number[][] = [], q: Node[] = [], labels = new Map<string, string>()
    function report(key: string, op: Operation, text: string, focus: Tree[], more: Vars = {}) {
      const queue = q.map(x => x.val)
      show(key, op, text, { 队列长度: q.length, 已完成层数: ans.length, ...more },
        [tree(root, focus, labels), seq('队列 · 左侧先出', queue, q.length ? [0] : [], { kind: 'queue' }),
          output('分层结果', ans.map(row => '[' + row.join(', ') + ']'))])
    }
    report('start', 'init', '初始化空结果和待处理队列。', [])
    if (root) {
      q.push(root)
      report('seed', 'push', '根节点先入队，作为第一层。', [root])
    }
    while (q.length) {
      const size = q.length, row: number[] = []
      report('size', 'read', `第 ${ans.length + 1} 层有 ${size} 个节点，冻结本轮循环次数。`, q, { size, row })
      for (let i = 0; i < size; i++) {
        const x = q.shift()!
        const vars = { size, i, x: x.val, row }
        report('pop', 'pop', `队首 ${x.val} 出队。`, [x], vars)
        row.push(x.val)
        labels.set(x.id, `第 ${ans.length + 1} 层`)
        report('append', 'write', `本层现在有 ${row.length} 个值。`, [x], vars)
        for (const side of ['left', 'right'] as const) {
          const child = x[side]
          if (child) {
            q.push(child)
            report(side, 'push', `将${side === 'left' ? '左' : '右'}孩子 ${child.val} 放入队尾，等待下一层。`, [child], vars)
          }
        }
      }
      ans.push(row)
      report('row', 'write', `记录第 ${ans.length} 层 [${row.join(', ')}]。`, [], { size, row })
    }
    report('end', 'done', `队列为空，共遍历 ${ans.length} 层。`, [])
    return ans
  },
})

const sorted = lesson({
  id: 108, title: '将有序数组转换为二叉搜索树', slug: 'convert-sorted-array-to-binary-search-tree', topic,
  difficulty: '简单', params: [['nums', 'int[]']], method: 'sortedArrayToBST',
  principle: '严格升序数组恰好是目标树的中序遍历。每次把中间元素作为子树根，左右区间分别构造左右子树，令两侧节点数相差至多一。',
  variables: { l: '当前区间首下标，包含', r: '结束下标，不包含', mid: '当前根的下标，偶数个元素时选偏右中点' },
  invariant: 'build(a,l,r) 构造中序遍历等于 a[l,r) 的高度平衡搜索树。两个递归区间都不含 mid。',
  time: 'O(n)。每个输入元素只被选作根一次，按下标分割没有数组复制。',
  space: 'O(log n)。不计构造结果，每层子问题规模近似折半。',
  mistakes: '右区间从 mid + 1 开始，否则会重复创建根节点。左闭右开区间的空条件是 l >= r。',
  boundary: '空数组对应空树。偶数长度有两个合法中点，本例统一选右中点，因此合法结果可能与别人的树形不同。',
  interview: '先说明搜索树约束来自中序有序，再用左右规模差至多一证明递归构造平衡。分割只传下标，不拷贝子数组。',
  template: 'if (l >= r) return null;\nint m = l + (r-l)/2;\nTreeNode x = new TreeNode(a[m]);\nx.left = build(a,l,m);\nx.right = build(a,m+1,r);\nreturn x;',
  source: `class Solution {
    public TreeNode sortedArrayToBST(int[] nums) { // @start 输入是严格递增数组。
        return build(nums, 0, nums.length); // @end 从完整左闭右开区间开始。
    }

    private TreeNode build(int[] a, int l, int r) { // 当前区间只含 l 至 r - 1。
        if (l >= r) return null; // @empty 空区间不产生节点。
        int mid = l + (r - l) / 2; // @mid 取中点，用差值避免下标相加溢出。
        TreeNode x = new TreeNode(a[mid]); // @node 中间元素成为当前根。
        x.left = build(a, l, mid); // @left 较小的部分位于左子树。
        x.right = build(a, mid + 1, r); // @right 较大的部分位于右子树。
        return x; // @return 连接好两侧后交回本层根。
    }
}`,
  cases: [[[[-10, -3, 0, 5, 9]], [0, -3, 9, -10, null, 5]], [[[]], []], [[[1, 3]], [3, 1]]],
  run(input, show) {
    const a = nums(input.nums, 'nums', 127)
    ensure(a.every((v, i) => !i || a[i - 1] < v), 'nums 必须严格升序。')
    const stack = ['sortedArrayToBST()'], selected: number[] = []
    let root: Tree = null
    show('start', 'init', '对有序数组反复取中点，避免退化为长链。', { n: a.length }, [seq('有序数组', a)])
    function build(l: number, r: number, parent: Tree, side: 'left' | 'right') {
      stack.push(`build(${l}, ${r})`)
      function report(key: string, op: Operation, text: string, x: Tree, mid?: number) {
        show(key, op, text, { l, r, ...(mid !== undefined ? { mid } : {}) },
          [seq('有序数组', a, mid === undefined ? [] : [mid],
            { range: [l, r - 1], settled: selected, pointers: { l, r } }), tree(root, [x])], stack)
      }
      if (l >= r) {
        report('empty', 'return', `[${l}, ${r}) 为空，不创建节点。`, parent)
      } else {
        const mid = l + Math.floor((r - l) / 2)
        report('mid', 'read', `[${l}, ${r}) 选择下标 ${mid}，值为 ${a[mid]}。`, parent, mid)
        const x = node(a[mid], mid)
        if (parent) parent[side] = x
        else root = x
        selected.push(mid)
        report('node', 'write', `放置当前子树根 ${x.val}。`, x, mid)
        report('left', 'call', `左区间 [${l}, ${mid})。`, x, mid)
        build(l, mid, x, 'left')
        report('right', 'call', `右区间 [${mid + 1}, ${r})。`, x, mid)
        build(mid + 1, r, x, 'right')
        report('return', 'return', `节点 ${x.val} 两侧均已处理。`, x, mid)
      }
      stack.pop()
    }
    build(0, a.length, null, 'left')
    show('end', 'done', '构造完成，中序遍历可还原原数组。', { 节点数: selected.length }, [seq('有序数组', a, [], { settled: selected }), tree(root)])
    return serialize(root)
  },
})

const valid = lesson({
  id: 98, title: '验证二叉搜索树', slug: 'validate-binary-search-tree', topic,
  difficulty: '中等', params: rootArg, method: 'isValidBST',
  principle: '每个祖先都会给后代增加一个严格的取值约束。向左收紧上界，向右收紧下界，并一直保留来自更高层的另一侧约束。',
  variables: { x: '当前节点', low: '严格下界', high: '严格上界', left: '左子树是否通过验证' },
  invariant: 'check(x,low,high) 要求 x 及其所有后代均落在开区间 (low,high)，并且内部仍满足搜索树关系。',
  time: 'O(n)。所有节点至多访问一次，首次违反约束即可短路。',
  space: 'O(h)。上下界随递归栈传递，最坏为斜树高度 n。',
  mistakes: '只比较父子节点会漏掉跨层违规。初始界限如果用 int 极值，会误拒合法的最小或最大整数。',
  boundary: '空树满足条件。相等值不满足严格大小关系。使用 long 作为边界可容纳所有 int 值。',
  interview: '举例右子树中某个节点虽小于其父节点却也小于根。传播祖先区间可以发现这种局部比较无法覆盖的问题。',
  template: 'if (x == null) return true;\nif (x.val <= lo || x.val >= hi) return false;\nreturn check(x.left,lo,x.val) && check(x.right,x.val,hi);',
  source: `class Solution {
    public boolean isValidBST(TreeNode root) { // @start 检验严格递增的搜索树定义。
        return check(root, Long.MIN_VALUE, Long.MAX_VALUE); // @end 初始范围覆盖所有 int。
    }

    private boolean check(TreeNode x, long low, long high) { // 检查整棵子树的祖先约束。
        if (x == null) return true; // @empty 没有节点可违反约束。
        if (x.val <= low || x.val >= high) return false; // @bound 取值必须严格处于上下界之间。
        boolean left = check(x.left, low, x.val); // @left 左边继承下界，更新上界。
        return left && check(x.right, x.val, high); // @right 仅当左边合法时才校验右边。
    }
}`,
  cases: [[[[2, 1, 3]], true], [[[5, 1, 7, null, null, 4, 8]], false], [[[2, 2, 3]], false], [[[-2147483648, null, 2147483647]], true]],
  run(input, show) {
    const root = parse(input.root), stack = ['isValidBST()'], labels = new Map<string, string>()
    show('start', 'init', '用严格上下界传递祖先的约束。', {}, [tree(root)])
    function check(x: Tree, lo: number, hi: number): boolean {
      const low = Number.isFinite(lo) ? lo : '−∞', high = Number.isFinite(hi) ? hi : '+∞'
      stack.push(`check(${x?.val ?? 'null'}, ${low}, ${high})`)
      const report = (key: string, op: Operation, text: string, more: Vars = {}) =>
        show(key, op, text, { x: x?.val ?? null, low, high, ...more }, [tree(root, [x], labels)], stack)
      let ok = true
      if (!x) report('empty', 'return', '空位置没有违反范围约束。')
      else if (x.val <= lo || x.val >= hi) {
        ok = false
        report('bound', 'return', `${x.val} 不属于 (${low}, ${high})，验证失败。`)
      } else {
        report('bound', 'compare', `${low} < ${x.val} < ${high}，当前值合法。`)
        report('left', 'call', `左子树的上界改为 ${x.val}。`)
        const left = check(x.left, lo, x.val)
        if (left) report('right', 'call', `右子树的下界改为 ${x.val}。`, { left })
        ok = left && check(x.right, x.val, hi)
        if (ok) labels.set(x.id, '合法')
        report('right', 'return', ok ? '左右子树均符合约束。' : '后代出现违规，直接返回失败。', { left, 通过: ok })
      }
      stack.pop()
      return ok
    }
    const ok = check(root, -Infinity, Infinity)
    show('end', 'done', ok ? '这是合法的二叉搜索树。' : '这棵树不满足搜索树约束。', { 通过: ok }, [tree(root, [], labels)])
    return ok
  },
})

const kth = lesson({
  id: 230, title: '二叉搜索树中第 K 小的元素', slug: 'kth-smallest-element-in-a-bst', topic,
  difficulty: '中等', params: [...rootArg, ['k', 'int']], method: 'kthSmallest',
  principle: '搜索树的中序遍历严格递增。使用显式栈保存尚未访问的祖先，每弹出一个节点就确定下一名，到第 k 次立刻停止。',
  variables: { root: '待展开的子树', stack: '已进入但尚未按中序输出的节点', k: '距离目标还需弹出几个节点' },
  invariant: '沿左链压栈结束时，栈顶总是所有未输出节点中的最小值。弹栈后应只展开它的右子树。',
  time: 'O(h + k)。退出前最多弹出 k 个节点，仍留在栈内的不超过 h 个。',
  space: 'O(h)。显式栈只保存一条下降路径上的候选。',
  mistakes: '压栈顺序不等于中序访问顺序，不能在压栈时扣减 k。题目排名从 1 开始。',
  boundary: 'k = 1 返回最左节点，k = n 返回最右节点。演示要求非空严格搜索树且 k 在合法范围。',
  interview: '用显式栈避免把整棵树转为数组。若同一棵树需要频繁查询，可以在每个节点维护子树规模。',
  template: 'while (x != null || !st.isEmpty()) {\n    while (x != null) { st.push(x); x = x.left; }\n    x = st.pop();\n    if (--k == 0) return x.val;\n    x = x.right;\n}',
  source: `import java.util.*;
class Solution {
    public int kthSmallest(TreeNode root, int k) { // 输入保证为搜索树且排名从 1 开始。
        Deque<TreeNode> stack = new ArrayDeque<>(); // @start 保存未访问的祖先。
        while (root != null || !stack.isEmpty()) { // 存在待展开子树或尚未处理的栈帧就继续。
            while (root != null) { // 先下降到最小候选。
                stack.push(root); // @push 暂存当前节点，等左侧全部处理后再访问。
                root = root.left; // @left 沿左孩子继续走。
            }
            root = stack.pop(); // @pop 弹出当前中序最小节点。
            if (--k == 0) return root.val; // @rank 每访问一次扣掉一个名次，归零即命中。
            root = root.right; // @right 转入右子树，下一轮再次沿左链走。
        }
        throw new IllegalArgumentException("k 超出节点数"); // 防御不合法的排名。
    }
}`,
  cases: [[[[3, 1, 4, null, 2], 1], 1], [[[5, 3, 6, 2, 4, null, null, 1], 3], 3], [[[1, null, 2], 2], 2]],
  run(input, show) {
    const root = parse(input.root)
    function count(x: Tree, low: number, high: number): number {
      if (!x) return 0
      ensure(low < x.val && x.val < high, '请提供一棵合法的二叉搜索树。')
      return 1 + count(x.left, low, x.val) + count(x.right, x.val, high)
    }
    let k = integer(input.k, 'k', 1, count(root, -Infinity, Infinity))
    let x = root
    const stack: Node[] = [], order: number[] = [], labels = new Map<string, string>()
    function report(key: string, op: Operation, text: string) {
      show(key, op, text, { k, root: x?.val ?? null, 栈深: stack.length }, [
        tree(root, [x], labels), seq('待访问祖先', stack.map(s => s.val), stack.length ? [stack.length - 1] : [], { kind: 'stack' }),
        output('中序前缀', order),
      ])
    }
    report('start', 'init', `寻找中序序列的第 ${k} 项。`)
    while (x || stack.length) {
      while (x) {
        stack.push(x)
        report('push', 'push', `暂存 ${x.val}，先看它左边还有没有更小值。`)
        x = x.left
        report('left', 'move', x ? `移到左孩子 ${x.val}。` : '左侧已空，可以弹栈。')
      }
      x = stack.pop()!
      report('pop', 'pop', `弹出当前最小候选 ${x.val}。`)
      order.push(x.val)
      labels.set(x.id, `第 ${order.length} 名`)
      if (--k === 0) {
        report('rank', 'done', `已访问 ${order.length} 个节点，命中 ${x.val}。`)
        return x.val
      }
      report('rank', 'update', `尚需访问 ${k} 个节点。`)
      x = x.right
      report('right', 'move', x ? '转入右子树。' : '右侧为空，回到栈中祖先。')
    }
    throw Error('k 超出节点数。')
  },
})




const rightView = lesson({
  id: 199, title: '二叉树的右视图', slug: 'binary-tree-right-side-view', topic,
  difficulty: '中等', params: rootArg, method: 'rightSideView',
  principle: '先根、再右、后左地做深度优先遍历。在某个深度首次遇到的节点，一定是该层从右向左看到的第一个节点。',
  variables: { d: '当前节点所在深度，根为 0', ans: '已记录的各层右侧节点值', x: '当前访问的节点' },
  invariant: 'ans 长度为 k 时，深度 0 至 k − 1 的最右节点均已锁定。只有 d = k 才能追加新答案。',
  time: 'O(n)。每个节点检查一次深度和结果长度。',
  space: 'O(h)。只保留一条调用链，输出也至多 h 项。',
  mistakes: '只沿 right 指针向下会漏掉左子树中更深处的可见节点。若先左后右，得到的会是左视图。',
  boundary: '空树结果为空。右侧缺孩子时，左子树仍可能补齐更深层。',
  interview: '同一深度下，右子树中所有节点都先于左子树被访问。因此每层第一个被访问的节点就是应选节点。',
  template: 'if (x == null) return;\nif (ans.size() == d) ans.add(x.val);\nvisit(x.right,d+1,ans);\nvisit(x.left,d+1,ans);',
  source: `import java.util.*;
class Solution {
    public List<Integer> rightSideView(TreeNode root) { // 输出每层的最右节点值。
        List<Integer> ans = new ArrayList<>(); // @start 初始化可见节点列表。
        visit(root, 0, ans); // 深度从 0 开始。
        return ans; // @end 按层从上到下返回。
    }

    private void visit(TreeNode x, int d, List<Integer> ans) { // 深度优先搜索，优先进入右子树。
        if (x == null) return; // @empty 空节点不产生可见值。
        if (d == ans.size()) ans.add(x.val); // @view 首次抵达新层时记录该层最右节点。
        visit(x.right, d + 1, ans); // @right 右侧优先，保证首次到达的方向。
        visit(x.left, d + 1, ans); // @left 左侧负责补足右边没有到达的深度。
    }
}`,
  cases: [[[[1, 2, 3, null, 5, null, 4]], [1, 3, 4]], [[[1, 2, 3, 4]], [1, 3, 4]], [[[]], []]],
  run(input, show) {
    const root = parse(input.root), ans: number[] = [], labels = new Map<string, string>(), stack = ['rightSideView()']
    show('start', 'init', '先访问右侧，每层只记录第一个节点。', { ans }, [tree(root)])
    function visit(x: Tree, d: number) {
      stack.push(`visit(${x?.val ?? 'null'}, ${d})`)
      function report(key: string, op: Operation, text: string) {
        show(key, op, text, { x: x?.val ?? null, d, ans },
          [tree(root, [x], labels), output('右视图', ans)], stack)
      }
      if (!x) report('empty', 'return', '此处没有节点，回到上一层。')
      else {
        if (d === ans.length) {
          labels.set(x.id, '可见')
          ans.push(x.val)
          report('view', 'write', `首次到达深度 ${d}，从右侧看见 ${x.val}。`)
        } else report('view', 'compare', `深度 ${d} 已由 ${ans[d]} 占据，跳过 ${x.val}。`)
        report('right', 'call', '优先走右侧。')
        visit(x.right, d + 1)
        report('left', 'call', '再检查左侧能否补充更深的可见节点。')
        visit(x.left, d + 1)
      }
      stack.pop()
    }
    visit(root, 0)
    show('end', 'done', `右视图含 ${ans.length} 个节点。`, { ans }, [tree(root, [], labels), output('右视图', ans)])
    return ans
  },
})

const flatten = lesson({
  id: 114, title: '二叉树展开为链表', slug: 'flatten-binary-tree-to-linked-list', topic,
  difficulty: '中等', params: rootArg, method: 'flattened',
  principle: '前序顺序是根、左子树、右子树。沿左子树一路找最右节点，把原右子树暂接在其后，再令左子树整体接到当前节点右边，逐步消除左指针。',
  variables: { cur: '当前需要展开的节点', pred: '左子树沿右指针可达的最末端', root: '原根，展开后仍是链表头' },
  invariant: '处理 cur 之前，根到 cur 之前的右链已是最终前序前缀，余下部分仍按前序依次可达。',
  time: 'O(n)。主链上每个节点处理一次，寻找前驱时每条原有右边至多再经过一次。',
  space: 'O(1)。只改原有指针，使用两个游标，不需要栈或复制节点。',
  mistakes: '若未保存右子树就先覆盖 cur.right，将丢失原右侧。替换后还要清空 cur.left。',
  boundary: '空树直接结束，纯右链无需移动。演示入口 flattened 返回修改后的树，力扣提交使用原地方法 flatten。',
  interview: '解释如何把右子树推迟到左子树之后。前驱原本右侧为空，接上右子树不破坏已有的前序关系。',
  template: 'for (TreeNode x = root; x != null; x = x.right) {\n    if (x.left == null) continue;\n    TreeNode p = x.left;\n    while (p.right != null) p = p.right;\n    p.right = x.right; x.right = x.left; x.left = null;\n}',
  source: `class Solution {
    public void flatten(TreeNode root) { // 力扣要求原地修改，不另建节点。
        TreeNode cur = root; // @start 让游标指向尚未展开的后缀。
        while (cur != null) { // 遍历不断延长的右链。
            if (cur.left != null) { // @check 有左子树时才需要拼接。
                TreeNode pred = cur.left; // @find 进入左子树。
                while (pred.right != null) pred = pred.right; // @pred 找到可以接入原右子树的位置。
                pred.right = cur.right; // @attach 先把旧右子树保存在前驱后面。
                cur.right = cur.left; // @move 再让左子树整体成为右子树。
                cur.left = null; // @clear 断开旧左引用，完成当前节点展开。
            }
            cur = cur.right; // @next 沿最终前序方向继续。
        }
    }

    public TreeNode flattened(TreeNode root) { // 演示入口让修改结果可直接检查。
        flatten(root); // 调用原题方法。
        return root; // @end 返回仅含右孩子的树。
    }
}`,
  cases: [
    [[[1, 2, 5, 3, 4, null, 6]], [1, null, 2, null, 3, null, 4, null, 5, null, 6]],
    [[[]], []], [[[1, 2, null, 3]], [1, null, 2, null, 3]],
  ],
  run(input, show) {
    const root = parse(input.root)
    let cur = root
    const labels = new Map<string, string>(), order: number[] = []
    function report(key: string, op: Operation, text: string, pred: Tree = null) {
      show(key, op, text, { cur: cur?.val ?? null, pred: pred?.val ?? null },
        [tree(root, [cur, pred], labels), seq('固定的前序前缀', order, [], { kind: 'list' })],
        key === 'end' ? ['flattened()'] : ['flattened()', 'flatten()'])
    }
    report('start', 'init', '原地把每个节点的左子树移到右链。')
    while (cur) {
      report('check', 'compare', cur.left ? '左子树存在，寻找拼接位置。' : '没有左孩子，可以直接前进。')
      if (cur.left) {
        let pred = cur.left
        report('find', 'move', `从左孩子 ${pred.val} 开始向右查找。`, pred)
        while (pred.right) {
          pred = pred.right
          report('pred', 'move', `沿右指针到 ${pred.val}。`, pred)
        }
        pred.right = cur.right
        report('attach', 'write', `原右子树接到 ${pred.val} 之后，暂时保留原引用。`, pred)
        cur.right = cur.left
        cur.left = null
        report('clear', 'write', '左子树接到右侧并清空左指针。', pred)
      }
      order.push(cur.val)
      labels.set(cur.id, `第 ${order.length} 项`)
      cur = cur.right
      report('next', 'move', cur ? `继续处理 ${cur.val}。` : '已到达链尾。')
    }
    report('end', 'done', '所有左指针为空，沿右指针得到前序遍历。')
    return serialize(root)
  },
})

const rebuild = lesson({
  id: 105, title: '从前序与中序遍历序列构造二叉树', slug: 'construct-binary-tree-from-preorder-and-inorder-traversal', topic,
  difficulty: '中等', params: [['preorder', 'int[]'], ['inorder', 'int[]']], method: 'buildTree',
  principle: '前序序列中的下一个未读元素是当前根。用哈希表在中序中定位该根，左右区间的长度决定两边各含哪些节点，然后先构建左树再构建右树。',
  variables: { next: '前序中下一个未使用的位置', pos: '各值在中序中的唯一位置', l: '中序区间左边界，包含', r: '中序区间右边界，不含', mid: '当前根的中序下标' },
  invariant: 'build(pre,l,r) 从 next 开始恰好消费 r − l 个前序值，生成中序区间 [l,r) 所对应的子树。',
  time: '期望 O(n)。建立索引需要 n 次写入，每个节点只做一次哈希定位。',
  space: 'O(n)。位置表有 n 个键，另外需要 O(h) 递归栈，输出树不计。',
  mistakes: '用线性查找定位每个根会在斜树上退化到 O(n²)。共享前序游标时，若先建右树会消费错误区间。',
  boundary: '两个空数组构造空树。输入长度和值集合必须相同，各值唯一且能形成合法的遍历对。',
  interview: '用前序确定根，用中序划分左右范围。传递左闭右开区间并共享前序游标，避免切片和重复线性扫描。',
  template: 'if (l == r) return null;\nTreeNode x = new TreeNode(pre[next++]);\nint m = pos.get(x.val);\nx.left = build(pre,l,m);\nx.right = build(pre,m+1,r);\nreturn x;',
  source: `import java.util.*;
class Solution {
    private final Map<Integer, Integer> pos = new HashMap<>(); // 中序值到下标的查找表。
    private int next; // 全树共享一个前序读取位置。

    public TreeNode buildTree(int[] preorder, int[] inorder) { // 根据两种遍历重建无重复值的树。
        next = 0; // @start 每次构造前重置游标。
        pos.clear(); // 清空上一次的下标。
        for (int i = 0; i < inorder.length; i++) pos.put(inorder[i], i); // @index 预处理每个值的中序位置。
        return build(preorder, 0, inorder.length); // @end 初始范围覆盖整个中序数组。
    }

    private TreeNode build(int[] pre, int l, int r) { // 构建中序范围为 [l, r) 的子树。
        if (l == r) return null; // @empty 空区间无需消耗前序元素。
        TreeNode x = new TreeNode(pre[next++]); // @read 读取根后将前序游标推进一位。
        int mid = pos.get(x.val); // @locate 用中序位置将当前范围一分为二。
        x.left = build(pre, l, mid); // @left 前序中紧随根的是左子树。
        x.right = build(pre, mid + 1, r); // @right 左侧消费完毕后才轮到右侧。
        return x; // @return 返回组装好的子树。
    }
}`,
  cases: [
    [[[3, 9, 20, 15, 7], [9, 3, 15, 20, 7]], [3, 9, 20, null, null, 15, 7]],
    [[[-1], [-1]], [-1]], [[[], []], []], [[[1, 2, 3], [3, 2, 1]], [1, 2, null, 3]],
  ],
  run(input, show) {
    const pre = nums(input.preorder, 'preorder', 127), ino = nums(input.inorder, 'inorder', 127)
    ensure(pre.length === ino.length, '两个序列的长度必须相同。')
    requireDistinct(pre, '前序序列')
    requireDistinct(ino, '中序序列')
    const pos = new Map<number, number>(), stack = ['buildTree()']
    let root: Tree = null, next = 0
    show('start', 'init', '前序确定根，中序确定左右边界。', { next }, [seq('前序', pre), seq('中序', ino)])
    ino.forEach((v, i) => pos.set(v, i))
    show('index', 'write', '为每个中序值建立下标索引。', { next }, [seq('中序', ino),
      { title: '值 → 下标', kind: 'hash', entries: [...pos] }])
    function build(l: number, r: number, parent: Tree, side: 'left' | 'right') {
      stack.push(`build(${l}, ${r})`)
      const start = next
      function report(key: string, op: Operation, text: string, x: Tree, mid?: number) {
        show(key, op, text, { l, r, next, ...(mid === undefined ? {} : { mid }) }, [
          tree(root, [x]), seq('前序', pre, l < r ? [start] : [], { pointers: { next } }),
          seq('中序', ino, mid === undefined ? [] : [mid], { range: [l, r - 1] }),
        ], stack)
      }
      if (l === r) report('empty', 'return', '中序范围为空，前序游标不变。', parent)
      else {
        const x = node(pre[next], next++)
        if (parent) parent[side] = x
        else root = x
        report('read', 'read', `读取前序第 ${next} 个值 ${x.val} 作为当前根。`, x)
        const mid = pos.get(x.val)
        ensure(mid !== undefined && mid >= l && mid < r, '两个序列无法构成同一棵二叉树。')
        report('locate', 'read', `根在中序下标 ${mid}，左边有 ${mid - l} 个值，右边有 ${r - mid - 1} 个值。`, x, mid)
        report('left', 'call', `先构建左区间 [${l}, ${mid})。`, x, mid)
        build(l, mid, x, 'left')
        report('right', 'call', `再构建右区间 [${mid + 1}, ${r})。`, x, mid)
        build(mid + 1, r, x, 'right')
        report('return', 'return', `以 ${x.val} 为根的子树已经就绪。`, x, mid)
      }
      stack.pop()
    }
    build(0, ino.length, null, 'left')
    show('end', 'done', '两个序列均已完整使用。', { next }, [tree(root)])
    return serialize(root)
  },
})


const paths = lesson({
  id: 437, title: '路径总和 III', slug: 'path-sum-iii', topic,
  difficulty: '中等', params: [...rootArg, ['targetSum', 'int']], method: 'pathSum',
  principle: '根到当前点的累加值记为 sum。若某个祖先位置的前缀和为 sum − target，去掉该前缀便得到一条以当前点结尾的合法向下路径。',
  variables: { sum: '根至当前点的路径和，用 long', freq: '当前祖先链上相同前缀和的出现次数', count: '本子树贡献的路径数', target: '目标和' },
  invariant: '进入节点时，freq 只包含当前点之前的祖先前缀与空前缀。离开节点后要把它恢复为进入前的状态。',
  time: '期望 O(n)。每个节点执行常数次哈希计数操作，左右子树各遍历一次。',
  space: 'O(h)。只保留活跃路径上的前缀，计数归零时移除键，递归深度为 h。',
  mistakes: '先插入当前前缀再查询会在目标为 0 时多算空路径。漏掉回溯会把兄弟子树的前缀混入当前链。',
  boundary: '空前缀 0 必须预置一次，才能统计从根开始的路径。允许负数、零和重复前缀，累加值可能超过 int。',
  interview: '将数组前缀和计数扩展到树。DFS 的进入和离开对应插入与撤销，保证哈希表中只存在当前路径上的候选起点。',
  template: 'sum += x.val;\nint ans = freq.getOrDefault(sum - target, 0);\nfreq.merge(sum, 1, Integer::sum);\nans += dfs(x.left,sum) + dfs(x.right,sum);\nif (freq.merge(sum,-1,Integer::sum) == 0) freq.remove(sum);\nreturn ans;',
  source: `import java.util.*;
class Solution {
    public int pathSum(TreeNode root, int targetSum) { // 返回所有向下连续路径的命中次数。
        Map<Long, Integer> freq = new HashMap<>(); // 用 long 索引前缀，以免累加溢出。
        freq.put(0L, 1); // @start 为从根开始的路径准备一个空前缀。
        return dfs(root, 0L, targetSum, freq); // @end 所有命中按路径终点归属到各个节点。
    }

    private int dfs(TreeNode x, long sum, int target, Map<Long, Integer> freq) { // 传入当前祖先前缀和及频次。
        if (x == null) return 0; // @empty 空子树不贡献路径。
        sum += x.val; // @sum 把当前节点纳入前缀。
        int count = freq.getOrDefault(sum - target, 0); // @count 查询可以被减掉的祖先前缀数。
        freq.merge(sum, 1, Integer::sum); // @insert 当前前缀可以为后代所用。
        count += dfs(x.left, sum, target, freq); // @left 统计左子树中结束的路径。
        count += dfs(x.right, sum, target, freq); // @right 左侧撤销后再独立统计右侧。
        if (freq.merge(sum, -1, Integer::sum) == 0) freq.remove(sum); // @erase 退出时撤销当前前缀，并移除零计数。
        return count; // @return 交回本子树中所有合法路径的数量。
    }
}`,
  cases: [
    [[[10, 5, -3, 3, 2, null, 11, 3, -2, null, 1], 8], 3],
    [[[0, 0, 0], 0], 5], [[[], 0], 0], [[[1000000000, 1000000000, null, 1000000000], -1294967296], 0],
  ],
  run(input, show) {
    const root = parse(input.root), target = integer(input.targetSum, 'targetSum')
    const freq = new Map<number, number>([[0, 1]]), stack = ['pathSum()'], trail: number[] = []
    const table = (active?: number): View => ({
      title: '祖先前缀和 → 次数', kind: 'hash', entries: [...freq],
      active: active === undefined ? [] : [String(active)],
    })
    show('start', 'init', '插入一次空前缀，覆盖从根出发的路径。', { target }, [tree(root), table(0)])
    function dfs(x: Tree, sum: number): number {
      stack.push(`dfs(${x?.val ?? 'null'}, ${sum})`)
      function report(key: string, op: Operation, text: string, count?: number, active?: number) {
        show(key, op, text, { x: x?.val ?? null, sum, target, ...(count === undefined ? {} : { count }) },
          [tree(root, [x]), table(active), seq('当前路径', trail, [], { kind: 'stack' })], stack)
      }
      if (!x) {
        report('empty', 'return', '空子树没有新路径。')
        stack.pop()
        return 0
      }
      trail.push(x.val)
      sum += x.val
      report('sum', 'update', `加上 ${x.val} 后，当前前缀和为 ${sum}。`)
      let count = freq.get(sum - target) ?? 0
      report('count', 'read', `查找 ${sum} − (${target}) = ${sum - target}，以此处为终点的路径有 ${count} 条。`, count, sum - target)
      freq.set(sum, (freq.get(sum) ?? 0) + 1)
      report('insert', 'push', `将前缀 ${sum} 加入当前分支。`, count, sum)
      report('left', 'call', '继续统计左子树。', count)
      count += dfs(x.left, sum)
      report('right', 'call', `左侧已归还，累计 ${count} 条，接着检查右侧。`, count)
      count += dfs(x.right, sum)
      const n = freq.get(sum)! - 1
      if (n === 0) freq.delete(sum)
      else freq.set(sum, n)
      report('erase', 'pop', `离开节点 ${x.val}，前缀 ${sum} 的计数恢复为 ${n}。`, count, sum)
      report('return', 'return', `本子树贡献 ${count} 条路径。`, count)
      trail.pop()
      stack.pop()
      return count
    }
    const count = dfs(root, 0)
    show('end', 'done', `共有 ${count} 条向下路径的和为 ${target}。`, { target, count }, [tree(root), table()])
    return count
  },
})

const ancestor = lesson({
  id: 236, title: '二叉树的最近公共祖先', slug: 'lowest-common-ancestor-of-a-binary-tree', topic,
  difficulty: '中等', params: [...rootArg, ['p', 'int'], ['q', 'int']], method: 'ancestorValue',
  principle: '自底向上汇总搜索结果。如果左右子树各找到一个目标，那么当前根是它们首次汇合的位置。如果一个目标本身就是另一个的祖先，则搜索在该目标处停止。',
  variables: { root: '当前子树根', p: '目标节点之一，演示输入用唯一值定位', q: '另一个目标节点', left: '左侧搜索结果', right: '右侧搜索结果' },
  invariant: '对于包含零、一个或两个目标的子树，辅助函数分别返回空、唯一目标、最近公共祖先。要求两个目标都在树中。',
  time: 'O(n)。每个节点至多被主搜索检查一次，演示入口按值找引用另需两次 O(n) 扫描。',
  space: 'O(h)。搜索只需沿树高展开，定位与主搜索分阶段执行。',
  mistakes: '不能把当前节点必须严格高于两个目标当作条件，节点可以是自己的祖先。原题按引用比较，不能默认值可替代身份。',
  boundary: '演示要求值唯一，p 与 q 是树中不同的值。若二者位于同一侧，直接把那一侧的非空结果向上传。',
  interview: '讲清递归返回值的三种含义，再说明两侧非空代表目标分居两侧。若命中目标即返回，另一个在下方时当前节点自然是答案。',
  template: 'if (x == null || x == p || x == q) return x;\nTreeNode a = lca(x.left,p,q), b = lca(x.right,p,q);\nif (a != null && b != null) return x;\nreturn a != null ? a : b;',
  source: `class Solution {
    public TreeNode lowestCommonAncestor(TreeNode root, TreeNode p, TreeNode q) { // 力扣入口按节点身份判断。
        if (root == null || root == p || root == q) return root; // @hit 空树或命中目标时直接返回。
        TreeNode left = lowestCommonAncestor(root.left, p, q); // @left 搜索左子树并保留其证据。
        TreeNode right = lowestCommonAncestor(root.right, p, q); // @right 再独立搜索右子树。
        if (left != null && right != null) return root; // @merge 目标分居两侧，当前点就是首次汇合处。
        return left != null ? left : right; // @pass 目标都在一边或都不在，传回唯一可能的结果。
    }

    private TreeNode find(TreeNode x, int value) { // 演示辅助方法，按唯一值取得树中真实引用。
        if (x == null || x.val == value) return x; // @find 空位置或命中时停止本次查找。
        TreeNode a = find(x.left, value); // @seek 尝试左子树。
        return a != null ? a : find(x.right, value); // @seekRight 左边未找到才转向右边。
    }

    public int ancestorValue(TreeNode root, int p, int q) { // @start 演示用两个整数指定目标。
        TreeNode a = find(root, p), b = find(root, q); // @targets 将各自的值解析为树中节点。
        return lowestCommonAncestor(root, a, b).val; // @end 调用原题方法，返回答案的值。
    }
}`,
  cases: [
    [[[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 1], 3],
    [[[3, 5, 1, 6, 2, 0, 8, null, null, 7, 4], 5, 4], 5],
    [[[1, 2, 3, 4, 5], 4, 5], 2],
  ],
  run(input, show) {
    const root = parse(input.root), p = integer(input.p, 'p'), q = integer(input.q, 'q')
    const values = serialize(root).filter((v): v is number => v !== null)
    requireDistinct(values, '节点值')
    ensure(p !== q && values.includes(p) && values.includes(q), 'p、q 必须是树中两个不同的节点值。')
    const labels = new Map<string, string>(), stack = ['ancestorValue()']
    show('start', 'init', `定位节点 ${p} 与 ${q}，再寻找首次汇合点。`, { p, q }, [tree(root)])
    function find(x: Tree, value: number): Tree {
      stack.push(`find(${x?.val ?? 'null'}, ${value})`)
      let result: Tree = null
      if (x) {
        show('find', 'compare', `定位 ${value}，检查节点 ${x.val}。`, { x: x.val, value }, [tree(root, [x], labels)], stack)
        result = x.val === value ? x : find(x.left, value) ?? find(x.right, value)
      }
      stack.pop()
      return result
    }
    const a = find(root, p)!, b = find(root, q)!
    labels.set(a.id, 'p')
    labels.set(b.id, 'q')
    show('targets', 'read', '已获得目标节点引用，开始按子树搜索。', { p, q }, [tree(root, [a, b], labels)])
    function lca(x: Tree): Tree {
      stack.push(`lowestCommonAncestor(${x?.val ?? 'null'})`)
      function report(key: string, op: Operation, text: string, extra: Vars = {}) {
        show(key, op, text, { root: x?.val ?? null, p, q, ...extra }, [tree(root, [x], labels)], stack)
      }
      let result = x
      if (!x || x === a || x === b) {
        report('hit', 'return', x ? `命中目标 ${x.val}，无需继续查其后代。` : '此处为空，返回空。')
      } else {
        report('left', 'call', '先搜左边。')
        const left = lca(x.left)
        report('right', 'call', `左侧返回 ${left?.val ?? 'null'}，继续搜右边。`, { left: left?.val ?? null })
        const right = lca(x.right)
        const vars = { left: left?.val ?? null, right: right?.val ?? null }
        if (left && right) report('merge', 'return', `两侧都找到目标，在 ${x.val} 汇合。`, vars)
        else {
          result = left ?? right
          report('pass', 'return', `向上传递 ${result?.val ?? 'null'}。`, vars)
        }
      }
      stack.pop()
      return result
    }
    const answer = lca(root)!
    show('end', 'done', `最近公共祖先是 ${answer.val}。`, { p, q, 祖先: answer.val }, [tree(root, [answer], labels)])
    return answer.val
  },
})

const maxPath = lesson({
  id: 124, title: '二叉树中的最大路径和', slug: 'binary-tree-maximum-path-sum', topic,
  difficulty: '困难', params: rootArg, method: 'maxPathSum',
  principle: '任意非空路径都有一个最高节点。以它为中心时可以同时拼接左右正贡献，向父节点继续延伸时只能带上一侧。后序遍历同时解决这两个问题。',
  variables: { best: '所有中心点得到的最大非空路径和', left: '左侧可接入的非负收益', right: '右侧可接入的非负收益', x: '当前被枚举的最高节点' },
  invariant: 'gain(x) 是必须从 x 开始、只能向下走一条链的最大和。best 在访问完 x 后已覆盖其整棵子树内的所有路径。',
  dp: ['令 gain(x) 表示以 x 为起点向下的最大单链和。', 'gain(x) = x.val + max(0, gain(left), gain(right))。同时用 x.val 加两侧正贡献更新全局答案。', '空树收益为 0，全局最佳从最小整数开始，以保证路径非空。', '后序遍历，先收集两个孩子的收益。', '所有节点都作为中心尝试一次，答案取 best，根的单链收益不一定最大。'],
  time: 'O(n)。每个节点只进行一次常数规模的收益合并。',
  space: 'O(h)。递归栈按树高增长，不需要为每个节点额外缓存。',
  mistakes: '把全局答案初始化为 0 会使全负树错误选择空路径。把左右两侧同时返回给父节点会形成分叉。',
  boundary: '树至少含一个节点。全为负数时选择最大的单个节点，单侧收益小于 0 时可以放弃该侧。',
  interview: '分离局部状态与全局目标。向上只能返回单臂收益，在当前节点可以形成两臂路径；所有可能的最高点都被枚举。',
  template: 'if (x == null) return 0;\nint l = Math.max(0,gain(x.left)), r = Math.max(0,gain(x.right));\nbest = Math.max(best,x.val+l+r);\nreturn x.val + Math.max(l,r);',
  source: `class Solution {
    private int best; // 保存已尝试的非空路径最大和。

    public int maxPathSum(TreeNode root) { // 题目保证树非空。
        best = Integer.MIN_VALUE; // @start 全负树也必须选一个实际节点。
        gain(root); // 枚举所有可能的路径最高点。
        return best; // @end 返回最大的局部拼接结果。
    }

    private int gain(TreeNode x) { // 返回从 x 向下延伸的最佳单链。
        if (x == null) return 0; // @empty 空孩子没有收益。
        int left = Math.max(0, gain(x.left)); // @left 负收益分支可以舍弃。
        int right = Math.max(0, gain(x.right)); // @right 同样处理右侧。
        best = Math.max(best, x.val + left + right); // @join 作为路径最高点时可以连接两侧。
        return x.val + Math.max(left, right); // @give 向父节点仅传递一条向下链。
    }
}`,
  cases: [[[[-10, 9, 20, null, null, 15, 7]], 42], [[[-3]], -3], [[[-8, -2, -5]], -2], [[[1, 2, 3]], 6]],
  run(input, show) {
    const root = parse(input.root), labels = new Map<string, string>(), stack = ['maxPathSum()']
    ensure(root, 'root 至少需要一个节点。')
    let best = -2147483648
    show('start', 'init', '用最小整数初始化，保证最终选取非空路径。', { best }, [tree(root)])
    function gain(x: Tree): number {
      stack.push(`gain(${x?.val ?? 'null'})`)
      function report(key: string, op: Operation, text: string, extra: Vars = {}) {
        show(key, op, text, { x: x?.val ?? null, best, ...extra }, [tree(root, [x], labels)], stack)
      }
      if (!x) {
        report('empty', 'return', '空节点贡献为 0。')
        stack.pop()
        return 0
      }
      report('left', 'call', '求左侧单臂收益，负数丢弃。')
      const left = Math.max(0, gain(x.left))
      report('right', 'call', `左侧可贡献 ${left}，接着求右侧。`, { left })
      const right = Math.max(0, gain(x.right))
      const sum = integer(x.val + left + right, '候选路径和')
      best = Math.max(best, sum)
      report('join', 'update', `经过 ${x.val} 的路径可得 ${x.val} + ${left} + ${right} = ${sum}。`, { left, right, 候选: sum })
      const value = x.val + Math.max(left, right)
      labels.set(x.id, `贡献 ${value}`)
      report('give', 'return', `向上只传递较好的单臂，收益为 ${value}。`, { left, right, 收益: value })
      stack.pop()
      return value
    }
    gain(root)
    show('end', 'done', `最大非空路径和为 ${best}。`, { best }, [tree(root, [], labels)])
    return best
  },
})

export const treeLessons: Lesson[] = [
  depth, invert, symmetry, diameter, levels, sorted, valid, kth,
  rightView, flatten, rebuild, paths, ancestor, maxPath,
]

