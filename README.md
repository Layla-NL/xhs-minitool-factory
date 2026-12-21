# xhs-minitool-factory · 小红书小工具生产线

把「用 AI Agent 做一个小红书小工具」整理成一条能照着走的流水线：**fork 下来，对你的 Agent 说一句话，它从调研一路做到送审，只在 4 个节点找你。**

它来自一个真实做完、已经过审上线的工具：「2026 人生小票」（在 [`examples/`](examples/life-receipt-2026/) 里，完整源码 + 设计稿 + 盲测记录 + 笔记 + 配图脚本）。

---

## 三步开工

**1. 拉一份到本地**

```sh
# 推荐：用模板建一个你自己的私有仓库（项目记录里会有你的选择和账号相关信息，别放公开仓库）
gh repo create my-xhs-tools --template Layla-NL/xhs-minitool-factory --private --clone

# 或者直接 clone / fork
git clone https://github.com/Layla-NL/xhs-minitool-factory.git
```

**2. 装官方 Skill（只做一次）**

去 [小红书创作服务平台](https://creator.xiaohongshu.com/new/red-app) → Builder Hub → 小工具 → **「用agent创作」** → 勾选 **「让agent帮我管理小工具」** → 复制口令，发给你的 Agent。它会装好两个官方 Skill：`minitool-zip-builder`（开发规范 + 打包审计）和 `redapp-cli`（上传 / 预览 / 送审）。详见 [`pipeline/00-setup.md`](pipeline/00-setup.md)。

**3. 在仓库目录里打开你的 Agent，发一句话**

```text
读 AGENTS.md，按流水线给我做一个小红书小工具。我的小红书号是 XXX。
```

Claude Code、Codex、Cursor、Gemini CLI 都可以（`CLAUDE.md`、`GEMINI.md` 都会引导到 `AGENTS.md`）。Agent 第一件事会问你要第 2 步的口令（如果还没装）和你的小红书号（印在结果图落款上）。

---

## 你只需要出手 4 次

| | 节点 | 你做什么 |
| --- | --- | --- |
| ⛳ 1 | 选题 | 从 Agent 给的 3–4 个候选里选一个 |
| ⛳ 2 | 初版 | 点开预览链接玩一下，说哪里不对 |
| ⛳ 3 | 扫码预览 | 用小红书 App 扫二维码真机玩一遍，回复「预览通过，可以送审」 |
| ⛳ 4 | 发笔记 | 过审后在 App 里发笔记，「添加小工具」挂上，带 #小红书小工具 |

另外：第一次装 Skill 要你去创作服务平台复制口令，第一次上传要扫码登录一次。其余（调研、设计、写代码、测试、盲测、出图、写文案、上传、送审）都由 Agent 完成。

---

## 里面有什么

```text
AGENTS.md                 Agent 总纲：角色、节点、流水线、规矩
pipeline/00–09            每一站的作业单：进站条件 → 动作 → 产物 → 验收 → 找人 → 出站
playbooks/
  share-psychology.md     转发心理：分享图 = 「我愿意让别人看见的这一面」
  result-honesty.md       结果诚实：不编数字、结论要能从答案推出（三轮盲测换来的）
  blind-test.md           盲测提示词：让一个什么都不知道的 AI 去玩
  note-writing.md         笔记标题 / 正文 / 话题 / 配图顺序
  character-assets.md     虚拟角色资产：人设框架、出图和声音流程、角色之间怎么错开
platform/
  spec-checklist.md       容器规范清单
  facts.md                会过期的平台事实（激励、权限、类目），每条带核实日期
shared/
  lib/xhs.js              端能力封装：判空 → 版本 → 方法存在 → 失败降级
  scripts/
    setup.sh              装依赖
    status.mjs            看每个工具在哪一站、下一步做什么（换 Agent / 断线后从这里恢复）
    check.mjs             静态合规检查（内联脚本、外链、禁用 API、ES2017 语法）
    pack.sh               组装 → 检查 → 官方审计 → 打包 → ZIP 自检
    smoke.mjs             4 个手机视口的自动冒烟测试（模拟 window.xhs，检查报错和外网请求）
examples/life-receipt-2026  参考成品
tools/                    你的工具放这里
docs/PROJECT_LOG.md       项目记录模板（Agent 持续更新）
```

## 自己跑一遍示例

```sh
bash shared/scripts/setup.sh
node examples/life-receipt-2026/content/simulate.js            # 30 万次随机作答，看结果分布
shared/scripts/pack.sh examples/life-receipt-2026 0.3.3        # 打包 + 审计
node shared/scripts/smoke.mjs examples/life-receipt-2026/dist/build \
     examples/life-receipt-2026/dist/smoke examples/life-receipt-2026/content/smoke-test.mjs
python3 -m http.server 8080 -d examples/life-receipt-2026/dist/build   # 浏览器打开 http://127.0.0.1:8080/
```

## 说明

- 官方 Skill、CLI、文档归小红书所有，本仓库不包含，按 `pipeline/00-setup.md` 从官方渠道获取；规则以 [官方文档](https://miniapp-sandbox.xiaohongshu.com/minitool/guide) 为准。
- 示例的题目和文案仅供学习参考，请不要原样上架。
- 代码 MIT。
