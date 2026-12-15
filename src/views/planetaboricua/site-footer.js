const {commercialUrl} = require('../../services/pb-savvo-brand');
const { editorialSections } = require('./editorial-sections');

function renderPBSiteFooter() {
  return `<style data-pb-site-footer-styles>
footer[data-pb-site-footer].pb-footer{background:#fff;color:#111;padding:0;border-top:3px solid #ce1126;font-family:Inter,system-ui,sans-serif;text-align:left}.pb-footer-main{max-width:1200px;margin:0 auto;padding:2.5rem 2rem;display:grid;grid-template-columns:1.5fr 1fr 1fr 1fr;gap:2rem}.pb-footer-logo{font-family:Georgia,serif;font-size:1.2rem;font-weight:800;color:#111;margin-bottom:.3rem}.pb-footer-tagline{font-size:.72rem;color:#666;margin-bottom:1rem}.pb-footer-col h4{font-size:.65rem;font-weight:800;color:#111;text-transform:uppercase;letter-spacing:.08em;margin:0 0 .8rem;padding-bottom:.4rem;border-bottom:2px solid #ce1126;text-align:left}.pb-footer-col a{display:block;font-size:.78rem;color:#666;text-decoration:none;margin-bottom:.4rem;text-align:left}.pb-footer-col a:hover{color:#ce1126}.pb-footer-col a:focus-visible{color:#ce1126;outline:3px solid #ce1126;outline-offset:3px}.pb-footer-bottom{background:#f5f5f0;border-top:1px solid #e5e5e0;padding:1rem 2rem}.pb-footer-bottom-inner{max-width:1200px;margin:0 auto;display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:.5rem;text-align:left}.pb-footer-copy,.pb-footer-owner{font-size:.68rem;color:#777}@media(max-width:768px){.pb-footer-main{grid-template-columns:1fr 1fr;padding:2rem 1rem}.pb-footer-bottom{padding:1rem}}@media(max-width:520px){.pb-footer-main{grid-template-columns:1fr}.pb-footer-bottom-inner{align-items:flex-start;flex-direction:column}}
</style><footer class="pb-footer" data-pb-site-footer><div class="pb-footer-main"><div class="pb-footer-brand"><div class="pb-footer-logo">🇵🇷 Planeta Boricua</div><div class="pb-footer-tagline">Más Boricua Que Un Mofongo</div></div><div class="pb-footer-col"><h4>Portal</h4>${editorialSections.map(([href,label]) => `<a href="${href}">${label}</a>`).join('')}<a href="/recursos">Recursos</a><a href="${commercialUrl}">Savvo</a><a href="/ahorro-local">Ahorro local</a><a href="/agenda-boricua">Agenda Boricua</a></div><div class="pb-footer-col"><h4>Comunidad</h4><a href="/feria-artesanos">Feria Digital de Artesanías 🎨</a>${process.env.PB_TALENT_ENABLED !== 'true' ? '' : '<a href="/talento-boricua">Talento Boricua · Música y tradición</a>'}<a href="/pueblos">Nuestros pueblos</a><a href="/grupos-boricuas">Oficina digital para tu grupo</a><a href="/compartir-evento-boricua">Comparte un evento gratis</a><a href="/anunciate-en-pb">Anúnciate en PB</a><a href="/contacto">Contacto</a></div><div class="pb-footer-col"><h4>Legal</h4><a href="/quienes-somos">Quiénes Somos</a><a href="/privacidad-boricua">Privacidad</a><a href="/terminos-boricua">Términos</a><a href="/afiliados-boricua">Afiliados</a></div></div><div class="pb-footer-bottom"><div class="pb-footer-bottom-inner"><div class="pb-footer-copy">© 2026 Planeta Boricua · masboricuaqueunmofongo.com · Todos los derechos reservados</div><div class="pb-footer-owner">Proyecto cultural y editorial independiente 🇵🇷</div></div></div></footer>`;
}

function withPBSiteFooter(html, { social = '' } = {}) {
  if (typeof html !== 'string' || !html.includes('</body>')) return html;

  let output = html
    .replace(/<style\b[^>]*data-pb-site-footer-styles[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, '');

  const socialHtml = output.includes('data-pb-social-follow') ? '' : social;
  const vitals = output.includes('/js/pb-web-vitals.js') ? '' : '<script src="/js/pb-web-vitals.js?v=1" defer></script>';
  return output.replace('</body>', `${socialHtml}${renderPBSiteFooter()}${vitals}</body>`);
}

module.exports = { renderPBSiteFooter, withPBSiteFooter };
