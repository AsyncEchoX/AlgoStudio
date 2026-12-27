import type { Lesson } from '../../engine/types'
import { hashing } from './hash'
import { pointers } from './pointers'
import { windows } from './window'
import { extras } from './strings'
import { ordinary } from './arrays'
import { matrices } from './matrix'

/** 哈希、线性序列、矩阵、链表、二分、栈与堆。 */
export const lessonsA: Lesson[] = [
  ...hashing,
  ...pointers,
  ...windows,
  ...extras,
  ...ordinary,
  ...matrices,
]
