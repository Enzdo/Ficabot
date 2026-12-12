/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'
import app from '@adonisjs/core/services/app'
import { createReadStream, existsSync } from 'node:fs'

// Serve uploaded files (avatars, photos)
router.get('/uploads/*', async ({ params, response }) => {
  const filePath = app.makePath('uploads', params['*'].join('/'))
  if (!existsSync(filePath)) {
    return response.notFound({ success: false, message: 'Fichier non trouvé' })
  }
  const ext = params['*'].join('/').split('.').pop() ?? 'jpg'
  const mimeTypes: Record<string, string> = {
    jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png',
    webp: 'image/webp', gif: 'image/gif', heic: 'image/heic',
  }
  response.header('Content-Type', mimeTypes[ext] ?? 'application/octet-stream')
  response.header('Cache-Control', 'public, max-age=31536000')
  return response.stream(createReadStream(filePath))
})

const AuthController = () => import('#controllers/auth_controller')
const PetsController = () => import('#controllers/pets_controller')
const MedicalRecordsController = () => import('#controllers/medical_records_controller')
const HealthBooksController = () => import('#controllers/health_books_controller')
const ChatController = () => import('#controllers/chat_controller')
const RemindersController = () => import('#controllers/reminders_controller')
const VetAppointmentsController = () => import('#controllers/vet_appointments_controller')
const FeedingLogsController = () => import('#controllers/feeding_logs_controller')
const SymptomLogsController = () => import('#controllers/symptom_logs_controller')
const PetPhotosController = () => import('#controllers/pet_photos_controller')
const PetOwnersController = () => import('#controllers/pet_owners_controller')
const HealthController = () => import('#controllers/health_controller')
const UserNotificationsController = () => import('#controllers/user_notifications_controller')
const BlogPostsController = () => import('#controllers/blog_posts_controller')
const MonthlyTipsController = () => import('#controllers/monthly_tips_controller')
const WeatherController = () => import('#controllers/weather_controller')

router.get('/', async () => {
  return {
    name: 'Votre Assistant Virtuel API',
    version: '1.0.0',
    status: 'running',
  }
})

// Health check endpoints (for monitoring/k8s)
router.get('/health', [HealthController, 'index'])
router.get('/health/detailed', [HealthController, 'detailed'])
router.get('/health/ready', [HealthController, 'ready'])
router.get('/health/live', [HealthController, 'live'])

// Blog (public, no auth)
router.group(() => {
  router.get('/posts', [BlogPostsController, 'index'])
  router.get('/recommended', [BlogPostsController, 'recommended'])
  router.get('/posts/:slug', [BlogPostsController, 'show'])
}).prefix('/blog')

// Monthly tips (public)
router.get('/tips', [MonthlyTipsController, 'index'])

// ── Météo (coordonnées lues sur le profil, clé côté serveur) ──────────────────
router.group(() => {
  router.get('/', [WeatherController, 'show'])
  router.get('/cities', [WeatherController, 'cities'])
}).prefix('/weather').use(middleware.auth())

// Social auth (Google & Apple OAuth)
const SocialAuthController = () => import('#controllers/social_auth_controller')
router.get('/auth/google', [SocialAuthController, 'redirectToGoogle'])
router.get('/auth/google/callback', [SocialAuthController, 'handleGoogleCallback'])
router.post('/auth/apple/mobile', [SocialAuthController, 'handleAppleMobile'])

router.group(() => {
  router.post('/register', [AuthController, 'register'])
  router.post('/login', [AuthController, 'login'])
  router.get('/verify-email/:token', [AuthController, 'verifyEmail'])
  router.post('/forgot-password', [AuthController, 'forgotPassword'])
  router.post('/reset-password', [AuthController, 'resetPassword'])

  router.group(() => {
    router.get('/me', [AuthController, 'me'])
    router.put('/profile', [AuthController, 'updateProfile'])
    router.put('/email', [AuthController, 'updateEmail'])
    router.put('/password', [AuthController, 'updatePassword'])
    router.post('/logout', [AuthController, 'logout'])
    router.post('/resend-verification', [AuthController, 'resendVerification'])
    router.delete('/account', [AuthController, 'deleteAccount'])
  }).use(middleware.auth())
}).prefix('/auth')

// User Notifications (Real-time)
router.group(() => {
  router.get('/stream', [UserNotificationsController, 'stream']) // SSE endpoint
  router.get('/unread-count', [UserNotificationsController, 'unreadCount'])
  router.get('/', [UserNotificationsController, 'index'])
  router.put('/:id/read', [UserNotificationsController, 'markAsRead'])
  router.put('/mark-all-read', [UserNotificationsController, 'markAllAsRead'])
  router.delete('/:id', [UserNotificationsController, 'destroy'])
}).prefix('/user/notifications').use(middleware.auth())

router.group(() => {
  router.get('/', [PetsController, 'index'])
  router.post('/', [PetsController, 'store'])
  router.get('/:id', [PetsController, 'show'])
  router.put('/:id', [PetsController, 'update'])
  router.delete('/:id', [PetsController, 'destroy'])
  router.post('/:id/avatar', [PetsController, 'uploadAvatar'])

  router.get('/:id/medical-records', [MedicalRecordsController, 'index'])
  router.post('/:id/medical-records', [MedicalRecordsController, 'store'])

  // Pet owners (multi-owner support)
  router.get('/:petId/owners', [PetOwnersController, 'index'])
  router.post('/:petId/owners/invite', [PetOwnersController, 'invite'])
  router.post('/:petId/owners/accept', [PetOwnersController, 'accept'])
  router.post('/:petId/owners/reject', [PetOwnersController, 'reject'])
  router.post('/:petId/owners/leave', [PetOwnersController, 'leave'])
  router.delete('/:petId/owners/:id', [PetOwnersController, 'remove'])
}).prefix('/pets').use(middleware.auth())

// Pending invitations for current user
router.group(() => {
  router.get('/invitations', [PetOwnersController, 'pendingInvitations'])
}).prefix('/user').use(middleware.auth())

// Subscription / Premium
const SubscriptionsController = () => import('#controllers/subscriptions_controller')
const StripeWebhooksController = () => import('#controllers/stripe_webhooks_controller')
const RevenueCatWebhooksController = () => import('#controllers/revenuecat_webhooks_controller')

/*
 * Webhooks paiement : sans middleware d'authentification.
 * Stripe vérifie la signature du corps ; RevenueCat vérifie le header Authorization.
 */
router.post('/webhooks/stripe', [StripeWebhooksController, 'handle'])
router.post('/webhooks/revenuecat', [RevenueCatWebhooksController, 'handle'])
router.group(() => {
  router.get('/subscription', [SubscriptionsController, 'show'])
  router.post('/subscription/checkout', [SubscriptionsController, 'checkout'])
  router.post('/subscription/activate', [SubscriptionsController, 'activate'])
  router.post('/subscription/cancel', [SubscriptionsController, 'cancel'])
}).prefix('/user').use(middleware.auth())

router.group(() => {
  router.put('/:recordId', [MedicalRecordsController, 'update'])
  router.delete('/:recordId', [MedicalRecordsController, 'destroy'])
}).prefix('/medical-records').use(middleware.auth())

// AI Chat — PREMIUM ONLY
router.group(() => {
  router.get('/conversations', [ChatController, 'conversations'])
  router.post('/conversations', [ChatController, 'createConversation'])
  router.delete('/conversations', [ChatController, 'deleteConversation'])
  router.get('/', [ChatController, 'index'])
  router.post('/', [ChatController, 'send'])
  router.delete('/', [ChatController, 'clear'])
}).prefix('/chat').use([middleware.auth(), middleware.premium()])

// AI Actions (for chat confirmations) — PREMIUM ONLY
const ChatActionsController = () => import('#controllers/chat_actions_controller')
router.group(() => {
  router.post('/actions/confirm', [ChatActionsController, 'confirmAction'])
  router.post('/actions/cancel', [ChatActionsController, 'cancelAction'])
}).prefix('/chat').use([middleware.auth(), middleware.premium()])

// Health Book routes
router.group(() => {
  router.get('/:id/health-book', [HealthBooksController, 'show'])
  router.put('/:id/health-book', [HealthBooksController, 'update'])

  // Vaccine entries
  router.post('/:id/health-book/vaccines', [HealthBooksController, 'addVaccine'])
  router.delete('/:id/health-book/vaccines', [HealthBooksController, 'removeVaccine'])

  // Antiparasitic entries
  router.post('/:id/health-book/antiparasitics', [HealthBooksController, 'addAntiparasitic'])
  router.delete('/:id/health-book/antiparasitics', [HealthBooksController, 'removeAntiparasitic'])

  // Deworming entries
  router.post('/:id/health-book/dewormings', [HealthBooksController, 'addDeworming'])
  router.delete('/:id/health-book/dewormings', [HealthBooksController, 'removeDeworming'])

  // Surgery entries
  router.post('/:id/health-book/surgeries', [HealthBooksController, 'addSurgery'])
  router.delete('/:id/health-book/surgeries', [HealthBooksController, 'removeSurgery'])

  // Allergy entries
  router.post('/:id/health-book/allergies', [HealthBooksController, 'addAllergy'])
  router.delete('/:id/health-book/allergies', [HealthBooksController, 'removeAllergy'])

  // Chronic condition entries
  router.post('/:id/health-book/chronic-conditions', [HealthBooksController, 'addChronicCondition'])
  router.delete('/:id/health-book/chronic-conditions', [HealthBooksController, 'removeChronicCondition'])

  // Medication entries
  router.post('/:id/health-book/medications', [HealthBooksController, 'addMedication'])
  router.delete('/:id/health-book/medications', [HealthBooksController, 'removeMedication'])

  // Vet visit entries
  router.post('/:id/health-book/vet-visits', [HealthBooksController, 'addVetVisit'])
  router.delete('/:id/health-book/vet-visits', [HealthBooksController, 'removeVetVisit'])

  // Weight history entries
  router.post('/:id/health-book/weight-history', [HealthBooksController, 'addWeightHistory'])
  router.delete('/:id/health-book/weight-history', [HealthBooksController, 'removeWeightHistory'])

  // Scan photo with GPT Vision — PREMIUM ONLY (AI feature)
  router.post('/:id/health-book/scan', [HealthBooksController, 'scanPhoto']).use(middleware.premium())
  router.post('/:id/health-book/apply-scan', [HealthBooksController, 'applyScannedData']).use(middleware.premium())

  // Feeding logs
  router.get('/:petId/feeding', [FeedingLogsController, 'index'])
  router.post('/:petId/feeding', [FeedingLogsController, 'store'])
  router.put('/:petId/feeding/:id', [FeedingLogsController, 'update'])
  router.delete('/:petId/feeding/:id', [FeedingLogsController, 'destroy'])

  // Symptom logs
  router.get('/:petId/symptoms', [SymptomLogsController, 'index'])
  router.post('/:petId/symptoms', [SymptomLogsController, 'store'])
  router.put('/:petId/symptoms/:id', [SymptomLogsController, 'update'])
  router.delete('/:petId/symptoms/:id', [SymptomLogsController, 'destroy'])

  // Pet photos
  router.get('/:petId/photos', [PetPhotosController, 'index'])
  router.post('/:petId/photos', [PetPhotosController, 'store'])
  router.put('/:petId/photos/:id/profile', [PetPhotosController, 'setProfile'])
  router.delete('/:petId/photos/:id', [PetPhotosController, 'destroy'])
}).prefix('/pets').use(middleware.auth())

// Reminders
router.group(() => {
  router.get('/', [RemindersController, 'index'])
  router.post('/', [RemindersController, 'store'])
  router.put('/:id', [RemindersController, 'update'])
  router.put('/:id/complete', [RemindersController, 'complete'])
  router.delete('/:id', [RemindersController, 'destroy'])
}).prefix('/reminders').use(middleware.auth())

// Vet Appointments
router.group(() => {
  router.get('/', [VetAppointmentsController, 'index'])
  router.post('/', [VetAppointmentsController, 'store'])
  router.get('/:id', [VetAppointmentsController, 'show'])
  router.put('/:id', [VetAppointmentsController, 'update'])
  router.delete('/:id', [VetAppointmentsController, 'destroy'])
}).prefix('/appointments').use(middleware.auth())

// Weight History
const WeightHistoryController = () => import('#controllers/weight_history_controller')
router.group(() => {
  router.get('/:petId/weight', [WeightHistoryController, 'index'])
  router.post('/:petId/weight', [WeightHistoryController, 'store'])
  router.delete('/:petId/weight/:id', [WeightHistoryController, 'destroy'])
}).prefix('/pets').use(middleware.auth())

// Activities (walks, play, etc.)
const ActivitiesController = () => import('#controllers/activities_controller')
router.group(() => {
  router.get('/:petId/activities', [ActivitiesController, 'index'])
  router.post('/:petId/activities', [ActivitiesController, 'store'])
  router.get('/:petId/activities/stats', [ActivitiesController, 'stats'])
  router.delete('/:petId/activities/:id', [ActivitiesController, 'destroy'])
}).prefix('/pets').use(middleware.auth())

// Expenses
const ExpensesController = () => import('#controllers/expenses_controller')
router.group(() => {
  router.get('/', [ExpensesController, 'index'])
  router.post('/', [ExpensesController, 'store'])
  router.get('/stats', [ExpensesController, 'stats'])
  router.put('/:id', [ExpensesController, 'update'])
  router.delete('/:id', [ExpensesController, 'destroy'])
}).prefix('/expenses').use(middleware.auth())

// Shopping List
const ShoppingController = () => import('#controllers/shopping_controller')
router.group(() => {
  router.get('/', [ShoppingController, 'index'])
  router.post('/', [ShoppingController, 'store'])
  router.put('/:id', [ShoppingController, 'update'])
  router.post('/:id/toggle', [ShoppingController, 'toggle'])
  router.delete('/:id', [ShoppingController, 'destroy'])
  router.delete('/completed/clear', [ShoppingController, 'clearCompleted'])
}).prefix('/shopping').use(middleware.auth())

// Badges
const BadgesController = () => import('#controllers/badges_controller')
router.group(() => {
  router.get('/', [BadgesController, 'index'])
  router.get('/user', [BadgesController, 'userBadges'])
  router.post('/check', [BadgesController, 'checkAndAward'])
}).prefix('/badges').use(middleware.auth())

// Photo Analysis (AI Vision)
const PhotoAnalysisController = () => import('#controllers/photo_analysis_controller')
router.group(() => {
  // Photo analysis — PREMIUM ONLY (AI feature)
  router.post('/:petId/analyze-photo', [PhotoAnalysisController, 'analyze']).use(middleware.premium())

  // Pre-Diagnosis (AI Multi-Model Analysis) — PREMIUM ONLY
  const PreDiagnosesController = () => import('#controllers/pre_diagnoses_controller')
  router.post('/:id/pre-diagnosis', [PreDiagnosesController, 'create']).use(middleware.premium())
}).prefix('/pets').use(middleware.auth())

// Pre-Diagnosis routes
const PreDiagnosesController = () => import('#controllers/pre_diagnoses_controller')
router.group(() => {
  router.get('/disclaimer', [PreDiagnosesController, 'disclaimer'])
  router.get('/', [PreDiagnosesController, 'index'])
  router.get('/:id', [PreDiagnosesController, 'show'])
}).prefix('/pre-diagnosis').use(middleware.auth())

// Bilan d'éducation canine
// Le questionnaire et les notes sont gratuits ; seule la génération du plan
// détaillé passe par le middleware premium.
const TrainingController = () => import('#controllers/training_controller')
const TrainingProgramsController = () => import('#controllers/training_programs_controller')
router.group(() => {
  router.get('/questionnaire', [TrainingController, 'questionnaire'])
  router.get('/references/:axis', [TrainingController, 'references'])
  router.get('/assessments/:id', [TrainingController, 'show'])
  router.delete('/assessments/:id', [TrainingController, 'destroy'])
  router.post('/assessments/:id/plan', [TrainingController, 'generatePlan']).use(middleware.premium())

  // Suivi : exercices du jour, bilan de fin de semaine, cycle suivant.
  router.get('/today', [TrainingProgramsController, 'today'])
  router.get('/programs/:id', [TrainingProgramsController, 'show'])
  router.delete('/programs/:id', [TrainingProgramsController, 'destroy'])
  router.post('/programs/:id/tasks', [TrainingProgramsController, 'toggleTask'])
  router.get('/programs/:id/checkin', [TrainingProgramsController, 'checkinQuestions'])
  router.post('/programs/:id/checkin', [TrainingProgramsController, 'submitCheckin'])
  router.post('/programs/:id/restart-week', [TrainingProgramsController, 'restartWeek'])
  router
    .post('/programs/:id/next-cycle', [TrainingProgramsController, 'nextCycle'])
    .use(middleware.premium())
}).prefix('/training').use(middleware.auth())

router.group(() => {
  router.get('/:id/training/assessments', [TrainingController, 'index'])
  router.post('/:id/training/assessments', [TrainingController, 'store'])
}).prefix('/pets').use(middleware.auth())

// Public Profiles
const PublicProfilesController = () => import('#controllers/public_profiles_controller')
router.group(() => {
  router.post('/:petId/share', [PublicProfilesController, 'generateShareToken'])
  router.post('/:petId/toggle-public', [PublicProfilesController, 'togglePublic'])
}).prefix('/pets').use(middleware.auth())

// Public profile view (no auth)
router.get('/p/:token', [PublicProfilesController, 'show'])

// Vet Access (read-only for veterinarians)
const VetAccessController = () => import('#controllers/vet_access_controller')
router.group(() => {
  router.post('/:petId/vet-access', [VetAccessController, 'generateToken'])
  router.delete('/:petId/vet-access', [VetAccessController, 'revokeToken'])
  router.get('/:petId/vet-access', [VetAccessController, 'getStatus'])
}).prefix('/pets').use(middleware.auth())

// Vet view (no auth required) - renamed from /vet/:token to avoid conflict with /vet/* authenticated routes
router.get('/pet-access/:token', [VetAccessController, 'show'])

// Weight Goals (Diet Program)
const WeightGoalsController = () => import('#controllers/weight_goals_controller')
router.group(() => {
  router.get('/:petId/diet', [WeightGoalsController, 'show'])
  router.get('/:petId/diet/history', [WeightGoalsController, 'index'])
  router.post('/:petId/diet', [WeightGoalsController, 'store'])
  router.put('/:petId/diet/:id', [WeightGoalsController, 'update'])
  router.post('/:petId/diet/weight', [WeightGoalsController, 'updateWeight'])
  router.post('/:petId/diet/from-ai', [WeightGoalsController, 'createFromAI'])
  router.post('/:petId/diet/:id/complete', [WeightGoalsController, 'complete'])
  router.delete('/:petId/diet/:id', [WeightGoalsController, 'destroy'])
}).prefix('/pets').use(middleware.auth())

// ============================================
// VETERINARIAN ROUTES (Separate authentication)
// ============================================

const VetAuthController = () => import('#controllers/vet_auth_controller')
const VetPatientsController = () => import('#controllers/vet_patients_controller')

// Vet Authentication (public)
router.group(() => {
  router.post('/register', [VetAuthController, 'register'])
  router.post('/login', [VetAuthController, 'login'])
  router.post('/forgot-password', [VetAuthController, 'forgotPassword'])
  router.post('/reset-password', [VetAuthController, 'resetPassword'])
}).prefix('/vet/auth')

// Vet Protected Routes
router.group(() => {
  // `me`, `logout` et `password` servent tout le monde : chacun consulte sa
  // session, la ferme, et change son propre mot de passe.
  router.get('/me', [VetAuthController, 'me'])
  router.post('/logout', [VetAuthController, 'logout'])
  router.put('/password', [VetAuthController, 'changePassword'])

  // Le profil du cabinet et sa suppression appartiennent au titulaire.
  router.put('/profile', [VetAuthController, 'updateProfile'])
    .use(middleware.vetCan({ capability: 'settings' }))
  router.delete('/account', [VetAuthController, 'deleteAccount'])
    .use(middleware.vetCan({ capability: 'settings' }))
}).prefix('/vet/auth').use(middleware.vetAuth())

// Vet Pre-Diagnoses & AI Chat
const VetPreDiagnosesController = () => import('#controllers/vet_pre_diagnoses_controller')
router.group(() => {
  router.get('/dashboard/stats', [VetPreDiagnosesController, 'stats'])
    .use(middleware.vetCan({ capability: 'dashboard' }))
  router.get('/pre-diagnoses', [VetPreDiagnosesController, 'index'])
    .use(middleware.vetCan({ capability: 'prediagnoses' }))
  router.get('/pre-diagnoses/:id', [VetPreDiagnosesController, 'show'])
    .use(middleware.vetCan({ capability: 'prediagnoses' }))
  router.post('/pre-diagnoses/:id/response', [VetPreDiagnosesController, 'respond'])
    .use(middleware.vetCan({ capability: 'prediagnoses' }))
  router.post('/pre-diagnoses/:id/ai-chat', [VetPreDiagnosesController, 'aiChat'])
    .use(middleware.vetCan({ capability: 'prediagnoses' }))
  router.get('/notifications', [VetPreDiagnosesController, 'notifications'])
    .use(middleware.vetCan({ capability: 'dashboard' }))
  router.patch('/notifications/:id/read', [VetPreDiagnosesController, 'markNotificationRead'])
    .use(middleware.vetCan({ capability: 'dashboard' }))
}).prefix('/vet').use(middleware.vetAuth())

// Vet Notifications (Real-time)
const NotificationsController = () => import('#controllers/notifications_controller')
router.group(() => {
  router.get('/stream', [NotificationsController, 'stream']) // SSE endpoint
  router.get('/unread-count', [NotificationsController, 'unreadCount'])
  router.get('/', [NotificationsController, 'index'])
  router.put('/:id/read', [NotificationsController, 'markAsRead'])
  router.put('/mark-all-read', [NotificationsController, 'markAllAsRead'])
  router.delete('/:id', [NotificationsController, 'destroy'])
}).prefix('/notifications').use([middleware.vetAuth(), middleware.vetCan({ capability: 'dashboard' })])

// Vet Patients Management
const VetConsultationsController = () => import('#controllers/vet_consultations_controller')
const VetOnboardingController = () => import('#controllers/vet_onboarding_controller')
const ReportTemplatesController = () => import('#controllers/report_templates_controller')
const VetAssistantConversationsController = () => import('#controllers/vet_assistant_conversations_controller')
const VetAssistantController = () => import('#controllers/vet_assistant_controller')
router.group(() => {
  router.get('/', [VetPatientsController, 'index'])
  router.get('/search', [VetPatientsController, 'search'])
  router.post('/', [VetPatientsController, 'store'])
  router.get('/:token', [VetPatientsController, 'show'])
  router.put('/:token', [VetPatientsController, 'update'])
  router.get('/:token/health-book', [VetPatientsController, 'healthBook'])
  router.post('/:token/notes', [VetPatientsController, 'addNote'])
  router.put('/:token/diet/vet-notes', [WeightGoalsController, 'updateVetNotes'])
  router.post('/:token/assistant', [VetAssistantController, 'ask'])
}).prefix('/vet/patients').use([middleware.vetAuth(), middleware.vetCan({ capability: 'patients' })])

// Vet Consultations (dictée → compte rendu structuré)
router.group(() => {
  router.get('/options', [VetConsultationsController, 'options'])
  // Dictée différée : dépôt, puis suivi. /transcribe reste en place pour les
  // onglets encore ouverts sur la version synchrone pendant un déploiement.
  router.post('/dictations', [VetConsultationsController, 'startDictation'])
  router.get('/dictations', [VetConsultationsController, 'listDictations'])
  router.get('/dictations/:id', [VetConsultationsController, 'showDictation'])
  router.post('/transcribe', [VetConsultationsController, 'transcribe'])
  router.post('/send-summary', [VetConsultationsController, 'sendClientSummary'])
  router.post('/', [VetConsultationsController, 'store'])
}).prefix('/vet/consultations').use([middleware.vetAuth(), middleware.vetCan({ capability: 'consultation' })])

// Parcours d'inscription (profil d'exercice)
router.group(() => {
  router.get('/options', [VetOnboardingController, 'options'])
  router.get('/', [VetOnboardingController, 'show'])
  router.post('/', [VetOnboardingController, 'update'])
}).prefix('/vet/onboarding').use([middleware.vetAuth(), middleware.vetCan({ capability: 'settings' })])

// Composition du tableau de bord, propre à chaque praticien.
const VetDashboardController = () => import('#controllers/vet_dashboard_controller')
router.group(() => {
  router.get('/layout', [VetDashboardController, 'show'])
  router.put('/layout', [VetDashboardController, 'update'])
}).prefix('/vet/dashboard').use(middleware.vetAuth())

// Discussions avec l'assistant
router.group(() => {
  router.get('/suggestions', [VetAssistantConversationsController, 'suggestions'])
  router.get('/conversations', [VetAssistantConversationsController, 'index'])
  router.post('/conversations', [VetAssistantConversationsController, 'store'])
  router.get('/conversations/:id', [VetAssistantConversationsController, 'show'])
  router.patch('/conversations/:id', [VetAssistantConversationsController, 'update'])
  router.delete('/conversations/:id', [VetAssistantConversationsController, 'destroy'])
  router.post('/conversations/:id/messages', [VetAssistantConversationsController, 'message'])
  // Transcription d'une question dictée, et envoi d'un message préparé.
  router.post('/transcribe', [VetAssistantConversationsController, 'transcribe'])
  // Écrire à un client exige le même domaine que l'outil qui rédige : sans ce
  // garde, un employé privé du fichier clients pouvait quand même leur écrire
  // en appelant la route directement, l'assistant seul suffisant à l'ouvrir.
  router.post('/email', [VetAssistantConversationsController, 'sendEmail'])
    .use(middleware.vetCan({ capability: 'clients' }))
}).prefix('/vet/assistant').use([middleware.vetAuth(), middleware.vetCan({ capability: 'assistant' })])

// Bibliothèque de modèles de compte rendu.
// Préfixe distinct de /vet/templates, déjà pris par les modèles de
// rendez-vous (durée, prestations) utilisés par l'écran Paramètres.
router.group(() => {
  router.get('/', [ReportTemplatesController, 'index'])
  router.post('/', [ReportTemplatesController, 'store'])
  router.get('/:id', [ReportTemplatesController, 'show'])
  router.put('/:id', [ReportTemplatesController, 'update'])
  router.delete('/:id', [ReportTemplatesController, 'destroy'])
  router.post('/:id/duplicate', [ReportTemplatesController, 'duplicate'])
  router.post('/:id/favorite', [ReportTemplatesController, 'toggleFavorite'])
}).prefix('/vet/report-templates').use([middleware.vetAuth(), middleware.vetCan({ capability: 'templates' })])

// Vet Clients Management (User-Veterinarian links)
const VetClientsController = () => import('#controllers/vet_clients_controller')
router.group(() => {
  router.get('/', [VetClientsController, 'index'])
  router.get('/pending', [VetClientsController, 'pending'])
  router.get('/prospects', [VetClientsController, 'prospects'])
  router.get('/search-users', [VetClientsController, 'searchUsers'])
  // Les fiches créées au cabinet. `/external` précède `/:id`, qui capterait
  // sinon le mot comme un identifiant ; les routes à deux segments, elles, ne
  // se chevauchent pas.
  router.get('/external', [VetClientsController, 'external'])
  router.get('/external/:id', [VetClientsController, 'showExternal'])
  router.get('/:id', [VetClientsController, 'show'])
  router.post('/', [VetClientsController, 'store'])
  router.post('/invite', [VetClientsController, 'invite'])
  router.put('/external/:id', [VetClientsController, 'updateExternal'])
  router.post('/external/:id/invite', [VetClientsController, 'inviteExternal'])
  router.post('/:id/accept', [VetClientsController, 'accept'])
  router.post('/:id/reject', [VetClientsController, 'reject'])
  router.delete('/external/:id', [VetClientsController, 'deleteExternal'])
  router.delete('/:id', [VetClientsController, 'remove'])
}).prefix('/vet/clients').use([middleware.vetAuth(), middleware.vetCan({ capability: 'clients' })])

const VetSubscriptionController = () => import('#controllers/vet_subscription_controller')
router.group(() => {
  router.get('/', [VetSubscriptionController, 'show'])
  router.post('/checkout', [VetSubscriptionController, 'checkout'])
  router.post('/cancel', [VetSubscriptionController, 'cancel'])
}).prefix('/vet/subscription').use([middleware.vetAuth(), middleware.vetCan({ capability: 'subscription' })])

// User Veterinarians Management (from user side)
const UserVeterinariansController = () => import('#controllers/user_veterinarians_controller')
router.group(() => {
  router.get('/', [UserVeterinariansController, 'index'])
  router.get('/pending', [UserVeterinariansController, 'pending'])
  router.get('/search', [UserVeterinariansController, 'searchVets'])
  router.post('/request', [UserVeterinariansController, 'request'])
  router.post('/:id/accept', [UserVeterinariansController, 'accept'])
  router.post('/:id/reject', [UserVeterinariansController, 'reject'])
  router.post('/:id/primary', [UserVeterinariansController, 'setPrimary'])
  router.delete('/:id', [UserVeterinariansController, 'remove'])
}).prefix('/user/veterinarians').use(middleware.auth())

// Vet Clinics (public for search, some protected)
const VetClinicsController = () => import('#controllers/vet_clinics_controller')
router.group(() => {
  router.get('/search', [VetClinicsController, 'search'])
  router.get('/verified', [VetClinicsController, 'listVerified'])
  router.post('/get-or-create', [VetClinicsController, 'getOrCreate'])
  router.get('/:id', [VetClinicsController, 'show'])
}).prefix('/clinics')

// Vet Chat (for veterinarians)
const VetChatController = () => import('#controllers/vet_chat_controller')
router.group(() => {
  router.get('/conversations', [VetChatController, 'conversations'])
  router.get('/conversations/:conversationId/messages', [VetChatController, 'messages'])
  router.post('/conversations/:conversationId/messages', [VetChatController, 'send'])
  router.post('/conversations/:conversationId/read', [VetChatController, 'markRead'])
}).prefix('/vet/chat').use([middleware.vetAuth(), middleware.vetBeta(), middleware.vetCan({ capability: 'messages' })])

// User Vet Chat (for users to chat with their vets)
const UserVetChatController = () => import('#controllers/user_vet_chat_controller')
router.group(() => {
  router.get('/conversations', [UserVetChatController, 'conversations'])
  router.get('/conversations/:conversationId/messages', [UserVetChatController, 'messages'])
  router.post('/conversations/:conversationId/messages', [UserVetChatController, 'send'])
  router.post('/conversations/:conversationId/read', [UserVetChatController, 'markRead'])
}).prefix('/user/vet-chat').use(middleware.auth())

// Vet Employees Management
const VetEmployeesController = () => import('#controllers/vet_employees_controller')
router.group(() => {
  // Savoir qui travaille au cabinet suit l'agenda : une secrétaire doit pouvoir
  // affecter un rendez-vous à un praticien, et filtrer le planning par personne.
  // Elle n'en reçoit qu'un annuaire — voir `index`.
  router.get('/', [VetEmployeesController, 'index'])
    .use(middleware.vetCan({ capability: 'agenda' }))

  // Gérer l'équipe, en revanche, appartient au titulaire seul.
  router.post('/', [VetEmployeesController, 'store'])
    .use(middleware.vetCan({ capability: 'team' }))
  router.get('/:id', [VetEmployeesController, 'show'])
    .use(middleware.vetCan({ capability: 'team' }))
  router.put('/:id', [VetEmployeesController, 'update'])
    .use(middleware.vetCan({ capability: 'team' }))
  router.delete('/:id', [VetEmployeesController, 'destroy'])
    .use(middleware.vetCan({ capability: 'team' }))
  // Accès au logiciel : ouverture (ou remplacement du mot de passe) et retrait.
  router.put('/:id/access', [VetEmployeesController, 'grantAccess'])
    .use(middleware.vetCan({ capability: 'team' }))
  router.delete('/:id/access', [VetEmployeesController, 'revokeAccess'])
    .use(middleware.vetCan({ capability: 'team' }))
}).prefix('/vet/employees').use(middleware.vetAuth())

// Clinic Appointments Management
const ClinicAppointmentsController = () => import('#controllers/clinic_appointments_controller')
router.group(() => {
  router.get('/', [ClinicAppointmentsController, 'index'])
  router.get('/today', [ClinicAppointmentsController, 'today'])
  router.get('/week', [ClinicAppointmentsController, 'week'])
  router.post('/', [ClinicAppointmentsController, 'store'])
  router.get('/:id', [ClinicAppointmentsController, 'show'])
  router.put('/:id', [ClinicAppointmentsController, 'update'])
  router.patch('/:id/status', [ClinicAppointmentsController, 'updateStatus'])
  router.delete('/:id', [ClinicAppointmentsController, 'destroy'])
}).prefix('/vet/appointments').use([middleware.vetAuth(), middleware.vetCan({ capability: 'agenda' })])

// Vet Clinic Settings (info, hours, services)
const VetClinicSettingsController = () => import('#controllers/vet_clinic_settings_controller')
router.group(() => {
  // Coordonnées, horaires et actes se lisent avec l'agenda : sans eux, un
  // employé ne pourrait pas poser un rendez-vous. Les modifier, en revanche,
  // c'est régler le cabinet — réservé au titulaire.
  router.get('/info', [VetClinicSettingsController, 'getClinicInfo'])
    .use(middleware.vetCan({ capability: 'agenda' }))
  router.get('/hours', [VetClinicSettingsController, 'getHours'])
    .use(middleware.vetCan({ capability: 'agenda' }))
  router.get('/services', [VetClinicSettingsController, 'listServices'])
    .use(middleware.vetCan({ capability: 'agenda' }))

  router.put('/info', [VetClinicSettingsController, 'updateClinicInfo'])
    .use(middleware.vetCan({ capability: 'settings' }))
  router.put('/hours', [VetClinicSettingsController, 'updateHours'])
    .use(middleware.vetCan({ capability: 'settings' }))
  router.post('/services', [VetClinicSettingsController, 'createService'])
    .use(middleware.vetCan({ capability: 'settings' }))
  router.put('/services/:id', [VetClinicSettingsController, 'updateService'])
    .use(middleware.vetCan({ capability: 'settings' }))
  router.delete('/services/:id', [VetClinicSettingsController, 'deleteService'])
    .use(middleware.vetCan({ capability: 'settings' }))
}).prefix('/vet/clinic').use(middleware.vetAuth())

// Vet Invoices Management
const VetInvoicesController = () => import('#controllers/vet_invoices_controller')
// Déclarée ici car le groupe des factures y renvoie pour ses encaissements, et
// le callback d'un groupe s'exécute à la définition des routes.
const VetAccountingController = () => import('#controllers/vet_accounting_controller')
router.group(() => {
  router.get('/', [VetInvoicesController, 'index'])
  router.get('/stats', [VetInvoicesController, 'stats'])
  router.post('/', [VetInvoicesController, 'store'])
  router.get('/:id', [VetInvoicesController, 'show'])
  router.patch('/:id/status', [VetInvoicesController, 'updateStatus'])
  router.delete('/:id', [VetInvoicesController, 'destroy'])
  // Annuler une facture émise : par un avoir, jamais par suppression.
  router.post('/:id/credit-note', [VetInvoicesController, 'createCreditNote'])
  // Les encaissements vivent avec la facture : c'est d'eux que son statut découle.
  router.get('/:id/payments', [VetAccountingController, 'invoicePayments'])
  router.post('/:id/payments', [VetAccountingController, 'addPayment'])
}).prefix('/vet/invoices').use([middleware.vetAuth(), middleware.vetBeta(), middleware.vetCan({ capability: 'billing' })])

router.group(() => {
  router.get('/payments', [VetAccountingController, 'listPayments'])
  router.delete('/payments/:id', [VetAccountingController, 'deletePayment'])
  router.get('/vat', [VetAccountingController, 'vatSummary'])
  router.get('/journal', [VetAccountingController, 'journal'])
  // Fichier des Écritures Comptables, format de l'arrêté du 29 juillet 2013.
  router.get('/fec', [VetAccountingController, 'fec'])
  // Le journal inaltérable : son état, et sa lecture.
  router.get('/chain', [VetAccountingController, 'chain'])
  router.get('/chain/entries', [VetAccountingController, 'chainEntries'])
  router.get('/closing', [VetAccountingController, 'closingStatus'])
  // Clôturer est irréversible : réservé au titulaire, comme les paramètres.
  router.post('/closing', [VetAccountingController, 'close'])
    .use(middleware.vetCan({ capability: 'settings' }))
}).prefix('/vet/accounting').use([middleware.vetAuth(), middleware.vetBeta(), middleware.vetCan({ capability: 'billing' })])

// Vet Analytics
const VetAnalyticsController = () => import('#controllers/vet_analytics_controller')
router.group(() => {
  router.get('/', [VetAnalyticsController, 'index'])
}).prefix('/vet/analytics').use([middleware.vetAuth(), middleware.vetBeta(), middleware.vetCan({ capability: 'analytics' })])

// Vet Records (completed appointments as medical records)
const VetRecordsController = () => import('#controllers/vet_records_controller')
router.group(() => {
  router.get('/', [VetRecordsController, 'index'])
  // Un compte rendu dicté se relit et se reprend ; un rendez-vous se corrige
  // dans l'agenda, d'où l'absence de route équivalente pour lui.
  router.get('/reports/:id', [VetRecordsController, 'showReport'])
  router.put('/reports/:id', [VetRecordsController, 'updateReport'])
  router.delete('/reports/:id', [VetRecordsController, 'destroyReport'])
}).prefix('/vet/records').use([middleware.vetAuth(), middleware.vetCan({ capability: 'records' })])

// Vet Prescriptions (Ordonnances)
const VetPrescriptionsController = () => import('#controllers/vet_prescriptions_controller')
router.group(() => {
  router.get('/', [VetPrescriptionsController, 'index'])
  router.post('/', [VetPrescriptionsController, 'store'])
  router.get('/:id', [VetPrescriptionsController, 'show'])
  router.patch('/:id', [VetPrescriptionsController, 'update'])
  router.delete('/:id', [VetPrescriptionsController, 'destroy'])
}).prefix('/vet/prescriptions').use([middleware.vetAuth(), middleware.vetCan({ capability: 'prescriptions' })])

// Vet Reminders (Rappels vaccins/traitements)
const VetRemindersController = () => import('#controllers/vet_reminders_controller')
router.group(() => {
  router.get('/', [VetRemindersController, 'index'])
  router.get('/upcoming', [VetRemindersController, 'upcoming'])
  router.post('/', [VetRemindersController, 'store'])
  router.patch('/:id', [VetRemindersController, 'update'])
  router.patch('/:id/complete', [VetRemindersController, 'markCompleted'])
  router.delete('/:id', [VetRemindersController, 'destroy'])
}).prefix('/vet/reminders').use([middleware.vetAuth(), middleware.vetCan({ capability: 'reminders' })])

// Vet Consultation Templates
const VetConsultationTemplatesController = () => import('#controllers/vet_consultation_templates_controller')
router.group(() => {
  router.get('/', [VetConsultationTemplatesController, 'index'])
  router.post('/', [VetConsultationTemplatesController, 'store'])
  router.put('/:id', [VetConsultationTemplatesController, 'update'])
  router.delete('/:id', [VetConsultationTemplatesController, 'destroy'])
}).prefix('/vet/templates').use([middleware.vetAuth(), middleware.vetCan({ capability: 'templates' })])

// Inventory
const VetInventoryController = () => import('#controllers/vet_inventory_controller')
router.group(() => {
  router.get('/', [VetInventoryController, 'index'])
  router.get('/stats', [VetInventoryController, 'stats'])
  router.post('/', [VetInventoryController, 'store'])
  router.put('/:id', [VetInventoryController, 'update'])
  router.post('/:id/movement', [VetInventoryController, 'addMovement'])
  router.get('/:id/movements', [VetInventoryController, 'movements'])
  router.delete('/:id', [VetInventoryController, 'destroy'])
}).prefix('/vet/inventory').use([middleware.vetAuth(), middleware.vetBeta(), middleware.vetCan({ capability: 'stock' })])

// Weight tracking
const VetWeightController = () => import('#controllers/vet_weight_controller')
router.group(() => {
  router.get('/', [VetWeightController, 'index'])
  router.get('/chart', [VetWeightController, 'chart'])
  router.post('/', [VetWeightController, 'store'])
  router.delete('/:id', [VetWeightController, 'destroy'])
}).prefix('/vet/weight').use([middleware.vetAuth(), middleware.vetCan({ capability: 'patients' })])

// Attachments
const VetAttachmentsController = () => import('#controllers/vet_attachments_controller')
router.group(() => {
  router.get('/', [VetAttachmentsController, 'index'])
  router.post('/', [VetAttachmentsController, 'store'])
  router.post('/:id/analyze', [VetAttachmentsController, 'analyze'])
  router.post('/:id/save-to-record', [VetAttachmentsController, 'saveToRecord'])
  router.get('/:id/download', [VetAttachmentsController, 'download'])
  router.delete('/:id', [VetAttachmentsController, 'destroy'])
}).prefix('/vet/attachments').use([middleware.vetAuth(), middleware.vetCan({ capability: 'records' })])

// Hospitalization
const VetHospitalizationController = () => import('#controllers/vet_hospitalization_controller')
router.group(() => {
  router.get('/', [VetHospitalizationController, 'index'])
  router.get('/stats', [VetHospitalizationController, 'stats'])
  router.post('/', [VetHospitalizationController, 'store'])
  router.get('/:id', [VetHospitalizationController, 'show'])
  router.put('/:id', [VetHospitalizationController, 'update'])
  router.get('/:id/consumables', [VetHospitalizationController, 'consumables'])
  router.post('/:id/discharge', [VetHospitalizationController, 'discharge'])
  router.post('/:id/log', [VetHospitalizationController, 'addLog'])
}).prefix('/vet/hospitalizations').use([middleware.vetAuth(), middleware.vetCan({ capability: 'hospitalization' })])

// Exports
const VetExportsController = () => import('#controllers/vet_exports_controller')
router.group(() => {
  router.get('/clients', [VetExportsController, 'clients'])
    .use(middleware.vetCan({ capability: 'clients' }))
  router.get('/invoices', [VetExportsController, 'invoices'])
    .use(middleware.vetCan({ capability: 'billing' }))
  router.get('/inventory', [VetExportsController, 'inventory'])
    .use(middleware.vetCan({ capability: 'stock' }))
  router.get('/reminders', [VetExportsController, 'reminders'])
    .use(middleware.vetCan({ capability: 'reminders' }))
}).prefix('/vet/exports').use(middleware.vetAuth())

// User Vet Data (user sees data from their vets)
const UserVetDataController = () => import('#controllers/user_vet_data_controller')
router.group(() => {
  router.get('/prescriptions', [UserVetDataController, 'prescriptions'])
  router.get('/prescriptions/:id', [UserVetDataController, 'prescriptionDetail'])
  router.get('/invoices', [UserVetDataController, 'invoices'])
  router.get('/reminders', [UserVetDataController, 'reminders'])
  router.get('/hospitalizations', [UserVetDataController, 'hospitalizations'])
  router.get('/hospitalizations/:id', [UserVetDataController, 'hospitalizationDetail'])
  router.get('/attachments', [UserVetDataController, 'attachments'])
}).prefix('/user/vet-data').use(middleware.auth())

// Public Booking (no auth required - for clients)
const PublicBookingController = () => import('#controllers/public_booking_controller')
router.group(() => {
  router.get('/:vetId/info', [PublicBookingController, 'getClinicInfo'])
  router.get('/:vetId/availability', [PublicBookingController, 'getAvailability'])
  router.post('/:vetId/book', [PublicBookingController, 'book'])
}).prefix('/public/booking')
