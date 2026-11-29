<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h1 class="page-title">Facturation</h1>
        <p class="page-subtitle">Gérez vos factures et devis</p>
      </div>
      <div class="flex gap-2">
        <button @click="exportInvoices" class="btn-secondary flex items-center gap-2">
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
          </svg>
          Exporter CSV
        </button>
        <button @click="ouvrirNouvelleFacture" class="btn-primary flex items-center gap-2">
          <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
          </svg>
          Nouvelle facture
        </button>
      </div>
    </div>

    <!-- Stats -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
      <div class="card">
        <p class="text-sm text-surface-500">Ce mois</p>
        <p class="text-2xl font-bold text-surface-900">{{ formatCurrency(monthlyStats.total) }}</p>
        <p v-if="monthlyStats.growth !== null" class="text-xs" :class="monthlyStats.growth >= 0 ? 'text-success-600' : 'text-danger-600'">
          {{ monthlyStats.growth >= 0 ? '+' : '' }}{{ monthlyStats.growth }}% vs mois dernier
        </p>
        <p v-else class="text-xs text-surface-400">Pas de comparaison possible</p>
      </div>
      <div class="card">
        <p class="text-sm text-surface-500">Reste à encaisser</p>
        <p class="text-2xl font-bold text-warning-600">{{ formatCurrency(monthlyStats.pending) }}</p>
        <p class="text-xs text-surface-500">sur {{ monthlyStats.pendingCount }} facture(s) en attente</p>
      </div>
      <div class="card">
        <p class="text-sm text-surface-500">Encaissé</p>
        <p class="text-2xl font-bold text-success-600">{{ formatCurrency(monthlyStats.paid) }}</p>
        <p class="text-xs text-surface-500">{{ monthlyStats.paidCount }} facture(s) soldée(s)</p>
      </div>
      <div class="card">
        <p class="text-sm text-surface-500">En retard</p>
        <p class="text-2xl font-bold text-danger-600">{{ formatCurrency(monthlyStats.overdue) }}</p>
        <p class="text-xs text-surface-500">{{ monthlyStats.overdueCount }} facture(s) échue(s)</p>
      </div>
    </div>

    <!-- Filters -->
    <div class="flex flex-wrap gap-3 mb-6">
      <div class="flex gap-2 bg-white rounded-lg p-1 border border-surface-200">
        <button 
          v-for="filter in statusFilters" 
          :key="filter.id"
          @click="activeFilter = filter.id"
          :class="[
            'px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
            activeFilter === filter.id ? 'bg-primary-600 text-white' : 'text-surface-600 hover:bg-surface-50'
          ]"
        >
          {{ filter.label }}
        </button>
      </div>
      <input 
        v-model="searchQuery" 
        type="text" 
        placeholder="Rechercher..." 
        class="input w-auto"
      />
    </div>

    <!-- Invoices List -->
    <div class="card overflow-hidden">
      <table class="w-full">
        <thead class="bg-surface-50">
          <tr>
            <th class="text-left py-3 px-4 text-sm font-medium text-surface-500">N° Facture</th>
            <th class="text-left py-3 px-4 text-sm font-medium text-surface-500">Client</th>
            <th class="text-left py-3 px-4 text-sm font-medium text-surface-500">Date</th>
            <th class="text-left py-3 px-4 text-sm font-medium text-surface-500">Échéance</th>
            <th class="text-right py-3 px-4 text-sm font-medium text-surface-500">Montant</th>
            <th class="text-right py-3 px-4 text-sm font-medium text-surface-500">Reste dû</th>
            <th class="text-center py-3 px-4 text-sm font-medium text-surface-500">Statut</th>
            <th class="text-right py-3 px-4 text-sm font-medium text-surface-500">Actions</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="invoice in filteredInvoices" :key="invoice.id" class="border-t border-surface-100 hover:bg-surface-50">
            <td class="py-3 px-4">
              <span class="font-mono text-sm font-medium text-surface-900">{{ invoice.number }}</span>
              <!-- Une facture annulée reste en place, avec son numéro : c'est
                   ce qui préserve la continuité de la séquence. On le dit. -->
              <span v-if="invoice.type === 'credit_note'" class="badge badge-accent ml-2">Avoir</span>
              <span v-else-if="invoice.cancelledBy" class="badge badge-warning ml-2" :title="`Annulée par ${invoice.cancelledBy}`">
                Annulée
              </span>
            </td>
            <td class="py-3 px-4">
              <div>
                <p class="font-medium text-surface-900">{{ invoice.clientName }}</p>
                <p class="text-xs text-surface-500">{{ invoice.petName }}</p>
              </div>
            </td>
            <td class="py-3 px-4 text-sm text-surface-600">{{ formatDate(invoice.date) }}</td>
            <td class="py-3 px-4 text-sm text-surface-600">{{ formatDate(invoice.dueDate) }}</td>
            <td class="py-3 px-4 text-right font-medium text-surface-900">{{ formatCurrency(invoice.total) }}</td>
            <!-- Un paiement en deux fois était invisible : la facture restait
                 « en attente » sans dire qu'elle était à moitié réglée. -->
            <td class="py-3 px-4 text-right text-sm">
              <span v-if="invoice.type === 'credit_note' || invoice.cancelledBy" class="text-surface-400">—</span>
              <span v-else-if="Number(invoice.remaining) <= 0" class="text-success-600">Soldée</span>
              <span v-else :class="Number(invoice.paid) > 0 ? 'text-warning-600 font-medium' : 'text-surface-600'">
                {{ formatCurrency(invoice.remaining) }}
              </span>
            </td>
            <td class="py-3 px-4 text-center">
              <span :class="getStatusClass(invoice.isOverdue ? 'overdue' : invoice.status)">
                {{ getStatusLabel(invoice.isOverdue ? 'overdue' : invoice.status) }}
              </span>
            </td>
            <td class="py-3 px-4">
              <div class="flex justify-end gap-1">
                <button @click="viewInvoice(invoice)" class="p-2 text-surface-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg" title="Voir">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                  </svg>
                </button>
                <button @click="downloadInvoice(invoice)" class="p-2 text-surface-400 hover:text-primary-600 hover:bg-primary-50 rounded-lg" title="Télécharger">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                  </svg>
                </button>
                <!-- Une facture annulée n'attend plus rien : proposer de
                     l'encaisser mènerait à un refus du serveur. -->
                <button v-if="invoice.status === 'pending' && invoice.type !== 'credit_note' && !invoice.cancelledBy" @click="viewInvoice(invoice)" class="p-2 text-surface-400 hover:text-success-600 hover:bg-success-50 rounded-lg" title="Enregistrer un règlement">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M5 13l4 4L19 7" />
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      
      <div v-if="filteredInvoices.length === 0" class="text-center py-12 text-surface-400">
        <svg class="w-12 h-12 mx-auto mb-3 opacity-50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
        <p>Aucune facture trouvée</p>
      </div>
    </div>

    <!-- New Invoice Modal -->
    <div v-if="showNewInvoice" class="modal-overlay">
      <div class="modal-panel max-w-2xl p-6">
        <div class="flex items-center justify-between mb-6">
          <h2 class="text-xl font-bold text-surface-900">Nouvelle facture</h2>
          <button @click="showNewInvoice = false" class="p-2 hover:bg-surface-100 rounded-lg">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form @submit.prevent="createInvoice" class="space-y-6">
          <!-- Client Info -->
          <div class="grid md:grid-cols-2 gap-4">
            <div>
              <label class="label">Nom du client *</label>
              <!-- Choisir dans le fichier rattache la facture au compte du
                   client, ce dont dépend son compte auxiliaire comptable. Le
                   texte libre reste permis : un client de passage n'y est pas
                   encore. -->
              <ClientPicker
                v-model="newInvoice.clientName"
                :entries="clientEntries"
                placeholder="Nom du client"
                required
                @select="onClientSelect"
              />
              <p v-if="newInvoice.userId || newInvoice.externalClientId" class="mt-1 text-xs text-success-600">
                Rattachée au dossier client
              </p>
            </div>
            <div>
              <label class="label">Email</label>
              <input v-model="newInvoice.clientEmail" type="email" class="input" />
            </div>
          </div>

          <!-- Reprise des consommations d'un séjour : jusqu'ici un médicament
               administré pendant l'hospitalisation sortait du stock puis
               disparaissait, et il fallait le refacturer de mémoire. -->
          <div v-if="staysWithConsumables.length">
            <label class="label">Reprendre les produits d'une hospitalisation</label>
            <div class="flex gap-2">
              <select v-model="selectedStayId" class="input flex-1">
                <option :value="null">Choisir un séjour…</option>
                <option v-for="h in staysWithConsumables" :key="h.id" :value="h.id">
                  {{ h.petName }} — {{ h.clientName }}
                </option>
              </select>
              <button type="button" :disabled="!selectedStayId || pullingStay" @click="pullConsumables" class="btn-secondary disabled:opacity-50">
                {{ pullingStay ? 'Reprise…' : 'Reprendre' }}
              </button>
            </div>
            <p v-if="pullNotice" class="mt-1 text-xs text-surface-500">{{ pullNotice }}</p>
          </div>

          <div>
            <label class="label">Animal concerné</label>
            <input v-model="newInvoice.petName" type="text" class="input" placeholder="Nom de l'animal" />
          </div>

          <!-- Items -->
          <div>
            <div class="flex items-center justify-between mb-3">
              <label class="label mb-0">Prestations</label>
              <button type="button" @click="addItem" class="text-sm text-primary-600 hover:text-primary-700 font-medium">
                + Ajouter une ligne
              </button>
            </div>
            <div class="space-y-2">
              <div v-for="(item, index) in newInvoice.items" :key="index" class="flex gap-2 items-start">
                <!-- Description : saisie libre, ou puisée dans le catalogue -->
                <div class="relative flex-1">
                  <input v-model="item.description" type="text" class="input w-full pr-10" placeholder="Description" />
                  <button
                    type="button"
                    class="absolute right-1 top-1/2 -translate-y-1/2 p-1.5 rounded-md text-surface-400 transition-colors hover:bg-surface-100 hover:text-primary-700 dark:hover:bg-surface-800"
                    :aria-expanded="openPicker === index"
                    aria-label="Choisir une prestation ou un article"
                    @click="togglePicker(index)"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7" />
                    </svg>
                  </button>

                  <Transition name="popover">
                    <div v-if="openPicker === index" class="absolute left-0 right-0 z-30 mt-1">
                      <!-- Ferme au clic ailleurs, sans écouteur global -->
                      <div class="fixed inset-0 -z-10" @mousedown="closePicker"></div>
                      <div class="rounded-xl border border-surface-200 bg-white shadow-lg dark:border-surface-700 dark:bg-surface-900">
                        <div class="border-b border-surface-100 p-2 dark:border-surface-800">
                          <input
                            v-model="pickerQuery"
                            type="text"
                            class="input w-full text-sm"
                            placeholder="Chercher une prestation ou un article…"
                          />
                        </div>
                        <ul class="max-h-56 overflow-y-auto py-1">
                          <li v-if="!catalogLoaded" class="px-3 py-2 text-sm text-surface-500">
                            Chargement du catalogue…
                          </li>
                          <li v-else-if="!filteredCatalog.length" class="px-3 py-2 text-sm text-surface-500">
                            {{ catalog.length ? 'Aucun résultat.' : 'Votre catalogue est vide : ajoutez des prestations dans les réglages, ou des articles dans l’inventaire.' }}
                          </li>
                          <li v-for="entry in filteredCatalog" :key="entry.key">
                            <button
                              type="button"
                              class="flex w-full items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-surface-100 dark:hover:bg-surface-800"
                              @click="pickEntry(index, entry)"
                            >
                              <span
                                class="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide"
                                :class="entry.kind === 'service'
                                  ? 'bg-primary-100 text-primary-800 dark:bg-primary-900/40 dark:text-primary-200'
                                  : 'bg-accent-100 text-accent-800 dark:bg-accent-900/40 dark:text-accent-200'"
                              >
                                {{ entry.kind === 'service' ? 'Presta' : 'Stock' }}
                              </span>
                              <span class="min-w-0 flex-1">
                                <span class="block truncate text-surface-900 dark:text-surface-100">{{ entry.label }}</span>
                                <!-- Le stock restant est dit ici : facturer un article épuisé se voit avant, pas après -->
                                <span v-if="entry.stock !== null" class="block text-[11px]" :class="entry.stock > 0 ? 'text-surface-400' : 'text-danger-600'">
                                  {{ entry.stock > 0 ? `${entry.stock} ${entry.unit} en stock` : 'épuisé' }}
                                </span>
                              </span>
                              <span class="shrink-0 font-medium text-surface-700 dark:text-surface-300">
                                {{ formatCurrency(entry.price) }}
                              </span>
                            </button>
                          </li>
                        </ul>
                      </div>
                    </div>
                  </Transition>
                </div>
                <input v-model.number="item.quantity" type="number" class="input w-20" placeholder="Qté" min="1" />
                <input v-model.number="item.unitPrice" type="number" step="0.01" class="input w-24" placeholder="Prix" />
                <!-- Le taux se choisit par ligne : l'acte et le médicament ne
                     relèvent pas forcément du même. Masqué en franchise en
                     base, où il n'y a rien à choisir. -->
                <select
                  v-if="!clinicInfo.vatExempt"
                  v-model.number="item.taxRate"
                  class="input w-24"
                  title="Taux de TVA de cette ligne"
                >
                  <option v-for="t in TAUX_TVA" :key="t" :value="t">{{ t }} %</option>
                </select>
                <div class="w-24 py-2 text-right font-medium text-surface-900">
                  {{ formatCurrency(item.quantity * item.unitPrice) }}
                </div>
                <button type="button" @click="removeItem(index)" class="p-2 text-danger-500 hover:bg-danger-50 rounded-lg">
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
          </div>

          <!-- Totals -->
          <div class="bg-surface-50 rounded-xl p-4">
            <div class="flex justify-between text-sm mb-2">
              <span class="text-surface-600">Sous-total HT</span>
              <span class="font-medium text-surface-900">{{ formatCurrency(subtotal) }}</span>
            </div>
            <!-- Une ligne par taux : dès qu'une facture en mêle plusieurs,
                 un total de TVA seul ne permet plus de la vérifier. -->
            <div v-for="part in ventilation" :key="part.rate" class="flex justify-between text-sm mb-2">
              <span class="text-surface-600">
                TVA {{ part.rate }} %
                <span v-if="ventilation.length > 1" class="text-surface-400">sur {{ formatCurrency(part.base) }}</span>
              </span>
              <span class="font-medium text-surface-900">{{ formatCurrency(part.tva) }}</span>
            </div>
            <div class="flex justify-between text-lg font-bold border-t border-surface-200 pt-2 mt-2">
              <span class="text-surface-900">Total TTC</span>
              <span class="text-primary-600">{{ formatCurrency(total) }}</span>
            </div>
          </div>

          <!-- Due Date -->
          <div class="grid md:grid-cols-2 gap-4">
            <div>
              <label class="label">Date de facturation</label>
              <input v-model="newInvoice.date" type="date" class="input" />
            </div>
            <div>
              <label class="label">Date d'échéance</label>
              <input v-model="newInvoice.dueDate" type="date" class="input" />
            </div>
          </div>

          <div>
            <label class="label">Notes</label>
            <textarea v-model="newInvoice.notes" class="input" rows="2" placeholder="Notes ou conditions particulières..."></textarea>
          </div>

          <p v-if="saveError" class="text-sm text-danger-600 pt-4" role="alert">{{ saveError }}</p>

          <div class="flex gap-3 pt-4">
            <button type="button" @click="showNewInvoice = false" class="flex-1 btn-secondary">
              Annuler
            </button>
            <button type="button" @click="saveAsDraft" :disabled="saving" class="btn-secondary disabled:opacity-50">
              Brouillon
            </button>
            <!-- « Créer et envoyer » : aucun envoi n'existe côté serveur, il n'y a
                 pas de gabarit de courriel de facture. Le bouton dit ce qu'il fait. -->
            <button type="submit" :disabled="saving" class="flex-1 btn-primary disabled:opacity-50">
              {{ saving ? 'Enregistrement...' : 'Créer la facture' }}
            </button>
          </div>
        </form>
      </div>
    </div>

    <!-- View Invoice Modal -->
    <div v-if="selectedInvoice" class="modal-overlay">
      <div class="modal-panel max-w-2xl p-6">
        <div class="flex items-center justify-between mb-6">
          <h2 class="text-xl font-bold text-surface-900">Facture {{ selectedInvoice.number }}</h2>
          <button @click="selectedInvoice = null" class="p-2 hover:bg-surface-100 rounded-lg">
            <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <!-- Invoice Preview -->
        <div class="border border-surface-200 rounded-xl p-6 mb-6">
          <div class="flex justify-between mb-8">
            <div>
              <h3 class="font-bold text-lg text-surface-900">{{ clinicInfo.name || 'Clinique Vétérinaire' }}</h3>
              <p class="text-sm text-surface-500">{{ [clinicInfo.address, [clinicInfo.postalCode, clinicInfo.city].filter(Boolean).join(' ')].filter(Boolean).join(' — ') }}</p>
              <p v-if="clinicInfo.phone" class="text-sm text-surface-500">{{ clinicInfo.phone }}</p>
            </div>
            <div class="text-right">
              <p class="text-2xl font-bold text-surface-900">{{ selectedInvoice.number }}</p>
              <p class="text-sm text-surface-500">Date: {{ formatDate(selectedInvoice.date) }}</p>
              <p class="text-sm text-surface-500">Échéance: {{ formatDate(selectedInvoice.dueDate) }}</p>
            </div>
          </div>

          <div class="mb-6">
            <p class="text-sm text-surface-500">Facturé à:</p>
            <p class="font-medium text-surface-900">{{ selectedInvoice.clientName }}</p>
            <p class="text-sm text-surface-500">{{ selectedInvoice.petName }}</p>
          </div>

          <table class="w-full mb-6">
            <thead>
              <tr class="border-b border-surface-200">
                <th class="text-left py-2 text-sm font-medium text-surface-500">Description</th>
                <th class="text-center py-2 text-sm font-medium text-surface-500">Qté</th>
                <th class="text-right py-2 text-sm font-medium text-surface-500">Prix unit.</th>
                <th class="text-right py-2 text-sm font-medium text-surface-500">Total</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="item in selectedInvoice.items" :key="item.description" class="border-b border-surface-100">
                <td class="py-2 text-surface-900">{{ item.description }}</td>
                <td class="py-2 text-center text-surface-600">{{ item.quantity }}</td>
                <td class="py-2 text-right text-surface-600">{{ formatCurrency(item.unitPrice) }}</td>
                <td class="py-2 text-right font-medium text-surface-900">{{ formatCurrency(item.quantity * item.unitPrice) }}</td>
              </tr>
            </tbody>
          </table>

          <div class="flex justify-end">
            <div class="w-48">
              <div class="flex justify-between text-sm mb-1">
                <span class="text-surface-500">Sous-total</span>
                <span class="text-surface-900">{{ formatCurrency(selectedInvoice.subtotal) }}</span>
              </div>
              <div v-for="part in ventilationDe(selectedInvoice)" :key="part.rate" class="flex justify-between text-sm mb-1">
                <span class="text-surface-500">
                  TVA {{ part.rate }} %
                  <span v-if="ventilationDe(selectedInvoice).length > 1" class="text-surface-400">
                    sur {{ formatCurrency(part.base) }}
                  </span>
                </span>
                <span class="text-surface-900">{{ formatCurrency(part.tva) }}</span>
              </div>
              <div class="flex justify-between font-bold text-lg border-t border-surface-200 pt-2 mt-2">
                <span>Total</span>
                <span class="text-primary-600">{{ formatCurrency(selectedInvoice.total) }}</span>
              </div>
            </div>
          </div>
        </div>

        <!-- Les règlements, et non un simple drapeau « payée » : un paiement en
             deux fois, un chèque et des espèces le même jour, un encaissement
             daté d'hier — rien de cela ne tient dans un statut. Et c'est de ce
             registre que le journal de banque est tiré. -->
        <div v-if="selectedInvoice.type !== 'credit_note' && selectedInvoice.status !== 'draft' && !selectedInvoice.cancelledBy" class="mb-6 rounded-xl border border-surface-200 p-5">
          <div class="flex items-center justify-between mb-4">
            <h3 class="font-semibold text-surface-900">Règlements</h3>
            <div class="text-right text-sm">
              <p class="text-surface-500">
                Encaissé {{ formatCurrency(paymentsPanel.paid) }} sur {{ formatCurrency(paymentsPanel.total) }}
              </p>
              <p v-if="paymentsPanel.remaining > 0" class="font-semibold text-warning-600">
                Reste {{ formatCurrency(paymentsPanel.remaining) }}
              </p>
              <p v-else class="font-semibold text-success-600">Soldée</p>
            </div>
          </div>

          <ul v-if="paymentsPanel.payments.length" class="mb-4 divide-y divide-surface-100">
            <li v-for="p in paymentsPanel.payments" :key="p.id" class="flex items-center justify-between py-2 text-sm">
              <span class="text-surface-700">
                {{ formatDate(p.date) }} — {{ paymentMethodLabel(p.method) }}
                <span v-if="p.reference" class="text-surface-400">({{ p.reference }})</span>
              </span>
              <span class="flex items-center gap-3">
                <span class="font-medium text-surface-900">{{ formatCurrency(p.amount) }}</span>
                <!-- Un règlement d'une période transmise au comptable ne se
                     retire plus : le bouton est absent, pas seulement inerte. -->
                <button
                  v-if="!p.locked"
                  type="button"
                  class="text-surface-400 hover:text-danger-600"
                  title="Retirer ce règlement"
                  @click="removePayment(p.id)"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                  </svg>
                </button>
                <span v-else class="text-[10px] uppercase tracking-wide text-surface-400" title="Période clôturée">Clos</span>
              </span>
            </li>
          </ul>
          <p v-else class="mb-4 text-sm text-surface-400">Aucun règlement enregistré.</p>

          <form v-if="paymentsPanel.remaining > 0.009" class="grid gap-3 sm:grid-cols-4" @submit.prevent="addPayment">
            <div>
              <label class="label" for="reglement-montant">Montant</label>
              <input id="reglement-montant" v-model.number="newPayment.amount" type="number" step="0.01" min="0.01" class="input" required />
            </div>
            <div>
              <label class="label" for="reglement-moyen">Moyen</label>
              <select id="reglement-moyen" v-model="newPayment.method" class="input">
                <option v-for="m in paymentMethods" :key="m.id" :value="m.id">{{ m.label }}</option>
              </select>
            </div>
            <div>
              <label class="label" for="reglement-date">Date</label>
              <input id="reglement-date" v-model="newPayment.date" type="date" class="input" required />
            </div>
            <div class="flex items-end">
              <button type="submit" class="btn-primary w-full" :disabled="paymentSaving">
                {{ paymentSaving ? 'Enregistrement…' : 'Encaisser' }}
              </button>
            </div>
            <p v-if="paymentError" class="workspace-error sm:col-span-4" role="alert">{{ paymentError }}</p>
          </form>
        </div>

        <div class="flex gap-3 flex-wrap">
          <button
            v-if="selectedInvoice.status === 'draft'"
            type="button"
            class="flex-1 btn-primary"
            :disabled="draftActionLoading"
            @click="issueDraft(selectedInvoice)"
          >
            {{ draftActionLoading ? 'Émission…' : 'Émettre la facture' }}
          </button>
          <button
            v-if="selectedInvoice.status === 'draft'"
            type="button"
            class="btn-secondary text-danger-600"
            :disabled="draftActionLoading"
            @click="deleteDraft(selectedInvoice)"
          >
            Supprimer le brouillon
          </button>

          <button @click="downloadInvoice(selectedInvoice)" class="flex-1 btn-secondary">
            Télécharger PDF
          </button>

          <!-- Une facture émise ne se supprime pas : elle s'annule par un
               avoir, qui porte sa propre numérotation et laisse la facture en
               place. -->
          <button
            v-if="selectedInvoice.type !== 'credit_note' && !selectedInvoice.cancelledBy && ['pending', 'paid', 'overdue'].includes(selectedInvoice.status)"
            class="flex-1 btn-secondary"
            @click="openCreditNote(selectedInvoice)"
          >
            Établir un avoir
          </button>

          <!-- Plus de « marquer payée » : le statut découle des règlements
               ci-dessus, et un drapeau posé sans encaissement correspondant
               ferait divergir la facture du journal de banque. -->
        </div>

        <div v-if="creditNoteFor" class="mt-4 pt-4 border-t border-surface-200">
          <label class="label" for="avoir-motif">Motif de l'avoir</label>
          <input
            id="avoir-motif"
            v-model="creditNoteReason"
            type="text"
            class="input"
            placeholder="Erreur de facturation, geste commercial…"
          />
          <p class="text-sm text-surface-500 mt-2">
            La facture {{ creditNoteFor.number }} sera marquée annulée. Elle
            restera consultable, avec son numéro — c'est ce qui préserve la
            continuité de la séquence.
          </p>
          <p v-if="creditNoteError" class="workspace-error mt-2" role="alert">{{ creditNoteError }}</p>
          <div class="flex gap-3 mt-3">
            <button type="button" class="flex-1 btn-secondary" @click="creditNoteFor = null">Annuler</button>
            <button type="button" class="flex-1 btn-primary" :disabled="creditNoteLoading" @click="confirmCreditNote">
              {{ creditNoteLoading ? 'Établissement…' : "Établir l'avoir" }}
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
definePageMeta({
  middleware: 'auth',
})

const api = useVetApi()
const authStore = useVetAuthStore()
const showNewInvoice = ref(false)
const selectedInvoice = ref<any>(null)
const searchQuery = ref('')
const activeFilter = ref('all')
const loading = ref(true)
const saving = ref(false)
const saveError = ref('')
const staysWithConsumables = ref<any[]>([])
const selectedStayId = ref<number | null>(null)
const pullingStay = ref(false)
const pullNotice = ref('')
/** Mouvements repris : transmis à la création pour ne pas les reproposer. */
const pulledMovementIds = ref<number[]>([])

const loadStays = async () => {
  // Reprendre les consommables d'un séjour suppose d'avoir accès aux séjours.
  // Une secrétaire facture sans cela : on ne lui propose simplement pas ce
  // raccourci, plutôt que de lui faire réclamer un refus.
  if (!authStore.can('hospitalization')) {
    staysWithConsumables.value = []
    return
  }

  const response = await api.get<any>('/vet/hospitalizations?status=all')
  staysWithConsumables.value = response.success ? response.data || [] : []
}

const pullConsumables = async () => {
  if (!selectedStayId.value) return
  pullingStay.value = true
  pullNotice.value = ''

  const response = await api.get<any>(`/vet/hospitalizations/${selectedStayId.value}/consumables`)
  const lines = response.success ? response.data || [] : []

  if (lines.length === 0) {
    pullNotice.value = 'Aucun produit non facturé pour ce séjour.'
  } else {
    const stay = staysWithConsumables.value.find((h) => h.id === selectedStayId.value)
    if (stay && !newInvoice.value.clientName) newInvoice.value.clientName = stay.clientName || ''
    if (stay && !newInvoice.value.petName) newInvoice.value.petName = stay.petName || ''

    // La ligne vide du départ cède la place plutôt que de rester au milieu.
    const existing = newInvoice.value.items.filter((i: any) => i.description || i.unitPrice)
    newInvoice.value.items = [
      ...existing,
      ...lines.map((l: any) => ({
        description: l.unit ? `${l.description} (${l.unit})` : l.description,
        quantity: l.quantity,
        unitPrice: l.unitPrice,
        taxRate: l.vatRate ?? tauxCabinet.value,
      })),
    ]
    pulledMovementIds.value = [...pulledMovementIds.value, ...lines.map((l: any) => l.movementId)]
    pullNotice.value = `${lines.length} produit(s) repris.`
  }

  pullingStay.value = false
}

const statusFilters = [
  { id: 'all', label: 'Toutes' },
  { id: 'pending', label: 'En attente' },
  { id: 'paid', label: 'Payées' },
  { id: 'overdue', label: 'En retard' },
  { id: 'draft', label: 'Brouillons' },
]

const monthlyStats = ref({
  total: 0,
  growth: null as number | null,
  pending: 0,
  pendingCount: 0,
  paid: 0,
  paidCount: 0,
  overdue: 0,
  overdueCount: 0,
})

const invoices = ref<any[]>([])

// Les champs fiscaux viennent des réglages du cabinet : ils figurent sur la
// facture, et le taux de TVA y est celui du praticien, pas une constante.
const clinicInfo = ref({
  name: '',
  address: '',
  postalCode: '',
  city: '',
  phone: '',
  siret: '',
  vatRate: 20,
  vatNumber: '',
  vatExempt: false,
  paymentTermsDays: 30,
})

/**
 * Échéance proposée, dérivée du délai de paiement du cabinet.
 *
 * Elle était figée à quinze jours tandis que la facture imprimée annonce
 * « paiement à N jours » d'après les réglages : le document se contredisait
 * lui-même sous les yeux du client.
 */
const echeanceParDefaut = () => {
  const jours = Number(clinicInfo.value?.paymentTermsDays ?? 30)
  const delai = Number.isFinite(jours) && jours >= 0 ? jours : 30
  return new Date(Date.now() + delai * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
}

/**
 * Les réglages arrivent après le premier rendu : l'échéance est donc recalculée
 * à l'ouverture du formulaire, et non figée à sa création.
 */
const ouvrirNouvelleFacture = () => {
  newInvoice.value.dueDate = echeanceParDefaut()
  // Les réglages arrivent après le premier rendu : les lignes encore sans taux
  // reçoivent celui du cabinet à l'ouverture, et non à leur création.
  for (const item of newInvoice.value.items) {
    if (item.taxRate === null || item.taxRate === undefined) item.taxRate = tauxCabinet.value
  }
  showNewInvoice.value = true
}

const newInvoice = ref({
  clientName: '',
  clientEmail: '',
  petName: '',
  // Rattachement au dossier client, posé par le sélecteur. C'est de là que
  // vient le compte auxiliaire comptable, stable là où un nom ne l'est pas.
  userId: null as number | null,
  externalClientId: null as number | null,
  date: new Date().toISOString().split('T')[0],
  dueDate: echeanceParDefaut(),
  items: [{ description: '', quantity: 1, unitPrice: 0, taxRate: null as number | null }],
  notes: '',
})

/* ---------- Le fichier clients, pour rattacher la facture ---------- */

const clientEntries = ref<any[]>([])

const loadClients = async () => {
  // Facturer sans voir le fichier clients reste possible : le nom se tape, et
  // le serveur rattache par l'adresse quand il la reconnaît.
  if (!authStore.can('clients')) return

  const response = await api.get<any>('/vet/clients')
  if (!response.success || !response.data) return

  const inscrits = (response.data.clients || []).map((l: any) => ({
    key: `u${l.user.id}`,
    label: [l.user.firstName, l.user.lastName].filter(Boolean).join(' ') || l.user.email,
    hint: l.user.email,
    badge: 'Inscrit',
    payload: { userId: l.user.id, email: l.user.email },
  }))

  const externes = (response.data.external || []).map((c: any) => ({
    key: `e${c.id}`,
    label: [c.firstName, c.lastName].filter(Boolean).join(' ') || c.email || 'Client',
    hint: c.email || c.phone || '',
    payload: { externalClientId: c.id, email: c.email },
  }))

  clientEntries.value = [...inscrits, ...externes]
}

const onClientSelect = (entry: any) => {
  const p = entry.payload || {}
  newInvoice.value.userId = p.userId ?? null
  newInvoice.value.externalClientId = p.externalClientId ?? null
  if (p.email) newInvoice.value.clientEmail = p.email
}

/* ---------- Règlements ---------- */

const paymentMethods = [
  { id: 'card', label: 'Carte bancaire' },
  { id: 'cash', label: 'Espèces' },
  { id: 'check', label: 'Chèque' },
  { id: 'transfer', label: 'Virement' },
  { id: 'other', label: 'Autre' },
]

const paymentMethodLabel = (id: string) =>
  paymentMethods.find((m) => m.id === id)?.label || id

const paymentsPanel = ref({ total: 0, paid: 0, remaining: 0, payments: [] as any[] })
const newPayment = ref({ amount: 0, method: 'card', date: new Date().toISOString().split('T')[0] })
const paymentSaving = ref(false)
const paymentError = ref('')

const loadPayments = async (invoiceId: number) => {
  const response = await api.get<any>(`/vet/invoices/${invoiceId}/payments`)
  if (!response.success || !response.data) return

  paymentsPanel.value = response.data
  // Le reste dû est pré-rempli : c'est le cas courant, et le retaper à chaque
  // fois n'apporte rien.
  newPayment.value.amount = response.data.remaining
  newPayment.value.date = new Date().toISOString().split('T')[0]
}

const addPayment = async () => {
  if (!selectedInvoice.value) return
  paymentError.value = ''
  paymentSaving.value = true

  const response = await api.post<any>(
    `/vet/invoices/${selectedInvoice.value.id}/payments`,
    { ...newPayment.value },
    { silent: true }
  )

  if (response.success) {
    await loadPayments(selectedInvoice.value.id)
    await Promise.all([fetchInvoices(), fetchStats()])
  } else {
    paymentError.value = response.message || 'Le règlement n’a pas pu être enregistré.'
  }

  paymentSaving.value = false
}

const removePayment = async (id: number) => {
  const response = await api.del<any>(`/vet/accounting/payments/${id}`, { silent: true })
  if (!response.success) {
    paymentError.value = response.message || 'Le règlement n’a pas pu être retiré.'
    return
  }
  paymentError.value = ''
  if (selectedInvoice.value) await loadPayments(selectedInvoice.value.id)
  await Promise.all([fetchInvoices(), fetchStats()])
}

/* ---------- Catalogue : prestations et articles en stock ---------- */

/*
 * Les deux existaient déjà, mais n'alimentaient pas la facturation : chaque
 * ligne se retapait à la main, prix compris. On les rassemble ici en une seule
 * liste cherchable. Rien n'est imposé : le texte libre reste possible, le
 * catalogue ne fait que remplir.
 */

interface CatalogEntry {
  key: string
  kind: 'service' | 'product'
  label: string
  price: number
  unit: string
  category: string
  /** Pour un article en stock seulement : ce qu'il en reste. */
  stock: number | null
  /** Taux propre à l'entrée. `null` = celui du cabinet. */
  vatRate: number | null
}

const catalog = ref<CatalogEntry[]>([])
const catalogLoaded = ref(false)
const openPicker = ref<number | null>(null)
const pickerQuery = ref('')

const loadCatalog = async () => {
  // Les deux sources sont indépendantes : l'échec de l'une ne prive pas de l'autre.
  const [services, inventory] = await Promise.all([
    api.get<any>('/vet/clinic/services'),
    // Le catalogue mêle actes et produits. Sans accès au stock, la facture se
    // compose à partir des seuls actes — et de lignes libres.
    authStore.can('stock')
      ? api.get<any>('/vet/inventory')
      : Promise.resolve({ success: false, data: null } as any),
  ])

  const entries: CatalogEntry[] = []

  if (services.success && Array.isArray(services.data)) {
    for (const s of services.data) {
      entries.push({
        key: `service-${s.id}`,
        kind: 'service',
        label: s.name,
        price: Number(s.price) || 0,
        unit: '',
        category: 'Prestation',
        stock: null,
        vatRate: s.vatRate ?? null,
      })
    }
  }

  if (inventory.success && Array.isArray(inventory.data)) {
    for (const i of inventory.data) {
      entries.push({
        key: `product-${i.id}`,
        kind: 'product',
        label: i.name,
        price: Number(i.price) || 0,
        unit: i.unit || '',
        category: i.category || 'Article',
        stock: typeof i.quantity === 'number' ? i.quantity : null,
        vatRate: i.vatRate ?? null,
      })
    }
  }

  catalog.value = entries
  catalogLoaded.value = true
}

const filteredCatalog = computed(() => {
  const q = pickerQuery.value.trim().toLowerCase()
  if (!q) return catalog.value
  return catalog.value.filter(
    (e) => e.label.toLowerCase().includes(q) || e.category.toLowerCase().includes(q)
  )
})

const togglePicker = (index: number) => {
  openPicker.value = openPicker.value === index ? null : index
  pickerQuery.value = ''
  if (openPicker.value !== null && !catalogLoaded.value) loadCatalog()
}

const pickEntry = (index: number, entry: CatalogEntry) => {
  const line = newInvoice.value.items[index]
  line.description = entry.unit ? `${entry.label} (${entry.unit})` : entry.label
  line.unitPrice = entry.price
  // Le taux suit l'article choisi : c'est tout l'intérêt de le renseigner au
  // catalogue plutôt que de le reposer à chaque ligne.
  line.taxRate = entry.vatRate ?? tauxCabinet.value
  openPicker.value = null
  pickerQuery.value = ''
}

const closePicker = () => {
  openPicker.value = null
}

/** Les taux proposés : ceux en vigueur en France, plus l'exonération. */
const TAUX_TVA = [20, 10, 5.5, 2.1, 0]

/** Le taux du cabinet, qui s'applique à défaut. Zéro en franchise en base. */
const tauxCabinet = computed(() =>
  clinicInfo.value.vatExempt ? 0 : Number(clinicInfo.value.vatRate ?? 20)
)

/**
 * La ventilation par taux de l'aperçu.
 *
 * Elle reprend la règle du serveur : la TVA est arrondie sur le cumul de
 * chaque taux, pas ligne à ligne, sinon l'aperçu et la facture émise
 * diffèrent d'un centime par ligne.
 */
const ventilation = computed(() => {
  const parTaux = new Map<number, number>()

  for (const item of newInvoice.value.items) {
    const taux = clinicInfo.value.vatExempt ? 0 : Number(item.taxRate ?? tauxCabinet.value)
    const base = Number(item.quantity) * Number(item.unitPrice)
    if (!Number.isFinite(base)) continue
    parTaux.set(taux, (parTaux.get(taux) ?? 0) + base)
  }

  return [...parTaux.entries()]
    .map(([rate, base]) => ({
      rate,
      base: Math.round(base * 100) / 100,
      tva: Math.round(((base * rate) / 100) * 100) / 100,
    }))
    .sort((a, b) => b.rate - a.rate)
})

/**
 * La ventilation d'une facture émise, lue sur ses lignes.
 *
 * Dès qu'une facture mêle plusieurs taux, la mention de chacun avec sa base
 * est obligatoire sur le document remis au client : un total de TVA seul ne
 * s'y vérifie pas. Les lignes anciennes, antérieures au taux par ligne,
 * retombent sur le taux de la facture.
 */
const ventilationDe = (invoice: any) => {
  const parTaux = new Map<number, number>()

  for (const item of invoice?.items ?? []) {
    const taux = Number(item.taxRate ?? invoice.taxRate ?? 0)
    parTaux.set(taux, (parTaux.get(taux) ?? 0) + Number(item.total ?? 0))
  }

  // Facture sans lignes chargées : on rend ce que la facture dit d'elle-même,
  // plutôt qu'un tableau vide qui effacerait la TVA du document.
  if (parTaux.size === 0) {
    return [
      {
        rate: Number(invoice?.taxRate ?? 0),
        base: Number(invoice?.subtotal ?? 0),
        tva: Number(invoice?.tax ?? 0),
      },
    ]
  }

  return [...parTaux.entries()]
    .map(([rate, base]) => ({
      rate,
      base: Math.round(base * 100) / 100,
      tva: Math.round(((base * rate) / 100) * 100) / 100,
    }))
    .sort((a, b) => b.rate - a.rate)
}

const subtotal = computed(() => ventilation.value.reduce((s, v) => s + v.base, 0))
const tax = computed(() => ventilation.value.reduce((s, v) => s + v.tva, 0))
const total = computed(() => subtotal.value + tax.value)

const fetchInvoices = async () => {
  loading.value = true
  const params = new URLSearchParams()
  if (activeFilter.value !== 'all') params.set('status', activeFilter.value)
  if (searchQuery.value) params.set('search', searchQuery.value)

  const response = await api.get<any>(`/vet/invoices?${params.toString()}`)
  if (response.success) {
    invoices.value = response.data
  }
  loading.value = false
}

const fetchStats = async () => {
  const response = await api.get<any>('/vet/invoices/stats')
  if (response.success && response.data) {
    // Le serveur fait foi, y compris pour le total : le recalcul local était de
    // toute façon écrasé par le spread juste en dessous.
    monthlyStats.value = { ...monthlyStats.value, ...response.data }
  }
}


const fetchClinicInfo = async () => {
  const response = await api.get<any>('/vet/clinic/info')
  if (response.success && response.data) {
    const d = response.data
    clinicInfo.value = {
      name: d.name || '',
      // La voie seule : le code postal et la ville sont rendus séparément sur
      // le document, pour une adresse correctement composée.
      address: d.address || '',
      postalCode: d.postalCode || '',
      city: d.city || '',
      phone: d.phone || '',
      siret: d.siret || '',
      vatRate: d.vatRate ?? 20,
      vatNumber: d.vatNumber || '',
      vatExempt: !!d.vatExempt,
      paymentTermsDays: d.paymentTermsDays ?? 30,
    }
  }
}

onMounted(() => {
  fetchInvoices()
  fetchStats()
  fetchClinicInfo()
  loadStays()
  loadClients()
})

watch([activeFilter], fetchInvoices)
let searchTimeout: any = null
watch(searchQuery, () => {
  clearTimeout(searchTimeout)
  searchTimeout = setTimeout(fetchInvoices, 400)
})

const filteredInvoices = computed(() => invoices.value)

const formatCurrency = (value: number) => {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(value)
}

const formatDate = (date: string) => {
  return new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
}

const getStatusClass = (status: string) => {
  const classes: Record<string, string> = {
    paid: 'px-2 py-1 text-xs font-medium rounded-full bg-success-100 text-success-700',
    pending: 'px-2 py-1 text-xs font-medium rounded-full bg-warning-100 text-warning-700',
    overdue: 'px-2 py-1 text-xs font-medium rounded-full bg-danger-100 text-danger-700',
    draft: 'px-2 py-1 text-xs font-medium rounded-full bg-surface-100 text-surface-600',
  }
  return classes[status] || ''
}

const getStatusLabel = (status: string) => {
  const labels: Record<string, string> = {
    paid: 'Payée',
    pending: 'En attente',
    overdue: 'En retard',
    draft: 'Brouillon',
  }
  return labels[status] || status
}

const addItem = () => {
  newInvoice.value.items.push({
    description: '',
    quantity: 1,
    unitPrice: 0,
    taxRate: tauxCabinet.value,
  })
}

const removeItem = (index: number) => {
  if (newInvoice.value.items.length > 1) {
    newInvoice.value.items.splice(index, 1)
  }
}

// Sans cette remontée, un refus du serveur laissait la modale ouverte sans le
// moindre message : le praticien recliquait, persuadé de ne pas avoir cliqué.
const submitInvoice = async (status: 'pending' | 'draft') => {
  saveError.value = ''
  saving.value = true

  const response = await api.post<any>('/vet/invoices', {
    ...newInvoice.value,
    status,
    movementIds: pulledMovementIds.value,
  }, { silent: true })

  if (response.success) {
    showNewInvoice.value = false
    newInvoice.value = {
      clientName: '', clientEmail: '', petName: '',
      userId: null, externalClientId: null,
      date: new Date().toISOString().split('T')[0],
      dueDate: echeanceParDefaut(),
      items: [{ description: '', quantity: 1, unitPrice: 0, taxRate: tauxCabinet.value }],
      notes: '',
    }
    pulledMovementIds.value = []
    selectedStayId.value = null
    pullNotice.value = ''
    fetchInvoices()
    fetchStats()
  } else {
    saveError.value = response.message || 'La facture n’a pas pu être enregistrée.'
  }

  saving.value = false
}

const createInvoice = () => submitInvoice('pending')
const saveAsDraft = () => submitInvoice('draft')

const viewInvoice = async (invoice: any) => {
  selectedInvoice.value = invoice
  paymentError.value = ''
  paymentsPanel.value = { total: Number(invoice.total), paid: 0, remaining: Number(invoice.total), payments: [] }
  if (invoice.type !== 'credit_note' && !invoice.cancelledBy) await loadPayments(invoice.id)
}

const draftActionLoading = ref(false)

const issueDraft = async (invoice: any) => {
  draftActionLoading.value = true
  const { success } = await api.patch(`/vet/invoices/${invoice.id}/status`, { status: 'pending' })
  draftActionLoading.value = false
  if (!success) return
  selectedInvoice.value = null
  await Promise.all([fetchInvoices(), fetchStats()])
}

const deleteDraft = async (invoice: any) => {
  draftActionLoading.value = true
  const { success } = await api.del(`/vet/invoices/${invoice.id}`)
  draftActionLoading.value = false
  if (!success) return
  selectedInvoice.value = null
  await Promise.all([fetchInvoices(), fetchStats()])
}

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')

const downloadInvoice = (invoice: any) => {
  const itemsHtml = invoice.items.map((item: any) => `
    <tr>
      <td style="padding:8px;border-bottom:1px solid #eee">${escapeHtml(item.description)}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${escapeHtml(item.quantity)}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">${escapeHtml(formatCurrency(item.unitPrice))}</td>
      <td style="padding:8px;border-bottom:1px solid #eee;text-align:right;font-weight:600">${escapeHtml(formatCurrency(item.quantity * item.unitPrice))}</td>
    </tr>
  `).join('')

  const printWindow = window.open('', '_blank')
  if (!printWindow) {
    useToasts().push('Autorisez les fenêtres pop-up pour imprimer la facture.')
    return
  }
  printWindow.document.write(`<html><head><title>${invoice.type === 'credit_note' ? 'Avoir' : 'Facture'} ${escapeHtml(invoice.number)}</title>
<style>
  body{font-family:system-ui,sans-serif;padding:40px;color:#333;max-width:800px;margin:0 auto}
  table{width:100%;border-collapse:collapse}
  th{text-align:left;padding:8px;border-bottom:2px solid #333;font-size:13px;text-transform:uppercase;color:#666}
  .text-right{text-align:right}
  .text-center{text-align:center}
  .header{display:flex;justify-content:space-between;margin-bottom:32px;padding-bottom:16px;border-bottom:1px solid #eee}
  .invoice-number{font-size:24px;font-weight:bold}
  .totals{display:flex;justify-content:flex-end;margin-top:24px}
  .totals-table{width:200px}
  .totals-table div{display:flex;justify-content:space-between;padding:4px 0;font-size:14px}
  .totals-table .total-row{border-top:2px solid #333;margin-top:8px;padding-top:8px;font-size:18px;font-weight:bold}
  .notes{margin-top:32px;padding:16px;background:#f9fafb;border-radius:8px;font-size:13px;color:#666}
  .mentions{margin-top:28px;padding-top:12px;border-top:1px solid #eee;font-size:11px;color:#777;line-height:1.5}
  .mentions p{margin:2px 0}
  @media print{body{padding:20px}}
</style></head><body>
  <div class="header">
    <div>
      <h2 style="margin:0">${escapeHtml(clinicInfo.value.name || 'Clinique Vétérinaire')}</h2>
      <p style="color:#666;font-size:14px;margin:4px 0">${escapeHtml([clinicInfo.value.address, [clinicInfo.value.postalCode, clinicInfo.value.city].filter(Boolean).join(' ')].filter(Boolean).join(' — '))}</p>
      <p style="color:#666;font-size:14px;margin:4px 0">${escapeHtml(clinicInfo.value.phone || '')}</p>
      ${clinicInfo.value.siret ? `<p style="color:#666;font-size:13px;margin:4px 0">SIRET : ${escapeHtml(clinicInfo.value.siret)}</p>` : ''}
      ${clinicInfo.value.vatNumber ? `<p style="color:#666;font-size:13px;margin:4px 0">TVA intracommunautaire : ${escapeHtml(clinicInfo.value.vatNumber)}</p>` : ''}
    </div>
    <div style="text-align:right">
      <p class="invoice-number">${escapeHtml(invoice.number)}</p>
      <p style="color:#666;font-size:14px">Date: ${escapeHtml(formatDate(invoice.date))}</p>
      <p style="color:#666;font-size:14px">Echeance: ${escapeHtml(formatDate(invoice.dueDate))}</p>
    </div>
  </div>
  <div style="margin-bottom:24px">
    <p style="color:#666;font-size:12px;text-transform:uppercase">${invoice.type === 'credit_note' ? 'Avoir établi pour' : 'Facturé à'}</p>
    <p style="font-weight:600;font-size:16px">${escapeHtml(invoice.clientName)}</p>
    ${invoice.petName ? `<p style="color:#666;font-size:14px">${escapeHtml(invoice.petName)}</p>` : ''}
  </div>
  <table>
    <thead>
      <tr>
        <th>Description</th>
        <th class="text-center">Qte</th>
        <th class="text-right">Prix unit.</th>
        <th class="text-right">Total</th>
      </tr>
    </thead>
    <tbody>${itemsHtml}</tbody>
  </table>
  <div class="totals">
    <div class="totals-table">
      <div><span>Sous-total HT</span><span>${escapeHtml(formatCurrency(invoice.subtotal))}</span></div>
      ${ventilationDe(invoice)
        .map(
          (part) =>
            `<div><span>TVA ${escapeHtml(part.rate)} %${
              ventilationDe(invoice).length > 1 ? ` sur ${escapeHtml(formatCurrency(part.base))}` : ''
            }</span><span>${escapeHtml(formatCurrency(part.tva))}</span></div>`
        )
        .join('')}
      <div class="total-row"><span>Total TTC</span><span>${escapeHtml(formatCurrency(invoice.total))}</span></div>
    </div>
  </div>
  ${invoice.notes ? `<div class="notes"><strong>Notes :</strong> ${escapeHtml(invoice.notes)}</div>` : ''}
  ${invoice.type === 'credit_note' && invoice.creditReason ? `<div class="notes"><strong>Motif de l'avoir :</strong> ${escapeHtml(invoice.creditReason)}</div>` : ''}
  <div class="mentions">
    ${clinicInfo.value.vatExempt ? '<p>TVA non applicable, article 293 B du CGI.</p>' : ''}
    ${invoice.type === 'credit_note' ? '' : `<p>Paiement à ${escapeHtml(clinicInfo.value.paymentTermsDays ?? 30)} jours à compter de la date de facture.</p>`}
    ${invoice.type === 'credit_note' ? '' : '<p>En cas de retard de paiement, pénalités au taux de trois fois le taux d’intérêt légal, et indemnité forfaitaire pour frais de recouvrement de 40 €.</p>'}
  </div>
</body></html>`)
  printWindow.document.close()
  printWindow.print()
}

const creditNoteFor = ref<any>(null)
const creditNoteReason = ref('')
const creditNoteLoading = ref(false)
const creditNoteError = ref('')

const openCreditNote = (invoice: any) => {
  creditNoteError.value = ''
  creditNoteReason.value = ''
  creditNoteFor.value = invoice
}

const confirmCreditNote = async () => {
  if (!creditNoteFor.value) return

  creditNoteLoading.value = true
  creditNoteError.value = ''

  const { success, message } = await api.post<any>(
    `/vet/invoices/${creditNoteFor.value.id}/credit-note`,
    { reason: creditNoteReason.value }
  )

  creditNoteLoading.value = false

  if (!success) {
    creditNoteError.value = message || "L'avoir n'a pas pu être établi."
    return
  }

  creditNoteFor.value = null
  selectedInvoice.value = null
  await Promise.all([fetchInvoices(), fetchStats()])
}

const exportInvoices = async () => {
  const config = useRuntimeConfig()
  const baseUrl = config.public.apiBase || 'http://localhost:3333'
  const res = await fetch(`${baseUrl}/vet/exports/invoices`, {
    headers: { Authorization: `Bearer ${authStore.token}` },
  })
  if (!res.ok) {
    useToasts().push("L'export CSV des factures a échoué.")
    return
  }
  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `factures-${new Date().toISOString().split('T')[0]}.csv`
  a.click()
  URL.revokeObjectURL(url)
}
</script>
