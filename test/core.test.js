'use strict';

const test = require('node:test');
const assert = require('node:assert');

const core = require('../lib/core');
const { DEFAULTS } = require('../lib/config');

const NOW = new Date(2026, 11, 31, 12, 0, 0); // 2026-12-31 12:00 local

function baseCfg(extra) {
  return Object.assign({}, DEFAULTS, {
    art: 'ART',
    show: Object.assign({}, DEFAULTS.show),
    colors: Object.assign({}, DEFAULTS.colors, { preset: '', title: '#39c5bb', art: '', days: '#39c5bb', meta: '#39c5bb' })
  }, extra || {});
}

// ---- dates -----------------------------------------------------------------
test('parseDate accepts the documented shapes and rejects overflow', () => {
  assert.ok(core.parseDate('2024-02-29'), 'leap day is valid');
  assert.strictEqual(core.parseDate('2024-02-29').getDate(), 29);
  assert.strictEqual(core.parseDate('2023-02-29'), null, 'not a leap year');
  assert.strictEqual(core.parseDate('2026-13-01'), null);
  assert.strictEqual(core.parseDate('2026-02-31'), null, 'overflow rolls over → rejected');
  assert.strictEqual(core.parseDate('2026-12-31 10:50').getHours(), 10);
  assert.strictEqual(core.parseDate('2026/12/31').getMonth(), 11);
  assert.strictEqual(core.parseDate('2026-12-31T23:59:59').getSeconds(), 59);
  assert.strictEqual(core.parseDate('2026-12-31 24:00'), null);
  assert.strictEqual(core.parseDate(''), null);
  assert.strictEqual(core.parseDate(null), null);
  assert.strictEqual(core.parseDate(new Date(2026, 0, 1)).getFullYear(), 2026);
});

test('daysSince counts whole days, clamps future dates and survives bad input', () => {
  assert.strictEqual(core.daysSince('2026-12-30', NOW), 1);
  assert.strictEqual(core.daysSince('2026-12-31', NOW), 0);
  assert.strictEqual(core.daysSince('2026-12-31 11:59', NOW), 0, 'under a day counts as 0');
  assert.strictEqual(core.daysSince('2027-01-05', NOW), 0, 'future clamps to 0');
  assert.strictEqual(core.daysSince('', NOW), null);
  assert.strictEqual(core.daysSince('nope', NOW), null);
  // 1999-12-11 → 2026-12-31
  const d = core.daysSince('1999-12-11 10:50', NOW);
  assert.strictEqual(d, Math.floor((NOW.getTime() - new Date(1999, 11, 11, 10, 50).getTime()) / 86400000));
});

// ---- i18n ------------------------------------------------------------------
test('makeT: zh-CN / en defaults, vars and overrides', () => {
  const zh = core.makeT('zh-CN');
  assert.strictEqual(zh('title', { author: 'Bob' }), '欢迎来到Bob的 Blog!');
  assert.strictEqual(zh('titleNoAuthor'), '欢迎来到我的 Blog!');
  assert.strictEqual(zh('daysLabel'), '已运行');
  assert.strictEqual(zh('daysUnit'), '天');
  assert.strictEqual(zh('copyright', { year: 2026, author: 'Bob' }), '©2026 By Bob');

  const en = core.makeT('en');
  assert.strictEqual(en('title', { author: 'Bob' }), 'Welcome to Bob\u2019s blog!');
  assert.strictEqual(en('daysLabel'), 'running for');
  assert.strictEqual(en('daysUnit'), 'days');
  assert.strictEqual(en('copyright', { year: 2026, author: 'Bob' }), '©2026 by Bob');

  const custom = core.makeT('zh-CN', { daysLabel: '已陪伴', copyright: '©{year} 保留所有权利' });
  assert.strictEqual(custom('daysLabel'), '已陪伴');
  assert.strictEqual(custom('copyright', { year: 2026, author: 'x' }), '©2026 保留所有权利');
  assert.strictEqual(custom('unknownKey'), 'unknownKey', 'missing key returns the key');

  // unknown locale falls back to zh-CN
  assert.strictEqual(core.makeT('fr')('daysLabel'), '已运行');
});

// ---- styles ----------------------------------------------------------------
test('colorStyle / badgeStyle / normalizeMethod', () => {
  assert.strictEqual(core.colorStyle('#39c5bb'), 'color:#39c5bb');
  assert.strictEqual(core.colorStyle('color:#39c5bb'), 'color:#39c5bb', 'already a declaration');
  assert.strictEqual(core.colorStyle(''), '');
  assert.strictEqual(core.colorStyle(null), '');
  assert.strictEqual(core.badgeStyle('#10bcc0'), 'color:white;background-color:#10bcc0');
  assert.strictEqual(core.badgeStyle(''), 'color:white;background-color:#10bcc0');
  assert.strictEqual(core.normalizeMethod('WARN'), 'warn');
  assert.strictEqual(core.normalizeMethod('error'), 'error');
  assert.strictEqual(core.normalizeMethod('nope'), 'log');
  assert.strictEqual(core.normalizeMethod(undefined), 'log');
});

// ---- header ----------------------------------------------------------------
test('headerCall builds one %c… format with one CSS argument per segment', () => {
  const t = core.makeT('zh-CN');
  const cfg = baseCfg({ author: 'Nanami Kento', build_date: '2026-12-21' });
  const call = core.headerCall(cfg, t, { now: NOW });
  assert.strictEqual(call.method, 'log');
  assert.strictEqual(call.format.split('%c').length - 1, call.args.length, 'one CSS arg per %c');
  assert.deepStrictEqual(call.segments.map((s) => s.key), ['title', 'art', 'daysLabel', 'days', 'daysUnit', 'copyright']);
  assert.ok(call.segments[0].text.includes('Nanami Kento'));
  assert.ok(call.segments[1].text.startsWith('\n') && call.segments[1].text.endsWith('\n'), 'art sits on its own lines');
  assert.strictEqual(call.segments[2].text, '已运行');
  assert.strictEqual(call.segments[3].text, '10');
  assert.strictEqual(call.segments[4].text, '天');
  assert.ok(call.segments[5].text.includes('2026'));
  assert.strictEqual(call.args[0], 'color:#39c5bb');
  assert.strictEqual(call.args[1], '', 'art is uncoloured by default');
  assert.strictEqual(call.args[5], 'color:#39c5bb');
});

test('headerCall respects show flags, custom title/copyright and ctx.days', () => {
  const t = core.makeT('en');
  const cfg = baseCfg({ author: 'Ada', build_date: '2026-12-01', show: { title: true, art: false, days: true, copyright: false } });
  const call = core.headerCall(cfg, t, { now: NOW, days: 42 });
  assert.deepStrictEqual(call.segments.map((s) => s.key), ['title', 'daysLabel', 'days', 'daysUnit']);
  assert.strictEqual(call.segments[0].text, 'Welcome to Ada\u2019s blog!');
  assert.strictEqual(call.segments[2].text, '42', 'ctx.days wins over build_date');

  const custom = baseCfg({ title: 'Hello {author}!', copyright: '©2022 By {author}', author: 'Bob', show: { title: true, art: false, days: false, copyright: true } });
  const c2 = core.headerCall(custom, t, { now: NOW });
  assert.deepStrictEqual(c2.segments.map((s) => s.text), ['Hello Bob!', '©2022 By Bob']);

  // no author + empty copyright → localized fallbacks
  const bare = baseCfg({ author: '', show: { title: true, art: false, days: false, copyright: true } });
  const c3 = core.headerCall(bare, core.makeT('zh-CN'), { now: NOW, year: 2026 });
  assert.deepStrictEqual(c3.segments.map((s) => s.text), ['欢迎来到我的 Blog!', '©2026']);
});

test('headerCall returns null when every part is hidden or unavailable', () => {
  const cfg = baseCfg({ author: '', build_date: '', show: { title: false, art: false, days: false, copyright: false } });
  assert.strictEqual(core.headerCall(cfg, core.makeT('zh-CN'), { now: NOW }), null);
});

test('an author-less config without build_date still prints title + art', () => {
  const cfg = baseCfg({ author: '', build_date: '', copyright: '', show: { title: true, art: true, days: true, copyright: false } });
  const call = core.headerCall(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.deepStrictEqual(call.segments.map((s) => s.key), ['title', 'art']);
});

// ---- lines -----------------------------------------------------------------
test('lineCall: badge format, text-only format, methods and colours', () => {
  const a = core.lineCall({ badge: 'NCC2-036', text: '监控中', color: '#10bcc0', type: 'warn' }, 0);
  assert.strictEqual(a.method, 'warn');
  assert.strictEqual(a.format, '%c NCC2-036 %c 监控中');
  assert.deepStrictEqual(a.args, ['color:white;background-color:#10bcc0', '']);

  const b = core.lineCall('plain text', 1);
  assert.deepStrictEqual(b, { kind: 'line', index: 1, method: 'log', format: '%cplain text', args: [''] });

  const c = core.lineCall({ text: 'no badge', text_color: '#ff0000' }, 2);
  assert.strictEqual(c.format, '%cno badge');
  assert.deepStrictEqual(c.args, ['color:#ff0000']);

  assert.strictEqual(core.lineCall({ badge: '', text: '' }, 3), null);
  assert.strictEqual(core.lineCall(null, 4), null);

  const d = core.lineCall({ badge: 'X', text: 'y', delay: 250 }, 5);
  assert.strictEqual(d.delay, 250);
  const bad = core.lineCall({ badge: 'X', text: 'y', delay: -5 }, 6);
  assert.strictEqual(bad.delay, 0, 'negative delays clamp to 0');
});

// ---- buildCalls ------------------------------------------------------------
test('buildCalls orders header → lines → footer and assigns offsets', () => {
  const t = core.makeT('zh-CN');
  const cfg = baseCfg({
    author: 'A',
    build_date: '2026-12-30',
    delay_step: 100,
    footer: 'bye',
    lines: [
      { badge: 'ONE', text: 'first' },
      { badge: 'TWO', text: 'second', delay: 50, type: 'error' },
      'third'
    ]
  });
  const calls = core.buildCalls(cfg, t, { now: NOW });
  assert.deepStrictEqual(calls.map((c) => c.kind), ['header', 'line', 'line', 'line', 'footer']);
  assert.deepStrictEqual(calls.map((c) => c.at), [0, 100, 250, 350, 450]);
  assert.deepStrictEqual(calls.map((c) => c.method), ['log', 'log', 'error', 'log', 'log']);
  calls.forEach((c) => assert.strictEqual(c.format.split('%c').length - 1, c.args.length, 'format and args stay in sync: ' + c.format.slice(0, 30)));
});

test('buildCalls with no delay_step emits everything at 0ms', () => {
  const cfg = baseCfg({ author: 'A', build_date: '2026-12-30' });
  const calls = core.buildCalls(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.strictEqual(calls.length, 1 + DEFAULTS.lines.length);
  calls.forEach((c) => assert.strictEqual(c.at, 0));
  // default lines keep the two console.warn ones as warn
  assert.deepStrictEqual(calls.slice(1).map((c) => c.method), ['log', 'log', 'warn', 'log', 'warn']);
});

test('buildCalls drops empty pieces entirely', () => {
  const cfg = baseCfg({ lines: [], footer: '', show: { title: false, art: false, days: false, copyright: false } });
  assert.deepStrictEqual(core.buildCalls(cfg, core.makeT('zh-CN'), { now: NOW }), []);
});

// ---- template variables ----------------------------------------------------
test('{author} / {year} / {days} work in title, copyright, line text, badge and footer', () => {
  const cfg = baseCfg({
    author: 'Bob',
    build_date: '2026-12-21',
    title: 'Hi {author} ({year}) · {days}d',
    copyright: '© {year} {author} · uptime {days}',
    lines: [{ badge: 'DAY {days}', text: 'running {days} days for {author}' }, 'foot {year}'],
    footer: 'bye {year} / {author} / {days}'
  });
  const t = core.makeT('zh-CN');
  const calls = core.buildCalls(cfg, t, { now: NOW });
  const header = calls[0];
  assert.strictEqual(header.segments[0].text, 'Hi Bob (2026) · 10d');
  assert.strictEqual(header.segments[header.segments.length - 1].text, '© 2026 Bob · uptime 10');
  assert.strictEqual(calls[1].format, '%c DAY 10 %c running 10 days for Bob');
  assert.strictEqual(calls[2].format, '%cfoot 2026');
  assert.strictEqual(calls[3].format, '%cbye 2026 / Bob / 10');

  const plain = core.renderPlain(cfg, t, { now: NOW });
  assert.ok(plain.includes('Hi Bob (2026) · 10d'));
  assert.ok(plain.includes('bye 2026 / Bob / 10'));
});

test('unknown placeholders are left untouched (no crash, no empty gap)', () => {
  const cfg = baseCfg({ author: '', build_date: '', title: 'X {nope} Y', show: { title: true, art: false, days: false, copyright: false } });
  const call = core.headerCall(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.strictEqual(call.segments[0].text, 'X {nope} Y');
});

// ---- plain preview ---------------------------------------------------------
test('renderPlain prints title, art, days line and the lines', () => {
  const cfg = baseCfg({
    author: 'Bob',
    build_date: '2026-12-29',
    lines: [{ badge: 'B', text: 't' }, { text: 'only text' }]
  });
  const out = core.renderPlain(cfg, core.makeT('zh-CN'), { now: NOW }).split('\n');
  assert.strictEqual(out[0], '欢迎来到Bob的 Blog!');
  assert.strictEqual(out[1], 'ART');
  assert.ok(out[2].startsWith('已运行 2 天'));
  assert.ok(out[2].includes('©2026 By Bob'));
  assert.strictEqual(out[3], ' B t');
  assert.strictEqual(out[4], 'only text');
});

// ---- routing ---------------------------------------------------------------
test('pathMatches(entry, pathname, root) handles exact paths, globs, regex and a sub-path root', () => {
  assert.ok(core.pathMatches('/', '/', '/'));
  assert.ok(core.pathMatches('/', '/index.html', '/'));
  assert.ok(core.pathMatches('/about/', '/about', '/'));
  assert.ok(core.pathMatches('/about', '/about/', '/'));
  assert.ok(!core.pathMatches('/about/', '/posts/a/', '/'));
  assert.ok(core.pathMatches('/archives/*', '/archives/', '/'));
  assert.ok(core.pathMatches('/archives/*', '/archives/2026/', '/'));
  assert.ok(!core.pathMatches('/archives/*', '/archives2/', '/'));
  assert.ok(core.pathMatches('regex:^/posts/', '/posts/x/', '/'));
  assert.ok(core.pathMatches('/', '/blog/', '/blog/'), 'root belongs to the site root');
  assert.ok(core.pathMatches('/about/', '/blog/about/', '/blog/'));
  assert.ok(!core.pathMatches('/', '/', '/blog/'));
  assert.ok(!core.pathMatches('regex:[broken', '/about/', '/'), 'bad regex never matches');
  assert.ok(!core.pathMatches('', '/about/', '/'));
});

test('pagesAllowed: empty include list allows everything; exclude always wins', () => {
  assert.strictEqual(core.pagesAllowed('/anything/', { pages: [], exclude_pages: [] }), true);
  assert.strictEqual(core.pagesAllowed('/', { pages: ['/'], exclude_pages: [] }), true);
  assert.strictEqual(core.pagesAllowed('/about/', { pages: ['/'], exclude_pages: [] }), false);
  assert.strictEqual(core.pagesAllowed('/about/', { pages: [], exclude_pages: ['/about/'] }), false);
  assert.strictEqual(core.pagesAllowed('/about/', { pages: ['/about/'], exclude_pages: ['/about/'] }), false, 'exclude wins');
});

test('isLocalHost covers localhost, loopback, RFC1918 and IPv6 loopback only', () => {
  for (const h of ['localhost', '127.0.0.1', '127.1.2.3', '192.168.1.20', '10.0.0.5', '172.16.3.4', '172.31.0.1', '::1', '0.0.0.0']) {
    assert.ok(core.isLocalHost(h), h + ' should be local');
  }
  for (const h of ['example.com', 'wutiaowu5t5.github.io', '172.32.0.1', '8.8.8.8', '']) {
    assert.ok(!core.isLocalHost(h), h + ' should not be local');
  }
});

test('shouldRun reports the reason it skipped', () => {
  const cfg = { enable: true, skip_localhost: false, pages: [], exclude_pages: [] };
  assert.deepStrictEqual(core.shouldRun('/about/', 'example.com', cfg, '/'), { ok: true, reason: '' });
  assert.deepStrictEqual(core.shouldRun('/', 'localhost', Object.assign({}, cfg, { skip_localhost: true }), '/'), { ok: false, reason: 'localhost' });
  assert.deepStrictEqual(core.shouldRun('/', 'example.com', Object.assign({}, cfg, { enable: false }), '/'), { ok: false, reason: 'disabled' });
  assert.deepStrictEqual(core.shouldRun('/about/', 'example.com', Object.assign({}, cfg, { pages: ['/'] }), '/'), { ok: false, reason: 'pages' });
});

// ---- art stats -------------------------------------------------------------
test('artStats counts lines, width, tabs and non-ASCII', () => {
  assert.deepStrictEqual(core.artStats(''), { lines: 0, width: 0, tabs: 0, nonAscii: 0 });
  assert.deepStrictEqual(core.artStats('\nabc\n  defgh\n\n'), { lines: 2, width: 7, tabs: 0, nonAscii: 0 });
  assert.deepStrictEqual(core.artStats('a\tb\nc'), { lines: 2, width: 3, tabs: 1, nonAscii: 0 });
  assert.deepStrictEqual(core.artStats('héllo'), { lines: 1, width: 5, tabs: 0, nonAscii: 1 });
});

// ---- art normalisation -----------------------------------------------------
test('normalizeArt keeps leading spaces, trims trailing ones and blank edges', () => {
  const raw = '\r\n   ___  \r\n  /   \\   \n\n  |___|   \r\n   \n';
  assert.strictEqual(core.normalizeArt(raw), '   ___\n  /   \\\n\n  |___|');
  assert.strictEqual(core.normalizeArt(''), '');
  assert.strictEqual(core.normalizeArt(null), '');
  assert.strictEqual(core.normalizeArt('  \n\n  '), '');
  // leading indentation is data, never touched
  assert.strictEqual(core.normalizeArt('    a\n  b'), '    a\n  b');
});

// ---- bundled art -----------------------------------------------------------
test('the bundled sample art is clean: no tabs, no non-ASCII, under 200 columns', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const art = fs.readFileSync(path.join(__dirname, '..', 'lib', 'default-art.txt'), 'utf8');
  const stats = core.artStats(art);
  assert.ok(stats.lines > 3, 'has content');
  assert.strictEqual(stats.tabs, 0);
  assert.strictEqual(stats.nonAscii, 0);
  assert.ok(stats.width <= 200, 'width ' + stats.width);
});
