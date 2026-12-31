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
  classic: { title: '#39c5bb', art: '', days: '#39c5bb', meta: '#39c5bb' },
  cyber: { title: '#00e5ff', art: '#39ff14', days: '#00e5ff', meta: '#8b949e' },
  rainbow: { title: '#ff79c6', art: '#bd93f9', days: '#50fa7b', meta: '#f1fa8c' },
  sunset: { title: '#ffb86c', art: '#ff79c6', days: '#ff5555', meta: '#f8f8f2' },
  mono: { title: '#c9d1d9', art: '#8b949e', days: '#c9d1d9', meta: '#8b949e' }
};

const DEFAULT_ART_FILE = path.join(__dirname, 'default-art.txt');

const DEFAULTS = {
  enable: true,

  // ---------- content ----------
  title: '',              // '' = localized default; {author} / {year} interpolated
  author: '',             // shown in the default title + copyright
  build_date: '',         // 'YYYY-MM-DD' or 'YYYY-MM-DD HH:mm' → “已运行 N 天”
  copyright: '',          // '' = localized default '©{year} By {author}'
  art: '',                // ASCII art text; '' = the bundled sample art
  art_file: '',           // path (site root relative) to a .txt — wins over `art`
  lines: [
    { badge: 'NCC2-036', text: '调用前置摄像头拍照成功，识别为「客人」', color: '#10bcc0' },
    { badge: 'WELCOME', text: '欢迎光临', color: '#23c682' },
    { badge: '⚡ Powered by Nanami Kento', text: '你正在访问 Nanami Kento 的 Blog', color: '#f0ad4e', type: 'warn' },
    { badge: 'W23-12', text: '系统监测到你已打开控制台', color: '#4f90d9' },
    { badge: 'S013-782', text: '你现在正处于监控中', color: '#d9534f', type: 'warn' }
  ],
  footer: '',             // optional extra console line at the very end
  delay_step: 0,          // ms between successive console calls

  // ---------- what to print ----------
  show: { title: true, art: true, days: true, copyright: true },

  // ---------- colours ----------
  colors: {
    preset: 'classic',    // classic | cyber | rainbow | sunset | mono
    title: '',            // any CSS colour; filled by the preset unless set here
    art: '',              // '' = leave the art uncoloured (browser default)
    days: '',
    meta: '',
    badge: '#10bcc0'      // default badge background for `lines[]` without `color`
  },

  // ---------- where ----------
  pages: [],              // include whitelist; empty = every page ('/', '/about/', '/archives/*', 'regex:^/posts/')
  exclude_pages: [],      // e.g. ['/about/']
  skip_localhost: false,  // do not print on localhost / 127.0.0.1 / LAN addresses
  once: false,            // print once per browser session (sessionStorage)
  silence_console: false, // ⚠ replaces console.log/warn/error/info with no-ops after printing

  // ---------- misc ----------
  locale: 'zh-CN',        // zh-CN | en | auto (= hexo.config.language)
  locale_overrides: {},   // { "daysLabel": "已运行", "title": "…" }
  debug: false            // also localStorage.ccb_debug = '1' or ?ccb_debug
};

const ENUMS = {
  locale: ['zh-CN', 'en', 'auto']
};
const METHODS = ['log', 'info', 'warn', 'error', 'debug'];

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
      // the #1 cause: an `art: |` block whose lines have different leading
      // indentation (ASCII art almost always does) — YAML then cannot find the
      // block's base indent. |2 fixes it, art_file avoids YAML altogether.
      if (/bad indentation|indentation/i.test(String(err.message || ''))) {
        warnings.push('Hint: ASCII art inside a YAML `|` block must use the same indentation on every line. ' +
          'Use `art: |2` (explicit indentation indicator) and indent every art line by exactly that many extra spaces, ' +
          'or put the art in a .txt and use `art_file: source/_data/banner-art.txt` (`npx hexo cb import <file>`).');
      }
    }
  }

  const userCfg = deepMerge(fromMain || {}, fromFile);
  const cfg = normalize(deepMerge(DEFAULTS, userCfg));
  validate(cfg, userCfg, baseDir, warnings);
  resolveArt(cfg, baseDir, warnings);

  if (cfg.locale === 'auto') cfg.locale = resolveAutoLocale(hexo.config && hexo.config.language);

  return { cfg, warnings };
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
  cfg.art_file = cfg.art_file === null || cfg.art_file === undefined ? '' : String(cfg.art_file).trim();
  if (cfg.art === null || cfg.art === undefined) cfg.art = '';
  else if (typeof cfg.art !== 'string') cfg.art = String(cfg.art);

  // lines: a plain string becomes { text }, `false`/null entries are dropped later
  if (typeof cfg.lines === 'string') cfg.lines = cfg.lines.split('\n');
  if (!Array.isArray(cfg.lines)) cfg.lines = DEFAULTS.lines.slice();
  cfg.lines = cfg.lines.map((entry) => {
    if (typeof entry === 'string') return { text: entry };
    if (!isObject(entry)) return null;
    const out = {};
    if (entry.badge !== undefined && entry.badge !== null && entry.badge !== '') out.badge = String(entry.badge);
    if (entry.text !== undefined && entry.text !== null && entry.text !== '') out.text = String(entry.text);
    if (entry.color) out.color = String(entry.color).trim();
    if (entry.text_color) out.text_color = String(entry.text_color).trim();
    if (entry.type) out.type = String(entry.type).trim().toLowerCase();
    if (entry.delay !== undefined && entry.delay !== null && entry.delay !== '') out.delay = toNum(entry.delay, undefined);
    return out;
  }).filter((entry) => entry && (entry.badge || entry.text));

  cfg.delay_step = Math.max(0, toNum(cfg.delay_step, 0));
  if (typeof cfg.pages === 'string') cfg.pages = [cfg.pages];
  if (!Array.isArray(cfg.pages)) cfg.pages = [];
  cfg.pages = cfg.pages.map((p) => String(p).trim()).filter(Boolean);
  if (typeof cfg.exclude_pages === 'string') cfg.exclude_pages = [cfg.exclude_pages];
  if (!Array.isArray(cfg.exclude_pages)) cfg.exclude_pages = [];
  cfg.exclude_pages = cfg.exclude_pages.map((p) => String(p).trim()).filter(Boolean);

  if (!isObject(cfg.show)) cfg.show = Object.assign({}, DEFAULTS.show);
  if (!isObject(cfg.colors)) cfg.colors = Object.assign({}, DEFAULTS.colors);
  if (!isObject(cfg.locale_overrides)) cfg.locale_overrides = {};
  if (typeof cfg.colors.preset === 'string') cfg.colors.preset = cfg.colors.preset.trim().toLowerCase();
  for (const role of ['title', 'art', 'days', 'meta', 'badge']) {
    if (cfg.colors[role] === undefined || cfg.colors[role] === null) cfg.colors[role] = '';
    else cfg.colors[role] = String(cfg.colors[role]).trim();
  }
  if (cfg.debug === undefined) cfg.debug = false;
  return cfg;
}

// Colours, build date, lines, art file — everything that needs a warning.
function validate(cfg, userCfg, baseDir, warnings) {
  const unknown = (obj, defaults, prefix) => {
    if (!isObject(obj)) return;
    for (const key of Object.keys(obj)) {
      if (!(key in defaults)) warnings.push('Unknown option `' + (prefix ? prefix + '.' : '') + key + '` (ignored).');
      else if (isObject(defaults[key]) && isObject(obj[key])) unknown(obj[key], defaults[key], (prefix ? prefix + '.' : '') + key);
    }
  };
  unknown(userCfg, DEFAULTS, '');

  for (const [key, allowed] of Object.entries(ENUMS)) {
    if (!allowed.includes(cfg[key])) {
      warnings.push('`' + key + '` must be one of ' + allowed.join(' | ') + ' (got ' + JSON.stringify(cfg[key]) + '), falling back to "' + DEFAULTS[key] + '".');
      cfg[key] = DEFAULTS[key];
    }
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
      for (const role of ['title', 'art', 'days', 'meta']) {
        if (!(role in userColors)) colors[role] = preset[role];
      }
    }
  }
  for (const role of ['title', 'art', 'days', 'meta', 'badge']) {
    const value = String(colors[role] || '');
    if (value && /[;{}<>]/.test(value)) {
      warnings.push('`colors.' + role + '` looks like it contains CSS declarations (got ' + JSON.stringify(value) + ') — use a plain colour such as "#39c5bb".');
      colors[role] = '';
    }
  }

  // lines
  (cfg.lines || []).forEach((entry, i) => {
    if (entry.type && !METHODS.includes(entry.type)) {
      warnings.push('`lines[' + i + '].type` must be one of ' + METHODS.join(' | ') + ' (got "' + entry.type + '") — using log.');
      entry.type = 'log';
    }
    if (entry.color && /[;{}<>]/.test(entry.color)) {
      warnings.push('`lines[' + i + '].color` looks like it contains CSS declarations — badge background ignored.');
      entry.color = '';
    }
    if (entry.delay !== undefined && !(Number(entry.delay) >= 0)) {
      warnings.push('`lines[' + i + '].delay` must be a positive number of milliseconds — ignored.');
      delete entry.delay;
    }
  });

  if (cfg.build_date) {
    if (!core.parseDate(cfg.build_date)) {
      warnings.push('`build_date` "' + cfg.build_date + '" is not a date (expected "YYYY-MM-DD" or "YYYY-MM-DD HH:mm") — the days counter is disabled.');
      cfg.build_date = '';
    }
  } else if (cfg.show.days !== false) {
    warnings.push('`build_date` is empty, so the “' + '已运行 N 天' + '” segment is skipped. Set e.g. `build_date: \'2024-01-01\'`.');
  }

  if (cfg.show && typeof cfg.show !== 'object') cfg.show = Object.assign({}, DEFAULTS.show);
  for (const key of ['title', 'art', 'days', 'copyright']) {
    if (cfg.show[key] !== undefined && typeof cfg.show[key] !== 'boolean') {
      warnings.push('`show.' + key + '` must be true or false — using true.');
      cfg.show[key] = true;
    }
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

function resolveArt(cfg, baseDir, warnings) {
  let art = '';
  const file = cfg.art_file;
  if (file) {
    const abs = path.isAbsolute(file) ? file : path.join(baseDir, file);
    try {
      art = fs.readFileSync(abs, 'utf8');
      if (!art.trim()) {
        warnings.push('`art_file` "' + file + '" is empty — falling back to `art` / the bundled sample.');
        art = '';
      }
    } catch (err) {
      warnings.push('`art_file` "' + file + '" could not be read (' + (err.code || err.message) + ') — falling back to `art` / the bundled sample.');
    }
  }
  if (!art && cfg.art.trim()) art = cfg.art;
  if (!art) {
    try {
      art = fs.readFileSync(DEFAULT_ART_FILE, 'utf8');
    } catch (err) {
      warnings.push('The bundled sample art (lib/default-art.txt) is missing from the package.');
    }
  }
  cfg.art = String(art || '').replace(/\r\n?/g, '\n').replace(/^\n+/, '').replace(/\s+$/, '');

  const stats = core.artStats(cfg.art);
  if (!stats.lines && cfg.show.art !== false) {
    warnings.push('No ASCII art: `art`, `art_file` and the bundled sample are all empty. See the README → “Where to get the ASCII art”.');
  }
  if (stats.tabs) {
    warnings.push('The ASCII art contains tab characters on ' + stats.tabs + ' line(s) — tabs render at different widths in different consoles; replace them with spaces.');
  }
  if (stats.width > 200) {
    warnings.push('The widest art line is ' + stats.width + ' columns — terminals narrower than that will wrap it. Aim for ~150 columns or fewer.');
  }
  if (stats.nonAscii) {
    warnings.push('The ASCII art contains ' + stats.nonAscii + ' non-ASCII character(s) — most fonts draw them double width, which breaks the alignment.');
  }
}

module.exports = {
  DEFAULTS, ENUMS, PRESETS, METHODS, DEFAULT_ART_FILE,
  loadConfig, deepMerge, resolveAutoLocale
};
