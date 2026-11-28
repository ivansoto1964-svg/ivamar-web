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
  assert.match(replyToShopping(question).reply,/¿En qué pueblo/);
  const history = [{role:'user',content:question},{role:'assistant',content:'¿Dónde quieres buscar?'}];
  const answer = replyToShopping('estoy en Hatillo puertorico',history,{day:'2026-12-03'});
  assert.equal(answer.links[0].href,'/bori-aguzao?pueblo=hatillo#shoppers');
  assert.match(answer.reply,/precio vigente confirmado/);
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
