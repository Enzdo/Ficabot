<template>
  <div>
    <!-- Back button -->
    <NuxtLink to="/patients" class="inline-flex items-center gap-2 text-surface-500 hover:text-surface-700 mb-6 transition-colors">
      <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7" />
      </svg>
      <span>Retour aux patients</span>
    </NuxtLink>

    <!-- Loading -->
    <div v-if="loading" class="text-center py-12">
      <div class="animate-spin w-8 h-8 border-4 border-primary-600 border-t-transparent rounded-full mx-auto"></div>
      <p class="text-surface-500 mt-4">Chargement du dossier...</p>
    </div>

    <!-- Error -->
    <div v-else-if="error" class="card text-center py-12">
      <div class="w-16 h-16 bg-danger-50 rounded-full flex items-center justify-center mx-auto mb-4">
        <svg class="w-8 h-8 text-danger-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
        </svg>
      </div>
      <h3 class="text-lg font-semibold text-surface-900 mb-2">Patient non trouvé</h3>
      <p class="text-surface-500">{{ error }}</p>
    </div>

    <!-- Patient Details -->
    <div v-else-if="patient">
      <!-- Header Card -->
      <div class="card mb-6">
        <div class="flex items-start gap-6">
          <div class="w-24 h-24 rounded-2xl bg-surface-100 flex items-center justify-center overflow-hidden flex-shrink-0">
            <img 
              v-if="patient.avatarUrl" 
              :src="patient.avatarUrl" 
              :alt="patient.name"
              class="w-full h-full object-cover"
            />
            <span v-else class="text-5xl">{{ patient.species === 'dog' ? '🐕' : patient.species === 'cat' ? '🐱' : '🐾' }}</span>
          </div>
          <div class="flex-1 min-w-0">
            <div class="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 class="page-title">{{ patient.name }}</h1>
                <p class="page-subtitle">{{ patient.breed || getSpeciesLabel(patient.species) }}</p>
              </div>
              <button
                type="button"
                class="btn-secondary !py-1.5 !px-3 text-sm"
                @click="openEditPatient"
              >
                Modifier la fiche
              </button>
            </div>
            
            <div class="flex flex-wrap gap-3 mt-4">
              <div class="flex items-center gap-2 text-sm text-surface-600">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
                </svg>
                <span v-if="patient.birthDate">{{ formatDate(patient.birthDate) }}</span>
                <span v-else>Date de naissance non renseignée</span>
              </div>
              <div v-if="patient.weight" class="flex items-center gap-2 text-sm text-surface-600">
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
                </svg>
                <span>{{ patient.weight }} kg</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Owner info -->
      <div v-if="patient.owner" class="card mb-6 bg-surface-50">
        <div class="flex items-center gap-4">
          <div class="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center flex-shrink-0">
            <span class="text-primary-700 font-semibold text-sm">
              {{ patient.owner.firstName?.[0] || '?' }}{{ patient.owner.lastName?.[0] || '' }}
            </span>
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-surface-900">
              {{ patient.owner.firstName }} {{ patient.owner.lastName }}
            </p>
            <p class="text-xs text-surface-500">Propriétaire</p>
          </div>
          <div class="flex gap-2">
            <a
              v-if="patient.owner.phone"
              :href="`tel:${patient.owner.phone}`"
              class="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-surface-200 rounded-lg text-sm text-surface-700 hover:bg-surface-50 transition-colors"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z" />
              </svg>
              {{ patient.owner.phone }}
            </a>
            <a
              v-if="patient.owner.email"
              :href="`mailto:${patient.owner.email}`"
              class="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-surface-200 rounded-lg text-sm text-surface-700 hover:bg-surface-50 transition-colors"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              {{ patient.owner.email }}
            </a>
            <NuxtLink
              v-if="patient.owner.id"
              :to="`/clients?owner=${patient.owner.id}`"
              class="flex items-center gap-1.5 px-3 py-1.5 bg-primary-50 border border-primary-200 rounded-lg text-sm text-primary-700 hover:bg-primary-100 transition-colors"
            >
              Voir le dossier client
            </NuxtLink>
          </div>
        </div>
      </div>

      <!-- Assistant du dossier -->
      <section class="card mb-6 p-5">
        <button
          type="button"
          class="w-full flex items-start justify-between gap-4 text-left"
          :aria-expanded="assistantOpen"
          @click="assistantOpen = !assistantOpen"
        >
          <span class="min-w-0 block">
            <span class="eyebrow mb-1.5">Assistant du dossier</span>
            <span class="block text-sm text-surface-600 dark:text-surface-300">
              Interroge le dossier de {{ patient.name }}, et rien d'autre.
            </span>
            <span class="block text-xs text-surface-400 mt-1 dark:text-surface-500">
              Aucune source extérieure, aucun diagnostic : la lecture clinique et la décision vous reviennent.
            </span>
          </span>
          <span class="btn-ghost flex-shrink-0">
            {{ assistantOpen ? 'Réduire' : 'Ouvrir' }}
            <svg
              class="w-4 h-4 transition-transform"
              :class="assistantOpen ? 'rotate-180' : ''"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
            </svg>
          </span>
        </button>

        <div v-show="assistantOpen" class="mt-5 pt-5 border-t border-surface-200 dark:border-surface-800">
          <div ref="assistantScroll" class="space-y-3 max-h-80 overflow-y-auto pr-1">
            <!-- Etat vide : suggestions cliquables -->
            <div v-if="assistantMessages.length === 0" class="card-muted p-4">
              <p class="text-sm text-surface-600 mb-3 dark:text-surface-300">Par exemple :</p>
              <div class="flex flex-wrap gap-2">
                <button
                  v-for="(suggestion, i) in assistantSuggestions"
                  :key="i"
                  type="button"
                  :disabled="assistantLoading"
                  class="text-left text-sm px-3 py-1.5 rounded-lg border border-surface-200 bg-white text-surface-700 transition-colors hover:border-accent-400 hover:text-primary-700 disabled:opacity-50 dark:bg-surface-900 dark:border-surface-700 dark:text-surface-200 dark:hover:border-accent-400 dark:hover:text-surface-50"
                  @click="askAssistant(suggestion)"
                >
                  {{ suggestion }}
                </button>
              </div>
            </div>

            <!-- Conversation -->
            <div
              v-for="(message, i) in assistantMessages"
              :key="i"
              class="flex"
              :class="message.role === 'user' ? 'justify-end' : 'justify-start'"
            >
              <div
                class="max-w-[85%] rounded-xl border px-3 py-2"
                :class="message.role === 'user'
                  ? 'bg-surface-100 border-surface-200 text-surface-900 dark:bg-surface-800 dark:border-surface-700 dark:text-surface-100'
                  : 'bg-white border-surface-200 text-surface-800 dark:bg-surface-900 dark:border-surface-700 dark:text-surface-200'"
              >
                <p class="text-sm whitespace-pre-wrap">{{ message.content }}</p>
                <div
                  v-if="message.role === 'assistant' && message.sources?.length"
                  class="flex flex-wrap gap-1.5 mt-2 pt-2 border-t border-surface-200 dark:border-surface-800"
                >
                  <span
                    v-for="(source, j) in message.sources"
                    :key="j"
                    class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-surface-200 bg-surface-50 text-[11px] text-surface-500 dark:bg-surface-800 dark:border-surface-700 dark:text-surface-400"
                  >
                    {{ source.label }}
                    <span v-if="source.date" class="text-surface-400 dark:text-surface-500">· {{ source.date }}</span>
                  </span>
                </div>
              </div>
            </div>

            <!-- Requete en cours -->
            <div v-if="assistantLoading" class="flex justify-start">
              <p class="rounded-xl border border-surface-200 bg-surface-50 px-3 py-2 text-sm text-surface-500 dark:bg-surface-800 dark:border-surface-700 dark:text-surface-400">
                <span class="inline-block w-1.5 h-1.5 rounded-full bg-accent-500 animate-pulse mr-2 align-middle"></span>
                L'assistant consulte le dossier…
              </p>
            </div>

            <!-- Echec -->
            <div v-if="assistantError" class="flex justify-start">
              <div class="max-w-[85%] rounded-xl border border-danger-200 bg-danger-50 px-3 py-2 dark:bg-danger-900/30 dark:border-danger-800">
                <p class="text-sm text-danger-700 dark:text-danger-200">{{ assistantError }}</p>
                <button
                  v-if="assistantCanRetry"
                  type="button"
                  class="btn-ghost mt-1 px-0 py-0 text-xs"
                  @click="retryAssistant"
                >
                  Reposer la question
                </button>
              </div>
            </div>
          </div>

          <!-- Saisie -->
          <div class="flex items-end gap-2 mt-4">
            <label class="sr-only" for="assistant-question">Votre question</label>
            <textarea
              id="assistant-question"
              v-model="assistantQuestion"
              class="input resize-none"
              rows="2"
              :disabled="assistantLoading"
              placeholder="Posez votre question sur ce dossier…"
              @keydown.enter.exact.prevent="askAssistant()"
            ></textarea>
            <button
              type="button"
              class="btn-primary flex-shrink-0"
              :disabled="assistantLoading || !assistantQuestion.trim()"
              @click="askAssistant()"
            >
              {{ assistantLoading ? 'En cours…' : 'Envoyer' }}
            </button>
          </div>
          <p class="text-xs text-surface-400 mt-2 dark:text-surface-500">
            Entrée pour envoyer, Maj + Entrée pour un retour à la ligne.
          </p>
        </div>
      </section>

      <!-- Tabs -->
      <div class="flex gap-2 mb-6 overflow-x-auto pb-2">
        <button 
          v-for="tab in tabs" 
          :key="tab.id"
          @click="activeTab = tab.id"
          :class="[
            'px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
            activeTab === tab.id ? 'bg-primary-600 text-white' : 'bg-white text-surface-600 hover:bg-surface-50'
          ]"
        >
          {{ tab.label }}
        </button>
      </div>

      <!-- Health Book Tab -->
      <div v-if="activeTab === 'healthbook'" class="space-y-6">
        <div v-if="healthBookData.vaccines?.length" class="flex justify-end">
          <button @click="generateVaccinationCertificate" class="btn-secondary text-sm py-2 flex items-center gap-2">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
            </svg>
            Carnet de vaccination PDF
          </button>
        </div>

        <div v-if="!patient.healthBook" class="card text-center py-8">
          <p class="text-surface-500">Aucun carnet de santé disponible</p>
        </div>
        
        <template v-else>
          <!-- Vaccines -->
          <div class="card">
            <h3 class="font-semibold text-surface-900 mb-4 flex items-center gap-2">
              <span class="text-xl">💉</span> Vaccins
            </h3>
            <div v-if="healthBookData.vaccines?.length" class="space-y-3">
              <div v-for="(vaccine, i) in healthBookData.vaccines" :key="i" class="p-3 bg-surface-50 rounded-lg">
                <p class="font-medium text-surface-900">{{ vaccine.name }}</p>
                <p class="text-sm text-surface-500">{{ vaccine.date }}</p>
              </div>
            </div>
            <p v-else class="text-surface-400 text-sm">Aucun vaccin enregistré</p>
          </div>

          <!-- Medications -->
          <div class="card">
            <h3 class="font-semibold text-surface-900 mb-4 flex items-center gap-2">
              <span class="text-xl">💊</span> Médicaments
            </h3>
            <div v-if="healthBookData.medications?.length" class="space-y-3">
              <div v-for="(med, i) in healthBookData.medications" :key="i" class="p-3 bg-surface-50 rounded-lg">
                <p class="font-medium text-surface-900">{{ med.name }}</p>
                <p class="text-sm text-surface-500">{{ med.dosage }} - {{ med.date }}</p>
              </div>
            </div>
            <p v-else class="text-surface-400 text-sm">Aucun médicament enregistré</p>
          </div>

          <!-- Surgeries -->
          <div class="card">
            <h3 class="font-semibold text-surface-900 mb-4 flex items-center gap-2">
              <span class="text-xl">🏥</span> Chirurgies
            </h3>
            <div v-if="healthBookData.surgeries?.length" class="space-y-3">
              <div v-for="(surgery, i) in healthBookData.surgeries" :key="i" class="p-3 bg-surface-50 rounded-lg">
                <p class="font-medium text-surface-900">{{ surgery.name }}</p>
                <p class="text-sm text-surface-500">{{ surgery.date }}</p>
              </div>
            </div>
            <p v-else class="text-surface-400 text-sm">Aucune chirurgie enregistrée</p>
          </div>

          <!-- Visites. Elles étaient enregistrées mais n'apparaissaient nulle
               part : le praticien lisait « Note ajoutée avec succès » puis ne
               retrouvait rien. -->
          <div class="card">
            <h3 class="font-semibold text-surface-900 mb-4 flex items-center gap-2">
              <span class="text-xl">🩺</span> Visites
            </h3>
            <div v-if="healthBookData.vetVisits?.length" class="space-y-3">
              <div v-for="(visite, i) in healthBookData.vetVisits" :key="i" class="p-3 bg-surface-50 rounded-lg">
                <!-- `reason` est la clé du carnet ; `name` couvre les entrées
                     déjà enregistrées sous l'ancienne. -->
                <p class="font-medium text-surface-900">{{ visite.reason || visite.name }}</p>
                <p class="text-sm text-surface-500">{{ formatDate(visite.date) }}</p>
                <p v-if="visite.notes" class="mt-1 text-sm text-surface-600">{{ visite.notes }}</p>
              </div>
            </div>
            <p v-else class="text-surface-400 text-sm">Aucune visite enregistrée</p>
          </div>

          <!-- Allergies -->
          <div class="card">
            <h3 class="font-semibold text-surface-900 mb-4 flex items-center gap-2">
              <span class="text-xl">⚠️</span> Allergies
            </h3>
            <div v-if="healthBookData.allergies?.length" class="flex flex-wrap gap-2">
              <span v-for="(allergy, i) in healthBookData.allergies" :key="i" class="badge-danger">
                {{ allergy.name }}
              </span>
            </div>
            <p v-else class="text-surface-400 text-sm">Aucune allergie connue</p>
          </div>
        </template>
      </div>

      <!-- Weight Tab -->
      <div v-if="activeTab === 'weight'" class="space-y-6">
        <div class="card">
          <div class="flex items-center justify-between mb-4">
            <h3 class="font-semibold text-surface-900">Courbe de poids</h3>
            <button @click="showAddWeight = true" class="btn-primary text-sm py-2">+ Ajouter une pesée</button>
          </div>

          <div v-if="weightRecords.length === 0" class="text-center py-8 text-surface-400">
            <p>Aucune donnée de poids</p>
          </div>

          <div v-else>
            <!-- Une vraie courbe : l'histogramme précédent plaçait les pesées à
                 intervalles égaux, quelles que soient les dates, et la pente
                 lue ne correspondait à rien. -->
            <WeightCurve :records="weightRecords" class="mb-4" />

            <div class="space-y-2">
              <div v-for="w in weightRecords" :key="w.id" class="flex items-center justify-between p-3 bg-surface-50 rounded-lg">
                <div>
                  <span class="font-bold text-surface-900">{{ w.weight }} {{ w.unit }}</span>
                  <span class="text-sm text-surface-500 ml-2">{{ formatDate(w.date) }}</span>
                </div>
                <span v-if="w.notes" class="text-xs text-surface-400">{{ w.notes }}</span>
              </div>
            </div>
          </div>
        </div>

        <div v-if="showAddWeight" class="card">
          <h3 class="font-semibold text-surface-900 mb-4">Nouvelle pesée</h3>
          <form @submit.prevent="addWeight" class="flex gap-4 items-end">
            <div class="flex-1">
              <label class="label">Poids (kg)</label>
              <input v-model.number="weightForm.weight" type="number" step="0.1" class="input" required />
            </div>
            <div class="flex-1">
              <label class="label">Date</label>
              <input v-model="weightForm.date" type="date" class="input" required />
            </div>
            <div class="flex-1">
              <label class="label">Notes</label>
              <input v-model="weightForm.notes" type="text" class="input" placeholder="Optionnel" />
            </div>
            <button type="submit" class="btn-primary">Ajouter</button>
            <button type="button" @click="showAddWeight = false" class="btn-secondary">Annuler</button>
          </form>
        </div>
      </div>

      <!-- Attachments & Document Analysis Tab -->
      <div v-if="activeTab === 'attachments'" class="space-y-4">
        <div class="card">
          <div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mb-4">
            <div>
              <h3 class="font-semibold text-surface-900">Documents & Analyses</h3>
              <p class="text-xs text-surface-500 mt-0.5">
                Ajoutez un résultat d'analyse (PDF ou photo) ou un cliché radio pour le conserver et l'analyser avec l'IA.
              </p>
            </div>
            <div class="flex flex-wrap items-center gap-2">
              <select v-model="uploadCategory" class="input !py-2 text-sm w-auto">
                <option value="lab_result">🧪 Résultat d'analyse</option>
                <option value="xray">🩻 Cliché radio / Imagerie</option>
                <option value="report">📄 Compte rendu</option>
                <option value="other">📎 Autre document</option>
              </select>
              <label
                class="btn-primary text-sm py-2 cursor-pointer inline-flex items-center gap-1.5"
                :class="uploadingFile ? 'opacity-60 pointer-events-none' : ''"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
                </svg>
                {{ uploadingFile ? 'Envoi…' : 'Ajouter un fichier' }}
                <input type="file" class="hidden" accept="image/*,.pdf,.doc,.docx" :disabled="uploadingFile" @change="uploadFile" />
              </label>
            </div>
          </div>

          <label class="inline-flex items-center gap-2 text-xs text-surface-600 mb-4 cursor-pointer select-none">
            <input v-model="autoAnalyzeOnUpload" type="checkbox" class="rounded border-surface-300 text-primary-600 focus:ring-primary-500" />
            Lancer automatiquement l'analyse IA après l'envoi (PDF et images)
          </label>

          <div v-if="attachments.length === 0" class="text-center py-10 text-surface-400 border border-dashed border-surface-200 rounded-xl">
            <p class="font-medium text-surface-600">Aucun document dans ce dossier</p>
            <p class="text-xs mt-1">Formats pris en charge pour l'analyse IA : PDF, JPG, PNG, WEBP (10 Mo max).</p>
          </div>

          <div v-else class="space-y-3">
            <div
              v-for="a in attachments"
              :key="a.id"
              class="rounded-xl border border-surface-200 bg-surface-50/70 overflow-hidden"
            >
              <div class="flex flex-wrap items-center gap-3 p-3.5">
                <div class="w-10 h-10 rounded-lg flex items-center justify-center text-lg shrink-0" :class="getFileTypeColor(a.fileType)">
                  {{ getCategoryIcon(a.category, a.fileType) }}
                </div>
                <div class="flex-1 min-w-[180px]">
                  <div class="flex flex-wrap items-center gap-2">
                    <p class="font-medium text-surface-900 text-sm truncate">{{ a.fileName }}</p>
                    <span class="px-2 py-0.5 text-[11px] font-medium rounded-full bg-white border border-surface-200 text-surface-600">
                      {{ getCategoryLabel(a.category) }}
                    </span>
                    <span
                      v-if="a.analysisStatus === 'completed'"
                      class="px-2 py-0.5 text-[11px] font-medium rounded-full bg-success-100 text-success-700"
                    >
                      Analysé IA
                    </span>
                    <span
                      v-else-if="a.analysisStatus === 'failed'"
                      class="px-2 py-0.5 text-[11px] font-medium rounded-full bg-danger-100 text-danger-700"
                    >
                      Échec analyse
                    </span>
                  </div>
                  <p class="text-xs text-surface-400 mt-0.5">
                    {{ formatFileSize(a.fileSize) }} · {{ formatDate(a.createdAt) }}
                  </p>
                </div>

                <div class="flex items-center gap-1.5">
                  <button
                    v-if="canAnalyzeFile(a.fileType)"
                    type="button"
                    class="btn-secondary !py-1.5 !px-3 text-xs inline-flex items-center gap-1.5"
                    :disabled="analyzingIds[a.id]"
                    @click="a.analysisResult && expandedAnalysisId !== a.id ? (expandedAnalysisId = a.id) : analyzeAttachment(a)"
                  >
                    <span v-if="analyzingIds[a.id]" class="animate-spin inline-block w-3.5 h-3.5 border-2 border-primary-600 border-t-transparent rounded-full" />
                    <span v-else>✨</span>
                    {{
                      analyzingIds[a.id]
                        ? 'Analyse en cours…'
                        : a.analysisResult
                          ? (expandedAnalysisId === a.id ? 'Ré-analyser' : 'Voir l’analyse')
                          : 'Analyser avec l’IA'
                    }}
                  </button>
                  <button
                    v-if="a.analysisResult && expandedAnalysisId === a.id"
                    type="button"
                    class="p-2 text-surface-500 hover:bg-surface-200/70 rounded-lg text-xs"
                    title="Replier l'analyse"
                    @click="expandedAnalysisId = null"
                  >
                    Masquer
                  </button>
                  <button
                    v-if="canPreviewFile(a.fileType)"
                    type="button"
                    title="Aperçu"
                    class="p-2 text-surface-600 hover:bg-surface-200/70 rounded-lg"
                    @click="openPreviewAttachment(a)"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    title="Télécharger"
                    class="p-2 text-primary-600 hover:bg-primary-50 rounded-lg"
                    @click="downloadAttachment(a.id, a.fileName)"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    title="Supprimer"
                    class="p-2 text-surface-400 hover:text-danger-600 hover:bg-danger-50 rounded-lg"
                    @click="deleteAttachment(a.id)"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>

              <!-- Panneau d'analyse IA structurée -->
              <div
                v-if="a.analysisResult && expandedAnalysisId === a.id"
                class="border-t border-surface-200 bg-white p-4 space-y-4"
              >
                <div class="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h4 class="font-semibold text-surface-900 text-sm">{{ a.analysisResult.title }}</h4>
                    <p v-if="a.analysisResult.labOrClinic || a.analysisResult.examDate" class="text-xs text-surface-500 mt-0.5">
                      {{ [a.analysisResult.labOrClinic, a.analysisResult.examDate ? `Examen du ${formatDate(a.analysisResult.examDate)}` : null].filter(Boolean).join(' · ') }}
                    </p>
                  </div>
                  <button
                    type="button"
                    class="btn-primary !py-1.5 !px-3 text-xs"
                    :disabled="savingToRecordIds[a.id] || savedToRecordIds[a.id]"
                    @click="saveAnalysisToRecord(a)"
                  >
                    {{
                      savedToRecordIds[a.id]
                        ? '✓ Ajouté au dossier médical'
                        : savingToRecordIds[a.id]
                          ? 'Enregistrement…'
                          : 'Ajouter au dossier médical'
                    }}
                  </button>
                </div>

                <!-- Synthèse -->
                <div class="rounded-lg bg-primary-50/70 border border-primary-100 p-3">
                  <p class="text-xs font-semibold uppercase tracking-wide text-primary-700 mb-1">Synthèse</p>
                  <p class="text-sm text-surface-800 leading-relaxed">{{ a.analysisResult.summary }}</p>
                </div>

                <!-- Points d'attention -->
                <div
                  v-if="a.analysisResult.attentionPoints?.length"
                  class="rounded-lg bg-warning-50 border border-warning-200 p-3"
                >
                  <p class="text-xs font-semibold uppercase tracking-wide text-warning-800 mb-1.5">Points d'attention</p>
                  <ul class="list-disc pl-5 space-y-1 text-sm text-warning-900">
                    <li v-for="(point, idx) in a.analysisResult.attentionPoints" :key="idx">{{ point }}</li>
                  </ul>
                </div>

                <!-- Tableau des paramètres (analyses biochimie / hématologie) -->
                <div v-if="a.analysisResult.parameters?.length" class="space-y-3">
                  <p class="text-xs font-semibold uppercase tracking-wide text-surface-500">Paramètres extraits</p>
                  <div class="overflow-x-auto rounded-lg border border-surface-200">
                    <table class="w-full text-sm">
                      <thead class="bg-surface-50 text-xs text-surface-500 uppercase">
                        <tr>
                          <th class="text-left py-2 px-3 font-medium">Section</th>
                          <th class="text-left py-2 px-3 font-medium">Paramètre</th>
                          <th class="text-left py-2 px-3 font-medium">Résultat</th>
                          <th class="text-left py-2 px-3 font-medium">Normes</th>
                          <th class="text-center py-2 px-3 font-medium">Statut</th>
                        </tr>
                      </thead>
                      <tbody class="divide-y divide-surface-100">
                        <tr
                          v-for="(param, idx) in a.analysisResult.parameters"
                          :key="idx"
                          :class="param.status === 'high' || param.status === 'low' ? 'bg-warning-50/50' : ''"
                        >
                          <td class="py-2 px-3 text-xs text-surface-500">{{ param.group }}</td>
                          <td class="py-2 px-3 font-medium text-surface-900">{{ param.name }}</td>
                          <td class="py-2 px-3 font-mono text-xs text-surface-900">{{ param.value }}</td>
                          <td class="py-2 px-3 font-mono text-xs text-surface-500">{{ param.referenceRange || '—' }}</td>
                          <td class="py-2 px-3 text-center">
                            <span :class="getParamStatusClass(param.status)">
                              {{ getParamStatusLabel(param.status) }}
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <!-- Observations (radios / échographies / divers) -->
                <div v-if="a.analysisResult.findings?.length">
                  <p class="text-xs font-semibold uppercase tracking-wide text-surface-500 mb-1.5">Observations</p>
                  <ul class="list-disc pl-5 space-y-1 text-sm text-surface-700">
                    <li v-for="(finding, idx) in a.analysisResult.findings" :key="idx">{{ finding }}</li>
                  </ul>
                </div>

                <!-- Pistes cliniques -->
                <div v-if="a.analysisResult.clinicalTracks?.length">
                  <p class="text-xs font-semibold uppercase tracking-wide text-surface-500 mb-1.5">Pistes à envisager</p>
                  <ul class="list-disc pl-5 space-y-1 text-sm text-surface-700">
                    <li v-for="(track, idx) in a.analysisResult.clinicalTracks" :key="idx">{{ track }}</li>
                  </ul>
                </div>

                <p class="text-[11px] text-surface-400 italic pt-1 border-t border-surface-100">
                  {{ a.analysisResult.disclaimer }}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Medical Records Tab -->
      <div v-if="activeTab === 'records'" class="card">
        <h3 class="font-semibold text-surface-900 mb-4">Historique médical</h3>
        <div v-if="patient.medicalRecords?.length" class="space-y-4">
          <article
            v-for="record in patient.medicalRecords"
            :key="record.id"
            class="rounded-xl border border-surface-200 p-4 dark:border-surface-700"
          >
            <!-- En-tête : le titre réel du compte rendu, sa nature, sa date.
                 C'est `type` qui s'affichait ici — le praticien lisait
                 « visit » en guise de titre. -->
            <header class="flex items-start justify-between gap-4">
              <div class="min-w-0">
                <h4 class="font-medium text-surface-900 dark:text-surface-100">
                  {{ record.title || labelTypeRecord(record.type) }}
                </h4>
                <p class="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-surface-400">
                  <span class="rounded-full bg-surface-100 px-2 py-0.5 dark:bg-surface-800">
                    {{ labelTypeRecord(record.type) }}
                  </span>
                  <!-- La date tenait dans une colonne étroite et se cassait sur
                       trois lignes. Elle reste ici d'un seul tenant. -->
                  <span class="whitespace-nowrap">{{ formatDate(record.date || record.createdAt) }}</span>
                  <span v-if="record.vetName" class="whitespace-nowrap">— {{ record.vetName }}</span>
                </p>
              </div>

              <div class="flex shrink-0 items-center gap-1">
                <button
                  type="button"
                  class="rounded-lg bg-surface-900 p-2 text-white transition-colors hover:bg-surface-700 dark:bg-surface-700 dark:hover:bg-surface-600"
                  title="Modifier ce compte rendu"
                  @click="ouvrirEditionRecord(record)"
                >
                  <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                  </svg>
                </button>
                <button
                  type="button"
                  class="rounded-lg p-2 text-surface-400 transition-colors hover:bg-danger-50 hover:text-danger-600"
                  title="Supprimer ce compte rendu"
                  @click="recordASupprimer = record"
                >
                  <svg class="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
              </div>
            </header>

            <!-- Le compte rendu est écrit en sections « intitulé / contenu ».
                 Rendu dans un paragraphe, tout se collait en un bloc illisible :
                 « Motif Boiterie… Anamnèse Le propriétaire… ». -->
            <div v-if="record.description" class="mt-3 space-y-2.5">
              <div v-for="(section, i) in sectionsDuRecord(record.description)" :key="i">
                <p v-if="section.titre" class="text-xs font-semibold uppercase tracking-wide text-surface-400">
                  {{ section.titre }}
                </p>
                <p class="whitespace-pre-line text-sm leading-relaxed text-surface-700 dark:text-surface-300">
                  {{ section.texte }}
                </p>
              </div>
            </div>
          </article>
        </div>
        <p v-else class="text-surface-400 text-center py-8">Aucun enregistrement médical</p>
      </div>

      <!-- Reprise d'un compte rendu -->
      <div v-if="recordEnEdition" class="modal-overlay">
        <div class="modal-panel max-w-2xl p-6">
          <div class="mb-6 flex items-center justify-between">
            <h2 class="text-xl font-bold text-surface-900">Modifier le compte rendu</h2>
            <button class="rounded-lg p-2 hover:bg-surface-100" @click="recordEnEdition = null">
              <svg class="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form class="space-y-4" @submit.prevent="enregistrerRecord">
            <div class="grid gap-4 sm:grid-cols-3">
              <div class="sm:col-span-2">
                <label class="label" for="cr-titre">Titre</label>
                <input id="cr-titre" v-model="formRecord.title" type="text" class="input" required />
              </div>
              <div>
                <label class="label" for="cr-date">Date</label>
                <input id="cr-date" v-model="formRecord.date" type="date" class="input" />
              </div>
            </div>

            <div>
              <label class="label" for="cr-corps">Compte rendu</label>
              <!-- Les intitulés de section sont sur leur propre ligne : on
                   édite le texte tel qu'il est rangé, sans forme imposée. -->
              <textarea id="cr-corps" v-model="formRecord.body" class="input font-mono text-sm" rows="16" required></textarea>
              <p class="mt-1 text-xs text-surface-400">
                Une ligne seule fait un intitulé de section, le texte suit en dessous.
              </p>
            </div>

            <p v-if="erreurRecord" class="workspace-error" role="alert">{{ erreurRecord }}</p>

            <div class="flex gap-3 pt-2">
              <button type="button" class="btn-secondary flex-1" @click="recordEnEdition = null">Annuler</button>
              <button type="submit" class="btn-primary flex-1" :disabled="enregistrementRecord">
                {{ enregistrementRecord ? 'Enregistrement…' : 'Enregistrer' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Suppression : confirmée, parce qu'elle ne se défait pas -->
      <div v-if="recordASupprimer" class="modal-overlay">
        <div class="modal-panel max-w-md p-6">
          <h2 class="text-lg font-bold text-surface-900">Supprimer ce compte rendu ?</h2>
          <p class="mt-2 text-sm text-surface-600">
            « {{ recordASupprimer.title || labelTypeRecord(recordASupprimer.type) }} » du
            {{ formatDate(recordASupprimer.date || recordASupprimer.createdAt) }} sera retiré du
            dossier de {{ patient?.name }}. Cette suppression ne se défait pas.
          </p>
          <p v-if="erreurRecord" class="workspace-error mt-3" role="alert">{{ erreurRecord }}</p>
          <div class="mt-5 flex gap-3">
            <button type="button" class="btn-secondary flex-1" @click="recordASupprimer = null">Annuler</button>
            <button type="button" class="btn-danger flex-1" :disabled="suppressionRecord" @click="supprimerRecord">
              {{ suppressionRecord ? 'Suppression…' : 'Supprimer' }}
            </button>
          </div>
        </div>
      </div>

      <!-- Add Note Tab -->
      <div v-if="activeTab === 'addnote'" class="card">
        <h3 class="font-semibold text-surface-900 mb-4">Ajouter une note</h3>
        
        <form @submit.prevent="handleAddNote" class="space-y-4">
          <div>
            <label class="label">Type de note</label>
            <select v-model="noteForm.type" class="input">
              <option value="vaccine">Vaccin</option>
              <option value="medication">Médicament</option>
              <option value="vetVisit">Visite vétérinaire</option>
              <option value="surgery">Chirurgie</option>
            </select>
          </div>

          <div>
            <!-- L'intitulé suit le type : « Nom » n'a pas le même sens pour un
                 vaccin et pour une visite, dont c'est le motif qu'on saisit. -->
            <label class="label">{{ intituleNote.label }}</label>
            <input v-model="noteForm.name" type="text" class="input" :placeholder="intituleNote.exemple" required />
          </div>

          <div v-if="noteForm.type === 'medication'">
            <label class="label">Dosage</label>
            <input v-model="noteForm.dosage" type="text" class="input" placeholder="Ex: 1 comprimé/jour" />
          </div>

          <div>
            <label class="label">Notes additionnelles</label>
            <textarea v-model="noteForm.notes" class="input" rows="3" placeholder="Notes..."></textarea>
          </div>

          <div v-if="noteError" class="bg-danger-50 text-danger-600 px-4 py-3 rounded-xl text-sm">
            {{ noteError }}
          </div>

          <div v-if="noteSuccess" class="bg-success-50 text-success-600 px-4 py-3 rounded-xl text-sm">
            {{ noteSuccess }}
          </div>

          <button type="submit" :disabled="noteLoading" class="btn-primary w-full">
            {{ noteLoading ? 'Ajout en cours...' : 'Ajouter la note' }}
          </button>
        </form>
      </div>
    </div>

    <!-- Modale d'édition de la fiche patient -->
    <div v-if="showEditPatient" class="modal-overlay">
      <div class="modal-panel max-w-lg p-6">
        <div class="flex items-center justify-between mb-5">
          <h2 class="text-lg font-bold text-surface-900">Modifier la fiche patient</h2>
          <button type="button" class="p-2 hover:bg-surface-100 rounded-lg" @click="showEditPatient = false">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form class="space-y-4" @submit.prevent="savePatientProfile">
          <div class="grid sm:grid-cols-2 gap-4">
            <div>
              <label class="label">Nom *</label>
              <input v-model="editPatientForm.name" type="text" class="input" required />
            </div>
            <div>
              <label class="label">Espèce</label>
              <select v-model="editPatientForm.species" class="input">
                <option value="dog">Chien</option>
                <option value="cat">Chat</option>
                <option value="nac">NAC</option>
              </select>
            </div>
          </div>
          <div class="grid sm:grid-cols-2 gap-4">
            <div>
              <label class="label">Race</label>
              <input v-model="editPatientForm.breed" type="text" class="input" placeholder="Ex: Golden Retriever" />
            </div>
            <div>
              <label class="label">Poids (kg)</label>
              <input v-model.number="editPatientForm.weight" type="number" step="0.1" min="0" class="input" />
            </div>
          </div>
          <div>
            <label class="label">Date de naissance</label>
            <input v-model="editPatientForm.birthDate" type="date" class="input" />
          </div>

          <p v-if="editPatientError" class="workspace-error" role="alert">{{ editPatientError }}</p>

          <div class="flex gap-3 pt-2">
            <button type="button" class="btn-secondary flex-1" @click="showEditPatient = false">Annuler</button>
            <button type="submit" class="btn-primary flex-1" :disabled="savingPatient">
              {{ savingPatient ? 'Enregistrement…' : 'Enregistrer' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- Aperçu visuel (Lightbox radio / image / PDF) -->
    <div v-if="previewDoc" class="modal-overlay" @click.self="closePreviewAttachment">
      <div class="modal-panel max-w-5xl w-full p-4 sm:p-6 flex flex-col max-h-[90vh]">
        <div class="flex items-center justify-between gap-3 mb-3">
          <div class="min-w-0">
            <h3 class="font-semibold text-surface-900 truncate">{{ previewDoc.fileName }}</h3>
            <p class="text-xs text-surface-500">{{ getCategoryLabel(previewDoc.category) }}</p>
          </div>
          <div class="flex items-center gap-2">
            <button type="button" class="btn-secondary !py-1.5 !px-3 text-xs" @click="downloadAttachment(previewDoc.id, previewDoc.fileName)">
              Télécharger
            </button>
            <button type="button" class="p-2 hover:bg-surface-100 rounded-lg" aria-label="Fermer l'aperçu" @click="closePreviewAttachment">
              <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>
        </div>
        <div class="flex-1 min-h-0 overflow-auto rounded-xl bg-surface-950/90 flex items-center justify-center p-2">
          <div v-if="previewLoading" class="py-16 text-sm text-surface-300">Chargement de l'aperçu…</div>
          <iframe
            v-else-if="previewUrl && previewDoc.fileType === 'pdf'"
            :src="previewUrl"
            class="w-full h-[72vh] rounded-lg bg-white"
            title="Aperçu PDF"
          />
          <img
            v-else-if="previewUrl"
            :src="previewUrl"
            :alt="previewDoc.fileName"
            class="max-h-[72vh] max-w-full object-contain rounded-lg"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'auth',
})

const route = useRoute()
const api = useVetApi()

const patient = ref<any>(null)
const loading = ref(true)
const error = ref('')
const activeTab = ref('healthbook')

const tabs = [
  { id: 'healthbook', label: '📋 Carnet de santé' },
  { id: 'weight', label: '⚖️ Poids' },
  { id: 'attachments', label: '📎 Documents & Analyses' },
  { id: 'records', label: '📄 Dossier médical' },
  { id: 'addnote', label: '✏️ Ajouter une note' },
]

const noteForm = ref({
  type: 'vaccine',
  name: '',
  dosage: '',
  notes: '',
})
const noteLoading = ref(false)
const noteError = ref('')
const noteSuccess = ref('')

const weightRecords = ref<any[]>([])
const showAddWeight = ref(false)
const weightForm = ref({ weight: 0, date: new Date().toISOString().split('T')[0], notes: '' })
const attachments = ref<any[]>([])
const uploadCategory = ref('lab_result')
const autoAnalyzeOnUpload = ref(true)
const uploadingFile = ref(false)
const expandedAnalysisId = ref<number | null>(null)
const analyzingIds = reactive<Record<number, boolean>>({})
const savingToRecordIds = reactive<Record<number, boolean>>({})
const savedToRecordIds = reactive<Record<number, boolean>>({})

// ---------- Assistant du dossier ----------
// Panneau additif : il lit le dossier via l'API, il n'ecrit rien.
interface AssistantSource {
  label: string
  date: string | null
}
interface AssistantMessage {
  role: 'user' | 'assistant'
  content: string
  sources?: AssistantSource[]
}

// Nombre de tours renvoyes au backend comme contexte conversationnel.
const ASSISTANT_HISTORY_LIMIT = 8

const assistantOpen = ref(false)
const assistantQuestion = ref('')
const assistantMessages = ref<AssistantMessage[]>([])
const assistantLoading = ref(false)
const assistantError = ref('')
const assistantScroll = ref<HTMLElement | null>(null)

const assistantSuggestions = [
  'Quand a-t-il été vacciné pour la dernière fois ?',
  'Quels traitements sont en cours ?',
  'Comment son poids a-t-il évolué ?',
]

// Le dernier tour est une question restée sans réponse : on peut la rejouer.
const assistantCanRetry = computed(() => {
  const last = assistantMessages.value[assistantMessages.value.length - 1]
  return !!last && last.role === 'user' && !assistantLoading.value
})

const scrollAssistantToBottom = async () => {
  await nextTick()
  const el = assistantScroll.value
  if (el) el.scrollTop = el.scrollHeight
}

const askAssistant = async (preset?: string) => {
  if (assistantLoading.value) return

  const question = (typeof preset === 'string' ? preset : assistantQuestion.value).trim()
  if (!question) return

  // L'historique est calcule avant d'empiler la question courante :
  // le backend recoit les tours precedents, pas la question qu'il traite.
  const history = assistantMessages.value
    .slice(-ASSISTANT_HISTORY_LIMIT)
    .map((m) => ({ role: m.role, content: m.content }))

  assistantError.value = ''
  assistantMessages.value.push({ role: 'user', content: question })
  assistantQuestion.value = ''
  assistantLoading.value = true
  scrollAssistantToBottom()

  try {
    const response = await api.post<{ answer: string; sources: AssistantSource[] }>(
      `/vet/patients/${route.params.token}/assistant`,
      { question, history }
    )

    if (!response.success) {
      assistantError.value =
        response.message ||
        "L'assistant n'a pas pu traiter cette question. Réessayez dans un instant."
      return
    }

    const answer = (response.data?.answer || '').trim()
    if (!answer) {
      assistantError.value =
        "L'assistant n'a rien trouvé dans ce dossier pour répondre à cette question. Reformulez-la, ou vérifiez directement les onglets ci-dessous."
      return
    }

    assistantMessages.value.push({
      role: 'assistant',
      content: answer,
      sources: Array.isArray(response.data?.sources) ? response.data.sources : [],
    })
  } catch (e) {
    assistantError.value =
      "La question n'a pas pu être transmise : connexion au serveur interrompue. Vérifiez votre réseau, puis réessayez."
  } finally {
    assistantLoading.value = false
    scrollAssistantToBottom()
  }
}

const retryAssistant = () => {
  const last = assistantMessages.value[assistantMessages.value.length - 1]
  if (!last || last.role !== 'user' || assistantLoading.value) return
  assistantMessages.value.pop()
  askAssistant(last.content)
}

/**
 * Les rubriques du carnet, lues telles qu'elles arrivent.
 *
 * Le serveur les renvoie déjà en tableaux, mais d'anciennes réponses pouvaient
 * les donner en chaîne : on accepte les deux, sans qu'un JSON mal formé fasse
 * tomber toute la page.
 */
const RUBRIQUES = ['vaccines', 'medications', 'surgeries', 'vetVisits', 'allergies'] as const

const healthBookData = computed(() => {
  const hb = patient.value?.healthBook
  if (!hb) return {} as Record<string, any[]>

  const lire = (valeur: any): any[] => {
    if (Array.isArray(valeur)) return valeur
    if (typeof valeur === 'string' && valeur) {
      try {
        return JSON.parse(valeur)
      } catch {
        return []
      }
    }
    return []
  }

  return Object.fromEntries(RUBRIQUES.map((r) => [r, lire(hb[r])])) as Record<string, any[]>
})

const getSpeciesLabel = (species: string) => {
  return species === 'dog' ? 'Chien' : 'Chat'
}

const formatDate = (date: string) => {
  if (!date) return ''
  return new Date(date).toLocaleDateString('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

/* ---------- Comptes rendus du dossier ---------- */

const TYPES_RECORD: Record<string, string> = {
  visit: 'Visite',
  vaccine: 'Vaccination',
  treatment: 'Traitement',
}

const labelTypeRecord = (type: string) => TYPES_RECORD[type] ?? 'Compte rendu'

/**
 * Découpe un compte rendu en sections.
 *
 * Il est rangé sous la forme « intitulé, retour à la ligne, contenu », les
 * sections séparées par une ligne vide. Rendu tel quel dans un paragraphe,
 * tout se collait : « Motif Boiterie… Anamnèse Le propriétaire… ».
 */
const sectionsDuRecord = (description: string) => {
  return String(description ?? '')
    .split(/\n\s*\n/)
    .map((bloc) => bloc.trim())
    .filter(Boolean)
    .map((bloc) => {
      const lignes = bloc.split('\n')
      // Une première ligne courte et sans ponctuation finale est un intitulé ;
      // un bloc d'un seul tenant reste du texte libre.
      const premiere = lignes[0].trim()
      const estIntitule = lignes.length > 1 && premiere.length <= 40 && !/[.!?]$/.test(premiere)
      return estIntitule
        ? { titre: premiere, texte: lignes.slice(1).join('\n').trim() }
        : { titre: '', texte: bloc }
    })
}

const recordEnEdition = ref<any>(null)
const recordASupprimer = ref<any>(null)
const formRecord = ref({ title: '', body: '', date: '' })
const enregistrementRecord = ref(false)
const suppressionRecord = ref(false)
const erreurRecord = ref('')

const ouvrirEditionRecord = (record: any) => {
  recordEnEdition.value = record
  erreurRecord.value = ''
  formRecord.value = {
    title: record.title || '',
    body: record.description || '',
    date: String(record.date || record.createdAt || '').slice(0, 10),
  }
}

const enregistrerRecord = async () => {
  enregistrementRecord.value = true
  erreurRecord.value = ''

  const response = await api.put<any>(
    `/vet/records/reports/${recordEnEdition.value.id}`,
    { ...formRecord.value },
    { silent: true }
  )

  if (response.success) {
    recordEnEdition.value = null
    await fetchPatient()
  } else {
    erreurRecord.value = response.message || "Le compte rendu n'a pas pu être enregistré."
  }

  enregistrementRecord.value = false
}

const supprimerRecord = async () => {
  suppressionRecord.value = true
  erreurRecord.value = ''

  const response = await api.del<any>(
    `/vet/records/reports/${recordASupprimer.value.id}`,
    { silent: true }
  )

  if (response.success) {
    recordASupprimer.value = null
    await fetchPatient()
  } else {
    erreurRecord.value = response.message || "Le compte rendu n'a pas pu être supprimé."
  }

  suppressionRecord.value = false
}

const intituleNote = computed(() => {
  const par: Record<string, { label: string; exemple: string }> = {
    vaccine: { label: 'Vaccin', exemple: 'Ex : rage, CHPPiL' },
    medication: { label: 'Médicament', exemple: 'Ex : Milbemax' },
    vetVisit: { label: 'Motif de la visite', exemple: 'Ex : vermifugation, passeport, visite d’achat' },
    surgery: { label: 'Intervention', exemple: 'Ex : stérilisation' },
  }
  return par[noteForm.value.type] ?? { label: 'Nom / Description', exemple: '' }
})

const handleAddNote = async () => {
  noteLoading.value = true
  noteError.value = ''
  noteSuccess.value = ''

  try {
    // Une visite se range sous `reason` dans le carnet de santé, pas sous
    // `name` : c'est la clé que lit l'application du propriétaire.
    const estVisite = noteForm.value.type === 'vetVisit'

    const response = await api.post(`/vet/patients/${route.params.token}/notes`, {
      type: noteForm.value.type,
      data: {
        ...(estVisite
          ? { reason: noteForm.value.name }
          : { name: noteForm.value.name, dosage: noteForm.value.dosage }),
        notes: noteForm.value.notes,
      },
    })

    if (response.success) {
      noteSuccess.value = 'Note ajoutée avec succès'
      noteForm.value = { type: 'vaccine', name: '', dosage: '', notes: '' }
      // Refresh patient data
      await fetchPatient()
    } else {
      noteError.value = response.message || 'Erreur lors de l\'ajout'
    }
  } catch (e) {
    noteError.value = 'Erreur de connexion'
  } finally {
    noteLoading.value = false
  }
}

const fetchPatient = async () => {
  try {
    const response = await api.get<any>(`/vet/patients/${route.params.token}`)
    if (response.success && response.data) {
      patient.value = response.data
    } else {
      error.value = response.message || 'Patient non trouvé'
    }
  } catch (e) {
    error.value = 'Erreur de connexion'
  } finally {
    loading.value = false
  }
}

const loadWeightRecords = async () => {
  if (!patient.value?.id && !patient.value?.name) return
  const query = patient.value.id
    ? `petId=${encodeURIComponent(patient.value.id)}`
    : `petName=${encodeURIComponent(patient.value.name)}`
  const response = await api.get<any>(`/vet/weight?${query}`)
  if (response.success && response.data) {
    weightRecords.value = response.data
  }
}

const addWeight = async () => {
  const response = await api.post<any>('/vet/weight', {
    petName: patient.value.name,
    petId: patient.value.id,
    ...weightForm.value,
    unit: 'kg',
  })
  if (response.success) {
    showAddWeight.value = false
    weightForm.value = { weight: 0, date: new Date().toISOString().split('T')[0], notes: '' }
    loadWeightRecords()
  }
}

const loadAttachments = async () => {
  if (!patient.value?.id && !patient.value?.name) return
  const query = patient.value.id
    ? `petId=${encodeURIComponent(patient.value.id)}`
    : `petName=${encodeURIComponent(patient.value.name)}`
  const response = await api.get<any>(`/vet/attachments?${query}`)
  if (response.success && response.data) {
    attachments.value = response.data
  }
}

const ANALYZABLE_EXTS = new Set(['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif'])
const canAnalyzeFile = (type: string) => ANALYZABLE_EXTS.has((type || '').toLowerCase().replace(/^\./, ''))

const getCategoryLabel = (category: string) =>
  ({
    lab_result: "Résultat d'analyse",
    xray: 'Radio / Imagerie',
    report: 'Compte rendu',
    other: 'Document',
  } as Record<string, string>)[category] || 'Document'

const getCategoryIcon = (category: string, fileType: string) => {
  if (category === 'lab_result') return '🧪'
  if (category === 'xray') return '🩻'
  return getFileTypeIcon(fileType)
}

const getParamStatusLabel = (status: string) =>
  ({ low: 'Bas', normal: 'Normal', high: 'Élevé', unknown: '—' } as Record<string, string>)[status] || '—'

const getParamStatusClass = (status: string) => {
  if (status === 'high') return 'inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-danger-100 text-danger-700'
  if (status === 'low') return 'inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-warning-100 text-warning-800'
  if (status === 'normal') return 'inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-success-100 text-success-700'
  return 'inline-block px-2 py-0.5 rounded-full text-xs font-medium bg-surface-100 text-surface-500'
}

const analyzeAttachment = async (attachment: any) => {
  analyzingIds[attachment.id] = true
  try {
    const response = await api.post<any>(`/vet/attachments/${attachment.id}/analyze`, {}, { silent: true })
    if (response.success && response.data) {
      const idx = attachments.value.findIndex((item) => item.id === attachment.id)
      if (idx !== -1) attachments.value[idx] = response.data
      expandedAnalysisId.value = attachment.id
      useToasts().push('Analyse IA terminée.', 'success')
    } else {
      useToasts().push(response.message || "L'analyse IA du document a échoué.")
    }
  } finally {
    analyzingIds[attachment.id] = false
  }
}

const saveAnalysisToRecord = async (attachment: any) => {
  savingToRecordIds[attachment.id] = true
  try {
    const response = await api.post<any>(`/vet/attachments/${attachment.id}/save-to-record`, {}, { silent: true })
    if (response.success) {
      savedToRecordIds[attachment.id] = true
      useToasts().push('Synthèse ajoutée au dossier médical.', 'success')
      await loadPatient()
    } else {
      useToasts().push(response.message || "Impossible d'ajouter la synthèse au dossier.")
    }
  } finally {
    savingToRecordIds[attachment.id] = false
  }
}

const uploadFile = async (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return

  const formData = new FormData()
  formData.append('file', file)
  if (patient.value.id) formData.append('petId', String(patient.value.id))
  formData.append('petName', patient.value.name)
  formData.append('category', uploadCategory.value || 'other')

  const authStore = useVetAuthStore()
  const config = useRuntimeConfig()
  const baseUrl = config.public.apiBase || 'http://localhost:3333'

  uploadingFile.value = true
  try {
    const res = await fetch(`${baseUrl}/vet/attachments`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authStore.token}` },
      body: formData,
    })
    const data = await res.json().catch(() => null)
    if (res.ok && data?.success && data.data) {
      await loadAttachments()
      if (autoAnalyzeOnUpload.value && canAnalyzeFile(data.data.fileType)) {
        await analyzeAttachment(data.data)
      }
    } else {
      useToasts().push(data?.message || "L'envoi du document a échoué.")
    }
  } catch {
    useToasts().push("Erreur de connexion lors de l'envoi du document.")
  } finally {
    uploadingFile.value = false
  }
  input.value = ''
}

const downloadAttachment = async (id: number, fileName: string) => {
  const authStore = useVetAuthStore()
  const config = useRuntimeConfig()
  const baseUrl = config.public.apiBase || 'http://localhost:3333'

  const res = await fetch(`${baseUrl}/vet/attachments/${id}/download`, {
    headers: { Authorization: `Bearer ${authStore.token}` },
  })
  if (!res.ok) {
    useToasts().push('Le téléchargement du document a échoué.')
    return
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = fileName
  a.click()
  URL.revokeObjectURL(url)
}

const deleteAttachment = async (id: number) => {
  if (!confirm('Supprimer ce fichier ?')) return
  const response = await api.del<any>(`/vet/attachments/${id}`)
  if (response.success) {
    attachments.value = attachments.value.filter(a => a.id !== id)
  }
}

// ---------- Aperçu visuel (radios / PDF) ----------
const previewDoc = ref<any | null>(null)
const previewUrl = ref<string | null>(null)
const previewLoading = ref(false)

const canPreviewFile = (fileType: string) =>
  ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'gif'].includes((fileType || '').toLowerCase())

const closePreviewAttachment = () => {
  if (previewUrl.value) {
    URL.revokeObjectURL(previewUrl.value)
    previewUrl.value = null
  }
  previewDoc.value = null
}

const openPreviewAttachment = async (attachment: any) => {
  closePreviewAttachment()
  previewDoc.value = attachment
  previewLoading.value = true
  try {
    const authStore = useVetAuthStore()
    const config = useRuntimeConfig()
    const baseUrl = config.public.apiBase || 'http://localhost:3333'
    const res = await fetch(`${baseUrl}/vet/attachments/${attachment.id}/download`, {
      headers: { Authorization: `Bearer ${authStore.token}` },
    })
    if (!res.ok) {
      useToasts().push("Impossible d'afficher l'aperçu du document.")
      closePreviewAttachment()
      return
    }
    const blob = await res.blob()
    previewUrl.value = URL.createObjectURL(blob)
  } catch {
    useToasts().push("Erreur de connexion lors de l'aperçu.")
    closePreviewAttachment()
  } finally {
    previewLoading.value = false
  }
}

onBeforeUnmount(() => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
})

// ---------- Édition de la fiche patient ----------
const showEditPatient = ref(false)
const savingPatient = ref(false)
const editPatientError = ref('')
const editPatientForm = ref({
  name: '',
  species: 'dog',
  breed: '',
  weight: null as number | null,
  birthDate: '',
})

const openEditPatient = () => {
  if (!patient.value) return
  editPatientForm.value = {
    name: patient.value.name || '',
    species: patient.value.species || 'dog',
    breed: patient.value.breed || '',
    weight: patient.value.weight != null ? Number(patient.value.weight) : null,
    birthDate: patient.value.birthDate ? String(patient.value.birthDate).slice(0, 10) : '',
  }
  editPatientError.value = ''
  showEditPatient.value = true
}

const savePatientProfile = async () => {
  savingPatient.value = true
  editPatientError.value = ''
  const response = await api.put<any>(
    `/vet/patients/${route.params.token}`,
    {
      name: editPatientForm.value.name.trim(),
      species: editPatientForm.value.species,
      breed: editPatientForm.value.breed.trim() || null,
      weight: editPatientForm.value.weight,
      birthDate: editPatientForm.value.birthDate || null,
    },
    { silent: true }
  )
  savingPatient.value = false
  if (response.success) {
    showEditPatient.value = false
    useToasts().push('Fiche patient mise à jour.', 'success')
    await loadPatient()
  } else {
    editPatientError.value = response.message || "La fiche n'a pas pu être enregistrée."
  }
}

const getFileTypeIcon = (type: string) => {
  const icons: Record<string, string> = { pdf: '📄', jpg: '🖼️', jpeg: '🖼️', png: '🖼️', gif: '🖼️', webp: '🖼️', doc: '📝', docx: '📝' }
  return icons[type] || '📎'
}

const getFileTypeColor = (type: string) => {
  if (['jpg', 'jpeg', 'png', 'gif', 'webp'].includes(type)) return 'bg-primary-100'
  if (type === 'pdf') return 'bg-danger-100'
  return 'bg-surface-100'
}

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return bytes + ' o'
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' Ko'
  return (bytes / (1024 * 1024)).toFixed(1) + ' Mo'
}

const escapeCertHtml = (v: unknown) =>
  String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const generateVaccinationCertificate = () => {
  const vaccines = healthBookData.value.vaccines || []
  if (vaccines.length === 0) return

  const vaccineRows = vaccines.map((v: any) => `
    <tr>
      <td style="padding:8px;border-bottom:1px solid #eee">${escapeCertHtml(v.name)}</td>
      <td style="padding:8px;border-bottom:1px solid #eee">${escapeCertHtml(v.date || '-')}</td>
      <td style="padding:8px;border-bottom:1px solid #eee">${escapeCertHtml(v.nextDate || '-')}</td>
      <td style="padding:8px;border-bottom:1px solid #eee">${escapeCertHtml(v.batch || '-')}</td>
    </tr>
  `).join('')

  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    useToasts().push('Autorisez les fenêtres pop-up pour imprimer le certificat.')
    return
  }
  const speciesText =
    patient.value.species === 'dog'
      ? 'Chien'
      : patient.value.species === 'cat'
        ? 'Chat'
        : patient.value.species === 'nac'
          ? 'NAC'
          : patient.value.species || 'Animal'
  printWindow.document.write(`<html><head><title>Carnet de vaccination - ${escapeCertHtml(patient.value.name)}</title>
<style>
  body{font-family:system-ui,sans-serif;padding:40px;color:#333;max-width:800px;margin:0 auto}
  table{width:100%;border-collapse:collapse;margin-top:16px}
  th{text-align:left;padding:8px;border-bottom:2px solid #333;font-size:13px;text-transform:uppercase;color:#666}
  .header{text-align:center;margin-bottom:32px;padding-bottom:16px;border-bottom:2px solid #333}
  .pet-info{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin-bottom:24px;padding:16px;background:#f9fafb;border-radius:8px}
  .pet-info div{font-size:14px}
  .pet-info strong{display:block;font-size:12px;text-transform:uppercase;color:#666;margin-bottom:4px}
  @media print{body{padding:20px}}
</style></head><body>
  <div class="header">
    <h1 style="margin:0">Carnet de Vaccination</h1>
    <p style="color:#666;margin:8px 0 0">Document vétérinaire officiel</p>
  </div>
  <div class="pet-info">
    <div><strong>Nom de l'animal</strong>${escapeCertHtml(patient.value.name)}</div>
    <div><strong>Espèce</strong>${escapeCertHtml(speciesText)}</div>
    <div><strong>Race</strong>${escapeCertHtml(patient.value.breed || 'Non renseignée')}</div>
    <div><strong>Date de naissance</strong>${patient.value.birthDate ? formatDate(patient.value.birthDate) : 'Non renseignee'}</div>
  </div>
  <h2 style="font-size:16px;margin-bottom:8px">Historique vaccinal</h2>
  <table>
    <thead>
      <tr><th>Vaccin</th><th>Date</th><th>Prochain rappel</th><th>N° Lot</th></tr>
    </thead>
    <tbody>${vaccineRows}</tbody>
  </table>
  <div style="margin-top:48px;padding-top:16px;border-top:1px solid #eee;display:flex;justify-content:space-between">
    <div><p style="font-size:12px;color:#666">Date d'emission: ${new Date().toLocaleDateString('fr-FR')}</p></div>
    <div style="text-align:right"><p style="font-size:12px;color:#666">Signature et cachet du vétérinaire</p><div style="width:200px;height:60px;border:1px dashed #ccc;border-radius:4px;margin-top:8px"></div></div>
  </div>
</body></html>`)
  printWindow.document.close()
  printWindow.print()
}

onMounted(async () => {
  await fetchPatient()
  if (patient.value) {
    loadWeightRecords()
    loadAttachments()
  }
})
</script>
