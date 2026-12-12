import fs from 'node:fs'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const CHROME = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
const OUT_DIR = path.join(__dirname, 'screenshots', 'ios-editorial')
fs.mkdirSync(OUT_DIR, { recursive: true })

const b64 = (p, mime = 'image/png') => `data:${mime};base64,${fs.readFileSync(p).toString('base64')}`

const WORDMARK = b64(path.join(ROOT, 'apps/mobile/assets/images/brand/ficana-wordmark.png'))
const HERO_DOG = b64(path.join(ROOT, 'apps/mobile/assets/images/onboarding/hero-dog.jpg'), 'image/jpeg')
const RAW_HOME = b64(path.join(__dirname, 'raw/01-accueil.png'))
const RAW_VET = b64(path.join(__dirname, 'raw/03-veterinaire.png'))

const FONT = `@import url('https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap');`

function render(html, outPath, width, height) {
  const tmp = `/tmp/ficana-ed-${Date.now()}-${Math.random().toString(36).slice(2)}.html`
  fs.writeFileSync(tmp, html, 'utf8')
  try {
    execFileSync(CHROME, [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--no-sandbox',
      '--force-device-scale-factor=1',
      `--window-size=${width},${height}`,
      '--virtual-time-budget=3000',
      `--screenshot=${outPath}`,
      `file://${tmp}`,
    ], { stdio: 'pipe' })
  } finally {
    fs.rmSync(tmp, { force: true })
  }
}

// 1. En-tête App Store (3840 x 1646)
const headerHtml = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8" /><style>
${FONT}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 3840px; height: 1646px; overflow: hidden; background: #FAF7F2; font-family: 'Plus Jakarta Sans', -apple-system, sans-serif; }
.wrap {
  width: 3840px; height: 1646px; display: flex; align-items: center; justify-content: space-between;
  padding: 0 210px 0 230px; position: relative;
}
.left { width: 1750px; z-index: 2; }
.logo { height: 126px; object-fit: contain; margin-bottom: 72px; }
h1 { font-size: 168px; font-weight: 800; line-height: 1.05; letter-spacing: -4.5px; color: #1A1614; }
h1 span { color: #5C8A2A; }
p { font-size: 56px; font-weight: 500; color: #6B645C; margin-top: 52px; line-height: 1.38; max-width: 1520px; }
.pills { display: flex; gap: 28px; margin-top: 76px; }
.pill { background: #FFFFFF; border: 3px solid #E5DFD6; color: #1A1614; font-size: 40px; font-weight: 700; padding: 24px 48px; border-radius: 999px; }
.right { position: relative; width: 1480px; height: 1360px; display: flex; align-items: center; justify-content: flex-end; }
.photo-card {
  width: 1080px; height: 1280px; border-radius: 84px; overflow: hidden;
  box-shadow: 0 56px 140px rgba(26,22,20,0.16);
}
.photo-card img { width: 100%; height: 100%; object-fit: cover; }
.phone {
  position: absolute; left: 0; bottom: -140px; width: 610px; height: 1285px;
  border-radius: 92px; background: #141210; padding: 18px;
  box-shadow: 0 60px 140px rgba(0,0,0,0.28), 0 0 0 3px rgba(255,255,255,0.14) inset;
}
.phone-in { width: 100%; height: 100%; border-radius: 76px; overflow: hidden; background: #FAF7F2; }
.phone-in img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style></head>
<body><div class="wrap">
  <div class="left">
    <img src="${WORDMARK}" class="logo" />
    <h1>Le carnet de santé<br/><span>de vos animaux.</span></h1>
    <p>Vaccins, rappels, lien direct avec votre vétérinaire et réponses santé 24h/24.</p>
    <div class="pills">
      <div class="pill">Carnet santé</div>
      <div class="pill">Lien vétérinaire</div>
      <div class="pill">Rappels</div>
    </div>
  </div>
  <div class="right">
    <div class="photo-card"><img src="${HERO_DOG}" /></div>
    <div class="phone"><div class="phone-in"><img src="${RAW_HOME}" /></div></div>
  </div>
</div></body></html>`

// 2. Résultats de recherche App Store (1920 x 1280)
const searchHtml = `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8" /><style>
${FONT}
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 1920px; height: 1280px; overflow: hidden; background: #161311; font-family: 'Plus Jakarta Sans', -apple-system, sans-serif; }
.wrap {
  width: 1920px; height: 1280px; display: flex; align-items: center; justify-content: space-between;
  padding: 0 110px 0 120px; position: relative;
}
.left { width: 780px; z-index: 2; }
.eyebrow {
  display: inline-block; background: rgba(126,177,63,0.22); color: #A6D668;
  font-size: 24px; font-weight: 800; letter-spacing: 2.4px; padding: 12px 26px; border-radius: 999px;
  margin-bottom: 36px;
}
h1 { font-size: 92px; font-weight: 800; line-height: 1.06; letter-spacing: -2.6px; color: #FFFFFF; }
h1 span { color: #A6D668; }
p { font-size: 34px; font-weight: 500; color: rgba(250,247,242,0.76); margin-top: 30px; line-height: 1.38; }
.right { position: relative; width: 860px; height: 1280px; }
.p1 {
  position: absolute; left: 0; top: 96px; width: 470px; height: 992px;
  border-radius: 72px; background: #0E0D0C; padding: 14px;
  box-shadow: 0 40px 100px rgba(0,0,0,0.55), 0 0 0 2px rgba(255,255,255,0.16) inset;
  z-index: 2;
}
.p2 {
  position: absolute; right: 0; top: 210px; width: 440px; height: 928px;
  border-radius: 68px; background: #0E0D0C; padding: 13px;
  box-shadow: 0 40px 100px rgba(0,0,0,0.55), 0 0 0 2px rgba(255,255,255,0.14) inset;
  z-index: 1;
}
.in { width: 100%; height: 100%; border-radius: 58px; overflow: hidden; background: #FAF7F2; }
.in img { width: 100%; height: 100%; object-fit: cover; display: block; }
</style></head>
<body><div class="wrap">
  <div class="left">
    <div class="eyebrow">CARNET & VÉTÉRINAIRE</div>
    <h1>Tout son suivi santé.<br/><span>Dans votre poche.</span></h1>
    <p>Vaccins, comptes rendus vétérinaires, rappels et assistant 24h/24.</p>
  </div>
  <div class="right">
    <div class="p1"><div class="in"><img src="${RAW_HOME}" /></div></div>
    <div class="p2"><div class="in"><img src="${RAW_VET}" /></div></div>
  </div>
</div></body></html>`

console.log('Rendering En-tête (3840x1646)...')
render(headerHtml, path.join(OUT_DIR, 'en-tete-3840x1646.png'), 3840, 1646)
console.log('Rendering Résultats de recherche (1920x1280)...')
render(searchHtml, path.join(OUT_DIR, 'resultats-recherche-1920x1280.png'), 1920, 1280)
console.log('Done!')
