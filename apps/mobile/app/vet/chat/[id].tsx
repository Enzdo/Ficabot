import { useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import { router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useVetStore, type VetChatMessage } from '@/stores/vet'
import { colors } from '@/constants/theme'

export default function VetChatScreen() {
  const { id, name, clinic } = useLocalSearchParams<{ id: string; name?: string; clinic?: string }>()
  const convId = Number(id)

  const messages = useVetStore((s) => s.messagesByConv[convId] ?? [])
  const fetchMessages = useVetStore((s) => s.fetchMessages)
  const sendMessage = useVetStore((s) => s.sendMessage)

  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [chatError, setChatError] = useState<string | null>(null)
  const listRef = useRef<FlatList<VetChatMessage>>(null)

  useEffect(() => {
    if (!Number.isFinite(convId)) return
    const load = async () => {
      const res = await fetchMessages(convId)
      if (!res.success && res.message) setChatError(res.message)
      else setChatError(null)
    }
    load()
    const interval = setInterval(load, 12000)
    return () => clearInterval(interval)
  }, [convId, fetchMessages])

  const handleSend = async () => {
    const trimmed = input.trim()
    if (!trimmed || sending) return
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setSending(true)
    setChatError(null)
    setInput('')
    const res = await sendMessage(convId, trimmed)
    setSending(false)
    if (!res.success) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      setInput(trimmed)
      setChatError(res.message ?? "Impossible d'envoyer le message.")
      return
    }
    setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 80)
  }

  return (
    <SafeAreaView style={s.safe} edges={['top', 'bottom']}>
      <View style={s.header}>
        <Pressable
          onPress={() => router.back()}
          style={({ pressed }) => [s.backBtn, pressed && { opacity: 0.6 }]}
          hitSlop={10}
        >
          <Ionicons name="chevron-back" size={22} color="#1A1614" />
        </Pressable>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync()
            router.push({ pathname: '/vet/[id]', params: { id: String(convId) } })
          }}
          style={{ flex: 1 }}
        >
          <Text style={s.headerTitle} numberOfLines={1}>{name || 'Mon vétérinaire'}</Text>
          {clinic ? <Text style={s.headerSub} numberOfLines={1}>{clinic}</Text> : null}
        </Pressable>
        <Pressable
          onPress={() => {
            Haptics.selectionAsync()
            router.push({ pathname: '/vet/[id]', params: { id: String(convId) } })
          }}
          style={({ pressed }) => [s.backBtn, pressed && { opacity: 0.6 }]}
          hitSlop={10}
          accessibilityLabel="Infos du cabinet"
        >
          <Ionicons name="information-circle-outline" size={21} color="#1A1614" />
        </Pressable>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={s.flex}
      >
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={s.list}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={s.empty}>
              <Ionicons name="chatbubble-ellipses-outline" size={28} color="#B4ACA1" />
              <Text style={s.emptyText}>Écrivez à votre vétérinaire</Text>
            </View>
          }
          renderItem={({ item }) => {
            const isUser = item.senderType === 'user'
            return (
              <View style={[s.row, isUser ? s.rowUser : s.rowVet]}>
                <View style={[s.bubble, isUser ? s.bubbleUser : s.bubbleVet]}>
                  <Text style={[s.msgText, isUser ? s.msgTextUser : s.msgTextVet]}>
                    {item.content}
                  </Text>
                  <Text style={[s.time, isUser ? s.timeUser : s.timeVet]}>
                    {new Date(item.createdAt).toLocaleTimeString('fr-FR', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </Text>
                </View>
              </View>
            )
          }}
        />

        {chatError ? (
          <View style={s.errorBanner}>
            <Ionicons name="alert-circle-outline" size={16} color={colors.red} />
            <Text style={s.errorBannerText}>{chatError}</Text>
          </View>
        ) : null}

        <View style={s.inputBar}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Votre message..."
            placeholderTextColor="#A69F95"
            multiline
            maxLength={2000}
            style={s.input}
          />
          <Pressable
            onPress={handleSend}
            disabled={!input.trim() || sending}
            style={({ pressed }) => [
              s.sendBtn,
              (!input.trim() || sending) && s.sendBtnDisabled,
              pressed && { opacity: 0.85 },
            ]}
          >
            {sending ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Ionicons name="arrow-up" size={18} color="#FFFFFF" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAF7F2' },
  flex: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#ECE6DD',
    backgroundColor: '#FAF7F2',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 15.5, fontWeight: '700', color: '#1A1614' },
  headerSub: { fontSize: 12, color: '#736C64', marginTop: 1 },

  list: { paddingHorizontal: 16, paddingVertical: 16, gap: 8, flexGrow: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingTop: 80, gap: 10 },
  emptyText: { fontSize: 14, color: '#8E877D' },

  row: { flexDirection: 'row' },
  rowUser: { justifyContent: 'flex-end' },
  rowVet: { justifyContent: 'flex-start' },

  bubble: {
    maxWidth: '80%',
    borderRadius: 18,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleUser: {
    backgroundColor: '#1A1614',
    borderBottomRightRadius: 5,
  },
  bubbleVet: {
    backgroundColor: '#FFFFFF',
    borderBottomLeftRadius: 5,
    borderWidth: 1,
    borderColor: '#ECE6DD',
  },
  msgText: { fontSize: 14.5, lineHeight: 20 },
  msgTextUser: { color: '#FFFFFF' },
  msgTextVet: { color: '#1A1614' },
  time: { fontSize: 10.5, marginTop: 4 },
  timeUser: { color: 'rgba(255,255,255,0.5)' },
  timeVet: { color: '#9E968B' },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderTopWidth: 1,
    borderTopColor: '#ECE6DD',
    backgroundColor: '#FAF7F2',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 14,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 12,
    backgroundColor: '#FDECEC',
  },
  errorBannerText: { flex: 1, fontSize: 12.5, color: '#B91C1C', fontWeight: '500' },
  input: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14.5,
    color: '#1A1614',
    maxHeight: 110,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#D6CFC4',
  },
})
