import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const OUT_DIR = path.join(__dirname, 'screenshots', 'ios-paywall')
fs.mkdirSync(OUT_DIR, { recursive: true })

function buildHtml(selected) {
  const isQuarterly = selected === 'quarterly'
  const ctaText = isQuarterly
    ? 'Continuer · 9,99 € / trimestre'
    : 'Continuer · 4,99 € / mois'

  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 402px;
    height: 874px;
    overflow: hidden;
    background: #FAF7F2;
    font-family: -apple-system, BlinkMacSystemFont, "SF Pro Display", "SF Pro Text", "Helvetica Neue", sans-serif;
    color: #1A1614;
    -webkit-font-smoothing: antialiased;
  }
  .status-bar {
    height: 54px;
    padding: 16px 26px 0 28px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    font-size: 16px;
    font-weight: 600;
    color: #1A1614;
    position: relative;
  }
  .dynamic-island {
    position: absolute;
    top: 11px;
    left: 50%;
    transform: translateX(-50%);
    width: 122px;
    height: 36px;
    border-radius: 20px;
    background: #000000;
  }
  .status-icons {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px 20px 4px;
  }
  .restore-top {
    font-size: 13.5px;
    font-weight: 600;
    color: #6B645C;
  }
  .close-btn {
    width: 32px;
    height: 32px;
    border-radius: 16px;
    background: #FFFFFF;
    border: 1px solid #E9E2D8;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .content {
    padding: 0 20px 24px;
    display: flex;
    flex-direction: column;
    gap: 11px;
  }
  .hero {
    display: flex;
    flex-direction: column;
    align-items: center;
    text-align: center;
    gap: 5px;
  }
  .badge-pill {
    background: #EBF3DE;
    padding: 4px 11px;
    border-radius: 999px;
    font-size: 10.5px;
    font-weight: 800;
    letter-spacing: 1.2px;
    color: #5C8A2A;
  }
  .hero-title {
    font-size: 25px;
    font-weight: 800;
    color: #1A1614;
    line-height: 28px;
    letter-spacing: -0.6px;
  }
  .hero-sub {
    font-size: 13px;
    color: #6B645C;
    line-height: 17px;
    padding: 0 8px;
  }
  .feature-list {
    background: #FFFFFF;
    border-radius: 18px;
    border: 1px solid #EAE3D9;
    padding: 2px 14px;
    box-shadow: 0 2px 8px rgba(26, 22, 20, 0.04);
  }
  .feature-row {
    display: flex;
    align-items: center;
    gap: 11px;
    padding: 7.5px 0;
  }
  .feature-row + .feature-row {
    border-top: 1px solid #F3EEE6;
  }
  .feature-icon {
    width: 32px;
    height: 32px;
    border-radius: 16px;
    background: #F2F7EA;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }
  .feature-title {
    font-size: 13px;
    font-weight: 700;
    color: #1A1614;
  }
  .feature-desc {
    font-size: 11px;
    color: #787066;
    margin-top: 1px;
  }
  .plans-section {
    display: flex;
    flex-direction: column;
    gap: 7px;
  }
  .section-title {
    font-size: 14px;
    font-weight: 700;
    color: #1A1614;
  }
  .plans-list {
    display: flex;
    flex-direction: column;
    gap: 8px;
  }
  .plan-card {
    position: relative;
    display: flex;
    align-items: center;
    background: #FFFFFF;
    border-radius: 16px;
    padding: 11px 15px;
    border: 1.5px solid #E8E1D7;
  }
  .plan-card.active {
    border-color: #7EB13F;
    background: #F4F9EC;
  }
  .plan-badge {
    position: absolute;
    top: -8px;
    left: 14px;
    background: #1A1614;
    padding: 2px 8px;
    border-radius: 999px;
    font-size: 9.5px;
    font-weight: 800;
    color: #FFFFFF;
    letter-spacing: 0.4px;
  }
  .plan-info {
    flex: 1;
  }
  .plan-label {
    font-size: 13.5px;
    font-weight: 700;
    color: #5C564E;
  }
  .plan-card.active .plan-label {
    color: #1A1614;
  }
  .plan-price-row {
    margin-top: 1px;
  }
  .plan-price {
    font-size: 18px;
    font-weight: 800;
    color: #1A1614;
  }
  .plan-card.active .plan-price {
    color: #3F631A;
  }
  .plan-sub {
    font-size: 12.5px;
    color: #787066;
    font-weight: 500;
  }
  .radio {
    width: 21px;
    height: 21px;
    border-radius: 10.5px;
    border: 2px solid #CFC8BE;
    display: flex;
    align-items: center;
    justify-content: center;
  }
  .plan-card.active .radio {
    border-color: #7EB13F;
  }
  .radio-dot {
    width: 9px;
    height: 9px;
    border-radius: 4.5px;
    background: #7EB13F;
  }
  .cta {
    width: 100%;
    height: 46px;
    border-radius: 23px;
    background: linear-gradient(135deg, #8EC347 0%, #7EB13F 50%, #5C8A2A 100%);
    color: #FFFFFF;
    font-size: 14.5px;
    font-weight: 700;
    display: flex;
    align-items: center;
    justify-content: center;
    box-shadow: 0 4px 12px rgba(126, 177, 63, 0.28);
  }
  .legal {
    font-size: 10px;
    color: #8A8277;
    text-align: center;
    line-height: 13.5px;
  }
  .legal-links {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    margin-top: -2px;
    flex-wrap: nowrap;
  }
  .legal-link {
    font-size: 10.5px;
    font-weight: 600;
    color: #5C564E;
    text-decoration: underline;
    white-space: nowrap;
  }
  .legal-sep {
    font-size: 11px;
    color: #B4ACA1;
  }
  .home-indicator {
    position: fixed;
    bottom: 8px;
    left: 50%;
    transform: translateX(-50%);
    width: 138px;
    height: 5px;
    border-radius: 999px;
    background: #1A1614;
    opacity: 0.85;
  }
</style>
</head>
<body>
  <div class="status-bar">
    <span>9:41</span>
    <div class="dynamic-island"></div>
    <div class="status-icons">
      <svg width="17" height="12" viewBox="0 0 17 12" fill="none">
        <rect x="0.5" y="7" width="3" height="4.5" rx="1" fill="#1A1614"/>
        <rect x="4.8" y="5" width="3" height="6.5" rx="1" fill="#1A1614"/>
        <rect x="9.1" y="2.8" width="3" height="8.7" rx="1" fill="#1A1614"/>
        <rect x="13.4" y="0.5" width="3" height="11" rx="1" fill="#1A1614"/>
      </svg>
      <svg width="16" height="12" viewBox="0 0 16 12" fill="none">
        <path d="M8 9.6C8.8 9.6 9.4 10.2 9.4 11C9.4 11.8 8.8 12.4 8 12.4C7.2 12.4 6.6 11.8 6.6 11C6.6 10.2 7.2 9.6 8 9.6Z" fill="#1A1614"/>
        <path d="M4.6 7.4C5.5 6.5 6.7 6 8 6C9.3 6 10.5 6.5 11.4 7.4" stroke="#1A1614" stroke-width="1.6" stroke-linecap="round"/>
        <path d="M2 4.8C3.6 3.2 5.7 2.4 8 2.4C10.3 2.4 12.4 3.2 14 4.8" stroke="#1A1614" stroke-width="1.6" stroke-linecap="round"/>
      </svg>
      <svg width="25" height="12" viewBox="0 0 25 12" fill="none">
        <rect x="0.75" y="0.75" width="21" height="10.5" rx="2.8" stroke="#1A1614" stroke-opacity="0.4" stroke-width="1.2"/>
        <rect x="2.4" y="2.4" width="17.6" height="7.2" rx="1.6" fill="#1A1614"/>
        <path d="M23 4.2V7.8C23.8 7.5 24.4 6.8 24.4 6C24.4 5.2 23.8 4.5 23 4.2Z" fill="#1A1614" fill-opacity="0.45"/>
      </svg>
    </div>
  </div>

  <div class="header">
    <span class="restore-top">Restaurer</span>
    <div class="close-btn">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#1A1614" stroke-width="2.2" stroke-linecap="round">
        <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
      </svg>
    </div>
  </div>

  <div class="content">
    <div class="hero">
      <div class="badge-pill">FICANA PREMIUM</div>
      <div class="hero-title">Tout son suivi santé,<br/>sans limite.</div>
      <div class="hero-sub">Assistant 24h/24, scan du carnet, analyse photo et programme d’éducation inclus.</div>
    </div>

    <div class="feature-list">
      <div class="feature-row">
        <div class="feature-icon">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#5C8A2A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>
          </svg>
        </div>
        <div>
          <div class="feature-title">Assistant santé 24h/24</div>
          <div class="feature-desc">Réponses adaptées à la race, l’âge et au poids</div>
        </div>
      </div>

      <div class="feature-row">
        <div class="feature-icon">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#5C8A2A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <rect x="3" y="7" width="18" height="14" rx="2"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/>
          </svg>
        </div>
        <div>
          <div class="feature-title">Pré-diagnostic guidé</div>
          <div class="feature-desc">Analyse structurée des symptômes et niveau d’urgence</div>
        </div>
      </div>

      <div class="feature-row">
        <div class="feature-icon">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#5C8A2A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><line x1="7" y1="12" x2="17" y2="12"/>
          </svg>
        </div>
        <div>
          <div class="feature-title">Scan du carnet de santé</div>
          <div class="feature-desc">Numérisation automatique de vos pages et ordonnances</div>
        </div>
      </div>

      <div class="feature-row">
        <div class="feature-icon">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#5C8A2A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/>
          </svg>
        </div>
        <div>
          <div class="feature-title">Analyse photo</div>
          <div class="feature-desc">Partagez une photo pour obtenir un premier repère</div>
        </div>
      </div>

      <div class="feature-row">
        <div class="feature-icon">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="#5C8A2A" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>
          </svg>
        </div>
        <div>
          <div class="feature-title">Programme d’éducation</div>
          <div class="feature-desc">Plan personnalisé sur 4 semaines selon son profil</div>
        </div>
      </div>
    </div>

    <div class="plans-section">
      <div class="section-title">Choisissez votre formule</div>
      <div class="plans-list">
        <div class="plan-card ${!isQuarterly ? 'active' : ''}">
          <div class="plan-info">
            <div class="plan-label">Mensuel</div>
            <div class="plan-price-row">
              <span class="plan-price">4,99 €</span>
              <span class="plan-sub"> / mois</span>
            </div>
          </div>
          <div class="radio">${!isQuarterly ? '<div class="radio-dot"></div>' : ''}</div>
        </div>

        <div class="plan-card ${isQuarterly ? 'active' : ''}">
          <div class="plan-badge">−33 %</div>
          <div class="plan-info">
            <div class="plan-label">Trimestriel</div>
            <div class="plan-price-row">
              <span class="plan-price">9,99 €</span>
              <span class="plan-sub"> / trimestre</span>
            </div>
          </div>
          <div class="radio">${isQuarterly ? '<div class="radio-dot"></div>' : ''}</div>
        </div>
      </div>
    </div>

    <div class="cta">${ctaText}</div>

    <div class="legal">
      Le paiement est débité sur votre compte App Store ou Google Play à la confirmation.
      L’abonnement se renouvelle automatiquement sauf annulation au moins 24 heures avant la fin
      de la période en cours depuis les réglages de votre compte.
    </div>

    <div class="legal-links">
      <span class="legal-link">Conditions d’utilisation</span>
      <span class="legal-sep">·</span>
      <span class="legal-link">Confidentialité</span>
      <span class="legal-sep">·</span>
      <span class="legal-link">Restaurer mes achats</span>
    </div>
  </div>

  <div class="home-indicator"></div>
</body>
</html>`
}

function render(selected, filename) {
  const tmp = `/tmp/ficana-paywall-${selected}-${Date.now()}.html`
  const outPath = path.join(OUT_DIR, filename)
  fs.writeFileSync(tmp, buildHtml(selected), 'utf8')
  try {
    execFileSync(CHROME, [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-sandbox',
      '--force-device-scale-factor=3',
      '--window-size=402,874',
      '--virtual-time-budget=2000',
      `--screenshot=${outPath}`,
      `file://${tmp}`,
    ], { stdio: 'pipe' })
    console.log('Generated:', outPath)
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}

render('monthly', 'paywall-mensuel-1206x2622.png')
render('quarterly', 'paywall-trimestriel-1206x2622.png')
