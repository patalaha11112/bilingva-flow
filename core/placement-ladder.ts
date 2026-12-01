import { LEVELS } from '@/core/constants'
import type { Level } from '@/types/database'

// ============================================
// Level test: an adaptive test over 17 points (A1−, A1, A1+, A2−, … C2),
// shared by the page (which picks the next sentence) and the server (which
// recomputes the result from the same answers).
//
// The test keeps a map of how likely each level is. Every answer updates it
// by how much the student understood: 4 of 4 parts is strong evidence,
// 2 of 4 means "about at my level", 0 of 4 is strong evidence the other way.
// The next sentence goes to the middle of the map, so the test jumps while
// answers are clear and takes small steps near the border; an unlucky
// sentence only shifts the map a little, and contradicting answers bring the
// test back to re-check. It stops when it is sure enough.
//
// Step 1 (mark the parts you understand) starts at A2. Step 2 (translation)
// continues the same map; each sentence of both steps counts the same.
// ============================================

export const POINTS = [
  'A1-', 'A1', 'A1+', 'A2-', 'A2', 'A2+', 'B1-', 'B1', 'B1+',
  'B2-', 'B2', 'B2+', 'C1-', 'C1', 'C1+', 'C2-', 'C2',
] as const
export type Sublevel = (typeof POINTS)[number]
const TOP = POINTS.length - 1

/** Sentences per point and step in the bank (a test uses each point a few times at most) */
export const SUBLEVEL_COPIES = 6

/** Point value on the level scale: A1 = 0, A2 = 1 … C2 = 5; minus and plus are a third below and above */
export const pointValue = (point: number) => Math.floor(point / 3) + ((point % 3) - 1) / 3

const clampPoint = (point: number) => Math.max(0, Math.min(Math.round(point), TOP))

/** The level material is built for: B1+ and B1− → B1 */
export const pointToLevel = (point: number): Level => LEVELS[Math.floor(clampPoint(point) / 3)] ?? 'A1'

/** One answer: the sentence's point and the share understood (0–1) */
export type Evidence = { point: number; share: number }

/** How sharp understanding drops around one's level, in levels (includes imprecise sentences) */
const SHARPNESS = 0.3
/** One sentence counts like this many independent parts (parts of a sentence are not independent) */
const WEIGHT = 2

const GRID = Array.from({ length: 181 }, (_, i) => -2 / 3 + i * (17 / 3 / 180))

function posterior(evidence: Evidence[]): number[] {
  const logs = GRID.map((g) => {
    let sum = 0
    for (const e of evidence) {
      const q = Math.min(Math.max(1 / (1 + Math.exp(-(g - pointValue(e.point)) / SHARPNESS)), 0.03), 0.97)
      const s = Math.min(Math.max(e.share, 0), 1)
      sum += WEIGHT * (s * Math.log(q) + (1 - s) * Math.log(1 - q))
    }
    return sum
  })
  const max = Math.max(...logs)
  const weights = logs.map((l) => Math.exp(l - max))
  const total = weights.reduce((a, b) => a + b, 0)
  return weights.map((w) => w / total)
}

function quantile(post: number[], q: number) {
  let cdf = 0
  for (let i = 0; i < GRID.length; i++) {
    cdf += post[i]
    if (cdf >= q) return GRID[i]
  }
  return GRID[GRID.length - 1]
}

/** The nearest point to a level value */
const nearestPoint = (value: number) =>
  POINTS.reduce((best, _, p) => (Math.abs(pointValue(p) - value) < Math.abs(pointValue(best) - value) ? p : best), 0)

export type Estimate = { point: number; sublevel: Sublevel; level: Level; confidence: 'low' | 'medium' | 'high' }

/** The most likely point and how sure the test is */
export function estimate(evidence: Evidence[]): Estimate {
  const post = posterior(evidence)
  const point = nearestPoint(quantile(post, 0.5))
  const width = quantile(post, 0.9) - quantile(post, 0.1)
  return {
    point,
    sublevel: POINTS[point],
    level: pointToLevel(point),
    confidence: width <= 0.6 ? 'high' : width <= 1 ? 'medium' : 'low',
  }
}

export type StepRules = {
  /** Sentences in this step: at least / at most */
  min: number
  max: number
  /** The first sentence's point; otherwise the middle of the map */
  first?: number
}

export const STEP_UNDERSTAND: StepRules = { min: 4, max: 7, first: 4 /* A2 */ }
export const STEP_TRANSLATE: StepRules = { min: 2, max: 4 }

/** Stop when 80% of the map lies within this many levels */
const SURE_WIDTH = 0.6

export type NextStep = { done: true } | { done: false; point: number }

/**
 * The next sentence of a step. `evidence` is everything so far (both steps),
 * `asked` the number of sentences already given in this step.
 */
export function nextStep(evidence: Evidence[], asked: number, rules: StepRules): NextStep {
  if (asked >= rules.max) return { done: true }
  if (asked === 0 && rules.first !== undefined) return { done: false, point: rules.first }
  const post = posterior(evidence)
  if (asked >= rules.min && quantile(post, 0.9) - quantile(post, 0.1) <= SURE_WIDTH) return { done: true }
  return { done: false, point: nearestPoint(quantile(post, 0.5)) }
}

/** Share of a sentence understood in step 1 */
export const partsShare = (understood: number, total: number) => (total > 0 ? Math.min(understood / total, 1) : 0)

/** Step 2: how much of the meaning a translation got */
export type TranslationVerdict = 'full' | 'partial' | 'none'
export const VERDICT_SHARE: Record<TranslationVerdict, number> = { full: 1, partial: 0.5, none: 0 }

/**
 * Final point. Steps 1 and 2 decide: people write worse than they understand.
 * Writing moves it by one point at most — up when it is above the level,
 * down only when it is two or more levels below.
 */
export function withWriting(point: number, writing: Level | null): number {
  if (!writing) return point
  const level = Math.floor(point / 3)
  const w = LEVELS.indexOf(writing)
  if (w > level) return Math.min(point + 1, TOP)
  if (w <= level - 2) return Math.max(point - 1, 0)
  return point
}
