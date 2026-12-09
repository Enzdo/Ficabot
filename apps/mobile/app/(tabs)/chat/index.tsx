import { memo, useCallback, useEffect, useRef, useState } from 'react'
import {
  ActivityIndicator, Animated, FlatList, Image, KeyboardAvoidingView,
  Platform, Pressable, StyleSheet, Text, TextInput, View,
} from 'react-native'
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import * as Haptics from 'expo-haptics'
import { useChatStore } from '@/stores/chat'
import { usePetsStore } from '@/stores/pets'
import { useAuthStore } from '@/stores/auth'
import { PremiumLockedScreen } from '@/components/PremiumLockedScreen'
import { ConversationSkeleton } from '@/components/ui/Skeleton'
import { MarkdownText } from '@/components/ui/MarkdownText'
import { colors } from '@/constants/theme'
import { PAYWALL_VISIBLE } from '@/constants/features'
import type { ChatMessage } from '@/types'

const TypingIndicator = memo(function TypingIndicator() {
  const dot0 = useRef(new Animated.Value(0)).current
  const dot1 = useRef(new Animated.Value(0)).current
  const dot2 = useRef(new Animated.Value(0)).current
  const dots = [dot0, dot1, dot2]

  useEffect(() => {
    const animations = dots.map((dot, i) =>
      Animated.loop(
        Animated.sequence([
          Animated.delay(i * 180),
          Animated.timing(dot, { toValue: -5, duration: 300, useNativeDriver: true }),
          Animated.timing(dot, { toValue: 0,  duration: 300, useNativeDriver: true }),
          Animated.delay(380),
        ])
      )
    )
    animations.forEach((a) => a.start())
    return () => animations.forEach((a) => a.stop())
  }, [])

  return (
    <View style={typingStyles.wrap}>
      {dots.map((dot, i) => (
        <Animated.View key={i} style={[typingStyles.dot, { transform: [{ translateY: dot }] }]} />
      ))}
    </View>
  )
})

export default function ChatScreen() {
  const isPremium = useAuthStore((s) => !!s.user?.isPremium)
  if (PAYWALL_VISIBLE && !isPremium) {
    return (
      <PremiumLockedScreen
        feature="chat"
        title="Assistant Ficana"
        description="Posez vos questions sur la santé, l'alimentation et le suivi de vos animaux, à tout moment."
      />
    )
  }
  return <ChatScreenInner />
}

function ChatScreenInner() {
  const insets = useSafeAreaInsets()
  const {
    conversations, currentConversationId, messages, loading, streaming,
    fetchConversations, createConversation, selectConversation, sendMessage, selectedPetId,
  } = useChatStore()
  const { pets, fetchPets } = usePetsStore()
  const selectedPet = pets.find((p) => String(p.id) === String(selectedPetId))
  const isNacChat = selectedPet?.species === 'nac'
  const [input, setInput] = useState('')
  const [showSidebar, setShowSidebar] = useState(false)
  const flatListRef = useRef<FlatList>(null)

  useEffect(() => { fetchConversations(); fetchPets() }, [fetchConversations, fetchPets])
  useEffect(() => { isInitialLoad.current = true }, [currentConversationId])

  const isInitialLoad = useRef(true)
  const scrollToBottom = useCallback(() => {
    const animated = !isInitialLoad.current
    if (isInitialLoad.current) isInitialLoad.current = false
    flatListRef.current?.scrollToEnd({ animated })
  }, [])

  const isSending = useRef(false)
  const handleSend = async () => {
    const msg = input.trim()
    if (!msg || streaming || isSending.current) return
    isSending.current = true
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
    setInput('')
    try {
      if (!currentConversationId) {
        const convId = await createConversation(undefined, msg.slice(0, 50))
        if (!convId) return
      }
      await sendMessage(msg)
    } finally {
      isSending.current = false
    }
  }

  const renderMessage = useCallback(({ item }: { item: ChatMessage }) => {
    const isUser = item.role === 'user'
    return (
      <View style={[msgStyles.row, isUser ? msgStyles.rowUser : msgStyles.rowBot]}>
        <View style={[msgStyles.bubble, isUser ? msgStyles.bubbleUser : msgStyles.bubbleBot]}>
          {isUser ? (
            <Text style={[msgStyles.text, msgStyles.textUser]}>{item.message}</Text>
          ) : (
            <MarkdownText style={[msgStyles.text, msgStyles.textBot]} dark={false}>
              {item.message}
            </MarkdownText>
          )}
          <Text style={[msgStyles.time, isUser ? msgStyles.timeUser : msgStyles.timeBot]}>
            {new Date(item.createdAt).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>
    )
  }, [])

  const activeConvTitle = currentConversationId
    ? conversations.find((c) => c.id === currentConversationId)?.title ?? 'Conversation'
    : null

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {/* Header crème épuré */}
      <View style={styles.header}>
        <Pressable
          onPress={() => { Haptics.selectionAsync(); setShowSidebar(!showSidebar) }}
          style={({ pressed }) => [styles.headerIconBtn, pressed && { opacity: 0.65 }]}
          accessibilityLabel="Historique"
        >
          <Ionicons name={showSidebar ? 'close' : 'menu-outline'} size={21} color="#1A1614" />
        </Pressable>

        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle}>Assistant</Text>
          {activeConvTitle ? (
            <Text style={styles.headerSub} numberOfLines={1}>{activeConvTitle}</Text>
          ) : null}
        </View>

        <Pressable
          onPress={() => { Haptics.selectionAsync(); createConversation() }}
          style={({ pressed }) => [styles.headerIconBtn, pressed && { opacity: 0.65 }]}
          accessibilityLabel="Nouvelle conversation"
        >
          <Ionicons name="create-outline" size={20} color="#1A1614" />
        </Pressable>
      </View>

      {/* Sidebar historique */}
      {showSidebar && (
        <>
          <Pressable style={styles.backdrop} onPress={() => setShowSidebar(false)} />
          <View style={styles.sidebar}>
            <View style={styles.sidebarHeader}>
              <Text style={styles.sidebarTitle}>Historique</Text>
              {conversations.length > 0 && (
                <Text style={styles.sidebarCount}>{conversations.length}</Text>
              )}
            </View>
            {loading && conversations.length === 0 ? (
              <View style={styles.sidebarSkeletons}>
                {[1, 2, 3].map((i) => <ConversationSkeleton key={i} />)}
              </View>
            ) : conversations.length === 0 ? (
              <View style={styles.sidebarEmpty}>
                <Ionicons name="chatbubble-ellipses-outline" size={26} color="#B4ACA1" />
                <Text style={styles.sidebarEmptyText}>Aucune conversation</Text>
              </View>
            ) : (
              <FlatList
                data={conversations}
                keyExtractor={(i) => i.id}
                renderItem={({ item }) => (
                  <Pressable
                    onPress={() => { Haptics.selectionAsync(); selectConversation(item.id); setShowSidebar(false) }}
                    style={({ pressed }) => [
                      styles.convItem,
                      currentConversationId === item.id && styles.convItemActive,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <View style={[styles.convDot, currentConversationId === item.id && styles.convDotActive]} />
                    <View style={styles.convTextWrap}>
                      <Text style={[styles.convTitle, currentConversationId === item.id && styles.convTitleActive]} numberOfLines={1}>
                        {item.title}
                      </Text>
                      {item.lastMessage && (
                        <Text style={styles.convLast} numberOfLines={1}>{item.lastMessage}</Text>
                      )}
                    </View>
                  </Pressable>
                )}
              />
            )}
          </View>
        </>
      )}

      {/* Accueil ou fil de messages */}
      {!currentConversationId ? (
        <View style={styles.welcome}>
          <View style={styles.welcomeMarkWrap}>
            <Image
              source={require('@/assets/images/brand/ficana-mark.png')}
              style={styles.welcomeMark}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.welcomeTitle}>Comment puis-je vous aider ?</Text>
          <Text style={styles.welcomeDesc}>
            Vaccins, alimentation, symptômes ou questions du quotidien pour vos animaux.
          </Text>

          {pets.length > 0 && (
            <View style={styles.petPickers}>
              <Text style={styles.petPickerLabel}>À propos de</Text>
              <View style={styles.petChipsWrap}>
                {pets.slice(0, 4).map((pet) => (
                  <Pressable
                    key={pet.id}
                    onPress={() => {
                      Haptics.selectionAsync()
                      createConversation(pet.id, `À propos de ${pet.name}`)
                    }}
                    style={({ pressed }) => [styles.petChip, pressed && { opacity: 0.75 }]}
                  >
                    <Text style={styles.petChipText}>{pet.name}</Text>
                    <Ionicons name="arrow-forward" size={14} color="#736C64" />
                  </Pressable>
                ))}
              </View>
            </View>
          )}
        </View>
      ) : (
        <FlatList
          ref={flatListRef}
          data={messages}
          keyExtractor={(i) => i.id}
          renderItem={renderMessage}
          contentContainerStyle={styles.msgList}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onContentSizeChange={scrollToBottom}
          removeClippedSubviews
          maxToRenderPerBatch={10}
          windowSize={5}
          initialNumToRender={15}
          ListEmptyComponent={
            loading ? (
              <ActivityIndicator style={styles.loadingMsg} color={colors.green} />
            ) : (
              <View style={styles.emptyMsg}>
                <Text style={styles.emptyMsgText}>Posez votre première question ci-dessous.</Text>
              </View>
            )
          }
          ListFooterComponent={
            streaming ? (
              <View style={[msgStyles.row, msgStyles.rowBot]}>
                <View style={[msgStyles.bubble, msgStyles.bubbleBot, { paddingVertical: 14 }]}>
                  <TypingIndicator />
                </View>
              </View>
            ) : null
          }
        />
      )}

      {isNacChat && (
        <View style={styles.nacBanner}>
          <Ionicons name="information-circle-outline" size={16} color="#9A6700" />
          <Text style={styles.nacBannerText}>
            Animal NAC : conseils à titre indicatif uniquement. Consultez un vétérinaire spécialisé NAC pour tout avis médical.
          </Text>
        </View>
      )}

      {/* Barre de saisie épurée au-dessus de la navbar crème */}
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={[styles.inputBar, { marginBottom: Math.max(insets.bottom, 12) + 74 }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Posez votre question..."
            placeholderTextColor="#A69F95"
            multiline
            maxLength={2000}
            style={styles.textInput}
          />
          <Pressable
            onPress={handleSend}
            disabled={!input.trim() || streaming}
            style={({ pressed }) => [
              styles.sendBtn,
              (!input.trim() || streaming) && styles.sendBtnDisabled,
              pressed && { transform: [{ scale: 0.92 }] },
            ]}
          >
            {streaming ? (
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

const typingStyles = StyleSheet.create({
  wrap: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  dot:  { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.green },
})

const msgStyles = StyleSheet.create({
  row:        { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 4 },
  rowUser:    { justifyContent: 'flex-end' },
  rowBot:     { justifyContent: 'flex-start' },
  bubble:     { borderRadius: 20, paddingHorizontal: 15, paddingVertical: 11, maxWidth: '82%' },
  bubbleUser: { backgroundColor: '#1A1614', borderBottomRightRadius: 6 },
  bubbleBot:  { backgroundColor: '#FFFFFF', borderBottomLeftRadius: 6, borderWidth: 1, borderColor: '#ECE6DD' },
  text:       { fontSize: 14.5, lineHeight: 21 },
  textUser:   { color: '#FFFFFF' },
  textBot:    { color: '#1A1614' },
  time:       { fontSize: 10.5, marginTop: 4 },
  timeUser:   { color: 'rgba(255,255,255,0.45)' },
  timeBot:    { color: '#9E968B' },
})

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#FAF7F2' },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#ECE6DD',
  },
  headerIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#F4EFE7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCenter: { flex: 1, alignItems: 'center', paddingHorizontal: 12 },
  headerTitle:  { fontSize: 16, fontWeight: '700', color: '#1A1614', letterSpacing: -0.2 },
  headerSub:    { fontSize: 11.5, color: '#8E877D', marginTop: 1 },

  backdrop: { position: 'absolute', top: 58, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(26,22,20,0.28)', zIndex: 9 },
  sidebar:  { position: 'absolute', top: 58, left: 0, bottom: 0, width: 276, backgroundColor: '#FAF7F2', borderRightWidth: 1, borderRightColor: '#ECE6DD', zIndex: 10 },
  sidebarHeader: { paddingHorizontal: 18, paddingVertical: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderBottomWidth: 1, borderBottomColor: '#ECE6DD' },
  sidebarTitle:  { fontSize: 15, fontWeight: '700', color: '#1A1614' },
  sidebarCount:  { fontSize: 12, fontWeight: '700', color: '#736C64' },
  sidebarSkeletons: { padding: 12, gap: 4 },
  sidebarEmpty:     { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 40 },
  sidebarEmptyText: { fontSize: 13, color: '#8E877D' },
  convItem:         { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 18, paddingVertical: 13, borderBottomWidth: 1, borderBottomColor: '#EFEAE1' },
  convItemActive:   { backgroundColor: '#FFFFFF' },
  convDot:          { width: 6, height: 6, borderRadius: 3, backgroundColor: '#D6CFC4', flexShrink: 0 },
  convDotActive:    { backgroundColor: colors.green },
  convTextWrap:     { flex: 1 },
  convTitle:        { fontSize: 13.5, fontWeight: '600', color: '#3D3732' },
  convTitleActive:  { color: '#1A1614', fontWeight: '700' },
  convLast:         { fontSize: 11.5, color: '#9E968B', marginTop: 2 },

  welcome: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 28, paddingBottom: 20 },
  welcomeMarkWrap: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#ECE6DD',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  welcomeMark:  { width: 28, height: 28 },
  welcomeTitle: { fontSize: 23, fontWeight: '800', color: '#1A1614', textAlign: 'center', letterSpacing: -0.4, marginBottom: 8 },
  welcomeDesc:  { fontSize: 14.5, color: '#736C64', textAlign: 'center', lineHeight: 22, marginBottom: 28 },

  petPickers:     { width: '100%', alignItems: 'center', gap: 10 },
  petPickerLabel: { fontSize: 11.5, fontWeight: '700', color: '#9E968B', textTransform: 'uppercase', letterSpacing: 0.8 },
  petChipsWrap:   { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8 },
  petChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  petChipText: { fontSize: 14, fontWeight: '600', color: '#1A1614' },

  msgList:      { paddingVertical: 16 },
  loadingMsg:   { marginTop: 32 },
  emptyMsg:     { alignItems: 'center', paddingTop: 60 },
  emptyMsgText: { fontSize: 13.5, color: '#8E877D' },

  nacBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 9,
    backgroundColor: '#FDF6E7',
    borderTopWidth: 1,
    borderTopColor: '#EFE2C2',
  },
  nacBannerText: { flex: 1, fontSize: 11.5, color: '#7A5611', lineHeight: 16 },

  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 6,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5DFD6',
    borderRadius: 24,
    paddingHorizontal: 16,
    paddingVertical: 11,
    fontSize: 14.5,
    color: '#1A1614',
    maxHeight: 112,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: colors.green,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: {
    backgroundColor: '#D6CFC4',
  },
})
