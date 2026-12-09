import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useVetStore, type VetSummary } from '@/stores/vet'
import { colors } from '@/constants/theme'

function vetDisplayName(vet: VetSummary) {
  const full = [vet.firstName, vet.lastName].filter(Boolean).join(' ')
  return full ? `Dr. ${full}` : vet.clinicName || 'Vétérinaire'
}

function vetInitials(vet: VetSummary) {
  if (vet.firstName || vet.lastName) {
    return [vet.firstName?.[0], vet.lastName?.[0]].filter(Boolean).join('').toUpperCase()
  }
  return (vet.clinicName?.[0] ?? 'V').toUpperCase()
}

export default function VetScreen() {
  const {
    links,
    pending,
    searchResults,
    loading,
    searching,
    fetchAll,
    searchVets,
    clearSearch,
    requestLink,
    acceptInvitation,
    rejectInvitation,
    setPrimary,
    removeLink,
  } = useVetStore()

  const [query, setQuery] = useState('')
  const [busyId, setBusyId] = useState<number | null>(null)

  useEffect(() => {
    fetchAll()
  }, [fetchAll])

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) {
      clearSearch()
      return
    }
    const t = setTimeout(() => searchVets(q), 300)
    return () => clearTimeout(t)
  }, [query, searchVets, clearSearch])

  const acceptedLinks = links.filter((l) => l.status === 'accepted')
  const sentPendingLinks = links.filter((l) => l.status === 'pending' && l.initiatedBy === 'user')

  const handleAccept = async (id: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    setBusyId(id)
    const ok = await acceptInvitation(id)
    setBusyId(null)
    if (ok) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    } else {
      Alert.alert('Erreur', "Impossible d'accepter l'invitation pour le moment.")
    }
  }

  const handleReject = (id: number) => {
    Alert.alert('Refuser cette invitation ?', 'Le vétérinaire ne pourra pas accéder aux carnets de vos animaux.', [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Refuser',
        style: 'destructive',
        onPress: async () => {
          setBusyId(id)
          await rejectInvitation(id)
          setBusyId(null)
        },
      },
    ])
  }

  const handleRequest = async (vet: VetSummary) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setBusyId(vet.id)
    const res = await requestLink(vet.id)
    setBusyId(null)
    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setQuery('')
      clearSearch()
      Alert.alert('Demande envoyée', `Votre demande a été transmise à ${vetDisplayName(vet)}.`)
    } else {
      Alert.alert('Information', res.message ?? "Impossible d'envoyer la demande.")
    }
  }

  const handleRemove = (id: number, name: string) => {
    Alert.alert('Retirer ce vétérinaire ?', `${name} n'aura plus accès au suivi partagé.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: () => removeLink(id),
      },
    ])
  }

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      {/* Top bar */}
      <View style={s.topBar}>
        <Pressable
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={({ pressed }) => [s.backBtn, pressed && { opacity: 0.6 }]}
          hitSlop={10}
        >
          <Ionicons name="chevron-back" size={22} color="#1A1614" />
        </Pressable>
        <Text style={s.topTitle}>Mon vétérinaire</Text>
        <View style={s.topSpacer} />
      </View>

      <ScrollView
        style={s.scroll}
        contentContainerStyle={s.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchAll} tintColor={colors.green} />}
      >
        {/* Invitations reçues */}
        {pending.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>Invitations reçues</Text>
            {pending.map((inv) => (
              <View key={inv.id} style={s.inviteCard}>
                <View style={s.vetHeader}>
                  <View style={s.avatarGreen}>
                    <Text style={s.avatarGreenText}>{vetInitials(inv.veterinarian)}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.vetName}>{vetDisplayName(inv.veterinarian)}</Text>
                    {inv.veterinarian.clinicName && (
                      <Text style={s.vetClinic}>{inv.veterinarian.clinicName}</Text>
                    )}
                  </View>
                </View>

                <Text style={s.inviteDesc}>
                  {inv.note ||
                    'Souhaite relier son cabinet à votre compte pour partager le carnet de santé et les comptes-rendus.'}
                </Text>

                <View style={s.inviteActions}>
                  <Pressable
                    onPress={() => handleReject(inv.id)}
                    disabled={busyId === inv.id}
                    style={({ pressed }) => [s.rejectBtn, pressed && { opacity: 0.7 }]}
                  >
                    <Text style={s.rejectBtnText}>Refuser</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => handleAccept(inv.id)}
                    disabled={busyId === inv.id}
                    style={({ pressed }) => [s.acceptBtn, pressed && { opacity: 0.85 }]}
                  >
                    {busyId === inv.id ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={s.acceptBtnText}>Accepter</Text>
                    )}
                  </Pressable>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Vétérinaires reliés */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>Cabinets reliés</Text>

          {acceptedLinks.length === 0 ? (
            <View style={s.emptyCard}>
              <View style={s.emptyIcon}>
                <Ionicons name="medkit-outline" size={24} color="#736C64" />
              </View>
              <Text style={s.emptyTitle}>Aucun vétérinaire relié</Text>
              <Text style={s.emptyDesc}>
                Recherchez votre clinique ci-dessous ou acceptez l'invitation envoyée par votre vétérinaire pour partager le carnet de vos animaux.
              </Text>
            </View>
          ) : (
            acceptedLinks.map((link) => {
              const vet = link.veterinarian
              const name = vetDisplayName(vet)
              return (
                <View key={link.id} style={s.vetCard}>
                  <Pressable
                    onPress={() => {
                      Haptics.selectionAsync()
                      router.push({ pathname: '/vet/[id]', params: { id: String(vet.id) } })
                    }}
                    style={({ pressed }) => [s.vetHeader, pressed && { opacity: 0.7 }]}
                  >
                    <View style={s.avatarDark}>
                      <Text style={s.avatarDarkText}>{vetInitials(vet)}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <View style={s.nameRow}>
                        <Text style={s.vetName} numberOfLines={1}>{name}</Text>
                        {link.isPrimary && (
                          <View style={s.primaryPill}>
                            <Text style={s.primaryPillText}>Principal</Text>
                          </View>
                        )}
                      </View>
                      {vet.clinicName && <Text style={s.vetClinic}>{vet.clinicName}</Text>}
                      {vet.address && <Text style={s.vetMeta}>{vet.address}{vet.city ? `, ${vet.city}` : ''}</Text>}
                    </View>
                    <Ionicons name="chevron-forward" size={16} color="#C2B9AD" />
                  </Pressable>

                  <View style={s.cardActions}>
                    <Pressable
                      onPress={() => {
                        Haptics.selectionAsync()
                        router.push({
                          pathname: '/vet/chat/[id]',
                          params: { id: String(link.id), name, clinic: vet.clinicName ?? '' },
                        })
                      }}
                      style={({ pressed }) => [s.msgBtn, pressed && { opacity: 0.85 }]}
                    >
                      <Ionicons name="chatbubble-outline" size={16} color="#FFFFFF" />
                      <Text style={s.msgBtnText}>Écrire</Text>
                    </Pressable>

                    {vet.phone && (
                      <Pressable
                        onPress={() => Linking.openURL(`tel:${vet.phone}`).catch(() => {})}
                        style={({ pressed }) => [s.iconActionBtn, pressed && { opacity: 0.7 }]}
                        accessibilityLabel="Appeler"
                      >
                        <Ionicons name="call-outline" size={17} color="#1A1614" />
                      </Pressable>
                    )}

                    {!link.isPrimary && (
                      <Pressable
                        onPress={() => {
                          Haptics.selectionAsync()
                          setPrimary(link.id)
                        }}
                        style={({ pressed }) => [s.iconActionBtn, pressed && { opacity: 0.7 }]}
                        accessibilityLabel="Définir comme principal"
                      >
                        <Ionicons name="star-outline" size={17} color="#1A1614" />
                      </Pressable>
                    )}

                    <Pressable
                      onPress={() => handleRemove(link.id, name)}
                      style={({ pressed }) => [s.iconActionBtn, pressed && { opacity: 0.7 }]}
                      accessibilityLabel="Retirer"
                    >
                      <Ionicons name="trash-outline" size={17} color={colors.red} />
                    </Pressable>
                  </View>
                </View>
              )
            })
          )}
        </View>

        {/* Demandes en attente */}
        {sentPendingLinks.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>Demandes en attente</Text>
            {sentPendingLinks.map((link) => (
              <View key={link.id} style={s.pendingRow}>
                <View style={{ flex: 1 }}>
                  <Text style={s.vetName}>{vetDisplayName(link.veterinarian)}</Text>
                  {link.veterinarian.clinicName && (
                    <Text style={s.vetClinic}>{link.veterinarian.clinicName}</Text>
                  )}
                </View>
                <View style={s.pendingPill}>
                  <Text style={s.pendingPillText}>En attente</Text>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* Recherche d'un vétérinaire */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>Relier un cabinet</Text>
          <View style={s.searchBox}>
            <Ionicons name="search-outline" size={18} color="#8E877D" />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Nom du vétérinaire ou de la clinique..."
              placeholderTextColor="#A69F95"
              autoCorrect={false}
              style={s.searchInput}
            />
            {searching ? (
              <ActivityIndicator size="small" color={colors.green} />
            ) : query.length > 0 ? (
              <Pressable onPress={() => { setQuery(''); clearSearch() }} hitSlop={8}>
                <Ionicons name="close-circle" size={18} color="#B4ACA1" />
              </Pressable>
            ) : null}
          </View>

          {query.trim().length >= 2 && !searching && searchResults.length === 0 && (
            <Text style={s.noResults}>
              Aucun cabinet Ficana trouvé pour « {query.trim()} ». Demandez à votre vétérinaire de vous envoyer une invitation depuis son espace Ficana Pro.
            </Text>
          )}

          {searchResults.map((vet) => {
            const alreadyLinked = links.some((l) => l.veterinarian.id === vet.id)
            return (
              <Pressable
                key={vet.id}
                onPress={() => {
                  Haptics.selectionAsync()
                  router.push({ pathname: '/vet/[id]', params: { id: String(vet.id) } })
                }}
                style={({ pressed }) => [s.searchResultCard, pressed && { opacity: 0.78 }]}
              >
                <View style={{ flex: 1 }}>
                  <Text style={s.vetName}>{vetDisplayName(vet)}</Text>
                  {vet.clinicName && <Text style={s.vetClinic}>{vet.clinicName}</Text>}
                  {vet.address && <Text style={s.vetMeta}>{vet.address}</Text>}
                </View>
                {alreadyLinked ? (
                  <View style={s.pendingPill}>
                    <Text style={s.pendingPillText}>Déjà relié</Text>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => handleRequest(vet)}
                    disabled={busyId === vet.id}
                    style={({ pressed }) => [s.linkBtn, pressed && { opacity: 0.85 }]}
                  >
                    {busyId === vet.id ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={s.linkBtnText}>Relier</Text>
                    )}
                  </Pressable>
                )}
              </Pressable>
            )
          })}
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAF7F2' },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  topTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1A1614',
    letterSpacing: -0.2,
  },
  topSpacer: { width: 38 },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 48, gap: 26 },

  section: { gap: 10 },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#8E877D',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginLeft: 2,
  },

  inviteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#DCE8CE',
    gap: 14,
  },
  inviteDesc: {
    fontSize: 13.5,
    color: '#5C564E',
    lineHeight: 20,
  },
  inviteActions: {
    flexDirection: 'row',
    gap: 10,
  },
  rejectBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5DFD6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtnText: { fontSize: 14, fontWeight: '600', color: '#5C564E' },
  acceptBtn: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  vetCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: '#ECE6DD',
    gap: 16,
  },
  vetHeader: { flexDirection: 'row', alignItems: 'center', gap: 13 },
  avatarDark: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#1A1614',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarDarkText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
  avatarGreen: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.greenLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarGreenText: { fontSize: 16, fontWeight: '700', color: colors.greenDark },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  vetName: { fontSize: 15.5, fontWeight: '700', color: '#1A1614', flexShrink: 1 },
  vetClinic: { fontSize: 13.5, color: '#5C564E', marginTop: 2 },
  vetMeta: { fontSize: 12.5, color: '#8E877D', marginTop: 2 },

  primaryPill: {
    backgroundColor: colors.greenLight,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
  },
  primaryPillText: { fontSize: 11, fontWeight: '700', color: colors.greenDark },

  cardActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  msgBtn: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: '#1A1614',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  msgBtnText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
  iconActionBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#F5F1EA',
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    borderColor: '#ECE6DD',
    alignItems: 'center',
    gap: 8,
  },
  emptyIcon: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#F5F1EA',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  emptyTitle: { fontSize: 16, fontWeight: '700', color: '#1A1614' },
  emptyDesc: { fontSize: 13.5, color: '#736C64', textAlign: 'center', lineHeight: 20 },

  pendingRow: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#ECE6DD',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  pendingPill: {
    backgroundColor: '#F5F1EA',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
  },
  pendingPillText: { fontSize: 12, fontWeight: '600', color: '#736C64' },

  searchBox: {
    height: 50,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: { flex: 1, fontSize: 14.5, color: '#1A1614' },
  noResults: { fontSize: 13, color: '#736C64', lineHeight: 19, paddingHorizontal: 4 },

  searchResultCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 15,
    borderWidth: 1,
    borderColor: '#ECE6DD',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  linkBtn: {
    paddingHorizontal: 16,
    height: 36,
    borderRadius: 999,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  linkBtnText: { fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
})
