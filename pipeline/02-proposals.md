# 02 · 选题 ⛳ 节点 1

- **进站条件**：01 的 summary 已写好。
- **产物**：`docs/proposals/<日期>-batch-N.md`；用户选定后建 `tools/<slug>/` 和 `factory.json`。

## 动作

写 3–4 个候选。每个候选**必须**包含：

| 栏目 | 说明 |
| --- | --- |
| 一句话玩法 | 30 秒能懂；说不清就不是好选题 |
| **转发那一刻** | 用户点「保存 / 发评论」时心里那句话（见 `playbooks/share-psychology.md`）。写不出来就换题 |
| 可晒的产物 | 结果卡长什么样，首屏缩略图里能看到什么 |
| 为什么是现在 | 对应哪个节点 / 热点 / 激励截止日 |
| 平台抓手 | 用到哪些平台能力（存相册、带图评论、Storage 恢复……），竞品没用上的优先 |
| 工期和风险 | 参照：测试类工具 Agent 做到可送审约 1 天（含 2–3 轮盲测），审核 1–2 个工作日，过审后用户才能发笔记。赶激励截止日的，倒推提审日期写出来；赶不上就直说。依赖内测能力的写明（内测 AI 接口的工具无法通过第三方 Agent 上传） |

最后给出**你的推荐**和理由（投入、时效、能顺手搭起哪些可复用的东西）。

## 找用户 ⛳

发给用户：候选表（精简版）+ 推荐 + 一句「选哪个？」。不要附长文，链接到 proposals 文件。

用户选定后：

```sh
mkdir -p tools/<slug>/{src,content,design,marketing}
cp tools/_template/factory.json tools/<slug>/factory.json   # 改 slug / name / genre
```

把 `gates.proposal` 写成 `{ "passed": true, "at": "<日期>", "evidence": "<用户原话>" }`。

## 出站

`factory.json.stage = "design"`，`next = "按 pipeline/03-design.md 写设计稿"`。
