import { useState } from 'react'
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { router, usePathname } from 'expo-router'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useAuthStore } from '@/stores/auth'
import { usePetsStore } from '@/stores/pets'
import { useChatStore } from '@/stores/chat'
import { useExpensesStore } from '@/stores/expenses'
import { API_BASE } from '@/services/api'
import { scheduleTestNotification } from '@/services/notifications'
import { PAYWALL_VISIBLE } from '@/constants/features'
import { colors, radius } from '@/constants/theme'

/**
 * Panneau développeur — monté uniquement en `__DEV__`.
 * Permet de rejouer l'onboarding, naviguer sur n'importe quel écran,
 * inspecter l'état de session/API et tester les notifications en 1 tap.
 */
export function DevPanel() {
  if (!__DEV__) return null

  const [open, setOpen] = useState(false)
  const pathname = usePathname()
  const { user, token, isAuthenticated, onboardingDone, resetOnboarding, devBypassLogin, logout } = useAuthStore()
  const pets = usePetsStore((s) => s.pets)
  const resetPets = usePetsStore((s) => s.reset)
  const resetChat = useChatStore((s) => s.reset)
  const resetExpenses = useExpensesStore((s) => s.reset)

  const seedDemoPets = () => {
    if (usePetsStore.getState().pets.length > 0) return
    usePetsStore.setState({
      pets: [
        {
          id: 9001,
          name: 'Milo',
          species: 'dog',
          breed: 'Golden Retriever',
          birthDate: '2023-03-14',
          weight: 28.4,
        },
        {
          id: 9002,
          name: 'Nala',
          species: 'cat',
          breed: 'Européen',
          birthDate: '2024-06-10',
          weight: 4.1,
        },
      ] as any,
      loading: false,
    })
  }

  const go = (href: string) => {
    Haptics.selectionAsync()
    // Les écrans (tabs) redirigent vers /login si non connecté : on active le
    // bypass démo automatiquement pour y entrer en 1 tap depuis le Dev Panel.
    if ((href.startsWith('/(tabs)') || href === '/blog' || href === '/paywall' || href.startsWith('/vet')) && !isAuthenticated) {
      devBypassLogin()
      seedDemoPets()
    }
    setOpen(false)
    router.replace(href as any)
  }

  const handleDemoLogin = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    devBypassLogin()
    seedDemoPets()
    setOpen(false)
    router.replace('/(tabs)')
  }

  const handleReplayOnboarding = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    await resetOnboarding()
    setOpen(false)
    router.replace('/onboarding')
  }

  const handleResetAll = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)
    await logout()
    await resetOnboarding()
    resetPets()
    resetChat()
    resetExpenses()
    setOpen(false)
    router.replace('/onboarding')
  }

  const handleTestNotif = async () => {
    const ok = await scheduleTestNotification()
    Alert.alert(
      ok ? 'Notification programmée' : 'Permission refusée',
      ok ? 'Elle arrivera dans 3 secondes.' : 'Activez les notifications dans les réglages.'
    )
  }

  return (
    <>
      {/* Bouton flottant discret en haut à droite */}
      <Pressable
        onPress={() => {
          Haptics.selectionAsync()
          setOpen(true)
        }}
        style={({ pressed }) => [styles.fab, pressed && { opacity: 0.75 }]}
        accessibilityLabel="Ouvrir le Dev Panel"
      >
        <Ionicons name="construct-outline" size={14} color="#FAF8F4" />
        <Text style={styles.fabText}>DEV</Text>
      </Pressable>

      <Modal visible={open} animationType="slide" transparent onRequestClose={() => setOpen(false)}>
        <Pressable style={styles.backdrop} onPress={() => setOpen(false)}>
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.header}>
              <View style={styles.headerTitleRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>DEV</Text>
                </View>
                <Text style={styles.title}>Ficana Dev Panel</Text>
              </View>
              <Pressable onPress={() => setOpen(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={20} color={colors.dark} />
              </Pressable>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
              {/* État courant */}
              <View style={styles.infoBox}>
                <Text style={styles.infoLine}>
                  <Text style={styles.infoKey}>Route : </Text>
                  {pathname}
                </Text>
                <Text style={styles.infoLine}>
                  <Text style={styles.infoKey}>API : </Text>
                  {API_BASE}
                </Text>
                <Text style={styles.infoLine}>
                  <Text style={styles.infoKey}>Session : </Text>
                  {isAuthenticated ? `${user?.email ?? 'connecté'} (token OK)` : 'Déconnecté'}
                </Text>
                <Text style={styles.infoLine}>
                  <Text style={styles.infoKey}>Onboarding : </Text>
                  {onboardingDone ? 'Terminé' : 'À faire'} ·{' '}
                  <Text style={styles.infoKey}>Animaux : </Text>
                  {pets.length} ·{' '}
                  <Text style={styles.infoKey}>Paywall : </Text>
                  {PAYWALL_VISIBLE ? 'ON' : 'OFF'}
                </Text>
              </View>

              {/* Actions rapides */}
              <Text style={styles.sectionLabel}>Onboarding & Session</Text>
              <View style={styles.grid}>
                <Pressable style={[styles.actionBtn, styles.actionPrimary]} onPress={handleDemoLogin}>
                  <Ionicons name="flash-outline" size={16} color="#fff" />
                  <Text style={styles.actionPrimaryText}>Entrer sans connexion (mode démo)</Text>
                </Pressable>
                <Pressable style={styles.actionBtn} onPress={handleReplayOnboarding}>
                  <Ionicons name="sparkles-outline" size={16} color={colors.dark} />
                  <Text style={styles.actionText}>Rejouer l’onboarding</Text>
                </Pressable>
                <Pressable style={[styles.actionBtn, styles.actionDanger]} onPress={handleResetAll}>
                  <Ionicons name="refresh-outline" size={16} color={colors.red} />
                  <Text style={styles.actionDangerText}>Reset complet + Onboarding</Text>
                </Pressable>
              </View>

              {/* Raccourcis d'écrans */}
              <Text style={styles.sectionLabel}>Navigation directe</Text>
              <View style={styles.chips}>
                <Pressable style={styles.chip} onPress={() => go('/onboarding')}>
                  <Text style={styles.chipText}>Onboarding</Text>
                </Pressable>
                <Pressable style={styles.chip} onPress={() => go('/(auth)/login')}>
                  <Text style={styles.chipText}>Connexion</Text>
                </Pressable>
                <Pressable style={styles.chip} onPress={() => go('/(auth)/register')}>
                  <Text style={styles.chipText}>Inscription</Text>
                </Pressable>
                <Pressable style={styles.chip} onPress={() => go('/(tabs)')}>
                  <Text style={styles.chipText}>Accueil</Text>
                </Pressable>
                <Pressable style={styles.chip} onPress={() => go('/(tabs)/profile')}>
                  <Text style={styles.chipText}>Profil</Text>
                </Pressable>
                <Pressable style={styles.chip} onPress={() => go('/vet')}>
                  <Text style={styles.chipText}>Vétérinaire</Text>
                </Pressable>
                <Pressable style={styles.chip} onPress={() => go('/blog')}>
                  <Text style={styles.chipText}>Blog</Text>
                </Pressable>
                <Pressable style={styles.chip} onPress={() => go('/paywall')}>
                  <Text style={styles.chipText}>Paywall</Text>
                </Pressable>
              </View>

              {/* Outils */}
              <Text style={styles.sectionLabel}>Outils</Text>
              <View style={styles.grid}>
                <Pressable style={styles.actionBtn} onPress={handleTestNotif}>
                  <Ionicons name="notifications-outline" size={16} color={colors.dark} />
                  <Text style={styles.actionText}>Tester une notification (3s)</Text>
                </Pressable>
                <Pressable
                  style={styles.actionBtn}
                  onPress={() =>
                    Alert.alert(
                      'Token actuel',
                      token ? `${token.slice(0, 28)}… (${token.length} car.)` : 'Aucun token'
                    )
                  }
                >
                  <Ionicons name="key-outline" size={16} color={colors.dark} />
                  <Text style={styles.actionText}>Inspecter le token</Text>
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  )
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 112,
    left: 14,
    zIndex: 9999,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(26, 22, 20, 0.86)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(126, 177, 63, 0.65)',
  },
  fabText: {
    color: '#FAF8F4',
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.45)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radius['3xl'],
    borderTopRightRadius: radius['3xl'],
    maxHeight: '82%',
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 18,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.gray[200],
  },
  headerTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  badge: {
    backgroundColor: colors.dark,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 6,
  },
  badgeText: { color: colors.green, fontSize: 10, fontWeight: '800' },
  title: { fontSize: 16, fontWeight: '800', color: colors.dark },
  closeBtn: { padding: 6 },
  body: { padding: 20, gap: 12 },
  infoBox: {
    backgroundColor: colors.beigePale,
    borderRadius: radius.lg,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.gray[200],
  },
  infoLine: { fontSize: 12, color: colors.gray[700] },
  infoKey: { fontWeight: '700', color: colors.dark },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    color: colors.gray[500],
    marginTop: 6,
  },
  grid: { gap: 8 },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: radius.lg,
    backgroundColor: colors.gray[100],
  },
  actionPrimary: { backgroundColor: colors.green },
  actionPrimaryText: { color: '#fff', fontWeight: '700', fontSize: 14 },
  actionDanger: { backgroundColor: colors.redLight },
  actionDangerText: { color: colors.red, fontWeight: '700', fontSize: 14 },
  actionText: { color: colors.dark, fontWeight: '600', fontSize: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: colors.beigeLight,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.gray[200],
  },
  chipText: { fontSize: 13, fontWeight: '600', color: colors.dark },
})
