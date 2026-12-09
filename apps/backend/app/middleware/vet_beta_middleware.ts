import type { HttpContext } from '@adonisjs/core/http'
import type { NextFn } from '@adonisjs/core/types/http'
import type Veterinarian from '#models/veterinarian'

/**
 * Réserve les écrans encore en essai (Gestion, Messages) aux cabinets dont
 * `betaFeatures` est activé. S'applique après `vetAuth`.
 */
export default class VetBetaMiddleware {
  async handle(ctx: HttpContext, next: NextFn) {
    const vet = ctx.auth.user as Veterinarian | undefined

    if (!vet) {
      return ctx.response.unauthorized({
        success: false,
        message: 'Authentification vétérinaire requise',
      })
    }

    if (!vet.betaFeatures) {
      return ctx.response.forbidden({
        success: false,
        message: "Cette fonctionnalité est actuellement en accès anticipé.",
        code: 'BETA_REQUIRED',
      })
    }

    return next()
  }
}
