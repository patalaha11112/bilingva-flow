import { describe, expect, it, vi } from 'vitest'

vi.mock('@/lib/supabase/admin', () => ({ createAdminClient: () => ({}) }))
vi.mock('@/lib/server/ai', () => ({ AI_MODELS: {}, generateJson: vi.fn() }))

import { cleanSteps, currentPlan, stepByTitle, stepOf } from '@/lib/server/goal-plan'
import { essayTopicPrompt, sentencesPrompt } from '@/lib/server/prompts'
import type { LearnerProfile } from '@/lib/server/learner-profile'
import type { GoalPlan } from '@/types/goal-plan'

const profile: LearnerProfile = {
  sublevel: null, aboutMe: 'Vivo en Gijón con mi mujer', goal: 'Сдать на водительские права', focus: [], known: [], struggles: [], mistakes: [],
  recentTopics: ['old topic'], gender: 'male', age: 40,
}
const step = { title: 'Начало: экзаменатор просит завести машину', scene: 'The examiner says "Arranque el vehículo".' }
const plan: GoalPlan = { goal: 'Сдать на водительские права', language: 'es', steps: [step, { title: 'Rotonda', scene: 'Rotonda' }], next: 3, created_at: '' }

describe('goal plan', () => {
  it('keeps clean steps and fills a missing scene with the title', () => {
    expect(cleanSteps([{ title: ' A "x" ', scene: '' }, { title: '' }, 'junk'])).toEqual([{ title: 'A x', scene: 'A x' }])
  })

  it('a plan belongs to one goal text and language', () => {
    expect(currentPlan(plan, plan.goal, 'es')).toBe(plan)
    expect(currentPlan(plan, 'Другая цель', 'es')).toBeNull()
    expect(currentPlan(plan, plan.goal, 'de')).toBeNull()
  })

  it('goes round the steps and finds a step by its title', () => {
    expect(stepOf(plan)?.index).toBe(1)
    expect(stepByTitle(plan, step.title)).toBe(step)
    expect(stepByTitle(plan, 'nothing')).toBeNull()
  })

  it('goal-day sentences are the lines of the situation, without the learner\'s life', () => {
    const prompt = sentencesPrompt({
      language: 'es', level: 'A2', topicName: '', interfaceLanguage: 'ru', count: 5, learner: { profile, mode: 'goal', step },
    })
    expect(prompt).toContain('Arranque el vehículo')
    expect(prompt).toContain('HEAR and SAY')
    expect(prompt).not.toContain('Gijón')
    expect(prompt).not.toContain('old topic')
  })

  it('the essay for a situation is a role-play', () => {
    const prompt = essayTopicPrompt({
      language: 'es', interfaceLanguage: 'ru', level: 'A2', sentences: [{ text: 'Arranque.', translation: 'Заводите.' }],
      aboutMe: 'Vivo en Gijón con mi mujer', situation: step,
    })
    expect(prompt).toContain('role-play')
    expect(prompt).not.toContain('Gijón')
  })
})
