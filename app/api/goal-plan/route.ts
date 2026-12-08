import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { GoalPlanEditBody, GoalPlanQuery, parseBody, parseQuery } from '@/lib/server/validation'
import { cleanSteps, getGoalPlan, savePlan, storedGoalPlan } from '@/lib/server/goal-plan'

/** The preparation plan for "My goal"; with build=1 a new one is built when the goal changed */
export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const parsed = parseQuery(request.nextUrl.searchParams, GoalPlanQuery)
    if (parsed.error) return parsed.error

    const { language, build } = parsed.data
    // Not built on every look: the goal autosaves while it is typed
    const plan = build ? await getGoalPlan(supabase, user.id, language) : await storedGoalPlan(supabase, user.id, language)
    return NextResponse.json({ plan: plan ? { steps: plan.steps.map(({ title, own }) => ({ title, own: !!own })), next: plan.next } : null, building: !!build })
  } catch (err) {
    console.error('Goal plan route error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}

/** The learner removed steps or added their own: kept steps keep their scene, own ones use the title */
export async function PATCH(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    const parsed = await parseBody(request, GoalPlanEditBody)
    if (parsed.error) return parsed.error

    const plan = await storedGoalPlan(supabase, user.id, parsed.data.language)
    if (!plan) return NextResponse.json({ error: 'No plan' }, { status: 409 })

    const byTitle = new Map(plan.steps.map((s) => [s.title, s]))
    const steps = cleanSteps(parsed.data.steps.map((s) => byTitle.get(s.title) ?? { title: s.title, scene: s.title, own: true }))
    // Keep pointing at the same next situation when it is still there
    const nextTitle = plan.steps[plan.next]?.title
    const next = Math.max(0, steps.findIndex((s) => s.title === nextTitle))
    await savePlan(user.id, { ...plan, steps, next })
    return NextResponse.json({ plan: { steps: steps.map(({ title, own }) => ({ title, own: !!own })), next } })
  } catch (err) {
    console.error('Goal plan route error:', err)
    return NextResponse.json({ error: 'Internal error' }, { status: 500 })
  }
}
