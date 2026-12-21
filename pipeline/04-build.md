# 04 · 开发

- **进站条件**：`stage = "build"`，内容 JSON 和模拟通过。
- **产物**：`tools/<slug>/src/`；`tools/<slug>/dist/<slug>-v<版本>.zip`（不入库）；冒烟截图 `tools/<slug>/dist/smoke/`。

## 起步

测试类：在仓库根目录执行

```sh
cp -R examples/life-receipt-2026/src examples/life-receipt-2026/content tools/<slug>/
```

然后换内容（`content/*.json`，改完跑 `simulate.js --write`）和皮肤（`src/index.html` 的样式、`src/render.js` 的画法），把落款换成 `factory.local.json` 里的 `issuer`。`simulate.js`、`smoke-test.mjs` 里如果写死了示例的路径或字段名，一并改掉。其他品类：按 `minitool-zip-builder` Skill 的规范从 `index.html` 写起，端能力用 `shared/lib/xhs.js`。

## 规则

- 单入口 `index.html`，CSS 可内联，脚本用 `<script src="./x.js" defer>`；**不要内联脚本**。
- ES2017 语法、Chrome 61 能跑（不用可选链 `?.`、空值合并 `??`、顶层 await 等）。
- 不联网、不外链、不用 `localStorage`、不用剪贴板、音频只用包内文件（`audio/*.mp3`），不用 `data:` / `blob:` 地址；短音效也可以用 WebAudio 合成。
- 首屏就是第一题 / 第一步，不要「开始」按钮前的长介绍；首屏一句话说清玩完能得到什么。
- 结果图用 Canvas 画，3:4 分享卡 + 可选完整长图；提供「保存到相册」按钮。
- 分享卡内容长短随答案变（并列时段、长句换行）时，不要写死每段的 y：先量每段高度，再把剩下的空间分成间距；放不下就按顺序收紧（诊断少一行 → 处方每条一行 → 用短句），**不要靠省略号截断**。冒烟里加一条「最后一行不压页脚」，再用几千套随机答案在浏览器里压测：压页脚 0 次、截断 0 次。冒烟只跑几套随机答案，偶发溢出会漏掉。
- 存档用容器 Storage，失败不回退 `localStorage`。
- **整包不超过 200 个文件**（2026-12 实测：官方文档写 2000 个条目，但 `redapp preview` 超过 200 个文件就拒收，`upload` 不拦）。素材多的工具（语音、插画）要合并：语音合成几个大文件按时间段播放，不要一句一个文件。
- **包越大，每次打开都越慢**（2026-12 iPhone 实测，从拉起到页面开始：0.12 MB 的包再次打开约 1.3 秒，5.6 MB 以上约 3 秒；第一次打开都约 3.5 秒）。能小就小，大素材放到需要它的那一款里。

## 三道自检（每次改完都跑）

```sh
node tools/<slug>/content/simulate.js --write                  # 如果改了内容
shared/scripts/pack.sh tools/<slug> 0.1.0                       # 组装 → 静态检查 → 官方 Skill 审计 → 打包 → ZIP 自检
node shared/scripts/smoke.mjs tools/<slug>/dist/build tools/<slug>/dist/smoke tools/<slug>/content/smoke-test.mjs
```

- 所有命令在**仓库根目录**执行；`pack.sh` 的参数是**工具目录路径**（`tools/<slug>`），不是 slug。
- `check.mjs` 发现模板占位符（「你的小红书号」等）会报错：先把落款换成用户的小红书号。
- `smoke.mjs` 在 320×568 / 360×740 / 375×667 / 390×844 四个视口跑你写的流程，带一个模拟的 `window.xhs`，检查报错和外网请求，并截图。截图要**自己看一遍**：小屏首屏有没有被挡、结果卡有没有溢出。

## 验收

- `check.mjs` 0 错误；官方审计 PASS；ZIP 根目录有 `index.html`、≤10 MiB
- 冒烟全部 PASS，截图看过

## 出站

`stage = "first-playable"`，`version.code` 写当前版本号，commit。
