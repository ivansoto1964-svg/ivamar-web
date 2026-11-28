const towns = new Map([
  ['arecibo','Arecibo'],['camuy','Camuy'],['hatillo','Hatillo'],['quebradillas','Quebradillas']
]);

const stores = [
  {id:'econo',name:'Econo',towns:['arecibo','camuy','hatillo'],url:'https://www.superecono.com/shopper/'},
  {id:'hatillo-kash-n-karry',name:'Hatillo Kash N’ Karry',towns:['arecibo','camuy','hatillo','quebradillas'],url:'https://hatillokashnkarry.com/shopper/index.html'},
  {id:'selectos',name:'Selectos',towns:['arecibo','hatillo'],url:'https://selectospr.com/shopper/'}
];

module.exports = function renderBoriAguzao(requestedTown) {
  const selected = towns.has(requestedTown) ? requestedTown : '';
  const filters = [['','Todos'],...towns].map(([slug,name])=>
    `<a href="/bori-aguzao${slug?'?pueblo='+slug:''}"${slug===selected?' aria-current="true"':''}>${name}</a>`
  ).join('');
  const cards = stores.filter(store=>!selected || store.towns.includes(selected)).map(store=>
    `<article class="shopper"><h3>${store.name}</h3><p>${store.towns.map(slug=>towns.get(slug)).join(' · ')}</p><a href="${store.url}" target="_blank" rel="noopener noreferrer" aria-label="Ver shopper de ${store.name} (abre en otra pestaña)" data-pb-event="bori_aguzao_shopper_open" data-pb-method="${store.id}">Ver shopper oficial ↗</a></article>`
  ).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Bori-Aguza’o | Shoppers de supermercados · Planeta Boricua</title><meta name="description" content="Encuentra los shoppers oficiales de supermercados de Arecibo, Hatillo, Camuy y Quebradillas en Bori-Aguza’o."><link rel="canonical" href="https://www.masboricuaqueunmofongo.com/bori-aguzao"><style>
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
  .aguzao-filters a{display:inline-flex;align-items:center;min-height:44px;padding:.45rem .75rem;border:1px solid #a4b7ab;border-radius:999px;color:#153D34;text-decoration:none;background:#fff;font-weight:700}
  .aguzao-filters [aria-current=true]{background:#143D36;color:#fff;border-color:#143D36}
  .shoppers-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.9rem}
  .shopper{background:#fff;border:1px solid #d0dbd3;border-radius:.85rem;padding:1rem;display:flex;flex-direction:column;align-items:flex-start}
  .shopper h3{line-height:1.18;margin:0 0 .4rem;color:#172838}
  .shopper p{font-size:.9rem;color:#42534d;margin:0 0 .65rem}
  .shopper a,.aguzao-invite a{display:inline-flex;align-items:center;min-height:44px;color:#185147;font-weight:750;text-underline-offset:.2em}
  .shopper a{margin-top:auto}
  .aguzao-invite{margin-top:2rem;padding:1.2rem;border-top:2px solid #b8c9be;background:#edf3ed;border-radius:0 0 .85rem .85rem}
  .aguzao-invite p{margin:0;color:#42534d}
  .aguzao a:focus-visible{outline:3px solid #9b4b11;outline-offset:3px}
  @media(max-width:680px){.shoppers-grid{grid-template-columns:1fr}}
  </style></head><body><main class="aguzao"><section class="ahorro-hero"><h1>Bori-Aguza’o</h1><p>Encuentra los shoppers de supermercado antes de salir a comprar.</p></section>
  <section class="shoppers-section" aria-labelledby="shopper-title"><h2 id="shopper-title">Shoppers del norte de Puerto Rico</h2><p>Escoge tu pueblo y consulta la vigencia y las condiciones de los especiales en el shopper del supermercado.</p>
  <nav class="aguzao-filters" aria-label="Filtrar shoppers por pueblo">${filters}</nav>
  <div class="shoppers-grid">${cards}</div></section>
  <section class="aguzao-invite"><h2>¿Tu supermercado publica un shopper?</h2><p>Envíanos el enlace oficial y los pueblos donde tienes tiendas. La inclusión en el directorio es gratis.</p><a href="mailto:masboricuaqueunmofongo@gmail.com?subject=Bori-Aguza%27o%20-%20Incluir%20mi%20supermercado" data-pb-event="bori_aguzao_store_inquiry" data-pb-method="email">Incluye tu supermercado →</a></section></main></body></html>`;
};
