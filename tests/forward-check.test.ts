import { describe, expect, it } from 'vitest'
import { closeToReference } from '@/lib/server/forward-check'
import { forwardCheckPrompt } from '@/lib/server/prompts'

const ref = 'Вчера во второй половине дня я пришла к другу домой, чтобы помочь ему с покупками.'

describe('step 1 meaning check', () => {
  it('a translation close to the reference skips the AI', () => {
    expect(closeToReference(ref, ref)).toBe(true)
    expect(closeToReference(ref, 'вчера во второй половине дня я пришла к другу домой чтобы помочь ему с покупками')).toBe(true)
  })
  it('a different wording goes to the AI', () => {
    expect(closeToReference(ref, 'Вчера днём я зашла к другу, помочь с неотложными покупками.')).toBe(false)
    expect(closeToReference(ref, '')).toBe(false)
  })
  it('the prompt asks for the place without the answer', () => {
    const p = forwardCheckPrompt({ language: 'es', interfaceLanguage: 'ru', sentence: 'a', reference: 'b', attempt: 'c' })
    expect(p).toContain('WITHOUT giving the correct translation')
    expect(p).toContain('When unsure, answer "ok"')
  })
})
