import { useEffect, useMemo, useState } from 'react'
import { ActivityIndicator, Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { Redirect, router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useAuthStore } from '@/stores/auth'
import { Button } from '@/components/ui/Button'
import { colors, radius, shadow } from '@/constants/theme'
import { PAYWALL_VISIBLE } from '@/constants/features'
import {
  configurePurchases,
  getCurrentOffering,
  purchasePackage,
  restorePurchases,
  type PurchasesOffering,
  type PurchasesPackage,
} from '@/services/purchases'

type PlanKey = 'monthly' | 'quarterly'

interface PlanDisplay {
  id: PlanKey
  label: string
  price: string
  sub: string
  badge?: string
  rcPackage?: PurchasesPackage
}

const FALLBACK_PLANS: PlanDisplay[] = [
  { id: 'monthly', label: 'Mensuel', price: '4,99 €', sub: '/ mois' },
  { id: 'quarterly', label: 'Trimestriel', price: '9,99 €', sub: '/ trimestre', badge: '−33 %' },
]

const FEATURES: { icon: React.ComponentProps<typeof Ionicons>['name']; title: string; desc: string }[] = [
  { icon: 'chatbubble-ellipses-outline', title: 'Assistant santé illimité', desc: 'Réponses adaptées à la race, l’âge et au poids' },
  { icon: 'medkit-outline', title: 'Pré-diagnostic guidé', desc: 'Analyse structurée des symptômes et niveau d’urgence' },
  { icon: 'scan-outline', title: 'Scan du carnet de santé', desc: 'Numérisation automatique de vos pages et ordonnances' },
  { icon: 'camera-outline', title: 'Analyse photo', desc: 'Partagez une photo pour obtenir un premier repère' },
  { icon: 'book-outline', title: 'Programme d’éducation', desc: 'Plan personnalisé sur 4 semaines selon son profil' },
]

function findPackageForPlan(offering: PurchasesOffering | null, key: PlanKey): PurchasesPackage | undefined {
  if (!offering) return undefined
  if (key === 'monthly') {
    return (
      offering.monthly ??
      offering.availablePackages.find(
        (p) => p.identifier === '$rc_monthly' || p.product.identifier.includes('monthly')
      )
    )
  }
  return (
    offering.threeMonth ??
    offering.annual ??
    offering.availablePackages.find(
      (p) =>
        p.identifier === '$rc_three_month' ||
        p.identifier === '$rc_annual' ||
        p.product.identifier.includes('quarterly') ||
        p.product.identifier.includes('annual')
    )
  )
}

export default function PaywallScreen() {
  const params = useLocalSearchParams<{ feature?: string }>()
  const { user, fetchMe, updateUser } = useAuthStore()
  const [selectedPlan, setSelectedPlan] = useState<PlanKey>('quarterly')
  const [offering, setOffering] = useState<PurchasesOffering | null>(null)
  const [loadingOfferings, setLoadingOfferings] = useState(true)
  const [busy, setBusy] = useState(false)
  const [restoring, setRestoring] = useState(false)

  useEffect(() => {
    let active = true
    ;(async () => {
      await configurePurchases(user?.id)
      const current = await getCurrentOffering()
      if (active) {
        setOffering(current)
        setLoadingOfferings(false)
      }
    })()
    return () => {
      active = false
    }
  }, [user?.id])

  const plans = useMemo<PlanDisplay[]>(() => {
    return FALLBACK_PLANS.map((base) => {
      const pkg = findPackageForPlan(offering, base.id)
      if (!pkg) return base
      const isAnnual = pkg.identifier === '$rc_annual' || pkg.product.identifier.includes('annual')
      return {
        ...base,
        label: isAnnual ? 'Annuel' : base.label,
        price: pkg.product.priceString || base.price,
        sub: isAnnual ? '/ an' : base.sub,
        rcPackage: pkg,
      }
    })
  }, [offering])

  const currentPlan = plans.find((p) => p.id === selectedPlan) ?? plans[0]

  // Filet de sécurité : écran inaccessible tant que le paywall est masqué.
  if (!PAYWALL_VISIBLE) return <Redirect href="/(tabs)" />

  const handlePurchase = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    if (!currentPlan.rcPackage) {
      Alert.alert(
        'Offre indisponible',
        'Les abonnements App Store / Google Play ne sont pas encore synchronisés sur cet appareil. Réessayez dans un instant.'
      )
      return
    }

    setBusy(true)
    const result = await purchasePackage(currentPlan.rcPackage)
    setBusy(false)

    if (result.cancelled) return

    if (result.success) {
      if (user) {
        await updateUser({ ...user, isPremium: true })
      }
      fetchMe().catch(() => {})
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      Alert.alert('Ficana Premium activé', 'Toutes les fonctionnalités sont désormais débloquées.', [
        { text: 'Continuer', onPress: () => router.back() },
      ])
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      Alert.alert('Paiement non finalisé', result.message ?? 'Veuillez réessayer.')
    }
  }

  const handleRestore = async () => {
    Haptics.selectionAsync()
    setRestoring(true)
    const result = await restorePurchases()
    setRestoring(false)

    if (result.success) {
      if (user) {
        await updateUser({ ...user, isPremium: true })
      }
      fetchMe().catch(() => {})
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      Alert.alert('Achats restaurés', result.message ?? 'Votre accès Premium est actif.', [
        { text: 'OK', onPress: () => router.back() },
      ])
    } else {
      Alert.alert('Restauration', result.message ?? 'Aucun abonnement actif trouvé.')
    }
  }

  return (
    <SafeAreaView style={s.safe} edges={['top']}>
      <View style={s.header}>
        <Pressable onPress={handleRestore} disabled={restoring || busy} style={s.restoreTopBtn}>
          <Text style={s.restoreTopText}>{restoring ? 'Restauration…' : 'Restaurer'}</Text>
        </Pressable>
        <Pressable onPress={() => router.back()} style={s.closeBtn} accessibilityLabel="Fermer">
          <Ionicons name="close" size={20} color={colors.dark} />
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
        <View style={s.hero}>
          <View style={s.badgePill}>
            <Text style={s.badgePillText}>FICANA PREMIUM</Text>
          </View>
          <Text style={s.heroTitle}>Tout son suivi santé,{'\n'}sans limite.</Text>
          <Text style={s.heroSub}>
            Assistant 24h/24, scan du carnet, analyse photo et programme d’éducation inclus.
          </Text>
        </View>

        {params.feature ? (
          <View style={s.contextNote}>
            <Ionicons name="lock-closed-outline" size={15} color={colors.greenDark} />
            <Text style={s.contextNoteText}>
              {params.feature === 'chat'
                ? 'L’assistant santé illimité est inclus dans Ficana Premium.'
                : params.feature === 'prediag'
                  ? 'Le pré-diagnostic guidé est inclus dans Ficana Premium.'
                  : params.feature === 'scan'
                    ? 'Le scan du carnet de santé est inclus dans Ficana Premium.'
                    : params.feature === 'training'
                      ? 'Le plan d’éducation sur 4 semaines est inclus dans Ficana Premium.'
                      : 'Cette fonctionnalité est incluse dans Ficana Premium.'}
            </Text>
          </View>
        ) : null}

        <View style={s.featureList}>
          {FEATURES.map((f, idx) => (
            <View key={f.title} style={[s.featureRow, idx > 0 && s.featureRowBorder]}>
              <View style={s.featureIconWrap}>
                <Ionicons name={f.icon} size={18} color={colors.greenDark} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={s.featureTitle}>{f.title}</Text>
                <Text style={s.featureDesc}>{f.desc}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={s.plansSection}>
          <Text style={s.sectionTitle}>Choisissez votre formule</Text>
          {loadingOfferings ? (
            <ActivityIndicator size="small" color={colors.greenDark} style={{ marginVertical: 12 }} />
          ) : null}
          <View style={s.plansList}>
            {plans.map((plan) => {
              const active = selectedPlan === plan.id
              return (
                <Pressable
                  key={plan.id}
                  onPress={() => {
                    Haptics.selectionAsync()
                    setSelectedPlan(plan.id)
                  }}
                  style={[s.planCard, active && s.planCardActive]}
                >
                  {plan.badge ? (
                    <View style={s.planBadge}>
                      <Text style={s.planBadgeText}>{plan.badge}</Text>
                    </View>
                  ) : null}
                  <View style={{ flex: 1 }}>
                    <Text style={[s.planLabel, active && s.planLabelActive]}>{plan.label}</Text>
                    <Text style={s.planPriceRow}>
                      <Text style={[s.planPrice, active && s.planPriceActive]}>{plan.price}</Text>
                      <Text style={s.planSub}> {plan.sub}</Text>
                    </Text>
                  </View>
                  <View style={[s.radio, active && s.radioActive]}>
                    {active ? <View style={s.radioDot} /> : null}
                  </View>
                </Pressable>
              )
            })}
          </View>
        </View>

        <Button
          title={busy ? 'Traitement…' : `Continuer · ${currentPlan.price} ${currentPlan.sub}`}
          onPress={handlePurchase}
          disabled={busy || restoring}
          style={s.cta}
        />

        <Text style={s.legal}>
          Le paiement est débité sur votre compte App Store ou Google Play à la confirmation.
          L’abonnement se renouvelle automatiquement sauf annulation au moins 24 heures avant la fin
          de la période en cours depuis les réglages de votre compte.
        </Text>

        <View style={s.legalLinks}>
          <Pressable onPress={() => Linking.openURL('https://ficana.fr/mentions-legales')}>
            <Text style={s.legalLink}>Conditions d’utilisation</Text>
          </Pressable>
          <Text style={s.legalSep}>·</Text>
          <Pressable onPress={() => Linking.openURL('https://ficana.fr/confidentialite')}>
            <Text style={s.legalLink}>Confidentialité</Text>
          </Pressable>
          <Text style={s.legalSep}>·</Text>
          <Pressable onPress={handleRestore} disabled={restoring || busy}>
            <Text style={s.legalLink}>Restaurer mes achats</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAF7F2' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  restoreTopBtn: { paddingVertical: 6, paddingHorizontal: 4 },
  restoreTopText: { fontSize: 14, fontWeight: '600', color: '#6B645C' },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E9E2D8',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { paddingHorizontal: 20, paddingBottom: 42, gap: 18 },
  hero: { alignItems: 'center', paddingTop: 4, paddingBottom: 4, gap: 10 },
  badgePill: {
    backgroundColor: '#EBF3DE',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
  },
  badgePillText: { fontSize: 11, fontWeight: '800', letterSpacing: 1.2, color: '#5C8A2A' },
  heroTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#1A1614',
    textAlign: 'center',
    lineHeight: 33,
    letterSpacing: -0.6,
  },
  heroSub: {
    fontSize: 14.5,
    color: '#6B645C',
    textAlign: 'center',
    lineHeight: 20,
    paddingHorizontal: 10,
  },
  contextNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#EFF6E4',
    borderWidth: 1,
    borderColor: '#D8E8C0',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: radius.md,
  },
  contextNoteText: { flex: 1, fontSize: 12.5, color: '#2F4815', fontWeight: '600' },
  featureList: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#EAE3D9',
    paddingHorizontal: 16,
    paddingVertical: 4,
    ...shadow.sm,
  },
  featureRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  featureRowBorder: { borderTopWidth: 1, borderTopColor: '#F3EEE6' },
  featureIconWrap: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#F2F7EA',
    alignItems: 'center',
    justifyContent: 'center',
  },
  featureTitle: { fontSize: 14, fontWeight: '700', color: '#1A1614' },
  featureDesc: { fontSize: 12, color: '#787066', marginTop: 2 },
  plansSection: { gap: 10 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#1A1614' },
  plansList: { gap: 10 },
  planCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1.5,
    borderColor: '#E8E1D7',
  },
  planCardActive: { borderColor: '#7EB13F', backgroundColor: '#F4F9EC' },
  planBadge: {
    position: 'absolute',
    top: -9,
    left: 16,
    backgroundColor: '#1A1614',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  planBadgeText: { fontSize: 10, fontWeight: '800', color: '#FFFFFF', letterSpacing: 0.4 },
  planLabel: { fontSize: 14.5, fontWeight: '700', color: '#5C564E' },
  planLabelActive: { color: '#1A1614' },
  planPriceRow: { marginTop: 3 },
  planPrice: { fontSize: 19, fontWeight: '800', color: '#1A1614' },
  planPriceActive: { color: '#3F631A' },
  planSub: { fontSize: 13, color: '#787066', fontWeight: '500' },
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 2,
    borderColor: '#CFC8BE',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioActive: { borderColor: '#7EB13F' },
  radioDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: '#7EB13F' },
  cta: { marginTop: 2 },
  legal: { fontSize: 11, color: '#8A8277', textAlign: 'center', lineHeight: 16 },
  legalLinks: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: -6,
  },
  legalLink: { fontSize: 11.5, fontWeight: '600', color: '#5C564E', textDecorationLine: 'underline' },
  legalSep: { fontSize: 11.5, color: '#B4ACA1' },
})
