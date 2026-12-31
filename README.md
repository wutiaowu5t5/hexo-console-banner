# hexo-console-banner

给 Hexo 博客用的**控制台横幅**：打开 F12 就能看到彩色（可逐字渐变）标题、建站天数、问候语、自己的"彩蛋"日志，还能 `console.table` 打印构建信息、在文章页多打一行文章信息、从轮换池里每天挑一条。**所有内容都在 YAML 里配置，不用改任何源码。**

[English README](./README.en.md)

## 特点

- **标题 + 建站天数 + 版权**：三段可单独开关（`show.title / days / copyright`），支持 `{author}` `{year}` `{days}` `{greeting}` `{festival}` `{version}` `{commit}` `{build_time}` 占位符。
- **标题逐字渐变**：`colors.gradient: rainbow | sunset | cyber | neon | fire | ocean`，或用 `colors.gradient_stops` 给自定义色标 —— 每个字符一个 `%c`，按色标插值。
- **问候语**：`show.greeting: true` 按时间打一行（凌晨好/早上好/上午好/中午好/下午好/晚上好/夜深了），内置 13 个节日的文案（元旦、国庆、圣诞…），`festivals` 里可以加自己的日子（比如农历）或删掉内置的。
- **彩色"彩蛋"行**：`lines[]` 每行支持 `badge`（带底色的徽标）、`text`、`color`、`text_color`、`type`（`log | info | warn | error | debug`）、`delay`、`url`（DevTools 里自动变成可点链接）。
- **轮换池**：`line_pool` + `line_mode: random | daily` + `line_count` —— `daily` 同一天所有访客看到同一条（按日期哈希决定，不用服务器）。
- **构建信息卡**：`info_card.enable: true` → `console.table` 打印 Hexo 版本 / 主题 / Node / 本次构建时间 / 文章数 / 最后更新（可 `fields` 选字段）；`{version}` 等占位符同源。
- **文章页信息行**：`post_info.enable: true` → 文章页多打一行「标题 / 字数 / 阅读时长 / 标签 / 更新日期」（构建时生成 `console-banner/posts.json`，按需 fetch）。
- **控制台 API + 彩蛋**：`window.ccb()` 打印 `easter_egg.lines`，Konami Code 同样触发；`window.ccb.addLine({...})` 让站里别的脚本往控制台追加一行；`window.ccb.print()` 重打整条横幅。
- **配色五套预设**：`classic`（原版青绿 `#39c5bb`）、`cyber`、`rainbow`、`sunset`、`mono`，每个位置（标题 / 天数 / 末尾）都能单独覆盖。
- **可折叠分组**：`group: 标签` → 整个横幅收进 `console.groupCollapsed()`。
- **注入范围 / 频率**：`pages` 白名单（`/`、`/about/`、`/archives/*`、`regex:^/posts/`）、`exclude_pages`、`skip_localhost`、`frequency: always | session | day`、`devtools_only`（打开 DevTools 才打印）。
- **i18n**：`zh-CN` / `en` / `auto`（跟随 `hexo.config.language`），任意文案都能用 `locale_overrides` 覆盖。
- **可选的 `silence_console`**（默认关）：打印完把 `console.log/warn/error/info` 替换成空函数 —— 会连别处的报错一起吞掉，所以默认关并给警告。
- **终端命令**：`hexo cb`（生效配置）、`hexo cb preview`（纯文本预览）、`hexo cb check`（调用列表 + 警告）、`hexo cb init`（写配置模板）、`hexo cb schema`（JSON Schema 路径），都支持 `--json`，`preview` / `check` 支持 `--page=/about/`。
- **JSON Schema**：`schema/config.schema.json`，编辑器里写配置有补全和校验。
- **配置校验有警告**：未知键（含已删除的 `art` 等专门提示）、错误枚举、`build_date` 写错、`line_pool` 没配 `line_count`、`colors.gradient` 写错、`silence_console: true`、`pages` 里写错正则……
- **零前端依赖**：只是把 `config.js` + `core.js` + `banner.js` 三个静态文件从 `body_end` 注入；纯逻辑在 `lib/core.js`（UMD），有 `node:test` 单测（62 个）和 GitHub Actions CI。

## 安装

```bash
npm install hexo-console-banner
```

需要 Hexo ≥ 6、Node ≥ 18。

## 快速开始

在站点 `_config.yml` 里加：

```yaml
console_banner:
  enable: true
  author: your-name
  build_date: '2024-01-01'     # 用来算「已运行 N 天」
```

`hexo generate` 之后，每个页面都会在 `body_end` 注入横幅脚本，打开控制台就能看到。想用单独的配置文件：

```bash
npx hexo cb init        # 在站点根目录生成 _config.console_banner.yml（带完整注释）
```

`_config.console_banner.yml` 优先级高于 `_config.yml` 里的同名配置块（文件里写不写 `console_banner:` 这层外壳都行）。

编辑器补全（VS Code + YAML 插件 / JetBrains）：在文件第一行加

```yaml
# yaml-language-server: $schema=node_modules/hexo-console-banner/schema/config.schema.json
```

## 配置项

所有键都可以省略，下面是默认值。

### 内容

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `title` | `''` | 标题；空 = 本地化默认（`欢迎来到{author}的 Blog!` / `Welcome to {author}'s blog!`） |
| `author` | `''` | 作者名，填进默认标题 / 默认版权 / 占位符里 |
| `build_date` | `''` | 建站时间（`'2024-01-01'` 或 `'2024-01-01 10:50'`），算「已运行 N 天」；留空则跳过这一段 |
| `copyright` | `''` | 版权串；空 = `©{year} By {author}`（没填 `author` 时只显示 `©{year}`） |
| `lines` | 5 条示例 | 彩蛋行数组，见下 |
| `footer` | `''` | 最后再打一行纯文字 |
| `delay_step` | `0` | 相邻两行之间间隔的毫秒（`0` = 一次性打完） |

`lines[]` / `line_pool[]` / `easter_egg.lines[]` 每一项：

| 字段 | 说明 |
| --- | --- |
| `badge` | 带背景色的徽标文字（可选）；省略则只打文字 |
| `text` | 正文 |
| `color` | 徽标背景色，如 `'#10bcc0'`（默认 `colors.badge`） |
| `text_color` | 正文颜色（可选） |
| `type` | `log` / `info` / `warn` / `error` / `debug`，默认 `log` |
| `delay` | 在这行本身的时间上额外再等多少毫秒 |
| `url` | 追加到正文后面，DevTools 自动变成可点链接（只有 `url` 也行） |

也可以直接写字符串（等价于只有 `text` 的一项）：

```yaml
lines:
  - { badge: 'NCC2-036', text: '调用前置摄像头拍照成功，识别为「客人」', color: '#10bcc0' }
  - 一句纯文字
  - { badge: '⚡ Powered by ...', text: '你正在访问我的 Blog', color: '#f0ad4e', type: warn }
  - { badge: 'GIT', text: '源码', url: 'https://github.com/you/repo' }
```

### 轮换池

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `line_pool` | `[]` | 候选项（字段同上），运行时从中挑 |
| `line_mode` | `'random'` | `random` 每次随机 / `daily` 同一天固定（按日期哈希） |
| `line_count` | `0` | 挑几条打印；`0` = 不打印（`line_pool` 非空时会警告） |

### 打印什么

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `show.title` / `show.days` / `show.copyright` | `true` | 单独关掉某一段；关掉后不会留下多余的空格或 `%c` |
| `show.greeting` | `false` | 打一行问候语（节日当天换成 `🎉 今天是{festival}，{greeting}`） |
| `group` | `''` | 非空（字符串或 `true`）→ 整个横幅包进 `console.groupCollapsed(标签)` |

### 开发者信息

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `info_card.enable` | `false` | `console.table` 打印构建信息 |
| `info_card.fields` | `[hexo, theme, node, build_time, posts, last_updated]` | 可选：`hexo` `theme` `node` `build_time` `posts` `last_updated` `version` |
| `info_card.title` | `''` | 表格标题，空 = 本地化默认（`构建信息` / `Build info`） |
| `post_info.enable` | `false` | 文章页多打一行文章信息 |
| `post_info.fields` | `[title, word_count, reading_time, tags, updated]` | 同上，按顺序显示 |
| `festivals` | `{}` | 月-日 → 节日名，如 `{ '09-25': '中秋节' }`；写 `false` 去掉内置节日 |

### 颜色

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `colors.preset` | `'classic'` | `classic`（`#39c5bb`）/ `cyber` / `rainbow` / `sunset` / `mono` |
| `colors.title` / `.days` / `.meta` | 由 preset 填 | 任何 CSS 颜色；留空则取 preset 的值 |
| `colors.badge` | `'#10bcc0'` | `lines[]` 没写 `color` 时的徽标背景 |
| `colors.gradient` | `''` | `''` 关；`rainbow` / `sunset` / `cyber` / `neon` / `fire` / `ocean` → 标题逐字渐变 |
| `colors.gradient_stops` | `[]` | 自定义色标（优先于 `gradient`），如 `['#ff79c6', '#39c5bb']` |

颜色只能是颜色值（`#39c5bb` / `rgb(…)` / `teal`），写进 `;` `{` `}` 之类的 CSS 声明会被拒绝并警告。

### 范围与频率

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `pages` | `[]` | 白名单，空 = 所有页面；支持 `'/'`、`'/about/'`、`'/archives/*'`、`'regex:^/posts/'` |
| `exclude_pages` | `[]` | 排除列表，写法同上；优先级高于 `pages` |
| `skip_localhost` | `false` | `true` 时在 localhost / 127.0.0.1 / 局域网地址（10.x、192.168.x、172.16-31.x）不打印 |
| `frequency` | `'always'` | `always` 每次访问都打 / `session` 一个标签页一次 / `day` 每个浏览器每天一次 |
| `once` | `false` | 旧写法，等价于 `frequency: session`（会提示改用 `frequency`） |
| `devtools_only` | `false` | `true` = 打开 DevTools 之后才打印（用探针检测，会在控制台留一条空行） |
| `silence_console` | `false` | ⚠ `true` = 打印完之后把 `console.log / info / warn / error / debug` 换成空函数（会连别的脚本报错一起吞掉，默认关） |

### 彩蛋与控制台 API

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `easter_egg.enable` | `false` | `window.ccb()` 打印 `easter_egg.lines` |
| `easter_egg.command` | `'ccb'` | 额外的全局名（同一个函数），如 `nanami` → `window.nanami()` |
| `easter_egg.lines` | `[]` | 隐藏行，字段同 `lines[]` |
| `easter_egg.konami` | `false` | `↑↑↓↓←→←→BA` 也触发 |

### 其它

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `locale` | `'zh-CN'` | `zh-CN` / `en` / `auto`（跟随 `hexo.config.language`） |
| `locale_overrides` | `{}` | 覆盖任意文案：`{ title: '…', daysLabel: '已陪伴', daysUnit: '天', copyright: '…' }` |
| `debug` | `false` | 控制台打印 `[ccb] printed N console call(s)` / `[ccb] skipped (pages)`；也可 `localStorage.ccb_debug = '1'` 或 URL 加 `?ccb_debug` |

## 占位符

`title`、`copyright`、`lines[].badge`、`lines[].text`、`lines[].url`、`footer` 里都可以用：

| 占位符 | 值 |
| --- | --- |
| `{author}` | `author`（没填时保留占位符原样） |
| `{year}` | 当前年份 |
| `{days}` | 距 `build_date` 的整天数（没设 `build_date` 时保留原样） |
| `{greeting}` | 当前时段的问候语（`早上好` / `Good morning` …） |
| `{festival}` | 今天节日名，不是节日时保留原样 |
| `{version}` | 插件版本号 |
| `{commit}` | 站点 git 短 commit（`.git` 存在时，否则保留原样） |
| `{build_time}` | 本次构建时间 `YYYY-MM-DD HH:mm` |

## 控制台 API

页面加载后 `window.ccb` 一直可用（`enable: false` 或页面被跳过时也注册）：

```js
ccb()                                      // 打印 easter_egg.lines
ccb.addLine({ badge: 'EXT', text: '…', color: '#ff00aa' })   // 立刻追加一行并记住
ccb.addLines([{ text: 'a' }, 'b'])         // 批量
ccb.print()                                // 重新打印整条横幅
ccb.lines()                                // 追加过的行
ccb.config                                 // 当前生效配置
ccb.version                                // 插件版本
```

## 终端命令

```bash
npx hexo cb                    # 打印合并默认值后的生效配置 + 全部校验警告
npx hexo cb --json             # 同上，JSON 输出（给 CI / 脚本用）
npx hexo cb preview            # 在终端里按纯文本打印一遍 banner
npx hexo cb preview --page=/about/   # 顺便评估 pages / exclude_pages 是否命中
npx hexo cb check              # 打印 console 调用列表（header / greeting / line / post / info / footer）+ 警告
npx hexo cb check --json       # JSON：calls + build info + page 判断 + warnings
npx hexo cb init               # 在站点根目录写出 _config.console_banner.yml 模板
npx hexo cb schema             # 打印 JSON Schema 路径和编辑器提示行
```

`hexo cb` 在数据库还没加载时（自定义命令不会 `hexo load`）会退回去读站点根目录的 `db.json`，所以文章数 / 最后更新这些 build info 也能显示。

## 示例

完整一点的：

```yaml
console_banner:
  enable: true
  author: Nanami Kento
  build_date: '1999-12-11 10:50'
  copyright: '©2022 By Nanami Kento'
  colors:
    preset: classic
    gradient: rainbow
  show:
    title: true
    days: true
    copyright: true
    greeting: true
  lines:
    - { badge: 'NCC2-036', text: '调用前置摄像头拍照成功，识别为「客人」', color: '#10bcc0' }
    - { badge: 'WELCOME', text: '欢迎光临', color: '#23c682' }
    - { badge: '⚡ Powered by Nanami Kento', text: '你正在访问 Nanami Kento 的 Blog', color: '#f0ad4e', type: warn }
    - { badge: 'W23-12', text: '系统监测到你已打开控制台', color: '#4f90d9' }
    - { badge: 'S013-782', text: '你现在正处于监控中', color: '#d9534f', type: warn }
  line_pool:
    - { badge: 'TIP', text: '在控制台敲 ccb() 有彩蛋', color: '#8b5cf6' }
    - { badge: 'TIP', text: 'Ctrl+Shift+C 可以直接选中页面元素', color: '#0ea5e9' }
  line_mode: daily
  line_count: 1
  info_card:
    enable: true
  post_info:
    enable: true
  easter_egg:
    enable: true
    konami: true
    lines:
      - { badge: 'EASTER EGG', text: '你找到了隐藏关卡', color: '#8b5cf6', type: info }
  pages: ['/']
  exclude_pages: ['/about/']
  delay_step: 120
```

英文站 + 只在自己主机名上打、折叠成一组：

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

## 调试

三种打开方式：`debug: true`、`localStorage.ccb_debug = '1'`、URL 加 `?ccb_debug`。控制台会看到：

```
[ccb] printed 9 console call(s) · 34 header segment(s) · at 0ms
[ccb] skipped (pages)          ← 页面不在白名单
[ccb] skipped (localhost)      ← skip_localhost 生效
[ccb] skipped (already printed this session)
[ccb] skipped (already printed today)
[ccb] devtools detected after 4200ms
```

或者构建时看警告：`npx hexo cb`。

## FAQ

- **改配置不生效**：`hexo server` 不监听 `_config.yml` / `_config.console_banner.yml`，重启；或 `npx hexo clean && npx hexo generate`。
- **打开控制台什么都没有**：确认 `enable: true`、当前路径不在 `exclude_pages` 里、`pages` 没写错、`devtools_only` / `frequency: day` 没把它拦住；打开 `debug: true` 看 `[ccb] skipped (...)` 的原因。
- **`group` 打开后看着像横幅没了**：内容默认是折叠的，点开那个组就是；不想要就删掉 `group`。
- **`devtools_only: true` 时控制台多了一条空行**：那是检测探针；它只会在打开 DevTools 后触发一次打印。
- **另一个脚本也在注入 console 输出 / 控制台被静音**：把 `silence_console` 关掉（默认就是关的）。
- **想连 `console.log` 一起静音**：`silence_console: true`，但注意它同时会屏蔽其他脚本的错误日志（构建会提醒一次）。
- **`post_info` 在文章页没出现**：只有文章页才有（`posts.json` 里按 permalink 查），页面路径带 `root` 也能匹配；`npx hexo cb check` 能看到 `post` 那一行只在你传 `--post` 时出现。
- **`pages` 是相对站点根还是带 root**：写站点内路径即可（`root: /blog/` 时会自动拼前缀）。

## 本地开发

```bash
git clone https://github.com/wutiaowu5t5/hexo-console-banner.git
cd hexo-console-banner
npm install
npm test          # node:test：62 个用例（日期、占位符、渐变、问候/节日、轮换池、info 卡、post info、分组、频率、路由、配置校验）
```

`lib/core.js` 是 UMD：浏览器里是 `window.CCBannerCore`，Node 里 `require` 得到同一批函数（`buildCalls` / `renderPlain` / `shouldRun` / `parseDate` …）。改逻辑先改它，再跑 `npm test`。

## License

MIT
