const towns = new Map(require('../../data/pb-municipalities'));
const {stores,localStores} = require('../../data/pb-shoppers');
const florida = require('../../data/pb-shoppers-fl');
const {notebook, compare, business} = require('./aguzao-tools');
const amazonCampaigns = require('../../../data/pb-ads/boriaguzao.json');
const {searchOfferQuery, indexedStores, shopperOffers} = require('../../services/nayeli-shopper-search');

const escape = value => value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const options = [...towns].sort((a,b)=>a[1].localeCompare(b[1],'es-PR'));
const zipTowns = new Map(Object.entries(require('../../data/pb-towns'))
  .filter(([,town])=>/^\d{5}$/.test(town.zip || '')).map(([slug,town])=>[town.zip,slug]));
const shopperTowns = new Set(stores.flatMap(store=>store.towns));
const verifiedTowns = new Set([...shopperTowns,...localStores.map(store=>store.town)]);

const {commercialUrl,savingsPath:root} = require('../../services/pb-savvo-brand');
const floridaPath = root + '/florida-central';
const counties = new Map(florida.counties.map(([id, label, areas]) => [id, {label, areas}]));
const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const offerDate = new Intl.DateTimeFormat('es-PR',{day:'numeric',month:'long',timeZone:'UTC'});
// These publisher pages allow cross-origin display. Other stores use our verified
// prices when available and keep the original as an explicit, optional link.
const embeddedStores = new Set(['amigo','econo','mr-special','presidente','key-food']);

const amazonById = new Map(amazonCampaigns.map(campaign => [campaign.id,campaign]));
const amazonCollections = [
  ['hogar','Soluciones para el hogar'],
  ['auto','Accesorios para tu auto'],
  ['herramientas','Herramientas para tu taller'],
  ['gorras','Gorras y sombreros de Puerto Rico']
];

function amazonSelections() {
  const storefront = amazonById.get('pbad-boriaguzao-general');
  return `<section id="amazon" class="ba-section ba-amazon" aria-labelledby="ba-amazon-title">
    <div class="ba-section-head"><div>
      <h2 id="ba-amazon-title">Selecciones en Amazon</h2>
      <p>Explora las listas de Savvo por categoría.</p>
    </div></div>
    <p class="ba-amazon-disclosure"><strong>Enlaces afiliados.</strong> Como afiliados de Amazon, generamos ingresos por compras elegibles.</p>
    <ul class="ba-amazon-grid">
      ${amazonCollections.map(([id,title])=>{
        const {image,destinationUrl} = amazonById.get('pbad-boriaguzao-'+id);
        return `<li><a class="ba-amazon-card" href="${escape(destinationUrl)}" target="_blank" rel="sponsored noopener noreferrer" data-pb-event="bori_aguzao_amazon_open" data-pb-method="${id}">
          <img src="${escape(image)}" alt="" width="384" height="384" loading="lazy" decoding="async">
          <div class="ba-amazon-copy"><h3>${escape(title)}</h3><span>Ver lista <span aria-hidden="true">→</span><span class="ba-sr-only"> en Amazon (abre en otra pestaña)</span></span></div>
        </a></li>`;
      }).join('')}
    </ul>
    <a class="ba-secondary ba-amazon-store" href="${escape(storefront.destinationUrl)}" target="_blank" rel="sponsored noopener noreferrer" data-pb-event="bori_aguzao_amazon_open" data-pb-method="tienda">Ver la tienda completa en Amazon <span aria-hidden="true">→</span><span class="ba-sr-only"> (abre en otra pestaña)</span></a>
  </section>`;
}

function option(id, label, selected) {
  return `<option value="${id}"${id===selected?' selected':''}>${escape(label)}</option>`;
}

function viewerPath(path,zone,storeId,branch) {
  const query = new URLSearchParams({shopper:storeId});
  if (zone) query.set(path===floridaPath?'zona':'pueblo',zone);
  if (branch!==undefined) query.set('sucursal',branch);
  return path+'?'+query+'#visor-shopper';
}

function shopperLink(store, href, label, regionPrefix) {
  const title = label.includes(store.name) ? label : label+' de '+store.name;
  return `<a href="${escape(href)}" class="ba-secondary" aria-label="${escape(title)}" data-shopper-view data-pb-event="bori_aguzao_shopper_open" data-pb-method="${regionPrefix}${store.id}">${escape(label)}</a>`;
}

function offerCard(offer, product, path, selected) {
  const data = offer.shoppingOffer;
  const viewer = escape(viewerPath(path,selected,offer.shopperId));
  if (!data) return `<article class="shopper"><h3>Oferta por confirmar</h3><p>${escape(offer.detail)}</p>
    <a href="${viewer}" data-shopper-view data-pb-event="bori_aguzao_shopper_open" data-pb-method="product_search">Ver shopper</a></article>`;
  return `<article class="shopper ba-offer">
    <h3>${escape(data.name)}</h3><p class="ba-offer-store">${escape(data.store)}</p>
    <p class="ba-price">${money.format(data.price/100)} <small>por ${escape(data.unit)}</small></p>
    ${data.unitPrice ? `<p>Equivale a ${escape(data.unitPrice)}.</p>` : ''}
    <p>Vigente hasta el ${offerDate.format(new Date(data.end+'T12:00:00Z'))}.${data.general?' Confirma que aplique en tu sucursal.':''}</p>
    ${data.terms ? `<p>${escape(data.terms)}</p>` : ''}
    <button class="ba-secondary" type="button" data-list-add="${escape(data.name)}" data-list-target="${escape(product)}" data-list-offer="${escape(JSON.stringify(data))}">Guardar esta oferta</button>
    <a href="${viewer}" data-shopper-view data-pb-event="bori_aguzao_shopper_open" data-pb-method="product_search">Ver shopper</a>
  </article>`;
}

function renderViewer(stores, selected, path, storeId, branch, isFlorida, areaName, includesCity) {
  const store = stores.find(entry=>entry.id===storeId);
  const requestedOutlet = typeof branch==='string' && /^\d{1,2}$/.test(branch) ? store?.ads?.[Number(branch)] : null;
  const outlet = requestedOutlet && includesCity(requestedOutlet.city) ? requestedOutlet : null;
  const source = outlet?.url || store?.url;
  const title = store ? store.name+(outlet ? ' · '+outlet.address : '') : 'Shopper no disponible';
  const offers = store && !isFlorida ? shopperOffers(selected,store) : [];
  const canEmbed = Boolean(source && embeddedStores.has(store.id));
  const back = path+(selected ? '?'+new URLSearchParams({[isFlorida?'zona':'pueblo']:selected}) : '')+'#shoppers';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
    <title>${escape(title)} | Savvo</title><link rel="stylesheet" href="/css/pb-aguzao.css?v=7"></head><body><main class="aguzao">
    <a class="ba-secondary ba-viewer-back" href="${escape(back)}">Volver a shoppers</a>
    <section id="visor-shopper" aria-labelledby="ba-viewer-title">
      <h2 id="ba-viewer-title">${escape(title)}</h2>
      ${outlet || areaName && store?.towns.some(includesCity) ? `<p>${escape(outlet ? florida.cities.get(outlet.city) : areaName)}</p>` : ''}
      ${canEmbed ? `<iframe class="ba-flyer-frame" src="${escape(source)}" title="Circular oficial de ${escape(store.name)}"
        sandbox="allow-scripts allow-same-origin" referrerpolicy="no-referrer"></iframe>` : ''}
      ${offers.length ? `<h3>Ofertas verificadas en Savvo</h3><ul class="ba-flyer-offers">${offers.map(offer=>`<li>
        <strong>${escape(offer.name)}</strong><span>${money.format(offer.price/100)} por ${escape(offer.unit)}</span>
        <small>Hasta el ${offerDate.format(new Date(offer.end+'T12:00:00Z'))}.${offer.terms?' '+escape(offer.terms):''}${offer.general?' Confirma que aplique en tu sucursal.':''}</small>
      </li>`).join('')}</ul>` : canEmbed ? '' : '<p>Todavía no hay una circular disponible para mostrar aquí ni precios vigentes verificados para esta tienda y zona.</p>'}
      ${source ? `<p class="ba-viewer-source"><a href="${escape(source)}" target="_blank" rel="noopener noreferrer">Abrir circular oficial en otra pestaña ↗</a></p>`
        : store?.ads ? `<ul>${store.ads.map((ad,index)=>includesCity(ad.city) ? `<li><a href="${escape(viewerPath(path,selected,store.id,index))}">${escape(florida.cities.get(ad.city)+' · '+ad.address)}</a></li>` : '').join('')}</ul>` : ''}
    </section></main></body></html>`;
}

module.exports = function renderBoriAguzao(requestedArea, region = 'pr', product = '', zip = '', requestedShopper = '', branch) {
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
  if (typeof requestedShopper==='string' && requestedShopper) {
    return renderViewer(regionStores,selected,path,requestedShopper,branch,isFlorida,name,includesCity);
  }
  const showCompare = !isFlorida && (!selected || ['hatillo','arecibo'].includes(selected));
  const zoneName = name || (isFlorida?'Florida Central y Tampa Bay':'Todo Puerto Rico');
  const selectOptions = isFlorida
    ? option('', 'Toda la región', selected) + florida.counties.map(([id, label, areas])=>
        `<optgroup label="${label}">${option(id, `Todo el condado de ${label}`, selected)}${areas.map(([slug, city])=>option(slug, city, selected)).join('')}</optgroup>`
      ).join('')
    : [['','Todo Puerto Rico'],...options].map(([slug,label])=>option(slug,label,selected)).join('');
  const offers = !isFlorida && product && !zipError ? searchOfferQuery(product,selected) : null;
  const coverage = isFlorida ? [] : offers?.indexedStores || indexedStores(selected);
  const verifiedOffers = offers?.links.filter(offer=>offer.shoppingOffer).length || 0;
  const areaQuery = selected ? '?' + new URLSearchParams({[isFlorida?'zona':'pueblo']:selected}) : '';
  const regions = `<nav class="aguzao-regions" aria-label="Región de compra"><a href="${root}#zona" data-buy-region="pr"${isFlorida?'':' aria-current="page"'}>Puerto Rico</a><a href="${floridaPath}#zona" data-buy-region="fl"${isFlorida?' aria-current="page"':''}>Florida Central y Tampa Bay</a></nav>`;
  const fallback = isFlorida || !matching.length || !selected ? '<p><a href="#shoppers">Ver shoppers oficiales</a></p>'
    : `<div class="ba-fallback"><h3>Shoppers oficiales en ${escape(name)}</h3><ul>${matching.map(store=>`<li>${shopperLink(store,viewerPath(path,selected,store.id),`Ver shopper de ${store.name}`,'')}</li>`).join('')}</ul></div>`;
  const productSearch = isFlorida ? '' : `<section id="ofertas" class="ba-section" aria-labelledby="ba-offer-title" data-ba-panel>
    <div class="ba-section-head"><div><h2 id="ba-offer-title">¿Qué vas a comprar?</h2><p>Busca un producto en los shoppers con precios verificados para ${escape(zoneName)}. <a href="#zona">Cambiar zona</a></p></div></div>
    <form class="aguzao-filters ba-offer-search" action="${root}/buscar#ofertas" method="post">
      <input type="hidden" name="pueblo" value="${selected}">
      ${zipTown ? `<input type="hidden" name="zip" value="${escape(zip)}">` : ''}
      <label for="aguzao-product">Producto<input id="aguzao-product" name="producto" type="search" maxlength="100" placeholder="Ej. arroz, leche o detergente" value="${escape(product)}" required></label>
      <button type="submit" class="ba-primary">Buscar ofertas</button>
    </form>
    ${zipTown ? `<p class="ba-results">Buscando en ${escape(name)} · ZIP ${escape(zip)}.</p>` : ''}
    ${offers ? `<p class="ba-results" role="status" data-offer-result="${verifiedOffers ? 'found' : coverage.length ? 'empty' : 'no_coverage'}">${escape(verifiedOffers ? offers.reply : coverage.length
      ? `No encontramos un precio vigente verificado para «${product}» en los shoppers que hemos revisado en ${zoneName}.`
      : `Todavía no tenemos precios vigentes verificados en ${zoneName}. Puedes consultar los shoppers de tu zona.`)}</p>
      ${offers.links.length ? `<div class="shoppers-grid">${offers.links.map(offer=>offerCard(offer,product,path,selected)).join('')}</div>` : ''}
      ${verifiedOffers ? '' : fallback}` : ''}
  </section>`;
  const cards = matching.map(store=>{
    const areas = store.towns.filter(includesCity);
    const covered = isFlorida
      ? (areas.length>4 ? `${areas.length} ciudades y áreas` : areas.map(id=>cities.get(id)).join(' · '))
      : name || `${store.towns.length} ${store.towns.length===1?'municipio':'municipios'}`;
    const regionPrefix = isFlorida ? 'fl-' : '';
    const links = store.ads
      ? store.ads.filter(ad=>includesCity(ad.city)).map(ad=>
          shopperLink(store,viewerPath(path,selected,store.id,store.ads.indexOf(ad)),`Shopper de ${cities.get(ad.city)}${ad.address?` · ${ad.address}`:''}`,regionPrefix)
        ).join('')
      : shopperLink(store,viewerPath(path,selected,store.id),'Ver shopper',regionPrefix);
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
    : 'Busca los shoppers de supermercados por municipio en Savvo. Directorio gratuito de Planeta Boricua.';
  const filterLabel = isFlorida ? 'Condado o ciudad' : 'Municipio';
  const filterName = isFlorida ? 'zona' : 'pueblo';
  const instructions = isFlorida
    ? 'Escoge tu condado o ciudad. Si el supermercado te pide un ZIP o una sucursal, confirma que sea la tuya para ver los especiales de tu área.'
    : 'Escoge tu municipio. Consulta la vigencia y las condiciones de cada especial en el shopper del supermercado.';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Savvo | Ahorro local · Planeta Boricua</title><meta name="description" content="${description}">
  <link rel="canonical" href="https://www.masboricuaqueunmofongo.com${path}"><link rel="stylesheet" href="/css/pb-aguzao.css?v=10">
  <script src="/js/pb-aguzao-list.js?v=4" defer></script><script src="/js/pb-aguzao.js?v=7" defer></script><script src="/js/pb-aguzao-compare.js?v=5" defer></script>
  </head><body><main class="aguzao" data-region="${isFlorida?'fl':'pr'}" data-zone="${selected}">
  <section class="ahorro-hero" aria-labelledby="ba-hero-title">
    <div class="ba-hero-copy">
      <a class="ba-brand" href="${commercialUrl}"><img src="/img/savvo-marca.svg" alt="" width="60" height="60"><span>Savvo<span class="ba-brand-dot">.</span></span></a>
      <h1 id="ba-hero-title">Haz la compra <span>con ventaja.</span></h1>
      <a class="ba-savvo-cta" href="${commercialUrl}">Visita AskSavvo.com <span aria-hidden="true">→</span></a>
    </div>
    <div class="ba-hero-photo" aria-hidden="true"></div>
  </section>
  <section id="zona" class="ba-zone" aria-labelledby="ba-zone-title">
    <details data-ba-zone${zipError?' open':''}><summary><span id="ba-zone-title">Zona de compra</span><strong>${escape(zoneName)}</strong><span class="ba-zone-action">Cambiar zona</span></summary>
    ${regions}
    <form class="aguzao-filters ba-zone-form" action="${path}#${isFlorida?'shoppers':'ofertas'}" method="get">
      <label for="aguzao-area">${filterLabel}<select id="aguzao-area" name="${filterName}">${selectOptions}</select></label>
      ${isFlorida ? '' : `<label for="aguzao-zip">O usa tu ZIP<input id="aguzao-zip" name="zip" inputmode="numeric" pattern="[0-9]{5}" maxlength="5" placeholder="Ej. 00659" value="${zipError?escape(zip):''}"></label>`}
      <button type="submit" class="ba-primary">Ver mi zona</button>
    </form>
    ${zipError ? '<p class="ba-results" role="alert">Todavía no tenemos ese ZIP. Puedes limpiar el campo y elegir tu municipio.</p>' : ''}
    <p class="ba-zone-coverage">${zipTown?'ZIP '+escape(zip)+' · ':''}${isFlorida ? 'Shoppers oficiales por ciudad o sucursal.' : coverage.length ? `Precios vigentes de ${escape(coverage.join(', '))}.` : 'Aún no hay precios vigentes cargados para esta selección. Consulta los shoppers oficiales.'}</p>
    </details>
  </section>
  <nav class="ba-nav ba-task-nav" aria-label="Herramientas de Savvo">
    ${isFlorida ? '' : '<a href="#ofertas" data-ba-tab>Buscar ofertas</a>'}
    <a href="#shoppers" data-ba-tab>Ver shoppers</a>
    <a href="#mi-libreta" data-ba-tab>Mi libreta <span data-list-count hidden></span></a>
    ${showCompare ? '<a href="#compara-mi-compra" data-ba-tab>Comparar mi compra</a>' : ''}
    <a href="#amazon">Selecciones en Amazon</a>
  </nav>
  ${productSearch}
  ${notebook({offersAvailable:!isFlorida,selected})}
  ${showCompare ? compare(selected) : ''}
  <section id="shoppers" class="shoppers-section ba-section" aria-labelledby="shopper-title" data-ba-panel>
  <div class="ba-section-head"><div><h2 id="shopper-title">${escape(title)}</h2><p>${instructions}</p></div></div>
  <p class="aguzao-count">${escape(count)}</p>
  ${cards?`<div class="shoppers-grid">${cards}</div>`:'<p class="ba-empty">Todavía no tenemos un enlace oficial a un shopper para este municipio.</p>'}
  ${directoryCards?`<section class="ba-section"><h2>Comercios locales</h2><p>Consulta sus especiales directamente con el comercio.</p><div class="shoppers-grid">${directoryCards}</div></section>`:''}
  <p class="ba-shopper-business"><a href="#comercios">¿Tienes un comercio? Publica tus ofertas</a></p></section>
  ${amazonSelections()}
  ${business}
  <dialog class="ba-shopper-dialog" aria-labelledby="ba-dialog-title" data-shopper-dialog>
    <div class="ba-dialog-head"><h2 id="ba-dialog-title">Shopper</h2><form method="dialog"><button type="submit" class="ba-secondary" autofocus>Cerrar</button></form></div>
    <div class="ba-dialog-content" data-shopper-content></div>
  </dialog>
  </main></body></html>`;
};
