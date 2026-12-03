# 全球资源速递 · Global Resource Express

把「今日领域动态 + 9 类可核验资源清单」的产出规则，做成一个**可交互的数据应用**：浏览、筛选、排序、导出、逐条看证据，并把需求规格里的规则（轮换、命令构造、去重、核验、合规、配额）做成可调用的功能。

不是静态归档页，也不是定时任务；订阅与邮件已明确不在范围内。

## 两种运行模式

| 模式 | 启动方式 | 能力 |
|---|---|---|
| **在线**（推荐） | `node server.js` → <http://localhost:3000> | 真实采集、写入期次、调用本机引擎、JSON 持久化、运行日志 |
| **静态快照** | 直接打开 `index.html`，或 GitHub Pages | 只读浏览 + 全部规则引擎功能（前端同构，无后端） |

前端启动时探测 `/api/state`：命中即进入在线模式，失败自动回退静态快照，不会报错白屏。
两种模式下规则引擎完全一致——`lib/rules.js` 同时以 `window.GRE_RULES`（浏览器）和 `module.exports`（Node）导出。

## 功能

### 01 数据浏览

- 四个板块：**资源清单** / **领域动态** / **GitHub 趋势榜** / **Agent 案例库**
- 趋势榜支持 **日榜 / 周榜 / 月榜** 三周期，按窗口新增 star 排名
- 搜索（名称 / 说明 / 链接）、分类、核验状态、层级、信息类型筛选
- 排序（名称 / 状态 / 分类 / velocity / points / 新增 star）、分页（25 / 50 / 100 每页）
- CSV / JSON 导出、复制结果、复制携带筛选状态的链接
- 详情抽屉：字段与证据、引擎原始输出、follow-up 命令、合规结论

### 02 规则控制台

| Tab | 作用 |
|---|---|
| 轮换计算器 | 选日期 → 当天星期几 → 轮换类型 + 信息类型 + 命令骨架 + 编排约束 |
| 命令构造器 | 按模式生成 `last30days` 命令，自动加 `EXCLUDE_SOURCES=x` |
| 7 天去重 | URL 标准化 + 名称匹配，对照历史期次判定是否重复 |
| 链接核验 | 批量逐条打开 URL，判定 PASS / GATED / FAIL |
| 合规闸门 | 命中违禁模式即拒绝；高风险领域给提示 |
| 引擎运行 | 真实 spawn 本机 Python 3.12+ 执行 `last30days`，失败按降级逻辑记录 |
| 运行日志 | 采集与降级记录 |

### 03 分类词典

11 类领域动态词典、9 类资源口径、7 天轮换表、核验判定表、参数与边界。

### 04 核验与配额

PASS / GATED / FAIL 分状态统计、每类 ≥5 条配额校验、领域动态 8–12 条区间检查、缺口与回补说明、两个技能的强制提示原文完整附录。

### 05 期次归档

新建 / 载入 / 删除期次；新建时按日期自动带出当天轮换类型。

## 运行

零依赖，无需 `npm install`。

```bash
# 在线模式（可采集、可写入）
node server.js
# 自定义端口 / 监听地址
PORT=8801 HOST=127.0.0.1 node server.js
```

打开 <http://localhost:3000>。

静态模式不需要任何命令：直接双击 `index.html`，或访问 GitHub Pages 部署地址。

## API

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/state` | 站点状态、规则、期次列表 |
| GET | `/api/rotation?date=` | 当天轮换类型与命令骨架 |
| POST | `/api/command` | 生成 `last30days` 命令 |
| POST | `/api/compliance` | 合规闸门判定 |
| POST | `/api/dedup` | 7 天去重检查 |
| GET | `/api/audit` | 配额与核验审计 |
| POST | `/api/verify` | 逐条链接核验 |
| GET | `/api/trending` | GitHub 三榜（daily / weekly / monthly） |
| GET | `/api/agent-cases` | `agentusecases.ai/new` 案例 |
| POST | `/api/engine/run` | 运行本机 `last30days` 引擎 |
| POST | `/api/sync` | 雷达层 + 三榜 + 案例库一次同步，结果写入期次 |
| GET / POST / DELETE | `/api/issue` | 期次读取 / 新建 / 删除 |
| POST / PATCH / DELETE | `/api/resource` | 资源条目增改删（写入前强制合规与去重） |
| GET | `/api/export` | 导出 |

## 目录

```
index.html              入口页（单页应用）
assets/css/style.css    样式（暗 / 浅主题、响应式）
assets/js/app.js        前端应用：双通道 + 全部视图渲染
lib/rules.js            规则引擎（同构）：词典 / 轮换 / 命令 / 去重 / 合规 / 审计
lib/store.js            JSON 持久化：首次从 data/digests.js 播种
lib/collectors.js       真实采集：三榜 / 案例库 / 链接核验 / 引擎 spawn
server.js               零依赖 HTTP 服务：静态托管 + API
data/digests.js         快照数据（由 tools/build_data.py 从日报 HTML 解析生成）
tools/build_data.py     日报 HTML → 结构化快照
digests/                历史日报 HTML 原件
.github/workflows/      GitHub Pages 静态部署
```

## 数据与降级

- 期次数据存于 `data/store.json`（运行时生成，不入仓；首次启动自动从 `data/digests.js` 播种）。
- 引擎、榜单、案例库任一失败**不阻塞**其他环节：如实写入日志与 `gaps`，界面标注「部分降级」，**绝不虚构条目**。
- 只有期次还没有人工编排内容时，同步才会把雷达层解析结果写入「领域动态」；纯人工期次不会被覆盖。
- 榜单 star、互动数、赔率与案例效果均为核验时点快照，以页面当前显示为准。

## 已知限制

- GitHub Pages 只能跑静态快照：**采集、写入、引擎运行需要 `node server.js`**，或部署到支持单端口 HTTP 服务的平台。
- 本机访问 `github.com/trending` 不稳定时会降级到快照榜单（界面会标注）。
- `X` 源在本机不稳定：全局浅发现不查 X；带领域词的研究统一加 `EXCLUDE_SOURCES=x` 绕开。

## 合规

仅收录公开合法来源；不提供盗版、破解、账号共享、付费墙绕过或网络访问规避内容。
涉投资 / 医疗 / 法律 / 财税等高风险领域只作灵感参考。
