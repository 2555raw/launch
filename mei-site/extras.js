/* XING 杏 — news and the earnings / dividend calendar.
 *   News:      Google News RSS, per company and language, cached 15 min.
 *   Calendar:  Shanghai / Shenzhen report dates and dividends from Eastmoney's data centre;
 *              US-listed companies (and Hong Kong companies with a US listing) from Nasdaq.
 *              Refreshed every 6 h.
 */
'use strict';
const D = require('./data.js');
const UA = 'Mozilla/5.0 (compatible; xing-site/1.0)';
const get = async (u, type = 'json') => {
  const r = await fetch(u, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(u + ' -> ' + r.status);
  return type === 'json' ? r.json() : r.text();
};

/* ------------------------------------------------------------------ news */
const NEWS_Q = {          // search words that find the company and not something else
  tencent: ['腾讯控股', 'Tencent Holdings'], alibaba: ['阿里巴巴', 'Alibaba'], baba: ['阿里巴巴', 'Alibaba stock'],
  jd: ['京东', 'JD.com'], jdus: ['京东', 'JD.com stock'], baidu: ['百度', 'Baidu'], bidu: ['百度', 'Baidu stock'],
  xiaomi: ['小米集团', 'Xiaomi'], meituan: ['美团', 'Meituan'], moutai: ['贵州茅台', 'Kweichow Moutai'], catl: ['宁德时代', 'CATL battery'],
};
const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/<[^>]+>/g, '').trim();
const tag = (item, t) => { const m = new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`).exec(item); return m ? decode(m[1]) : ''; };
const newsCache = new Map();
async function news(key, lang) {
  const zh = lang === 'zh', ck = key + ':' + (zh ? 'zh' : 'en'), hit = newsCache.get(ck);
  if (hit && Date.now() - hit.at < 900e3) return hit.items;
  let q;
  if (key === 'market') q = zh ? '中概股 OR 港股 OR A股' : 'China stocks OR Hang Seng OR Chinese ADR';
  else { const s = D.SB[key]; if (!s) return []; q = (NEWS_Q[key] || [s.name.zh, s.name.en + ' ' + (s.mkt === 'US' ? 'stock' : 'shares')])[zh ? 0 : 1]; }
  const loc = zh ? 'hl=zh-CN&gl=CN&ceid=CN:zh-Hans' : 'hl=en-US&gl=US&ceid=US:en';
  let items = [];
  try {
    const xml = await get(`https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:30d')}&${loc}`, 'text');
    items = (xml.match(/<item>[\s\S]*?<\/item>/g) || []).map(it => {
      const source = tag(it, 'source'); let title = tag(it, 'title');
      if (source && title.endsWith(' - ' + source)) title = title.slice(0, -(source.length + 3));
      return { title, link: tag(it, 'link'), source, at: Date.parse(tag(it, 'pubDate')) || null };
    }).filter(x => x.title && /^https:\/\//.test(x.link)).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 15);
  } catch { if (hit) return hit.items; }
  newsCache.set(ck, { at: Date.now(), items });
  return items;
}

/* ------------------------------------------------------------------ calendar */
let cal = { at: 0, events: [] }, calLoading = null;
const ADR_OF = { alibaba: 'BABA', jd: 'JD', baidu: 'BIDU', bili: 'BILI', liauto: 'LI', trip: 'TCOM', xpeng: 'XPEV', nio: 'NIO' };
const em = (report, cols, filter, sort) =>
  `https://datacenter-web.eastmoney.com/api/data/v1/get?reportName=${report}&columns=${cols}&filter=${encodeURIComponent(filter)}&pageSize=500&sortColumns=${sort}&sortTypes=-1&source=WEB&client=WEB`;
const day = v => v ? String(v).slice(0, 10) : null;

async function loadCalendar() {
  const ev = [], since = new Date(Date.now() - 120 * 864e5).toISOString().slice(0, 10);
  const ashare = D.STOCKS.filter(s => s.mkt === 'SH' || s.mkt === 'SZ'), byCode = Object.fromEntries(ashare.map(s => [s.code, s.id]));
  const codes = ashare.map(s => `"${s.code}"`).join(',');

  try {   // report dates (appointments) — the latest change wins
    const j = await get(em('RPT_PUBLIC_BS_APPOIN', 'SECURITY_CODE,REPORT_TYPE_NAME,FIRST_APPOINT_DATE,FIRST_CHANGE_DATE,SECOND_CHANGE_DATE,THIRD_CHANGE_DATE,ACTUAL_PUBLISH_DATE,REPORT_DATE',
      `(SECURITY_CODE in (${codes}))(REPORT_DATE>='${new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10)}')`, 'REPORT_DATE'));
    for (const r of j.result?.data || []) {
      const date = day(r.ACTUAL_PUBLISH_DATE || r.THIRD_CHANGE_DATE || r.SECOND_CHANGE_DATE || r.FIRST_CHANGE_DATE || r.FIRST_APPOINT_DATE);
      if (!date || date < since || !byCode[r.SECURITY_CODE]) continue;
      const period = String(r.REPORT_TYPE_NAME || '').replace(/\s+/g, ' ');
      ev.push({ id: byCode[r.SECURITY_CODE], kind: 'earnings', date, done: !!r.ACTUAL_PUBLISH_DATE, label: { zh: period, en: enPeriod(period) }, src: 'eastmoney' });
    }
  } catch (e) { console.error('calendar: report dates', e.message); }

  try {   // dividends: ex-dividend dates
    const j = await get(em('RPT_SHAREBONUS_DET', 'SECURITY_CODE,EX_DIVIDEND_DATE,PLAN_NOTICE_DATE,IMPL_PLAN_PROFILE,ASSIGN_PROGRESS,REPORT_DATE',
      `(SECURITY_CODE in (${codes}))(PLAN_NOTICE_DATE>='${new Date(Date.now() - 400 * 864e5).toISOString().slice(0, 10)}')`, 'PLAN_NOTICE_DATE'));
    for (const r of j.result?.data || []) {
      const date = day(r.EX_DIVIDEND_DATE); if (!date || date < since || !byCode[r.SECURITY_CODE]) continue;
      const plan = String(r.IMPL_PLAN_PROFILE || '').replace(/\(.*?\)/g, ''), m = /10派([\d.]+)元/.exec(plan);
      ev.push({ id: byCode[r.SECURITY_CODE], kind: 'dividend', date, done: date <= new Date().toISOString().slice(0, 10),
        label: { zh: '除息 · ' + plan, en: 'Ex-dividend' + (m ? ` · CNY ${(+m[1] / 10).toFixed(3)} per share` : '') }, src: 'eastmoney' });
    }
  } catch (e) { console.error('calendar: dividends', e.message); }

  // A shares: no date announced yet for the next annual report → a year after the last one (estimate)
  const today = new Date().toISOString().slice(0, 10);
  for (const s of ashare) {
    const mine = ev.filter(e => e.id === s.id && e.kind === 'earnings');
    const lastAnnual = mine.filter(e => /年报/.test(e.label.zh) && !/半年报/.test(e.label.zh)).pop();
    if (!lastAnnual || mine.some(e => !e.done && e.date >= today)) continue;
    const next = new Date(Date.parse(lastAnnual.date) + 365 * 864e5).toISOString().slice(0, 10);
    const y = +lastAnnual.date.slice(0, 4);
    if (next >= today) ev.push({ id: s.id, kind: 'earnings', date: next, done: false, est: true, label: { zh: `${y}年 年报（预计）`, en: `Annual report ${y} (estimated)` }, src: 'estimate' });
  }

  // US listings, and Hong Kong companies through their US listing: Nasdaq's day-by-day earnings
  // calendar, 100 days back (last report → next one about a quarter later) and 45 days ahead.
  const usSyms = new Map(D.STOCKS.filter(s => s.mkt === 'US').map(s => [s.code, s.id]));
  for (const [id, sym] of Object.entries(ADR_OF)) if (!usSyms.has(sym)) usSyms.set(sym, id);
  const seen = {};   // sym -> { past: date, next: date }
  for (let d = -100; d <= 45; d++) {
    const dt = new Date(Date.now() + d * 864e5), wd = dt.getUTCDay(); if (wd === 0 || wd === 6) continue;
    const date = dt.toISOString().slice(0, 10);
    try {
      const j = await get(`https://api.nasdaq.com/api/calendar/earnings?date=${date}`);
      for (const r of j.data?.rows || []) {
        if (!usSyms.has(r.symbol)) continue;
        const o = seen[r.symbol] ||= {};
        if (date < today) o.past = date; else if (!o.next) o.next = date;
      }
    } catch { /* skip the day */ }
    await new Promise(r => setTimeout(r, 120));
  }
  for (const [sym, o] of Object.entries(seen)) {
    const ids = [...usSyms].filter(([s]) => s === sym).map(([, id]) => id).concat(Object.entries(ADR_OF).filter(([, s]) => s === sym).map(([id]) => id));
    for (const id of new Set(ids)) {
      if (o.past) ev.push({ id, kind: 'earnings', date: o.past, done: true, label: { zh: '季度业绩', en: 'Quarterly results' }, src: 'nasdaq' });
      if (o.next) ev.push({ id, kind: 'earnings', date: o.next, done: false, label: { zh: '季度业绩', en: 'Quarterly results' }, src: 'nasdaq' });
      else if (o.past) {
        const est = new Date(Date.parse(o.past) + 91 * 864e5).toISOString().slice(0, 10);
        if (est >= today) ev.push({ id, kind: 'earnings', date: est, done: false, est: true, label: { zh: '季度业绩（预计）', en: 'Quarterly results (estimated)' }, src: 'estimate' });
      }
    }
  }
  ev.sort((a, b) => a.date.localeCompare(b.date));
  cal = { at: Date.now(), events: ev };
}
function enPeriod(p) {
  const m = /(\d{4})年\s*(一季报|半年报|三季报|年报)/.exec(p); if (!m) return p;
  return { 一季报: 'Q1 report', 半年报: 'Half-year report', 三季报: 'Q3 report', 年报: 'Annual report' }[m[2]] + ' ' + m[1];
}
async function calendar() {
  if (Date.now() - cal.at > 6 * 3600e3 && !calLoading) calLoading = loadCalendar().catch(e => console.error('calendar', e.message)).finally(() => { calLoading = null; });
  if (!cal.at && calLoading) await calLoading;
  return cal.events;
}

module.exports = { news, calendar };
