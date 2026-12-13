const test = require('node:test');
const assert = require('node:assert/strict');
const {once} = require('node:events');
const {createApp} = require('../src/app');
const {openDatabase,initialize} = require('../src/db');
const seed = require('../src/affiliate-seed.json');

function actor(origin,extra={}) {
  const jar = new Map();
  async function request(path,body) {
    const headers={...extra};
    if (jar.size) headers.cookie=[...jar].map(([k,v])=>k+'='+v).join('; ');
    if (body) {
      headers['content-type']='application/x-www-form-urlencoded';
      body=new URLSearchParams(body);
    }
    const r=await fetch(origin+path,{headers,body,method:body?'POST':'GET',redirect:'manual'});
    for (const c of r.headers.getSetCookie()) {
      const [name,value]=c.split(';')[0].split('=');
      if (value) jar.set(name,value);
      else jar.delete(name);
    }
    const bytes=Buffer.from(await r.arrayBuffer());
    return {status:r.status,location:r.headers.get('location'),text:bytes.toString(),bytes,headers:r.headers};
  }
  return {get:request,post:(path,body,csrf=true)=>request(path,csrf?{...body,_csrf:jar.get('savvo_csrf')} : body)};
}

test('bilingual catalog, merchant approval, deal moderation, QR claims and single-use redemption',async t=>{
  const db=await openDatabase({directory:':memory:'});
  await initialize(db);
  const server=createApp({db,origin:'http://localhost:4100',canBootstrap:req=>req.get('x-test-admin')==='allowed'}).listen(0,'127.0.0.1');
  await once(server,'listening');
  t.after(async()=>{server.close();await once(server,'close');await db.close();});
  const origin='http://127.0.0.1:'+server.address().port;
  const buyer=actor(origin);
  const merchant=actor(origin);
  const otherMerchant=actor(origin);
  const admin=actor(origin,{'x-test-admin':'allowed'});
  const adminEmail='admin@example.test',pass='long fixture password 2026';

  assert.match((await buyer.get('/')).text,/Ahorra a tu manera/);
  assert.match((await buyer.get('/?lang=en')).text,/Save your way/);
  assert.equal((await buyer.get('/healthz')).status,200);
  assert.match((await buyer.get('/collections/style?lang=en')).text,/Puerto Rico caps/);
  for(const row of seed) {
    const r=await buyer.get('/out/'+(row.id==='storefront'?row.id:'c/'+row.id));
    assert.equal(r.status,302);
    assert.equal(r.location,row.url);
  }
  const headCheck=await fetch(origin+'/out/c/home',{method:'HEAD',redirect:'manual'});
  assert.equal(headCheck.status,302);
  assert.equal(Number((await db.query("SELECT clicks FROM collections WHERE id='home'")).rows[0].clicks),1);
  assert.equal((await buyer.get('/admin/setup')).status,403);
  const adminBefore=await admin.get('/admin/setup?lang=en');
  assert.match(adminBefore.text,/Set up administration/);
  assert.equal((await admin.post('/admin/setup',{email:adminEmail,password:pass},false)).status,403);
  assert.equal((await admin.post('/admin/setup',{email:adminEmail,password:pass})).location,'/admin');
  assert.equal((await admin.get('/admin/setup')).status,404);
  assert.match((await admin.get('/admin?lang=en')).text,/Pending businesses/);

  const profile={email:'shop@example.test',password:pass,name:'Taller Camuy',city:'Camuy',region:'PR',
    description_es:'Arreglos y más',description_en:'Repairs and more'};
  await merchant.get('/register');
  assert.equal((await merchant.post('/register',profile)).location,'/merchant');
  await otherMerchant.get('/register');
  assert.equal((await otherMerchant.post('/register',{...profile,email:'other@example.test',name:'Otro comercio'})).status,303);
  assert.equal((await merchant.get('/admin')).status,403);
  const {rows:[shop]}=await db.query('SELECT account_id,slug FROM merchants WHERE name=$1',[profile.name]);
  assert.equal((await buyer.get('/shops/'+shop.slug)).status,404);
  assert.equal((await admin.post('/admin/shop-status/'+shop.account_id,{status:'approved'})).location,'/admin#shops');
  assert.match((await buyer.get('/shops/'+shop.slug+'?lang=en')).text,/Repairs and more/);
  assert.doesNotMatch((await buyer.get('/shops/'+shop.slug)).text,/shop@example.test/);

  const offer={title_es:'15% en reparaciones',title_en:'15% off repairs',description_es:'Válido en Camuy',description_en:'Valid in Camuy',
    discount:'15%',kind:'coupon',category:'tools',starts_at:'2022-01-02T03:00',ends_at:'2035-01-03T23:00',claim_limit:'2'};
  assert.equal((await merchant.post('/merchant/offers/new',offer)).location,'/merchant');
  const {rows:[{id:dealId}]}=await db.query('SELECT id FROM offers');
  assert.equal((await buyer.get('/offers/'+dealId)).status,404);
  assert.equal((await otherMerchant.post('/merchant/offers/'+dealId,offer)).status,404);
  assert.equal((await admin.post('/admin/offer-status/'+dealId,{status:'published'})).status,303);
  assert.match((await buyer.get('/offers?q=REPARACIONES&region=PR')).text,/15% en reparaciones/);
  const api=JSON.parse((await buyer.get('/api/v1/offers?q=Camuy&lang=en')).text);
  assert.equal(api.offers[0].title,offer.title_en);
  assert.equal((await buyer.get('/api/v1/offers?region=FL')).text.includes(dealId),false);
  assert.match((await buyer.get('/offers/'+dealId+'?lang=en')).text,/Claim coupon/);
  const second=actor(origin); const third=actor(origin);
  await Promise.all([second.get('/offers/'+dealId),third.get('/offers/'+dealId)]);
  const first=await buyer.post('/offers/'+dealId+'/claim?lang=en',{});
  const [again,other,beyond]=await Promise.all([
    buyer.post('/offers/'+dealId+'/claim?lang=en',{}),
    second.post('/offers/'+dealId+'/claim',{}),third.post('/offers/'+dealId+'/claim',{})
  ]);
  assert.equal(first.status,303);
  assert.equal(again.location,first.location);
  assert.deepEqual([other.status,beyond.status].sort(),[303,409]);
  assert.equal(Number((await db.query('SELECT count(*) AS n FROM claims')).rows[0].n),2);
  assert.match((await buyer.get(first.location)).text,/Your coupon/);
  const code=first.location.split('/').at(-1).split('?')[0];
  const qr=await buyer.get('/coupon/'+code+'/qr.png');
  assert.equal(qr.headers.get('content-type'),'image/png');
  assert.equal(qr.bytes.slice(1,4).toString(),'PNG');
  assert.equal((await merchant.post('/merchant/offers/'+dealId,offer)).status,404);
  assert.equal((await otherMerchant.post('/redeem',{code})).status,409);
  assert.equal((await buyer.get('/redeem?code='+code)).location,'/login?next=%2Fredeem%3Fcode%3D'+code);
  assert.equal((await admin.post('/admin/offer-status/'+dealId,{status:'closed'})).status,303);
  assert.equal((await buyer.get('/offers/'+dealId)).status,404);
  assert.match((await merchant.get('/redeem?code='+code)).text,/Confirmar canje/);
  const redeemed=await Promise.all([merchant.post('/redeem',{code}),merchant.post('/redeem',{code})]);
  assert.deepEqual(redeemed.map(r=>r.status).sort(),[200,409]);
  assert.equal((await buyer.get('/coupon/'+code)).status,410);

  const item={collection_id:'home',title_es:'Canasta',title_en:'Basket',description_es:'Para organizar',description_en:'For storage',
    url:'https://www.amazon.com/shop/planetaboricua?tag=boriaguzao-20',provider:'amazon',image:'/images/home.webp',affiliate:'yes',active:'yes'};
  assert.equal((await admin.post('/admin/products/new',{...item,url:'javascript:alert(1)'})).status,400);
  assert.equal((await admin.post('/admin/products/new',item)).status,303);
  assert.match((await buyer.get('/collections/home?lang=en')).text,/Basket/);
  await admin.post('/logout',{});
  assert.equal((await admin.get('/admin')).location,'/login?next=%2Fadmin');
  assert.equal((await admin.post('/login?next=https://elsewhere.test',{email:adminEmail,password:pass})).location,'/admin');
});

test('export and import preserve adjusted catalog and never replace a populated target',async t=>{
  const {snapshot,restore}=require('../src/transfer');
  const source=await openDatabase({directory:':memory:'});
  const target=await openDatabase({directory:':memory:'});
  t.after(async()=>{await source.close();await target.close();});
  await initialize(source);
  await initialize(target);
  await source.query("UPDATE collections SET title_en='Custom heading',clicks=3 WHERE id='home'");
  const raw=await snapshot(source);
  await restore(target,JSON.parse(JSON.stringify(raw)));
  assert.deepEqual(await snapshot(target),raw);
  await assert.rejects(restore(target,raw),/unused seed catalog/);
});
