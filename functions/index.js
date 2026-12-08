'use strict';

const { onRequest } = require('firebase-functions/v2/https');
const logger = require('firebase-functions/logger');

const DEFAULT_MODEL = (process.env.OPENAI_MODEL || 'gpt-6-luna').trim() || 'gpt-6-luna';
const FALLBACK_MODEL = 'gpt-4o-mini';
const MEDIA_CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_MEDIA_CACHE_ENTRIES = 500;

const mediaCache = new Map();

const ALLOWED_PROXY_HOSTS = [
  'pixabay.com',
  'cdn.pixabay.com',
  'i.vimeocdn.com',
  'player.vimeo.com',
  'vimeo.com'
];

function isAllowedProxyUrl(rawUrl) {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_PROXY_HOSTS.some((allowed) => host === allowed || host.endsWith('.' + allowed));
  } catch {
    return false;
  }
}

function getOpenAiKey(req) {
  const headerKey = typeof req.headers['x-openai-key'] === 'string' ? req.headers['x-openai-key'].trim() : '';
  return headerKey || (process.env.OPENAI_API_KEY || '').trim();
}

async function callOpenAIJson({ apiKey, model, messages, temperature = 0.5, maxTokens = 1000 }) {
  const primaryModel = (model || DEFAULT_MODEL).trim() || DEFAULT_MODEL;

  const invoke = async (targetModel) => {
    const resp = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: targetModel,
        response_format: { type: 'json_object' },
        temperature,
        max_tokens: maxTokens,
        messages
      })
    });

    const json = await resp.json().catch(() => null);
    if (!resp.ok) {
      const errCode = json?.error?.code || json?.error?.type || '';
      const errMsg = json?.error?.message || `OpenAI HTTP ${resp.status}`;
      const error = new Error(errMsg);
      error.status = resp.status;
      error.code = errCode;
      throw error;
    }

    const content = json?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('Empty response from OpenAI');
    }
    return { model: targetModel, data: JSON.parse(content) };
  };

  try {
    return await invoke(primaryModel);
  } catch (err) {
    const isQuotaError =
      err.code === 'insufficient_quota' ||
      err.code === 'credit_balance_exhausted' ||
      err.status === 401;

    if (!isQuotaError && primaryModel !== FALLBACK_MODEL) {
      logger.warn(`Primary model "${primaryModel}" failed (${err.message}); falling back to "${FALLBACK_MODEL}".`);
      return await invoke(FALLBACK_MODEL);
    }
    throw err;
  }
}

function buildAiSystemPrompt() {
  return [
    'You are AirReel AI, a native Kazakh/Russian video producer and full-control studio editor.',
    'Always reply in natural, concise Kazakh (unless the user explicitly asks for another language).',
    'Choose mode:',
    '- "chat": greetings, general questions, advice without modifying the project.',
    '- "new": create or completely rewrite a video storyboard for a topic (even if requested inside editor).',
    '- "edit": granular changes to the existing project/editor using the "actions" object.',
    'Return ONLY valid JSON with this schema:',
    '{',
    '  "mode": "chat" | "new" | "edit",',
    '  "reply": "1-2 natural Kazakh sentences",',
    '  "title": "Short video title",',
    '  "format": "9:16" | "16:9" | null,',
    '  "audioMood": "Кино" | "Фонк" | "Лоу-фай" | "Динамика" | null,',
    '  "searchQuery": "2-3 English visual search words",',
    '  "scenes": [{"stage": "Ілмек", "dur": 4, "text": "Voiceover text", "overlayText": "SHORT HOOK", "visualQuery": "2-3 English words"}],',
    '  "actions": {',
    '    "text": {"all": false, "sceneIndex": 1, "content": "...", "clear": false, "style": "bold|clean|neon|cinema", "pos": "top|center|bottom", "size": 28, "opacity": 100},',
    '    "color": {"lut": 0, "brightness": 100, "contrast": 100, "saturation": 100, "vignette": 0, "grain": 0, "letterbox": false},',
    '    "audio": {"mood": "Кино|Фонк|Лоу-фай|Динамика", "dur": 4, "allDur": 4, "volume": 75, "fade": true, "speed": 1, "autoPace": false},',
    '    "subtitles": {"on": true, "style": "classic|karaoke|hormozi|neon"},',
    '    "animation": {"transition": "none|fade|zoom|slide-left|slide-up|flash|blur", "motion": "none|ken-in|ken-out|pan-left|pan-right|shake", "textAnim": "none|fade-up|pop|slide-in|glitch|pulse", "preset": "cinema|capcut|glitch|vlog", "all": true, "sceneIndex": 1},',
    '    "frame": {"query": "2-3 English words", "type": "photo|video", "all": false, "sceneIndex": 1},',
    '    "studio": {"format": "9:16|16:9", "sky": "day|sunset|night", "addScene": false, "deleteScene": false, "splitScene": false, "duplicateScene": false, "goToScene": 1, "play": false, "view": "editor", "export": "mp4|zip|srt"}',
    '  }',
    '}',
    'Only include keys inside "actions" that are actually requested. Never copy a user question into overlayText.'
  ].join('\n');
}

/**
 * POST /api/ai
 * Kazakh/Russian AI Producer & Cinema Editor Copilot (gpt-6-luna -> gpt-4o-mini fallback)
 */
exports.apiAi = onRequest(
  {
    region: 'us-central1',
    cors: true,
    timeoutSeconds: 60,
    memory: '256MiB'
  },
  async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }
    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'method_not_allowed' });
      return;
    }

    const apiKey = getOpenAiKey(req);
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        error: 'missing_openai_key',
        message: 'OPENAI_API_KEY is not configured on the server.'
      });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const prompt = String(body.prompt || '').trim();
    if (!prompt) {
      res.status(400).json({ ok: false, error: 'empty_prompt' });
      return;
    }

    const context = String(body.context || 'main');
    const requestedModel = String(body.model || DEFAULT_MODEL).trim();
    const project = body.project || {};
    const channelProfile = body.channelProfile || null;
    const editorState = body.editorState || null;

    const compactScenes = Array.isArray(project.scenes)
      ? project.scenes.slice(0, 16).map((s, i) => ({
          idx: i + 1,
          stage: s.stage || '',
          dur: s.dur || 4,
          overlayText: s.overlayText || '',
          text: String(s.text || '').slice(0, 160)
        }))
      : [];

    const userMessage = [
      `Көрініс: ${context}`,
      `Канал: ${JSON.stringify(channelProfile || 'тіркелмеген')}`,
      `Редактор күйі: ${JSON.stringify(editorState || {})}`,
      `Жоба: ${JSON.stringify({
        title: project.title || '',
        format: project.format || '9:16',
        audioMood: project.audioMood || 'Кино',
        scenes: compactScenes
      })}`,
      `Сұраныс: ${prompt}`
    ].join('\n');

    try {
      const result = await callOpenAIJson({
        apiKey,
        model: requestedModel,
        temperature: context === 'editor' ? 0.35 : 0.65,
        maxTokens: 1000,
        messages: [
          { role: 'system', content: buildAiSystemPrompt() },
          { role: 'user', content: userMessage }
        ]
      });

      res.status(200).json({
        ok: true,
        model: result.model,
        data: result.data
      });
    } catch (err) {
      logger.error('apiAi failed:', err);
      const isQuota = err.code === 'insufficient_quota' || err.code === 'credit_balance_exhausted';
      res.status(isQuota ? 402 : err.status || 502).json({
        ok: false,
        error: isQuota ? 'insufficient_quota' : err.code || 'ai_request_failed',
        message: err.message
      });
    }
  }
);

function pruneMediaCache() {
  if (mediaCache.size <= MAX_MEDIA_CACHE_ENTRIES) return;
  const now = Date.now();
  for (const [key, entry] of mediaCache.entries()) {
    if (now - entry.ts >= MEDIA_CACHE_TTL_MS) {
      mediaCache.delete(key);
    }
  }
  while (mediaCache.size > MAX_MEDIA_CACHE_ENTRIES) {
    const oldestKey = mediaCache.keys().next().value;
    mediaCache.delete(oldestKey);
  }
}

/**
 * GET /api/media
 * - ?proxy=<url>: CORS-safe binary media proxy for HD MP4 export
 * - ?q=<query>&type=photo|video&per_page=12: Pixabay search proxy with 24h cache
 */
exports.apiMedia = onRequest(
  {
    region: 'us-central1',
    cors: true,
    timeoutSeconds: 30,
    memory: '256MiB'
  },
  async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }
    if (req.method !== 'GET') {
      res.status(405).json({ ok: false, error: 'method_not_allowed' });
      return;
    }

    // Mode 1: CORS-safe binary proxy for canvas/MP4 export
    const proxyTarget = typeof req.query.proxy === 'string' ? req.query.proxy.trim() : '';
    if (proxyTarget) {
      if (!isAllowedProxyUrl(proxyTarget)) {
        res.status(400).json({ ok: false, error: 'disallowed_proxy_host' });
        return;
      }
      try {
        const upstream = await fetch(proxyTarget);
        if (!upstream.ok) {
          res.status(upstream.status).json({ ok: false, error: 'proxy_upstream_failed' });
          return;
        }
        const contentType = upstream.headers.get('content-type') || 'application/octet-stream';
        const arrayBuf = await upstream.arrayBuffer();
        res.set('Content-Type', contentType);
        res.set('Cache-Control', 'public, max-age=86400');
        res.set('Access-Control-Allow-Origin', '*');
        res.status(200).send(Buffer.from(arrayBuf));
      } catch (err) {
        logger.error('Media proxy error:', err);
        res.status(502).json({ ok: false, error: 'proxy_fetch_error' });
      }
      return;
    }

    // Mode 2: Pixabay search with 24h in-memory cache
    const pixabayKey = (process.env.PIXABAY_API_KEY || '').trim();
    if (!pixabayKey) {
      res.status(503).json({
        ok: false,
        error: 'missing_pixabay_key',
        message: 'PIXABAY_API_KEY is not configured on the server.'
      });
      return;
    }

    const q = String(req.query.q || 'cinema').trim().slice(0, 100) || 'cinema';
    const type = String(req.query.type || 'photo').toLowerCase() === 'video' ? 'video' : 'photo';
    const perPage = Math.min(30, Math.max(3, parseInt(String(req.query.per_page || '12'), 10) || 12));

    const cacheKey = `${type}:${q.toLowerCase()}:${perPage}`;
    const cached = mediaCache.get(cacheKey);
    if (cached && Date.now() - cached.ts < MEDIA_CACHE_TTL_MS) {
      res.set('Cache-Control', 'public, max-age=3600');
      res.status(200).json({ ok: true, cached: true, hits: cached.hits });
      return;
    }

    const endpoint = type === 'video' ? 'https://pixabay.com/api/videos/' : 'https://pixabay.com/api/';
    const params = new URLSearchParams({
      key: pixabayKey,
      q,
      per_page: String(perPage),
      safesearch: 'true'
    });
    if (type === 'photo') {
      params.set('image_type', 'photo');
    }

    try {
      const upstream = await fetch(`${endpoint}?${params.toString()}`);
      if (!upstream.ok) {
        res.status(upstream.status).json({ ok: false, error: `pixabay_http_${upstream.status}` });
        return;
      }
      const data = await upstream.json();
      const rawHits = Array.isArray(data.hits) ? data.hits : [];

      const hits =
        type === 'video'
          ? rawHits
              .map((h) => {
                const v = h.videos || {};
                const chosen = v.medium || v.small || v.large || v.tiny || {};
                const videoUrl = chosen.url || '';
                const thumb = chosen.thumbnail || h.userImageURL || '';
                const firstTag = String(h.tags || '')
                  .split(',')[0]
                  .trim();
                return {
                  id: h.id,
                  type: 'video',
                  videoUrl,
                  src: thumb,
                  thumb,
                  duration: h.duration || 0,
                  tag: firstTag || 'Pixabay',
                  user: h.user || 'Pixabay',
                  pageURL: h.pageURL || ''
                };
              })
              .filter((item) => Boolean(item.videoUrl))
          : rawHits
              .map((h) => {
                const firstTag = String(h.tags || '')
                  .split(',')[0]
                  .trim();
                return {
                  id: h.id,
                  type: 'photo',
                  src: h.largeImageURL || h.webformatURL || '',
                  thumb: h.webformatURL || h.previewURL || '',
                  tag: firstTag || 'Pixabay',
                  user: h.user || 'Pixabay',
                  pageURL: h.pageURL || ''
                };
              })
              .filter((item) => Boolean(item.src));

      mediaCache.set(cacheKey, { ts: Date.now(), hits });
      pruneMediaCache();

      res.set('Cache-Control', 'public, max-age=3600');
      res.status(200).json({ ok: true, cached: false, hits });
    } catch (err) {
      logger.error('Pixabay fetch error:', err);
      res.status(502).json({ ok: false, error: 'pixabay_fetch_failed' });
    }
  }
);

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
}

function normalizeYouTubeUrl(rawInput) {
  const clean = String(rawInput || '').trim();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) return clean;
  if (/^UC[\w-]{20,}$/.test(clean)) return `https://www.youtube.com/channel/${clean}`;
  const handle = clean.startsWith('@') ? clean : '@' + clean.replace(/^\/+/, '');
  return `https://www.youtube.com/${handle}`;
}

async function fetchYouTubeChannelMeta(rawInput) {
  const pageUrl = normalizeYouTubeUrl(rawInput);
  if (!pageUrl) return null;

  let channelId = '';
  let channelName = '';
  let avatar = '';
  let description = '';
  const recentTitles = [];

  const directIdMatch = pageUrl.match(/\/channel\/(UC[\w-]{20,})/);
  if (directIdMatch) {
    channelId = directIdMatch[1];
  }

  try {
    const resp = await fetch(pageUrl, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept-Language': 'kk,ru;q=0.9,en;q=0.8'
      }
    });
    if (resp.ok) {
      const html = await resp.text();
      if (!channelId) {
        const idMatch =
          html.match(/"channelId":"(UC[\w-]{20,})"/) ||
          html.match(/"externalId":"(UC[\w-]{20,})"/) ||
          html.match(/channel_id=(UC[\w-]{20,})/);
        if (idMatch) channelId = idMatch[1];
      }
      const titleMatch = html.match(/<meta property="og:title" content="([^"]+)"/i);
      if (titleMatch) channelName = decodeXmlEntities(titleMatch[1]);

      const imgMatch = html.match(/<meta property="og:image" content="([^"]+)"/i);
      if (imgMatch) avatar = decodeXmlEntities(imgMatch[1]);

      const descMatch = html.match(/<meta property="og:description" content="([^"]*)"/i);
      if (descMatch) description = decodeXmlEntities(descMatch[1]);
    }
  } catch (err) {
    logger.warn('YouTube page fetch failed:', err.message);
  }

  if (channelId) {
    try {
      const rssResp = await fetch(`https://www.youtube.com/feeds/videos.xml?channel_id=${encodeURIComponent(channelId)}`);
      if (rssResp.ok) {
        const xml = await rssResp.text();
        if (!channelName) {
          const authorMatch = xml.match(/<author>\s*<name>([^<]+)<\/name>/i);
          if (authorMatch) channelName = decodeXmlEntities(authorMatch[1]);
        }
        const entryRegex = /<entry>[\s\S]*?<title>([^<]+)<\/title>[\s\S]*?<\/entry>/gi;
        let m;
        while ((m = entryRegex.exec(xml)) !== null && recentTitles.length < 10) {
          recentTitles.push(decodeXmlEntities(m[1]));
        }
      }
    } catch (err) {
      logger.warn('YouTube RSS fetch failed:', err.message);
    }
  }

  return { channelId, channelName, avatar, description, recentTitles };
}

function buildHeuristicChannel(rawInput, platform, styleHint, ytMeta) {
  const clean = String(rawInput || '').trim();
  const handle = clean.startsWith('@') || clean.startsWith('http') ? clean : '@' + clean;
  const combined = `${clean} ${styleHint || ''} ${ytMeta?.channelName || ''} ${ytMeta?.description || ''} ${(ytMeta?.recentTitles || []).join(' ')}`.toLowerCase();

  let niche = 'Шығармашылық және контент';
  let audioMood = 'Кино';
  if (/ғылым|науч|факт|brain|science|физик|космос/.test(combined)) {
    niche = 'Ғылым және научпоп';
    audioMood = 'Кино';
  } else if (/авто|car|эдит|bmw|мерс|дрифт/.test(combined)) {
    niche = 'Автокөлік және эдит';
    audioMood = 'Фонк';
  } else if (/it|код|dev|tech|rog|asus|гейм|game/.test(combined)) {
    niche = 'IT және бағдарламалау';
    audioMood = 'Динамика';
  } else if (/бизнес|маркет|қаржы|money/.test(combined)) {
    niche = 'Бизнес, қаржы және маркетинг';
    audioMood = 'Динамика';
  } else if (/тағам|аспаз|cook|food/.test(combined)) {
    niche = 'Тағам және аспаздық';
    audioMood = 'Лоу-фай';
  }

  const format = platform === 'YouTube' ? '16:9' : '9:16';
  const channelName = ytMeta?.channelName || handle.replace(/^https?:\/\/(www\.)?youtube\.com\//i, '').replace(/^@/, '');

  return {
    channelName,
    handle,
    channelId: ytMeta?.channelId || '',
    avatar: ytMeta?.avatar || '',
    platform: platform || 'YouTube Shorts',
    niche,
    style: styleHint || `${niche} бағытындағы динамикалық контент`,
    format,
    audioMood,
    summary: ytMeta?.recentTitles?.length
      ? `${channelName} арнасының соңғы ${ytMeta.recentTitles.length} видеосы талданды.`
      : `${channelName} арнасының бағыты анықталды.`,
    recentTitles: ytMeta?.recentTitles || [],
    customIdeas: [
      `${channelName}: көрермендерді бірден баурайтын 30 секундтық тренд шолу`,
      `${niche} тақырыбындағы ең көп қойылатын 3 сұраққа нақты жауап`,
      `Кадр сыртындағы құпия: ${niche} бағытындағы үздік лайфхак`
    ]
  };
}

/**
 * POST /api/analyze-channel
 * YouTube channel page + RSS feed analyzer with optional OpenAI Kazakh insights
 */
exports.apiAnalyzeChannel = onRequest(
  {
    region: 'us-central1',
    cors: true,
    timeoutSeconds: 45,
    memory: '256MiB'
  },
  async (req, res) => {
    if (req.method === 'OPTIONS') {
      res.status(204).send('');
      return;
    }
    if (req.method !== 'POST') {
      res.status(405).json({ ok: false, error: 'method_not_allowed' });
      return;
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const input = String(body.input || '').trim();
    if (!input) {
      res.status(400).json({ ok: false, error: 'empty_input' });
      return;
    }

    const platform = String(body.platform || 'YouTube Shorts');
    const styleHint = String(body.styleHint || '').trim();
    const requestedModel = String(body.model || DEFAULT_MODEL).trim();

    const ytMeta = await fetchYouTubeChannelMeta(input);
    const baseChannel = buildHeuristicChannel(input, platform, styleHint, ytMeta);

    const apiKey = getOpenAiKey(req);
    if (!apiKey) {
      res.status(200).json({ ok: true, channel: baseChannel });
      return;
    }

    try {
      const result = await callOpenAIJson({
        apiKey,
        model: requestedModel,
        temperature: 0.45,
        maxTokens: 650,
        messages: [
          {
            role: 'system',
            content:
              'You analyze YouTube channels for AirReel Studio in natural Kazakh. Return ONLY valid JSON: {"niche":"short Kazakh niche","style":"1 sentence Kazakh style","format":"9:16"|"16:9","audioMood":"Кино"|"Фонк"|"Лоу-фай"|"Динамика","summary":"1-2 Kazakh sentences","customIdeas":["idea 1","idea 2","idea 3"]}.'
          },
          {
            role: 'user',
            content: JSON.stringify({
              input,
              platform,
              styleHint,
              channelName: ytMeta?.channelName || baseChannel.channelName,
              description: (ytMeta?.description || '').slice(0, 400),
              recentTitles: (ytMeta?.recentTitles || []).slice(0, 10)
            })
          }
        ]
      });

      const ai = result.data || {};
      const merged = {
        ...baseChannel,
        niche: ai.niche || baseChannel.niche,
        style: ai.style || baseChannel.style,
        format: ai.format === '16:9' || ai.format === '9:16' ? ai.format : baseChannel.format,
        audioMood: ['Кино', 'Фонк', 'Лоу-фай', 'Динамика'].includes(ai.audioMood) ? ai.audioMood : baseChannel.audioMood,
        summary: ai.summary || baseChannel.summary,
        customIdeas: Array.isArray(ai.customIdeas) && ai.customIdeas.length ? ai.customIdeas.slice(0, 3) : baseChannel.customIdeas
      };

      res.status(200).json({ ok: true, model: result.model, channel: merged });
    } catch (err) {
      logger.warn('Channel AI enrichment failed, returning heuristic result:', err.message);
      res.status(200).json({ ok: true, channel: baseChannel });
    }
  }
);
