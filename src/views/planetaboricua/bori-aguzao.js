const towns = new Map(require('../../data/pb-municipalities'));
const {stores,localStores} = require('../../data/pb-shoppers');
const florida = require('../../data/pb-shoppers-fl');
const {notebook, compare, business} = require('./aguzao-tools');
const {searchOfferQuery} = require('../../services/nayeli-shopper-search');

const escape = value => value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const options = [...towns].sort((a,b)=>a[1].localeCompare(b[1],'es-PR'));
const zipTowns = new Map(Object.entries(require('../../data/pb-towns'))
  .filter(([,town])=>/^\d{5}$/.test(town.zip || '')).map(([slug,town])=>[town.zip,slug]));
const shopperTowns = new Set(stores.flatMap(store=>store.towns));
const verifiedTowns = new Set([...shopperTowns,...localStores.map(store=>store.town)]);

const root = '/bori-aguzao';
const floridaPath = root + '/florida-central';
const counties = new Map(florida.counties.map(([id, label, areas]) => [id, {label, areas}]));

function option(id, label, selected) {
  return `<option value="${id}"${id===selected?' selected':''}>${escape(label)}</option>`;
}

function shopperLink(store, url, label, regionPrefix) {
  return `<a href="${escape(url)}" target="_blank" rel="noopener noreferrer" aria-label="${escape(label)} de ${escape(store.name)} (abre en otra pestaña)" data-pb-event="bori_aguzao_shopper_open" data-pb-method="${regionPrefix}${store.id}">${escape(label)} ↗</a>`;
}

module.exports = function renderBoriAguzao(requestedArea, region = 'pr', product = '', zip = '') {
  const isFlorida = region === 'fl';
  const path = isFlorida ? floridaPath : root;
  const cities = isFlorida ? florida.cities : towns;
  const county = isFlorida ? counties.get(requestedArea) : undefined;
  const zipTown = !isFlorida && zipTowns.get(zip);
  const zipError = Boolean(zip && !zipTown);
  const selected = zipTown || (cities.has(requestedArea) || county ? requestedArea : '');
  const name = county ? `el condado de ${county.label}` : cities.get(selected);
  const selectedCities = county ? county.areas.map(([id])=>id) : [selected];
  const regionStores = isFlorida ? florida.stores : stores;
  const includesCity = id => !selected || selectedCities.includes(id);
  const matching = regionStores.filter(store=>store.towns.some(includesCity));
  const selectOptions = isFlorida
    ? option('', 'Toda la región', selected) + florida.counties.map(([id, label, areas])=>
        `<optgroup label="${label}">${option(id, `Todo el condado de ${label}`, selected)}${areas.map(([slug, city])=>option(slug, city, selected)).join('')}</optgroup>`
      ).join('')
    : [['','Todo Puerto Rico'],...options].map(([slug,label])=>option(slug,label,selected)).join('');
  const offers = !isFlorida && product && !zipError ? searchOfferQuery(product,selected) : null;
  const productSearch = isFlorida ? '' : `<section id="ofertas" class="ba-section" aria-labelledby="ba-offer-title">
    <div class="ba-section-head"><div><h2 id="ba-offer-title">¿Qué vas a comprar?</h2><p>Busca ofertas vigentes en los shoppers que ya tenemos cargados. El ZIP identifica el municipio cuando está disponible.</p></div></div>
    <form class="aguzao-filters ba-offer-search" action="${root}/buscar#ofertas" method="post">
      <label for="aguzao-product">Producto<input id="aguzao-product" name="producto" type="search" maxlength="100" placeholder="Ej. detergentes en especial" value="${escape(product)}" required></label>
      <label for="aguzao-zip">ZIP <input id="aguzao-zip" name="zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="Ej. 00659" value="${escape(zip)}"></label>
      <label for="aguzao-offer-town">Municipio (si prefieres)<select id="aguzao-offer-town" name="pueblo">${selectOptions}</select></label>
      <button type="submit" class="ba-primary">Buscar ofertas</button>
    </form>
    ${zipError ? '<p role="alert">Todavía no tenemos ese ZIP en Bori-Aguza’o. Borra el ZIP y escoge tu municipio para buscar.</p>' : ''}
    ${zipTown ? `<p class="ba-results">Buscando en ${escape(name)} · ZIP ${escape(zip)}.</p>` : ''}
    ${offers ? `<p class="ba-results" role="status" data-offer-result="${offers.links.length ? 'found' : 'empty'}">${escape(offers.reply)}</p>
      ${offers.links.length ? `<div class="shoppers-grid">${offers.links.map(offer=>`<article class="shopper">
        <h3>${escape(offer.shoppingItem || product)}</h3><p>${escape(offer.detail)}</p>
        ${offer.shoppingItem ? `<button class="ba-secondary" type="button" data-list-add="${escape(offer.shoppingItem)}" data-list-target="${escape(product)}" data-list-offer="${escape(JSON.stringify(offer.shoppingOffer))}">Guardar esta oferta</button>` : ''}
        <a href="${escape(offer.href)}" target="_blank" rel="noopener noreferrer" data-pb-event="bori_aguzao_shopper_open" data-pb-method="product_search">${escape(offer.label)} ↗</a>
      </article>`).join('')}</div>` : '<p><a href="#shoppers">Ver shoppers oficiales de tu zona</a></p>'}` : ''}
  </section>`;
  const cards = matching.map(store=>{
    const areas = store.towns.filter(includesCity);
    const covered = isFlorida
      ? (areas.length>4 ? `${areas.length} ciudades y áreas` : areas.map(id=>cities.get(id)).join(' · '))
      : name || `${store.towns.length} ${store.towns.length===1?'municipio':'municipios'}`;
    const regionPrefix = isFlorida ? 'fl-' : '';
    const links = store.ads
      ? store.ads.filter(ad=>includesCity(ad.city)).map(ad=>
          shopperLink(store, ad.url, `Shopper de ${cities.get(ad.city)}${ad.address?` · ${ad.address}`:''}`, regionPrefix)
        ).join('')
      : shopperLink(store, store.url, 'Ver shopper oficial', regionPrefix);
    return `<article class="shopper"><h3>${escape(store.name)}</h3><p>${escape(covered)}</p>${links}<a class="shopper-secondary" href="${escape(store.locations)}" target="_blank" rel="noopener noreferrer">Ver sucursales ↗</a>${store.id==='jf-montalvo'?'<p class="shopper-note">La tienda pide un correo para descargarlo.</p>':''}</article>`;
  }).join('');
  const directory = isFlorida ? [] : localStores.filter(store=>selected && store.town===selected);
  const directoryCards = directory.map(store=>
    `<article class="shopper"><h3>${store.name}</h3><p>${name}</p><a href="${escape(store.url)}" target="_blank" rel="noopener noreferrer" aria-label="Consultar la ubicación de ${store.name} (abre en otra pestaña)">Consultar ubicación ↗</a></article>`
  ).join('');
  const count = isFlorida
    ? selected
      ? `${matching.length} ${matching.length===1?'comercio con shopper':'comercios con shoppers'} en ${name}`
      : `${regionStores.length} comercios con shoppers · ${cities.size} ciudades y áreas · ${counties.size} condados`
    : selected
      ? `${matching.length} ${matching.length===1?'enlace a shopper':'enlaces a shoppers'} en ${name}`
      : `${stores.length} shoppers · ${verifiedTowns.size} de ${towns.size} municipios con comercios identificados`;
  const title = name ? `Shoppers en ${name}` : isFlorida ? 'Shoppers de Florida Central y Tampa Bay' : 'Shoppers de Puerto Rico';
  const description = isFlorida
    ? 'Encuentra los circulares oficiales de supermercados por condado o ciudad en Florida Central y Tampa Bay.'
    : 'Busca los shoppers de supermercados por municipio en Bori-Aguza’o. Directorio gratuito de Planeta Boricua.';
  const filterLabel = isFlorida ? 'Condado o ciudad' : 'Municipio';
  const filterName = isFlorida ? 'zona' : 'pueblo';
  const instructions = isFlorida
    ? 'Escoge tu condado o ciudad. Si el supermercado te pide un ZIP o una sucursal, confirma que sea la tuya para ver los especiales de tu área.'
    : 'Escoge tu municipio. Consulta la vigencia y las condiciones de cada especial en el shopper del supermercado.';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Bori-Aguza’o | Ahorro local · Planeta Boricua</title><meta name="description" content="${description}">
  <link rel="canonical" href="https://www.masboricuaqueunmofongo.com${path}"><link rel="stylesheet" href="/css/pb-aguzao.css?v=4">
  <script src="/js/pb-aguzao-list.js?v=3" defer></script><script src="/js/pb-aguzao.js?v=4" defer></script><script src="/js/pb-aguzao-compare.js?v=2" defer></script>
  </head><body><main class="aguzao">
  <nav class="ba-nav" aria-label="Bori-Aguza’o">
    <a class="ba-brand" href="${path}"><span aria-hidden="true">↗</span> Bori-Aguza’o</a>
    <div>${isFlorida ? '' : '<a href="#ofertas">Buscar ofertas</a>'}<a href="#shoppers">Shoppers</a><a href="#mi-libreta">Mi libreta <span data-list-count hidden></span></a><a href="#comercios">Para comercios</a></div>
  </nav>
  <section class="ahorro-hero" aria-labelledby="ba-hero-title">
    <div class="ba-hero-copy"><p class="ba-kicker">Ofertas locales · Planeta Boricua</p>
    <h1 id="ba-hero-title">Haz la compra<br>con ventaja.</h1>
    <p>${isFlorida ? 'Abre los shoppers de tu zona y prepara tu lista. Por ahora, las rutas de compra que comparamos son de Hatillo y Arecibo.' : 'Arma tu lista, busca especiales y guarda las ofertas que vas a comprar.'}</p>
    <div class="ba-hero-actions">${isFlorida ? '<a class="ba-primary" href="#shoppers">Buscar shoppers ↓</a>' : '<a class="ba-primary" href="#ofertas">Buscar ofertas ↓</a><a class="ba-secondary" href="#mi-libreta">Mi lista</a>'}</div></div>
    <div class="ba-hero-photo" aria-hidden="true"><div class="ba-sticker">Compra<br>local.</div></div>
  </section>
  ${productSearch}
  ${notebook({offersAvailable:!isFlorida,selectOptions})}
  ${!isFlorida && (!selected || ['hatillo','arecibo'].includes(selected)) ? compare : ''}
  <section id="shoppers" class="shoppers-section ba-section" aria-labelledby="shopper-title">
  <div class="ba-section-head"><div><p class="ba-kicker">Directorio oficial</p><h2 id="shopper-title">${escape(title)}</h2><p>${instructions}</p></div></div>
  <nav class="aguzao-regions" aria-label="Región de shoppers"><a href="${root}#shoppers"${isFlorida?'':' aria-current="page"'}>Puerto Rico</a><a href="${floridaPath}#shoppers"${isFlorida?' aria-current="page"':''}>Florida Central y Tampa Bay</a></nav>
  <form class="aguzao-filters" action="${path}#shoppers" method="get"><label for="aguzao-area">${filterLabel}</label><select id="aguzao-area" name="${filterName}">${selectOptions}</select><button type="submit" class="ba-primary">Buscar</button></form>
  <p class="aguzao-count">${escape(count)}</p>
  ${cards?`<div class="shoppers-grid">${cards}</div>`:'<p class="ba-empty">Todavía no tenemos un enlace oficial a un shopper para este municipio.</p>'}</section>
  ${directoryCards?`<section class="ba-section"><h2>Comercios locales</h2><p>Consulta sus especiales directamente con el comercio.</p><div class="shoppers-grid">${directoryCards}</div></section>`:''}
  <aside class="ba-nayeli-card"><img src="/img/nayeli-soto-cruz.webp" alt="" width="104" height="104" loading="lazy"><div><h2>Haz tu lista con Nayeli</h2><p>Escríbele «Anota pollo, arroz y leche» y abre tu libreta desde el chat.</p></div><button type="button" class="ba-primary" data-open-nayeli hidden>Hablar con Nayeli</button></aside>
  ${business}
  </main></body></html>`;
};
