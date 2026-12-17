'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isAllowedProxyUrl,
  normalizeYouTubeUrl,
  decodeXmlEntities,
  buildHeuristicChannel,
  parsePerPage,
  validateAiPrompt,
  validateChannelInput,
  pruneMediaCache,
  MAX_PROXY_BYTES,
  isWithinProxySizeLimit
} = require('../lib/helpers');

test('isAllowedProxyUrl allows Pixabay & Vimeo CDN URLs and rejects SSRF/disallowed hosts', () => {
  assert.equal(isAllowedProxyUrl('https://cdn.pixabay.com/photo/2024/01/01/test.jpg'), true);
  assert.equal(isAllowedProxyUrl('https://player.vimeo.com/external/123.mp4'), true);
  assert.equal(isAllowedProxyUrl('https://evil.com/payload.jpg'), false);
  assert.equal(isAllowedProxyUrl('http://169.254.169.254/latest/meta-data/'), false);
  assert.equal(isAllowedProxyUrl('file:///etc/passwd'), false);
  assert.equal(isAllowedProxyUrl('javascript:alert(1)'), false);
  assert.equal(isAllowedProxyUrl('not-a-url'), false);
  assert.equal(isAllowedProxyUrl(''), false);
});

test('normalizeYouTubeUrl handles @handle, bare handle, UC ID, valid YT URL, and blocks SSRF URLs', () => {
  assert.equal(normalizeYouTubeUrl('@airreel'), 'https://www.youtube.com/@airreel');
  assert.equal(normalizeYouTubeUrl('airreel'), 'https://www.youtube.com/@airreel');
  assert.equal(
    normalizeYouTubeUrl('UC1234567890123456789012'),
    'https://www.youtube.com/channel/UC1234567890123456789012'
  );
  assert.equal(
    normalizeYouTubeUrl('https://www.youtube.com/@mkbhd'),
    'https://www.youtube.com/@mkbhd'
  );
  assert.equal(normalizeYouTubeUrl('https://youtu.be/dQw4w9WgXcQ'), 'https://youtu.be/dQw4w9WgXcQ');
  assert.equal(normalizeYouTubeUrl('https://evil.com/@test'), null);
  assert.equal(normalizeYouTubeUrl('http://169.254.169.254/latest/meta-data/'), null);
  assert.equal(normalizeYouTubeUrl('   '), null);
});

test('validateAiPrompt validates normal, empty, non-string, and max-length prompts', () => {
  assert.deepEqual(validateAiPrompt('  Астана туралы ролик  '), {
    ok: true,
    value: 'Астана туралы ролик'
  });
  assert.deepEqual(validateAiPrompt(''), { ok: false, error: 'empty_prompt' });
  assert.deepEqual(validateAiPrompt('   '), { ok: false, error: 'empty_prompt' });
  assert.deepEqual(validateAiPrompt(undefined), { ok: false, error: 'empty_prompt' });
  assert.deepEqual(validateAiPrompt({ text: 'hack' }), { ok: false, error: 'invalid_prompt' });
  assert.deepEqual(validateAiPrompt(12345), { ok: false, error: 'invalid_prompt' });
  assert.deepEqual(validateAiPrompt('a'.repeat(4000)), { ok: true, value: 'a'.repeat(4000) });
  assert.deepEqual(validateAiPrompt('a'.repeat(4001)), { ok: false, error: 'prompt_too_long' });
});

test('validateChannelInput rejects empty, non-string, oversized, and non-YouTube URLs', () => {
  assert.deepEqual(validateChannelInput('@kazakh_tech'), { ok: true, value: '@kazakh_tech' });
  assert.deepEqual(validateChannelInput('https://www.youtube.com/@kazakh_tech'), {
    ok: true,
    value: 'https://www.youtube.com/@kazakh_tech'
  });
  assert.deepEqual(validateChannelInput('https://evil.com/admin'), {
    ok: false,
    error: 'invalid_youtube_url'
  });
  assert.deepEqual(validateChannelInput(''), { ok: false, error: 'empty_input' });
  assert.deepEqual(validateChannelInput(['@test']), { ok: false, error: 'invalid_input' });
  assert.deepEqual(validateChannelInput('a'.repeat(501)), { ok: false, error: 'input_too_long' });
});

test('parsePerPage clamps values to [3, 30] and defaults to 12', () => {
  assert.equal(parsePerPage('20'), 20);
  assert.equal(parsePerPage('-5'), 3);
  assert.equal(parsePerPage('0'), 3);
  assert.equal(parsePerPage('999'), 30);
  assert.equal(parsePerPage('abc'), 12);
  assert.equal(parsePerPage(undefined), 12);
});

test('decodeXmlEntities decodes standard XML entities', () => {
  assert.equal(
    decodeXmlEntities('Tom &amp; Jerry &lt;3&gt; &quot;Hi&quot; &#39;ok&#39;'),
    'Tom & Jerry <3> "Hi" \'ok\''
  );
  assert.equal(decodeXmlEntities(null), '');
});

test('buildHeuristicChannel detects niche, audioMood, and format', () => {
  const auto = buildHeuristicChannel('@bmw_drift', 'YouTube Shorts', '', null);
  assert.equal(auto.niche, 'Автокөлік және эдит');
  assert.equal(auto.audioMood, 'Фонк');
  assert.equal(auto.format, '9:16');

  const ytLong = buildHeuristicChannel('@science_kz', 'YouTube', '', {
    channelName: 'Ғылым KZ',
    recentTitles: ['Ғарыш құпиялары']
  });
  assert.equal(ytLong.niche, 'Ғылым және научпоп');
  assert.equal(ytLong.format, '16:9');
  assert.equal(ytLong.customIdeas.length, 3);
});

test('pruneMediaCache evicts expired and oldest entries beyond maxEntries', () => {
  const map = new Map([
    ['expired', { ts: 1000, hits: [] }],
    ['oldest', { ts: 9500, hits: [] }],
    ['middle', { ts: 9700, hits: [] }],
    ['newest', { ts: 9900, hits: [] }]
  ]);
  pruneMediaCache(map, 2, 1000, 10000);
  assert.equal(map.has('expired'), false);
  assert.equal(map.has('oldest'), false);
  assert.equal(map.has('middle'), true);
  assert.equal(map.has('newest'), true);
});

test('isWithinProxySizeLimit enforces 25MB limit and allows missing header', () => {
  assert.equal(isWithinProxySizeLimit(null), true);
  assert.equal(isWithinProxySizeLimit(undefined), true);
  assert.equal(isWithinProxySizeLimit(''), true);
  assert.equal(isWithinProxySizeLimit(1024), true);
  assert.equal(isWithinProxySizeLimit(MAX_PROXY_BYTES), true);
  assert.equal(isWithinProxySizeLimit(MAX_PROXY_BYTES + 1), false);
  assert.equal(isWithinProxySizeLimit(-1), false);
});

test('functions/index.js exports only the 3 Cloud Functions', () => {
  const fnExports = require('../index.js');
  assert.deepEqual(Object.keys(fnExports).sort(), ['apiAi', 'apiAnalyzeChannel', 'apiMedia']);
});
