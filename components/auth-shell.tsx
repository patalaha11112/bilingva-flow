import type { ReactNode } from 'react'

/** The app's mark: before sign-in it stands in for a header */
export function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-[10px] bg-primary text-lg font-bold text-primary-foreground" aria-hidden="true">B</span>
      <span className="text-[17px] font-bold tracking-tight">Bilingva Flow</span>
    </div>
  )
}

/** Sign-in and sign-up: the mark, a title, then the form */
export function AuthShell({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <div className="mx-auto flex min-h-[100dvh] w-full max-w-sm flex-col px-5 pt-10 pb-8">
      <Brand />
      <div className="mt-10 space-y-1.5">
        <h1 className="text-[30px] font-bold leading-tight tracking-tight">{title}</h1>
        {subtitle && <p className="text-base text-muted-foreground">{subtitle}</p>}
      </div>
      <div className="mt-7 flex-1 space-y-5">{children}</div>
    </div>
  )
}

/** A labelled field, big enough for a thumb */
export function Field({ id, label, ...input }: { id: string; label: string } & React.ComponentProps<'input'>) {
  return (
    <label htmlFor={id} className="block space-y-1.5">
      <span className="block text-sm font-semibold">{label}</span>
      <input
        id={id}
        className="h-12 w-full rounded-xl border border-border bg-card px-3.5 text-base outline-none transition-shadow placeholder:text-muted-foreground/60 focus:border-primary focus:ring-2 focus:ring-primary/25"
        {...input}
      />
    </label>
  )
}
