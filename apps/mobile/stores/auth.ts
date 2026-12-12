import { create } from 'zustand'
import { secureStorage } from '@/services/api'
import { configurePurchases, logoutPurchases } from '@/services/purchases'
import type { User, LoginResponse } from '@/types'

interface AuthState {
  user: User | null
  token: string | null
  isLoading: boolean
  isAuthenticated: boolean
  onboardingDone: boolean
  _loggingOut: boolean

  login: (email: string, password: string) => Promise<{ success: boolean; message?: string }>
  loginWithToken: (tokenValue: string) => Promise<{ success: boolean; message?: string }>
  loginWithApple: (payload: {
    identityToken: string
    firstName?: string | null
    lastName?: string | null
    email?: string | null
  }) => Promise<{ success: boolean; message?: string }>
  register: (data: { email: string; password: string; firstName?: string; lastName?: string }) => Promise<{ success: boolean; message?: string }>
  logout: () => Promise<void>
  loadFromStorage: () => Promise<void>
  updateUser: (user: User) => Promise<void>
  fetchMe: () => Promise<void>
  markOnboardingDone: () => Promise<void>
  resetOnboarding: () => Promise<void>
  devBypassLogin: () => void
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,
  onboardingDone: false,
  _loggingOut: false,

  loadFromStorage: async () => {
    try {
      const [tokenValue, userValue, onboardingValue] = await Promise.all([
        secureStorage.getToken(),
        secureStorage.getUser(),
        secureStorage.getOnboarding(),
      ])

      if (tokenValue && userValue) {
        const user = JSON.parse(userValue) as User
        set({ token: tokenValue, user, isAuthenticated: true })
        configurePurchases(user.id).catch(() => {})
      } else {
        configurePurchases().catch(() => {})
      }
      if (onboardingValue === 'true') {
        set({ onboardingDone: true })
      }
    } catch {
      // ignore
    } finally {
      set({ isLoading: false })
    }
  },

  login: async (email, password) => {
    const { api } = await import('@/services/api')
    const response = await api.post<LoginResponse>('/auth/login', { email, password })

    if (response.success && response.data) {
      const { user, token } = response.data
      await Promise.all([
        secureStorage.setToken(token.token),
        secureStorage.setUser(JSON.stringify(user)),
      ])
      set({ user, token: token.token, isAuthenticated: true })
      configurePurchases(user.id).catch(() => {})
      return { success: true }
    }

    return { success: false, message: 'Identifiants invalides' }
  },

  loginWithToken: async (tokenValue) => {
    try {
      await secureStorage.setToken(tokenValue)
      const { api } = await import('@/services/api')
      const res = await api.get<User>('/auth/me')
      if (res.success && res.data) {
        await secureStorage.setUser(JSON.stringify(res.data))
        set({ user: res.data, token: tokenValue, isAuthenticated: true })
        configurePurchases(res.data.id).catch(() => {})
        return { success: true }
      }
      await secureStorage.clear()
      return { success: false, message: res.message ?? 'Impossible de récupérer votre compte' }
    } catch {
      await secureStorage.clear()
      return { success: false, message: 'Erreur de connexion' }
    }
  },

  loginWithApple: async (payload) => {
    const { api } = await import('@/services/api')
    const response = await api.post<LoginResponse>('/auth/apple/mobile', payload)

    if (response.success && response.data) {
      const { user, token } = response.data
      await Promise.all([
        secureStorage.setToken(token.token),
        secureStorage.setUser(JSON.stringify(user)),
      ])
      set({ user, token: token.token, isAuthenticated: true })
      configurePurchases(user.id).catch(() => {})
      return { success: true }
    }

    return { success: false, message: response.message ?? 'Connexion Apple impossible' }
  },

  register: async (data) => {
    const { api } = await import('@/services/api')
    const response = await api.post<LoginResponse>('/auth/register', data)

    if (response.success && response.data) {
      const { user, token } = response.data
      await Promise.all([
        secureStorage.setToken(token.token),
        secureStorage.setUser(JSON.stringify(user)),
      ])
      set({ user, token: token.token, isAuthenticated: true })
      configurePurchases(user.id).catch(() => {})
      return { success: true }
    }

    return { success: false, message: response.message ?? "Erreur lors de l'inscription" }
  },

  logout: async () => {
    if (get()._loggingOut) return
    set({ _loggingOut: true })

    try {
      const { api } = await import('@/services/api')
      await api.post('/auth/logout')
    } catch {
      // best-effort
    }

    await secureStorage.clear()
    logoutPurchases().catch(() => {})
    set({ user: null, token: null, isAuthenticated: false, _loggingOut: false })
  },

  updateUser: async (user) => {
    await secureStorage.setUser(JSON.stringify(user))
    set({ user })
  },

  fetchMe: async () => {
    const { api } = await import('@/services/api')
    const res = await api.get<User>('/auth/me')
    if (res.success && res.data) {
      await secureStorage.setUser(JSON.stringify(res.data))
      set({ user: res.data })
    }
  },

  markOnboardingDone: async () => {
    await secureStorage.setOnboarding('true')
    set({ onboardingDone: true })
  },

  resetOnboarding: async () => {
    await secureStorage.setOnboarding('false')
    set({ onboardingDone: false })
  },

  devBypassLogin: () => {
    if (!__DEV__) return
    set({
      user: {
        id: 9999,
        email: 'dev@ficana.fr',
        firstName: 'Enzo',
        lastName: '',
        city: 'Paris',
        latitude: 48.8566,
        longitude: 2.3522,
        isPremium: true,
      } as any,
      token: 'dev-bypass-token',
      isAuthenticated: true,
      isLoading: false,
      onboardingDone: true,
    })
  },
}))
