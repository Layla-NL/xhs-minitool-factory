# 03 · 设计

- **进站条件**：`gates.proposal.passed`。
- **产物**：`tools/<slug>/design/design.md`；`tools/<slug>/content/*.json`（内容唯一来源）；分布模拟脚本。

## 顺序：从转发倒推，不从题目开始

1. **分享图要什么**：先读 `playbooks/share-psychology.md`。写清结果卡上每个字段、首屏（评论区缩略图只看得到上半截）必须出现什么。
2. **结果字段从哪来**：每个字段对应哪道题 / 哪个答案。**没有来源的字段不许出现**（见 `playbooks/result-honesty.md`）。
3. **题目 / 玩法**：最后才写。每题让不同处境的人都能找到自己（上班 / 学生 / 自己干 / 待业换轨 / 照顾家），每题有中性兜底项，题干说具体场景。

## 内容写成 JSON

所有题目、选项权重、结果、文案放在 `content/<name>.json`，代码只读它。好处：改文案不碰逻辑；模拟脚本、冒烟测试、出图脚本都读同一份数据。

参考 `examples/life-receipt-2026/content/receipt.json` 的结构：`dims`（维度）、`questions`（选项带 `d` 权重、`item` 进结果的措辞、`why` 判定依据短语）、`identities`（traits / line / best / rival）、`hidden`（隐藏款条件）、`ratings`、`pride`（备注规则）。

> 按钮上的措辞（只有自己看见，可以直白）和进结果图的措辞（公开，要体面）是两套字段。

## 用模拟把分布调匀

写一个模拟脚本（参考 `examples/life-receipt-2026/content/simulate.js`），随机作答 30 万次，输出：

- 每个结果的占比 → 普通结果大约 **1%–6%**，没有扎堆
- 隐藏款占比 → 最稀有的 **< 1%**
- 备注 / 文案规则命中率 → 全部能被命中，兜底 **< 1%**
- 结果卡上的「稀有度」直接用模拟值写进 `src/data.js`，**这样它才是真的**

计分建议用**相对分**：每个维度得分除以随机作答时的期望值，避免某些维度天然高分导致结果扎堆。

## 设计时就要定下的平台相关项

- 用到的端能力和版本门槛（`shared/lib/xhs.js` 有封装）；版本不够时的降级（存图 → 弹层提示截图）。
- 分享图尺寸 3:4；作者落款位置（`factory.local.json` 的 `issuer`，小字放在不抢主视觉的位置）。

## 验收

- 模拟输出满足上面的分布要求
- design.md 的字段表每一行都有来源
- 文案过一遍 `playbooks/result-honesty.md` 的检查表

## 出站

`stage = "build"`；PROJECT_LOG 的「决策记录」写下关键取舍和原因。
