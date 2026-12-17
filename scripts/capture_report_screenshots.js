'use strict';

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const PUBLIC_DIR = path.join(ROOT, 'public');
const OUT_DIR = path.join(ROOT, 'docs', 'screenshots');
const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const CDP_PORT = 9229;
const HTTP_PORT = 8789;

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml'
};

const ARCH_HTML = `<!DOCTYPE html>
<html lang="kk">
<head>
<meta charset="utf-8" />
<style>
  body { margin: 0; background: #ffffff; font-family: 'Segoe UI', Arial, sans-serif; display: flex; align-items: center; justify-content: center; height: 100vh; }
  svg { width: 1180px; height: 660px; }
</style>
</head>
<body>
<svg viewBox="0 0 1180 660" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#334155" />
    </marker>
    <filter id="shadow" x="-5%" y="-5%" width="110%" height="110%">
      <feDropShadow dx="0" dy="4" stdDeviation="6" flood-color="#0f172a" flood-opacity="0.08"/>
    </filter>
  </defs>
  <rect x="0" y="0" width="1180" height="660" fill="#f8fafc" rx="16"/>
  <text x="590" y="42" text-anchor="middle" font-size="22" font-weight="700" fill="#0f172a">AirReel Studio — Жалпы жүйе архитектурасы</text>

  <!-- Client Layer -->
  <rect x="40" y="90" width="300" height="480" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" filter="url(#shadow)"/>
  <rect x="40" y="90" width="300" height="44" rx="14" fill="#1e293b"/>
  <text x="190" y="118" text-anchor="middle" font-size="15" font-weight="700" fill="#ffffff">Клиенттік бөлік (Frontend / PWA)</text>
  <rect x="65" y="155" width="250" height="72" rx="10" fill="#eff6ff" stroke="#93c5fd"/>
  <text x="190" y="182" text-anchor="middle" font-size="14" font-weight="700" fill="#1e3a8a">UI / NLE Редактор</text>
  <text x="190" y="204" text-anchor="middle" font-size="12" fill="#334155">HTML5 + CSS3 + Vanilla JS</text>

  <rect x="65" y="245" width="250" height="72" rx="10" fill="#ecfdf5" stroke="#6ee7b7"/>
  <text x="190" y="272" text-anchor="middle" font-size="14" font-weight="700" fill="#065f46">Медиа &amp; Видео Рендер</text>
  <text x="190" y="294" text-anchor="middle" font-size="12" fill="#334155">Canvas 2D + MediaRecorder + SRT/ZIP</text>

  <rect x="65" y="335" width="250" height="72" rx="10" fill="#fef3c7" stroke="#fcd34d"/>
  <text x="190" y="362" text-anchor="middle" font-size="14" font-weight="700" fill="#92400e">PWA Service Worker</text>
  <text x="190" y="384" text-anchor="middle" font-size="12" fill="#334155">sw.js + manifest.json (Offline кэш)</text>

  <rect x="65" y="425" width="250" height="72" rx="10" fill="#f3e8ff" stroke="#d8b4fe"/>
  <text x="190" y="452" text-anchor="middle" font-size="14" font-weight="700" fill="#581c87">Firebase SDK (Auth &amp; DB)</text>
  <text x="190" y="474" text-anchor="middle" font-size="12" fill="#334155">Авторизация + Жобаларды сақтау</text>

  <!-- Gateway / Firebase Layer -->
  <rect x="430" y="90" width="320" height="480" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" filter="url(#shadow)"/>
  <rect x="430" y="90" width="320" height="44" rx="14" fill="#0f766e"/>
  <text x="590" y="118" text-anchor="middle" font-size="15" font-weight="700" fill="#ffffff">Серверлік бөлік (Firebase Cloud)</text>

  <rect x="455" y="155" width="270" height="58" rx="10" fill="#f0fdfa" stroke="#5eead4"/>
  <text x="590" y="180" text-anchor="middle" font-size="14" font-weight="700" fill="#115e59">Firebase Hosting (HTTPS)</text>
  <text x="590" y="199" text-anchor="middle" font-size="12" fill="#334155">/api/* -&gt; Cloud Functions v2</text>

  <rect x="455" y="232" width="270" height="76" rx="10" fill="#eff6ff" stroke="#60a5fa"/>
  <text x="590" y="257" text-anchor="middle" font-size="14" font-weight="700" fill="#1d4ed8">apiAi (POST /api/ai)</text>
  <text x="590" y="276" text-anchor="middle" font-size="12" fill="#334155">Промпт валидациясы + ИИ Продюсер</text>
  <text x="590" y="294" text-anchor="middle" font-size="11" fill="#475569">Node.js 20 · helpers.js</text>

  <rect x="455" y="324" width="270" height="76" rx="10" fill="#eff6ff" stroke="#60a5fa"/>
  <text x="590" y="349" text-anchor="middle" font-size="14" font-weight="700" fill="#1d4ed8">apiMedia (GET /api/media)</text>
  <text x="590" y="368" text-anchor="middle" font-size="12" fill="#334155">Pixabay іздеу + 24с кэш + Прокси</text>
  <text x="590" y="386" text-anchor="middle" font-size="11" fill="#475569">SSRF қорғанысы + 25 МБ лимит</text>

  <rect x="455" y="416" width="270" height="68" rx="10" fill="#eff6ff" stroke="#60a5fa"/>
  <text x="590" y="440" text-anchor="middle" font-size="14" font-weight="700" fill="#1d4ed8">apiAnalyzeChannel</text>
  <text x="590" y="460" text-anchor="middle" font-size="12" fill="#334155">YouTube RSS/HTML талдау + Хост сүзгісі</text>

  <rect x="455" y="498" width="270" height="54" rx="10" fill="#fef2f2" stroke="#fca5a5"/>
  <text x="590" y="522" text-anchor="middle" font-size="14" font-weight="700" fill="#991b1b">Cloud Firestore + firestore.rules</text>
  <text x="590" y="540" text-anchor="middle" font-size="11" fill="#475569">Пайдаланушы жобаларын сақтау</text>

  <!-- External APIs -->
  <rect x="840" y="90" width="300" height="480" rx="14" fill="#ffffff" stroke="#cbd5e1" stroke-width="2" filter="url(#shadow)"/>
  <rect x="840" y="90" width="300" height="44" rx="14" fill="#4338ca"/>
  <text x="990" y="118" text-anchor="middle" font-size="15" font-weight="700" fill="#ffffff">Сыртқы API және Қызметтер</text>

  <rect x="865" y="185" width="250" height="85" rx="10" fill="#eef2ff" stroke="#a5b4fc"/>
  <text x="990" y="218" text-anchor="middle" font-size="15" font-weight="700" fill="#312e81">OpenAI API</text>
  <text x="990" y="242" text-anchor="middle" font-size="12" fill="#334155">gpt-6-luna / gpt-4o-mini (JSON)</text>

  <rect x="865" y="305" width="250" height="85" rx="10" fill="#ecfdf5" stroke="#6ee7b7"/>
  <text x="990" y="338" text-anchor="middle" font-size="15" font-weight="700" fill="#065f46">Pixabay Media API</text>
  <text x="990" y="362" text-anchor="middle" font-size="12" fill="#334155">Фото және бейне кадрлар</text>

  <rect x="865" y="425" width="250" height="85" rx="10" fill="#fff1f2" stroke="#fda4af"/>
  <text x="990" y="458" text-anchor="middle" font-size="15" font-weight="700" fill="#9f1239">YouTube Data / RSS</text>
  <text x="990" y="482" text-anchor="middle" font-size="12" fill="#334155">Арна метадеректері мен бейнелер</text>

  <!-- Arrows -->
  <line x1="340" y1="184" x2="455" y2="184" stroke="#334155" stroke-width="2.5" marker-end="url(#arrow)"/>
  <line x1="340" y1="462" x2="455" y2="525" stroke="#334155" stroke-width="2.5" marker-end="url(#arrow)"/>
  <line x1="725" y1="270" x2="865" y2="228" stroke="#334155" stroke-width="2.5" marker-end="url(#arrow)"/>
  <line x1="725" y1="362" x2="865" y2="348" stroke="#334155" stroke-width="2.5" marker-end="url(#arrow)"/>
  <line x1="725" y1="450" x2="865" y2="468" stroke="#334155" stroke-width="2.5" marker-end="url(#arrow)"/>

  <text x="590" y="620" text-anchor="middle" font-size="13" fill="#475569">Тестілеу: Node.js node:test (20 автоматты тест) · Қауіпсіздік: SSRF, XSS, Firestore Rules</text>
</svg>
</body>
</html>`;

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      if (urlPath === '/__arch__.html') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        res.end(ARCH_HTML);
        return;
      }
      let filePath = path.join(PUBLIC_DIR, urlPath === '/' ? 'index.html' : urlPath);
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(HTTP_PORT, '127.0.0.1', () => resolve(server));
  });
}

async function waitForCdp() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${CDP_PORT}/json/list`);
      if (r.ok) {
        const list = await r.json();
        const page = list.find((t) => t.type === 'page');
        if (page && page.webSocketDebuggerUrl) return page.webSocketDebuggerUrl;
      }
    } catch {}
    await new Promise((r) => setTimeout(r, 200));
  }
  throw new Error('Chrome CDP did not start in time');
}

function createCdpClient(wsUrl) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(wsUrl);
    let nextId = 1;
    const pending = new Map();
    ws.onopen = () => resolve({
      send(method, params = {}) {
        return new Promise((res, rej) => {
          const id = nextId++;
          pending.set(id, { res, rej });
          ws.send(JSON.stringify({ id, method, params }));
        });
      },
      close() { ws.close(); }
    });
    ws.onerror = reject;
    ws.onmessage = (ev) => {
      const msg = JSON.parse(ev.data);
      if (msg.id && pending.has(msg.id)) {
        const { res, rej } = pending.get(msg.id);
        pending.delete(msg.id);
        if (msg.error) rej(new Error(msg.error.message));
        else res(msg.result);
      }
    };
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function saveShot(cdp, filename) {
  const { data } = await cdp.send('Page.captureScreenshot', { format: 'png' });
  const outPath = path.join(OUT_DIR, filename);
  fs.writeFileSync(outPath, Buffer.from(data, 'base64'));
  console.log('Saved', filename, fs.statSync(outPath).size, 'bytes');
}

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const server = await startServer();
  const userDataDir = path.join(os.tmpdir(), 'airreel_chrome_profile_' + Date.now());
  fs.mkdirSync(userDataDir, { recursive: true });

  const chrome = spawn(CHROME_PATH, [
    '--headless=new',
    '--disable-gpu',
    '--no-sandbox',
    `--remote-debugging-port=${CDP_PORT}`,
    `--user-data-dir=${userDataDir}`,
    '--window-size=1440,900',
    'about:blank'
  ], { stdio: 'ignore' });

  try {
    const wsUrl = await waitForCdp();
    const cdp = await createCdpClient(wsUrl);
    await cdp.send('Page.enable');
    await cdp.send('Emulation.setDeviceMetricsOverride', {
      width: 1440, height: 900, deviceScaleFactor: 1, mobile: false
    });

    // 0. Architecture diagram
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${HTTP_PORT}/__arch__.html` });
    await sleep(600);
    await saveShot(cdp, '00_architecture.png');

    // 1. Home view
    await cdp.send('Page.navigate', { url: `http://127.0.0.1:${HTTP_PORT}/` });
    await sleep(1200);
    await saveShot(cdp, '01_home.png');

    // 2. Open Editor -> Subtitles Karaoke
    await cdp.send('Runtime.evaluate', {
      expression: `document.getElementById('dock-editor')?.click();`
    });
    await sleep(600);
    await cdp.send('Runtime.evaluate', {
      expression: `
        setEditorRightMode('subtitles');
        const tog = document.getElementById('toggle-subtitles');
        if (tog && !showSubtitles) tog.click();
        document.querySelector('[data-sub-style="karaoke"]')?.click();
      `
    });
    await sleep(2500);
    await saveShot(cdp, '02_editor_subtitles.png');

    // 3. Editor -> Color LUT Neon & 16:9 format
    await cdp.send('Runtime.evaluate', {
      expression: `
        setEditorRightMode('color');
        document.querySelector('[data-lut-pick="2"]')?.click();
        document.getElementById('pill-format')?.click();
      `
    });
    await sleep(2500);
    await saveShot(cdp, '03_editor_color.png');

    // 4. Saved Projects modal
    await cdp.send('Runtime.evaluate', {
      expression: `document.getElementById('dock-saved')?.click();`
    });
    await sleep(500);
    await saveShot(cdp, '04_saved_projects.png');

    cdp.close();
  } finally {
    try { chrome.kill('SIGTERM'); } catch {}
    try { server.close(); } catch {}
    await sleep(300);
    try { fs.rmSync(userDataDir, { recursive: true, force: true }); } catch {}
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
