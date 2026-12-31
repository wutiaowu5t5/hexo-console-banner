/*
 * hexo-console-banner — Hexo entry
 *
 * Hexo loads plugin files as plain scripts with a `hexo` variable in scope
 * (see hexo/dist/hexo/index.js → loadPlugin), so this file registers directly
 * instead of exporting a function.
 *
 * Registers:
 *   - routes    console-banner/{core.js,banner.js,config.js} (+ posts.json when post_info is on)
 *   - injects   config.js + core.js + defer banner.js at body_end (all pages)
 *   - console   `hexo cb [init|preview|check|schema] [--json] [--page=/path/]`
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadConfig } = require('./lib/config');
const core = require('./lib/core');
const PKG_VERSION = require('./package.json').version;

const LOG = '[console-banner]';
const ROUTE_DIR = 'console-banner';
const CORE_FILE = path.join(__dirname, 'lib', 'core.js');
const BANNER_FILE = path.join(__dirname, 'lib', 'banner.js');
const TEMPLATE_FILE = path.join(__dirname, '_config.yml');
const SCHEMA_FILE = path.join(__dirname, 'schema', 'config.schema.json');

function readAsset(file) {
  return fs.readFileSync(file, 'utf8');
}

// safe to embed inside <script>
function jsString(value) {
  return JSON.stringify(value).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
}

function siteRoot() {
  const root = String((hexo.config && hexo.config.root) || '/');
  return root.slice(-1) === '/' ? root : root + '/';
}

function configScript(cfg, build) {
  const payload = Object.assign({}, cfg, {
    root: siteRoot(),
    version: PKG_VERSION,
    build: build || {}
  });
  return 'window.__CCB_CONFIG__=' + jsString(payload) + ';';
}

let state = null;

function getState(reload) {
  if (!state || reload) {
    const { cfg, warnings } = loadConfig(hexo);
    state = { cfg, warnings };
  }
  return state;
}

// ---------------------------------------------------------------- build info
let commitCache;
function gitCommit() {
  if (commitCache !== undefined) return commitCache;
  commitCache = '';
  try {
    const baseDir = hexo.base_dir || process.cwd();
    if (fs.existsSync(path.join(baseDir, '.git'))) {
      commitCache = String(execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
        cwd: baseDir, stdio: ['ignore', 'pipe', 'ignore'], timeout: 4000
      }) || '').trim();
    }
  } catch (err) { commitCache = ''; }
  return commitCache;
}

function themeName() {
  try {
    if (hexo.config && hexo.config.theme) return String(hexo.config.theme);
    if (hexo.theme && hexo.theme.config && hexo.theme.config.name) return String(hexo.theme.config.name);
  } catch (err) { /* ignore */ }
  return '';
}

function hexoVersion() {
  try {
    return hexo.version || require('hexo/package.json').version;
  } catch (err) { return hexo.version || ''; }
}

function toDate(value) {
  if (!value) return null;
  try {
    const d = value.toDate ? value.toDate() : new Date(value.valueOf ? value.valueOf() : value);
    return isNaN(d.getTime()) ? null : d;
  } catch (err) { return null; }
}

function tagNames(tags) {
  try {
    if (!tags) return [];
    const list = typeof tags.toArray === 'function' ? tags.toArray() : tags;
    if (Array.isArray(list)) return list.map((tag) => (typeof tag === 'string' ? tag : tag && tag.name)).filter(Boolean);
  } catch (err) { /* ignore */ }
  return [];
}

// hexo.locals is only populated once the database is loaded (generate / server);
// `hexo cb` runs earlier, so fall back to the on-disk db.json snapshot.
function postsFromDb() {
  try {
    const file = path.join(hexo.base_dir || process.cwd(), 'db.json');
    if (!fs.existsSync(file)) return [];
    const raw = JSON.parse(fs.readFileSync(file, 'utf8'));
    const models = (raw && raw.models) || {};
    const posts = models.Post;
    if (!Array.isArray(posts) || !posts.length) return [];
    const tagById = {};
    (models.Tag || []).forEach((tag) => { tagById[String(tag._id)] = tag.name; });
    return posts.filter((post) => post && post.published !== false).map((post) => ({
      title: post.title || '',
      path: post.path || '',
      content: post.content || '',
      updated: post.updated,
      date: post.date,
      tags: Array.isArray(post.tags) ? post.tags.map((id) => tagById[String(id)]).filter(Boolean) : []
    }));
  } catch (err) { return []; }
}

// { title, path, content, updated: Date|null, date: Date|null, tags: string[] }
function sitePosts() {
  let list = [];
  try {
    const locals = hexo.locals && hexo.locals.get ? hexo.locals.get('posts') : null;
    if (locals) list = typeof locals.toArray === 'function' ? locals.toArray() : Array.prototype.slice.call(locals);
  } catch (err) { list = []; }
  const source = list.length ? list : postsFromDb();
  return source.map((post) => ({
    title: post.title || '',
    path: String(post.path || ''),
    content: post.content || '',
    updated: toDate(post.updated) || toDate(post.date),
    tags: tagNames(post.tags)
  }));
}

// Build information for `info_card` + `{version}` / `{commit}` / `{build_time}`.
function buildInfo() {
  const posts = sitePosts();
  let latest = '';
  posts.forEach((post) => {
    if (!post.updated) return;
    const s = core.formatDate(post.updated);
    if (!latest || s > latest) latest = s;
  });
  return {
    version: PKG_VERSION,
    hexo: hexoVersion(),
    theme: themeName(),
    node: process.version,
    build_time: core.formatDateTime(new Date()),
    posts: posts.length,
    last_updated: latest,
    commit: gitCommit()
  };
}

// Per-post info for the `post_info` line (served as console-banner/posts.json).
function postsMap() {
  const map = {};
  sitePosts().forEach((post) => {
    const rel = post.path.replace(/^\/+/, '');
    if (!rel) return;
    const words = core.countWords(post.content);
    map['/' + rel] = {
      title: post.title,
      words: words,
      reading: core.readingMinutes(words),
      tags: post.tags || [],
      updated: post.updated ? core.formatDate(post.updated) : ''
    };
  });
  return map;
}

// ---------------------------------------------------------------- console
hexo.extend.console.register('cb', 'console-banner: show the effective config, scaffold it, preview or check it', {
  usage: '[init|preview|check|schema] [--json] [--page=/path/]',
  arguments: [{ name: 'action', desc: 'init = write _config.console_banner.yml, preview = print the banner as plain text, check = calls + warnings, schema = print the JSON-schema path' }],
  options: [
    { name: '--json', desc: 'machine-readable output' },
    { name: '--page', desc: 'evaluate `pages` / `exclude_pages` for this path, e.g. --page=/about/' }
  ]
}, function (args) {
  const argv = (args && args._) || [];
  const action = argv[0] || '';
  const asJson = !!(args && args.json);
  const page = args && args.page ? String(args.page) : '';
  const st = getState(true);
  const cfg = st.cfg;
  const build = buildInfo();
  const previewCfg = Object.assign({}, cfg, { build });
  const t = core.makeT(cfg.locale, cfg.locale_overrides);
  const now = new Date();

  if (action === 'init') {
    const dest = path.join(hexo.base_dir || process.cwd(), '_config.console_banner.yml');
    if (fs.existsSync(dest)) {
      hexo.log.warn(LOG + ' _config.console_banner.yml already exists — edit it (or delete it and run `hexo cb init` again).');
      return;
    }
    fs.writeFileSync(dest, readAsset(TEMPLATE_FILE));
    hexo.log.info(LOG + ' wrote _config.console_banner.yml — fill in `author`, `build_date` and your own `lines` (it wins over the console_banner: block in _config.yml).');
    return;
  }

  if (action === 'schema') {
    hexo.log.info(LOG + ' JSON schema: ' + SCHEMA_FILE);
    hexo.log.info(LOG + ' add this line at the top of _config.console_banner.yml to get editor validation:');
    hexo.log.info('  # yaml-language-server: $schema=' + path.relative(hexo.base_dir || process.cwd(), SCHEMA_FILE).replace(/\\/g, '/'));
    return;
  }

  if (action === 'preview') {
    const calls = core.buildCalls(previewCfg, t, { now });
    const gate = page ? core.shouldRun(page, '', previewCfg, siteRoot()) : { ok: true, reason: '' };
    if (asJson) {
      console.log(JSON.stringify({
        page: page || null,
        allowed: gate.ok,
        reason: gate.reason,
        calls,
        warnings: st.warnings
      }, null, 2));
      return;
    }
    if (page && !gate.ok) {
      hexo.log.warn(LOG + ' the banner would be skipped on ' + page + ' (reason: ' + gate.reason + ')');
    }
    console.log('');
    console.log(core.renderPlain(previewCfg, t, { now }));
    console.log('');
    hexo.log.info(LOG + ' ' + calls.length + ' console call(s): ' + calls.map((c) => c.method + (c.at ? '@' + c.at + 'ms' : '')).join(', '));
    if (st.warnings.length) hexo.log.warn(LOG + ' ' + st.warnings.length + ' config warning(s) — run `npx hexo cb` to see them.');
    return;
  }

  if (action === 'check') {
    const calls = core.buildCalls(previewCfg, t, { now });
    const gate = page ? core.shouldRun(page, '', previewCfg, siteRoot()) : { ok: true, reason: '' };
    if (asJson) {
      console.log(JSON.stringify({
        version: PKG_VERSION,
        build,
        calls: calls.map((c) => ({ kind: c.kind, method: c.method, at: c.at })),
        page: page ? { path: page, allowed: gate.ok, reason: gate.reason } : null,
        warnings: st.warnings
      }, null, 2));
      return;
    }
    hexo.log.info(LOG + ' calls: ' + calls.map((c) => c.kind + '/' + c.method).join(', '));
    hexo.log.info(LOG + ' segments: ' + (calls[0] && calls[0].segments ? calls[0].segments.map((s) => s.key).join(' → ') : '—'));
    if (page) hexo.log.info(LOG + ' page ' + page + ': ' + (gate.ok ? 'printed' : 'skipped (' + gate.reason + ')'));
    if (!st.warnings.length) hexo.log.info(LOG + ' no problems found.');
    st.warnings.forEach((w) => hexo.log.warn(LOG + ' - ' + w));
    return;
  }

  // default: effective configuration
  if (asJson) {
    console.log(JSON.stringify({ version: PKG_VERSION, config: cfg, build, warnings: st.warnings }, null, 2));
    return;
  }
  hexo.log.info('Effective configuration (' + (cfg.enable ? 'enabled' : 'disabled') + ', v' + PKG_VERSION + '):');
  console.log(JSON.stringify(cfg, null, 2));
  if (st.warnings.length) {
    hexo.log.warn('Warnings:');
    st.warnings.forEach((w) => hexo.log.warn('  - ' + w));
  } else {
    hexo.log.info('No configuration warnings.');
  }
});

// ------------------------------------------------------------------ setup
const st = getState(true);
const cfg = st.cfg;

if (!cfg.enable) {
  hexo.log.info(LOG + ' disabled (enable: false)');
} else {
  if (st.warnings.length) hexo.log.warn(st.warnings.join('\n' + LOG + ' '));

  // A generator, not hexo.route.set() at load time — hexo's _routerRefresh()
  // drops every route that existed before the generators ran.
  hexo.extend.generator.register('console-banner', function () {
    const build = buildInfo();
    const routes = [
      { path: ROUTE_DIR + '/config.js', data: configScript(cfg, build) },
      { path: ROUTE_DIR + '/core.js', data: readAsset(CORE_FILE) },
      { path: ROUTE_DIR + '/banner.js', data: readAsset(BANNER_FILE) }
    ];
    if (cfg.post_info && cfg.post_info.enable) {
      routes.push({ path: ROUTE_DIR + '/posts.json', data: JSON.stringify(postsMap()) });
    }
    return routes;
  });

  const root = siteRoot();
  const bodyTag =
    '<script src="' + root + ROUTE_DIR + '/config.js"></script>' +
    '<script src="' + root + ROUTE_DIR + '/core.js"></script>' +
    '<script defer src="' + root + ROUTE_DIR + '/banner.js"></script>';
  hexo.extend.injector.register('body_end', bodyTag, 'default');
}
