import { Platform } from 'react-native'
import Purchases, {
  LOG_LEVEL,
  type CustomerInfo,
  type PurchasesOffering,
  type PurchasesPackage,
} from 'react-native-purchases'

export const ENTITLEMENT_ID = 'premium'

const IOS_API_KEY = (process.env.EXPO_PUBLIC_REVENUECAT_IOS_KEY || '').trim()
const ANDROID_API_KEY = (process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_KEY || '').trim()

let configured = false
let lastIdentifiedUserId: string | null = null

function getApiKey(): string {
  if (Platform.OS === 'ios') return IOS_API_KEY
  if (Platform.OS === 'android') return ANDROID_API_KEY
  return ''
}

export function isRevenueCatConfigured(): boolean {
  return Boolean(getApiKey())
}

/**
 * Initialise RevenueCat (une seule fois) puis rattache l'utilisateur connecté
 * via son ID numérique backend pour que le webhook synchronise `users.is_premium`.
 */
export async function configurePurchases(userId?: number | string | null): Promise<void> {
  if (Platform.OS === 'web') return
  const apiKey = getApiKey()
  if (!apiKey) return

  const appUserId = userId != null ? String(userId) : undefined

  try {
    if (!configured) {
      if (__DEV__) {
        Purchases.setLogLevel(LOG_LEVEL.WARN)
      }
      Purchases.configure({
        apiKey,
        appUserID: appUserId,
      })
      configured = true
      lastIdentifiedUserId = appUserId ?? null
      return
    }

    if (appUserId && appUserId !== lastIdentifiedUserId) {
      await Purchases.logIn(appUserId)
      lastIdentifiedUserId = appUserId
    }
  } catch {
    // Ignore sur simulateur sans StoreKit configuré ou Expo Go
  }
}

export async function logoutPurchases(): Promise<void> {
  if (!configured || Platform.OS === 'web') return
  try {
    const isAnon = await Purchases.isAnonymous()
    if (!isAnon) {
      await Purchases.logOut()
    }
    lastIdentifiedUserId = null
  } catch {
    // noop
  }
}

export function hasActiveEntitlement(info: CustomerInfo | null | undefined): boolean {
  if (!info) return false
  return Boolean(info.entitlements?.active?.[ENTITLEMENT_ID])
}

export async function getCurrentOffering(): Promise<PurchasesOffering | null> {
  if (!configured || Platform.OS === 'web') return null
  try {
    const offerings = await Purchases.getOfferings()
    return offerings.current ?? null
  } catch {
    return null
  }
}

export interface PurchaseResult {
  success: boolean
  cancelled?: boolean
  isPremium: boolean
  message?: string
}

export async function purchasePackage(pkg: PurchasesPackage): Promise<PurchaseResult> {
  if (!configured) {
    return {
      success: false,
      isPremium: false,
      message: 'Le service de paiement in-app n’est pas encore activé sur cette version.',
    }
  }
  try {
    const { customerInfo } = await Purchases.purchasePackage(pkg)
    const active = hasActiveEntitlement(customerInfo)
    return {
      success: active,
      isPremium: active,
      message: active ? undefined : 'Achat validé, synchronisation de votre accès en cours.',
    }
  } catch (err: any) {
    if (err?.userCancelled) {
      return { success: false, cancelled: true, isPremium: false }
    }
    return {
      success: false,
      isPremium: false,
      message: err?.message || 'Impossible de finaliser l’achat pour le moment.',
    }
  }
}

export async function restorePurchases(): Promise<PurchaseResult> {
  if (!configured) {
    return {
      success: false,
      isPremium: false,
      message: 'Le service de restauration n’est pas encore configuré.',
    }
  }
  try {
    const customerInfo = await Purchases.restorePurchases()
    const active = hasActiveEntitlement(customerInfo)
    return {
      success: active,
      isPremium: active,
      message: active
        ? 'Votre abonnement Ficana Premium a bien été restauré.'
        : 'Aucun abonnement actif trouvé sur ce compte Apple / Google.',
    }
  } catch (err: any) {
    return {
      success: false,
      isPremium: false,
      message: err?.message || 'Impossible de restaurer vos achats.',
    }
  }
}

export type { PurchasesOffering, PurchasesPackage }
