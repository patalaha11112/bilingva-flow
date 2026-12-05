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

/** Two speech bubbles: Latin A and Cyrillic Я — a talk in two languages */
function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 92 84" aria-hidden="true" className={className}>
      <path
        d="M8 8h44a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6H26l-12 10V48H8a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6z"
        className="fill-none stroke-foreground"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />
      <text x="27" y="37" textAnchor="middle" fontWeight="700" fontSize="24" className="fill-foreground">A</text>
      <path
        d="M40 26h44a6 6 0 0 1 6 6v28a6 6 0 0 1-6 6h-6v10L66 66H40a6 6 0 0 1-6-6V32a6 6 0 0 1 6-6z"
        className="fill-primary"
      />
      {/* Cyrillic Ya (U+042F): part of the drawing, not UI text */}
      <text x="64" y="57" textAnchor="middle" fontWeight="700" fontSize="24" className="fill-primary-foreground">{'\u042F'}</text>
    </svg>
  )
}

/** Become Bilingva: the bubbles, then a small italic "become" over the end of a bold "Bilingva" */
export function Logo({ size = 'md' }: { size?: 'md' | 'lg' }) {
  const lg = size === 'lg'
  return (
    <span className={cn('flex items-center', lg ? 'gap-3' : 'gap-2.5')}>
      <LogoMark className={lg ? 'h-12 w-auto' : 'h-10 w-auto'} />
      <span className="flex flex-col items-end leading-none">
        <span
          className={cn(
            'font-medium italic tracking-[0.04em] text-primary',
            lg ? '-mb-1.5 pr-4 text-[14px]' : '-mb-1 pr-3 text-[12px]',
          )}
        >
          become
        </span>
        <span className={cn('font-extrabold tracking-[-0.035em]', lg ? 'text-[34px]' : 'text-[27px]')}>
          <span className="text-primary">Bi</span>lingva
        </span>
      </span>
    </span>
  )
}
