'use strict';
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
process.env.PB_TOURISM_DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'pb-turismo-test-'));
const tourism=require('../src/services/pb-tourism-section'),express=require('express');
test('import preserves original entries as private drafts and no drafts enter sitemap',()=>{const all=tourism.all().filter(p=>p.id.startsWith('caribex-'));assert.equal(all.length,35);assert.ok(all.every(p=>p.status==='draft'&&['es','en'].includes(p.language)&&p.originalDate&&p.sourceId&&p.originalHtml));assert.ok(!tourism.sitemap().includes('/turistiando/caribex-'));assert.ok(!tourism.get('../x'));});
test('the St. Maarten guide places the sponsored Expedia link after the follow invitation',()=>{
  const post=tourism.publicEditorialPosts().find(post=>post.slug==='viaje-6a0ea072640b49d1');
  assert.ok(post);
  assert.equal(post.authorName,'Iván Soto');
  const link='rel="sponsored" href="https://expedia.com/affiliate/C8O3Ta1"';
  assert.ok(post.content.indexOf('Sigue a Planeta Boricua')>=0);
  assert.ok(post.content.indexOf(link)>post.content.indexOf('Sigue a Planeta Boricua'));
});
test('Viejeyers publishes matched English editions for the entire travel collection', async()=>{
  const translations=require('../data/pb-viejeyers-articles-en');
  const localized=require('../src/services/pb-viejeyers-english');
  const spanishHome='/turistiando';
  const englishHome='/en/viejeyers-travels';
  const editorial={blog:[],latest:[],now:new Date('2026-12-05T20:00:00-04:00')};
  for(const [href,post] of Object.entries(translations)){
    const [,section,slug]=href.split('/');
    if(section==='turistiando')continue;
    const collection=section==='blog'?'blog':'latest';
    editorial[collection].push({
      slug,title:post.title,dateISO:'2026-11-21',publishedAt:'2026-11-21',
      status:collection==='blog'?'published':'approved',
    });
  }
  const app=express();
  app.use(tourism.router({requireAdmin:()=>{},requireAdminCsrf:()=>{},loadEditorial:()=>editorial}));
  const server=app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const host='http://127.0.0.1:'+server.address().port;
  const origin='https://www.masboricuaqueunmofongo.com';
  async function open(href){
    const response=await fetch(host+href);
    assert.equal(response.status,200,href);
    return response.text();
  }
  try {
    const spanish=await open(spanishHome);
    const english=await open(englishHome);
    assert.ok(spanish.includes(`hreflang="en" href="${origin+englishHome}"`));
    assert.ok(english.includes(`hreflang="es" href="${origin+spanishHome}"`));
    assert.match(english, /45 stories/);
    for (const [home, label, plan] of [
      [spanish, '¿Y si nos vamos?', spanishHome + '/planifica'],
      [english, 'Ready to get away?', englishHome + '/plan'],
    ]) {
      assert.ok(home.includes(label));
      assert.match(home, /src="\/img\/viejeyers-travels\.webp"/);
      assert.match(home, /class="viejeyers-home-photo"/);
      assert.ok(home.includes(`href="${plan}"`));
      assert.ok(home.includes('href="#viejeyers-historias"'));
      assert.ok(home.includes('id="viejeyers-historias"'));
    }
    assert.doesNotMatch(await open(englishHome+'?page=2'), /class="viejeyers-home-hero"/);
    assert.doesNotMatch(await open(spanishHome+'?q=Arecibo'), /class="viejeyers-home-hero"/);
    assert.match(await open(englishHome+'?topic=travel-advisories'), /Travel advisories/);
    assert.match(await open(englishHome+'?q=Orlando'), /noindex,follow/);

    const archived=tourism.all().find(post=>post.id==='viaje-c2857686a3df91a4');
    const pairs=[
      [spanishHome+'/'+archived.id,englishHome+'/'+archived.id],
      ...Object.keys(translations).map(path=>[path,localized.translatedPath(path)]),
      ...localized.guides.map(guide=>[guide.spanish,guide.english]),
    ];
    const xml=tourism.sitemap(editorial);
    assert.equal([...xml.matchAll(/<loc>[^<]+\/en\/viejeyers-travels(?:[\/<])/g)].length,52);
    for(const [es,en] of pairs){
      const content=await open(en);
      assert.ok(content.includes(`href="${origin+es}"`),es);
      assert.ok(content.includes(`rel="canonical" href="${origin+en}"`),en);
      assert.ok(!/Sun AI|\.tpo\.lu/i.test(content),en);
      const source=es.startsWith(spanishHome)?await open(es):tourism.spanishTravelPage('<head></head><h1>Artículo</h1>',es);
      assert.ok(source.includes(`hreflang="en" href="${origin+en}"`),es);
    }
    const draft=tourism.all().find(post=>post.status==='draft');
    assert.equal((await fetch(host+englishHome+'/'+draft.id)).status,404);
  }finally{await new Promise(resolve=>server.close(resolve));}
});
test('admin protection, CSRF, publishing guard and public sitemap',async()=>{const app=express();app.use(express.urlencoded({extended:false}));app.use(tourism.router({requireAdmin:(req,res,next)=>{if(req.get('X-Admin')!=='yes')return res.status(401).end();req.pbAdminSession={csrf:'token'};next();},requireAdminCsrf:(req,res,next)=>req.body.csrf==='token'?next():res.status(403).end()}));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const root='http://127.0.0.1:'+server.address().port;try{const post=tourism.all().find(p=>p.status==='draft'),url=root+'/pb-control/turismo/'+post.id;assert.equal((await fetch(root+'/pb-control/turismo')).status,401);assert.equal((await fetch(root+'/turistiando/'+post.id)).status,404);const send=(data)=>fetch(url,{method:'POST',headers:{'X-Admin':'yes','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(data),redirect:'manual'});const data={title:'Ejemplo revisado',body:'Observación de prueba.',language:'en',status:'published',originalDate:'2026-01-01',image:''};assert.equal((await send(data)).status,403);assert.equal((await send({...data,csrf:'token'})).status,400);assert.equal((await send({...data,language:'es',csrf:'token'})).status,302);assert.equal((await fetch(root+'/turistiando/'+post.id)).status,200);assert.ok(tourism.sitemap().includes('/turistiando/'+post.id));}finally{await new Promise(r=>server.close(r));fs.rmSync(process.env.PB_TOURISM_DATA_DIR,{recursive:true,force:true});}});
