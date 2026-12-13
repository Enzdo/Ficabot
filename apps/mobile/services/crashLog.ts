import * as SecureStore from 'expo-secure-store'

export type CrashKind = 'js' | 'native'

export interface CrashReport {
  kind: CrashKind
  message: string
  stack: string | null
  at: string
  trail: string[]
}

const LEGACY_KEYS = ['crash_report', 'crash_trail', 'crash_foreground'] as const

/** Nettoie les anciennes clés de diagnostic si présentes. */
export function clearLegacyCrashStorage() {
  for (const key of LEGACY_KEYS) {
    try {
      SecureStore.deleteItemAsync(key).catch(() => {})
    } catch {
      // ignore
    }
  }
}

/** Conservé pour compatibilité des appels existants (dev uniquement). */
export function trace(step: string) {
  if (__DEV__) {
    console.debug(`[trace] ${step}`)
  }
}

export function installCrashTrap(_onCrash: (report: CrashReport) => void) {
  clearLegacyCrashStorage()
}

export function consumePreviousReport(): CrashReport | null {
  return null
}
