const {branches,markets} = require('../../data/pb-aguzao-prices');
const { date, places, offers } = require('../../data/pb-aguzao-demo');

function demoOffers({ selected, path }) {
  const matching = offers.filter(offer=>offer.id===selected);
  const cards = (matching.length ? matching : offers).map(offer => `
    <article class="ba-offer" data-demo-offer data-area="${offer.place}" data-group="${offer.group}" data-search="${offer.keywords}">
      <p class="ba-kicker">${offer.group} · ${places.get(offer.place)}</p>
      <h3>${offer.name}</h3>
      <p>${offer.business}</p>
      <p class="ba-price">${offer.price} <small>${offer.unit}</small></p>
      <p>${offer.terms}</p>
      <div class="ba-offer-actions">
        <button type="button" class="ba-secondary" data-list-add="${offer.name}" data-list-note="${offer.business}, ${places.get(offer.place)} · ${offer.price} ${offer.unit} · Demo 2036">Añadir a lista</button>
        <a href="/bori-aguzao/demo-qr/${offer.id}.png" download>Descargar QR de ejemplo</a>
      </div>
    </article>`).join('');
  return `<section id="ofertas-demo" class="ba-section" aria-labelledby="ba-demo-title">
    <div class="ba-section-head"><div><p class="ba-kicker">Vista 2036 · Ofertas de ejemplo</p><h2 id="ba-demo-title">Especiales cerca de ti</h2><p>Semana del ${date}. Los comercios, precios y ofertas de esta vista son ficticios.</p></div>
    <a href="${path}#shoppers" class="ba-secondary">Ver shoppers oficiales</a></div>
    ${matching.length ? `<p><a href="${path}?vista=2036#ofertas-demo">Ver todas las ofertas de ejemplo</a></p>` : `
    <form class="ba-demo-filter" data-demo-filter>
      <label>Producto o servicio<input name="query" type="search" placeholder="Ej. pollo, pintura, corte"></label>
      <label>Zona<select name="area"><option value="">Todas las zonas</option>${[...places].map(([id,label])=>`<option value="${id}">${label}</option>`).join('')}</select></label>
      <label>Categoría<select name="group"><option value="">Todas las categorías</option>${[...new Set(offers.map(o=>o.group))].map(group=>`<option>${group}</option>`).join('')}</select></label>
    </form>
    <p class="ba-results" data-demo-results role="status"></p>`}
    <div class="ba-offers-grid">${cards}</div>
  </section>`;
}

const notebook = ({offersAvailable,selected}) => `<section id="mi-libreta" class="ba-section" aria-labelledby="ba-list-title" data-ba-panel>
  <div class="ba-section-head">
    <div><h2 id="ba-list-title">Mi libreta de compra</h2><p>Pega tu lista o añade artículos. Se guarda en este navegador.</p></div>
    <button type="button" class="ba-secondary" data-list-pdf disabled>Descargar PDF</button>
  </div>
  <form data-list-form class="ba-list-form"><label for="ba-item" class="ba-sr-only">Artículos para la compra</label><textarea id="ba-item" rows="2" maxlength="3000" required placeholder="Ej. papas, arroz, leche"></textarea><button class="ba-primary">Añadir a mi libreta</button></form>
  <p data-list-empty class="ba-empty">La lista está vacía. Añade un artículo o dile a Nayeli «Anota pollo, arroz y leche».</p>
  <div data-list-items></div>
  <div data-saved-route></div>
  ${offersAvailable ? `<form data-list-offers class="aguzao-filters ba-offer-search">
    <input type="hidden" name="pueblo" value="${selected}">
    <button class="ba-primary" type="submit" disabled>Buscar especiales de mi lista</button>
    <button class="ba-secondary" type="button" data-nayeli-list-search hidden>Pedirle ayuda a Nayeli</button>
  </form><p data-list-offers-status class="ba-results" role="status" tabindex="-1"></p><div data-list-offers-results></div>` : ''}
  <p data-list-status class="ba-results" role="status"></p>
  <button type="button" class="ba-secondary" data-open-nayeli hidden>Ayuda de Nayeli</button>
  <noscript>Activa JavaScript para guardar tu lista y descargarla.</noscript>
</section>`;

const branchOptions = selected=>branches.map(branch=>
  `<option value="${branch.id}" data-market="${branch.market}"${selected===branch.id?' selected':''}>${branch.label}</option>`
).join('');

const prDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'});
function compare(selected) {
  const today = prDay.format(new Date());
  const ready = Object.values(markets).every(market=>market.start<=today && today<=market.end);
  return `<section id="compara-mi-compra" class="ba-section ba-compare" aria-labelledby="ba-compare-title" data-ba-panel>
  <div class="ba-section-head"><div><h2 id="ba-compare-title">Compara mi compra</h2><p>Compara tu libreta en las sucursales incluidas de Hatillo y Arecibo.</p></div>
  <a class="ba-secondary" href="#mi-libreta">Editar mi libreta</a></div>
  ${ready ? '' : '<p class="ba-compare-note">Faltan precios vigentes de las dos cadenas para comparar. Puedes abrir los shoppers oficiales mientras se actualizan los datos.</p>'}
  <form data-compare-form class="ba-compare-form">
    <fieldset class="ba-origin">
      <legend>Tu ubicación</legend>
      <div class="ba-origin-controls">
        <button type="button" class="ba-location-button" data-use-location hidden>Usar mi ubicación</button>
        <label for="ba-origin-address">O escribe una dirección en Puerto Rico<input id="ba-origin-address" name="address" type="text" maxlength="180" autocomplete="off" placeholder="Calle, lugar o dirección y municipio"></label>
      </div>
      <p class="ba-location-status" data-location-status role="status"></p>
      <p>Al comparar, usamos tu punto de salida para calcular la ruta con Google Maps.</p>
    </fieldset>
    <label>Supermercado de destino<select name="destination">${branchOptions('kash-arecibo')}</select></label>
    <label>Parada que quieres evaluar<select name="stop">${branchOptions('econo-hatillo')}</select></label>
    <details class="ba-compare-options"><summary>Ajustar minutos y gasolina</summary><div>
      <label>Máximo de minutos extra<input name="maxMinutes" type="number" min="0" max="30" value="10" required></label>
      <label>Costo extra estimado en gasolina ($)<input name="extraCost" type="number" min="0" max="30" step=".01" value="0" required></label>
    </div></details>
    <div class="ba-compare-buttons"><button type="submit" class="ba-primary">Comparar mi lista</button>
    <button type="button" class="ba-secondary" data-compare-sample data-sample-origin="${selected==='arecibo'?'arecibo':'hatillo'}">Probar con 3 artículos</button></div>
  </form>
  <p class="ba-results" data-compare-status role="status"></p>
  <div data-compare-result></div>
  <noscript>Activa JavaScript para comparar tu compra.</noscript>
</section>`;
}

const business = `<section id="comercios" class="ba-business" aria-labelledby="ba-business-title" data-ba-panel>
  <div><p class="ba-kicker">Para comercios</p><h2 id="ba-business-title">Publica tus ofertas locales</h2>
  <p>Envía tu shopper, cupón o especial vigente. Tu oferta aparece en Bori-Aguza’o en las zonas de las sucursales donde aplica.</p>
  <p>La ficha básica es gratis. La publicación de ofertas cuesta <strong>$10 al mes por cada sucursal que incluyas.</strong></p></div>
  <details><summary>Enviar una oferta</summary>
    <form data-business-form>
      <label>Negocio<input name="business" required maxlength="100"></label>
      <label>Oferta o especial<input name="offer" required maxlength="180" placeholder="Ej. Corte y barba por $25"></label>
      <label>Sucursales donde aplica<input name="locations" required maxlength="280" placeholder="Ciudad y dirección de cada sucursal"></label>
      <label>Vence el<input name="expires" type="date" required></label>
      <label>Enlace al shopper (opcional)<input name="url" type="url" maxlength="300" placeholder="https://"></label>
      <button type="submit" class="ba-primary">Preparar correo</button>
      <small>Se abre tu correo con la propuesta. Puedes adjuntar el shopper en PDF antes de enviarlo.</small>
    </form>
    <noscript><a href="mailto:masboricuaqueunmofongo@gmail.com?subject=Oferta%20para%20Bori-Aguza%27o">Enviar por correo</a></noscript>
  </details>
</section>`;

module.exports = { demoOffers, notebook, compare, business };
