#!/usr/bin/env node
/* 全球资源速递 · 云端 last30days 引擎采集
 *
 * 在干净环境（GitHub Actions runner 或容器）里跑仓库内置的 last30days，
 * 产出 data/radar.json，让静态站点也能展示「云端引擎真实跑出来的领域动态」。
 *
 *   npm run collect:radar                       雷达层 + 当天轮换层
 *   node tools/collect-radar.js --no-rotation   只跑雷达层
 *   node tools/collect-radar.js --date=2026-12-06   指定轮换日（测试周日三步协议）
 *   node tools/collect-radar.js --dry-run       只打印不写文件
 *   node tools/collect-radar.js --force         内容未变也刷新时间戳
 *
 * 设计要点：
 *  - 雷达层按规格「不带领域词、不查 X」，是每日必跑的主数据源。
 *  - 轮换层带领域词，统一 EXCLUDE_SOURCES=x；深挖对象取自当天雷达的真实话题，
 *    绝不硬编冷门对象。周日三步协议需要 host-judged 临时文件，云端跳过并如实标注。
 *  - 任一命令失败都不阻塞：沿用上一次成功数据、标 carriedOver，不虚构条目。
 *  - 轮换层的主题研究输出不强行解析成动态条目（那会变成编造），只留原始摘录。
 */
'use strict';

const fs = require('fs');
const path = require('path');
const os = require('os');
const config = require('../lib/config');
const rules = require('../lib/rules');
const collectors = require('../lib/collectors');

const CFG = config.get();
const OUT_FILE = path.join(CFG.root, 'data', 'radar.json');
/* 引擎的中间产物放系统临时目录，绝不落进仓库（Actions 里也不会被 git add 到） */
const SAVE_DIR = path.join(os.tmpdir(), 'gre-last30days');

const ARGS = process.argv.slice(2);
const DRY_RUN = ARGS.includes('--dry-run');
const FORCE = ARGS.includes('--force');
const NO_ROTATION = ARGS.includes('--no-rotation');
const DATE = (ARGS.find(a => a.startsWith('--date=')) || '').split('=')[1] || '';
const ROTATION_COUNT = Number((ARGS.find(a => a.startsWith('--rotation-count=')) || '').split('=')[1]) || 1;

const ICON = { ok: '✓', warn: '!', fail: '✗', info: '·' };
const VOLATILE_KEYS = ['generatedAt', 'fetchedAt', 'lastAttemptAt', 'snapshot', 'tookMs', 'node', 'verifiedAt'];

function nowIso() { return new Date().toISOString(); }
function todayBeijing() {
  // 站点按北京时间排版期次：UTC+8
  return new Date(Date.now() + 8 * 3600 * 1000).toISOString().slice(0, 10);
}
function humanAge(iso) {
  if (!iso) return '未知时间';
  const diff = Date.now() - new Date(iso).getTime();
  if (Number.isNaN(diff)) return '未知时间';
  const min = Math.floor(diff / 60000);
  if (min < 1) return '刚刚';
  if (min < 60) return `${min} 分钟前`;
  const h = Math.floor(min / 60);
  if (h < 24) return `${h} 小时前`;
  return `${Math.floor(h / 24)} 天前`;
}
function prune(v) {
  if (Array.isArray(v)) return v.map(prune);
  if (v && typeof v === 'object') {
    const o = {};
    for (const k of Object.keys(v).sort()) {
      if (VOLATILE_KEYS.includes(k)) continue;
      o[k] = prune(v[k]);
    }
    return o;
  }
  return v;
}
function fingerprint(d) { return d ? JSON.stringify(prune(d)) : null; }
function readPrev() {
  if (!fs.existsSync(OUT_FILE)) return null;
  try { return JSON.parse(fs.readFileSync(OUT_FILE, 'utf8')); }
  catch (e) { console.warn(`  ${ICON.warn} 现有 radar.json 解析失败：${e.message}`); return null; }
}

function toNews(items, date) {
  const at = nowIso().slice(0, 10);
  return items.slice(0, 10).map((x, i) => ({
    id: 'cloud-radar-' + date + '-' + i,
    layer: 'radar',
    taxonomy: 'trending',
    title: x.title,
    desc: x.summary || 'last30days 云端雷达信号（自动解析，未人工改写；互动数据为核验时点快照，以页面当前显示为准）',
    platform: 'last30days',
    source: 'GitHub Actions · 内置 last30days v4.3.2',
    evidence: x.evidence || x.raw || '',
    points: x.points || '',
    comments: x.comments || '',
    velocity: x.velocity || '',
    momentum: x.momentum || '',
    followup: x.followup || '',
    verifiedAt: at,
    auto: true,
    cloud: true
  }));
}

async function main() {
  const started = Date.now();
  const prev = readPrev();
  const date = DATE || todayBeijing();
  const rot = rules.rotationFor(date);

  console.log('');
  console.log('  全球资源速递 · 云端 last30days 引擎');
  console.log('  ' + '─'.repeat(58));
  console.log(`  ${ICON.info} 日期 ${date}（${rot.weekday}）· 轮换 ${rot.rotation.label}`);
  console.log(`  ${ICON.info} 引擎 ${CFG.engine.source === 'bundled' ? '仓库内置' : '外部配置'} · Python ${CFG.engine.pythonVersion || '?'}`);
  console.log(`  ${ICON.info} 脚本 ${CFG.engine.script}`);
  console.log(`  ${ICON.info} 中间产物 ${SAVE_DIR}（不进仓库）`);
  if (prev && prev.generatedAt) console.log(`  ${ICON.info} 现有数据 ${humanAge(prev.generatedAt)}`);
  console.log('');

  if (!CFG.engine.ready) {
    console.log(`  ${ICON.fail} 引擎不可用：${CFG.issues.join('；')}`);
    if (!prev) return 1;
    console.log(`  ${ICON.warn} 沿用上一次数据，不写文件`);
    return 0;
  }

  /* 给 buildCommand 用的环境：脚本绝对路径 + 临时 save-dir */
  const engineEnv = Object.assign({}, config.publicEnv(), { saveDir: SAVE_DIR });
  try { fs.mkdirSync(SAVE_DIR, { recursive: true }); } catch (e) { /* 引擎自己会报 */ }

  /* ---------------- 雷达层（每日必跑） ---------------- */
  const radar = await collectors.runEngine(
    { mode: 'radar', env: engineEnv, saveDir: SAVE_DIR },
    120000
  );
  const radarItems = radar.ok ? collectors.parseRadarOutput(radar.stdout) : [];
  console.log(`  ${radar.ok && radarItems.length ? ICON.ok : ICON.fail} 雷达层  ${radarItems.length} 条话题` +
    (radar.ok ? ` · 原始输出 ${radar.rawLength} 字符` : ` · 失败：${radar.error || '未知原因'}`));

  /* ---------------- 轮换层 ---------------- */
  const rotationRuns = [];
  const notes = [];
  if (NO_ROTATION) {
    notes.push('按 --no-rotation 跳过轮换层');
  } else if (rot.rotation.commandType === 'trending-deep') {
    notes.push('周日 trending 三步协议需要 host-judged 评审与 heredoc 临时文件，云端自动流程跳过（如实记录，不编造深挖结果）');
  } else if (!radarItems.length) {
    notes.push('雷达层无可用话题，轮换层无深挖对象，按降级逻辑跳过');
  } else {
    const subjects = radarItems.slice(0, ROTATION_COUNT).map(x => x.title);
    for (const subject of subjects) {
      const r = await collectors.runEngine({
        mode: rot.rotation.commandType,
        subject,
        label: rot.rotation.label,
        env: engineEnv,
        saveDir: SAVE_DIR
      }, 100000);
      rotationRuns.push({
        subject,
        ok: r.ok,
        exitCode: r.exitCode,
        rawLength: r.rawLength,
        error: r.error || null,
        excludeSourcesX: true,
        /* 主题研究输出不是雷达的 ## N. 结构，不强行解析成动态条目，只留证据摘录 */
        excerpt: (r.stdout || '').slice(0, 800)
      });
      console.log(`  ${r.ok ? ICON.ok : ICON.warn} 轮换层  ${subject.slice(0, 42)}` +
        (r.ok ? ` · ${r.rawLength} 字符` : ` · 降级：${(r.error || '').slice(0, 60)}`));
    }
    if (rotationRuns.some(r => !r.ok)) {
      notes.push(`轮换层 ${rotationRuns.filter(r => !r.ok).length} 条失败，已按降级逻辑如实记录，未虚构动态条目`);
    }
    notes.push('轮换层为自动深挖记录，未人工改写，不计入 news 条目（避免把主题研究编造成动态）');
  }
  notes.forEach(n => console.log(`  ${ICON.info} ${n}`));

  /* ---------------- 组装 ---------------- */
  const prevNews = prev && Array.isArray(prev.news) ? prev.news : [];
  const news = radarItems.length ? toNews(radarItems, date) : prevNews;
  const carried = !radarItems.length;
  if (carried && prevNews.length) {
    news.forEach(n => { n.carriedOver = true; });
  }

  const degraded = !radar.ok || !radarItems.length || rotationRuns.some(r => !r.ok);

  const out = {
    schema: 1,
    generatedAt: nowIso(),
    date,
    trigger: process.env.GITHUB_ACTIONS ? 'github-actions' : 'local',
    engine: {
      name: 'last30days',
      version: '4.3.2',
      license: 'MIT',
      source: CFG.engine.source,
      python: CFG.engine.pythonVersion || '',
      bundled: CFG.engine.source === 'bundled'
    },
    rotation: {
      weekday: rot.weekday,
      label: rot.rotation.label,
      types: rot.rotation.types,
      commandType: rot.rotation.commandType
    },
    radar: {
      ok: radar.ok,
      count: radarItems.length,
      rawLength: radar.rawLength,
      error: radar.error || null,
      feeds: (radar.stdout || '').match(/Feeds:\s*([^\r\n]+)/i)?.[1] || '',
      carriedOver: carried
    },
    news,
    rotationRuns,
    notes,
    degradation: degraded
      ? `${rules.NEWS_RULES.degradation}｜本次：${[
          !radar.ok ? '雷达层失败' : '',
          carried ? '雷达层无解析结果，沿用上次数据' : '',
          ...rotationRuns.filter(r => !r.ok).map(r => `轮换层「${r.subject.slice(0, 20)}」失败`)
        ].filter(Boolean).join('；') || '部分降级'}`
      : null,
    summary: {
      radarCount: radarItems.length,
      rotationCount: rotationRuns.length,
      rotationOk: rotationRuns.filter(r => r.ok).length,
      newsCount: news.length,
      degraded,
      tookMs: Date.now() - started
    }
  };

  console.log('');
  console.log('  ' + '─'.repeat(58));
  console.log(`  雷达 ${out.summary.radarCount} 条 · 轮换 ${out.summary.rotationOk}/${out.summary.rotationCount} · 动态 ${out.summary.newsCount} 条 · 耗时 ${out.summary.tookMs}ms`);

  if (DRY_RUN) {
    console.log(`  ${ICON.info} 试运行结束，未写入文件`);
    console.log('');
    return out.summary.newsCount ? 0 : 1;
  }
  if (!out.summary.newsCount) {
    console.log(`  ${ICON.fail} 雷达层无数据且无历史数据，保留原文件不动`);
    console.log('');
    return 1;
  }

  /* 去抖：实质内容没变就不写，避免定时任务刷空提交 */
  if (fingerprint(prev) === fingerprint(out) && !FORCE) {
    console.log(`  ${ICON.info} 内容与上次一致，跳过写入（不产生提交）`);
    console.log(`  ${ICON.info} 上次生成于 ${(prev.generatedAt || '').slice(0, 16).replace('T', ' ')}（${humanAge(prev.generatedAt)}）`);
    console.log('');
    return 0;
  }

  const tmp = OUT_FILE + '.tmp';
  fs.mkdirSync(path.dirname(OUT_FILE), { recursive: true });
  fs.writeFileSync(tmp, JSON.stringify(out, null, 2) + '\n', 'utf8');
  fs.renameSync(tmp, OUT_FILE);
  const kb = (fs.statSync(OUT_FILE).size / 1024).toFixed(1);
  console.log(`  ${ICON.ok} 已写入 data/radar.json（${kb} KB）`);
  if (degraded) console.log(`  ${ICON.warn} 部分降级：${out.degradation}`);
  console.log('');
  return 0;
}

main()
  .then(code => { process.exitCode = code; })
  .catch(e => {
    console.error(`\n  ${ICON.fail} 云端引擎采集异常：${(e && e.stack) || e}\n`);
    process.exitCode = 1;
  });
