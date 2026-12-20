# 00 · 环境

- **进站条件**：新机器第一次用，或 `status.mjs` 提示缺 Skill / CLI，或 `platform/facts.md` 超过 14 天未核实。
- **产物**：官方 Skill 已安装并验证；本仓库依赖就绪；官方文档已重新拉取并比对。

---

## 1. 装官方 Skill 和 CLI（二选一，推荐 A）

### A. 创作服务平台的「Agent 口令」（我们用的就是这个）

用户操作，需要登录：

1. 打开 [小红书创作服务平台](https://creator.xiaohongshu.com/new/red-app)，登录小红书账号，进入 **Builder Hub → 小工具**。
2. 点 **「用agent创作」**。
3. 勾选 **「让agent帮我管理小工具」**，复制弹窗里的开发口令，整段发给你。

这段口令会让你下载并安装两个官方 Skill：

| Skill | 作用 |
| --- | --- |
| `minitool-zip-builder` | 容器开发规范：能用什么、不能用什么、怎么打包、自带 `audit_artifact.mjs` 审计脚本 |
| `redapp-cli` | 管理小工具：登录、上传代码包和图片、生成手机预览二维码、送审、查状态；自带 `ensure-cli.mjs` 版本门禁（CLI 由 npm 包 `redskillhub-upload` 提供） |

照口令执行即可。口令里的安全要求要遵守：下载到临时目录、检查 ZIP 路径安全（拒绝绝对路径、`..`、软链接，忽略 `__MACOSX` / `._*`）、装到当前 Agent 的用户级技能目录、装完用 Agent 自己的技能发现机制验证、用进程级临时 npm prefix 跑 `ensure-cli.mjs`（`status` 为 `current` / `installed` / `updated` 才算成功）。

> 注意：macOS 会定期清理 `/tmp`，装在那里的 CLI 过几天会只剩半截（报 `ERR_MODULE_NOT_FOUND`）。验证完以后，日常使用改装到一个持久目录（例如 `~/Library/Application Support/redapp-cli/npm-prefix`）：`NPM_CONFIG_PREFIX=<该目录> node <SKILL_DIR>/scripts/ensure-cli.mjs`，用前把 `<该目录>/bin` 加进 PATH。登录状态不受影响。

> **口令以平台当次给的为准**，不要沿用别人存下来的旧口令：Skill 版本会更新，口令里的下载地址也会变。

### B. 官方文档的通用安装

把 <https://miniapp-sandbox.xiaohongshu.com/minitool/guide/install.md> 这个地址连同下面这段话发给 Agent（原文见官方「Agent 安装与召回」页）：

```text
阅读我提供的小工具官方安装文档。先识别操作系统、当前 Agent、Node.js 和 npm，再在当前项目安装或复用 MiniTool CLI，并验证实际 CLI 版本。按文档执行 redminitool setup，回显实际 Skill 版本、安装路径和检查结果。任何一步失败就报告实际错误。开始改写前，按任务读取官方专题。
```

它对应的命令（Node.js 20+）：

```sh
npm install --global @skillbuilder/minitool-cli@latest --registry=https://registry.npmjs.org/
redminitool --version
redminitool setup --client claude --mode skill --json          # 其他 Agent：codex / cursor / vscode
redminitool setup --client claude --mode skill --check --json
```

> 本仓库 `08-ship` 的上传 / 预览 / 送审步骤按 A 装上的 `redapp-cli` 编写。用 B 的话，以 `redminitool` 实际提供的命令为准，并相应调整 08。

### 多个 Agent 共用

Skill 装在哪个目录，只有对应的 Agent 能发现。常见用户级目录：

| Agent | 目录 |
| --- | --- |
| Claude Code | `~/.claude/skills/` |
| Codex / OpenCode / 通用 | `~/.agents/skills/` |
| Gemini CLI | `~/.gemini/config/skills/`（以官方文档为准） |

装完要**新开会话**（或 `/reload`），旧会话不会自动加载新 Skill。

---

## 2. 登录（需要用户）

第一次要上传时，`redapp-cli` 会触发登录：展示二维码 → 用户用小红书 App 扫 → 你等同一个进程返回登录结果。**不要把「用户说已扫码」当成登录成功**，以 CLI 返回为准。登录后 `redapp whoami` 确认账号和环境（prod）。

---

## 3. 本仓库依赖

```sh
bash shared/scripts/setup.sh      # 装 acorn + playwright-core；找不到浏览器时用本机 Chrome 或装 Chromium
```

`shared/scripts/pack.sh` 会自动在常见技能目录里找官方 `minitool-zip-builder` 的审计脚本；找不到时设置 `MINITOOL_SKILL_DIR=<Skill 目录>`。

---

## 4. 拉官方文档并比对

官方文档是唯一契约，规则会改（例如 12-22 起的权限校验）。每轮开工前：

1. 读 <https://miniapp-sandbox.xiaohongshu.com/minitool/guide/llms.txt>，拿到专题列表。
2. 把和本次相关的专题（运行环境、ZIP 打包、API 一览、版本、存储、存图）拉到本地 `docs/official-snapshot/<日期>/`（不入公开仓库，见 `.gitignore`）。
3. 和上一次快照做差异；有变化就更新 `platform/spec-checklist.md`、`platform/facts.md` 并在 PROJECT_LOG 记一条。

---

## 验收

- Agent 的技能列表里能看到 `minitool-zip-builder` 和 `redapp-cli`
- `ensure-cli.mjs` 返回 `status: current|installed|updated`
- `bash shared/scripts/setup.sh` 输出「浏览器可用」或「使用本机 Chrome」
- `platform/facts.md` 的核实日期是今天

## 出站

在 `docs/PROJECT_LOG.md` 的「当前状态」写上：Skill 版本、CLI 版本、登录账号环境（只写 prod / beta，不写账号 ID）。
