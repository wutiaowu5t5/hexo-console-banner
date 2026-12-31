# hexo-console-banner

A **console banner** for Hexo blogs: open DevTools and you get a coloured (optionally per-character gradient) title, a site-uptime counter, a greeting, your own "easter egg" log lines, a `console.table` of build info, one extra line of info on post pages and a rotating line picked from a pool. **Everything is configured in YAML — you never edit the source.**

[中文说明](./README.md)

## Highlights

- **Title + uptime + copyright**, each switchable (`show.title / days / copyright`); `{author}` `{year}` `{days}` `{greeting}` `{festival}` `{version}` `{commit}` `{build_time}` placeholders.
- **Per-character title gradient**: `colors.gradient: rainbow | sunset | cyber | neon | fire | ocean`, or `colors.gradient_stops` for your own stops — one `%c` per character, interpolated.
- **Greeting line**: `show.greeting: true` prints a time-of-day greeting (dawn / morning / noon / midday / afternoon / evening / night) with festival wording on 13 built-in days; extend or remove days via `festivals`.
- **Coloured "easter egg" lines**: each `lines[]` entry supports `badge` (coloured pill), `text`, `color`, `text_color`, `type` (`log | info | warn | error | debug`), `delay` and `url` (auto-linked by DevTools).
- **Rotating pool**: `line_pool` + `line_mode: random | daily` + `line_count` — `daily` gives every visitor the same pick for the whole day (date hash, no server).
- **Build-info card**: `info_card.enable: true` → `console.table` with Hexo version / theme / Node / build time / post count / last update (`fields` to choose).
- **Post info line**: `post_info.enable: true` → on post pages one extra line with title / words / reading time / tags / updated (built as `console-banner/posts.json`, fetched only when enabled).
- **Console API + easter egg**: `window.ccb()` prints `easter_egg.lines`, the Konami code does the same; `window.ccb.addLine({...})` lets any other script append a line; `window.ccb.print()` re-prints the banner.
- **Five colour presets**: `classic` (`#39c5bb`), `cyber`, `rainbow`, `sunset`, `mono`, with per-slot overrides (title / days / meta).
- **Collapsible group**: `group: Label` wraps everything in `console.groupCollapsed()`.
- **Scope / frequency**: `pages` whitelist (`/`, `/about/`, `/archives/*`, `regex:^/posts/`), `exclude_pages`, `skip_localhost`, `frequency: always | session | day`, `devtools_only`.
- **i18n**: `zh-CN` / `en` / `auto` (follows `hexo.config.language`), with `locale_overrides`.
- **Optional `silence_console`** (off by default): after printing, replaces `console.log/warn/error/info` with no-ops — it swallows every other script's errors, hence off by default.
- **Terminal commands**: `hexo cb`, `hexo cb preview`, `hexo cb check`, `hexo cb init`, `hexo cb schema`; all accept `--json`, `preview` / `check` accept `--page=/about/`.
- **JSON Schema**: `schema/config.schema.json` gives editor completion + validation.
- **Config validation with warnings**: unknown keys (with dedicated hints for the removed `art` keys), bad enums, invalid `build_date`, `line_pool` without `line_count`, bad `colors.gradient`, `silence_console: true`, a bad regex in `pages`…
- **Zero front-end dependencies**: three static files injected at `body_end`; the pure logic lives in `lib/core.js` (UMD) with 62 `node:test` cases and a GitHub Actions CI.

## Install

```bash
npm install hexo-console-banner
```

Requires Hexo ≥ 6 and Node ≥ 18.

## Quick start

Add to your site's `_config.yml`:

```yaml
console_banner:
  enable: true
  author: your-name
  build_date: '2024-01-01'     # used for the "running for N days" counter
```

After `hexo generate`, every page loads the banner script at `body_end`. Or use a dedicated config file:

```bash
npx hexo cb init        # writes _config.console_banner.yml with every option commented
```

`_config.console_banner.yml` wins over the `console_banner:` block in `_config.yml` (with or without the wrapper key).

Editor completion (VS Code + YAML extension / JetBrains): put this on the first line

```yaml
# yaml-language-server: $schema=node_modules/hexo-console-banner/schema/config.schema.json
```

## Options

Every key is optional; defaults below.

### Content

| Key | Default | Meaning |
| --- | --- | --- |
| `title` | `''` | Header title; empty = localized default (`欢迎来到{author}的 Blog!` / `Welcome to {author}'s blog!`) |
| `author` | `''` | Used by the default title / copyright / placeholders |
| `build_date` | `''` | `'2024-01-01'` or `'2024-01-01 10:50'` → "running for N days"; empty = that part is skipped |
| `copyright` | `''` | Empty = `©{year} By {author}` (or `©{year}` without an author) |
| `lines` | 5 samples | The console entries, see below |
| `footer` | `''` | Extra plain line printed last |
| `delay_step` | `0` | Milliseconds between successive lines (0 = all at once) |

Each `lines[]` / `line_pool[]` / `easter_egg.lines[]` entry:

| Field | Meaning |
| --- | --- |
| `badge` | Coloured pill text (optional); omit for a text-only line |
| `text` | The line body |
| `color` | Badge background, e.g. `'#10bcc0'` (default `colors.badge`) |
| `text_color` | Text colour (optional) |
| `type` | `log` / `info` / `warn` / `error` / `debug`, default `log` |
| `delay` | Extra milliseconds before this line |
| `url` | Appended to the text — DevTools renders it as a link (a url-only entry works too) |

A bare string is shorthand for a text-only entry:

```yaml
lines:
  - { badge: 'WELCOME', text: '欢迎光临', color: '#23c682' }
  - just some text
  - { badge: 'GIT', text: 'source', url: 'https://github.com/you/repo' }
```

### Rotating pool

| Key | Default | Meaning |
| --- | --- | --- |
| `line_pool` | `[]` | Candidates (same fields), picked at runtime |
| `line_mode` | `'random'` | `random` = different every visit, `daily` = stable for the day (date hash) |
| `line_count` | `0` | How many to print; `0` = none (a non-empty pool without a count warns) |

### What to print

| Key | Default | Meaning |
| --- | --- | --- |
| `show.title` / `show.days` / `show.copyright` | `true` | Turn a part off; no dangling spaces or `%c` are left behind |
| `show.greeting` | `false` | Print a greeting line (festival wording on festival days) |
| `group` | `''` | A string (or `true`) wraps the whole banner in `console.groupCollapsed(label)` |

### Developer info

| Key | Default | Meaning |
| --- | --- | --- |
| `info_card.enable` | `false` | Print build info as a `console.table` |
| `info_card.fields` | `[hexo, theme, node, build_time, posts, last_updated]` | Also available: `version` |
| `info_card.title` | `''` | Table caption; empty = localized default (`Build info`) |
| `post_info.enable` | `false` | One extra line on post pages |
| `post_info.fields` | `[title, word_count, reading_time, tags, updated]` | Shown in this order |
| `festivals` | `{}` | Month-day → name, e.g. `{ '09-25': 'Mid-Autumn' }`; `false` removes a built-in day |

### Colours

| Key | Default | Meaning |
| --- | --- | --- |
| `colors.preset` | `'classic'` | `classic` (`#39c5bb`) / `cyber` / `rainbow` / `sunset` / `mono` |
| `colors.title` / `.days` / `.meta` | from the preset | Any CSS colour; empty = preset value |
| `colors.badge` | `'#10bcc0'` | Default badge background for entries without `color` |
| `colors.gradient` | `''` | `''` = off; `rainbow` / `sunset` / `cyber` / `neon` / `fire` / `ocean` → per-character title gradient |
| `colors.gradient_stops` | `[]` | Explicit stops (wins over `gradient`), e.g. `['#ff79c6', '#39c5bb']` |

Colours must be colour values (`#39c5bb` / `rgb(…)` / `teal`); CSS declarations (`;`, `{`, `}`) are rejected with a warning.

### Scope / frequency

| Key | Default | Meaning |
| --- | --- | --- |
| `pages` | `[]` | Whitelist, empty = every page: `'/'`, `'/about/'`, `'/archives/*'`, `'regex:^/posts/'` |
| `exclude_pages` | `[]` | Exclusions, same syntax; wins over `pages` |
| `skip_localhost` | `false` | Stay silent on localhost / 127.0.0.1 / LAN addresses |
| `frequency` | `'always'` | `always` every view / `session` once per tab / `day` once per browser per day |
| `once` | `false` | Deprecated alias of `frequency: session` |
| `devtools_only` | `false` | Print only after DevTools is opened (a probe leaves one empty console entry) |
| `silence_console` | `false` | ⚠ Replace `console.*` with no-ops after printing (also hides other scripts' errors) |

### Easter egg / console API

| Key | Default | Meaning |
| --- | --- | --- |
| `easter_egg.enable` | `false` | `window.ccb()` prints `easter_egg.lines` |
| `easter_egg.command` | `'ccb'` | Extra global name for the same function, e.g. `nanami` |
| `easter_egg.lines` | `[]` | The hidden lines (same fields as `lines[]`) |
| `easter_egg.konami` | `false` | `↑↑↓↓←→←→BA` triggers it too |

### Misc

| Key | Default | Meaning |
| --- | --- | --- |
| `locale` | `'zh-CN'` | `zh-CN` / `en` / `auto` (follows `hexo.config.language`) |
| `locale_overrides` | `{}` | Override any string: `{ title: '…', daysLabel: 'running for', daysUnit: 'days' }` |
| `debug` | `false` | Logs `[ccb] printed N console call(s)` / `[ccb] skipped (…)`; also `localStorage.ccb_debug = '1'` or `?ccb_debug` |

## Placeholders

Available in `title`, `copyright`, `lines[].badge`, `lines[].text`, `lines[].url`, `footer`:

| Placeholder | Value |
| --- | --- |
| `{author}` | `author` (left as-is when empty) |
| `{year}` | current year |
| `{days}` | whole days since `build_date` (left as-is when unset) |
| `{greeting}` | time-of-day greeting (`Good morning` …) |
| `{festival}` | today's festival name (left as-is when none) |
| `{version}` | plugin version |
| `{commit}` | site git short commit (when `.git` exists) |
| `{build_time}` | build time `YYYY-MM-DD HH:mm` |

## Console API

`window.ccb` exists after page load (also when `enable: false` or the page is skipped):

```js
ccb()                                      // print easter_egg.lines
ccb.addLine({ badge: 'EXT', text: '…', color: '#ff00aa' })   // print + remember a line
ccb.addLines([{ text: 'a' }, 'b'])
ccb.print()                                // re-print the whole banner
ccb.lines()                                // lines added at runtime
ccb.config                                 // effective config
ccb.version                                // plugin version
```

## Terminal commands

```bash
npx hexo cb                         # effective config (merged defaults) + every validation warning
npx hexo cb --json                  # same, machine-readable
npx hexo cb preview                 # print the banner as plain text
npx hexo cb preview --page=/about/  # also evaluate pages / exclude_pages for that path
npx hexo cb check                   # list the console calls (header / greeting / line / post / info / footer) + warnings
npx hexo cb check --json            # JSON: calls + build info + page decision + warnings
npx hexo cb init                    # write _config.console_banner.yml to the site root
npx hexo cb schema                  # print the JSON-schema path + editor hint line
```

`hexo cb` runs before the database is loaded, so build info falls back to reading `db.json` from the site root — post count / last update still show up.

## Examples

```yaml
console_banner:
  enable: true
  author: Nanami Kento
  build_date: '1999-12-11 10:50'
  colors:
    preset: classic
    gradient: rainbow
  show: { title: true, days: true, copyright: true, greeting: true }
  lines:
    - { badge: 'WELCOME', text: '欢迎光临', color: '#23c682' }
    - { badge: 'W23-12', text: '系统监测到你已打开控制台', color: '#4f90d9' }
  line_pool:
    - { badge: 'TIP', text: 'Try ccb() in the console', color: '#8b5cf6' }
    - { badge: 'TIP', text: 'Ctrl+Shift+C picks elements', color: '#0ea5e9' }
  line_mode: daily
  line_count: 1
  info_card: { enable: true }
  post_info: { enable: true }
  easter_egg:
    enable: true
    konami: true
    lines:
      - { badge: 'EASTER EGG', text: 'You found the hidden level', color: '#8b5cf6', type: info }
  pages: ['/']
  exclude_pages: ['/about/']
  delay_step: 120
```

English site, once per day, collapsed into a group, silent on localhost:

```yaml
console_banner:
  locale: en
  author: Ada
  build_date: 2024-01-01
  colors: { preset: rainbow }
  group: About this site
  frequency: day
  skip_localhost: true
```

## Debugging

Three ways: `debug: true`, `localStorage.ccb_debug = '1'`, or `?ccb_debug` in the URL. You will see:

```
[ccb] printed 9 console call(s) · 34 header segment(s) · at 0ms
[ccb] skipped (pages)          ← page not in the whitelist
[ccb] skipped (localhost)      ← skip_localhost
[ccb] skipped (already printed this session)
[ccb] skipped (already printed today)
[ccb] devtools detected after 4200ms
```

Or look at the build-time warnings: `npx hexo cb`.

## FAQ

- **Config changes do nothing**: `hexo server` does not watch `_config.yml` / `_config.console_banner.yml` — restart it, or `npx hexo clean && npx hexo generate`.
- **Nothing in the console**: check `enable: true`, that the path isn't in `exclude_pages`, that `pages` is right, and that `devtools_only` / `frequency: day` aren't holding it back; turn on `debug: true` to see `[ccb] skipped (…)`.
- **With `group` the banner looks gone**: the group is collapsed by default — expand it, or remove `group`.
- **With `devtools_only: true` there is one empty console line**: that's the probe; it only prints once DevTools is detected.
- **Another script prints to the console / the console is muted**: turn `silence_console` off (it is off by default).
- **`post_info` missing on a post**: it only applies to post pages (looked up in `posts.json` by permalink); works with a site `root` prefix too.
- **Does `pages` include the site root?**: write site-relative paths — the `root` prefix is added automatically.

## Development

```bash
git clone https://github.com/wutiaowu5t5/hexo-console-banner.git
cd hexo-console-banner
npm install
npm test          # node:test: 62 cases (dates, placeholders, gradient, greeting/festivals, pool, info card, post info, group, frequency, routing, config validation)
```

`lib/core.js` is UMD: `window.CCBannerCore` in the browser, `require` gives the same functions under Node (`buildCalls` / `renderPlain` / `shouldRun` / `parseDate` …). Change the logic there first, then run `npm test`.

## License

MIT
