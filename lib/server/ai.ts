import { GoogleGenAI, ThinkingLevel } from '@google/genai'

// ============================================
// Gemini access for all AI tasks.
//
// Each task has a primary model and a fallback, used when the primary is
// overloaded (503), out of quota (429) or too slow. The primary can be
// overridden with env vars (e.g. in Vercel) to try another model without a
// code change.
//
// Chosen 2026-11-23 by running the real sentence prompt on every model the
// API key can use: gemini-4-hydrogen gave correct Cyrillic pronunciation,
// relevant tips and accurate grammar notes; gemini-2.5-flash-lite is faster but
// makes stress and transcription mistakes. gemini-4-argon/carbon/neon are not
// available on the current (free) tier.
// ============================================

// Tried in order when the primary fails. On the free tier every model has its
// own daily limit (20 requests on 2026-12-01), so a chain of models multiplies
// what the app can do in a day. Better models first.
const FALLBACK_MODELS = ['gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite']

export const AI_MODELS = {
  sentences: process.env.GEMINI_MODEL_SENTENCES || 'gemini-4-hydrogen',
  essay: process.env.GEMINI_MODEL_ESSAY || 'gemini-4-hydrogen',
  backTranslation: process.env.GEMINI_MODEL_BACK_TRANSLATION || 'gemini-4-hydrogen',
  // Once per set; flash-lite mistranslated words here, so the better model is worth it
  essayTopic: process.env.GEMINI_MODEL_ESSAY_TOPIC || 'gemini-4-hydrogen',
  weeklyReport: process.env.GEMINI_MODEL_WEEKLY_REPORT || 'gemini-4-hydrogen',
  // Level test: the sentence bank is built once per language pair, then each test is graded
  placementItems: process.env.GEMINI_MODEL_PLACEMENT_ITEMS || 'gemini-4-hydrogen',
  placement: process.env.GEMINI_MODEL_PLACEMENT || 'gemini-4-hydrogen',
  // Step 1 of the bidirectional translation: a simple yes/no on the meaning, so it
  // does not spend the main model's daily requests
  forwardCheck: process.env.GEMINI_MODEL_FORWARD_CHECK || 'gemini-2.5-flash',
  // Once per goal: the real situations on the way to it, in order
  goalPlan: process.env.GEMINI_MODEL_GOAL_PLAN || 'gemini-4-hydrogen',
} as const

const TIMEOUT_MS = 60_000

let client: GoogleGenAI | null = null
// JSON mode (responseJsonSchema) is only available on v1beta
const ai = () => (client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY!, apiVersion: 'v1beta' }))

async function callModel(model: string, prompt: string, schema: object): Promise<string> {
  const res = await ai().models.generateContent({
    model,
    contents: prompt,
    config: {
      // httpOptions.timeout is not enforced by the SDK; an abort signal is
      abortSignal: AbortSignal.timeout(TIMEOUT_MS),
      responseMimeType: 'application/json',
      responseJsonSchema: schema,
      // Short structured tasks: deep reasoning only adds latency and cost.
      // Gemini 2.x models don't accept thinkingLevel.
      ...(model.startsWith('gemini-2.') ? {} : { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } }),
    },
  })
  return res.text ?? ''
}

const message = (err: unknown) => String(err instanceof Error ? err.message : err)
const isOverloaded = (err: unknown) => /\b(503|429)\b|UNAVAILABLE|RESOURCE_EXHAUSTED/.test(message(err))
/** The model's daily limit is used up: retrying it is pointless until tomorrow */
const isOutForToday = (err: unknown) => /PerDay|per day/i.test(message(err))

/** Runs a prompt and returns the JSON response, shaped by `schema`; falls back to other models on failure */
export async function generateJson<T>(
  model: string,
  prompt: string,
  schema: object,
  /**
   * true: the whole fallback chain; false: fail instead of using other models;
   * a list: only these models (for tasks where quality matters more than speed)
   */
  { fallback = true }: { fallback?: boolean | string[] } = {}
): Promise<T> {
  const run = async (m: string) => JSON.parse(await callModel(m, prompt, schema)) as T
  let err: unknown
  try {
    return await run(model)
  } catch (e) {
    err = e
  }
  // Overload spikes are usually brief: one retry of the primary before falling back
  if (isOverloaded(err) && !isOutForToday(err)) {
    await new Promise((r) => setTimeout(r, 2_000))
    try {
      return await run(model)
    } catch (e) {
      err = e
    }
  }
  if (!fallback) {
    await reportAiFailure(err, [model])
    throw err
  }
  const chain = Array.isArray(fallback) ? fallback : FALLBACK_MODELS
  const tried = [model]
  for (const next of chain.filter((m) => m !== model)) {
    console.error(`[ai] ${model} failed, trying ${next}:`, message(err).slice(0, 300))
    tried.push(next)
    try {
      return await run(next)
    } catch (e) {
      err = e
    }
  }
  await reportAiFailure(err, tried)
  throw err
}

/** Every model failed: the learner sees an error, so the admin panel gets it too */
async function reportAiFailure(err: unknown, tried: string[]) {
  const { logError } = await import('@/lib/server/errors')
  await logError({
    source: 'ai',
    kind: isOutForToday(err) ? 'ai_quota' : 'ai_failed',
    message: message(err).slice(0, 500),
    context: { models: tried },
  })
}
