'use strict';

const ALLOWED_PROXY_HOSTS = [
  'pixabay.com',
  'cdn.pixabay.com',
  'i.vimeocdn.com',
  'player.vimeo.com',
  'vimeo.com'
];

const ALLOWED_YOUTUBE_HOSTS = [
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'youtu.be'
];

const MAX_PROXY_BYTES = 25 * 1024 * 1024;

function isWithinProxySizeLimit(byteLength, maxBytes = MAX_PROXY_BYTES) {
  if (byteLength === null || byteLength === undefined || byteLength === '') return true;
  const n = Number(byteLength);
  return Number.isFinite(n) && n >= 0 && n <= maxBytes;
}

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

function normalizeYouTubeUrl(rawInput) {
  const clean = String(rawInput || '').trim();
  if (!clean) return null;
  if (/^https?:\/\//i.test(clean)) {
    try {
      const parsed = new URL(clean);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
      const host = parsed.hostname.toLowerCase();
      const isAllowed = ALLOWED_YOUTUBE_HOSTS.some(
        (allowed) => host === allowed || host.endsWith('.youtube.com')
      );
      if (!isAllowed) return null;
      return parsed.toString();
    } catch {
      return null;
    }
  }
  if (/^UC[\w-]{20,}$/.test(clean)) return `https://www.youtube.com/channel/${clean}`;
  const handle = clean.startsWith('@') ? clean : '@' + clean.replace(/^\/+/, '');
  return `https://www.youtube.com/${handle}`;
}

function decodeXmlEntities(str) {
  return String(str || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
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

function parsePerPage(rawPerPage) {
  const parsed = parseInt(String(rawPerPage ?? '12'), 10);
  if (!Number.isFinite(parsed)) return 12;
  return Math.min(30, Math.max(3, parsed));
}

function validateAiPrompt(rawPrompt, maxLen = 4000) {
  if (rawPrompt !== undefined && typeof rawPrompt !== 'string') {
    return { ok: false, error: 'invalid_prompt' };
  }
  const trimmed = String(rawPrompt || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'empty_prompt' };
  }
  if (trimmed.length > maxLen) {
    return { ok: false, error: 'prompt_too_long' };
  }
  return { ok: true, value: trimmed };
}

function validateChannelInput(rawInput, maxLen = 500) {
  if (rawInput !== undefined && typeof rawInput !== 'string') {
    return { ok: false, error: 'invalid_input' };
  }
  const trimmed = String(rawInput || '').trim();
  if (!trimmed) {
    return { ok: false, error: 'empty_input' };
  }
  if (trimmed.length > maxLen) {
    return { ok: false, error: 'input_too_long' };
  }
  if (/^https?:\/\//i.test(trimmed) && !normalizeYouTubeUrl(trimmed)) {
    return { ok: false, error: 'invalid_youtube_url' };
  }
  return { ok: true, value: trimmed };
}

function pruneMediaCache(cacheMap, maxEntries, ttlMs, nowMs = Date.now()) {
  if (!cacheMap || cacheMap.size <= maxEntries) return;
  for (const [key, entry] of cacheMap.entries()) {
    if (nowMs - entry.ts >= ttlMs) {
      cacheMap.delete(key);
    }
  }
  while (cacheMap.size > maxEntries) {
    const oldestKey = cacheMap.keys().next().value;
    cacheMap.delete(oldestKey);
  }
}

module.exports = {
  ALLOWED_PROXY_HOSTS,
  ALLOWED_YOUTUBE_HOSTS,
  MAX_PROXY_BYTES,
  isAllowedProxyUrl,
  isWithinProxySizeLimit,
  normalizeYouTubeUrl,
  decodeXmlEntities,
  buildHeuristicChannel,
  parsePerPage,
  validateAiPrompt,
  validateChannelInput,
  pruneMediaCache
};
