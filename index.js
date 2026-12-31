/*
 * hexo-console-banner — Hexo entry
 *
 * Hexo loads plugin files as plain scripts with a `hexo` variable in scope
 * (see hexo/dist/hexo/index.js → loadPlugin), so this file registers directly
 * instead of exporting a function.
 *
 * Registers:
 *   - routes    console-banner/{core.js,banner.js,config.js}
 *   - injects   config.js + core.js + defer banner.js at body_end (all pages)
 *   - console   `hexo cb [init|preview|check]`
 */

'use strict';

const fs = require('fs');
const path = require('path');
const { loadConfig } = require('./lib/config');
const core = require('./lib/core');
const PKG_VERSION = require('./package.json').version;

const LOG = '[console-banner]';
const ROUTE_DIR = 'console-banner';
const CORE_FILE = path.join(__dirname, 'lib', 'core.js');
const BANNER_FILE = path.join(__dirname, 'lib', 'banner.js');
const TEMPLATE_FILE = path.join(__dirname, '_config.yml');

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

function configScript(state) {
  const payload = Object.assign({}, state.cfg, {
    root: siteRoot(),
    version: PKG_VERSION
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

// ---------------------------------------------------------------- console
hexo.extend.console.register('cb', 'console-banner: show the effective config, scaffold it, preview or check it', {
  usage: '[init|preview|check]',
  arguments: [{ name: 'action', desc: 'init = write _config.console_banner.yml, preview = print the banner as plain text, check = calls + warnings' }]
}, function (args) {
  const argv = (args && args._) || [];
  const action = argv[0] || '';
  const st = getState(true);
  const cfg = st.cfg;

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

  if (action === 'preview') {
    const t = core.makeT(cfg.locale, cfg.locale_overrides);
    console.log('');
    console.log(core.renderPlain(cfg, t, { now: new Date() }));
    console.log('');
    const calls = core.buildCalls(cfg, t, { now: new Date() });
    hexo.log.info(LOG + ' ' + calls.length + ' console call(s): ' + calls.map((c) => c.method + (c.at ? '@' + c.at + 'ms' : '')).join(', '));
    if (st.warnings.length) hexo.log.warn(LOG + ' ' + st.warnings.length + ' config warning(s) — run `npx hexo cb` to see them.');
    return;
  }

  if (action === 'check') {
    const calls = core.buildCalls(cfg, core.makeT(cfg.locale, cfg.locale_overrides), { now: new Date() });
    hexo.log.info(LOG + ' calls: ' + calls.map((c) => c.kind + '/' + c.method).join(', '));
    hexo.log.info(LOG + ' segments: ' + (calls[0] && calls[0].segments ? calls[0].segments.map((s) => s.key).join(' → ') : '—'));
    if (!st.warnings.length) hexo.log.info(LOG + ' no problems found.');
    st.warnings.forEach((w) => hexo.log.warn(LOG + ' - ' + w));
    return;
  }

  // default: effective configuration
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
    return [
      { path: ROUTE_DIR + '/config.js', data: configScript(state) },
      { path: ROUTE_DIR + '/core.js', data: readAsset(CORE_FILE) },
      { path: ROUTE_DIR + '/banner.js', data: readAsset(BANNER_FILE) }
    ];
  });

  const root = siteRoot();
  const bodyTag =
    '<script src="' + root + ROUTE_DIR + '/config.js"></script>' +
    '<script src="' + root + ROUTE_DIR + '/core.js"></script>' +
    '<script defer src="' + root + ROUTE_DIR + '/banner.js"></script>';
  hexo.extend.injector.register('body_end', bodyTag, 'default');
}
