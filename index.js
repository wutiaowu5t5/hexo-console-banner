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
hexo.extend.console.register('cb', 'console-banner: show the effective config, scaffold it, preview or check the ASCII art', {
  usage: '[init|import|preview|check] [file] [target]',
  arguments: [{ name: 'action', desc: 'init = write _config.console_banner.yml, import <file> = save pasted art to source/_data/banner-art.txt, preview [file] = print the banner as plain text, check = art stats + warnings' }]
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
    hexo.log.info(LOG + ' wrote _config.console_banner.yml — fill in `author`, `build_date` and your own ASCII art (it wins over the console_banner: block in _config.yml).');
    return;
  }

  if (action === 'preview') {
    const file = argv[1];
    if (file) {
      try {
        cfg.art = fs.readFileSync(path.resolve(file), 'utf8').replace(/\r\n?/g, '\n').replace(/^\n+/, '').replace(/\s+$/, '');
      } catch (err) {
        hexo.log.error(LOG + ' could not read ' + file + ': ' + (err.code || err.message));
        return;
      }
    }
    const t = core.makeT(cfg.locale, cfg.locale_overrides);
    console.log('');
    console.log(core.renderPlain(cfg, t, { now: new Date() }));
    console.log('');
    const calls = core.buildCalls(cfg, t, { now: new Date() });
    hexo.log.info(LOG + ' ' + calls.length + ' console call(s): ' + calls.map((c) => c.method + (c.at ? '@' + c.at + 'ms' : '')).join(', '));
    if (st.warnings.length) hexo.log.warn(LOG + ' ' + st.warnings.length + ' config warning(s) — run `npx hexo cb` to see them.');
    return;
  }

  if (action === 'import') {
    const src = argv[1];
    if (!src) {
      hexo.log.error(LOG + ' usage: npx hexo cb import <file.txt> [target]');
      hexo.log.info(LOG + ' reads the text (e.g. the block you copied from https://patorjk.com/software/taag/), trims blank edges,');
      hexo.log.info(LOG + ' writes it to source/_data/banner-art.txt (or the target you pass) and prints the art_file line to use.');
      return;
    }
    const baseDir = hexo.base_dir || process.cwd();
    let text;
    try {
      text = fs.readFileSync(path.resolve(baseDir, src), 'utf8');
    } catch (err) {
      hexo.log.error(LOG + ' could not read ' + src + ': ' + (err.code || err.message));
      return;
    }
    const art = core.normalizeArt(text);
    if (!art.trim()) {
      hexo.log.error(LOG + ' ' + src + ' is empty — nothing to import.');
      return;
    }
    const target = argv[2] || 'source/_data/banner-art.txt';
    const dest = path.resolve(baseDir, target);
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, art + '\n');
    const stats = core.artStats(art);
    hexo.log.info(LOG + ' wrote ' + target + ' — ' + stats.lines + ' line(s), widest ' + stats.width + ' column(s), ' +
      stats.tabs + ' tab line(s), ' + stats.nonAscii + ' non-ASCII char(s).');
    if (stats.tabs) hexo.log.warn(LOG + ' the art contains tab characters — replace them with spaces or the columns will shift.');
    if (stats.nonAscii) hexo.log.warn(LOG + ' the art contains non-ASCII characters — most fonts draw them double width and the drawing will skew.');
    if (stats.width > 150) hexo.log.warn(LOG + ' ' + stats.width + ' columns is wide — narrow DevTools windows will wrap it.');
    hexo.log.info(LOG + ' now set in _config.yml (or _config.console_banner.yml):');
    hexo.log.info(LOG + '   console_banner:');
    hexo.log.info(LOG + '     art_file: ' + target.replace(/\\/g, '/'));
    hexo.log.info(LOG + ' (an inline `art: |2` block works too, but every art line needs the same indentation — art_file has no such trap)');
    return;
  }

  if (action === 'check') {
    const stats = core.artStats(cfg.art);
    const calls = core.buildCalls(cfg, core.makeT(cfg.locale, cfg.locale_overrides), { now: new Date() });
    hexo.log.info(LOG + ' art: ' + stats.lines + ' line(s), widest ' + stats.width + ' column(s), ' + stats.tabs + ' tab line(s), ' + stats.nonAscii + ' non-ASCII char(s)');
    hexo.log.info(LOG + ' calls: ' + calls.map((c) => c.kind + '/' + c.method).join(', '));
    if (stats.width > 150 && stats.width <= 200) hexo.log.warn(LOG + ' the art is ' + stats.width + ' columns wide — fine on a 1080p/1440p monitor, it will wrap on a narrow DevTools dock.');
    if (!st.warnings.length) hexo.log.info(LOG + ' no problems found.');
    st.warnings.forEach((w) => hexo.log.warn(LOG + ' - ' + w));
    return;
  }

  // default: effective configuration
  const view = Object.assign({}, cfg);
  const stats = core.artStats(cfg.art);
  view.art = '(resolved: ' + stats.lines + ' lines · widest ' + stats.width + ' columns) — run `npx hexo cb preview` to see it';
  hexo.log.info('Effective configuration (' + (cfg.enable ? 'enabled' : 'disabled') + ', v' + PKG_VERSION + '):');
  console.log(JSON.stringify(view, null, 2));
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
