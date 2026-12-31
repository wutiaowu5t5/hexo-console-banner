# Changelog

## 0.2.0 — 2026-12-31

Everything in the "what else could this plugin do" list, in one release.

### Added

- **Greeting line** — `show.greeting: true` prints a time-of-day greeting; `{greeting}` and `{festival}`
  placeholders; 13 built-in festivals (`festivals:` extends / removes days, `false` removes one).
- **Per-character title gradient** — `colors.gradient: rainbow | sunset | cyber | neon | fire | ocean`
  and `colors.gradient_stops: [...]`; the title is split into one `%c` segment per character.
- **Rotating lines** — `line_pool` + `line_mode: random | daily` + `line_count`; `daily` is a stable
  hash of the date, `random` uses `Math.random` (injectable for tests).
- **Build-info card** — `info_card.enable` → `console.table` with Hexo version / theme / Node /
  build time / post count / last update (`info_card.fields`, `info_card.title`).
- **Post info line** — `post_info.enable` → on post pages one extra line (title / words / reading
  time / tags / updated) read from the generated `console-banner/posts.json`.
- **Console API + easter egg** — `window.ccb()` prints `easter_egg.lines`, `easter_egg.command`
  adds a second global name, `easter_egg.konami` listens for the Konami code,
  `ccb.addLine()` / `ccb.addLines()` / `ccb.print()` / `ccb.lines()` / `ccb.config` / `ccb.version`.
- **Collapsed group** — `group: label` wraps the whole banner in `console.groupCollapsed()` … `console.groupEnd()`.
- **Clickable links** — `lines[].url` (a url-only entry works too).
- **Frequency** — `frequency: always | session | day`; the legacy `once: true` still works (and warns).
- **`devtools_only`** — print only once DevTools is open (style-argument probe + polling).
- **Build placeholders** — `{version}` `{commit}` `{build_time}` resolved from build info.
- **CLI** — `hexo cb --json`, `hexo cb preview --page=/path/`, `hexo cb check --page=/path/`,
  `hexo cb schema`; build info falls back to `db.json` when the database is not loaded yet.
- **JSON Schema** — `schema/config.schema.json` (draft-07) for editor completion + validation.
- **Removed-key hints** — `art` / `art_file` / `show.art` / `colors.art` now explain that the
  ASCII-art feature is gone instead of a generic "unknown option".

### Changed

- `lib/banner.js` grew a call emitter that understands `console.table`, `groupCollapsed` /
  `groupEnd`, and registers `window.ccb` even when the page is skipped.
- `lib/config.js` normalises `line_pool` / `easter_egg.lines` with the same entry normaliser as
  `lines`, skips "unknown option" checks inside `festivals` / `locale_overrides` (user-defined maps),
  and validates the new enums (`line_mode`, `frequency`), `colors.gradient`, `info_card.fields`,
  `post_info.fields` and `easter_egg.command`.
- `index.js` computes build info + `posts.json` per generate (not per plugin load) and exposes
  `hexo cb schema`.
- Tests: 35 → 62 `node:test` cases.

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
- `debug` (also `localStorage.ccb_debug = '1'` / `?ccb_debug`) logs why a page was skipped.

### Internal

- Pure logic in `lib/core.js` (UMD): `parseDate`, `daysSince`, `makeT`, `headerSegments`, `headerCall`, `lineCall`,
  `buildCalls`, `renderPlain`, `pathMatches`, `pagesAllowed`, `isLocalHost`, `shouldRun`.
- `lib/config.js`: defaults + presets + two-layer merge (`_config.yml` → `_config.console_banner.yml`).
- `test/core.test.js` + `test/config.test.js` (node:test); CI workflow on Node 18/20/22/24.
- Runtime `lib/banner.js` is a classic script; assets served by a generator as
  `console-banner/{config.js,core.js,banner.js}` at `body_end`.

### Later edits (still 0.1.0, unpublished at the time)

- Removed the ASCII-art feature entirely (`art`, `art_file`, `show/colors.art`, `lib/default-art.txt`,
  `hexo cb import`, the art width / tab / non-ASCII warnings). Old configs that still carry `art` / `art_file`
  get a hint explaining the removal and the keys are ignored.
