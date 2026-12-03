import { reportClientError, watchApiErrors } from '@/lib/report-error'

// Runs in every browser before the app starts: errors a person runs into go
// to the admin panel's error log

window.addEventListener('error', (event) => {
  reportClientError('js', event.error ?? event.message, { file: event.filename ? event.filename.slice(0, 200) : null, line: event.lineno ?? null })
})

window.addEventListener('unhandledrejection', (event) => {
  reportClientError('promise', event.reason)
})

watchApiErrors()
