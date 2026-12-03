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
test('admin protection, CSRF, publishing guard and public sitemap',async()=>{const app=express();app.use(express.urlencoded({extended:false}));app.use(tourism.router({requireAdmin:(req,res,next)=>{if(req.get('X-Admin')!=='yes')return res.status(401).end();req.pbAdminSession={csrf:'token'};next();},requireAdminCsrf:(req,res,next)=>req.body.csrf==='token'?next():res.status(403).end()}));const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));const root='http://127.0.0.1:'+server.address().port;try{const post=tourism.all().find(p=>p.status==='draft'),url=root+'/pb-control/turismo/'+post.id;assert.equal((await fetch(root+'/pb-control/turismo')).status,401);assert.equal((await fetch(root+'/turistiando/'+post.id)).status,404);const send=(data)=>fetch(url,{method:'POST',headers:{'X-Admin':'yes','Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(data),redirect:'manual'});const data={title:'Ejemplo revisado',body:'Observación de prueba.',language:'en',status:'published',originalDate:'2026-01-01',image:''};assert.equal((await send(data)).status,403);assert.equal((await send({...data,csrf:'token'})).status,400);assert.equal((await send({...data,language:'es',csrf:'token'})).status,302);assert.equal((await fetch(root+'/turistiando/'+post.id)).status,200);assert.ok(tourism.sitemap().includes('/turistiando/'+post.id));}finally{await new Promise(r=>server.close(r));fs.rmSync(process.env.PB_TOURISM_DATA_DIR,{recursive:true,force:true});}});
