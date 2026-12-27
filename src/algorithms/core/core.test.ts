import { expect, it } from 'vitest'
import { core } from './index'
import { trace } from '../../engine/tracer'
import { acmInput, acmSource } from '../../engine/java'
import { binarySearch, quickSort } from './order'
import { dijkstra } from './graph'
import { jumpGame, jumpGameII } from './greedy'
import { rob, temperatures } from './linear'
import { combine } from './recursion'
import type { Json, Lesson, Step } from '../../engine/types'

it.each(core)('$title 每个样例前后跳转与原始帧完全相同', (lesson) => {
  for (const example of lesson.examples) {
    const frames: Step[] = []
    const original = structuredClone(example.input)
    const result = lesson.run(structuredClone(original), (step) => frames.push(structuredClone(step)))
    const t = trace(lesson, example.input, true)
    expect(t.result).toEqual(example.expected)
    expect(result).toEqual(example.expected)
    expect(example.input).toEqual(original)
    for (let i = frames.length - 1; i >= 0; i--) {
      const step = t.history.at(i)
      expect(step).toEqual(frames[i])
      expect(lesson.lines[step.line]).toBeTruthy()
      expect(step.stack?.length).toBeGreaterThan(0)
    }
    const acm = acmSource(lesson)
    expect(acm).toContain('StringTokenizer')
    expect(acm).toContain('PrintWriter')
    expect(acm).toContain('BufferedReader')
    expect(acmInput(lesson, original)).toMatch(/\n$/)
    expect(
      acm
        .split('\n')
        .slice(2, 2 + lesson.java.split('\n').length)
        .join('\n'),
    ).toBe(lesson.java)
  }
})

const run = (l: Lesson, input: Record<string, Json>) => l.run(structuredClone(input), () => {})
it('短数组穷举，用独立基准检查排序、二分、贪心、动态规划和单调栈', () => {
  for (let n = 0; n <= 6; n++)
    for (let mask = 0; mask < 3 ** n; mask++) {
      const nums = Array.from({ length: n }, (_, i) => Math.floor(mask / 3 ** i) % 3)
      const sorted = [...nums].sort((a, b) => a - b)
      expect(run(quickSort, { nums })).toEqual(sorted)
      for (let target = -1; target <= 3; target++)
        expect(run(binarySearch, { nums: sorted, target })).toBe(sorted.indexOf(target))
      const distance = [0]
      for (let i = 0; i < n; i++)
        for (let j = i + 1; j < n && j <= i + nums[i]; j++) {
          if (Number.isFinite(distance[i]))
            distance[j] = Math.min(distance[j] ?? Infinity, distance[i] + 1)
        }
      expect(run(jumpGame, { nums })).toBe(distance[n - 1] !== undefined)
      expect(run(jumpGameII, { nums })).toBe(distance[n - 1] ?? -1)
      const waits = nums.map((x, i) => Math.max(0, nums.findIndex((v, j) => j > i && v > x) - i))
      expect(run(temperatures, { temperatures: nums })).toEqual(waits)
      let max = 0
      for (let pick = 0; pick < 1 << n; pick++)
        if ((pick & (pick << 1)) === 0)
          max = Math.max(
            max,
            nums.reduce((s, v, i) => s + ((pick >> i) & 1 ? v : 0), 0),
          )
      expect(run(rob, { nums })).toBe(max)
    }
})
it('非负有向图用 Bellman-Ford 独立核对每个源点的最晚到达时间', () => {
  let seed = 118
  const rnd = () => (seed = (seed * 48271) % 2147483647)
  for (let n = 1; n <= 8; n++)
    for (let rep = 0; rep < 6; rep++) {
      const times: number[][] = []
      for (let i = 1; i <= n; i++)
        for (let j = 1; j <= n; j++) if (i !== j && rnd() % 3 === 1) times.push([i, j, rnd() % 13])
      for (let k = 1; k <= n; k++) {
        const dist = Array(n + 1).fill(Infinity)
        dist[k] = 0
        for (let r = 1; r < n; r++)
          for (const [u, v, w] of times) dist[v] = Math.min(dist[v], dist[u] + w)
        const expected = Math.max(...dist.slice(1))
        expect(run(dijkstra, { times, n, k })).toBe(Number.isFinite(expected) ? expected : -1)
      }
    }
})
it('拒绝与算法前提矛盾的输入及过大的回溯任务', () => {
  expect(() => trace(binarySearch, { nums: [3, 1], target: 2 })).toThrow()
  expect(() => trace(quickSort, { nums: [1.2] })).toThrow()
  expect(() => trace(combine, { n: 16, k: 8 })).toThrow()
  expect(() => trace(dijkstra, { times: [[1, 2, -3]], n: 2, k: 1 })).toThrow()
})
