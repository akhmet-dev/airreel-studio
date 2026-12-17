# Практикалық жұмыс №10: Жобаны тестілеу және қателерді түзету

**Жоба:** AirReel Studio (ИИ режиссер, сценарий генераторы және CapCut-стиліндегі бейне редакторы)  
**Технологиялар:** HTML/CSS/Vanilla JS (`public/index.html`), PWA Service Worker (`public/sw.js`), Firebase Cloud Functions v2 (`functions/index.js`, `functions/lib/helpers.js`), Firestore Security Rules (`firestore.rules`), Node.js `node:test`.

---

## 1-тапсырма. Тест жоспарын құру

### Жоба функцияларының тест жоспары (маңыздылығы бойынша сұрыпталған)

| № | Функция | Маңыздылығы | Тексеру түрі | Жауапты (топта) |
|---|---|---|---|---|
| 1 | ИИ сценарий генерациясы (`apiAi` / `validateAiPrompt`) | Жоғары | Автоматты + Қолмен | Backend & QA |
| 2 | Медиа прокси және SSRF қорғанысы (`apiMedia` / `isAllowedProxyUrl`) | Жоғары | Автоматты тест | Backend & Қауіпсіздік |
| 3 | YouTube арнасын талдау (`apiAnalyzeChannel` / `normalizeYouTubeUrl`) | Жоғары | Автоматты тест | Backend & QA |
| 4 | Жобаны сақтау және Firestore схемасына сәйкестендіру (`sanitizeProjectForStorage`) | Жоғары | Автоматты тест | Frontend & DB |
| 5 | Авторизация валидациясы (`validateAuthInput`) және XSS қорғанысы (`showToast`, `escapeHtml`) | Жоғары | Автоматты + Қолмен | Frontend & Қауіпсіздік |
| 6 | Таймлайн, ұзақтық, `.SRT` субтитр және ZIP экспорты (`totalDur`, `fmtSrt`, `fmtTimecode`, `syncElapsed`, `makeSrt`, `dataUrlBytes`) | Орташа | Автоматты тест | Frontend & QA |
| 7 | PWA оффлайн кэш және статикалық ресурстар (`public/sw.js`) | Орташа | Автоматты + Қолмен | Frontend & DevOps |

### Тестілеу түрлері

| Тестілеу түрі | Не тексеріледі |
|---|---|
| Модульдік тестілеу | Жеке функция немесе модуль дұрыс жұмыс істей ме (`helpers.js`, `fmtSrt`, `escapeHtml`, `validateAuthInput`, `sanitizeProjectForStorage`) |
| Интеграциялық тестілеу | Клиенттік санитайзер мен `firestore.rules` шектеулері, `functions/index.js` пен `helpers.js` бірге дұрыс жұмыс істей ме |
| Функционалдық тестілеу | Жоба бастапқы талаптарды орындай ма (`TC-01`–`TC-15` сценарийлері) |
| Регрессиялық тестілеу | Түзетуден кейін бұрын жұмыс істеген бөліктер бұзылмады ма (барлық 18 автоматты тестті қайта іске қосу) |
| Пайдаланушылық тестілеу | Жобаны пайдалану ыңғайлы ма (қазақша қате хабарламалары, оффлайн күй, таймкод көрсеткіштері) |

---

## 2-тапсырма. Тест жағдайлары (15 тест жағдайы)

| Тест нөмірі | Тексерілетін функция | Алдын ала шарт | Кіріс деректері | Орындау қадамдары | Күтілетін нәтиже | Нақты нәтиже | Мәртебесі |
|---|---|---|---|---|---|---|---|
| **TC-01** | `validateAiPrompt` (дұрыс дерек) | Backend модульдері жүктелген | `"  Астана туралы ролик  "` | `validateAiPrompt(input)` шақыру | `{ ok: true, value: "Астана туралы ролик" }` | `{ ok: true, value: "Астана туралы ролик" }` | Өтті |
| **TC-02** | `validateAiPrompt` (қате тип / шекті ұзындық) | Backend модульдері жүктелген | `12345`, `{ text: "hack" }`, `'a'.repeat(4001)` | `validateAiPrompt(input)` шақыру | `invalid_prompt` және `prompt_too_long` қатесі қайтарылады | Дәл сол қате кодтары қайтарылды | Өтті |
| **TC-03** | `isAllowedProxyUrl` (дұрыс Pixabay URL) | `helpers.js` жүктелген | `"https://cdn.pixabay.com/photo/2024/01/01/test.jpg"` | `isAllowedProxyUrl(url)` шақыру | `true` | `true` | Өтті |
| **TC-04** | `isAllowedProxyUrl` (SSRF / ішкі IP) | `helpers.js` жүктелген | `"http://169.254.169.254/latest/meta-data/"`, `"file:///etc/passwd"` | `isAllowedProxyUrl(url)` шақыру | `false` (бұғатталады) | `false` | Өтті |
| **TC-05** | `normalizeYouTubeUrl` (дұрыс арна / handle) | `helpers.js` жүктелген | `"@airreel"`, `"UC1234567890123456789012"` | `normalizeYouTubeUrl(input)` шақыру | Тиісінше YouTube `@airreel` және `/channel/UC...` сілтемелері | Күтілген URL қайтарылды | Өтті |
| **TC-06** | `normalizeYouTubeUrl` / `validateChannelInput` (SSRF URL) | `helpers.js` жүктелген | `"https://evil.com/@test"`, `"http://169.254.169.254/"` | `normalizeYouTubeUrl` және `validateChannelInput` шақыру | `null` және `{ ok: false, error: 'invalid_youtube_url' }` | `null` және `invalid_youtube_url` | Өтті |
| **TC-07** | `parsePerPage` (шекті мәндер) | `helpers.js` жүктелген | `"-5"`, `"999"`, `"abc"` | `parsePerPage(val)` шақыру | `3`, `30`, `12` | `3`, `30`, `12` | Өтті |
| **TC-08** | `showToast` & `escapeHtml` (XSS қорғанысы) | `public/index.html` скрипті оқылды | `'<img src=x onerror="alert(1)">'` | `escapeHtml(payload)` шақыру және `showToast` кодын тексеру | `&lt;img src=x onerror=&quot;alert(1)&quot;&gt;`, `showToast` ішінде `escapeHtml(msg)` бар | XSS экранизацияланды | Өтті |
| **TC-09** | `sanitizeProjectForStorage` (0 сақтау және Firestore лимиті) | Тест ортасы іске қосылды | `bgBrightness = 0`, `bgContrast = 0`, `title` 250 таңба, `scenes` 120 дана, `dur = -10` | `sanitizeProjectForStorage(proj)` шақыру | `bgBrightness === 0`, `bgContrast === 0`, `title.length === 200`, `scenes.length === 100`, `dur === 1` | Барлық шектеулер сақталды | Өтті |
| **TC-10** | `fmtSrt` және `fmtTimecode` (шектеу/қате мәндер) | Тест ортасы іске қосылды | `65.5`, `-10`, `NaN`, `Infinity`, `undefined` | `fmtSrt(x)` және `fmtTimecode(x)` шақыру | `65.5` -> `00:01:05,500` / `01:05.50`; қате мәндер -> `00:00:00,000` / `00:00.00` | Дәл солай қайтарылды | Өтті |
| **TC-11** | `totalDur`, `makeSrt`, `syncElapsed` (бос / шектен тыс индекс) | Тест ортасы іске қосылды | `scenes = []`, `syncElapsed(99)`, `syncElapsed(-3)` | Функцияларды шақыру | `totalDur() === 1`, `makeSrt() === ""`, `syncElapsed` қатесіз шектеледі | Қатесіз орындалды | Өтті |
| **TC-12** | `dataUrlBytes` (жарамды және жарамсыз URL) | Тест ортасы іске қосылды | `"data:text/plain;base64,SGVsbG8="`, `"https://example.com/a,b.jpg"`, `null` | `dataUrlBytes(u)` шақыру | `"Hello"` байттары; қалғандары `null` (құламайды) | `"Hello"` және `null` | Өтті |
| **TC-13** | `validateAuthInput` (дұрыс тіркелу деректері) | Тест ортасы іске қосылды | `mode: 'register', name: 'Айдар', email: 'user@example.com', password: 'password1', confirm: 'password1'` | `validateAuthInput(data)` шақыру | `""` (қате жоқ) | `""` | Өтті |
| **TC-14** | `validateAuthInput` (бос орын құпиясөз, қате email, сәйкессіздік) | Тест ортасы іске қосылды | `password: "      "`, `email: "bad-email"`, `confirm !== password` | `validateAuthInput(data)` шақыру | Қазақша ескерту мәтіні қайтарылады | Тиісті ескерту қайтарылды | Өтті |
| **TC-15** | `public/sw.js` (оффлайн навигация және кэш активтері) | `sw.js` және `public/assets/` бар | `PRECACHE_URLS` тізімі және оффлайн сұраныс | `sw.js` синтаксисін, `Response('Offline')` барын және файлдарды тексеру | Барлық 6 сурет файлы бар, оффлайн жауап `503 Response` қайтарады | Барлық 6 файл бар, тексеріс өтті | Өтті |

---

## 3-тапсырма. Функционалдық тестілеуді орындау және автоматты тесттер

### Автоматты тесттер жиынтығы
Жобада бұрын автоматты тесттер болмағандықтан, Node.js кіріктірілген `node:test` фреймворкі негізінде 2 тест файлы қосылды:
1. `functions/test/helpers.test.js` — Backend көмекші функциялары мен Cloud Functions экспорттарын тексереді (**10 тест**).
2. `tests/frontend-utils.test.js` — Frontend HTML ID бірегейлігін, JS синтаксисін, XSS/санитайзер/импорт/таймлайн/авторизация функцияларын және PWA `sw.js` файлын тексереді (**10 тест**).

Іске қосу командалары:
```powershell
npm.cmd run check
npm.cmd test
```

---

## 4-тапсырма. Қателер журналы және түзетулер

| № | Қате сипаттамасы | Қайталау қадамдары | Маңыздылығы | Себебі (файл, функция) | Түзету | Мәртебесі |
|---|---|---|---|---|---|---|
| **BUG-01** | `normalizeYouTubeUrl` кез келген `http/https` сілтемені тексермей `fetch()`-ке жіберді (SSRF қаупі) | `POST /api/analyze-channel` сұранысына `input: "http://169.254.169.254/..."` беру | **Сыни** | `functions/index.js`, `normalizeYouTubeUrl` — хост тексерісі болмаған | `functions/lib/helpers.js` ішінде `ALLOWED_YOUTUBE_HOSTS` тексерісі және `validateChannelInput` қосылды | Түзетілді |
| **BUG-02** | `apiAi` ішінде `body.prompt` типі мен максималды ұзындығы тексерілмеген | `POST /api/ai` сұранысына `prompt: { a: 1 }` немесе өте үлкен жол жіберу | **Жоғары** | `functions/index.js`, `apiAi` — `String(body.prompt)` нысанды `"[object Object]"` қылып жіберген | `validateAiPrompt(body.prompt, 4000)` арқылы тип, бостық және ұзындық тексерілді | Түзетілді |
| **BUG-03** | `showToast(msg)` хабарламаны `innerHTML`-ге тікелей қосқан (XSS қаупі) | `showToast('<img src=x onerror=alert(1)>')` шақыру | **Сыни** | `public/index.html`, `showToast` — `escapeHtml()` қолданылмаған | `escapeHtml(msg)` арқылы экранизацияланды | Түзетілді |
| **BUG-04** | `sanitizeProjectForStorage` `0` мәнін жоғалтып (`bgBrightness || 100`), `firestore.rules` лимиттерін тексермеген | `bgBrightness = 0` етіп сақтау немесе 100-ден көп сахна сақтау | **Жоғары** | `public/index.html`, `sanitizeProjectForStorage` және `loadSavedProjectIntoStudio` | `clampNum` қосылды, `0` сақталды, `title <= 200`, `scenes <= 100` шектелді | Түзетілді |
| **BUG-05** | `fmtSrt`, `fmtTimecode`, `totalDur`, `syncElapsed`, `dataUrlBytes` қате/шектен тыс мәндерде `NaN` немесе `TypeError` берген | `syncElapsed(99)`, `fmtSrt(NaN)`, `dataUrlBytes('https://x.com/a,b')` шақыру | **Жоғары** | `public/index.html` — `Number.isFinite` және индекс шектеулері болмаған | Барлық функцияларға шекаралық және `try/catch` тексерістері қосылды | Түзетілді |
| **BUG-06** | `sw.js` оффлайн кезінде кэште жоқ навигацияда `undefined` қайтарған (браузер қатесі) | Желіні өшіріп `/` бетін ашу | **Жоғары** | `public/sw.js`, `fetch` тыңдаушысы — `caches.match(req)` `undefined` қайтаруы мүмкін еді | HTML кэштеу және `new Response('Offline', { status: 503 })` қосылды | Түзетілді |
| **BUG-07** | `validateAuthInput` тек бос орындардан тұратын (`"      "`) құпиясөзді өткізіп жіберген | Құпиясөз өрісіне 6 бос орын енгізу | **Орташа** | `public/index.html`, `validateAuthInput` — `!pw.trim()` тексерілмеген | `!pw.trim()` тексерісі қосылды | Түзетілді |
| **BUG-08** | JSON жоба импортында файл өлшемі мен `scenes` элементтерінің құрылымы тексерілмеген | Үлкен файл немесе `scenes: [null, 123]` бар JSON импорттау | **Жоғары** | `public/index.html`, `#saved-import-input` — тек `Array.isArray(parsed.scenes)` тексерілген | `validateImportedProject`, 5 МБ файл шегі және `sanitizeProjectForStorage` қосылды | Түзетілді |
| **BUG-09** | `apiMedia` проксиінде жауап өлшемі мен `fetch` таймауты шектелмеген (OOM/іліну қаупі) | `?proxy=<url>` арқылы өте үлкен файл сұрау | **Жоғары** | `functions/index.js`, `apiMedia` — 256MiB жадта шектеусіз `arrayBuffer()` шақырылған | `isWithinProxySizeLimit` (25 МБ) және `AbortSignal.timeout(15000)` қосылды | Түзетілді |

---

## 5-тапсырма. Қайта тестілеу және қорытынды

Түзетулер енгізілгеннен кейін барлық 20 автоматты тест (модульдік, интеграциялық және регрессиялық тексерістер) қайта іске қосылып, **100% сәтті өтті**.

### Қорытынды кесте

| Көрсеткіш | Саны |
|---|---|
| Барлық тест жағдайлары | 15 (қолмен/сценарий) + 20 (автоматты тест) |
| Өткен тесттер | 15 / 15 сценарий, 20 / 20 автоматты тест |
| Өтпеген тесттер | 0 |
| Табылған қателер | 9 (`BUG-01` – `BUG-09`) |
| Түзетілген қателер | 9 |
| Түзетілмеген қателер (себебімен) | 0 (барлық сыни, жоғары және орташа қателер түзетілді) |

---

## Үй тапсырмасы бойынша техникалық шолу

1. **Баяу немесе көп ресурс қажет ететін бөліктер:**
   - `public/index.html` ішіндегі `renderRealVideo` (Canvas + WebCodecs/MediaRecorder арқылы HD MP4 рендеринг) — жоғары CPU/жад тұтынады.
   - `functions/index.js` ішіндегі `apiMedia` проксиі — `arrayBuffer()` арқылы бүкіл медиафайлды жедел жадқа жүктейді (256MiB лимиті бар).
2. **Қайталанатын немесе күрделі код бөліктері (рефакторингке ұсыныс):**
   - `public/index.html` файлы 9900+ жолдан тұратын монолит: CSS, HTML және JS бөлек модульдерге (`styles.css`, `app.js`, `export.js`, `ai.js`) бөлінуі тиіс.
   - `functions/index.js` ішіндегі көмекші функциялар осы жұмыс аясында `functions/lib/helpers.js` модуліне сәтті шығарылды.
3. **Техникалық есеп құрылымы:**
   - Кіріспе және жоба архитектурасы (Frontend + Firebase Hosting + Cloud Functions + Firestore)
   - Функционалдық мүмкіндіктер сипаттамасы
   - Қауіпсіздік ережелері (`firestore.rules`, SSRF/XSS қорғанысы)
   - Тестілеу жоспары, тест жағдайлары, қателер журналы және автоматты тест нәтижелері
