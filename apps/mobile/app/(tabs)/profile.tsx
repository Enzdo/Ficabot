import { useEffect, useState } from 'react'
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import * as SecureStore from 'expo-secure-store'
import { useAuthStore } from '@/stores/auth'
import { usePetsStore } from '@/stores/pets'
import { useChatStore } from '@/stores/chat'
import { useExpensesStore } from '@/stores/expenses'
import { useVetStore } from '@/stores/vet'
import { api } from '@/services/api'
import { Input } from '@/components/ui/Input'
import { BottomModal } from '@/components/ui/BottomModal'
import { scheduleTestNotification } from '@/services/notifications'
import { geocodeCity, type GeocodedCity } from '@/services/weather'
import { colors, radius } from '@/constants/theme'
import { PAYWALL_VISIBLE } from '@/constants/features'

const NOTIF_KEY = 'notif_prefs'

type NotifPrefs = {
  appointments: boolean
  reminders: boolean
  vaccines: boolean
  treatments: boolean
}

type RowItem = {
  icon: React.ComponentProps<typeof Ionicons>['name']
  label: string
  value?: string
  badge?: string
  onPress: () => void
  danger?: boolean
}

export default function ProfileScreen() {
  const { user, logout, updateUser } = useAuthStore()
  const { pets, reset: resetPets } = usePetsStore()
  const resetChat = useChatStore((s) => s.reset)
  const resetExpenses = useExpensesStore((s) => s.reset)
  const { links: vetLinks, pending: vetPending, fetchAll: fetchVets, reset: resetVet } = useVetStore()

  useEffect(() => { fetchVets() }, [fetchVets])

  const [showEditModal, setShowEditModal] = useState(false)
  const [form, setForm] = useState({
    firstName: user?.firstName ?? '',
    lastName: user?.lastName ?? '',
    phone: user?.phone ?? '',
    newEmail: '',
    emailPassword: '',
  })
  const [saving, setSaving] = useState(false)

  const [cityQuery, setCityQuery] = useState(user?.city ?? '')
  const [cityCoords, setCityCoords] = useState<{ latitude: number; longitude: number } | null>(
    user?.latitude != null && user?.longitude != null
      ? { latitude: user.latitude, longitude: user.longitude }
      : null
  )
  const [cityResults, setCityResults] = useState<GeocodedCity[]>([])

  useEffect(() => {
    if (!showEditModal) {
      setForm({
        firstName: user?.firstName ?? '',
        lastName: user?.lastName ?? '',
        phone: user?.phone ?? '',
        newEmail: '',
        emailPassword: '',
      })
      setCityQuery(user?.city ?? '')
      setCityCoords(
        user?.latitude != null && user?.longitude != null
          ? { latitude: user.latitude, longitude: user.longitude }
          : null
      )
      setCityResults([])
    }
  }, [user, showEditModal])

  // Notifications
  const [showNotifModal, setShowNotifModal] = useState(false)
  const [notifPrefs, setNotifPrefs] = useState<NotifPrefs>({
    appointments: true,
    reminders: true,
    vaccines: true,
    treatments: true,
  })
  const [testingNotif, setTestingNotif] = useState(false)

  useEffect(() => {
    SecureStore.getItemAsync(NOTIF_KEY)
      .then((val) => {
        if (val) setNotifPrefs(JSON.parse(val))
      })
      .catch(() => {})
  }, [])

  const toggleNotif = async (key: keyof NotifPrefs) => {
    Haptics.selectionAsync()
    const next = { ...notifPrefs, [key]: !notifPrefs[key] }
    setNotifPrefs(next)
    await SecureStore.setItemAsync(NOTIF_KEY, JSON.stringify(next)).catch(() => {})
  }

  const handleTestNotification = async () => {
    setTestingNotif(true)
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    const ok = await scheduleTestNotification()
    setTestingNotif(false)
    if (!ok) {
      Alert.alert('Permission refusée', 'Autorisez les notifications dans les réglages de votre appareil pour recevoir des alertes.')
    } else {
      Alert.alert('Notification envoyée', 'Vous allez recevoir une notification dans 3 secondes.')
    }
  }

  useEffect(() => {
    if (!showEditModal) return
    const q = cityQuery.trim()
    if (q.length < 3 || q === user?.city) { setCityResults([]); return }
    let cancelled = false
    const timer = setTimeout(() => {
      geocodeCity(q).then((r) => { if (!cancelled) setCityResults(r) })
    }, 350)
    return () => { cancelled = true; clearTimeout(timer) }
  }, [cityQuery, showEditModal, user?.city])

  // Mot de passe
  const [showPwdModal, setShowPwdModal] = useState(false)
  const [pwdForm, setPwdForm] = useState({ current: '', next: '', confirm: '' })
  const [pwdSaving, setPwdSaving] = useState(false)

  const handleChangePassword = async () => {
    if (!pwdForm.current || !pwdForm.next || !pwdForm.confirm) {
      Alert.alert('Champs requis', 'Remplissez tous les champs')
      return
    }
    if (pwdForm.next.length < 8) {
      Alert.alert('Mot de passe trop court', 'Minimum 8 caractères')
      return
    }
    if (pwdForm.next !== pwdForm.confirm) {
      Alert.alert('Erreur', 'Les mots de passe ne correspondent pas')
      return
    }
    setPwdSaving(true)
    const r = await api.put('/auth/password', { currentPassword: pwdForm.current, newPassword: pwdForm.next })
    setPwdSaving(false)
    if (r.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setShowPwdModal(false)
      setPwdForm({ current: '', next: '', confirm: '' })
      Alert.alert('Succès', 'Mot de passe mis à jour')
    } else {
      Alert.alert('Erreur', r.message ?? 'Impossible de changer le mot de passe')
    }
  }

  const handleSave = async () => {
    if (form.newEmail && !form.emailPassword) {
      Alert.alert('Mot de passe requis', "Saisissez votre mot de passe actuel pour changer l'email")
      return
    }
    setSaving(true)
    const payload: Record<string, unknown> = {
      firstName: form.firstName,
      lastName: form.lastName,
      phone: form.phone,
    }
    if (cityCoords && cityQuery.trim()) {
      payload.city = cityQuery.trim()
      payload.latitude = cityCoords.latitude
      payload.longitude = cityCoords.longitude
    } else if (!cityQuery.trim() && user?.city) {
      payload.city = null
      payload.latitude = null
      payload.longitude = null
    }

    const profileR = await api.put('/auth/profile', payload)
    if (!profileR.success) {
      setSaving(false)
      Alert.alert('Erreur', 'Impossible de mettre à jour le profil')
      return
    }
    if (profileR.data) await updateUser(profileR.data as any)

    if (form.newEmail) {
      const emailR = await api.put('/auth/email', { email: form.newEmail, password: form.emailPassword })
      setSaving(false)
      if (!emailR.success) { Alert.alert('Erreur', emailR.message ?? "Impossible de changer l'email"); return }
      if (emailR.data) await updateUser(emailR.data as any)
    } else {
      setSaving(false)
    }

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    setShowEditModal(false)
  }

  const handleLogout = () => {
    Alert.alert('Déconnexion', 'Êtes-vous sûr de vouloir vous déconnecter ?', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Déconnecter',
        style: 'destructive',
        onPress: async () => {
          await logout()
          resetPets()
          resetChat()
          resetExpenses()
          resetVet()
          router.replace('/(auth)/login')
        },
      },
    ])
  }

  // Suppression du compte
  const [showDeleteModal, setShowDeleteModal] = useState(false)
  const [deletePwd, setDeletePwd] = useState('')
  const [deleting, setDeleting] = useState(false)

  const handleDeleteAccount = () => {
    Alert.alert(
      'Supprimer définitivement ?',
      'Vos animaux, carnets de santé, rendez-vous, dépenses et conversations seront effacés. Cette action est irréversible.',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            setDeleting(true)
            const r = await api.del('/auth/account', deletePwd ? { password: deletePwd } : undefined)
            setDeleting(false)

            if (!r.success) {
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
              Alert.alert('Suppression impossible', r.message ?? 'Réessayez plus tard')
              return
            }

            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
            setShowDeleteModal(false)
            setDeletePwd('')
            await logout()
            resetPets()
            resetChat()
            resetExpenses()
            resetVet()
            router.replace('/(auth)/register')
          },
        },
      ]
    )
  }

  const firstName = user?.firstName ?? ''
  const lastName = user?.lastName ?? ''
  const hasName = !!(firstName || lastName)
  const displayName = hasName ? [firstName, lastName].filter(Boolean).join(' ') : 'Mon compte'
  const initials = hasName
    ? [firstName[0], lastName[0]].filter(Boolean).join('').toUpperCase()
    : (user?.email?.[0] ?? 'U').toUpperCase()

  const isPremium = !!user?.isPremium
  const primaryVet = vetLinks.find((l) => l.status === 'accepted' && l.isPrimary) ?? vetLinks.find((l) => l.status === 'accepted')
  const vetValue = primaryVet
    ? primaryVet.veterinarian.clinicName || `Dr. ${[primaryVet.veterinarian.firstName, primaryVet.veterinarian.lastName].filter(Boolean).join(' ')}`
    : 'Non relié'

  const activeNotifsCount = Object.values(notifPrefs).filter(Boolean).length

  const followUpItems: RowItem[] = [
    {
      icon: 'medkit-outline',
      label: 'Mon vétérinaire',
      value: vetPending.length > 0 ? undefined : vetValue,
      badge: vetPending.length > 0 ? `${vetPending.length} invitation${vetPending.length > 1 ? 's' : ''}` : undefined,
      onPress: () => router.push('/vet'),
    },
    {
      icon: 'paw-outline',
      label: 'Mes animaux',
      value: pets.length === 0 ? 'Aucun' : `${pets.length}`,
      onPress: () => router.push('/(tabs)/pets'),
    },
    {
      icon: 'wallet-outline',
      label: 'Budget & dépenses',
      onPress: () => router.push('/(tabs)/expenses' as never),
    },
    ...(PAYWALL_VISIBLE
      ? [{
          icon: (isPremium ? 'star' : 'star-outline') as RowItem['icon'],
          label: 'Abonnement',
          value: isPremium ? 'Premium' : 'Gratuit',
          onPress: () => router.push('/paywall'),
        }]
      : []),
  ]

  const prefItems: RowItem[] = [
    {
      icon: 'notifications-outline',
      label: 'Notifications',
      value: activeNotifsCount === 0 ? 'Désactivées' : `${activeNotifsCount}/4 actives`,
      onPress: () => setShowNotifModal(true),
    },
    {
      icon: 'lock-closed-outline',
      label: 'Mot de passe & sécurité',
      onPress: () => setShowPwdModal(true),
    },
    {
      icon: 'book-outline',
      label: 'Articles & conseils',
      onPress: () => router.push('/blog'),
    },
  ]

  const supportItems: RowItem[] = [
    {
      icon: 'mail-outline',
      label: 'Contacter le support',
      value: 'contact@ficana.fr',
      onPress: () => {
        Linking.openURL('mailto:contact@ficana.fr?subject=Support%20Ficana').catch(() => {
          Alert.alert('Support Ficana', 'Écrivez-nous à contact@ficana.fr')
        })
      },
    },
    {
      icon: 'shield-checkmark-outline',
      label: 'Confidentialité & mentions légales',
      onPress: () => {
        Linking.openURL('https://ficana.fr/confidentialite').catch(() => {
          Alert.alert('Confidentialité', 'Consultable sur https://ficana.fr/confidentialite')
        })
      },
    },
  ]

  const renderGroup = (title: string, items: RowItem[]) => (
    <View style={s.section}>
      <Text style={s.sectionTitle}>{title}</Text>
      <View style={s.groupCard}>
        {items.map((item, idx) => (
          <View key={item.label}>
            <Pressable
              onPress={() => {
                Haptics.selectionAsync()
                item.onPress()
              }}
              style={({ pressed }) => [s.row, pressed && s.rowPressed]}
            >
              <View style={[s.rowIcon, item.danger && s.rowIconDanger]}>
                <Ionicons name={item.icon} size={18} color={item.danger ? colors.red : '#1A1614'} />
              </View>
              <Text style={[s.rowLabel, item.danger && s.rowLabelDanger]} numberOfLines={1}>
                {item.label}
              </Text>
              {item.badge ? (
                <View style={s.badgePill}>
                  <Text style={s.badgeText}>{item.badge}</Text>
                </View>
              ) : item.value ? (
                <Text style={s.rowValue} numberOfLines={1}>{item.value}</Text>
              ) : null}
              <Ionicons name="chevron-forward" size={16} color="#C2B9AD" />
            </Pressable>
            {idx < items.length - 1 && <View style={s.separator} />}
          </View>
        ))}
      </View>
    </View>
  )

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <Text style={s.pageTitle}>Profil</Text>

        {/* Identité compacte */}
        <Pressable
          onPress={() => {
            Haptics.selectionAsync()
            setShowEditModal(true)
          }}
          style={({ pressed }) => [s.identityCard, pressed && s.rowPressed]}
        >
          <View style={s.avatar}>
            <Text style={s.avatarText}>{initials}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.displayName} numberOfLines={1}>{displayName}</Text>
            <Text style={s.email} numberOfLines={1}>{user?.email}</Text>
            {user?.city ? (
              <View style={s.cityRowInline}>
                <Ionicons name="location-outline" size={12} color="#8E877D" />
                <Text style={s.cityInlineText}>{user.city}</Text>
              </View>
            ) : null}
          </View>
          <View style={s.editPill}>
            <Text style={s.editPillText}>Modifier</Text>
          </View>
        </Pressable>

        {renderGroup('Mon suivi', followUpItems)}
        {renderGroup('Préférences', prefItems)}
        {renderGroup('Assistance & légal', supportItems)}

        {/* Zone compte */}
        <View style={s.accountZone}>
          <Pressable
            onPress={() => {
              Haptics.selectionAsync()
              handleLogout()
            }}
            style={({ pressed }) => [s.logoutBtn, pressed && s.rowPressed]}
          >
            <Ionicons name="log-out-outline" size={18} color="#1A1614" />
            <Text style={s.logoutText}>Se déconnecter</Text>
          </Pressable>

          <Pressable
            onPress={() => {
              Haptics.selectionAsync()
              setShowDeleteModal(true)
            }}
            style={({ pressed }) => [s.deleteLink, pressed && { opacity: 0.6 }]}
            hitSlop={8}
          >
            <Text style={s.deleteLinkText}>Supprimer mon compte</Text>
          </Pressable>
        </View>

        <Text style={s.version}>Ficana · v1.0.0</Text>
      </ScrollView>

      {/* Modal modifier profil */}
      <BottomModal
        visible={showEditModal}
        title="Modifier mon profil"
        onClose={() => setShowEditModal(false)}
        onConfirm={handleSave}
        saving={saving}
        confirmLabel="Enregistrer"
      >
        <Input
          label="Prénom"
          value={form.firstName}
          onChangeText={(v) => setForm((f) => ({ ...f, firstName: v }))}
          placeholder="Jean"
          autoCapitalize="words"
          leftIcon={<Ionicons name="person-outline" size={18} color={colors.gray[400]} />}
        />
        <Input
          label="Nom"
          value={form.lastName}
          onChangeText={(v) => setForm((f) => ({ ...f, lastName: v }))}
          placeholder="Dupont"
          autoCapitalize="words"
          leftIcon={<Ionicons name="person-outline" size={18} color={colors.gray[400]} />}
        />
        <Input
          label="Téléphone"
          value={form.phone}
          onChangeText={(v) => setForm((f) => ({ ...f, phone: v }))}
          placeholder="+33 6 00 00 00 00"
          keyboardType="phone-pad"
          leftIcon={<Ionicons name="call-outline" size={18} color={colors.gray[400]} />}
        />

        <View>
          <Input
            label="Ville"
            value={cityQuery}
            onChangeText={(v) => { setCityQuery(v); setCityCoords(null) }}
            placeholder="Ex : Lyon"
            autoCapitalize="words"
            autoCorrect={false}
            leftIcon={<Ionicons name="location-outline" size={18} color={colors.gray[400]} />}
          />
          <Text style={s.cityHint}>
            {cityCoords
              ? 'Sert à adapter les conseils à la météo du jour.'
              : "Choisissez une ville dans la liste pour l'enregistrer."}
          </Text>
          {cityResults.length > 0 && (
            <View style={s.cityList}>
              {cityResults.map((city) => (
                <Pressable
                  key={`${city.name}-${city.latitude}`}
                  onPress={() => {
                    Haptics.selectionAsync()
                    setCityQuery(city.name)
                    setCityCoords({ latitude: city.latitude, longitude: city.longitude })
                    setCityResults([])
                  }}
                  style={({ pressed }) => [s.cityRow, pressed && { opacity: 0.7 }]}
                >
                  <Ionicons name="location-outline" size={16} color={colors.green} />
                  <View style={{ flex: 1 }}>
                    <Text style={s.cityName}>{city.name}</Text>
                    <Text style={s.cityMeta} numberOfLines={1}>
                      {[city.admin, city.country].filter(Boolean).join(' · ')}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        <View style={s.emailDivider}>
          <View style={s.emailDividerLine} />
          <Text style={s.emailDividerText}>Changer l'email</Text>
          <View style={s.emailDividerLine} />
        </View>
        <Text style={s.emailCurrent}>Email actuel : {user?.email}</Text>
        <Input
          label="Nouvel email"
          value={form.newEmail}
          onChangeText={(v) => setForm((f) => ({ ...f, newEmail: v }))}
          placeholder="nouveau@email.com"
          keyboardType="email-address"
          autoCapitalize="none"
          leftIcon={<Ionicons name="mail-outline" size={18} color={colors.gray[400]} />}
        />
        {form.newEmail.length > 0 && (
          <Input
            label="Mot de passe actuel (requis)"
            value={form.emailPassword}
            onChangeText={(v) => setForm((f) => ({ ...f, emailPassword: v }))}
            secureTextEntry
            placeholder="••••••••"
            leftIcon={<Ionicons name="lock-closed-outline" size={18} color={colors.gray[400]} />}
          />
        )}
      </BottomModal>

      {/* Modal notifications */}
      <BottomModal
        visible={showNotifModal}
        title="Notifications"
        onClose={() => setShowNotifModal(false)}
        onConfirm={() => setShowNotifModal(false)}
        confirmLabel="Fermer"
      >
        {([
          { key: 'appointments', label: 'Rendez-vous',         sub: 'Alertes avant chaque RDV vétérinaire', icon: 'calendar-outline' },
          { key: 'reminders',    label: 'Rappels personnalisés', sub: 'Vos rappels créés manuellement',       icon: 'notifications-outline' },
          { key: 'vaccines',     label: 'Vaccins',              sub: 'Rappels de renouvellement vaccinal',    icon: 'shield-checkmark-outline' },
          { key: 'treatments',   label: 'Traitements',          sub: 'Antiparasitaires et vermifuges',        icon: 'medkit-outline' },
        ] as { key: keyof NotifPrefs; label: string; sub: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[]).map((item) => (
          <View key={item.key} style={s.notifRow}>
            <View style={[s.notifIcon, { backgroundColor: notifPrefs[item.key] ? colors.greenLight : '#F4EFE7' }]}>
              <Ionicons name={item.icon} size={19} color={notifPrefs[item.key] ? colors.greenDark : '#8E877D'} />
            </View>
            <View style={s.notifText}>
              <Text style={s.notifLabel}>{item.label}</Text>
              <Text style={s.notifSub}>{item.sub}</Text>
            </View>
            <Switch
              value={notifPrefs[item.key]}
              onValueChange={() => toggleNotif(item.key)}
              trackColor={{ false: '#E5DFD6', true: colors.green }}
              thumbColor={colors.white}
            />
          </View>
        ))}

        <Pressable
          onPress={handleTestNotification}
          disabled={testingNotif}
          style={({ pressed }) => [s.testNotifBtn, pressed && { opacity: 0.75 }]}
        >
          <Ionicons name="notifications-outline" size={18} color={colors.white} />
          <Text style={s.testNotifText}>
            {testingNotif ? 'Envoi en cours…' : 'Tester une notification'}
          </Text>
        </Pressable>
      </BottomModal>

      {/* Modal changement de mot de passe */}
      <BottomModal
        visible={showPwdModal}
        title="Changer le mot de passe"
        onClose={() => { setShowPwdModal(false); setPwdForm({ current: '', next: '', confirm: '' }) }}
        onConfirm={handleChangePassword}
        saving={pwdSaving}
        confirmLabel="Mettre à jour"
      >
        <Input
          label="Mot de passe actuel"
          value={pwdForm.current}
          onChangeText={(v) => setPwdForm((f) => ({ ...f, current: v }))}
          secureTextEntry
          placeholder="••••••••"
          leftIcon={<Ionicons name="lock-closed-outline" size={18} color={colors.gray[400]} />}
        />
        <Input
          label="Nouveau mot de passe"
          value={pwdForm.next}
          onChangeText={(v) => setPwdForm((f) => ({ ...f, next: v }))}
          secureTextEntry
          placeholder="Minimum 8 caractères"
          leftIcon={<Ionicons name="lock-open-outline" size={18} color={colors.gray[400]} />}
        />
        <Input
          label="Confirmer le mot de passe"
          value={pwdForm.confirm}
          onChangeText={(v) => setPwdForm((f) => ({ ...f, confirm: v }))}
          secureTextEntry
          placeholder="Répétez le nouveau mot de passe"
          leftIcon={<Ionicons name="checkmark-circle-outline" size={18} color={colors.gray[400]} />}
        />
      </BottomModal>

      {/* Suppression du compte */}
      <BottomModal
        visible={showDeleteModal}
        title="Supprimer mon compte"
        onClose={() => { setShowDeleteModal(false); setDeletePwd('') }}
        onConfirm={handleDeleteAccount}
        saving={deleting}
        confirmLabel="Continuer"
      >
        <View style={s.deleteWarning}>
          <Ionicons name="alert-circle" size={20} color={colors.red} />
          <Text style={s.deleteWarningText}>
            Cette action est définitive. Vos animaux, carnets de santé, rendez-vous,
            dépenses et conversations seront supprimés et ne pourront pas être récupérés.
          </Text>
        </View>
        {user?.hasPassword !== false && (
          <Input
            label="Confirmez avec votre mot de passe"
            value={deletePwd}
            onChangeText={setDeletePwd}
            secureTextEntry
            placeholder="••••••••"
            leftIcon={<Ionicons name="lock-closed-outline" size={18} color={colors.gray[400]} />}
          />
        )}
      </BottomModal>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAF7F2' },
  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: 118, gap: 22 },

  pageTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1A1614',
    letterSpacing: -0.6,
  },

  identityCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: '#ECE6DD',
  },
  avatar: {
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#1A1614',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontSize: 19, fontWeight: '700', color: '#FFFFFF' },
  displayName: { fontSize: 16.5, fontWeight: '700', color: '#1A1614', letterSpacing: -0.2 },
  email: { fontSize: 13, color: '#736C64', marginTop: 2 },
  cityRowInline: { flexDirection: 'row', alignItems: 'center', gap: 3, marginTop: 4 },
  cityInlineText: { fontSize: 12, color: '#8E877D', fontWeight: '500' },
  editPill: {
    backgroundColor: '#F4EFE7',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
  },
  editPillText: { fontSize: 12.5, fontWeight: '600', color: '#1A1614' },

  section: { gap: 8 },
  sectionTitle: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#8E877D',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginLeft: 4,
  },
  groupCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#ECE6DD',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 13,
    gap: 12,
  },
  rowPressed: { opacity: 0.65 },
  rowIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F4EFE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowIconDanger: { backgroundColor: '#FDECEC' },
  rowLabel: { flex: 1, fontSize: 14.5, fontWeight: '600', color: '#1A1614' },
  rowLabelDanger: { color: colors.red },
  rowValue: { fontSize: 13, color: '#8E877D', maxWidth: 130, textAlign: 'right' },
  badgePill: {
    backgroundColor: colors.greenLight,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
  },
  badgeText: { fontSize: 11.5, fontWeight: '700', color: colors.greenDark },
  separator: { height: 1, backgroundColor: '#F2EDE6', marginLeft: 60 },

  accountZone: { alignItems: 'center', gap: 14, marginTop: 4 },
  logoutBtn: {
    width: '100%',
    height: 50,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  logoutText: { fontSize: 14.5, fontWeight: '600', color: '#1A1614' },
  deleteLink: { paddingVertical: 4 },
  deleteLinkText: { fontSize: 13, fontWeight: '500', color: '#B85C5C' },

  version: { textAlign: 'center', fontSize: 11.5, color: '#A69F95' },

  // Modals
  cityHint: { fontSize: 11, color: colors.gray[500], marginTop: 6, marginLeft: 2 },
  cityList: { marginTop: 8, backgroundColor: colors.white, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.gray[200], overflow: 'hidden' },
  cityRow: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.gray[100] },
  cityName: { fontSize: 14, fontWeight: '700', color: colors.dark },
  cityMeta: { fontSize: 11, color: colors.gray[500], marginTop: 1 },

  deleteWarning: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: colors.redLight,
    borderRadius: radius.lg,
    padding: 14,
  },
  deleteWarningText: { flex: 1, fontSize: 13, lineHeight: 19, color: colors.red, fontWeight: '500' },

  emailDivider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 },
  emailDividerLine: { flex: 1, height: 1, backgroundColor: colors.gray[200] },
  emailDividerText: { fontSize: 12, fontWeight: '700', color: colors.gray[400], textTransform: 'uppercase', letterSpacing: 0.5 },
  emailCurrent: { fontSize: 12, color: colors.gray[400], marginTop: -4 },

  testNotifBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: '#1A1614',
    borderRadius: 999,
    paddingVertical: 14,
    marginTop: 8,
  },
  testNotifText: { fontSize: 14.5, fontWeight: '700', color: colors.white },

  notifRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 4 },
  notifIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  notifText: { flex: 1 },
  notifLabel: { fontSize: 14.5, fontWeight: '600', color: '#1A1614' },
  notifSub: { fontSize: 12, color: '#8E877D', marginTop: 2 },
})
