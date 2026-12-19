# 2026 人生小票（life-receipt-2026）· 示例工程

> 本流水线的参考成品，已于 2026-12-19 送审（1.0.0）。**复制它起步做你自己的测试，不要原样上架**：平台按搬运处理，也拿不到激励。结果图落款在 `content/receipt.json` 的 `config.issuer` 里改成你自己的小红书号。

11 道题（含 4 道多选），每个答案都会打印成小票上的一行；结账得到星座式年度身份（30 常规 + 3 隐藏款，含 3 个特质、最搭 / 互怼）、判定依据、店长手写备注、专属标签、「从夯到拉」评级、支出构成、2027 兑换券；用户可点任意一行用红笔圈成「本单主打」，存相册 / 带图晒评论区。设计见 [`design/test-system-v2.md`](design/test-system-v2.md)。

## 目录

| 路径 | 说明 |
| --- | --- |
| `src/index.html` | 唯一入口，内联 CSS，`defer` 加载脚本；静态首屏 = 第 1 题 |
| `content/receipt.json` | **内容源**：题库、身份、备注规则、评级 |
| `src/data.js` | **生成文件**：`node content/simulate.js --write` 由 receipt.json + 归一化系数 + 稀有度生成 |
| `src/logic.js` | 计分 / 身份判定（隐藏款优先：big → ghost → sober → 前两维） |
| `src/model.js` | 小票数据模型（金额、找零、条码，seed 可复现） |
| `src/render.js` | Canvas 导出 750px 宽 PNG |
| `src/app.js` | 交互、存图、评论、分享、Storage 恢复、好友快照对比 |
| `content/simulate.js` | 随机作答抽样：静态检查、身份 / 评级 / 备注分布、生成 data.js |
| `design/` | 设计文档、写稿 brief、Gemini 原稿 |
| `content/smoke-test.mjs` | 手机视口自测流程（被 `shared/scripts/smoke.mjs` 调用） |
| `marketing/` | 配套笔记文案 |

## 构建与自测

```sh
node examples/life-receipt-2026/content/simulate.js --write       # 改 receipt.json 后必跑
shared/scripts/pack.sh examples/life-receipt-2026 0.3.3          # → dist/life-receipt-2026-v0.3.3.zip
node shared/scripts/smoke.mjs examples/life-receipt-2026/dist/build \
     examples/life-receipt-2026/dist/smoke examples/life-receipt-2026/content/smoke-test.mjs
```

## 用到的端能力（上传时只勾了「相册」：其余能力不在平台权限清单里）

存相册 `saveImageToPhotosAlbum`（9420）· Storage（9460）· 评论 `interactionOpenApi` + `writeTempFile`（9490）· 窗口信息（9490）· 振动（9500）· 分享 `share`（9530，仅全屏）。不用相机 / 麦克风 / 头像昵称。版本不足时全部降级（存图 → 预览弹层提示截图）。

## 当前分布（v0.3.3，随机作答 30 万次）

常规身份 1.2%–5.2%；隐藏款：大结果本人 2.8%、硬扛冠军 0.7%、人间清醒 0.4%。评级（纯自评，仅「超值」按收获分夯 / 顶级）：夯 8% / 顶级 12% / 人上人 20% / NPC 40% / 拉 20%（均匀随机作答；真人自评会更偏上）。52 条店长备注全部可命中，兜底仅 0.2%。

## 未验证

真机 / 模拟器容器内表现；Chrome 61 内核实测；评论快照 `miniToolSnapshotInfo` 在别人打开时的回读字段（文档未写明，已做多路径兜底）。
