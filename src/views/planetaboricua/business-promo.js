// Promotion stays outside editorial copy and points to the explanatory landing.
function renderBusinessPromo(context, checkoutTerms) {
  const home = context === 'portada';
  const advertise = home ? '<a class="pb-business-example" href="/anunciate-en-pb" data-pb-event="pb_advertise_open" data-pb-method="portada">Anúnciate en PB</a>' : '';
  return `<section class="pb-business-promo${home ? ' pb-business-promo-home' : ''}" data-pb-business-promo aria-label="Una página para tu negocio">
    ${home ? '<img class="pb-business-promo-photo" src="/img/pb-business/servicios.webp" width="700" height="700" alt="" loading="lazy" decoding="async">' : ''}
    <div class="pb-business-promo-copy">
      <h2>Tu negocio en un solo enlace.</h2>
      <p>Comparte tu menú, catálogo o servicios, tus redes y tu WhatsApp con un enlace o código QR. Al publicar, tu negocio puede aparecer en el directorio de Planeta Boricua.</p>
      <p class="pb-business-detail"><strong>${checkoutTerms}</strong> Puedes cancelar cuando quieras.</p>
    </div>
    <div class="pb-business-promo-actions"><a class="pb-business-primary" href="/tu-negocio?desde=${context}" data-pb-event="pb_business_open" data-pb-method="${context}">Comienza ahora</a><a class="pb-business-example" href="/tu-negocio?desde=${context}#demo">Ver ejemplos</a>${advertise}</div>
  </section>`;
}
function withBusinessPromo(html, pathname, checkoutTerms) {
  if (!checkoutTerms || html.includes('data-pb-business-promo')) return html;
  if (pathname === '/') return html.replace('<div class="pb-home-ad" aria-label="Publicidad destacada">', ad => renderBusinessPromo('portada',checkoutTerms)+ad);
  const context = /^\/lo-mas-reciente(?:\/|$)/.test(pathname) ? 'lo-mas-reciente'
    : /^\/blog(?:\/|$)/.test(pathname) ? 'el-balcon'
    : ['/recursos','/mudarse-de-pr','/regresar-a-pr'].includes(pathname) ? 'recursos'
    : /^\/feria-artesanos(?:\/|$)/.test(pathname) ? 'feria'
    : pathname === '/agenda-boricua' ? 'agenda'
    : pathname === '/anunciate-en-pb' ? 'publicidad' : '';
  if (!context) return html;
  // Insert after the main content; do not interrupt a story or its source links.
  const index = html.lastIndexOf('</main>');
  if (index >= 0) return html.slice(0,index+7)+renderBusinessPromo(context,checkoutTerms)+html.slice(index+7);
  // Some legacy section templates have no main element.
  const footer = html.indexOf('<footer');
  return footer < 0 ? html : html.slice(0,footer)+renderBusinessPromo(context,checkoutTerms)+html.slice(footer);
}
module.exports = {withBusinessPromo};
