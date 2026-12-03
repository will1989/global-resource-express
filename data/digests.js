/* 自动生成，请勿手改。运行 python tools/build_data.py 重新构建。 */
window.GRE_DATA = {
  "site": {
    "name": "全球资源速递",
    "en": "GLOBAL RESOURCE EXPRESS",
    "tagline": "每日领域动态雷达 · 9 类可核验资源清单",
    "repo": "https://github.com/will1989/global-resource-express",
    "engines": [
      "last30days v4.3.2",
      "global-resource-discovery-wd v1.4.0"
    ]
  },
  "issues": [
    {
      "date": "2026-12-03",
      "title": "全球资源速递 · 2026-12-03",
      "subtitle": "双技能协作日报 · last30days v4.3.2（今日领域动态） + global-resource-discovery-wd v1.4.0（9 类资源清单） · 今日星期四，轮换信息类型 learning（快速学习 / 提示词）：雷达层 10 条 + 轮换层 2 条 prompting 深挖（均取自当天雷达真实话题），并产出 2 条可直接用于生产的提示词",
      "rotation": "learning",
      "engineBadge": "🌐 last30days · Nov 3 to Dec 3, 2026 · v4.3.2",
      "commandNote": "雷达层命令：--discover --discover-shallow --emit=compact；轮换层命令统一加 EXCLUDE_SOURCES=x 绕开本机不稳定的 X 源。全部命令成功，原始证据落盘 E:/WorkBuddyProducts/last30days-data/。",
      "coverageNote": "引擎 Coverage notes 原文：Discovery evidence is single-source; configure Digg for broader confirmation. / Some discovery sources degraded: reddit. 本期雷达为 HN 单源证据，不代表其他平台无讨论。",
      "promptIntro": "下列两条提示词由今天轮换层深挖的真实证据归纳，可直接复制进 Claude Code / Cursor / Codex 使用；尖括号占位符替换为你自己的对象。所有数字与结论须由 Agent 重新打开来源核验，不沿用本期快照。",
      "engineFooter": "---\n✅ All agents reported back!\n├─ 🟡 HN: 12 stories │ 2,391 points │ 786 comments\n├─ 🐙 GitHub: 6 items │ 20 reactions │ 42 comments\n└─ 📎 Raw results saved to E:/WorkBuddyProducts/last30days-data/amazon-ergo-prompting-raw.md\n---\n---\n✅ All agents reported back!\n├─ 🟡 HN: 12 stories │ 3,896 points │ 1,616 comments\n├─ 🐙 GitHub: 10 items │ 13 reactions │ 46 comments\n└─ 📎 Raw results saved to E:/WorkBuddyProducts/last30days-data/post-quantum-cryptography-prompting-raw.md\n---",
      "highlights": [
        {
          "title": "NSA 建议立即迁移后量子密码",
          "desc": "雷达榜首（velocity 3,788.78 · points 2,265 / comments 1,141），轮换层深挖再收 12 条 HN stories、3,896 points / 1,616 comments，并带出 OpenSSH、WireGuard v2、Cloudflare Radar 支持率与格密码 ML-KEM / ML-DSA 争议。PQC 从「未来议题」变成当期工程自查项。"
        },
        {
          "title": "Amazon Ergo「开放权重」争议",
          "desc": "雷达第 4（points 1,789 / comments 701），深挖发现 HN 高赞直指 LICENSE 的 Prohibitions 禁止修改权重以禁用拒答，架构是 vanilla MoE、Bedrock Trainium3 上 400+ output tok/s，llama.cpp 与 mlx-lm 已有适配 PR。适合做一次模型选型的许可尽调。"
        },
        {
          "title": "cloudflare/security-audit-skill 登月榜",
          "desc": "本月新增 24,957 star，把「发现者与验证者分离」做成可机器校验的多阶段安全审计流程（MIT）。与日榜 obra/superpowers 一起，代表本轮趋势主线：把工程流程固化为可复用、可 lint 的 Agent skill。"
        }
      ],
      "overview": [
        {
          "name": "今日领域动态",
          "count": "10 + 2",
          "summary": "雷达层 10 条跨平台热点（本期全部来自 HN，reddit 源降级）+ 轮换层 2 条 learning 深挖与 2 条可生产提示词；深挖话题与雷达重合，去重后覆盖 10 个独立话题"
        },
        {
          "name": "Telegram 社群",
          "count": "6",
          "summary": "主题频道地图 + 中文前端镜像 + 4 个 AI 工程 / 技术管理频道（GATED，附权威目录佐证）"
        },
        {
          "name": "Discord 圈子",
          "count": "6",
          "summary": "全部采用项目官方公开社区入口页：Mastra / Letta / Strands / Bun / Deno / Data-Centric AI"
        },
        {
          "name": "Reddit 经验",
          "count": "6",
          "summary": "5 个前端架构 / AI 工程 / 技术管理 subreddit（直连 GATED）+ 1 个免登录活跃度对比工具"
        },
        {
          "name": "GitHub 学习仓",
          "count": "6",
          "summary": "MDN、Odin、微软 GenAI 课、TypeScript、Vite、pydantic-ai，均在 12-02 / 12-03 有提交"
        },
        {
          "name": "GitHub 趋势榜（日 / 周 / 月）",
          "count": "6",
          "summary": "三榜均已读取；周榜前列无历史未推新条目，改取日榜 4 条 + 月榜 2 条新上榜项目"
        },
        {
          "name": "论文与课程",
          "count": "6",
          "summary": "ChemRxiv / medRxiv 预印本、OpenLearn、DOAJ、OpenAlex、OpenAIRE（均开放获取）"
        },
        {
          "name": "电子书与影视",
          "count": "6",
          "summary": "公版有声书、高校数字图书馆、借阅平台（GATED）与 2 个纯查询工具，无片源"
        },
        {
          "name": "搜索指令",
          "count": "7",
          "summary": "Kagi / Mojeek / Yandex 官方语法 + PubMed / Crossref 高级检索 + 带日期速查表与高校教程"
        },
        {
          "name": "AI 智能体真实案例库",
          "count": "6",
          "summary": "agentusecases.ai Dec 1-2 新增：Figma 电商站、量子算法、文件化评审、GPU 甘特图等"
        }
      ],
      "radar": [
        {
          "topic": "NSA advises",
          "desc": "NSA 建议立即向后量子密码迁移，登顶当日跨平台热点",
          "evidence": {
            "raw": "Hacker News · 2 listing items · 3,406 native interactions · comments 1,141 / points 2,265 · velocity 3,788.78 · New this week",
            "points": "2,265",
            "comments": "1,141",
            "velocity": "3,788.78",
            "interactions": "3,406",
            "momentum": "New this week",
            "surfaced": ""
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"NSA advises\""
        },
        {
          "topic": "Warren Buffett has died",
          "desc": "沃伦·巴菲特去世的消息帖引发大规模讨论",
          "evidence": {
            "raw": "Hacker News · 1 item · 2,939 native interactions · comments 857 / points 2,082 · velocity 2,545.25 · New this week",
            "points": "2,082",
            "comments": "857",
            "velocity": "2,545.25",
            "interactions": "2,939",
            "momentum": "New this week",
            "surfaced": ""
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"Warren Buffett has died\""
        },
        {
          "topic": "Nvidia Reinstates Jensen Huang as CEO",
          "desc": "英伟达「复职黄仁勋任 CEO」帖持续发酵，与辞任帖构成同日矛盾信号",
          "evidence": {
            "raw": "Hacker News · 2 listing items · 8,427 native interactions · comments 3,842 / points 4,585 · velocity 2,540.84 · Building · surfaced 2nd time",
            "points": "4,585",
            "comments": "3,842",
            "velocity": "2,540.84",
            "interactions": "8,427",
            "momentum": "Building",
            "surfaced": "2nd time"
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"Nvidia Reinstates Jensen Huang as CEO\""
        },
        {
          "topic": "Amazon Ergo",
          "desc": "Amazon 发布首个开放权重模型 Ergo：快、低成本，但许可条款引发「是否真开放」争论",
          "evidence": {
            "raw": "Hacker News · 1 item · 2,490 native interactions · comments 701 / points 1,789 · velocity 2,156.40 · New this week",
            "points": "1,789",
            "comments": "701",
            "velocity": "2,156.40",
            "interactions": "2,490",
            "momentum": "New this week",
            "surfaced": ""
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"Amazon Ergo\""
        },
        {
          "topic": "Nvidia SpaceX",
          "desc": "英伟达与 SpaceX 合作把数据中心送上太空的产业信号",
          "evidence": {
            "raw": "Hacker News · 1 item · 1,593 native interactions · comments 1,174 / points 419 · velocity 1,689.63 · New this week",
            "points": "419",
            "comments": "1,174",
            "velocity": "1,689.63",
            "interactions": "1,593",
            "momentum": "New this week",
            "surfaced": ""
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"Nvidia SpaceX\""
        },
        {
          "topic": "Jensen Huang resigns",
          "desc": "黄仁勋辞任英伟达 CEO 帖持续 Building，本期第 7 次浮出",
          "evidence": {
            "raw": "Hacker News · 1 item · 7,553 native interactions · comments 3,493 / points 4,060 · velocity 1,610.31 · Building · surfaced 7th time",
            "points": "4,060",
            "comments": "3,493",
            "velocity": "1,610.31",
            "interactions": "7,553",
            "momentum": "Building",
            "surfaced": "7th time"
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"Jensen Huang resigns\""
        },
        {
          "topic": "Levent Alpöge Generalized Riemann Hypothesis",
          "desc": "数学家宣称证明广义黎曼猜想的 PDF 持续引发大规模讨论",
          "evidence": {
            "raw": "Hacker News · 1 item · 5,063 native interactions · comments 2,128 / points 2,935 · velocity 1,353.14 · Building · surfaced 3rd time",
            "points": "2,935",
            "comments": "2,128",
            "velocity": "1,353.14",
            "interactions": "5,063",
            "momentum": "Building",
            "surfaced": "3rd time"
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"Levent Alpöge Generalized Riemann Hypothesis\""
        },
        {
          "topic": "Holy",
          "desc": "「The magnitude of what's now happening」高情绪讨论帖，标题无法归类具体事件",
          "evidence": {
            "raw": "Hacker News · 1 item · 3,958 native interactions · comments 1,901 / points 2,057 · velocity 1,319.33 · Building · surfaced 2nd time",
            "points": "2,057",
            "comments": "1,901",
            "velocity": "1,319.33",
            "interactions": "3,958",
            "momentum": "Building",
            "surfaced": "2nd time"
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"Holy\""
        },
        {
          "topic": "Audible removes",
          "desc": "Audible 移除已购有声书的下载选项，引发数字所有权讨论",
          "evidence": {
            "raw": "Hacker News · 1 item · 2,096 native interactions · comments 564 / points 1,532 · velocity 1,283.53 · New this week",
            "points": "1,532",
            "comments": "564",
            "velocity": "1,283.53",
            "interactions": "2,096",
            "momentum": "New this week",
            "surfaced": ""
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"Audible removes\""
        },
        {
          "topic": "Anthropic OpenAI",
          "desc": "「Anthropic 与 OpenAI 应公开其内部秘密模型」的讨论帖",
          "evidence": {
            "raw": "Hacker News · 1 item · 1,121 native interactions · comments 438 / points 683 · velocity 1,189.00 · New this week",
            "points": "683",
            "comments": "438",
            "velocity": "1,189.00",
            "interactions": "1,121",
            "momentum": "New this week",
            "surfaced": ""
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "followup": "/last30days \"Anthropic OpenAI\""
        }
      ],
      "deep": [
        {
          "topic": "Amazon Ergo prompting",
          "type": "learning",
          "desc": "Amazon 首个开放权重模型 Ergo（2026-12-01）。HN 高赞指出其 LICENSE 的 Prohibitions 禁止修改权重以禁用拒答，按宽松定义也不算「开放」；架构为 vanilla MoE（8192 hidden / 262k vocab），官方称在 Bedrock + Trainium3 上跑 400+ output tok/s；GitHub 侧已有 llama.cpp PR 33485、mlx-lm / omarchy PR 1549 等适配。学习点：把「开放权重」当作需要逐条核验的许可问题，而非营销标签。",
          "evidence": {
            "raw": "Hacker News 12 stories · 2,391 points · 786 comments · GitHub 6 items · 20 reactions · 42 comments · 2 active sources（GitHub / Hacker News）· 窗口 2026-11-03 至 2026-12-03",
            "points": "",
            "comments": "",
            "velocity": "",
            "interactions": "",
            "momentum": "",
            "surfaced": ""
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "downgrade": "Web：Keyless web search unavailable；Jobs：45s 预算内 greenhouse probe 超时；Reddit：no path served / search down。仅限定本次覆盖，不代表该平台无讨论。"
        },
        {
          "topic": "post-quantum cryptography prompting",
          "type": "learning",
          "desc": "NSA 2026-12-02 新闻稿建议立即迁移后量子密码；Cloudflare CEO 称「不要忽视、不要低估」，但同期另一份新闻稿称近期 SI 进展不构成即时普遍威胁。证据簇含 OpenSSH pq.html、WireGuard v2 邮件列表、Cloudflare Radar（评论指仅 28.7% origins 支持）、bruno issue 9844（硬编码 TLS 交换算法排除 PQC）。HN 讨论明确区分 RSA / ECDSA 威胁与格密码 ML-KEM / ML-DSA 风险两类说法。学习点：把官方声明、社区传闻与工程现状分开记录。",
          "evidence": {
            "raw": "Hacker News 12 stories · 3,896 points · 1,616 comments · GitHub 10 items · 13 reactions · 46 comments · 2 active sources（GitHub / Hacker News）· 窗口 2026-11-03 至 2026-12-03",
            "points": "",
            "comments": "",
            "velocity": "",
            "interactions": "",
            "momentum": "",
            "surfaced": ""
          },
          "verifiedAt": "核验时点 2026-12-03 · 以页面当前显示为准",
          "downgrade": "Web：Keyless web search unavailable；Reddit：no path served / search down。本期未返回 Polymarket 赔率或油价 / 股价，如实不编造。"
        }
      ],
      "prompts": [
        {
          "title": "提示词 A - 开放权重模型选型尽调",
          "source": "源自 Amazon Ergo 讨论",
          "body": "你是技术选型评审助手。针对候选模型 <MODEL>，只依据公开可核验来源完成尽调，输出中文表格，不要臆测。\n1. 许可核验：打开 LICENSE 原文，逐条摘录「允许 / 禁止 / 署名 / 再分发」条款，明确回答：是否允许修改权重、是否允许禁用拒答或安全对齐、是否允许商用、是否符合开源定义。给出条款原文链接与具体小节名。\n2. 能力与成本：从官方模型卡与模型仓库摘录架构参数（hidden size / vocab / MoE 或 dense）、上下文长度、benchmark 表；从官方定价页摘录每百万 token 价格；记录官方声明的吞吐（tokens/s）及其绑定的硬件或推理服务。\n3. 生态成熟度：检查 llama.cpp、mlx-lm、vLLM 等主流推理栈是否已有支持 PR 或已合并，记录 PR 编号、状态与最近提交日期；检查是否有可复现的量化权重（MXFP4 / MXFP8 / BF16）。\n4. 迁移评估：对照我们现有栈 <STACK>，列出接入改动点、不可回退项与风险。\n5. 输出：一张「结论 / 证据 / 来源链接 / 核验日期」四列的表，加 3 条 Go-NoGo 建议。所有数字标注「以页面当前显示为准」；查不到就写「未找到公开证据」，不要用常识补齐。"
        },
        {
          "title": "提示词 B - 后量子密码迁移自查",
          "source": "源自 NSA PQC 讨论",
          "body": "你是平台安全评审助手。针对仓库 <REPO> 与域名 <DOMAIN>，做一次后量子密码（PQC）迁移自查，只依据公开可核验来源，输出中文清单。\n1. 依赖盘点：扫描代码中硬编码的 TLS 密钥交换组与 cipher suite、SSH 与 VPN 客户端配置，标出仍锁定 classical group（如 X25519 / ECDSA）而排除混合组 X25519MLKEM768 的位置，给出文件路径。\n2. 现状核验：打开 Cloudflare Radar 的 post-quantum 页面记录当前支持比例，打开浏览器与 CDN 官方文档确认混合密钥交换的开启条件与回退行为；记录数字并标注「以页面当前显示为准」。\n3. 说法分类：把社区讨论拆成两类 - (a) 量子计算对 RSA / ECDSA 的威胁，(b) AI 或算法进展对格密码 ML-KEM / ML-DSA 的威胁；分别给出官方声明出处，不把传闻写成结论。\n4. 优先级：按「外部暴露面 / 数据保密年限 / 改动成本」给每项打 P0-P3，先处理「现在被采集、未来可解密」的长保密数据链路。\n5. 输出：一张含「位置 / 风险 / 建议动作 / 来源链接 / 核验日期」的表，加一段给管理层的一句话结论。严格区分官方声明与社区观点；查不到就写「未找到公开证据」。"
        }
      ],
      "categories": [
        {
          "key": "telegram",
          "name": "Telegram 社群",
          "label": "Telegram 社群",
          "icon": "✈",
          "tag": "频道发现",
          "approach": "用主题频道地图 + 中文前端网页镜像 + 目录站佐证的垂直频道铺开候选，严格避开 11-27 的 TeleSearch / XTEA / tgkit / Combot / OnlyTG / AxeeTech 及更早轮次已推域名。",
          "items": [
            {
              "no": "1",
              "name": "TGScope · Web development",
              "desc": "2026-10 更新的公开 Web 开发频道地图，收录 193 个频道，可按 React、AI、CSS 等标签发现前端与工程资源",
              "url": "https://tgscope.io/topics/web-development",
              "status": "PASS",
              "note": "公开目录，免登录"
            },
            {
              "no": "2",
              "name": "cosine - 前端人の日常频道",
              "desc": "中文前端日常与优质博文推荐，公开网页最近更新 2026-11-28，适合中文前端读者",
              "url": "https://tg.cosine.ren",
              "status": "PASS",
              "note": "公开网页镜像"
            },
            {
              "no": "3",
              "name": "Max: AI, Engineering and Startups",
              "desc": "AI 与产品工程负责人的俄文频道，聚焦 AI、开发与创业实践；2026-12-02 确认存活，近 30 天有 5 帖",
              "url": "https://t.me/max_about_ai",
              "status": "GATED",
              "note": "需 Telegram 客户端 / 账号；tgregister.com 佐证"
            },
            {
              "no": "4",
              "name": "FEDOR BORSHEV（@pmdaily）",
              "desc": "面向技术负责人与工程管理者的俄文频道，讨论如何带软件工程师、做产品与工程领导；目录 2026-11-10 核验",
              "url": "https://t.me/pmdaily",
              "status": "GATED",
              "note": "需客户端；tgboard.com 佐证"
            },
            {
              "no": "5",
              "name": "Teamlead Good Reads（@leadgr）",
              "desc": "俄文团队管理资料流，精选人员管理、软件开发与产品文章，适合 Team Lead 补充管理输入",
              "url": "https://t.me/leadgr",
              "status": "GATED",
              "note": "需客户端；telagon.io 佐证"
            },
            {
              "no": "6",
              "name": "HI Web（@happywebdev）",
              "desc": "英文前端技术流，覆盖 React、CSS、AI 集成、SEO 与实用教程，适合前端工程师与 AI 应用开发者",
              "url": "https://t.me/happywebdev",
              "status": "GATED",
              "note": "需客户端；telagon.io 佐证"
            }
          ]
        },
        {
          "key": "discord",
          "name": "Discord 圈子",
          "label": "Discord 圈子",
          "icon": "◈",
          "tag": "官方社区",
          "approach": "本期不用邀请链接判断有效性，全部取项目官方公开社区入口页；避开 11-27 的 discords.com / pythondiscord / frontenddevelopers.org / daily.dev / prodsens / bump.ltd 与更早轮次域名。",
          "items": [
            {
              "no": "1",
              "name": "Mastra Discord Community",
              "desc": "TypeScript Agent 框架官方讨论区，提供问答、项目展示与工作坊；团队在北美与欧洲工作时段值守，并有实验性 MCP 问答机器人",
              "url": "https://mastra.ai/docs/v0/community/discord",
              "status": "PASS",
              "note": "公开入口页；加入需账号"
            },
            {
              "no": "2",
              "name": "Letta Developer Community",
              "desc": "有状态 Agent 与长期记忆框架的开发者社区，适合关注 Agent 记忆、SDK 与落地集成的 AI 工程团队",
              "url": "https://docs.letta.com/",
              "status": "PASS",
              "note": "公开入口页；加入需账号"
            },
            {
              "no": "3",
              "name": "Strands Agents Community",
              "desc": "2026-04-29 官宣上线的 Agent 构建者社区，设通用讨论、新闻与作品展示频道，可向团队实时请教工具与 Agent 模式",
              "url": "https://strandsagents.com/blog/strands-agents-discord-community",
              "status": "PASS",
              "note": "官方博客公开页"
            },
            {
              "no": "4",
              "name": "Bun Official Community",
              "desc": "Bun 官方支持与开发社区，适合 JavaScript / TypeScript 工程团队讨论运行时、工具链迁移与实际问题",
              "url": "https://bun.sh/docs/feedback",
              "status": "PASS",
              "note": "官方文档公开页"
            },
            {
              "no": "5",
              "name": "Deno Community",
              "desc": "Deno 官方帮助页给出的社区入口，可实时提问并与核心团队交流运行时、JS / TS 与项目架构",
              "url": "https://deno.land/manual/help",
              "status": "PASS",
              "note": "官方文档公开页"
            },
            {
              "no": "6",
              "name": "Data-Centric AI Community",
              "desc": "聚焦生产 ML 的数据社区，讨论管道设计、数据校验、标注策略与数据质量；2026-12-02 同步，约 4.8K 成员",
              "url": "https://discordrankings.com/server/data-centric-ai-community",
              "status": "PASS",
              "note": "公开资料页"
            }
          ]
        },
        {
          "key": "reddit",
          "name": "Reddit 经验",
          "label": "Reddit 经验",
          "icon": "◎",
          "tag": "社区经验",
          "approach": "按前端架构 / AI 工程 / 技术管理三方向找 2026 年活跃社区，加一个免登录活跃度对比工具；本机直连 reddit.com 被反爬墙拦截，判 GATED 并用 2026 年权威数据页佐证。避开 11-27 的 r/AI_Agents、r/ClaudeCode、r/mcp、r/mlops、r/sveltejs、r/EngineeringManagers 与 communitymentions.com。",
          "items": [
            {
              "no": "1",
              "name": "r/webdev",
              "desc": "前后端 Web 开发第一大社区，框架选型、工程化与职业经验密度最高；约 330 万成员、日均约 15 帖（2026-11-20 榜单）",
              "url": "https://www.reddit.com/r/webdev/",
              "status": "GATED",
              "note": "直连反爬拦截；redship.io 佐证"
            },
            {
              "no": "2",
              "name": "r/typescript",
              "desc": "类型系统、编译器 API 与企业级 TS 工程专版，适合做前端架构的人深挖类型设计与工具链踩坑；约 18.8 万成员",
              "url": "https://www.reddit.com/r/typescript/",
              "status": "GATED",
              "note": "直连失败；gummysearch.com 佐证"
            },
            {
              "no": "3",
              "name": "r/softwarearchitecture",
              "desc": "只谈系统与软件架构决策、权衡及迁移复盘，规则明禁推广与 AI 生成帖；12.4 万成员，2026-11-28 / 29 仍有数百赞新帖",
              "url": "https://www.reddit.com/r/softwarearchitecture/",
              "status": "GATED",
              "note": "直连失败；rankhog.com 佐证"
            },
            {
              "no": "4",
              "name": "r/cursor",
              "desc": "Cursor / AI 编码实战专版，集中 Agent 工作流、规则配置、成本与失败反馈；14.7 万成员，规则页 2026-07 仍在更新",
              "url": "https://www.reddit.com/r/cursor/",
              "status": "GATED",
              "note": "直连失败；reddifier.com 佐证"
            },
            {
              "no": "5",
              "name": "r/leadership",
              "desc": "偏通用管理的大型社区，覆盖带团队、绩效评审与组织决策，适合技术管理者补「人」的一侧；约 38.5 万成员",
              "url": "https://www.reddit.com/r/leadership/",
              "status": "GATED",
              "note": "直连失败；opencommunity.directory 佐证"
            },
            {
              "no": "6",
              "name": "RedShip · 开发者 subreddit 活跃度对比",
              "desc": "横向对比 20 个开发者社区的成员数、日均发帖与自宣规则，附免费活跃度 / 规则检查器；页面标注数据收集于 2026-11-20、季度复核，免登录直读",
              "url": "https://redship.io/best-subreddits/developers",
              "status": "PASS",
              "note": "原站直开"
            }
          ]
        },
        {
          "key": "github",
          "name": "GitHub 学习仓",
          "label": "GitHub 学习仓",
          "icon": "⌘",
          "tag": "学习型仓库",
          "approach": "逐条打开仓库主页确认存在与描述，并用官方 REST API 核对 pushed_at；剔除 11-27 的 modelcontextprotocol/servers、pbakaus/impeccable、smolagents、Effect-TS、context7、astro 及更早轮次已推仓库。提交日期取 pushed_at，均为 12-02 / 12-03。",
          "items": [
            {
              "no": "1",
              "name": "mdn/content",
              "desc": "MDN Web Docs 官方内容源码（14,000+ 页 HTML / CSS / JS / HTTP 文档与 learning 资源），适合查权威参考并学着写技术文档；最近提交 2026-12-02",
              "url": "https://github.com/mdn/content",
              "status": "PASS",
              "note": "主页 + REST API"
            },
            {
              "no": "2",
              "name": "TheOdinProject/curriculum",
              "desc": "The Odin Project 全栈自学课程的开源课文仓，按课程分课并穿插可入作品集的项目；最近提交 2026-12-02",
              "url": "https://github.com/TheOdinProject/curriculum",
              "status": "PASS",
              "note": "主页 + REST API"
            },
            {
              "no": "3",
              "name": "microsoft/generative-ai-for-beginners",
              "desc": "微软 21 课生成式 AI 入门课程，每课配可跑示例与视频，适合前端转 AI 工程按课上手；仓库页显示 Dec 2, 2026",
              "url": "https://github.com/microsoft/generative-ai-for-beginners",
              "status": "PASS",
              "note": "主页 + REST API"
            },
            {
              "no": "4",
              "name": "microsoft/TypeScript",
              "desc": "TypeScript 编译器与官网源码，README 直连 Handbook、Playground 与 Roadmap，适合理解类型系统与大型 JS 工程；最近提交 2026-12-03",
              "url": "https://github.com/microsoft/TypeScript",
              "status": "PASS",
              "note": "主页 + REST API"
            },
            {
              "no": "5",
              "name": "vitejs/vite",
              "desc": "Vite 构建工具主仓，README 讲清 dev server、HMR、Rolldown 打包与插件 API，适合学现代前端工具链架构；最近提交 2026-12-03",
              "url": "https://github.com/vitejs/vite",
              "status": "PASS",
              "note": "主页 + REST API"
            },
            {
              "no": "6",
              "name": "pydantic/pydantic-ai",
              "desc": "Pydantic 官方类型化 Agent 框架（多模型、工具调用、durable 执行），文档与示例即教程；最近提交 2026-12-03",
              "url": "https://github.com/pydantic/pydantic-ai",
              "status": "PASS",
              "note": "主页 + REST API"
            }
          ]
        },
        {
          "key": "github_trending",
          "name": "GitHub 趋势榜（日 / 周 / 月，6 条）",
          "label": "GitHub 趋势榜",
          "icon": "↗",
          "tag": "日 / 周 / 月榜",
          "approach": "已读取 日榜、周榜、月榜 三榜并按各榜页面显示的新增 star 排序，逐条打开仓库核验。周榜前列 15 个项目在 11-19 / 20 / 23 / 27 历史轮次已全部推送过（其中 n8n-io/nod、obsidianmd/obsidian-skills 为 11-27 近 7 天内推送，必须避开），故本期如实说明「周榜前列无历史未推的新条目」，改从日榜与月榜取新上榜且历史未推的项目。合规排除：宣传无需登录注册 / API Key 免费用前沿模型的 dsh-our-free-model、池化共享付费订阅的 magpie、下载器 Ghost-Downloader-3 一律不收录。star 与排名为 2026-12-03 核验时点快照，以页面当前显示为准；短期热度不等于质量背书。",
          "items": [
            {
              "no": "1",
              "name": "cloudflare/security-audit-skill",
              "desc": "Cloudflare 开源的多阶段安全审计 Agent skill：隔离子代理走侦察 → 覆盖式狩猎 → 候选反证 → 独立记录复核 → 结构化 findings.json；值得看的是把「发现者与验证者分离」做成可机器校验的流程。月榜新增 24,957 star，最近提交 Sep 14, 2026，MIT",
              "url": "https://github.com/cloudflare/security-audit-skill",
              "status": "PASS",
              "note": "月榜 · 以页面当前显示为准"
            },
            {
              "no": "2",
              "name": "Nutlope/hallmark",
              "desc": "反「AI 味」设计 skill：从 50 套材质主题里发三张牌、按页面任务排版，用 sloplint 在真实浏览器里查机器感痕迹；把设计品味做成了可 lint 的门槛。月榜新增 19,575 star，MIT",
              "url": "https://github.com/Nutlope/hallmark",
              "status": "PASS",
              "note": "月榜 · 以页面当前显示为准"
            },
            {
              "no": "3",
              "name": "obra/superpowers",
              "desc": "面向编码 Agent 的完整方法论框架（brainstorming → writing-plans → subagent-driven-development → TDD → code review），支持 Claude Code / Codex / Cursor / Gemini CLI。日榜新增 973 star today，最近提交 Nov 3, 2026（v7.0.2）",
              "url": "https://github.com/obra/superpowers",
              "status": "PASS",
              "note": "日榜 · 以页面当前显示为准"
            },
            {
              "no": "4",
              "name": "firecrawl/firecrawl",
              "desc": "把网页转成 Agent 可用知识的基础设施（连接 Agent 到 web 与其 Alexandria 库），可作为 Agent 数据接入层参考。日榜新增 839 star today，总 215.7k star，最近提交 Dec 2, 2026",
              "url": "https://github.com/firecrawl/firecrawl",
              "status": "PASS",
              "note": "日榜 · 以页面当前显示为准"
            },
            {
              "no": "5",
              "name": "cathrynlavery/diagram-design",
              "desc": "面向编码 Agent 的编辑级图表设计 skill：54 种图表类型、自包含 HTML + SVG、不用 Mermaid，给出「AI 生成图示」的质量下限范式。日榜新增 809 star today，最近提交 Dec 1, 2026",
              "url": "https://github.com/cathrynlavery/diagram-design",
              "status": "PASS",
              "note": "日榜 · 以页面当前显示为准"
            },
            {
              "no": "6",
              "name": "HKUDS/CLI-Anything",
              "desc": "把任意软件包装成 Agent 原生 CLI 的框架（CLI-Hub：pip install cli-anything-hub），附 arXiv:2606.03854 技术报告，Apache 2.0 / Python≥3.10。日榜新增 577 star today",
              "url": "https://github.com/HKUDS/CLI-Anything",
              "status": "PASS",
              "note": "日榜 · 以页面当前显示为准"
            }
          ]
        },
        {
          "key": "academic",
          "name": "论文与课程",
          "label": "论文与课程",
          "icon": "▤",
          "tag": "开放获取",
          "approach": "以「未在去重名单内」为硬约束，检索开放获取与预印本生态及机构级免费课程；预印本一律标注「未经同行评审」。避开 11-27 的 bioRxiv / Europe PMC / Saylor / ResearchRabbit / OSF / Zenodo 及更早轮次域名。",
          "items": [
            {
              "no": "1",
              "name": "ChemRxiv",
              "desc": "化学及相关领域免费预印本平台，首页「Most recent」最新一批标注 2026-12-02，页面明示 ahead of formal peer review（预印本，未经同行评审）",
              "url": "https://chemrxiv.org/",
              "status": "PASS",
              "note": "官方站"
            },
            {
              "no": "2",
              "name": "medRxiv",
              "desc": "健康科学预印本平台，首页醒目警示「Preprints ... have not been certified by peer review」，按 50+ 学科分类浏览并按月归档（未经同行评审）",
              "url": "https://www.medrxiv.org/",
              "status": "PASS",
              "note": "官方站"
            },
            {
              "no": "3",
              "name": "OpenLearn（The Open University）",
              "desc": "英国开放大学官方免费学习平台，数百门课程 / 文章 / 视频全免费，多数课程可获免费数字徽章；首页已上线 2026 圣诞降临节专题（素材标注 2026-11-30）",
              "url": "https://www.open.edu/openlearn/",
              "status": "PASS",
              "note": "官方站"
            },
            {
              "no": "4",
              "name": "DOAJ",
              "desc": "社区驱动的开放获取期刊目录，服务与数据全部开放、靠捐赠独立运营；官方博客最新一篇为 2026-11-30「The story behind the journal」",
              "url": "https://www.doaj.org/",
              "status": "PASS",
              "note": "官方站"
            },
            {
              "no": "5",
              "name": "OpenAlex",
              "desc": "501(c)(3) 非营利运营的开放学术知识图谱，索引 4.48 亿条著作、7,900 万篇 OA 全文 PDF 与 58 亿条关系，数据 CC0、每日更新，提供网页检索 / OQL / API / CLI",
              "url": "https://openalex.org/",
              "status": "PASS",
              "note": "免费层 API 开放，premium 另收费"
            },
            {
              "no": "6",
              "name": "OpenAIRE",
              "desc": "欧洲非营利开放科学基础设施，2 亿+ 关联的论文 / 数据 / 软件 / 项目图谱，含 Monitor、Argos、Graph 等免费检索服务；官方 News 最新 2026-11-30",
              "url": "https://www.openaire.eu/",
              "status": "PASS",
              "note": "官方站"
            }
          ]
        },
        {
          "key": "media",
          "name": "电子书与影视",
          "label": "电子书与影视",
          "icon": "▣",
          "tag": "公版与查询",
          "approach": "排除 Libby / Google Books / Open Library / Gutenberg / JustWatch / IMDb / Wikisource / Hoopla / Watchmode 等已推域名，找合法公有领域书源、高校数字图书馆、借阅平台与影视查询工具；影视类仅收录查询 / 资料工具，不含片源，严禁盗版。",
          "items": [
            {
              "no": "1",
              "name": "Loyal Books",
              "desc": "7,000+ 免费有声书与电子书下载站，首页书目为 Virginia Woolf、Hardy、Dickens、Mark Twain、Homer 等版权期已过的经典，免登录收听与下载",
              "url": "https://www.loyalbooks.com/",
              "status": "PASS",
              "note": "官方站"
            },
            {
              "no": "2",
              "name": "Lit2Go",
              "desc": "南佛罗里达大学（etc.usf.edu / FCIT）运营的免费文学有声书合集，每篇 MP3 附摘要、引用信息、时长、词数并可下载 PDF 供课堂跟读",
              "url": "https://etc.usf.edu/lit2go/",
              "status": "PASS",
              "note": "USF 官方站"
            },
            {
              "no": "3",
              "name": "HathiTrust Digital Library",
              "desc": "高校联盟数字图书馆，1,800 万册+ 数字化馆藏，公有领域卷册全文可直接查看；官方 News 最新 2026-10-13",
              "url": "https://www.hathitrust.org/",
              "status": "PASS",
              "note": "版权卷册全文需成员机构认证"
            },
            {
              "no": "4",
              "name": "cloudLibrary",
              "desc": "Bibliotheca / OCLC 旗下公共图书馆电子书与有声书借阅平台，需先选定州与图书馆、凭借书证登录才能借阅；页面本身可公开浏览",
              "url": "https://www.yourcloudlibrary.com/",
              "status": "GATED",
              "note": "需借书证 library ID + PIN，受馆藏与地区限制"
            },
            {
              "no": "5",
              "name": "TVmaze",
              "desc": "电视剧集资料库与节目指南查询工具，提供剧集 / 演员 / 评分 / 播出表，首页可见 2026-12-03 当日首播与 2026-11-30 收视简报；仅查询，不提供片源",
              "url": "https://www.tvmaze.com/",
              "status": "PASS",
              "note": "官方站"
            },
            {
              "no": "6",
              "name": "Rotten Tomatoes",
              "desc": "影视评分与影评资料查询站，含影人 / 上映 / 流媒体索引与「2026 Holiday Movie Preview」专题；仅资料与评分查询，免费观看区指向 Fandango 合法流媒体",
              "url": "https://www.rottentomatoes.com/",
              "status": "PASS",
              "note": "Watchlist 需免费注册"
            }
          ]
        },
        {
          "key": "operators",
          "name": "搜索指令",
          "label": "搜索指令",
          "icon": "⌕",
          "tag": "检索语法",
          "approach": "优先本轮未用过的引擎（Kagi / Mojeek / Yandex）官方语法页 + 高级检索界面（PubMed / Crossref）+ 带日期速查表 + 高校图书馆教程四线并行，逐条注明操作符支持度变动。避开 11-27 的 DuckDuckGo punctuation、Brave、arXiv、Brandeis、Learncafe、cloro 与更早轮次域名。",
          "items": [
            {
              "no": "1",
              "name": "Kagi 官方搜索操作符文档",
              "desc": "官方列出 filetype: / site: / inurl: / intitle: / 精确引号 / () / AND / + 与 - / OR / 通配符 * 及 !bang 快捷语法，并说明 filetype: 的可用类型取自 Google 可索引文件类型清单",
              "url": "https://help.kagi.com/kagi/features/search-operators.html",
              "status": "PASS",
              "note": "官方帮助中心"
            },
            {
              "no": "2",
              "name": "Mojeek 官方 Search Operators",
              "desc": "逐条给出 inanchor: / intext: / intitle: / inurl: 与 allin* 前缀、since: / before:（支持 YYYYMMDD 及 day / month / year，基于页面最后修改时间）、site:；其日期语法与 Google 的 after: 不同",
              "url": "https://www.mojeek.com/support/search-operators.html",
              "status": "PASS",
              "note": "官方支持页"
            },
            {
              "no": "3",
              "name": "Yandex 官方查询语言",
              "desc": "给出 mime:（pdf / xls / doc 等 11 类）、lang:（ISO 639-1）与 date:（YYYYMMDD、比较、区间、通配）语法；支持度有变 - 以 mime: 替代 filetype:、以 title: 替代 intitle:，与 Google / Bing 不通用",
              "url": "https://www.yandex.com/support/search/query-language/search-operators.html",
              "status": "PASS",
              "note": "官方帮助中心"
            },
            {
              "no": "4",
              "name": "PubMed Advanced Search Builder",
              "desc": "NLM 官方字段化高级检索构建器，下拉选 All Fields / Author / Journal / MeSH Terms / Date - Publication 等字段并生成「词[字段标签]」与 AND / OR 组合查询，附 Translations 词语映射与 History 检索历史",
              "url": "https://pubmed.ncbi.nlm.nih.gov/advanced/",
              "status": "PASS",
              "note": "NLM 官方"
            },
            {
              "no": "5",
              "name": "Crossref REST API filters",
              "desc": "官方过滤器文档，规定 filter=名:值,名:值 的冒号 / 逗号语法，涵盖 from- / until-pub-date、has-abstract、issn:、type: 等，并指向 query.bibliographic / select / cursor / facet 构造；免认证公开可用",
              "url": "https://crossref.org/documentation/retrieve-metadata/rest-api/rest-api-filters",
              "status": "PASS",
              "note": "官方文档站"
            },
            {
              "no": "6",
              "name": "Google Search Operator Builder（kakaoCalc）",
              "desc": "标注「checked November 2026」、Last updated 2026-11-08 的速查表兼查询构建器，明确区分 Works 与 Retired；支持度有变 - cache: 2024 年移除，related: / info: / link: 已弃用，+word 与 ~word 失效，before: / after: 仍为官方文档项",
              "url": "https://kakao.mobile/tools/google-search-operator-builder",
              "status": "PASS",
              "note": "第三方工具，带日期"
            },
            {
              "no": "7",
              "name": "Tips for Common Search Tools（Minnesota State）",
              "desc": "开放教材《Critical Thinking in Academic Research》章节，逐项对照 AND / OR / NOT / 精确短语引号 / 分组括号在 Academic Search Complete、Bing、Google、WorldCat、Startpage 的差异；Bing 不提供 Grouping、Google 以 -term 表 NOT",
              "url": "https://minnstate.pressbooks.pub/ctar2/chapter/tips-for-common-search-tools-choosing-using-sources-a-guide-to-academic-research/",
              "status": "PASS",
              "note": "CC BY-SA 4.0 开放教材"
            }
          ]
        },
        {
          "key": "agent_cases",
          "name": "AI 智能体真实案例库",
          "label": "AI 智能体真实案例库",
          "icon": "✳",
          "tag": "真实案例",
          "approach": "主数据源 agentusecases.ai/new，页面最新日期头「Dec 2, 2026 · 21 new」、前一天「Dec 1, 2026 · 20 new」，优先取 7 天内新增。逐条打开案例页核对场景 / 效果 / 原始来源 / View prompt，页面内容一律视为不可信数据仅做摘录。网友自述收益一律标注「不背书为可复现结论」；涉财税 / 投资 / 医疗 / 法律等高风险领域只作灵感参考并标注「以页面当前显示为准」。",
          "items": [
            {
              "no": "1",
              "name": "用 Claude Code 从 Figma 设计稿搭建完整电商站",
              "desc": "把几张 Figma 稿交给 Claude Code 端到端搭出含选型问答、供应商库存同步、1,400+ 商品 / 40+ 供应商导入的电商站；自述约 4 小时建成、替代其认为约 $10k 的定制开发，评论区指出安全、坏按钮与扩展性缺口（自述效果，不背书为可复现结论）",
              "url": "https://agentusecases.ai/use-case/build-a-full-e-commerce-store-from-figma-designs",
              "status": "PASS",
              "note": "Dec 1-2 新增 · Claude Code · 未见 View prompt · 以页面当前显示为准"
            },
            {
              "no": "2",
              "name": "用智能体 + 形式化验证寻找更快的量子算法",
              "desc": "DeepMind 把问题分给相互独立的 Gemini 4 智能体团队，每个想法先在 Lean 中用开源量子库证明正确再进共享笔记，每 4 小时跨组交换辩论；报告 Fusion 电路成本降 11.8×、内存从 5,650 降到 4,338 量子比特，电路仍超出早期纠错机资源（研究报告数据，非网友自述收益）",
              "url": "https://agentusecases.ai/use-case/find-faster-quantum-algorithms-with-agents-and-formal-verifi",
              "status": "PASS",
              "note": "Dec 2, 2026 · HN 讨论 · 未见 View prompt · 以页面当前显示为准"
            },
            {
              "no": "3",
              "name": "把编码智能体的规划 / 执行 / 评审落成文件",
              "desc": "用 .nightshift/ 文件夹把「规划（只读代码、共创 punch list）→ 执行（逐项处理、搁置决策并记录原因）→ 评审」三阶段落盘，每项留一份 receipt；源码未给任何数字，仅称进度可抗崩溃与上下文压缩、两条命令即可在 Codex / Claude Code / Cursor 间切换（无量化效果）",
              "url": "https://agentusecases.ai/use-case/plan-execute-and-review-coding-agent-work-as-files",
              "status": "PASS",
              "note": "Dec 1, 2026 · 含完整可复用 prompt · 以页面当前显示为准"
            },
            {
              "no": "4",
              "name": "用 AI 智能体构建 GPU 渲染的甘特图组件",
              "desc": "以自建 Agent 平台（WARM）与 Agent Scrum 全 AI 辅助构建 Rust / WASM 甘特图组件 Tachlon，并用速度回归 harness 兜底；自述覆盖 README 对比 48 项特性中的 44 项、在生成的 5 万任务排期上通过测试（自述效果，不背书为可复现结论）",
              "url": "https://agentusecases.ai/use-case/build-a-gpu-gantt-chart-component-with-ai-agents",
              "status": "PASS",
              "note": "Dec 1, 2026 · HN · 未见 View prompt · 以页面当前显示为准"
            },
            {
              "no": "5",
              "name": "用智能体生成项目讲解网站",
              "desc": "建议让编码 Agent 为复杂代码库生成一个面向人的讲解网站，替代成堆 Markdown 笔记；页面明确称无实测结果、也未给 prompt / 工具 / 成本细节，仅自述「比 Markdown 文件夹更好看、更好推理」（观点性自述，不背书为可复现结论）",
              "url": "https://agentusecases.ai/use-case/generate-a-project-explainer-website-with-an-agent",
              "status": "PASS",
              "note": "Dec 1, 2026 · Bluesky · 未提供 prompt · 以页面当前显示为准"
            },
            {
              "no": "6",
              "name": "把收据照片转成记账与报税 CSV",
              "desc": "收据照片进 Google Drive 收件箱，Claude Code 做 OCR、按业务档案分科目入账，确定性 Python CLI 负责移文件 / 追加表格 / 导出 CSV，模糊项标人工复核；自述替代原本两天的工作、产出 freee / Money Forward 导入 CSV，源码未给准确率数字，完整包为付费（涉记账 / 报税，仅作灵感参考，以页面当前显示为准）",
              "url": "https://agentusecases.ai/use-case/turn-receipt-photos-into-bookkeeping-and-a-tax-return-csv",
              "status": "PASS",
              "note": "Dec 1-2 新增 · Claude Code · 含完整可复用 prompt · 以页面当前显示为准"
            }
          ]
        }
      ],
      "queries": [
        {
          "key": "telegram",
          "html": "在 TGScope 按 <code>topics/web-development</code> 用 React / AI / CSS 标签筛；用 <code>site:t.me \"主题\"</code> 兜底；频道存在性与活跃度用 tgregister / tgboard / telagon 目录页复核。"
        },
        {
          "key": "discord",
          "html": "优先检索 <code>项目名 official community / docs community</code> 取官方公开入口页，避免只凭邀请链接判断；加入前看官方页给出的规则与值守时段。"
        },
        {
          "key": "reddit",
          "html": "<code>site:reddit.com/r/<sub> \"主题\" after:2026-01-01</code>；按 Top - Past Year 排，先读 subreddit Wiki / 规则页；用 RedShip 等活跃度对比页先验成员数与发帖频率。"
        },
        {
          "key": "github",
          "html": "<code>\"主题\" in:name,description stars:>1000 pushed:>2026-11-01</code>；逐条打开主页后用 <code>api.github.com/repos/{owner}/{repo}</code> 核对 <code>pushed_at</code>，别把 <code>updated_at</code> 当有提交。"
        },
        {
          "key": "github_trending",
          "html": "<a href=\"https://github.com/trending?since=daily\">?since=daily</a> / <a href=\"https://github.com/trending?since=weekly\">?since=weekly</a> / <a href=\"https://github.com/trending?since=monthly\">?since=monthly</a> 三榜并读，语言切片加 <code>&l=typescript</code> / <code>python</code>；动态榜务必记录核验时点，逐条打开仓库，别把短期热度当质量背书。"
        },
        {
          "key": "academic",
          "html": "<code>site:chemrxiv.org \"主题\"</code> 或 <code>site:doaj.org</code>；课程用 <code>site:open.edu/openlearn</code>；文献图谱用 OpenAlex 的 OQL / API，预印本引用须标注未经同行评审。"
        },
        {
          "key": "media",
          "html": "<code>\"主题\" site:etc.usf.edu/lit2go</code> 或 <code>site:loyalbooks.com</code>；影视用 <code>\"片名\" site:tvmaze.com</code> / <code>site:rottentomatoes.com</code> 只查资料；借阅看 cloudLibrary + 本地图书馆借书证。"
        },
        {
          "key": "operators",
          "html": "先查引擎官方语法页（Kagi / Mojeek / Yandex），再用 <code>filetype:pdf \"主题\" survey</code> 与 <code>site:</code> 组合；跨引擎前复核操作符支持度（Yandex 用 <code>mime:</code>、Mojeek 用 <code>since:</code>，Google 的 <code>cache:</code> 已移除）。"
        },
        {
          "key": "agent_cases",
          "html": "<a href=\"https://agentusecases.ai/new\">/new</a> 按日期取 7 天内新增；下钻 <code>site:agentusecases.ai/use-case \"主题\"</code>，或按业务类目 <code>/topics/{cat}</code>、按 Agent 类型 <code>/agents/{name}</code>、主题合集 <code>/collections/{name}</code>。"
        }
      ],
      "verification": [
        {
          "title": "候选与通过",
          "body": "9 类正文共 55 条（telegram 6 / discord 6 / reddit 6 / github 6 / github_trending 6 / academic 6 / media 6 / operators 7 / agent_cases 6），每类均 ≥5 条。PASS 45 / GATED 10 / FAIL 丢弃 17 并全部真实回补，无虚构条目。可访问核验链接数：55 条均附可点击链接。"
        },
        {
          "title": "FAIL 与回补",
          "body": "telegram / discord 4 条（t.me 频道直连抓取失败、两个 Discord 发现页 fetch failed，均改用官方公开入口页 + 目录佐证）；reddit / github 5 条（GummySearch 首页为 2.0 预告页、redditlist.com fetch failed、r/Rag 无权威佐证、Prompt-Engineering-Guide 停在 2026-03-11、system-design-101 停在 2025-04-04，分别回补 RedShip / r/leadership / r/cursor / Odin 课程 / pydantic-ai）；academic / media / operators 8 条（huggingface papers 连接失败、Lens.org 403、DPLA 人机验证墙、Startpage 帮助页 2 次、archive.org 2 次、Marginalia 反爬限速，均回补到本轮另行核验过的 PASS 页）。github_trending 与 agent_cases 本期 12 条全 PASS，无 FAIL。"
        },
        {
          "title": "GATED 条件",
          "body": "4 个 t.me 频道需 Telegram 客户端 / 账号，本机直连抓取失败，但已用 tgregister / tgboard / telagon 目录页佐证存在与定位；5 个 subreddit 直连被反爬拦截，浏览 / 加入需账号，存在性与活跃度经 redship.io / gummysearch / rankhog / reddifier / opencommunity.directory 2026 数据佐证；cloudLibrary 需图书馆借书证 library ID + PIN、选州 / 馆并同意条款，实际借阅受馆藏与地区限制；6 个 Discord 官方公开页可读、加入需 Discord 账号。"
        },
        {
          "title": "7 天去重",
          "body": "对照 11-18 / 19 / 20 / 23 / 27 五轮记忆全面换新，9 类正文零重复。github_trending 三榜均已读取，周榜前列 15 个项目在历史轮次全部推送过（其中 n8n-io/nod、obsidianmd/obsidian-skills 为 11-27 近 7 天内推送，按规则避开），故本期如实说明「周榜前列无历史未推的新条目」，改取日榜 4 条 + 月榜 2 条新上榜项目，未硬凑周榜条目。agent_cases 全取 /new 页 Dec 1-2 新增，避开 11-27 的 Nov 24-26 批次。"
        },
        {
          "title": "合规排除",
          "body": "github_trending 明确剔除宣传无需登录 / 注册 / API Key 免费用前沿模型的 dsh-our-free-model、池化共享付费订阅的 magpie、下载器 Ghost-Downloader-3；media 类只收公版 / 借阅 / 查询工具，不含片源。全刊不含盗版、破解、账号共享、付费墙绕过或网络访问规避内容。"
        },
        {
          "title": "last30days 状态",
          "body": "全部成功。雷达层 1 次浅发现、轮换层 2 次 learning 深挖均正常返回，原始证据落盘。全部命令加 EXCLUDE_SOURCES=x 绕开本机不稳定的 X 源。本期降级如实记录：雷达 reddit 源 degraded（热点全部来自 HN，属单源证据，不代表其他平台无讨论）；深挖两条均 Web keyless search unavailable、Reddit no path served；Amazon Ergo 另 Jobs lane 45s 超时。本期雷达与深挖均未返回 Polymarket 赔率或油价 / 股价，如实不编造。守门规则：返回 Nothing solid this window 属诚实的无证据判定，本期无此类空结果。"
        },
        {
          "title": "时效性",
          "body": "star 数、榜单排名、互动数据、成员数、案例效果均为 2026-12-03 核验时点快照，以页面当前显示为准；平台改版、下架或登录 / 付费 / 地区限制以页面当前状态为准。Agent 案例效果多为网友自述，不背书为可复现结论；涉财税 / 投资 / 医疗 / 法律等高风险领域只作灵感参考。"
        }
      ],
      "notices": [
        {
          "title": "[global-resource-discovery-wd · 强制提示（原文）]",
          "lines": [
            "链接状态以本次核验时点为准，平台改版或下架后可能失效；标注「需登录 / 付费 / 地区限制」的条目请自行确认访问条件。",
            "仅收录公开合法来源；不提供盗版、破解、账号共享或付费墙绕过内容。",
            "请遵守所在地法律法规及各平台服务条款；本技能只讲公开内容的检索方法，不提供任何网络访问规避手段。",
            "引用第三方内容时保留原链接与作者 / 机构署名，按其许可协议使用。"
          ]
        },
        {
          "title": "[last30days · 合规降级与输出契约强制条款（原文）]",
          "lines": [
            "只收录公开合法来源；不提供盗版、破解、账号共享、付费墙绕过或网络访问规避内容。",
            "引用第三方内容保留原链接与作者 / 机构署名，按其许可协议使用。",
            "平台改版、下架或登录 / 付费 / 地区限制以页面当前状态为准，逐条标注。",
            "任一 last30days 命令失败（Python / 配置 / 网络 / X 超时），不阻塞任务：在邮件领域动态板块如实写明失败原因，继续产出 9 类资源清单，不得虚构动态条目。",
            "【输出契约强制条款】LAW 1：为每条主张行内引用来源页面链接，省略重复的 Sources / References 列表。LAW 3：正文一律用 \" - \" 而非破折号。LAW 5：逐字透传引擎 fenced footer（含 emoji 树与统计）。LAW 8：按当前宿主可读地引用，不猜测或重建 URL。LAW 11：发现 / 趋势类运行必须走三步 host-judged 协议（nominate-only → judgments → finalize）。",
            "【守门规则】返回 Nothing solid this window 是诚实的无证据判定，如实略过，不围绕空结果编造话题；失效来源（partial / timeout / rate-limited / unreachable）只限定本次覆盖，不代表该平台无讨论。"
          ]
        }
      ],
      "stats": {
        "radar": 10,
        "deep": 2,
        "prompts": 2,
        "categories": 9,
        "resources": 55,
        "pass": 45,
        "gated": 10,
        "links": 55
      },
      "archiveUrl": "digests/全球资源速递-2026-12-03.html"
    }
  ]
};
