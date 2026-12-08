import type { LearningLang } from '@/types/database'

/** One real situation on the way to the learner's goal */
export interface GoalStep {
  /** Short name in the interface language, shown to the learner */
  title: string
  /** For the sentence prompt: who speaks, the lines heard there, the key words (English) */
  scene: string
  /** Added by the learner */
  own?: boolean
}

/** user_profiles.goal_plan */
export interface GoalPlan {
  /** The goal text it was built for: a changed goal gets a new plan */
  goal: string
  language: LearningLang
  steps: GoalStep[]
  /** Index of the situation the next goal-day set is written for */
  next: number
  created_at: string
  /** When plans were built lately (a cap on AI calls for a goal edited many times) */
  builds?: string[]
}
