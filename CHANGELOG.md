# Changelog

## 0.1.0 — 2026-12-31

First release — extracts the hand-written `source/js/console.js` console banner into a configurable Hexo plugin.

### Features

- **Banner** = title + uptime counter + copyright, each switchable (`show.title / days / copyright`).
- `build_date` (any `YYYY-MM-DD[ HH:mm]` style) drives the "running for N days" counter; future dates clamp to 0.
- **`lines[]`**: coloured console entries with `badge` (pill) / `text` / `color` / `text_color` / `type`
  (log | info | warn | error | debug) / `delay`; a bare string is shorthand for a text-only line.
- `footer`, `delay_step`, `{author}` / `{year}` / `{days}` placeholders in title, copyright, line text, badge, footer.
- **Colour presets** `classic | cyber | rainbow | sunset | mono`, per-slot overrides (`colors.title/days/meta/badge`).
- **Scope**: `pages` whitelist (`/`, `/about/`, `/archives/*`, `regex:^/posts/`) + `exclude_pages` (wins), `skip_localhost`,
  `once` (sessionStorage).
- **`silence_console`** (default off) — replaces console methods after printing, the old `console.js` behaviour as an
  opt-in with a build warning.
- **i18n** `zh-CN | en | auto` (follows `hexo.config.language`), `locale_overrides`.
- **Console commands**: `hexo cb` (effective config + warnings), `hexo cb preview` (plain-text render),
  `hexo cb check` (console calls + warnings), `hexo cb init` (write `_config.console_banner.yml`).
- **Validation with warnings**: unknown keys, enum fallbacks, invalid `build_date`, CSS declarations in colour
  fields, bad regex in `pages`, `silence_console: true`.
- `debug` (also `localStorage.ccb_debug = '1'` / `?ccb_debug`) logs why a page was skipped.

### Internal

- Pure logic in `lib/core.js` (UMD): `parseDate`, `daysSince`, `makeT`, `headerSegments`, `headerCall`, `lineCall`,
  `buildCalls`, `renderPlain`, `pathMatches`, `pagesAllowed`, `isLocalHost`, `shouldRun`.
- `lib/config.js`: defaults + presets + two-layer merge (`_config.yml` → `_config.console_banner.yml`).
- `test/core.test.js` + `test/config.test.js` (node:test, 35 cases); CI workflow on Node 18/20/22/24.
- Runtime `lib/banner.js` is a ~70-line classic script; assets served by a generator as
  `console-banner/{config.js,core.js,banner.js}` at `body_end`.

### Later edits (still 0.1.0, unpublished at the time)

- Removed the ASCII-art feature entirely (`art`, `art_file`, `show.art`, `colors.art`, `lib/default-art.txt`,
  `hexo cb import`, the art width / tab / non-ASCII warnings). The banner is now title + uptime + copyright + `lines[]`.
  Old configs that still carry `art` / `art_file` get an `Unknown option` warning and the keys are ignored.
