/** Light / dark theme: the `dark` class on <html>, remembered in localStorage
 *  (the inline script in app/layout.tsx applies it before the first paint). */

export function applyTheme(dark: boolean) {
  document.documentElement.classList.toggle('dark', dark)
  try { localStorage.setItem('theme', dark ? 'dark' : 'light') } catch { /* private mode */ }
}

export function isDarkNow() {
  return document.documentElement.classList.contains('dark')
}

/** For useSyncExternalStore: follows the class, whoever changes it */
export function subscribeTheme(onChange: () => void) {
  const observer = new MutationObserver(onChange)
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] })
  return () => observer.disconnect()
}
