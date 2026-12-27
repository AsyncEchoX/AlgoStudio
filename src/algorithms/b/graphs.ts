import type { Edge, Lesson, Operation, View } from '../../engine/types'
import { array, ensure, grid, integer, lesson, matrix, nums, output, seq, strings, type Vars } from './author'

type Cell = [number, number]
const topic = '图论'
const dirs: Cell[] = [[-1, 0], [1, 0], [0, -1], [0, 1]]

function queueView(q: Cell[]): View {
  return seq('队列 · 左侧先出', q.map(([r, c]) => `(${r},${c})`), q.length ? [0] : [], { kind: 'queue' })
}

const islands = lesson({
  id: 200, title: '岛屿数量', slug: 'number-of-islands', topic,
  difficulty: '中等', params: [['grid', 'String[]']], method: 'countIslands',
  principle: '把每个陆地格看作节点，横竖相邻的陆地之间有边。扫描时每发现一块未访问的陆地，就从它发起一次广度优先搜索，淹没整个连通分量。',
  variables: { count: '已发现的岛屿数', q: '已标记、待向外扩展的陆地', r: '新岛屿起始行', c: '新岛屿起始列', x: '待检查的邻居行', y: '待检查的邻居列' },
  invariant: '每次 BFS 结束时，起点可达的全部陆地都已变成 0，其他未访问岛屿不受影响。因此一次启动对应一个岛屿。',
  time: 'O(mn)。扫描全部格子，陆地只入队一次，每次至多检查四个方向。',
  space: 'O(mn)。原题就地改格子，队列最多存放全部陆地。演示把字符串行转成字符网格还需 O(mn) 空间。',
  mistakes: '如果出队时才标记，多个邻居会重复加入同一格。只允许上下左右相连，对角相邻不连通。',
  boundary: '演示每行用只含 0、1 的等长字符串表示。空网格和全水网格返回 0，所有陆地相连返回 1。',
  interview: '这是无向网格连通分量计数。每发现一个新起点就加一，随后完整遍历其分量，保证不会在后续扫描中重复计数。',
  template: 'if (a[r][c] == \'1\') {\n    count++;\n    a[r][c] = \'0\'; q.offer(new int[]{r,c});\n    while (!q.isEmpty()) { /* 取队首，四邻陆地先标记再入队 */ }\n}',
  source: `import java.util.*;
class Solution {
    public int numIslands(char[][] grid) { // 力扣入口，允许把访问过的陆地改成水。
        if (grid.length == 0) return 0; // @empty 空网格没有岛屿。
        int m = grid.length, n = grid[0].length, count = 0; // @start 记录地图大小和岛屿总数。
        int[][] dirs = {{-1,0}, {1,0}, {0,-1}, {0,1}}; // 只允许上下左右移动。
        Deque<int[]> q = new ArrayDeque<>(); // 保存已发现、待展开的坐标。
        for (int r = 0; r < m; r++) { // 从上到下扫描。
            for (int c = 0; c < n; c++) { // 每行从左到右。
                if (grid[r][c] != '1') continue; // @scan 水与已处理格直接跳过。
                count++; // @count 每个新起点代表一个独立分量。
                grid[r][c] = '0'; // 起点入队前先标记。
                q.addLast(new int[]{r,c}); // @seed 开始淹没当前岛屿。
                while (!q.isEmpty()) { // 处理完当前分量再继续扫描。
                    int[] p = q.removeFirst(); // @pop 取出一个已发现的陆地。
                    for (int[] d : dirs) { // 检查四个邻居。
                        int x = p[0] + d[0], y = p[1] + d[1]; // 计算相邻坐标。
                        if (x < 0 || x >= m || y < 0 || y >= n) continue; // 排除越界。
                        if (grid[x][y] != '1') continue; // @check 排除水或已标记的陆地。
                        grid[x][y] = '0'; // @mark 在其他格子发现它之前标记。
                        q.addLast(new int[]{x,y}); // @push 队尾加入新发现的邻居。
                    }
                }
            }
        }
        return count; // @end 扫描结束后，启动 BFS 的次数就是答案。
    }

    public int countIslands(String[] grid) { // @input 演示用字符串数组输入，每个字符串是一行。
        char[][] a = new char[grid.length][]; // 分配字符网格。
        for (int i = 0; i < a.length; i++) a[i] = grid[i].toCharArray(); // 将字符 0 与 1 保持为 char。
        return numIslands(a); // 调用原题方法。
    }
}`,
  cases: [
    [[['11000', '11000', '00100', '00011']], 3],
    [[['11110', '11010', '11000', '00000']], 1],
    [[['00', '00']], 0], [[[]], 0],
  ],
  run(input, show) {
    const rows = strings(input.grid, 'grid', 20, 20)
    ensure(rows.every(s => s.length === rows[0].length && /^[01]*$/.test(s)), '每一行应是只含 0 和 1 的等长字符串。')
    const a = rows.map(s => s.split('')), q: Cell[] = [], visited: string[] = []
    const m = a.length, n = a[0]?.length ?? 0
    let count = 0
    function report(key: string, op: Operation, text: string, active: string[] = [], more: Vars = {}) {
      show(key, op, text, { count, m, n, ...more }, [
        grid('地图 · 1 陆地，0 水，已标记处为访问过的陆地', a, active, { settled: visited }), queueView(q),
      ], key === 'input' ? ['countIslands()'] : ['countIslands()', 'numIslands()'])
    }
    report('input', 'init', '读取字符地图，横竖相邻的陆地属于同一座岛。')
    if (!m) {
      report('empty', 'done', '输入为空，没有岛屿。')
      return 0
    }
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < n; c++) {
        const start = `${r},${c}`
        if (a[r][c] !== '1') {
          report('scan', 'read', `(${start}) 是水或已访问，继续扫描。`, [start], { r, c })
          continue
        }
        count++
        report('count', 'update', `在 (${start}) 发现第 ${count} 座岛。`, [start], { r, c })
        a[r][c] = '0'
        visited.push(start)
        q.push([r, c])
        report('seed', 'push', '标记并将起点入队。', [start], { r, c })
        while (q.length) {
          const p = q.shift()!
          report('pop', 'pop', `从 (${p}) 检查四个方向。`, [String(p)], { r, c, p })
          for (const [dr, dc] of dirs) {
            const x = p[0] + dr, y = p[1] + dc, id = `${x},${y}`
            if (x < 0 || x >= m || y < 0 || y >= n) continue
            const vars = { r, c, p, x, y }
            if (a[x][y] !== '1') {
              report('check', 'compare', `(${id}) 无新陆地，跳过。`, [String(p), id], vars)
              continue
            }
            a[x][y] = '0'
            visited.push(id)
            report('mark', 'write', `(${id}) 连通，先改为 0 防止重复发现。`, [id], vars)
            q.push([x, y])
            report('push', 'push', `将 (${id}) 追加到队尾。`, [id], vars)
          }
        }
      }
    }
    report('end', 'done', `共发现 ${count} 个连通分量。`)
    return count
  },
})

const oranges = lesson({
  id: 994, title: '腐烂的橘子', slug: 'rotting-oranges', topic,
  difficulty: '中等', params: [['grid', 'int[][]']], method: 'orangesRotting',
  principle: '所有最初腐烂的橘子是同时启动的源点。多源 BFS 按传播时间分层，一轮只处理上一刻已腐烂的橘子，最晚被到达的时间即为所需分钟数。',
  variables: { fresh: '剩余新鲜橘子总数', minutes: '已展开的传播轮数', size: '本轮开始时的源点个数', q: '按到达时间排列的腐烂橘子坐标' },
  invariant: '进入一轮时，队列里全是恰好在 minutes 时刻腐烂、还没向外传播的格子。新入队格子要等下一轮才能传播。',
  time: 'O(mn)。扫描一次地图，每个橘子至多入队一次，每次做四次邻域检查。',
  space: 'O(mn)。全部橘子初始就已腐烂时，队列可能装下整张图。',
  mistakes: '一边扩散一边动态读取队长会把多分钟合并成一分钟。新鲜橘子归零时应停止，避免多计最后一轮。',
  boundary: '没有新鲜橘子直接返回 0。如果存在隔离区域，队列耗尽后 fresh 仍大于 0，应返回 -1。',
  interview: '把时间看作无权图的最短距离。所有初始腐烂位置一起进入第 0 层，格子第一次被访问时即获得最早腐烂时刻。',
  template: 'while (fresh > 0 && !q.isEmpty()) {\n    int size = q.size(); minutes++;\n    while (size-- > 0) { /* 四邻中的 1 改 2，fresh--，入队 */ }\n}\nreturn fresh == 0 ? minutes : -1;',
  source: `import java.util.*;
class Solution {
    public int orangesRotting(int[][] grid) { // 每分钟只向水平或竖直方向传播。
        int m = grid.length, n = grid[0].length; // @start 读取网格尺寸。
        int fresh = 0, minutes = 0; // 初始时刻为第 0 分钟。
        Deque<int[]> q = new ArrayDeque<>(); // 保存最早腐烂的传播源。
        for (int r = 0; r < m; r++) { // 遍历每一行。
            for (int c = 0; c < n; c++) { // 遍历这一行的格子。
                if (grid[r][c] == 1) fresh++; // @fresh 计数新鲜橘子。
                if (grid[r][c] == 2) q.addLast(new int[]{r,c}); // @seed 所有初始腐烂位置同时入队。
            }
        }
        int[][] dirs = {{-1,0}, {1,0}, {0,-1}, {0,1}}; // 四个可传播方向。
        while (fresh > 0 && !q.isEmpty()) { // 仍有新鲜橘子且可以传播时继续。
            int size = q.size(); // 冻结该时刻的传播源数量。
            minutes++; // @minute 当前批次的邻居将在此分钟腐烂。
            for (int i = 0; i < size; i++) { // 只处理本轮已有源点。
                int[] p = q.removeFirst(); // @pop 从队首取一个传播源。
                for (int[] d : dirs) { // 向四邻扩展。
                    int x = p[0] + d[0], y = p[1] + d[1]; // 得到邻居坐标。
                    if (x < 0 || x >= m || y < 0 || y >= n) continue; // 边界外不处理。
                    if (grid[x][y] != 1) continue; // @check 只会感染新鲜的橘子。
                    grid[x][y] = 2; // 在入队前标记，避免同时被两个源重复感染。
                    fresh--; // @rot 每个新鲜橘子仅扣除一次。
                    q.addLast(new int[]{x,y}); // @push 等下一轮才允许它继续传播。
                }
            }
        }
        return fresh == 0 ? minutes : -1; // @end 有剩余表明无法到达所有新鲜橘子。
    }
}`,
  cases: [
    [[[[2, 1, 1], [1, 1, 0], [0, 1, 1]]], 4],
    [[[[2, 1, 1], [0, 1, 1], [1, 0, 1]]], -1],
    [[[[0, 2]]], 0], [[[[2, 1, 1, 1, 2]]], 2],
  ],
  run(input, show) {
    const a = matrix(input.grid, 'grid', 20, 0, 2), q: Cell[] = [], rotten: string[] = []
    const m = a.length, n = a[0].length
    let fresh = 0, minutes = 0
    function report(key: string, op: Operation, text: string, active: string[] = [], more: Vars = {}) {
      show(key, op, text, { minutes, fresh, 队列长度: q.length, ...more },
        [grid('橘子 · 0 空，1 新鲜，2 腐烂', a, active, { settled: rotten }), queueView(q)])
    }
    report('start', 'init', '扫描所有格子，找出第 0 分钟的传播源。')
    for (let r = 0; r < m; r++) {
      for (let c = 0; c < n; c++) {
        const id = `${r},${c}`
        if (a[r][c] === 1) {
          fresh++
          report('fresh', 'update', `(${id}) 新鲜，计数加一。`, [id], { r, c })
        }
        if (a[r][c] === 2) {
          q.push([r, c])
          rotten.push(id)
          report('seed', 'push', `(${id}) 是初始传播源。`, [id], { r, c })
        }
      }
    }
    while (fresh > 0 && q.length) {
      const size = q.length
      minutes++
      report('minute', 'update', `第 ${minutes} 分钟，本轮只处理已有的 ${size} 个源点。`, q.map(String), { size })
      for (let i = 0; i < size; i++) {
        const p = q.shift()!
        report('pop', 'pop', `从 (${p}) 向四邻传播。`, [String(p)], { size, i, p })
        for (const [dr, dc] of dirs) {
          const x = p[0] + dr, y = p[1] + dc, id = `${x},${y}`
          if (x < 0 || x >= m || y < 0 || y >= n) continue
          const vars = { size, i, p, x, y }
          if (a[x][y] !== 1) {
            report('check', 'compare', `(${id}) 没有新鲜橘子，略过。`, [String(p), id], vars)
            continue
          }
          a[x][y] = 2
          rotten.push(id)
          fresh--
          report('rot', 'write', `(${id}) 变为 2，新鲜数降至 ${fresh}。`, [id], vars)
          q.push([x, y])
          report('push', 'push', '新腐烂的橘子排入下一轮。', [id], vars)
        }
      }
    }
    const result = fresh ? -1 : minutes
    report('end', 'done', fresh ? `仍有 ${fresh} 个无法到达，返回 -1。` : `全部腐烂，耗时 ${minutes} 分钟。`, [], { 结果: result })
    return result
  },
})


const courses = lesson({
  id: 207, title: '课程表', slug: 'course-schedule', topic,
  difficulty: '中等', params: [['numCourses', 'int'], ['prerequisites', 'int[][]']], method: 'canFinish',
  principle: '把每个先修条件 [a,b] 画成 b → a。入度表示未完成的先修课数量。用 Kahn 拓扑排序反复取出零入度课程，删除它们对后继课程的约束。',
  variables: { graph: '从课程到其直接后续课程的邻接表', degree: '各门课尚缺的先修课数量', q: '当前已经满足全部先修条件的课', done: '已完成课程数量' },
  invariant: '队列包含所有尚未处理且剩余入度为 0 的节点。每条边只在其起点被处理时消除一次。',
  time: 'O(V + E)。V 门课各入队出队至多一次，E 个先修关系各插入并检查一次。',
  space: 'O(V + E)。邻接表存放顶点和边，入度数组与队列分别最多 V 项。',
  mistakes: '先修关系 [a,b] 表示先学 b 再学 a，入度增加的是 a。队列为空不能直接判成功，还需核对已完成数量。',
  boundary: '没有先修关系时每门课都能入队。孤立课程需要计数，任一连通分量存在有向环都会导致失败。',
  interview: '如果剩余图中每个节点都有入边，沿前驱不断回溯会重访顶点，因此存在环。用处理数量是否等于总数就能判定。',
  template: 'for (int[] e : pre) { g.get(e[1]).add(e[0]); in[e[0]]++; }\nfor (int i=0;i<n;i++) if (in[i]==0) q.add(i);\nwhile (!q.isEmpty()) {\n    int u=q.remove(); done++;\n    for (int v:g.get(u)) if (--in[v]==0) q.add(v);\n}\nreturn done==n;',
  source: `import java.util.*;
class Solution {
    public boolean canFinish(int numCourses, int[][] prerequisites) { // 课程编号从 0 至 numCourses - 1。
        List<List<Integer>> graph = new ArrayList<>(); // @start 为每门课准备后继列表。
        int[] degree = new int[numCourses]; // 入度初始均为 0。
        for (int i = 0; i < numCourses; i++) graph.add(new ArrayList<>()); // 每个顶点都有独立列表。
        for (int[] pair : prerequisites) { // 依次处理一对先修关系。
            graph.get(pair[1]).add(pair[0]); // 先修课指向后继课。
            degree[pair[0]]++; // @edge 后继课的先修条件多一项。
        }
        Deque<Integer> q = new ArrayDeque<>(); // 保存可以立即修读的课程。
        for (int i = 0; i < numCourses; i++) { // 初始扫描所有课程。
            if (degree[i] == 0) q.addLast(i); // @seed 先把不依赖其他课的课程入队。
        }
        int done = 0; // 已处理数量从零开始。
        while (!q.isEmpty()) { // 每一步消去一个可修读顶点。
            int u = q.removeFirst(); // @pop 选出下一门课。
            done++; // @done 计入已修课程。
            for (int v : graph.get(u)) { // 检查本课可以解锁的后继。
                degree[v]--; // @dec 后继 v 少一个未满足条件。
                if (degree[v] == 0) q.addLast(v); // @push 刚解除全部约束时入队一次。
            }
        }
        return done == numCourses; // @end 若仍有课程未处理，剩余依赖中存在环。
    }
}`,
  cases: [
    [[4, [[1, 0], [2, 0], [3, 1], [3, 2]]], true],
    [[2, [[0, 1], [1, 0]]], false],
    [[3, []], true], [[4, [[1, 0], [2, 1], [1, 2]]], false],
  ],
  run(input, show) {
    const n = integer(input.numCourses, 'numCourses', 1, 64)
    const pairs = array(input.prerequisites, 'prerequisites').map((pair, i) => {
      const edge = nums(pair, `prerequisites[${i}]`, 2, 0, n - 1)
      ensure(edge.length === 2, '先修关系应为 [课程, 先修课]。')
      return edge
    })
    const degree = Array<number>(n).fill(0), q: number[] = [], order: number[] = []
    const graph = Array.from({ length: n }, () => [] as number[])
    const settled: string[] = [], edges: Edge[] = []
    function report(key: string, op: Operation, text: string, focus: number[] = [], extra: Vars = {}) {
      const nodes = degree.map((d, i) => ({ id: String(i), label: String(i), detail: `入度 ${d}` }))
      const active = focus.map(String)
      show(key, op, text, { numCourses: n, done: order.length, q, ...extra }, [
        { kind: 'graph', title: '先修课 → 后继课', nodes, edges, settled, active },
        { kind: 'adjacency', title: '邻接表', entries: graph.map((vs, i) => [i, vs.join('，') || '∅']), active },
        seq('可修队列', q, q.length ? [0] : [], { kind: 'queue' }), output('已完成顺序', order),
      ])
    }
    report('start', 'init', '先创建课程节点，再加入先修关系。')
    for (const [v, u] of pairs) {
      ensure(!graph[u].includes(v), '先修关系列表中不能有重复关系。')
      graph[u].push(v)
      degree[v]++
      edges.push({ from: String(u), to: String(v), directed: true })
      report('edge', 'write', `先修 ${u} 再修 ${v}，课程 ${v} 的入度增至 ${degree[v]}。`, [u, v], { pair: [v, u] })
    }
    for (let i = 0; i < n; i++) {
      if (degree[i] === 0) {
        q.push(i)
        report('seed', 'push', `课程 ${i} 不依赖其他课，加入队列。`, [i], { i })
      }
    }
    while (q.length) {
      const u = q.shift()!
      report('pop', 'pop', `取出课程 ${u}。`, [u], { u })
      order.push(u)
      settled.push(String(u))
      report('done', 'visit', `完成课程 ${u}，累计 ${order.length} 门。`, [u], { u })
      for (const v of graph[u]) {
        const edge = edges.find(e => e.from === String(u) && e.to === String(v))!
        edge.active = true
        degree[v]--
        report('dec', 'update', `移除 ${u} 对 ${v} 的约束，入度剩余 ${degree[v]}。`, [u, v], { u, v })
        edge.active = false
        if (degree[v] === 0) {
          q.push(v)
          report('push', 'push', `课程 ${v} 的条件全部满足，进入可修队列。`, [v], { u, v })
        }
      }
    }
    const ok = order.length === n
    report('end', 'done', ok ? '所有课程均已完成，存在拓扑顺序。' : `还有 ${n - order.length} 门课受阻，依赖中存在环。`,
      degree.flatMap((d, i) => d ? [i] : []), { 可完成: ok })
    return ok
  },
})

type TrieNode = { id: string; next: Map<string, TrieNode>; end: boolean; label: string }

const trie = lesson({
  id: 208, title: '实现 Trie (前缀树)', slug: 'implement-trie-prefix-tree', topic: 'Trie',
  difficulty: '中等', params: [['ops', 'String[]'], ['words', 'String[]']], method: 'apply',
  principle: '根代表空前缀，沿一个小写字母向下一层。相同前缀共用节点，整词查询必须额外检查单词结束标记，前缀查询只需路径存在。',
  variables: { root: '公共空前缀', next: '固定 26 个小写字母的出边', end: '沿根到该节点的路径是否构成已插入的完整单词', node: '当前匹配位置' },
  invariant: '处理完前 i 个字符后，当前节点唯一代表该长度为 i 的前缀。插入只补建缺失节点，已经共享的路径不被覆盖。',
  time: '单次操作 O(L)，L 为当前字符串长度。字符映射和数组下标查找都是常数操作。',
  space: '所有操作累计 O(26P)，P 为不同前缀数（含根）。固定字母表时即 O(P)，查询额外空间 O(1)。',
  mistakes: 'search 只判断路径存在会把尚未插入的短前缀当作单词。重复插入不能清除旧节点的 end。',
  boundary: '演示 ops 与 words 等长，依次执行 insert、search 或 startsWith，插入输出 null。每个词由小写英文字母组成。初始化由入口自动完成。',
  interview: '用 apple 说明路径 app 已存在但整词 app 未必存在。Trie 让所有前缀查询按查询长度完成，代价是给节点预留子指针数组。',
  template: 'Node x = root;\nfor (char c : s.toCharArray()) {\n    int k = c - \'a\';\n    if (x.next[k] == null) x.next[k] = new Node();\n    x = x.next[k];\n}\nx.end = true;',
  source: `import java.util.*;
class Solution {
    public List<Boolean> apply(String[] ops, String[] words) { // 演示入口把多次操作作为一次调用。
        Trie t = new Trie(); // @start 创建一棵空前缀树。
        List<Boolean> ans = new ArrayList<>(); // 每次操作写入一个对应结果。
        for (int i = 0; i < ops.length; i++) { // 按输入顺序执行操作。
            String w = words[i]; // @word 取出本次操作的参数。
            switch (ops[i]) { // 按操作名调用相应的公开方法。
                case "insert" -> { t.insert(w); ans.add(null); } // @insert 插入方法没有返回值，结果记作 null。
                case "search" -> ans.add(t.search(w)); // @search 检查整个词。
                case "startsWith" -> ans.add(t.startsWith(w)); // @prefix 只检查前缀路径。
                default -> throw new IllegalArgumentException("未知操作"); // 拒绝未知指令。
            }
        }
        return ans; // @end 返回顺序与输入一致的结果。
    }
}

class Trie { // 力扣设计题入口，可单独提交此类。
    private static class Node { // 前缀树节点。
        Node[] next = new Node[26]; // 每个小写字母有一个子指针。
        boolean end; // 默认不是单词终点。
    }

    private final Node root = new Node(); // 所有词共享同一个空前缀。
    public Trie() {} // 构造时根节点已经初始化。

    public void insert(String word) { // 插入一个完整单词。
        Node node = root; // @root 从空前缀开始。
        for (int i = 0; i < word.length(); i++) { // 逐字符扩展。
            int k = word.charAt(i) - 'a'; // @index 映射到 0 至 25。
            if (node.next[k] == null) node.next[k] = new Node(); // @create 首次出现的前缀才创建节点。
            node = node.next[k]; // @move 进入更长一位的前缀。
        }
        node.end = true; // @mark 标记完整单词，重复插入保持为真。
    }

    private Node find(String s) { // 沿已有路径查找，不创建节点。
        Node node = root; // @lookup 每次查询都从根开始。
        for (int i = 0; i < s.length(); i++) { // 依次检查每个字符。
            node = node.next[s.charAt(i) - 'a']; // @follow 按字符到达下一层。
            if (node == null) return null; // @miss 缺失出边代表路径不存在。
        }
        return node; // @found 找到对应前缀的最后一个节点。
    }

    public boolean search(String word) { // 完整单词查找。
        Node node = find(word); // 先确认路径存在。
        return node != null && node.end; // @whole 还必须有完整单词标记。
    }

    public boolean startsWith(String prefix) { // 前缀查询。
        return find(prefix) != null; // @hasPrefix 无需检查终点标记。
    }
}`,
  cases: [
    [[['insert', 'search', 'search', 'startsWith', 'insert', 'search'], ['apple', 'apple', 'app', 'app', 'app', 'app']], [null, true, false, true, null, true]],
    [[['search', 'startsWith'], ['cat', 'c']], [false, false]],
    [[['insert', 'insert', 'insert', 'search', 'search'], ['car', 'cat', 'car', 'ca', 'cat']], [null, null, null, false, true]],
  ],
  run(input, show) {
    const ops = strings(input.ops, 'ops', 64), words = strings(input.words, 'words', 64, 32)
    ensure(ops.length === words.length, 'ops 和 words 需要等长。')
    ensure(words.every(w => /^[a-z]+$/.test(w)), '单词需要是非空的小写英文字母串。')
    ensure(ops.every(op => ['insert', 'search', 'startsWith'].includes(op)), '支持 insert、search、startsWith。')
    ensure(words.join('').length <= 256, '演示字符串总长度不能超过 256。')
    const nodes: TrieNode[] = [], edges: Edge[] = [], ans: (boolean | null)[] = []
    function create(label: string) {
      const node = { id: String(nodes.length), label, next: new Map<string, TrieNode>(), end: false }
      nodes.push(node)
      return node
    }
    const root = create('根')
    function view(x: TrieNode | null): View {
      return {
        title: '前缀树 · 终点代表完整单词', kind: 'trie', edges,
        nodes: nodes.map(n => ({ id: n.id, label: n.label, detail: n.end ? '终点' : '' })),
        active: x ? [x.id] : [], settled: nodes.filter(n => n.end).map(n => n.id),
      }
    }
    show('start', 'init', '初始化根节点，尚未插入任何单词。', {}, [view(root)])
    for (let i = 0; i < ops.length; i++) {
      const op = ops[i], w = words[i], stack = ['apply()']
      let current: TrieNode | null = root
      function report(key: string, operation: Operation, text: string, j = -1, extra: Vars = {}) {
        show(key, operation, text,
          { 操作序号: i, 操作: op, w, node: current?.id ?? null, ...(j < 0 ? {} : { i: j }), ...extra },
          [view(current), seq('本次单词', w.split(''), j < 0 ? [] : [j], { kind: 'string' }),
            output('操作结果', ans.map(v => String(v)))], stack)
      }
      report('word', 'read', `第 ${i + 1} 次操作，${op}("${w}")。`)
      stack.push(`${op}("${w}")`)
      if (op === 'insert') {
        report('root', 'move', '从根开始补全路径。')
        for (let j = 0; j < w.length; j++) {
          const k = w.charCodeAt(j) - 97
          report('index', 'read', `字符 ${w[j]} 对应下标 ${k}。`, j, { k })
          if (!current.next.has(w[j])) {
            const child = create(w[j])
            current.next.set(w[j], child)
            edges.push({ from: current.id, to: child.id, directed: true })
            report('create', 'write', `新建前缀 “${w.slice(0, j + 1)}” 的节点。`, j, { k })
          } else report('create', 'compare', '该字符出边已存在，复用原节点。', j, { k })
          current = current.next.get(w[j])!
          report('move', 'move', `到达前缀 “${w.slice(0, j + 1)}”。`, j, { k })
        }
        current.end = true
        report('mark', 'write', `标记单词 “${w}” 的终点。`)
        ans.push(null)
      } else {
        stack.push(`find("${w}")`)
        report('lookup', 'move', '从根开始查找已有路径。')
        for (let j = 0; j < w.length; j++) {
          current = current.next.get(w[j]) ?? null
          report('follow', 'read', `查找字符 ${w[j]} 的出边。`, j)
          if (!current) {
            report('miss', 'return', '没有这条出边，查找失败。', j)
            break
          }
        }
        if (current) report('found', 'return', '全路径存在，返回最后一个节点。')
        stack.pop()
        const ok = current !== null && (op === 'startsWith' || current.end)
        report(op === 'search' ? 'whole' : 'hasPrefix', 'return',
          op === 'search' ? `路径须同时存在且标记终点，结果为 ${ok}。` : `只检查路径，结果为 ${ok}。`, -1, { 结果: ok })
        ans.push(ok)
      }
      stack.pop()
      report(op === 'startsWith' ? 'prefix' : op, 'write', '把本次操作结果加入列表。')
    }
    show('end', 'done', `已执行 ${ops.length} 次操作，共 ${nodes.length} 个前缀节点。`, { ans }, [view(null), output('操作结果', ans.map(String))])
    return ans
  },
})


const provinces = lesson({
  id: 547, title: '省份数量', slug: 'number-of-provinces', topic: '并查集',
  difficulty: '中等', params: [['isConnected', 'int[][]']], method: 'findCircleNum',
  principle: '把每个城市视为独立集合。只扫描对称矩阵的上三角，每见到一条直接连接就合并两个城市所在的集合。按规模合并并做路径减半，缩短后续查找路径。',
  variables: { parent: '城市指向的父节点，根指向自身', size: '仅在根位置有效的集合大小', count: '当前连通分量数', a: '较大集合的根', b: '将被并入的根' },
  invariant: '处理若干条边后，两个城市根相同当且仅当它们已经通过这些边相连。只有不同根之间真正发生合并时才减少 count。',
  time: '扫描需要 Θ(n²) 次检查。若有 E 条连接，带按规模合并和路径减半的操作摊还 O(E α(n))，总计 O(n² + E α(n))。',
  space: 'O(n)。父节点和集合大小各用一个长度为 n 的数组，迭代查找不需要递归栈。',
  mistakes: '不能直接把任意城市连接到另一个城市，需要合并两个根。对已经连通的点重复减一会让分量数偏小。',
  boundary: '输入是对称 0/1 方阵，对角线全为 1。只有自环时有 n 个省份，完全连通时有一个。',
  interview: '把邻接矩阵中的每条边看作一次 union。查找时让节点跳向祖父，合并时让小树挂在大树下面。分量数从 n 开始，合并成功才递减。',
  template: 'while (x != parent[x]) { parent[x] = parent[parent[x]]; x = parent[x]; }\n// 合并时先取得两端的根\nif (a != b) { parent[b] = a; size[a] += size[b]; count--; }',
  source: `class Solution {
    public int findCircleNum(int[][] isConnected) { // 从对称的城市连接矩阵统计连通分量。
        int n = isConnected.length, count = n; // @start 初始每个城市各自独立。
        int[] parent = new int[n], size = new int[n]; // 维护父指针和根的规模。
        for (int i = 0; i < n; i++) { // 初始化 n 棵单节点树。
            parent[i] = i; // 每个城市最初都是根。
            size[i] = 1; // @init 每棵树只有一个城市。
        }
        for (int i = 0; i < n; i++) { // 遍历连接矩阵的每一行。
            for (int j = i + 1; j < n; j++) { // 只读上三角，跳过自环和反向重复边。
                if (isConnected[i][j] == 0) continue; // @edge 不连通的城市对无需合并。
                int a = find(parent, i); // @first 查第一个城市所在的根。
                int b = find(parent, j); // @second 查第二个城市所在的根。
                if (a == b) continue; // @same 同一个分量内增边不会减少分量数。
                if (size[a] < size[b]) { // @order 确保 a 所在集合不小于 b。
                    int t = a; a = b; b = t; // @swap 交换两个根对应的局部变量。
                }
                parent[b] = a; // @link 小树接到大树下。
                size[a] += size[b]; // 更新新根的规模。
                count--; // @merge 成功合并一次，省份数减少一。
            }
        }
        return count; // @end 返回最终的集合数量。
    }

    private int find(int[] parent, int x) { // 迭代寻找集合代表。
        while (x != parent[x]) { // 只有根的父节点是自身。
            parent[x] = parent[parent[x]]; // @halve 将 x 的父指针直接改为祖父。
            x = parent[x]; // @jump 沿缩短后的路径继续上行。
        }
        return x; // @root 返回根。
    }
}`,
  cases: [
    [[[[1, 1, 0], [1, 1, 0], [0, 0, 1]]], 2],
    [[[[1, 0, 0], [0, 1, 0], [0, 0, 1]]], 3],
    [[[[1, 1, 1], [1, 1, 1], [1, 1, 1]]], 1],
    [[[[1]]], 1],
  ],
  run(input, show) {
    const adj = matrix(input.isConnected, 'isConnected', 24, 0, 1), n = adj.length
    ensure(adj[0].length === n && adj.every((row, i) => row[i] === 1 && row.every((v, j) => v === adj[j][i])),
      'isConnected 必须是对称方阵，且对角线全部为 1。')
    const parent: number[] = [], size: number[] = [], stack = ['findCircleNum()']
    let count = n
    function report(key: string, op: Operation, text: string, focus: number[] = [], extra: Vars = {}) {
      const nodes = parent.map((p, i) => ({ id: String(i), label: String(i), detail: i === p ? `规模 ${size[i]}` : '' }))
      const edges = parent.flatMap((p, i) => p === i ? [] : [{ from: String(i), to: String(p), directed: true }])
      show(key, op, text, { n, count, ...extra }, [
        { title: '并查集 · 子节点指向父节点', kind: 'union', nodes, edges, active: focus.map(String) },
        seq('父指针 parent', parent, focus), grid('城市连接矩阵', adj, 'j' in extra ? [`${extra.i},${extra.j}`] : []),
      ], stack)
    }
    report('start', 'init', '为每个城市建立独立集合。')
    for (let i = 0; i < n; i++) {
      parent.push(i)
      size.push(1)
      report('init', 'write', `城市 ${i} 指向自身，规模为 1。`, [i], { i })
    }
    function find(x: number, i: number, j: number) {
      stack.push(`find(${x})`)
      while (x !== parent[x]) {
        parent[x] = parent[parent[x]]
        report('halve', 'write', `让 ${x} 直接指向祖父 ${parent[x]}。`, [x, parent[x]], { i, j, x })
        x = parent[x]
        report('jump', 'move', `沿压缩路径走到 ${x}。`, [x], { i, j, x })
      }
      report('root', 'return', `集合代表为 ${x}。`, [x], { i, j, x })
      stack.pop()
      return x
    }
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        report('edge', 'compare', adj[i][j] ? `城市 ${i} 与 ${j} 直接相连。` : `${i} 和 ${j} 之间没有直接边。`, [i, j], { i, j })
        if (!adj[i][j]) continue
        report('first', 'call', `寻找城市 ${i} 的根。`, [i], { i, j })
        let a = find(i, i, j)
        report('second', 'call', `寻找城市 ${j} 的根。`, [j], { i, j, a })
        let b = find(j, i, j)
        if (a === b) {
          report('same', 'compare', '两个根相同，无需合并。', [a], { i, j, a, b })
          continue
        }
        report('order', 'compare', `比较两个集合的规模 ${size[a]} 和 ${size[b]}。`, [a, b], { i, j, a, b })
        if (size[a] < size[b]) {
          const t = a
          a = b
          b = t
          report('swap', 'swap', '交换根的变量，保证小集合接到大集合。', [a, b], { i, j, a, b })
        }
        parent[b] = a
        report('link', 'write', `把根 ${b} 挂到根 ${a} 下。`, [a, b], { i, j, a, b })
        size[a] += size[b]
        count--
        report('merge', 'update', `新集合规模为 ${size[a]}，剩余 ${count} 个省份。`, [a, b], { i, j, a, b })
      }
    }
    report('end', 'done', `共有 ${count} 个省份。`)
    return count
  },
})

interface Segment {
  id: string
  l: number
  r: number
  sum: number
}

const segments = lesson({
  id: 307, title: '区域和检索 - 数组可修改', slug: 'range-sum-query-mutable', topic: '线段树',
  difficulty: '中等', params: [['nums', 'int[]'], ['ops', 'int[][]']], method: 'apply',
  principle: '线段树把数组递归分成左右两半，每个节点缓存自身区间的和。修改一个位置只需更新一条根到叶的路径，区间查询可以直接使用完全覆盖的节点。',
  variables: { tree: '按下标存放的区间和，根从 1 开始', p: '当前树节点编号', l: '节点区间左端，包含', r: '节点区间右端，不含', ql: '查询起点', qr: '查询终点的下一位' },
  invariant: '每个节点 tree[p] 都等于原数组在 [l,r) 上的和。内部节点恰好由两个无重叠的孩子覆盖，修改之后从下向上重算。',
  time: '建树 O(n)，共 2n − 1 个节点。单点修改只下一条路径，查询每层至多两段继续分裂，单次均为 O(log n)。',
  space: 'O(n)。分配 4n 个整数足以容纳非满二叉树下标，平衡递归栈深 O(log n)。',
  mistakes: '外部 sumRange 的右端点包含在内，进入内部查询前要加一。部分相交时要合并两边，完全无交集时返回加法单位元 0。',
  boundary: 'nums 非空。ops 的 [0,i,val] 表示把 nums[i] 设为 val 并输出 null，[1,l,r] 查询含两端的和。支持负数与单元素。',
  interview: '静态前缀和修改一点会影响后面所有前缀。线段树把更新范围限制在该点的祖先，查询分解成少量互不相交的标准区间。',
  template: 'if (qr <= l || r <= ql) return 0;\nif (ql <= l && r <= qr) return tree[p];\nint m = l + (r-l)/2;\nreturn query(2*p,l,m,ql,qr) + query(2*p+1,m,r,ql,qr);',
  source: `import java.util.*;
class Solution {
    public List<Integer> apply(int[] nums, int[][] ops) { // 演示入口，将设计题命令批量执行。
        NumArray a = new NumArray(nums); // @start 初始化可修改的区间和结构。
        List<Integer> ans = new ArrayList<>(); // 存放每次操作结果。
        for (int[] op : ops) { // 按顺序处理所有操作。
            if (op[0] == 0) { // @op 操作 0 表示单点覆盖。
                a.update(op[1], op[2]); // @update 第二列为下标，第三列为新值。
                ans.add(null); // @updated 修改本身没有返回值。
            } else { // 操作 1 表示区间查询。
                ans.add(a.sumRange(op[1], op[2])); // @query 查询闭区间并追加结果。
            }
        }
        return ans; // @end 回传所有操作结果。
    }
}

class NumArray { // 力扣设计题入口，可单独提交本类。
    private final int[] tree; // 区间和按完全二叉树下标存储。
    private final int n; // 数组原长。

    public NumArray(int[] nums) { // 构造阶段一次建树。
        n = nums.length; // 保存实际边界。
        tree = new int[4 * n]; // 预留足量空间，根编号为 1。
        build(1, 0, n, nums); // @build 根覆盖 [0, n)。
    }

    private void build(int p, int l, int r, int[] nums) { // 递归计算节点 p 的和。
        if (r - l == 1) { // @buildNode 区间长度为一时是叶子。
            tree[p] = nums[l]; // @leaf 叶子直接存放数组元素。
            return; // 当前区间已经就绪。
        }
        int m = l + (r - l) / 2; // 计算安全中点。
        build(2 * p, l, m, nums); // 左孩子负责 [l, m)。
        build(2 * p + 1, m, r, nums); // 右孩子负责 [m, r)。
        tree[p] = tree[2 * p] + tree[2 * p + 1]; // @combine 父节点的和为两段之和。
    }

    public void update(int index, int val) { // 把指定位置改成新值。
        set(1, 0, n, index, val); // @set 从根开始寻找下标。
    }

    private void set(int p, int l, int r, int i, int val) { // 递归修改包含 i 的唯一子区间。
        if (r - l == 1) { // 只有一个位置。
            tree[p] = val; // @write 直接覆盖叶子。
            return; // 返回父节点以便重算。
        }
        int m = l + (r - l) / 2; // 找到左右分界点。
        if (i < m) set(2 * p, l, m, i, val); // @left 下标严格小于 m 则在左边。
        else set(2 * p + 1, m, r, i, val); // @right m 自身属于右区间。
        tree[p] = tree[2 * p] + tree[2 * p + 1]; // @pull 沿原路回溯，重新汇总区间和。
    }

    public int sumRange(int left, int right) { // 原题查询包含左右两个端点。
        return sum(1, 0, n, left, right + 1); // @convert 转换为内部左闭右开区间。
    }

    private int sum(int p, int l, int r, int ql, int qr) { // 查询区间与当前节点区间的交集和。
        if (qr <= l || r <= ql) return 0; // @outside 完全不相交时返回 0。
        if (ql <= l && r <= qr) return tree[p]; // @inside 完全覆盖时复用缓存。
        int m = l + (r - l) / 2; // @split 部分相交，继续向下拆分。
        int a = sum(2 * p, l, m, ql, qr); // 计算左侧交集。
        int b = sum(2 * p + 1, m, r, ql, qr); // 计算右侧交集。
        return a + b; // @sum 两侧互不重叠，直接相加。
    }
}`,
  cases: [
    [[[1, 3, 5], [[1, 0, 2], [0, 1, 2], [1, 0, 2]]], [9, null, 8]],
    [[[-2], [[1, 0, 0], [0, 0, 7], [1, 0, 0]]], [-2, null, 7]],
    [[[2, -4, 1, 6, 3], [[1, 1, 3], [0, 2, 0], [1, 2, 4]]], [3, null, 9]],
  ],
  run(input, show) {
    const a = nums(input.nums, 'nums', 64, -1000000, 1000000), n = a.length
    ensure(n > 0, 'nums 不能为空。')
    const ops = array(input.ops, 'ops', 64).map((row, index) => {
      const op = nums(row, `ops[${index}]`, 3, -1000000, 1000000)
      ensure(op.length === 3 && (op[0] === 0 || op[0] === 1), '操作格式为 [0,下标,新值] 或 [1,左端,右端]。')
      ensure(op[1] >= 0 && op[1] < n && (op[0] === 0 || (op[2] >= op[1] && op[2] < n)), '操作下标超出范围或查询区间无效。')
      return op
    })
    const tree: Segment[] = [], edges: Edge[] = [], stack = ['apply()']
    const ans: (number | null)[] = [], covered: string[] = []
    let op: number[] = []
    function report(key: string, operation: Operation, text: string, p = 0, extra: Vars = {}) {
      const x = tree[p], active = x ? [x.id] : []
      const nodes = tree.filter(Boolean).map(part => ({ id: part.id, label: String(part.sum), detail: `[${part.l},${part.r})` }))
      const vars = { n, op, ...(x ? { p, l: x.l, r: x.r } : {}), ...extra }
      show(key, operation, text, vars, [
        { title: '线段树 · 节点值为区间和', kind: 'segment', active, nodes, edges, settled: covered },
        seq('原数组与当前区间', a, op[0] === 0 ? [op[1]] : [], x ? { range: [x.l, x.r - 1] } : {}),
        output('操作结果', ans.map(v => v ?? 'null')),
      ], stack)
    }
    function build(p: number, l: number, r: number) {
      stack.push(`build(${p}, ${l}, ${r})`)
      const x = tree[p] = { id: String(p), l, r, sum: 0 }
      if (p > 1) edges.push({ from: String(p >> 1), to: x.id, directed: true })
      report('buildNode', 'call', `创建区间 [${l}, ${r})。`, p)
      if (r - l === 1) {
        x.sum = a[l]
        report('leaf', 'write', `叶子保存 nums[${l}] = ${a[l]}。`, p)
      } else {
        const m = (l + r) >> 1
        build(2 * p, l, m)
        build(2 * p + 1, m, r)
        x.sum = tree[p * 2].sum + tree[p * 2 + 1].sum
        report('combine', 'write', `左右合并得到 ${x.sum}。`, p, { m })
      }
      stack.pop()
    }
    function update(p: number, i: number, val: number) {
      const x = tree[p], { l, r } = x
      stack.push(`set(${p}, ${l}, ${r})`)
      if (r - l === 1) {
        x.sum = a[i] = val
        report('write', 'write', `用 ${val} 覆盖位置 ${i}。`, p, { i, val })
      } else {
        const m = (l + r) >> 1
        report(i < m ? 'left' : 'right', 'call', `下标 ${i} 属于${i < m ? '左' : '右'}孩子。`, p, { i, val, m })
        update(p * 2 + Number(i >= m), i, val)
        x.sum = tree[p * 2].sum + tree[p * 2 + 1].sum
        report('pull', 'update', `回溯更新 [${l}, ${r}) 的和为 ${x.sum}。`, p, { i, val, m })
      }
      stack.pop()
    }
    function sum(p: number, ql: number, qr: number): number {
      const { l, r, sum: total } = tree[p]
      stack.push(`sum(${p}, ${l}, ${r})`)
      let value = 0
      if (qr <= l || r <= ql) {
        report('outside', 'return', '与查询区间不相交，贡献 0。', p, { ql, qr })
      } else if (ql <= l && r <= qr) {
        value = total
        covered.push(String(p))
        report('inside', 'return', `节点完全落入查询区间，直接取缓存 ${value}。`, p, { ql, qr })
      } else {
        const m = (l + r) >> 1
        report('split', 'call', `只覆盖部分区间，在 ${m} 处分裂。`, p, { ql, qr, m })
        const left = sum(p * 2, ql, qr), right = sum(p * 2 + 1, ql, qr)
        value = left + right
        report('sum', 'return', `合并交集和 ${left} + ${right} = ${value}。`, p, { ql, qr, m, a: left, b: right })
      }
      stack.pop()
      return value
    }
    report('start', 'init', '先自底向上建立区间和缓存。')
    stack.push('NumArray()')
    report('build', 'call', `根区间为 [0, ${n})。`)
    build(1, 0, n)
    stack.pop()
    for (op of ops) {
      covered.length = 0
      const [cmd, l, r] = op
      if (cmd === 0) {
        report('update', 'call', `将 nums[${l}] 改成 ${r}。`)
        stack.push('update()')
        report('set', 'call', '从根沿唯一覆盖该位置的路径下降。', 1)
        update(1, l, r)
        stack.pop()
        ans.push(null)
        report('updated', 'write', '所有祖先的和均已修正。')
      } else {
        report('op', 'compare', `查询闭区间 [${l}, ${r}] 的和。`)
        stack.push('sumRange()')
        report('convert', 'call', `换成左闭右开区间 [${l}, ${r + 1})。`, 1)
        const value = sum(1, l, r + 1)
        stack.pop()
        ans.push(value)
        report('query', 'write', `记录查询结果 ${value}。`)
      }
    }
    report('end', 'done', `共完成 ${ops.length} 次操作。`)
    return ans
  },
})

export const graphLessons: Lesson[] = [islands, oranges, courses, trie, provinces, segments]

