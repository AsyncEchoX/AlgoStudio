// 仅提取公开索引中的题号、标题、难度与 slug。不复制题面、题解或媒体。
// 可传入两个缓存文件，避免 CI 和离线应用运行时依赖外网。
import { readFile, writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
async function read(location, file) {
  if (file) return readFile(file, 'utf8')
  const res = await fetch(location, { signal: AbortSignal.timeout(45000) })
  if (!res.ok) throw new Error(location + ' ' + res.status)
  return res.text()
}
const [hot, all] = await Promise.all([
  read('https://leetcode.cn/studyplan/top-100-liked/', process.argv[2]),
  read('https://leetcode.cn/api/problems/all/', process.argv[3]),
])
const slugs = new Map(
  [...hot.matchAll(/"titleSlug":"([a-z0-9-]+)","title":"[^"]*","questionFrontendId":"(\d+)"/g)].map(
    (m) => [Number(m[2]), m[1]],
  ),
)
assert.equal(slugs.size, 100, '官方学习计划题数变化，请检查页面结构和具体课程')
const data = new Map(
  JSON.parse(all).stat_status_pairs.map((q) => [Number(q.stat.frontend_question_id), q]),
)
const result = [...slugs.keys(), 704, 912, 77, 743, 28, 1094, 547, 307].map((id) => {
  const q = data.get(id)
  assert.ok(q, '题库中没有 ' + id)
  const slug = q.stat.question__title_slug
  if (slugs.has(id)) assert.equal(slugs.get(id), slug)
  return {
    id,
    title: q.stat.question__title,
    slug,
    hot: slugs.has(id),
    difficulty: ['', '简单', '中等', '困难'][q.difficulty.level],
  }
})
const output = new URL('../src/algorithms/verified.json', import.meta.url)
if (process.argv.includes('--check'))
  assert.deepEqual(result, JSON.parse(await readFile(output, 'utf8')))
else await writeFile(output, JSON.stringify(result, null, 2) + '\n')
console.log('力扣题库核对通过', result.length, '题，其中 Hot 100', slugs.size, '题')
