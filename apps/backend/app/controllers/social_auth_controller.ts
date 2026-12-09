import crypto from 'node:crypto'
import type { HttpContext } from '@adonisjs/core/http'
import User from '#models/user'
import env from '#start/env'
import logger from '@adonisjs/core/services/logger'

const MOBILE_REDIRECT_COOKIE = 'oauth_mobile_redirect'
const ALLOWED_MOBILE_SCHEMES = ['ficana://', 'exp://', 'exps://']

interface AppleJwk {
  kty: string
  kid: string
  use: string
  alg: string
  n: string
  e: string
}

interface AppleTokenPayload {
  iss: string
  aud: string
  exp: number
  iat: number
  sub: string
  email?: string
  email_verified?: string | boolean
}

let cachedAppleKeys: { keys: AppleJwk[]; fetchedAt: number } | null = null

async function getApplePublicKeys(): Promise<AppleJwk[]> {
  const now = Date.now()
  if (cachedAppleKeys && now - cachedAppleKeys.fetchedAt < 6 * 60 * 60 * 1000) {
    return cachedAppleKeys.keys
  }
  const res = await fetch('https://appleid.apple.com/auth/keys')
  if (!res.ok) {
    throw new Error(`Impossible de récupérer les clés Apple (${res.status})`)
  }
  const data = (await res.json()) as { keys?: AppleJwk[] }
  const keys = data.keys ?? []
  cachedAppleKeys = { keys, fetchedAt: now }
  return keys
}

function decodeBase64UrlJson<T>(segment: string): T {
  const json = Buffer.from(segment, 'base64url').toString('utf8')
  return JSON.parse(json) as T
}

async function verifyAppleIdentityToken(identityToken: string): Promise<AppleTokenPayload> {
  const parts = identityToken.split('.')
  if (parts.length !== 3) {
    throw new Error('Jeton Apple invalide')
  }

  const [headerB64, payloadB64, signatureB64] = parts
  const header = decodeBase64UrlJson<{ kid?: string; alg?: string }>(headerB64)
  const payload = decodeBase64UrlJson<AppleTokenPayload>(payloadB64)

  if (!header.kid) {
    throw new Error('En-tête du jeton Apple incomplet')
  }

  let keys = await getApplePublicKeys()
  let jwk = keys.find((k) => k.kid === header.kid)
  if (!jwk) {
    // Force refresh once in case Apple rotated keys
    cachedAppleKeys = null
    keys = await getApplePublicKeys()
    jwk = keys.find((k) => k.kid === header.kid)
  }
  if (!jwk) {
    throw new Error('Clé de signature Apple introuvable')
  }

  const publicKey = crypto.createPublicKey({
    key: jwk as unknown as crypto.JsonWebKey,
    format: 'jwk',
  })

  const signatureValid = crypto.verify(
    'RSA-SHA256',
    Buffer.from(`${headerB64}.${payloadB64}`),
    publicKey,
    Buffer.from(signatureB64, 'base64url')
  )

  if (!signatureValid) {
    throw new Error('Signature du jeton Apple invalide')
  }

  if (payload.iss !== 'https://appleid.apple.com') {
    throw new Error('Émetteur Apple invalide')
  }

  const nowSec = Math.floor(Date.now() / 1000)
  if (!payload.exp || payload.exp < nowSec) {
    throw new Error('Jeton Apple expiré')
  }

  const allowedAudiences = [
    env.get('APPLE_CLIENT_ID', 'com.ficabot.mobile'),
    'com.ficabot.mobile',
    'host.exp.Exponent',
  ].filter(Boolean)

  if (!allowedAudiences.includes(payload.aud)) {
    throw new Error(`Audience Apple non autorisée (${payload.aud})`)
  }

  if (!payload.sub) {
    throw new Error('Identifiant utilisateur Apple manquant')
  }

  return payload
}

function isAllowedMobileRedirect(url: string | undefined): url is string {
  if (!url) return false
  return ALLOWED_MOBILE_SCHEMES.some((scheme) => url.startsWith(scheme))
}

export default class SocialAuthController {
  /**
   * Redirect user to Google OAuth
   * GET /auth/google
   * Supports ?platform=mobile&redirect=ficana://auth/callback
   */
  async redirectToGoogle({ ally, request, response }: HttpContext) {
    try {
      const platform = request.input('platform')
      const redirect = request.input('redirect')

      if (platform === 'mobile' && isAllowedMobileRedirect(redirect)) {
        response.cookie(MOBILE_REDIRECT_COOKIE, redirect, {
          httpOnly: true,
          sameSite: 'lax',
          maxAge: '10m',
        })
      } else {
        response.clearCookie(MOBILE_REDIRECT_COOKIE)
      }

      return ally.use('google').redirect()
    } catch (error: any) {
      logger.error({ err: error }, '[GoogleAuth] Redirect error')
      return response.internalServerError({ success: false, message: error.message })
    }
  }

  /**
   * Handle Google OAuth callback
   * GET /auth/google/callback
   */
  async handleGoogleCallback({ ally, request, response }: HttpContext) {
    const google = ally.use('google')
    const frontendUrl = env.get('FRONTEND_URL', 'http://localhost:3000')
    const rawMobileRedirect = request.cookie(MOBILE_REDIRECT_COOKIE) as string | undefined
    const mobileRedirect = isAllowedMobileRedirect(rawMobileRedirect) ? rawMobileRedirect : null

    if (mobileRedirect) {
      response.clearCookie(MOBILE_REDIRECT_COOKIE)
    }

    const redirectError = (code: string) => {
      if (mobileRedirect) {
        const sep = mobileRedirect.includes('?') ? '&' : '?'
        return response.redirect(`${mobileRedirect}${sep}error=${encodeURIComponent(code)}`)
      }
      return response.redirect(`${frontendUrl}/login?error=${encodeURIComponent(code)}`)
    }

    if (google.accessDenied()) {
      return redirectError('access_denied')
    }

    if (google.stateMisMatch()) {
      return redirectError('state_mismatch')
    }

    if (google.hasError()) {
      return redirectError('oauth_error')
    }

    try {
      const googleUser = await google.user()

      if (!googleUser.email) {
        return redirectError('no_email')
      }

      // Find existing user by google_id or email
      let user = await User.query()
        .where('googleId', googleUser.id)
        .orWhere('email', googleUser.email)
        .first()

      if (user) {
        if (!user.googleId) user.googleId = googleUser.id
        if (!user.avatarUrl && googleUser.avatarUrl) user.avatarUrl = googleUser.avatarUrl
        if (!user.emailVerified) {
          user.emailVerified = true
        }
        await user.save()
      } else {
        user = await User.create({
          email: googleUser.email,
          googleId: googleUser.id,
          firstName: googleUser.name?.split(' ')[0] || null,
          lastName: googleUser.name?.split(' ').slice(1).join(' ') || null,
          avatarUrl: googleUser.avatarUrl || null,
          emailVerified: true,
          language: 'fr',
        })
      }

      const token = await User.accessTokens.create(user)
      const tokenValue = token.value!.release()

      logger.info(`[GoogleAuth] User ${user.email} authenticated via Google (${mobileRedirect ? 'mobile' : 'web'})`)

      if (mobileRedirect) {
        const sep = mobileRedirect.includes('?') ? '&' : '?'
        return response.redirect(
          `${mobileRedirect}${sep}token=${encodeURIComponent(tokenValue)}&userId=${user.id}`
        )
      }

      return response.redirect(
        `${frontendUrl}/auth/callback?token=${tokenValue}&userId=${user.id}`
      )
    } catch (error) {
      logger.error({ err: error }, '[GoogleAuth] Callback error')
      return redirectError('server_error')
    }
  }

  /**
   * Native Sign in with Apple (iOS / mobile)
   * POST /auth/apple/mobile
   */
  async handleAppleMobile({ request, response }: HttpContext) {
    const identityToken = request.input('identityToken') as string | undefined
    const firstName = (request.input('firstName') as string | undefined)?.trim() || null
    const lastName = (request.input('lastName') as string | undefined)?.trim() || null
    const fallbackEmail = (request.input('email') as string | undefined)?.trim().toLowerCase() || null

    if (!identityToken) {
      return response.badRequest({ success: false, message: 'Jeton Apple requis' })
    }

    try {
      const payload = await verifyAppleIdentityToken(identityToken)
      const appleId = payload.sub
      const email = (payload.email || fallbackEmail)?.toLowerCase() || null

      let user = await User.query().where('appleId', appleId).first()

      if (!user && email) {
        user = await User.query().where('email', email).first()
      }

      if (user) {
        if (!user.appleId) user.appleId = appleId
        if (!user.firstName && firstName) user.firstName = firstName
        if (!user.lastName && lastName) user.lastName = lastName
        if (!user.emailVerified) user.emailVerified = true
        await user.save()
      } else {
        if (!email) {
          return response.badRequest({
            success: false,
            message: 'Adresse e-mail non fournie par Apple. Réessayez en partageant votre e-mail.',
          })
        }

        user = await User.create({
          email,
          appleId,
          firstName,
          lastName,
          emailVerified: true,
          language: 'fr',
        })
      }

      const token = await User.accessTokens.create(user)
      const tokenValue = token.value!.release()

      logger.info(`[AppleAuth] User ${user.email} authenticated via Apple`)

      return response.ok({
        success: true,
        data: {
          user: {
            id: user.id,
            email: user.email,
            firstName: user.firstName,
            lastName: user.lastName,
            avatarUrl: user.avatarUrl,
            phone: user.phone,
            language: user.language,
            city: user.city,
            latitude: user.latitude,
            longitude: user.longitude,
            isPremium: user.hasPremiumAccess,
            hasPassword: Boolean(user.password),
          },
          token: {
            type: 'bearer',
            token: tokenValue,
          },
        },
      })
    } catch (error: any) {
      logger.error({ err: error }, '[AppleAuth] Mobile verification failed')
      return response.unauthorized({
        success: false,
        message: error?.message || 'Connexion Apple impossible',
      })
    }
  }
}
