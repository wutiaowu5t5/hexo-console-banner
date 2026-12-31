# hexo-console-banner

给 Hexo 博客用的**控制台字符画横幅**：打开 F12 就能看到你的 ASCII Art 大 Logo、建站天数、一行彩色签名和自定义的"彩蛋"日志。**所有内容都在 YAML 里配置，不用改任何源码。**

[English README](./README.en.md)

## 特点

- **字符画 + 建站天数 + 签名**：三部分可以单独开关（`show.title / art / days / copyright`），标题、版权、每行文字里都能用 `{author}` `{year}` `{days}` 占位符。
- **两种放字符画的方式**：直接写进 YAML（`art: |` 多行块），或者放进一个 `.txt` 用 `art_file` 指过去（优先级更高，方便管理大图）。
- **自带一份示例字符画**（9 行、181 列），不配置 `art` 也能直接看效果。
- **彩色"彩蛋"行**：`lines[]` 每行支持 `badge`（带底色的徽标）、`text`、`color`、`type`（`log | info | warn | error | debug`）、`delay`（额外延迟毫秒）。
- **配色五套预设**：`classic`（原版青绿 `#39c5bb`）、`cyber`、`rainbow`、`sunset`、`mono`，每个位置（标题 / 字符画 / 天数 / 末尾）都能单独覆盖颜色。
- **注入范围可控**：`pages` 白名单（支持 `/`、`/about/`、`/archives/*` 通配、`regex:^/posts/` 正则）、`exclude_pages` 排除、`skip_localhost` 本地不打印、`once` 每个浏览器会话只打印一次。
- **i18n**：`zh-CN` / `en` / `auto`（跟随 `hexo.config.language`），任意文案都能用 `locale_overrides` 覆盖。
- **可选的 `silence_console`**（默认关）：打印完把 `console.log/warn/error/info` 替换成空函数 —— 旧版 `console.js` 的"静音"行为，现在是个开关，并附警告（它会把别处的报错一起吞掉）。
- **终端命令**：`hexo cb`（生效配置）、`hexo cb preview [file]`（纯文本预览，换字符画前先看一眼）、`hexo cb check`（字符画行数 / 宽度 / Tab / 非 ASCII，配置警告）、`hexo cb init`（生成配置文件模板）。
- **配置校验有警告**：未知键、错误枚举、`build_date` 写错、字符画超过 200 列 / 有 Tab / 有全角字符、`silence_console: true` 都会在构建时提醒。
- **零前端依赖**：不是 npm 运行时库，只是把 `config.js` + `core.js` + `banner.js` 三个静态文件从 `body_end` 注入；纯逻辑在 `lib/core.js`（UMD），有 `node:test` 单测（38 个）和 GitHub Actions CI。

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

## 去哪里搞字符画

插件不下载任何在线生成结果，你需要的是**一段纯文本**。按下面任意方式拿到，再粘进配置即可：

| 站点 | 链接 | 说明 |
| --- | --- | --- |
| **TAAG（推荐）** | <https://patorjk.com/software/taag/> | 输入文字 → 选字体（`Standard` / `Big` / `Slant` / `ANSI Shadow` 都适合控制台）→ 复制整块。 |
| asciiart.eu | <https://www.asciiart.eu/> | 分类现成图案（动物、文字、装饰），部分需要自己裁一下空白。 |
| fsymbols | <https://fsymbols.com/generators/carty/> | 简单文字艺术字，适合短词。 |
| ascii-art-generator | <https://ascii-art-generator.org/> | 上传图片转 ASCII（适合照片/头像）。 |
| TextArt | <https://textart.io/> | 在线画布手绘 + 导出。 |
| Emoji Combos | <https://emojicombos.com/ascii-art-generator> | 生成 + 现成作品库。 |
| Figlet 命令（本地） | <https://github.com/patorjk/figlet.js> | `npx figlet "Nanami" -f Big`，离线、最适合脚本化。 |

**放进配置的两种写法（先看这个坑）：**

> ⚠ **在 YAML 里内联字符画必须写 `art: |2`，写 `art: |` 会出问题。**
> ASCII 字符画每一行的前导空格本来就不一样（有的行顶格、有的行缩进 2 格甚至 26 格）。
> 普通 `|` 块标量会拿「第一行非空内容的缩进」当基准，其它缩进更少的行直接解析失败 → 插件回退到自带示例图，
> 看上去就像「字符偏移 / 跟网站生成的不一样」。`|2` 是 YAML 的显式缩进指示器：内容从本键右侧 2 格开始，
> 每行都去掉固定 2 格，剩下的前导空格原样保留。

**方式一（推荐，最稳）：存成 .txt，用 `art_file`** —— 完全绕开 YAML 缩进：

```bash
npx hexo cb import 你从 TAAG 复制的文本.txt
# → 写入 source/_data/banner-art.txt（去掉首尾空行、去掉行尾空格，前导空格不动）
# → 打印要加的那一行：
#     console_banner:
#       art_file: source/_data/banner-art.txt
```

```yaml
console_banner:
  art_file: source/_data/banner-art.txt
```

路径相对站点根目录，`art_file` 优先级高于 `art`。改字符画只要改这个 txt，不用动 YAML。

**方式二：内联在 YAML 里**（用 `|2`，每行统一缩进，**反斜杠不用转义**）：

```yaml
console_banner:
  author: Nanami Kento
  build_date: '1999-12-11 10:50'
  art: |2
      *   )          )                   (     (  (
    ` )  /(  (    ( /((        (  (      )\    )\ )\
     ( )(_))))\(  )\())\  (    )\))(  ((((_)( ((_|(_)
    (_(_())/((_)\(_))((_) )\ )((_))\   )\ _ )\ _  _
    |_   _(_))((_) |_ (_)_(_/( (()(_)  (_)_\(_) || |
      | | / -_|_-<  _|| | ' \)) _` |    / _ \ | || |
      |_| \___/__/\__||_|_||_|\__, |   /_/ \_\|_||_|
                              |___/
```

（示例是 TAAG 的 Graffiti 字体「Nanami kento」。注意 `art: |2` 这行的 2 对应下面每行前缀的缩进量：
`art:` 在 2 格缩进，`|2` → 每行前面 4 格；如果你的 `console_banner:` 块整体缩进不同，按同样规则对齐即可。）

**放之前先检查一下：**

```bash
npx hexo cb check      # 行数 / 最宽列数 / Tab / 非 ASCII 字符数
npx hexo cb preview    # 在终端里原样打印一遍（含标题、天数、彩蛋行）
npx hexo cb preview path/to/other-art.txt   # 临时预览另一个字符画文件
```

对齐小贴士：

- **别用 Tab**，不同控制台宽度不一样，Tab 会把图弄乱（`cb check` 会报出来）。
- **别带全角字符**：中文/表情大多是双宽，会把右边挤歪。
- **宽度尽量 ≤ 150 列**：181 列的示例图在 1080p 显示器上没问题，但 DevTools 停靠变窄时会被折行。
- 首尾的空行插件会自动去掉（`art` 和 `art_file` 都一样），不用担心多粘了几行。

## 配置项

所有键都可以省略，下面是默认值。

### 内容

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `title` | `''` | 标题；空 = 本地化默认（`欢迎来到{author}的 Blog!` / `Welcome to {author}'s blog!`）；支持 `{author}` `{year}` `{days}` |
| `author` | `''` | 作者名，填进默认标题 / 默认版权 / 占位符里 |
| `build_date` | `''` | 建站时间（`'2024-01-01'` 或 `'2024-01-01 10:50'`），算「已运行 N 天」；留空则跳过这一段 |
| `copyright` | `''` | 版权串；空 = `©{year} By {author}`（没填 `author` 时只显示 `©{year}`） |
| `art` | `''` | 字符画文本；空 = 用自带示例图 |
| `art_file` | `''` | 字符画 .txt 路径（相对站点根目录）；设置后**优先于** `art` |
| `lines` | 5 条示例 | 彩蛋行数组，见下 |
| `footer` | `''` | 最后再打一行纯文字 |
| `delay_step` | `0` | 相邻两行之间间隔的毫秒（`0` = 一次性打完） |

`lines[]` 每一项：

| 字段 | 说明 |
| --- | --- |
| `badge` | 带背景色的徽标文字（可选）；省略则只打文字 |
| `text` | 正文 |
| `color` | 徽标背景色，如 `'#10bcc0'`（默认 `colors.badge`） |
| `text_color` | 正文颜色（可选） |
| `type` | `log` / `info` / `warn` / `error` / `debug`，默认 `log` |
| `delay` | 在这行本身的时间上额外再等多少毫秒 |

也可以直接写字符串（等价于只有 `text` 的一项）：

```yaml
lines:
  - { badge: 'NCC2-036', text: '调用前置摄像头拍照成功，识别为「客人」', color: '#10bcc0' }
  - 一句纯文字
  - { badge: '⚡ Powered by ...', text: '你正在访问我的 Blog', color: '#f0ad4e', type: warn }
```

### 打印什么

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `show.title` / `show.art` / `show.days` / `show.copyright` | `true` | 单独关掉某一段；关掉后不会留下多余的空格或 `%c` |

### 颜色

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `colors.preset` | `'classic'` | `classic`（`#39c5bb`）/ `cyber` / `rainbow` / `sunset` / `mono` |
| `colors.title` / `.art` / `.days` / `.meta` | 由 preset 填 | 任何 CSS 颜色；留空则取 preset 的值（`classic` 的 `art` 就是空 = 不着色） |
| `colors.badge` | `'#10bcc0'` | `lines[]` 没写 `color` 时的徽标背景 |

颜色只能是颜色值（`#39c5bb` / `rgb(…)` / `teal`），写进 `;` `{` `}` 之类的 CSS 声明会被拒绝并警告。

### 范围

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `pages` | `[]` | 白名单，空 = 所有页面；支持 `'/'`、`'/about/'`、`'/archives/*'`、`'regex:^/posts/'` |
| `exclude_pages` | `[]` | 排除列表，写法同上；优先级高于 `pages` |
| `skip_localhost` | `false` | `true` 时在 localhost / 127.0.0.1 / 局域网地址（10.x、192.168.x、172.16-31.x）不打印 |
| `once` | `false` | `true` = 每个浏览器会话（sessionStorage）只打印一次 |
| `silence_console` | `false` | ⚠ `true` = 打印完之后把 `console.log / info / warn / error / debug` 换成空函数（会连别的脚本报错一起吞掉，默认关） |

### 其它

| 键 | 默认 | 说明 |
| --- | --- | --- |
| `locale` | `'zh-CN'` | `zh-CN` / `en` / `auto`（跟随 `hexo.config.language`） |
| `locale_overrides` | `{}` | 覆盖任意文案：`{ title: '…', daysLabel: '已陪伴', daysUnit: '天', copyright: '…' }` |
| `debug` | `false` | 控制台打印 `[ccb] printed N console call(s)` / `[ccb] skipped (pages)`；也可 `localStorage.ccb_debug = '1'` 或 URL 加 `?ccb_debug` |

## 占位符

`title`、`copyright`、`lines[].badge`、`lines[].text`、`footer` 里都可以用：

| 占位符 | 值 |
| --- | --- |
| `{author}` | `author`（没填时保留占位符原样） |
| `{year}` | 当前年份 |
| `{days}` | 距 `build_date` 的整天数（没设 `build_date` 时保留原样） |

## 终端命令

```bash
npx hexo cb              # 打印合并默认值后的生效配置 + 全部校验警告（字符画只显示行数/宽度）
npx hexo cb preview      # 在终端里按纯文本打印一遍 banner（标题、字符画、天数、彩蛋行）
npx hexo cb preview a.txt  # 临时用另一个文件当字符画预览
npx hexo cb check        # 字符画统计（行数 / 最宽列数 / Tab 行数 / 非 ASCII 字符）+ 警告
npx hexo cb init         # 在站点根目录写出 _config.console_banner.yml 模板
npx hexo cb import a.txt # 把粘贴来的字符画规范化后写到 source/_data/banner-art.txt，并打印 art_file 那行
```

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
  lines:
    - { badge: 'NCC2-036', text: '调用前置摄像头拍照成功，识别为「客人」', color: '#10bcc0' }
    - { badge: 'WELCOME', text: '欢迎光临', color: '#23c682' }
    - { badge: '⚡ Powered by Nanami Kento', text: '你正在访问 Nanami Kento 的 Blog', color: '#f0ad4e', type: warn }
    - { badge: 'W23-12', text: '系统监测到你已打开控制台', color: '#4f90d9' }
    - { badge: 'S013-782', text: '你现在正处于监控中', color: '#d9534f', type: warn }
  pages: ['/']
  exclude_pages: ['/about/']
  delay_step: 120
```

英文站 + 只在自己主机名上打：

```yaml
console_banner:
  locale: en
  author: Ada
  build_date: 2024-01-01
  colors: { preset: rainbow }
  once: true
  skip_localhost: true
```

## 调试

三种打开方式：`debug: true`、`localStorage.ccb_debug = '1'`、URL 加 `?ccb_debug`。控制台会看到：

```
[ccb] printed 6 console call(s) · 7 segments · at 0ms
[ccb] skipped (pages)          ← 页面不在白名单
[ccb] skipped (localhost)      ← skip_localhost 生效
[ccb] skipped (already printed this session)
```

或者构建时看警告：`npx hexo cb`。

## FAQ

- **改配置不生效**：`hexo server` 不监听 `_config.yml` / `_config.console_banner.yml`，重启；或 `npx hexo clean && npx hexo generate`。
- **字符画折行了**：`npx hexo cb check` 看宽度，超过 ~150 列在老显示器/窄 DevTools 会折；换窄一点的字体或换图。
- **打开控制台什么都没有**：确认 `enable: true`、当前路径不在 `exclude_pages` 里、`pages` 没写错；打开 `debug: true` 看 `[ccb] skipped (...)` 的原因。
- **另一个脚本也在注入 console 输出 / 控制台被静音**：把 `silence_console` 关掉（默认就是关的）。
- **想连 `console.log` 一起静音**：`silence_console: true`，但注意它同时会屏蔽其他脚本的错误日志（构建会提醒一次）。
- **`pages` 是相对站点根还是带 root**：写站点内路径即可（`root: /blog/` 时会自动拼前缀）。

## 本地开发

```bash
git clone https://github.com/wutiaowu5t5/hexo-console-banner.git
cd hexo-console-banner
npm install
npm test          # node:test：38 个用例（日期、占位符、构建 console 调用、路由、字符画统计、配置校验）
```

`lib/core.js` 是 UMD：浏览器里是 `window.CCBannerCore`，Node 里 `require` 得到同一批函数（`buildCalls` / `renderPlain` / `shouldRun` / `artStats` / `parseDate` …）。改逻辑先改它，再跑 `npm test`。

## License

MIT
