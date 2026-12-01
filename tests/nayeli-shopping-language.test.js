const fs = require('node:fs');
const vm = require('node:vm');
const {resolve} = require('node:path');
const {test} = require('node:test');
const assert = require('node:assert/strict');
const root = resolve(__dirname,'..');
const {replyToShopping} = require(root+'/src/services/nayeli-shopping');
const day = '2026-11-28';
const filters = {
  C:/ofertas? de Detergentes/i,
  H:/ofertas? de Higiene personal/i,
  L:/ofertas? de Lácteos y huevos/i,
  F:/ofertas? de Congelados/i,
  B:/ofertas? de Cervezas, vinos y licores/i,
  T:/ofertas? de Limpieza y lavandería/i,
  D:/Ver shoppers/i,
  Z:/¿En qué (municipio|pueblo)/i,
  P:/Encontré 1 de 1|Encontré esta oferta/i,
  U:/No encontré|no tengo precios/i,
  R:/Comparar mi compra|compara-mi-compra/i,
  N:/libreta de compra/i,
  M:/Encontré \d+ de \d+/i,
};
const groups = {
  'Categorías y formas de preguntar': [
    ['C','que especiales hay en detergentes'],['C','¿Qué especiales hay en detergentes?'],
    ['C','¿Qué hay en especial de detergentes?'],['C','¿Qué detergentes tienen en especial?'],
    ['C','¿Qué detergentes están en oferta?'],['C','Ofertas de detergentes'],['C','Especiales de detergente de ropa'],
    ['C','¿Hay especiales en detergentes?'],['C','Busca detergentes'],['C','Detergentes'],
    ['C','detergente en oferta'],['C','¿Qué ofertas hay para detergentes?'],['C','¿Qué oferta hay en detergentes?'],
    ['C','¿Tienen detergente en especial?'],['C','¿Hay algún detergente rebajado?'],
    ['C','Enséñame lo que hay de detergentes'],['C','Dame los descuentos en detergente'],['C','¿Hay algo barato pa lavar ropa?'],
    ['C','regálame los especiales de deterjentes'],['C','Detregente en oferta'],['C','detergentes en oferta porfa'],
    ['C','shoppers de detergentes en Caguas'],['H','¿Qué hay en especial de higiene personal?'],
    ['H','ofertas de aseo personal'],['H','¿Qué especiales hay en higiene?'],['H','Especiales en cuidado personal'],
    ['H','Higiene personal'],['H','¿Cuáles son los chavos que me ahorro en higiene personal?'],
    ['L','Qué especiales hay en lácteos en Hatillo'],['L','¿Qué especiales hay en lacteos y huevos en Hatillo?'],
    ['L','¿Tienen lácteos baratos en Arecibo?'],['L','¿Qué hay en especial de nevera en Hatillo?'],
    ['F','ver congelados en Hatillo'],['F','Especiales de congelados en Hatillo'],['F','¿Qué hay de freezer en Hatillo?'],
    ['B','¿Qué especiales hay en cervezas, vinos y licores?'],['B','ofertas de bebidas alcohólicas'],
    ['B','dime qué licores hay en especial'],['B','vinos y cervezas'],['T','muestra ofertas en lavandería'],
    ['T','especiales en limpieza y lavandería'],['C','What detergent deals are there?'],
  ],
  'Artículos y precisión de resultados': [
    ['P','¿Dónde hay salsa de tomate en especial?'],['P','Busco salsa de tomate en especial'],
    ['P','Necesito comprar salsa de tomate en especial'],['P','¿Hay salsa de tomate de oferta?'],
    ['P','¿Dónde consigo pasta de tomate en especial?',null,'strict-unavailable'],
    ['P','¿Cuánto cuesta la salsa de tomate?'],['P','La salsa Casera, ¿la tienen en especial?'],
    ['P','¿Quién tiene salsa de tomate de oferta?'],['P','¿Está en especial la salsa de tomate?'],
    ['P','Busca salsa de tomate con descuento'],['P','salsa de tomate en especial'],
    ['P','En Arecibo, ¿dónde hay papas de cocinar en especial?'],
    ['P','¿Hay papas pa cocinar en especial en Arecibo?'],['P','¿Dónde consigo huevos en especial en Hatillo?'],
    ['P','¿A cómo están los huevos en Hatillo?'],['P','huebos de oferta en Hatillo'],
    ['P','¿Dónde hay un sixpack de cervezas en especial?'],['P','¿Tienen un six pack de cervezas en especial?'],
    ['U','¿Dónde hay un vino cabernet en especial?'],['U','¿Dónde consigo un pollo entero de oferta?'],
    ['U','¿Tienen una cerveza de 24 latas en especial?'],['U','¿Dónde hay margarina en especial?'],
    ['U','¿Qué precio tiene la tocineta?'],['P','¿Dónde venden arroz grano mediano en oferta en Arecibo?'],
    ['P','Dónde hay leche sin lactosa en especial en Hatillo'],
  ],
  'Pueblo, región y continuidad': [
    ['Z','que especiales hay en detergentes',{clear:true}],
    ['C','en puerto rico',{clear:true,previous:'que especiales hay en detergentes'}],
    ['C','PR',{clear:true,previous:'que especiales hay en detergentes'}],
    ['C','Puerto Rico completo',{clear:true,previous:'que especiales hay en detergentes'}],
    ['C','en todo Puerto Rico',{clear:true,previous:'que especiales hay en detergentes'}],
    ['C','en la isla',{clear:true,previous:'que especiales hay en detergentes'}],
    ['C','acá en Puerto Rico',{clear:true,previous:'que especiales hay en detergentes'}],
    ['C','en Caguas PR',{clear:true,previous:'que especiales hay en detergentes'}],
    ['C','Caguas',{clear:true,previous:'detergentes en oferta'}],
    ['C','Caguas. Gracias',{clear:true,previous:'detergentes en oferta'}],
    ['C','cagüas',{clear:true,previous:'detergentes en oferta'}],
    ['C','Cagwas',{clear:true,previous:'detergentes en oferta'}],
    ['U','Lake Wales',{clear:true,previous:'detergentes en oferta'}],
    ['U','Central Florida',{clear:true,previous:'detergentes en oferta'}],
    ['Z','cerca de mí',{clear:true,previous:'detergentes en oferta'}],
    ['C','¿Y de detergentes?',{previous:'¿Qué ofertas hay de higiene personal en Caguas?'}],
    ['C','¿Y en Caguas?',{clear:true,previous:'detergentes en oferta'}],
    ['C','En Bayamón también',{clear:true,previous:'detergentes en oferta'}],
    ['C','¿Qué especiales hay en detergentes en Puerto Rico?',{clear:true,section:false}],
    ['D','¿Dónde veo los shoppers de Caguas?',{clear:true}],
    ['D','Shoppers de Lake Wales',{clear:true}],
    ['D','Shoppers en Florida Puerto Rico',{clear:true}],
    ['D','Shoppers en Puerto Rico',{clear:true}],
    ['D','shoppers hatillo',{clear:true}],
    ['Z','donde veo los shoppers',{clear:true}],
    ['-','Qué puedo hacer en Hatillo',{clear:true}],
    ['-','Dame hoteles en Arecibo',{clear:true}],
  ],
  'Libreta y comparación': [
    ['N','Me puedes ayudar con la lista'],['N','¿Cómo abro la libreta de compra?'],
    ['R','Compara mi compra'],['R','¿Vale la pena otra parada para mi compra?'],
    ['R','¿Me conviene parar en otro supermercado?'],['R','¿Dónde me sale más barata la compra?'],
    ['R','¿Cuánto me ahorro si paro en otra tienda?'],['R','Compara mis compras en Econo y Kash N Karry'],
    ['M','Arecibo',{clear:true,items:['papas de cocinar','salsa de tomate','lechuga','un pollo','huevos','un sixpack de cervezas','un vino cabernet']}],
    ['M','en puerto rico',{clear:true,items:['huevos','pan']}],
    ['M','busca especiales para mi lista',{items:['detergente de ropa','salsa de tomate']}],
    ['M','busca precios para mi lista',{items:['papas de cocinar','salsa de tomate']}],
    ['U','Lake Wales',{clear:true,items:['huevos','pan']}],
  ],
};
function check(code,answer,mode) {
  if (code==='-') return answer===null;
  if (mode==='strict-unavailable') return Boolean(answer && filters.U.test(answer.reply) && !answer.links?.some(x=>x.shoppingItem));
  return Boolean(answer && filters[code].test([answer.reply,...(answer.links||[]).map(link=>link.label+' '+link.href)].join(' ')));
}
for (const [group,cases] of Object.entries(groups)){
  test(group,()=>{
    for (const [code,message,data,mode] of cases) {
      const options = data||{};
      const history = options.previous ? [{role:'user',content:options.previous}] : [];
      const area = options.clear ? undefined : {slug:'caguas',region:'pr'};
      const answer = replyToShopping(message,history,{
        onShoppingPage:options.section??true,day,shoppingArea:area,shoppingItems:options.items,
      });
      assert.ok(check(code,answer,mode),message+' → '+(answer?.reply || '(sin respuesta de compras)'));
    }
  });
}
const precision = [
  ['¿Dónde hay un sixpack de cervezas en especial?','caguas','Solo paquetes de 6 cuando se promete coincidencia',a=>a?.links?.some(x=>x.shoppingItem) && a.links.filter(x=>x.shoppingItem).every(x=>x.detail.includes('sixpack'))],
  ['¿Dónde hay cerveza de 12 latas en especial?','caguas','Solo paquetes de 12',a=>a?.links?.some(x=>x.shoppingItem) && a.links.filter(x=>x.shoppingItem).every(x=>x.detail.includes('12 latas'))],
  ['¿Dónde hay cerveza de 24 latas en especial?','caguas','No reportar paquetes de 6 o de 12 como coincidencia de 24',a=>a?.reply?.includes('No encontré') && !a.links?.some(x=>x.shoppingItem)],
  ['¿Dónde hay vino cabernet en especial?','caguas','Vinos variados quedan por confirmar',a=>a?.links?.some(x=>x.detail?.startsWith('Cabernet por confirmar')) && !a.links.some(x=>x.shoppingItem)],
  ['¿Dónde hay un pollo entero en especial?','caguas','Excluir muslos como coincidencia de pollo entero',a=>a?.reply?.includes('No encontré') && !a.links?.some(x=>x.shoppingItem)],
  ['¿Dónde hay mantequilla en especial?','caguas','Margarina no sustituye la mantequilla',a=>a?.reply?.includes('No encontré') && !a.links?.some(x=>x.shoppingItem)],
  ['¿Dónde hay leche sin lactosa en especial?','hatillo','Coincidencias limitadas a sin lactosa',a=>a?.links?.some(x=>x.shoppingItem) && a.links.filter(x=>x.shoppingItem).every(x=>x.detail.includes('sin lactosa'))],
  ['¿Qué hay en especial de detergente de 158.6 oz?','caguas','Mostrar la presentación de 158.6 oz',a=>a?.links?.filter(x=>x.detail).length===1 && a.links.some(x=>x.detail?.includes('158.6 oz'))],
  ['¿Qué especiales hay del detergente Arm & Hammer?','caguas','Ofertas de la marca indicada',a=>a?.links?.some(x=>x.detail?.includes('Arm & Hammer'))],
  ['¿Qué especiales hay del detergente Tide?','caguas','Indicar ausencia de Tide entre los precios cargados',a=>a?.reply?.includes('No encontré') && !a.links?.some(x=>x.shoppingItem)],
  ['¿Qué hay en detergentes en especial?','caguas','Circular vencido excluido el 3 de diciembre',a=>a?.reply?.includes('No encontré') && !a.links?.some(x=>x.shoppingItem),'2026-12-03'],
];
test('Exactitud de presentaciones y vigencia',()=>{
  for (const [message,slug,expected,valid,searchDay] of precision) {
    const answer=replyToShopping(message,[],{onShoppingPage:true,day:searchDay||day,shoppingArea:{slug,region:'pr'}});
    assert.ok(valid(answer),message+' · '+expected+' → '+(answer?.reply || '(sin respuesta de compras)'));
  }
});
function element() {
  return {textContent:'',children:[],handlers:{},append(...x){this.children.push(...x)},addEventListener(t,f){this.handlers[t]=f}};
}
async function browserTest(messagesToSend) {
  const window = {pbNayeliShoppingLanguage:require(root+'/public/js/pb-nayeli-shopping-language'),localStorage:{getItem(){return null},setItem(){}}};
  const stored = new Map();
  vm.runInNewContext(fs.readFileSync(root+'/public/js/pb-aguzao-list.js','utf8'),{window,localStorage:{getItem:k=>stored.get(k)||null,setItem:(k,v)=>stored.set(k,v)}});
  const input=element(),messages=element(),form=element(),dialog=element();
  form.querySelector=s=>s==='textarea'?input:element();
  dialog.querySelectorAll=()=>[];
  dialog.querySelector=s=>({form,'.pb-nayeli-messages':messages}[s]||element());
  const widget={dataset:{nayeli:'aguzao'},querySelector:s=>s==='dialog'?dialog:element()};
  const requests=[];
  vm.runInNewContext(fs.readFileSync(root+'/public/js/pb-nayeli.js','utf8'),{
    window,document:{querySelector:()=>widget,getElementById:()=>({options:[{value:'arecibo',text:'Arecibo'},{value:'caguas',text:'Caguas'},{value:'hatillo',text:'Hatillo'}]}),createElement:element},URL,Event,AbortSignal,
    location:new URL('https://www.masboricuaqueunmofongo.com/bori-aguzao'),dispatchEvent(){},addEventListener(){},
    fetch:async (_url,request)=>{
      const q=JSON.parse(request.body);requests.push(q);
      const answer=replyToShopping(q.message,q.history,{onShoppingPage:true,day,shoppingArea:q.shoppingArea,shoppingItems:q.shoppingItems,previousShoppingItems:q.previousShoppingItems});
      return {ok:true,json:async()=>({ok:true,...(answer||{reply:'[Consulta enviada al módulo general]'})})};
    },
  });
  for (const text of messagesToSend){input.value=text;await form.handlers.submit({preventDefault(){}})}
  const names=Array.from(window.pbAguzaoList.read(),item=>item.name);
  const allReplies=messages.children.filter(x=>x.className?.endsWith('assistant')).map(x=>x.textContent || x.children.filter(z=>typeof z==='string').join(''));
  return {names,requests,allReplies};
}
const browserCases = [
  [['Anota papas, arroz y pollo'],['papas','arroz','pollo']],
  [['Anótame papas, arroz y pollo'],['papas','arroz','pollo']],
  [['Nayeli, por favor anota pan y leche'],['pan','leche']],
  [['Necesito comprar papas, arroz y pollo'],['papas','arroz','pollo']],
  [['Quiero comprar arroz; aceite; leche'],['arroz','aceite','leche']],
  [['Voy a comprar pan\nleche\nhuevos'],['pan','leche','huevos']],
  [['Tengo que comprar pan y queso'],['pan','queso']],
  [['Añade pan a mi libreta'],['pan']],
  [['Ponme huevos en la lista'],['huevos']],
  [['Me faltan pan, huevos y mantequilla'],['pan','huevos','mantequilla']],
  [['Necesito papas, arroz y pollo'],['papas','arroz','pollo']],
  [['Voy pal súper, apunta pan y café'],['pan','café']],
  [['Agrégame pan, leche, huevos'],['pan','leche','huevos']],
  [['Hazme una lista con pan y huevos'],['pan','huevos']],
  [['papas, arroz y pollo'],['papas','arroz','pollo']],
  [['Quiero un pollo entero'],['un pollo entero']],
  [['Compra: pan, leche y huevos'],['pan','leche','huevos']],
  [['Lista de compra: arroz, salsa de tomate'],['arroz','salsa de tomate']],
  [['Anota - Huevos\n- Leche\n- Pan'],['Huevos','Leche','Pan']],
  [['Anota 1,5 lb de pollo, huevos'],['1,5 lb de pollo','huevos']],
  [['Anota 1.5 lb de pollo, huevos'],['1.5 lb de pollo','huevos']],
  [['Necesito comprar papas y huevos en Arecibo'],['papas','huevos'],/Encontré/],
  [['Anota papas, huevos. Estoy en Arecibo'],['papas','huevos'],/Encontré/],
  [['Anota papas y huevos','Arecibo'],['papas','huevos'],/Encontré 2 de 2/],
  [['Anota papas y huevos','en puerto rico'],['papas','huevos'],/Encontré 2 de 2/],
  [['Anota salsa de tomate','Caguas','Busca especiales para mi lista'],['salsa de tomate'],/Encontré 1 de 1/],
  [['Anota leche y huevos','Arecibo','Anota arroz'],['leche','huevos','arroz'],/Encontré 1 de 1/],
  [['Anota pan','¿En Arecibo?'],['pan'],/Encontré 1 de 1/],
  [['Anota arroz','cerca de mí'],['arroz'],/¿En qué (municipio|pueblo)/],
  [['Anota arroz','Gracias','Arecibo'],['arroz'],/Encontré 1 de 1/],
  [['Anota layout, presupuesto y dinero','Tengo una idea'],['layout','presupuesto','dinero']],
  [['Anota mi contraseña'],[]],
  [['Anota leche','¿Qué ofertas hay de higiene personal en Caguas?'],['leche'],/ofertas? de Higiene personal/],
  [['Busca especiales para mi lista'],[],/no tiene artículos pendientes/],
  [['Anota jamon de sandwich, pan, mantequilla, huevos, tocineta','Arecibo','Busca especiales para mi lista',
    'donde esta mas barato para hacer una compra'],['jamon de sandwich','pan','mantequilla','huevos','tocineta'],
    /2 de los 5 artículos de tu lista en Arecibo.*compra completa/],
];
test('Chat y guardado de la libreta',async ()=>{
  for (const [entries,items,reply] of browserCases) {
    const data=await browserTest(entries);
    const title=entries.join(' → ');
    assert.deepEqual(data.names,items,title);
    if (reply) assert.match(data.allReplies.at(-1)||'',reply,title);
  }
});


test('keeps the five requested groceries across supermarket follow-ups and explains duplicates',async()=>{
  const {names,requests,allReplies} = await browserTest([
    'Anota tocineta y platanos en Hatillo',
    'necesito comprar huevos, tocineta, platanos, carne de cerdo y pollo',
    'selectos no tiene especiales',
    '¿Y en Econo?',
  ]);
  assert.deepEqual(names,['tocineta','platanos','huevos','carne de cerdo','pollo']);
  assert.ok(allReplies.some(line=>/Añadí 3 artículos.*2 ya estaban.*buscar especiales para los 5/.test(line)));
  assert.ok(allReplies.some(line=>/3 de 5 artículos/.test(line)));
  assert.ok(allReplies.some(line=>/Selectos tiene un shopper vigente.*confirmar cuáles de los 5 artículos de tu compra en Hatillo/.test(line)));
  assert.deepEqual(requests.at(-1).previousShoppingItems,['huevos','tocineta','platanos','carne de cerdo','pollo']);
  assert.ok(allReplies.some(line=>/3 de 5 artículos.*precios cargados: Econo\./.test(line)));
});
