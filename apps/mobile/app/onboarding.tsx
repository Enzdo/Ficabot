import { useEffect, useRef } from 'react'
import {
  Animated,
  Dimensions,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native'
import { router } from 'expo-router'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { LinearGradient } from 'expo-linear-gradient'
import * as Haptics from 'expo-haptics'
import { useAuthStore } from '@/stores/auth'
import { colors, radius, shadow } from '@/constants/theme'

const { height } = Dimensions.get('window')
const BG = '#FAF7F2'
const PHOTO_HEIGHT = Math.round(height * 0.58)

export default function OnboardingScreen() {
  const insets = useSafeAreaInsets()
  const markOnboardingDone = useAuthStore((s) => s.markOnboardingDone)

  const fade = useRef(new Animated.Value(0)).current
  const rise = useRef(new Animated.Value(18)).current

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
      Animated.spring(rise, {
        toValue: 0,
        tension: 70,
        friction: 12,
        useNativeDriver: true,
      }),
    ]).start()
  }, [fade, rise])

  const handleRegister = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)
    await markOnboardingDone()
    router.replace('/(auth)/register')
  }

  const handleLogin = async () => {
    Haptics.selectionAsync()
    await markOnboardingDone()
    router.replace('/(auth)/login')
  }

  return (
    <View style={styles.root}>
      <StatusBar barStyle="dark-content" translucent backgroundColor="transparent" />

      {/* Photo plein bord en haut, fondue dans le crème Ficana */}
      <View style={styles.photoWrap}>
        <Image
          source={require('@/assets/images/onboarding/hero-dog.jpg')}
          style={styles.heroPhoto}
          resizeMode="cover"
        />
        <LinearGradient
          colors={['rgba(250,247,242,0.5)', 'rgba(250,247,242,0)', 'rgba(250,247,242,0.82)', BG]}
          locations={[0, 0.24, 0.8, 1]}
          style={styles.photoFade}
        />
      </View>

      {/* Logo NeoVet centré en haut */}
      <View style={[styles.brandBar, { top: insets.top + 16 }]}>
        <Text style={styles.wordmarkText} accessibilityLabel="NeoVet">
          Neo<Text style={styles.wordmarkAccent}>Vet</Text>
        </Text>
      </View>

      {/* Contenu bas : centré, épuré, zéro friction */}
      <Animated.View
        style={[
          styles.content,
          {
            paddingBottom: Math.max(insets.bottom, 22),
            opacity: fade,
            transform: [{ translateY: rise }],
          },
        ]}
      >
        <View style={styles.textBlock}>
          <Text style={styles.title}>Le carnet de santé{'\n'}de tes animaux.</Text>
          <Text style={styles.subtitle}>
            Vaccins, suivi vétérinaire et rappels.
          </Text>
        </View>

        <View style={styles.actions}>
          <Pressable
            onPress={handleRegister}
            style={({ pressed }) => [
              styles.primaryBtn,
              shadow.green,
              pressed && styles.pressed,
            ]}
          >
            <Text style={styles.primaryBtnText}>Créer un compte</Text>
          </Pressable>

          <Pressable
            onPress={handleLogin}
            hitSlop={10}
            style={({ pressed }) => [
              styles.loginLink,
              pressed && { opacity: 0.5 },
            ]}
          >
            <Text style={styles.loginLinkText}>Déjà un compte ? <Text style={styles.loginLinkBold}>Se connecter</Text></Text>
          </Pressable>
        </View>
      </Animated.View>
    </View>
  )
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: BG,
  },
  photoWrap: {
    width: '100%',
    height: PHOTO_HEIGHT,
    overflow: 'hidden',
    backgroundColor: '#E9E2D7',
  },
  heroPhoto: {
    width: '100%',
    height: '100%',
  },
  photoFade: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
  },
  brandBar: {
    position: 'absolute',
    left: 24,
    right: 24,
    alignItems: 'center',
    zIndex: 10,
  },
  wordmark: {
    width: 112,
    height: 26,
  },
  wordmarkText: {
    fontSize: 26,
    fontWeight: '800',
    letterSpacing: -0.8,
    color: colors.dark,
  },
  wordmarkAccent: {
    color: colors.green,
  },
  content: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'space-between',
    paddingTop: 10,
  },
  textBlock: {
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
    letterSpacing: -0.7,
    color: colors.dark,
    textAlign: 'center',
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: colors.gray[500],
    textAlign: 'center',
  },
  actions: {
    gap: 14,
  },
  primaryBtn: {
    backgroundColor: colors.green,
    paddingVertical: 16,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 16,
    fontWeight: '700',
    color: colors.white,
  },
  loginLink: {
    alignItems: 'center',
    justifyContent: 'center',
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
  pressed: {
    opacity: 0.9,
    transform: [{ scale: 0.985 }],
  },
})
