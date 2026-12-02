const {branches,markets,products} = require('../data/pb-aguzao-prices');
const {shoppingRouteTime} = require('./nayeli-route');

const origins = {hatillo:'Plaza de Recreo de Hatillo, Hatillo, Puerto Rico',arecibo:'Plaza de Recreo de Arecibo, Arecibo, Puerto Rico'};
const prDay = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'});
const money = cents=>(cents<0?'-':'')+'$'+(Math.abs(cents)/100).toFixed(2);
const normalize = text => text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/g,' ');
const byAlias = new Map(products.flatMap(product=>[...product[2],normalize(product[0])].map(alias=>[alias,product])));

function resolveOrigin(origin) {
  if (typeof origin==='string') return Object.hasOwn(origins,origin) ? origins[origin] : null;
  if (!origin || typeof origin!=='object') return null;
  if (typeof origin.address==='string') {
    const address = origin.address.trim().replace(/\s+/g,' ');
    if (address.length<3 || address.length>180) return null;
    return /\b(?:puerto rico|pr)(?: \d{5}(?:-\d{4})?)?$/i.test(address) ? address : address+', Puerto Rico';
  }
  const {latitude,longitude} = origin;
  // The comparison serves routes starting in Puerto Rico, including its island municipalities.
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude) ||
      latitude<17.7 || latitude>18.65 || longitude<-67.99 || longitude>-65.15) return null;
  return {latitude:Number(latitude.toFixed(4)),longitude:Number(longitude.toFixed(4))};
}

function routeLink(origin,destination,stop) {
  const start = typeof origin==='string' ? origin : `${origin.latitude},${origin.longitude}`;
  const params = new URLSearchParams({api:'1',origin:start,destination,travelmode:'driving'});
  if (stop) params.set('waypoints',stop);
  return 'https://www.google.com/maps/dir/?'+params;
}

function quote(product,branch,day) {
  const market = markets[branch.market];
  const price = product?.[3][branch.market];
  if (!price || day<market.start || day>market.end) return null;
  const [cents,terms] = price;
  return {cents,price:money(cents),terms,source:market.source,end:market.end,
    shopperId:branch.market==='kash'?'hatillo-kash-n-karry':branch.market};
}

function parseItem(name) {
  const normalized = normalize(name);
  // Allow an exact quantity in pounds for goods sold by weight only.
  const weight = /^(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:lb|lbs|libras?)\s+de\s+(.+)$/.exec(normalized);
  const product = byAlias.get(weight ? weight[2] : normalized);
  const quantity = weight ? Number(weight[1].replace(',','.')) : 1;
  if (!product || quantity<=0 || weight && product[1]!=='lb') return null;
  return {product,quantity};
}

async function comparePurchase({items,origin,destination,stop,maxMinutes,extraCost=0}, {day=prDay.format(new Date()),routeTime=shoppingRouteTime} = {}) {
  const start = resolveOrigin(origin);
  const main = branches.find(branch=>branch.id===destination);
  const other = branches.find(branch=>branch.id===stop && branch.market!==main?.market);
  if (!start || !main || !other || !Array.isArray(items) || !items.length || items.length>100
    || !items.every(item=>typeof item==='string' && item.trim() && item.length<=100)
    || !Number.isInteger(maxMinutes) || maxMinutes<0 || maxMinutes>30
    || !Number.isFinite(extraCost) || extraCost<0 || extraCost>30) return null;

  const usedProducts = new Set();
  const rows = items.map(input=>{
    const parsed = parseItem(input);
    if (!parsed) return {input};
    const {product,quantity} = parsed;
    if (usedProducts.has(product)) return {input,reason:'combina cantidades del mismo producto en una sola línea'};
    usedProducts.add(product);
    const getQuote = branch=>{
      const offer = quote(product,branch,day);
      if (!offer) return null;
      // Explicit weights beyond a stated maximum cannot be priced at the special.
      const limit = offer.terms?.match(/Límite (\d+) lb/);
      if (limit && quantity>Number(limit[1])) return null;
      return {...offer,total:Math.round(offer.cents*quantity),subtotal:money(Math.round(offer.cents*quantity))};
    };
    return {input,name:product[0],unit:product[1],quantity,direct:getQuote(main),stop:getQuote(other)};
  });
  const comparable = rows.filter(row=>row.direct && row.stop);
  const directTotal = comparable.reduce((sum,row)=>sum+row.direct.total,0);
  const splitTotal = comparable.reduce((sum,row)=>sum+Math.min(row.direct.total,row.stop.total),0);
  const savings = directTotal-splitTotal;
  const extraSeconds = savings>0 ? await routeTime(start,main.address,other.address) : null;
  const gasCents = Math.round(extraCost*100);
  const netSavings = savings-gasCents;
  const recommendStop = netSavings>0 && extraSeconds!==null && extraSeconds<=maxMinutes*60;
  return {
    main:main.label,other:other.label,rows,comparable:comparable.length,
    directTotal:money(directTotal),splitTotal:money(splitTotal),savings:money(savings),
    hasSavings:savings>0,recommendStop,netSavings:money(netSavings),hasGasCost:gasCents>0,
    exceedsMax:extraSeconds!==null && extraSeconds>maxMinutes*60,extraMinutes:extraSeconds===null?null:Math.ceil(extraSeconds/60),
    directRoute:routeLink(start,main.address),
    splitRoute:savings>0 ? routeLink(start,main.address,other.address) : null,
  };
}


function publishedItemPrices(question,town,day=prDay.format(new Date())) {
  const candidate = question.match(/\b(?:donde|hay|tienen|estan?|consigo|encuentro|busco)\s+(.+?)\s+(?:en especial|de oferta)\b/)?.[1]
    || question.match(/^y (.+?) (?:en especial|de oferta)\b/)?.[1];
  const clean = candidate?.replace(/^(?:(?:esta|estan|hay|las|los|la|el|unas?|unos?)\s+)+/,'');
  const product = byAlias.get(clean);
  if (!product) return [];
  return branches.filter(branch=>branch.id.endsWith('-'+town)).flatMap(branch=>{
    const offer = quote(product,branch,day);
    if (!offer) return [];
    const date = new Intl.DateTimeFormat('es-PR',{dateStyle:'medium',timeZone:'UTC'})
      .format(new Date(offer.end+'T12:00:00Z'));
    const detail = [product[0],offer.price+' por '+product[1],'hasta '+date,offer.terms].filter(Boolean).join(' · ');
    return [{label:'Ver shopper de '+branch.label,href:offer.source,detail}];
  });
}

module.exports = {comparePurchase,publishedItemPrices};
