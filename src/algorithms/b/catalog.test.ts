import { describe, expect, it } from 'vitest'
import { trace } from '../../engine/tracer'
import type { Json } from '../../engine/types'
import { lessonsB } from './index'

const byId = new Map(lessonsB.map(lesson => [lesson.id, lesson]))
function run(id: number, input: Record<string, Json>) {
  return byId.get(id)!.run(input, () => {})
}

describe('教学轨迹与课程契约', () => {
  for (const lesson of lessonsB) {
    it(`${lesson.id} ${lesson.title} 授课行、输入和低功耗回放`, () => {
      expect(lesson.examples.length).toBeGreaterThanOrEqual(3)
      lesson.java.split('\n').forEach((code, i) => {
        if (code.trim()) expect(lesson.lines[i + 1]).toBeTruthy()
      })
      if (lesson.topic === '动态规划') expect(lesson.dp).toHaveLength(5)
      for (const { input, expected } of lesson.examples) {
        const record = trace(lesson, input, true)
        expect(record.result).toEqual(expected)
        const { history } = record
        expect(history.at(0).op).toBe('init')
        expect(history.at(history.length - 1).op).toBe('done')
        expect(record.lines.every(line => lesson.lines[line])).toBe(true)
        const middle = Math.floor(history.length / 2)
        const step = history.at(middle)
        expect(step.stack?.length).toBeGreaterThan(0)
        expect(step.views.length).toBeGreaterThan(0)
        step.views.length = 0
        expect(history.at(middle).views.length).toBeGreaterThan(0)
      }
    })
  }
})

describe('二叉树验证', () => {
  it('稀疏层序树镜像两次应还原，前序与中序重建互逆', () => {
    const root = [4, 3, 8, null, 7, 5, 1, 6]
    const mirror = run(226, { root })
    expect(run(226, { root: mirror })).toEqual(root)
    const preorder = [4, 3, 7, 6, 8, 5, 1]
    expect(run(105, { preorder, inorder: [3, 6, 7, 4, 5, 8, 1] })).toEqual(root)
    expect(run(114, { root })).toEqual(preorder.flatMap(v => [v, null]).slice(0, -1))
  })

  it('严格搜索树的第 k 个节点还原原序列，跨祖先约束不可省略', () => {
    for (let n = 1; n <= 13; n++) {
      const nums = Array.from({ length: n }, (_, i) => 3 * i - 8)
      const root = run(108, { nums })
      expect(run(98, { root })).toBe(true)
      nums.forEach((v, i) => expect(run(230, { root, k: i + 1 })).toBe(v))
    }
    expect(run(98, { root: [10, 7, 15, null, null, 9, 18] })).toBe(false)
  })

  it('无效树与遍历输入不能在演示中静默接受', () => {
    expect(() => run(104, { root: [1, null, null, 2] })).toThrow()
    expect(() => run(105, { preorder: [1, 2, 3], inorder: [3, 1, 2] })).toThrow()
    expect(() => run(236, { root: [1, 2], p: 1, q: 3 })).toThrow()
    expect(() => run(230, { root: [1], k: 2 })).toThrow()
  })

  it('重复前缀按路径回溯，负节点仍须选择非空路径', () => {
    const root = [0, 0, 0, 0, 0, 0, 0]
    expect(run(437, { root, targetSum: 0 })).toBe(1 + 2 * 2 + 4 * 3)
    expect(run(124, { root: [-9, -2, -8, -5, -1] })).toBe(-1)
  })
})


describe('图与可修改结构', () => {
  it('单点修改与区间查询和直接求和一致，含非二次幂长度', () => {
    for (let n = 1; n <= 17; n++) {
      const nums = Array.from({ length: n }, (_, i) => 2 * i - n)
      const direct = [...nums], ops: number[][] = [], expected: (number | null)[] = []
      for (let i = 0; i < 20; i++) {
        const l = (i * 7 + n) % n
        const r = l + (i * 11 + 1) % (n - l)
        if (i % 3 === 0) {
          ops.push([0, l, 7 - i])
          direct[l] = 7 - i
          expected.push(null)
        } else {
          ops.push([1, l, r])
          expected.push(direct.slice(l, r + 1).reduce((sum, v) => sum + v, 0))
        }
      }
      expect(run(307, { nums, ops })).toEqual(expected)
    }
  })

  it('枚举 4 城市全部无向图，按 DFS 验证并查集', () => {
    for (let mask = 0; mask < 64; mask++) {
      const g = Array.from({ length: 4 }, () => Array<number>(4).fill(0))
      let bit = 0
      for (let i = 0; i < 4; i++) {
        g[i][i] = 1
        for (let j = i + 1; j < 4; j++) g[i][j] = g[j][i] = (mask >> bit++) & 1
      }
      const seen = new Set<number>()
      let count = 0
      function visit(u: number) {
        seen.add(u)
        for (let v = 0; v < 4; v++) if (g[u][v] && !seen.has(v)) visit(v)
      }
      for (let i = 0; i < 4; i++) {
        if (!seen.has(i)) {
          count++
          visit(i)
        }
      }
      expect(run(547, { isConnected: g })).toEqual(count)
    }
  })

  it('隔离区域、课程自依赖和前缀终点', () => {
    expect(run(200, { grid: ['101', '010', '101'] })).toBe(5)
    expect(run(994, { grid: [[2, 1, 1, 0, 1, 2]] })).toBe(2)
    expect(run(207, { numCourses: 2, prerequisites: [[1, 1]] })).toBe(false)
    expect(run(208, {
      ops: ['insert', 'search', 'startsWith', 'insert', 'search', 'search'],
      words: ['test', 'te', 'te', 'te', 'te', 'test'],
    })).toEqual([null, false, true, null, true, true])
    expect(() => run(307, { nums: [1, 2], ops: [[1, 1, 0]] })).toThrow()
    expect(() => run(208, { ops: ['insert'], words: ['Java'] })).toThrow()
  })
})

