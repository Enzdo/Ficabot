// Le parcours d'accueil ne peut pas être gardé depuis le seul formulaire de
// connexion : la session est persistée, donc un vétérinaire qui revient le
// lendemain ne repasse jamais par /login. Sans garde-fou ici, quiconque
// abandonnait le parcours en cours de route ne le revoyait plus jamais.
const ONBOARDING_ROUTE = '/bienvenue'

// Le péage vient après l'accueil : on ne demande pas de payer avant d'avoir
// montré à quoi ça sert. La page elle-même reste ouverte, sinon la redirection
// tourne en rond.
const PAYWALL_ROUTE = '/abonnement'

// Une seule tentative de résolution par chargement de page. Hors ligne, l'appel
// échoue ; sans ce drapeau, chaque navigation attendrait un échec réseau.
let resolutionAttempted = false

export default defineNuxtRouteMiddleware(async (to) => {
  const authStore = useVetAuthStore()

  // Hydrate la session à chaque navigation, y compris pendant le rendu serveur.
  // Côté serveur, seul le cookie est lisible ; côté client, localStorage fait foi
  // et le cookie est resynchronisé. Sans cette lecture serveur, un simple
  // rafraîchissement de page déconnectait l'utilisateur.
  authStore.initFromStorage()

  const publicRoutes = ['/login', '/register', '/forgot-password']

  if (publicRoutes.includes(to.path)) {
    if (authStore.isAuthenticated) {
      return navigateTo(authStore.onboardingCompleted === false ? ONBOARDING_ROUTE : '/dashboard')
    }
    return
  }

  if (!authStore.isAuthenticated) {
    return navigateTo('/login')
  }

  // Le parcours lui-même reste accessible, sinon la redirection boucle.
  if (to.path === ONBOARDING_ROUTE) return

  if (authStore.onboardingCompleted === false) {
    return navigateTo(ONBOARDING_ROUTE)
  }

  // Le péage. Comme pour l'accueil, `null` signifie « inconnu » et laisse
  // passer : mieux vaut un accès accordé à tort une fois qu'un praticien
  // enfermé dehors par une coupure réseau, au milieu d'une consultation.
  if (to.path === PAYWALL_ROUTE) return

  if (authStore.subscriptionActive === false) {
    return navigateTo(PAYWALL_ROUTE)
  }

  // La grille de droits. Un employé n'a pas à découvrir ses limites par un
  // « accès refusé » : on le mène directement à un écran qui lui est ouvert.
  // Une grille inconnue — sessions antérieures aux employés — laisse passer,
  // comme partout ailleurs ici : c'est le serveur qui tranche pour de bon.
  const required = capabilityForPath(to.path)
  const grid = authStore.capabilities

  if (required && grid && !grid.includes(required)) {
    const fallback = firstAllowedPath(grid)
    return navigateTo(fallback === to.path ? '/settings' : fallback)
  }

  // Les écrans en essai sont réservés aux cabinets qui les évaluent.
  if (isBetaPath(to.path) && authStore.betaFeatures === false) {
    return navigateTo('/dashboard')
  }

  // État inconnu : sessions antérieures à ce cookie. On tranche une fois auprès
  // du serveur, côté client uniquement — pendant le rendu serveur, un échec
  // d'appel bloquerait la page entière pour un simple confort de parcours.
  // Le parcours d'accueil règle le cabinet : un employé n'y passe jamais, et la
  // route lui est fermée. L'interroger ne rapportait qu'un 403 à chaque
  // chargement de page.
  if (
    authStore.onboardingCompleted === null &&
    authStore.actor?.kind !== 'employee' &&
    import.meta.client &&
    !resolutionAttempted
  ) {
    resolutionAttempted = true
    const { success, data } = await useVetApi().get<{ completed: boolean }>('/vet/onboarding')

    // En cas d'échec on ne fixe rien : l'état reste inconnu, donc passant.
    if (success && typeof data?.completed === 'boolean') {
      authStore.setOnboardingCompleted(data.completed)
      if (!data.completed) return navigateTo(ONBOARDING_ROUTE)
    }

    // L'abonnement se résout par la même occasion, pour les sessions ouvertes
    // avant l'introduction du péage.
    const me = await useVetApi().get<any>('/vet/auth/me')
    if (me.success && typeof me.data?.subscriptionActive === 'boolean') {
      authStore.setSubscriptionActive(me.data.subscriptionActive)
      if (!me.data.subscriptionActive) return navigateTo(PAYWALL_ROUTE)
    }
  }
})
