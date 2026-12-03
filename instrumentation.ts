import type { Instrumentation } from 'next'

/** Every server error (a page or an API route crashing) goes to the admin panel's error log */
export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return
  const err = error as Error & { digest?: string }
  // Redirects and 404s travel as errors inside Next; they are not failures
  if (/NEXT_REDIRECT|NEXT_NOT_FOUND|NEXT_HTTP_ERROR/.test(`${err.digest ?? ''} ${err.message}`)) return
  const { logError } = await import('@/lib/server/errors')
  await logError({
    source: 'server',
    kind: context.routeType,
    message: err.message || 'Server error',
    stack: err.stack ?? null,
    path: request.path,
    userAgent: (request.headers['user-agent'] as string | undefined) ?? null,
    context: { method: request.method, route: context.routePath, digest: err.digest ?? null },
  })
}
