import type { Atom, Json, Lesson, Operation, View } from '../../engine/types'

export type Vars = Record<string, Json>
export type Show = (
  anchor: string, op: Operation, text: string, vars: Vars,
  views: View[], stack?: string[]
) => void

interface Definition extends Omit<Lesson, 'java' | 'lines' | 'run'> {
  /** 以 // 分隔 Java 代码和讲解。以 #标识符 开头的讲解还为事件注册行号。 */
  source: string
  /** 可选的原题设计类，放在 Solution 之后。 */
  support?: string
  trace: (input: Vars, show: Show) => Json
}

/**
 * 让动画锚点紧贴语句。调整 Java 代码缩进或增删辅助行，不会改变需要高亮的语句。
 * 删除标注后，编辑器得到可以直接编译的 Solution，学生可选择单独查看中文逐行讲解。
 */
export function define({ source, support, trace, ...meta }: Definition): Lesson {
  const code: string[] = []
  const lines: Record<number, string> = {}
  const anchors = new Map<string, number>()
  function add(text: string, note: string) {
    code.push(text)
    if (note) lines[code.length] = note
  }
  function append(block: string, indent: string) {
    for (const raw of block.trim().split('\n')) {
      const sep = raw.indexOf('//')
      const java = (sep < 0 ? raw : raw.slice(0, sep)).trimEnd()
      let note = sep < 0 ? '' : raw.slice(sep + 2).trim()
      if (note.startsWith('#')) {
        const [anchor] = note.slice(1).split(/\s+/)
        if (!anchor || anchors.has(anchor)) throw new Error(meta.title + ' 的行锚点重复 ' + anchor)
        anchors.set(anchor, code.length + 1)
        note = note.slice(anchor.length + 1).trim()
      }
      if (java && !note && !/^\s*}+[);]*$/.test(java)) {
        throw new Error(meta.title + ' 缺少代码解释 ' + java)
      }
      add(java ? indent + java : '', note || (java ? '结束当前代码块。' : ''))
    }
  }
  add('import java.util.*;', '引入 Java 集合框架和常用工具类。')
  add('', '')
  add('class Solution {', '封装解题方法。')
  append(source, '    ')
  if (support) {
    add('}', '结束解题类。')
    add('', '')
    append(support, '')
  } else {
    add('}', '结束解题类。')
  }
  return {
    ...meta,
    java: code.join('\n'),
    lines,
    run(input, emit) {
      for (const [name, type] of meta.params) checkType(input[name], type, name)
      const show: Show = (anchor, op, text, vars, views, stack) => {
        const line = anchors.get(anchor)
        if (!line) throw new Error(meta.title + ' 找不到行锚点 ' + anchor)
        emit({ op, line, text, vars, views, stack: stack ?? [meta.method + '()'] })
      }
      return trace(input, show)
    }
  }
}

export function ensure(test: unknown, message: string): asserts test {
  if (!test) throw new Error(message)
}

function checkType(value: Json, type: string, name: string): void {
  if (type === 'TreeNode') {
    ensure(Array.isArray(value), name + ' 应为层序数组，空子节点使用 null。')
    for (let i = 0; i < value.length; i++) {
      if (value[i] !== null) checkType(value[i], 'int', name + '[' + i + ']')
    }
    return
  }
  if (type === 'ListNode') type = 'int[]'
  if (type.endsWith('[]')) {
    ensure(Array.isArray(value), name + ' 应为数组。')
    for (let i = 0; i < value.length; i++) checkType(value[i], type.slice(0, -2), name + '[' + i + ']')
  } else if (type === 'int') {
    ensure(typeof value === 'number' && Number.isInteger(value)
      && value >= -2147483648 && value <= 2147483647, name + ' 必须是 Java int 范围内的整数。')
  } else if (type === 'String') {
    ensure(typeof value === 'string', name + ' 应为字符串。')
  } else {
    throw new Error('未知的参数类型 ' + type)
  }
}

export function ascending(nums: number[], name = 'nums', strict = false) {
  ensure(nums.every((x, i) => i === 0 || (strict ? nums[i - 1] < x : nums[i - 1] <= x)),
    name + (strict ? ' 必须严格递增。' : ' 需按非递减顺序排列。'))
}

export function nonnegative(nums: number[], name = 'nums') {
  ensure(nums.every(x => x >= 0), name + ' 不能含负数。')
}

export function indices(start: number, end: number) {
  return Array.from({ length: Math.max(0, end - start) }, (_, i) => start + i)
}

export function array(values: Atom[], opts: Partial<View> = {}): View {
  return { title: '数组 nums', kind: 'array', values, ...opts }
}

export function word(s: string, opts: Partial<View> = {}): View {
  return { title: '字符串 s', kind: 'string', values: s.split(''), ...opts }
}

export function table(
  title: string, data: Iterable<[Atom, Atom]>, active: Atom[] = []
): View {
  return { title, kind: 'hash', entries: Array.from(data), active: active.map(String) }
}

export function grid(rows: Atom[][], active: string[] = [], title = '矩阵 matrix'): View {
  return { title, kind: 'matrix', rows, active }
}

export function rectangular(rows: Atom[][], name = 'matrix') {
  ensure(rows.every(row => row.length === rows[0].length), name + ' 各行必须等长。')
}

export function fitsInt(x: number) {
  ensure(x >= -2147483648 && x <= 2147483647, '当前输入会导致 Java int 溢出，请缩小数值。')
  return x === 0 ? 0 : x
}
