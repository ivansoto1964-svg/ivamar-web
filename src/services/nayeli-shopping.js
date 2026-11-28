const municipalities = require('../data/pb-municipalities');
const florida = require('../data/pb-shoppers-fl');
const {normalize} = require('./nayeli-context');
const {publishedItemPrices} = require('./pb-aguzao-compare');
const {categoryFor,searchPublishedShoppers} = require('./nayeli-shopper-search');

const puertoRico = {slug:'todo-pr',label:'Puerto Rico',region:'pr'};
const mentionsPuertoRico = text=>/\b(?:puerto rico|pr)\b/.test(text);

const regions = [
  ...municipalities.map(([slug,label])=>({slug,label,region:'pr'})),
  ...[...florida.cities,...florida.counties.map(([slug,label])=>[slug,label])]
    .map(([slug,label])=>({slug,label,region:'fl'})),
].sort((a,b)=>b.label.length-a.label.length);

function findArea(text) {
  const preferPR = mentionsPuertoRico(text);
  const preferFL = /\b(?:florida|fl)\b/.test(text) && !preferPR;
  return regions.find(({slug,label,region})=>{
    if ((preferPR && region!=='pr') || (preferFL && region!=='fl')) return false;
    if (slug==='florida' && !preferPR) return false;
    if (slug==='lake' || slug==='orange') return text.includes('condado de '+normalize(label));
    return (' '+text+' ').includes(' '+normalize(label)+' ');
  });
}

function isOfferQuestion(text) {
  return /\b(?:shoppers?|circulares?|cupones?|en especial|de oferta)\b/.test(text)
    || /\b(?:ofertas?|especiales)\s+(?:de|en|para|cerca|hay|tienen|consigo)\b/.test(text);
}

function shopperDirectory(location) {
  if (location===puertoRico) return {label:'Ver shoppers por municipio',href:'/bori-aguzao#shoppers'};
  const isFlorida = location.region==='fl';
  return {label:'Ver shoppers de '+location.label,href:isFlorida
    ? '/bori-aguzao/florida-central?zona='+location.slug+'#shoppers'
    : '/bori-aguzao?pueblo='+location.slug+'#shoppers'};
}

function savedArea(area) {
  if (area?.slug===puertoRico.slug && area.region==='pr') return puertoRico;
  return regions.find(region=>region.slug===area?.slug && region.region===area?.region);
}

function replyToShopping(message, history = [], {onShoppingPage = false,day,shoppingItems,shoppingArea} = {}) {
  const text = normalize(message);
  const location = findArea(text);
  const previousLocation = savedArea(shoppingArea) || [...history].reverse()
    .filter(turn=>turn.role==='user').map(turn=>findArea(normalize(turn.content))).find(Boolean);
  const lastQuestion = [...history].reverse().find(turn=>turn.role==='user');
  const asksAboutOffers = isOfferQuestion(text);
  const isRegionReply = /^(?:(?:estoy |vivo )?en |soy de )?(?:puerto rico|pr)(?: completo| entero)?$/.test(text);
  const isPlaceReply = (location || isRegionReply) && !/\b(?:que|como|cual|quiero|puedo|busco|necesito|dime|desde|hasta|voy)\b/.test(text)
    && /^(?:(?:yo )?(?:estoy|vivo|ando) en |(?:en|soy de) )?[^?!.]{1,75}[.!]?$/.test(message.trim());
  const previousQuestion = normalize(lastQuestion?.content);
  const continuesOffer = isPlaceReply && (isOfferQuestion(previousQuestion) || (onShoppingPage && categoryFor(previousQuestion)));
  const shopperQuestion = continuesOffer && !asksAboutOffers ? previousQuestion : text;
  const categoryRequest = asksAboutOffers || continuesOffer || (onShoppingPage
    && /\b(?:que hay|muestra(?:me)?|ensena(?:me)?|busca(?:me)?|ver)\b/.test(shopperQuestion));
  const category = categoryRequest ? categoryFor(shopperQuestion) : null;
  const requestedItem = onShoppingPage && shopperQuestion.match(
    /\b(?:donde (?:hay|consigo|encuentro)|hay|busco|tienen|necesito comprar) (.+?) (?:en especial|de oferta)\b/
  )?.[1];
  const savedItems = Array.isArray(shoppingItems) && shoppingItems.length<=100
    ? shoppingItems.filter(item=>typeof item==='string' && item.trim() && item.length<=100) : [];
  const items = savedItems.length ? savedItems : requestedItem && !category ? [requestedItem] : [];
  if ((onShoppingPage && items.length) || category) {
    const area = location || (mentionsPuertoRico(text) ? puertoRico : previousLocation);
    if (!area) return {reply:'¿En qué municipio de Puerto Rico o ciudad de Florida quieres buscar esos especiales? También puedes decir «Puerto Rico» para ver las ofertas cargadas en toda la isla.',needsShoppingArea:true};
    const directory = shopperDirectory(area);
    const locationData = {slug:area.slug,region:area.region};
    if (area.region==='fl') return {
      reply:(items.length ? 'No encontré '+(items.length===1?'ese artículo':'esos artículos')+' en especial. ' : '')
        +'Por ahora no tengo precios por producto cargados para '+area.label+'. Aquí puedes abrir los shoppers de tu zona.',
      links:[directory],shoppingArea:locationData,
    };
    const result = searchPublishedShoppers({items,category:items.length ? null : category,town:area===puertoRico ? undefined : area.slug,day});
    return {...result,links:[...result.links,directory],shoppingArea:locationData};
  }
  if (/\b(?:compara(?:r|me)?|ahorro|conviene|ruta)\b/.test(text)
    && /\b(?:compra|compras|supermercados?|lista de compra)\b/.test(text)) {
    return {
      reply:'En «Compara mi compra» puedes usar los pendientes de tu libreta, elegir tu supermercado de destino y evaluar una parada extra. El piloto usa precios publicados en Hatillo y Arecibo y solo calcula el ahorro con los artículos que tienen precios comparables.',
      links:[{label:'Comparar mi compra y ver la ruta',href:'/bori-aguzao#compara-mi-compra'}],
    };
  }
  if (asksAboutOffers || continuesOffer) {
    const area = location || previousLocation;
    if (!area) return {reply:'¿En qué pueblo de Puerto Rico o ciudad de Florida Central y Tampa Bay quieres buscar? Con eso te paso los shoppers de tu zona.'};
    const prices = area.region==='fl' ? [] : publishedItemPrices(shopperQuestion,area.slug,day);
    return {
      reply:prices.length
        ? 'Encontré esta oferta publicada para '+area.label+'. Confirma que quede en la sucursal antes de salir.'
        : (/\b(?:en especial|de oferta)\b/.test(shopperQuestion) ? 'No encontré ese artículo en especial en los circulares con precios cargados. ' : '')
          +'Aquí tienes los shoppers de '+area.label+'. Si quieres guardar algo en tu libreta, dime «Anota» y el nombre del artículo.',
      links:[...prices,shopperDirectory(area)],
      shoppingArea:{slug:area.slug,region:area.region},
    };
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

module.exports = { replyToShopping };
