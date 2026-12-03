'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useT } from '@/hooks/use-t'
import { useAdminStats } from '@/hooks/use-admin-stats'
import { INTERFACE_LANG_CODES, INTERFACE_LANGUAGES, LEARNING_LANG_CODES, getLearningLanguage } from '@/lib/languages'
import { LEVELS } from '@/core/constants'
import { Button } from '@/components/ui/button'
import { AdminTitle } from '@/components/admin/shell'
import { CampaignPopup } from '@/components/campaign-popup'
import type { Audience } from '@/lib/campaign-audience'
import type { Campaign, CtaKind, Frequency } from '@/types/campaign'

type Draft = Omit<Campaign, 'id'>

const toLocalInput = (iso: string | null) => {
  if (!iso) return ''
  const d = new Date(iso)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)
}
const fromLocalInput = (v: string) => (v ? new Date(v).toISOString() : null)

const EMPTY: Draft = {
  name: '', heading: '', body: '', cta_kind: 'link', cta_label: '', cta_url: '',
  audience: { mode: 'all' }, frequency: 'once', every_days: 2, max_shows: 3, priority: 0,
  starts_at: new Date().toISOString(), ends_at: null, active: false,
}

/** Create or edit a promotion: what the learner sees, who gets it, when; with a live audience count and a preview */
export function CampaignEditor({ campaign }: { campaign?: Campaign }) {
  const { t } = useT()
  const router = useRouter()
  const stats = useAdminStats()
  const ui = t.admin.camp
  const [d, setD] = useState<Draft>(campaign ?? EMPTY)
  const [reach, setReach] = useState<{ count: number; sample: string[] } | null>(null)
  const [state, setState] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle')
  const [userQuery, setUserQuery] = useState('')

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => { setD((cur) => ({ ...cur, [k]: v })); setState('idle') }
  const setA = (patch: Partial<Audience>) => set('audience', { ...d.audience, ...patch })
  const audienceKey = JSON.stringify(d.audience)

  // How many learners this reaches, as the filters change
  useEffect(() => {
    const id = setTimeout(() => {
      fetch('/api/admin/campaigns/preview', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ audience: JSON.parse(audienceKey) }),
      }).then(async (res) => setReach(res.ok ? await res.json() : null)).catch(() => setReach(null))
    }, 400)
    return () => clearTimeout(id)
  }, [audienceKey])

  const sources = stats && stats !== 'error' ? stats.sources.map((s) => s.source) : []
  const foundUsers = useMemo(() => {
    const users = stats && stats !== 'error' ? stats.users : []
    return users.filter((u) => u.email.toLowerCase().includes(userQuery.trim().toLowerCase())).slice(0, 30)
  }, [stats, userQuery])

  const applyTemplate = (key: keyof typeof ui.tpl) => {
    const tpl = ui.tpl[key]
    setD((cur) => ({
      ...cur, name: tpl.name, heading: tpl.heading, body: tpl.body, cta_label: tpl.cta,
      cta_kind: key === 'invite' ? 'invite' : 'link',
      cta_url: key === 'comeback' ? '/sentences?train=1' : '',
      ...(key === 'comeback' ? { audience: { mode: 'filter', inactiveForDays: 3 }, frequency: 'every_n' as Frequency, every_days: 3 } : {}),
      ...(key === 'subscribe' ? { frequency: 'every_n' as Frequency, every_days: 2, max_shows: 5 } : {}),
    }))
  }

  const save = async () => {
    setState('saving')
    const body = JSON.stringify({ ...d, cta_url: d.cta_kind === 'link' ? d.cta_url : '' })
    const res = await fetch(campaign ? `/api/admin/campaigns/${campaign.id}` : '/api/admin/campaigns', {
      method: campaign ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body,
    }).catch(() => null)
    if (!res?.ok) return setState('failed')
    setState('saved')
    if (!campaign) router.push('/admin/campaigns')
  }

  const remove = async () => {
    if (!campaign || !confirm(ui.deleteConfirm)) return
    await fetch(`/api/admin/campaigns/${campaign.id}`, { method: 'DELETE' }).catch(() => {})
    router.push('/admin/campaigns')
  }

  const a = d.audience
  const toggle = (list: string[] | undefined, v: string) => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v])

  return (
    <>
      <Link href="/admin/campaigns" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ChevronLeft className="h-4 w-4" /> {ui.back}
      </Link>
      <AdminTitle>{campaign ? d.name || ui.title : ui.new}</AdminTitle>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-6">
        <div className="space-y-4">
          {!campaign && (
            <Section title={ui.templates}>
              <div className="flex flex-wrap gap-2">
                {(Object.keys(ui.tpl) as (keyof typeof ui.tpl)[]).map((k) => (
                  <Button key={k} variant="outline" size="sm" onClick={() => applyTemplate(k)}>{ui.tpl[k].name}</Button>
                ))}
              </div>
            </Section>
          )}

          <Section title={ui.content}>
            <Field label={ui.name}><Input value={d.name} onChange={(v) => set('name', v)} max={120} /></Field>
            <Field label={ui.heading}><Input value={d.heading} onChange={(v) => set('heading', v)} max={120} /></Field>
            <Field label={ui.body}>
              <textarea value={d.body} onChange={(e) => set('body', e.target.value)} maxLength={600} rows={3}
                className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary" />
            </Field>
            <Field label={ui.button}>
              <Chips options={(['link', 'invite', 'none'] as CtaKind[]).map((k) => [k, ui.ctaKind[k]])} value={[d.cta_kind]} onToggle={(k) => set('cta_kind', k as CtaKind)} />
            </Field>
            {d.cta_kind !== 'none' && <Field label={ui.ctaLabel}><Input value={d.cta_label} onChange={(v) => set('cta_label', v)} max={40} /></Field>}
            {d.cta_kind === 'link' && <Field label={ui.ctaUrl} hint={ui.ctaUrlHint}><Input value={d.cta_url} onChange={(v) => set('cta_url', v)} max={500} placeholder="/essay" /></Field>}
            {d.cta_kind === 'invite' && <p className="text-xs leading-relaxed text-muted-foreground">{ui.inviteHint}</p>}
          </Section>

          <Section title={ui.audience}>
            <Chips options={(['all', 'filter', 'users'] as const).map((m) => [m, ui.mode[m]])} value={[a.mode]} onToggle={(m) => setA({ mode: m as Audience['mode'] })} />
            {a.mode === 'filter' && (
              <div className="space-y-3">
                <Field label={ui.interfaceLang} hint={ui.langHint}>
                  <Chips options={INTERFACE_LANG_CODES.map((c) => [c, `${INTERFACE_LANGUAGES[c].flag} ${INTERFACE_LANGUAGES[c].nativeName}`])} value={a.interfaceLangs ?? []} onToggle={(c) => setA({ interfaceLangs: toggle(a.interfaceLangs, c) })} />
                </Field>
                <Field label={ui.learningLang}>
                  <Chips options={LEARNING_LANG_CODES.map((c) => [c, `${getLearningLanguage(c).flag} ${c}`])} value={a.learningLangs ?? []} onToggle={(c) => setA({ learningLangs: toggle(a.learningLangs, c) })} />
                </Field>
                <Field label={ui.level}>
                  <Chips options={LEVELS.map((l) => [l, l])} value={a.levels ?? []} onToggle={(l) => setA({ levels: toggle(a.levels, l) as Audience['levels'] })} />
                </Field>
                {sources.length > 0 && (
                  <Field label={ui.source}>
                    <Chips options={sources.map((s) => [s, s === '—' ? t.admin.sourceUnknown : s === 'direct' ? t.admin.sourceDirect : s])} value={a.sources ?? []} onToggle={(s) => setA({ sources: toggle(a.sources, s) })} />
                  </Field>
                )}
                <div className="grid gap-3 sm:grid-cols-2">
                  <NumField label={ui.activeWithin} value={a.activeWithinDays} onChange={(v) => setA({ activeWithinDays: v })} />
                  <NumField label={ui.inactiveFor} value={a.inactiveForDays} onChange={(v) => setA({ inactiveForDays: v })} />
                  <NumField label={ui.registeredWithin} value={a.registeredWithinDays} onChange={(v) => setA({ registeredWithinDays: v })} />
                  <NumField label={ui.registeredBefore} value={a.registeredBeforeDays} onChange={(v) => setA({ registeredBeforeDays: v })} />
                  <NumField label={ui.minActive} value={a.minActiveDays} onChange={(v) => setA({ minActiveDays: v })} />
                </div>
              </div>
            )}
            {a.mode === 'users' && (
              <div className="space-y-2">
                <Input value={userQuery} onChange={setUserQuery} placeholder={ui.searchUsers} />
                <div className="max-h-56 space-y-0.5 overflow-y-auto rounded-xl border border-border p-1.5">
                  {foundUsers.map((u) => (
                    <label key={u.id} className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-accent">
                      <input type="checkbox" checked={!!a.userIds?.includes(u.id)} onChange={() => setA({ userIds: toggle(a.userIds, u.id) })} />
                      <span className="truncate">{u.email}</span>
                      {u.isAdmin && <span className="text-[11px] font-semibold text-primary">{t.admin.user.admin}</span>}
                    </label>
                  ))}
                </div>
              </div>
            )}
            <p className="text-xs text-muted-foreground">{ui.adminsNote}</p>
            {reach && (
              <div className="rounded-xl bg-primary/[0.06] px-3 py-2.5">
                <p className="text-sm font-semibold">{ui.match(reach.count)}</p>
                {reach.sample.length > 0 && <p className="truncate text-xs text-muted-foreground">{reach.sample.join(', ')}</p>}
              </div>
            )}
          </Section>

          <Section title={ui.schedule}>
            <Chips options={(['once', 'every_n', 'daily'] as Frequency[]).map((f) => [f, ui.frequency[f]])} value={[d.frequency]} onToggle={(f) => set('frequency', f as Frequency)} />
            <div className="grid gap-3 sm:grid-cols-2">
              {d.frequency === 'every_n' && <NumField label={ui.everyDays} value={d.every_days} min={1} onChange={(v) => set('every_days', v ?? 2)} />}
              {d.frequency !== 'once' && <NumField label={ui.maxShows} value={d.max_shows} min={1} onChange={(v) => set('max_shows', v ?? 3)} />}
              <Field label={ui.starts}>
                <input type="datetime-local" value={toLocalInput(d.starts_at)} onChange={(e) => set('starts_at', fromLocalInput(e.target.value) ?? new Date().toISOString())}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" />
              </Field>
              <Field label={ui.ends}>
                <input type="datetime-local" value={toLocalInput(d.ends_at)} onChange={(e) => set('ends_at', fromLocalInput(e.target.value))}
                  className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm" />
              </Field>
              <NumField label={ui.priority} value={d.priority} min={-100} onChange={(v) => set('priority', v ?? 0)} hint={ui.priorityHint} />
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{ui.rules}</p>
          </Section>

          <div className="flex flex-wrap items-center gap-3">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={d.active} onChange={(e) => set('active', e.target.checked)} className="h-4 w-4" />
              {ui.active}
            </label>
            <Button onClick={save} disabled={state === 'saving' || !d.name.trim() || !d.heading.trim()}>{ui.save}</Button>
            {state === 'saved' && <span className="text-sm text-green-700 dark:text-green-400">{ui.saved}</span>}
            {state === 'failed' && <span className="text-sm text-red-600 dark:text-red-400">{ui.saveFailed}</span>}
            {campaign && <Button variant="ghost" className="ml-auto text-red-600" onClick={remove}>{ui.delete}</Button>}
          </div>
        </div>

        <div className="lg:sticky lg:top-8 lg:self-start">
          <p className="mb-2 px-1 text-sm font-semibold">{ui.preview}</p>
          <div className="rounded-3xl bg-black/30 p-3">
            <CampaignPopup preview={{ id: 'preview', heading: d.heading || ui.heading, body: d.body, cta_kind: d.cta_kind, cta_label: d.cta_label, cta_url: d.cta_url }} />
          </div>
        </div>
      </div>
    </>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-2xl border border-border bg-card p-5">
      <h2 className="text-[17px] font-semibold">{title}</h2>
      {children}
    </section>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <p className="text-[13px] font-medium">{label}</p>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  )
}

function Input({ value, onChange, max, placeholder }: { value: string; onChange: (v: string) => void; max?: number; placeholder?: string }) {
  return (
    <input value={value} onChange={(e) => onChange(e.target.value)} maxLength={max} placeholder={placeholder}
      className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary" />
  )
}

/** A number of days; empty means "no condition" */
function NumField({ label, value, onChange, min = 0, hint }: { label: string; value: number | null | undefined; onChange: (v: number | null) => void; min?: number; hint?: string }) {
  return (
    <Field label={label} hint={hint}>
      <input type="number" min={min} max={3650} value={value ?? ''} placeholder="—"
        onChange={(e) => onChange(e.target.value === '' ? null : Math.max(min, Math.round(Number(e.target.value))))}
        className="h-10 w-full rounded-xl border border-border bg-background px-3 text-sm outline-none focus:border-primary" />
    </Field>
  )
}

function Chips({ options, value, onToggle }: { options: (readonly [string, string])[] | [string, string][]; value: string[]; onToggle: (v: string) => void }) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([v, label]) => (
        <button key={v} type="button" onClick={() => onToggle(v)} aria-pressed={value.includes(v)}
          className={cn('rounded-full border px-3 py-1 text-sm transition-colors',
            value.includes(v) ? 'border-primary bg-primary/10 font-medium text-primary' : 'border-border text-foreground/80 hover:bg-accent')}>
          {label}
        </button>
      ))}
    </div>
  )
}
