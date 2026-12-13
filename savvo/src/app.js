const path = require('node:path');
const {timingSafeEqual} = require('node:crypto');
const express = require('express');
const cookies = require('cookie-parser');
const helmet = require('helmet');
const {rateLimit} = require('express-rate-limit');
const QRCode = require('qrcode');
const d = require('./domain');
const store = require('./store');
const view = require('./views');
const manage = require('./management');
const {one} = require('./db');

const staticRoot = path.join(__dirname,'../public');
const lifetime = 12*60*60*1000;
const SESS = 'savvo_session';
const CSRF = 'savvo_csrf';
const CLAIMANT = 'savvo_claimant';
const safeNext = value => typeof value==='string' && /^\/(?:merchant|admin|redeem)(?:[/?]|$)/.test(value) ? value : '';

function createApp({db,base='',origin='http://localhost:4100',trustProxy=false,canBootstrap=null}) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy',trustProxy);
  const t = (req,...args)=>req.v.t(...args);
  const link = (req,url,params)=>req.v.href(url,params);
  const cookie = {
    path:base || '/',httpOnly:true,sameSite:'lax',secure:new URL(origin).protocol==='https:'
  };
  const rate = (limit,minutes) => rateLimit({
    windowMs:minutes*60*1000,limit,standardHeaders:'draft-8',legacyHeaders:false,
    message:{error:'Too many requests / Demasiadas solicitudes'}
  });
  const authLimit = rate(18,15);
  const claimLimit = rate(30,10);
  const publicReadLimit = rate(150,5);

  app.use(helmet({
    contentSecurityPolicy:{directives:{
      defaultSrc:["'self'"],scriptSrc:["'none'"],styleSrc:["'self'"],imgSrc:["'self'",'https:'],
      connectSrc:["'self'"],frameAncestors:["'none'"],upgradeInsecureRequests:cookie.secure?[]:null
    }},
    referrerPolicy:{policy:'strict-origin-when-cross-origin'}
  }));
  app.use('/assets',express.static(staticRoot,{maxAge:'1h',index:false}));
  app.use('/images',express.static(path.join(staticRoot,'images'),{maxAge:'1d',index:false}));
  app.get('/healthz',async(_req,res)=>{
    await db.query('SELECT 1');
    res.json({status:'ok',database:db.engine});
  });
  app.use(cookies());
  app.use(express.urlencoded({extended:false,limit:'18kb',parameterLimit:35}));
  app.use(async(req,res,next)=>{
    res.set('Cache-Control','no-store');
    req.csrfToken = d.safeToken(req.cookies[CSRF]) ? req.cookies[CSRF] : '';
    if (['GET','HEAD'].includes(req.method) && !req.csrfToken) {
      req.csrfToken = d.token();
      res.cookie(CSRF,req.csrfToken,{...cookie,maxAge:7*24*lifetime});
    }
    if (d.safeToken(req.cookies[SESS])) {
      req.account = await one(db,`SELECT a.id,a.email,a.role FROM sessions s JOIN accounts a ON a.id=s.account_id
        WHERE s.id_hash=$1 AND s.expires_at>now()`,[d.digest(req.cookies[SESS])]);
    }
    req.v = view.ui(req,base);
    next();
  });
  app.use((req,res,next)=>{
    if (['GET','HEAD','OPTIONS'].includes(req.method)) return next();
    const sent = req.body?._csrf;
    if (!req.csrfToken || !d.safeToken(sent) ||
        !timingSafeEqual(Buffer.from(sent,'hex'),Buffer.from(req.csrfToken,'hex'))) {
      return res.status(403).send(view.error(req.v,t(req,'Vuelve a abrir el formulario.','Reopen the form and try again.')));
    }
    next();
  });
  const invalid = (req,res,message,code=400,back='/')=>res.status(code).send(view.error(req.v,message,back));
  const missing = (req,res)=>invalid(req,res,t(req,'Esta página no está disponible.','This page is unavailable.'),404);
  const denied = (req,res)=>invalid(req,res,t(req,'Tu cuenta no tiene acceso a esa página.','Your account does not have access to that page.'),403);
  const requires = role => (req,res,next) => {
    if (!req.account) return res.redirect(303,link(req,'/login',{next:safeNext(req.url)}));
    if (role && req.account.role!==role) return denied(req,res);
    next();
  };
  const routeId = (req,res,next)=>d.safeId(req.params.id)?next():missing(req,res);
  const to = (req,res,url)=>res.redirect(303,link(req,url));

  async function startSession(res,account) {
    const value = d.token();
    await db.query('DELETE FROM sessions WHERE expires_at<=now()');
    await db.query('INSERT INTO sessions(id_hash,account_id,expires_at) VALUES($1,$2,$3)',[d.digest(value),account,new Date(Date.now()+lifetime)]);
    res.cookie(SESS,value,{...cookie,maxAge:lifetime});
  }
  const collectionList = active => db.query(`SELECT * FROM collections ${active?'WHERE active':''} ORDER BY position,id`).then(r=>r.rows);
  app.get('/',async(req,res)=>{
    const [collections,offers] = await Promise.all([collectionList(true),store.searchOffers(db,store.offerFilters({}),3)]);
    res.send(view.home(req.v,collections.slice(0,4),offers.rows));
  });
  app.get('/collections',async(req,res)=>{
    const [collections,storefront] = await Promise.all([collectionList(true),one(db,"SELECT * FROM site_links WHERE id='storefront'")]);
    res.send(view.collectionIndex(req.v,collections,storefront));
  });
  app.get('/collections/:id',routeId,async(req,res)=>{
    const row = await one(db,'SELECT * FROM collections WHERE id=$1 AND active',[req.params.id]);
    if (!row) return missing(req,res);
    const {rows} = await db.query('SELECT * FROM products WHERE collection_id=$1 AND active ORDER BY id',[row.id]);
    res.send(view.collectionDetail(req.v,row,rows));
  });
  app.get('/out/storefront',publicReadLimit,async(req,res)=>{
    const row = await one(db,req.method==='HEAD'
      ?"SELECT url FROM site_links WHERE id='storefront'"
      :"UPDATE site_links SET clicks=clicks+1 WHERE id='storefront' RETURNING url");
    if (!row) return missing(req,res);
    res.redirect(302,row.url);
  });
  app.get('/out/:kind/:id',routeId,publicReadLimit,async(req,res)=>{
    let row;
    if (req.params.kind==='c') {
      const where="WHERE id=$1 AND active AND url<>''";
      row=await one(db,req.method==='HEAD'?`SELECT url FROM collections ${where}`:`UPDATE collections SET clicks=clicks+1 ${where} RETURNING url`,[req.params.id]);
    }
    if (req.params.kind==='p') {
      const where='WHERE id=$1 AND active AND EXISTS(SELECT 1 FROM collections c WHERE c.id=products.collection_id AND c.active)';
      row=await one(db,req.method==='HEAD'?`SELECT url FROM products ${where}`:`UPDATE products SET clicks=clicks+1 ${where} RETURNING url`,[req.params.id]);
    }
    if (!row) return missing(req,res);
    res.redirect(302,row.url);
  });
  app.get('/offers',async(req,res)=>{
    const filters = store.offerFilters(req.query);
    const {rows,more} = await store.searchOffers(db,filters);
    res.send(view.offerIndex(req.v,rows,filters,more));
  });
  app.get('/api/v1/offers',publicReadLimit,async(req,res)=>{
    const filters=store.offerFilters(req.query);
    const {rows,more}=await store.searchOffers(db,filters);
    res.json({language:req.v.lang,page:filters.page,more,offers:rows.map(o=>({
      id:o.id,title:req.v.key(o,'title'),description:req.v.key(o,'description'),category:o.category,
      city:o.city,region:o.region,merchant:o.name,kind:o.kind,endsAt:o.ends_at,url:origin+link(req,'/offers/'+o.id)
    }))});
  });
  app.get('/offers/:id',routeId,async(req,res)=>{
    const row = await store.getOffer(db,req.params.id);
    if (!row) return missing(req,res);
    let existing = null;
    if (row.kind==='coupon') {
      const visitor = req.cookies[CLAIMANT];
      if (d.safeToken(visitor)) existing = await one(db,'SELECT code FROM claims WHERE offer_id=$1 AND visitor_hash=$2',[row.id,d.digest(visitor)]);
      else res.cookie(CLAIMANT,d.token(),{...cookie,maxAge:90*24*60*60*1000});
    }
    res.send(view.offerDetail(req.v,row,existing));
  });
  app.post('/offers/:id/claim',routeId,claimLimit,async(req,res)=>{
    const visitor = req.cookies[CLAIMANT];
    if (!d.safeToken(visitor)) return to(req,res,'/offers/'+req.params.id);
    const result = await store.claim(db,req.params.id,visitor);
    if (!result) return invalid(req,res,t(req,'Ya no quedan cupones disponibles para esta oferta.','No coupons are available for this offer.'),409,'/offers');
    to(req,res,'/coupon/'+result.code);
  });
  app.get(['/coupon/:id','/coupon/:id/qr.png'],publicReadLimit,async(req,res)=>{
    if (!d.isCode(req.params.id)) return missing(req,res);
    const claim = await store.getClaim(db,req.params.id);
    if (!claim) return missing(req,res);
    const usable = claim.usable && !claim.redeemed_at;
    res.set('X-Robots-Tag','noindex, nofollow');
    if (req.path.endsWith('.png')) {
      if (!usable) return res.sendStatus(410);
      return res.type('png').send(await QRCode.toBuffer(origin+link(req,'/redeem',{code:claim.code}),{width:496,margin:2,errorCorrectionLevel:'M'}));
    }
    res.status(usable?200:410).send(view.coupon(req.v,claim,usable));
  });
  app.get('/shops/:id',routeId,async(req,res)=>{
    const merchant = await one(db,"SELECT * FROM merchants WHERE slug=$1 AND status='approved'",[req.params.id]);
    if (!merchant) return missing(req,res);
    const {rows} = await db.query(`SELECT ${store.identity} ${store.joined} WHERE ${store.actual} AND o.merchant_id=$1 ORDER BY o.created_at DESC LIMIT 40`,[merchant.account_id]);
    const v=req.v;
    res.send(view.page(v,merchant.name,`<div class="paper narrow">${view.head(merchant.name,merchant.city)}<p>${view.esc(v.key(merchant,'description'))}</p>
      ${merchant.website?`<a class="arrow-link" rel="nofollow noopener" href="${view.esc(merchant.website)}">${v.t('Sitio del comercio','Business website')} →</a>`:''}</div>
      <section class="section"><h2>${v.t('Ofertas del comercio','Business deals')}</h2>${rows.length?`<div class="cards">${rows.map(row=>view.offerCard(v,row)).join('')}</div>`:`<p>${v.t('Sin ofertas activas.','No active deals.')}</p>`}</section>`));
  });
  app.get('/privacy',(req,res)=>{
    const title=t(req,'Privacidad','Privacy');
    res.send(view.page(req.v,title,`<div class="paper narrow">${view.head(title)}
    <p>${t(req,'Savvo usa cookies para iniciar sesión y conservar tu cupón en este navegador. Para registrarte como comercio guardamos el correo, una contraseña cifrada por hash y lo que incluyas en tu perfil. El correo se comparte con los administradores de Savvo para la revisión.','Savvo uses cookies to sign you in and save your coupon in this browser. Business registration stores your email, a hashed password and the details you enter in your profile. Your email is available to Savvo administrators for review.')}</p>
    <p>${t(req,'El canje registra el cupón, el comercio y la fecha. Los clics en selecciones se cuentan en conjunto. Los enlaces externos están sujetos a las prácticas de privacidad del sitio que visitas.','Redemption records the coupon, business and date. Collection link clicks are counted in aggregate. External links are subject to the privacy practices of the sites you visit.')}</p></div>`));
  });
  app.get('/business',(req,res)=>res.send(manage.business(req.v)));
  app.get('/register',(req,res)=>res.send(manage.sessionForm(req.v,'register')));
  app.post('/register',authLimit,async(req,res)=>{
    const address=d.email(req.body);
    const hash=await d.hashPassword(d.password(req.body));
    const profile=d.merchantFields(req.body);
    let account;
    try { account=await store.register(db,address,hash,profile); }
    catch (error) {
      if (error.code!=='23505') throw error;
      return res.status(409).send(manage.sessionForm(req.v,'register','',t(req,'Ya existe una cuenta con ese correo.','An account already exists with that email.')));
    }
    await startSession(res,account);
    to(req,res,'/merchant');
  });
  app.get('/login',(req,res)=>res.send(manage.sessionForm(req.v,'login',safeNext(req.query.next))));
  app.post('/login',authLimit,async(req,res)=>{
    const next=safeNext(req.query.next);
    const address=d.email(req.body);
    const pass=typeof req.body.password==='string'?req.body.password.slice(0,129):'';
    const account=await one(db,'SELECT id,role,password_hash FROM accounts WHERE email=$1',[address]);
    const matches=await d.matchPassword(pass,account?.password_hash || d.dummyHash);
    if (!account || !matches) return res.status(401).send(manage.sessionForm(req.v,'login',next,t(req,'Correo o contraseña incorrectos.','Incorrect email or password.')));
    await startSession(res,account.id);
    to(req,res,next || (account.role==='admin'?'/admin':'/merchant'));
  });
  app.post('/logout',async(req,res)=>{
    if (d.safeToken(req.cookies[SESS])) await db.query('DELETE FROM sessions WHERE id_hash=$1',[d.digest(req.cookies[SESS])]);
    res.clearCookie(SESS,cookie);
    to(req,res,'/');
  });

  app.get('/admin/setup',authLimit,async(req,res)=>{
    if (!canBootstrap || await one(db,"SELECT 1 FROM accounts WHERE role='admin' LIMIT 1")) return missing(req,res);
    if (!canBootstrap(req)) return denied(req,res);
    res.send(manage.sessionForm(req.v,'setup'));
  });
  app.post('/admin/setup',authLimit,async(req,res)=>{
    if (!canBootstrap?.(req)) return denied(req,res);
    const address=d.email(req.body);
    const hash=await d.hashPassword(d.password(req.body));
    const account=await db.transaction(async tx=>{
      if (tx.engine==='postgres') await tx.query('LOCK TABLE accounts IN SHARE ROW EXCLUSIVE MODE');
      if (await one(tx,"SELECT 1 FROM accounts WHERE role='admin' LIMIT 1")) return null;
      const key=d.id();
      return one(tx,"INSERT INTO accounts(id,email,password_hash,role) VALUES($1,$2,$3,'admin') ON CONFLICT DO NOTHING RETURNING id",[key,address,hash]);
    });
    if (!account) return invalid(req,res,t(req,'Ya existe un administrador o ese correo está registrado.','An administrator exists or this email is registered.'),409,'/admin');
    await startSession(res,account.id);
    to(req,res,'/admin');
  });

  app.get('/merchant',requires('merchant'),async(req,res)=>{
    const m=await one(db,'SELECT * FROM merchants WHERE account_id=$1',[req.account.id]);
    res.send(manage.merchant(req.v,m,await store.merchantOffers(db,m.account_id)));
  });
  app.post('/merchant/profile',requires('merchant'),async(req,res)=>{
    const fields=d.merchantFields(req.body);
    await db.query(`UPDATE merchants SET name=$2,city=$3,region=$4,website=$5,description_es=$6,description_en=$7,
      status=CASE WHEN status='suspended' THEN 'suspended' ELSE 'pending' END,reviewed_at=NULL WHERE account_id=$1`,
    [req.account.id,...fields]);
    to(req,res,'/merchant');
  });

  for (const [prefix,role] of [['/merchant','merchant'],['/admin','admin']]) {
    const admin=role==='admin';
    const route=prefix+'/offers/:id';
    const lookup=(req)=>one(db,`SELECT * FROM offers WHERE id=$1 AND ($2 OR merchant_id=$3)
      AND NOT EXISTS(SELECT 1 FROM claims WHERE offer_id=$1)`,[req.params.id,admin,req.account.id]);
    app.get(route,requires(role),routeId,async(req,res)=>{
      const existing=req.params.id==='new'?null:await lookup(req);
      if (!existing && req.params.id!=='new') return missing(req,res);
      const merchants=admin&&!existing?(await db.query('SELECT account_id,name FROM merchants ORDER BY name')).rows:[];
      if (admin&&!existing&&!merchants.length) return invalid(req,res,t(req,'Registra un comercio primero.','Register a business first.'),409,prefix);
      res.send(manage.offerEdit(req.v,existing,admin,merchants));
    });
    app.post(route,requires(role),routeId,async(req,res)=>{
      const offerId=req.params.id==='new'?null:req.params.id;
      const existing=offerId?await lookup(req):null;
      if (offerId&&!existing) return missing(req,res);
      const merchant=existing?.merchant_id || (admin?d.field(req.body,'merchant_id',80):req.account.id);
      if (!await one(db,"SELECT 1 FROM merchants WHERE account_id=$1 AND status<>'suspended'",[merchant])) return denied(req,res);
      if (!await store.saveOffer(db,merchant,offerId,d.offerFields(req.body))) return invalid(req,res,t(req,'Esta oferta tiene cupones emitidos. Crea otra oferta.','This deal has issued coupons. Create another deal.'),409,prefix);
      to(req,res,prefix);
    });
  }

  app.get('/admin',requires('admin'),async(req,res)=>{
    const [merchants,offers,collections,products,totals]=await Promise.all([
      db.query('SELECT m.*,a.email FROM merchants m JOIN accounts a ON a.id=m.account_id ORDER BY m.created_at DESC LIMIT 500'),
      store.merchantOffers(db),collectionList(false),db.query('SELECT * FROM products ORDER BY collection_id,id LIMIT 500'),
      one(db,`SELECT (SELECT count(*) FROM merchants WHERE status='pending') AS pending_merchants,
      (SELECT count(*) FROM offers WHERE status='pending') AS pending_offers,
      (SELECT count(*) FROM claims WHERE redeemed_at IS NOT NULL) AS redeemed,
      COALESCE((SELECT sum(clicks) FROM collections WHERE affiliate),0)+COALESCE((SELECT sum(clicks) FROM products WHERE affiliate),0)
      +COALESCE((SELECT sum(clicks) FROM site_links),0) AS clicks`)
    ]);
    res.send(manage.admin(req.v,{merchants:merchants.rows,offers,collections,products:products.rows,totals}));
  });
  app.post('/admin/shop-status/:id',requires('admin'),routeId,async(req,res)=>{
    const status=d.field(req.body,'status',20);
    if (!['pending','approved','rejected','suspended'].includes(status)) throw new d.Invalid('status');
    await db.query('UPDATE merchants SET status=$2,reviewed_at=now() WHERE account_id=$1',[req.params.id,status]);
    to(req,res,'/admin#shops');
  });
  app.post('/admin/offer-status/:id',requires('admin'),routeId,async(req,res)=>{
    const status=d.field(req.body,'status',20);
    if (!['pending','published','closed','rejected','archived'].includes(status)) throw new d.Invalid('status');
    const result=await one(db,`UPDATE offers SET status=$2
      WHERE id=$1 AND ($2<>'published' OR (ends_at>now() AND EXISTS(
        SELECT 1 FROM merchants m WHERE m.account_id=offers.merchant_id AND m.status='approved'
      ))) RETURNING id`,[req.params.id,status]);
    if (!result) return invalid(req,res,t(req,'Revisa que el comercio esté aprobado y la oferta siga vigente.','Check that the business is approved and the offer has not expired.'),409,'/admin');
    to(req,res,'/admin#deals');
  });

  for (const kind of ['collections','products']) {
    const product=kind==='products';
    const route='/admin/'+kind+'/:id';
    app.get(route,requires('admin'),routeId,async(req,res)=>{
      const row=req.params.id==='new'?null:await one(db,`SELECT * FROM ${kind} WHERE id=$1`,[req.params.id]);
      if (!row&&req.params.id!=='new') return missing(req,res);
      res.send(manage.catalogEdit(req.v,kind,row,await collectionList(false)));
    });
    app.post(route,requires('admin'),routeId,async(req,res)=>{
      const body=req.body;
      const form=[...d.textFields(body),d.webUrl(body,'image',{local:true,optional:true}),d.webUrl(body,'url',{optional:!product}),
        d.field(body,'provider',40),body.affiliate==='yes',body.active==='yes'];
      const extra=product?d.field(body,'collection_id',80):Number(d.field(body,'position',3));
      if (product?!await one(db,'SELECT 1 FROM collections WHERE id=$1',[extra]):(!Number.isInteger(extra)||extra<0||extra>999)) {
        throw new d.Invalid(product?'collection_id':'position');
      }
      const column=product?'collection_id':'position';
      const existing=req.params.id!=='new';
      const key=existing?req.params.id:d.slug(form[0])+'-'+d.id().slice(0,8);
      const sql=existing?`UPDATE ${kind} SET title_es=$2,title_en=$3,description_es=$4,description_en=$5,image=$6,url=$7,provider=$8,affiliate=$9,active=$10,${column}=$11 WHERE id=$1 RETURNING id`
        :`INSERT INTO ${kind}(id,title_es,title_en,description_es,description_en,image,url,provider,affiliate,active,${column}) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`;
      if (!await one(db,sql,[key,...form,extra])) return missing(req,res);
      to(req,res,'/admin#catalog');
    });
  }

  async function getRedemption(req,code) {
    if (!d.isCode(code)) return null;
    const row=await store.getClaim(db,code);
    return row && (req.account.role==='admin'||row.merchant_id===req.account.id) ? row : null;
  }
  app.get('/redeem',requires(),publicReadLimit,async(req,res)=>{
    const code=d.normalizeCode(req.query.code);
    const row=await getRedemption(req,code);
    const used=row?.redeemed_at;
    const valid=row?.usable&&!used;
    const notice=!code?'':used?t(req,'Este cupón ya fue canjeado.','This coupon was already redeemed.'):
      valid?'':t(req,'Cupón inválido, vencido o de otro comercio.','Invalid, expired or another business’s coupon.');
    res.send(manage.redeem(req.v,code,valid?row:null,'',notice));
  });
  app.post('/redeem',requires(),authLimit,async(req,res)=>{
    const code=d.normalizeCode(req.body.code);
    const ok=d.isCode(code) && await store.redeem(db,code,req.account);
    res.status(ok?200:409).send(manage.redeem(req.v,code,null,ok?'redeemed':'',ok?t(req,'Cupón canjeado.','Coupon redeemed.'):
      t(req,'Este cupón está vencido, ya se canjeó o no pertenece a tu comercio.','This coupon is expired, was redeemed, or is not for your business.')));
  });

  app.use(missing);
  app.use((error,req,res,next)=>{
    if (res.headersSent) return next(error);
    req.v ||= view.ui(req,base);
    if (error instanceof d.Invalid) return invalid(req,res,t(req,'Revisa este campo: ','Check this field: ')+view.label(req.v,error.field),400,
      req.account?.role==='admin'?'/admin':req.account?'/merchant':'/business');
    if (error.status===413) return invalid(req,res,t(req,'Formulario demasiado grande.','Form is too large.'),413);
    console.error('Savvo request:',error.code || error.name);
    invalid(req,res,t(req,'Hubo un error. Intenta nuevamente.','Something went wrong. Try again.'),500);
  });
  return app;
}

module.exports = {createApp};
