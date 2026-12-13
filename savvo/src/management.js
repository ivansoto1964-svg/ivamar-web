const {categories,regions,readableCode} = require('./domain');
const {esc,head,page,button,formToken,options,badge,label,callout} = require('./views');
const txt = (v,es,en) => v.t(es,en);
const input = (v,key,value='', {type='text',max=100,required=true,extra=''}={}) =>
  `<label>${esc(label(v,key))}<input name="${key}" type="${type}" value="${esc(value)}" maxlength="${max}"${required?' required':''} ${extra}></label>`;
const select = (v,key,values,selected) => `<label>${esc(label(v,key))}<select name="${key}">${options(values,v,selected)}</select></label>`;
const area = (title,key,value='',required=true) => `<label>${esc(title)}<textarea name="${key}" maxlength="700"${required?' required':''}>${esc(value)}</textarea></label>`;
const profile = (v,b={}) => `
  ${input(v,'name',b.name)}${input(v,'city',b.city,{max:80})}${select(v,'region',regions,b.region || 'PR')}
  ${input(v,'website',b.website,{type:'url',max:900,required:false})}
  ${area(v.t('Descripción del comercio (ES)','Business description (ES)'),'description_es',b.description_es,false)}
  ${area(v.t('Descripción del comercio (EN)','Business description (EN)'),'description_en',b.description_en,false)}`;
function bilingual(v,b={}) {
  return ['es','en'].map(lang=>`<fieldset><legend>${lang==='es'?'Español':'English'}</legend>
    <label>${label(v,'title')}<input name="title_${lang}" maxlength="100" value="${esc(b['title_'+lang])}" required></label>
    ${area(label(v,'description'),'description_'+lang,b['description_'+lang])}</fieldset>`).join('');
}
function sessionForm(v,mode,next='',notice='') {
  const {t,href} = v;
  const signup = mode==='register';
  const setup = mode==='setup';
  const title = signup?t('Registra tu comercio','Register your business'):setup?t('Configura la administración','Set up administration'):t('Inicia sesión','Sign in');
  const action = signup?'/register':setup?'/admin/setup':'/login';
  const path = href(action,next?{next}:undefined);
  return page(v,title,`<section class="paper form-page">${head(title,signup?t('Envía tus datos para revisión y empieza a preparar tu primera oferta.','Submit your business for review and start your first deal.'):setup?t('Crea la primera cuenta administradora de Savvo.','Create the first Savvo administrator account.'):'')}
    ${notice?callout(notice,true):''}
    <form action="${path}" method="post" class="form-grid">${formToken(v)}
      ${signup?profile(v):''}
      ${input(v,'email','',{type:'email',max:200,extra:'autocomplete="username"'})}
      ${input(v,'password','',{type:'password',max:128,extra:signup||setup?'minlength="12" autocomplete="new-password"':'autocomplete="current-password"'})}
      ${signup||setup?`<p class="muted">${t('Usa 12 caracteres o más.','Use 12 characters or more.')}</p>`:''}
      <div class="actions"><button>${signup?t('Enviar registro','Submit registration'):setup?t('Crear administración','Create administrator'):t('Entrar','Sign in')}</button>
      ${mode==='login'?button(href('/register'),t('Registrar comercio','Register a business'),'secondary'):''}</div>
    </form></section>`,{privatePage:true});
}
function business(v) {
  const {t,href} = v;
  return page(v,t('Comercios','Businesses'),`<div class="paper narrow">${head(t('Pon tu comercio en Savvo','Bring your business to Savvo'),t('Publica ofertas gratis y ofrece cupones QR que puedas verificar en tu local.','Publish deals for free and offer QR coupons you can verify at your shop.'))}
    <div class="actions">${button(href('/register'),t('Registrar mi comercio','Register my business'))}${button(href('/login'),t('Entrar a mi panel','Sign in to my dashboard'),'secondary')}</div></div>`);
}
function logout(v) {
  return `<form method="post" action="${v.href('/logout')}">${formToken(v)}<button class="secondary">${v.t('Cerrar sesión','Sign out')}</button></form>`;
}
function table(headings,rows) {
  return `<div class="table-wrap"><table><thead><tr>${headings.map(x=>`<th scope="col">${esc(x)}</th>`).join('')}</tr></thead>
    <tbody>${rows.map(cells=>`<tr>${cells.map(x=>`<td>${x}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function moderation(v,path,allowed,current) {
  return `<form class="inline" action="${v.href(path)}" method="post">${formToken(v)}
    <label class="sr-only" for="st-${esc(path.split('/').at(-1))}">${v.t('Estado','Status')}</label>
    <select name="status" id="st-${esc(path.split('/').at(-1))}">${allowed.map(s=>`<option value="${s}"${s===current?' selected':''}>${esc(txt(v,...require('./views').states[s]))}</option>`).join('')}</select>
    <button class="secondary">${v.t('Guardar','Save')}</button></form>`;
}
function offersTable(v,offers,admin) {
  const {t,href} = v;
  return offers.length ? table([t('Oferta','Deal'),t('Estado','Status'),t('Reclamados','Claimed'),t('Canjeados','Redeemed'),t('Acciones','Actions')],
    offers.map(o=>[
      `<strong>${esc(v.key(o,'title'))}</strong><br><small>${esc(o.name)} · ${v.date(o.ends_at)}</small>`,
      badge(v,o.status),v.n(o.claimed),v.n(o.redeemed),
      `<div class="panel-actions">${!Number(o.claimed)?button(href((admin?'/admin':'/merchant')+'/offers/'+o.id),t('Editar','Edit'),'secondary'):''}
      ${o.status==='published'?button(href('/offers/'+o.id),t('Ver','View'),'secondary'):''}
      ${admin?moderation(v,'/admin/offer-status/'+o.id,['pending','published','closed','rejected','archived'],o.status):''}</div>`
    ])) : `<p class="muted">${t('Todavía no hay ofertas.','There are no deals yet.')}</p>`;
}
function merchant(v,m,offers) {
  const {t,href} = v;
  return page(v,t('Panel del comercio','Business dashboard'),`<div class="section-row">${head(m.name,t('Panel del comercio','Business dashboard'))}${logout(v)}</div>
  <div class="actions">${badge(v,m.status)}${m.status==='approved'?button(href('/shops/'+m.slug),t('Ver perfil público','View public profile'),'secondary'):''}
  ${button(href('/merchant/offers/new'),t('Crear oferta','Create a deal'))}${m.status==='approved'?button(href('/redeem'),t('Verificar cupón','Verify a coupon'),'secondary'):''}</div>
  ${m.status==='pending'?callout(t('Tu comercio está en revisión. Puedes preparar ofertas mientras se revisa.','Your business is in review. You can draft offers in the meantime.')):''}
  <section class="section paper"><h2>${t('Mis ofertas y cupones','My deals and coupons')}</h2>${offersTable(v,offers,false)}</section>
  <details class="section paper"><summary>${t('Editar perfil del comercio','Edit the business profile')}</summary>
  <form class="form-grid" method="post" action="${href('/merchant/profile')}">${formToken(v)}${profile(v,m)}<div><button>${t('Guardar perfil','Save profile')}</button></div></form></details>`,{privatePage:true});
}
const dateField = date => date ?new Date(new Date(date).valueOf()-4*3600000).toISOString().slice(0,16):'';
function offerEdit(v,row,admin,merchants=[]) {
  const {t,href} = v;
  const scope = admin?'/admin':'/merchant';
  const mode = row?.id?t('Editar oferta','Edit deal'):t('Crear oferta','Create deal');
  const record = row || {};
  return page(v,mode,`<a class="back" href="${href(scope)}">← ${t('Panel','Dashboard')}</a><section class="paper form-page">${head(mode,t('Las horas se registran en hora de Puerto Rico (UTC−4).','Enter dates in Puerto Rico time (UTC−4).'))}
  <form class="form-grid" action="${href(scope+'/offers/'+(record.id || 'new'))}" method="post">${formToken(v)}
  ${admin&&!record.id?`<label>${t('Comercio','Business')}<select name="merchant_id" required>${merchants.map(m=>`<option value="${esc(m.account_id)}">${esc(m.name)}</option>`).join('')}</select></label>`:''}
  ${bilingual(v,record)}
  ${select(v,'category',categories,record.category || 'other')}
  ${select(v,'kind',{deal:['Oferta sin código','Deal without a code'],coupon:['Cupón QR de un solo uso','Single-use QR coupon']},record.kind || 'deal')}
  ${input(v,'discount',record.discount,{max:30,required:false})}${input(v,'url',record.url,{type:'url',max:900,required:false})}
  ${input(v,'starts_at',dateField(record.starts_at || new Date()),{type:'datetime-local'})}${input(v,'ends_at',dateField(record.ends_at),{type:'datetime-local'})}
  ${input(v,'claim_limit',record.claim_limit || 20,{type:'number',extra:'min="1" max="10000"'})}
  <div><button>${t('Guardar para revisión','Save for review')}</button></div></form></section>`,{privatePage:true});
}
function catalogEdit(v,kind,row,collections) {
  const {t,href} = v;
  const isProduct = kind==='products';
  const title = isProduct?t('Producto','Product'):t('Colección','Collection');
  const r = row || {};
  return page(v,title,`<a class="back" href="${href('/admin')}">← ${t('Panel','Dashboard')}</a><section class="paper form-page">${head(title)}
    <form method="post" action="${href('/admin/'+kind+'/'+(r.id || 'new'))}" class="form-grid">${formToken(v)}
      ${isProduct?select(v,'collection_id',Object.fromEntries(collections.map(c=>[c.id,[c.title_es,c.title_en]])),r.collection_id):''}
      ${bilingual(v,r)}
      ${input(v,'image',r.image,{max:900,required:false})}${input(v,'url',r.url,{type:'url',max:900,required:isProduct})}
      ${input(v,'provider',r.provider || 'amazon',{max:40})}
      ${!isProduct?input(v,'position',r.position ?? 10,{type:'number',extra:'min="0" max="999"'}):''}
      <label class="check"><input type="checkbox" name="affiliate" value="yes"${r.affiliate===false?'':' checked'}>${t('Enlace afiliado','Affiliate link')}</label>
      <label class="check"><input type="checkbox" name="active" value="yes"${r.active===false?'':' checked'}>${t('Visible','Visible')}</label>
      <div><button>${t('Guardar','Save')}</button></div>
    </form></section>`,{privatePage:true});
}
function admin(v,{merchants,offers,collections,products,totals}) {
  const {t,href} = v;
  const linkRow = (row,kind) => [esc(v.key(row,'title')),esc(row.provider),badge(v,row.active?'active':'inactive'),v.n(row.clicks),button(href('/admin/'+kind+'/'+row.id),t('Editar','Edit'),'secondary')];
  return page(v,t('Administración','Administration'),`<div class="section-row">${head(t('Administración','Administration'))}${logout(v)}</div>
  <div class="stats">${[
    [t('Comercios pendientes','Pending businesses'),totals.pending_merchants],[t('Ofertas en revisión','Deals in review'),totals.pending_offers],
    [t('Cupones canjeados','Coupons redeemed'),totals.redeemed],[t('Clics afiliados','Affiliate clicks'),totals.clicks]
  ].map(([title,count])=>`<div><strong>${v.n(count)}</strong><span>${esc(title)}</span></div>`).join('')}</div>
  <nav class="actions dashboard-nav" aria-label="${t('Secciones del panel','Dashboard sections')}">
    <a href="#shops">${t('Comercios','Businesses')}</a><a href="#deals">${t('Ofertas','Deals')}</a><a href="#catalog">${t('Catálogo y afiliados','Catalog and affiliates')}</a><a href="${href('/redeem')}">${t('Verificar cupón','Verify a coupon')}</a>
  </nav>
  <section id="shops" class="section paper"><h2>${t('Comercios','Businesses')}</h2>
    ${merchants.length ?table([t('Nombre','Name'),t('Contacto','Contact'),t('Estado','Status'),t('Moderación','Moderation')],merchants.map(m=>[
      `<strong>${esc(m.name)}</strong><br><small>${esc(m.city)} · ${esc(m.region)}</small>`,esc(m.email),badge(v,m.status),
      moderation(v,'/admin/shop-status/'+m.account_id,['pending','approved','rejected','suspended'],m.status)
    ])):`<p class="muted">${t('Todavía no hay comercios registrados.','No businesses have registered yet.')}</p>`}</section>
  <section id="deals" class="section paper"><div class="section-row"><h2>${t('Ofertas y cupones','Deals and coupons')}</h2>${merchants.length?button(href('/admin/offers/new'),t('Crear oferta','Create a deal'),'secondary'):''}</div>${offersTable(v,offers,true)}</section>
  <section id="catalog" class="section paper"><div class="section-row"><h2>${t('Colecciones y productos','Collections and products')}</h2><div class="actions">
    ${button(href('/admin/collections/new'),t('Nueva colección','New collection'),'secondary')}${button(href('/admin/products/new'),t('Nuevo producto','New product'),'secondary')}</div></div>
    ${table([t('Colección','Collection'),t('Proveedor','Partner'),t('Estado','Status'),t('Clics','Clicks'),t('Editar','Edit')],collections.map(c=>linkRow(c,'collections')))}
    ${products.length?table([t('Producto','Product'),t('Proveedor','Partner'),t('Estado','Status'),t('Clics','Clicks'),t('Editar','Edit')],products.map(p=>linkRow(p,'products'))):''}</section>`,{privatePage:true});
}
function redeem(v,value,eligible,result,notice) {
  const {t,href} = v;
  const title = t('Verificar y canjear un cupón','Verify and redeem a coupon');
  return page(v,title,`<section class="paper form-page">${head(title,t('Escanea el QR con la cámara de tu celular o escribe el código.','Scan the QR with your phone camera or enter the code.'))}
  <form class="inline" action="${href('/redeem')}" method="get"><input type="hidden" name="lang" value="${v.lang}">
  ${input(v,'code',value,{max:35,extra:'autocomplete="off" autocapitalize="characters"'})}<button>${t('Verificar','Verify')}</button></form>
  ${notice?callout(notice,result!=='redeemed'):''}
  ${eligible?`<p><strong>${esc(v.key(eligible,'title'))}</strong> · ${esc(eligible.name)}</p><p class="code">${esc(readableCode(eligible.code))}</p>
    <form method="post" action="${href('/redeem')}">${formToken(v)}<input type="hidden" name="code" value="${esc(eligible.code)}"><button>${t('Confirmar canje','Confirm redemption')}</button></form>`:''}
  </section>`,{privatePage:true});
}
module.exports = {sessionForm,business,merchant,offerEdit,catalogEdit,admin,redeem};
