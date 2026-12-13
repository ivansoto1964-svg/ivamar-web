const {categories,regions,readableCode} = require('./domain');

const esc = value => String(value ?? '').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localized = (row,key,lang) => row?.[key+'_'+lang] || row?.[key+'_es'] || row?.[key+'_en'] || '';
const labels = {
  email:['Correo electrónico','Email'], password:['Contraseña','Password'], name:['Nombre del comercio','Business name'], city:['Ciudad o municipio','City'],
  region:['Región','Region'], website:['Sitio web (opcional)','Website (optional)'], category:['Categoría','Category'], kind:['Tipo','Type'],
  title:['Título','Title'], description:['Descripción y condiciones','Description and terms'], discount:['Etiqueta de ahorro (p. ej., 15% o $5)','Savings label (e.g. 15% or $5)'],
  url:['Enlace HTTPS','HTTPS link'], starts_at:['Comienza','Starts'], ends_at:['Vence','Ends'], claim_limit:['Cupones disponibles','Coupon limit'],
  image:['URL HTTPS de la imagen (opcional)','HTTPS image URL (optional)'], provider:['Proveedor de afiliados','Affiliate partner'], position:['Orden','Order'],
  collection_id:['Colección','Collection'], code:['Código del cupón','Coupon code'], deal:['Oferta','Deal'], coupon:['Cupón QR','QR coupon']
};
const states = {
  closed:['Reclamos cerrados','Claims closed'], pending:['En revisión','In review'], approved:['Aprobado','Approved'], published:['Publicado','Published'],
  rejected:['Rechazado','Rejected'], suspended:['Suspendido','Suspended'], archived:['Archivado','Archived'],
  active:['Visible','Visible'], inactive:['Oculto','Hidden']
};
const label = (v,key) => (labels[key] || [key,key])[v.lang==='en'?1:0];
const status = (v,key) => (states[key] || [key,key])[v.lang==='en'?1:0];

function ui(req,base) {
  const parsed = new URL(req.originalUrl,'https://savvo.invalid');
  const lang = parsed.searchParams.get('lang')==='en' ? 'en' : 'es';
  const t = (es,en) => lang==='en' ? en : es;
  const href = (pathname='/',params={}) => {
    const url = new URL(pathname,'https://savvo.invalid');
    for (const [key,value] of Object.entries(params)) if (value !== '' && value != null) url.searchParams.set(key,value);
    if (lang==='en') url.searchParams.set('lang','en');
    return base+url.pathname+url.search+url.hash;
  };
  if (lang==='en') parsed.searchParams.delete('lang');
  else parsed.searchParams.set('lang','en');
  const languageHref = parsed.pathname+parsed.search;
  return {
    t,lang,href,languageHref,user:req.account,csrf:req.csrfToken,
    n: value => new Intl.NumberFormat(lang==='en'?'en-US':'es-PR').format(Number(value)),
    date: value => new Intl.DateTimeFormat(lang==='en'?'en-US':'es-PR',{dateStyle:'medium',timeStyle:'short',timeZone:'America/Puerto_Rico'}).format(new Date(value)),
    image: value => value?.startsWith('/images/') ? base+value : value,
    key: (row,key) => localized(row,key,lang)
  };
}
const formToken = v => `<input type="hidden" name="_csrf" value="${esc(v.csrf)}">`;
const mark = '<span class="mark" aria-hidden="true">S</span><span>Savvo<span class="dot">.</span></span>';
function page(v,title,body,{privatePage=false,description=v.t('Selecciones de productos, ofertas locales y cupones QR.','Curated products, local deals and QR coupons.')}={}) {
  const {t,href} = v;
  const linkedPanel = v.user?.role==='admin' ? '/admin' : '/merchant';
  return `<!doctype html><html lang="${v.lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(description)}">${privatePage?'<meta name="robots" content="noindex,nofollow">':''}<title>${esc(title)} · Savvo</title><link rel="stylesheet" href="${href('/assets/savvo.css')}"></head><body>
  <a class="skip" href="#content">${t('Ir al contenido','Skip to content')}</a>
  <header class="top"><div class="shell top-inner"><a class="brand" href="${href('/')}" aria-label="Savvo">${mark}</a>
  <nav aria-label="${t('Navegación principal','Main navigation')}">
    <a href="${href('/collections')}">${t('Colecciones','Collections')}</a><a href="${href('/offers')}">${t('Ofertas locales','Local deals')}</a><a href="${href(v.user?linkedPanel:'/business')}">${v.user?t('Mi panel','Dashboard'):t('Para comercios','For businesses')}</a>
  </nav>
  <a class="language" href="${esc(v.languageHref)}" lang="${t('en','es')}">${t('English','Español')}</a></div></header>
  <main id="content" class="shell">${body}</main>
  <footer class="footer"><div class="shell footer-inner"><a class="brand" href="${href('/')}" aria-label="Savvo">${mark}</a><nav aria-label="${t('Más enlaces','More links')}"><a href="${href('/privacy')}">${t('Privacidad','Privacy')}</a><a href="${href('/business')}">${t('Comercios','Businesses')}</a><a href="${href('/admin')}">${t('Administración','Administration')}</a></nav></div></footer>
  </body></html>`;
}
const head = (title,subtitle='') => `<div class="section-head"><h1>${esc(title)}</h1>${subtitle?`<p>${esc(subtitle)}</p>`:''}</div>`;
const callout = (text,alert=false) => `<p class="notice${alert?' danger':''}" role="${alert?'alert':'status'}">${esc(text)}</p>`;
const button = (href,text,style='') => `<a class="button ${style}" href="${esc(href)}">${esc(text)}</a>`;
function options(values,v,selected='') {
  return Object.entries(values).map(([key,names])=>`<option value="${esc(key)}"${key===selected?' selected':''}>${esc(names[v.lang==='en'?1:0])}</option>`).join('');
}
const badge = (v,value) => `<span class="status status-${esc(value)}">${esc(status(v,value))}</span>`;
function disclosure(v) {
  return `<p class="disclosure">${v.t('Enlaces afiliados. Como afiliado de Amazon, Savvo recibe ingresos por compras elegibles.','Affiliate links. As an Amazon Associate, Savvo earns from qualifying purchases.')}</p>`;
}
function media(v,row) {
  return row.image ? `<img src="${esc(v.image(row.image))}" alt="" width="384" height="384" loading="lazy" decoding="async">` : '';
}
function collections(v,rows) {
  return `<div class="cards collections">${rows.map(row=>`<a class="tile" href="${v.href('/collections/'+row.id)}">
    ${media(v,row)}<div class="tile-copy"><h3>${esc(v.key(row,'title'))}</h3><p>${esc(v.key(row,'description'))}</p><span class="arrow" aria-hidden="true">→</span></div></a>`).join('')}</div>`;
}
function catalogEmpty(v) {
  return `<div class="empty"><h3>${v.t('Pronto habrá más ofertas','More deals are on the way')}</h3><p>${v.t('Los comercios pueden registrar su negocio y enviar su primera oferta.','Businesses can register and submit their first deal.')}</p>${button(v.href('/business'),v.t('Registrar mi comercio','Register my business'),'secondary')}</div>`;
}
function offerCard(v,row) {
  const q = row.kind==='coupon';
  return `<article class="offer-tile">
    <div class="offer-meta"><span>${esc(label(v,row.kind))}</span>${row.discount?`<strong>${esc(row.discount)}</strong>`:''}</div>
    <h3><a href="${v.href('/offers/'+row.id)}">${esc(v.key(row,'title'))}</a></h3>
    <p>${esc(row.name)} · ${esc(row.city)}</p>
    <a class="arrow-link" href="${v.href('/offers/'+row.id)}">${q?v.t('Ver cupón','View coupon'):v.t('Ver oferta','View deal')} <span aria-hidden="true">→</span></a>
  </article>`;
}
function home(v,rows,offers) {
  const {t,href} = v;
  return page(v,t('Compra con intención','Shop with intention'),`
    <section class="hero"><div class="hero-copy"><h1>${t('Compra mejor.<br><em>Ahorra a tu manera.</em>','Shop smarter.<br><em>Save your way.</em>')}</h1>
    <p>${t('Selecciones para tu día a día, ofertas de comercios cercanos y cupones que puedes llevar en el celular.','Thoughtful finds, deals from local businesses and coupons you can keep on your phone.')}</p>
    <div class="actions">${button(href('/collections'),t('Explorar colecciones','Explore collections'))}${button(href('/offers'),t('Ver ofertas locales','Find local deals'),'secondary')}</div></div>
    <div class="hero-picture"><img src="${href('/images/hero.webp')}" alt="" width="960" height="640" fetchpriority="high"></div></section>
    <section class="section" aria-labelledby="home-collections"><div class="section-row"><h2 id="home-collections">${t('Encuentra lo que buscas','Find what fits')}</h2><a class="arrow-link" href="${href('/collections')}">${t('Todas las colecciones','All collections')} →</a></div>
      ${collections(v,rows)}${disclosure(v)}
    </section>
    <section class="section" aria-labelledby="home-deals"><div class="section-row"><h2 id="home-deals">${t('Ofertas cerca de ti','Deals near you')}</h2><a class="arrow-link" href="${href('/offers')}">${t('Ver todas','View all')} →</a></div>
    ${offers.length?`<div class="cards">${offers.map(row=>offerCard(v,row)).join('')}</div>`:catalogEmpty(v)}
    </section>`);
}
function collectionIndex(v,rows,store) {
  return page(v,v.t('Colecciones','Collections'),head(v.t('Colecciones','Collections'),v.t('Productos y listas seleccionados por tema.','Curated products and lists, organized by topic.'))+`
    ${collections(v,rows)}${disclosure(v)}
    ${store?button(v.href('/out/storefront'),v.t('Ver tienda completa en Amazon','Open the Amazon storefront'),'secondary'):''}`);
}
function collectionDetail(v,row,items) {
  return page(v,v.key(row,'title'),`<a class="back" href="${v.href('/collections')}">← ${v.t('Colecciones','Collections')}</a>
  <div class="detail">${media(v,row)}<div>${head(v.key(row,'title'),v.key(row,'description'))}
  ${row.affiliate || items.some(item=>item.affiliate)?disclosure(v):''}
  ${row.url?button(v.href('/out/c/'+row.id),row.provider==='amazon'?v.t('Ver lista en Amazon','View the Amazon list'):v.t('Abrir selección','Open collection')):''}</div></div>
  ${items.length?`<section class="section"><h2>${v.t('Productos','Products')}</h2><div class="cards products">${items.map(item=>`<article class="tile">${media(v,item)}
  <div class="tile-copy"><h3>${esc(v.key(item,'title'))}</h3><p>${esc(v.key(item,'description'))}</p><a class="arrow-link" href="${v.href('/out/p/'+item.id)}" rel="${item.affiliate?'sponsored':'nofollow'}">${item.affiliate?v.t('Ver producto · enlace afiliado','View product · affiliate link'):v.t('Ver producto','View product')} →</a></div></article>`).join('')}</div></section>`:''}`);
}
function offerIndex(v,rows,filters,more) {
  const {t,href} = v;
  const next = {q:filters.q,category:filters.category,region:filters.region,page:filters.page+1};
  const prev = {...next,page:filters.page-1};
  return page(v,t('Ofertas locales','Local deals'),head(t('Ofertas locales','Local deals'),t('Encuentra promociones y cupones por ciudad o categoría.','Find promotions and coupons by city or category.'))+`
  <form class="filters" action="${href('/offers')}" method="get">
    <input type="hidden" name="lang" value="${v.lang}"><label>${t('Buscar','Search')}<input name="q" type="search" maxlength="80" value="${esc(filters.q)}" placeholder="${t('Ciudad, comercio o producto','City, business or product')}"></label>
    <label>${t('Categoría','Category')}<select name="category"><option value="">${t('Todas','All')}</option>${options(categories,v,filters.category)}</select></label>
    <label>${t('Región','Region')}<select name="region"><option value="">${t('Todas','All')}</option>${options(regions,v,filters.region)}</select></label><button>${t('Buscar','Search')}</button>
  </form>
  ${rows.length?`<div class="cards">${rows.map(row=>offerCard(v,row)).join('')}</div>`:
    filters.q||filters.category||filters.region?`<div class="empty"><p>${t('No hay ofertas que coincidan con esos filtros.','No deals match these filters.')}</p>${button(href('/offers'),t('Quitar filtros','Clear filters'),'secondary')}</div>`:catalogEmpty(v)}
  ${(filters.page>1||more)?`<nav class="actions pagination" aria-label="${t('Páginas de ofertas','Deal pages')}">${filters.page>1?button(href('/offers',prev),t('Anterior','Previous'),'secondary'):''}${more?button(href('/offers',next),t('Siguiente','Next'),'secondary'):''}</nav>`:''}`);
}
function offerDetail(v,row,existing) {
  const {t,href} = v;
  const avail = Number(row.claim_limit)-Number(row.claims);
  return page(v,v.key(row,'title'),`<a class="back" href="${href('/offers')}">← ${t('Ofertas locales','Local deals')}</a><section class="paper narrow">
    <div class="offer-meta"><span>${label(v,row.kind)}</span>${row.discount?`<strong>${esc(row.discount)}</strong>`:''}</div>
    ${head(v.key(row,'title'))}<p><a href="${href('/shops/'+row.slug)}">${esc(row.name)}</a> · ${esc(row.city)}</p>
    <p class="multiline">${esc(v.key(row,'description'))}</p><p class="muted">${t('Vence el','Ends')} ${v.date(row.ends_at)} · ${t('hora de Puerto Rico','Puerto Rico time')}</p>
    ${row.kind==='coupon'?(existing?button(href('/coupon/'+existing.code),t('Ver mi cupón','View my coupon')):
      avail>0?`<p>${v.n(avail)} ${t('cupones disponibles','coupons available')}</p><form method="post" action="${href('/offers/'+row.id+'/claim')}">${formToken(v)}<button>${t('Reclamar cupón','Claim coupon')}</button></form>`:callout(t('Cupones agotados.','All coupons have been claimed.'))):''}
    ${row.url?`<a class="arrow-link" href="${esc(row.url)}" target="_blank" rel="nofollow noopener">${t('Ver con el comercio','See with the business')} ↗</a>`:''}</section>`);
}
function coupon(v,row,usable) {
  const {t,href} = v;
  return page(v,t('Tu cupón','Your coupon'),`<div class="paper narrow"><h1>${t('Tu cupón','Your coupon')}</h1>
  <h2>${esc(v.key(row,'title'))}</h2><p>${esc(row.name)} · ${esc(row.city)}</p>
  ${usable?`<p>${t('Presenta este QR en el comercio. Es de un solo uso.','Show this QR at the business. It can be used once.')}</p>
  <img class="qr" width="248" height="248" src="${href('/coupon/'+row.code+'/qr.png')}" alt="${t('QR para que el comercio valide el cupón','QR for the business to validate the coupon')}">
  <p class="code">${esc(readableCode(row.code))}</p><p>${t('Vence el','Expires')} ${v.date(row.ends_at)} · ${t('hora de Puerto Rico','Puerto Rico time')}</p>`:
  callout(row.redeemed_at?t('Este cupón ya se canjeó.','This coupon was already redeemed.'):t('Este cupón venció o la oferta fue retirada.','This coupon expired or the offer was withdrawn.'))}
  </div>`,{privatePage:true});
}
function error(v,message,back='/') {
  return page(v,v.t('Savvo','Savvo'),`<div class="paper narrow">${head(v.t('Revisa este paso','Check this step'))}${callout(message,true)}${button(v.href(back),v.t('Volver','Go back'),'secondary')}</div>`,{privatePage:true});
}

module.exports = {ui,esc,head,page,button,callout,formToken,options,states,status,badge,label,localized,home,collectionIndex,collectionDetail,offerIndex,offerDetail,offerCard,coupon,error};
