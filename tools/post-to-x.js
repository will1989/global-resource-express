#!/usr/bin/env node
/**
 * 全球资源速递 · X (Twitter) 每日分发
 *
 * 读取 data/radar.json + data/live.json，生成一条当日亮点推文。
 * 未配置凭据时只输出文案（dry-run），配置后通过 X API v2 POST /2/tweets 发布。
 *
 * 环境变量（缺任一即自动 dry-run）：
 *   X_CONSUMER_KEY / X_CONSUMER_SECRET / X_ACCESS_TOKEN / X_ACCESS_TOKEN_SECRET
 *
 * 设计取舍：
 *   - 原生 crypto 做 OAuth 1.0a 签名，零 npm 依赖
 *   - 文案带来源链接，指向当日日报独立页（SEO 与分发闭环）
 *   - 每天最多发一条；workflow 里用 concurrency 与日期戳防重复
 *   - Weekday 轮换主题直接写进文案，形成系列感
 */
'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SITE_BASE = (process.env.SITE_BASE || 'https://will1989.github.io/global-resource-express/').replace(/\/+$/, '') + '/';
const DRY = process.argv.includes('--dry-run');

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

async function main() {
  const radar = readJson('data/radar.json', {});
  const live = readJson('data/live.json', {});
  const tweet = buildTweet(radar, live);
  console.log('----- tweet preview -----\n' + tweet + '\n--------------------------');
  console.log('chars:', tweet.length);

  const keys = {
    consumerKey: process.env.X_CONSUMER_KEY,
    consumerSecret: process.env.X_CONSUMER_SECRET,
    accessToken: process.env.X_ACCESS_TOKEN,
    accessTokenSecret: process.env.X_ACCESS_TOKEN_SECRET
  };
  const ready = Object.values(keys).every(Boolean);

  if (DRY || !ready) {
    console.log(DRY ? '[x] --dry-run: 未发布' : '[x] 凭据未配置：仅生成文案，未发布（dry-run）');
    return;
  }
  if (tweet.length > 280) {
    console.error('[x] 文案超过 280 字符，未发布');
    process.exit(1);
  }
  const id = await postTweet(tweet, keys);
  console.log('[x] published tweet id:', id);
}

main().catch(e => { console.error('[x] failed:', e.message); process.exit(1); });
