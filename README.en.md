# hexo-console-banner

A **console banner** for Hexo blogs: open DevTools and you get a coloured title, a site-uptime counter, a signature and any "easter egg" log lines you want. **Everything is configured in YAML — you never edit the source.**

[中文说明](./README.md)

## Highlights

- **Title + uptime + copyright**, each switchable (`show.title / days / copyright`); `{author}`, `{year}` and `{days}` placeholders work in the title, copyright, line text and footer.
- **Coloured "easter egg" lines**: each `lines[]` entry supports `badge` (coloured pill), `text`, `color`, `type` (`log | info | warn | error | debug`) and `delay`.
- **Five colour presets**: `classic` (the original cyan `#39c5bb`), `cyber`, `rainbow`, `sunset`, `mono`, with per-slot overrides (title / days / meta).
- **Injection scope**: `pages` whitelist (`/`, `/about/`, `/archives/*`, `regex:^/posts/`), `exclude_pages`, `skip_localhost`, `once` (one print per browser session).
- **i18n**: `zh-CN` / `en` / `auto` (follows `hexo.config.language`), with `locale_overrides`.
- **Optional `silence_console`** (off by default): after printing, replaces `console.log/warn/error/info` with no-ops — the "silence" behaviour of the old hand-written `console.js`, now an opt-in with a warning (it swallows every other script's errors).
- **Terminal commands**: `hexo cb`, `hexo cb preview`, `hexo cb check`, `hexo cb init`.
- **Config validation with warnings**: unknown keys, bad enums, invalid `build_date`, `silence_console: true`, a bad regex in `pages`.
- **Zero front-end dependencies**: three static files injected at `body_end`; the pure logic lives in `lib/core.js` (UMD) with 35 `node:test` cases and a GitHub Actions CI.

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
npx hexo cb init        # writes a fully commented _config.console_banner.yml to the site root
```

`_config.console_banner.yml` wins over the `_config.yml` block (with or without the `console_banner:` wrapper).

## Configuration

Every key is optional; these are the defaults.

### Content

| Key | Default | Description |
| --- | --- | --- |
| `title` | `''` | empty = localized default (`欢迎来到{author}的 Blog!` / `Welcome to {author}'s blog!`); `{author}` `{year}` `{days}` supported |
| `author` | `''` | used in the default title, default copyright and placeholders |
| `build_date` | `''` | `'2024-01-01'` or `'2024-01-01 10:50'` → "running for N days"; empty = skip the segment |
| `copyright` | `''` | empty = `©{year} By {author}` (or just `©{year}` without an author) |
| `lines` | 5 samples | the coloured entries, see below |
| `footer` | `''` | one last plain line |
| `delay_step` | `0` | ms between successive lines (`0` = all at once) |

Each `lines[]` entry:

| Field | Description |
| --- | --- |
| `badge` | coloured pill text (optional) |
| `text` | the message |
| `color` | badge background, e.g. `'#10bcc0'` (default `colors.badge`) |
| `text_color` | message colour (optional) |
| `type` | `log` / `info` / `warn` / `error` / `debug` (default `log`) |
| `delay` | extra ms before this line, on top of `delay_step` |

A bare string is shorthand for an entry with only `text`:

```yaml
lines:
  - { badge: 'NCC2-036', text: 'Hello there', color: '#10bcc0' }
  - just a plain line
  - { badge: '⚡ Powered by ...', text: 'You are reading my blog', color: '#f0ad4e', type: warn }
```

### What to print

| Key | Default | Description |
| --- | --- | --- |
| `show.title` / `show.days` / `show.copyright` | `true` | turn a part off; no dangling spaces or `%c` are left behind |

### Colours

| Key | Default | Description |
| --- | --- | --- |
| `colors.preset` | `'classic'` | `classic` (`#39c5bb`) / `cyber` / `rainbow` / `sunset` / `mono` |
| `colors.title` / `.days` / `.meta` | filled by the preset | any CSS colour; left empty → preset value |
| `colors.badge` | `'#10bcc0'` | default badge background |

Values must be plain colours (`#39c5bb`, `rgb(…)`, `teal`); anything containing `;` `{` `}` is rejected with a warning.

### Scope

| Key | Default | Description |
| --- | --- | --- |
| `pages` | `[]` | include whitelist, empty = all pages; supports `'/'`, `'/about/'`, `'/archives/*'`, `'regex:^/posts/'` |
| `exclude_pages` | `[]` | excluded list, same syntax; wins over `pages` |
| `skip_localhost` | `false` | stay silent on localhost / 127.0.0.1 / LAN addresses (10.x, 192.168.x, 172.16-31.x) |
| `once` | `false` | print only once per browser session (sessionStorage) |
| `silence_console` | `false` | ⚠ `true` replaces `console.log / info / warn / error / debug` with no-ops after printing (hides other scripts' errors — off by default) |

### Misc

| Key | Default | Description |
| --- | --- | --- |
| `locale` | `'zh-CN'` | `zh-CN` / `en` / `auto` (follows `hexo.config.language`) |
| `locale_overrides` | `{}` | override any string: `{ title: '…', daysLabel: 'running for', daysUnit: 'days', copyright: '…' }` |
| `debug` | `false` | logs `[ccb] printed N console call(s)` / `[ccb] skipped (pages)`; also `localStorage.ccb_debug = '1'` or `?ccb_debug` |

## Placeholders

Available in `title`, `copyright`, `lines[].badge`, `lines[].text` and `footer`:

| Placeholder | Value |
| --- | --- |
| `{author}` | `author` (kept as-is when empty) |
| `{year}` | the current year |
| `{days}` | whole days since `build_date` (kept as-is when `build_date` is empty) |

## Terminal commands

```bash
npx hexo cb              # effective config (merged defaults) + every validation warning
npx hexo cb preview      # print the banner as plain text in the terminal
npx hexo cb check        # list the console calls (header/line/…) + warnings
npx hexo cb init         # write _config.console_banner.yml to the site root
```

## Examples

A fuller setup:

```yaml
console_banner:
  enable: true
  author: Nanami Kento
  build_date: '1999-12-11 10:50'
  copyright: '©2022 By Nanami Kento'
  colors:
    preset: classic
  lines:
    - { badge: 'NCC2-036', text: 'Webcam check OK — guest recognised', color: '#10bcc0' }
    - { badge: 'WELCOME', text: 'Welcome aboard', color: '#23c682' }
    - { badge: '⚡ Powered by Nanami Kento', text: 'You are reading Nanami Kento''s blog', color: '#f0ad4e', type: warn }
    - { badge: 'W23-12', text: 'Console opened', color: '#4f90d9' }
    - { badge: 'S013-782', text: 'You are being watched', color: '#d9534f', type: warn }
  pages: ['/']
  exclude_pages: ['/about/']
  delay_step: 120
```

English-only, home page only, skip local dev:

```yaml
console_banner:
  locale: en
  author: Ada
  build_date: 2024-01-01
  colors: { preset: rainbow }
  once: true
  skip_localhost: true
```

## Debugging

Three ways to enable: `debug: true`, `localStorage.ccb_debug = '1'`, or `?ccb_debug` in the URL. The console then shows:

```
[ccb] printed 6 console call(s) · 7 segments · at 0ms
[ccb] skipped (pages)          ← page not in the whitelist
[ccb] skipped (localhost)      ← skip_localhost
[ccb] skipped (already printed this session)
```

Or check the build output: `npx hexo cb`.

## FAQ

- **Config changes are ignored**: `hexo server` does not watch `_config.yml` / `_config.console_banner.yml` — restart it, or run `npx hexo clean && npx hexo generate`.
- **Nothing in the console**: check `enable: true`, the current path is not in `exclude_pages`, `pages` contains it — then enable `debug: true` and read the `[ccb] skipped (…)` reason.
- **Something else also prints to the console / my console is silent**: keep `silence_console` off (the default).
- **I really want everything silenced**: `silence_console: true` — the build warns once about the side effect.
- **Does `pages` include the site root prefix?** Write site-relative paths; the plugin prefixes `root` itself (e.g. `/blog/`).

## Development

```bash
git clone https://github.com/wutiaowu5t5/hexo-console-banner.git
cd hexo-console-banner
npm install
npm test          # node:test: 35 cases (dates, placeholders, console calls, routing, config validation)
```

`lib/core.js` is UMD: `window.CCBannerCore` in the browser and the same functions under Node (`buildCalls`, `renderPlain`, `shouldRun`, `parseDate` …). Change the logic there first, then run `npm test`.

## License

MIT
