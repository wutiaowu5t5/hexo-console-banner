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

test('defaults apply; the bundled art and the five sample lines are used', () => {
  const { cfg } = loadConfig(hexoWith({ author: 'Bob', build_date: '2024-01-01' }));
  assert.strictEqual(cfg.enable, true);
  assert.strictEqual(cfg.colors.preset, 'classic');
  assert.strictEqual(cfg.colors.title, PRESETS.classic.title);
  assert.strictEqual(cfg.lines.length, 5);
  assert.ok(cfg.art.split('\n').length >= 5, 'bundled art resolved');
  assert.strictEqual(cfg.locale, 'zh-CN');
  assert.strictEqual(cfg.silence_console, false);
});

test('empty config still yields usable defaults and warns about build_date', () => {
  const { cfg, warnings } = loadConfig(hexoWith(undefined));
  assert.strictEqual(cfg.enable, true);
  assert.ok(cfg.art.length > 0, 'bundled art is the fallback');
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
  assert.strictEqual(cyber.colors.art, PRESETS.cyber.art);
  assert.strictEqual(cyber.colors.meta, PRESETS.cyber.meta);

  const mixed = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { preset: 'cyber', title: '#ff0000' } })).cfg;
  assert.strictEqual(mixed.colors.title, '#ff0000', 'explicit title survives the preset');
  assert.strictEqual(mixed.colors.art, PRESETS.cyber.art, 'art still comes from the preset');

  const classic = loadConfig(hexoWith({ build_date: '2024-01-01', colors: { preset: 'classic' } })).cfg;
  assert.strictEqual(classic.colors.art, '', 'classic leaves the art uncoloured');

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

test('art_file wins over art; a missing or empty file falls back with a warning', () => {
  const dir = tmpdir();
  fs.writeFileSync(path.join(dir, 'art.txt'), 'FILE ART\n  two lines\n');
  const ok = loadConfig(hexoWith({ build_date: '2024-01-01', art: 'INLINE', art_file: 'art.txt' }, dir));
  assert.strictEqual(ok.cfg.art, 'FILE ART\n  two lines');
  assert.deepStrictEqual(ok.warnings, []);

  const missing = loadConfig(hexoWith({ build_date: '2024-01-01', art: 'INLINE', art_file: 'nope.txt' }, dir));
  assert.strictEqual(missing.cfg.art, 'INLINE', 'falls back to `art`');
  assert.ok(missing.warnings.some((w) => w.includes('`art_file` "nope.txt" could not be read')));

  fs.writeFileSync(path.join(dir, 'empty.txt'), '   \n');
  const empty = loadConfig(hexoWith({ build_date: '2024-01-01', art: '', art_file: 'empty.txt' }, dir));
  assert.ok(empty.cfg.art.includes('__/'), 'falls back to the bundled art');
  assert.ok(empty.warnings.some((w) => w.includes('is empty')));
});

test('art validation: tabs, non-ASCII and over-wide lines warn', () => {
  const tabs = loadConfig(hexoWith({ build_date: '2024-01-01', art: 'a\tb' }));
  assert.ok(tabs.warnings.some((w) => w.includes('tab characters')));
  const nonAscii = loadConfig(hexoWith({ build_date: '2024-01-01', art: '你好\nworld' }));
  assert.ok(nonAscii.warnings.some((w) => w.includes('non-ASCII')));
  const wide = loadConfig(hexoWith({ build_date: '2024-01-01', art: 'x'.repeat(220) }));
  assert.ok(wide.warnings.some((w) => w.includes('columns')));
  const clean = loadConfig(hexoWith({ build_date: '2024-01-01', art: 'clean art\n  here' }));
  assert.deepStrictEqual(clean.warnings, []);
});

test('build_date validation and the show.days hint', () => {
  const bad = loadConfig(hexoWith({ build_date: '2026-02-31', art: 'x' }));
  assert.strictEqual(bad.cfg.build_date, '');
  assert.ok(bad.warnings.some((w) => w.includes('`build_date` "2026-02-31" is not a date')));
  assert.ok(!bad.warnings.some((w) => w.includes('`build_date` is empty')), 'no double warning');

  const hidden = loadConfig(hexoWith({ art: 'x', show: { days: false } }));
  assert.ok(!hidden.warnings.some((w) => w.includes('`build_date` is empty')), 'no hint when the days part is hidden');
});

test('silence_console warns; show booleans must be booleans', () => {
  const silent = loadConfig(hexoWith({ build_date: '2024-01-01', silence_console: true }));
  assert.ok(silent.cfg.silence_console);
  assert.ok(silent.warnings.some((w) => w.includes('silence_console')));

  const weird = loadConfig(hexoWith({ build_date: '2024-01-01', show: { art: 'yes' } }));
  assert.strictEqual(weird.cfg.show.art, true);
  assert.ok(weird.warnings.some((w) => w.includes('`show.art` must be true or false')));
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
    build_date: '2024-01-01', art: 'x', delay_step: '120',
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

test('a mis-indented art block in the standalone yml explains the |2 fix', () => {
  const dir = tmpdir();
  fs.writeFileSync(path.join(dir, '_config.console_banner.yml'),
    'author: A\nbuild_date: 2024-01-01\nart: |\n   __\n  /  \\\n |    |\n');
  const { warnings } = loadConfig(hexoWith({}, dir));
  assert.ok(warnings.some((w) => w.includes('Failed to parse')));
  assert.ok(warnings.some((w) => w.includes('art: |2')), 'hint mentions |2: ' + warnings.join(' | '));
  assert.ok(warnings.some((w) => w.includes('art_file')), 'hint mentions art_file');
});

test('the shipped _config.yml template parses and is warning-free apart from build_date', () => {
  const dir = tmpdir();
  fs.copyFileSync(path.join(__dirname, '..', '_config.yml'), path.join(dir, '_config.console_banner.yml'));
  const { cfg, warnings } = loadConfig(hexoWith({}, dir));
  assert.ok(!warnings.some((w) => w.includes('Unknown option')), 'no typo in the template: ' + warnings.join(' | '));
  assert.ok(!warnings.some((w) => w.includes('Failed to parse')));
  assert.strictEqual(warnings.filter((w) => !w.includes('build_date')).length, 0, warnings.join(' | '));
  assert.ok(cfg.art.length > 0);
});
