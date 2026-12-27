export type Atom = number | string | boolean | null
export type Json = Atom | Json[] | { [key: string]: Json }
export type Kind =
  | 'array'
  | 'string'
  | 'list'
  | 'doubly'
  | 'stack'
  | 'queue'
  | 'deque'
  | 'hash'
  | 'tree'
  | 'heap'
  | 'graph'
  | 'adjacency'
  | 'dp'
  | 'matrix'
  | 'recursion'
  | 'calls'
  | 'union'
  | 'trie'
  | 'segment'
export interface NodeItem {
  id: string
  label: string
  detail?: string
}
export interface Edge {
  from: string
  to: string
  label?: string
  directed?: boolean
  active?: boolean
}
export interface View {
  chart?: 'bars'
  pivot?: number
  identities?: number[]
  title: string
  kind: Kind
  /** 序列 / 层序树，null 为树空节点；数组键使用从 0 开始的下标 */
  values?: Atom[]
  /** 二维数组，单元格键为 "行,列" */
  rows?: Atom[][]
  /** 图、树、链表等也可传入显式拓扑，键为节点 id */
  nodes?: NodeItem[]
  edges?: Edge[]
  /** 哈希表或邻接表，键使用字符串化的 key */
  entries?: [Atom, Atom][]
  /** 当前操作的单元、已确定、已排除，及闭区间范围 */
  active?: (string | number)[]
  settled?: (string | number)[]
  muted?: (string | number)[]
  range?: [number, number]
  /** 指针名称 -> 单元键（允许指向数组末尾以外一格） */
  pointers?: Record<string, number | string>
  rowLabels?: string[]
  colLabels?: string[]
}
export type Operation =
  | 'init'
  | 'compare'
  | 'swap'
  | 'read'
  | 'write'
  | 'move'
  | 'update'
  | 'push'
  | 'pop'
  | 'call'
  | 'return'
  | 'visit'
  | 'transition'
  | 'done'
export interface Step {
  op: Operation
  /** 完整 Solution 源码行号，1 起 */
  line: number
  text: string
  vars: Record<string, Json>
  views: View[]
  /** 最外层在前 */
  stack?: string[]
}
export type Emit = (step: Step) => void
export interface Example {
  input: Record<string, Json>
  expected: Json
}
export interface Lesson {
  /** 力扣题号，非力扣题使用字符串 */
  id: number | string
  title: string
  slug?: string
  topic: string
  difficulty: '简单' | '中等' | '困难'
  /** 参数名与 input 的键按签名顺序对应，类型如 int[], String, TreeNode */
  params: [string, string][]
  method: string
  java: string
  /** 每个有意义源代码行对应的解释，键从 1 开始 */
  lines: Record<number, string>
  principle: string
  variables: Record<string, string>
  invariant: string
  /** DP 专题 5 步 */
  dp?: [string, string, string, string, string]
  time: string
  space: string
  mistakes: string
  boundary: string
  interview: string
  template: string
  examples: Example[]
  /** 对用户输入做额外校验，错误时抛出中文 Error。传入的是可修改的深拷贝。emit 会立即捕获深拷贝。 */
  run(input: Record<string, Json>, emit: Emit): Json
}
