'use strict';

const test = require('node:test');
const assert = require('node:assert');

const core = require('../lib/core');
const { DEFAULTS } = require('../lib/config');

const NOW = new Date(2026, 11, 31, 12, 0, 0); // 2026-12-31 12:00 local

function baseCfg(extra) {
  return Object.assign({}, DEFAULTS, {
    show: Object.assign({}, DEFAULTS.show),
    colors: Object.assign({}, DEFAULTS.colors, { preset: '', title: '#39c5bb', days: '#39c5bb', meta: '#39c5bb' })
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
  assert.deepStrictEqual(call.segments.map((s) => s.key), ['title', 'daysLabel', 'days', 'daysUnit', 'copyright']);
  assert.ok(call.segments[0].text.includes('Nanami Kento'));
  assert.strictEqual(call.segments[1].text, '已运行');
  assert.strictEqual(call.segments[2].text, '10');
  assert.strictEqual(call.segments[3].text, '天');
  assert.ok(call.segments[4].text.includes('2026'));
  assert.strictEqual(call.args[0], 'color:#39c5bb');
  assert.strictEqual(call.args[4], 'color:#39c5bb');
});

test('headerCall respects show flags, custom title/copyright and ctx.days', () => {
  const t = core.makeT('en');
  const cfg = baseCfg({ author: 'Ada', build_date: '2026-12-01', show: { title: true, days: true, copyright: false } });
  const call = core.headerCall(cfg, t, { now: NOW, days: 42 });
  assert.deepStrictEqual(call.segments.map((s) => s.key), ['title', 'daysLabel', 'days', 'daysUnit']);
  assert.strictEqual(call.segments[0].text, 'Welcome to Ada\u2019s blog!');
  assert.strictEqual(call.segments[2].text, '42', 'ctx.days wins over build_date');

  const custom = baseCfg({ title: 'Hello {author}!', copyright: '©2022 By {author}', author: 'Bob', show: { title: true, days: false, copyright: true } });
  const c2 = core.headerCall(custom, t, { now: NOW });
  assert.deepStrictEqual(c2.segments.map((s) => s.text), ['Hello Bob!', '©2022 By Bob']);

  // no author + empty copyright → localized fallbacks
  const bare = baseCfg({ author: '', show: { title: true, days: false, copyright: true } });
  const c3 = core.headerCall(bare, core.makeT('zh-CN'), { now: NOW, year: 2026 });
  assert.deepStrictEqual(c3.segments.map((s) => s.text), ['欢迎来到我的 Blog!', '©2026']);
});

test('headerCall returns null when every part is hidden or unavailable', () => {
  const cfg = baseCfg({ author: '', build_date: '', show: { title: false, days: false, copyright: false } });
  assert.strictEqual(core.headerCall(cfg, core.makeT('zh-CN'), { now: NOW }), null);
});

test('an author-less config without build_date still prints the default title', () => {
  const cfg = baseCfg({ author: '', build_date: '', copyright: '', show: { title: true, days: true, copyright: false } });
  const call = core.headerCall(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.deepStrictEqual(call.segments.map((s) => s.key), ['title']);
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
  const cfg = baseCfg({ lines: [], footer: '', show: { title: false, days: false, copyright: false } });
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
  const cfg = baseCfg({ author: '', build_date: '', title: 'X {nope} Y', show: { title: true, days: false, copyright: false } });
  const call = core.headerCall(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.strictEqual(call.segments[0].text, 'X {nope} Y');
});

// ---- plain preview ---------------------------------------------------------
test('renderPlain prints title, days line and the lines', () => {
  const cfg = baseCfg({
    author: 'Bob',
    build_date: '2026-12-29',
    lines: [{ badge: 'B', text: 't' }, { text: 'only text' }]
  });
  const out = core.renderPlain(cfg, core.makeT('zh-CN'), { now: NOW }).split('\n');
  assert.strictEqual(out[0], '欢迎来到Bob的 Blog!');
  assert.ok(out[1].startsWith('已运行 2 天'));
  assert.ok(out[1].includes('©2026 By Bob'));
  assert.strictEqual(out[2], ' B t');
  assert.strictEqual(out[3], 'only text');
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


// ---- gradient title --------------------------------------------------------
test('gradientColors interpolates stops and rejects bad input', () => {
  const two = core.gradientColors('', ['#000000', '#ffffff'], 3);
  assert.deepStrictEqual(two, ['rgb(0,0,0)', 'rgb(128,128,128)', 'rgb(255,255,255)']);
  const rainbow = core.gradientColors('rainbow', [], 7);
  assert.strictEqual(rainbow.length, 7);
  assert.ok(rainbow.every((c) => /^rgb\(\d+,\d+,\d+\)$/.test(c)));
  assert.strictEqual(core.gradientColors('nope', [], 3), null);
  assert.strictEqual(core.gradientColors('', [], 3), null);
  assert.strictEqual(core.gradientColors('rainbow', ['not-a-colour'], 3), null);
});

test('a gradient title becomes one segment per character, glued together', () => {
  const cfg = baseCfg({
    author: 'Bob', build_date: '', title: 'ABC',
    colors: { preset: '', title: '#39c5bb', days: '#39c5bb', meta: '', badge: '#10bcc0', gradient: 'rainbow', gradient_stops: [] },
    show: { title: true, days: false, copyright: false }
  });
  const call = core.headerCall(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.strictEqual(call.segments.length, 3);
  assert.deepStrictEqual(call.segments.map((s) => s.text), ['A', 'B', 'C']);
  assert.strictEqual(call.format, '%cA%cB%cC', 'no spaces between gradient characters');
  assert.strictEqual(call.args.length, 3);
  assert.ok(call.args[0].startsWith('color:rgb('));

  const plain = core.headerCall(baseCfg({ title: 'ABC', build_date: '', show: { title: true, days: false, copyright: false } }), core.makeT('zh-CN'), { now: NOW });
  assert.strictEqual(plain.format, '%cABC', 'no gradient → single segment');
});

test('gradient_stops wins over the named gradient; ctx.noGradient disables it', () => {
  const cfg = baseCfg({
    title: 'AB', build_date: '',
    colors: { preset: '', title: '', days: '', meta: '', badge: '', gradient: 'rainbow', gradient_stops: ['#000000', '#ffffff'] },
    show: { title: true, days: false, copyright: false }
  });
  const call = core.headerCall(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.deepStrictEqual(call.args, ['color:rgb(0,0,0)', 'color:rgb(255,255,255)']);
  const off = core.headerCall(cfg, core.makeT('zh-CN'), { now: NOW, noGradient: true });
  assert.strictEqual(off.format, '%cAB');
});

// ---- greeting + festivals --------------------------------------------------
test('greetingFor covers every hour bucket', () => {
  const at = (h) => core.greetingFor(new Date(2026, 0, 5, h, 0), 'zh-CN');
  assert.ok(at(2).includes('凌晨'));
  assert.strictEqual(at(7), '早上好');
  assert.strictEqual(at(10), '上午好');
  assert.strictEqual(at(12), '中午好');
  assert.strictEqual(at(15), '下午好');
  assert.strictEqual(at(20), '晚上好');
  assert.ok(at(23).includes('夜深'));
  assert.strictEqual(core.greetingFor(new Date(2026, 0, 5, 7, 0), 'en'), 'Good morning');
});

test('festivalFor finds built-in days and honours user overrides', () => {
  assert.strictEqual(core.festivalFor(new Date(2026, 0, 1), 'zh-CN'), '元旦');
  assert.strictEqual(core.festivalFor(new Date(2026, 9, 1), 'zh-CN'), '国庆节');
  assert.strictEqual(core.festivalFor(new Date(2026, 0, 1), 'en'), "New Year's Day");
  assert.strictEqual(core.festivalFor(new Date(2026, 5, 15), 'zh-CN'), '');
  assert.strictEqual(core.festivalFor(new Date(2026, 8, 25), 'zh-CN', { '09-25': '中秋节' }), '中秋节');
  assert.strictEqual(core.festivalFor(new Date(2026, 0, 1), 'zh-CN', { '01-01': false }), '', 'false removes it');
  assert.strictEqual(core.festivalFor(new Date(2026, 0, 1), 'zh-CN', { '01-01': '新年' }), '新年', 'override wins');
});

test('show.greeting adds one line, festival days get the festival wording', () => {
  const cfg = baseCfg({ author: 'Bob', build_date: '2026-12-01', show: { title: true, days: true, copyright: true, greeting: true }, lines: [] });
  const t = core.makeT('zh-CN');
  const call = core.greetingCall(cfg, t, { now: NOW });
  assert.strictEqual(call.kind, 'greeting');
  assert.ok(call.format.startsWith('%c'));
  assert.strictEqual(call.format, '%c中午好');

  const winter = core.greetingCall(cfg, t, { now: new Date(2026, 11, 25, 8, 0) });
  assert.ok(winter.format.includes('圣诞节'), winter.format);
  assert.ok(winter.format.includes('早上好'));

  const off = core.greetingCall(baseCfg({ build_date: '2026-12-01', lines: [] }), t, { now: NOW });
  assert.strictEqual(off, null, 'off by default');
});

test('{greeting} and {festival} work as placeholders in lines', () => {
  const cfg = baseCfg({ author: 'Bob', build_date: '2026-12-01', lines: ['{greeting}，欢迎！'] });
  const calls = core.buildCalls(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.strictEqual(calls[1].format, '%c中午好，欢迎！');
  const festival = core.buildCalls(baseCfg({ build_date: '2026-12-01', lines: ['今天 {festival}'] }), core.makeT('zh-CN'), { now: new Date(2026, 9, 1, 9, 0) });
  assert.strictEqual(festival[1].format, '%c今天 国庆节');
});

// ---- rotating pool --------------------------------------------------------
test('pickPool: daily picks are stable for a day and differ across days', () => {
  const pool = ['a', 'b', 'c', 'd', 'e'].map((text) => ({ text }));
  const cfg = baseCfg({ line_pool: pool, line_mode: 'daily', line_count: 2 });
  const day1 = core.pickPool(cfg, { now: new Date(2026, 0, 1, 8, 0) }).map((e) => e.text);
  const again = core.pickPool(cfg, { now: new Date(2026, 0, 1, 23, 59) }).map((e) => e.text);
  assert.deepStrictEqual(day1, again, 'same day → same pick');
  assert.strictEqual(new Set(day1).size, 2, 'no duplicates');
  const seen = new Set([day1.join()]);
  for (let d = 2; d <= 20; d++) seen.add(core.pickPool(cfg, { now: new Date(2026, 0, d, 8, 0) }).map((e) => e.text).join());
  assert.ok(seen.size > 3, 'the pick changes across days');
});

test('pickPool: random mode uses the injected RNG, count is clamped', () => {
  const pool = ['a', 'b', 'c'].map((text) => ({ text }));
  const cfg = baseCfg({ line_pool: pool, line_mode: 'random', line_count: 9 });
  const picked = core.pickPool(cfg, { now: NOW, random: () => 0 }).map((e) => e.text);
  assert.strictEqual(picked.length, 3, 'clamped to the pool size');
  assert.strictEqual(core.pickPool(baseCfg({ line_pool: pool, line_count: 0 }), { now: NOW }).length, 0);
  assert.strictEqual(core.pickPool(baseCfg({ line_pool: [], line_count: 2 }), { now: NOW }).length, 0);
});

test('buildCalls appends the pool lines and marks them', () => {
  const cfg = baseCfg({
    author: 'Bob', build_date: '2026-12-01', lines: [{ text: 'fixed' }],
    line_pool: [{ text: 'pooled' }], line_mode: 'random', line_count: 1
  });
  const calls = core.buildCalls(cfg, core.makeT('zh-CN'), { now: NOW, random: () => 0.5 });
  assert.strictEqual(calls.length, 3);
  assert.strictEqual(calls[2].format, '%cpooled');
  assert.strictEqual(calls[2].pool, true);
});

// ---- info card ------------------------------------------------------------
test('infoCardCall builds a console.table from build info', () => {
  const cfg = baseCfg({
    build: { hexo: '7.0.0', theme: 'butterfly', node: 'v24', build_time: '2026-12-31 12:00', posts: 14, last_updated: '2026-12-31', version: '0.2.0', commit: 'abc123' },
    info_card: { enable: true, fields: ['hexo', 'posts', 'commit'], title: 'STATS' }
  });
  const call = core.infoCardCall(cfg, core.makeT('zh-CN'));
  assert.strictEqual(call.method, 'table');
  assert.strictEqual(call.caption, 'STATS');
  assert.deepStrictEqual(Object.keys(call.table), ['Hexo 版本', '文章总数']);
  assert.strictEqual(call.table['Hexo 版本'], '7.0.0');
  assert.strictEqual(call.table['文章总数'], '14');

  assert.strictEqual(core.infoCardCall(baseCfg({ build: {} }), core.makeT('zh-CN')), null, 'off by default');
  const empty = baseCfg({ info_card: { enable: true, fields: ['commit'] }, build: {} });
  assert.strictEqual(core.infoCardCall(empty, core.makeT('zh-CN')), null, 'no data → no table');
});

test('build info placeholders {version} {commit} {build_time} resolve', () => {
  const cfg = baseCfg({
    build: { version: '1.2.3', commit: 'deadbeef', build_time: '2026-12-31 12:00' },
    lines: ['v{version} @{commit} {build_time}']
  });
  const calls = core.buildCalls(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.strictEqual(calls[1].format, '%cv1.2.3 @deadbeef 2026-12-31 12:00');
});

// ---- post info ------------------------------------------------------------
test('postInfoCall renders title / words / reading / tags / updated', () => {
  const cfg = baseCfg({ post_info: { enable: true, fields: [] } });
  const call = core.postInfoCall({ title: '你好', words: 1200, reading: 4, tags: ['hexo', 'js'], updated: '2026-12-30' }, cfg, core.makeT('zh-CN'));
  assert.strictEqual(call.kind, 'post');
  assert.ok(call.format.includes('你好'));
  assert.ok(call.format.includes('1200 字'));
  assert.ok(call.format.includes('4 分钟'));
  assert.ok(call.format.includes('hexo, js'));
  assert.ok(call.format.includes('2026-12-30'));
  assert.strictEqual(core.postInfoCall(null, cfg, core.makeT('zh-CN')), null);
  assert.strictEqual(core.postInfoCall({ title: 'x' }, baseCfg({ post_info: { enable: false } }), core.makeT('zh-CN')), null);
});

test('lookupPost maps a pathname (with or without the site root) to the post', () => {
  const map = { '/2026/12/31/hello/': { title: 'hello' } };
  assert.strictEqual(core.lookupPost(map, '/2026/12/31/hello/', '/').title, 'hello');
  assert.strictEqual(core.lookupPost(map, '/2026/12/31/hello/index.html', '/').title, 'hello');
  assert.strictEqual(core.lookupPost(map, '/blog/2026/12/31/hello/', '/blog/').title, 'hello');
  assert.strictEqual(core.lookupPost(map, '/nope/', '/'), null);
  assert.strictEqual(core.lookupPost(null, '/', '/'), null);
});

test('countWords counts CJK characters and latin words; readingMinutes rounds up', () => {
  assert.strictEqual(core.countWords('<p>你好，世界</p>'), 4);
  assert.strictEqual(core.countWords('<p>hello world foo</p>'), 3);
  assert.strictEqual(core.countWords('<script>var a = 1;</script><p>中文</p>'), 2);
  assert.strictEqual(core.countWords(''), 0);
  assert.strictEqual(core.readingMinutes(0), 1);
  assert.strictEqual(core.readingMinutes(300), 1);
  assert.strictEqual(core.readingMinutes(301), 2);
});

// ---- grouped output -------------------------------------------------------
test('group wraps every call in console.groupCollapsed / groupEnd', () => {
  const cfg = baseCfg({ author: 'Bob', build_date: '2026-12-01', lines: [{ text: 'x' }], group: '关于 {author}' });
  const calls = core.buildCalls(cfg, core.makeT('zh-CN'), { now: NOW });
  assert.strictEqual(calls[0].kind, 'groupStart');
  assert.strictEqual(calls[0].method, 'groupCollapsed');
  assert.strictEqual(calls[0].format, '%c关于 Bob');
  assert.strictEqual(calls[calls.length - 1].kind, 'groupEnd');
  assert.strictEqual(calls[calls.length - 1].method, 'groupEnd');
  const flat = core.buildCalls(baseCfg({ author: 'Bob', build_date: '2026-12-01', lines: [{ text: 'x' }] }), core.makeT('zh-CN'), { now: NOW });
  assert.ok(!flat.some((c) => c.kind === 'groupStart'), 'no group by default');
  const trueLabel = core.buildCalls(baseCfg({ author: 'Bob', build_date: '2026-12-01', lines: [], group: true }), core.makeT('zh-CN'), { now: NOW });
  assert.strictEqual(trueLabel[0].format, '%c关于本站');
});

// ---- clickable links ------------------------------------------------------
test('lineCall appends a url so DevTools linkifies it', () => {
  const call = core.lineCall({ badge: 'GIT', text: '源码', url: 'https://github.com/x/y' }, 0, {});
  assert.strictEqual(call.format, '%c GIT %c 源码 https://github.com/x/y');
  assert.strictEqual(call.url, 'https://github.com/x/y');
  const only = core.lineCall({ url: 'https://example.com' }, 0, {});
  assert.strictEqual(only.format, '%chttps://example.com');
});

// ---- frequency ------------------------------------------------------------
test('frequency: explicit value wins, legacy once maps to session', () => {
  assert.strictEqual(core.frequency({ frequency: 'always' }), 'always');
  assert.strictEqual(core.frequency({ frequency: 'day' }), 'day');
  assert.strictEqual(core.frequency({ frequency: 'session' }), 'session');
  assert.strictEqual(core.frequency({ once: true }), 'session');
  assert.strictEqual(core.frequency({ once: true, frequency: 'day' }), 'day');
  assert.strictEqual(core.frequency({}), 'always');
});

test('renderPlain shows greeting, pool, info card and the group label', () => {
  const cfg = baseCfg({
    author: 'Bob', build_date: '2026-12-29',
    show: { title: true, days: true, copyright: true, greeting: true },
    lines: [{ badge: 'B', text: 't' }],
    line_pool: [{ text: 'pooled' }], line_mode: 'daily', line_count: 1,
    info_card: { enable: true, fields: ['hexo'], title: '' },
    build: { hexo: '7.0.0' },
    group: 'Group'
  });
  const out = core.renderPlain(cfg, core.makeT('zh-CN'), { now: NOW }).split('\n');
  assert.strictEqual(out[0], '▾ Group');
  assert.strictEqual(out[1], '欢迎来到Bob的 Blog!');
  assert.strictEqual(out[3], '中午好');
  assert.strictEqual(out[4], ' B t');
  assert.strictEqual(out[5], 'pooled');
  assert.strictEqual(out[6], '  构建信息');
  assert.strictEqual(out[7], '    Hexo 版本: 7.0.0');
});
