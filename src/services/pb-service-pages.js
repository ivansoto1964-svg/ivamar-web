'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const sharp = require('sharp');
const QRCode = require('qrcode');
const {usStates,stateSelect,locationKey} = require('./pb-business-locations');
const towns = new Map(require('../data/pb-municipalities'));

const editor = '/crea-tu-menu/servicios';
const publicBase = '/servicios-pb';
const access = '/crea-tu-menu/acceso?tipo=servicios';
const routes = {
  service:{editor,publicBase,access,admin:'/pb-control/servicios',loginKind:'services',profile:'service',published:'servicePublished',billing:'serviceBilling',courtesy:'serviceCourtesy'},
  shop:{editor:'/crea-tu-menu/tienda',publicBase:'/tiendas-pb',access:'/crea-tu-menu/acceso?tipo=tienda',admin:'/pb-control/tiendas',loginKind:'shop',profile:'shop',published:'shopPublished',billing:'shopBilling',courtesy:'shopCourtesy'}
};
const serviceTypes = {service:'Servicios generales',professional:'Servicios profesionales',mechanic:'Mecánica a domicilio'};
const galleryLimit = 6;
const gallery = profile => profile?.gallery ?? (profile?.photo ? [{id:profile.photo,caption:''}] : []);
const images = profile => [profile?.logo,...gallery(profile).map(work=>work.id),...(profile?.products ?? []).map(product=>product.photo)].filter(Boolean);
const complete = profile => Boolean(profile?.name && profile.area && profile.work &&
  (profile.contactType === 'booking' ? bookingUrl(profile.whatsapp) : /^[1-9]\d{7,14}$/.test(profile.whatsapp || '')));
const entitlement = account => Boolean(account.serviceCourtesy || (account.serviceBilling?.active && !account.serviceBilling?.hold));
function publishedProfile(account,type,demoAccess=false) {
  return account?.[type.published] && (account[type.courtesy] ||
    (account[type.billing]?.active && !account[type.billing]?.hold) || (account.demo && demoAccess))
    ? account[type.published] : null;
}
function bookingUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}

function mountServicePages(app,{file,origin,owner,update,read,csrf,page,esc,clean,field,demoAccess,reviews,networks,parseSocialLinks,renderSocialLinks,privatePage,sameOrigin,limiter,checkoutReady,checkoutTerms,promoActive,sellerName,requireAdmin,requireAdminCsrf,edit,billingControls}, type = 'service') {
  const shop = type === 'shop';
  const {editor,publicBase,access,admin,profile:profileKey,published:publishedKey,billing:billingKey,courtesy:courtesyKey} = routes[type];
  const start = editor + '/empezar';
  const productsPath = editor + '/producto';
  const productLimit = 24;
  const eventPrefix = shop ? 'pb_shop_' : 'pb_service_';
  const entitled = account => Boolean(account[courtesyKey] || (account[billingKey]?.active && !account[billingKey]?.hold));
  const photoFile = (account, photo) => path.resolve(file + '.service-photos',account.id,photo + '.webp');
  const publicUrl = account => publicBase + '/' + account.id;
  function parseDraft(body = {}) {
    const contactType = ['phone','booking'].includes(body.contactType) ? body.contactType : 'whatsapp';
    let contact = clean(body.whatsapp,500);
    if (contactType !== 'booking') {
      contact = contact.replace(/\D/g,'');
      if (/^\d{10}$/.test(contact)) contact = '1'+contact;
    } else contact = bookingUrl(contact);
    const category = !shop && Object.hasOwn(serviceTypes,body.category) ? body.category : 'service';
    const usState = Object.hasOwn(usStates,body.usState) ? body.usState : '';
    const usCity = clean(body.usCity,80);
    if (Boolean(usState)!==Boolean(locationKey(usCity)) || (usState && towns.has(body.town))) return null;
    const town = towns.has(body.town) ? body.town : '';
    const area = clean(body.area,200) || (usState ? `${usCity}, ${usStates[usState]}` : towns.get(town) || '');
    const info = {
      name:clean(body.name,100),area,work:clean(body.work,1000),
      category:category==='mechanic' && contactType!=='whatsapp' ? 'service' : category,
      town,usState,usCity,
      description:clean(body.description,2000),hours:clean(body.hours,160),contactType,whatsapp:contact
    };
    return complete(info) ? info : null;
  }
  const basics = (info, creating=false) => `
    ${field(shop ? 'Nombre del negocio' : 'Nombre profesional o del negocio','name',info.name,'text',true)}
    ${shop || creating ? '' : `<label>Tipo de servicio<select name="category">${Object.entries(serviceTypes).map(([id,name])=>
      `<option value="${id}"${id===info.category?' selected':''}>${name}</option>`).join('')}</select></label>`}
    ${creating ? '' : field(shop ? 'Zona de entrega (opcional)' : 'Zona de servicio (opcional)','area',info.area)}
    <fieldset><legend>¿Dónde está tu negocio?</legend><p>Escoge un municipio de Puerto Rico o indica la ciudad y el estado de EE. UU.</p>
      <label>Municipio de Puerto Rico<select name="town"><option value="">Selecciona un municipio</option>${[...towns].map(([id,name])=>`<option value="${id}" ${id===info.town?'selected':''}>${esc(name)}</option>`).join('')}</select></label>
      <label>Estado en EE. UU.${stateSelect('usState',info.usState)}</label>
      ${field('Ciudad en EE. UU.','usCity',info.usCity)}
    </fieldset>
    ${creating ? '' : `<label>Sobre tu negocio (opcional)<textarea name="description" rows="4" maxlength="2000" placeholder="Cuenta quién eres y qué distingue tu trabajo.">${esc(info.description)}</textarea></label>`}
    <label>${shop ? '¿Qué vendes?' : '¿Qué servicios ofreces?'}<textarea name="work" rows="4" maxlength="1000" required>${esc(info.work)}</textarea></label>
    <label>¿Cómo te contactan?<select name="contactType">
      ${[['whatsapp','WhatsApp'],['phone','Llamada'],['booking',shop ? 'Enlace de la tienda' : 'Enlace de citas']].map(([value,label])=>`<option value="${value}" ${info.contactType===value?'selected':''}>${label}</option>`).join('')}
    </select></label>
    ${field(shop ? 'Número con código de país o enlace HTTPS' : 'Número con código de país o enlace de citas HTTPS','whatsapp',info.whatsapp,'text',true)}`;
  const price = () => `<p>${checkoutTerms()} Puedes cancelar la próxima renovación desde el portal de facturación.</p>${sellerName ? `<p>Vendedor: ${esc(sellerName)}.</p>` : ''}`;
  const script = '<script src="/js/pb-service-onboarding.js" defer></script>';
  const previewFields = info => Object.entries(info).map(([name,value])=>`<input type="hidden" name="${name}" value="${esc(value)}">`).join('');
  const startForm = (info={}, error='') => page(shop ? 'Crea el catálogo de tu tienda' : 'Crea tu página de servicios',`
    <p>Completa los datos y pide tu enlace de acceso por correo. Ábrelo para editar el borrador, añadir tu logo y fotos, y revisar la página antes de publicarla.</p>${checkoutReady() ? price() : '<p>Ya puedes preparar tu página. La activación de pago todavía no está disponible.</p>'}
    ${error ? `<p role="alert">${esc(error)}</p>` : ''}
    <form class="card" method="post" action="${access}" data-pb-service-submit="${eventPrefix}request_access"><input type="hidden" name="createProfile" value="1">${basics(info,true)}${field('Correo electrónico','email',info.email,'email',true)}<button>Guardar borrador y enviarme el enlace</button></form>
    <p><a href="${access}">Ya tengo una página o un borrador</a></p>
    <p>¿Prefieres que te ayudemos con tu flyer? <a href="mailto:masboricuaqueunmofongo@gmail.com?subject=Mi%20p%C3%A1gina%20de%20servicios">Escríbenos</a>.</p>${script}`);
  app.get(start,(_req,res)=>privatePage(res).send(startForm()));
  app.post(start,limiter,(req,res)=>{
    privatePage(res);
    if (!sameOrigin(req)) return res.sendStatus(403);
    const info = parseDraft(req.body);
    if (!info) return res.status(400).send(startForm(req.body || {},'Revisa los datos y el contacto. Si eliges un estado de EE. UU., indica también la ciudad y deja el municipio de Puerto Rico en blanco.'));
    return res.send(servicePage({[profileKey]:info},true,`<h2>Tu vista previa</h2><p>Guarda con tu correo para subir tu logo, ${shop ? 'añadir tus productos' : 'añadir fotos de trabajos'} y seguir editando.</p>
      <form action="${access}" method="post" data-pb-service-submit="${eventPrefix}request_access">${previewFields(info)}${field('Correo electrónico','email','','email',true)}<button>Guardar y enviarme el enlace</button></form>
      <form method="post" action="${start}/editar">${previewFields(info)}<button class="secondary-action">Cambiar datos</button></form>`));
  });
  app.post(start+'/editar',limiter,(req,res)=>{
    privatePage(res);
    if (!sameOrigin(req)) return res.sendStatus(403);
    return res.send(startForm(parseDraft(req.body) || {}));
  });
  const controls = account => {
    if (!complete(account[profileKey])) return '<p>Guarda el nombre, la zona, lo que ofreces y un medio de contacto para publicar.</p>';
    const demo = demoAccess && account.demo;
    if (demo || entitled(account)) return `<form method="post" action="${editor}/publicar">${csrf(account)}<button>${demo?'Publicar página de prueba':account[publishedKey]?'Publicar cambios':'Publicar mi página'}</button></form>`;
    if (account[billingKey]?.subscription) return '<p>Revisa el estado de tu suscripción desde Facturación.</p>';
    if (!checkoutReady() || account[billingKey]?.hold) return '<p>La activación está pendiente. Puedes seguir editando tu borrador.</p>';
    return `${price()}<form method="post" action="${editor}/activar" data-pb-service-submit="${eventPrefix}checkout" data-draft-checkout>${csrf(account)}<button>Ir al pago de ${promoActive() ? '$9.99' : '$49'}</button></form>`;
  };
  const uploadForm = (account, kind) => `<form method="post" action="${editor}/foto" data-menu-photo data-service-image="${kind}">${csrf(account)}
    <input type="hidden" name="kind" value="${kind}">
    <label>${kind === 'logo' ? 'Elige tu logo' : 'Elige una foto'}<input type="file" accept="image/jpeg,image/png,image/webp" required></label>
    ${kind === 'work' ? '<label>Descripción del trabajo (opcional)<input name="caption" maxlength="160" placeholder="Ejemplo: sellado de techo en Hatillo"></label>' : ''}
    <input type="hidden" name="photo"><button>${kind === 'logo' ? 'Guardar logo' : 'Añadir foto'}</button>
    <p role="status" data-photo-status></p><noscript>Activa JavaScript para subir imágenes.</noscript>
  </form>`;
  const removeForm = (account, kind, photo, label) => `<form method="post" action="${editor}/foto/retirar">${csrf(account)}
    <input type="hidden" name="kind" value="${kind}"><input type="hidden" name="id" value="${esc(photo)}">
    <button class="secondary-action">${label}</button>
  </form>`;
  const workGallery = (profile, base, account) => gallery(profile).map((work,index)=>`<figure>
    <img src="${base}/trabajos/${esc(work.id)}" alt="${esc(work.caption || 'Trabajo '+(index+1)+' de '+profile.name)}" loading="lazy">
    ${work.caption ? `<figcaption>${esc(work.caption)}</figcaption>` : ''}
    ${account ? removeForm(account,'work',work.id,'Quitar foto '+(index+1)) : ''}
  </figure>`).join('');
  const productEditor = (account, product = {}, values = product) => `<form class="card" method="post" action="${productsPath}/${product.id || 'nuevo'}" data-menu-photo data-service-image="work" data-optional-photo>
    ${csrf(account)}
    <label>Nombre del producto<input name="name" maxlength="100" value="${esc(values.name)}" required></label>
    <label>Precio en dólares (opcional)<input name="price" inputmode="decimal" maxlength="8" value="${esc(values.price)}" placeholder="12.50"></label>
    <label>Descripción (opcional)<textarea name="description" rows="2" maxlength="300">${esc(values.description)}</textarea></label>
    ${product.photo ? `<img class="menu-thumbnail" src="${editor}/trabajos/${esc(product.photo)}" alt="Foto de ${esc(product.name)}">` : ''}
    <label>${product.photo ? 'Reemplazar foto' : 'Foto del producto (opcional)'}<input type="file" accept="image/jpeg,image/png,image/webp"></label>
    <input type="hidden" name="photo"><button>${product.id ? 'Guardar cambios' : 'Añadir producto'}</button><p role="status" data-photo-status></p>
  </form>${product.id ? `<form method="post" action="${productsPath}/${product.id}/retirar">${csrf(account)}<button class="secondary-action">Quitar producto</button></form>` : ''}`;
  const form = (account, error = '', notice = '') => {
    const info = account[profileKey] || {};
    const link = publicUrl(account);
    const billingState = account[billingKey];
    const firstRenewal = billingState?.trialEnd * 1000;
    const renewal = firstRenewal > Date.now() && !billingState.cancellationScheduled && billingState.subscriptionStatus !== 'canceled'
      ? new Intl.DateTimeFormat('es-PR',{dateStyle:'long',timeZone:'America/Puerto_Rico'}).format(firstRenewal) : '';
    return page(shop ? 'Mi catálogo' : 'Mi página de servicios',`
      ${account.demo ? '<p class="notice">Usa información ficticia. Si publicas la demo, cualquiera con su enlace puede abrirla.</p>' : ''}
      ${error ? `<p role="alert" class="notice">${esc(error)}</p>` : ''}
      ${notice && notice !== savedNotice ? `<p role="status" class="notice">${esc(notice)}</p>` : ''}
      <form method="post" class="card" id="business-draft">${csrf(account)}
        ${basics(info)}
        ${field('Horario o disponibilidad','hours',info.hours)}
        <fieldset><legend>Redes sociales (opcional)</legend>
          <p>Pega el enlace completo de cada perfil que quieras mostrar.</p>
          ${Object.entries(networks).map(([key,[label]])=>field(label,key,info.social?.[key],'url')).join('')}
        </fieldset>
      </form>
      <section class="card" id="logo"><h2>Logo de tu negocio</h2>
        ${info.logo ? `<img class="service-logo" src="${editor}/logo" alt="Logo actual">` : ''}
        ${uploadForm(account,'logo')}
        ${info.logo ? removeForm(account,'logo',info.logo,'Quitar logo') : ''}
      </section>
      ${shop ? `<section class="card" id="productos"><h2>Mis productos</h2>
        <p>${info.products?.length || 0} de ${productLimit} productos</p>
        ${(info.products ?? []).map(product=>`<details><summary>${esc(product.name)}</summary>${productEditor(account,product)}</details>`).join('')}
        ${(info.products?.length || 0) < productLimit ? productEditor(account) : ''}
      </section>` : `<section class="card" id="foto"><h2>Galería de trabajos</h2>
        <p>${gallery(info).length} de ${galleryLimit} fotos. Puedes añadir una descripción a cada trabajo.</p>
        <div class="service-gallery">${workGallery(info,editor,account)}</div>
        ${gallery(info).length < galleryLimit ? uploadForm(account,'work') : '<p>Quita una foto para añadir otra.</p>'}
      </section>`}
      <section class="card" id="publicacion"><h2>Guardar y publicar</h2>
        ${notice === savedNotice ? `<p role="status" class="notice">${esc(notice)}</p>` : ''}
        <p>Guardar aquí actualiza tu perfil. El correo solo se usa para darte acceso al editor.</p>
        <div>
          <button type="submit" form="business-draft">Guardar borrador</button>
          ${error ? '' : `<a class="action" href="${editor}/vista-previa">Mira cómo se ve tu espacio</a>`}
        </div>
        <p role="status" data-draft-status></p>
        ${error ? '<p>Corrige los datos y guarda tu borrador para continuar.</p>' : controls(account)}
        ${renewal ? `<p>Primer cobro mensual previsto para el ${esc(renewal)}.</p>` : ''}
        ${billingControls(account,billingState,editor)}
        ${isPublished(account) ? `<label${shop ? '' : ` data-service-published="${esc(account.id)}" data-service-paid="${account[billingKey]?.active ? 'yes' : 'no'}"`}>Enlace para compartir<input type="url" readonly data-service-link value="${esc(origin+link)}"></label><a class="action" href="${link}">Ver mi página</a><button class="secondary-action" type="button" data-service-copy>Copiar enlace</button><a class="action" href="${link}/qr" data-pb-event="${eventPrefix}qr_download" data-pb-method="owner">Descargar QR</a><p role="status" data-service-copy-status></p>
          <form method="post" action="${editor}/retirar">${csrf(account)}<button class="secondary-action">Retirar página pública</button></form>` : ''}
      </section>${shop ? '' : reviews.serviceOwner(account)}${script}`);
  };

  const isPublished = account => Boolean(publishedProfile(account,routes[type],demoAccess));
  const servicePage = (account, preview, previewContent) => {
    const info = preview ? account[profileKey] || {} : account[publishedKey];
    const url = account.id ? publicUrl(account) : '';
    const mediaBase = preview ? editor : url;
    const socials = renderSocialLinks(info.social);
    const appointment = !shop && info.category === 'mechanic' && (!info.contactType || info.contactType === 'whatsapp') ? `<form method="dialog" data-service-appointment data-phone="${preview ? '' : esc(info.whatsapp)}">
      <h3>Pide una cita a domicilio</h3>
      <label>Dirección del servicio<input name="address" autocomplete="street-address" maxlength="180" required placeholder="Calle y número, urbanización o barrio"></label>
      <label>Pueblo o ciudad<input name="city" autocomplete="address-level2" maxlength="80" required></label>
      <label>Estado o territorio<input name="region" autocomplete="address-level1" maxlength="60" required></label>
      <label>Punto de referencia (opcional)<input name="landmark" maxlength="120"></label>
      <p>Revisa la dirección antes de enviarla. El negocio te confirmará si puede llegar y qué horarios tiene.</p>
      <button type="submit" disabled>Revisar dirección</button>
      <div data-appointment-confirmation hidden>
        <h4>Confirma la dirección del servicio</h4>
        <p data-appointment-address class="special-description" tabindex="-1"></p>
        ${preview ? '<p>Vista previa. Al publicar, tus clientes podrán enviar la solicitud por WhatsApp.</p>' : '<a class="action" data-appointment-whatsapp data-pb-event="${eventPrefix}contact" data-pb-method="whatsapp" rel="noreferrer">Dirección correcta · Abrir WhatsApp</a>'}
        <button type="button" class="secondary-action" data-appointment-edit>Editar dirección</button>
      </div>
      <noscript>Activa JavaScript para preparar la solicitud de cita.</noscript>
    </form><script src="/js/pb-service-appointment.js" defer></script>` : contactButton(info,preview);
    return page(info.name || (shop ? 'Vista previa del catálogo' : 'Vista previa de servicios'),`
      ${preview ? '<p class="notice">Vista previa privada</p>'
        : account.demo ? '<p class="notice">Página de prueba · negocio ficticio</p>' : ''}
      ${info.logo ? `<img class="service-logo" src="${mediaBase}/logo" alt="Logo de ${esc(info.name)}">` : ''}
      ${info.description ? `<section class="card"><h2>Sobre el negocio</h2><p class="special-description">${esc(info.description)}</p></section>` : ''}
      <section class="card"><h2>${shop ? 'Qué vendemos' : 'Servicios'}</h2><p class="special-description">${esc(info.work)}</p></section>
      ${shop && info.products?.length ? `<section class="card"><h2>Productos</h2><div class="grid">${info.products.map(product=>{
        const message = encodeURIComponent('Saludos, me interesa este producto: '+product.name);
        return `<article class="card product"><h3>${esc(product.name)}</h3>
          ${product.photo ? `<img class="menu-photo" src="${mediaBase}/trabajos/${esc(product.photo)}" alt="Foto de ${esc(product.name)}" loading="lazy">` : ''}
          <p><strong>${product.price ? '$'+esc(product.price) : 'Consultar precio'}</strong></p>
          ${product.description ? `<p class="special-description">${esc(product.description)}</p>` : ''}
          ${!preview && info.contactType === 'whatsapp' ? `<a class="action" href="https://wa.me/${esc(info.whatsapp)}?text=${message}">Consultar por WhatsApp</a>` : ''}
        </article>`;
      }).join('')}</div></section>` : ''}
      ${gallery(info).length ? `<section class="card"><h2>Trabajos realizados</h2><div class="service-gallery">${workGallery(info,mediaBase)}</div></section>` : ''}
      ${socials ? `<nav aria-label="Redes sociales">${socials}</nav>` : ''}
      <section class="card"><h2>${shop ? 'Ubicación y contacto' : 'Zona de servicio y citas'}</h2><p>${esc(info.area)}</p>
        ${info.usState && info.usCity ? `<p>${esc(info.usCity)}, ${esc(usStates[info.usState])}</p>` : ''}
        ${info.hours ? `<p>${esc(info.hours)}</p>` : ''}${appointment}</section>${preview ? `<section class="card">${previewContent || `<a class="action" href="${editor}#publicacion">Volver al editor</a>`}</section>` : shop ? '' : reviews.publicSection(account,'service')}${script}`);
  };

  function contactButton(info, preview) {
    if (!complete(info)) return '';
    const type = info.contactType || 'whatsapp';
    const label = {phone:'Llamar',booking:shop ? 'Visitar tienda' : 'Pedir cita',whatsapp:'Escribir por WhatsApp'}[type];
    const href = type === 'booking' ? bookingUrl(info.whatsapp) : type === 'phone' ? 'tel:+'+info.whatsapp :
      'https://wa.me/'+info.whatsapp+'?text='+encodeURIComponent(shop ? 'Saludos, me interesan sus productos.' : 'Saludos, me interesan sus servicios.');
    return preview ? `<button type="button" disabled>${label}</button>`
      : `<a class="action" href="${esc(href)}" data-pb-event="${eventPrefix}contact" data-pb-method="${type}" rel="noreferrer">${label}</a>`;
  }
  const savedNotice = 'Borrador guardado. Puedes revisar la vista previa o continuar a la publicación.';
  app.get(editor,owner,(req,res)=>{
    const account = req.truck;
    const notices = {
      guardado:savedNotice,
      confirmando:isPublished(account) ? 'Tu página está publicada.' : 'Estamos confirmando el pago. Puedes volver a esta página para verificar.',
      'pago-no-disponible':'El pago no se pudo iniciar. Guarda tu borrador y vuelve a intentarlo.',
      cancelada:'El pago se canceló. Tu borrador sigue guardado.',
      publicado:isPublished(account) ? 'Tu página está publicada.' : '',
      acceso:'Ya estás en el editor. El correo te da acceso. Los próximos cambios se guardan aquí sin enviar otro correo.'
    };
    const status = Object.hasOwn(notices,req.query.estado) ? notices[req.query.estado] : '';
    return res.send(form(account,'',status));
  });
  app.post(editor,owner,(req,res)=>{
    const info = parseDraft(req.body);
    const social = parseSocialLinks(req.body);
    const fields = ['name','area','work','description','category','town','usState','usCity','hours','contactType','whatsapp'];
    const draft = {...req.truck,[profileKey]:{...req.truck[profileKey],...Object.fromEntries(fields.map(key=>[key,clean(req.body[key],2000)])),social:Object.fromEntries(
      Object.keys(networks).map(key=>[key,clean(req.body[key],500)])
    )}};
    if (!info) return res.status(400).send(form(draft,'Revisa los datos y el contacto. Si eliges un estado de EE. UU., indica también la ciudad y deja el municipio de Puerto Rico en blanco.'));
    if (!social) return res.status(400).send(form(draft,'Verifica que cada enlace corresponda a su red social y empiece con https://.'));
    update(req,account=>{account[profileKey]={...account[profileKey],...info,social};});
    res.redirect(303,editor+'?estado=guardado#publicacion');
  });

  app.get(editor+'/vista-previa',owner,(req,res)=>res.send(servicePage(req.truck,true)));
  function sendImage(res, account, id) {
    if (!id) return res.sendStatus(404);
    return res.type('webp').sendFile(photoFile(account,id));
  }
  function mountImageRoutes(base, authorize, accountFor, profileFor) {
    const serve = find => (req,res) => {
      const account = accountFor(req);
      return sendImage(res,account,find(profileFor(account),req));
    };
    app.get(base+'/foto',authorize,serve(profile=>gallery(profile)[0]?.id));
    app.get(base+'/logo',authorize,serve(profile=>profile?.logo));
    app.get(base+'/trabajos/:photo',authorize,serve(
      (profile,req)=>gallery(profile).find(work=>work.id===req.params.photo)?.id ??
        (profile?.products ?? []).find(product=>product.photo===req.params.photo)?.photo
    ));
  }
  mountImageRoutes(editor,owner,req=>req.truck,account=>account[profileKey]);
  const removeUnused = async (account, candidates, keep) => {
    await Promise.all(candidates.filter(id=>!keep.includes(id)).map(id=>fs.rm(photoFile(account,id),{force:true})));
  };

  async function prepareImage(value, kind) {
    const encoded = clean(value,2_000_001);
    let image;
    try {
      if (!encoded || encoded.length > 2_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Invalid image');
      const source = sharp(Buffer.from(encoded,'base64'),{limitInputPixels:6_000_000});
      if (!['jpeg','png','webp'].includes((await source.metadata()).format)) throw new Error('Invalid format');
      const size = kind === 'logo' ? {width:600,height:600} : {width:1440,height:1600};
      image = await source.rotate().resize({...size,fit:'inside',withoutEnlargement:true}).webp({quality:83}).toBuffer();
    } catch {
      return null;
    }
    return image;
  }

  app.post(editor+'/foto',owner,async(req,res)=>{
    const kind = req.body.kind || 'legacy';
    if (!['logo','work','legacy'].includes(kind) || (shop && kind!=='logo')) return res.sendStatus(400);
    const image = await prepareImage(req.body.photo,kind);
    if (!image) return res.status(400).send(form(req.truck,'Prueba con una imagen JPG, PNG o WebP.'));
    const photo = randomUUID();
    const caption = clean(req.body.caption,160);
    const target = photoFile(req.truck,photo);
    await fs.mkdir(path.dirname(target),{recursive:true});
    await fs.writeFile(target,image,{mode:0o600,flag:'wx'});
    let saved = false;
    try {
      const result = update(req,account=>{
        const profile = account[profileKey] || {};
        const works = gallery(profile);
        if (kind==='work' && works.length>=galleryLimit) return null;
        const next = kind==='logo' ? {...profile,logo:photo}
          : {...profile,gallery:kind==='legacy' ? [{id:photo,caption},...works.slice(1)] : [...works,{id:photo,caption}]};
        account[profileKey] = next;
        return {previous:images(profile),keep:[...images(next),...images(account[publishedKey])]};
      });
      if (!result) return res.redirect(303,editor+'#foto');
      saved = true;
      await removeUnused(req.truck,result.previous,result.keep);
    } finally {
      if (!saved) await fs.rm(target,{force:true});
    }
    res.redirect(303,editor+(kind==='logo' ? '#logo' : '#foto'));
  });

  app.post(editor+'/foto/retirar',owner,async(req,res)=>{
    const {kind,id} = req.body;
    if (!['logo','work'].includes(kind) || typeof id !== 'string') return res.sendStatus(400);
    const result = update(req,account=>{
      const profile = account[profileKey];
      if (!profile || (kind==='logo' ? profile.logo!==id : !gallery(profile).some(work=>work.id===id))) return null;
      const next = {...profile};
      if (kind==='logo') delete next.logo;
      else next.gallery = gallery(profile).filter(work=>work.id!==id);
      account[profileKey] = next;
      return [...images(next),...images(account[publishedKey])];
    });
    if (!result) return res.sendStatus(404);
    await removeUnused(req.truck,[id],result);
    res.redirect(303,editor+(kind==='logo' ? '#logo' : '#foto'));
  });

  if (shop) {
    app.post(productsPath+'/:id',owner,async(req,res)=>{
      const {id} = req.params;
      const previous = (req.truck[profileKey]?.products ?? []).find(item=>item.id===id);
      if (id!=='nuevo' && !previous) return res.sendStatus(404);
      const name = clean(req.body.name,100);
      const price = clean(req.body.price,20);
      const description = clean(req.body.description,300);
      const values = {name,price,description};
      const invalid = message => res.status(400).send(page('Revisa el producto',`<p role="alert">${esc(message)}</p>${productEditor(req.truck,previous,values)}<a href="${editor}#productos">Volver al catálogo</a>`));
      if (!name || (price && !/^\d{1,5}(?:[.,]\d{1,2})?$/.test(price))) return invalid('Escribe el nombre y un precio válido en dólares.');
      const image = req.body.photo ? await prepareImage(req.body.photo,'work') : null;
      if (req.body.photo && !image) return invalid('Usa una imagen JPG, PNG o WebP.');
      const photo = image ? randomUUID() : null;
      const target = photo && photoFile(req.truck,photo);
      if (target) {
        await fs.mkdir(path.dirname(target),{recursive:true});
        await fs.writeFile(target,image,{mode:0o600,flag:'wx'});
      }
      let saved = false;
      try {
        const result = update(req,account=>{
          const current = account[profileKey] || {};
          const products = [...(current.products ?? [])];
          const index = products.findIndex(item=>item.id===id);
          if (id==='nuevo' ? products.length>=productLimit : index<0) return null;
          const oldPhoto = products[index]?.photo;
          const product = {id:id==='nuevo' ? randomUUID() : id,name,description,price:price ? Number(price.replace(',','.')).toFixed(2) : '',photo:photo || oldPhoto || null};
          if (index < 0) products.push(product);
          else products[index] = product;
          const next = {...current,products};
          account[profileKey] = next;
          return {previous:[oldPhoto].filter(Boolean),keep:[...images(next),...images(account[publishedKey])]};
        });
        if (!result) return res.status(409).send(page('No se pudo guardar',`<a href="${editor}#productos">Regresa al catálogo y revisa tus productos</a>`));
        saved = true;
        await removeUnused(req.truck,result.previous,result.keep);
      } finally {
        if (target && !saved) await fs.rm(target,{force:true});
      }
      res.redirect(303,editor+'#productos');
    });
    app.post(productsPath+'/:id/retirar',owner,async(req,res)=>{
      const result = update(req,account=>{
        const current = account[profileKey];
        const products = current?.products ?? [];
        const item = products.find(product=>product.id===req.params.id);
        if (!item) return null;
        const next = {...current,products:products.filter(product=>product.id!==item.id)};
        account[profileKey] = next;
        return {previous:[item.photo].filter(Boolean),keep:[...images(next),...images(account[publishedKey])]};
      });
      if (!result) return res.sendStatus(404);
      await removeUnused(req.truck,result.previous,result.keep);
      res.redirect(303,editor+'#productos');
    });
  }

  app.post(editor+'/publicar',owner,async(req,res)=>{
    if ((!entitled(req.truck) && !(demoAccess && req.truck.demo)) || !complete(req.truck[profileKey])) return res.sendStatus(409);
    const result = update(req,account=>{
      const previous = images(account[publishedKey]);
      account[publishedKey]={...account[profileKey]};
      return {previous,keep:images(account[profileKey])};
    });
    await removeUnused(req.truck,result.previous,result.keep);
    res.redirect(303,editor+'?estado=publicado');
  });

  app.post(editor+'/retirar',owner,async(req,res)=>{
    const result = update(req,account=>{
      const previous = images(account[publishedKey]);
      delete account[publishedKey];
      return {previous,keep:images(account[profileKey])};
    });
    await removeUnused(req.truck,result.previous,result.keep);
    res.redirect(303,editor);
  });

  const published = (req,res,next) => {
    const records = read();
    const account = Object.hasOwn(records,req.params.id) ? records[req.params.id] : null;
    if (!isPublished(account)) return res.sendStatus(404);
    res.set({'Cache-Control':'no-store','X-Robots-Tag':'noindex'});
    req.serviceAccount = account;
    next();
  };
  if (requireAdmin && requireAdminCsrf) {
    const adminPage = (req, notice='') => page(shop ? 'Cortesías para catálogos de tiendas' : 'Cortesías para páginas de servicios',`
      <p><a href="/pb-control">Volver al Centro de Control</a></p>
      ${notice ? `<p role="status" class="notice">${esc(notice)}</p>` : ''}
      <form class="card" method="post" action="${admin}">
        <input type="hidden" name="csrf" value="${esc(req.pbAdminSession.csrf)}">
        ${field('Correo de la cuenta del negocio','email','','email',true)}
        <button name="action" value="grant">Conceder cortesía</button>
        <button name="action" value="revoke" class="secondary-action">Retirar cortesía</button>
      </form>`);
    app.get(admin,requireAdmin,(req,res)=>res.send(adminPage(req)));
    app.post(admin,requireAdmin,requireAdminCsrf,(req,res)=>{
      if (!sameOrigin(req)) return res.sendStatus(403);
      const email = clean(req.body.email,254).toLowerCase();
      const grant = req.body.action === 'grant';
      if (!['grant','revoke'].includes(req.body.action)) return res.sendStatus(400);
      const notice = edit(records=>{
        const record = Object.values(records).find(account=>account.email===email && account[profileKey]);
        if (!record) return 'La cuenta todavía no tiene un borrador guardado para este tipo de negocio.';
        if (record[billingKey]?.checkout || record[billingKey]?.subscription || record[billingKey]?.checkoutPendingAt > Date.now()-60_000) return 'La cuenta tiene facturación asociada. Revisa su estado antes de aplicar una cortesía.';
        if (grant) record[courtesyKey]={at:new Date().toISOString(),by:'PB Control'};
        else delete record[courtesyKey];
        console.info(shop ? '[PB tienda cortesía]' : '[PB servicios cortesía]',grant?'activada':'retirada',record.id);
        return grant ? 'Cortesía concedida. El negocio puede publicar desde su editor.' : 'Cortesía retirada.';
      });
      return res.send(adminPage(req,notice));
    });
  }

  app.get(publicBase+'/:id',published,(req,res)=>res.send(servicePage(req.serviceAccount,false)));
  mountImageRoutes(publicBase+'/:id',published,req=>req.serviceAccount,account=>account[publishedKey]);
  app.get(publicBase+'/:id/qr',published,async(req,res)=>{
    const qr = await QRCode.toBuffer(origin+publicUrl(req.serviceAccount),{width:640});
    res.type('png').attachment(shop ? 'catalogo-pb.png' : 'pagina-servicios-pb.png').send(qr);
  });
  return {parseDraft,startForm};
}

module.exports = {mountServicePages, publishedProfile, routes, editor, access, complete, entitlement};
