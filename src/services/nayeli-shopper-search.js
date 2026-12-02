const catalog = require('../data/pb-aguzao-categories.json');
const editions = require('../data/pb-aguzao-shopper-editions');
const {stores} = require('../data/pb-shoppers');
const {branches,markets,products} = require('../data/pb-aguzao-prices');

const dayFormat = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'});
const dateFormat = new Intl.DateTimeFormat('es-PR',{day:'numeric',month:'long',timeZone:'UTC'});
const money = new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
const {normalize} = require('../../public/js/pb-nayeli-shopping-language');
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
  ['salsa','salsa_tomate'],['leche','leche_animal'],['papa','papa_fresca'],
  ['detergente','detergente_ropa'],['detergentes','detergente_ropa'],
].map(([term,id])=>[canonical(term),id]));

const detergentFamilies = ['detergente_ropa','detergente_platos','lavavajillas_maquina'];
const detergentCategory = familyIds=>({label:'Detergentes',familyIds});
const alcohol = catalog.categories.find(category=>category.id==='alcohol');

function categoryFor(input) {
  const term = normalize(input).replace(/^(?:los|las|el|la) /,'');
  if (/^(?:carnes?|carnes y aves|carnes? y mariscos)$/.test(term))
    return {id:'carnes_aves_mariscos',label:'Carnes'};
  if (/^(?:cerdo|carne de cerdo)$/.test(term)) return {familyIds:['cerdo'],label:'Carne de cerdo'};
  if (/^(?:res|carne de res)$/.test(term)) return {familyIds:['res'],label:'Carne de res'};
  if (/^(?:detergentes?|detergentes? de (?:ropa|lavanderia|platos)|algo barato para lavar ropa)$/.test(term)) {
    return detergentCategory(term.includes('ropa') || term.includes('lavanderia') ? ['detergente_ropa']
      : term.includes('platos') ? ['detergente_platos','lavavajillas_maquina'] : detergentFamilies);
  }
  if (/^(?:licores?|destilados|vinos y cervezas|cervezas y vinos|bebidas alcoholicas)$/.test(term)) return alcohol;
  if (/^(?:freezer|nevera|refrigerados)$/.test(term)) {
    return catalog.categories.find(category=>category.id===(term==='freezer'?'congelados':'lacteos_huevos'));
  }
  const id = categoryTerms.find(([name])=>term===name)?.[1];
  return catalog.categories.find(category=>category.id===id);
}

function packageInfo(text) {
  const declared = text.match(/\b(\d+)\s*(latas?|botellas?|rollos?|barras?|huevos|unidades)\b/);
  if (declared) return {count:Number(declared[1]),type:singular(declared[2])};
  const packageCount = text.match(/\b(?:paquete|caja|pack) de (\d+)\b(?!\s*(?:a \d|lbs?|libras?|oz|onzas?|ml|g|kg|litros?)\b)/);
  if (packageCount) return {count:Number(packageCount[1]),type:null};
  if (/\bsixpacks?\b/.test(text)) return {count:6,type:null};
  if (/\bdocenas?\b/.test(text)) return {count:12,type:'huevo'};
  return null;
}

function parseItem(input) {
  const typed = normalize(input);
  const term = canonical(typed.replace(leadingDetail,''));
  const exactAmbiguity = ambiguity.get(canonical(typed)) || ambiguity.get(term);
  const phrase = phrases.find(entry=>contains(term,entry.text));
  const base = term.split(' ')[0];
  const familyIds = exactAmbiguity || (phrase ? [phrase.family] : generic.has(term) ? [generic.get(term)]
    : base==='detergente' ? detergentFamilies : generic.has(base) && (base!=='salsa' || term==='salsa casera') ? [generic.get(base)] : []);
  const pack = packageInfo(typed);
  const size = typed.match(/\b(\d+(?:\.\d+)?)\s*(lbs?|libras?|oz|onzas?|ml|g|kg|litros?)\b/);
  const state = typed.match(/\b(fresc[oa]s?|congelad[oa]s?)\b/)?.[1].startsWith('congelad') ? 'congelad'
    : /\bfresc[oa]s?\b/.test(typed) ? 'fresc' : '';
  const consumed = phrase?.text || (exactAmbiguity || generic.has(term) ? term : familyIds.length ? base : '');
  const remainder = (consumed ? term.replace(consumed,' ') : term).split(' ')
    .filter(word=>word && !ignoredWords.has(word) && !/^(?:\d|lb|libra|oz|onza|ml$|g$|kg$|litro|fresc|congelad|six|pack|lata|botella|docena)/.test(word));
  return {familyIds,term,pack,size,state,remainder};
}

// These annotations attach categories to existing, verified pilot rows.
const pilotFamilyByName = new Map([
  ['Pernil trasero congelado','cerdo'],
  ['Chuck steak de res fresco DelPais','res'],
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

const active = (edition,day)=>edition.start<=day && day<=edition.end;
function published(town,day,retailer) {
  const seen = new Set();
  const rows = [];
  const locations = [...branches,
    {id:'kash-camuy',label:'Hatillo Kash N’ Karry · Camuy',market:'kash'},
    {id:'kash-quebradillas',label:'Hatillo Kash N’ Karry · Quebradillas',market:'kash'},
  ];
  const usedMarkets = new Set();
  const marketId = branch=>branch.market==='kash' ? 'hatillo-kash-n-karry' : branch.market;
  for (const branch of locations.filter(branch=>(!town || branch.id.endsWith('-'+town))
    && (!retailer || marketId(branch)===retailer.id))) {
    const edition = markets[branch.market];
    if (!town && usedMarkets.has(branch.market)) continue;
    usedMarkets.add(branch.market);
    if (!active(edition,day)) continue;
    const retailerName = branch.market==='kash' ? 'Hatillo Kash N’ Karry' : 'Econo';
    seen.add(retailerName);
    for (const [name,unit,aliases,prices] of products) {
      const price = prices[branch.market];
      const family = pilotFamilyByName.get(name);
      if (price && family) rows.push({name,unit,aliases,family,price:price[0],terms:price[1],shopperId:marketId(branch),branchAddress:town ? branch.address : undefined,label:!town ? retailerName+' · circular general' : branch.label,general:!town,...edition});
    }
  }
  for (const edition of editions.filter(edition=>edition.rows.length && (!town || edition.retailer.towns.includes(town)) && (!retailer || edition.retailer.id===retailer.id) && active(edition,day))) {
    seen.add(edition.retailer.name);
    for (const [name,unit,price,terms,page,family] of edition.rows) {
      rows.push({name,unit,price,terms,family,aliases:[],end:edition.end,source:edition.source,page,
        label:edition.retailer.name+' · circular general',general:true,shopperId:edition.retailer.id});
    }
  }
  return {rows,seen:[...seen]};
}

function matchOffer(row,item) {
  const term = canonical([row.name,row.unit,row.terms,...row.aliases].filter(Boolean).join(' '));
  const raw = normalize([row.name,row.unit,row.terms].filter(Boolean).join(' '));
  const isUnconfirmedCabernet = item.familyIds.includes('cabernet') && row.family==='vino' && contains(raw,'variedades anunciadas');
  if (!isUnconfirmedCabernet && (item.familyIds.length ? !item.familyIds.includes(row.family) : !contains(term,item.term))) return '';
  if (item.pack) {
    const offered = packageInfo(raw) || packageInfo(normalize(row.unit));
    if (!offered || item.pack.count!==offered.count || item.pack.type && item.pack.type!==offered.type) return '';
  }
  if (item.state && !raw.split(' ').some(word=>word.startsWith(item.state))) return '';
  if (item.size) {
    const [,amount,unit] = item.size;
    const canonicalUnit = ({lbs:'lb',libra:'lb',libras:'lb',onza:'oz',onzas:'oz'})[unit] || unit;
    if (!contains(raw,amount+' '+canonicalUnit)) return '';
  }
  return matchesTerms(term,item.remainder) ? (isUnconfirmedCabernet ? 'confirm' : 'verified') : '';
}

function indexedOffer(row,uncertain) {
  const source = row.page && row.source.endsWith('.pdf') ? row.source+'#page='+row.page : row.source;
  const detail = [
    uncertain?'Cabernet por confirmar':'',row.name,money.format(row.price/100)+' por '+row.unit,
    'hasta '+dateFormat.format(new Date(row.end+'T12:00:00Z')),row.terms,
    row.general?'Confirma que aplique en tu sucursal':'',
  ].filter(Boolean).join(' · ');
  const weight = /^(?:bolsa|paquete|bandeja|lata|barra|caja) de (\d+(?:\.\d+)?) (lb|oz)$/.exec(row.unit);
  const unitPrice = weight && Number(weight[1])>0 ? money.format(row.price/100/Number(weight[1]))+' por '+(weight[2]==='lb'?'libra':'onza') : '';
  return {label:'Ver shopper de '+row.label,href:source,detail,shopperId:row.shopperId,...(!uncertain && {
    shoppingItem:row.name,
    shoppingOffer:{name:row.name,store:row.label,price:row.price,unit:row.unit,end:row.end,href:source,
      terms:row.terms || '',general:Boolean(row.general),address:row.branchAddress,unitPrice,shopperId:row.shopperId},
  })};
}

function searchPublishedShoppers({items,category,town,retailer,day=dayFormat.format(new Date()),linkLimit=30}) {
  const {rows,seen} = published(town,day,retailer);
  const pending = stores.filter(store=>(!town || store.towns.includes(town)) && !seen.includes(store.name));
  const coverage = seen.length
    ? 'Circulares con precios cargados: '+seen.join(', ')+'. La búsqueda cubre los renglones verificados de esos circulares.'
    : 'Todavía no tengo precios vigentes cargados para '+(retailer?.name || (town?'este municipio':'Puerto Rico'))+'.';
  const partial = !retailer && pending.length && seen.length ? (town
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
      +(count>links.length?' Muestro las primeras '+links.length+' ofertas.':''),links,indexedStores:seen};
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
      +(links.length>linkLimit?' Muestro las primeras '+linkLimit+' ofertas.':''),
    links:links.slice(0,linkLimit),
    found,
    indexedStores:seen,
  };
}

function unindexedShopper(retailer,day=dayFormat.format(new Date())) {
  const edition = editions.find(edition=>edition.store===retailer.id && !edition.rows.length && active(edition,day));
  if (!edition) return null;
  return {href:edition.source,until:dateFormat.format(new Date(edition.end+'T12:00:00Z'))};
}

function searchOfferQuery(query,town,day) {
  const subject = normalize(query)
    .replace(/^(?:busco|busca|quiero ver|muestrame)\s+/, '')
    .replace(/\s+(?:en especial|de oferta|en oferta)$/, '');
  return searchPublishedShoppers({items:[subject || query],category:categoryFor(subject),town,day});
}

const indexedStores = (town,day=dayFormat.format(new Date()))=>published(town,day).seen;
const shopperOffers = (town,retailer,day=dayFormat.format(new Date()))=>
  published(town,day,retailer).rows.map(row=>indexedOffer(row,false).shoppingOffer);

module.exports = {categoryFor, searchOfferQuery, searchPublishedShoppers, unindexedShopper, indexedStores, shopperOffers};
