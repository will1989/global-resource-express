# 全球资源速递 · Global Resource Express

每日自动产出的一封 HTML 日报，覆盖两部分：

1. **今日领域动态** - `last30days` v4.3.2 雷达层（每日全局浅发现）+ 轮换层（按星期深挖 1 类信息类型）。
2. **分类清单** - `global-resource-discovery-wd` v1.4.0 的 9 类可核验资源：telegram / discord / reddit / github / github_trending / academic / media / operators / agent_cases。

仓库结构参考 [`will1989/WolfJudge`](https://github.com/will1989/WolfJudge)：仓库根目录即静态站点，由 GitHub Actions 部署到 GitHub Pages。

## 目录约定

- `index.html` - 日报归档入口页。
- `digests/` - 每日 HTML 与纯文本存档，命名 `全球资源速递-YYYY-MM-DD.html` / `.txt`。
- `.github/workflows/deploy.yml` - Pages 部署工作流。
- `.workbuddy/` - 本地自动化记忆，不入仓（见 `.gitignore`）。

## 轮换表（今日领域动态）

| 星期 | 类型 |
|---|---|
| 周一 | company + hiring |
| 周二 | person |
| 周三 | comparison + recommendations |
| 周四 | learning（提示词） |
| 周五 | geopolitics + breaking |
| 周六 | travel |
| 周日 | trending（三步协议） |

## 合规

仅收录公开合法来源；不提供盗版、破解、账号共享、付费墙绕过或网络访问规避内容。star、互动数、赔率与案例效果均为核验时点快照，以页面当前显示为准。
