import type { Level } from '@/types/database'
import type { Sublevel } from '@/core/placement-ladder'

// Level test shapes (shared by client and server)

/** A sentence of step 1: what does it say? One of three meanings is right */
export interface PlacementItem {
  id: string
  /** Index in SUBLEVELS */
  sub: number
  sentence_text: string
  /** Meanings in the interface language, shuffled */
  options: string[]
  /** Index of the right meaning (the test only sorts the user, so it may be known) */
  answer: number
}

export interface PlacementTest {
  /** items[sub] = the sentences of that sublevel, in the order to ask them */
  items: PlacementItem[][]
}

export interface PlacementResult {
  /** Final level the material is built for */
  level: Level
  /** Final level with its plus, e.g. "B1+" */
  sublevel: Sublevel
  understanding_level: Level
  understanding_sublevel: Sublevel
  /** null when the essay was skipped */
  writing_level: Level | null
  confidence: 'low' | 'medium' | 'high'
  comment: string
  strengths: { title: string; example: string }[]
  focus_areas: { title: string; why: string; example: string; prompt_hint: string }[]
  about_me: string
}
