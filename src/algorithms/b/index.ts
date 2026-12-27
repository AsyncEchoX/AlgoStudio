import type { Lesson } from '../../engine/types'
import { graphLessons } from './graphs'
import { treeLessons } from './trees'

export const lessonsB: Lesson[] = [...treeLessons, ...graphLessons]
