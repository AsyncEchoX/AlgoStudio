import { array, define, ensure, indices } from '../a/shared'
import type { Edge, View, Json } from '../../engine/types'

export const dijkstra = define({
  id: 743,
  title: 'Dijkstra 最短路',
  slug: 'network-delay-time',
  topic: '图论',
  difficulty: '中等',
  params: [
    ['times', 'int[][]'],
    ['n', 'int'],
    ['k', 'int'],
  ],
  method: 'networkDelayTime',
  principle:
    '把网络延迟时间建模为非负权有向图的单源最短路。从最小堆取出距离起点最近的未确定节点，沿出边尝试缩短邻居的估计距离。所有节点都收到信号的时间等于最短距离中的最大值。',
  variables: {
    times: '边列表，每行是起点、终点、权重',
    n: '从 1 开始编号的节点总数',
    k: '信号源',
    dist: '从信号源到各点的当前最短估计',
    pq: '保存 [距离, 节点] 的最小堆',
    u: '当前出堆节点',
    d: '该堆条目的距离',
    v: '待松弛邻居',
    alt: '经 u 到 v 的候选距离',
  },
  invariant:
    'dist 是由已发现路径给出的上界。每次取出的有效最小条目都可以永久确定，因为任何经未确定节点绕行的路径，在非负边权下都不可能更短。',
  time: '建图 O(n + m)。每条边最多引发一次成功松弛，堆中至多 O(m + 1) 个条目，故总计 O(n + m log(m+1))，m 为边数。',
  space: 'O(n + m)。邻接表保存所有节点和边，距离数组占 O(n)，延迟删除的堆最多占 O(m + 1)。',
  mistakes:
    '不能用带负权的图。距离更新后旧条目仍可能留在堆中，出堆时必须跳过。网络延迟求的是最晚到达时间，不能把各个距离相加。',
  boundary:
    '孤立节点不可达时返回 -1，只有源点时返回 0。教学模式支持 1 至 48 个节点，允许零权边与重边，边权上限 1,000,000。',
  interview:
    '我用邻接表存储有向边，最小堆选择当前最近的候选，用过期检查避免重复扩展。只要存在不可达点就返回 -1，否则取所有最短距离中的最大值。',
  template: `while (!pq.isEmpty()) {
    int[] cur = pq.poll();
    int d = cur[0], u = cur[1];
    if (d != dist[u]) continue;
    for (int[] e : graph.get(u)) {
        int v = e[0], alt = d + e[1];
        if (alt < dist[v]) {
            dist[v] = alt;
            pq.offer(new int[]{alt, v});
        }
    }
}`,
  examples: [
    {
      input: {
        times: [
          [1, 2, 4],
          [1, 3, 2],
          [3, 2, 1],
          [2, 4, 5],
          [3, 4, 8],
          [3, 5, 7],
          [4, 5, 2],
        ],
        n: 5,
        k: 1,
      },
      expected: 9,
    },
    {
      input: {
        times: [
          [2, 1, 1],
          [2, 3, 1],
          [3, 4, 1],
        ],
        n: 4,
        k: 2,
      },
      expected: 2,
    },
    { input: { times: [[1, 2, 1]], n: 2, k: 2 }, expected: -1 },
    { input: { times: [], n: 1, k: 1 }, expected: 0 },
  ],
  source: `public int networkDelayTime(int[][] times, int n, int k) { // 求从 k 发出的信号覆盖全图所需的时间。
    List<List<int[]>> graph = new ArrayList<>(); // 邻接表按起点存储出边。
    for (int i = 0; i <= n; i++) graph.add(new ArrayList<>()); // 编号从 1 开始，索引 0 留空。
    for (int[] e : times) graph.get(e[0]).add(new int[]{e[1], e[2]}); // #graph 只加入从起点到终点的一条有向边。
    int[] dist = new int[n + 1]; // 记录当前距离上界。
    Arrays.fill(dist, Integer.MAX_VALUE); // 未知距离先标记为无穷大。
    dist[k] = 0; // #init 起点到自身距离为 0。
    PriorityQueue<int[]> pq = new PriorityQueue<>( // 堆中以距离优先。
        Comparator.comparingInt((int[] x) -> x[0]).thenComparingInt(x -> x[1])); // 距离相同时按节点编号排序。
    pq.offer(new int[]{0, k}); // #start 将源点放入最小堆。
    while (!pq.isEmpty()) { // 候选未处理完时继续。
        int[] cur = pq.poll(); // #pop 取出最短候选路径。
        int d = cur[0], u = cur[1]; // 分离距离与节点编号。
        if (d != dist[u]) continue; // #check 距离已被缩短的旧条目不再扩展。
        for (int[] e : graph.get(u)) { // #visit 已确定 u 的最短距离，遍历所有出边。
            int v = e[0], alt = d + e[1]; // #read 计算从源点经 u 到达邻居的路径长度。
            if (alt < dist[v]) { // #relax 仅当新路径严格更短时才更新。
                dist[v] = alt; // #write 保存更优距离。
                pq.offer(new int[]{alt, v}); // #push 用新的候选条目继续传播。
            }
        }
    }
    int answer = 0; // #max 收集所有节点的最晚到达时间。
    for (int i = 1; i <= n; i++) { // 跳过未使用的第零项。
        if (dist[i] == Integer.MAX_VALUE) return -1; // #fail 任何一个不可达节点都会阻止全图覆盖。
        answer = Math.max(answer, dist[i]); // #update 更新最大值。
    }
    return answer; // #end 返回最后收到信号的时刻。
}`,
  trace(input, show) {
    const n = input.n as number,
      k = input.k as number,
      times = input.times as number[][]
    ensure(n >= 1 && n <= 48 && k >= 1 && k <= n, '节点数 n 取 1 至 48，源点 k 必须在 1 到 n 之间。')
    const adj = Array.from({ length: n + 1 }, () => [] as number[][])
    const edges: Edge[] = []
    for (const row of times) {
      const [u, v, w] = row
      ensure(
        row.length === 3 && u > 0 && u <= n && v > 0 && v <= n && w >= 0 && w <= 1000000,
        '每条边是 [起点, 终点, 非负权重]，编号在 1 到 n，权重不超过 1000000。',
      )
      adj[u].push([v, w, edges.length])
      edges.push({ from: String(u), to: String(v), label: String(w), directed: true })
    }
    // 与 Java PriorityQueue 使用相同的二叉堆下标和比较规则。
    const pq: number[][] = [],
      settled: number[] = [],
      dist = Array(n + 1).fill(Infinity) as number[]
    const cmp = (a: number[], b: number[]) => a[0] - b[0] || a[1] - b[1]
    function offer(entry: number[]) {
      let at = pq.length
      while (at > 0) {
        const par = (at - 1) >> 1
        if (cmp(pq[par], entry) <= 0) break
        pq[at] = pq[par]
        at = par
      }
      pq[at] = entry
    }
    function poll() {
      const root = pq[0],
        last = pq.pop()!
      if (pq.length) {
        let p = 0
        while (2 * p + 1 < pq.length) {
          let left = 2 * p + 1
          if (left + 1 < pq.length && cmp(pq[left + 1], pq[left]) < 0) left++
          if (cmp(last, pq[left]) <= 0) break
          pq[p] = pq[left]
          p = left
        }
        pq[p] = last
      }
      return root
    }
    const print = (x: number) => (Number.isFinite(x) ? x : '∞')
    const vertices = indices(1, n + 1)
    const views = (u = k, v?: number, edge = -1): View[] => [
      {
        kind: 'graph',
        title: '有向图 · 节点标注最短距离',
        nodes: vertices.map((i) => ({
          id: String(i),
          label: String(i),
          detail: 'd = ' + print(dist[i]),
        })),
        edges: edges.map((e, j) => ({ ...e, active: j === edge })),
        active: v ? [u, v] : [u],
        settled,
      },
      { kind: 'heap', title: '最小堆 · 距离 / 节点', values: pq.map((x) => x.join(' / ')), active: [0] },
      {
        kind: 'adjacency',
        title: '邻接表 · 邻居 (权重)',
        entries: vertices.map((i) => [i, adj[i].map(([j, w]) => j + ' (' + w + ')').join('，') || '∅']),
        active: [u],
      },
    ]
    const vars = (more: Record<string, Json> = {}) => ({
      k,
      n,
      ...more,
      dist: dist.slice(1).map(print),
      pq,
    })
    show('graph', 'init', `建立 ${n} 个节点、${times.length} 条有向边的邻接表。`, { n, k }, views())
    dist[k] = 0
    show(
      'init',
      'write',
      '源点 ' + k + ' 距离为 0，其他点暂时不可达。',
      { k, n, dist: dist.slice(1).map(print) },
      views(),
    )
    offer([0, k])
    show('start', 'push', '把源点放入最小堆。', vars(), views())
    while (pq.length) {
      const [d, u] = poll()
      show('pop', 'pop', `取出节点 ${u}，候选距离为 ${d}。`, vars({ cur: [d, u] }), views(u))
      if (d !== dist[u]) {
        show(
          'check',
          'compare',
          `${u} 已有更短距离 ${dist[u]}，跳过过期条目。`,
          vars({ d, u }),
          views(u),
        )
        continue
      }
      settled.push(u)
      show(
        'visit',
        'visit',
        `确定节点 ${u} 的最短距离为 ${d}，检查 ${adj[u].length} 条出边。`,
        vars({ d, u }),
        views(u),
      )
      for (const [v, w, e] of adj[u]) {
        const alt = d + w
        const current = () => vars({ d, u, v, alt })
        show(
          'read',
          'read',
          `沿 ${u} → ${v}，候选距离 ${d} + ${w} = ${alt}。`,
          current(),
          views(u, v, e),
        )
        show(
          'relax',
          'compare',
          `${alt} ${alt < dist[v] ? '<' : '≥'} ${print(dist[v])}，${alt < dist[v] ? '发现更短的路径。' : '保留旧距离。'}`,
          current(),
          views(u, v, e),
        )
        if (alt < dist[v]) {
          dist[v] = alt
          show('write', 'write', `将 dist[${v}] 更新为 ${alt}。`, current(), views(u, v, e))
          offer([alt, v])
          show('push', 'push', '把新的距离与节点加入候选堆。', current(), views(u, v, e))
        }
      }
    }
    let answer = 0
    show('max', 'init', '堆已空，按编号检查所有距离。', vars({ answer }), views())
    for (let i = 1; i <= n; i++) {
      if (dist[i] === Infinity) {
        show('fail', 'return', '节点 ' + i + ' 不可达，返回 -1。', vars({ i, answer }), views(i))
        return -1
      }
      answer = Math.max(answer, dist[i])
      show(
        'update',
        'update',
        `计入节点 ${i}，当前最晚到达时间为 ${answer}。`,
        vars({ i, answer }),
        views(i),
      )
    }
    show('end', 'return', '全部收到信号，网络延迟时间为 ' + answer + '。', vars({ answer }), views())
    return answer
  },
})
