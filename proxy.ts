import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { isSitePath } from '@/lib/site/config'

/** Public, no session needed: the website (/en/…), its open API and the files for search engines */
function isPublic(pathname: string) {
  return isSitePath(pathname) || pathname.startsWith('/api/public/') || pathname === '/api/errors' || pathname === '/robots.txt' || pathname === '/sitemap.xml'
}

/** A path with non-Latin letters (e.g. "/фвьшт": "admin" typed with a Russian
 *  keyboard). None of our pages has one, and Next crashes with a 500 putting it
 *  into a cache-tag header, so it gets the normal 404 page instead */
function hasNonAscii(pathname: string) {
  try { return /[^\x00-\x7f]/.test(decodeURIComponent(pathname)) } catch { return true }
}

export async function proxy(request: NextRequest) {
  if (hasNonAscii(request.nextUrl.pathname)) {
    return NextResponse.rewrite(new URL('/404', request.url), { status: 404 })
  }

  // The site is the same for everyone and built ahead of time: skip the auth round trip
  if (isPublic(request.nextUrl.pathname)) return NextResponse.next()

  let supabaseResponse = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          )
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  const { data: { user } } = await supabase.auth.getUser()

  if (
    !user &&
    !request.nextUrl.pathname.startsWith('/login') &&
    !request.nextUrl.pathname.startsWith('/register') &&
    !request.nextUrl.pathname.startsWith('/auth')
  ) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    return NextResponse.redirect(url)
  }

  return supabaseResponse
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}