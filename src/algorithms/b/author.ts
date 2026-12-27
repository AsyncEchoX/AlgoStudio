import type { Atom, Json, Lesson, Operation, View } from '../../engine/types'

export type Vars = Record<string, Json>
export type Show = (
  label: string, op: Operation, text: string,
  vars: Vars, views: View[], stack?: string[],
) => void
type Spec = Omit<Lesson, 'java' | 'lines' | 'run' | 'examples'> & {
  source: string
  cases: [Json[], Json][]
  run: (input: Vars, show: Show) => Json
}

/**
 * 源码和讲解在同一行维护。教学执行器显式发出带标签的事件，
 * 编辑源码增加行数不会让已录入的事件悄悄指向另一行。
 */
export function lesson(spec: Spec): Lesson {
  const { source, cases, run, ...info } = spec
  const labels = new Map<string, number>()
  const lines: Record<number, string> = {}
  const java = source.trim().split('\n').map((raw, i) => {
    const [code, note] = raw.split(/\s+\/\/ /)
    if (note) {
      const match = /^@(\w+) (.*)/.exec(note)
      if (match) {
        if (labels.has(match[1])) throw Error(`${info.id} 重复行标记 ${match[1]}`)
        labels.set(match[1], i + 1)
        lines[i + 1] = match[2]
      } else lines[i + 1] = note
    } else if (code.startsWith('import ')) {
      lines[i + 1] = '引入 Java 标准库中的集合与工具类。'
    } else if (code === 'class Solution {') {
      lines[i + 1] = '力扣调用入口。辅助方法和状态均封装在解题类内。'
    } else if (code.trim() === '}') {
      lines[i + 1] = code.startsWith('}') ? '结束类的定义。' : '结束当前代码块。'
    } else if (code.trim()) {
      throw Error(`${info.id} 缺少行解释 ${code}`)
    }
    return code
  }).join('\n')
  const examples = cases.map(([args, expected]) => {
    if (args.length !== info.params.length) throw Error(`${info.id} 示例参数数量不符`)
    const input = Object.fromEntries(info.params.map(([name], i) => [name, args[i]]))
    return { input, expected }
  })
  return {
    ...info, java, lines, examples,
    run(input, emit) {
      return run(input, (label, op, text, vars, views, stack = [info.method + '()']) => {
        const line = labels.get(label)
        if (!line) throw Error(`${info.id} 未定义行标记 ${label}`)
        emit({ line, op, text, vars, views, stack })
      })
    },
  }
}

export function ensure(ok: unknown, message: string): asserts ok {
  if (!ok) throw new Error(message)
}

export function integer(value: Json, name: string, min = -2147483648, max = 2147483647): number {
  ensure(typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max,
    `${name} 需要是 ${min} 至 ${max} 之间的整数。`)
  return value
}

export function array(value: Json, name: string, max = 256): Json[] {
  ensure(Array.isArray(value) && value.length <= max, `${name} 必须是数组，动画最多展示 ${max} 项。`)
  return value
}

export function nums(value: Json, name = 'nums', max = 256, minVal?: number, maxVal?: number): number[] {
  return array(value, name, max).map((v, i) => integer(v, `${name}[${i}]`, minVal, maxVal))
}

export function matrix(value: Json, name: string, max = 24, minVal?: number, maxVal?: number): number[][] {
  const rows = array(value, name, max).map((v, i) => nums(v, `${name}[${i}]`, max, minVal, maxVal))
  ensure(rows.length && rows[0].length && rows.every(row => row.length === rows[0].length),
    `${name} 需要是非空的矩形二维数组。`)
  return rows
}

export function str(value: Json, name: string, max = 128): string {
  ensure(typeof value === 'string' && value.length <= max, `${name} 需要是长度不超过 ${max} 的字符串。`)
  return value
}

export function strings(value: Json, name: string, count = 128, length = 128): string[] {
  return array(value, name, count).map((v, i) => str(v, `${name}[${i}]`, length))
}

export function seq(title: string, values: Atom[], active: number[] = [], extra: Partial<View> = {}): View {
  return { title, kind: 'array', values, active, ...extra }
}

export function dp(title: string, values: Atom[], active: number[] = [], extra: Partial<View> = {}): View {
  return seq(title, values, active, { kind: 'dp', ...extra })
}

export function chars(title: string, s: string, active: number[] = [], extra: Partial<View> = {}): View {
  return seq(title, s.split(''), active, { kind: 'string', ...extra })
}

export function grid(title: string, rows: Atom[][], active: string[] = [], extra: Partial<View> = {}): View {
  return { title, kind: 'matrix', rows, active, ...extra }
}

export function output(title: string, items: Atom[]): View {
  return seq(title, items, items.length ? [items.length - 1] : [])
}

export function path(names: string[]): View {
  const nodes = names.map((label, i) => ({ id: '' + i, label }))
  const edges = nodes.slice(1).map((node, i) => ({ from: '' + i, to: node.id, directed: true }))
  return { title: '递归路径', kind: 'recursion', nodes, edges, active: ['' + (names.length - 1)] }
}

export function requireDistinct(values: (number | string)[], name: string) {
  ensure(new Set(values).size === values.length, `${name} 中不能有重复元素。`)
}

