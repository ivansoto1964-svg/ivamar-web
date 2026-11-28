const municipalities = require('../data/pb-municipalities');
const florida = require('../data/pb-shoppers-fl');
const {normalize,offerWords,isBasketComparison} = require('../../public/js/pb-nayeli-shopping-language');
const {categoryFor,searchPublishedShoppers} = require('./nayeli-shopper-search');

const puertoRico = {slug:'todo-pr',label:'Puerto Rico',region:'pr'};
const floridaRegion = {slug:'todo-fl',label:'Florida Central y Tampa Bay',region:'fl'};
const wideRegions = [
  [puertoRico,/\b(?:puerto rico|pr|la isla)\b/],
  [floridaRegion,/\b(?:florida central(?: y tampa bay)?|central florida)\b/],
];
const regions = [
  ...municipalities.map(([slug,label])=>({slug,label,region:'pr'})),
  ...[...florida.cities,...florida.counties.map(([slug,label])=>[slug,label])]
    .map(([slug,label])=>({slug,label,region:'fl'})),
].sort((a,b)=>b.label.length-a.label.length);

function findArea(text) {
  const preferPR = wideRegions[0][1].test(text);
  const preferFL = /\b(?:florida|fl)\b/.test(text) && !preferPR;
  return regions.find(({slug,label,region})=>{
    if ((preferPR && region!=='pr') || (preferFL && region!=='fl')) return false;
    if (slug==='florida' && !preferPR) return false;
    if (slug==='lake' || slug==='orange') return text.includes('condado de '+normalize(label));
    return (' '+text+' ').includes(' '+normalize(label)+' ');
  }) || wideRegions.find(([,pattern])=>pattern.test(text))?.[0];
}

function areaOnly(text,area) {
  if (!area) return false;
  const clean = text.replace(/(?: gracias| por favor| porfa)$/,'')
    .replace(/^(?:y )?(?:aca )?(?:(?:estoy|vivo|ando) )?(?:en |soy de )?(?:todo )?/,'')
    .replace(/ (?:tambien|completo|entero)$/,'');
  if (area===puertoRico) return /^(?:puerto rico|pr|la isla)$/.test(clean);
  if (area===floridaRegion) return /^(?:florida central(?: y tampa bay)?|central florida)$/.test(clean);
  const label = normalize(area.label);
  return clean===label || clean===label+' pr' || clean===label+' puerto rico' || clean===label+' fl';
}

function shopperDirectory(area) {
  const site = area.region==='fl' ? '/bori-aguzao/florida-central' : '/bori-aguzao';
  const scope = area===puertoRico || area===floridaRegion ? '' : (area.region==='fl'?'?zona=':'?pueblo=')+area.slug;
  return {label:scope?'Ver shoppers de '+area.label:'Ver shoppers por municipio',href:site+scope+'#shoppers'};
}

function savedArea(area) {
  return [puertoRico,floridaRegion,...regions].find(region=>region.slug===area?.slug && region.region===area?.region);
}

const asksForArea = '¿En qué municipio de Puerto Rico o ciudad de Florida quieres buscar esos especiales? También puedes decir «Puerto Rico» para ver las ofertas cargadas en toda la isla.';
const directoryQuestion = /\b(?:shoppers?|circulares?|cupones?)\b/;
const shoppingRequest = /\b(?:que hay|muestra(?:me)?|ensena(?:me)?|busca(?:me)?|ver)\b/;

function offerSubject(text,area) {
  let subject = text;
  if (area) {
    const labels = area===puertoRico ? ['todo puerto rico','puerto rico','la isla','pr']
      : area===floridaRegion ? ['florida central y tampa bay','florida central','central florida'] : [normalize(area.label)];
    for (const label of labels) {
      if (subject.startsWith('en '+label+' ')) subject = subject.slice(label.length+4);
      const tail = new RegExp('(?: en | cerca de )'+label+'(?: pr| puerto rico| fl)?$');
      subject = subject.replace(tail,'');
    }
  }
  return subject
    .replace(/\b(?:por favor|porfa|gracias)$/,'').trim()
    .replace(/^(?:y (?:de |del |en )?|(?:dime|dame|regalame|muestra(?:me)?|ensena(?:me)?|busca(?:me)?|ver)\s+)/,'')
    .replace(/^(?:what |which )/,'').replace(/\s+deals? (?:are there|available)$/,'')
    .replace(/^lo que hay (?:de |en )?/,'')
    .replace(/^(?:hay |los |las )(?=(?:ofertas?|especiales|descuentos?) )/,'')
    .replace(/^shoppers? (?:de |del |para )/,'')
    .replace(/^cuales son los chavos que me ahorro en /,'')
    .replace(/^(?:que |cuales? )?(?:ofertas?|especiales|descuentos?)(?: hay)? (?:del? |en |para )?/,'')
    .replace(/^(?:donde (?:hay |consigo |encuentro |venden |esta )?|quien tiene |cuanto cuest[an]+ |a como (?:estan? )?|que precio (?:tiene|tienen) |que hay |hay |tienen |busco |necesito comprar |esta(?:n)? (?:en especial|en oferta|de oferta) )/,'')
    .replace(/^(?:en especial|en oferta|de oferta) (?:del? |en )?/,'')
    .replace(/^que /,'')
    .replace(/ (?:la |lo |los |las )?(?:(?:hay|tienen|estan|esta) )?(?:en especial|en oferta|de oferta|con descuento|rebajad[oa]s?|(?:mas )?(?:barat[oa]s?|economic[oa]s?))$/,'')
    .replace(/^(?:algun[ao]?|la|las|el|los|de|del) /,'')
    .trim();
}

function intent(text,area,onShoppingPage) {
  if (isBasketComparison(text)) return {type:'compare'};
  const subject = offerSubject(text,area);
  const category = categoryFor(subject);
  if (category && (onShoppingPage || offerWords.test(text) || directoryQuestion.test(text))) return {type:'category',category};
  if (directoryQuestion.test(text)) return {type:'directory'};
  if (onShoppingPage && /^(?:ofertas?|especial(?:es)?|precios?|descuentos?|en oferta|en especial)?$/.test(subject)
    && offerWords.test(text)) return {type:'clarify'};
  if (subject && (offerWords.test(text) || onShoppingPage && shoppingRequest.test(text))
    && (onShoppingPage || /\b(?:ofertas?|especial(?:es)?|descuentos?|deals?)\b/.test(text))
    && !/\b(?:empleo|trabajo|hoteles?|alquiler|vuelos?)\b/.test(subject)) return {type:'product',subject};
  return null;
}

function replyToShopping(message, history = [], {onShoppingPage = false,day,shoppingItems,shoppingArea} = {}) {
  const text = normalize(message);
  const location = findArea(text);
  const past = [...history].reverse().filter(turn=>turn.role==='user').map(turn=>normalize(turn.content));
  const recent = past.map(text=>{
    const place = findArea(text);
    return {place,placeOnly:areaOnly(text,place),intent:intent(text,place,onShoppingPage),text};
  });
  const lastRequest = recent.find(turn=>!turn.placeOnly && !/^(?:ok|okay|gracias|dale|perfecto|esta bien)$/.test(turn.text));
  const area = location || savedArea(shoppingArea) || recent.find(turn=>turn.place && (turn.placeOnly || turn.intent))?.place;
  const continuation = areaOnly(text,location) || /^(?:cerca de mi|por aqui|en mi zona)$/.test(text);
  const previous = continuation && lastRequest?.intent;
  const current = intent(text,location,onShoppingPage);
  const categoryFollowup = /^y (?:de |del |en )?/.test(text) && categoryFor(offerSubject(text,location));
  const request = previous || (categoryFollowup && lastRequest?.intent ? {type:'category',category:categoryFollowup} : current);
  const items = onShoppingPage && Array.isArray(shoppingItems) && shoppingItems.length<=100
    ? shoppingItems.filter(item=>typeof item==='string' && item.trim() && item.length<=100) : [];

  if (request?.type==='clarify' && !items.length) return {
    reply:'¿Qué producto o categoría te interesa? Por ejemplo: huevos, detergente o higiene personal.',
  };
  if (request?.type==='compare') {
    const comparisonLink = {label:'Comparar mi compra y ver la ruta',href:'/bori-aguzao#compara-mi-compra'};
    const pilot = 'En «Compara mi compra» puedes elegir dos sucursales del piloto de Hatillo y Arecibo y ver qué artículos tienen precios comparables.';
    if (items.length && area?.region==='pr') {
      const {found} = searchPublishedShoppers({items,town:area===puertoRico ? undefined : area.slug,day});
      const coverage = 'Encontré precios publicados para '+found+' de los '+items.length+' artículos de tu lista en '+area.label+'. ';
      const outcome = found<items.length
        ? 'Con esos datos todavía no puedo decirte en qué supermercado sale más barata la compra completa. '
        : 'Para saber qué supermercado sale más barato, hacen falta precios de los mismos artículos y presentaciones en ambas sucursales. ';
      return {reply:coverage+outcome+pilot,links:[comparisonLink]};
    }
    if (items.length && area?.region==='fl') {
      return {reply:'Todavía no tengo precios por producto cargados para '+area.label+' para comparar tu compra completa.',
        links:[shopperDirectory(area)]};
    }
    return {reply:pilot+' Los resultados se basan en los precios vigentes que se puedan comparar.',links:[comparisonLink]};
  }
  if (request || items.length) {
    if (!area) return {reply:asksForArea,needsShoppingArea:true};
    const directory = shopperDirectory(area);
    const locationData = {slug:area.slug,region:area.region};
    if (!items.length && request.type==='directory') return {
      reply:'Aquí tienes los shoppers de '+area.label+'. Puedes revisar los especiales en cada circular.',
      links:[directory],shoppingArea:locationData,
    };
    const queryItems = items.length ? items : request.type==='product' ? [request.subject] : [];
    if (area.region==='fl') return {
      reply:(queryItems.length ? 'No encontré '+(queryItems.length===1?'ese artículo':'esos artículos')+' en especial. ' : '')
        +'Por ahora no tengo precios por producto cargados para '+area.label+'. Aquí puedes abrir los shoppers de tu zona.',
      links:[directory],shoppingArea:locationData,
    };
    const {reply,links} = searchPublishedShoppers({items:queryItems,category:queryItems.length ? null : request.category,
      town:area===puertoRico ? undefined : area.slug,day});
    return {reply,links:[...links,directory],shoppingArea:locationData};
  }

  const mentionsGroceries = /\b(?:lista|libreta|nota)\s+(?:de|para)\s+(?:la\s+)?(?:compras?|super(?:mercado)?)\b/.test(text);
  const asksAboutList = /\b(?:mi|la|una)\s+(?:lista|libreta)\b/.test(text)
    && !/\b(?:lista|libreta)\s+(?:de|para)\b/.test(text);
  if (mentionsGroceries || (onShoppingPage && asksAboutList)) {
    return {
      reply:'¡Claro! Dime qué necesitas comprar. Por ejemplo, escribe «Anota papas, arroz y leche». Lo añado a tu libreta y desde ahí puedes marcar lo comprado o descargar el PDF.',
      links:[{label:'Abrir mi libreta de compra',href:'/bori-aguzao#mi-libreta'}],
    };
  }
  return null;
}

module.exports = {replyToShopping};
