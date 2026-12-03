# 全球资源速递 · Global Resource Express

把「每日领域动态雷达 + 9 类可核验资源清单」的作业规则，做成可以点、可以查、可以验证的网站。

不是静态归档页，也不是定时任务：规则被编码成可执行的前后端代码，数据能真实采集，检查项能真的跑。订阅与邮件已明确不在范围内。

- **零依赖**：没有 `node_modules`，不需要 `npm install`
- **双模式**：本地起服务是全功能，部署到 GitHub Pages 是只读 + 全部规则引擎
- **可选引擎**：接上 `last30days` 就能跑深度雷达；不接也能用全部核心功能

---

## 三步跑起来

```bash
git clone https://github.com/will1989/global-resource-express.git
cd global-resource-express
npm start
```

打开 <http://localhost:3000>。首次启动会自动从 `data/digests.js` 播种一期历史数据，站点不会空白。

想先确认环境是否就绪：

```bash
npm run doctor
```

它会检查 Node 版本、数据文件、端口占用、Python 与引擎、三个数据源的可达性，并给出结论。**引擎未配置只会提示，不算失败**——核心功能不依赖它。

需要自定义（端口、引擎路径、数据目录）：

```bash
cp .env.example .env      # Windows: copy .env.example .env
# 编辑 .env 后重启 npm start
```

---

## 两种模式

前端启动时探测 `/api/state`，自动选择模式，不会白屏。

| | 在线模式（`npm start`） | 静态模式（GitHub Pages） |
|---|---|---|
| 浏览 / 搜索 / 筛选 / 排序 / 分页 | ✅ | ✅ |
| CSV / JSON 导出、复制结果 | ✅ | ✅ |
| 详情抽屉、分类词典、核验判定表 | ✅ | ✅ |
| 轮换计算器、命令构造器、7 天去重 | ✅ | ✅（规则引擎同构） |
| 合规闸门、配额审计 | ✅ | ✅ |
| GitHub 三榜采集 | ✅ 实时 | ✅ 定时采集（方案 A） |
| Agent 案例库采集 | ✅ 实时 | ✅ 定时采集（方案 A） |
| 链接核验（真实打开 URL） | ✅ | ❌ 跨域限制 |
| 写入期次 / 改设置 | ✅ | ❌ |
| 运行 `last30days` 引擎 | ✅ | ❌ |

静态模式的数据新鲜度显示在状态条「数据时效」，三种取值：`实时采集` / `N 分钟前 · 定时` / `历史快照`。

---

## 方案 A：让静态站点也有真实榜单

GitHub Pages 不能跑 Node，但可以让 **GitHub Actions 定时采集**，把结果写成 `data/live.json` 提交回仓库再部署。零成本、不需要任何第三方账号。

`.github/workflows/collect.yml` 已就位，默认北京时间 **08:00 / 20:00** 各跑一次：

```yaml
on:
  schedule:
    - cron: '0 0 * * *'    # 北京时间 08:00
    - cron: '0 12 * * *'   # 北京时间 20:00
  workflow_dispatch:       # 支持在 Actions 页面手动触发
```

手动触发时可选采集范围（`all` / `trending` / `agent-cases`），以及「内容未变也强制刷新」。也可以在 Actions 页面点 **Run workflow**。

### Actions runner 抓 GitHub 比自己家宽稳

runner 在 GitHub 自己的机房里，访问 `github.com` 走内网短路径。家庭宽带受运营商出口影响，`github.com/trending` 会间歇性 `fetch failed`——本机实测过多次，三榜会集体降级到快照；同一个脚本在 runner 上三榜 3/3 通过。

### 三个已经踩平的坑

1. **`GITHUB_TOKEN` 推送不会触发其他 workflow**（GitHub 防递归机制）。所以不能指望这次提交唤醒 `deploy.yml`，部署步骤必须写在 `collect.yml` 同一个 job 里。相应地，`deploy.yml` 用 `paths-ignore: data/live.json` 跳过数据提交，避免同一次更新部署两遍。
2. **采集失败不能把好数据冲掉**。脚本遇到抓取失败会沿用上一次成功的结果并标记 `carriedOver`，界面写明「沿用 N 小时前的数据」。全失败且无历史数据时直接退出码 1，`live.json` 保持原样不动。
3. **别让定时任务刷爆提交历史**。`generatedAt` / `fetchedAt` / `snapshot` 这类时间戳每次必然不同，如果照直写，一天 2 次就是 2 个只差时间戳的空提交。现在脚本会先算「实质内容指纹」（剔除时间戳、耗时、Node 版本），**内容没变就不写文件**——实测连续两次运行都正确跳过。需要强制刷新时间戳时用 `--force`。

### 两个需要知道的运维事实

- **schedule 不是精确的**。GitHub 的 cron 触发在高峰期会延迟数分钟到数十分钟，`08:00` 实际可能 08:17 才跑。这是平台行为，不是配置错误。
- **仓库 60 天无活动时 scheduled workflow 会被自动停用**。本项目只要数据有变化就会产生提交，通常不会触发；如果确实被停用了，去 Actions 页面点一下 **Enable workflow** 即可恢复，或者手动跑一次。

本地想手动刷新这份数据：

```bash
npm run collect              # 三榜 + 案例库（内容未变则跳过写入）
npm run collect:trending     # 只采三榜
npm run collect:cases        # 只采案例库
npm run collect:force        # 强制刷新时间戳
node tools/collect-static.js --dry-run     # 只看不写
```

---

## 可选：接上 last30days 深度雷达

引擎负责「雷达层」（每日跨平台热点）和「轮换层」（按星期深挖某类主题），需要单独一份 `last30days` 脚本和 Python 3.12+。

在 `.env` 里填两项：

```ini
# 指向包含 skills/last30days 的目录
LAST30DAYS_ROOT=D:/projects/OpenSkills
# Python 不在 PATH 时填完整路径，留空会自动探测 python / py / python3
PYTHON_BIN=C:/Python312/python.exe
```

重启 `npm start`，控制台「引擎运行」会从「未配置」变成「引擎就绪」，并显示实际解释器版本与脚本路径。

配不上也不会坏：`/api/sync` 会把雷达层标记为「跳过」而不是「失败」，趋势榜和案例库照常采集。

---

## 目录结构

```
├── index.html                # 单页入口
├── server.js                 # 零依赖 HTTP 服务：静态托管 + API
├── lib/
│   ├── config.js             # 配置解析（环境变量 > .env > 默认）
│   ├── rules.js              # 规则引擎：11 类词典 / 轮换表 / 核验 / 去重 / 合规（同构）
│   ├── store.js              # JSON 持久化：期次 / 资源 / 日志 / 设置
│   └── collectors.js         # 真实采集：三榜 / 案例库 / 链接核验 / 引擎 spawn
├── assets/
│   ├── js/app.js             # 前端应用：双模式数据浏览 + 规则控制台
│   └── css/style.css         # 双主题 / 响应式
├── data/
│   ├── digests.js            # 历史日报快照（种子数据，入库）
│   ├── live.json             # 定时采集产物（Actions 或 npm run collect 生成）
│   └── store.json            # 运行时数据（gitignored，首次启动自动生成）
├── tools/
│   ├── doctor.js             # 环境自检
│   ├── reset.js              # 备份并重置本地数据
│   ├── collect-static.js     # 方案 A 的采集脚本
│   └── build_data.py         # 可选：把历史日报 HTML 解析成 digests.js
└── .github/workflows/
    ├── deploy.yml            # push 即部署 Pages
    └── collect.yml           # 定时采集 + 提交 + 部署
```

---

## 配置项

全部可选，优先级：**环境变量 > `.env` > 内置默认**。

| 变量 | 默认 | 说明 |
|---|---|---|
| `PORT` | `3000` | 服务端口，也可用 `node server.js --port 8080` |
| `HOST` | `0.0.0.0` | 监听地址，只想本机访问填 `127.0.0.1` |
| `LAST30DAYS_ROOT` | 空 | 含 `skills/last30days` 的目录，引擎用 |
| `LAST30DAYS_ENGINE` | 空 | 直接指定 `last30days.py` 路径，优先级更高 |
| `PYTHON_BIN` | 自动探测 | Python 解释器路径 |
| `SAVE_DIR` | `data/last30days-out` | 引擎输出目录 |
| `DATA_DIR` | `data` | 数据存储目录 |
| `HTTP_TIMEOUT_MS` | `20000` | 单次抓取超时 |

`npm run doctor -- --print-env` 会按当前机器生成一份 `.env` 草稿。

---

## API

在线模式下可用，全部返回 JSON。

| 方法 | 路径 | 作用 |
|---|---|---|
| GET | `/api/state` | 规则 + 设置 + 期次列表 + 运行能力 |
| GET | `/api/rotation?date=` | 某天的轮换类型与命令骨架 |
| POST | `/api/command` | 构造 last30days 命令（自动处理 `EXCLUDE_SOURCES=x`） |
| POST | `/api/compliance` | 合规闸门：违禁模式 / 高风险领域 |
| POST | `/api/dedup` | 7 天去重检查 |
| GET | `/api/audit?date=` | 配额审计：每类 ≥5 条、动态 8–12 条、核验分布 |
| POST | `/api/verify` | 真实打开 URL，判定 PASS / GATED / FAIL |
| GET | `/api/trending?period=` | GitHub 三榜 |
| GET | `/api/agent-cases` | agentusecases.ai/new |
| POST | `/api/engine/run` | 跑 last30days，返回解析结果 |
| POST | `/api/sync` | 一键：雷达 + 三榜 + 案例库，失败如实降级 |
| GET/POST/DELETE | `/api/issue` | 期次读写 |
| POST/PATCH/DELETE | `/api/resource` | 资源增改删（写入前自动过合规 + 去重） |
| GET | `/api/export?scope=&format=` | 导出 CSV / JSON |
| GET | `/api/logs` | 运行日志与缺口 |

---

## 内建的作业规则

这些不是文档里的说明，是可以调用的代码（`lib/rules.js`，前后端同构）：

- **11 类领域动态词典**：trending / person / company / hiring / comparison / breaking / geopolitics / travel / learning / recommendations / general
- **7 天轮换表**：周一 company+hiring、周二 person、周三 comparison+recommendations、周四 learning、周五 geopolitics+breaking、周六 travel、周日 trending 三步协议
- **9 类资源口径**：telegram / discord / reddit / github / github_trending / academic / media / operators / agent_cases，每类 ≥5 条
- **PASS / GATED / FAIL 判定**：FAIL 丢弃并回补，不写进输出
- **7 天去重**：URL 标准化 + 名称匹配 + 历史期次窗口
- **合规闸门**：盗版 / 破解 / 账号共享 / 付费墙绕过 / 网络访问规避一律拒绝；投资、医疗、法律、财税只作灵感参考
- **两个技能的强制提示原文**完整保留在 `NOTICES`，页面底部展示

---

## 常见问题

**端口被占用**
`node server.js --port 3001`，或改 `.env` 里的 `PORT`。

**Node 版本太低**
需要 18+（用到了全局 `fetch` 和 `AbortController`）。

**引擎一直显示「未配置」**
`LAST30DAYS_ROOT` 要指向包含 `skills/last30days` 的那层目录，不是 `skills` 也不是 `scripts`。跑 `npm run doctor` 能看到实际探测结果。

**趋势榜只有几条 / 显示降级**
`github.com/trending` 抓取失败时会退回快照，界面明确标注。网络波动、反爬、页面改版都会触发。`npm run doctor` 可确认当前网络能否访问。

**GitHub Pages 上为什么不能采集**
Pages 只托管静态文件。要真实采集，要么本地 `npm start`，要么靠 `collect.yml` 定时跑（方案 A）。

**数据乱了想重来**
`npm run reset`：先把 `store.json` 备份成 `store.backup-<时间戳>.json` 再删除，下次启动重新播种。

---

## 合规边界

只收录公开合法来源。不提供盗版、破解、账号共享、付费墙绕过或网络访问规避内容。

所有链接状态、star 数、榜单排名都是**核验时点的快照**，平台改版或下架后可能失效，界面统一标注「以页面当前显示为准」。

Agent 案例里网友自述的收益，不背书为可复现结论。

---

## License

MIT
