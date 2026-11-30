import type { Level } from '@/types/database'

// Level test shapes (shared by client and server)

export interface PlacementUnderstandItem {
  id: string
  level: Level
  sentence_text: string
  /** Chunks to tap; translations are not sent before the answer */
  parts: string[]
}

export interface PlacementTranslateItem {
  id: string
  level: Level
  sentence_text: string
}

export interface PlacementTest {
  understand: PlacementUnderstandItem[]
  translate: PlacementTranslateItem[]
}

export interface PlacementResult {
  /** Final level, combined by the server from the two below */
  level: Level
  understanding_level: Level
  /** null when the essay was skipped */
  writing_level: Level | null
  confidence: 'low' | 'medium' | 'high'
  comment: string
  strengths: { title: string; example: string }[]
  focus_areas: { title: string; why: string; example: string; prompt_hint: string }[]
  about_me: string
}
