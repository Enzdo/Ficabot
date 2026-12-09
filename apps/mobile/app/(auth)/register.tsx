import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  Animated,
  Keyboard,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useAuthStore } from '@/stores/auth'
import { usePetsStore } from '@/stores/pets'
import { isAppleAuthAvailable, signInWithApple, signInWithGoogle } from '@/services/socialAuth'
import { colors, radius, shadow } from '@/constants/theme'

const BG = '#FAF7F2'
const TOTAL_STEPS = 4

type Species = 'dog' | 'cat' | 'nac'

const SPECIES_OPTIONS: Array<{ id: Species; label: string }> = [
  { id: 'dog', label: 'Chien' },
  { id: 'cat', label: 'Chat' },
  { id: 'nac', label: 'NAC' },
]

const GOAL_OPTIONS = [
  { id: 'reminders', label: 'Ne plus oublier ses vaccins et rappels' },
  { id: 'records', label: 'Garder son carnet et ses ordonnances' },
  { id: 'vet', label: 'Recevoir les comptes rendus du vétérinaire' },
  { id: 'weight', label: 'Suivre son poids et sa forme' },
]

export default function RegisterScreen() {
  const register = useAuthStore((s) => s.register)
  const createPet = usePetsStore((s) => s.createPet)

  const [step, setStep] = useState(0)
  const [petName, setPetName] = useState('')
  const [petSpecies, setPetSpecies] = useState<Species>('dog')
  const [goals, setGoals] = useState<string[]>(['reminders', 'records'])
  const [firstName, setFirstName] = useState('')
  const [lastName, setLastName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [socialLoading, setSocialLoading] = useState<'apple' | 'google' | null>(null)
  const [appleAvailable, setAppleAvailable] = useState(Platform.OS === 'ios')
  const [error, setError] = useState('')

  useEffect(() => {
    isAppleAuthAvailable().then(setAppleAvailable)
  }, [])

  const progressAnim = useRef(new Animated.Value(1 / TOTAL_STEPS)).current
  const stepFade = useRef(new Animated.Value(1)).current
  const stepSlide = useRef(new Animated.Value(0)).current

  useEffect(() => {
    Animated.timing(progressAnim, {
      toValue: (step + 1) / TOTAL_STEPS,
      duration: 280,
      useNativeDriver: false,
    }).start()
  }, [step, progressAnim])

  const transitionTo = (nextStep: number, direction: 1 | -1) => {
    setError('')
    Haptics.selectionAsync()
    stepFade.setValue(0)
    stepSlide.setValue(direction * 24)
    setStep(nextStep)
    Animated.parallel([
      Animated.timing(stepFade, {
        toValue: 1,
        duration: 240,
        useNativeDriver: true,
      }),
      Animated.spring(stepSlide, {
        toValue: 0,
        tension: 95,
        friction: 13,
        useNativeDriver: true,
      }),
    ]).start()
  }

  const handleBack = () => {
    if (step === 0) {
      router.replace('/onboarding')
      return
    }
    transitionTo(step - 1, -1)
  }

  const toggleGoal = (id: string) => {
    Haptics.selectionAsync()
    setGoals((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    )
  }

  const cleanPetName = petName.trim() || 'ton animal'

  const canContinue = () => {
    if (step === 0) return petName.trim().length >= 1
    if (step === 1) return goals.length >= 1
    if (step === 2) return firstName.trim().length >= 1
    return email.trim().length >= 4 && password.length >= 8
  }

  const handleNext = () => {
    if (!canContinue()) return
    Keyboard.dismiss()
    if (step < TOTAL_STEPS - 1) {
      transitionTo(step + 1, 1)
    } else {
      handleRegister()
    }
  }

  const handleRegister = async () => {
    if (!email.trim() || !password) {
      setError('Renseigne ton email et un mot de passe.')
      return
    }
    if (password.length < 8) {
      setError('Le mot de passe doit contenir au moins 8 caractères.')
      return
    }

    setError('')
    setLoading(true)
    const result = await register({
      email: email.trim().toLowerCase(),
      password,
      firstName: firstName.trim() || undefined,
      lastName: lastName.trim() || undefined,
    })

    if (!result.success) {
      setLoading(false)
      setError(result.message ?? "Impossible de créer le compte pour l'instant.")
      return
    }

    // Crée tout de suite le carnet de l'animal saisi à l'étape 1
    if (petName.trim()) {
      try {
        await createPet({
          name: petName.trim(),
          species: petSpecies,
        } as any)
      } catch {
        // Non bloquant : l'utilisateur pourra toujours l'ajouter depuis l'accueil
      }
    }

    setLoading(false)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    router.replace('/(tabs)')
  }

  const handleSocialRegister = async (provider: 'apple' | 'google') => {
    if (loading || socialLoading) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setError('')
    setSocialLoading(provider)

    const result = provider === 'apple' ? await signInWithApple() : await signInWithGoogle()

    if (!result.success) {
      setSocialLoading(null)
      if (!result.cancelled && result.message) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
        setError(result.message)
      }
      return
    }

    if (petName.trim()) {
      try {
        await createPet({
          name: petName.trim(),
          species: petSpecies,
        } as any)
      } catch {
        // Non bloquant
      }
    }

    setSocialLoading(null)
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
    router.replace('/(tabs)')
  }

  const progressWidth = progressAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', '100%'],
  })

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
      <StatusBar barStyle="dark-content" backgroundColor={BG} />

      {/* En-tête minimaliste : retour + barre de progression fine */}
      <View style={styles.topBar}>
        <Pressable onPress={handleBack} hitSlop={12} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={20} color={colors.dark} />
        </Pressable>

        <View style={styles.progressTrack}>
          <Animated.View style={[styles.progressFill, { width: progressWidth }]} />
        </View>

        <Text style={styles.stepCounter}>
          {step + 1}/{TOTAL_STEPS}
        </Text>
      </View>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <Animated.View
            style={[
              styles.stepWrap,
              { opacity: stepFade, transform: [{ translateX: stepSlide }] },
            ]}
          >
            {/* ════════════ ÉTAPE 1 : NOM & ESPÈCE DE L'ANIMAL ════════════ */}
            {step === 0 && (
              <View style={styles.block}>
                <Text style={styles.title}>Comment s’appelle{'\n'}ton compagnon ?</Text>
                <Text style={styles.subtitle}>
                  On crée son carnet tout de suite. Tu pourras en ajouter d’autres ensuite.
                </Text>

                <TextInput
                  value={petName}
                  onChangeText={setPetName}
                  placeholder="Ex. Milo, Nala…"
                  placeholderTextColor={colors.gray[400]}
                  autoFocus
                  autoCapitalize="words"
                  returnKeyType="next"
                  onSubmitEditing={handleNext}
                  style={styles.bigInput}
                />

                <View style={styles.speciesRow}>
                  {SPECIES_OPTIONS.map((sp) => {
                    const active = petSpecies === sp.id
                    return (
                      <Pressable
                        key={sp.id}
                        onPress={() => {
                          Haptics.selectionAsync()
                          setPetSpecies(sp.id)
                        }}
                        style={[styles.speciesPill, active && styles.speciesPillActive]}
                      >
                        <Text style={[styles.speciesText, active && styles.speciesTextActive]}>
                          {sp.label}
                        </Text>
                      </Pressable>
                    )
                  })}
                </View>
              </View>
            )}

            {/* ════════════ ÉTAPE 2 : BESOIN PRINCIPAL ════════════ */}
            {step === 1 && (
              <View style={styles.block}>
                <Text style={styles.title}>
                  Ce qui compte le plus{'\n'}pour {cleanPetName} ?
                </Text>
                <Text style={styles.subtitle}>
                  Sélectionne une ou plusieurs priorités pour adapter son espace.
                </Text>

                <View style={styles.optionList}>
                  {GOAL_OPTIONS.map((item) => {
                    const active = goals.includes(item.id)
                    return (
                      <Pressable
                        key={item.id}
                        onPress={() => toggleGoal(item.id)}
                        style={[styles.optionRow, active && styles.optionRowActive]}
                      >
                        <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                          {item.label}
                        </Text>
                        <View style={[styles.checkDot, active && styles.checkDotActive]}>
                          {active && <Ionicons name="checkmark" size={14} color={colors.white} />}
                        </View>
                      </Pressable>
                    )
                  })}
                </View>
              </View>
            )}

            {/* ════════════ ÉTAPE 3 : PRÉNOM DU PROPRIÉTAIRE ════════════ */}
            {step === 2 && (
              <View style={styles.block}>
                <Text style={styles.title}>Et comment{'\n'}tu t’appelles ?</Text>
                <Text style={styles.subtitle}>
                  Utile pour que ton vétérinaire t’identifie quand tu partages le carnet de {cleanPetName}.
                </Text>

                <View style={styles.fields}>
                  <TextInput
                    value={firstName}
                    onChangeText={setFirstName}
                    placeholder="Ton prénom"
                    placeholderTextColor={colors.gray[400]}
                    autoFocus
                    autoCapitalize="words"
                    returnKeyType="next"
                    style={styles.fieldInput}
                  />
                  <TextInput
                    value={lastName}
                    onChangeText={setLastName}
                    placeholder="Ton nom (facultatif)"
                    placeholderTextColor={colors.gray[400]}
                    autoCapitalize="words"
                    returnKeyType="done"
                    onSubmitEditing={handleNext}
                    style={styles.fieldInput}
                  />
                </View>
              </View>
            )}

            {/* ════════════ ÉTAPE 4 : SAUVEGARDE DU CARNET (EMAIL + MDP) ════════════ */}
            {step === 3 && (
              <View style={styles.block}>
                <View style={styles.readyBadge}>
                  <View style={styles.readyDot} />
                  <Text style={styles.readyBadgeText}>Carnet de {cleanPetName} prêt</Text>
                </View>

                <Text style={styles.title}>
                  Crée ton accès{'\n'}pour le sauvegarder.
                </Text>
                <Text style={styles.subtitle}>
                  Gratuit, privé et sans publicité. Tu retrouveras tout sur ton téléphone.
                </Text>

                {error ? (
                  <View style={styles.errorBox}>
                    <Ionicons name="alert-circle-outline" size={16} color={colors.red} />
                    <Text style={styles.errorText}>{error}</Text>
                  </View>
                ) : null}

                <View style={styles.socialStack}>
                  {appleAvailable && (
                    <Pressable
                      onPress={() => handleSocialRegister('apple')}
                      disabled={loading || socialLoading !== null}
                      style={({ pressed }) => [
                        styles.appleBtn,
                        pressed && styles.pressed,
                        (loading || socialLoading !== null) && { opacity: 0.55 },
                      ]}
                    >
                      {socialLoading === 'apple' ? (
                        <ActivityIndicator size="small" color="#FFFFFF" />
                      ) : (
                        <>
                          <Ionicons name="logo-apple" size={18} color="#FFFFFF" />
                          <Text style={styles.appleBtnText}>Continuer avec Apple</Text>
                        </>
                      )}
                    </Pressable>
                  )}

                  <Pressable
                    onPress={() => handleSocialRegister('google')}
                    disabled={loading || socialLoading !== null}
                    style={({ pressed }) => [
                      styles.googleBtn,
                      pressed && styles.pressed,
                      (loading || socialLoading !== null) && { opacity: 0.55 },
                    ]}
                  >
                    {socialLoading === 'google' ? (
                      <ActivityIndicator size="small" color="#1A1614" />
                    ) : (
                      <>
                        <Ionicons name="logo-google" size={16} color="#1A1614" />
                        <Text style={styles.googleBtnText}>Continuer avec Google</Text>
                      </>
                    )}
                  </Pressable>
                </View>

                <View style={styles.socialDivider}>
                  <View style={styles.socialDividerLine} />
                  <Text style={styles.socialDividerText}>ou par e-mail</Text>
                  <View style={styles.socialDividerLine} />
                </View>

                <View style={styles.fields}>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="Adresse email"
                    placeholderTextColor={colors.gray[400]}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    returnKeyType="next"
                    style={styles.fieldInput}
                  />

                  <View style={styles.passwordWrap}>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      placeholder="Mot de passe (8 caractères min.)"
                      placeholderTextColor={colors.gray[400]}
                      secureTextEntry={!showPassword}
                      returnKeyType="done"
                      onSubmitEditing={handleRegister}
                      style={[styles.fieldInput, { paddingRight: 48 }]}
                    />
                    <Pressable
                      onPress={() => setShowPassword((v) => !v)}
                      hitSlop={10}
                      style={styles.eyeBtn}
                    >
                      <Ionicons
                        name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                        size={19}
                        color={colors.gray[500]}
                      />
                    </Pressable>
                  </View>
                </View>

                <Text style={styles.legal}>
                  En continuant, tu acceptes notre{' '}
                  <Text
                    style={styles.legalLink}
                    onPress={() => Linking.openURL('https://ficana.fr/confidentialite').catch(() => {})}
                  >
                    politique de confidentialité
                  </Text>{' '}
                  et nos{' '}
                  <Text
                    style={styles.legalLink}
                    onPress={() => Linking.openURL('https://ficana.fr/mentions-legales').catch(() => {})}
                  >
                    mentions légales
                  </Text>
                  .
                </Text>
              </View>
            )}
          </Animated.View>
        </ScrollView>

        {/* Pied de page fixe */}
        <View style={styles.footer}>
          <Pressable
            onPress={handleNext}
            disabled={!canContinue() || loading}
            style={({ pressed }) => [
              styles.primaryBtn,
              step === TOTAL_STEPS - 1 ? styles.primaryBtnGreen : styles.primaryBtnDark,
              step === TOTAL_STEPS - 1 ? shadow.green : shadow.md,
              (!canContinue() || loading) && styles.primaryBtnDisabled,
              pressed && canContinue() && !loading && styles.pressed,
            ]}
          >
            <Text style={styles.primaryBtnText}>
              {loading
                ? 'Préparation du carnet…'
                : step === TOTAL_STEPS - 1
                  ? `Ouvrir le carnet de ${cleanPetName}`
                  : 'Continuer'}
            </Text>
          </Pressable>

          {step === 0 && (
            <Pressable
              onPress={() => router.replace('/(auth)/login')}
              hitSlop={10}
              style={styles.loginLink}
            >
              <Text style={styles.loginLinkText}>
                Déjà un compte ? <Text style={styles.loginLinkBold}>Se connecter</Text>
              </Text>
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: BG,
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 12,
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F0EAE0',
  },
  progressTrack: {
    flex: 1,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#E5DDD1',
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 2,
    backgroundColor: colors.green,
  },
  stepCounter: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.gray[500],
    width: 28,
    textAlign: 'right',
  },

  scroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 24,
  },
  stepWrap: {
    flex: 1,
  },
  block: {
    alignItems: 'center',
  },
  readyBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: colors.greenLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.full,
    marginBottom: 16,
  },
  readyDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.green,
  },
  readyBadgeText: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.greenDark,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: colors.dark,
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.gray[500],
    textAlign: 'center',
    marginBottom: 32,
    paddingHorizontal: 8,
  },

  /* ── Étape 1 ── */
  bigInput: {
    width: '100%',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#E2D9CC',
    borderRadius: 18,
    paddingVertical: 18,
    paddingHorizontal: 20,
    fontSize: 20,
    fontWeight: '700',
    color: colors.dark,
    textAlign: 'center',
    marginBottom: 18,
  },
  speciesRow: {
    flexDirection: 'row',
    gap: 10,
    width: '100%',
  },
  speciesPill: {
    flex: 1,
    paddingVertical: 13,
    borderRadius: radius.full,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#E2D9CC',
    alignItems: 'center',
  },
  speciesPillActive: {
    borderColor: colors.dark,
    backgroundColor: colors.dark,
  },
  speciesText: {
    fontSize: 14.5,
    fontWeight: '700',
    color: colors.dark,
  },
  speciesTextActive: {
    color: colors.white,
  },

  /* ── Étape 2 ── */
  optionList: {
    width: '100%',
    gap: 10,
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#E2D9CC',
    borderRadius: 16,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  optionRowActive: {
    borderColor: colors.dark,
  },
  optionLabel: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: colors.gray[700],
  },
  optionLabelActive: {
    color: colors.dark,
    fontWeight: '700',
  },
  checkDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#D4CBBF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkDotActive: {
    borderColor: colors.green,
    backgroundColor: colors.green,
  },

  /* ── Étapes 3 & 4 ── */
  fields: {
    width: '100%',
    gap: 12,
  },
  fieldInput: {
    width: '100%',
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: '#E2D9CC',
    borderRadius: 16,
    paddingVertical: 15,
    paddingHorizontal: 16,
    fontSize: 15.5,
    color: colors.dark,
  },
  passwordWrap: {
    position: 'relative',
    width: '100%',
  },
  eyeBtn: {
    position: 'absolute',
    right: 14,
    top: 16,
  },
  errorBox: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: colors.redLight,
    borderRadius: 14,
    padding: 12,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    fontSize: 13,
    color: colors.red,
    fontWeight: '600',
  },
  legal: {
    fontSize: 12,
    lineHeight: 18,
    color: colors.gray[500],
    textAlign: 'center',
    marginTop: 18,
    paddingHorizontal: 8,
  },
  legalLink: {
    color: colors.dark,
    fontWeight: '600',
    textDecorationLine: 'underline',
  },

  /* ── Footer ── */
  footer: {
    paddingHorizontal: 24,
    paddingTop: 10,
    paddingBottom: 12,
    backgroundColor: BG,
    gap: 12,
  },
  primaryBtn: {
    paddingVertical: 16,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnDark: {
    backgroundColor: colors.dark,
  },
  primaryBtnGreen: {
    backgroundColor: colors.green,
  },
  primaryBtnDisabled: {
    opacity: 0.4,
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.white,
  },
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
  loginLink: {
    alignItems: 'center',
    paddingVertical: 4,
  },
  loginLinkText: {
    fontSize: 13.5,
    color: colors.gray[500],
  },
  loginLinkBold: {
    fontWeight: '700',
    color: colors.dark,
  },
  socialStack: {
    width: '100%',
    gap: 10,
    marginTop: 20,
  },
  appleBtn: {
    width: '100%',
    height: 52,
    borderRadius: radius.full,
    backgroundColor: '#1A1614',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 18,
  },
  appleBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  googleBtn: {
    width: '100%',
    height: 52,
    borderRadius: radius.full,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 9,
    paddingHorizontal: 18,
  },
  googleBtnText: {
    color: '#1A1614',
    fontSize: 15,
    fontWeight: '600',
  },
  socialDivider: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 18,
  },
  socialDividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E6E0D7',
  },
  socialDividerText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#8E877D',
  },
})
