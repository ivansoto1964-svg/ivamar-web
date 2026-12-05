const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const vm = require('node:vm');
const http = require('node:http');
const express = require('express');
const cookieParser = require('cookie-parser');
const {createBrowserAnalytics, COOKIE, ENDPOINT, sourceHost} = require('../src/services/pb-browser-analytics');

test('Browser loads require a valid one-use challenge, a daily cookie and same origin', async t => {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(),'pb-browser-'));
  t.after(()=>fs.rmSync(directory,{recursive:true,force:true}));
  const file = path.join(directory,'browser.json');
  let clock = new Date('2026-12-05T12:00:00Z');
  let counter = createBrowserAnalytics({file,now:()=>clock,isInternal:req=>req.cookies?.admin==='yes'});
  counter.initialize();
  const app = express();
  app.use(express.json()); app.use(cookieParser());
  app.use((req,res,next)=>counter.middleware(req,res,next));
  app.post(ENDPOINT,(req,res)=>counter.confirm(req,res));
  app.get('/pb-control',(req,res)=>res.send('<html><head></head><body>Private</body></html>'));
  app.get('/missing',(req,res)=>res.status(404).send('<html><head></head><body>Missing</body></html>'));
  app.get('/redirect',(req,res)=>res.redirect('/article'));
  app.get('/json',(req,res)=>res.json({html:'<html><head></head><body>JSON</body></html>'}));
  const blog = express.Router();
  blog.get('/story',(req,res)=>res.send('<html><head></head><body>Story</body></html>'));
  app.use('/blog',blog);
  app.get('/article',(req,res)=>res.send('<html><head></head><body>Article</body></html>'));
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  async function request(url,options={}) {
    return new Promise((resolve,reject)=>{
      const req = http.request(url,options,res=>{
        let text = ''; res.setEncoding('utf8');res.on('data',chunk=>text+=chunk);
        res.on('end',()=>resolve({status:res.statusCode,headers:{get:name=>Array.isArray(res.headers[name]) ? res.headers[name].join('; ') : res.headers[name]},text:async()=>text}));
      });
      req.on('error',reject); if(options.body)req.write(options.body);req.end();
    });
  }
  const headers = {host:'www.masboricuaqueunmofongo.com','user-agent':'Mozilla/5.0 Chrome/130.0','accept':'text/html'};
  async function page(extra={},pagePath='/article') {
    const res = await request(base+pagePath,{headers:{...headers,...extra},redirect:'manual'});
    const html = await res.text();
    return {html,token:html.match(/token:"([a-f0-9]{48})"/)?.[1],cookie:res.headers.get('set-cookie')?.split(';')[0],cache:res.headers.get('cache-control')};
  }
  async function confirm(p,extra={},advance=true) {
    if (advance) clock = new Date(clock.getTime()+2000);
    return request(base+ENDPOINT,{method:'POST',headers:{...headers,origin:'https://www.masboricuaqueunmofongo.com','content-type':'application/json',cookie:p.cookie || '',...extra},body:JSON.stringify({token:p.token})});
  }
  const p = await page({referer:'https://m.facebook.com/story?private=must-not-store'});
  assert.ok(p.token); assert.match(p.cookie,new RegExp(`^${COOKIE}=`));
  assert.equal(p.cache,'private, no-store');
  assert.equal(counter.summary().today.pageViews,0,'HTML requests alone never count');
  assert.equal((await confirm({...p,cookie:''})).status,403,'No-cookie clients never inflate visitors');
  assert.equal((await confirm(p,{origin:'https://other.example'})).status,403);
  assert.equal((await confirm(p)).status,204);
  assert.equal(counter.summary().today.visitors,1);
  assert.equal(counter.summary().today.pageViews,1);
  assert.equal((await confirm(p)).status,403,'Retries cannot replay the same page view');
  const tooFast = await page({cookie:p.cookie});
  assert.equal((await confirm({...tooFast,cookie:p.cookie},{},false)).status,204);
  assert.equal(counter.summary().today.pageViews,1,'Confirmation before 1.5 seconds never counts');
  const reload = await page({cookie:p.cookie});
  assert.equal((await confirm({...reload,cookie:p.cookie})).status,204);
  assert.equal(counter.summary().today.pageViews,1,'Rapid reloads are suppressed');
  clock = new Date(clock.getTime()+31000);
  const later = await page({cookie:p.cookie});
  await confirm({...later,cookie:p.cookie});
  assert.equal(counter.summary().today.pageViews,2);
  assert.equal(counter.summary().today.visitors,1);
  // Persisted daily deduplication survives a service restart without new credentials.
  counter = createBrowserAnalytics({file,now:()=>clock,isInternal:req=>req.cookies?.admin==='yes'});
  clock = new Date(clock.getTime()+31000);
  const restart = await page({cookie:p.cookie});
  await confirm({...restart,cookie:p.cookie});
  assert.equal(counter.summary().today.visitors,1);
  assert.equal(counter.summary().today.pageViews,3);
  assert.equal(counter.summary().sources['m.facebook.com'],1);
  assert.equal(counter.summary().hours['08'],3);
  assert.doesNotMatch(JSON.stringify(counter.summary()),/"seen"|"recent"|private=|must-not-store/);
  for (const ua of ['','Googlebot','curl/8.0','Mozilla/5.0 HeadlessChrome/130.0']) {
    assert.equal((await page({'user-agent':ua})).token,undefined);
  }
  assert.equal((await page({cookie:'admin=yes'})).token,undefined);
  assert.equal((await page({'sec-purpose':'prefetch'})).token,undefined);
  assert.equal((await page({},'/pb-control')).token,undefined);
  assert.equal((await page({},'/missing')).token,undefined);
  assert.equal((await page({},'/redirect')).token,undefined);
  assert.equal((await page({},'/json')).token,undefined);
  const expired = await page({cookie:p.cookie});
  clock = new Date(clock.getTime()+31*60000);
  await confirm({...expired,cookie:p.cookie});
  assert.equal(counter.summary().today.pageViews,3,'Expired challenges never count');
  clock = new Date('2026-12-06T04:00:01Z');
  const tomorrow = await page({cookie:p.cookie});
  assert.notEqual(tomorrow.cookie,p.cookie);
  await confirm(tomorrow);
  assert.equal(counter.summary().today.visitors,1);
  assert.equal(counter.summary().today.pageViews,1);
  assert.equal(counter.summary().allTime.pageViews,4);
  const mounted = await page({cookie:tomorrow.cookie},'/blog/story');
  await confirm({...mounted,cookie:tomorrow.cookie});
  assert.equal(counter.summary().today.pages['/blog/story'],1,'Mounted routes preserve their full public path');
  assert.equal(counter.summary().today.pages['/story'],undefined);
  const stored = JSON.parse(fs.readFileSync(file));
  assert.equal(stored.days['2026-12-05'].seen,undefined,'Daily hashes do not become long-term identifiers');
  assert.equal(stored.days['2026-12-05'].recent,undefined);
  assert.equal(sourceHost('https://example.com/path?email=private@example.com'),'example.com');
  // The browser script must ignore automation and background tabs.
  const script = tomorrow.html.match(/<script data-pb-browser-analytics>([\s\S]*?)<\/script>/)[1];
  for (const [webdriver,visibility,expected] of [[true,'visible',0],[false,'hidden',0],[false,'visible',1]]) {
    let sends = 0;
    vm.runInNewContext(script,{
      navigator:{webdriver}, document:{visibilityState:visibility,readyState:'complete',addEventListener(){}},
      setTimeout:fn=>{fn();return 1;},clearTimeout(){},fetch:()=>{sends++;return Promise.resolve();}
    });
    assert.equal(sends,expected);
  }
});
