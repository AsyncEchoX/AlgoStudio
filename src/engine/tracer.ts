import { History, type Tape } from './history'
import type { Json, Lesson, Step, Operation } from './types'

export const operationLabels: Record<Operation, string> = {
  init: '初始化',
  compare: '比较',
  swap: '交换',
  read: '读取',
  write: '写入',
  move: '移动指针',
  update: '更新变量',
  push: '入栈 / 入队',
  pop: '出栈 / 出队',
  call: '函数调用',
  return: '返回',
  visit: '访问节点',
  transition: '状态转移',
  done: '执行完成',
}
export const symbols: Record<Operation, string> = {
  init: '初始',
  compare: '比较',
  swap: '交换',
  read: '读取',
  write: '写入',
  move: '移动',
  update: '更新',
  push: '压入',
  pop: '弹出',
  call: '调用',
  return: '返回',
  visit: '访问',
  transition: '转移',
  done: '完成',
}
type Data = Record<string, Json>
export interface Trace {
  history: History<Step>
  result: Json
  lines: number[]
  operations: Operation[]
}
export type WireTrace = Omit<Trace, 'history'> & { tape: Tape }
const int = (v: Json) =>
  typeof v === 'number' && Number.isInteger(v) && v >= -2147483648 && v <= 2147483647

function valid(value: Json, type: string): boolean {
  if (type === 'int') return int(value)
  if (type === 'String') return typeof value === 'string' && value.length <= 256
  if (type === 'char') return typeof value === 'string' && value.length === 1
  if (type === 'boolean') return typeof value === 'boolean'
  if (type === 'ListNode') return valid(value, 'int[]') || value === null
  if (type === 'TreeNode')
    return (
      value === null ||
      (Array.isArray(value) && value.length <= 255 && value.every((v) => v === null || int(v)))
    )
  if (type.startsWith('List<'))
    return (
      Array.isArray(value) && value.every((v) => valid(v, type.slice(5, -1).replace('Integer', 'int')))
    )
  if (type.endsWith('[]'))
    return Array.isArray(value) && value.length <= 256 && value.every((v) => valid(v, type.slice(0, -2)))
  return false
}
export function validateInput(lesson: Lesson, input: unknown): asserts input is Data {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw new Error('输入需为包含参数名的 JSON 对象')
  if (JSON.stringify(input).length > 12288) throw new Error('教学输入上限为 12 KiB，请减少元素。')
  const extra = Object.keys(input).filter((name) => !lesson.params.some(([param]) => name === param))
  if (extra.length) throw new Error('无法识别参数 ' + extra.join('、'))
  for (const [name, type] of lesson.params) {
    const v = (input as Data)[name]
    if (!Object.hasOwn(input, name)) throw new Error('缺少参数 ' + name)
    if (!valid(v, type)) throw new Error('参数 ' + name + ' 需要 ' + type + '，每个序列最多 256 项。')
    if (type === 'TreeNode' && Array.isArray(v)) {
      let slots = 1
      for (const n of v) {
        if (slots === 0 && n !== null) throw new Error('层序数组存在没有父节点的值')
        slots = Math.max(0, slots - 1) + (n === null ? 0 : 2)
      }
    }
  }
}
export function trace(lesson: Lesson, input: unknown, low = false): Trace {
  validateInput(lesson, input)
  const history = new History<Step>(low),
    lines: number[] = [],
    operations: Operation[] = []
  const source = lesson.java.split('\n')
  const result = lesson.run(structuredClone(input), (event) => {
    if (!source[event.line - 1]?.trim()) throw new Error(lesson.title + ' 的教学行号无效 ' + event.line)
    const step = { ...event, stack: event.stack ?? [lesson.method + '()'] }
    history.append(step)
    lines.push(step.line)
    operations.push(step.op)
  })
  if (!history.length) throw new Error('未采集到教学步骤')
  return { history, result, lines, operations }
}
export function stringify(value: unknown): string {
  if (typeof value === 'string') return value
  return JSON.stringify(value) ?? '—'
}
export function parseInput(text: string) {
  try {
    return JSON.parse(text) as Data
  } catch {
    throw new Error('JSON 格式错误，请检查双引号、逗号和括号。')
  }
}
