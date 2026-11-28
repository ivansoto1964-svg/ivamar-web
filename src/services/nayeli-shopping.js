const municipalities = require('../data/pb-municipalities');
const florida = require('../data/pb-shoppers-fl');
const {normalize} = require('./nayeli-context');

const regions = [
  ...municipalities.map(([slug,label])=>({slug,label,region:'pr'})),
  ...[...florida.cities,...florida.counties.map(([slug,label])=>[slug,label])]
    .map(([slug,label])=>({slug,label,region:'fl'})),
].sort((a,b)=>b.label.length-a.label.length);

function findArea(text) {
  const preferPR = /\b(?:puerto rico|pr)\b/.test(text);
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
    || /\b(?:ofertas?|especiales)\s+(?:de|en|para|cerca)\b/.test(text);
}

function replyToShopping(message, history = [], {onShoppingPage = false} = {}) {
  const text = normalize(message);
  const asksAboutOffers = isOfferQuestion(text);
  const area = findArea(text);
  const lastQuestion = [...history].reverse().find(turn=>turn.role==='user');
  const continuesOffer = area && lastQuestion && isOfferQuestion(normalize(lastQuestion.content))
    && /^(?:(?:yo )?(?:estoy|vivo|ando) en |(?:en|soy de) )?[^?!.]{1,75}[.!]?$/.test(message.trim())
    && !/\b(?:que|como|cual|quiero|puedo|busco|necesito|dime|desde|hasta|voy)\b/.test(text);
  if (asksAboutOffers || continuesOffer) {
    const location = area || [...history].reverse()
      .filter(turn=>turn.role==='user')
      .map(turn=>findArea(normalize(turn.content))).find(Boolean);
    if (!location) return {reply:'¿En qué pueblo de Puerto Rico o ciudad de Florida Central y Tampa Bay quieres buscar? Con eso te paso los shoppers de tu zona.'};
    const isFlorida = location.region==='fl';
    const href = isFlorida
      ? '/bori-aguzao/florida-central?zona='+location.slug+'#shoppers'
      : '/bori-aguzao?pueblo='+location.slug+'#shoppers';
    return {
      reply:'Aquí tienes los shoppers de '+location.label+'. Puedes revisar ahí los especiales de cada tienda. Todavía no tengo precios por producto confirmados. Si quieres guardar algo en tu libreta, dime «Anota» y el nombre del artículo.',
      links:[{label:'Ver shoppers de '+location.label,href}],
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
