# Changelog

## 0.1.0 — 2026-12-31

First release — extracts the hand-written `source/js/console.js` banner into a configurable Hexo plugin.

### Features

- **Banner = title + ASCII art + uptime + copyright**, each switchable (`show.title / art / days / copyright`).
- `build_date` (any `YYYY-MM-DD[ HH:mm]` style) drives the "running for N days" counter; future dates clamp to 0.
- **ASCII art sources**: inline `art: |` block, or `art_file` (a `.txt` under the site root; wins over `art`); a bundled
  sample art is used when neither is set. README lists where to generate art (TAAG, asciiart.eu, fsymbols,
  ascii-art-generator, TextArt, Emoji Combos, figlet CLI).
- **`lines[]`**: coloured console entries with `badge` (pill) / `text` / `color` / `text_color` / `type`
  (log | info | warn | error | debug) / `delay`; a bare string is shorthand for a text-only line.
- `footer`, `delay_step`, `{author}` / `{year}` / `{days}` placeholders in title, copyright, line text, badge, footer.
- **Colour presets** `classic | cyber | rainbow | sunset | mono`, per-slot overrides (`colors.title/art/days/meta/badge`).
- **Scope**: `pages` whitelist (`/`, `/about/`, `/archives/*`, `regex:^/posts/`) + `exclude_pages` (wins), `skip_localhost`,
  `once` (sessionStorage).
- **`silence_console`** (default off) — replaces console methods after printing, the old `console.js` behaviour as an
  opt-in with a build warning.
- **i18n** `zh-CN | en | auto` (follows `hexo.config.language`), `locale_overrides`.
- **Console commands**: `hexo cb` (effective config + warnings), `hexo cb preview [file]` (plain-text render),
  `hexo cb check` (art stats + warnings), `hexo cb init` (write `_config.console_banner.yml`),
  `hexo cb import <file.txt> [target]` (normalise pasted art → `source/_data/banner-art.txt`, print the `art_file:` line).
- **YAML indentation help**: docs and template explain that an inline art block needs `art: |2` (a plain `art: |`
  breaks on the art's varying leading spaces), and a failed parse of `_config.console_banner.yml` now hints at `|2` /
  `art_file` instead of only reporting the YAML error.
- **Validation with warnings**: unknown keys, enum fallbacks, invalid `build_date`, art tabs / non-ASCII / > 200
  columns, CSS declarations in colour fields, bad regex in `pages`.
- `debug` (also `localStorage.ccb_debug = '1'` / `?ccb_debug`) logs why a page was skipped.

### Internal

- Pure logic in `lib/core.js` (UMD): `parseDate`, `daysSince`, `makeT`, `headerSegments`, `headerCall`, `lineCall`,
  `buildCalls`, `renderPlain`, `pathMatches`, `pagesAllowed`, `isLocalHost`, `shouldRun`, `artStats`.
- `lib/config.js`: defaults + presets + two-layer merge (`_config.yml` → `_config.console_banner.yml`).
- `test/core.test.js` + `test/config.test.js` (node:test, 38 cases); CI workflow on Node 18/20/22/24.
- Runtime `lib/banner.js` is a ~70-line classic script; assets served by a generator as
  `console-banner/{config.js,core.js,banner.js}` at `body_end`.
