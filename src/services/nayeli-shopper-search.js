const catalog = require('../data/pb-aguzao-categories.json');
const editions = require('../data/pb-aguzao-shopper-editions');
const {stores} = require('../data/pb-shoppers');
const {branches,markets,products} = require('../data/pb-aguzao-prices');

const dayFormat = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'});
const dateFormat = new Intl.DateTimeFormat('es-PR',{day:'numeric',month:'long',timeZone:'UTC'});
const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const normalize = text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase()
  .replace(/[^a-z0-9.]+/g,' ').replace(/\s+/g,' ').trim().replace(/\.$/,'');
const contains = (text,term)=>(' '+text+' ').includes(' '+term+' ');
const matchesTerms = (text,terms)=>terms.every(term=>contains(text,term));
const singular = word=>word.replace(/(?:es)$/,(suffix,offset)=>/[rnl]$/.test(word.slice(0,offset)) ? '' : suffix).replace(/s$/,'');
const tokens = text=>normalize(text).split(' ').filter(Boolean);
const leadingDetail = /^(?:(?:una?|unos?|unas|el|la|los|las|una docena|docena) (?:de )?|\d+(?:\.\d+)? (?:lb|lbs|libras?|oz|onzas?|docenas?|paquetes?|latas?|botellas?|bolsas?) de )+/;
const ignoredWords = new Set(['de','del','para','el','la','los','las','un','una','o','y','mi','en']);
const canonical = text=>tokens(text).map(singular).join(' ');
const families = new Map(catalog.categories.flatMap(category=>category.families
  .map(family=>[family.id,{...family,category:category.id}])));
const phrases = [...families.values()].flatMap(family=>[family.label,...family.aliases]
  .map(alias=>({text:canonical(alias),family:family.id}))).sort((a,b)=>b.text.length-a.text.length);
const ambiguity = new Map(catalog.ambiguous_terms.map(rule=>[canonical(rule.term),rule.candidate_families]));
const categoryTerms = [
  ...catalog.categories.map(category=>[normalize(category.label),category.id]),
  ...Object.entries(catalog.category_aliases).map(([term,id])=>[normalize(term),id]),
].sort((a,b)=>b[0].length-a[0].length);
const generic = new Map([
  ['papas','papa_fresca'],['arroz','arroz'],['huevos','huevos'],['lechuga','lechuga'],
  ['panes','pan_sandwich'],['mantequilla','mantequilla'],['cerveza','cerveza'],['vino','vino'],
  ['tocineta','tocineta'],['jabon de fregar','detergente_platos'],
].map(([term,id])=>[canonical(term),id]));

function categoryFor(text) {
  const term = normalize(text);
  if (/\bdetergentes?\b/.test(term)) {
    const selected = term.includes('ropa') ? ['detergente_ropa']
      : term.includes('platos') ? ['detergente_platos','lavavajillas_maquina']
      : ['detergente_ropa','detergente_platos','lavavajillas_maquina'];
    return {label:'Detergentes',familyIds:selected};
  }
  if (/\b(?:bebidas alcoholicas|licores?|destilados)\b/.test(term)) return catalog.categories.find(category=>category.id==='alcohol');
  const id = categoryTerms.find(([name])=>contains(term,name))?.[1];
  return catalog.categories.find(category=>category.id===id);
}

function parseItem(input) {
  const typed = normalize(input);
  const term = canonical(typed.replace(leadingDetail,''));
  const exactAmbiguity = ambiguity.get(canonical(typed)) || ambiguity.get(term);
  const phrase = phrases.find(entry=>contains(term,entry.text));
  const familyIds = exactAmbiguity || (phrase ? [phrase.family] : generic.has(term) ? [generic.get(term)] : []);
  const pack = /\b(?:sixpacks?|six packs?|6 (?:latas|botellas))\b/.test(typed) ? 6
    : /\b(?:docenas?|12 huevos)\b/.test(typed) ? 12 : null;
  const size = typed.match(/\b(\d+(?:\.\d+)?)\s*(lb|lbs|libras?|oz|onzas?|ml|g|kg|litros?)\b/);
  const state = typed.match(/\b(fresc[oa]s?|congelad[oa]s?)\b/)?.[1].startsWith('congelad') ? 'congelad'
    : /\bfresc[oa]s?\b/.test(typed) ? 'fresc' : '';
  // Preserve explicit product qualifiers after the family phrase, such as a
  // variety, size grade or brand. Units/state are checked separately.
  const remainder = (phrase ? term.replace(phrase.text,' ') : familyIds.length ? '' : term)
    .split(' ').filter(word=>word && !ignoredWords.has(word) && !/^(?:\d|lb|libra|oz|onza|ml$|g$|kg$|litro|fresc|congelad|six|pack|lata|botella|docena)/.test(word));
  return {familyIds,term,pack,size,state,remainder};
}

// These annotations attach categories to existing, verified pilot rows.
const pilotFamilyByName = new Map([
  ['Pernil trasero congelado','cerdo'],
  ['Huevos medianos','huevos'],
  ['Chuletas de cerdo, corte de centro','cerdo'],
  ['Carne molida de res','res'],
  ['Pechuga de pollo congelada sin hueso','cortes_pollo'],
  ['Aceite vegetal','aceite'],
  ['Papel higiénico Econo','papel_bano'],
  ['Mollejas de pollo congeladas','cortes_pollo'],
  ['Guineos verdes','viandas'],
  ['Habichuelas en agua y sal','granos'],
  ['Pasta seca','pastas'],
  ['Queso de papa','queso'],
  ['Arroz de grano mediano','arroz'],
  ['Papas amarillas o rojas','papa_fresca'],
  ['Cebolla amarilla','vegetales_frescos'],
  ['Piña','fruta_fresca'],
  ['Berenjena','vegetales_frescos'],
  ['Manzanas rojas','fruta_fresca'],
  ['Leche UHT','leche_animal'],
  ['Leche UHT sin lactosa','leche_animal'],
  ['Blanqueador','desinfectante'],
]);

const packSize = text=>/\bsixpack\b/.test(text) ? 6 : /\bdocena\b/.test(text) ? 12
  : Number(text.match(/\b(\d+)\s+(?:latas|botellas|rollos|barras)\b/)?.[1]) || null;
const active = (edition,day)=>edition.start<=day && day<=edition.end;
function published(town,day) {
  const seen = new Set();
  const rows = [];
  const locations = [...branches,
    {id:'kash-camuy',label:'Hatillo Kash N’ Karry · Camuy',market:'kash'},
    {id:'kash-quebradillas',label:'Hatillo Kash N’ Karry · Quebradillas',market:'kash'},
  ];
  for (const branch of locations.filter(branch=>!town || branch.id.endsWith('-'+town))) {
    const edition = markets[branch.market];
    if (!active(edition,day)) continue;
    seen.add(branch.market==='kash' ? 'Hatillo Kash N’ Karry' : 'Econo');
    for (const [name,unit,aliases,prices] of products) {
      const price = prices[branch.market];
      const family = pilotFamilyByName.get(name);
      if (price && family) rows.push({name,unit,aliases,family,price:price[0],terms:price[1],label:branch.label,...edition});
    }
  }
  for (const edition of editions.filter(edition=>(!town || edition.retailer.towns.includes(town)) && active(edition,day))) {
    seen.add(edition.retailer.name);
    for (const [name,unit,price,terms,page,family] of edition.rows) {
      rows.push({name,unit,price,terms,family,aliases:[],end:edition.end,source:edition.source,page,
        label:edition.retailer.name+' · circular general',general:true});
    }
  }
  return {rows,seen:[...seen]};
}

function matchOffer(row,item) {
  const term = canonical([row.name,row.unit,row.terms,...row.aliases].filter(Boolean).join(' '));
  const raw = normalize([row.name,row.unit,row.terms].filter(Boolean).join(' '));
  if (item.familyIds.includes('cabernet') && row.family==='vino' && contains(raw,'variedades anunciadas')) return 'confirm';
  if (item.familyIds.length ? !item.familyIds.includes(row.family) : !contains(term,item.term)) return '';
  if (item.pack && item.pack!==packSize(raw)) return '';
  if (item.state && !raw.split(' ').some(word=>word.startsWith(item.state))) return '';
  if (item.size) {
    const [,amount,unit] = item.size;
    const canonicalUnit = ({lbs:'lb',libra:'lb',libras:'lb',onza:'oz',onzas:'oz'})[unit] || unit;
    if (!contains(raw,amount+' '+canonicalUnit)) return '';
  }
  return matchesTerms(term,item.remainder) ? 'verified' : '';
}

function indexedOffer(row,uncertain) {
  const source = row.page && row.source.endsWith('.pdf') ? row.source+'#page='+row.page : row.source;
  const detail = [
    uncertain?'Cabernet por confirmar':'',row.name,money.format(row.price/100)+' por '+row.unit,
    'hasta '+dateFormat.format(new Date(row.end+'T12:00:00Z')),row.terms,
    row.general?'Confirma que aplique en tu sucursal':'',
  ].filter(Boolean).join(' · ');
  return {label:'Ver shopper de '+row.label,href:source,detail,...(!uncertain && {shoppingItem:row.name})};
}

function searchPublishedShoppers({items,category,town,day=dayFormat.format(new Date())}) {
  const {rows,seen} = published(town,day);
  const pending = stores.filter(store=>(!town || store.towns.includes(town)) && !seen.includes(store.name));
  const coverage = seen.length
    ? 'Circulares con precios cargados: '+seen.join(', ')+'.'
    : 'Todavía no tengo precios vigentes cargados para '+(town?'este municipio':'Puerto Rico')+'.';
  const partial = pending.length && seen.length ? (town
    ? ' Los demás shoppers del municipio siguen disponibles en el directorio.'
    : ' Puedes elegir tu municipio para ver los shoppers de tu zona.') : '';
  if (category) {
    const categoryRows = rows.filter(row=>category.familyIds?.includes(row.family) || category.id && families.get(row.family)?.category===category.id ||
      category.id==='congelados' && /\bcongelad[oa]s?\b/.test(normalize(row.name)));
    const groups = new Map();
    for (const row of categoryRows) {
      const name = families.get(row.family).label;
      if (!groups.has(name)) groups.set(name,[]);
      groups.get(name).push(indexedOffer(row,false));
    }
    const links = [...groups].flatMap(([group,offers])=>offers.map(link=>({...link,shoppingGroup:group}))).slice(0,30);
    const count = categoryRows.length;
    return {reply:(count ? 'Encontré '+count+(count===1?' oferta de ':' ofertas de ')+category.label+'. '
      : 'No encontré ofertas verificadas de '+category.label+' en los precios cargados. ')+coverage+partial
      +(count>links.length?' Muestro las primeras '+links.length+' ofertas.':''),links};
  }
  let found = 0;
  const links = [];
  const missing = [];
  for (const input of items) {
    const item = parseItem(input);
    const matches = rows.map(row=>({row,quality:matchOffer(row,item)})).filter(match=>match.quality);
    const verified = matches.filter(match=>match.quality==='verified');
    if (verified.length) found++;
    else missing.push(input);
    for (const {row,quality} of [...verified,...matches.filter(match=>match.quality==='confirm')].slice(0,4)) {
      links.push({...indexedOffer(row,quality==='confirm'),shoppingGroup:input});
    }
  }
  return {
    reply:'Encontré '+found+' de '+items.length+' artículos con precio verificado en los circulares cargados. '+coverage+partial
      +(missing.length?' No encontré '+(missing.length===1?'este artículo':'estos artículos')+' en especial: '+missing.join(', ')+'.':'')
      +(links.length>30?' Muestro las primeras 30 ofertas.':''),
    links:links.slice(0,30),
  };
}

module.exports = {categoryFor, searchPublishedShoppers};
