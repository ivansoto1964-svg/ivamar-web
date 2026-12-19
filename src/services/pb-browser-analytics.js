const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const analytics = require('./pb-site-analytics');

const COOKIE = 'pbBrowserDay';
const ENDPOINT = '/api/pb-browser-view';
const FILE = path.join(path.dirname(analytics.DEFAULT_FILE), 'pb-browser-analytics.json');
const TOKEN_TTL = 30 * 60 * 1000;
const RELOAD_WINDOW = 30 * 1000;
const puertoRicoHourFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone:'America/Puerto_Rico', hour:'2-digit', hourCycle:'h23'
});
const BOT = /bot|crawl|spider|preview|headless|playwright|selenium|curl|wget|python|httpclient|axios|monitor|scanner/i;

function sourceHost(value) {
  try {
    const hostname = new URL(value).hostname.toLowerCase();
    return ['www.masboricuaqueunmofongo.com', 'masboricuaqueunmofongo.com'].includes(hostname)
      ? 'Navegación interna' : hostname.slice(0, 120);
  } catch (_) { return 'Directo o sin referencia'; }
}

function browserRequest(req) {
  const ua = String(req.get('user-agent') || '');
  const purpose = `${req.get('purpose') || ''} ${req.get('sec-purpose') || ''}`;
  return /Mozilla\/5\.0/.test(ua) && !BOT.test(ua) && !/prefetch|prerender/i.test(purpose);
}

function clientScript(token) {
  return `<script data-pb-browser-analytics>(function(){
    if(navigator.webdriver===true)return;
    var sent=false,timer;
    function schedule(){
      clearTimeout(timer);
      if(sent||document.visibilityState!=='visible')return;
      timer=setTimeout(function(){
        if(sent||document.visibilityState!=='visible')return;
        sent=true;
        fetch('${ENDPOINT}',{method:'POST',credentials:'same-origin',keepalive:true,
          headers:{'Content-Type':'application/json'},body:JSON.stringify({token:${JSON.stringify(token)}})}).catch(function(){});
      },1500);
    }
    document.addEventListener('visibilitychange',schedule);
    if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',schedule,{once:true});else schedule();
  })();</script>`;
}

function createBrowserAnalytics({file = FILE, isInternal = () => false, now = () => new Date()} = {}) {
  const pending = new Map();
  let lastPrune = 0;
  function read() {
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); }
    catch (error) {
      if (error.code !== 'ENOENT') throw error;
      return {version:3, startedAt:null, days:{}, months:{}};
    }
  }
  function write(data) {
    fs.mkdirSync(path.dirname(file), {recursive:true});
    const temp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(temp, JSON.stringify(data), {mode:0o600});
    fs.renameSync(temp, file);
  }
  // Begin a separate series at activation, even before its first visit.
  function initialize() {
    const data = read();
    if (!data.startedAt) { data.startedAt = now().toISOString(); write(data); }
  }
  function prune(time) {
    if (time - lastPrune < 60000 && pending.size < 5000) return;
    for (const [token, record] of pending) if (time - record.time >= TOKEN_TTL) pending.delete(token);
    while (pending.size >= 5000) pending.delete(pending.keys().next().value);
    lastPrune = time;
  }
  function middleware(req, res, next) {
    if (!analytics.shouldTrackRequest(req) || !browserRequest(req) || isInternal(req)) return next();
    if (req.path === '/turistiando/presentacion' || /^\/(?:crea-tu-menu|negocios)\/(?:acceso|panel|servicios|tienda)(?:\/|$)/.test(req.path)) return next();
    const pagePath = analytics.normalizePagePath(req.path);
    const send = res.send.bind(res);
    res.send = body => {
      const type = String(res.get('Content-Type') || '');
      if ((type && !type.includes('text/html')) || res.statusCode !== 200 || typeof body !== 'string' || !body.includes('</head>') || !body.includes('</body>')) return send(body);
      const date = now();
      const day = analytics.puertoRicoDateKey(date);
      const supplied = String(req.cookies?.[COOKIE] || '');
      const visitor = new RegExp(`^${day}\\.[a-f0-9]{32}$`).test(supplied) ? supplied : `${day}.${crypto.randomBytes(16).toString('hex')}`;
      if (visitor !== supplied) {
        // Expires at the next Puerto Rico midnight; never identifies a browser across days.
        const midnight = new Date(`${day}T00:00:00-04:00`).getTime() + 86400000;
        res.cookie(COOKIE, visitor, {httpOnly:true, secure:true, sameSite:'lax', path:'/', maxAge:midnight-date.getTime()});
      }
      const token = crypto.randomBytes(24).toString('hex');
      prune(date.getTime());
      pending.set(token, {visitor, pagePath, time:date.getTime(), source:sourceHost(req.get('referer'))});
      // A cached response must never share a single-use token with another reader.
      res.set('Cache-Control', 'private, no-store');
      return send(body.replace('</head>', clientScript(token) + '</head>'));
    };
    next();
  }
  function confirm(req, res) {
    res.set('Cache-Control', 'no-store');
    const origin = String(req.get('origin') || '');
    const expectedOrigin = `https://${req.hostname}`;
    if (!['www.masboricuaqueunmofongo.com', 'masboricuaqueunmofongo.com'].includes(req.hostname) || origin !== expectedOrigin || !browserRequest(req) || isInternal(req)) return res.sendStatus(403);
    const token = req.body?.token;
    if (typeof token !== 'string' || !/^[a-f0-9]{48}$/.test(token)) return res.sendStatus(400);
    const record = pending.get(token);
    if (!record || req.cookies?.[COOKIE] !== record.visitor) return res.sendStatus(403);
    pending.delete(token);
    const date = now();
    const dayKey = analytics.puertoRicoDateKey(date);
    if (date.getTime() - record.time < 1500 || date.getTime() - record.time >= TOKEN_TTL || !record.visitor.startsWith(`${dayKey}.`)) return res.sendStatus(204);
    try {
      const data = read();
      const day = data.days[dayKey] || {visitors:0, pageViews:0, pages:{}, sources:{}, hours:{}, seen:{}, recent:{}};
      day.seen ||= {}; day.recent ||= {}; day.sources ||= {}; day.hours ||= {};
      const key = crypto.createHash('sha256').update(record.visitor).digest('hex');
      const viewKey = crypto.createHash('sha256').update(`${record.visitor}|${record.pagePath}`).digest('hex');
      if (Object.hasOwn(day.recent, viewKey) && date.getTime() - day.recent[viewKey] < RELOAD_WINDOW) return res.sendStatus(204);
      day.visitors += day.seen[key] ? 0 : 1;
      day.seen[key] = true;
      day.recent[viewKey] = date.getTime();
      // Bound repeated-page suppression state to its short useful lifetime.
      for (const [key,time] of Object.entries(day.recent)) if (date.getTime()-time >= RELOAD_WINDOW) delete day.recent[key];
      day.pageViews += 1;
      day.pages[record.pagePath] = (day.pages[record.pagePath] || 0) + 1;
      day.sources[record.source] = (day.sources[record.source] || 0) + 1;
      const hour = puertoRicoHourFormatter.format(date);
      day.hours[hour] = (day.hours[hour] || 0) + 1;
      data.days[dayKey] = day;
      data.startedAt ||= date.toISOString();
      const oldest = new Date(date.getTime()-399*86400000).toISOString().slice(0,10);
      for (const [key,value] of Object.entries(data.days)) {
        if (key !== dayKey) { delete value.seen; delete value.recent; }
        if (key >= oldest) continue;
        const month = data.months[key.slice(0,7)] ||= {visitors:0,pageViews:0,pages:{}};
        month.visitors += value.visitors; month.pageViews += value.pageViews;
        for (const [page,count] of Object.entries(value.pages || {})) month.pages[page]=(month.pages[page] || 0)+count;
        delete data.days[key];
      }
      write(data);
      return res.sendStatus(204);
    } catch (error) {
      console.error('[pb-browser-analytics] Could not record view:', error.message);
      return res.sendStatus(503);
    }
  }
  function summary() {
    const date = now();
    const data = read();
    const today = data.days[analytics.puertoRicoDateKey(date)] || {};
    // Public summaries never expose the temporary deduplication hashes.
    return {...analytics.summary({file,date}), sources:today.sources || {}, hours:today.hours || {}};
  }
  return {initialize, middleware, confirm, summary, csv:() => analytics.csv({file})};
}

module.exports = {createBrowserAnalytics, browserRequest, sourceHost, COOKIE, ENDPOINT, FILE};
