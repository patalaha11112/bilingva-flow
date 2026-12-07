import { describe, expect, it } from 'vitest'
import { pickOneTopic, storyToContinue } from '@/lib/server/sentences'
import { sentencesPrompt } from '@/lib/server/prompts'
import type { LearnerProfile } from '@/lib/server/learner-profile'

const s = (id: string, topic: string | null, topic_id: string | null = null) =>
  ({ id, topic_id, custom_topic: topic, sentence_text: `text ${id}`, translation: `перевод ${id}` })

describe('one story per set', () => {
  it('the shared pool gives sentences of one topic', () => {
    const pool = [s('1', 'a'), s('2', 'b'), s('3', 'b'), s('4', 'a'), s('5', 'b')]
    expect(pickOneTopic(pool, 3).map((x) => x.id)).toEqual(['2', '3', '5'])
    expect(pickOneTopic(pool, 2).map((x) => x.id)).toEqual(['2', '3'])
  })
  it('the pool falls back to the biggest topics when none is big enough', () => {
    expect(pickOneTopic([s('1', 'a'), s('2', 'b'), s('3', 'b')], 3).map((x) => x.id)).toEqual(['2', '3', '1'])
  })
  it('a top-up continues the latest story with its sentences', () => {
    const story = storyToContinue([s('1', 'old'), s('2', 'dentist'), s('3', null), s('4', 'dentist')])
    expect(story?.topic).toBe('dentist')
    expect(story?.sentences.map((x) => x.text)).toEqual(['text 2', 'text 4'])
    expect(storyToContinue([s('1', null)])).toBeUndefined()
  })
  it('the continue prompt shows the story so far and asks to keep part translations in step', () => {
    const profile: LearnerProfile = {
      sublevel: null, aboutMe: null, goal: null, focus: [], known: [], struggles: [], mistakes: [], recentTopics: [], gender: null, age: null,
    }
    const prompt = sentencesPrompt({
      language: 'es', level: 'B1', topicName: '', interfaceLanguage: 'ru', count: 2,
      learner: { profile, mode: 'continue', topic: 'dentist', previous: [{ text: 'Me duele la muela.', translation: 'У меня болит зуб.' }] },
    })
    expect(prompt).toContain('1. Me duele la muela. — У меня болит зуб.')
    expect(prompt).toContain('continue the story above')
    expect(prompt).not.toContain('beginning → middle → end')
    expect(prompt).toContain('SAME words')
  })
})

describe('feedback addressed to the student', () => {
  it('back-translation ends with the interface language and avoids gender', async () => {
    const { backTranslationPrompt } = await import('@/lib/server/prompts')
    const p = backTranslationPrompt({ language: 'es', interfaceLanguage: 'ru', level: 'B1', original: 'a', forward: 'b', attempt: 'c' })
    expect(p).toContain("You do not know the student's gender")
    expect(p.trim().split('\n').at(-1)).toContain('never answer in English')
  })
})

describe('gender and age from settings', () => {
  it('age counts the birth month, and nonsense is dropped', async () => {
    const { personaOf } = await import('@/lib/server/persona')
    const now = new Date(2026, 11, 7)
    expect(personaOf({ gender: 'female', birth_year: 1990, birth_month: 12 }, now)).toEqual({ gender: 'female', age: 36 })
    expect(personaOf({ birth_year: 1990, birth_month: 6 }, now).age).toBe(36)
    expect(personaOf({ birth_year: 1990 }, now).age).toBe(36)
    expect(personaOf({ gender: 'x', birth_year: 2025 }, now)).toEqual({ gender: null, age: null })
    expect(personaOf(null)).toEqual({ gender: null, age: null })
  })
  it('feedback uses the gender when it is known', async () => {
    const { backTranslationPrompt } = await import('@/lib/server/prompts')
    const p = backTranslationPrompt({ language: 'es', interfaceLanguage: 'ru', level: 'B1', original: 'a', forward: 'b', attempt: 'c', gender: 'female' })
    expect(p).toContain('ты справилась')
    expect(p).not.toContain("You do not know the student's gender")
  })
})
