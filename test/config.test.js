'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const { loadConfig, DEFAULTS, PRESETS } = require('../lib/config');
const core = require('../lib/core');

function tmpdir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ccb-'));
}

function hexoWith(userConfig, baseDir, extra) {
  return Object.assign({
    config: userConfig === undefined ? {} : { console_banner: userConfig },
    base_dir: baseDir || tmpdir()
  }, extra || {});
}

test('defaults apply; the five sample lines are used', () => {
  const { cfg } = loadConfig(hexoWith({ author: 'Bob', build_date: '2024-01-01' }));
  assert.strictEqual(cfg.enable, true);
  assert.strictEqual(cfg.colors.preset, 'classic');
  assert.strictEqual(cfg.colors.title, PRESETS.classic.title);
  assert.strictEqual(cfg.lines.length, 5);
  assert.strictEqual(cfg.locale, 'zh-CN');
  assert.strictEqual(cfg.silence_console, false);
});

test('empty config still yields usable defaults and warns about build_date', () => {
  const { cfg, warnings } = loadConfig(hexoWith(undefined));
  assert.strictEqual(cfg.enable, true);
  assert.ok(warnings.some((w) => w.includes('`build_date` is empty')));
});

test('a complete config produces no warnings', () => {
  const { cfg, warnings } = loadConfig(hexoWith({
    author: 'Bob', build_date: '2024-01-01', lines: [{ badge: 'A', text: 'b', color: '#fff' }]
  }));
  assert.strictEqual(cfg.author, 'Bob');
  assert.deepStrictEqual(warnings, []);
});

test('unknown keys are reported, nested too', () => {
  const { warnings } = loadConfig(hexoWith({ author: 'a', build_date: '2024-01-01', nope: 1, show: { title: true, bogus: 2 } }));
  assert.ok(warnings.some((w) => w.includes('Unknown option `nope`')));
  assert.ok(warnings.some((w) => w.includes('Unknown option `show.bogus`')));
});

test('the removed art / art_file keys get a removal hint instead of a generic warning', () => {
  const { warnings } = loadConfig(hexoWith({ author: 'a', build_date: '2024-01-01', art: 'X', art_file: 'a.txt', show: { art: true }, colors: { art: '#fff' } }));
  assert.ok(warnings.some((w) => w.includes('`art`') && w.includes('已移除')), warnings.join('|'));
  assert.ok(warnings.some((w) => w.includes('`art_file`')));
  assert.ok(warnings.some((w) => w.includes('`show.art`')));
  assert.ok(warnings.some((w) => w.includes('`colors.art`')));
});

test('locale enum + locale: auto follows hexo.config.language', () => {
  const bad = loadConfig(hexoWith({ build_date: '2024-01-01', locale: 'fr' }));
  assert.strictEqual(bad.cfg.locale, 'zh-CN');
  assert.ok(bad.warnings.some((w) => w.includes('`locale` must be one of')));

  const zh = loadConfig(hexoWith({ build_date: '2024-01-01', locale: 'auto' }, tmpdir(), { config: { language: 'zh-CN', console_banner: { build_date: '2024-01-01', locale: 'auto' } } }));
  assert.strictEqual(zh.cfg.locale, 'zh-CN');
  const en = loadConfig({ config: { language: ['en', 'json'], console_banner: { build_date: '2024-01-01', locale: 'auto' } }, base_dir: tmpdir() });
  assert.strictEqual(en.cfg.locale, 'en');
  const none = loadConfig({ config: { console_banner: { build_date: '2024-01-01', locale: 'auto' } }, base_dir: tmpdir() });
  assert.strictEqual(none.cfg.locale, 'zh-CN');
});

test('colours: presets fill empty roles, explicit values win, bad values are rejected', () => {
  const cyber = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { preset: 'cyber' } })).cfg;
  assert.strictEqual(cyber.colors.title, PRESETS.cyber.title);
  assert.strictEqual(cyber.colors.days, PRESETS.cyber.days);
  assert.strictEqual(cyber.colors.meta, PRESETS.cyber.meta);
  assert.ok(!('art' in cyber.colors), 'the art colour slot is gone');

  const mixed = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { preset: 'cyber', title: '#ff0000' } })).cfg;
  assert.strictEqual(mixed.colors.title, '#ff0000', 'explicit title survives the preset');
  assert.strictEqual(mixed.colors.meta, PRESETS.cyber.meta, 'meta still comes from the preset');

  const badPreset = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { preset: 'rainbowxx' } }));
  assert.strictEqual(badPreset.cfg.colors.preset, '');
  assert.ok(badPreset.warnings.some((w) => w.includes('colors.preset')));

  const injected = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { title: 'red;background:url(x)' } }));
  assert.strictEqual(injected.cfg.colors.title, '');
  assert.ok(injected.warnings.some((w) => w.includes('colors.title')));
});

test('lines: strings become entries, empty ones are dropped, bad type/color/delay warn', () => {
  const { cfg, warnings } = loadConfig(hexoWith({
    build_date: '2024-01-01',
    lines: ['plain line', { badge: 'X', text: 'y', type: 'nope', color: 'a;b', delay: -10 }, { text: '' }, null]
  }));
  assert.deepStrictEqual(cfg.lines.map((l) => l.text), ['plain line', 'y']);
  assert.strictEqual(cfg.lines[0].badge, undefined);
  assert.ok(warnings.some((w) => w.includes('lines[1].type')));
  assert.ok(warnings.some((w) => w.includes('lines[1].color')));
  assert.ok(warnings.some((w) => w.includes('lines[1].delay')));
});

test('lines given as a newline string are split', () => {
  const { cfg } = loadConfig(hexoWith({ build_date: '2024-01-01', lines: 'one\ntwo\n' }));
  assert.deepStrictEqual(cfg.lines.map((l) => l.text), ['one', 'two']);
});

test('build_date validation and the show.days hint', () => {
  const bad = loadConfig(hexoWith({ build_date: '2026-02-31' }));
  assert.strictEqual(bad.cfg.build_date, '');
  assert.ok(bad.warnings.some((w) => w.includes('`build_date` "2026-02-31" is not a date')));
  assert.ok(!bad.warnings.some((w) => w.includes('`build_date` is empty')), 'no double warning');

  const hidden = loadConfig(hexoWith({ show: { days: false } }));
  assert.ok(!hidden.warnings.some((w) => w.includes('`build_date` is empty')), 'no hint when the days part is hidden');
});

test('silence_console warns; show booleans must be booleans', () => {
  const silent = loadConfig(hexoWith({ build_date: '2024-01-01', silence_console: true }));
  assert.ok(silent.cfg.silence_console);
  assert.ok(silent.warnings.some((w) => w.includes('silence_console')));

  const weird = loadConfig(hexoWith({ build_date: '2024-01-01', show: { days: 'yes' } }));
  assert.strictEqual(weird.cfg.show.days, true);
  assert.ok(weird.warnings.some((w) => w.includes('`show.days` must be true or false')));
});

test('pages / exclude_pages accept strings and arrays; bad regex warns', () => {
  const one = loadConfig(hexoWith({ build_date: '2024-01-01', pages: '/' })).cfg;
  assert.deepStrictEqual(one.pages, ['/']);
  const many = loadConfig(hexoWith({ build_date: '2024-01-01', pages: ['/', ' about '], exclude_pages: '/404.html' })).cfg;
  assert.deepStrictEqual(many.pages, ['/', 'about']);
  assert.deepStrictEqual(many.exclude_pages, ['/404.html']);
  const badRe = loadConfig(hexoWith({ build_date: '2024-01-01', pages: ['regex:[oops'] }));
  assert.ok(badRe.warnings.some((w) => w.includes('not a valid regex')));
});

test('delay_step and per-line delay are coerced to numbers', () => {
  const { cfg } = loadConfig(hexoWith({
    build_date: '2024-01-01', delay_step: '120',
    lines: [{ badge: 'A', text: 'a', delay: '250' }, { badge: 'B', text: 'b' }]
  }));
  assert.strictEqual(cfg.delay_step, 120);
  assert.strictEqual(cfg.lines[0].delay, 250);
  const calls = core.buildCalls(cfg, core.makeT('zh-CN'), { now: new Date(2026, 0, 1) });
  assert.deepStrictEqual(calls.map((c) => c.at), [0, 370, 490], 'header → first line = delay_step + its own delay');
});

test('_config.console_banner.yml overrides _config.yml (with or without the wrapper key)', () => {
  const dir = tmpdir();
  fs.writeFileSync(path.join(dir, '_config.console_banner.yml'), 'author: from-file\nbuild_date: 2024-01-01\n');
  const { cfg } = loadConfig(hexoWith({ author: 'from-main', build_date: '2024-01-01' }, dir));
  assert.strictEqual(cfg.author, 'from-file');

  const dir2 = tmpdir();
  fs.writeFileSync(path.join(dir2, '_config.console_banner.yml'), 'console_banner:\n  author: wrapped\n  build_date: 2024-01-01\n');
  assert.strictEqual(loadConfig(hexoWith({}, dir2)).cfg.author, 'wrapped');
});

test('broken yaml in the standalone file is reported, not thrown', () => {
  const dir = tmpdir();
  fs.writeFileSync(path.join(dir, '_config.console_banner.yml'), 'author: [unclosed\n');
  const { cfg, warnings } = loadConfig(hexoWith({ author: 'fallback', build_date: '2024-01-01' }, dir));
  assert.strictEqual(cfg.author, 'fallback');
  assert.ok(warnings.some((w) => w.includes('Failed to parse')));
});

test('the shipped _config.yml template parses and is warning-free apart from build_date', () => {
  const dir = tmpdir();
  fs.copyFileSync(path.join(__dirname, '..', '_config.yml'), path.join(dir, '_config.console_banner.yml'));
  const { warnings } = loadConfig(hexoWith({}, dir));
  assert.ok(!warnings.some((w) => w.includes('Unknown option')), 'no typo in the template: ' + warnings.join(' | '));
  assert.ok(!warnings.some((w) => w.includes('Failed to parse')));
  assert.strictEqual(warnings.filter((w) => !w.includes('build_date')).length, 0, warnings.join(' | '));
});


// ---- new options (0.2.0) --------------------------------------------------
test('gradient: preset name, stops, unknown name warns and clears', () => {
  const ok = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { gradient: 'RAINBOW' } }));
  assert.strictEqual(ok.cfg.colors.gradient, 'rainbow');
  assert.deepStrictEqual(ok.warnings, []);

  const bad = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { gradient: 'nope' } }));
  assert.strictEqual(bad.cfg.colors.gradient, '');
  assert.ok(bad.warnings.some((w) => w.includes('colors.gradient')));

  const stops = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { gradient_stops: ['#fff', 'rgb(0,0,0)'] } }));
  assert.deepStrictEqual(stops.cfg.colors.gradient_stops, ['#fff', 'rgb(0,0,0)']);
  const one = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { gradient_stops: '#39c5bb' } }));
  assert.deepStrictEqual(one.cfg.colors.gradient_stops, ['#39c5bb'], 'a single string is wrapped into a list');
  const badStop = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { gradient_stops: ['blue-ish'] } }));
  assert.ok(badStop.warnings.some((w) => w.includes('gradient_stops')));
});

test('line_pool / line_mode / line_count are normalized and validated', () => {
  const { cfg, warnings } = loadConfig(hexoWith({
    build_date: '2024-01-01',
    line_pool: ['pooled text', { badge: 'P', text: 'x', type: 'bogus' }],
    line_mode: 'DAILY',
    line_count: '2'
  }));
  assert.strictEqual(cfg.line_pool.length, 2);
  assert.strictEqual(cfg.line_pool[0].text, 'pooled text');
  assert.strictEqual(cfg.line_mode, 'daily');
  assert.strictEqual(cfg.line_count, 2);
  assert.ok(warnings.some((w) => w.includes('line_pool[1].type')));

  const none = loadConfig(hexoWith({ build_date: '2024-01-01', line_pool: ['a'], line_count: 0 }));
  assert.ok(none.warnings.some((w) => w.includes('line_count')), 'pool without count warns');
  const tooMany = loadConfig(hexoWith({ build_date: '2024-01-01', line_pool: ['a'], line_count: 5 }));
  assert.ok(tooMany.warnings.some((w) => w.includes('larger than')));
  const badMode = loadConfig(hexoWith({ build_date: '2024-01-01', line_mode: 'weekly' }));
  assert.strictEqual(badMode.cfg.line_mode, 'random');
  assert.ok(badMode.warnings.some((w) => w.includes('line_mode')));
});

test('show.greeting and group', () => {
  const g = loadConfig(hexoWith({ build_date: '2024-01-01', show: { greeting: true }, group: ' 关于本站 ', lines: [] }));
  assert.strictEqual(g.cfg.show.greeting, true);
  assert.strictEqual(g.cfg.group, '关于本站');
  const weird = loadConfig(hexoWith({ build_date: '2024-01-01', show: { greeting: 'yes' }, lines: [] }));
  assert.strictEqual(weird.cfg.show.greeting, false, 'falls back to the default');
  assert.ok(weird.warnings.some((w) => w.includes('show.greeting')));
  assert.strictEqual(loadConfig(hexoWith({ build_date: '2024-01-01', lines: [] })).cfg.group, '');
});

test('info_card / post_info fields are filtered and validated', () => {
  const ok = loadConfig(hexoWith({ build_date: '2024-01-01', info_card: { enable: true, fields: ['hexo', 'posts'] }, post_info: { enable: true, fields: ['title', 'tags'] } }));
  assert.deepStrictEqual(ok.cfg.info_card.fields, ['hexo', 'posts']);
  assert.deepStrictEqual(ok.cfg.post_info.fields, ['title', 'tags']);
  assert.deepStrictEqual(ok.warnings, []);

  const bad = loadConfig(hexoWith({ build_date: '2024-01-01', info_card: { enable: 'yes', fields: ['hexo', 'nope'] } }));
  assert.ok(bad.warnings.some((w) => w.includes('info_card.fields') && w.includes('nope')));
  assert.ok(bad.warnings.some((w) => w.includes('info_card.enable')));
  assert.strictEqual(bad.cfg.info_card.enable, false);
  assert.deepStrictEqual(bad.cfg.info_card.fields, ['hexo'], 'unknown fields are dropped');
  assert.deepStrictEqual(loadConfig(hexoWith({ build_date: '2024-01-01' })).cfg.info_card.fields, ['hexo', 'theme', 'node', 'build_time', 'posts', 'last_updated']);
});

test('easter_egg: lines normalized, empty lines warn, bad command falls back', () => {
  const egg = loadConfig(hexoWith({
    build_date: '2024-01-01',
    easter_egg: { enable: true, command: 'nanami', lines: ['secret', { badge: 'S', text: 'more' }], konami: true }
  }));
  assert.strictEqual(egg.cfg.easter_egg.command, 'nanami');
  assert.strictEqual(egg.cfg.easter_egg.lines.length, 2);
  assert.strictEqual(egg.cfg.easter_egg.konami, true);
  assert.deepStrictEqual(egg.warnings, []);

  const empty = loadConfig(hexoWith({ build_date: '2024-01-01', easter_egg: { enable: true } }));
  assert.ok(empty.warnings.some((w) => w.includes('easter_egg.lines') && w.includes('empty')));

  const badCmd = loadConfig(hexoWith({ build_date: '2024-01-01', easter_egg: { command: 'not valid!' } }));
  assert.strictEqual(badCmd.cfg.easter_egg.command, 'ccb');
  assert.ok(badCmd.warnings.some((w) => w.includes('easter_egg.command')));
});

test('frequency: enum, and the deprecated once: true still means session', () => {
  assert.strictEqual(loadConfig(hexoWith({ build_date: '2024-01-01' })).cfg.frequency, 'always');
  assert.strictEqual(loadConfig(hexoWith({ build_date: '2024-01-01', frequency: 'day' })).cfg.frequency, 'day');
  const bad = loadConfig(hexoWith({ build_date: '2024-01-01', frequency: 'sometimes' }));
  assert.strictEqual(bad.cfg.frequency, 'always');
  assert.ok(bad.warnings.some((w) => w.includes('frequency')));
  const legacy = loadConfig(hexoWith({ build_date: '2024-01-01', once: true }));
  assert.strictEqual(legacy.cfg.frequency, 'session');
  assert.ok(legacy.warnings.some((w) => w.includes('once: true')));
});

test('festivals and devtools_only are accepted', () => {
  const { cfg, warnings } = loadConfig(hexoWith({ build_date: '2024-01-01', festivals: { '09-25': '中秋节' }, devtools_only: true, lines: [] }));
  assert.strictEqual(cfg.festivals['09-25'], '中秋节');
  assert.strictEqual(cfg.devtools_only, true);
  assert.deepStrictEqual(warnings, []);
});

test('entry url is kept; a line with only a url survives normalization', () => {
  const { cfg } = loadConfig(hexoWith({
    build_date: '2024-01-01',
    lines: [{ badge: 'GIT', text: '源码', url: 'https://example.com' }, { url: 'https://only.example' }, { text: '' }]
  }));
  assert.strictEqual(cfg.lines.length, 2);
  assert.strictEqual(cfg.lines[0].url, 'https://example.com');
});
