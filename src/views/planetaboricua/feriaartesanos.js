module.exports = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Feria Digital de Artesanías Puertorriqueñas — Planeta Boricua</title>
<meta name="description" content="Descubre y apoya artesanos puertorriqueños en Puerto Rico y la diáspora. Una feria digital gratuita y permanente de Planeta Boricua.">
<meta name="robots" content="index, follow">
<link rel="canonical" href="https://www.masboricuaqueunmofongo.com/feria-artesanos">
<link href="https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,800;1,700&family=Inter:wght@300;400;500;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0;}
html{scroll-behavior:smooth;}
body{font-family:'Inter',sans-serif;background:#f5f5f0 url('/img/artesanos-pattern-bg.png');background-size:420px;color:#111;overflow-x:hidden;}
:root{
  --red:#CE1126;
  --blue:#002D62;
  --dark:#111111;
  --mid:#666;
  --light:#f5f5f0;
  --white:#ffffff;
  --border:#e5e5e0;
  --card:#ffffff;
}
nav{background:var(--white);border-bottom:3px solid var(--red);padding:0;position:sticky;top:0;z-index:100;}
.nav-top{max-width:1200px;margin:0 auto;padding:0.8rem 2rem;display:flex;align-items:center;justify-content:space-between;}
.nav-logo{display:flex;align-items:center;gap:0.6rem;text-decoration:none;}
.nav-flag{font-size:1.6rem;}
.nav-logo-text{font-family:'Playfair Display',serif;font-size:1.3rem;font-weight:800;color:var(--dark);line-height:1;}
.nav-logo-sub{font-size:0.58rem;color:var(--mid);text-transform:uppercase;letter-spacing:0.08em;margin-top:0.1rem;}
.nav-back{font-size:0.8rem;color:var(--mid);text-decoration:none;font-weight:600;}
.nav-back:hover{color:var(--red);}

.hero-feria{background:linear-gradient(rgba(0,20,50,0.55),rgba(0,20,50,0.7)),url('/img/artesanos-hero-bg.png');background-size:cover;background-position:center;padding:4rem 2rem 3rem;text-align:center;}
.hero-feria h1{font-family:'Playfair Display',serif;font-size:clamp(1.8rem,4vw,2.6rem);font-weight:800;color:#fff;margin-bottom:0.6rem;text-shadow:0 2px 12px rgba(0,0,0,0.5);}
.hero-feria p{color:rgba(255,255,255,0.9);font-size:0.95rem;max-width:600px;margin:0 auto;line-height:1.6;text-shadow:0 1px 6px rgba(0,0,0,0.5);}
.hero-actions{display:flex;justify-content:center;gap:.7rem;flex-wrap:wrap;margin-top:1.4rem}.hero-btn{padding:.75rem 1.15rem;border-radius:8px;background:#ce1126;color:#fff;text-decoration:none;font-weight:800;font-size:.85rem}.hero-btn.secondary{background:#fff;color:#002d62}.directory-heading{display:flex;justify-content:space-between;align-items:end;gap:1rem;flex-wrap:wrap;margin-bottom:.6rem}.directory-heading h2{font-family:'Playfair Display',serif;font-size:1.6rem}.result-count{font-weight:700;color:var(--blue);font-size:.85rem}.fair-note{background:#fff;border-left:4px solid var(--blue);padding:1rem;margin:1.5rem 0;border-radius:6px;color:var(--mid);font-size:.82rem;line-height:1.6}
.fair-faq{margin:2rem 0}.fair-faq h2{font-family:'Playfair Display',serif;font-size:1.55rem;margin-bottom:.8rem}.fair-faq details{background:#fff;border:1px solid var(--border);border-radius:8px;margin:.65rem 0;padding:.9rem 1rem}.fair-faq summary{color:var(--blue);cursor:pointer;font-weight:800;line-height:1.4}.fair-faq p{color:var(--mid);font-size:.85rem;line-height:1.65;margin-top:.7rem}

.directorio-wrap{max-width:1200px;margin:0 auto;padding:2rem;}

.dir-region-link{display:inline-block;padding:.65rem .85rem;border-radius:7px;background:#fff;color:var(--blue);font-size:.875rem;font-weight:800;border:1px solid var(--border);}
.dir-search-row{margin:1rem 0;position:relative;}
.dir-search-row input{width:100%;padding:0.85rem 1rem 0.85rem 2.8rem;border:2px solid var(--border);border-radius:8px;font-size:0.92rem;font-family:inherit;outline:none;transition:border 0.2s;}
.dir-search-row input:focus{border-color:var(--blue);}
.dir-search-icon{position:absolute;left:0.9rem;top:50%;transform:translateY(-50%);font-size:1.1rem;}

.dir-filters{display:flex;flex-wrap:wrap;gap:0.8rem;margin:1rem 0 1.5rem;}
.dir-filters select{padding:0.6rem 1rem;border:1px solid var(--border);border-radius:6px;font-size:0.85rem;background:#fff;cursor:pointer;}

.dir-city-label{font-weight:800;font-size:0.85rem;color:var(--blue);text-transform:uppercase;letter-spacing:0.08em;padding:0.5rem 1rem;background:#f0f4ff;border-left:3px solid var(--blue);margin-bottom:0.5rem;}
.dir-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(280px,100%),1fr));gap:0.8rem;padding:0 0.5rem;}
.dir-card{min-width:0;background:#fff;border:1px solid var(--border);border-radius:10px;overflow:hidden;display:flex;flex-direction:column;transition:transform .2s,box-shadow .2s}.dir-card:hover{transform:translateY(-3px);box-shadow:0 10px 24px #0001}
.dir-card-photo{display:block;width:100%;height:auto;aspect-ratio:4/3;object-fit:contain;background:#eef2f6;}
.dir-card-photo-fallback{width:100%;aspect-ratio:4/3;display:grid;place-items:center;background:#eef2f6;font-size:3rem;}
.dir-card-photo-fallback[hidden]{display:none;}
.dir-card-body{min-width:0;padding:0.9rem;display:flex;flex:1;flex-direction:column;gap:0.4rem;}
.dir-card-body>div,.dir-card-body *{min-width:0}.dir-card-desc{font-size:.8rem;color:var(--mid);line-height:1.55;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}.dir-card-actions{display:block;margin-top:auto;padding-top:.65rem}.dir-card-actions a{display:flex;align-items:center;justify-content:center;width:100%;min-height:44px;font-size:.78rem;text-align:center;text-decoration:none;font-weight:800;padding:.65rem .8rem;border-radius:7px}.dir-card-actions .profile-link{background:var(--blue);color:#fff}.dir-card-actions .profile-link:focus-visible{outline:3px solid var(--red);outline-offset:3px}

footer.pb-footer:not([data-pb-site-footer]){background:var(--dark);color:rgba(255,255,255,0.6);padding:2rem;text-align:center;font-size:0.8rem;margin-top:2rem;}
footer.pb-footer:not([data-pb-site-footer]) a{color:rgba(255,255,255,0.8);text-decoration:none;margin:0 0.5rem;}
@media(max-width:640px){.nav-top{padding:.75rem 1rem;align-items:flex-start}.nav-back{font-size:.72rem}.hero-feria{padding:3rem 1rem 2.4rem}.hero-actions{align-items:stretch;flex-direction:column}.hero-btn{width:100%;line-height:1.35}.directorio-wrap{padding:1.5rem .85rem}.dir-grid{grid-template-columns:1fr;padding:0}.dir-card{width:100%}.dir-card-photo,.dir-card-photo-fallback{aspect-ratio:4/3}.dir-filters{display:grid;grid-template-columns:1fr}.dir-filters select{width:100%}}
</style>
</head>
<body>

<nav>
  <div class="nav-top">
    <a href="https://www.masboricuaqueunmofongo.com/" class="nav-logo">
      <span class="nav-flag">🇵🇷</span>
      <div>
        <div class="nav-logo-text">Planeta Boricua</div>
        <div class="nav-logo-sub">Feria Digital Permanente</div>
      </div>
    </a>
    <div style="display:flex;gap:1rem"><a href="/agenda-boricua" class="nav-back">Agenda</a><a href="https://www.masboricuaqueunmofongo.com/" class="nav-back">← Portal</a></div>
  </div>
</nav>

<section class="hero-feria">
  <h1>Feria Digital de Artesanías Puertorriqueñas 🇵🇷</h1>
  <p><strong>Manos boricuas, arte que cuenta nuestra historia.</strong> Una exposición gratuita y permanente que conecta a nuestros artesanos con Puerto Rico y la diáspora.</p>
  <div class="hero-actions"><a class="hero-btn secondary" href="#artesanos">Explorar la Feria</a><a class="hero-btn secondary" href="/agenda-boricua">Ver Agenda Boricua</a><a class="hero-btn" href="/pb/add-negocio">¿Eres artesano? Crea tu espacio digital gratis</a></div>
</section>

<div class="directorio-wrap" id="artesanos">
  <div class="directory-heading"><div><h2>Descubre el talento boricua</h2><p style="color:var(--mid);font-size:.85rem;margin-top:.3rem">Busca por nombre, oficio o ubicación.</p></div><div id="result-count" class="result-count" role="status" aria-live="polite">Cargando participantes…</div></div>
  <a class="dir-region-link" href="/feria-artesanos/florida">Ver artesanos en Florida</a>
  <a class="dir-region-link" href="/feria-artesanos/joyeria-artesanal">Explorar joyería artesanal</a>
  <div class="dir-search-row">
    <span class="dir-search-icon" aria-hidden="true">🔍</span>
    <input type="search" id="dir-search" aria-label="Buscar artesanos por nombre, oficio o ubicación" autocomplete="off" placeholder="¿Buscas un tallador? ¿Joyería hecha a mano? ¿Un tejedor?..." oninput="searchDirectorio()">
  </div>

  <div class="dir-filters">
    <select id="dir-filter-location" aria-label="Filtrar por ubicación" onchange="loadDirectorio()">
      <option value="">📍 Todas las ubicaciones</option>
      <optgroup label="🇵🇷 Puerto Rico — Municipios">
        <option value="adjuntas">Adjuntas</option><option value="aguada">Aguada</option><option value="aguadilla">Aguadilla</option><option value="aguas-buenas">Aguas Buenas</option><option value="aibonito">Aibonito</option><option value="anasco">Añasco</option><option value="arecibo">Arecibo</option><option value="arroyo">Arroyo</option><option value="barceloneta">Barceloneta</option><option value="barranquitas">Barranquitas</option><option value="bayamon">Bayamón</option><option value="cabo-rojo">Cabo Rojo</option><option value="caguas">Caguas</option><option value="camuy">Camuy</option><option value="canovanas">Canóvanas</option><option value="carolina">Carolina</option><option value="catano">Cataño</option><option value="cayey">Cayey</option><option value="ceiba">Ceiba</option><option value="ciales">Ciales</option><option value="cidra">Cidra</option><option value="coamo">Coamo</option><option value="comerio">Comerío</option><option value="corozal">Corozal</option><option value="culebra">Culebra</option><option value="dorado">Dorado</option><option value="fajardo">Fajardo</option><option value="florida-pr">Florida (PR)</option><option value="guanica">Guánica</option><option value="guayama">Guayama</option><option value="guayanilla">Guayanilla</option><option value="guaynabo">Guaynabo</option><option value="gurabo">Gurabo</option><option value="hatillo">Hatillo</option><option value="hormigueros">Hormigueros</option><option value="humacao">Humacao</option><option value="isabela">Isabela</option><option value="jayuya">Jayuya</option><option value="juana-diaz">Juana Díaz</option><option value="juncos">Juncos</option><option value="lajas">Lajas</option><option value="lares">Lares</option><option value="las-marias">Las Marías</option><option value="las-piedras">Las Piedras</option><option value="loiza">Loíza</option><option value="luquillo">Luquillo</option><option value="manati">Manatí</option><option value="maricao">Maricao</option><option value="maunabo">Maunabo</option><option value="mayaguez">Mayagüez</option><option value="moca">Moca</option><option value="morovis">Morovis</option><option value="naguabo">Naguabo</option><option value="naranjito">Naranjito</option><option value="orocovis">Orocovis</option><option value="patillas">Patillas</option><option value="penuelas">Peñuelas</option><option value="ponce">Ponce</option><option value="quebradillas">Quebradillas</option><option value="rincon">Rincón</option><option value="rio-grande">Río Grande</option><option value="sabana-grande">Sabana Grande</option><option value="salinas">Salinas</option><option value="san-german">San Germán</option><option value="san-juan">San Juan</option><option value="san-lorenzo">San Lorenzo</option><option value="san-sebastian">San Sebastián</option><option value="santa-isabel">Santa Isabel</option><option value="toa-alta">Toa Alta</option><option value="toa-baja">Toa Baja</option><option value="trujillo-alto">Trujillo Alto</option><option value="utuado">Utuado</option><option value="vega-alta">Vega Alta</option><option value="vega-baja">Vega Baja</option><option value="vieques">Vieques</option><option value="villalba">Villalba</option><option value="yabucoa">Yabucoa</option><option value="yauco">Yauco</option>
      </optgroup>
      <optgroup label="🇺🇸 Estados Unidos">
        <option value="alabama">Alabama</option><option value="alaska">Alaska</option><option value="arizona">Arizona</option><option value="arkansas">Arkansas</option><option value="california">California</option><option value="colorado">Colorado</option><option value="connecticut">Connecticut</option><option value="delaware">Delaware</option><option value="florida-us">Florida</option><option value="georgia">Georgia</option><option value="hawaii">Hawaii</option><option value="idaho">Idaho</option><option value="illinois">Illinois</option><option value="indiana">Indiana</option><option value="iowa">Iowa</option><option value="kansas">Kansas</option><option value="kentucky">Kentucky</option><option value="louisiana">Louisiana</option><option value="maine">Maine</option><option value="maryland">Maryland</option><option value="massachusetts">Massachusetts</option><option value="michigan">Michigan</option><option value="minnesota">Minnesota</option><option value="mississippi">Mississippi</option><option value="missouri">Missouri</option><option value="montana">Montana</option><option value="nebraska">Nebraska</option><option value="nevada">Nevada</option><option value="new-hampshire">New Hampshire</option><option value="new-jersey">New Jersey</option><option value="new-mexico">New Mexico</option><option value="nueva-york">Nueva York</option><option value="north-carolina">North Carolina</option><option value="north-dakota">North Dakota</option><option value="ohio">Ohio</option><option value="oklahoma">Oklahoma</option><option value="oregon">Oregon</option><option value="pennsylvania">Pennsylvania</option><option value="rhode-island">Rhode Island</option><option value="south-carolina">South Carolina</option><option value="south-dakota">South Dakota</option><option value="tennessee">Tennessee</option><option value="texas">Texas</option><option value="utah">Utah</option><option value="vermont">Vermont</option><option value="virginia">Virginia</option><option value="washington">Washington</option><option value="west-virginia">West Virginia</option><option value="wisconsin">Wisconsin</option><option value="wyoming">Wyoming</option><option value="washington-dc">Washington D.C.</option>
      </optgroup>
    </select>

    <select id="dir-filter-category" aria-label="Filtrar por categoría" onchange="loadDirectorio()">
      <option value="">🎨 Todas las categorías</option>
      <option value="tallado-madera">🪵 Tallado en Madera</option>
      <option value="joyeria">💍 Joyería Artesanal</option>
      <option value="ceramica">🏺 Cerámica / Alfarería</option>
      <option value="textiles">🧵 Textiles / Costura</option>
      <option value="pintura">🎨 Pintura / Arte</option>
      <option value="santos">🙏 Santos / Tallas Religiosas</option>
      <option value="cuero">👜 Trabajo en Cuero</option>
      <option value="vejigantes">🎭 Máscaras / Vejigantes</option>
      <option value="instrumentos">🥁 Instrumentos Musicales</option>
      <option value="reciclado">♻️ Arte con Material Reciclado</option>
      <option value="velas-jabones">🕯️ Velas / Jabones Artesanales</option>
      <option value="otro">📦 Otro</option>
    </select>
    <select id="dir-sort" aria-label="Ordenar artesanos" onchange="loadDirectorio()"><option value="featured">⭐ Destacados primero</option><option value="name">A–Z Nombre</option><option value="location">📍 Ubicación</option></select>
  </div>

  <div id="directorio-grid" aria-busy="true">
    <div style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--mid);">⏳ Cargando artesanos...</div>
  </div>

  <div style="text-align:center;margin-top:2rem;">
    <a href="/pb/add-negocio" style="display:inline-block;background:var(--blue);color:#fff;padding:0.9rem 1.8rem;border-radius:8px;text-decoration:none;font-weight:700;font-size:0.92rem;">¿Eres artesano? Crea tu espacio digital gratis →</a>
  </div>
  <div class="fair-note"><strong>Una vitrina, no un intermediario.</strong> Planeta Boricua ayuda a descubrir y contactar artesanos. No procesa pagos ni participa en las transacciones; las compras, los pedidos, los envíos, las entregas y demás acuerdos se coordinan directamente entre el comprador y cada artesano, fuera de PB.</div>
  <section class="fair-faq" aria-labelledby="fair-faq-title">
    <h2 id="fair-faq-title">Preguntas frecuentes</h2>
    <details><summary>¿Necesito una certificación oficial de artesano para participar?</summary><p>Planeta Boricua no exige una certificación gubernamental de artesano como condición general para solicitar participación. Cada artesano continúa siendo responsable de los registros, licencias, permisos u otros requisitos aplicables a su actividad y al lugar donde opera. La presencia de un perfil en PB no constituye una certificación gubernamental ni una validación legal del negocio o de sus productos.</p></details>
    <details><summary>¿Puedo comprar directamente en Planeta Boricua?</summary><p>No. Planeta Boricua te ayuda a descubrir y contactar al artesano. Las compras y los pagos se coordinan directamente con el artesano fuera de PB.</p></details>
    <details><summary>¿Planeta Boricua recibe dinero de las ventas?</summary><p>No. PB no procesa el pago, no recibe comisiones sobre las ventas directas de los artesanos ni participa en la transacción entre comprador y artesano.</p></details>
    <details><summary>¿Qué debo hacer antes de comprar?</summary><p>Verifica directamente con el artesano qué producto estás comprando, el precio, el método de pago, el envío o la entrega y cualquier otra condición relevante antes de enviar dinero.</p></details>
  </section>
</div>

<footer class="pb-footer">
  <div>🇵🇷 Planeta Boricua · Feria Digital de Artesanías Puertorriqueñas</div>
  <div style="margin-top:0.8rem;">
    <a href="https://www.masboricuaqueunmofongo.com/">Portal</a>
    <a href="https://www.masboricuaqueunmofongo.com/quienes-somos">Quiénes Somos</a>
    <a href="https://www.masboricuaqueunmofongo.com/privacidad-boricua">Privacidad</a>
    <a href="https://www.masboricuaqueunmofongo.com/terminos-boricua">Términos</a>
  </div>
  <div style="margin-top:0.8rem;">© 2026 Planeta Boricua · Proyecto cultural y editorial independiente</div>
</footer>

<script>
const categoryIcons = {
  'tallado-madera': '🪵',
  'joyeria': '💍',
  'ceramica': '🏺',
  'textiles': '🧵',
  'pintura': '🎨',
  'santos': '🙏',
  'cuero': '👜',
  'vejigantes': '🎭',
  'instrumentos': '🥁',
  'reciclado': '♻️',
  'velas-jabones': '🕯️',
  'otro': '📦'
};
const categoryLabels = {
  'tallado-madera':'Tallado en madera','joyeria':'Joyería artesanal','ceramica':'Cerámica y alfarería','textiles':'Textiles y costura','pintura':'Pintura y arte','santos':'Santos y tallas religiosas','cuero':'Trabajo en cuero','vejigantes':'Máscaras y vejigantes','instrumentos':'Instrumentos musicales','reciclado':'Arte con material reciclado','velas-jabones':'Velas y jabones artesanales','otro':'Otra artesanía'
};
function escapeHtml(value){return String(value||'').replace(/[&<>"']/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function decodeStoredText(value){
  var entities={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:' '};
  return String(value||'').replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,function(match,entity){
    var key=entity.toLowerCase();
    if(key.indexOf('#x')===0)return String.fromCodePoint(parseInt(key.slice(2),16));
    if(key.charAt(0)==='#')return String.fromCodePoint(parseInt(key.slice(1),10));
    return entities[key]||match;
  });
}
function safeExternalUrl(value){
  var raw=String(value||'').replace(/[\u200B-\u200D\u2060\uFEFF]/g,'').replace(/&amp;/g,'&').trim();
  if(!raw||/^(n\\/?a|no\\.?|ninguno|no tengo|notengo)$/i.test(raw)||/^(javascript|data):/i.test(raw)||/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(raw))return '';
  try{
    var url=new URL(/^https?:\\/\\//i.test(raw)?raw:'https://'+raw);
    var validHost=/^(?:[a-z0-9-]+\\.)+[a-z]{2,}$/i.test(url.hostname);
    return /^https?:$/.test(url.protocol)&&validHost&&!url.username&&!url.password?url.href:'';
  }catch(_){return '';}
}
function instagramUrl(value){
  var raw=String(value||'').replace(/&amp;/g,'&').trim().replace(/^@/,'');
  if(!raw||/^(n\\/?a|no\\.?|ninguno|no tengo|notengo)$/i.test(raw))return '';
  var handle=raw;
  if(/^(https?:\\/\\/|www\\.)/i.test(raw)||raw.toLowerCase().indexOf('instagram.com/')>=0){
    var cleaned=safeExternalUrl(raw);
    if(!cleaned)return '';
    try{
      var url=new URL(cleaned);
      if(!(url.hostname==='instagram.com'||url.hostname.endsWith('.instagram.com')))return '';
      handle=decodeURIComponent(url.pathname.split('/').filter(Boolean)[0]||'').replace(/^@/,'');
    }catch(_){return '';}
  }
  handle=handle.split(/[?#]/)[0].replace(/\\/$/,'');
  return /^[a-zA-Z0-9._]+$/.test(handle)?'https://www.instagram.com/'+handle:'';
}

let directorySearchTimer = null;
let directoryRequestId = 0;
const directoryDataCache = new Map();

async function fetchDirectory(url) {
  if (directoryDataCache.has(url)) return directoryDataCache.get(url);
  const pending = fetch(url).then(async function(res){
    if (res.ok === false) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    if (!data || !Array.isArray(data.negocios)) throw new Error('Respuesta inválida del directorio');
    return data;
  }).catch(function(error){
    directoryDataCache.delete(url);
    throw error;
  });
  directoryDataCache.set(url,pending);
  return pending;
}

function searchDirectorio() {
  clearTimeout(directorySearchTimer);
  const requestId = ++directoryRequestId;
  directorySearchTimer = setTimeout(function(){ loadDirectorio(requestId); }, 180);
}

let lastMeasuredDirectorySearch = '';
function pbFairMetric(action,resultCount){
  const body=JSON.stringify({action:action,resultCount:Number(resultCount)||0});
  try{
    if(navigator.sendBeacon){navigator.sendBeacon('/api/pb-feria-metrica',new Blob([body],{type:'application/json'}));return}
    fetch('/api/pb-feria-metrica',{method:'POST',headers:{'Content-Type':'application/json'},body:body,keepalive:true,credentials:'omit'}).catch(function(){});
  }catch(_){}
}
try{if(!sessionStorage.getItem('pb-fair-view')){sessionStorage.setItem('pb-fair-view','1');pbFairMetric('view')}}catch(_){pbFairMetric('view')}

async function loadDirectorio(requestId) {
  clearTimeout(directorySearchTimer);
  if (!requestId) requestId = ++directoryRequestId;
  const location = document.getElementById('dir-filter-location').value;
  const category = document.getElementById('dir-filter-category').value;
  const sort = document.getElementById('dir-sort').value;
  const searchTerm = document.getElementById('dir-search').value.trim().toLowerCase();
  const grid = document.getElementById('directorio-grid');

  grid.setAttribute('aria-busy','true');
  grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--mid);">⏳ Buscando artesanos...</div>';

  try {
    const urlParams = new URLSearchParams(window.location.search);
    const previewKey = urlParams.get('preview');
    const previewParam = previewKey ? 'preview=' + encodeURIComponent(previewKey) : '';
    const url = location
      ? '/api/pb-negocios/' + encodeURIComponent(location) + '?' + [category ? 'category=' + encodeURIComponent(category) : '', previewParam].filter(Boolean).join('&')
      : '/api/pb-negocios/all' + '?' + [category ? 'category=' + encodeURIComponent(category) : '', previewParam].filter(Boolean).join('&');

    const data = await fetchDirectory(url);
    if (requestId !== directoryRequestId) return;
    let negocios = data.negocios || [];
    const searchScores = new Map();

    if (category && !location) {
      negocios = negocios.filter(n => n.category === category);
    }
    if (searchTerm) {
      const normalize = value => decodeStoredText(value).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9ñ]+/g,' ').trim();
      const synonyms = {
        'sombrero':['sombrero','sombreros','gorro','gorros','hat','hats','boina','boinas'],
        'gorro':['gorro','gorros','sombrero','sombreros','hat','hats','boina','boinas'],
        'tenis':['tenis','tennis','sneaker','sneakers','zapato','zapatos','calzado','deportivo','deportivos','custom','pintado','pintados'],
        'tennis':['tenis','tennis','sneaker','sneakers','zapato','zapatos','calzado','deportivo','deportivos','custom','pintado','pintados'],
        'sneaker':['sneaker','sneakers','tenis','tennis','zapato','zapatos','calzado','deportivo','deportivos'],
        'zapato':['zapato','zapatos','calzado','tenis','tennis','sneaker','sneakers'],
        'crochet':['crochet','tejido','tejidos','ganchillo','hilo','lana'],
        'tejido':['tejido','tejidos','crochet','ganchillo','hilo','lana'],
        'pantalla':['pantalla','pantallas','arete','aretes','pendiente','pendientes','joyeria'],
        'arete':['arete','aretes','pantalla','pantallas','pendiente','pendientes','joyeria'],
        'collar':['collar','collares','cadena','cadenas','joyeria'],
        'pulsera':['pulsera','pulseras','brazalete','brazaletes','joyeria'],
        'cartera':['cartera','carteras','bolso','bolsos','bulto','bultos'],
        'bolso':['bolso','bolsos','cartera','carteras','bulto','bultos'],
        'madera':['madera','tallado','talla','pirograbado','wood'],
        'vela':['vela','velas','candle','candles'],
        'jabon':['jabon','jabones','soap','soaps'],
        'mascara':['mascara','mascaras','vejigante','vejigantes'],
        'pintura':['pintura','pinturas','arte','cuadro','cuadros','pintado','pintados']
      };
      const q = normalize(searchTerm);
      const stopWords = new Set(['a','al','and','by','con','de','del','el','en','la','las','los','of','the','y']);
      const rawTerms = q.split(/\\s+/).filter(Boolean);
      const usefulTerms = rawTerms.filter(term => !stopWords.has(term));
      const terms = usefulTerms.length ? usefulTerms : rawTerms;
      const groups = terms.map(term => Array.from(new Set([term].concat(synonyms[term] || []).map(normalize).filter(Boolean))));
      let ranked = negocios.map(n => {
        const name = normalize(n.name);
        const haystack = normalize([
          n.name,n.category,n.desc,n.fullDesc,n.city,n.location,n.address,n.website,n.instagram,n.facebook,n.tiktok,n.pinterest,n.etsy
        ].filter(Boolean).join(' '));
        const matchesAll = value => groups.every(group => group.some(term => value.includes(term)));
        let score = 0;
        if (name === q) score = 10000;
        else if (name.startsWith(q)) score = 9000;
        else if (name.includes(q)) score = 8000;
        else if (matchesAll(name)) score = 7000;
        else if (haystack.includes(q)) score = 6000;
        else if (matchesAll(haystack)) score = 4000;
        else if (groups.length === 1 && groups[0].some(term => haystack.includes(term))) score = 2000;
        return {negocio:n,score};
      }).filter(item => item.score > 0);
      if (ranked.some(item => item.score === 10000)) ranked = ranked.filter(item => item.score === 10000);
      ranked.forEach(item => searchScores.set(item.negocio,item.score));
      negocios = ranked.map(item => item.negocio);
    }

    if (requestId !== directoryRequestId) {
      return;
    }

    if (negocios.length === 0) {
      document.getElementById('result-count').textContent = '0 participantes';
      grid.setAttribute('aria-busy','false');
      const hasFilters = Boolean(searchTerm || location || category);
      grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:3rem;color:var(--mid);">' +
        '<div style="font-size:3rem;margin-bottom:1rem;">🎨</div>' +
        '<div style="font-size:1rem;color:var(--dark);margin-bottom:1.5rem;line-height:1.6;">' + (hasFilters ? 'No encontramos artesanos con esos criterios. Prueba otra búsqueda o elimina los filtros.' : '¡Wepa! Todavía no hay artesanos aquí. ¡Sé el primero en aparecer!') + '</div>' +
        (hasFilters ? '<button type="button" onclick="clearDirectoryFilters()" style="border:0;background:var(--blue);color:#fff;padding:0.8rem 1.5rem;border-radius:8px;font-weight:700;font-size:0.9rem;cursor:pointer;">Limpiar búsqueda y filtros</button>' : '<a href="/pb/add-negocio" style="display:inline-block;background:var(--blue);color:#fff;padding:0.8rem 1.5rem;border-radius:8px;text-decoration:none;font-weight:700;font-size:0.9rem;">🎨 Regístrate Gratis →</a>') +
        '</div>';
      const emptySignature=[searchTerm,location,category].join('|');
      if((searchTerm||location||category)&&emptySignature!==lastMeasuredDirectorySearch){lastMeasuredDirectorySearch=emptySignature;pbFairMetric('search',0)}
      return;
    }

    negocios.sort(function(a,b){
      if(searchTerm && searchScores.get(a)!==searchScores.get(b)) return (searchScores.get(b)||0)-(searchScores.get(a)||0);
      if(sort==='name') return String(a.name||'').localeCompare(String(b.name||''),'es');
      if(sort==='location') return String(a.city||a.location||'').localeCompare(String(b.city||b.location||''),'es');
      if (a.destacado && !b.destacado) return -1;
      if (!a.destacado && b.destacado) return 1;
      return String(a.name||'').localeCompare(String(b.name||''),'es');
    });
    document.getElementById('result-count').textContent = negocios.length + ' participante' + (negocios.length===1?'':'s');
    grid.setAttribute('aria-busy','false');

    var locationLabels = {
      'adjuntas':'Adjuntas, PR','aguada':'Aguada, PR','aguadilla':'Aguadilla, PR','aguas-buenas':'Aguas Buenas, PR','aibonito':'Aibonito, PR','anasco':'Añasco, PR','arecibo':'Arecibo, PR','arroyo':'Arroyo, PR','barceloneta':'Barceloneta, PR','barranquitas':'Barranquitas, PR','bayamon':'Bayamón, PR','cabo-rojo':'Cabo Rojo, PR','caguas':'Caguas, PR','camuy':'Camuy, PR','canovanas':'Canóvanas, PR','carolina':'Carolina, PR','catano':'Cataño, PR','cayey':'Cayey, PR','ceiba':'Ceiba, PR','ciales':'Ciales, PR','cidra':'Cidra, PR','coamo':'Coamo, PR','comerio':'Comerío, PR','corozal':'Corozal, PR','culebra':'Culebra, PR','dorado':'Dorado, PR','fajardo':'Fajardo, PR','florida-pr':'Florida, PR','guanica':'Guánica, PR','guayama':'Guayama, PR','guayanilla':'Guayanilla, PR','guaynabo':'Guaynabo, PR','gurabo':'Gurabo, PR','hatillo':'Hatillo, PR','hormigueros':'Hormigueros, PR','humacao':'Humacao, PR','isabela':'Isabela, PR','jayuya':'Jayuya, PR','juana-diaz':'Juana Díaz, PR','juncos':'Juncos, PR','lajas':'Lajas, PR','lares':'Lares, PR','las-marias':'Las Marías, PR','las-piedras':'Las Piedras, PR','loiza':'Loíza, PR','luquillo':'Luquillo, PR','manati':'Manatí, PR','maricao':'Maricao, PR','maunabo':'Maunabo, PR','mayaguez':'Mayagüez, PR','moca':'Moca, PR','morovis':'Morovis, PR','naguabo':'Naguabo, PR','naranjito':'Naranjito, PR','orocovis':'Orocovis, PR','patillas':'Patillas, PR','penuelas':'Peñuelas, PR','ponce':'Ponce, PR','quebradillas':'Quebradillas, PR','rincon':'Rincón, PR','rio-grande':'Río Grande, PR','sabana-grande':'Sabana Grande, PR','salinas':'Salinas, PR','san-german':'San Germán, PR','san-juan':'San Juan, PR','san-lorenzo':'San Lorenzo, PR','san-sebastian':'San Sebastián, PR','santa-isabel':'Santa Isabel, PR','toa-alta':'Toa Alta, PR','toa-baja':'Toa Baja, PR','trujillo-alto':'Trujillo Alto, PR','utuado':'Utuado, PR','vega-alta':'Vega Alta, PR','vega-baja':'Vega Baja, PR','vieques':'Vieques, PR','villalba':'Villalba, PR','yabucoa':'Yabucoa, PR','yauco':'Yauco, PR',
      'alabama':'Alabama, USA','alaska':'Alaska, USA','arizona':'Arizona, USA','arkansas':'Arkansas, USA','california':'California, USA','colorado':'Colorado, USA','connecticut':'Connecticut, USA','delaware':'Delaware, USA','florida':'Florida, USA','florida-us':'Florida, USA','georgia':'Georgia, USA','hawaii':'Hawaii, USA','idaho':'Idaho, USA','illinois':'Illinois, USA','indiana':'Indiana, USA','iowa':'Iowa, USA','kansas':'Kansas, USA','kentucky':'Kentucky, USA','louisiana':'Louisiana, USA','maine':'Maine, USA','maryland':'Maryland, USA','massachusetts':'Massachusetts, USA','michigan':'Michigan, USA','minnesota':'Minnesota, USA','mississippi':'Mississippi, USA','missouri':'Missouri, USA','montana':'Montana, USA','nebraska':'Nebraska, USA','nevada':'Nevada, USA','new-hampshire':'New Hampshire, USA','new-jersey':'New Jersey, USA','new-mexico':'New Mexico, USA','nueva-york':'Nueva York, USA','north-carolina':'North Carolina, USA','north-dakota':'North Dakota, USA','ohio':'Ohio, USA','oklahoma':'Oklahoma, USA','oregon':'Oregon, USA','pennsylvania':'Pennsylvania, USA','rhode-island':'Rhode Island, USA','south-carolina':'South Carolina, USA','south-dakota':'South Dakota, USA','tennessee':'Tennessee, USA','texas':'Texas, USA','utah':'Utah, USA','vermont':'Vermont, USA','virginia':'Virginia, USA','washington':'Washington, USA','west-virginia':'West Virginia, USA','wisconsin':'Wisconsin, USA','wyoming':'Wyoming, USA','washington-dc':'Washington D.C., USA'
    };

    var html = '<div class="dir-grid">';
    negocios.forEach(function(n) {
        var icon = categoryIcons[n.category] || '🎨';
        var displayName = decodeStoredText(n.name);
        var city = decodeStoredText(n.city || locationLabels[n.location] || 'Puerto Rico');
        var photoUrl = safeExternalUrl(n.photo);
        var photoImg = photoUrl
          ? '<img src="' + escapeHtml(photoUrl) + '" class="dir-card-photo" alt="Trabajo artesanal de ' + escapeHtml(displayName) + '" width="640" height="420" loading="lazy" decoding="async" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><div class="dir-card-photo-fallback" hidden aria-hidden="true">🎨</div>' : '<div class="dir-card-photo-fallback" aria-hidden="true">🎨</div>';
        var descText = n.desc && n.desc !== ''
          ? '<div class="dir-card-desc">' + escapeHtml(decodeStoredText(n.desc)) + '</div>' : '';
        html += '<div class="dir-card">';
        html += photoImg;
        html += '<div class="dir-card-body">';
        html += '<div style="display:flex;align-items:flex-start;gap:0.5rem;">';
        html += '<span style="font-size:1.2rem;">' + icon + '</span>';
        html += '<div style="flex:1;">';
        html += '<div style="font-weight:800;font-size:1rem;color:var(--dark);line-height:1.3;">' + escapeHtml(displayName) + '</div>';
        html += '<div style="font-size:0.72rem;color:var(--mid);margin-top:0.2rem;">' + escapeHtml(categoryLabels[n.category] || 'Artesanía puertorriqueña') + ' · 📍 ' + escapeHtml(city) + '</div>';
        html += '</div></div>';
        html += descText;
        html += '<div class="dir-card-actions"><a class="profile-link" href="/artesanos/' + encodeURIComponent(n.slug) + '">Conocer al artesano</a></div>';
        html += '</div></div>';
    });
    html += '</div>';
    grid.innerHTML = html;
    const searchSignature=[searchTerm,location,category].join('|');
    if((searchTerm||location||category)&&searchSignature!==lastMeasuredDirectorySearch){lastMeasuredDirectorySearch=searchSignature;pbFairMetric('search',negocios.length)}
    grid.querySelectorAll('.profile-link').forEach(function(link){link.addEventListener('click',function(){
      pbFairMetric('profile');
      const slug=decodeURIComponent((link.getAttribute('href')||'').split('/').pop()||'');
      try{if(slug)sessionStorage.setItem('pb-fair-profile:'+slug,'1')}catch(_){}
    },{passive:true})});

  } catch(e) {
    if (requestId !== directoryRequestId) return;
    document.getElementById('result-count').textContent = 'No se pudo cargar';
    grid.setAttribute('aria-busy','false');
    grid.innerHTML = '<div role="alert" style="grid-column:1/-1;text-align:center;padding:2rem;color:var(--mid);">No pudimos cargar el directorio en este momento. <button type="button" onclick="retryDirectory()" style="border:0;background:none;color:var(--blue);font:inherit;font-weight:800;text-decoration:underline;cursor:pointer;">Intentar de nuevo</button></div>';
  }
}

function clearDirectoryFilters(){
  document.getElementById('dir-search').value='';
  document.getElementById('dir-filter-location').value='';
  document.getElementById('dir-filter-category').value='';
  loadDirectorio();
}

function retryDirectory(){
  directoryDataCache.clear();
  loadDirectorio();
}

const initialSearch = new URLSearchParams(window.location.search).get('q');
if (initialSearch) document.getElementById('dir-search').value = initialSearch.slice(0, 120);
loadDirectorio();
</script>

</body>
</html>`;
