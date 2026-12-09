import { Platform } from 'react-native'
import * as AppleAuthentication from 'expo-apple-authentication'
import * as WebBrowser from 'expo-web-browser'
import * as Linking from 'expo-linking'
import { API_BASE } from '@/services/api'
import { useAuthStore } from '@/stores/auth'

WebBrowser.maybeCompleteAuthSession()

export type SocialAuthResult = {
  success: boolean
  cancelled?: boolean
  message?: string
}

export async function isAppleAuthAvailable(): Promise<boolean> {
  if (Platform.OS !== 'ios') return false
  try {
    return await AppleAuthentication.isAvailableAsync()
  } catch {
    return false
  }
}

export async function signInWithApple(): Promise<SocialAuthResult> {
  try {
    const available = await isAppleAuthAvailable()
    if (!available) {
      return { success: false, message: 'Connexion Apple indisponible sur cet appareil.' }
    }

    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
    })

    if (!credential.identityToken) {
      return { success: false, message: 'Jeton Apple non reçu. Réessayez.' }
    }

    const result = await useAuthStore.getState().loginWithApple({
      identityToken: credential.identityToken,
      firstName: credential.fullName?.givenName ?? null,
      lastName: credential.fullName?.familyName ?? null,
      email: credential.email ?? null,
    })

    return result
  } catch (err: any) {
    if (err?.code === 'ERR_REQUEST_CANCELED' || err?.code === 'ERR_CANCELED') {
      return { success: false, cancelled: true }
    }
    return {
      success: false,
      message: err?.message ?? 'Connexion Apple impossible pour le moment.',
    }
  }
}

export async function signInWithGoogle(): Promise<SocialAuthResult> {
  try {
    const redirectUrl = Linking.createURL('auth/callback')
    const authUrl = `${API_BASE}/auth/google?platform=mobile&redirect=${encodeURIComponent(redirectUrl)}`

    const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl)

    if (result.type === 'cancel' || result.type === 'dismiss') {
      return { success: false, cancelled: true }
    }

    if (result.type !== 'success' || !result.url) {
      return { success: false, message: 'Connexion Google interrompue.' }
    }

    const parsed = Linking.parse(result.url)
    const token = typeof parsed.queryParams?.token === 'string' ? parsed.queryParams.token : null
    const error = typeof parsed.queryParams?.error === 'string' ? parsed.queryParams.error : null

    if (error) {
      return {
        success: false,
        message:
          error === 'access_denied'
            ? 'Accès Google refusé.'
            : 'Connexion Google impossible. Réessayez.',
      }
    }

    if (!token) {
      return { success: false, message: 'Jeton de session manquant après connexion Google.' }
    }

    return await useAuthStore.getState().loginWithToken(token)
  } catch (err: any) {
    return {
      success: false,
      message: err?.message ?? 'Connexion Google impossible pour le moment.',
    }
  }
}
