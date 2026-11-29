<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <p class="workspace-eyebrow mb-2">Historique des soins</p><h1 class="page-title">Dossiers médicaux</h1>
        <p class="page-subtitle">Historique complet des consultations</p>
      </div>
    </div>

    <!-- Search & Filters -->
    <div class="card mb-6">
      <!-- `md:items-start` : sans cela, quand les filtres passent sur deux
           lignes, la rangée grandit et le conteneur du champ s'étire pour
           l'égaler. L'icône, centrée sur ce conteneur (`top-1/2`), tombait
           alors sous le champ, resté en haut. -->
      <div class="flex flex-col md:flex-row md:items-start gap-4">
        <div class="flex-1 relative">
          <svg class="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-surface-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input 
            aria-label="Rechercher un dossier médical" v-model="searchQuery"
            type="text"
            placeholder="Rechercher par patient, client ou diagnostic..."
            class="w-full pl-12 pr-4 py-3 rounded-xl border border-surface-200 focus:border-primary-500 focus:ring-2 focus:ring-primary-500/20 outline-none transition-all"
          />
        </div>
        <div class="flex flex-wrap gap-2">
          <select aria-label="Type de consultation" v-model="filterType" class="input min-w-[150px]">
            <option value="">Tous les types</option>
            <option value="consultation">Consultation</option>
            <option value="vaccination">Vaccination</option>
            <option value="surgery">Chirurgie</option>
            <option value="checkup">Bilan</option>
            <option value="emergency">Urgence</option>
          </select>
          <select aria-label="Espèce du patient" v-model="filterSpecies" class="input min-w-[120px]">
            <option value="">Toutes espèces</option>
            <option value="dog">Chiens</option>
            <option value="cat">Chats</option>
          </select>
        </div>
      </div>
    </div>

    <!-- Stats -->
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      <div class="card text-center">
        <p class="text-3xl font-bold text-primary-600">{{ stats.total }}</p>
        <p class="text-sm text-surface-500">Total dossiers</p>
      </div>
      <div class="card text-center">
        <p class="text-3xl font-bold text-accent-600">{{ stats.thisMonth }}</p>
        <p class="text-sm text-surface-500">Ce mois</p>
      </div>
      <div class="card text-center">
        <p class="text-3xl font-bold text-success-600">{{ stats.vaccinations }}</p>
        <p class="text-sm text-surface-500">Vaccinations</p>
      </div>
      <div class="card text-center">
        <p class="text-3xl font-bold text-warning-600">{{ stats.surgeries }}</p>
        <p class="text-sm text-surface-500">Chirurgies</p>
      </div>
    </div>

    <div v-if="loading" class="card mb-6" role="status">Chargement des dossiers…</div>
    <div v-else-if="error" class="workspace-error mb-6" role="alert">{{ error }} <button @click="fetchRecords">Réessayer</button></div>
    <!-- Records List -->
    <div v-if="!loading && !error" class="space-y-4">
      <div 
        v-for="record in filteredRecords"
        :key="`${record.kind}-${record.id}`"
        class="card-hover cursor-pointer"
        role="button" tabindex="0"
        @click="openRecord(record)" @keydown.enter="openRecord(record)" @keydown.space.prevent="openRecord(record)"
      >
        <div class="flex items-start gap-4">
          <div class="w-14 h-14 rounded-2xl bg-surface-100 flex items-center justify-center flex-shrink-0">
            <PatientSymbol :species="record.petSpecies" />
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex items-start justify-between">
              <div>
                <h3 class="font-semibold text-surface-900">{{ record.petName }}</h3>
                <p class="text-sm text-surface-500">{{ record.clientName }}</p>
              </div>
              <span class="text-sm text-surface-400">{{ formatDate(record.date) }}</span>
            </div>
            <div class="mt-2 flex items-center gap-2 flex-wrap">
              <!-- Deux origines dans une même chronologie : la pastille dit
                   laquelle, et seuls les comptes rendus se modifient. -->
              <span :class="record.kind === 'report' ? 'badge-primary' : 'badge'">
                {{ record.kind === 'report' ? 'Compte rendu' : 'Rendez-vous' }}
              </span>
              <span :class="getTypeClass(record.type)">{{ getTypeLabel(record.type) }}</span>
              <span v-if="record.amendedAt" class="badge-warning">Repris</span>
            </div>
            <p class="text-sm text-surface-900 font-medium mt-2" v-if="record.kind === 'report'">
              {{ record.title }}
            </p>
            <p class="text-sm text-surface-600 mt-1 line-clamp-2">
              {{ record.kind === 'report' ? markdownToPlainText(record.body) : record.diagnosis }}
            </p>
          </div>
        </div>
      </div>

      <div v-if="filteredRecords.length === 0" class="card text-center py-12">
        <div class="w-16 h-16 bg-surface-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg class="w-8 h-8 text-surface-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
        </div>
        <p class="text-surface-500">Aucun dossier trouvé</p>
        <button v-if="searchQuery || filterType || filterSpecies" class="btn-secondary mt-4" @click="searchQuery = ''; filterType = ''; filterSpecies = ''">Effacer les filtres</button>
      </div>
    </div>

    <!-- Record Detail Modal -->
    <div v-if="selectedRecord" class="modal-overlay">
      <div class="modal-panel max-w-2xl p-6">
        <div class="flex items-center justify-between mb-6">
          <h2 class="text-xl font-bold text-surface-900">Dossier médical</h2>
          <button @click="selectedRecord = null" class="p-2 hover:bg-surface-100 rounded-lg">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Patient Info -->
        <div class="flex items-center gap-4 p-4 bg-surface-50 rounded-xl mb-6">
          <div class="w-16 h-16 rounded-2xl bg-white flex items-center justify-center">
            <PatientSymbol :species="selectedRecord.petSpecies" class="w-8 h-8" />
          </div>
          <div>
            <h3 class="font-semibold text-surface-900">{{ selectedRecord.petName }}</h3>
            <p v-if="selectedRecord.petBreed" class="text-sm text-surface-500">{{ selectedRecord.petBreed }}</p>
            <p class="text-sm text-surface-500">Propriétaire: {{ selectedRecord.clientName }}</p>
          </div>
        </div>

        <!-- Compte rendu dicté : modifiable, comme des notes -->
        <div v-if="selectedRecord.kind === 'report'" class="space-y-4">
          <p v-if="selectedRecord.amendedAt" class="text-xs text-warning-700 bg-warning-50 border border-warning-200 rounded-lg px-3 py-2">
            Ce compte rendu a été repris le {{ formatDate(selectedRecord.amendedAt) }}.
          </p>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div class="sm:col-span-2">
              <label class="label" for="rec-titre">Titre</label>
              <input id="rec-titre" v-model="edit.title" type="text" class="input" />
            </div>
            <div>
              <label class="label" for="rec-date">Date</label>
              <input id="rec-date" v-model="edit.date" type="date" class="input" />
            </div>
          </div>

          <div>
            <div class="flex items-center justify-between gap-3 mb-1">
              <label class="label mb-0" for="rec-corps">Compte rendu</label>
              <button type="button" class="btn-ghost text-sm py-1" @click="preview = !preview">
                {{ preview ? 'Modifier' : 'Aperçu' }}
              </button>
            </div>

            <textarea
              v-if="!preview"
              id="rec-corps"
              v-model="edit.body"
              rows="16"
              class="input resize-y leading-relaxed font-mono text-sm"
            ></textarea>

            <!-- Ce que le client lira sur le document remis. -->
            <div
              v-else
              class="prose-compte-rendu rounded-lg border border-surface-200 bg-surface-50 p-4 min-h-[16rem] dark:border-surface-800 dark:bg-surface-950"
              v-html="bodyHtml"
            ></div>
            <p class="text-xs text-surface-500 mt-1">
              Rédigé par {{ selectedRecord.vetName || 'un praticien du cabinet' }}. Vos
              corrections remplacent le texte ; la reprise est datée.
              Markdown accepté&nbsp;: <code>##</code> pour un titre,
              <code>**gras**</code>, <code>-</code> pour une liste.
            </p>
          </div>

          <p v-if="editError" class="workspace-error" role="alert">{{ editError }}</p>
        </div>

        <!-- Rendez-vous terminé : lecture seule, il se corrige dans l'agenda -->
        <div v-else class="space-y-4">
          <div class="grid grid-cols-2 gap-4">
            <div class="p-3 bg-surface-50 rounded-xl">
              <p class="text-xs text-surface-500">Date de consultation</p>
              <p class="font-medium text-surface-900">{{ formatDate(selectedRecord.date) }}</p>
            </div>
            <div class="p-3 bg-surface-50 rounded-xl">
              <p class="text-xs text-surface-500">Type</p>
              <span :class="getTypeClass(selectedRecord.type)">{{ getTypeLabel(selectedRecord.type) }}</span>
            </div>
          </div>

          <div class="p-4 bg-surface-50 rounded-xl">
            <p class="text-xs text-surface-500 mb-2">Motif de consultation</p>
            <p class="text-surface-900">{{ selectedRecord.reason }}</p>
          </div>

          <div class="p-4 bg-surface-50 rounded-xl">
            <p class="text-xs text-surface-500 mb-2">Diagnostic</p>
            <p class="text-surface-900">{{ selectedRecord.diagnosis }}</p>
          </div>

          <div v-if="selectedRecord.treatment" class="p-4 bg-surface-50 rounded-xl">
            <p class="text-xs text-surface-500 mb-2">Traitement prescrit</p>
            <p class="text-surface-900">{{ selectedRecord.treatment }}</p>
          </div>

          <div v-if="selectedRecord.medications?.length" class="p-4 bg-surface-50 rounded-xl">
            <p class="text-xs text-surface-500 mb-2">Médicaments</p>
            <div class="space-y-2">
              <div v-for="(med, i) in selectedRecord.medications" :key="i" class="flex items-center justify-between p-2 bg-white rounded-lg">
                <span class="font-medium text-surface-900">{{ med.name }}</span>
                <span class="text-sm text-surface-500">{{ med.dosage }}</span>
              </div>
            </div>
          </div>

          <div v-if="selectedRecord.vitals" class="p-4 bg-surface-50 rounded-xl">
            <p class="text-xs text-surface-500 mb-3">Constantes vitales</p>
            <div class="grid grid-cols-3 gap-3">
              <div class="text-center p-2 bg-white rounded-lg">
                <p class="text-lg font-bold text-primary-600">{{ selectedRecord.vitals.weight }} kg</p>
                <p class="text-xs text-surface-500">Poids</p>
              </div>
              <div class="text-center p-2 bg-white rounded-lg">
                <p class="text-lg font-bold text-accent-600">{{ selectedRecord.vitals.temperature }}°C</p>
                <p class="text-xs text-surface-500">Température</p>
              </div>
              <div class="text-center p-2 bg-white rounded-lg">
                <p class="text-lg font-bold text-success-600">{{ selectedRecord.vitals.heartRate }} bpm</p>
                <p class="text-xs text-surface-500">Fréquence cardiaque</p>
              </div>
            </div>
          </div>

          <div v-if="selectedRecord.notes" class="p-4 bg-surface-50 rounded-xl">
            <p class="text-xs text-surface-500 mb-2">Notes additionnelles</p>
            <p class="text-sm text-surface-700">{{ selectedRecord.notes }}</p>
          </div>

          <div v-if="selectedRecord.followUp" class="p-4 bg-primary-50 rounded-xl border border-primary-200">
            <p class="text-xs text-primary-600 mb-2">Suivi recommandé</p>
            <p class="text-primary-900">{{ selectedRecord.followUp }}</p>
          </div>
        </div>

        <div v-if="selectedRecord.kind === 'report'" class="flex gap-3 mt-6 pt-4 border-t border-surface-200">
          <button type="button" class="flex-1 btn-secondary" @click="selectedRecord = null">
            Fermer
          </button>
          <button type="button" class="flex-1 btn-secondary" @click="exportRecord">
            Remettre au client (PDF)
          </button>
          <button type="button" class="flex-1 btn-primary" :disabled="savingRecord" @click="saveRecord">
            {{ savingRecord ? 'Enregistrement…' : 'Enregistrer les modifications' }}
          </button>
        </div>

        <div v-else class="flex gap-3 mt-6 pt-4 border-t border-surface-200">
          <button type="button" class="flex-1 btn-secondary flex items-center justify-center gap-2" @click="exportRecord">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Imprimer
          </button>
          <!-- Le bouton « Modifier » d'un rendez-vous n'était relié à rien :
               mieux vaut ne rien promettre. Un rendez-vous se corrige dans
               l'agenda, où il vit. -->
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { renderMarkdown, markdownToPlainText } from '~/utils/markdown'
import { openPrintableDocument } from '~/utils/printDocument'
definePageMeta({
  middleware: 'auth',
})

const api = useVetApi()
const authStore = useVetAuthStore()
const searchQuery = ref('')
const filterType = ref('')
const filterSpecies = ref('')
const selectedRecord = ref<any>(null)
const loading = ref(true)
const error = ref('')
let requestId = 0
const records = ref<any[]>([])
const stats = ref({ total: 0, thisMonth: 0, vaccinations: 0, surgeries: 0 })

/**
 * Brouillon d'édition d'un compte rendu.
 *
 * Séparé de la ligne affichée dans la liste : tant que l'enregistrement n'a pas
 * abouti, la liste ne doit pas montrer un texte qui n'est pas en base.
 */
const edit = reactive({ title: '', body: '', date: '' })
const savingRecord = ref(false)
const editError = ref('')

const openRecord = (record: any) => {
  editError.value = ''
  preview.value = false
  selectedRecord.value = record
  if (record.kind === 'report') {
    edit.title = record.title || ''
    edit.body = record.body || ''
    edit.date = record.date || ''
  }
}

const preview = ref(false)
const bodyHtml = computed(() => renderMarkdown(edit.body))

/**
 * Ouvre le compte rendu en document imprimable, à remettre au propriétaire.
 * C'est le texte en cours d'édition qui part, pas celui enregistré : on remet
 * ce qu'on a sous les yeux, corrections comprises.
 */
const exportRecord = () => {
  if (!selectedRecord.value) return

  const vet = authStore.vet
  const ouvert = openPrintableDocument({
    title: edit.title?.trim() || 'Compte rendu de consultation',
    subtitle: `${selectedRecord.value.petName} · ${formatDate(edit.date || selectedRecord.value.date)}`,
    bodyHtml: renderMarkdown(edit.body),
    header: {
      clinicName: vet?.clinicName,
      vetName: selectedRecord.value.vetName || [vet?.firstName, vet?.lastName].filter(Boolean).join(' '),
      address: vet?.address,
      phone: vet?.phone,
    },
    footerNote: "Document établi à l'issue de la consultation.",
  })

  if (!ouvert) {
    editError.value =
      "La fenêtre d'impression a été bloquée par le navigateur. Autorisez les fenêtres pour ce site, puis réessayez."
  }
}

const saveRecord = async () => {
  if (!selectedRecord.value || selectedRecord.value.kind !== 'report') return

  if (!edit.body.trim()) {
    editError.value = 'Le compte rendu ne peut pas être vide.'
    return
  }

  savingRecord.value = true
  editError.value = ''

  const { success, data, message } = await api.put<any>(
    `/vet/records/reports/${selectedRecord.value.id}`,
    { title: edit.title, body: edit.body, date: edit.date }
  )

  savingRecord.value = false

  if (!success) {
    editError.value = message || "Le compte rendu n'a pas pu être enregistré."
    return
  }

  // La liste est mise à jour sur place : recharger ferait sauter la position
  // de lecture, et le serveur vient de renvoyer la version qui fait foi.
  const row = records.value.find((r) => r.kind === 'report' && r.id === data?.id)
  if (row) {
    row.title = data.title
    row.body = data.body
    row.date = data.date
    row.amendedAt = data.updatedAt
  }

  selectedRecord.value = null
}

const fetchRecords = async () => {
  const currentRequest = ++requestId
  loading.value = true
  error.value = ''
  const params = new URLSearchParams()
  if (filterType.value) params.set('type', filterType.value)
  if (filterSpecies.value) params.set('species', filterSpecies.value)
  if (searchQuery.value) params.set('search', searchQuery.value)

  const response = await api.get<any>(`/vet/records?${params.toString()}`) as { success: boolean; data?: any[]; stats?: typeof stats.value; message?: string }
  if (currentRequest !== requestId) return
  if (response.success) {
    records.value = response.data || []
    if (response.stats) stats.value = response.stats
  } else { error.value = response.message || 'Impossible de charger les dossiers.' }
  loading.value = false
}

onMounted(fetchRecords)

watch([filterType, filterSpecies], fetchRecords)

let searchTimeout: any = null
watch(searchQuery, () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(fetchRecords, 400)
})

onBeforeUnmount(() => { clearTimeout(searchTimeout); requestId++ })

const filteredRecords = computed(() => {
  return [...records.value].sort((a: any, b: any) => new Date(b.date).getTime() - new Date(a.date).getTime())
})

const formatDate = (date: Date | string) => {
  return new Date(date).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

const getTypeClass = (type: string) => {
  const classes: Record<string, string> = {
    consultation: 'badge bg-primary-100 text-primary-700',
    visit: 'badge bg-primary-100 text-primary-700',
    vaccination: 'badge-success',
    vaccine: 'badge-success',
    treatment: 'badge bg-accent-100 text-accent-700',
    surgery: 'badge bg-warning-100 text-warning-700',
    checkup: 'badge bg-accent-100 text-accent-700',
    emergency: 'badge-danger',
  }
  return classes[type] || 'badge'
}

const getTypeLabel = (type: string) => {
  const labels: Record<string, string> = {
    // Types des rendez-vous
    consultation: 'Consultation',
    vaccination: 'Vaccination',
    surgery: 'Chirurgie',
    checkup: 'Bilan',
    emergency: 'Urgence',
    // Types des comptes rendus : sans eux, l'écran affichait « visit » brut.
    visit: 'Consultation',
    vaccine: 'Vaccination',
    treatment: 'Traitement',
  }
  return labels[type] || type
}
</script>
