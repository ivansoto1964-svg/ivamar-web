'use strict';

const fs = require('node:fs/promises');
const path = require('node:path');
const {randomUUID} = require('node:crypto');
const sharp = require('sharp');
const QRCode = require('qrcode');

const editor = '/crea-tu-menu/servicios';
const publicBase = '/servicios-pb';
const access = '/crea-tu-menu/acceso?tipo=servicios';
const start = editor + '/empezar';
const admin = '/pb-control/servicios';
const galleryLimit = 6;
const gallery = profile => profile?.gallery ?? (profile?.photo ? [{id:profile.photo,caption:''}] : []);
const images = profile => [profile?.logo,...gallery(profile).map(work=>work.id)].filter(Boolean);
const complete = profile => Boolean(profile?.name && profile.area && profile.work &&
  (profile.contactType === 'booking' ? bookingUrl(profile.whatsapp) : /^[1-9]\d{7,14}$/.test(profile.whatsapp || '')));
const entitlement = account => Boolean(account.serviceCourtesy || (account.serviceBilling?.active && !account.serviceBilling?.hold));
function bookingUrl(value) {
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href;
  } catch {}
  return '';
}

function mountServicePages(app,{file,origin,owner,update,read,csrf,page,esc,clean,field,demoAccess,reviews,networks,parseSocialLinks,renderSocialLinks,privatePage,sameOrigin,limiter,checkoutReady,requireAdmin,requireAdminCsrf,edit}) {
  const photoFile = (account, photo) => path.resolve(file + '.service-photos',account.id,photo + '.webp');
  const publicUrl = account => publicBase + '/' + account.id;
  function parseDraft(body = {}) {
    const contactType = ['phone','booking'].includes(body.contactType) ? body.contactType : 'whatsapp';
    let contact = clean(body.whatsapp,500);
    if (contactType !== 'booking') {
      contact = contact.replace(/\D/g,'');
      if (/^\d{10}$/.test(contact)) contact = '1'+contact;
    } else contact = bookingUrl(contact);
    const info = {
      name:clean(body.name,100),area:clean(body.area,200),work:clean(body.work,1000),
      category:body.category==='mechanic' && contactType==='whatsapp' ? 'mechanic' : 'service',
      description:clean(body.description,2000),hours:clean(body.hours,160),contactType,whatsapp:contact
    };
    return complete(info) ? info : null;
  }
  const basics = info => `
    ${field('Nombre del negocio','name',info.name,'text',true)}
    ${field('Pueblos o zonas que cubres','area',info.area,'text',true)}
    <label>Sobre tu negocio (opcional)<textarea name="description" rows="4" maxlength="2000" placeholder="Cuenta quién eres y qué distingue tu trabajo.">${esc(info.description)}</textarea></label>
    <label>¿Qué servicios ofreces?<textarea name="work" rows="4" maxlength="1000" required>${esc(info.work)}</textarea></label>
    <label>¿Cómo te contactan?<select name="contactType">
      ${[['whatsapp','WhatsApp'],['phone','Llamada'],['booking','Enlace de citas']].map(([value,label])=>`<option value="${value}" ${info.contactType===value?'selected':''}>${label}</option>`).join('')}
    </select></label>
    ${field('Número con código de país o enlace de citas HTTPS','whatsapp',info.whatsapp,'text',true)}`;
  const price = '<p><strong>$49 al publicar.</strong> Incluye 30 días. Luego, $9.99 al mes con renovación automática. Puedes cancelar la próxima renovación desde el portal de facturación.</p>';
  const script = '<script src="/js/pb-service-onboarding.js" defer></script>';
  const previewFields = info => Object.entries(info).map(([name,value])=>`<input type="hidden" name="${name}" value="${esc(value)}">`).join('');
  const startForm = (info={}, error='') => page('Crea tu página de servicios',`
    <p>Escribe lo básico para ver tu perfil. Después de guardarlo con tu correo, podrás añadir tu logo y fotos de tus trabajos.</p>${checkoutReady ? price : '<p>Ya puedes preparar tu página. La activación de pago todavía no está disponible.</p>'}
    ${error ? `<p role="alert">${esc(error)}</p>` : ''}
    <form class="card" method="post" action="${start}" data-pb-service-submit="pb_service_preview">${basics(info)}<button>Ver mi página</button></form>
    <p><a href="${access}">Ya tengo una página o un borrador</a></p>
    <p>¿Prefieres que te ayudemos con tu flyer? <a href="mailto:masboricuaqueunmofongo@gmail.com?subject=Mi%20p%C3%A1gina%20de%20servicios">Escríbenos</a>.</p>${script}`);
  app.get(start,(_req,res)=>privatePage(res).send(startForm()));
  app.post(start,limiter,(req,res)=>{
    privatePage(res);
    if (!sameOrigin(req)) return res.sendStatus(403);
    const info = parseDraft(req.body);
    if (!info) return res.status(400).send(startForm(req.body || {},'Completa los datos y verifica que el contacto coincida con el método que elegiste.'));
    return res.send(servicePage({service:info},true,`<h2>Tu vista previa</h2><p>Guarda con tu correo para subir tu logo, añadir fotos de trabajos y seguir editando.</p>
      <form action="${access}" method="post" data-pb-service-submit="pb_service_request_access">${previewFields(info)}${field('Correo electrónico','email','','email',true)}<button>Guardar y enviarme el enlace</button></form>
      <form method="post" action="${start}/editar">${previewFields(info)}<button class="secondary-action">Cambiar datos</button></form>`));
  });
  app.post(start+'/editar',limiter,(req,res)=>{
    privatePage(res);
    if (!sameOrigin(req)) return res.sendStatus(403);
    return res.send(startForm(parseDraft(req.body) || {}));
  });
  const controls = account => {
    if (!complete(account.service)) return '<p>Guarda el nombre, la zona, los servicios y un medio de contacto para publicar.</p>';
    const demo = demoAccess && account.demo;
    if (demo || entitlement(account)) return `<form method="post" action="${editor}/publicar">${csrf(account)}<button>${demo?'Publicar página de prueba':account.servicePublished?'Publicar cambios':'Publicar mi página'}</button></form>`;
    if (account.serviceBilling?.subscription) return '<p>Revisa el estado de tu suscripción desde Facturación.</p>';
    if (!checkoutReady || account.serviceBilling?.hold) return '<p>La activación está pendiente. Puedes seguir editando tu borrador.</p>';
    return `${price}<form method="post" action="${editor}/activar" data-pb-service-submit="pb_service_checkout">${csrf(account)}<button>Publicar por $49</button></form>`;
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
  const form = (account, error = '', notice = '') => {
    const info = account.service || {};
    const link = publicUrl(account);
    const firstRenewal = account.serviceBilling?.trialEnd * 1000;
    const renewal = firstRenewal > Date.now() ? new Intl.DateTimeFormat('es-PR',{dateStyle:'long',timeZone:'America/Puerto_Rico'}).format(firstRenewal) : '';
    return page('Mi página de servicios',`
      ${account.demo ? '<p class="notice">Usa información ficticia. Si publicas la demo, cualquiera con su enlace puede abrirla.</p>' : ''}
      ${error ? `<p role="alert" class="notice">${esc(error)}</p>` : ''}
      ${notice ? `<p role="status" class="notice">${esc(notice)}</p>` : ''}
      <form method="post" class="card">${csrf(account)}
        ${basics(info)}
        <details><summary>Opciones adicionales</summary><label>Tipo de servicio<select name="category">
          <option value="service">Servicios generales</option>
          <option value="mechanic" ${info.category==='mechanic'?'selected':''}>Mecánica a domicilio</option>
        </select></label>
        ${field('Horario o disponibilidad','hours',info.hours)}
        <fieldset><legend>Redes sociales (opcional)</legend>
          <p>Pega el enlace completo de cada perfil que quieras mostrar.</p>
          ${Object.entries(networks).map(([key,[label]])=>field(label,key,info.social?.[key],'url')).join('')}
        </fieldset></details>
        <button>Guardar borrador</button>
      </form>
      <section class="card" id="logo"><h2>Logo de tu negocio</h2>
        ${info.logo ? `<img class="service-logo" src="${editor}/logo" alt="Logo actual">` : ''}
        ${uploadForm(account,'logo')}
        ${info.logo ? removeForm(account,'logo',info.logo,'Quitar logo') : ''}
      </section>
      <section class="card" id="foto"><h2>Galería de trabajos</h2>
        <p>${gallery(info).length} de ${galleryLimit} fotos. Puedes añadir una descripción a cada trabajo.</p>
        <div class="service-gallery">${workGallery(info,editor,account)}</div>
        ${gallery(info).length < galleryLimit ? uploadForm(account,'work') : '<p>Quita una foto para añadir otra.</p>'}
      </section>
      <section class="card"><h2>Vista previa y publicación</h2>
        <a class="action" href="${editor}/vista-previa">Vista previa</a>
        ${controls(account)}
        ${renewal ? `<p>Primer cobro mensual previsto para el ${esc(renewal)}.</p>` : ''}
        ${account.serviceBilling?.customer ? `<form method="post" action="${editor}/facturacion">${csrf(account)}<button class="secondary-action">Facturación y cancelación</button></form>` : ''}
        ${isPublished(account) ? `<label data-service-published="${esc(account.id)}" data-service-paid="${account.serviceBilling?.active ? 'yes' : 'no'}">Enlace para compartir<input type="url" readonly data-service-link value="${esc(origin+link)}"></label><a class="action" href="${link}">Ver mi página</a><button class="secondary-action" type="button" data-service-copy>Copiar enlace</button><a class="action" href="${link}/qr" data-pb-event="pb_service_qr_download" data-pb-method="owner">Descargar QR</a><p role="status" data-service-copy-status></p>
          <form method="post" action="${editor}/retirar">${csrf(account)}<button class="secondary-action">Retirar página pública</button></form>` : ''}
      </section>${reviews.serviceOwner(account)}${script}`);
  };

  const isPublished = account => Boolean(account?.servicePublished &&
    (entitlement(account) || (account.demo && demoAccess)));
  const servicePage = (account, preview, previewContent) => {
    const info = preview ? account.service || {} : account.servicePublished;
    const url = account.id ? publicUrl(account) : '';
    const mediaBase = preview ? editor : url;
    const socials = renderSocialLinks(info.social);
    const appointment = info.category === 'mechanic' && (!info.contactType || info.contactType === 'whatsapp') ? `<form method="dialog" data-service-appointment data-phone="${preview ? '' : esc(info.whatsapp)}">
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
        ${preview ? '<p>Vista previa. Al publicar, tus clientes podrán enviar la solicitud por WhatsApp.</p>' : '<a class="action" data-appointment-whatsapp data-pb-event="pb_service_contact" data-pb-method="whatsapp" rel="noreferrer">Dirección correcta · Abrir WhatsApp</a>'}
        <button type="button" class="secondary-action" data-appointment-edit>Editar dirección</button>
      </div>
      <noscript>Activa JavaScript para preparar la solicitud de cita.</noscript>
    </form><script src="/js/pb-service-appointment.js" defer></script>` : contactButton(info,preview);
    return page(info.name || 'Vista previa de servicios',`
      ${preview ? '<p class="notice">Vista previa privada</p>'
        : account.demo ? '<p class="notice">Página de prueba · negocio ficticio</p>' : ''}
      ${info.logo ? `<img class="service-logo" src="${mediaBase}/logo" alt="Logo de ${esc(info.name)}">` : ''}
      ${info.description ? `<section class="card"><h2>Sobre el negocio</h2><p class="special-description">${esc(info.description)}</p></section>` : ''}
      <section class="card"><h2>Servicios</h2><p class="special-description">${esc(info.work)}</p></section>
      ${gallery(info).length ? `<section class="card"><h2>Trabajos realizados</h2><div class="service-gallery">${workGallery(info,mediaBase)}</div></section>` : ''}
      ${socials ? `<nav aria-label="Redes sociales">${socials}</nav>` : ''}
      <section class="card"><h2>Zona de servicio y citas</h2><p>${esc(info.area)}</p>
        ${info.hours ? `<p>${esc(info.hours)}</p>` : ''}${appointment}</section>${preview ? `<section class="card">${previewContent || `<h2>Publica o sigue editando</h2><a class="action" href="${editor}">Seguir editando</a>${controls(account)}`}</section>` : reviews.publicSection(account,'service')}${script}`);
  };

  function contactButton(info, preview) {
    if (!complete(info)) return '';
    const type = info.contactType || 'whatsapp';
    const label = {phone:'Llamar',booking:'Pedir cita',whatsapp:'Escribir por WhatsApp'}[type];
    const href = type === 'booking' ? bookingUrl(info.whatsapp) : type === 'phone' ? 'tel:+'+info.whatsapp :
      'https://wa.me/'+info.whatsapp+'?text='+encodeURIComponent('Saludos, me interesan sus servicios.');
    return preview ? `<button type="button" disabled>${label}</button>`
      : `<a class="action" href="${esc(href)}" data-pb-event="pb_service_contact" data-pb-method="${type}" rel="noreferrer">${label}</a>`;
  }
  app.get(editor,owner,(req,res)=>{
    const account = req.truck;
    const notices = {
      guardado:'Guardamos tu borrador. Ya puedes ver la vista previa.',
      confirmando:isPublished(account) ? 'Tu página está publicada.' : 'Estamos confirmando el pago. Puedes volver a esta página para verificar.',
      'pago-no-disponible':'El pago no se pudo iniciar. Guarda tu borrador y vuelve a intentarlo.',
      cancelada:'El pago se canceló. Tu borrador sigue guardado.',
      publicado:isPublished(account) ? 'Tu página está publicada.' : '',
      acceso:account.service ? 'Abre tu borrador o revisa los datos antes de publicar.' : 'Completa los datos de tu página.'
    };
    const status = Object.hasOwn(notices,req.query.estado) ? notices[req.query.estado] : '';
    return res.send(form(account,'',status));
  });
  app.post(editor,owner,(req,res)=>{
    const info = parseDraft(req.body);
    const social = parseSocialLinks(req.body);
    const fields = ['name','area','work','description','category','hours','contactType','whatsapp'];
    const draft = {...req.truck,service:{...req.truck.service,...Object.fromEntries(fields.map(key=>[key,clean(req.body[key],2000)])),social:Object.fromEntries(
      Object.keys(networks).map(key=>[key,clean(req.body[key],500)])
    )}};
    if (!info) return res.status(400).send(form(draft,'Completa los datos y verifica que el contacto coincida con el método que elegiste.'));
    if (!social) return res.status(400).send(form(draft,'Verifica que cada enlace corresponda a su red social y empiece con https://.'));
    update(req,account=>{account.service={...account.service,...info,social};});
    res.redirect(303,editor+'?estado=guardado');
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
      (profile,req)=>gallery(profile).find(work=>work.id===req.params.photo)?.id
    ));
  }
  mountImageRoutes(editor,owner,req=>req.truck,account=>account.service);
  const removeUnused = async (account, candidates, keep) => {
    await Promise.all(candidates.filter(id=>!keep.includes(id)).map(id=>fs.rm(photoFile(account,id),{force:true})));
  };

  app.post(editor+'/foto',owner,async(req,res)=>{
    const kind = req.body.kind || 'legacy';
    if (!['logo','work','legacy'].includes(kind)) return res.sendStatus(400);
    const encoded = clean(req.body.photo,2_000_001);
    let image;
    try {
      if (!encoded || encoded.length > 2_000_000 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('Invalid image');
      const source = sharp(Buffer.from(encoded,'base64'),{limitInputPixels:6_000_000});
      if (!['jpeg','png','webp'].includes((await source.metadata()).format)) throw new Error('Invalid format');
      const size = kind === 'logo' ? {width:600,height:600} : {width:1440,height:1600};
      image = await source.rotate().resize({...size,fit:'inside',withoutEnlargement:true}).webp({quality:83}).toBuffer();
    } catch {
      return res.status(400).send(form(req.truck,'Prueba con una imagen JPG, PNG o WebP.'));
    }
    const photo = randomUUID();
    const caption = clean(req.body.caption,160);
    const target = photoFile(req.truck,photo);
    await fs.mkdir(path.dirname(target),{recursive:true});
    await fs.writeFile(target,image,{mode:0o600,flag:'wx'});
    let saved = false;
    try {
      const result = update(req,account=>{
        const profile = account.service || {};
        const works = gallery(profile);
        if (kind==='work' && works.length>=galleryLimit) return null;
        const next = kind==='logo' ? {...profile,logo:photo}
          : {...profile,gallery:kind==='legacy' ? [{id:photo,caption},...works.slice(1)] : [...works,{id:photo,caption}]};
        account.service = next;
        return {previous:images(profile),keep:[...images(next),...images(account.servicePublished)]};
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
      const profile = account.service;
      if (!profile || (kind==='logo' ? profile.logo!==id : !gallery(profile).some(work=>work.id===id))) return null;
      const next = {...profile};
      if (kind==='logo') delete next.logo;
      else next.gallery = gallery(profile).filter(work=>work.id!==id);
      account.service = next;
      return [...images(next),...images(account.servicePublished)];
    });
    if (!result) return res.sendStatus(404);
    await removeUnused(req.truck,[id],result);
    res.redirect(303,editor+(kind==='logo' ? '#logo' : '#foto'));
  });

  app.post(editor+'/publicar',owner,async(req,res)=>{
    if ((!entitlement(req.truck) && !(demoAccess && req.truck.demo)) || !complete(req.truck.service)) return res.sendStatus(409);
    const result = update(req,account=>{
      const previous = images(account.servicePublished);
      account.servicePublished={...account.service};
      return {previous,keep:images(account.service)};
    });
    await removeUnused(req.truck,result.previous,result.keep);
    res.redirect(303,editor+'?estado=publicado');
  });

  app.post(editor+'/retirar',owner,async(req,res)=>{
    const result = update(req,account=>{
      const previous = images(account.servicePublished);
      delete account.servicePublished;
      return {previous,keep:images(account.service)};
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
    const adminPage = (req, notice='') => page('Cortesías para páginas de servicios',`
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
        const record = Object.values(records).find(account=>account.email===email && account.service);
        if (!record) return 'La cuenta todavía no tiene un borrador de servicios guardado.';
        if (record.serviceBilling?.checkout || record.serviceBilling?.subscription || record.serviceBilling?.checkoutPendingAt > Date.now()-60_000) return 'La cuenta tiene facturación asociada. Revisa su estado antes de aplicar una cortesía.';
        if (grant) record.serviceCourtesy={at:new Date().toISOString(),by:'PB Control'};
        else delete record.serviceCourtesy;
        console.info('[PB servicios cortesía]',grant?'activada':'retirada',record.id);
        return grant ? 'Cortesía concedida. El negocio puede publicar desde su editor.' : 'Cortesía retirada.';
      });
      return res.send(adminPage(req,notice));
    });
  }

  app.get(publicBase+'/:id',published,(req,res)=>res.send(servicePage(req.serviceAccount,false)));
  mountImageRoutes(publicBase+'/:id',published,req=>req.serviceAccount,account=>account.servicePublished);
  app.get(publicBase+'/:id/qr',published,async(req,res)=>{
    const qr = await QRCode.toBuffer(origin+publicUrl(req.serviceAccount),{width:640});
    res.type('png').attachment('pagina-servicios-pb.png').send(qr);
  });
  return {parseDraft};
}

module.exports = {mountServicePages, editor, access, complete, entitlement};
