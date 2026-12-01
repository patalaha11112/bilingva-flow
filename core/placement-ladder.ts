import { LEVELS } from '@/core/constants'
import type { Level } from '@/types/database'

// ============================================
// Level test, step 1: an adaptive ladder over sublevels (shared by the page,
// which picks the next sentence, and the server, which recomputes the level).
//
//   index: 0   1    2   3    4   5    6   7    8   9    10
//          A1  A1+  A2  A2+  B1  B1+  B2  B2+  C1  C1+  C2
//
// 1. Start at A2 and climb by whole levels while sentences are understood.
//    A2 failed → check A1.
// 2. Each level gets a second sentence after a miss (a slip is not a fail);
//    one of two right counts as passed — when in doubt, higher.
// 3. Above the highest passed level, its "+" sublevel decides plus or not.
// About 4–8 sentences instead of all eleven sublevels.
// ============================================

export const SUBLEVELS = ['A1', 'A1+', 'A2', 'A2+', 'B1', 'B1+', 'B2', 'B2+', 'C1', 'C1+', 'C2'] as const
export type Sublevel = (typeof SUBLEVELS)[number]

/** Sentences per sublevel in the bank (a run uses at most 2; retakes rotate) */
export const SUBLEVEL_COPIES = 3

const START = 2 // A2
const TOP = SUBLEVELS.length - 1

export type LadderStep = { done: false; sub: number } | { done: true; sub: number }

/** Next sublevel to ask, or the result, from the answers so far (true = understood) */
export function ladderStep(results: boolean[]): LadderStep {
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
    let passed: number
    if (passes(START)) {
      passed = START
      while (passed < TOP && passes(passed + 2)) passed += 2
    } else {
      if (!passes(0)) return { done: true, sub: 0 }
      passed = 0
    }
    if (passed >= TOP) return { done: true, sub: TOP }
    return { done: true, sub: passes(passed + 1) ? passed + 1 : passed }
  } catch (e) {
    if (e instanceof Need) return { done: false, sub: e.sub }
    throw e
  }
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
