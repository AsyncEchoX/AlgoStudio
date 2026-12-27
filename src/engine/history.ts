/**
 * 一条历史只保存 JSON 文本，避免每帧保留完整对象树。帧从最近的检查点恢复。
 * 捕获与读取都隔离引用，算法可以原地写数组，渲染层也不会改变历史。
 */
type Obj = Record<string, unknown>
type Patch = [string[]] | [string[], unknown]
export interface Tape {
  chunks: string[]
  stride: number
  bytes: number
}
const record = (v: unknown): v is Obj => !!v && typeof v === 'object'
function diff(a: unknown, b: unknown, path: string[], out: Patch[]): void {
  if (a === b) return
  if (!record(a) || !record(b) || Array.isArray(a) !== Array.isArray(b)) {
    out.push([path, b])
    return
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length > b.length) out.push([[...path, 'length'], b.length])
    for (let i = 0; i < b.length; i++) if (a[i] !== b[i]) diff(a[i], b[i], [...path, String(i)], out)
    return
  }
  for (const key of Object.keys(a)) if (!Object.hasOwn(b, key)) out.push([[...path, key]])
  for (const key of Object.keys(b)) {
    if (!Object.hasOwn(a, key)) out.push([[...path, key], b[key]])
    else if (a[key] !== b[key]) diff(a[key], b[key], [...path, key], out)
  }
}
function apply(state: Obj, changes: Patch[]) {
  for (const change of changes) {
    const path = change[0]
    let obj = state
    for (let i = 0; i < path.length - 1; i++) {
      if (!Object.hasOwn(obj, path[i])) throw new Error('历史路径已损坏')
      obj = obj[path[i]] as Obj
    }
    const key = path.at(-1)!
    if (change.length === 1) delete obj[key]
    else if (key === '__proto__')
      Object.defineProperty(obj, key, {
        value: change[1],
        configurable: true,
        enumerable: true,
        writable: true,
      })
    else obj[key] = change[1]
  }
}
export class History<T extends object> {
  private readonly tape: Tape
  private last?: T
  private readonly limit: number
  private readonly capacity: number
  constructor(lowPower = false, tape?: Tape) {
    this.limit = lowPower ? 2500 : 6000
    this.capacity = (lowPower ? 4 : 12) * 1024 * 1024
    this.tape = tape ?? { chunks: [], stride: lowPower ? 36 : 24, bytes: 0 }
  }
  get length() {
    return this.tape.chunks.length
  }
  get bytes() {
    return this.tape.bytes
  }
  get checkpoints() {
    return Math.ceil(this.length / this.tape.stride)
  }
  export(): Tape {
    return { ...this.tape, chunks: [...this.tape.chunks] }
  }
  append(step: T) {
    const raw = JSON.stringify(step)
    const next = JSON.parse(raw) as T
    let encoded = raw
    if (this.length % this.tape.stride !== 0) {
      const changes: Patch[] = []
      diff(this.last ?? this.at(this.length - 1), next, [], changes)
      encoded = JSON.stringify(changes)
    }
    const size = encoded.length * 2 + 32
    if (this.length >= this.limit || this.bytes + size > this.capacity)
      throw new Error(
        '执行历史达到上限（' +
          this.limit +
          ' 步或 ' +
          this.capacity / 1048576 +
          ' MiB）。请缩小输入规模。',
      )
    this.last = next
    this.tape.chunks.push(encoded)
    this.tape.bytes += size
  }
  at(index: number): T {
    if (!Number.isInteger(index) || index < 0 || index >= this.length)
      throw new RangeError('历史游标越界')
    const base = index - (index % this.tape.stride)
    const state = JSON.parse(this.tape.chunks[base])
    for (let i = base + 1; i <= index; i++) apply(state, JSON.parse(this.tape.chunks[i]))
    return state as T
  }
}

export function changesBefore(previous: Record<string, unknown>, current: Record<string, unknown>) {
  return new Set(
    Object.keys(current).filter(
      (key) =>
        !Object.hasOwn(previous, key) || JSON.stringify(previous[key]) !== JSON.stringify(current[key]),
    ),
  )
}
