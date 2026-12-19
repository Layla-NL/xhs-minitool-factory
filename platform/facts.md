# 会过期的平台事实

> 每条带「核实日期」和来源。**用之前看日期：超过 14 天的先重新查**（官方文档、`redapp config`、搜索最新公告），查完改日期。

| 事实 | 内容 | 核实日期 | 来源 |
| --- | --- | --- | --- |
| 长线激励计划 | 带 #小红书小工具 发布自己做的小工具笔记 +3 万曝光；笔记 ≥100 赞再 +5 万；千粉以下作者、首次发布前 30 天的新人每次推流额外 +2 万；不用报名，48 小时内收到激励消息（周末节假日顺延）；刷赞 / 互赞 / 批量重复 / 功能与描述不符 / 搬运抄袭不算 | 2026-12-19 | 媒体与社群公告的多方转述（科技薯公告、小工具社群公告），非官方原文 |
| 激励起止 | 截止 2026-12-31；开始日期有 10-28 和 11-01 两种说法；是否延续到 2027 未知 | 2026-12-19 | 同上 |
| 审核时长 | 常规 1–2 个工作日；改版重新审核 | 2026-12-19 | 媒体转述 + 实际送审 |
| 权限校验 | 12-22 起上传时必须勾选实际用到的权限 | 2026-12-19 | 平台通知（见 spec-checklist） |
| 类目 code | `efficiency_life` / `casual_game` / `image_creation` / `learning_education` / `query_tool` / `entertainment`（娱乐测试）/ `other`；只能选一个 | 2026-12-19 | `redapp config` 实际返回 |
| 权限 code | `photos`（相册）/ `camera` / `microphone` / `location` / `apiCloudStore`；Storage、评论、振动、分享、窗口信息不在清单里 | 2026-12-19 | `redapp config` 实际返回 |
| 表单限制 | 名称、简介各 ≤14 字（JS `.length`）；版本三段数字；图标 1:1 ≤5 MiB；封面 3:4 ≤10 MiB | 2026-12-19 | `redapp-cli` Skill `form-limits.md` |
| 包体限制 | ZIP ≤10 MiB、解压 ≤30 MiB、≤2000 个条目、根目录 `index.html` | 2026-12-19 | `minitool-zip-builder` Skill |
| 兼容基线 | Android 10+ / iOS 18.4+；产物须兼容 ES2017 + Chrome / WebView 61 | 2026-12-19 | 官方「运行环境」 |
| 内测能力 | 用了内测 AI 接口的工具无法通过第三方 Agent 上传 | 2026-12-19 | 官方「运行环境」 |
| 官方 Skill 获取 | 创作服务平台 → Builder Hub → 小工具 →「用agent创作」→ 勾选「让agent帮我管理小工具」→ 复制口令 | 2026-12-19 | 官方「运行环境 · 第三方 AI 工具开发指南」 |
| 官方 Skill 版本 | `minitool-zip-builder` 1.11.1；`redapp` CLI（npm `redskillhub-upload`）1.0.6 | 2026-12-19 | 实际安装 |
