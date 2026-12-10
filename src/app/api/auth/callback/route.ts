import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { type EmailOtpType } from '@supabase/supabase-js'
import { createClient } from '@/utils/supabase/server'

function getSafeNextPath(next: string | null): string | null {
  if (!next || !next.startsWith('/') || next.startsWith('//')) {
    return null
  }
  return next
}

export async function GET(request: Request) {
  const { searchParams, origin: rawOrigin } = new URL(request.url)
  const forwardedHost = request.headers.get('x-forwarded-host')
  const forwardedProto = request.headers.get('x-forwarded-proto') || 'https'

  // Resolve real public origin behind Lightsail/Nginx reverse proxy
  let origin = rawOrigin
  if (forwardedHost) {
    origin = `${forwardedProto}://${forwardedHost}`
  } else if (
    process.env.NODE_ENV === 'production' &&
    (rawOrigin.includes('localhost') || rawOrigin.includes('127.0.0.1'))
  ) {
    origin = process.env.NEXT_PUBLIC_SITE_URL || 'https://createforearn.com'
  }
  origin = origin.replace(/\/+$/, '')

  const code = searchParams.get('code')
  const token_hash = searchParams.get('token_hash')
  const type = searchParams.get('type') as EmailOtpType | null
  const next = getSafeNextPath(searchParams.get('next'))
  const error = searchParams.get('error')
  const error_code = searchParams.get('error_code')

  if (error || error_code) {
    if (next === '/reset-password' || error_code === 'otp_expired' || type === 'recovery') {
      return NextResponse.redirect(`${origin}/signup?error=otp_expired&tab=forgot`)
    }
    return NextResponse.redirect(
      `${origin}/signup?error=${encodeURIComponent(error_code || error || 'auth_callback_failed')}`
    )
  }

  const supabase = await createClient()

  if (code) {
    const { data: exchangeData, error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
    if (!exchangeError) {
      if (next === '/reset-password') {
        return NextResponse.redirect(`${origin}${next}`)
      }

      const authUser = exchangeData?.user
      const provider = authUser?.app_metadata?.provider
      const isOAuthFlow = Boolean(provider && provider !== 'email') || Boolean(next)

      if (isOAuthFlow && authUser) {
        const cookieStore = await cookies()
        const oauthRole = cookieStore.get('cfe_oauth_role')?.value
        const oauthRef = cookieStore.get('cfe_oauth_ref')?.value

        try {
          const { data: userProfile } = await supabase
            .from('users')
            .select('id, role, status, full_name, referred_by')
            .eq('id', authUser.id)
            .maybeSingle()

          const oauthFullName =
            authUser.user_metadata?.full_name ||
            authUser.user_metadata?.name ||
            authUser.email?.split('@')[0] ||
            null

          const createdAtMs = authUser.created_at ? new Date(authUser.created_at).getTime() : 0
          const isNewlyCreated = createdAtMs > 0 && Date.now() - createdAtMs < 5 * 60 * 1000

          if (userProfile) {
            const updates: Record<string, string> = {}

            if (!userProfile.full_name && oauthFullName) {
              updates.full_name = oauthFullName
            }

            if (
              oauthRole === 'client' &&
              isNewlyCreated &&
              userProfile.role === 'worker' &&
              userProfile.status === 'pending_details'
            ) {
              updates.role = 'client'
              updates.status = 'pending_approval'
            }

            if (Object.keys(updates).length > 0) {
              await supabase.from('users').update(updates).eq('id', authUser.id)
            }
          }

          if (oauthRef && isNewlyCreated && !userProfile?.referred_by) {
            await supabase.rpc('create_referral_link', {
              p_user_id: authUser.id,
              p_referral_code: oauthRef,
            })
          }
        } catch (err) {
          console.error('[AUTH CALLBACK] OAuth profile sync failed:', err)
        }

        const redirectTarget = next || '/dashboard'
        const response = NextResponse.redirect(`${origin}${redirectTarget}`)
        response.cookies.delete('cfe_oauth_role')
        response.cookies.delete('cfe_oauth_ref')
        return response
      }

      // Email signup confirmation: sign out so the user logs in explicitly
      await supabase.auth.signOut()
      return NextResponse.redirect(`${origin}/signup?confirmed=true`)
    } else {
      if (next === '/reset-password') {
        return NextResponse.redirect(`${origin}/signup?error=otp_expired&tab=forgot`)
      } else if (next) {
        return NextResponse.redirect(`${origin}/signup?error=auth_callback_failed`)
      } else {
        // Cross-device confirmation: the email was verified on the auth server, redirect to login
        return NextResponse.redirect(`${origin}/signup?confirmed=true`)
      }
    }
  }

  if (token_hash && type) {
    const { error: verifyError } = await supabase.auth.verifyOtp({
      type,
      token_hash,
    })
    if (!verifyError) {
      if (type === 'recovery' || next === '/reset-password') {
        return NextResponse.redirect(`${origin}/reset-password`)
      }
      await supabase.auth.signOut()
      return NextResponse.redirect(`${origin}/signup?confirmed=true`)
    } else {
      if (type === 'recovery' || next === '/reset-password') {
        return NextResponse.redirect(`${origin}/signup?error=otp_expired&tab=forgot`)
      } else {
        return NextResponse.redirect(`${origin}/signup?confirmed=true`)
      }
    }
  }

  if (next === '/reset-password') {
    return NextResponse.redirect(`${origin}/signup?error=otp_expired&tab=forgot`)
  }

  // If email confirmation reached here without explicit error, redirect to login
  return NextResponse.redirect(`${origin}/signup?confirmed=true`)
}
