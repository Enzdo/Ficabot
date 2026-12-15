import { useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { Link, router } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useAuthStore } from '@/stores/auth'
import { isAppleAuthAvailable, signInWithApple, signInWithGoogle } from '@/services/socialAuth'
import { colors } from '@/constants/theme'

export default function LoginScreen() {
  const login = useAuthStore((s) => s.login)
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

  const busy = loading || socialLoading !== null

  const handleLogin = async () => {
    const trimmed = email.trim()
    if (!trimmed || !password) {
      setError('Renseignez votre e-mail et votre mot de passe.')
      return
    }
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setLoading(true)
    setError('')
    const result = await login(trimmed, password)
    setLoading(false)
    if (result.success) {
      router.replace('/')
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      setError(result.message ?? 'Identifiants invalides')
    }
  }

  const handleApple = async () => {
    if (busy) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setSocialLoading('apple')
    setError('')
    const result = await signInWithApple()
    setSocialLoading(null)
    if (result.success) {
      router.replace('/')
    } else if (!result.cancelled && result.message) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      setError(result.message)
    }
  }

  const handleGoogle = async () => {
    if (busy) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setSocialLoading('google')
    setError('')
    const result = await signInWithGoogle()
    setSocialLoading(null)
    if (result.success) {
      router.replace('/')
    } else if (!result.cancelled && result.message) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      setError(result.message)
    }
  }

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={s.flex}
      >
        {/* Top bar */}
        <View style={s.topBar}>
          <Pressable
            onPress={() => (router.canGoBack() ? router.back() : router.replace('/onboarding'))}
            style={({ pressed }) => [s.backBtn, pressed && { opacity: 0.6 }]}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Retour"
          >
            <Ionicons name="chevron-back" size={22} color="#1A1614" />
          </Pressable>
          <Text style={s.wordmarkText} accessibilityLabel="NeoVet">
            Neo<Text style={s.wordmarkAccent}>Vet</Text>
          </Text>
          <View style={s.backSpacer} />
        </View>

        <ScrollView
          contentContainerStyle={s.scroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={s.header}>
            <Text style={s.title}>Bon retour</Text>
            <Text style={s.subtitle}>Connectez-vous pour retrouver vos animaux.</Text>
          </View>

          {error ? (
            <View style={s.errorBox}>
              <Ionicons name="alert-circle-outline" size={16} color={colors.red} />
              <Text style={s.errorText}>{error}</Text>
            </View>
          ) : null}

          {/* Social sign-in */}
          <View style={s.socialStack}>
            {appleAvailable && (
              <Pressable
                onPress={handleApple}
                disabled={busy}
                style={({ pressed }) => [
                  s.appleBtn,
                  pressed && !busy && s.btnPressed,
                  busy && s.btnDisabled,
                ]}
                accessibilityRole="button"
                accessibilityLabel="Continuer avec Apple"
              >
                {socialLoading === 'apple' ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Ionicons name="logo-apple" size={19} color="#FFFFFF" />
                    <Text style={s.appleBtnText}>Continuer avec Apple</Text>
                  </>
                )}
              </Pressable>
            )}

            <Pressable
              onPress={handleGoogle}
              disabled={busy}
              style={({ pressed }) => [
                s.googleBtn,
                pressed && !busy && s.btnPressed,
                busy && s.btnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Continuer avec Google"
            >
              {socialLoading === 'google' ? (
                <ActivityIndicator size="small" color="#1A1614" />
              ) : (
                <>
                  <Ionicons name="logo-google" size={17} color="#1A1614" />
                  <Text style={s.googleBtnText}>Continuer avec Google</Text>
                </>
              )}
            </Pressable>
          </View>

          {/* Hairline divider */}
          <View style={s.divider}>
            <View style={s.dividerLine} />
            <Text style={s.dividerText}>ou par e-mail</Text>
            <View style={s.dividerLine} />
          </View>

          {/* Email & Password directly on canvas */}
          <View style={s.fields}>
            <View style={s.fieldGroup}>
              <Text style={s.label}>E-mail</Text>
              <TextInput
                value={email}
                onChangeText={(v) => { setEmail(v); if (error) setError('') }}
                placeholder="vous@exemple.fr"
                placeholderTextColor="#A69F95"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                style={s.input}
              />
            </View>

            <View style={s.fieldGroup}>
              <Text style={s.label}>Mot de passe</Text>
              <View style={s.passwordWrap}>
                <TextInput
                  value={password}
                  onChangeText={(v) => { setPassword(v); if (error) setError('') }}
                  placeholder="Votre mot de passe"
                  placeholderTextColor="#A69F95"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="password"
                  textContentType="password"
                  returnKeyType="done"
                  onSubmitEditing={handleLogin}
                  style={s.passwordInput}
                />
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={10}
                  style={s.eyeBtn}
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? 'Masquer' : 'Afficher'}
                >
                  <Ionicons
                    name={showPassword ? 'eye-off-outline' : 'eye-outline'}
                    size={19}
                    color="#857E74"
                  />
                </Pressable>
              </View>
            </View>
          </View>

          <Pressable
            onPress={handleLogin}
            disabled={busy}
            style={({ pressed }) => [
              s.primaryBtn,
              pressed && !busy && s.btnPressed,
              busy && s.btnDisabled,
            ]}
            accessibilityRole="button"
          >
            {loading ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={s.primaryBtnText}>Se connecter</Text>
            )}
          </Pressable>

          <View style={s.footer}>
            <Text style={s.footerText}>Pas encore de compte ? </Text>
            <Link href="/(auth)/register" asChild>
              <Pressable hitSlop={8}>
                <Text style={s.footerLink}>Créer un compte</Text>
              </Pressable>
            </Link>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: '#FAF7F2',
  },
  flex: {
    flex: 1,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingTop: 6,
    paddingBottom: 8,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backSpacer: {
    width: 38,
  },
  wordmark: {
    width: 96,
    height: 24,
  },
  wordmarkText: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: '#1A1614',
  },
  wordmarkAccent: {
    color: '#7EB13F',
  },

  scroll: {
    flexGrow: 1,
    paddingHorizontal: 26,
    paddingTop: 22,
    paddingBottom: 32,
  },

  header: {
    marginBottom: 26,
  },
  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#1A1614',
    letterSpacing: -0.7,
  },
  subtitle: {
    fontSize: 15,
    color: '#736C64',
    marginTop: 6,
    lineHeight: 22,
  },

  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FDECEC',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 18,
  },
  errorText: {
    color: '#B91C1C',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },

  socialStack: {
    gap: 10,
  },
  appleBtn: {
    height: 52,
    borderRadius: 999,
    backgroundColor: '#1A1614',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  appleBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  googleBtn: {
    height: 52,
    borderRadius: 999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  googleBtnText: {
    color: '#1A1614',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: -0.1,
  },

  divider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 22,
  },
  dividerLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E6E0D7',
  },
  dividerText: {
    fontSize: 12.5,
    fontWeight: '500',
    color: '#8E877D',
  },

  fields: {
    gap: 16,
  },
  fieldGroup: {
    gap: 7,
  },
  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#3D3732',
    marginLeft: 2,
  },
  input: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    paddingHorizontal: 16,
    fontSize: 15,
    color: '#1A1614',
  },
  passwordWrap: {
    height: 52,
    borderRadius: 14,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    flexDirection: 'row',
    alignItems: 'center',
    paddingLeft: 16,
    paddingRight: 10,
  },
  passwordInput: {
    flex: 1,
    height: '100%',
    fontSize: 15,
    color: '#1A1614',
  },
  eyeBtn: {
    padding: 6,
  },

  primaryBtn: {
    height: 54,
    borderRadius: 999,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 24,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: -0.1,
  },
  btnPressed: {
    opacity: 0.86,
    transform: [{ scale: 0.99 }],
  },
  btnDisabled: {
    opacity: 0.55,
  },

  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 26,
  },
  footerText: {
    fontSize: 13.5,
    color: '#7A736B',
  },
  footerLink: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#1A1614',
  },
})
