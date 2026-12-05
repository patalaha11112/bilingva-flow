import { cn } from '@/lib/utils'

// The Become Bilingva logo, shared by the site and the app

/** Two speech bubbles: Latin A and Cyrillic Я — a talk in two languages */
export function LogoMark({ className }: { className?: string }) {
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
