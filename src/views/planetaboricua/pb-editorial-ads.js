const {parseDocument} = require('htmlparser2');
const {wordCount} = require('../../services/pb-ads');
const {renderPBAd} = require('./pb-ad');

const PRODUCT_TOPICS = [
  ['gorras', /\b(?:gorras?|sombreros?|vestimenta|moda|b[eé]isbol)\b/i],
  ['herramientas', /\b(?:herramientas?|carpinter[ií]a|talleres? de (?:mec[aá]nica|reparaci[oó]n|carpinter[ií]a)|bricolaje|taladros?)\b/i],
  ['auto', /\b(?:autos?|autom[oó]vil(?:es)?|veh[ií]culos?|carros?|neum[aá]ticos?|conductores?)\b/i],
  ['hogar', /\b(?:hogar(?:es)?|viviendas?|remodelaci[oó]n|organizaci[oó]n del hogar|electrodom[eé]sticos?)\b/i],
  ['general', /\b(?:compras?|ofertas?|descuentos?|ahorro|supermercados?)\b/i]
];
const TRAVEL_TOPIC = /\b(?:viajes?|turismo|hoteles?|vuelos?|aeropuertos?|cruceros?|alojamientos?)\b/i;

function editorialPreference(post,category) {
  const main = [post.title,category,...(Array.isArray(post.tags) ? post.tags : [])].join(' ');
  const summary = post.summary || post.excerpt || '';
  const matches = text => PRODUCT_TOPICS.filter(([,pattern]) => pattern.test(text)).map(([slug]) => `pbad-boriaguzao-${slug}`);
  const primary = matches(main);
  return {preferredIds:primary.length ? primary : matches(summary),preferTravel:TRAVEL_TOPIC.test(main)};
}

function paragraphBoundary(body) {
  const paragraphs = parseDocument(body,{withStartIndices:true,withEndIndices:true}).children
    .filter(node => node.name === 'p' && node.endIndex != null && /<\/p\s*>$/i.test(body.slice(node.startIndex,node.endIndex + 1)) &&
      wordCount(body.slice(node.startIndex,node.endIndex + 1)) >= 5);
  if (paragraphs.length < 3) return null;
  const third = paragraphs[2].endIndex + 1;
  if (paragraphs.length >= 4 && wordCount(body.slice(0,third)) < 90) {
    const fourth = paragraphs[3].endIndex + 1;
    if (wordCount(body.slice(fourth)) >= 50) return fourth;
  }
  return wordCount(body.slice(third)) >= 50 ? third : null;
}

function renderEditorialAds(body,ads,{section,post,category}) {
  if (!ads) return {top:'',body};
  const context = {section,category,pageSlug:post.slug,...editorialPreference(post,category)};
  const render = (campaign,slot) => renderPBAd(campaign,{placement:`${section}.${slot}`,pageSlug:post.slug,compact:true});
  const select = (slot,excludeCampaigns = []) => ads.select({...context,placement:`${section}.${slot}`,excludeCampaigns});
  const words = wordCount(body);
  const top = select('top');
  const directTop = top?.type === 'direct' ? [top] : [];
  const first = words >= 120 ? select('inline_1',directTop) : null;
  const offset = first ? paragraphBoundary(body) : null;
  const canEnd = words >= 650 && (!first || (offset && wordCount(body.slice(offset)) >= 180));
  const last = canEnd && !(first && directTop.length)
    ? select('inline_2',[...directTop,first].filter(Boolean)) : null;
  const topHtml = directTop.length || (!first && !last) ? render(top,'top') : '';
  const firstHtml = render(first,'inline_1');
  const content = offset ? body.slice(0,offset) + firstHtml + body.slice(offset) : body + firstHtml;
  return {top:topHtml,body:content + render(last,'inline_2')};
}

module.exports = {renderEditorialAds};
