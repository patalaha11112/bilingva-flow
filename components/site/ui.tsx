import Link from 'next/link'
import { cn } from '@/lib/utils'

// Small building blocks of the public site, in the app's warm style

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn('mx-auto w-full max-w-6xl px-5 sm:px-8', className)}>{children}</div>
}

export function ButtonLink({ href, variant = 'primary', size = 'md', className, children }: {
  href: string
  variant?: 'primary' | 'outline' | 'ghost'
  size?: 'md' | 'lg'
  className?: string
  children: React.ReactNode
}) {
  return (
    <Link
      href={href}
      className={cn(
        'inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        size === 'lg' ? 'h-13 px-7 text-base' : 'h-10 px-5 text-[15px]',
        variant === 'primary' && 'bg-primary text-primary-foreground shadow-sm hover:bg-primary/90',
        variant === 'outline' && 'border border-border bg-card text-foreground hover:bg-accent',
        variant === 'ghost' && 'text-foreground/80 hover:bg-accent hover:text-foreground',
        className
      )}
    >
      {children}
    </Link>
  )
}

export function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm font-semibold uppercase tracking-[0.12em] text-primary">{children}</p>
}

/** A long text with empty lines between paragraphs */
export function Paras({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cn('space-y-4', className)}>
      {text.split(/\n\s*\n/).map((p, i) => <p key={i}>{p.trim()}</p>)}
    </div>
  )
}

export function Logo() {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-base font-bold text-primary-foreground">B</span>
      <span className="text-[17px] font-bold tracking-tight">Bilingva Flow</span>
    </span>
  )
}
