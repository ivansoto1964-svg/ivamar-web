const {test} = require('node:test');
const assert = require('node:assert/strict');
const {replyToShopping} = require('../src/services/nayeli-shopping');

test('recognizes the notebook on the shopping page without changing unrelated list questions',()=>{
  assert.equal(replyToShopping('me puedes ayudar con la lista'),null);
  const answer = replyToShopping('me puedes ayudar con la lista',[],{onShoppingPage:true});
  assert.equal(answer.links[0].href,'/bori-aguzao#mi-libreta');
  assert.match(answer.reply,/Anota papas, arroz y leche/);
  assert.equal(replyToShopping('lista de hoteles',[],{onShoppingPage:true}),null);
});

test('resolves a town follow-up and sends the filtered directory with no sample prices',()=>{
  const question = 'donde esta las papas para cocinar en especial';
  assert.match(replyToShopping(question).reply,/¿En qué municipio/);
  const history = [{role:'user',content:question},{role:'assistant',content:'¿Dónde quieres buscar?'}];
  const answer = replyToShopping('estoy en Hatillo puertorico',history,{day:'2026-12-03'});
  assert.equal(answer.links[0].href,'/bori-aguzao?pueblo=hatillo#shoppers');
  assert.match(answer.reply,/No encontré este artículo en especial/);
  assert.doesNotMatch(answer.reply,/\$/);
  const active = replyToShopping('estoy en Hatillo puertorico',history,{day:'2026-11-28'});
  assert.match(active.links[0].detail,/\$3\.00 por bolsa de 5 lb/);
  assert.equal(replyToShopping('¿Qué hago en Hatillo?',history),null);
});

test('resolves Florida cities, remembers the area and handles Florida, PR',()=>{
  const answer = replyToShopping('¿Dónde hay papas en especial?',[{role:'user',content:'Estoy en Lake Wales'}]);
  assert.equal(answer.links[0].href,'/bori-aguzao/florida-central?zona=lake-wales#shoppers');
  assert.equal(replyToShopping('¿Dónde veo los shoppers en Florida Puerto Rico?').links[0].href,'/bori-aguzao?pueblo=florida#shoppers');
  assert.equal(replyToShopping('Shoppers en Florida').links,undefined);
});

test('adds natural grocery lists from the Bori-Aguza’o chat to the notebook', async () => {
  const {readFileSync} = require('node:fs');
  const {join} = require('node:path');
  const {runInNewContext} = require('node:vm');
  const script = readFileSync(join(__dirname, '../public/js/pb-nayeli.js'), 'utf8');
  const stored = new Map();
  const window = {pbNayeliShoppingLanguage:require('../public/js/pb-nayeli-shopping-language')};
  runInNewContext(readFileSync(join(__dirname, '../public/js/pb-aguzao-list.js'), 'utf8'), {
    window,
    localStorage: {
      getItem: key => stored.get(key) ?? null,
      setItem: (key, value) => stored.set(key, value),
    },
  });

  function element() {
    return {
      textContent: '',
      children: [],
      handlers: {},
      append(...children) { this.children.push(...children); },
      addEventListener(name, callback) { this.handlers[name] = callback; },
    };
  }

  const input = element();
  const messages = element();
  const form = element();
  form.querySelector = selector => selector === 'textarea' ? input : element();
  const dialog = element();
  dialog.querySelectorAll = () => [];
  dialog.querySelector = selector => ({form, '.pb-nayeli-messages': messages}[selector] || element());
  const widget = {
    dataset: {nayeli: 'aguzao'},
    querySelector: selector => selector === 'dialog' ? dialog : element(),
  };
  const lookups = [];
  let updates = 0;
  runInNewContext(script, {
    document: {querySelector: () => widget, getElementById:()=>null, createElement: element},
    window, URL, Event, AbortSignal,
    location: new URL('https://www.masboricuaqueunmofongo.com/bori-aguzao'),
    addEventListener(){},
    dispatchEvent(event) { if (event.type === 'pb-aguzao-list-updated') updates++; },
    fetch: async (_url,request) => {
      lookups.push(JSON.parse(request.body));
      return {ok: true, json: async () => ({ok: true, reply: 'Busca los shoppers de tu zona.'})};
    },
  });

  async function send(message) {
    input.value = message;
    await form.handlers.submit({preventDefault() {}});
  }
  const groceries = 'papas de cocinar, salsa de tomate, lechuga, un pollo, huevos, un sixpack de cervezas, un vino cabernet';
  await send('necesito comprar  ' + groceries);
  assert.equal(JSON.stringify(window.pbAguzaoList.read().map(item => item.name)), JSON.stringify(groceries.split(', ')));
  assert.equal(messages.children.at(-2).children[0], '¡Listo! Añadí 7 artículos a tu libreta.');
  assert.match(messages.children.at(-1).textContent, /¿En qué municipio/);
  assert.equal(updates, 1);
  assert.equal(lookups.length, 0);
  await send('Arecibo');
  assert.deepEqual(lookups[0].shoppingItems,groceries.split(', '));
  assert.equal(lookups[0].message,'Arecibo');

  await send('Anota arroz');
  assert.equal(window.pbAguzaoList.read().length, 8);
  await send('Necesito comprar papas en especial');
  widget.dataset.nayeli = 'home';
  await send('Necesito comprar pasajes para Arecibo');
  assert.equal(window.pbAguzaoList.read().length, 8);
  assert.equal(lookups.length, 3);
});

test('matches a saved grocery list by family, dates and presentation',()=>{
  const options = {
    onShoppingPage:true,day:'2026-11-28',
    shoppingItems:['papas de cocinar','salsa de tomate','lechuga','un pollo','huevos','un sixpack de cervezas','un vino cabernet'],
  };
  assert.equal(replyToShopping('Necesito comprar',[],options).needsShoppingArea,true);
  const arecibo = replyToShopping('Arecibo',[],options);
  assert.match(arecibo.reply,/3 de 7/);
  assert.match(arecibo.reply,/No encontré estos artículos en especial: lechuga, un pollo, un sixpack de cervezas, un vino cabernet/);
  assert.match(arecibo.reply,/Econo, Hatillo Kash N’ Karry, Pueblo/);
  assert.ok(arecibo.links.some(link=>link.shoppingGroup==='papas de cocinar' && link.detail.includes('$2.50')));
  assert.ok(arecibo.links.some(link=>link.shoppingGroup==='huevos' && link.detail.includes('$1.25')));
  assert.ok(arecibo.links.some(link=>link.shoppingGroup==='salsa de tomate' && link.detail.includes('Confirma que aplique')
    && link.label.includes('circular general')));
  assert.ok(!arecibo.links.some(link=>link.shoppingGroup==='un pollo'));

  const caguas = replyToShopping('Caguas',[],options);
  assert.match(caguas.reply,/2 de 7/);
  assert.ok(caguas.links.some(link=>link.shoppingGroup==='un sixpack de cervezas' && link.detail.includes('Medalla Light')));
  assert.ok(!caguas.links.some(link=>link.detail?.includes('Silver Key')));
  assert.ok(caguas.links.filter(link=>link.shoppingGroup==='un vino cabernet').length>0);
  assert.ok(caguas.links.filter(link=>link.shoppingGroup==='un vino cabernet')
    .every(link=>link.detail.startsWith('Cabernet por confirmar') && !link.shoppingItem));

  const expired = replyToShopping('Arecibo',[],{...options,day:'2026-12-03'});
  assert.match(expired.reply,/0 de 7/);
  assert.match(expired.reply,/No encontré estos artículos en especial/);
  assert.equal(expired.links.length,1);
  const florida = replyToShopping('Lake Wales',[],options);
  assert.equal(florida.links[0].href,'/bori-aguzao/florida-central?zona=lake-wales#shoppers');
  assert.match(florida.reply,/No encontré esos artículos en especial/);
  assert.match(florida.reply,/no tengo precios por producto cargados/);
});

test('filters a category in indexed shopper rows and remembers the selected area',()=>{
  const opts = {onShoppingPage:true,day:'2026-11-28',shoppingArea:{slug:'caguas',region:'pr'}};
  const hygiene = replyToShopping('¿Qué hay en especial de higiene personal?',[],opts);
  assert.match(hygiene.reply,/4 ofertas de Higiene personal/);
  assert.ok(hygiene.links.some(link=>link.shoppingGroup==='Cuidado bucal' && link.detail.includes('$5.49')));
  assert.ok(!hygiene.links.some(link=>link.detail?.includes('Arm & Hammer')));
  const cleaning = replyToShopping('¿Qué hay en especial de detergentes?',[],opts);
  assert.match(cleaning.reply,/2 ofertas de Detergentes/);
  assert.ok(cleaning.links.some(link=>link.detail?.includes('158.6 oz')));
  const single = replyToShopping('¿Dónde hay salsa de tomate en especial?',[],opts);
  assert.match(single.reply,/1 de 1/);
  assert.deepEqual(single.shoppingArea,opts.shoppingArea);
  const frozen = replyToShopping('¿Qué hay en especial de congelados en Hatillo?',[],opts);
  assert.ok(frozen.links.some(link=>link.detail?.includes('Pechuga de pollo congelada')));
});

test('understands the wording about detergent specials and a Puerto Rico-wide reply',()=>{
  const question = 'que especiales hay en detergentes';
  for (const onShoppingPage of [true,false]) {
    const options = {onShoppingPage,day:'2026-11-28'};
    const first = replyToShopping(question,[],options);
    assert.equal(first.needsShoppingArea,true);
    assert.match(first.reply,/También puedes decir «Puerto Rico»/);
    const history = [{role:'user',content:question},{role:'assistant',content:first.reply}];
    const followup = replyToShopping('en puerto rico',history,options);
    assert.match(followup.reply,/Encontré 7 ofertas de Detergentes/);
    assert.ok(followup.links.some(link=>link.detail?.includes('$9.99')));
    assert.ok(followup.links.some(link=>link.detail?.includes('$12.99')));
    assert.equal(followup.links.at(-1).href,'/bori-aguzao#shoppers');
    assert.deepEqual(followup.shoppingArea,{slug:'todo-pr',region:'pr'});
    assert.equal(replyToShopping('que especiales hay en detergentes en Puerto Rico',[],options).reply,followup.reply);
    const expired = replyToShopping('en puerto rico',history,{...options,day:'2026-12-03'});
    assert.match(expired.reply,/No encontré ofertas verificadas/);
    assert.equal(expired.links.length,1);
  }
});

test('uses basket coverage when asked where the entire purchase is cheaper',()=>{
  const options = {
    onShoppingPage:true,day:'2026-11-28',
    shoppingArea:{slug:'arecibo',region:'pr'},
    shoppingItems:['huevos','pan','jamon de sandwich','mantequilla','tocineta'],
  };
  const answer = replyToShopping('donde esta mas barato para hacer una compra',[
    {role:'user',content:'Busca especiales para mi lista'},
  ],options);
  assert.match(answer.reply,/2 de los 5 artículos de tu lista en Arecibo/);
  assert.match(answer.reply,/todavía no puedo decirte en qué supermercado sale más barata la compra completa/);
  assert.doesNotMatch(answer.reply,/No encontré este artículo/);
  assert.equal(answer.links[0].href,'/bori-aguzao#compara-mi-compra');

  const grocery = replyToShopping('¿Dónde hay salsa de tomate más barata?',[],{
    ...options,shoppingItems:[],shoppingArea:{slug:'caguas',region:'pr'},
  });
  assert.match(grocery.reply,/1 de 1/);
  assert.ok(grocery.links.some(link=>link.detail?.includes('Salsa de tomate')));
});

test('scopes category searches to a named retailer instead of treating its name as a product or town',()=>{
  const opts = {onShoppingPage:true,day:'2026-11-28',shoppingArea:{slug:'caguas',region:'pr'}};
  const query = 'que especiales en carnes tiene hatillo kash and karry';
  const answer = replyToShopping(query,[],opts);
  assert.match(answer.reply,/3 ofertas de Carnes/);
  assert.equal(answer.links.length,3);
  assert.ok(answer.links.every(link=>link.label.includes('Hatillo Kash N’ Karry · circular general')));
  assert.ok(answer.links.some(link=>link.detail.includes('Chuck steak') && link.detail.includes('$3.89')));
  assert.ok(answer.links.some(link=>link.detail.includes('Pernil') && link.detail.includes('$0.98')));
  assert.ok(answer.links.some(link=>link.detail.includes('Mollejas') && link.detail.includes('$0.88')));
  assert.equal(answer.shoppingArea,undefined);

  for (const wording of ['¿Qué carnes en especial tiene Hatillo Cash & Carry?',
    '¿Qué especiales de carnes tiene el supermercado Hatillo Kash N Karry?','Carnes en oferta en K&K']) {
    assert.equal(replyToShopping(wording,[],opts).links.filter(link=>link.detail).length,3,wording);
  }
  const context = [{role:'user',content:query}];
  const followup = replyToShopping('¿Y de cerdo?',context,opts);
  assert.equal(followup.links.length,1);
  assert.match(followup.links[0].detail,/Pernil/);
  const branch = replyToShopping('¿Y en Arecibo?',context,opts);
  assert.ok(branch.links.every(link=>link.label.includes('Hatillo Kash N’ Karry · Arecibo')));
  const outside = replyToShopping('¿Qué especiales en carnes tiene Hatillo Kash N Karry en Caguas?',[],opts);
  assert.match(outside.reply,/todavía no tengo una sucursal.*Caguas/);
  assert.ok(!outside.links.some(link=>link.detail));

  const amigo = replyToShopping('¿Qué especiales de detergentes tiene Amigo?',[],opts);
  assert.match(amigo.reply,/2 ofertas de Detergentes/);
  assert.ok(amigo.links.every(link=>link.label.includes('Amigo')));
  const expired = replyToShopping(query,[],{...opts,day:'2026-12-03'});
  assert.ok(!expired.links.some(link=>link.detail));
  assert.match(expired.reply,/no tengo precios vigentes cargados para Hatillo Kash/);
});

test('uses the weekly shopper prices only during the advertised dates and in covered towns',()=>{
  const options = {onShoppingPage:true,day:'2026-12-02',shoppingArea:{slug:'mayaguez',region:'pr'},
    shoppingItems:['mantequilla','tocineta','lechuga']};
  const query = 'Busca especiales para mi lista';
  const results = replyToShopping(query,[],options);
  assert.match(results.reply,/2 de 3 artículos/);
  assert.match(results.reply,/No encontré este artículo en especial: lechuga/);
  const butter = results.links.find(link=>link.shoppingGroup==='mantequilla');
  assert.match(butter.detail,/Brookfield · \$4\.99 por paquete de 16 oz · hasta 2 de diciembre/);
  assert.match(butter.label,/Mr\. Special · circular general/);
  assert.match(butter.href,/shopper-mr-special-2026-11-19\.pdf$/);
  for (const day of ['2026-11-18','2026-12-03']) {
    assert.doesNotMatch(replyToShopping(query,[],{...options,day}).reply,/2 de 3/);
  }
  const elsewhere = replyToShopping(query,[],{...options,shoppingArea:{slug:'arecibo',region:'pr'}});
  assert.ok(!elsewhere.links.some(link=>link.label.includes('Mr. Special')));
  const kash = replyToShopping('¿Tiene salsa de tomate Hatillo Kash N Karry en especial?',[],{
    ...options,shoppingArea:{slug:'hatillo',region:'pr'},
  });
  assert.ok(kash.links.some(link=>link.detail?.includes('Criada · $0.38') && link.href.endsWith('id=7048')));
  const detergents = replyToShopping('¿Qué especiales de detergentes tiene Mr. Special?',[],options);
  assert.match(detergents.reply,/5 ofertas de Detergentes/);
  const notebook = replyToShopping('Busca especiales para mi lista en Mr. Special',[],options);
  assert.match(notebook.reply,/2 de 3 artículos/);
});


test('uses the dated Selectos circular without implying that its prices were checked',()=>{
  const history = [{role:'user',content:'necesito comprar huevos, tocineta, platanos, carne de cerdo y pollo'}];
  const options = {onShoppingPage:true,day:'2026-11-28',shoppingArea:{slug:'hatillo',region:'pr'}};
  for (const wording of ['selectos no tiene especiales','¿Y en Selectos?','¿Qué especiales tiene Selectos?']) {
    const answer = replyToShopping(wording,history,options);
    assert.match(answer.reply,/Selectos tiene un shopper vigente hasta el 2 de diciembre/);
    assert.match(answer.reply,/confirmar cuáles de los 5 artículos de tu compra en Hatillo/);
    assert.equal(answer.links[0].href,'https://selectospr.com/3d-flip-book/shopper-2026-11-26/');
  }
  const expired = replyToShopping('selectos no tiene especiales',history,{...options,day:'2026-12-03'});
  assert.doesNotMatch(expired.reply,/tiene un shopper vigente|no tiene especiales/);
  assert.equal(expired.links[0].href,'https://selectospr.com/shopper/');
  const noHistory = replyToShopping('selectos no tiene especiales',[],options);
  assert.match(noHistory.reply,/Todavía no tengo sus precios por producto cargados/);
  const differentTopic = [{role:'user',content:'¿Qué especiales de detergente tiene Amigo?'}];
  const differentShop = replyToShopping('¿Y en Mr. Special en Mayagüez?',differentTopic,{...options,
    previousShoppingItems:['huevos','tocineta']});
  assert.match(differentShop.reply,/5 ofertas de Detergentes/);
});


test('the notebook receives verified offer data and retains a single pending row when saving',()=>{
  const {searchPublishedShoppers} = require('../src/services/nayeli-shopper-search');
  const {links} = searchPublishedShoppers({items:['papas'],town:'hatillo',day:'2026-12-01'});
  const offer = links.find(link=>link.shoppingOffer?.price===300).shoppingOffer;
  assert.equal(offer.store,'Econo · Hatillo');
  assert.equal(offer.unit,'bolsa de 5 lb');
  assert.equal(offer.unitPrice,'$0.60 por libra');
  assert.equal(offer.end,'2026-12-02');
  assert.match(offer.href,/pr-shoppers/);
  const window = {};
  const storage = new Map();
  const {readFileSync} = require('node:fs');
  const {runInNewContext} = require('node:vm');
  runInNewContext(readFileSync(require.resolve('../public/js/pb-aguzao-list.js'),'utf8'),{
    window,localStorage:{getItem:key=>storage.get(key),setItem:(key,value)=>storage.set(key,value)},
    Event,dispatchEvent(){},
  });
  const list = window.pbAguzaoList;
  list.add(['Papas','Arroz']);
  assert.equal(list.saveOffer(offer,'papas'),true);
  assert.equal(list.read().length,2);
  assert.equal(list.read()[0].offer.store,offer.store);
  assert.equal(list.read()[0].name,'Papas');
  assert.match(list.offerText({...offer,end:'2020-01-01'}),/Oferta vencida/);
  assert.doesNotMatch(list.offerText({...offer,end:'2020-01-01'}),/\$3\.00/);
});

test('web search understands category queries and keeps branch-specific addresses separate',()=>{
  const {searchOfferQuery} = require('../src/services/nayeli-shopper-search');
  const all = searchOfferQuery('Busco detergentes en especial','','2026-12-01');
  assert.ok(all.links.length>4);
  assert.ok(all.links.every(link=>link.shoppingOffer.general && !link.shoppingOffer.address));
  const hatillo = searchOfferQuery('Busco papas en especial','hatillo','2026-12-01');
  assert.match(hatillo.links[0].shoppingOffer.address,/Hatillo/);
  const page = require('../src/views/planetaboricua/bori-aguzao');
  assert.match(page('','pr','papas','00659'),/Buscando en Hatillo/);
  assert.match(page('','pr','papas','99999'),/Todavía no tenemos ese ZIP/);
  const ponce = page('ponce','pr','artículo sin coincidencias 89734');
  assert.match(ponce,/id="zona"[\s\S]*<option value="ponce" selected>Ponce<\/option>[\s\S]*id="ofertas"/);
  assert.equal((ponce.match(/type="hidden" name="pueblo" value="ponce"/g)||[]).length,2);
  assert.match(ponce,/data-offer-result="(?:empty|no_coverage)"[\s\S]*Shoppers oficiales en Ponce/);
  assert.doesNotMatch(ponce,/id="compara-mi-compra"/);
  const florida = page('kissimmee','fl');
  assert.match(florida,/data-region="fl" data-zone="kissimmee"[\s\S]*Shoppers en Kissimmee/);
  assert.match(florida,/Shopper de Kissimmee · Fortune Rd/);
  assert.doesNotMatch(florida,/id="ofertas"|Shopper de Winter Garden · S Dillard St/);
});

test('Bori-Aguza’o muestra las cuatro listas de Amazon y el escaparate junto a las herramientas locales', () => {
  const page = require('../src/views/planetaboricua/bori-aguzao');
  const campaigns = require('../data/pb-ads/boriaguzao.json');
  for (const region of ['pr','fl']) {
    const html = page('',region);
    assert.match(html,/<a href="#amazon">Selecciones en Amazon<\/a>/);
    const section = html.match(/<section id="amazon"[\s\S]+?<\/section>/)?.[0];
    assert.ok(section);
    assert.match(section,/Como afiliados de Amazon, generamos ingresos por compras elegibles/);
    assert.equal((section.match(/class="ba-amazon-card"/g) || []).length,4);
    for (const campaign of campaigns) {
      assert.ok(section.includes(campaign.destinationUrl.replace(/&/g,'&amp;')),campaign.id);
      if (!campaign.id.endsWith('-general')) assert.ok(section.includes(campaign.image),campaign.id);
    }
    assert.equal((section.match(/rel="sponsored noopener noreferrer"/g) || []).length,5);
    assert.match(html,/id="shoppers"/);
  }
  assert.doesNotMatch(page('hatillo','pr','','','econo'),/id="amazon"/);
});
