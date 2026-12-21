# 小红书小工具 · 官方规范清单

- 核对日期：2026-12-19
- 来源：官方开发者文档 <https://miniapp-sandbox.xiaohongshu.com/minitool/guide>（Agent 可读入口 `llms.txt`；本地镜像按 `pipeline/00-setup.md` 拉到 `docs/official-snapshot/<日期>/`，不入库）
- 开发规范 Skill：`minitool-zip-builder` v1.11.1（`~/.agents/skills/minitool-zip-builder`）
- 规则：**在线文档是唯一 API 契约**。每次开工前重新拉取 `llms.txt` 与 `topics.json`，与本快照做差异比对，变化写进下方「变更记录」。

## 0. 近期平台通知（必须遵守）

| 日期 | 通知 | 对我们的影响 |
| --- | --- | --- |
| **2026-12-22 生效** | 权限校验升级：调用上传时**未勾选**的权限会被拦截（含已上线工具） | 上传时按实际用到的能力勾选权限（相机/麦克风/头像昵称等）；用排行榜必须勾「用户头像昵称授权」 |
| 2026-12-07 | AI 文本模型 `deepseek-v4-flash` 下线 → `DeepSeek-V4.1-Flash-1017` | 若用 AI（内测加白）只用新模型 ID |
| 2026-11-30 | 关注弹窗接口下线；容器右上角「···」常驻关注入口 | **不要**在工具里做"关注后解锁"；引导关注只能靠文案指向右上角 |

## 1. ZIP 包结构（上传硬门禁）

- [ ] ZIP 根目录**只有一个** `index.html`（不能多套一层目录）
- [ ] ZIP 非空、**≤ 10 MiB**；解压后 **≤ 30 MiB**；条目 **≤ 2000**
- [ ] 性能目标：ZIP **≤ 2 MiB**（我们的内部目标：≤ 500 KB）
- [ ] 文件类型白名单：`.html .css .js .json .png .jpg .jpeg .gif .webp .svg .woff .woff2`
  - 🔊 **音频**：官网白名单没列，但实测（2026-12-21，iPhone，小红书 9.58）包内 `.mp3` / `.m4a` 能上传、能过预览检测、能播（`<audio src="./audio/x.mp3">` 或 Web Audio 解码都行）。**`data:` / `blob:` 音频地址被容器 CSP（media-src）拦**，不要用。安卓未测。
- [ ] 不含源码、source map、构建配置、`node_modules`、`.git`、`.DS_Store`、`__MACOSX`
- [ ] 无绝对路径、无 `..` 路径段、无符号链接、无重复条目；文件名大小写与引用一致
- [ ] 自检命令：`wc -c` / `unzip -l` / `unzip -t` / `unzip -Z1`；Skill 审计脚本 `audit_artifact.mjs`

## 2. HTML / 资源引用（CSP）

- [ ] **禁止内联脚本** `<script>…</script>`、行内事件 `onclick=`、`javascript:` URI → 全部 JS 外置 `<script src="./app.js">`，事件用 `addEventListener`
- [ ] **禁止** `eval` / `new Function` / WebAssembly / `data:`、`blob:` 脚本 / module Worker
- [ ] **允许**内联 `<style>` 与 `style="..."`
- [ ] 只用包内**相对路径**（`./app.js`）；禁止 `<base>`、根绝对路径（`assets/` 外移场景除外）、任何外域（CDN、字体、图片）
- [ ] 图片可用包内文件、`data:`、`blob:`；字体只能包内 `.woff/.woff2`
- [ ] 保留 `<meta name="viewport" ...>`；**JS 执行前就有可见首屏**（静态 HTML 骨架）
- [ ] `assets/` 目录：大图/非首屏资源放这里可参与平台外移优化（9.53.3+），须准备加载失败占位；首屏关键小资源放 `assets/` 之外

## 3. 禁用的 Web 能力（调用会失败）

- 网络：`fetch` / `XMLHttpRequest` / WebSocket / SSE / WebRTC —— **页面完全离线**
- 剪贴板（`navigator.clipboard`、`execCommand('copy')`）→ 不能做"一键复制口令"
- `window.open`、`target="_blank"`、站外跳转、小工具间跳转、`<form>` 提交跳转、`iframe`
- `a[download]` / blob 下载 → 保存图片用 `saveImageToPhotosAlbum`
- **长按菜单已禁用** → 用户不能长按存图，必须给"保存到相册"按钮
- `requestFullscreen`、Wake Lock（→ `setKeepScreenOn`）、Web 传感器（→ 平台陀螺仪）、`navigator.geolocation`（→ `getLocation`）
- SharedWorker / Service Worker；classic Dedicated Worker 需 9.53+
- `window.prompt` 禁用；`alert` / `confirm` 可用（原生 UI，但体验差，尽量自绘）
- 存储：**正常业务必须用容器 Storage**（`setStorage` 等，9.46+）；版本未知/SDK 缺失/失败**不得**回退 localStorage

## 4. 兼容基线

- 系统：Android 10+ / iOS 18.4+；Android 内核按 **Chrome / WebView 61** 兜底
- JS 交付 **ES2017**（可用 async/await；不能直接写 `?.`、`??`、对象展开 `{...a}`、`Array.prototype.flat` 等需检测）
- CSS 以 Chrome 61 为基线：Flex 用 margin 代替 `gap`；`clamp()/min()/max()`、`aspect-ratio`、`dvh`、`:has()`、`backdrop-filter` 只能做增强并保留回退
- 安全区：`viewport-fit=cover` + `env(safe-area-inset-*)` + 模拟器注入的 `--safe-area-inset-*`；顶部按钮避让用 `getWindowInfo`（9.49+，胶囊 9.55+）
- 触摸：优先 Pointer Events；拖拽区局部 `touch-action`

## 5. 平台 JS API（`window.xhs.miniTool`，调用前：判空 → 版本 → 方法存在 → 处理失败）

| API | 最低客户端 | 用途 / 要点 |
| --- | --- | --- |
| `getLaunchOptions` | — | 取 `miniToolEnv.buildVersion`（末 3 位为编译号，`9462004` = 9.46.2） |
| `setStorage/getStorage/...` | 9.46 | 单 key ≤ 1 MB，总 ≤ 10 MB；data 必须 JSON 字符串；iOS 不存在的 key 返回 `""` |
| `saveImageToPhotosAlbum` | 9.42 | `filePath` = `data:` 或 `writeTempFile` 路径；须用户点击触发，**且调用要直接写在 click/tap 回调里**（见下） |
| `writeTempFile` | — | 大 base64 → 临时文件路径 |
| `postNote` | — | 唤起发笔记页，标题 ≤20 字、正文 ≤1000 字、1–18 图 |
| **`interactionOpenApi`** | 9.49 | **带图片+文字草稿直接打开评论编辑器**（会先关闭小工具）；`miniToolSnapshotInfo` ≤2KB，用户从评论区再打开工具时可读回 → 可做"点开别人的结果" |
| `getWindowInfo` | 9.49（胶囊 9.55） | 安全区与胶囊按钮避让 |
| `vibrateShort/Long` | 9.50 | `type: heavy/medium/light`，避免高频 |
| 陀螺仪 | 9.50 | 角速度 x/y/z |
| `share` | 9.53 | **仅全屏容器**；`card` / `image`（image 仅站内私信）；**每人每工具每天 ≤10 次** |
| `setKeepScreenOn` | 9.55 | 游戏防熄屏 |
| 排行榜 `submitScore/getRankList/getMyRank` | 9.51（**内测**） | 必须勾「头像昵称授权」，1005 时隐藏入口；不能当核心依赖 |
| 云存储 | 9.51（**内测**） | 不作核心依赖 |
| `rewardAuthor` / 关闭挽留 | 9.53.3（内测） | 赞赏，需开通 |
| AI 文本生成 `window.xhs.AI` | 内测加白 | 每用户每天 100 次；**内测 AI 的工具不能经第三方 Agent 上传** |

## 6. 性能预算

- ZIP ≤ 2 MiB 目标；单个 html/css/js/json > 2 MiB 或文本合计 > 5 MiB 需复查
- 单条 Base64（解码后）> 100 KiB 改用独立文件；> 1 MiB 必须拆
- Canvas/WebGL：DPR ≤ 1.5、约 200 万像素；页面隐藏时停动画；处理 `webglcontextlost`；提交前 Android 真机图形稳定性自检

## 7. 全屏笔记体验

- 笔记预览先展示用途和代表性内容；进入后主要操作直接可达（**首屏即玩**）
- 顶部内容避让胶囊按钮；以 9:15 为观察尺寸

## 8. 交付验收流程

1. 静态审计（Skill 脚本 + 上述清单）→ 修复全部错误
2. 浏览器手机视口冒烟（320/360/375/390 宽）—— **仅作冒烟，不作验收依据**
3. 创服平台模拟器 → Android 真机扫码 → iOS 真机扫码（同一个 ZIP）
4. 记录 ZIP 路径、大小、校验结果、未验证环境

## 9. 和 Skill 随包基线（v1.11.1）相比的在线变化

- **新增能力**（基线 `js-api.md` 未收录、在线已对外）：`saveMediaToPhotosAlbum`、`getWindowInfo`、`getLocation`、`vibrateShort/Long`、陀螺仪、`share`、`setKeepScreenOn`、AI 文本生成（内测）、classic Worker（9.53+）、`assets/` 静态资源外移（9.53.3+）
- **能力更新**：权限校验 12-22 生效；关注弹窗接口下线；AI 模型替换

## 变更记录

| 日期 | 变化 |
| --- | --- |
| 2026-12-19 | 首次建档，快照 54 篇文档 |

## 服务端安全检测：相册写入要写在点击回调里（JS-MEDIA-001，2026-12-21 起）

上传后生成预览 / 送审时，平台会扫代码包。`saveImageToPhotosAlbum` 的调用如果不在 `click` / `tap` 等用户手势回调**里面**（比如封装在一个公共函数里，再由点击回调间接调用），会被判 `JS-MEDIA-001[CRITICAL]: JavaScript 无用户手势写入系统相册`，预览和送审都直接拒收。以前过审的包重新上传也会被拒，说明是新加的规则。

写法：`shared/lib/xhs.js` 只提供 `XHS.albumTarget(dataUrl)`（版本判断 + 写临时文件，返回 `{ api, filePath }` 或 `null`），页面在保存按钮的回调里直接调用：

```js
el.save.addEventListener('click', async function () {
  var img = getImage();
  var t = await X.albumTarget(img);
  if (!t) return previewSheet(img);            // 当前环境不能直接存
  await t.api.saveImageToPhotosAlbum({ filePath: t.filePath });
});
```

回调前面有 `await`（等按钮重绘、写临时文件）不影响通过。本地的 `pack.sh` / 官方 Skill 审计都查不出这一条，只有上传后请求预览才知道：**送审前先跑一次 `redapp preview`**。

