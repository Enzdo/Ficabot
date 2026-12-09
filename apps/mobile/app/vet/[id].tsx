import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useVetStore, type VetSummary } from '@/stores/vet'
import { colors } from '@/constants/theme'

const DAY_LABELS: Record<string, string> = {
  monday: 'Lundi',
  tuesday: 'Mardi',
  wednesday: 'Mercredi',
  thursday: 'Jeudi',
  friday: 'Vendredi',
  saturday: 'Samedi',
  sunday: 'Dimanche',
  lundi: 'Lundi',
  mardi: 'Mardi',
  mercredi: 'Mercredi',
  jeudi: 'Jeudi',
  vendredi: 'Vendredi',
  samedi: 'Samedi',
  dimanche: 'Dimanche',
}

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

function formatFullAddress(vet: VetSummary) {
  const parts = [
    vet.address?.trim(),
    [vet.postalCode?.trim(), vet.city?.trim()].filter(Boolean).join(' '),
  ].filter(Boolean)
  // Évite de répéter la ville si elle est déjà dans `address`
  if (parts.length === 2 && parts[0]!.toLowerCase().includes((vet.city ?? '').toLowerCase())) {
    return parts[0]!
  }
  return parts.join(', ')
}

function formatHourValue(val: unknown): string {
  if (!val) return 'Fermé'
  if (typeof val === 'string') return val
  if (typeof val === 'object') {
    const o = val as { closed?: boolean; open?: string; close?: string; start?: string; end?: string }
    if (o.closed) return 'Fermé'
    const from = o.open || o.start
    const to = o.close || o.end
    if (from && to) return `${from} - ${to}`
  }
  return 'Sur rendez-vous'
}

export default function VetDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const vetId = Number(id)

  const {
    links,
    pending,
    searchResults,
    fetchAll,
    acceptInvitation,
    rejectInvitation,
    requestLink,
    setPrimary,
    removeLink,
  } = useVetStore()

  const [busy, setBusy] = useState(false)

  useEffect(() => {
    if (links.length === 0 && pending.length === 0 && searchResults.length === 0) {
      fetchAll()
    }
  }, [links.length, pending.length, searchResults.length, fetchAll])

  const link = links.find((l) => l.veterinarian.id === vetId || l.id === vetId)
  const pendingInv = pending.find((p) => p.veterinarian.id === vetId || p.id === vetId)
  const searchVet = searchResults.find((v) => v.id === vetId)
  const vet: VetSummary | undefined = link?.veterinarian ?? pendingInv?.veterinarian ?? searchVet

  if (!vet) {
    return (
      <SafeAreaView style={s.safe} edges={['top']}>
        <View style={s.topBar}>
          <Pressable onPress={() => router.back()} style={s.backBtn} hitSlop={10}>
            <Ionicons name="chevron-back" size={22} color="#1A1614" />
          </Pressable>
          <Text style={s.topTitle}>Cabinet vétérinaire</Text>
          <View style={s.topSpacer} />
        </View>
        <View style={s.notFound}>
          <Ionicons name="medkit-outline" size={32} color="#9E968B" />
          <Text style={s.notFoundText}>Vétérinaire introuvable</Text>
        </View>
      </SafeAreaView>
    )
  }

  const name = vetDisplayName(vet)
  const fullAddress = formatFullAddress(vet)
  const isAccepted = link?.status === 'accepted'
  const isSentPending = link?.status === 'pending' && link.initiatedBy === 'user'

  const openCall = () => {
    if (!vet.phone) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    Linking.openURL(`tel:${vet.phone.replace(/\s+/g, '')}`).catch(() => {
      Alert.alert('Téléphone', vet.phone!)
    })
  }

  const openMaps = () => {
    const query = [vet.clinicName, fullAddress].filter(Boolean).join(', ')
    if (!query) return
    Haptics.selectionAsync()
    const encoded = encodeURIComponent(query)
    const url =
      Platform.OS === 'ios'
        ? `http://maps.apple.com/?q=${encoded}`
        : `https://www.google.com/maps/search/?api=1&query=${encoded}`
    Linking.openURL(url).catch(() => {
      Alert.alert('Adresse', fullAddress)
    })
  }

  const openEmail = () => {
    if (!vet.email) return
    Haptics.selectionAsync()
    Linking.openURL(`mailto:${vet.email}`).catch(() => {
      Alert.alert('E-mail', vet.email!)
    })
  }

  const openWebsite = () => {
    if (!vet.website) return
    Haptics.selectionAsync()
    const url = vet.website.startsWith('http') ? vet.website : `https://${vet.website}`
    Linking.openURL(url).catch(() => {
      Alert.alert('Site web', vet.website!)
    })
  }

  const openChat = () => {
    if (!link) return
    Haptics.selectionAsync()
    router.push({
      pathname: '/vet/chat/[id]',
      params: { id: String(link.id), name, clinic: vet.clinicName ?? '' },
    })
  }

  const handleSetPrimary = async () => {
    if (!link || link.isPrimary) return
    Haptics.selectionAsync()
    setBusy(true)
    await setPrimary(link.id)
    setBusy(false)
  }

  const handleRemove = () => {
    if (!link) return
    Alert.alert('Retirer ce vétérinaire ?', `${name} n'aura plus accès au suivi partagé.`, [
      { text: 'Annuler', style: 'cancel' },
      {
        text: 'Retirer',
        style: 'destructive',
        onPress: async () => {
          setBusy(true)
          await removeLink(link.id)
          setBusy(false)
          router.back()
        },
      },
    ])
  }

  const handleAccept = async () => {
    if (!pendingInv) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    setBusy(true)
    await acceptInvitation(pendingInv.id)
    setBusy(false)
  }

  const handleReject = async () => {
    if (!pendingInv) return
    setBusy(true)
    await rejectInvitation(pendingInv.id)
    setBusy(false)
    router.back()
  }

  const handleRequest = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setBusy(true)
    const res = await requestLink(vet.id)
    setBusy(false)
    if (res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      Alert.alert('Demande envoyée', `Votre demande a été transmise à ${name}.`)
    } else if (res.message) {
      Alert.alert('Information', res.message)
    }
  }

  const hoursEntries = vet.openingHours && typeof vet.openingHours === 'object'
    ? Object.entries(vet.openingHours)
    : []

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <View style={s.topBar}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [s.backBtn, pressed && { opacity: 0.6 }]}
          hitSlop={10}
        >
          <Ionicons name="chevron-back" size={22} color="#1A1614" />
        </Pressable>
        <Text style={s.topTitle}>Fiche cabinet</Text>
        <View style={s.topSpacer} />
      </View>

      <ScrollView style={s.scroll} contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        {/* Identité */}
        <View style={s.hero}>
          <View style={s.avatar}>
            <Text style={s.avatarText}>{vetInitials(vet)}</Text>
          </View>
          <Text style={s.name}>{name}</Text>
          {vet.clinicName && vet.clinicName !== name ? (
            <Text style={s.clinic}>{vet.clinicName}</Text>
          ) : null}
          {vet.specialization ? (
            <Text style={s.spec}>{vet.specialization}</Text>
          ) : null}
          {isAccepted && link?.isPrimary ? (
            <View style={s.primaryPill}>
              <Text style={s.primaryPillText}>Vétérinaire principal</Text>
            </View>
          ) : null}
        </View>

        {/* Actions directes */}
        <View style={s.actionsGrid}>
          {vet.phone ? (
            <Pressable onPress={openCall} style={({ pressed }) => [s.actionTile, pressed && s.pressed]}>
              <View style={s.actionCircle}>
                <Ionicons name="call-outline" size={19} color="#1A1614" />
              </View>
              <Text style={s.actionLabel}>Appeler</Text>
            </Pressable>
          ) : null}

          {isAccepted ? (
            <>
              <Pressable onPress={openChat} style={({ pressed }) => [s.actionTile, pressed && s.pressed]}>
                <View style={[s.actionCircle, s.actionCircleDark]}>
                  <Ionicons name="chatbubble-outline" size={18} color="#FFFFFF" />
                </View>
                <Text style={s.actionLabel}>Écrire</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  Haptics.selectionAsync()
                  router.push('/(tabs)/appointments')
                }}
                style={({ pressed }) => [s.actionTile, pressed && s.pressed]}
              >
                <View style={s.actionCircle}>
                  <Ionicons name="calendar-outline" size={18} color="#1A1614" />
                </View>
                <Text style={s.actionLabel}>RDV</Text>
              </Pressable>
            </>
          ) : null}

          {fullAddress ? (
            <Pressable onPress={openMaps} style={({ pressed }) => [s.actionTile, pressed && s.pressed]}>
              <View style={s.actionCircle}>
                <Ionicons name="navigate-outline" size={19} color="#1A1614" />
              </View>
              <Text style={s.actionLabel}>Itinéraire</Text>
            </Pressable>
          ) : null}

          {vet.website ? (
            <Pressable onPress={openWebsite} style={({ pressed }) => [s.actionTile, pressed && s.pressed]}>
              <View style={s.actionCircle}>
                <Ionicons name="globe-outline" size={19} color="#1A1614" />
              </View>
              <Text style={s.actionLabel}>Site web</Text>
            </Pressable>
          ) : vet.email ? (
            <Pressable onPress={openEmail} style={({ pressed }) => [s.actionTile, pressed && s.pressed]}>
              <View style={s.actionCircle}>
                <Ionicons name="mail-outline" size={19} color="#1A1614" />
              </View>
              <Text style={s.actionLabel}>E-mail</Text>
            </Pressable>
          ) : null}
        </View>

        {/* Invitation en attente */}
        {pendingInv && (
          <View style={s.inviteCard}>
            <Text style={s.inviteTitle}>Invitation en attente</Text>
            <Text style={s.inviteDesc}>
              {pendingInv.note ||
                'Acceptez cette invitation pour partager le carnet de santé de vos animaux et échanger directement.'}
            </Text>
            <View style={s.inviteRow}>
              <Pressable onPress={handleReject} disabled={busy} style={s.rejectBtn}>
                <Text style={s.rejectBtnText}>Refuser</Text>
              </Pressable>
              <Pressable onPress={handleAccept} disabled={busy} style={s.acceptBtn}>
                {busy ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={s.acceptBtnText}>Accepter</Text>}
              </Pressable>
            </View>
          </View>
        )}

        {/* Coordonnées & localisation */}
        <View style={s.section}>
          <Text style={s.sectionLabel}>Coordonnées</Text>
          <View style={s.card}>
            {fullAddress ? (
              <Pressable onPress={openMaps} style={({ pressed }) => [s.infoRow, pressed && s.pressed]}>
                <View style={s.infoIcon}>
                  <Ionicons name="location-outline" size={18} color="#1A1614" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={s.infoLabel}>Adresse</Text>
                  <Text style={s.infoValue}>{fullAddress}</Text>
                </View>
                <Ionicons name="open-outline" size={16} color="#9E968B" />
              </Pressable>
            ) : null}

            {vet.phone ? (
              <>
                {fullAddress ? <View style={s.hairline} /> : null}
                <Pressable onPress={openCall} style={({ pressed }) => [s.infoRow, pressed && s.pressed]}>
                  <View style={s.infoIcon}>
                    <Ionicons name="call-outline" size={18} color="#1A1614" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.infoLabel}>Téléphone</Text>
                    <Text style={s.infoValue}>{vet.phone}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#C2B9AD" />
                </Pressable>
              </>
            ) : null}

            {vet.email ? (
              <>
                {(fullAddress || vet.phone) ? <View style={s.hairline} /> : null}
                <Pressable onPress={openEmail} style={({ pressed }) => [s.infoRow, pressed && s.pressed]}>
                  <View style={s.infoIcon}>
                    <Ionicons name="mail-outline" size={18} color="#1A1614" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.infoLabel}>E-mail</Text>
                    <Text style={s.infoValue}>{vet.email}</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color="#C2B9AD" />
                </Pressable>
              </>
            ) : null}

            {vet.website ? (
              <>
                {(fullAddress || vet.phone || vet.email) ? <View style={s.hairline} /> : null}
                <Pressable onPress={openWebsite} style={({ pressed }) => [s.infoRow, pressed && s.pressed]}>
                  <View style={s.infoIcon}>
                    <Ionicons name="globe-outline" size={18} color="#1A1614" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={s.infoLabel}>Site web</Text>
                    <Text style={s.infoValue} numberOfLines={1}>{vet.website.replace(/^https?:\/\//, '')}</Text>
                  </View>
                  <Ionicons name="open-outline" size={16} color="#9E968B" />
                </Pressable>
              </>
            ) : null}

            {!fullAddress && !vet.phone && !vet.email && !vet.website ? (
              <View style={s.infoRow}>
                <Text style={s.infoLabel}>Aucune coordonnée renseignée par le cabinet.</Text>
              </View>
            ) : null}
          </View>
        </View>

        {/* Horaires d'ouverture */}
        {hoursEntries.length > 0 && (
          <View style={s.section}>
            <Text style={s.sectionLabel}>Horaires</Text>
            <View style={s.card}>
              {hoursEntries.map(([day, value], idx) => (
                <View key={day}>
                  {idx > 0 && <View style={s.hairline} />}
                  <View style={s.hourRow}>
                    <Text style={s.hourDay}>{DAY_LABELS[day.toLowerCase()] ?? day}</Text>
                    <Text style={s.hourVal}>{formatHourValue(value)}</Text>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* Gestion du lien */}
        <View style={s.footerActions}>
          {isAccepted ? (
            <>
              {!link?.isPrimary && (
                <Pressable
                  onPress={handleSetPrimary}
                  disabled={busy}
                  style={({ pressed }) => [s.secondaryBtn, pressed && s.pressed]}
                >
                  <Ionicons name="star-outline" size={16} color="#1A1614" />
                  <Text style={s.secondaryBtnText}>Définir comme vétérinaire principal</Text>
                </Pressable>
              )}
              <Pressable onPress={handleRemove} disabled={busy} style={s.removeLink} hitSlop={8}>
                <Text style={s.removeLinkText}>Retirer ce vétérinaire</Text>
              </Pressable>
            </>
          ) : isSentPending ? (
            <View style={s.pendingBox}>
              <Text style={s.pendingBoxText}>Demande de liaison en attente de validation par le cabinet.</Text>
            </View>
          ) : !pendingInv ? (
            <Pressable
              onPress={handleRequest}
              disabled={busy}
              style={({ pressed }) => [s.primaryBtn, pressed && s.pressed]}
            >
              {busy ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={s.primaryBtnText}>Relier ce cabinet</Text>
              )}
            </Pressable>
          ) : null}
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
  backBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '700', color: '#1A1614', letterSpacing: -0.2 },
  topSpacer: { width: 38 },

  notFound: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  notFoundText: { fontSize: 15, color: '#736C64' },

  scroll: { flex: 1 },
  content: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 48, gap: 24 },
  pressed: { opacity: 0.72 },

  hero: { alignItems: 'center', paddingTop: 6 },
  avatar: {
    width: 68,
    height: 68,
    borderRadius: 34,
    backgroundColor: '#1A1614',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  avatarText: { fontSize: 24, fontWeight: '700', color: '#FFFFFF' },
  name: { fontSize: 22, fontWeight: '800', color: '#1A1614', letterSpacing: -0.4, textAlign: 'center' },
  clinic: { fontSize: 14.5, color: '#5C564E', marginTop: 4, textAlign: 'center' },
  spec: { fontSize: 13, color: '#8E877D', marginTop: 3, textAlign: 'center' },
  primaryPill: {
    marginTop: 10,
    backgroundColor: colors.greenLight,
    paddingHorizontal: 11,
    paddingVertical: 4,
    borderRadius: 999,
  },
  primaryPillText: { fontSize: 12, fontWeight: '700', color: colors.greenDark },

  actionsGrid: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 10,
  },
  actionTile: {
    flex: 1,
    maxWidth: 92,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#EBE5DC',
    paddingVertical: 13,
    alignItems: 'center',
    gap: 7,
  },
  actionCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F4EFE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionCircleDark: { backgroundColor: '#1A1614' },
  actionLabel: { fontSize: 12, fontWeight: '600', color: '#1A1614' },

  inviteCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#DCE8CE',
    padding: 16,
    gap: 10,
  },
  inviteTitle: { fontSize: 14.5, fontWeight: '700', color: '#1A1614' },
  inviteDesc: { fontSize: 13.5, color: '#5C564E', lineHeight: 20 },
  inviteRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  rejectBtn: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#E5DFD6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rejectBtnText: { fontSize: 14, fontWeight: '600', color: '#5C564E' },
  acceptBtn: {
    flex: 1,
    height: 42,
    borderRadius: 999,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },

  section: { gap: 8 },
  sectionLabel: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#8E877D',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginLeft: 4,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#EBE5DC',
    overflow: 'hidden',
  },
  hairline: { height: 1, backgroundColor: '#F2EDE6', marginLeft: 16 },

  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
  },
  infoIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F4EFE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoLabel: { fontSize: 11.5, color: '#8E877D', fontWeight: '500' },
  infoValue: { fontSize: 14.5, color: '#1A1614', fontWeight: '600', marginTop: 2 },

  hourRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  hourDay: { fontSize: 14, fontWeight: '600', color: '#1A1614' },
  hourVal: { fontSize: 13.5, color: '#5C564E' },

  footerActions: { alignItems: 'center', gap: 14, marginTop: 4 },
  primaryBtn: {
    width: '100%',
    height: 50,
    borderRadius: 999,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  secondaryBtn: {
    width: '100%',
    height: 48,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: { fontSize: 14, fontWeight: '600', color: '#1A1614' },
  removeLink: { paddingVertical: 4 },
  removeLinkText: { fontSize: 13, fontWeight: '500', color: '#B85C5C' },
  pendingBox: {
    width: '100%',
    backgroundColor: '#F4EFE7',
    borderRadius: 14,
    padding: 14,
  },
  pendingBoxText: { fontSize: 13, color: '#5C564E', textAlign: 'center', lineHeight: 19 },
})
