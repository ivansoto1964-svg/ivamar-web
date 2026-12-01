const {randomBytes, randomUUID, createHash} = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const QRCode = require('qrcode');
const servicePages = require('./pb-service-pages');
const pageTypes = Object.values(servicePages.routes);
const accessType = query => query === 'servicios' ? servicePages.routes.service : query === 'tienda' ? servicePages.routes.shop : null;
const editorFor = type => type?.editor || panel;
const accessFor = type => type?.access || access;
const sharp = require('sharp');

const base = '/crea-tu-menu';
const access = base + '/acceso';
const panel = base + '/panel';
const directory = '/donde-comer';
const cookie = 'pb_food_owner';
const palettes = {clasico:'Clásico PB', tropical:'Tropical', brasa:'Brasa', costa:'Costa'};
const networks = {instagram:['Instagram',['instagram.com']], facebook:['Facebook',['facebook.com','fb.com']], tiktok:['TikTok',['tiktok.com']], youtube:['YouTube',['youtube.com','youtu.be']]};
const categories = ['Platos','Complementos','Bebidas','Postres'];
const methods = ['Al recoger','Zelle','Enlace de pago'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clean = (value, size) => typeof value === 'string' ? value.trim().slice(0,size) : '';
const theme = value => typeof value === 'string' && Object.hasOwn(palettes,value) ? value : 'clasico';
const hash = value => createHash('sha256').update(value).digest('hex');
const token = () => randomBytes(32).toString('hex');
const stripeId = value => typeof value === 'string' ? value : value?.id;
const invoiceSubscription = invoice => stripeId(invoice.parent?.subscription_details?.subscription || invoice.subscription);
const money = cents => '$' + (cents / 100).toFixed(2);
const address = truck => truck.temporaryAddress && Date.parse(truck.temporaryUntil) > Date.now() ? truck.temporaryAddress : truck.address;

const collator = new Intl.Collator('es', {sensitivity:'base'});
const {locationKey,stateNames,usStates} = require('./pb-business-locations');
const townSlugs = new Map(require('../data/pb-municipalities').map(([slug,name])=>[locationKey(name),slug]));
const puertoRico = new Set(['puerto rico','pr','p r','estado libre asociado de puerto rico']);

function directoryUrl(filters = {}) {
  const query = new URLSearchParams(filters).toString();
  return esc(query ? directory + '?' + query : directory);
}

const menuPath = truck => directory+'/'+encodeURIComponent(truck.id);
const specialPath = (truck,special) => menuPath(truck)+'/especial/'+special.id;

const specialPeriods = {
  hoy: {label:'Especial de hoy', days:1},
  semana: {label:'Especial de la semana', days:7}
};

function currentSpecial(truck) {
  return truck.special && (truck.special.expiresAt === null || truck.special.expiresAt > Date.now()) ? truck.special : null;
}

function startSpecial(truck) {
  if (truck.active && truck.special?.expiresAt === null) {
    truck.special.expiresAt = Date.now()+specialPeriods[truck.special.period].days*86_400_000;
  }
}

function kitchenStatus(truck) {
  const closed = truck.ordersPaused;
  return `<p class="kitchen-status ${closed ? 'kitchen-closed' : 'kitchen-open'}"><strong>${closed ? 'Cocina cerrada' : 'Cocina abierta'}</strong>${closed ? ' · Por ahora no estamos tomando pedidos nuevos.' : ''}</p>`;
}

function renderSpecial(special) {
  return `<section class="card special-card"><p class="special-label">${specialPeriods[special.period].label}</p>
    <h2>${esc(special.title)}</h2>
    ${special.description ? `<p class="special-description">${esc(special.description)}</p>` : ''}
    ${special.price ? `<p><strong>${esc(special.price)}</strong></p>` : ''}
  </section>`;
}

function renderDirectory(trucks, query) {
  const requestedRegion = clean(query.region,10);
  const requestedState = locationKey(clean(query.estado,60));
  const requestedCity = clean(query.ciudad,80);
  const cityFilter = locationKey(requestedCity);
  const stateFilter = puertoRico.has(requestedState) ? 'Puerto Rico' : stateNames.get(requestedState);
  const region = ['pr','usa'].includes(requestedRegion) ? requestedRegion
    : stateFilter === 'Puerto Rico' ? 'pr' : stateFilter ? 'usa' : '';
  const groups = new Map();
  for (const truck of trucks) {
    const key = locationKey(truck.state);
    const state = puertoRico.has(key) ? 'Puerto Rico' : stateNames.get(key);
    const city = clean(truck.city,80);
    if (!truck.active || !state || !city) continue;
    if (region && (region === 'pr') !== (state === 'Puerto Rico')) continue;
    if (requestedState && state !== stateFilter) continue;
    if (cityFilter && locationKey(city) !== cityFilter) continue;

    if (!groups.has(state)) groups.set(state,new Map());
    const places = groups.get(state);
    const cityKey = locationKey(city);
    if (!places.has(cityKey)) places.set(cityKey,{name:city,trucks:[]});
    places.get(cityKey).trucks.push(truck);
  }

  const sections = [...groups].sort(([a],[b])=>collator.compare(a,b)).map(([state,places])=>{
    const isIsland = state === 'Puerto Rico';
    const stateLink = directoryUrl(isIsland ? {region:'pr'} : {region:'usa',estado:state});
    const cities = [...places.values()].sort((a,b)=>collator.compare(a.name,b.name));
    return `<section class="directory-region"><h2><a href="${stateLink}">${esc(state)}</a></h2>
      <div class="grid">${cities.map(({name,trucks})=>{
        const filters = isIsland ? {region:'pr',ciudad:name} : {region:'usa',estado:state,ciudad:name};
        return `<section class="card directory-place"><h3><a href="${directoryUrl(filters)}">${esc(name)}</a></h3><ul>
          ${trucks.sort((a,b)=>collator.compare(a.name,b.name)).map(truck=>{
            const special = currentSpecial(truck);
            const href = menuPath(truck);
            return `<li><a href="${href}">${esc(truck.name)}</a>
              ${truck.ordersPaused ? `<small class="kitchen-closed">Cocina cerrada</small>` : ''}
              ${special ? `<a class="directory-special" href="${specialPath(truck,special)}">${specialPeriods[special.period].label}</a>` : ''}
              ${address(truck) ? `<span>${esc(address(truck))}</span>` : ''}</li>`;
          }).join('')}
        </ul></section>`;
      }).join('')}</div></section>`;
  }).join('');
  const regions = [['','Todos'],['pr','Puerto Rico'],['usa','Estados Unidos']];
  const title = requestedCity ? [requestedCity,stateFilter].filter(Boolean).join(', ') : stateFilter;
  return page('¿Dónde comer?',`<p>Descubre dónde se cocina boricua, en Puerto Rico y en la diáspora. Explora menús y especiales por pueblo en la isla o por estado y ciudad en Estados Unidos.</p>
    <nav aria-label="Región">${regions.map(([key,label])=>`<a href="${directoryUrl(key ? {region:key} : {})}"${region === key ? ' aria-current="page"' : ''}>${label}</a>`).join('')}</nav>
    ${title ? `<p>Mostrando ${esc(title)} · <a href="${directoryUrl(region ? {region} : {})}">Ver toda la región</a></p>` : ''}
    ${sections || '<p>Todavía no hay menús publicados para esta ubicación.</p>'}
    <p class="directory-cta">¿Cocinas boricua en la isla o en Estados Unidos? <a href="${base}">Crea tu menú en PB</a></p>`);
}

function socialUrl(value, hosts) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password && !url.port && url.pathname !== '/' &&
      hosts.some(host => url.hostname === host || url.hostname.endsWith('.' + host))) return url.href;
  } catch {}
  return '';
}

function page(title, body, palette, share) {
  const social = share ? `<meta property="og:type" content="website"><meta property="og:site_name" content="Planeta Boricua"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(share.description)}"><meta property="og:url" content="${esc(share.url)}">` : '';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Planeta Boricua</title>${social}<link rel="stylesheet" href="/css/pb-food-trucks.css"></head><body data-theme="${theme(palette)}"><header><a href="${base}">Planeta Boricua</a><a href="${base}">Tu negocio</a></header><main><h1>${esc(title)}</h1>${body}</main><script src="/js/pb-food-menu-photo.js" defer></script></body></html>`;
}

function field(label, name, value = '', type = 'text', required = false) {
  return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${name === 'price' ? 'inputmode="decimal"' : ''} ${required?'required':''}></label>`;
}

const profileFields = [
  ['Dueño','owner',100],['Nombre del negocio','name',100],['Sobre tu negocio','description',2000],['Teléfono','phone',35],['WhatsApp con código de país','whatsapp',35],
  ['Estado o territorio (ej. Florida o Puerto Rico)','state',60],['Ciudad o municipio','city',80],['Dirección habitual','address',180],['Horario','hours',180],
  ['Dirección temporal','temporaryAddress',180],['Fin de la ubicación temporal (fecha y hora con zona)','temporaryUntil',40]
];

function profile(body) {
  const values = Object.fromEntries(profileFields.map(([,key,size]) => [key,clean(body[key],size)]));
  values.whatsapp = values.whatsapp.replace(/[^0-9]/g,'');
  if (/^\d{10}$/.test(values.whatsapp)) values.whatsapp = '1' + values.whatsapp;
  if (!values.name || !values.city || !values.state || !/^[1-9]\d{7,14}$/.test(values.whatsapp)) return null;
  if (values.temporaryAddress && !Number.isFinite(Date.parse(values.temporaryUntil))) return null;
  values.payments = methods.filter(value => [body.payments].flat().includes(value));
  if (!values.payments.length) values.payments = ['Al recoger'];
  values.palette = theme(body.palette);
  values.social = parseSocialLinks(body);
  return values.social ? values : null;
}

function parseSocialLinks(body) {
  const links = {};
  for (const [key,[,hosts]] of Object.entries(networks)) {
    const value = clean(body[key],500);
    if (!value) continue;
    const url = socialUrl(value,hosts);
    if (!url) return null;
    links[key] = url;
  }
  return links;
}

function renderSocialLinks(links) {
  return Object.entries(networks).map(([key,[name,hosts]]) => {
    const url = socialUrl(links?.[key],hosts);
    return url ? `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${name}</a>` : '';
  }).join('');
}

function renderMenu(truck, preview = false, palette = truck.palette, photo = '', offer = '', previewActions = '') {
  const accepting = !truck.ordersPaused;
  const items = truck.items.map(item => `<article class="card"><small>${esc(item.category)}</small><h2>${esc(item.name)}</h2><p>${esc(item.description)}</p><strong>${money(item.cents)}</strong> ${accepting ? `<button type="button" data-add="${item.id}" ${item.available?'':'disabled'}>${item.available?'Añadir':'Agotado'}</button>` : item.available ? '' : '<span>Agotado</span>'}</article>`).join('');
  const data = JSON.stringify({name:truck.name, whatsapp:preview?'':truck.whatsapp, items:truck.items}).replaceAll('<','\\u003c');
  const logoUrl = preview ? panel+'/logo' : menuPath(truck)+'/logo';
  const identity = `${truck.logo ? `<img class="service-logo" src="${logoUrl}" alt="Logo de ${esc(truck.name)}">` : ''}${truck.description ? `<p class="special-description">${esc(truck.description)}</p>` : ''}`;
  const where = [address(truck), truck.city, truck.state].filter(Boolean).join(', ');
  const maps = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(where);
  const contact = !preview && truck.whatsapp ? `<a class="action" href="https://wa.me/${esc(truck.whatsapp)}">${accepting ? 'Escribir por WhatsApp' : 'Consultar por WhatsApp'}</a>` : '';
  const menuPhoto = photo ? `<section><h2>Foto del menú</h2><a href="${photo}"><img class="menu-photo" src="${photo}" alt="Menú de ${esc(truck.name || 'este negocio')}" /></a></section>` : '';
  const cart = items && accepting ? `<section class="card"><h2>Tu pedido</h2><ul id="cart-lines"></ul><p id="cart-total" aria-live="polite"></p><label>Método de pago<select id="cart-payment">${(truck.payments || []).map(method=>`<option>${esc(method)}</option>`).join('')}</select></label><label>Recogido<select id="cart-pickup"><option value="pronto">Lo antes posible</option><option value="hora">Solicitar una hora</option></select></label><div id="cart-time-field" hidden><label>Hora aproximada en el negocio<input type="time" id="cart-time"></label></div><button id="cart-send" disabled>Pedir para recoger por WhatsApp</button><p>${preview?'Vista privada del menú.':'El negocio confirma el total y el recogido.'}</p></section><script id="pb-menu-data" type="application/json">${data}</script><script src="/js/pb-food-truck-cart.js" defer></script>` : '';
  const special = currentSpecial(truck);
  return page(truck.name || 'Vista previa del menú', `${previewActions}${identity}${kitchenStatus(truck)}<p>${esc(where)}</p><p>${esc(truck.hours)}</p><nav aria-label="Contacto y ubicación">${where ? `<a href="${esc(maps)}">Ver en Google Maps</a>` : ''}${contact}${renderSocialLinks(truck.social)}</nav>${special ? renderSpecial(special) : ''}${offer}${menuPhoto}${items ? `<div class="grid">${items}</div>` : menuPhoto ? '' : '<p>Aún no hay platos en este menú.</p>'}${cart}`,palette);
}

module.exports = function mount(app,{file,origin,sendLink,limiter,stripe,billing,rawBody,webhookRouter=app,inviteEmail,openDraftRegistration=false,demoAccess=false,serviceCheckoutEnabled=false,promoThrough='',sellerDisplayName='',now=Date.now,requireAdmin,requireAdminCsrf}) {
  function read() {
    try { return JSON.parse(fs.readFileSync(file,'utf8')); }
    catch (error) { if(error.code==='ENOENT') return {}; throw error; }
  }
  function edit(fn) {
    const records = read();
    const result = fn(records);
    fs.mkdirSync(path.dirname(file),{recursive:true});
    const temp = file + '.' + randomUUID() + '.tmp';
    try {
      fs.writeFileSync(temp,JSON.stringify(records),{mode:0o600});
      fs.renameSync(temp,file);
    } finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
    return result;
  }
  const invited = inviteEmail === undefined ? null : clean(inviteEmail,254).toLowerCase();
  const canJoin = email => invited === null || Boolean(invited && email === invited);
  // Same-site forms need Origin while access URLs stay out of external referrers.
  const privatePage = res => res.set({'Cache-Control':'no-store','Referrer-Policy':'same-origin','X-Robots-Tag':'noindex'});
  const sameOrigin = req => req.get('origin') === origin;
  const csrf = truck => `<input type="hidden" name="csrf" value="${truck.csrf}">`;
  const update = (req,fn) => edit(records=>fn(records[req.truck.id]));
  function owner(req,res,next) {
    privatePage(res);
    const value = req.cookies[cookie];
    req.truck = typeof value==='string' && Object.values(read()).find(truck=>truck.session===hash(value) && truck.sessionUntil>Date.now());
    if (!req.truck) return res.redirect(303,accessFor(pageTypes.find(type=>req.path.startsWith(type.editor))));
    if (req.method==='POST' && (!sameOrigin(req) || req.body.csrf!==req.truck.csrf)) return res.sendStatus(403);
    next();
  }

  const sellerName = clean(sellerDisplayName,100);
  const billingReady=Boolean(stripe && billing.monthly && billing.webhook);
  const checkoutConfigured=billingReady && (billing.live !== true || ['automatic','none'].includes(billing.taxMode));
  const localDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'});
  const promoDate = new Date(promoThrough+'T12:00:00Z');
  const validPromo = Number.isFinite(promoDate.getTime()) && promoDate.toISOString().slice(0,10)===promoThrough;
  const promoActive = () => validPromo && localDay.format(now())<=promoThrough;
  const checkoutReady = () => checkoutConfigured && Boolean(billing.setup || promoActive());
  const checkoutTerms = (promo=promoActive()) => promo
    ? 'Activación gratis hasta el '+new Intl.DateTimeFormat('es-PR',{dateStyle:'long',timeZone:'UTC'}).format(promoDate)+
      '. Paga $9.99 por el primer mes al publicar. Luego, $9.99 al mes con renovación automática.'
    : '$49 al publicar. Incluye 30 días. Luego, $9.99 al mes con renovación automática.';
  const publicCheckoutTerms = (language = 'es') => {
    if (!serviceCheckoutEnabled || !checkoutReady()) return '';
    if (language !== 'en') return checkoutTerms();
    if (!promoActive()) return '$49 when you publish, including the first 30 days. Then $9.99 per month with automatic renewal.';
    const date = new Intl.DateTimeFormat('en-US',{dateStyle:'long',timeZone:'UTC'}).format(promoDate);
    return `Free setup through ${date}. Pay $9.99 for the first month when you publish, then $9.99 per month with automatic renewal.`;
  };
  const catalog = new Map();
  function logCheckoutError(profile, step, error) {
    const reason = /^[a-zA-Z0-9_]+$/.test(error.code || '') ? error.code : 'request_failed';
    const requestId = /^req_[a-zA-Z0-9]+$/.test(error.requestId || '') ? error.requestId : '';
    console.error('[PB activación]',profile,step,reason,requestId);
  }
  function verifyCatalog(promo) {
    if (!billing.account) return Promise.resolve();
    if (!catalog.has(promo)) {
      const check = async (step, retrieve) => {
        try { return await retrieve(); }
        catch (error) { logCheckoutError('catalog',step,error); throw error; }
      };
      const verify = Promise.all([
        check('account',()=>stripe.accounts.retrieve()),
        promo ? null : check('setup-price',()=>stripe.prices.retrieve(billing.setup)),
        check('monthly-price',()=>stripe.prices.retrieve(billing.monthly))
      ])
        .then(([account,setup,monthly])=>{
          const matches = (price,cents,type) => price?.livemode===billing.live && price.active &&
            price.currency==='usd' && price.unit_amount===cents && price.type===type;
          if (account.id!==billing.account || !account.charges_enabled ||
              (!promo && !matches(setup,4900,'one_time')) || !matches(monthly,999,'recurring') ||
              monthly.recurring?.interval!=='month' || monthly.recurring.interval_count!==1) {
            const error = new Error('La cuenta o los precios de Stripe no corresponden al plan de negocios de PB.');
            error.code = 'catalog_mismatch';
            throw error;
          }
        }).catch(error=>{catalog.delete(promo);throw error;});
      catalog.set(promo,verify);
    }
    return catalog.get(promo);
  }
  if (billing.live === true && checkoutReady() && serviceCheckoutEnabled) {
    verifyCatalog(promoActive()).catch(error=>logCheckoutError('catalog','startup',error));
  }

  const reviews = require('./pb-business-reviews')(app,{origin,owner,update,read,edit,csrf,clean,esc,page,limiter,privatePage,sameOrigin});
  const pageOptions = {file,origin,owner,update,read,edit,csrf,page,esc,clean,field,demoAccess,reviews,networks,parseSocialLinks,renderSocialLinks,privatePage,sameOrigin,limiter,checkoutReady:()=>checkoutReady() && serviceCheckoutEnabled,checkoutTerms,promoActive,sellerName,requireAdmin,requireAdminCsrf,billingControls};
  const editors = Object.fromEntries(Object.keys(servicePages.routes).map(type=>[type,servicePages.mountServicePages(app,pageOptions,type)]));
  require('./pb-food-sales')(app,{panel,page,esc,owner,csrf,update});
  const publicOffer = require('./pb-food-coupons')(app,{panel,menuPath,directory,origin,page,esc,read,edit,owner,csrf,update,privatePage,sameOrigin,limiter});

  function foodStartForm(info = {}, error = '') {
    const terms = publicCheckoutTerms();
    return page('Crea tu menú',`
      <p>Completa los datos de tu negocio y guarda el borrador. Te enviaremos por correo el enlace para añadir tu logo, fotos y platos.</p>
      ${terms ? `<p>${terms}</p>` : ''}
      ${error ? `<p class="notice" role="alert">${esc(error)}</p>` : ''}
      <form class="card" method="post" action="${access}">
        <input type="hidden" name="createProfile" value="1">
        ${field('Nombre del negocio','name',info.name,'text',true)}
        ${field('Ciudad o municipio','city',info.city,'text',true)}
        ${field('Estado o territorio (ej. Florida o Puerto Rico)','state',info.state ?? 'Puerto Rico','text',true)}
        ${field('WhatsApp con código de país','whatsapp',info.whatsapp,'tel',true)}
        ${field('Correo electrónico','email',info.email,'email',true)}
        <button>Guardar borrador y enviarme el enlace</button>
      </form>
      <p>¿Ya tienes un borrador o un menú publicado? <a href="${access}">Pide un enlace de acceso</a>.</p>`);
  }

  app.get(panel+'/empezar',(_req,res)=>privatePage(res).send(foodStartForm()));
  app.get(access,(req,res)=>{
    const type = accessType(req.query.tipo);
    const title = {service:'Crea o abre tu página de servicios',shop:'Crea o abre tu catálogo'}[type?.profile] || 'Crea o abre tu menú';
    privatePage(res).send(page(title,`<form class="card" method="post">${field('Correo electrónico','email','','email',true)}<button>Enviar enlace de acceso</button></form>`));
  });
  app.post(access,limiter,async(req,res)=>{
    privatePage(res);
    if(!sameOrigin(req)) return res.sendStatus(403);
    const email=clean(req.body?.email,254).toLowerCase();
    const type = accessType(req.query.tipo);
    const registration = type ? editors[type.profile] : {parseDraft:profile,startForm:foodStartForm};
    const createDraft = req.body?.createProfile === '1';
    const intake = type || createDraft ? registration.parseDraft(req.body) : null;
    if (createDraft && !intake) {
      const message = type
        ? 'Revisa la ubicación, lo que ofreces y tu contacto. Para EE. UU., indica tanto la ciudad como el estado.'
        : 'Revisa el nombre del negocio, la ciudad o municipio, el estado o territorio y el número de WhatsApp.';
      return res.status(400).send(registration.startForm(req.body,message));
    }
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (createDraft) {
        return res.status(400).send(registration.startForm(req.body,'Revisa el correo electrónico para que podamos enviarte el enlace.'));
      }
      return res.sendStatus(400);
    }
    const accessPath = accessFor(type);
    const confirmation = () => res.send(page('Revisa tu correo',`<p>Busca el mensaje de Planeta Boricua. Si no lo ves, revisa el correo no deseado. El enlace dura 20 minutos.</p><p><a href="${accessPath}">Corregir el correo o pedir otro enlace</a></p>`));
    if (!openDraftRegistration && !canJoin(email) && !Object.values(read()).some(truck=>truck.email===email && truck.subscription)) return confirmation();
    const secret=token();
    const requested = edit(records=>{
      let truck=Object.values(records).find(item=>item.email===email);
      if (openDraftRegistration && truck?.loginRequestedAt > Date.now()-60_000) return false;
      if(!truck){const id=randomUUID();truck=records[id]={id,email,items:[]};}
      if (intake) {
        if (type && !truck[type.profile]) truck[type.profile+'Intake'] = intake;
        if (!type && !truck.name) truck.foodIntake = intake;
      }
      Object.assign(truck,{login:hash(secret),loginKind:type?.loginKind || 'food',loginUntil:Date.now()+20*60_000,loginRequestedAt:Date.now()});
      return true;
    });
    if (!requested) return confirmation();
    try {
      await sendLink(email,origin+access+'/'+secret+(type ? '?tipo='+req.query.tipo : ''));
    } catch (error) {
      edit(records=>{
        const truck=Object.values(records).find(item=>item.email===email);
        if (truck?.login===hash(secret)) {
          delete truck.loginRequestedAt;
          delete truck.login;
        }
      });
      console.error('[PB negocios acceso]',error.code || error.name);
      return res.status(503).send(page('El correo todavía no salió',`<p>Vuelve a intentarlo. Conservamos los datos que ingresaste.</p><a href="${accessPath}">Pedir otro enlace</a>`));
    }
    return confirmation();
  });
  app.get(access+'/:token',(req,res)=>{
    privatePage(res);
    if(!/^[0-9a-f]{64}$/.test(req.params.token)) return res.sendStatus(404);
    const type = accessType(req.query.tipo);
    const label = {service:'Entrar a Servicios',shop:'Entrar a mi catálogo'}[type?.profile] || 'Entrar a mi menú';
    res.send(page('Confirma tu acceso',`<form method="post"><button>${label}</button></form>`));
  });
  app.post(access+'/:token',limiter,(req,res)=>{
    privatePage(res);
    if(!sameOrigin(req)) return res.sendStatus(403);
    const session=token();
    const type = accessType(req.query.tipo);
    const loginKind = type?.loginKind || 'food';
    const valid=edit(records=>{
      const truck=Object.values(records).find(item=>item.login===hash(req.params.token) && item.loginUntil>Date.now());
      if(!truck || (truck.loginKind || 'food')!==loginKind) return false;
      delete truck.login;
      delete truck.loginKind;
      if (type) {
        const key = type.profile+'Intake';
        if (truck[key] && !truck[type.profile]) truck[type.profile] = truck[key];
        delete truck[key];
      } else if (truck.foodIntake) {
        if (!truck.name) Object.assign(truck,truck.foodIntake);
        delete truck.foodIntake;
      }
      Object.assign(truck,{session:hash(session),sessionUntil:Date.now()+8*3_600_000,csrf:token()});
      return true;
    });
    if(!valid) return res.status(400).send(page('Enlace vencido o ya usado',`<a href="${accessFor(type)}">Solicitar otro</a>`));
    res.cookie(cookie,session,{httpOnly:true,sameSite:'lax',secure:origin.startsWith('https:'),path:base,maxAge:8*3_600_000});
    res.redirect(303,editorFor(type)+(type ? '?estado=acceso' : ''));
  });

  const photoFile = truck => path.join(file + '.photos', truck.id + '.webp');
  const hasPhoto = truck => fs.existsSync(photoFile(truck));
  const canActivate=truck=>checkoutReady() && (canJoin(truck.email) || openDraftRegistration && serviceCheckoutEnabled) && !truck.demo && !truck.subscription && truck.name && truck.city && truck.state && truck.whatsapp && (hasPhoto(truck) || truck.items.some(item=>item.available));
  function specialEditor(truck, draft = currentSpecial(truck) || {}, error = '') {
    const special = currentSpecial(truck);
    const url = truck.active && special ? origin + specialPath(truck,special) : '';
    const message = url ? `${specialPeriods[special.period].label} · ${special.title} · ${truck.name}` : '';
    return `<section class="card" id="especial"><h2>Mis especiales</h2>
      ${error ? `<p class="notice" role="alert">${esc(error)}</p>` : ''}
      <form method="post" action="${panel}/especial">${csrf(truck)}
        <label>Duración<select name="period">
          <option value="hoy" ${draft.period === 'hoy' ? 'selected' : ''}>Especial de hoy · 24 horas</option>
          <option value="semana" ${draft.period === 'semana' ? 'selected' : ''}>Especial de la semana · 7 días</option>
        </select></label>
        <label>Nombre del especial<input name="title" maxlength="100" value="${esc(draft.title)}" required></label>
        <label>Precio (opcional)<input name="price" maxlength="32" placeholder="$12" value="${esc(draft.price)}"></label>
        <label>Descripción (opcional)<textarea name="description" maxlength="350" rows="3">${esc(draft.description)}</textarea></label>
        <button>${truck.active ? 'Publicar especial' : 'Guardar especial'}</button>
      </form>
      ${url ? `<div class="special-share" data-special-share data-title="${esc(message)}">
        <label>Enlace para redes<input type="url" value="${esc(url)}" readonly></label>
        <button type="button" data-share hidden>Compartir</button>
        <button type="button" data-copy hidden>Copiar enlace</button>
        <a class="action" href="https://wa.me/?text=${encodeURIComponent(message+' '+url)}">Enviar por WhatsApp</a>
        <a class="action" href="${esc(url)}">Ver especial</a><p role="status" data-share-status></p>
      </div><script src="/js/pb-food-special-share.js" defer></script>` : ''}
      ${special && !truck.active ? '<p>El enlace estará disponible cuando actives tu menú. La duración del especial empieza en ese momento.</p>' : ''}
      ${special ? `<form method="post" action="${panel}/especial/retirar">${csrf(truck)}<button class="secondary-action">Retirar especial</button></form>` : ''}
    </section>`;
  }

  function publishControls(truck) {
    if (truck.active) {
      const url = menuPath(truck);
      return `<p>Tu menú está publicado.</p><a class="action" href="${url}">Ver mi menú público</a>
        <label>Enlace para compartir<input type="url" readonly data-service-link value="${esc(origin+url)}"></label>
        <button type="button" class="secondary-action" data-service-copy>Copiar enlace</button>
        <a class="action" href="${url}/qr">Descargar QR</a><p role="status" data-service-copy-status></p>
        <script src="/js/pb-service-onboarding.js" defer></script>`;
    }

    if (canActivate(truck)) {
      return `<form method="post" action="${panel}/activar">${csrf(truck)}
        <p>${checkoutTerms()} PB cobra $0 por pedido.</p>
        ${sellerName ? `<p>Vendedor: ${esc(sellerName)}.</p>` : ''}
        <button>Publicar</button>
        <p>Te llevamos a Stripe. Tu menú se hace público cuando se confirme el pago.</p>
      </form>`;
    }

    const message = truck.subscription ? 'Revisa el estado de tu suscripción en Gestionar suscripción.'
      : !truck.name || !truck.city || !truck.state || !truck.whatsapp ? 'Guarda primero el nombre, pueblo o ciudad, estado y WhatsApp del negocio.'
      : !hasPhoto(truck) && !truck.items.some(item=>item.available) ? 'Sube una foto del menú o guarda al menos un plato disponible.'
      : 'La publicación todavía no está disponible.';
    return `<p>${message}</p>`;
  }

  function billingControls(account, state, editor) {
    if (!billingReady || !state?.customer) return '';
    let message = '';
    if (state.subscriptionStatus === 'canceled') {
      message = 'Tu suscripción terminó. Conservamos tu borrador en el panel.';
    } else if (state.cancellationScheduled) {
      const date = state.cancelAt && new Intl.DateTimeFormat('es-PR',{dateStyle:'long',timeZone:'America/Puerto_Rico'}).format(state.cancelAt*1000);
      message = date ? `Cancelación programada. Tu suscripción termina el ${date}.` : 'Cancelación programada para el final del período actual.';
    }
    return `<form method="post" action="${editor}/facturacion">${csrf(account)}
      ${message ? `<p class="notice" role="status">${esc(message)}</p>` : ''}
      <button class="secondary-action">Gestionar facturación</button>
      ${state.subscription && state.subscriptionStatus !== 'canceled' && !state.cancellationScheduled
        ? '<button class="secondary-action" name="action" value="cancel">Cancelar suscripción</button>' : ''}
    </form>`;
  }

  function ownerPanel(truck, error = '', photoExists = hasPhoto(truck), specialDraft, specialError, notice = '') {
    const colors=Object.entries(palettes).map(([key,label])=>`<label><input type="radio" name="palette" value="${key}" ${theme(truck.palette)===key?'checked':''}> ${label} <a href="${panel}/vista-previa?paleta=${key}">Vista previa</a></label>`).join('');
    const social=Object.entries(networks).map(([key,[label]])=>field(label,key,truck.social?.[key],'url')).join('');
    const payments=methods.map(value=>`<label><input type="checkbox" name="payments" value="${value}" ${truck.payments?.includes(value)?'checked':''}> ${value}</label>`).join('');
    const items=truck.items.map(item=>`<li><a href="${panel}/plato/${item.id}">${esc(item.name)}</a> · ${money(item.cents)} ${item.available?'':'· Agotado'}</li>`).join('');
    const basics = profileFields.filter(([, key]) => ['name','whatsapp','city'].includes(key))
      .map(([label,key]) => field(key === 'whatsapp' ? 'WhatsApp' : label,key,truck[key],key === 'whatsapp' ? 'tel' : 'text',true)).join('');
    const details = profileFields.filter(([, key]) => !['name','whatsapp','city','description'].includes(key))
      .map(([label,key]) => field(label,key,key === 'state' ? truck[key] || 'Puerto Rico' : truck[key],key === 'phone' ? 'tel' : 'text')).join('');
    return page('Administra tu menú', `
      <nav aria-label="Accesos rápidos"><a href="#cocina">Cocina</a><a href="#especial">Especiales</a><a href="${panel}/cupones">Cupones</a><a href="${panel}/ventas">Ventas</a><a href="#menu">Mi menú</a><a href="${panel}/vista-previa">Vista previa</a><a href="#publicar">Publicar y compartir</a><a href="#ubicacion">Ubicación y redes</a></nav>
      ${error ? `<p class="notice" role="alert">${esc(error)}</p>` : ''}
      ${notice ? `<p class="notice" role="status">${esc(notice)}</p>` : ''}
      <section class="card" id="cocina"><h2>Estado de la cocina</h2>
        ${kitchenStatus(truck)}
        <p>Puedes cerrar temprano si ya completaste tu turno de pedidos. El horario publicado se conserva. Vuelve a abrir la cocina cuando estés listo.</p>
        <form method="post" action="${panel}/pedidos">${csrf(truck)}
          <button name="mode" value="${truck.ordersPaused ? 'abrir' : 'pausar'}">${truck.ordersPaused ? 'Abrir cocina' : 'Cerrar cocina'}</button>
        </form>
      </section>
      ${reviews.foodOwner(truck)}
      ${specialEditor(truck,specialDraft,specialError)}
      <form class="card" method="post" id="ubicacion">${csrf(truck)}<h2>Mi negocio</h2>${basics}
        <label>Sobre tu negocio (opcional)<textarea name="description" rows="4" maxlength="2000">${esc(truck.description)}</textarea></label>
        <details ${error ? 'open' : ''}><summary>Horario, ubicación y estilo</summary>${details}
        <fieldset><legend>Estilo de mi menú</legend>${colors}</fieldset>
        <fieldset><legend>Métodos de pago de los pedidos</legend>${payments}</fieldset></details>
        <fieldset><legend>Redes sociales (opcional)</legend>${social}</fieldset>
        <button>Guardar perfil</button>
      </form>
      <section class="card" id="logo"><h2>Logo de tu negocio</h2>
        ${truck.logo ? `<img class="service-logo" src="${panel}/logo" alt="Logo actual">` : ''}
        <form method="post" action="${panel}/logo" data-menu-photo data-service-image="logo">${csrf(truck)}
          <label>${truck.logo ? 'Reemplazar logo' : 'Subir logo'}<input type="file" accept="image/jpeg,image/png,image/webp" required></label>
          <input type="hidden" name="photo"><button>Guardar logo</button><p role="status" data-photo-status></p>
        </form>
        ${truck.logo ? `<form method="post" action="${panel}/logo/retirar">${csrf(truck)}<button class="secondary-action">Quitar logo</button></form>` : ''}
      </section>
      <section class="card" id="menu"><h2>Mi menú</h2>
        ${photoExists ? `<img class="menu-thumbnail" src="${panel}/foto" alt="Foto actual del menú">` : ''}
        <form method="post" action="${panel}/foto" data-menu-photo>${csrf(truck)}
          <label>${photoExists ? 'Reemplazar foto del menú' : 'Subir foto del menú'}<input type="file" accept="image/*" required></label>
          <p>Usa una foto de tu galería o una imagen de Canva. Si lo tienes en PDF, puedes subir una captura.</p>
          <input type="hidden" name="photo">
          <button>Guardar foto</button><p role="status" data-photo-status></p>
          <noscript>Activa JavaScript para subir una foto. También puedes añadir platos.</noscript>
        </form>
        <h3>Platos para pedidos</h3><ul>${items}</ul>
        <a class="action" href="${panel}/plato/nuevo">Añadir plato</a>
      </section>
      <section class="card" id="publicar"><h2>Publicar y compartir</h2>${publishControls(truck)}
        ${billingControls(truck,truck,panel)}
      </section>`);
  }

  app.get(panel,owner,(req,res)=>{
    const status = req.query.publicacion;
    let notice = '';
    if (status === 'confirmando') {
      notice = req.truck.active ? 'Tu menú ya está publicado. Puedes compartirlo y descargar el QR.'
        : 'Estamos esperando la confirmación de Stripe. Tu menú se publicará cuando se confirme el pago. Puedes recargar esta página para ver el estado.';
    }
    if (status === 'cancelada' && !req.truck.active) {
      notice = 'Tu menú sigue guardado como borrador. Puedes editarlo o volver a publicar cuando quieras.';
    }
    res.send(ownerPanel(req.truck,'',hasPhoto(req.truck),undefined,undefined,notice));
  });
  app.post(panel+'/pedidos',owner,(req,res)=>{
    const {mode} = req.body;
    if (mode !== 'pausar' && mode !== 'abrir') return res.sendStatus(400);
    update(req,truck=>{truck.ordersPaused = mode === 'pausar';});
    res.redirect(303,panel+'#cocina');
  });
  app.post(panel,owner,(req,res)=>{
    const values=profile(req.body);
    if (!values) {
      const draft = Object.fromEntries(profileFields.map(([,key,size]) => [key, clean(req.body[key],size)]));
      draft.social = Object.fromEntries(Object.keys(networks).map(key => [key, clean(req.body[key],500)]));
      draft.payments = methods.filter(value => [req.body.payments].flat().includes(value));
      draft.palette = theme(req.body.palette);
      return res.status(400).send(ownerPanel({...req.truck,...draft}, 'Revisa el nombre, pueblo, WhatsApp y los enlaces de redes. Si pusiste una dirección temporal, verifica también la fecha de fin.'));
    }
    update(req,truck=>Object.assign(truck,values));
    res.redirect(303,panel);
  });

  app.post(panel+'/especial',owner,(req,res)=>{
    const draft = {
      period:clean(req.body.period,10), title:clean(req.body.title,100),
      price:clean(req.body.price,32), description:clean(req.body.description,350)
    };
    if (!draft.title || !Object.hasOwn(specialPeriods,draft.period)) {
      return res.status(400).send(ownerPanel(req.truck,'',hasPhoto(req.truck),draft,'Escribe el nombre del especial y escoge cuánto tiempo quieres mostrarlo.'));
    }
    update(req,truck=>{
      const previous = currentSpecial(truck);
      const sameSpecial = previous && previous.period === draft.period && previous.title === draft.title;
      truck.special = {
        ...draft, id:sameSpecial ? previous.id : randomUUID(),
        expiresAt:sameSpecial ? previous.expiresAt : truck.active ? Date.now()+specialPeriods[draft.period].days*86_400_000 : null
      };
    });
    res.redirect(303,panel+'#especial');
  });
  app.post(panel+'/especial/retirar',owner,(req,res)=>{
    update(req,truck=>{delete truck.special;});
    res.redirect(303,panel+'#especial');
  });

  function sendPhoto(truck, res) {
    if (!hasPhoto(truck)) return res.sendStatus(404);
    res.set('Cache-Control','no-store').type('webp').sendFile(path.resolve(photoFile(truck)));
  }

  const logoFile = truck => path.resolve(file+'.photos',truck.id+'-logo.webp');
  const sendLogo = (truck,res) => truck.logo
    ? res.set('Cache-Control','no-store').type('webp').sendFile(logoFile(truck))
    : res.sendStatus(404);
  app.get(panel+'/logo',owner,(req,res)=>sendLogo(req.truck,res));
  app.get(directory+'/:id/logo',(req,res)=>{
    const truck = read()[req.params.id];
    return truck?.active ? sendLogo(truck,res) : res.sendStatus(404);
  });
  app.post(panel+'/logo/retirar',owner,(req,res)=>{
    update(req,truck=>{delete truck.logo;});
    res.redirect(303,panel+'#logo');
  });
  app.get(panel+'/foto',owner,(req,res)=>sendPhoto(req.truck,res));
  app.post([panel+'/foto',panel+'/logo'],owner,async(req,res)=>{
    const logo = req.path.endsWith('/logo');
    const encoded = clean(req.body.photo, 2_000_001);
    if (!encoded || encoded.length > 2_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) {
      return res.status(400).send(ownerPanel(req.truck, 'Escoge una imagen más pequeña y vuelve a subirla.'));
    }
    let image;
    try {
      const source = sharp(Buffer.from(encoded,'base64'), {limitInputPixels:6_000_000});
      const {format} = await source.metadata();
      if (!['jpeg','png','webp'].includes(format)) throw new Error('Formato no admitido');
      image = await source.rotate().resize({width:logo ? 600 : 1800,height:logo ? 600 : 2200,fit:'inside',withoutEnlargement:true}).webp({quality:86}).toBuffer();
    } catch {
      return res.status(400).send(ownerPanel(req.truck, 'No pudimos abrir la imagen. Prueba con una foto o captura JPG, PNG o WebP.'));
    }
    const target = logo ? logoFile(req.truck) : photoFile(req.truck);
    const temporary = target + '.' + randomUUID() + '.tmp';
    await fs.promises.mkdir(path.dirname(target), {recursive:true});
    try {
      await fs.promises.writeFile(temporary,image,{mode:0o600});
      await fs.promises.rename(temporary,target);
    } finally {
      await fs.promises.rm(temporary,{force:true});
    }
    if (logo) update(req,truck=>{truck.logo=true;});
    res.redirect(303,panel+(logo ? '#logo' : '#menu'));
  });
  app.get(panel+'/vista-previa',owner,(req,res)=>{
    const truck = req.truck;
    const actions = `<section class="card"><h2>Vista previa privada</h2>
      <p>Así se verá tu menú cuando lo compartas.</p>
      <a class="action" href="${panel}">Seguir editando</a>
      ${publishControls(truck)}
    </section>`;
    res.send(renderMenu(truck,true,req.query.paleta ?? truck.palette,hasPhoto(truck) ? panel+'/foto' : '','',actions));
  });
  app.get(panel+'/plato/:id',owner,(req,res)=>{
    const item=req.params.id==='nuevo'?{}:req.truck.items.find(row=>row.id===req.params.id);
    if(!item) return res.sendStatus(404);
    res.send(page(item.id?'Editar plato':'Añadir plato',`<form class="card" method="post">${csrf(req.truck)}${field('Nombre','name',item.name,'text',true)}${field('Descripción','description',item.description)}${field('Precio en dólares','price',item.id?(item.cents/100).toFixed(2):'','text',true)}<label>Categoría<select name="category">${categories.map(value=>`<option ${item.category===value?'selected':''}>${value}</option>`).join('')}</select></label><label><input type="checkbox" name="available" ${item.available===false?'':'checked'}> Disponible</label><button>Guardar plato</button> <button name="next" value="1">Guardar y añadir otro</button> ${item.id?'<button name="remove" value="1" formnovalidate>Eliminar plato</button>':''}</form>`));
  });
  app.post(panel+'/plato/:id',owner,(req,res)=>{
    const {id}=req.params,{category,available,remove}=req.body;
    if(id!=='nuevo' && !req.truck.items.some(row=>row.id===id)) return res.sendStatus(404);
    const name=clean(req.body.name,100),price=clean(req.body.price,12);
    if(remove!=='1' && (!name || !categories.includes(category) || !/^\d{1,5}(\.\d{1,2})?$/.test(price))) return res.sendStatus(400);
    if(id==='nuevo' && req.truck.items.length>=120) return res.sendStatus(409);
    update(req,truck=>{
      const index=truck.items.findIndex(row=>row.id===id);
      if(remove==='1'){if(index>=0) truck.items.splice(index,1);return;}
      const item={id:index<0?randomUUID():id,name,category,description:clean(req.body.description,400),cents:Math.round(Number(price)*100),available:available==='on'};
      if(index<0) truck.items.push(item);
      else truck.items[index]=item;
    });
    res.redirect(303,req.body.next === '1' ? panel+'/plato/nuevo' : panel+'#menu');
  });

  for (const type of [null,...pageTypes]) {
    const editor = editorFor(type);
    const title = type?.profile==='shop' ? 'catálogo' : 'página de servicios';
    app.post(editor+'/activar',owner,async(req,res)=>{
      const truck=req.truck;
      const state=type ? truck[type.billing] || {} : truck;
      const eligible=type
        ? checkoutReady() && serviceCheckoutEnabled && !truck.demo && !truck[type.courtesy] && !state.subscription && !state.hold && servicePages.complete(truck[type.profile])
        : canActivate(truck);
      if (!eligible) return res.sendStatus(409);
      const key=type ? 'estado' : 'publicacion';
      if (type && !update(req,record=>{
        const current=record[type.billing] || {};
        if (record[type.courtesy] || current.subscription || current.hold ||
            (current.checkoutPendingAt && current.checkoutPendingAt>Date.now()-60_000)) return false;
        record[type.billing]={...current,checkoutPendingAt:Date.now()};
        return true;
      })) return res.redirect(303,editor+'?estado=confirmando');
      let step = 'catalog';
      try {
        const promo = promoActive();
        await verifyCatalog(promo);
        step = 'retrieve-session';
        let session=state.checkout && await stripe.checkout.sessions.retrieve(state.checkout);
        if(session?.status==='complete') return res.redirect(303,editor+'?'+key+'=confirmando');
        if(session?.status==='open' && (Boolean(session.metadata?.pbFreeSetup==='true')!==promo ||
          (session.metadata?.pbSellerDisplay || '')!==sellerName)){
          step = 'expire-session';
          await stripe.checkout.sessions.expire(session.id);
          session=null;
        }
        if(session?.status!=='open'){
          const metadata=type ? {[type.profile==='shop' ? 'pbShopPage' : 'pbServicePage']:truck.id} : {pbFoodTruck:truck.id};
          if (promo) metadata.pbFreeSetup='true';
          if (sellerName) metadata.pbSellerDisplay=sellerName;
          step = 'create-session';
          session=await stripe.checkout.sessions.create({
            mode:'subscription',customer_email:truck.email,locale:'es',client_reference_id:truck.id,
            integration_identifier:'pb-food-hzrmyqvk',
            ...(billing.taxMode === 'automatic' ? {automatic_tax:{enabled:true},billing_address_collection:'required'} : {}),
            ...(sellerName ? {branding_settings:{display_name:sellerName}} : {}),
            ...((type || sellerName) ? {custom_text:{submit:{message:[
              type ? `Activa tu ${title} de Planeta Boricua.` : '',
              sellerName ? 'Vendedor: '+sellerName+'.' : '',
              checkoutTerms(promo)
            ].filter(Boolean).join(' ')}}} : {}),
            line_items:[...(promo ? [] : [{price:billing.setup,quantity:1}]),{price:billing.monthly,quantity:1}],
            subscription_data:{...(promo ? {} : {trial_period_days:30}),metadata},metadata,
            success_url:origin+editor+'?'+key+'=confirmando',cancel_url:origin+editor+'?'+key+'=cancelada'
          },{idempotencyKey:('pb-'+(type?.profile || 'food')+'-')+truck.id+'-'+(state.checkout || 'initial')+(promo ? '-free-setup' : '')+(sellerName ? '-'+hash(sellerName).slice(0,12) : '')});
          update(req,record=>{
            if (type) record[type.billing]={...record[type.billing],checkout:session.id};
            else record.checkout=session.id;
          });
        }
        return res.redirect(303,session.url);
      } catch (error) {
        if (!type) throw error;
        logCheckoutError(type.profile,step,error);
        return res.redirect(303,editor+'?estado=pago-no-disponible');
      } finally {
        if (type) update(req,record=>{delete record[type.billing].checkoutPendingAt;});
      }
    });
    app.post(editor+'/facturacion',owner,async(req,res)=>{
      const state=type ? req.truck[type.billing] : req.truck;
      if(!billingReady || !state?.customer) return res.sendStatus(409);
      const returnUrl = origin+editor+(type ? '#publicacion' : '#publicar');
      const flow = req.body.action === 'cancel' && state.subscription &&
        state.subscriptionStatus !== 'canceled' && !state.cancellationScheduled
        ? {type:'subscription_cancel',subscription_cancel:{subscription:state.subscription}} : undefined;
      try {
        const session=await stripe.billingPortal.sessions.create({
          customer:state.customer,return_url:returnUrl,configuration:billing.portal || undefined,
          locale:'es',flow_data:flow
        });
        return res.redirect(303,session.url);
      } catch (error) {
        logCheckoutError(type?.profile || 'food','billing-portal',error);
        return res.status(503).send(page('Facturación no disponible',`<p>El portal de Stripe no abrió. Intenta de nuevo o escribe a <a href="mailto:masboricuaqueunmofongo@gmail.com">Planeta Boricua</a> si necesitas cancelar tu renovación.</p><p><a href="${returnUrl}">Volver a mi panel</a></p>`));
      }
    });
  }
  function matchProfile(records, matches) {
    for (const type of pageTypes) {
      const account = records.find(record=>matches(record,type));
      if (account) return {type,account};
    }
    return null;
  }
  const riskEvents = ['charge.dispute.created','charge.refunded','radar.early_fraud_warning.created'];
  const checkoutEvents = ['checkout.session.completed','checkout.session.async_payment_succeeded'];
  const subscriptionEvents = ['customer.subscription.updated','customer.subscription.deleted'];
  const invoiceEvents = ['invoice.paid','invoice.payment_failed'];
  webhookRouter.post(base+'/stripe-webhook',rawBody,async(req,res)=>{
    if(!billingReady) return res.sendStatus(404);
    let event;
    try { event=stripe.webhooks.constructEvent(req.body,req.get('stripe-signature'),billing.webhook); }
    catch { return res.sendStatus(400); }
    if (billing.live !== undefined && event.livemode !== billing.live) return res.sendStatus(400);
    const object=event.data.object, records=Object.values(read());

    if (riskEvents.includes(event.type)) {
      // Checkout creates a dedicated Stripe Customer for each new food truck.
      const charge=event.type==='charge.refunded' ? object : await stripe.charges.retrieve(stripeId(object.charge));
      const customerId=stripeId(charge.customer);
      const profile = customerId && matchProfile(records,(record,type)=>record[type.billing]?.customer===customerId);
      if (profile) {
        edit(list=>{
          const state=list[profile.account.id][profile.type.billing];
          state.hold={event:event.id,type:event.type};
        });
        return res.sendStatus(200);
      }
      const truck=records.find(record=>record.customer && record.customer===customerId);
      if (truck) {
        edit(list=>{
          const record=list[truck.id];
          if (record.billingAlert?.event === event.id) return;
          record.billingAlert={event:event.id,type:event.type,charge:charge.id,at:event.created};
          console.warn('[PB food billing review]',event.type,truck.id,charge.id);
        });
      }
      return res.sendStatus(200);
    }

    const checkout=checkoutEvents.includes(event.type);
    const subscription=subscriptionEvents.includes(event.type);
    const invoice=invoiceEvents.includes(event.type);
    const subscriptionId=checkout ? stripeId(object.subscription) : subscription ? object.id : invoice ? invoiceSubscription(object) : null;
    if (!subscriptionId) return res.sendStatus(200);
    const profile = matchProfile(records,(record,type)=>checkout
      ? record[type.billing]?.checkout===object.id
      : record[type.billing]?.subscription===subscriptionId);
    const truck=profile?.account || (checkout
      ? records.find(record=>record.checkout===object.id)
      : records.find(record=>record.subscription===subscriptionId));
    if (!truck || (checkout && object.payment_status!=='paid')) return res.sendStatus(200);

    const current=await stripe.subscriptions.retrieve(subscriptionId);
    const customer=stripeId(current.customer) || stripeId(object.customer);
    if (billing.account && (!customer || customer !== stripeId(object.customer) ||
        !current.items?.data?.some(item=>stripeId(item.price)===billing.monthly))) return res.sendStatus(400);

    edit(list=>{
      const record=list[truck.id];
      const active=['active','trialing'].includes(current.status);
      const monthlyItem = current.items?.data?.find(item=>stripeId(item.price)===billing.monthly);
      const cancellationScheduled = current.status !== 'canceled' && Boolean(current.cancel_at || current.cancel_at_period_end);
      const cancelAt = cancellationScheduled ? (current.cancel_at || monthlyItem?.current_period_end || current.current_period_end || current.trial_end || null) : null;
      const subscriptionState = {subscription:current.id,customer,active,subscriptionStatus:current.status,cancellationScheduled,cancelAt};
      if (profile) {
        const {type} = profile;
        const state=record[type.billing];
        if (state.subscription && state.subscription!==current.id) return;
        if (state.subscriptionStatus==='canceled' && current.status!=='canceled') return;
        if (checkout && state.checkout!==object.id) return;
        if (checkout && !state.subscription && servicePages.complete(record[type.profile])) {
          record[type.published]={...record[type.profile]};
        }
        Object.assign(state,subscriptionState,{trialEnd:current.trial_end || state.trialEnd || null});
        return;
      }
      if (record.subscription && record.subscription !== current.id) return;
      if (record.subscriptionStatus==='canceled' && current.status!=='canceled') return;
      Object.assign(record,subscriptionState);
      startSpecial(record);
    });
    res.sendStatus(200);
  });

  app.get(directory,(req,res)=>{
    if (process.env.PB_FOOD_DIRECTORY_ENABLED !== 'true') return res.redirect(302,base+'#tipos');
    res.send(renderDirectory(Object.values(read()),req.query));
  });
  app.get(directory+'/:id',(req,res)=>{
    const truck=read()[req.params.id];
    if(!truck?.active) return res.sendStatus(404);
    res.set('Cache-Control','no-store').send(renderMenu(truck,false,truck.palette,hasPhoto(truck) ? directory+'/'+truck.id+'/foto' : '',publicOffer(truck)+reviews.publicSection(truck,'food')));
  });
  app.get(directory+'/:id/especial/:specialId',(req,res)=>{
    const truck = read()[req.params.id];
    if (!truck?.active) return res.sendStatus(404);
    res.set('Cache-Control','no-store');
    const special = currentSpecial(truck);
    const back = `<a class="action" href="${menuPath(truck)}">Ver el menú y la ubicación</a>`;
    if (!special || special.id !== req.params.specialId) {
      return res.status(410).send(page('Este especial ya terminó',back,truck.palette));
    }
    const title = `${special.title} · ${truck.name}`;
    const description = [specialPeriods[special.period].label,special.price,special.description].filter(Boolean).join(' · ');
    const message = encodeURIComponent('Hola, me interesa el especial: '+special.title);
    const contact = truck.whatsapp && !truck.ordersPaused ? `<a class="action" href="https://wa.me/${esc(truck.whatsapp)}?text=${message}">Preguntar por WhatsApp</a>` : '';
    res.send(page(title,`${kitchenStatus(truck)}<p class="special-label">${specialPeriods[special.period].label}</p>
      ${special.description ? `<p class="special-description">${esc(special.description)}</p>` : ''}
      ${special.price ? `<p><strong>${esc(special.price)}</strong></p>` : ''}
      <nav aria-label="Opciones del especial">${contact}${back}</nav>`,truck.palette,{description,url:origin+specialPath(truck,special)}));
  });
  app.get(directory+'/:id/foto',(req,res)=>{
    const truck=read()[req.params.id];
    if (!truck?.active) return res.sendStatus(404);
    sendPhoto(truck,res);
  });
  app.get(directory+'/:id/qr',async(req,res)=>{
    const truck=read()[req.params.id];
    if(!truck?.active) return res.sendStatus(404);
    res.set('Cache-Control','no-store').attachment('menu-pb.png').type('png').send(await QRCode.toBuffer(origin+directory+'/'+truck.id,{width:640}));
  });
  return {
    publicCheckoutTerms,
    publicForTown(town) {
      return publishedBusinesses(town);
    },
    publicForUSA() {
      return publishedBusinesses();
    },
  };

  function publishedBusinesses(town) {
    const cards = [];
    for (const account of Object.values(read())) {
      if (account.demo) continue;
      const state = stateNames.get(locationKey(account.state));
      const foodLocation = town
        ? puertoRico.has(locationKey(account.state)) && townSlugs.get(locationKey(account.city))===town
        : state && locationKey(account.city);
      if (account.active && foodLocation) {
        const href = menuPath(account);
        const image = account.logo ? href+'/logo' : hasPhoto(account) ? href+'/foto' : '';
        cards.push({href,name:account.name,category:'comida',state,city:account.city,description:account.description || '',photos:image ? [{url:image,alt:''}] : []});
      }
      for (const type of pageTypes) {
        const profile = servicePages.publishedProfile(account,type);
        if (!profile) continue;
        const location = profile.town || townSlugs.get(locationKey(profile.area));
        if (town ? profile.usState || location!==town : !Object.hasOwn(usStates,profile.usState) || !locationKey(profile.usCity)) continue;
        const href = type.publicBase+'/'+encodeURIComponent(account.id);
        const photo = profile.gallery?.[0]?.id || profile.products?.find(product=>product.photo)?.photo || (profile.gallery ? null : profile.photo);
        const image = profile.logo ? href+'/logo' : photo ? href+'/trabajos/'+encodeURIComponent(photo) : '';
        const category = type.profile==='service' && profile.category==='professional' ? 'professional' : type.profile;
        cards.push({href,name:profile.name,category,state:usStates[profile.usState],city:profile.usCity,description:profile.description || profile.work || '',photos:image ? [{url:image,alt:''}] : []});
      }
    }
    return cards;
  }

};
