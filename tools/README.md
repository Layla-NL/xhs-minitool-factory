# tools/

你自己的小工具都放在这里，每个工具一个目录：

```text
tools/<slug>/
├── factory.json        # 流水线状态（从 tools/_template/factory.json 复制）
├── README.md           # 玩法、版本、用到的端能力、上线数据
├── design/             # 设计稿、盲测报告
├── content/            # 内容 JSON（唯一来源）、模拟脚本、冒烟流程
├── src/                # index.html + 脚本
├── marketing/          # 笔记文案、出图脚本、assets/
└── dist/               # 打包产物（不入库）
```

参考 `examples/life-receipt-2026/`。
