import type { Level } from '@/types/database'
import type { Sublevel } from '@/core/placement-ladder'

// Level test shapes (shared by client and server)

/** Step 1: the student marks the parts of the sentence they understand */
export interface PlacementItem {
  id: string
  /** Index in POINTS (A1−…C2) */
  sub: number
  sentence_text: string
  /** Chunks to tap; their translations are not sent */
  parts: string[]
}

/** Step 2: a sentence to translate (the reference stays on the server) */
export interface PlacementTranslateItem {
  id: string
  sub: number
  sentence_text: string
}

export interface PlacementTest {
  /** [sub] = the sentences of that sublevel, in the order to ask them */
  understand: PlacementItem[][]
  translate: PlacementTranslateItem[][]
}

export interface PlacementResult {
  /** Final level the material is built for */
  level: Level
  /** Final level with its plus, e.g. "B1+" */
  sublevel: Sublevel
  understanding_level: Level
  /** From steps 1 and 2 together; each sentence counts the same */
  understanding_sublevel: Sublevel
  /** What each step showed */
  steps: { understand: Sublevel; translate: Sublevel | null }
  /** null when the essay was skipped */
  writing_level: Level | null
  confidence: 'low' | 'medium' | 'high'
  comment: string
  strengths: { title: string; example: string }[]
  focus_areas: { title: string; why: string; example: string; prompt_hint: string }[]
  about_me: string
}
