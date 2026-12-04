# 内置 last30days 引擎

`vendor/last30days/` 是 **last30days-skill v4.3.2** 的完整副本，随仓库一起分发，让项目在**任何机器**上 clone 下来就能跑雷达层与轮换层，无需另外安装 OpenSkills。

## 来源与许可

- 上游：<https://github.com/mvanhorn/last30days-skill>
- 版本：`v4.3.2`（`skill.json` 中声明，`updated: 2026-11-19`）
- 许可：**MIT**，版权所有 © 2026 Matt Van Horn
- 完整许可文本见 [`last30days/LICENSE`](./last30days/LICENSE)，**请勿删除**——MIT 要求在所有副本中保留版权声明与许可声明。

副本内容未经功能性修改，仅做了打包所需的清理（排除 `__pycache__` / `*.pyc`）。

## 为什么可以免密钥跑

`references/setup-wizard.md` 明确写明：Reddit / Hacker News / Polymarket / GitHub / Web 属于 always-on 源，不需要任何 setup。X 需要浏览器 cookie 或 `XAI_API_KEY`，而本项目按需求规格统一使用 `EXCLUDE_SOURCES=x` 绕开它。

Python 侧 **零第三方依赖**（全是标准库），因此云端只需 Python 3.12+，不需要 `pip install` 任何东西。

可选 CLI（`yt-dlp`、Digg / arXiv / Techmeme / Yahoo Finance 的 `*-pp-cli`）属于 best-effort 增强，缺失时相应源降级，不影响雷达层主流程。

## 目录结构

```
vendor/last30days/
├── LICENSE                 # MIT，必须保留
├── SKILL.md                # 技能主文档
├── skill.json              # 版本元数据
├── agents/                 # agent 配置
├── references/             # 17 篇参考文档（runtime / discovery / verification 等）
└── scripts/
    ├── last30days.py       # 入口
    └── lib/                # 各数据源与解析器
```

共 186 个文件，约 4 MB。

## 如何升级

如果本地有更新的 OpenSkills 副本：

```bash
node tools/sync-vendor.js --from "D:/path/to/OpenSkills/skills/last30days"
node tools/sync-vendor.js --check      # 只看版本差异，不复制
```

脚本会保留 `LICENSE`、清理缓存文件，并打印版本变化。

## 配置优先级

`lib/config.js` 按以下顺序定位引擎：

1. `LAST30DAYS_ENGINE`（显式脚本路径）
2. `LAST30DAYS_ROOT/skills/last30days/scripts/last30days.py`（自己的 OpenSkills）
3. **本内置副本**（无需任何配置）

也就是说：设了 `.env` 用你自己的，没设就用内置的。容器镜像与 GitHub Actions 都走第 3 条。

## 云端两种用法

| 方式 | 入口 | 触发 |
|---|---|---|
| 定时批处理 | `tools/collect-radar.js` → `data/radar.json` | `.github/workflows/collect.yml`，每天 08:00 / 20:00 |
| 在线实时 | `server.js` 的 `/api/engine/run` | 控制台「引擎运行」按钮，需部署容器（`Dockerfile`） |

前者零成本、无需账号；后者能实时跑但需要部署到支持容器的平台。
