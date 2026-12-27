import { expect, it, describe } from 'vitest'
import { History, changesBefore } from './history'
describe('增量历史', () => {
  it('支持数组增删、同一对象反复写入、引用隔离和跨检查点随机定位', () => {
    const h = new History<{ a: number[]; bag: Record<string, unknown>; n: number }>()
    const state = {
      a: Array.from({ length: 120 }, (_, i) => i),
      bag: {} as Record<string, unknown>,
      n: 0,
    }
    const steps = []
    for (let i = 0; i < 350; i++) {
      state.a[(i * 3) % 90] = i
      if (i % 6 === 0) state.a.pop()
      if (i % 3 === 0) state.a.push(i)
      state.bag[i % 3 ? 'k' : 'h'] = [{ index: i }, '测试']
      if (i % 5 === 0) delete state.bag.k
      state.n = i
      h.append(state)
      steps.push(structuredClone(state))
    }
    expect(h.checkpoints).toBe(15)
    expect(h.bytes).toBeLessThan(JSON.stringify(steps).length * 2)
    const copy = new History<typeof state>(false, h.export())
    copy.at(22).a[0] = -100
    for (let i = 0; i < 350; i++) expect(copy.at((i * 173) % 350)).toEqual(steps[(i * 173) % 350])
    expect(() => h.at(-1)).toThrow()
    expect(() => h.at(350)).toThrow()
  })
  it('变量名不会改写原型，新增、变更和删除可逆', () => {
    const h = new History<Record<string, number>>()
    h.append({ n: 1 })
    h.append(JSON.parse('{"__proto__":3,"constructor":2}'))
    h.append({ n: 2 })
    expect(Object.hasOwn(h.at(1), '__proto__')).toBe(true)
    expect(h.at(2)).toEqual({ n: 2 })
    expect(changesBefore({ i: 2, v: [3] }, { i: 1, v: [3], j: 0 })).toEqual(new Set(['i', 'j']))
  })
  it('低功耗模式按上限拒绝过长录制', () => {
    const h = new History(true)
    for (let i = 0; i < 2500; i++) h.append({ i })
    expect(() => h.append({ i: 2500 })).toThrow(/上限/)
    expect(h.at(2499)).toEqual({ i: 2499 })
  })
})
