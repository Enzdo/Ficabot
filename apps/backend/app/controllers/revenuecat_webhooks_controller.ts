import type { HttpContext } from '@adonisjs/core/http'
import { DateTime } from 'luxon'
import logger from '@adonisjs/core/services/logger'
import User from '#models/user'

interface RevenueCatEvent {
  type?: string
  app_user_id?: string
  original_app_user_id?: string
  aliases?: string[]
  product_id?: string
  entitlement_ids?: string[]
  expiration_at_ms?: number | null
  purchased_at_ms?: number | null
  transaction_id?: string
  original_transaction_id?: string
  environment?: 'SANDBOX' | 'PRODUCTION'
}

const ACTIVATE_EVENTS = new Set([
  'INITIAL_PURCHASE',
  'RENEWAL',
  'UNCANCELLATION',
  'NON_RENEWING_PURCHASE',
  'PRODUCT_CHANGE',
  'TEMPORARY_ENTITLEMENT_GRANT',
])

const DEACTIVATE_EVENTS = new Set(['EXPIRATION', 'REFUND'])

export default class RevenueCatWebhooksController {
  /**
   * POST /webhooks/revenuecat
   * Synchronise automatiquement l'état Premium d'un utilisateur mobile
   * à partir des événements App Store / Google Play relayés par RevenueCat.
   */
  async handle({ request, response }: HttpContext) {
    const expectedSecret = process.env.REVENUECAT_WEBHOOK_SECRET?.trim()
    if (expectedSecret) {
      const authHeader = (request.header('authorization') || '').trim()
      const token = authHeader.replace(/^Bearer\s+/i, '').trim()
      if (!token || token !== expectedSecret) {
        logger.warn('Webhook RevenueCat rejeté : secret invalide')
        return response.unauthorized({ success: false, message: 'Unauthorized' })
      }
    }

    const body = request.body() as { event?: RevenueCatEvent }
    const event = body?.event
    if (!event?.type) {
      return response.badRequest({ success: false, message: 'Missing RevenueCat event payload' })
    }

    if (event.type === 'TEST') {
      logger.info('Webhook RevenueCat TEST reçu avec succès')
      return response.ok({ success: true, received: 'TEST' })
    }

    const user = await this.resolveUser(event)
    if (!user) {
      logger.warn(
        { appUserId: event.app_user_id, aliases: event.aliases, type: event.type },
        'Webhook RevenueCat ignoré : utilisateur introuvable'
      )
      // On retourne 200 pour éviter des retries infinis sur un utilisateur anonyme ($RCAnonymousID)
      return response.ok({ success: true, ignored: true })
    }

    const expiresAt =
      typeof event.expiration_at_ms === 'number' && event.expiration_at_ms > 0
        ? DateTime.fromMillis(event.expiration_at_ms)
        : null

    if (ACTIVATE_EVENTS.has(event.type)) {
      user.isPremium = true
      user.premiumProvider = 'revenuecat'
      if (event.product_id) user.premiumPlan = event.product_id
      if (event.original_transaction_id || event.transaction_id) {
        user.premiumSubscriptionId = event.original_transaction_id || event.transaction_id || null
      }
      if (!user.premiumSince) {
        user.premiumSince =
          typeof event.purchased_at_ms === 'number' && event.purchased_at_ms > 0
            ? DateTime.fromMillis(event.purchased_at_ms)
            : DateTime.now()
      }
      if (expiresAt) {
        user.premiumExpiresAt = expiresAt
      }
      await user.save()
      logger.info(
        { userId: user.id, type: event.type, plan: user.premiumPlan, env: event.environment },
        'Premium utilisateur activé/renouvelé via RevenueCat'
      )
    } else if (DEACTIVATE_EVENTS.has(event.type)) {
      user.isPremium = false
      if (expiresAt) {
        user.premiumExpiresAt = expiresAt
      } else {
        user.premiumExpiresAt = DateTime.now()
      }
      await user.save()
      logger.info(
        { userId: user.id, type: event.type, env: event.environment },
        'Premium utilisateur expiré/remboursé via RevenueCat'
      )
    } else if (event.type === 'CANCELLATION' || event.type === 'BILLING_ISSUE') {
      // L'utilisateur conserve l'accès jusqu'à la fin de sa période payée
      if (expiresAt) {
        user.premiumExpiresAt = expiresAt
        await user.save()
      }
      logger.info(
        { userId: user.id, type: event.type, expiresAt: expiresAt?.toISO() },
        'Abonnement RevenueCat résilié/incident (accès maintenu jusqu’à échéance)'
      )
    }

    return response.ok({ success: true, processed: event.type })
  }

  private async resolveUser(event: RevenueCatEvent): Promise<User | null> {
    const candidates = [
      event.app_user_id,
      event.original_app_user_id,
      ...(Array.isArray(event.aliases) ? event.aliases : []),
    ].filter((v): v is string => typeof v === 'string' && v.length > 0)

    for (const raw of candidates) {
      // Format attendu : ID numérique de la table users (ex: "42")
      if (/^\d+$/.test(raw)) {
        const user = await User.find(Number(raw))
        if (user) return user
      }
    }
    return null
  }
}
