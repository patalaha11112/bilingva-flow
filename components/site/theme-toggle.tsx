'use client'

import { useSyncExternalStore } from 'react'
import { Moon, Sun } from 'lucide-react'
import { cn } from '@/lib/utils'
import { applyTheme, isDarkNow, subscribeTheme } from '@/lib/theme'

/** Light / Dark switch for the site footer (same setting as in the app) */
export function ThemeToggle({ label, light, dark }: { label: string; light: string; dark: string }) {
  const isDark = useSyncExternalStore(subscribeTheme, isDarkNow, () => false)
  const options = [
    { value: false, text: light, Icon: Sun },
    { value: true, text: dark, Icon: Moon },
  ]
  return (
    <div role="group" aria-label={label} className="inline-flex rounded-full border border-border bg-background p-1">
      {options.map(({ value, text, Icon }) => (
        <button
          key={text}
          type="button"
          aria-pressed={isDark === value}
          onClick={() => applyTheme(value)}
          className={cn(
            'flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm transition-colors',
            isDark === value ? 'bg-secondary font-semibold text-foreground' : 'text-muted-foreground hover:text-foreground',
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
          {text}
        </button>
      ))}
    </div>
  )
}
