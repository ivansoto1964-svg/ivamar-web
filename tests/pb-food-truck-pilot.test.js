'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, writeFileSync, readFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const express = require('express');
const cookieParser = require('cookie-parser');
const Stripe = require('stripe');
const sharp = require('sharp');
const QRCode = require('qrcode');
const mount = require('../src/services/pb-food-trucks');

test('food signup starts with a draft and applies it only after email confirmation', async t => {
  const folder = mkdtempSync(join(tmpdir(),'pb-food-signup-'));
  const file = join(folder,'trucks.json');
  const app = express();
  app.use(cookieParser(),express.urlencoded({extended:false}));
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>{server.close();rmSync(folder,{recursive:true,force:true});});
  const origin = 'http://127.0.0.1:'+server.address().port;
  const panel = origin+'/crea-tu-menu/panel';
  const access = origin+'/crea-tu-menu/acceso';
  const sent = [];
  const fields = {createProfile:'1',name:'Fogón de prueba',city:'Ponce',state:'Puerto Rico',whatsapp:'7875550123',email:'fogon@example.com'};
  mount(app,{file,origin,openDraftRegistration:true,billing:{},rawBody:express.raw({type:'application/json'}),
    limiter:(_req,_res,next)=>next(),sendLink:async (_email,link)=>sent.push(link)});
  const post = (url,body) => fetch(url,{method:'POST',headers:{Origin:origin},body:new URLSearchParams(body),redirect:'manual'});
  const record = () => Object.values(JSON.parse(readFileSync(file,'utf8')))[0];
  const start = await fetch(panel+'/empezar');
  assert.equal(start.status,200);
  assert.match(await start.text(),/Nombre del negocio[\s\S]*Correo electrónico[\s\S]*Guardar borrador y enviarme el enlace/);
  const invalid = await post(access,{...fields,whatsapp:''});
  assert.equal(invalid.status,400);
  assert.match(await invalid.text(),/value="Fogón de prueba"/);
  assert.equal(sent.length,0);
  assert.match(await (await post(access,fields)).text(),/Revisa tu correo/);
  assert.equal(record().name,undefined);
  assert.equal(record().foodIntake.name,fields.name);
  const login = await post(sent[0],{});
  assert.equal(login.headers.get('location'),'/crea-tu-menu/panel');
  const Cookie = login.headers.get('set-cookie').split(';')[0];
  assert.match(await (await fetch(panel,{headers:{Cookie}})).text(),/value="Fogón de prueba"/);
  assert.equal(record().foodIntake,undefined);
  const existing = record();
  writeFileSync(file,JSON.stringify({[existing.id]:{...existing,loginRequestedAt:0}}));
  await post(access,{...fields,name:'Otro nombre'});
  await post(sent[1],{});
  assert.equal(record().name,fields.name);
});

test('pilot gates signup and handles signed payment, renewal and risk events', async t => {
  const folder = mkdtempSync(join(tmpdir(),'pb-food-pilot-'));
  const file = join(folder,'trucks.json');
  const ownerEmail = 'owner@example.com';
  const signingSecret = 'fixture-webhook-secret';
  const record = {id:'truck',name:'Fogón Piloto',email:ownerEmail,city:'Ponce',state:'Puerto Rico',items:[],checkout:'cs_fixture'};
  writeFileSync(file,JSON.stringify({truck:record}));
  const subscription = {id:'sub_fixture',customer:'cus_fixture',status:'trialing',items:{data:[{price:'price_monthly'}]}};
  const stripe = {
    webhooks:Stripe.webhooks,
    subscriptions:{retrieve:async id => {
      assert.equal(id,subscription.id);
      return subscription;
    }},
    charges:{retrieve:async id => ({id,customer:subscription.customer})}
  };
  const app = express(), webhookRouter = express.Router();
  app.use(webhookRouter);
  app.use(cookieParser(),express.json(),express.urlencoded({extended:false}));
  const server = app.listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  t.after(()=>{server.close();rmSync(folder,{recursive:true,force:true});});
  const origin = 'http://127.0.0.1:'+server.address().port;
  const emailed = [];
  const pages = mount(app,{file,origin,inviteEmail:ownerEmail,stripe,webhookRouter,
    limiter:(_req,_res,next)=>next(),rawBody:express.raw({type:'application/json'}),
    billing:{setup:'price_setup',monthly:'price_monthly',webhook:signingSecret,live:true,account:'acct_fixture'},
    sendLink:async (email,link)=>emailed.push({email,link})
  });
  async function send(type,object,{live=true,valid=true}={}) {
    const payload=JSON.stringify({id:'evt_'+type,type,livemode:live,data:{object}});
    const signature=Stripe.webhooks.generateTestHeaderString({payload,secret:valid?signingSecret:'other'});
    return (await fetch(origin+'/crea-tu-menu/stripe-webhook',{method:'POST',headers:{
      'content-type':'application/json','stripe-signature':signature
    },body:payload})).status;
  }
  for (const email of ['other@example.com', ownerEmail]){
    const res=await fetch(origin+'/crea-tu-menu/acceso',{method:'POST',headers:{Origin:origin},body:new URLSearchParams({email})});
    assert.equal(res.status,200);
  }
  assert.deepEqual(emailed.map(item=>item.email),[ownerEmail]);

  const status = async (suffix='') => (await fetch(origin+'/donde-comer/truck'+suffix)).status;
  const checkout = {id:record.checkout,customer:subscription.customer,subscription:subscription.id,payment_status:'paid'};
  assert.equal(await send('checkout.session.completed',checkout,{valid:false}),400);
  assert.equal(await send('checkout.session.completed',checkout,{live:false}),400);
  assert.equal(await send('checkout.session.completed',{...checkout,id:'cs_unknown'}),200);
  assert.equal(await send('checkout.session.completed',{...checkout,payment_status:'unpaid'}),200);
  assert.equal(await status(),404);
  assert.equal(await send('checkout.session.async_payment_succeeded',checkout),200);
  assert.equal(await status(),200);
  assert.equal(await status('/qr'),200);
  assert.deepEqual(pages.publicForTown('ponce').map(item=>item.href),['/donde-comer/truck']);
  assert.deepEqual(pages.publicForTown('hatillo'),[]);
  const login = await fetch(emailed[0].link,{method:'POST',headers:{Origin:origin},redirect:'manual'});
  const Cookie = login.headers.get('set-cookie').split(';')[0];
  const manage = origin+'/crea-tu-menu/panel/resenas';
  const form = await (await fetch(manage,{headers:{Cookie}})).text();
  const csrf = form.match(/name="csrf" value="([^"]+)"/)[1];
  const editor=origin+'/crea-tu-menu/panel';
  const ownerPost=(suffix,fields)=>fetch(editor+suffix,{method:'POST',headers:{Cookie,Origin:origin},body:new URLSearchParams({csrf,...fields}),redirect:'manual'});
  assert.equal((await ownerPost('',{name:record.name,city:record.city,state:record.state,whatsapp:'7875550123',description:'Comida criolla',instagram:'https://www.instagram.com/fogonpb/'})).status,303);
  const photo=await sharp({create:{width:24,height:24,channels:4,background:{r:10,g:20,b:30,alpha:0.5}}}).png().toBuffer();
  assert.equal((await ownerPost('/logo',{photo:photo.toString('base64')})).status,303);
  assert.equal(await status('/logo'),200);
  const ownerPage=await (await fetch(editor,{headers:{Cookie}})).text();
  assert.match(ownerPage,/Copiar enlace[\s\S]+Descargar QR/);
  const qr=await fetch(origin+'/donde-comer/truck/qr');
  assert.deepEqual(Buffer.from(await qr.arrayBuffer()),await QRCode.toBuffer(origin+'/donde-comer/truck',{width:640}));
  assert.match(await (await fetch(origin+'/donde-comer/truck')).text(),/Logo de Fogón Piloto[\s\S]+Comida criolla[\s\S]+instagram.com\/fogonpb/);

  assert.equal((await ownerPost('/plato/nuevo',{name:'Mofongo',price:'12',category:'Platos',available:'on'})).status,303);
  const menuUrl=origin+'/donde-comer/truck';
  assert.match(await (await fetch(menuUrl)).text(),/Mofongo[\s\S]+Pedir para recoger por WhatsApp/);
  assert.equal((await ownerPost('/pedidos',{mode:'pausar'})).status,303);
  const closed = await (await fetch(menuUrl)).text();
  assert.match(closed,/Cocina cerrada[\s\S]+Mofongo/);
  assert.doesNotMatch(closed,/id="cart-send"/);
  await ownerPost('/pedidos',{mode:'abrir'});
  assert.equal((await ownerPost('',{name:record.name,city:'Tampa',state:'FL',whatsapp:'8135550123'})).status,303);
  assert.deepEqual(pages.publicForTown('ponce'),[]);
  assert.deepEqual(pages.publicForUSA().map(({state,city,href})=>({state,city,href})),[{state:'Florida',city:'Tampa',href:'/donde-comer/truck'}]);
  const invitation = await fetch(manage,{method:'POST',headers:{Cookie,Origin:origin},body:new URLSearchParams({csrf})});
  const link = (await invitation.text()).match(/value="([^"]+\/resenas-pb\/[a-f0-9]+)"/)[1];
  assert.match(await (await fetch(link)).text(),/5 cucharitas de 5/);
  const sendReview = () => fetch(link,{method:'POST',headers:{Origin:origin},body:new URLSearchParams({rating:4,comment:'Muy bueno <3'})});
  assert.deepEqual((await Promise.all([sendReview(),sendReview()])).map(result=>result.status).sort(),[200,410]);
  const menuWithReview = await (await fetch(origin+'/donde-comer/truck')).text();
  assert.match(menuWithReview,/🥄🥄🥄🥄/);
  assert.match(menuWithReview,/Muy bueno &lt;3/);
  assert.equal((await fetch(origin+'/servicios-pb/truck')).status,404);

  const directory = await fetch(origin+'/donde-comer?region=pr',{redirect:'manual'});
  assert.equal(directory.status,302);
  assert.equal(directory.headers.get('location'),'/crea-tu-menu#tipos');


  const invoice = {customer:subscription.customer,parent:{subscription_details:{subscription:subscription.id}}};
  subscription.status='past_due';
  assert.equal(await send('invoice.payment_failed',invoice),200);
  assert.equal(await status(),404);
  subscription.status='active';
  assert.equal(await send('invoice.paid',invoice),200);
  assert.equal(await status(),200);
  subscription.cancel_at_period_end=true;
  subscription.cancel_at=Date.parse('2027-01-01T03:00:00Z')/1000;
  assert.equal(await send('customer.subscription.updated',subscription),200);
  assert.match(await (await fetch(editor,{headers:{Cookie}})).text(),/Cancelación programada. Tu suscripción termina el 31 de diciembre de 2026/);
  assert.equal(await status(),200);
  assert.equal(await send('charge.dispute.created',{charge:'ch_fixture'}),200);
  assert.equal(JSON.parse(readFileSync(file,'utf8')).truck.billingAlert.charge,'ch_fixture');
  subscription.status='canceled';
  assert.equal(await send('customer.subscription.deleted',subscription),200);
  assert.equal(await status(),404);
  assert.match(await (await fetch(editor,{headers:{Cookie}})).text(),/Tu suscripción terminó. Conservamos tu borrador/);
});
