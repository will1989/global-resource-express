/* 全球资源速递 · 数据层
 * 零依赖 JSON 持久化：期次 CRUD / 设置 / 去重历史 / 运行日志。
 * 首次启动从 data/digests.js（历史日报快照）自动播种，避免空白站点。
 * 存储位置由 lib/config.js 决定（默认 <项目>/data/store.json，可用 DATA_DIR 改）。
 */
'use strict';
const fs = require('fs');
const path = require('path');
const config = require('./config');

const CFG = config.get();
const ROOT = CFG.root;
const STORE_FILE = CFG.storeFile;
const SEED_FILE = CFG.seedFile;
const SCHEMA_VERSION = 2;

function now() { return new Date().toISOString(); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }

/* ---------- 结构迁移 ----------
 * v1 → v2：settings.env 曾经保存本机绝对路径，导致仓库带着别人的机器路径。
 * 现在 env 只保存「用户在界面上做的手动覆盖」，真实路径统一由 .env 提供。
 */
function migrate(data) {
  const ver = (data.meta && data.meta.version) || 1;
  if (ver >= SCHEMA_VERSION) return { data, changed: false };
  if (data.settings && data.settings.env) data.settings.env = {};
  data.meta = Object.assign({}, data.meta, {
    version: SCHEMA_VERSION,
    migratedAt: now(),
    migratedFrom: ver
  });
  return { data, changed: true };
}

/* ---------- 播种：把历史日报快照转成站点数据模型 ---------- */
function seedFromDigests() {
  const raw = fs.readFileSync(SEED_FILE, 'utf8');
  const start = raw.indexOf('window.GRE_DATA = ');
  const end = raw.lastIndexOf(';');
  if (start < 0 || end < 0) throw new Error('digests.js 格式异常');
  const snap = JSON.parse(raw.slice(start + 'window.GRE_DATA = '.length, end).trim());

  const issues = (snap.issues || []).map(src => {
    const news = [];
    (src.radar || []).forEach((r, i) => news.push({
      id: `radar-${src.date}-${i + 1}`,
      layer: 'radar', taxonomy: 'trending',
      title: r.topic, desc: r.desc,
      platform: (r.evidence.raw || '').split('·')[0].trim() || 'Hacker News',
      source: r.evidence.raw,
      points: r.evidence.points, comments: r.evidence.comments,
      interactions: r.evidence.interactions, velocity: r.evidence.velocity,
      momentum: r.evidence.momentum, surfaced: r.evidence.surfaced,
      followup: r.followup, verifiedAt: r.verifiedAt,
      snapshot: true, evidence: r.evidence.raw
    }));
    (src.deep || []).forEach((d, i) => news.push({
      id: `rotation-${src.date}-${i + 1}`,
      layer: 'rotation', taxonomy: d.type || src.rotation,
      title: d.topic, desc: d.desc,
      platform: (d.evidence.raw || '').split('·')[0].trim() || 'Hacker News',
      source: d.evidence.raw,
      points: d.evidence.points, comments: d.evidence.comments,
      interactions: d.evidence.interactions, velocity: d.evidence.velocity,
      momentum: d.evidence.momentum,
      downgrade: d.downgrade, verifiedAt: d.verifiedAt,
      snapshot: true, evidence: d.evidence.raw
    }));

    const resources = [];
    (src.categories || []).forEach(c => {
      (c.items || []).forEach((it, i) => resources.push({
        id: `res-${src.date}-${c.key}-${i + 1}`,
        category: c.key, categoryName: c.label || c.name,
        name: it.name, desc: it.desc, url: it.url,
        platform: (it.note || '').trim() || c.label,
        status: it.status, note: it.note,
        verifiedAt: src.date, snapshot: true,
        evidence: it.note || ''
      }));
    });

    return {
      date: src.date,
      rotation: src.rotation,
      engineBadge: src.engineBadge || '',
      status: 'seeded',
      syncedAt: src.date,
      subtitle: src.subtitle || '',
      highlights: src.highlights || [],
      overview: src.overview || [],
      prompts: src.prompts || [],
      engineFooter: src.engineFooter || '',
      coverageNote: src.coverageNote || '',
      commandNote: src.commandNote || '',
      promptIntro: src.promptIntro || '',
      queries: src.queries || [],
      verification: src.verification || [],
      notices: src.notices || [],
      news, resources,
      approach: (src.categories || []).map(c => ({ key: c.key, text: c.approach || '' })),
      logs: [{ ts: now(), level: 'info', msg: `由历史日报快照播种：${news.length} 条动态 / ${resources.length} 条资源` }],
      gaps: []
    };
  });

  return {
    meta: { version: SCHEMA_VERSION, createdAt: now(), updatedAt: now(), seedFrom: 'data/digests.js' },
    settings: {
      // 留空 = 沿用 .env 配置；只有用户在界面上手动覆盖时才写入这里。
      // 这样仓库里永远不会带着某台机器的绝对路径。
      env: {},
      categories: ['telegram', 'discord', 'reddit', 'github', 'github_trending', 'academic', 'media', 'operators', 'agent_cases'],
      itemsPerCategory: 5,
      freshnessDays: 30,
      topic: '',
      audience: 'dev',
      language: 'zh',
      rotationAuto: true
    },
    issues
  };
}

/* ---------- 读写 ---------- */
let cache = null;

/* 原子写：先写 .tmp 再 rename，避免并发或崩溃留下半个文件 */
function writeRaw(data) {
  data.meta.updatedAt = now();
  fs.mkdirSync(path.dirname(STORE_FILE), { recursive: true });
  const tmp = STORE_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmp, STORE_FILE);
  return data;
}

function load() {
  if (cache) return cache;
  if (!fs.existsSync(STORE_FILE)) {
    cache = writeRaw(seedFromDigests());
    return cache;
  }
  let data;
  try {
    data = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
  } catch (e) {
    // 文件损坏时保留证据，重新播种，避免服务起不来
    try { fs.renameSync(STORE_FILE, STORE_FILE + '.corrupt-' + Date.now()); } catch (_) { /* ignore */ }
    cache = writeRaw(seedFromDigests());
    return cache;
  }
  const m = migrate(data);
  cache = m.changed ? writeRaw(m.data) : data;
  return cache;
}

function save() {
  cache = writeRaw(load());
  return cache;
}

function getState() { return load(); }
function getSettings() { return clone(load().settings); }
function updateSettings(patch) {
  const d = load();
  d.settings = Object.assign({}, d.settings, patch || {});
  save();
  return clone(d.settings);
}
function listIssues() {
  return load().issues.map(i => ({
    date: i.date, rotation: i.rotation, status: i.status, syncedAt: i.syncedAt,
    newsCount: (i.news || []).length, resourceCount: (i.resources || []).length
  })).sort((a, b) => b.date.localeCompare(a.date));
}
function getIssue(date) {
  const i = load().issues.find(x => x.date === date);
  return i ? clone(i) : null;
}
function latestIssue() {
  const list = load().issues.slice().sort((a, b) => b.date.localeCompare(a.date));
  return list.length ? clone(list[0]) : null;
}
function upsertIssue(issue) {
  const d = load();
  const idx = d.issues.findIndex(x => x.date === issue.date);
  if (idx >= 0) d.issues[idx] = Object.assign({}, d.issues[idx], issue);
  else d.issues.push(issue);
  save();
  return getIssue(issue.date);
}
function deleteIssue(date) {
  const d = load();
  const before = d.issues.length;
  d.issues = d.issues.filter(x => x.date !== date);
  save();
  return { deleted: before - d.issues.length };
}
function addLog(date, level, msg) {
  const d = load();
  const issue = d.issues.find(x => x.date === date);
  const entry = { ts: now(), level, msg };
  if (issue) { issue.logs = issue.logs || []; issue.logs.push(entry); }
  save();
  return entry;
}
/* 7 天去重历史：所有期次的全部资源条目 */
function dedupHistory() {
  return load().issues.map(i => ({
    date: i.date,
    items: (i.resources || []).map(r => ({ name: r.name, url: r.url, category: r.category }))
  }));
}
/* 追加资源（自动编号、去重由调用方先判定） */
function addResource(date, record) {
  const d = load();
  const issue = d.issues.find(x => x.date === date);
  if (!issue) throw new Error('期次不存在：' + date);
  const seq = (issue.resources || []).filter(r => r.category === record.category).length + 1;
  const rec = Object.assign({
    id: `res-${date}-${record.category}-${seq}-${Date.now()}`,
    verifiedAt: new Date().toISOString().slice(0, 10),
    snapshot: false
  }, record);
  issue.resources.push(rec);
  save();
  return clone(rec);
}
function updateResource(date, id, patch) {
  const d = load();
  const issue = d.issues.find(x => x.date === date);
  if (!issue) throw new Error('期次不存在：' + date);
  const r = (issue.resources || []).find(x => x.id === id);
  if (!r) throw new Error('条目不存在：' + id);
  Object.assign(r, patch);
  save();
  return clone(r);
}
function deleteResource(date, id) {
  const d = load();
  const issue = d.issues.find(x => x.date === date);
  if (!issue) throw new Error('期次不存在：' + date);
  const before = issue.resources.length;
  issue.resources = issue.resources.filter(x => x.id !== id);
  save();
  return { deleted: before - issue.resources.length };
}
function addNews(date, record) {
  const d = load();
  const issue = d.issues.find(x => x.date === date);
  if (!issue) throw new Error('期次不存在：' + date);
  const rec = Object.assign({
    id: `news-${date}-${Date.now()}`,
    verifiedAt: new Date().toISOString().slice(0, 10), snapshot: false
  }, record);
  issue.news.push(rec);
  save();
  return clone(rec);
}
function replaceNews(date, records) {
  const d = load();
  const issue = d.issues.find(x => x.date === date);
  if (!issue) throw new Error('期次不存在：' + date);
  issue.news = records;
  save();
  return clone(records);
}

module.exports = {
  ROOT, STORE_FILE, load, save, getState, getSettings, updateSettings,
  listIssues, getIssue, latestIssue, upsertIssue, deleteIssue, addLog,
  dedupHistory, addResource, updateResource, deleteResource, addNews, replaceNews, clone
};
