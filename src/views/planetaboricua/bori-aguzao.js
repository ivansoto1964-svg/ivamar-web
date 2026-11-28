const towns = new Map(require('../../data/pb-municipalities'));
const {stores,localStores} = require('../../data/pb-shoppers');

const escape = value => value.replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const options = [...towns].sort((a,b)=>a[1].localeCompare(b[1],'es-PR'));
const shopperTowns = new Set(stores.flatMap(store=>store.towns));
const verifiedTowns = new Set([...shopperTowns,...localStores.map(store=>store.town)]);

module.exports = function renderBoriAguzao(requestedTown) {
  const selected = towns.has(requestedTown) ? requestedTown : '';
  const name = towns.get(selected);
  const matching = stores.filter(store=>!selected || store.towns.includes(selected));
  const selectOptions = [['','Todo Puerto Rico'],...options].map(([slug,label])=>
    `<option value="${slug}"${slug===selected?' selected':''}>${label}</option>`
  ).join('');
  const cards = matching.map(store=>{
    const covered = name || `${store.towns.length} ${store.towns.length===1?'municipio':'municipios'}`;
    return `<article class="shopper"><h3>${store.name}</h3><p>${covered}</p><a href="${escape(store.url)}" target="_blank" rel="noopener noreferrer" aria-label="Ver shopper de ${store.name} (abre en otra pestaña)" data-pb-event="bori_aguzao_shopper_open" data-pb-method="${store.id}">Ver shopper oficial ↗</a><a class="shopper-secondary" href="${escape(store.locations)}" target="_blank" rel="noopener noreferrer">Ver sucursales ↗</a>${store.id==='jf-montalvo'?'<p class="shopper-note">La tienda pide un correo para descargarlo.</p>':''}</article>`;
  }).join('');
  const directory = localStores.filter(store=>selected && store.town===selected);
  const directoryCards = directory.map(store=>
    `<article class="shopper"><h3>${store.name}</h3><p>${name}</p><a href="${escape(store.url)}" target="_blank" rel="noopener noreferrer" aria-label="Consultar la ubicación de ${store.name} (abre en otra pestaña)">Consultar ubicación ↗</a></article>`
  ).join('');
  const count = selected
    ? `${matching.length} ${matching.length===1?'enlace a shopper':'enlaces a shoppers'} en ${name}`
    : `${stores.length} shoppers · ${verifiedTowns.size} de ${towns.size} municipios con comercios identificados`;
  const title = name ? `Shoppers en ${name}` : 'Shoppers de Puerto Rico';
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bori-Aguza’o | Shoppers de supermercados · Planeta Boricua</title><meta name="description" content="Busca los shoppers de supermercados por municipio en Bori-Aguza’o. Directorio gratuito de Planeta Boricua."><link rel="canonical" href="https://www.masboricuaqueunmofongo.com/bori-aguzao"><style>
  *{box-sizing:border-box}
  body{margin:0;background:#f7f8f4;color:#172838;font:1rem/1.5 system-ui,sans-serif}
  .aguzao{max-width:1120px;margin:auto;padding:1.4rem clamp(1rem,4vw,2rem) 5rem}
  .ahorro-hero{background:#143D36;color:#fff;padding:clamp(1.5rem,6vw,4rem);border-radius:1.15rem;border-bottom:5px solid #eab75b}
  .ahorro-hero h1{font:700 clamp(2.6rem,8vw,5rem)/1 Georgia,serif;letter-spacing:-.035em;margin:0 0 .65rem;color:#fff}
  .ahorro-hero p{font-size:clamp(1rem,2vw,1.2rem);margin:0;color:#e6f1e9}
  .shoppers-section{padding-top:1.7rem}
  .aguzao h2{font:700 clamp(1.5rem,4vw,2rem)/1.15 Georgia,serif;margin:0 0 .55rem}
  .shoppers-section>p{margin:0 0 1rem;color:#42534d}
  .aguzao-filters{display:flex;flex-wrap:wrap;gap:.5rem;margin:1rem 0 1.2rem}
  .aguzao-filters label{width:100%;font-weight:700}
  .aguzao-filters select,.aguzao-filters button{padding:.45rem .75rem;min-height:44px;border:1px solid #a4b7ab;border-radius:.55rem;font:inherit;font-weight:700}
  .aguzao-filters select{min-width:0;max-width:100%;background:#fff;color:#153D34;flex:1 1 12rem}
  .aguzao-filters button{background:#143D36;color:#fff;border-color:#143D36;cursor:pointer}
  .aguzao-count{font-size:.9rem}
  .aguzao-local{margin-top:1.7rem}
  .aguzao-empty{padding:1rem;background:white;border:1px solid #d0dbd3;border-radius:.8rem}
  .shoppers-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.9rem}
  .shopper{background:#fff;border:1px solid #d0dbd3;border-radius:.85rem;padding:1rem;display:flex;flex-direction:column;align-items:flex-start}
  .shopper h3{line-height:1.18;margin:0 0 .4rem;color:#172838}
  .shopper p{font-size:.9rem;color:#42534d;margin:0 0 .65rem}
  .shopper a,.aguzao-invite a{display:inline-flex;align-items:center;min-height:44px;color:#185147;font-weight:750;text-underline-offset:.2em}
  .shopper a{margin-top:auto}
  .shopper a.shopper-secondary{margin-top:0;font-size:.85rem;color:#42534d}
  .shopper p.shopper-note{margin:.35rem 0 0;font-size:.8rem}
  .aguzao-invite{margin-top:2rem;padding:1.2rem;border-top:2px solid #b8c9be;background:#edf3ed;border-radius:0 0 .85rem .85rem}
  .aguzao-invite p{margin:0;color:#42534d}
  .aguzao a:focus-visible{outline:3px solid #9b4b11;outline-offset:3px}
  @media(max-width:680px){.shoppers-grid{grid-template-columns:1fr}}
  </style></head><body><main class="aguzao"><section class="ahorro-hero"><h1>Bori-Aguza’o</h1><p>Encuentra los shoppers de supermercado antes de salir a comprar.</p></section>
  <section class="shoppers-section" aria-labelledby="shopper-title"><h2 id="shopper-title">${title}</h2><p>Escoge tu municipio. Consulta la vigencia y las condiciones de cada especial en el shopper del supermercado.</p>
  <form class="aguzao-filters" action="/bori-aguzao" method="get"><label for="aguzao-pueblo">Municipio</label><select id="aguzao-pueblo" name="pueblo">${selectOptions}</select><button type="submit">Buscar shoppers</button></form>
  <p class="aguzao-count">${count}</p>
  ${cards?`<div class="shoppers-grid">${cards}</div>`:'<p class="aguzao-empty">Todavía no tenemos un enlace oficial a un shopper para este municipio.</p>'}</section>
  ${directoryCards?`<section class="aguzao-local"><h2>Comercios locales</h2><p>Consulta sus especiales directamente con el comercio.</p><div class="shoppers-grid">${directoryCards}</div></section>`:''}
  <section class="aguzao-invite"><h2>¿Tu supermercado publica un shopper?</h2><p>Envíanos el enlace oficial y los pueblos donde tienes tiendas. La inclusión en el directorio es gratis.</p><a href="mailto:masboricuaqueunmofongo@gmail.com?subject=Bori-Aguza%27o%20-%20Incluir%20mi%20supermercado" data-pb-event="bori_aguzao_store_inquiry" data-pb-method="email">Incluye tu supermercado →</a></section></main></body></html>`;
};
