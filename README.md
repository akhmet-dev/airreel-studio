# AirReel Studio — ИИ Режиссер және Бейне Редакторы

**AirReel Studio** — қазақ және орыс тілдерінде қысқа бейнелер (Reels, YouTube Shorts, TikTok) мен кәсіби сценарийлерді жылдам құрастыруға арналған веб-қосымша және PWA.

## Негізгі мүмкіндіктер
- **ИИ Сценарист және Редактор Копилоты (`POST /api/ai`)**: тақырып бойынша дайын сториборд құрастыру, сахналарды өңдеу, түс, анимация және аудио баптауларын басқару.
- **Медиа Іздеу және CORS-қауіпсіз прокси (`GET /api/media`)**: Pixabay фото/бейне іздеу, 24 сағаттық кэш және HD MP4 экспортына арналған медиа-прокси (25 МБ шектеуімен және SSRF қорғанысымен).
- **YouTube Арна Талдаушы (`POST /api/analyze-channel`)**: YouTube арнасының соңғы видеоларын RSS/HTML арқылы талдап, контент бағытын анықтау.
- **NLE Бейне Редакторы (`public/index.html`)**: сахналар таймлайны, `.SRT` субтитр экспорты, ZIP пакет экспорты, Canvas/WebCodecs MP4 рендеринг, JSON жоба импорт/экспорты, Cloud Firestore синхрондау және Firebase Auth.
- **PWA Қолдауы (`public/sw.js`, `public/manifest.json`)**: статикалық активтерді кэштеу және оффлайн навигация қорғанысы.

## Жоба құрылымы
```text
airreels/
├── public/
│   ├── index.html          # Негізгі SPA және NLE редакторы
│   ├── sw.js               # PWA Service Worker
│   ├── manifest.json       # PWA манифест
│   └── assets/             # Логотип және бастапқы кадрлар
├── functions/
│   ├── index.js            # Cloud Functions v2 (apiAi, apiMedia, apiAnalyzeChannel)
│   ├── lib/helpers.js      # Таза валидация, SSRF қорғанысы және кэш функциялары
│   └── test/helpers.test.js# Backend модульдік тесттері
├── tests/
│   └── frontend-utils.test.js # Frontend және PWA тесттері
├── docs/
│   ├── PRACTICAL_WORK_10_TESTING_REPORT.md
│   └── Практикалық_жұмыс_10_Есеп_AirReel.docx
├── firestore.rules         # Firestore қауіпсіздік ережелері
├── firebase.json           # Firebase Hosting & Functions баптаулары
└── package.json            # Жоба скриптері мен тест командалары
```

## Тестілеу және тексеру

Node.js (v20+) орнатылған ортада барлық тексерістерді іске қосу:

```powershell
npm.cmd run check
npm.cmd test
```

Бөлек іске қосу:
- Backend тесттері: `npm.cmd run test:backend` (немесе `cd functions; npm.cmd test`)
- Frontend & PWA тесттері: `npm.cmd run test:frontend`

## Қауіпсіздік шаралары
- **SSRF қорғанысы**: `isAllowedProxyUrl` тек Pixabay/Vimeo CDN хосттарына рұқсат береді; `normalizeYouTubeUrl` тек YouTube домендерін өткізеді; прокси өлшемі 25 МБ-қа дейін шектелген.
- **XSS қорғанысы**: `showToast` және барлық динамикалық HTML көрсетілімдері `escapeHtml()` арқылы тазартылады.
- **Firestore ережелері**: `firestore.rules` пайдаланушы деректерін тек иесіне (`request.auth.uid == userId`) оқуға/жазуға рұқсат береді, өріс ұзындықтары мен сахна санын (`<= 100`) тексереді.
