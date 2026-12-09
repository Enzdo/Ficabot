import { create } from 'zustand'
import { api } from '@/services/api'
import { useAuthStore } from '@/stores/auth'

export interface VetSummary {
  id: number
  email?: string | null
  firstName: string | null
  lastName: string | null
  clinicName: string | null
  phone?: string | null
  address?: string | null
  postalCode?: string | null
  city?: string | null
  website?: string | null
  openingHours?: Record<string, any> | null
  specialization?: string | null
}

export interface VetLink {
  id: number
  status: 'pending' | 'accepted' | 'rejected'
  initiatedBy: 'vet' | 'user'
  isPrimary: boolean
  note?: string | null
  createdAt: string
  veterinarian: VetSummary
}

export interface VetPendingInvitation {
  id: number
  note?: string | null
  createdAt: string
  veterinarian: VetSummary
}

export interface VetChatConversation {
  id: number
  veterinarian: VetSummary & { clinic?: { name: string; address?: string | null } | null }
  lastMessage: { content: string; createdAt: string; senderType: 'vet' | 'user' } | null
  unreadCount: number
}

export interface VetChatMessage {
  id: number
  userVeterinarianId: number
  senderType: 'vet' | 'user'
  senderId: number
  content: string
  attachmentUrl?: string | null
  attachmentType?: string | null
  isRead: boolean
  createdAt: string
}

const DEMO_LINKS: VetLink[] = [
  {
    id: 101,
    status: 'accepted',
    initiatedBy: 'vet',
    isPrimary: true,
    note: 'Suivi annuel et vaccinations',
    createdAt: new Date().toISOString(),
    veterinarian: {
      id: 501,
      email: 'dr.moreau@clinique-lilas.fr',
      firstName: 'Claire',
      lastName: 'Moreau',
      clinicName: 'Clinique vétérinaire des Lilas',
      phone: '01 42 68 12 34',
      address: '14 rue des Lilas',
      postalCode: '75019',
      city: 'Paris',
      website: 'https://clinique-lilas.fr',
      openingHours: {
        monday: '08:30 - 19:00',
        tuesday: '08:30 - 19:00',
        wednesday: '08:30 - 19:00',
        thursday: '08:30 - 19:00',
        friday: '08:30 - 19:00',
        saturday: '09:00 - 13:00',
        sunday: 'Fermé',
      },
      specialization: 'Médecine générale',
    },
  },
]

const DEMO_PENDING: VetPendingInvitation[] = [
  {
    id: 102,
    note: 'Bonjour, acceptez cette invitation pour recevoir les comptes-rendus et ordonnances de Milo dans votre carnet.',
    createdAt: new Date().toISOString(),
    veterinarian: {
      id: 502,
      firstName: 'Thomas',
      lastName: 'Laurent',
      clinicName: 'Cabinet Vétérinaire Saint-Martin',
      phone: '01 48 03 44 10',
    },
  },
]

const DEMO_MESSAGES: VetChatMessage[] = [
  {
    id: 1,
    userVeterinarianId: 101,
    senderType: 'vet',
    senderId: 501,
    content: 'Bonjour ! Les résultats sanguins de Milo sont parfaits. Pensez au rappel annuel le mois prochain.',
    isRead: true,
    createdAt: new Date(Date.now() - 3600 * 1000 * 5).toISOString(),
  },
]

interface VetState {
  links: VetLink[]
  pending: VetPendingInvitation[]
  conversations: VetChatConversation[]
  searchResults: VetSummary[]
  messagesByConv: Record<number, VetChatMessage[]>
  loading: boolean
  searching: boolean
  error: string | null

  fetchAll: () => Promise<void>
  searchVets: (query: string) => Promise<void>
  clearSearch: () => void
  requestLink: (veterinarianId: number, note?: string) => Promise<{ success: boolean; message?: string }>
  acceptInvitation: (linkId: number) => Promise<boolean>
  rejectInvitation: (linkId: number) => Promise<boolean>
  setPrimary: (linkId: number) => Promise<boolean>
  removeLink: (linkId: number) => Promise<boolean>
  fetchMessages: (conversationId: number) => Promise<{ success: boolean; message?: string }>
  sendMessage: (conversationId: number, content: string) => Promise<{ success: boolean; message?: string }>
  reset: () => void
}

const isDevBypass = () => __DEV__ && useAuthStore.getState().token === 'dev-bypass-token'

export const useVetStore = create<VetState>((set, get) => ({
  links: [],
  pending: [],
  conversations: [],
  searchResults: [],
  messagesByConv: {},
  loading: false,
  searching: false,
  error: null,

  fetchAll: async () => {
    if (isDevBypass()) {
      set({
        links: get().links.length ? get().links : DEMO_LINKS,
        pending: get().pending.length ? get().pending : DEMO_PENDING,
        conversations: [
          {
            id: 101,
            veterinarian: DEMO_LINKS[0].veterinarian,
            lastMessage: {
              content: DEMO_MESSAGES[0].content,
              createdAt: DEMO_MESSAGES[0].createdAt,
              senderType: 'vet',
            },
            unreadCount: 0,
          },
        ],
        loading: false,
        error: null,
      })
      return
    }

    set({ loading: true, error: null })
    const [linksRes, pendingRes, convRes] = await Promise.all([
      api.get<VetLink[]>('/user/veterinarians'),
      api.get<VetPendingInvitation[]>('/user/veterinarians/pending'),
      api.get<VetChatConversation[]>('/user/vet-chat/conversations'),
    ])

    set({
      links: linksRes.success && linksRes.data ? linksRes.data : [],
      pending: pendingRes.success && pendingRes.data ? pendingRes.data : [],
      conversations: convRes.success && convRes.data ? convRes.data : [],
      loading: false,
      error: !linksRes.success ? (linksRes.message ?? 'Impossible de charger vos vétérinaires') : null,
    })
  },

  searchVets: async (query) => {
    const q = query.trim()
    if (q.length < 2) {
      set({ searchResults: [], searching: false })
      return
    }

    if (isDevBypass()) {
      set({
        searchResults: [
          {
            id: 503,
            firstName: 'Sophie',
            lastName: 'Bernard',
            clinicName: `Clinique ${q}`,
            address: '8 avenue Gambetta, Lyon',
            specialization: 'Chirurgie & médecine interne',
          },
        ],
        searching: false,
      })
      return
    }

    set({ searching: true })
    const res = await api.get<VetSummary[]>(`/user/veterinarians/search?query=${encodeURIComponent(q)}`)
    set({
      searchResults: res.success && res.data ? res.data : [],
      searching: false,
    })
  },

  clearSearch: () => set({ searchResults: [], searching: false }),

  requestLink: async (veterinarianId, note) => {
    if (isDevBypass()) {
      const found = get().searchResults.find((v) => v.id === veterinarianId)
      if (found) {
        set((s) => ({
          links: [
            {
              id: Date.now(),
              status: 'pending',
              initiatedBy: 'user',
              isPrimary: false,
              note,
              createdAt: new Date().toISOString(),
              veterinarian: found,
            },
            ...s.links,
          ],
        }))
      }
      return { success: true }
    }

    const res = await api.post('/user/veterinarians/request', { veterinarianId, note })
    if (res.success) {
      await get().fetchAll()
      return { success: true }
    }
    return { success: false, message: res.message ?? 'Impossible d\'envoyer la demande' }
  },

  acceptInvitation: async (linkId) => {
    if (isDevBypass()) {
      const inv = get().pending.find((p) => p.id === linkId)
      set((s) => ({
        pending: s.pending.filter((p) => p.id !== linkId),
        links: inv
          ? [
              {
                id: inv.id,
                status: 'accepted',
                initiatedBy: 'vet',
                isPrimary: s.links.length === 0,
                note: inv.note,
                createdAt: inv.createdAt,
                veterinarian: inv.veterinarian,
              },
              ...s.links,
            ]
          : s.links,
      }))
      return true
    }

    const res = await api.post(`/user/veterinarians/${linkId}/accept`)
    if (res.success) {
      await get().fetchAll()
      return true
    }
    return false
  },

  rejectInvitation: async (linkId) => {
    if (isDevBypass()) {
      set((s) => ({ pending: s.pending.filter((p) => p.id !== linkId) }))
      return true
    }

    const res = await api.post(`/user/veterinarians/${linkId}/reject`)
    if (res.success) {
      set((s) => ({
        pending: s.pending.filter((p) => p.id !== linkId),
        links: s.links.filter((l) => l.id !== linkId),
      }))
      return true
    }
    return false
  },

  setPrimary: async (linkId) => {
    if (isDevBypass()) {
      set((s) => ({
        links: s.links.map((l) => ({ ...l, isPrimary: l.id === linkId })),
      }))
      return true
    }

    const res = await api.post(`/user/veterinarians/${linkId}/primary`)
    if (res.success) {
      set((s) => ({
        links: s.links.map((l) => ({ ...l, isPrimary: l.id === linkId })),
      }))
      return true
    }
    return false
  },

  removeLink: async (linkId) => {
    if (isDevBypass()) {
      set((s) => ({ links: s.links.filter((l) => l.id !== linkId) }))
      return true
    }

    const res = await api.del(`/user/veterinarians/${linkId}`)
    if (res.success) {
      set((s) => ({ links: s.links.filter((l) => l.id !== linkId) }))
      return true
    }
    return false
  },

  fetchMessages: async (conversationId) => {
    if (isDevBypass()) {
      set((s) => ({
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: s.messagesByConv[conversationId] ?? DEMO_MESSAGES,
        },
      }))
      return { success: true }
    }

    const res = await api.get<VetChatMessage[]>(`/user/vet-chat/conversations/${conversationId}/messages`)
    if (res.success && res.data) {
      set((s) => ({
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: res.data!,
        },
      }))
      return { success: true }
    }
    return { success: false, message: res.message ?? 'Impossible de charger les messages' }
  },

  sendMessage: async (conversationId, content) => {
    const trimmed = content.trim()
    if (!trimmed) return { success: false }

    if (isDevBypass()) {
      const msg: VetChatMessage = {
        id: Date.now(),
        userVeterinarianId: conversationId,
        senderType: 'user',
        senderId: 9999,
        content: trimmed,
        isRead: true,
        createdAt: new Date().toISOString(),
      }
      set((s) => ({
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: [...(s.messagesByConv[conversationId] ?? DEMO_MESSAGES), msg],
        },
      }))
      return { success: true }
    }

    const res = await api.post<VetChatMessage>(`/user/vet-chat/conversations/${conversationId}/messages`, {
      content: trimmed,
    })
    if (res.success && res.data) {
      set((s) => ({
        messagesByConv: {
          ...s.messagesByConv,
          [conversationId]: [...(s.messagesByConv[conversationId] ?? []), res.data!],
        },
      }))
      return { success: true }
    }
    return { success: false, message: res.message ?? "Impossible d'envoyer le message" }
  },

  reset: () => set({ links: [], pending: [], conversations: [], searchResults: [], messagesByConv: {}, error: null }),
}))
