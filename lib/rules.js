/* 全球资源速递 · 规则引擎
 * 把需求规格里描述的规则编码成可调用的函数（零依赖）。
 * 规格来源：
 *   - global-resource-discovery-wd/SKILL.md v1.4.0（9 类 / 参数 / 边界 / 输出模板 / 强制提示）
 *   - references/information-taxonomy.md（11 类领域动态分类词典 + 轮换表）
 *   - references/verification-checklist.md（PASS / GATED / FAIL 判定表）
 *   - 需求正文的「本机环境要点 / 雷达层 / 轮换层 / 领域动态通用规则 / 第二段 9 类清单」
 */
'use strict';

/* ------------------------------------------------------------------
 * 1. 环境默认值（占位，不含任何本机绝对路径）
 *
 * 这里是「规则」层面的默认值，只用于在没有配置的情况下也能渲染出
 * 可读的命令骨架。真实路径由 lib/config.js 从 .env / 环境变量解析，
 * 再经 /api/state 下发覆盖；浏览器端读到的 ENV 也可能被服务端覆盖。
 *
 * 所以：改动本机目录不需要动源码，改 .env 即可。
 * ---------------------------------------------------------------- */
const ENV = {
  repoRoot: '<你的 OpenSkills 根目录>',
  engine: 'skills/last30days/scripts/last30days.py',
  python: 'python',
  saveDir: '<数据目录，默认 <项目>/data/last30days-out>',
  emit: 'compact',
  excludeSources: 'x',
  availableSources: ['reddit', 'x', 'hackernews', 'polymarket', 'github', 'grounding'],
  unstableSources: ['x'],
  ghInstalled: true,
  notInstalled: ['yt-dlp', '*-pp-cli (Digg/Techmeme/arxiv)'],
  hostWebSearch: false,
  configured: false,
  note: '全局浅发现不带领域词 → 不查 X，约 13s 稳定；凡带领域词 / 人物 / 普通主题研究，一律加 EXCLUDE_SOURCES=x 绕开 X，否则单条空耗约 1 分钟。若宿主无 WebSearch，主题/人物研究用 --auto-resolve 让引擎自行发现 subreddit/handle。'
};

/* ------------------------------------------------------------------
 * 2. 11 类领域动态信息分类词典（information-taxonomy.md）
 * ---------------------------------------------------------------- */
const TAXONOMY = [
  { slug: 'trending',        name: '趋势发现',        question: '什么正在爆发',               mode: '--discover 发现模式',                  day: '每日雷达 + 周日深挖', signals: ["what's exploding", 'trending', '热点', '爆发'], sources: ['Reddit listing', 'Hacker News (Algolia)', 'Digg', 'X'], output: '话题名 + momentum + velocity + 跨平台证据 + follow-up', value: '最高' },
  { slug: 'person',          name: '关键人物追踪',    question: '某个人在做什么',             mode: 'person 模式（实体 targeting）',        day: '周二', signals: ['人名 + 在做什么', '动态', '立场', '加入'], sources: ['GitHub PR/commit/profile', 'X 本人发帖', 'Reddit', 'Wikidata'], output: 'What I learned + 一手帖子 + 社区原话 + 关键数字', value: '高' },
  { slug: 'company',         name: '企业战略信号',    question: '某公司在暗中布局什么',       mode: '默认公司运行 + Secret Signals',        day: '周一', signals: ['公司名 + 布局', '信号', '秘密信号'], sources: ['ATS 招聘板', 'USPTO 专利', 'Yahoo Finance', 'Polymarket'], output: '叙述 + Jobs/Patent Secret Signals + 赔率', value: '很高' },
  { slug: 'hiring',          name: '招聘信号',        question: '招聘透露了什么方向',         mode: '--hiring-signals',                     day: '周一', signals: ['公司名 + 招聘报告', '招人透露什么'], sources: ['Greenhouse/Ashby/Lever/Workday', 'Yahoo Finance'], output: '# Hiring Signals + 战略信号 → 规模信号 → Secret Signals', value: '中高' },
  { slug: 'comparison',      name: '横向对比 / 选型',  question: 'A、B、C 怎么选',             mode: 'COMPARISON / --competitors',           day: '周三', signals: ['vs', '对比', '怎么选', '替代'], sources: ['GitHub API 实时 Star', 'Reddit', 'X', 'Web'], output: 'Quick Verdict / Head-to-Head / Bottom Line', value: '高' },
  { slug: 'breaking',        name: '突发 / 文娱事件',  question: '突发事件全貌如何',           mode: '普通主题 + Polymarket',                day: '周五', signals: ['突发事件', '名人', '演出/签证/专辑'], sources: ['Reddit', 'YouTube', 'X', 'Polymarket'], output: '事件时间线 + 关键数字 + 预测市场赔率', value: '最高' },
  { slug: 'geopolitics',     name: '地缘宏观',        question: '世界正在发生什么',           mode: '普通主题 + Polymarket + 财经',         day: '周五', signals: ['战争', '冲突', '油价', '制裁', '停火'], sources: ['Polymarket', 'Yahoo Finance', 'X', 'Reddit', 'HN'], output: '态势叙述 + 最多 3 条赔率/价格行', value: '最高' },
  { slug: 'travel',          name: '旅行 / 地点情报',  question: '去某地前该知道什么',         mode: '普通主题（地点实体）',                 day: '周六', signals: ['地名 + 排队', '攻略', '值不值得去'], sources: ['当地 subreddit', 'YouTube', 'X', '官方公告'], output: '实用要点清单 + 等待时间/日期 + 来源链接', value: '中' },
  { slug: 'learning',        name: '快速学习 / 提示词', question: '社区验证的有效方法是什么',   mode: 'PROMPTING 输出类型',                   day: '周四', signals: ['prompting', '提示词', '怎么用', '快速学习'], sources: ['X 创作者实操', 'Reddit', 'YouTube', 'Web'], output: 'What I learned + 社区验证模式 + 一条生产级提示词', value: '中高' },
  { slug: 'recommendations', name: '产品推荐 / 选型',  question: '某类里哪个值得用',           mode: 'recommendations intent',               day: '周三', signals: ['best', '推荐', '哪个好用', '值得用吗'], sources: ['Reddit', 'X', 'HN', 'GitHub', 'Web'], output: '排序后的推荐项 + 每项证据与适用场景', value: '中' },
  { slug: 'general',         name: '通用舆论研究',    question: '某话题大家怎么看',           mode: '普通主题（兜底）',                     day: '周日 / 随时', signals: ['大家怎么看', '舆论'], sources: ['Reddit', 'HN', 'X', 'Web'], output: 'What I learned + 关键模式 + 社区原话 + 引擎 footer', value: '中' }
];

/* ------------------------------------------------------------------
 * 3. 轮换表：每天按星期选 1 个主题类型深挖
 * ---------------------------------------------------------------- */
const WEEKDAYS = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
const ROTATION = [
  { dow: 1, weekday: '周一', types: ['company', 'hiring'], label: 'company + hiring', summary: '公司战略信号（默认运行自动带 Jobs/Patent Secret Signals + Yahoo Finance 股价）+ 招聘信号（--hiring-signals）', commandType: 'company', flags: ['--auto-resolve'], extraFlags: ['--hiring-signals'], hint: '一周开始看公司战略与招聘信号' },
  { dow: 2, weekday: '周二', types: ['person'], label: 'person', summary: '关键人物追踪（--github-user / --x-handle / --subreddits），优先前端 / AI 领域关键人物', commandType: 'person', flags: ['--auto-resolve', '--github-user <handle>', '--x-handle <handle>', '--subreddits "<板块>"'], extraFlags: [], hint: '关键人物动态' },
  { dow: 3, weekday: '周三', types: ['comparison', 'recommendations'], label: 'comparison + recommendations', summary: '横向对比（"A vs B vs C"）或工具推荐（"best <品类>"），贴合技术选型', commandType: 'comparison', flags: [], extraFlags: ['--competitors'], hint: '技术选型决策' },
  { dow: 4, weekday: '周四', types: ['learning'], label: 'learning', summary: '快速学习 / 提示词（"<主题> prompting"），产出可生产使用的提示词', commandType: 'learning', flags: ['--auto-resolve'], extraFlags: [], hint: '快速学习与提示词工程' },
  { dow: 5, weekday: '周五', types: ['geopolitics', 'breaking'], label: 'geopolitics + breaking', summary: '地缘宏观 / 突发事件 + Polymarket 赔率 + 油价 / 股价', commandType: 'general', flags: ['--auto-resolve'], extraFlags: [], hint: '周末前的世界大势与热点' },
  { dow: 6, weekday: '周六', types: ['travel'], label: 'travel', summary: '旅行 / 地点情报（排队时长、扩建、停运、票价等实用信息）', commandType: 'general', flags: ['--auto-resolve'], extraFlags: [], hint: '出行 / 消费情报' },
  { dow: 0, weekday: '周日', types: ['trending'], label: 'trending（三步协议）', summary: '趋势发现深度版，走三步协议产出 5–10 个按增长速度排序的话题 + Podcast/X 双角度，做一周趋势复盘', commandType: 'trending-deep', flags: [], extraFlags: [], hint: '一周趋势复盘 + 双角度' }
];

/* ------------------------------------------------------------------
 * 4. 领域动态通用规则
 * ---------------------------------------------------------------- */
const NEWS_RULES = {
  // 命令骨架：save-dir 由配置提供（见 lib/config.js），这里只保留可读的通用形式
  radarCommand: 'python skills/last30days/scripts/last30days.py --discover --discover-shallow --emit=compact --save-dir="$SAVE_DIR"',
  radarExpected: '约 10 条当日跨平台热点（带 momentum / velocity / 互动数据 / follow-up 命令）',
  totalMin: 8, totalMax: 12,
  radarCount: 10, rotationMin: 2, rotationMax: 4,
  evidenceFields: ['来源平台', 'points/comments 或 native interactions', 'velocity/momentum 标签', 'Polymarket 赔率', 'follow-up 命令'],
  snapshotLabel: '以页面当前显示为准',
  emptyResult: 'Nothing solid this window',
  emptyPolicy: '如实略过并在「核验与缺口」说明，不围绕空结果编造话题',
  degradation: '任一 last30days 命令失败（Python/配置/网络/X 超时/本地脚本缺失），不阻塞任务：在领域动态板块如实写明失败原因与当天轮换类型，继续产出 9 类资源清单，不得虚构动态条目',
  focus: ['前端架构', 'AI 工程', '团队管理', '技术管理'],
  rotationPickRule: '深挖对象必须是当天雷达结果里真实存在的话题，或当天确有公开信号的实体，不得硬编冷门对象'
};

/* ------------------------------------------------------------------
 * 5. 9 类资源清单定义（SKILL.md 类目矩阵 + source-catalog 口径）
 * ---------------------------------------------------------------- */
const CATEGORIES = [
  { key: 'telegram', name: 'Telegram 社群', solves: '文件型合集、更新流、行业频道', query: '主题 course / 主题 ebook / 主题 paper / 主题 channel', entry: 't.me/s/{channel} 公开预览、目录站', verify: ['目录站是否能打开', 't.me/s 仅覆盖公开频道', '看最后发布时间判断是否僵尸'], icon: '✈', tag: '频道发现' },
  { key: 'discord', name: 'Discord 圈子', solves: '一手问答、内测、项目支持', query: '主题 community / 资源 faq / 资源 tutorials', entry: '官方公开社区入口页、第三方目录', verify: ['discord.com/servers 与第三方目录是否可达', '邀请是否过期', '区分 Promoted 广告位'], icon: '◈', tag: '官方社区' },
  { key: 'reddit', name: 'Reddit 经验', solves: '真实踩坑、入门路径', query: '主题 beginner guide / 主题 best resources / 主题 mistakes', entry: 'subreddit 首页 / Wiki / 规则页', verify: ['subreddit 首页是否可达', '优先带日期且在 freshness_days 内的帖子'], icon: '◎', tag: '社区经验' },
  { key: 'github', name: 'GitHub 学习仓', solves: '系统性清单、路线图、可跑代码', query: '主题 awesome / 主题 roadmap / 主题 resources', entry: '仓库主页 + api.github.com/repos/{owner}/{repo}', verify: ['仓库是否存在', '看 pushed_at 判断是否停更', '清单类只留一份信息密度最高的'], icon: '⌘', tag: '学习型仓库' },
  { key: 'github_trending', name: 'GitHub 趋势榜', solves: '本周增速最快的新项目、技术风向', query: 'github.com/trending?since=weekly / ?since=daily / ?since=monthly / &l={lang}', entry: 'https://github.com/trending?since=daily · ?since=weekly · ?since=monthly', verify: ['三榜并读并确认榜单可达', '按新增 star 排序、逐条打开仓库', '标注本周新增 star 与「以页面当前显示为准」', '警惕诱导 star 与异常 fork'], icon: '↗', tag: '日 / 周 / 月榜' },
  { key: 'academic', name: '论文与课程', solves: '学术前沿、教材级系统学习', query: '主题 survey / 主题 syllabus / site:arxiv.org 主题', entry: '开放获取平台 / 机构官方课程页', verify: ['论文看发表日期与作者机构', '课程看是否机构官方发布、材料是否完整', '预印本标注「未经同行评审」'], icon: '▤', tag: '开放获取' },
  { key: 'media', name: '电子书与影视', solves: '借阅、书源、片源、片单', query: '主题 openlibrary / 主题 justwatch / 主题 letterboxd', entry: '公有领域站 / 图书馆借阅 / 纯查询工具', verify: ['区分公有领域与图书馆借阅', '借阅/地区限制标 GATED', '不含片源'], icon: '▣', tag: '公版与查询' },
  { key: 'operators', name: '搜索指令', solves: '跨站精准检索', query: 'site: / filetype:pdf / intitle: / inurl:', entry: '引擎官方语法页 / 高级检索界面 / 图书馆教程', verify: ['操作符以引擎官方帮助页为准', '注意支持度会变动（如 Google 移除 cache:）'], icon: '⌕', tag: '检索语法' },
  { key: 'agent_cases', name: 'AI 智能体真实案例库', solves: '别人真实跑通的 Agent 玩法、可复用提示词、落地灵感', query: 'agentusecases.ai/new · /topics/{cat} · /agents/{name} · /collections/{name}', entry: 'https://agentusecases.ai/new', verify: ['确认当日新增可达', '逐条核对场景 / 效果 / 原始来源 / View prompt', '优先 7 天内新增', '自述收益不背书为可复现结论', '涉投资/医疗/法律高风险领域只作灵感参考', '标注「以页面当前显示为准」'], icon: '✳', tag: '真实案例' }
];

const PARAMS = {
  categories: 'all 或 9 个 key 的任意组合，缺省 all',
  topic: '主题关键词，缺省按类目做通用策展',
  items_per_category: { default: 5, min: 5, max: 10 },
  audience: ['general', 'dev', 'research', 'creator'],
  output_channel: ['console', 'email', 'feishu_doc', 'markdown'],
  freshness_days: 30,
  language: ['zh', 'en', 'bilingual']
};

const BOUNDARIES = [
  '某类凑不满目标条数：写明实际条数与原因，不用虚构条目补位',
  '用户索要盗版书 / 破解软件 / 付费课代下：拒绝提供渠道，改给合法替代',
  '必须登录才能看的社区：只给公开入口页，并标注「需登录」',
  '时效性强的对象（岗位、价格、榜单）：标注「以页面当前显示为准」',
  '主题过宽：拆成 2～3 个子方向检索，在导读里说明取舍逻辑',
  '单条资源涉及版权存疑：不收录',
  'GitHub 周榜 star / 排名为核验时点快照，不把短期热度当权威背书',
  'Agent 案例「效果 / 收益」多为网友自述，不背书为可复现结论'
];

/* ------------------------------------------------------------------
 * 6. 核验判定表（verification-checklist.md）
 * ---------------------------------------------------------------- */
const VERIFY = {
  statuses: ['PASS', 'GATED', 'FAIL'],
  table: [
    { status: 'PASS',  condition: '链接可直接打开，页面内容与资源描述一致',            action: '收录，标注核验时间' },
    { status: 'GATED', condition: '页面可访问但需登录 / 同意条款 / 地区条件 / 借阅证', action: '收录并逐条标注访问条件，写进「核验与缺口」' },
    { status: 'FAIL',  condition: '打不开、重定向到无关页、内容与描述不符、涉非法内容', action: '丢弃，回补候选，不写进输出' }
  ],
  steps: ['打开链接并记录核验时间 YYYY-MM-DD', '判状态 PASS/GATED/FAIL', '记录核验依据 URL', '查合法（非盗版/破解/账号共享/付费墙绕过/网络访问规避）', '去重（同域名同主题合并，类目内形态多样）', '落表写进「核验与缺口」'],
  recordFormat: '[状态] 资源名 | 链接 | 来源依据 | 核验时间 | 备注（访问条件 / 未采用原因）',
  mandatory: ['每条输出都要有可访问链接与来源平台', '链接状态只代表本次核验时点', '文末必须附【强制提示】原文'],
  dedupDays: 7
};

/* ------------------------------------------------------------------
 * 7. 强制提示原文（两个技能，不可省略）
 * ---------------------------------------------------------------- */
const NOTICES = [
  {
    title: '[global-resource-discovery-wd · 强制提示（原文）]',
    lines: [
      '链接状态以本次核验时点为准，平台改版或下架后可能失效；标注「需登录 / 付费 / 地区限制」的条目请自行确认访问条件。',
      '仅收录公开合法来源；不提供盗版、破解、账号共享或付费墙绕过内容。',
      '请遵守所在地法律法规及各平台服务条款；本技能只讲公开内容的检索方法，不提供任何网络访问规避手段。',
      '引用第三方内容时保留原链接与作者 / 机构署名，按其许可协议使用。'
    ]
  },
  {
    title: '[last30days · 合规降级与输出契约强制条款（原文）]',
    lines: [
      '只收录公开合法来源；不提供盗版、破解、账号共享、付费墙绕过或网络访问规避内容。',
      '引用第三方内容保留原链接与作者 / 机构署名，按其许可协议使用。',
      '平台改版、下架或登录 / 付费 / 地区限制以页面当前状态为准，逐条标注。',
      '任一 last30days 命令失败（Python / 配置 / 网络 / X 超时），不阻塞任务：在邮件领域动态板块如实写明失败原因，继续产出 9 类资源清单，不得虚构动态条目。',
      '【输出契约强制条款】LAW 1：为每条主张行内引用来源页面链接，省略重复的 Sources / References 列表。LAW 3：正文一律用 " - " 而非破折号。LAW 5：逐字透传引擎 fenced footer（含 emoji 树与统计）。LAW 8：按当前宿主可读地引用，不猜测或重建 URL。LAW 11：发现 / 趋势类运行必须走三步 host-judged 协议（nominate-only → judgments → finalize）。',
      '【守门规则】返回 Nothing solid this window 是诚实的无证据判定，如实略过，不围绕空结果编造话题；失效来源（partial / timeout / rate-limited / unreachable）只限定本次覆盖，不代表该平台无讨论。'
    ]
  }
];

/* ------------------------------------------------------------------
 * 8. 合规闸门
 * ---------------------------------------------------------------- */
const BANNED = ['盗版', '破解', '账号共享', '付费墙绕过', '网络访问规避', '翻墙', 'crack', 'piracy', 'torrent', '免费看付费', '共享订阅', '绕过登录', '无需登录即可免费使用付费'];
const HIGH_RISK = ['投资', '医疗', '法律', '财税', '报税', '股票', '期权', '诊疗', '用药'];

function complianceCheck(text) {
  const s = String(text || '');
  const hits = BANNED.filter(w => s.toLowerCase().includes(w.toLowerCase()));
  const risks = HIGH_RISK.filter(w => s.includes(w));
  return {
    allowed: hits.length === 0,
    bannedHits: hits,
    highRisk: risks,
    reason: hits.length ? '命中违禁模式：' + hits.join('、') + ' → 按规格丢弃，不收录' : '',
    advice: risks.length ? '涉' + risks.join('/') + '等高风险领域，只作灵感参考并标注「以页面当前显示为准」' : ''
  };
}

/* ------------------------------------------------------------------
 * 9. 命令构造器：按规格生成真实可执行的本机命令
 * ---------------------------------------------------------------- */
function q(s) { return '"' + String(s).replace(/"/g, '\\"') + '"'; }

function buildCommand(opts) {
  const o = opts || {};
  const env = Object.assign({}, ENV, o.env || {});
  const mode = o.mode || 'radar';
  const saveDir = o.saveDir || env.saveDir;
  const py = o.python || env.python;
  const script = env.engine;
  const cd = env.repoRoot;
  const parts = [];

  // 全局浅发现（不带领域词）不查 X；其余一律 EXCLUDE_SOURCES=x
  const excludeX = mode !== 'radar';
  const prefix = excludeX ? 'env EXCLUDE_SOURCES=' + (o.excludeSources || env.excludeSources) + ' ' : '';

  if (mode === 'radar') {
    parts.push({
      step: '雷达层 · 全局浅发现（每日必跑，不带领域词，不查 X，约 13s）',
      command: `cd ${cd} && ${py} ${script} --discover --discover-shallow --emit=${env.emit} --save-dir=${q(saveDir)}`,
      note: NEWS_RULES.radarExpected + '；作为「今日热点雷达」，永远新生'
    });
  } else if (mode === 'trending-deep') {
    parts.push(
      { step: '周日趋势 · 第 1 步 nominate-only', command: `cd ${cd} && ${prefix}${py} ${script} --discover --nominate-only --emit=${env.emit} --save-dir=${q(saveDir)}`, note: '提名候选话题；judgments/angles 用 heredoc 临时文件' },
      { step: '周日趋势 · 第 2 步 judgments', command: `cd ${cd} && ${prefix}${py} ${script} --discover --judgments ${q(saveDir + '/judgments.md')} --emit=${env.emit} --save-dir=${q(saveDir)}`, note: 'host-judged 评审' },
      { step: '周日趋势 · 第 3 步 finalize', command: `cd ${cd} && ${prefix}${py} ${script} --discover --finalize --angles ${q(saveDir + '/angles.md')} --emit=${env.emit} --save-dir=${q(saveDir)}`, note: '产出 5–10 个按增长速度排序的话题 + Podcast/X 双角度' }
    );
  } else {
    const subject = o.subject || '<从当天雷达结果中挑选的真实话题>';
    let suffix = '';
    if (mode === 'company') suffix = ' --auto-resolve';
    else if (mode === 'hiring') suffix = ' --hiring-signals';
    else if (mode === 'person') suffix = ' --github-user ' + (o.githubUser || '<handle>') + ' --x-handle ' + (o.xHandle || '<handle>') + ' --subreddits ' + q(o.subreddits || '<相关板块>') + ' --auto-resolve';
    else if (mode === 'comparison') suffix = (o.competitors ? ' --competitors' : '');
    else if (mode === 'learning') suffix = ' --auto-resolve';
    else suffix = ' --auto-resolve';
    parts.push({
      step: `轮换层 · ${o.label || mode} 深挖`,
      command: `cd ${cd} && ${prefix}${py} ${script} ${q(subject)}${suffix} --emit=${env.emit} --save-dir=${q(saveDir)}`,
      note: '从当天雷达结果里挑 2–4 条与当天类型最相关、且与用户关注点（' + NEWS_RULES.focus.join(' / ') + '）相关的条目深挖；' + NEWS_RULES.rotationPickRule
    });
    if (mode === 'company' && o.withHiring !== false) {
      parts.push({
        step: '轮换层 · 周一附加招聘信号',
        command: `cd ${cd} && ${prefix}${py} ${script} ${q(o.companyName || subject)} --hiring-signals --emit=${env.emit} --save-dir=${q(saveDir)}`,
        note: 'jobs-only 聚焦模式；如要招聘 + 社区情绪，加 --search=reddit,x,jobs'
      });
    }
  }
  return {
    mode,
    excludeSourcesApplied: excludeX,
    saveDir,
    configured: env.configured !== false,
    commands: parts,
    envNotes: [
      env.note,
      'save-dir：' + saveDir + '（默认落在项目内，避免写系统盘）',
      'Python：' + py + (env.configured === false ? '（引擎未配置，以上命令仅为骨架）' : '')
    ]
  };
}

/* ------------------------------------------------------------------
 * 10. 轮换计算：输入日期 → 当天类型与命令骨架
 * ---------------------------------------------------------------- */
function rotationFor(dateStr) {
  const d = dateStr ? new Date(dateStr + 'T00:00:00Z') : new Date();
  const dow = d.getUTCDay();
  const r = ROTATION.find(x => x.dow === dow);
  const types = r.types.map(t => TAXONOMY.find(x => x.slug === t)).filter(Boolean);
  return {
    date: dateStr || new Date().toISOString().slice(0, 10),
    weekday: WEEKDAYS[dow],
    dow,
    rotation: r,
    taxonomy: types,
    commands: buildCommand({ mode: r.commandType, label: r.label }).commands,
    rules: {
      pick: NEWS_RULES.rotationPickRule,
      count: `${NEWS_RULES.rotationMin}–${NEWS_RULES.rotationMax} 条`,
      total: `${NEWS_RULES.totalMin}–${NEWS_RULES.totalMax} 条（雷达 ${NEWS_RULES.radarCount} + 轮换精选，去重后）`,
      focus: NEWS_RULES.focus,
      empty: NEWS_RULES.emptyResult + ' → ' + NEWS_RULES.emptyPolicy,
      degradation: NEWS_RULES.degradation
    }
  };
}

/* ------------------------------------------------------------------
 * 11. 7 天去重引擎
 * ---------------------------------------------------------------- */
function normalizeUrl(u) {
  return String(u || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^www\./, '').replace(/\/+$/, '').replace(/[?#].*$/, '');
}

function dedupCheck(candidate, history, refDate) {
  const ref = new Date((refDate || new Date().toISOString().slice(0, 10)) + 'T00:00:00Z');
  const win = VERIFY.dedupDays * 86400000;
  const url = normalizeUrl(candidate.url);
  const name = String(candidate.name || '').trim().toLowerCase();
  const matches = [];
  (history || []).forEach(h => {
    const hd = new Date(h.date + 'T00:00:00Z');
    const delta = ref - hd;
    if (delta < 0 || delta > win) return;
    (h.items || []).forEach(it => {
      const sameUrl = url && normalizeUrl(it.url) === url;
      const sameName = name && String(it.name || '').trim().toLowerCase() === name;
      const sameDomainTopic = url && normalizeUrl(it.url) === url && it.category === candidate.category;
      if (sameUrl || sameName || sameDomainTopic) {
        matches.push({ date: h.date, daysAgo: Math.round(delta / 86400000), name: it.name, url: it.url, category: it.category, by: sameUrl ? 'URL' : '名称' });
      }
    });
  });
  return {
    duplicate: matches.length > 0,
    windowDays: VERIFY.dedupDays,
    matches,
    verdict: matches.length ? `7 天内重复 → 不收录，回补候选（命中 ${matches.length} 条）` : '7 天内无重复 → 可进入核验'
  };
}

/* ------------------------------------------------------------------
 * 12. 配额 / 核验缺口审计
 * ---------------------------------------------------------------- */
function auditIssue(issue, minPerCategory) {
  const min = minPerCategory || PARAMS.items_per_category.min;
  const cats = CATEGORIES.map(c => {
    const items = (issue.resources || []).filter(r => r.category === c.key);
    const byStatus = {};
    VERIFY.statuses.forEach(s => { byStatus[s] = items.filter(i => i.status === s).length; });
    const noLink = items.filter(i => !i.url).length;
    const fail = items.filter(i => i.status === 'FAIL');
    return {
      key: c.key, name: c.name, count: items.length, min,
      ok: items.length >= min,
      byStatus, noLink, failItems: fail.map(f => f.name),
      gap: items.length < min ? `缺 ${min - items.length} 条 → 必须如实补检到达标，不得虚构` : ''
    };
  });
  const total = (issue.resources || []).length;
  const news = (issue.news || []).length;
  return {
    date: issue.date,
    categories: cats,
    categoryCount: cats.length,
    categoriesOk: cats.filter(c => c.ok).length,
    totalResources: total,
    pass: cats.reduce((n, c) => n + c.byStatus.PASS, 0),
    gated: cats.reduce((n, c) => n + c.byStatus.GATED, 0),
    fail: cats.reduce((n, c) => n + c.byStatus.FAIL, 0),
    newsCount: news,
    newsOk: news >= NEWS_RULES.totalMin && news <= NEWS_RULES.totalMax,
    newsRange: `${NEWS_RULES.totalMin}–${NEWS_RULES.totalMax}`,
    allOk: cats.every(c => c.ok) && news >= NEWS_RULES.totalMin,
    gatedItems: (issue.resources || []).filter(r => r.status === 'GATED').map(r => ({ name: r.name, category: r.category, note: r.note }))
  };
}

const API = {
  ENV, TAXONOMY, ROTATION, WEEKDAYS, NEWS_RULES, CATEGORIES, PARAMS, BOUNDARIES,
  VERIFY, NOTICES, BANNED, HIGH_RISK,
  complianceCheck, buildCommand, rotationFor, dedupCheck, normalizeUrl, auditIssue
};

/* 同一份规则引擎同时供浏览器（<script src>）与 Node（require）使用 */
if (typeof window !== 'undefined') window.GRE_RULES = API;
if (typeof module !== 'undefined' && module.exports) module.exports = API;
