# 05 · 可玩初版 ⛳ 节点 2

- **进站条件**：04 验收通过。
- **产物**：一个用户能直接点开玩的预览；3–4 张关键截图。

## 给用户一个能点开的预览

按方便程度选：

1. 你的 Agent 有发布网页的能力（例如 Claude 的 Artifact）：把 `dist/build/` 的内容发布成私有页面，给链接。
2. 本机起静态服务：`python3 -m http.server <端口> -d tools/<slug>/dist/build`，给 `http://127.0.0.1:<端口>/`。
3. 官方模拟器：`redapp dev --dir tools/<slug>/dist/build --agent`（见 `redapp-cli` Skill 的 dev 流程），给它返回的 URL。

> 浏览器预览只是冒烟。最终以官方模拟器 + Android / iOS 真机扫码为准（08 会做）。

## 找用户 ⛳

发：预览链接 + 截图（首屏、答题中、结果卡）+ 一句话玩法 + 「玩一下，有什么不对直接说」。

用户的意见逐条改完，再跑一遍 04 的三道自检。

## 出站

`gates.first-playable = { passed, at, evidence }`，`stage = "blind-test"`。
