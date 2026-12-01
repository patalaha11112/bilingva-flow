import { LEVELS } from '@/core/constants'
import type { Level } from '@/types/database'

// ============================================
// Level test: an adaptive ladder over sublevels, used by both test steps
// (understanding, then translation). The page picks the next sentence with
// it; the server recomputes the level from the same answers.
//
//   index: 0   1    2   3    4   5    6   7    8   9    10
//          A1  A1+  A2  A2+  B1  B1+  B2  B2+  C1  C1+  C2
//
// 1. Climb by whole levels from the start while sentences are understood;
//    if the start fails, step down a whole level at a time.
// 2. After a miss a level gets a second sentence (a slip is not a fail);
//    one of two right counts as passed — when in doubt, higher.
// 3. Between the highest passed level and the failed one, the sublevel in
//    the middle decides the plus.
// Step 1 (the student marks the parts they understand) starts at A2,
// step 2 at the step 1 result. 3–8 sentences a step.
// ============================================

export const SUBLEVELS = ['A1', 'A1+', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C1+', 'C2'] as const
export type Sublevel = (typeof SUBLEVELS)[number]

/** Sentences per sublevel and kind in the bank (a run uses at most 2) */
export const SUBLEVEL_COPIES = 6

/** Where step 1 starts: A2 */
export const LADDER_START = 2
const TOP = SUBLEVELS.length - 1

/** Step 1: a sentence counts as understood when the student marked this share of its parts */
export const UNDERSTOOD_SHARE = 2 / 3

export const isUnderstood = (understood: number, total: number) => total > 0 && understood / total >= UNDERSTOOD_SHARE - 1e-9

export type LadderStep = { done: false; sub: number } | { done: true; sub: number }

/** Next sublevel to ask, or the result, from the answers so far (true = understood) */
export function ladderStep(results: boolean[], start = LADDER_START): LadderStep {
  let i = 0
  class Need { constructor(public sub: number) {} }
  /** Passed with one of up to two sentences */
  const passes = (sub: number) => {
    for (let tries = 0; tries < 2; tries++) {
      if (i >= results.length) throw new Need(sub)
      if (results[i++]) return true
    }
    return false
  }

  try {
    const from = Math.max(0, Math.min(start, TOP))
    let passed = -1
    /** The lowest sublevel known to be failed */
    let failed = TOP + 1
    if (passes(from)) {
      passed = from
      while (passed + 2 <= TOP && passes(passed + 2)) passed += 2
      if (passed + 2 <= TOP) failed = passed + 2
    } else {
      failed = from
      for (let s = from - 2; ; s -= 2) {
        const sub = Math.max(s, 0)
        if (passes(sub)) { passed = sub; break }
        failed = sub
        if (sub === 0) return { done: true, sub: 0 }
      }
    }
    const middle = passed + 1
    if (middle >= failed || middle > TOP) return { done: true, sub: passed }
    return { done: true, sub: passes(middle) ? middle : passed }
  } catch (e) {
    if (e instanceof Need) return { done: false, sub: e.sub }
    throw e
  }
}

/** Understanding from both steps, which count the same; halfway rounds up */
export function combineSteps(understanding: number, translation: number): number {
  return Math.min(Math.ceil((understanding + translation) / 2), TOP)
}

/** The level material is built for: B1+ → B1 */
export function sublevelToLevel(sub: number): Level {
  return LEVELS[Math.floor(Math.max(0, Math.min(sub, TOP)) / 2)] ?? 'A1'
}

export function levelToSublevel(level: Level): number {
  return Math.max(0, LEVELS.indexOf(level)) * 2
}

/**
 * Final sublevel. Understanding decides: people write worse than they
 * understand. Writing moves it by one sublevel at most — up when it is above
 * understanding, down only when it is two or more levels below.
 */
export function combineSublevels(understanding: number, writing: Level | null): number {
  if (!writing) return understanding
  const u = Math.floor(understanding / 2)
  const w = LEVELS.indexOf(writing)
  if (w > u) return Math.min(understanding + 1, TOP)
  if (w <= u - 2) return Math.max(understanding - 1, 0)
  return understanding
}
