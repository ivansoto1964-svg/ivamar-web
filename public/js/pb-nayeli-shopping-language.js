((root)=>{
  'use strict';
  const fold = value=>String(value || '').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
  function normalize(value) {
    return fold(value).replace(/(\d),(\d)/g,'$1.$2')
      .replace(/\bpa['’]?\s+/g,'para ')
      .replace(/\b(?:deterjentes?|detregentes?|detergent)\b/g,'detergentes')
      .replace(/\bhuebos\b/g,'huevos')
      .replace(/\bcagwas\b/g,'caguas')
      .replace(/\b(?:puertorico|p\.r\.?)\b/g,'puerto rico')
      .replace(/\b(?:six pack|six-pack)\b/g,'sixpack')
      .replace(/[^a-z0-9.]+/g,' ').replace(/\.(?!\d)/g,' ').trim().replace(/\s+/g,' ');
  }
  const offerWords = /\b(?:ofertas?|especial(?:es)?|precios?|descuentos?|rebaj[ao]\w*|barat[oa]\w*|deals?|cuanto cuest[an]+|a como|chavos que me ahorro)\b/;
  const listCommand = /^(?:an[oó]ta(?:me)?|añ[aá]de(?:me)?|agr[eé]ga(?:me)?|ap[uú]nta(?:me)?|pon(?:me)?)\s*:?\s+/i;
  const buyCommand = /^(?:necesito|quiero|tengo que|voy a)\s+comprar\s*:?\s+/i;
  const listHeading = /^(?:hazme (?:una|la|mi) (?:lista|libreta) (?:con|de)|(?:mi )?lista (?:de|para la) compra\s*:|compra\s*:)\s*/i;
  const groceryWord = /\b(?:papas?|arroz|pollo|pan(?:es)?|leche|huevos?|queso|cafe|mantequilla|margarina|salsa|lechuga|tocineta|jamon|vino|cervezas?|aceite|detergentes?|habichuelas|carne|pasta|gandules)\b/;

  function isBasketComparison(value) {
    const text = normalize(value);
    return /\b(?:compara(?:r|me)?|ahorro|conviene|ruta)\b.*\b(?:compras?|supermercados?|paro)\b/.test(text)
      || /\bvale la pena\b.*\bparad[ao]\b/.test(text)
      || /\b(?:mas barat[oa]s?|mas economic[oa]s?|mejor precio)\b.*\b(?:compras?|mi lista|mi libreta)\b/.test(text)
      || /\b(?:compras?|mi lista|mi libreta)\b.*\b(?:mas barat[oa]s?|mas economic[oa]s?|mejor precio)\b/.test(text);
  }

  function splitItems(value) {
    return value.replace(/(\d),(\d)/g,'$1\u0000$2')
      .split(/[,;\n]|\s+y\s+(?!(?:licores|lata|sal)\b)/i)
      .map(item=>item.replace(/\u0000/g,',').replace(/^\s*(?:[-*•]\s+|\d+[.)]\s+)/,'').trim())
      .filter(Boolean);
  }

  function parseList(message,{onShoppingPage = false,places = []} = {}) {
    if (message.length>400 || /[?¿]/.test(message) || /\bmi (?:correo|contrasena|telefono|direccion)\b/.test(fold(message))) return null;
    let phrase = message.trim().replace(/^(?:(?:nayeli|por favor)[,:]?\s*)+/i,'');
    if (onShoppingPage) phrase = phrase.replace(/^voy\s+pa(?:[’\x27]?l|ra el)\s+s[uú]per[,:]\s*/i,'');
    const explicit = listCommand.test(phrase);
    const purchase = onShoppingPage && buyCommand.test(phrase);
    const heading = onShoppingPage && listHeading.test(phrase);
    const implicit = onShoppingPage && /^(?:me faltan?|necesito|quiero)\s+/i.test(phrase);
    if (!explicit && (!onShoppingPage || offerWords.test(normalize(phrase)) ||
      /\b(?:pasajes?|vuelos?|hoteles?|boletos de avion|alquiler)\b/.test(normalize(phrase)))) return null;
    if (explicit) phrase = phrase.replace(listCommand,'');
    else if (purchase) phrase = phrase.replace(buyCommand,'');
    else if (heading) phrase = phrase.replace(listHeading,'');
    else if (implicit) phrase = phrase.replace(/^(?:me faltan?|necesito|quiero)\s+/i,'');
    phrase = phrase.replace(/[, ]+(?:por favor|porfa)[.!]*$/i,'').replace(/[.!]+$/,'')
      .replace(/(?:\s+en|\s+a) (?:mi|la) (?:lista|libreta)(?: de (?:la )?compra)?$/i,'');
    let area = null;
    if (onShoppingPage) {
      const tail = /(?:[.,;]\s*|\s+)(?:(?:estoy|vivo|ando)\s+)?en\s+([^,;.!?]+)$/i.exec(phrase);
      const label = tail && normalize(tail[1]);
      if (label) area = places.find(place=>normalize(place.label)===label)?.area || null;
      if (area) phrase = phrase.slice(0,tail.index);
    }
    const items = splitItems(phrase);
    if (!items.length || items.length>20 || items.some(item=>item.length>100)) return null;
    if (!explicit && !purchase && !heading) {
      if (!items.every(item=>groceryWord.test(normalize(item)))) return null;
      if (!implicit && items.length<2) return null;
    }
    return {items,area};
  }

  const language = {normalize,offerWords,isBasketComparison,parseList};
  if (typeof module==='object' && module.exports) module.exports = language;
  else root.pbNayeliShoppingLanguage = language;
})(typeof window==='object' ? window : globalThis);
