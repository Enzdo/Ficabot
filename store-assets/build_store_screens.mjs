import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const RAW_DIR = path.join(__dirname, 'raw')

const wordmarkB64 = fs
  .readFileSync(path.join(ROOT, 'apps/mobile/assets/images/brand/ficana-wordmark.png'))
  .toString('base64')
const heroDogB64 = fs
  .readFileSync(path.join(ROOT, 'apps/mobile/assets/images/onboarding/hero-dog.jpg'))
  .toString('base64')

const WORDMARK = `data:image/png;base64,${wordmarkB64}`
const HERO_DOG = `data:image/jpeg;base64,${heroDogB64}`

const FONT_IMPORT = `
  @import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap');
`

function loadRawPng(filename) {
  const fullPath = path.join(RAW_DIR, filename)
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing raw simulator capture: ${fullPath}`)
  }
  return `data:image/png;base64,${fs.readFileSync(fullPath).toString('base64')}`
}

// ─── Les 6 vraies captures iOS (iPhone 17 Pro, 1206x2622) ───────────────────
const SCREENS = [
  {
    id: '01-accueil',
    rawFile: '01-accueil.png',
    theme: 'cream',
    eyebrow: 'CARNET DE SANTÉ',
    headline: 'Tout son suivi santé.<br/>Dans votre poche.',
    sub: 'Fini les papiers perdus avant la consultation.',
  },
  {
    id: '02-animaux',
    rawFile: '02-animaux.png',
    theme: 'dark',
    eyebrow: 'VOS COMPAGNONS',
    headline: 'Tous vos animaux.<br/>Un seul espace.',
    sub: 'Chiens, chats, NAC : chaque dossier à jour en un clic.',
  },
  {
    id: '03-veterinaire',
    rawFile: '03-veterinaire.png',
    theme: 'green',
    eyebrow: 'LIEN VÉTÉRINAIRE',
    headline: 'Votre vétérinaire<br/>relié en direct.',
    sub: 'Appel, messagerie, rendez-vous et comptes rendus au même endroit.',
  },
  {
    id: '04-assistant',
    rawFile: '04-assistant.png',
    theme: 'cream',
    eyebrow: 'ASSISTANT 24H/24',
    headline: 'Une question à 23h ?<br/>Réponse en 5 secondes.',
    sub: 'Conseils adaptés à la race, l’âge et au poids de votre compagnon.',
  },
  {
    id: '05-profil',
    rawFile: '05-profil.png',
    theme: 'dark',
    eyebrow: 'SUIVI COMPLET',
    headline: 'Santé, budget, rappels.<br/>Tout est carré.',
    sub: 'Pilotez les soins, les dépenses et les alertes sans rien oublier.',
  },
  {
    id: '06-onboarding',
    rawFile: '06-onboarding.png',
    theme: 'cream',
    eyebrow: 'PRÊT EN 1 MINUTE',
    headline: 'Gratuit. Privé.<br/>Sans publicité.',
    sub: 'Créez son carnet en quelques secondes avec Apple, Google ou e-mail.',
  },
]

function buildSlideHtml(screen, width, height) {
  const isIos = width === 1290
  const bg =
    screen.theme === 'dark'
      ? '#161311'
      : screen.theme === 'green'
        ? '#5C8A2A'
        : '#FAF7F2'
  const titleColor = screen.theme === 'cream' ? '#1A1614' : '#FFFFFF'
  const subColor =
    screen.theme === 'cream'
      ? '#6B645C'
      : screen.theme === 'green'
        ? 'rgba(255,255,255,0.88)'
        : 'rgba(250,247,242,0.74)'
  const eyebrowBg =
    screen.theme === 'cream'
      ? '#EBF3DE'
      : screen.theme === 'green'
        ? 'rgba(255,255,255,0.18)'
        : 'rgba(126,177,63,0.20)'
  const eyebrowColor =
    screen.theme === 'cream'
      ? '#5C8A2A'
      : screen.theme === 'green'
        ? '#FFFFFF'
        : '#A6D668'

  // Exact iPhone 17 Pro native aspect ratio (1206 x 2622)
  const phoneW = isIos ? 870 : 630
  const bezel = isIos ? 22 : 16
  const innerW = phoneW - bezel * 2
  const innerH = Math.round(innerW * (2622 / 1206))
  const phoneH = innerH + bezel * 2
  const outerRadius = isIos ? 116 : 84
  const innerRadius = isIos ? 96 : 68

  const padTop = isIos ? 132 : 76
  const headlineSize = isIos ? 88 : 64
  const subSize = isIos ? 38 : 28
  const eyebrowSize = isIos ? 24 : 18
  const imgSrc = loadRawPng(screen.rawFile)

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<style>
  ${FONT_IMPORT}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: ${width}px;
    height: ${height}px;
    overflow: hidden;
    background: ${bg};
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .canvas {
    width: ${width}px;
    height: ${height}px;
    display: flex;
    flex-direction: column;
    align-items: center;
    padding-top: ${padTop}px;
    position: relative;
  }
  .eyebrow {
    font-size: ${eyebrowSize}px;
    font-weight: 800;
    letter-spacing: 2.4px;
    color: ${eyebrowColor};
    background: ${eyebrowBg};
    padding: ${isIos ? '12px 26px' : '9px 20px'};
    border-radius: 999px;
    margin-bottom: ${isIos ? 34 : 22}px;
  }
  .headline {
    font-size: ${headlineSize}px;
    font-weight: 800;
    line-height: 1.07;
    letter-spacing: -2.4px;
    color: ${titleColor};
    text-align: center;
    padding: 0 ${isIos ? 72 : 54}px;
  }
  .sub {
    font-size: ${subSize}px;
    font-weight: 500;
    line-height: 1.35;
    color: ${subColor};
    text-align: center;
    margin-top: ${isIos ? 28 : 18}px;
    padding: 0 ${isIos ? 100 : 72}px;
  }
  .phone-wrap {
    position: absolute;
    bottom: ${isIos ? 54 : -48}px;
    left: 50%;
    transform: translateX(-50%);
    width: ${phoneW}px;
    height: ${phoneH}px;
    border-radius: ${outerRadius}px;
    background: #141210;
    padding: ${bezel}px;
    box-shadow:
      0 42px 100px rgba(0,0,0,${screen.theme === 'cream' ? '0.22' : '0.48'}),
      0 0 0 2px rgba(255,255,255,0.16) inset;
  }
  .phone-screen {
    width: ${innerW}px;
    height: ${innerH}px;
    border-radius: ${innerRadius}px;
    overflow: hidden;
    background: #FAF7F2;
    position: relative;
  }
  .phone-screen img {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: block;
  }
</style>
</head>
<body>
  <div class="canvas">
    <div class="eyebrow">${screen.eyebrow}</div>
    <h1 class="headline">${screen.headline}</h1>
    <p class="sub">${screen.sub}</p>
    <div class="phone-wrap">
      <div class="phone-screen">
        <img src="${imgSrc}" alt="${screen.id}" />
      </div>
    </div>
  </div>
</body>
</html>`
}

function buildFeatureGraphicHtml() {
  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8" />
<style>
  ${FONT_IMPORT}
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 1024px;
    height: 500px;
    overflow: hidden;
    background: #FAF7F2;
    font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, sans-serif;
    -webkit-font-smoothing: antialiased;
  }
  .wrap {
    width: 1024px;
    height: 500px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 56px 0 64px;
    position: relative;
  }
  .left {
    width: 500px;
    z-index: 2;
  }
  .logo {
    height: 44px;
    object-fit: contain;
    margin-bottom: 24px;
  }
  h1 {
    font-size: 46px;
    font-weight: 800;
    line-height: 1.08;
    letter-spacing: -1.4px;
    color: #1A1614;
  }
  h1 span { color: #5C8A2A; }
  p {
    font-size: 18px;
    font-weight: 500;
    color: #6B645C;
    margin-top: 16px;
    line-height: 1.45;
  }
  .pills {
    display: flex;
    gap: 8px;
    margin-top: 26px;
  }
  .pill {
    background: #FFFFFF;
    border: 1px solid #E5DFD6;
    color: #1A1614;
    font-size: 13px;
    font-weight: 700;
    padding: 7px 14px;
    border-radius: 999px;
  }
  .right {
    width: 380px;
    height: 410px;
    border-radius: 28px;
    overflow: hidden;
    position: relative;
    box-shadow: 0 24px 60px rgba(26,22,20,0.16);
  }
  .right img {
    width: 100%;
    height: 100%;
    object-fit: cover;
  }
  .badge {
    position: absolute;
    left: 16px;
    right: 16px;
    bottom: 16px;
    background: rgba(255,253,249,0.95);
    border-radius: 16px;
    padding: 12px 14px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    box-shadow: 0 8px 20px rgba(0,0,0,0.12);
  }
  .badge-title { font-size: 14px; font-weight: 800; color: #1A1614; }
  .badge-sub { font-size: 11.5px; color: #6B645C; margin-top: 1px; }
  .badge-pill { background: #EBF3DE; color: #5C8A2A; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 999px; }
</style>
</head>
<body>
  <div class="wrap">
    <div class="left">
      <img src="${WORDMARK}" class="logo" />
      <h1>Le carnet de santé<br/><span>de vos animaux.</span></h1>
      <p>Vaccins, rappels, suivi vétérinaire en direct et réponses santé 24h/24.</p>
      <div class="pills">
        <div class="pill">Carnet santé</div>
        <div class="pill">Lien vétérinaire</div>
        <div class="pill">Rappels</div>
      </div>
    </div>
    <div class="right">
      <img src="${HERO_DOG}" />
      <div class="badge">
        <div>
          <div class="badge-title">Milo · Golden Retriever</div>
          <div class="badge-sub">Vaccins à jour · 28,4 kg</div>
        </div>
        <div class="badge-pill">À jour</div>
      </div>
    </div>
  </div>
</body>
</html>`
}

function renderHtmlToPng(html, outPath, width, height) {
  const tmpHtml = path.join('/tmp', `ficana-render-${Date.now()}-${Math.random().toString(36).slice(2)}.html`)
  fs.writeFileSync(tmpHtml, html, 'utf8')
  try {
    execFileSync(
      CHROME,
      [
        '--headless=new',
        '--disable-gpu',
        '--hide-scrollbars',
        '--no-sandbox',
        '--force-device-scale-factor=1',
        `--window-size=${width},${height}`,
        '--virtual-time-budget=3000',
        `--screenshot=${outPath}`,
        `file://${tmpHtml}`,
      ],
      { stdio: 'pipe' }
    )
  } finally {
    fs.rmSync(tmpHtml, { force: true })
  }
}

const iosDir = path.join(__dirname, 'screenshots', 'ios')
const androidDir = path.join(__dirname, 'screenshots', 'android')
fs.mkdirSync(iosDir, { recursive: true })
fs.mkdirSync(androidDir, { recursive: true })

// Clean legacy filenames that were replaced
for (const dir of [iosDir, androidDir]) {
  for (const legacy of ['02-carnet.png', '05-planning.png']) {
    fs.rmSync(path.join(dir, legacy), { force: true })
  }
}

console.log('Generating Play Store feature graphic (1024x500)...')
renderHtmlToPng(buildFeatureGraphicHtml(), path.join(__dirname, 'play-feature-graphic-1024x500.png'), 1024, 500)

for (const screen of SCREENS) {
  const iosOut = path.join(iosDir, `${screen.id}.png`)
  const androidOut = path.join(androidDir, `${screen.id}.png`)
  console.log(`Rendering ${screen.id} (iOS 1290x2796 & Android 1080x1920)...`)
  renderHtmlToPng(buildSlideHtml(screen, 1290, 2796), iosOut, 1290, 2796)
  renderHtmlToPng(buildSlideHtml(screen, 1080, 1920), androidOut, 1080, 1920)
}

console.log('Done! Generated 13 authentic store assets.')
