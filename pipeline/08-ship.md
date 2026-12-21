# 08 · 上传、扫码预览、送审 ⛳ 节点 3

- **进站条件**：07 完成；`redapp-cli` Skill 已装、已登录（见 00）。
- **产物**：送审回执（appId、版本、状态）；本地操作记录。

**全程按 `redapp-cli` Skill 的 `references/workflows.md` 执行**，下面是顺序和我们踩过的点。

本站所有中间文件（`submit.json`、`preview.json`、二维码、上传回执、预览确认记录）放在 `tools/<slug>/.ops/`，已 gitignore；下面命令里的文件名都指这个目录。

## 1. 版本门禁和配置

```sh
node "<Skill 目录>/redapp-cli/scripts/ensure-cli.mjs"      # status 必须是 current / installed / updated
redapp whoami --agent
redapp config --source thirdAgent --agent                   # 拿当前可选的类目 code 和权限 code
```

把 config 返回的类目和权限记进 `platform/facts.md`（带日期）。我们 12-19 拿到的：

- 类目：`efficiency_life` / `casual_game` / `image_creation` / `learning_education` / `query_tool` / `entertainment`（娱乐测试）/ `other`
- 权限：`photos`（相册）/ `camera` / `microphone` / `location` / `apiCloudStore`

> 权限清单里没有的能力（Storage、评论、振动、分享、窗口信息）不用勾。只勾实际调用的，12-22 起平台会校验。

## 2. 上传（每个文件两步：dry-run → confirm）

```sh
redapp upload --file tools/<slug>/dist/<slug>-v<ver>.zip --type pkg   --dry-run --agent
redapp upload --file tools/<slug>/dist/<slug>-v<ver>.zip --type pkg   --confirm "<planHash>" --agent
redapp upload --file tools/<slug>/marketing/assets/icon.png  --type image --dry-run --agent   # 再 confirm
redapp upload --file tools/<slug>/marketing/assets/cover.png --type image --dry-run --agent   # 再 confirm
```

记下每个 `fileId` 和代码包 `md5`。

## 3. 写送审表单，生成手机预览

`submit.json`（新工具不写 `appId`）：

```json
{
  "appName": "≤14 字",
  "slogan": "≤14 字",
  "iconFileId": "<icon fileId>",
  "coverFileId": "<cover fileId>",
  "version": "1.0.0",
  "pkgFileId": "<zip fileId>",
  "md5": "<zip md5>",
  "categories": ["entertainment"],
  "authorizations": ["photos"]
}
```

`preview.json` 用同一组 `pkgFileId` / `md5` / `appName` / `iconFileId` / `version`：

```sh
redapp preview --source thirdAgent --file preview.json --dry-run --agent
redapp preview --source thirdAgent --file preview.json --confirm "<planHash>" --qr-out preview-qr.png --agent
redapp submit  --source thirdAgent --file submit.json  --dry-run --agent      # 先预演，确认表单没问题
```

预览的几个限制（2026-12 实测）：

- `preview.json` 只收 `appName` / `iconFileId` / `version` / `pkgFileId` / `md5`，**不能带权限**。用到「用户头像和昵称」（排行榜）这类权限的工具，预览里调用会报未授权，不代表正式版不行；权限只在 `submit.json` 的 `authorizations` 里勾。
- **每次预览都是新的临时 appId**，同名重新预览也一样。预览里没法验证「更新一版后用户存档还在不在」。
- 包里超过 200 个文件，预览直接拒收（见 `04-build`）。
- 预览返回的 `previewUrl` 形如 `xhsdiscover://miniTool/<appId>_develop?xhsMpScreenMode=full`，在装了小红书的手机上直接打开这个链接就能进预览，不用扫码；能远程操控手机的工具（如 iOS 自动化）可以用它自己跑真机自测。链接后面加的参数进不了 `launchOptions`。
- 预览里 `navigateToMiniTool` 方法存在但跳不出去（跳预览 30101、跳已上线工具 15201），不要指望在预览里验证工具间跳转。

## 4. 找用户 ⛳

发：二维码图片 + 送审摘要（名称、简介、类目、权限、版本、图标和封面缩略图）+「用小红书 App 扫码玩一遍，没问题请回复『预览通过，可以送审』」。

- 用户说「已扫码」「看了」不算；要明确说预览通过 / 可以提审。
- 用户反馈问题：修 → 重新打包上传 → **重新生成预览**（`--qr-out` 不能覆盖旧文件，换文件名）→ 再找用户。
- 记录确认依据（用户原话 + 时间 + 包和表单的 sha256），存在本地操作记录目录。

## 5. 送审

```sh
redapp submit --source thirdAgent --file submit.json --dry-run --agent                 # 重新 dry-run 拿新的 planHash
redapp submit --source thirdAgent --file submit.json --confirm "<planHash>" --agent
redapp status --source thirdAgent --app-id "<appId>" --agent
```

- 只有返回 `status: submitted` 才算提交成功。注意：**送审返回的 appId 可能和预览时的不一样**，以送审返回的为准。
- 对用户说「已提交审核，审核中」，不说「已发布」。

## 出站

`gates.preview = { passed, at, evidence }`，`release = { status, submittedAt }`，`stage = "after-launch"`，`next = "查审核结果"`。**appId 只写进 `factory.local.json` 的 `apps.<slug>.appId`**，不写进 factory.json。
