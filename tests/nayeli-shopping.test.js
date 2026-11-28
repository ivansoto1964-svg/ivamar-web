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

test('adds natural grocery lists from the Bori-Aguza’o chat to the notebook', async () => {
  const {readFileSync} = require('node:fs');
  const {join} = require('node:path');
  const {runInNewContext} = require('node:vm');
  const script = readFileSync(join(__dirname, '../public/js/pb-nayeli.js'), 'utf8');
  const stored = new Map();
  const window = {};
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
  let lookups = 0;
  let updates = 0;
  runInNewContext(script, {
    document: {querySelector: () => widget, createElement: element},
    window, URL, Event, AbortSignal,
    location: new URL('https://www.masboricuaqueunmofongo.com/bori-aguzao'),
    dispatchEvent(event) { if (event.type === 'pb-aguzao-list-updated') updates++; },
    fetch: async () => {
      lookups++;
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
  assert.equal(messages.children.at(-1).children[0], '¡Listo! Añadí 7 artículos a tu libreta.');
  assert.equal(updates, 1);
  assert.equal(lookups, 0);

  await send('Anota arroz');
  assert.equal(window.pbAguzaoList.read().length, 8);
  await send('Necesito comprar papas en especial');
  widget.dataset.nayeli = 'home';
  await send('Necesito comprar pasajes para Arecibo');
  assert.equal(window.pbAguzaoList.read().length, 8);
  assert.equal(lookups, 2);
});
