'use strict';

const { test } = require('node:test');
const assert = require('node:assert/strict');
const { mkdtempSync, readFileSync, writeFileSync, rmSync } = require('node:fs');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const express = require('express');
const Stripe = require('stripe');
const QRCode = require('qrcode');
const sharp = require('sharp');
const mount = require('../src/services/pb-food-trucks');

for (const promo of [false,true]) test(`business owner previews, pays, publishes and downloads QR (${promo ? 'free setup' : 'regular setup'})`, async t => {
  const folder = mkdtempSync(join(tmpdir(),'pb-service-'));
  const file = join(folder,'accounts.json');
  const app = express(), webhookRouter = express.Router();
  app.use(webhookRouter);
  app.use(require('cookie-parser')(),express.urlencoded({extended:false}));
  const server = app.listen(0,'127.0.0.1');
  t.after(()=>{server.close();rmSync(folder,{recursive:true,force:true});});
  await new Promise(resolve=>server.once('listening',resolve));
  const origin = 'http://127.0.0.1:'+server.address().port;
  const sent = [];
  const session = {id:'cs_servicios',status:'open',url:'https://checkout.stripe.com/c/pay/test'};
  const subscription = {id:'sub_servicios',customer:'cus_servicios',status:'trialing',trial_end:Math.floor(Date.now()/1000)+2592000,items:{data:[{price:'monthly'}]}};
  let checkoutRequest, portalRequest;
  const stripe = {
    webhooks:Stripe.webhooks,
    accounts:{retrieve:async()=>({id:'acct_test',charges_enabled:true})},
    prices:{retrieve:async id=>({active:true,currency:'usd',livemode:false,unit_amount:id==='setup'?4900:999,type:id==='setup'?'one_time':'recurring',recurring:{interval:'month',interval_count:1}})},
    checkout:{sessions:{create:async(data,options)=>{checkoutRequest={data,options};return session;},retrieve:async()=>session}},
    subscriptions:{retrieve:async()=>subscription},
    billingPortal:{sessions:{create:async data=>{portalRequest=data;return {url:'https://billing.stripe.com/test'};}}}
  };
  let clock = Date.parse('2027-01-01T03:59:59Z');
  const pages = mount(app,{file,origin,openDraftRegistration:true,serviceCheckoutEnabled:true,stripe,webhookRouter,
    ...(promo ? {promoThrough:'2026-12-31',sellerDisplayName:'Iván Soto',now:()=>clock} : {}),
    rawBody:express.raw({type:'application/json'}),limiter:(_req,_res,next)=>next(),
    billing:{setup:promo ? undefined : 'setup',monthly:'monthly',webhook:'fixture',live:false,account:'acct_test'},
    sendLink:async(email,url)=>sent.push({email,url}),
    requireAdmin:(req,res,next)=>{
      if (req.get('x-admin-test')!=='yes') return res.sendStatus(401);
      req.pbAdminSession={csrf:'admin-fixture'};
      return next();
    },
    requireAdminCsrf:(req,res,next)=>req.body.csrf==='admin-fixture'?next():res.sendStatus(403)
  });
  const editor='/crea-tu-menu/servicios';
  const access='/crea-tu-menu/acceso?tipo=servicios';
  const post=(url,data,headers={})=>fetch(new URL(url,origin),{method:'POST',headers:{Origin:origin,...headers},body:new URLSearchParams(data),redirect:'manual'});
  const get=(url,headers={})=>fetch(new URL(url,origin),{headers,redirect:'manual'});
  const record=email=>Object.values(JSON.parse(readFileSync(file))).find(account=>account.email===email);
  async function signIn(message, destination = editor){
    const response=await post(message.url,{});
    assert.equal(response.status,303);
    assert.equal(response.headers.get('location'),destination+'?estado=acceso');
    const Cookie=response.headers.get('set-cookie').split(';')[0];
    const html=await (await get(destination,{Cookie})).text();
    return {Cookie,html,csrf:html.match(/name="csrf" value="([^"]+)"/)[1]};
  }
  async function webhook(type,object,valid=true){
    const payload=JSON.stringify({id:'evt_'+type,type,livemode:false,data:{object}});
    const signature=Stripe.webhooks.generateTestHeaderString({payload,secret:valid?'fixture':'bad'});
    return fetch(origin+'/crea-tu-menu/stripe-webhook',{method:'POST',headers:{'content-type':'application/json','stripe-signature':signature},body:payload});
  }

  const business={name:'Taller de prueba',category:'professional',area:'Hatillo',work:'Pintura y sellado',description:'Trabajamos en el norte de Puerto Rico.',contactType:'phone',whatsapp:'7875550123'};
  const preview=await post(editor+'/empezar',business);
  assert.equal(preview.status,200);
  assert.match(await preview.text(),/Taller de prueba[\s\S]+Guardar y enviarme el enlace/);
  assert.equal(sent.length,0);
  assert.equal((await post(editor+'/empezar',{...business,contactType:'booking',whatsapp:'javascript:alert(1)'})).status,400);
  assert.match(await (await get(editor+'/empezar')).text(),/name="createProfile" value="1"[\s\S]*Guardar borrador y enviarme el enlace/);
  const registration = {...business,area:'',town:'hatillo',email:'negocio@example.com',createProfile:'1'};
  const noLocation = await post(access,{...registration,town:''});
  assert.equal(noLocation.status,400);
  assert.match(await noLocation.text(),/Revisa la ubicación[\s\S]*Taller de prueba/);
  assert.equal(sent.length,0);
  assert.equal((await post(access,registration)).status,200);
  const first=sent[0];
  const records=JSON.parse(readFileSync(file));
  records[record(first.email).id].loginUntil=0;
  records[record(first.email).id].loginRequestedAt=0;
  writeFileSync(file,JSON.stringify(records));
  const expired=await post(first.url,{});
  assert.equal(expired.status,400);
  assert.match(await expired.text(),/href="\/crea-tu-menu\/acceso\?tipo=servicios"/);
  await post(access,{email:first.email});
  const owner=await signIn(sent[1]);
  assert.match(owner.html,/Taller de prueba/);
  assert.equal(record(first.email).service.area,'Hatillo');
  assert.match(owner.html,/<option value="professional" selected>Servicios profesionales<\/option>/);
  assert.match(owner.html,promo ? /Activación gratis hasta el 31 de diciembre de 2026[\s\S]+Ir al pago de \$9\.99/ : /\$49 al publicar[\s\S]+Ir al pago de \$49/);
  assert.match(owner.html,/Galería de trabajos[\s\S]+form="business-draft">Guardar borrador<\/button>\s*<a class="action" href="\/crea-tu-menu\/servicios\/vista-previa">Mira cómo se ve tu espacio<\/a>[\s\S]+Ir al pago/);
  assert.equal((await post(editor+'/publicar',{csrf:owner.csrf},{Cookie:owner.Cookie})).status,409);

  assert.match(owner.html,/Logo de tu negocio[\s\S]+Galería de trabajos/);
  const media = await sharp({create:{width:24,height:24,channels:4,background:{r:25,g:50,b:75,alpha:0.5}}}).png().toBuffer();
  const ownerHeaders = {Cookie:owner.Cookie};
  const sentBeforeSave = sent.length;
  const saved = await post(editor,{...registration,csrf:owner.csrf},ownerHeaders);
  assert.equal(saved.status,303);
  assert.equal(saved.headers.get('location'),editor+'?estado=guardado#publicacion');
  assert.match(await (await get(saved.headers.get('location'),ownerHeaders)).text(),/Borrador guardado[\s\S]+Guardar borrador[\s\S]+Ir al pago/);
  assert.equal(sent.length,sentBeforeSave);
  const upload = (kind, caption = '') => post(editor+'/foto',{kind,caption,photo:media.toString('base64'),csrf:owner.csrf},ownerHeaders);
  assert.equal((await post(editor+'/foto',{kind:'logo',photo:'invalid',csrf:owner.csrf},ownerHeaders)).status,400);
  assert.equal((await upload('legacy')).status,303);
  const existing = record(first.email).service.gallery[0].id;
  const withLegacyPhoto = JSON.parse(readFileSync(file));
  const legacyProfile = withLegacyPhoto[record(first.email).id].service;
  delete legacyProfile.gallery;
  legacyProfile.photo = existing;
  writeFileSync(file,JSON.stringify(withLegacyPhoto));
  assert.equal((await get(editor+'/trabajos/'+existing,ownerHeaders)).status,200);
  assert.equal((await upload('logo')).status,303);
  assert.equal((await upload('work','Techo sellado en Hatillo')).status,303);
  const logo = await get(editor+'/logo',ownerHeaders);
  assert.equal(logo.status,200);
  assert.equal((await sharp(Buffer.from(await logo.arrayBuffer())).metadata()).hasAlpha,true);
  assert.equal((await get(editor+'/logo')).status,303);
  const galleryIds = record(first.email).service.gallery.map(work=>work.id);
  assert.equal(galleryIds.length,2);
  assert.equal(galleryIds[0],existing);
  const ownerPreview=await (await get(editor+'/vista-previa',ownerHeaders)).text();
  assert.match(ownerPreview,/Logo de Taller de prueba[\s\S]+Sobre el negocio[\s\S]+Trabajos realizados[\s\S]+Techo sellado en Hatillo/);
  assert.match(ownerPreview,/Volver al editor/);
  assert.doesNotMatch(ownerPreview,/Ir al pago/);

  const checkout=await post(editor+'/activar',{csrf:owner.csrf},{Cookie:owner.Cookie});
  assert.equal(checkout.headers.get('location'),session.url);
  assert.deepEqual(checkoutRequest.data.line_items,promo ? [{price:'monthly',quantity:1}] : [{price:'setup',quantity:1},{price:'monthly',quantity:1}]);
  assert.equal(checkoutRequest.data.subscription_data.trial_period_days,promo ? undefined : 30);
  assert.match(checkoutRequest.options.idempotencyKey,/^pb-service-/);
  if (promo) {
    assert.match(pages.publicCheckoutTerms(),/Activación gratis hasta el 31 de diciembre de 2026[\s\S]*\$9\.99 por el primer mes/);
    assert.match(pages.publicCheckoutTerms('en'),/Free setup through December 31, 2026/);
    assert.match(owner.html,/Vendedor: Iván Soto/);
    assert.deepEqual(checkoutRequest.data.branding_settings,{display_name:'Iván Soto'});
    assert.match(checkoutRequest.data.custom_text.submit.message,/Vendedor: Iván Soto/);
  } else assert.equal(checkoutRequest.data.branding_settings,undefined);
  const url='/servicios-pb/'+record(first.email).id;
  assert.deepEqual(pages.publicForTown('hatillo'),[]);
  const payment={id:session.id,subscription:subscription.id,customer:subscription.customer,payment_status:'paid'};
  assert.equal((await webhook('checkout.session.completed',payment,false)).status,400);
  await webhook('checkout.session.completed',{...payment,payment_status:'unpaid'});
  assert.equal((await get(url)).status,404);
  assert.match(await (await get(editor+'?estado=cancelada',{Cookie:owner.Cookie})).text(),/Tu borrador sigue guardado/);
  await webhook('checkout.session.completed',payment);
  await webhook('checkout.session.completed',payment);
  assert.match(await (await get(url)).text(),/href="tel:\+17875550123"/);
  assert.equal((await get(url+'/logo')).status,200);
  assert.equal((await get(url+'/foto')).status,200);
  assert.equal((await get(url+'/trabajos/'+galleryIds[1])).status,200);
  assert.equal((await post(editor+'/foto/retirar',{kind:'work',id:galleryIds[1],csrf:owner.csrf},ownerHeaders)).status,303);
  assert.equal((await get(editor+'/trabajos/'+galleryIds[1],ownerHeaders)).status,404);
  assert.equal((await get(url+'/trabajos/'+galleryIds[1])).status,200);
  assert.equal(record(first.email).active,undefined);
  const qr=await get(url+'/qr');
  assert.equal(qr.headers.get('content-type'),'image/png');
  assert.deepEqual(Buffer.from(await qr.arrayBuffer()),await QRCode.toBuffer(origin+url,{width:640}));
  assert.match(await (await get(editor+'?estado=confirmando',{Cookie:owner.Cookie})).text(),/Tu página está publicada[\s\S]+Copiar enlace[\s\S]+Descargar QR/);
  assert.equal((await post(editor,{...business,work:'Pintura y jardinería',instagram:'https://www.instagram.com/tallerpb/',csrf:owner.csrf},{Cookie:owner.Cookie})).status,303);
  assert.match(await (await get(url)).text(),/Pintura y sellado/);
  await post(editor+'/publicar',{csrf:owner.csrf},{Cookie:owner.Cookie});
  assert.match(await (await get(url)).text(),/Pintura y jardinería[\s\S]+instagram.com\/tallerpb/);
  assert.equal((await get(url+'/trabajos/'+galleryIds[1])).status,404);
  assert.equal((await get(url+'/trabajos/'+galleryIds[0])).status,200);
  assert.equal((await post(editor+'/facturacion',{csrf:owner.csrf},{Cookie:owner.Cookie})).headers.get('location'),'https://billing.stripe.com/test');
  assert.equal(portalRequest.flow_data,undefined);
  assert.match(await (await get(editor,ownerHeaders)).text(),/Cancelar suscripción/);
  assert.equal((await post(editor+'/facturacion',{action:'cancel'},ownerHeaders)).status,403);
  assert.equal((await post(editor+'/facturacion',{csrf:owner.csrf,action:'cancel',subscription:'sub_other'},ownerHeaders)).headers.get('location'),'https://billing.stripe.com/test');
  assert.equal(portalRequest.customer,subscription.customer);
  assert.deepEqual(portalRequest.flow_data,{type:'subscription_cancel',subscription_cancel:{subscription:subscription.id}});
  assert.equal(portalRequest.return_url,origin+editor+'#publicacion');
  subscription.cancel_at_period_end=true;
  subscription.items.data[0].current_period_end=Date.parse('2027-01-01T03:00:00Z')/1000;
  assert.equal((await webhook('customer.subscription.updated',subscription)).status,200);
  const pending = await (await get(editor,ownerHeaders)).text();
  assert.match(pending,/Cancelación programada. Tu suscripción termina el 31 de diciembre de 2026/);
  assert.doesNotMatch(pending,/Cancelar suscripción|Primer cobro mensual previsto/);
  assert.equal((await get(url)).status,200);
  subscription.cancel_at_period_end=false;
  assert.equal((await webhook('customer.subscription.updated',subscription)).status,200);
  assert.match(await (await get(editor,ownerHeaders)).text(),/Cancelar suscripción/);
  subscription.status='past_due';
  assert.deepEqual(pages.publicForTown('hatillo').map(({category,href})=>({category,href})),[{category:'professional',href:url}]);
  await webhook('invoice.payment_failed',{customer:subscription.customer,subscription:subscription.id});
  assert.deepEqual(pages.publicForTown('hatillo'),[]);
  assert.equal((await get(url+'/qr')).status,404);
  subscription.status='active';
  await webhook('invoice.paid',{customer:subscription.customer,subscription:subscription.id});
  assert.equal((await get(url+'/qr')).status,200);
  subscription.status='canceled';
  assert.equal((await webhook('customer.subscription.deleted',subscription)).status,200);
  assert.equal((await get(url)).status,404);
  assert.match(await (await get(editor,ownerHeaders)).text(),/Tu suscripción terminó. Conservamos tu borrador/);
  assert.equal(record(first.email).service.name,'Taller de prueba');
  subscription.status='active';
  assert.equal((await webhook('customer.subscription.updated',subscription)).status,200);
  assert.equal((await get(url)).status,404);

  const courtesyEmail='cortesia@example.com';
  await post(access,{...business,name:'Perfil de cortesía',email:courtesyEmail});
  const courtesy=await signIn(sent.at(-1));
  const grant={csrf:'admin-fixture',email:courtesyEmail,action:'grant'};
  assert.equal((await post('/pb-control/servicios',grant)).status,401);
  assert.equal((await post('/pb-control/servicios',{...grant,csrf:'wrong'},{'X-Admin-Test':'yes'})).status,403);
  assert.match(await (await post('/pb-control/servicios',grant,{'X-Admin-Test':'yes'})).text(),/Cortesía concedida/);
  const courtesyUrl='/servicios-pb/'+record(courtesyEmail).id;
  assert.equal((await get(courtesyUrl)).status,404);
  assert.equal((await post(editor+'/publicar',{csrf:courtesy.csrf},{Cookie:courtesy.Cookie})).status,303);
  assert.equal((await get(courtesyUrl)).status,200);
  assert.match(await (await post('/pb-control/servicios',{...grant,action:'revoke'},{'X-Admin-Test':'yes'})).text(),/Cortesía retirada/);
  assert.equal((await get(courtesyUrl)).status,404);

  const shop='/crea-tu-menu/tienda';
  const shopAccess='/crea-tu-menu/acceso?tipo=tienda';
  const shopBusiness={...business,name:'Tienda PB',area:'Norte',town:'arecibo',work:'Velas de coco',contactType:'whatsapp',email:'tienda@example.com'};
  const shopStart=await post(shop+'/empezar',shopBusiness);
  assert.match(await shopStart.text(),/Tienda PB[\s\S]+Guardar y enviarme el enlace/);
  assert.equal((await post(shopAccess,{...shopBusiness,createProfile:'1',area:'',town:'',usState:'FL',usCity:'Lakeland'})).status,200);
  const shopOwner=await signIn(sent.at(-1),shop);
  const shopHeaders={Cookie:shopOwner.Cookie};
  const shopPost=(suffix,values)=>post(shop+suffix,{...values,csrf:shopOwner.csrf},shopHeaders);
  assert.match(shopOwner.html,/Redes sociales[\s\S]+Logo de tu negocio[\s\S]+Mis productos/);
  assert.equal(record(shopBusiness.email).shop.area,'Lakeland, Florida');
  await shopPost('',{...shopBusiness,facebook:'https://www.facebook.com/tiendapb/'});
  assert.equal((await shopPost('/foto',{kind:'logo',photo:media.toString('base64')})).status,303);
  assert.equal((await shopPost('/producto/nuevo',{name:'Vela de coco',price:'gratis!'})).status,400);
  assert.equal((await shopPost('/producto/nuevo',{name:'Vela de coco',price:'12,50',description:'Hecha a mano',photo:media.toString('base64')})).status,303);
  assert.equal((await shopPost('/producto/nuevo',{name:'Jabón de avena'})).status,303);
  const shopAccount=record(shopBusiness.email);
  const shopUrl='/tiendas-pb/'+shopAccount.id;
  const product=shopAccount.shop.products[0];
  const photoPath='/trabajos/'+product.photo;
  assert.equal((await get(shop+photoPath,shopHeaders)).status,200);
  assert.equal((await get(shopUrl+photoPath)).status,404);
  assert.match(await (await get(shop+'/vista-previa',shopHeaders)).text(),/Vela de coco[\s\S]+\$12\.50[\s\S]+Jabón de avena[\s\S]+Consultar precio/);
  const tab = await get(shop);
  assert.equal(tab.headers.get('location'),shopAccess);
  assert.equal((await shopPost('/publicar',{})).status,409);

  session.id='cs_tienda';
  subscription.id='sub_tienda';
  subscription.customer='cus_tienda';
  assert.equal((await shopPost('/activar',{})).headers.get('location'),session.url);
  assert.equal(checkoutRequest.data.metadata.pbShopPage,shopAccount.id);
  await webhook('checkout.session.completed',{id:session.id,subscription:subscription.id,customer:subscription.customer,payment_status:'paid'});
  assert.equal((await shopPost('/facturacion',{action:'cancel'})).headers.get('location'),'https://billing.stripe.com/test');
  assert.equal(portalRequest.flow_data.subscription_cancel.subscription,subscription.id);
  assert.equal(portalRequest.return_url,origin+shop+'#publicacion');
  assert.equal((await get(shopUrl+'/logo')).status,200);
  assert.deepEqual(pages.publicForTown('arecibo').map(item=>item.href),[shopUrl]);
  assert.equal((await get(shopUrl+photoPath)).status,200);
  assert.match(await (await get(shopUrl)).text(),/Consultar por WhatsApp[\s\S]+facebook.com\/tiendapb/);
  assert.equal((await get('/servicios-pb/'+shopAccount.id)).status,404);
  assert.match(await (await get(shop,shopHeaders)).text(),/Copiar enlace[\s\S]+Descargar QR/);
  assert.deepEqual(Buffer.from(await (await get(shopUrl+'/qr')).arrayBuffer()),await QRCode.toBuffer(origin+shopUrl,{width:640}));
  assert.equal((await shopPost('/producto/'+product.id,{name:'Vela grande',price:'15'})).status,303);
  assert.match(await (await get(shopUrl)).text(),/Vela de coco/);
  await shopPost('/publicar',{});
  assert.match(await (await get(shopUrl)).text(),/Vela grande[\s\S]+\$15\.00/);
  await shopPost('/producto/'+product.id+'/retirar',{});
  await shopPost('/publicar',{});
  assert.equal((await get(shopUrl+photoPath)).status,404);

  assert.equal((await shopPost('',{...shopBusiness,town:'',usState:'FL'})).status,400);
  assert.equal((await shopPost('',{...shopBusiness,town:'',usState:'FL',usCity:'Lake Wales'})).status,303);
  assert.deepEqual(pages.publicForUSA(),[]);
  await shopPost('/publicar',{});
  assert.deepEqual(pages.publicForTown('arecibo'),[]);
  assert.deepEqual(pages.publicForUSA().map(({href,state,city})=>({href,state,city})),[{href:shopUrl,state:'Florida',city:'Lake Wales'}]);
  if (promo) {
    assert.deepEqual(checkoutRequest.data.line_items,[{price:'monthly',quantity:1}]);
    assert.equal(checkoutRequest.data.metadata.pbFreeSetup,'true');
    clock = Date.parse('2027-01-01T04:00:00Z');
    assert.equal(pages.publicCheckoutTerms(),'');
    assert.match(await (await get(shop+'/empezar')).text(),/La activación de pago todavía no está disponible/);
    assert.doesNotMatch(await (await get(shop+'/empezar')).text(),/Activación gratis/);
  }
});
