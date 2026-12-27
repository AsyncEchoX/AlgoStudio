import type { Lesson } from '../engine/types'
import { core } from './core'
import { lessonsA } from './a'
import { lessonsB } from './b'
import verified from './verified.json'

export const hotIds = new Set(verified.filter((v) => v.hot).map((v) => v.id))
export const isHot = (l: Lesson) => typeof l.id === 'number' && hotIds.has(l.id)
export const isCore = (l: Lesson) => core.includes(l)
export const lessons = [...core, ...lessonsA, ...lessonsB]
export const byId = new Map(lessons.map((l) => [String(l.id), l]))
export const getLesson = (id: string | number) => byId.get(String(id)) ?? core[1]
export const idOf = (l: Lesson) => String(l.id)
export const urlOf = (l: Lesson) => (l.slug ? 'https://leetcode.cn/problems/' + l.slug + '/' : undefined)
export const topics = [...new Set(lessons.map((l) => l.topic))]
export const searchMatches = (l: Lesson, query: string) =>
  [String(l.id), l.title, l.method, l.topic, l.slug ?? '', l.java.includes('TreeNode') ? '树' : '']
    .join(' ')
    .toLowerCase()
    .includes(query.trim().toLowerCase().replace(/^#/, ''))
export { core }
