'use strict';

/**
 * hexo-console-banner — configuration loading, merging and validation.
 *
 * Sources, in increasing priority:
 *   1. DEFAULTS (below)
 *   2. `_config.yml` → `console_banner:`
 *   3. `_config.console_banner.yml` (site root; top-level keys, no wrapper needed)
 *
 * The merged object is serialised to the browser as `window.__CCB_CONFIG__`,
 * so the front-end never needs editing when a user changes a field.
 */

const fs = require('fs');
const path = require('path');
const core = require('./core');

const PRESETS = {
  // the original an-heyu / zhheo cyan
  classic: { title: '#39c5bb', days: '#39c5bb', meta: '#39c5bb' },
  cyber: { title: '#00e5ff', days: '#00e5ff', meta: '#8b949e' },
  rainbow: { title: '#ff79c6', days: '#50fa7b', meta: '#f1fa8c' },
  sunset: { title: '#ffb86c', days: '#ff5555', meta: '#f8f8f2' },
  mono: { title: '#c9d1d9', days: '#c9d1d9', meta: '#8b949e' }
};

const DEFAULTS = {
  enable: true,

  // ---------- content ----------
  title: '',              // '' = localized default; {author} / {year} / {greeting} / {festival} / {version} interpolated
  author: '',             // shown in the default title + copyright
  build_date: '',         // 'YYYY-MM-DD' or 'YYYY-MM-DD HH:mm' → “已运行 N 天”
  copyright: '',          // '' = localized default '©{year} By {author}'
  lines: [
    { badge: 'NCC2-036', text: '调用前置摄像头拍照成功，识别为「客人」', color: '#10bcc0' },
    { badge: 'WELCOME', text: '欢迎光临', color: '#23c682' },
    { badge: '⚡ Powered by Nanami Kento', text: '你正在访问 Nanami Kento 的 Blog', color: '#f0ad4e', type: 'warn' },
    { badge: 'W23-12', text: '系统监测到你已打开控制台', color: '#4f90d9' },
    { badge: 'S013-782', text: '你现在正处于监控中', color: '#d9534f', type: 'warn' }
  ],
  footer: '',             // optional extra console line at the very end
  delay_step: 0,          // ms between successive console calls

  // ---------- rotating pool (extra lines picked at runtime) ----------
  line_pool: [],          // entries like `lines[]`; `line_count` of them are picked
  line_mode: 'random',    // random (different every visit) | daily (stable for the day)
  line_count: 0,          // how many pool entries to print; 0 = none

  // ---------- what to print ----------
  show: { title: true, days: true, copyright: true, greeting: false },
  group: '',              // '' = flat output; a string (or true) wraps everything in console.groupCollapsed(label)

  // ---------- developer info ----------
  info_card: {            // console.table of build info (filled in by the plugin at build time)
    enable: false,
    fields: ['hexo', 'theme', 'node', 'build_time', 'posts', 'last_updated'],
    title: ''
  },
  post_info: {            // one extra line on post pages: title / words / reading time / tags / updated
    enable: false,
    fields: ['title', 'word_count', 'reading_time', 'tags', 'updated']
  },
  festivals: {},          // { '08-15': '中秋节' }; `false` removes a built-in day

  // ---------- colours ----------
  colors: {
    preset: 'classic',    // classic | cyber | rainbow | sunset | mono
    title: '',            // any CSS colour; filled by the preset unless set here
    days: '',
    meta: '',
    badge: '#10bcc0',     // default badge background for `lines[]` without `color`
    gradient: '',         // '' = off; rainbow | sunset | cyber | neon | fire | ocean → per-character title gradient
    gradient_stops: []    // explicit stop colours; wins over `gradient`
  },

  // ---------- where / how often ----------
  pages: [],              // include whitelist; empty = every page ('/', '/about/', '/archives/*', 'regex:^/posts/')
  exclude_pages: [],      // e.g. ['/about/']
  skip_localhost: false,  // do not print on localhost / 127.0.0.1 / LAN addresses
  once: false,            // deprecated: same as frequency: session
  frequency: 'always',    // always | session (once per tab) | day (once per browser per day)
  devtools_only: false,   // only print after DevTools is opened (leaves one probe entry in the console)
  silence_console: false, // ⚠ replaces console.log/warn/error/info with no-ops after printing

  // ---------- easter egg / console API ----------
  easter_egg: {
    enable: false,
    command: 'ccb',       // window.ccb() (or window[command]()) prints `lines` below
    lines: [],
    konami: false         // ↑↑↓↓←→←→BA also prints them
  },

  // ---------- misc ----------
  locale: 'zh-CN',        // zh-CN | en | auto (= hexo.config.language)
  locale_overrides: {},   // { "daysLabel": "已运行", "title": "…" }
  debug: false            // also localStorage.ccb_debug = '1' or ?ccb_debug
};

const ENUMS = {
  locale: ['zh-CN', 'en', 'auto'],
  line_mode: ['random', 'daily'],
  frequency: ['always', 'session', 'day']
};
const METHODS = ['log', 'info', 'warn', 'error', 'debug'];
const ENTRY_KEYS = ['badge', 'text', 'color', 'text_color', 'type', 'delay', 'url'];
// maps whose keys are user-defined (never "unknown options")
const FREE_FORM = ['festivals', 'locale_overrides'];
// keys that belonged to the removed ASCII-art feature
const REMOVED = {
  art: 'ASCII 字符画功能已移除：删掉 `art` 即可（横幅现在是标题 + 建站天数 + 版权 + 彩蛋行）。',
  art_file: 'ASCII 字符画功能已移除：删掉 `art_file` 即可。',
  'show.art': 'ASCII 字符画功能已移除：删掉 `show.art` 即可。',
  'colors.art': 'ASCII 字符画功能已移除：删掉 `colors.art` 即可。'
};

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function deepMerge(base, extra) {
  if (!isObject(extra)) return base;
  const out = Array.isArray(base) ? base.slice() : Object.assign({}, base);
  for (const key of Object.keys(extra)) {
    const value = extra[key];
    if (value === undefined) continue;
    if (isObject(value) && isObject(out[key])) out[key] = deepMerge(out[key], value);
    else out[key] = value;
  }
  return out;
}

function readYaml(file) {
  let yaml;
  try {
    yaml = require('js-yaml');
  } catch (err) {
    throw new Error('js-yaml is required to read ' + path.basename(file));
  }
  return yaml.load(fs.readFileSync(file, 'utf8'));
}

function resolveAutoLocale(language) {
  const list = Array.isArray(language) ? language : [language];
  for (const item of list) {
    const lang = String(item || '').trim().toLowerCase();
    if (!lang) continue;
    if (lang.startsWith('zh')) return 'zh-CN';
    return 'en';
  }
  return 'zh-CN';
}

function loadConfig(hexo) {
  const warnings = [];
  const baseDir = hexo.base_dir || process.cwd();

  let fromMain = hexo.config ? hexo.config.console_banner : undefined;
  if (fromMain !== undefined && !isObject(fromMain)) {
    warnings.push('`console_banner` in _config.yml must be a mapping — ignored.');
    fromMain = {};
  }

  let fromFile = {};
  const file = path.join(baseDir, '_config.console_banner.yml');
  if (fs.existsSync(file)) {
    try {
      let parsed = readYaml(file);
      if (isObject(parsed) && isObject(parsed.console_banner)) parsed = parsed.console_banner;
      if (isObject(parsed)) fromFile = parsed;
      else warnings.push('_config.console_banner.yml is empty or not a mapping — ignored.');
    } catch (err) {
      warnings.push('Failed to parse _config.console_banner.yml: ' + err.message);
      // the usual cause is a block scalar (`|`) whose lines do not share one indentation
      if (/bad indentation|indentation/i.test(String(err.message || ''))) {
        warnings.push('Hint: a YAML block scalar (`|`) needs the same indentation on every line. ' +
          'For multi-line text, indent every line identically (or use `>-` / `|-` with a consistent margin).');
      }
    }
  }

  const userCfg = deepMerge(fromMain || {}, fromFile);
  const cfg = normalize(deepMerge(DEFAULTS, userCfg));
  validate(cfg, userCfg, baseDir, warnings);

  if (cfg.locale === 'auto') cfg.locale = resolveAutoLocale(hexo.config && hexo.config.language);

  return { cfg, warnings };
}

// strings / objects → normalized entry, `null` when the entry carries no text
function normalizeEntry(entry) {
  if (typeof entry === 'string') return entry.trim() ? { text: entry } : null;
  if (!isObject(entry)) return null;
  const out = {};
  if (entry.badge !== undefined && entry.badge !== null && entry.badge !== '') out.badge = String(entry.badge);
  if (entry.text !== undefined && entry.text !== null && entry.text !== '') out.text = String(entry.text);
  if (entry.color) out.color = String(entry.color).trim();
  if (entry.text_color) out.text_color = String(entry.text_color).trim();
  if (entry.type) out.type = String(entry.type).trim().toLowerCase();
  if (entry.url) out.url = String(entry.url).trim();
  if (entry.delay !== undefined && entry.delay !== null && entry.delay !== '') {
    const n = Number(entry.delay);
    if (Number.isFinite(n)) out.delay = n;
    else out.delay = entry.delay; // kept so validate() can warn about it
  }
  return (out.badge || out.text || out.url) ? out : null;
}

function normalizeEntryList(value, fallback) {
  if (typeof value === 'string') value = value.split('\n');
  if (!Array.isArray(value)) return fallback;
  return value.map(normalizeEntry).filter(Boolean);
}

function normalize(cfg) {
  const toNum = (v, fallback) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };

  cfg.title = cfg.title === null || cfg.title === undefined ? '' : String(cfg.title);
  cfg.author = cfg.author === null || cfg.author === undefined ? '' : String(cfg.author);
  cfg.copyright = cfg.copyright === null || cfg.copyright === undefined ? '' : String(cfg.copyright);
  cfg.footer = cfg.footer === null || cfg.footer === undefined ? '' : String(cfg.footer);
  cfg.build_date = cfg.build_date === null || cfg.build_date === undefined ? '' : String(cfg.build_date).trim();

  cfg.lines = normalizeEntryList(cfg.lines, DEFAULTS.lines.slice());
  cfg.line_pool = normalizeEntryList(cfg.line_pool, []);
  cfg.line_count = Math.max(0, Math.floor(toNum(cfg.line_count, 0)));
  if (typeof cfg.line_mode === 'string') cfg.line_mode = cfg.line_mode.trim().toLowerCase();

  cfg.delay_step = Math.max(0, toNum(cfg.delay_step, 0));
  if (typeof cfg.pages === 'string') cfg.pages = [cfg.pages];
  if (!Array.isArray(cfg.pages)) cfg.pages = [];
  cfg.pages = cfg.pages.map((p) => String(p).trim()).filter(Boolean);
  if (typeof cfg.exclude_pages === 'string') cfg.exclude_pages = [cfg.exclude_pages];
  if (!Array.isArray(cfg.exclude_pages)) cfg.exclude_pages = [];
  cfg.exclude_pages = cfg.exclude_pages.map((p) => String(p).trim()).filter(Boolean);

  if (!isObject(cfg.show)) cfg.show = Object.assign({}, DEFAULTS.show);
  if (!isObject(cfg.colors)) cfg.colors = Object.assign({}, DEFAULTS.colors);
  if (typeof cfg.colors.gradient === 'string') cfg.colors.gradient = cfg.colors.gradient.trim().toLowerCase();
  if (typeof cfg.colors.gradient_stops === 'string') cfg.colors.gradient_stops = [cfg.colors.gradient_stops];
  if (!Array.isArray(cfg.colors.gradient_stops)) cfg.colors.gradient_stops = [];
  if (typeof cfg.colors.preset === 'string') cfg.colors.preset = cfg.colors.preset.trim().toLowerCase();
  for (const role of ['title', 'days', 'meta', 'badge']) {
    if (cfg.colors[role] === undefined || cfg.colors[role] === null) cfg.colors[role] = '';
    else cfg.colors[role] = String(cfg.colors[role]).trim();
  }

  if (!isObject(cfg.info_card)) cfg.info_card = Object.assign({}, DEFAULTS.info_card);
  if (!isObject(cfg.post_info)) cfg.post_info = Object.assign({}, DEFAULTS.post_info);
  if (!isObject(cfg.easter_egg)) cfg.easter_egg = Object.assign({}, DEFAULTS.easter_egg);
  cfg.easter_egg.lines = normalizeEntryList(cfg.easter_egg.lines, []);
  if (cfg.easter_egg.command === undefined || cfg.easter_egg.command === null) cfg.easter_egg.command = 'ccb';
  else cfg.easter_egg.command = String(cfg.easter_egg.command).trim();

  if (!isObject(cfg.festivals)) cfg.festivals = {};
  if (typeof cfg.group === 'string') cfg.group = cfg.group.trim();
  if (cfg.group === undefined || cfg.group === null) cfg.group = '';
  if (cfg.group !== true && typeof cfg.group !== 'string') cfg.group = '';
  if (!isObject(cfg.locale_overrides)) cfg.locale_overrides = {};
  if (cfg.debug === undefined) cfg.debug = false;
  if (typeof cfg.frequency === 'string') cfg.frequency = cfg.frequency.trim().toLowerCase();
  return cfg;
}

// Colours, build date, lines — everything that needs a warning.
function validate(cfg, userCfg, baseDir, warnings) {
  const unknown = (obj, defaults, prefix) => {
    if (!isObject(obj)) return;
    for (const key of Object.keys(obj)) {
      const full = (prefix ? prefix + '.' : '') + key;
      if (!(key in defaults)) {
        warnings.push(REMOVED[full] || ('Unknown option `' + full + '` (ignored).'));
      } else if (isObject(defaults[key]) && isObject(obj[key]) && FREE_FORM.indexOf(full) === -1) {
        unknown(obj[key], defaults[key], full);
      }
    }
  };
  unknown(userCfg, DEFAULTS, '');

  for (const [key, allowed] of Object.entries(ENUMS)) {
    if (!allowed.includes(cfg[key])) {
      warnings.push('`' + key + '` must be one of ' + allowed.join(' | ') + ' (got ' + JSON.stringify(cfg[key]) + '), falling back to "' + DEFAULTS[key] + '".');
      cfg[key] = DEFAULTS[key];
    }
  }

  // `once` is the old spelling of `frequency: session`
  if (userCfg && userCfg.once === true && userCfg.frequency === undefined) {
    cfg.frequency = 'session';
    warnings.push('`once: true` is deprecated — use `frequency: session` (or `day` / `always`).');
  }

  // colours: a preset fills whatever the user left empty
  const colors = cfg.colors;
  const userColors = (userCfg && isObject(userCfg.colors)) ? userCfg.colors : {};
  if (colors.preset) {
    const preset = PRESETS[colors.preset];
    if (!preset) {
      warnings.push('Unknown `colors.preset` "' + colors.preset + '" (ignored). Available: ' + Object.keys(PRESETS).join(', '));
      colors.preset = '';
    } else {
      for (const role of ['title', 'days', 'meta']) {
        if (!(role in userColors)) colors[role] = preset[role];
      }
    }
  }
  for (const role of ['title', 'days', 'meta', 'badge']) {
    const value = String(colors[role] || '');
    if (value && /[;{}<>]/.test(value)) {
      warnings.push('`colors.' + role + '` looks like it contains CSS declarations (got ' + JSON.stringify(value) + ') — use a plain colour such as "#39c5bb".');
      colors[role] = '';
    }
  }
  if (colors.gradient && !core.GRADIENTS[colors.gradient]) {
    warnings.push('Unknown `colors.gradient` "' + colors.gradient + '" (ignored). Available: ' + Object.keys(core.GRADIENTS).join(', '));
    colors.gradient = '';
  }
  colors.gradient_stops.forEach((stop, i) => {
    if (!/^#[0-9a-f]{3,6}$/i.test(String(stop).trim()) && !/^rgba?\(/i.test(String(stop).trim())) {
      warnings.push('`colors.gradient_stops[' + i + ']` "' + stop + '" is not a hex / rgb colour — the gradient is ignored.');
    }
  });

  // entries: lines[], line_pool[], easter_egg.lines[]
  const checkEntries = (list, name) => {
    (list || []).forEach((entry, i) => {
      if (entry.type && !METHODS.includes(entry.type)) {
        warnings.push('`' + name + '[' + i + '].type` must be one of ' + METHODS.join(' | ') + ' (got "' + entry.type + '") — using log.');
        entry.type = 'log';
      }
      if (entry.color && /[;{}<>]/.test(entry.color)) {
        warnings.push('`' + name + '[' + i + '].color` looks like it contains CSS declarations — badge background ignored.');
        entry.color = '';
      }
      if (entry.delay !== undefined && !(Number(entry.delay) >= 0)) {
        warnings.push('`' + name + '[' + i + '].delay` must be a positive number of milliseconds — ignored.');
        delete entry.delay;
      }
    });
  };
  checkEntries(cfg.lines, 'lines');
  checkEntries(cfg.line_pool, 'line_pool');
  checkEntries(cfg.easter_egg.lines, 'easter_egg.lines');

  if (cfg.line_pool.length && !cfg.line_count) {
    warnings.push('`line_pool` has ' + cfg.line_pool.length + ' entr' + (cfg.line_pool.length === 1 ? 'y' : 'ies') +
      ' but `line_count` is 0, so nothing is picked from it. Set e.g. `line_count: 1`.');
  }
  if (cfg.line_count > cfg.line_pool.length && cfg.line_pool.length) {
    warnings.push('`line_count` (' + cfg.line_count + ') is larger than `line_pool` (' + cfg.line_pool.length + ') — all pool entries are printed.');
  }

  if (cfg.build_date) {
    if (!core.parseDate(cfg.build_date)) {
      warnings.push('`build_date` "' + cfg.build_date + '" is not a date (expected "YYYY-MM-DD" or "YYYY-MM-DD HH:mm") — the days counter is disabled.');
      cfg.build_date = '';
    }
  } else if (cfg.show.days !== false) {
    warnings.push('`build_date` is empty, so the “' + '已运行 N 天' + '” segment is skipped. Set e.g. `build_date: \'2024-01-01\'`.');
  }

  if (cfg.show && typeof cfg.show !== 'object') cfg.show = Object.assign({}, DEFAULTS.show);
  for (const key of ['title', 'days', 'copyright', 'greeting']) {
    if (cfg.show[key] !== undefined && typeof cfg.show[key] !== 'boolean') {
      warnings.push('`show.' + key + '` must be true or false — using ' + (DEFAULTS.show[key] ? 'true' : 'false') + '.');
      cfg.show[key] = DEFAULTS.show[key];
    }
  }

  // info_card / post_info
  for (const [key, allowed] of [['info_card', core.INFO_FIELDS], ['post_info', core.POST_FIELDS]]) {
    const block = cfg[key];
    if (block.fields !== undefined && !Array.isArray(block.fields)) {
      warnings.push('`' + key + '.fields` must be a list — using the default.');
      block.fields = DEFAULTS[key].fields.slice();
    }
    (block.fields || []).forEach((f) => {
      if (!allowed.includes(f)) {
        warnings.push('`' + key + '.fields` has unknown field "' + f + '" (ignored). Available: ' + allowed.join(', '));
      }
    });
    if (block.fields) block.fields = block.fields.filter((f) => allowed.includes(f));
    if (block.enable !== undefined && typeof block.enable !== 'boolean') {
      warnings.push('`' + key + '.enable` must be true or false — using false.');
      block.enable = false;
    }
  }

  // easter egg
  const egg = cfg.easter_egg;
  if (egg.enable && !egg.lines.length) {
    warnings.push('`easter_egg.enable: true` but `easter_egg.lines` is empty — nothing will be printed by `window.' +
      (egg.command || 'ccb') + '()`.');
  }
  if (egg.command && !/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(egg.command)) {
    warnings.push('`easter_egg.command` "' + egg.command + '" is not a valid JS identifier — falling back to "ccb".');
    egg.command = 'ccb';
  }

  if (cfg.frequency === 'day' && cfg.once) {
    warnings.push('Both `frequency` and `once` are set — `frequency` wins.');
  }

  if (cfg.silence_console) {
    warnings.push('`silence_console: true` replaces console.log/warn/error/info with no-ops on every page — it also hides errors from every other script. Only enable it if that is really what you want.');
  }

  for (const key of ['pages', 'exclude_pages']) {
    (cfg[key] || []).forEach((entry) => {
      if (entry.indexOf('regex:') === 0) {
        try { new RegExp(entry.slice(6)); } catch (err) {
          warnings.push('`' + key + '` entry ' + JSON.stringify(entry) + ' is not a valid regex — ignored.');
        }
      }
    });
  }
}

module.exports = {
  DEFAULTS, ENUMS, PRESETS, METHODS, ENTRY_KEYS,
  loadConfig, deepMerge, resolveAutoLocale
};
