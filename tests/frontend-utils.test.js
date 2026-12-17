'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const ROOT = path.resolve(__dirname, '..');
const INDEX_HTML_PATH = path.join(ROOT, 'public', 'index.html');
const SW_PATH = path.join(ROOT, 'public', 'sw.js');

const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
const scripts = [...html.matchAll(/<script(?:\s+[^>]*)?>([\s\S]*?)<\/script>/gi)];
const mainScript = scripts[0]?.[1] || '';

function extractFunctionSource(code, fnName) {
  const sigRegex = new RegExp(`(?:async\\s+)?function\\s+${fnName}\\s*\\(`);
  const match = sigRegex.exec(code);
  if (!match) {
    throw new Error(`Function ${fnName} not found in public/index.html`);
  }
  const start = match.index;
  const parenStart = code.indexOf('(', start);
  let pDepth = 0;
  let afterParams = parenStart;
  for (let i = parenStart; i < code.length; i++) {
    if (code[i] === '(') pDepth++;
    else if (code[i] === ')') {
      pDepth--;
      if (pDepth === 0) {
        afterParams = i + 1;
        break;
      }
    }
  }
  const braceStart = code.indexOf('{', afterParams);
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inRegex = false;
  let inCharClass = false;
  let templateDepth = 0;
  const exprBraces = [];
  let escaped = false;
  let lastNonWs = '';

  for (let i = braceStart; i < code.length; i++) {
    const ch = code[i];
    if (escaped) {
      escaped = false;
      continue;
    }
    if (ch === '\\') {
      escaped = true;
      continue;
    }
    if (inRegex) {
      if (ch === '[') inCharClass = true;
      else if (ch === ']') inCharClass = false;
      else if (ch === '/' && !inCharClass) {
        inRegex = false;
        lastNonWs = '/';
      }
      continue;
    }
    if (inSingle) {
      if (ch === "'") { inSingle = false; lastNonWs = "'"; }
      continue;
    }
    if (inDouble) {
      if (ch === '"') { inDouble = false; lastNonWs = '"'; }
      continue;
    }
    if (templateDepth > 0 && exprBraces[templateDepth - 1] === 0) {
      if (ch === '`') {
        templateDepth--;
        exprBraces.pop();
        lastNonWs = '`';
      } else if (ch === '$' && code[i + 1] === '{') {
        exprBraces[templateDepth - 1] = 1;
        lastNonWs = '{';
        i++;
      }
      continue;
    }
    if (ch === '/' && code[i + 1] !== '/' && code[i + 1] !== '*' && '(,=:[!&|?{};\n'.includes(lastNonWs)) {
      inRegex = true;
      continue;
    }
    if (ch === "'") {
      inSingle = true;
      continue;
    }
    if (ch === '"') {
      inDouble = true;
      continue;
    }
    if (ch === '`') {
      templateDepth++;
      exprBraces.push(0);
      continue;
    }
    if (ch === '{') {
      if (templateDepth > 0) exprBraces[templateDepth - 1]++;
      else depth++;
    } else if (ch === '}') {
      if (templateDepth > 0 && exprBraces[templateDepth - 1] > 0) {
        exprBraces[templateDepth - 1]--;
      } else {
        depth--;
        if (depth === 0) {
          return code.slice(start, i + 1);
        }
      }
    }
    if (!/\s/.test(ch)) lastNonWs = ch;
  }
  throw new Error(`Could not find closing brace for ${fnName}`);
}

function createHarness() {
  const fnNames = [
    'ensureProjectId',
    'sanitizeProjectForStorage',
    'escapeHtml',
    'totalDur',
    'fmtSec',
    'fmtSrt',
    'fmtTimecode',
    'syncElapsed',
    'dataUrlBytes',
    'makeSrt',
    'validateAuthInput',
    'validateImportedProject',
    'stripTopicFillers',
    'extractCleanTopic',
    'extractTargetTotalDuration',
    'fitScenesToTargetDuration',
    'isNewTopicCommand',
    'buildSmartLocalProject'
  ];
  const combined = fnNames.map((n) => extractFunctionSource(mainScript, n)).join('\n\n');

  const ctx = {
    project: {
      id: 'proj_test',
      title: 'Test Project',
      format: '9:16',
      audioMood: 'Кино',
      scenes: [
        { stage: 'Ілмек', dur: 4, text: 'Бірінші сөйлем' },
        { stage: 'Негіз', dur: 6, text: 'Екінші сөйлем' }
      ]
    },
    lutIdx: 0,
    bgBrightness: 100,
    bgContrast: 100,
    bgSaturation: 100,
    vignette: 0,
    filmGrain: 0,
    letterbox: false,
    subStyle: 'classic',
    audioVolume: 75,
    audioFade: true,
    showSubtitles: true,
    channelProfile: null,
    mapVisualQueryLocal: () => 'mountain nature',
    playback: { elapsed: 0 },
    updateScrubberCalls: 0,
    updateScrubber() {
      ctx.updateScrubberCalls++;
    },
    atob: (b64) => Buffer.from(b64, 'base64').toString('binary'),
    Date,
    Math,
    Number,
    String,
    Boolean,
    Array,
    Uint8Array
  };

  vm.createContext(ctx);
  vm.runInContext(combined, ctx);
  return ctx;
}

test('public/index.html main script compiles cleanly and has zero duplicate HTML IDs', () => {
  assert.doesNotThrow(() => new vm.Script(mainScript));
  const htmlNoScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '');
  const ids = [...htmlNoScripts.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  const counts = {};
  for (const id of ids) counts[id] = (counts[id] || 0) + 1;
  const duplicates = Object.entries(counts).filter(([, c]) => c > 1);
  assert.deepEqual(duplicates, []);
});

test('showToast escapes HTML to prevent XSS', () => {
  const showToastSrc = extractFunctionSource(mainScript, 'showToast');
  assert.match(showToastSrc, /escapeHtml\(msg\)/);
});

test('escapeHtml neutralizes HTML/XSS payloads', () => {
  const h = createHarness();
  assert.equal(
    h.escapeHtml('<img src=x onerror="alert(1)">'),
    '&lt;img src=x onerror=&quot;alert(1)&quot;&gt;'
  );
  assert.equal(h.escapeHtml(null), '');
});

test('fmtSrt and fmtTimecode handle valid, negative, and NaN/Infinity inputs', () => {
  const h = createHarness();
  assert.equal(h.fmtSrt(0), '00:00:00,000');
  assert.equal(h.fmtSrt(65.5), '00:01:05,500');
  assert.equal(h.fmtSrt(-10), '00:00:00,000');
  assert.equal(h.fmtSrt(NaN), '00:00:00,000');
  assert.equal(h.fmtSrt(Infinity), '00:00:00,000');

  assert.equal(h.fmtTimecode(0), '00:00.00');
  assert.equal(h.fmtTimecode(65.5), '01:05.50');
  assert.equal(h.fmtTimecode(-5), '00:00.00');
  assert.equal(h.fmtTimecode(undefined), '00:00.00');
});

test('totalDur, makeSrt, and syncElapsed handle normal, empty, and out-of-bounds data', () => {
  const h = createHarness();
  assert.equal(h.totalDur(), 10);
  const srt = h.makeSrt();
  assert.match(srt, /00:00:00,000 --> 00:00:04,000/);
  assert.match(srt, /00:00:04,000 --> 00:00:10,000/);

  h.syncElapsed(99);
  assert.equal(h.playback.elapsed, 10);
  h.syncElapsed(-3);
  assert.equal(h.playback.elapsed, 0);

  h.project.scenes = [];
  assert.equal(h.totalDur(), 1);
  assert.equal(h.makeSrt(), '');

  h.project.scenes = [{ stage: 'Bad', dur: -5, text: 'Test' }, { stage: 'NaN', dur: 'abc', text: '' }];
  assert.equal(h.totalDur(), 10);
});

test('dataUrlBytes decodes valid data URLs and returns null for non-data or malformed inputs', () => {
  const h = createHarness();
  const bytes = h.dataUrlBytes('data:text/plain;base64,SGVsbG8=');
  assert.equal(Buffer.from(bytes).toString('utf8'), 'Hello');
  assert.equal(h.dataUrlBytes('https://example.com/a,b.jpg'), null);
  assert.equal(h.dataUrlBytes(null), null);
  assert.equal(h.dataUrlBytes('data:text/plain;base64'), null);
});

test('validateAuthInput enforces required fields, email format, password rules, and confirm match', () => {
  const h = createHarness();
  assert.equal(
    h.validateAuthInput({ mode: 'login', email: 'user@example.com', password: 'secret1' }),
    ''
  );
  assert.notEqual(h.validateAuthInput({ mode: 'login', email: '', password: 'secret1' }), '');
  assert.notEqual(h.validateAuthInput({ mode: 'login', email: 'bad-email', password: 'secret1' }), '');
  assert.notEqual(h.validateAuthInput({ mode: 'login', email: 'user@example.com', password: '123' }), '');
  assert.notEqual(h.validateAuthInput({ mode: 'login', email: 'user@example.com', password: '      ' }), '');
  assert.notEqual(
    h.validateAuthInput({
      mode: 'register',
      name: 'Айдар',
      email: 'user@example.com',
      password: 'password1',
      confirm: 'password2'
    }),
    ''
  );
  assert.equal(
    h.validateAuthInput({
      mode: 'register',
      name: 'Айдар',
      email: 'user@example.com',
      password: 'password1',
      confirm: 'password1'
    }),
    ''
  );
});

test('sanitizeProjectForStorage preserves 0 values and enforces firestore.rules limits', () => {
  const h = createHarness();
  h.bgBrightness = 0;
  h.bgContrast = 0;
  h.vignette = 250;
  h.project.title = 'Т'.repeat(250);
  h.project.scenes = Array.from({ length: 120 }, (_, i) => ({
    stage: `S${i}`,
    dur: -10,
    speed: 99,
    text: 'ok'
  }));

  const snap = h.sanitizeProjectForStorage(h.project);
  assert.equal(snap.bgBrightness, 0);
  assert.equal(snap.bgContrast, 0);
  assert.equal(snap.vignette, 100);
  assert.equal(snap.title.length, 200);
  assert.equal(snap.scenes.length, 100);
  assert.equal(snap.scenes[0].dur, 1);
  assert.equal(snap.scenes[0].speed, 4);
});

test('validateImportedProject rejects invalid JSON structures and caps scenes at 100', () => {
  const h = createHarness();
  assert.equal(h.validateImportedProject(null).ok, false);
  assert.equal(h.validateImportedProject([]).ok, false);
  assert.equal(h.validateImportedProject({ title: 'No scenes', scenes: [] }).ok, false);
  assert.equal(h.validateImportedProject({ scenes: [null, 123, 'bad'] }).ok, false);

  const manyScenes = Array.from({ length: 120 }, (_, i) => ({ stage: `S${i}`, dur: 4 }));
  const res = h.validateImportedProject({ title: 'Valid', scenes: manyScenes });
  assert.equal(res.ok, true);
  assert.equal(res.project.scenes.length, 100);
});

test('public/sw.js has valid syntax, safe offline fallback, and all precached assets exist', () => {
  const swCode = fs.readFileSync(SW_PATH, 'utf8');
  assert.doesNotThrow(() => new vm.Script(swCode));
  assert.match(swCode, /new Response\('Offline'/);

  const match = swCode.match(/PRECACHE_URLS\s*=\s*\[([\s\S]*?)\]/);
  assert.ok(match, 'PRECACHE_URLS should exist in sw.js');
  const urls = [...match[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.ok(urls.length >= 6);
  for (const relUrl of urls) {
    const diskPath = path.join(ROOT, 'public', relUrl.replace(/^\//, ''));
    assert.equal(fs.existsSync(diskPath), true, `Missing precached asset: ${relUrl}`);
  }
});

test('local AI topic detection, topic cleaning, and target duration fitting work accurately', () => {
  const h = createHarness();
  assert.equal(h.isNewTopicCommand('Алматы таулары туралы 30 секундтық Reels'), true);
  assert.equal(h.isNewTopicCommand('Алматы таулары туралы видео'), true);
  assert.equal(h.isNewTopicCommand('1-сахнаны 6 секунд қыл'), false);
  assert.equal(h.isNewTopicCommand('роликті 30 секундтық қыл'), false);
  assert.equal(h.isNewTopicCommand('Алматы таулары кадр ізде'), false);

  assert.equal(h.extractCleanTopic('Алматы таулары туралы 30 секундтық Reels'), 'Алматы таулары');

  const proj = h.buildSmartLocalProject('Алматы таулары туралы 30 секундтық Reels');
  assert.equal(proj.title, 'Алматы таулары');
  assert.equal(proj.format, '9:16');
  const sum = proj.scenes.reduce((a, s) => a + s.dur, 0);
  assert.equal(sum, 30);
  assert.ok(proj.scenes[0].dur <= 4);
});

test('public/index.html has single <main>, Kazakh export cancel, render meta, and clickable ruler', () => {
  const htmlNoScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '');
  const mainTags = htmlNoScripts.match(/<main\b/gi) || [];
  assert.equal(mainTags.length, 1);

  assert.match(htmlNoScripts, /id="btn-render-cancel"[^>]*>Болдырмау<\/button>/);
  assert.doesNotMatch(htmlNoScripts, /Болдырмау \(Отмена\)/);
  assert.match(htmlNoScripts, /id="render-pct"/);
  assert.match(htmlNoScripts, /id="render-eta"/);
  assert.doesNotMatch(html, /\.nle-tl-tracks\s+\.ruler-row\s*\{[^}]*pointer-events\s*:\s*none/);
});

test('public/index.html is free of AI-slop swarm cursors, quick-mod clutter, and decorative emojis', () => {
  assert.doesNotMatch(html, /#swarm-layer|\.swarm-cursor|\.quick-mods-row|\.ai-audit-cta|\.ed-ai-tags|arPulseDot/);
  assert.doesNotMatch(html, /[✦✨⚡🧠💬🎬👾☀️🎨🔍🔗🎙💛🏁✂⚙☁]/u);
});

test('defense-readiness: no gpt-6-luna, fmtSec supports 0.5s, ZIP fetches frames, dark-mode & timeline controls exist', () => {
  const fnIndex = fs.readFileSync(path.join(ROOT, 'functions', 'index.js'), 'utf8');
  assert.doesNotMatch(html, /gpt-6-luna/i);
  assert.doesNotMatch(fnIndex, /gpt-6-luna/i);

  const h = createHarness();
  assert.equal(h.fmtSec(4), '4');
  assert.equal(h.fmtSec(2.5), '2.5');
  assert.equal(h.fmtSec(3.24), '3');

  assert.match(html, /id="nle-tl-canvas"/);
  assert.match(html, /id="script-dur-range"/);
  assert.match(html, /id="wing-target-scene"/);
  assert.match(html, /function createBlankProject\(\)/);
  assert.match(html, /async function exportZip\(\)/);
  assert.match(html, /\.ux-step-btn\.active\s*\{\s*background:\s*var\(--ink\);\s*color:\s*var\(--on-ink\);/);
  assert.match(html, /\.tpl-filter-btn\.active\s*\{[^}]*color:\s*var\(--on-ink\);/);
  assert.match(html, /\.auth-tab\.active\s*\{[^}]*color:\s*var\(--on-ink\);/);
});
