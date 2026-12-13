import { Component, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import { colors } from '@/constants/theme'
import { clearLegacyCrashStorage } from '@/services/crashLog'

interface Props {
  children: ReactNode
}

interface State {
  hasError: boolean
  errorMessage: string | null
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, errorMessage: null }

  constructor(props: Props) {
    super(props)
    clearLegacyCrashStorage()
  }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return {
      hasError: true,
      errorMessage: error?.message || String(error),
    }
  }

  componentDidCatch(error: Error, info: { componentStack?: string | null }) {
    console.error('[ErrorBoundary]', error?.message, error?.stack, info.componentStack)
  }

  reset = () => this.setState({ hasError: false, errorMessage: null })

  render() {
    if (!this.state.hasError) return this.props.children

    return (
      <View style={s.root}>
        <ScrollView contentContainerStyle={s.content}>
          <Text style={s.emoji}>🐾</Text>
          <Text style={s.title}>Oups, petit imprévu</Text>
          <Text style={s.intro}>
            L’application a rencontré une erreur inattendue. Appuyez ci-dessous pour reprendre.
          </Text>

          {__DEV__ && this.state.errorMessage ? (
            <View style={s.card}>
              <Text style={s.label}>Détail (dev)</Text>
              <Text style={s.mono} selectable>
                {this.state.errorMessage}
              </Text>
            </View>
          ) : null}

          <Pressable style={({ pressed }) => [s.btn, pressed && s.pressed]} onPress={this.reset}>
            <Text style={s.btnText}>Réessayer</Text>
          </Pressable>
        </ScrollView>
      </View>
    )
  }
}

const s = StyleSheet.create({
  root:    { flex: 1, backgroundColor: colors.beigePale },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24, gap: 12 },
  emoji:   { fontSize: 40, textAlign: 'center' },
  title:   { fontSize: 22, fontWeight: '800', color: colors.dark, textAlign: 'center' },
  intro:   { fontSize: 14, lineHeight: 21, color: colors.gray[600], textAlign: 'center', marginBottom: 8 },
  card:    { backgroundColor: colors.white, borderRadius: 14, padding: 14, gap: 6 },
  label:   { fontSize: 11, fontWeight: '700', color: colors.gray[500], textTransform: 'uppercase', letterSpacing: 0.5 },
  mono:    { fontSize: 13, lineHeight: 19, color: colors.red, fontFamily: 'monospace' },
  btn:     { backgroundColor: colors.dark, borderRadius: 14, paddingVertical: 15, alignItems: 'center', marginTop: 8 },
  btnText: { color: colors.white, fontSize: 15, fontWeight: '700' },
  pressed: { opacity: 0.85 },
})
