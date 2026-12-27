import { deepStrictEqual, ok } from 'node:assert'
import { mkdirSync, writeFileSync, mkdtempSync } from 'node:fs'
import { join } from 'node:path'
import { Backend } from '../electron/backend.cjs'
import { lessons, core } from '../src/algorithms'
import { acmInput, parameters, sourceFor, type Mode } from '../src/engine/java'
import { trace } from '../src/engine/tracer'

const flags = process.argv.slice(2)
const picked = flags
  .find((x) => x.startsWith('--ids='))
  ?.slice(6)
  .split(',')
const list = picked
  ? lessons.filter((l) => picked.includes(String(l.id)))
  : flags.includes('--core')
    ? core
    : lessons
ok(list.length, '没有匹配的课程')
const modeList: Mode[] = flags.includes('--leetcode')
  ? ['leetcode']
  : flags.includes('--acm')
    ? ['acm']
    : ['leetcode', 'acm']
mkdirSync('artifacts', { recursive: true })
const data = mkdtempSync(join('artifacts', 'java-check-'))
const server = new Backend({ data })
const results: {
  id: string | number
  index: number
  mode: Mode
  ok: boolean
  durationMs?: number
  error?: string
}[] = []
const report = process.env.CHECK_REPORT || join(data, 'results.json')
let failed = 0
try {
  console.log('Java 服务', await server.start(), '结果写入', report)
  for (const lesson of list) {
    const examples = flags.includes('--first') ? lesson.examples.slice(0, 1) : lesson.examples
    for (const [index, e] of examples.entries()) {
      const t = trace(lesson, e.input)
      deepStrictEqual(t.result, e.expected, lesson.title + ' 教学结果错误')
      for (const mode of modeList) {
        const request = {
          source: sourceFor(lesson, mode),
          mode,
          method: lesson.method,
          args: mode === 'leetcode' ? parameters(lesson, e.input) : [],
          stdin: mode === 'acm' ? acmInput(lesson, e.input) : '',
          debug: flags.includes('--debug'),
        }
        const sample = { id: lesson.id, index, mode }
        try {
          const r = await server.request('run', request)
          ok(
            r.ok,
            JSON.stringify({ status: r.status, errors: r.diagnostics, stderr: r.stderr }).slice(0, 1200),
          )
          deepStrictEqual(mode === 'acm' ? JSON.parse(r.stdout) : r.result, e.expected)
          if (request.debug) ok(r.steps.length > 0, '无 JDI 步骤')
          results.push({ ...sample, ok: true, durationMs: r.durationMs })
        } catch (error) {
          failed++
          console.error(lesson.title, sample, String(error).slice(0, 1200))
          results.push({ ...sample, ok: false, error: String(error).slice(0, 1200) })
        }
      }
    }
    console.log('#' + lesson.id, lesson.title, '已运行', results.length, '失败', failed)
    writeFileSync(report, JSON.stringify(results, null, 2))
  }
} finally {
  await server.stop()
}
if (failed) process.exitCode = 1
