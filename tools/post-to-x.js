#!/usr/bin/env node
/**
 * 全球资源速递 · X (Twitter) 每日推文草稿
 *
 * 读取 data/radar.json + data/live.json，生成一条当日亮点推文，
 * 默认写入 data/tweet-draft.md，由用户手动复制粘贴到 X 发布。
 * 这是零成本方案：X API 自 2026-02 起取消免费层，发帖按量计费。
 *
 * 用法：
 *   node tools/post-to-x.js            生成草稿文件（默认）
 *   node tools/post-to-x.js --dry-run  只打印到 stdout，不写文件
 *   node tools/post-to-x.js --publish  走 X API 自动发布（需 4 个凭据，已过时）
 *
 * 环境变量（仅 --publish 需要，缺任一即自动降级为写草稿）：
 *   X_CONSUMER_KEY / X_CONSUMER_SECRET / X_ACCESS_TOKEN / X_ACCESS_TOKEN_SECRET
 *
 * 设计取舍：
 *   - 零 npm 依赖；OAuth 1.0a 仅为兼容旧 App 保留，新 App 已不支持
 *   - 文案带来源链接，指向当日日报独立页（SEO 与分发闭环）
 *   - 草稿落库到仓库，GitHub 移动端可见，手动发布零成本
 *   - Weekday 轮换主题直接写进文案，形成系列感
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SITE_BASE = (process.env.SITE_BASE || 'https://will1989.github.io/global-resource-express/').replace(/\/+$/, '') + '/';
const DRY = process.argv.includes('--dry-run');
const PUBLISH = process.argv.includes('--publish');
const DRAFT_FILE = path.join(ROOT, 'data', 'tweet-draft.md');

function readJson(rel, fallback) {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8')); }
  catch (e) { return fallback; }
}

function clip(s, n) {
  s = String(s || '').replace(/\s+/g, ' ').trim();
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function buildTweet(radar, live) {
  const date = (radar && radar.date) || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);
  const rot = (radar && radar.rotation) || {};
  const news = (radar && radar.news) || [];
  const top = news.filter(n => n.layer === 'radar')[0] || news[0] || null;
  const trending = ((live && live.trending) || {}).daily || {};
  const repo = trending.items && trending.items[0] || null;

  const lines = [];
  lines.push('全球资源速递 · ' + date + ' · ' + (rot.weekday || '') + '「' + (rot.label || '') + '」');
  lines.push('');
  if (top) {
    lines.push('最热：' + clip(top.title, 34) + (top.evidence ? '（' + clip(top.evidence.replace(/^Hacker News:\s*/, ''), 34) + '）' : ''));
  }
  if (repo) {
    lines.push('日榜：' + clip(repo.name, 28) + ' — ' + clip(repo.desc, 46));
  }
  const summary = (radar && radar.summary) || {};
  lines.push('');
  lines.push('雷达 ' + (summary.radarCount || 0) + ' · 轮换 ' + (summary.rotationOk || 0) + '/' + (summary.rotationCount || 0) +
    ' · 三榜 ' + (((live || {}).summary || {}).periodsOk || 0) + '/' + (((live || {}).summary || {}).periodsTotal || 0));
  lines.push(SITE_BASE + 'digests/?from=x #AI工程');

  return lines.join('\n').trim();
}

/** OAuth 1.0a 签名（HMAC-SHA1），用于 X API v2 */
function oauthHeader(url, method, keys) {
  const nonce = crypto.randomBytes(16).toString('hex');
  const ts = Math.floor(Date.now() / 1000).toString();
  const params = {
    oauth_consumer_key: keys.consumerKey,
    oauth_nonce: nonce,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: ts,
    oauth_token: keys.accessToken,
    oauth_version: '1.0'
  };
  const base = Object.keys(params).sort().map(k => enc(k) + '=' + enc(params[k])).join('&');
  const sigBase = [method.toUpperCase(), enc(url), enc(base)].join('&');
  const signingKey = enc(keys.consumerSecret) + '&' + enc(keys.accessTokenSecret);
  params.oauth_signature = crypto.createHmac('sha1', signingKey).update(sigBase).digest('base64');
  return 'OAuth ' + Object.keys(params).sort().map(k => enc(k) + '="' + enc(params[k]) + '"').join(', ');
}
function enc(s) { return encodeURIComponent(String(s)).replace(/!/g, '%21').replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29').replace(/\*/g, '%2A'); }

async function postTweet(text, keys) {
  const url = 'https://api.twitter.com/2/tweets';
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': oauthHeader(url, 'POST', keys),
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ text })
  });
  const body = await res.text();
  if (!res.ok) throw new Error('X API ' + res.status + ': ' + body.slice(0, 300));
  const data = JSON.parse(body);
  return data.data && data.data.id;
}

function writeDraft(tweet, date) {
  const body = [
    '# X 推文草稿 · ' + date,
    '',
    '> 打开 [X 发布页](https://x.com/compose/post)，复制下方文案粘贴发送即可。零成本，无需 API。',
    '',
    '```text',
    tweet,
    '```',
    '',
    '字符数：' + tweet.length + ' / 280',
    '',
    '---',
    '',
    '本文件由 `npm run post:x` 自动生成，每次采集覆盖为当天最新草稿。',
    '数据来自 `data/radar.json` + `data/live.json`；日报归档见 [digests/](../digests/)。'
  ].join('\n') + '\n';
  fs.mkdirSync(path.dirname(DRAFT_FILE), { recursive: true });
  fs.writeFileSync(DRAFT_FILE, body, 'utf8');
  return DRAFT_FILE;
}

async function main() {
  const radar = readJson('data/radar.json', {});
  const live = readJson('data/live.json', {});
  const tweet = buildTweet(radar, live);
  const date = (radar && radar.date) || new Date(Date.now() + 8 * 3600e3).toISOString().slice(0, 10);

  if (tweet.length > 280) {
    console.error('[x] 文案超过 280 字符（' + tweet.length + '），未生成');
    process.exit(1);
  }

  if (!PUBLISH) {
    if (DRY) {
      console.log('----- tweet preview -----\n' + tweet + '\n--------------------------');
      console.log('[x] --dry-run: 未写文件');
      return;
    }
    const file = writeDraft(tweet, date);
    console.log('[x] draft written:', path.relative(ROOT, file) + ' | chars:', tweet.length);
    console.log('----- tweet -----\n' + tweet + '\n----------------');
    return;
  }

  const keys = {
    consumerKey: process.env.X_CONSUMER_KEY,
    consumerSecret: process.env.X_CONSUMER_SECRET,
    accessToken: process.env.X_ACCESS_TOKEN,
    accessTokenSecret: process.env.X_ACCESS_TOKEN_SECRET
  };
  if (!Object.values(keys).every(Boolean)) {
    console.log('[x] --publish 但凭据不全：降级为写草稿');
    const file = writeDraft(tweet, date);
    console.log('[x] draft written:', path.relative(ROOT, file) + ' | chars:', tweet.length);
    return;
  }
  const id = await postTweet(tweet, keys);
  console.log('[x] published tweet id:', id);
}

main().catch(e => { console.error('[x] failed:', e.message); process.exit(1); });
