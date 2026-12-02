const {test} = require('node:test');
const assert = require('node:assert/strict');
const {comparePurchase} = require('../src/services/pb-aguzao-compare');
const {shoppingRouteTime} = require('../src/services/nayeli-route');

const input = {
  items:['aceite','2 lb de pernil','papas','leche'],
  origin:'hatillo',destination:'kash-arecibo',stop:'econo-hatillo',maxMinutes:7,
};
const active = {day:'2026-11-28',routeTime:async()=>410};

test('compares a common subtotal and keeps single-store and unknown items separate',async ()=>{
  const result = await comparePurchase(input,active);
  assert.equal(result.comparable,2);
  assert.equal(result.directTotal,'$9.94');
  assert.equal(result.splitTotal,'$7.54');
  assert.equal(result.extraMinutes,7);
  assert.equal(result.recommendStop,true);
  assert.match(new URL(result.splitRoute).searchParams.get('waypoints'),/Hatillo/);
  assert.equal(result.rows[2].stop.price,'$3.00');
  assert.equal(result.rows[3].stop,undefined);
});

test('checks the exact detour, fuel cost and circular end date',async ()=>{
  assert.equal((await comparePurchase({...input,maxMinutes:6},active)).recommendStop,false);
  assert.equal((await comparePurchase({...input,extraCost:2.5},active)).recommendStop,false);
  assert.equal((await comparePurchase(input,{...active,routeTime:async()=>null})).recommendStop,false);
  const expired = await comparePurchase(input,{...active,day:'2026-12-03'});
  assert.equal(expired.comparable,0);
  assert.equal(expired.rows[2].stop,null);
  assert.equal(expired.splitRoute,null);
});

test('compares the same product name the offer search adds to the notebook',async ()=>{
  const result = await comparePurchase({...input,items:['Papas amarillas o rojas','Aceite vegetal']},active);
  assert.equal(result.rows[0].stop.price,'$3.00');
  assert.equal(result.comparable,1);
});

test('passes the real origin to Google Maps and keeps the pilot store coverage',async ()=>{
  const bodies = [];
  const fetcher = async (_url, options)=>{
    const body = JSON.parse(options.body);
    bodies.push(body);
    return {ok:true,json:async()=>({routes:[{duration:body.intermediates?'780s':'600s'}]})};
  };
  const routeTime = (origin,destination,stop)=>shoppingRouteTime(origin,destination,stop,{
    env:{NAYELI_GOOGLE_MAPS_KEY:'fixture'},fetcher,
  });
  const location = {latitude:18.486251,longitude:-66.824931};
  const result = await comparePurchase({...input,origin:location},{...active,routeTime});
  assert.equal(result.extraMinutes,3);
  assert.equal(new URL(result.directRoute).searchParams.get('origin'),'18.4863,-66.8249');
  assert.equal(bodies.length,2);
  assert.deepEqual(bodies[0].origin,{location:{latLng:{latitude:18.4863,longitude:-66.8249}}});
  assert.ok(bodies[1].intermediates);
  const manual = await comparePurchase({...input,origin:{address:'PR-2, Hatillo'}},{...active,routeTime});
  assert.equal(new URL(manual.directRoute).searchParams.get('origin'),'PR-2, Hatillo, Puerto Rico');
  assert.deepEqual(bodies[2].origin,{address:'PR-2, Hatillo, Puerto Rico'});
  assert.equal(await comparePurchase({...input,origin:{latitude:28,longitude:-81}},active),null);
  assert.equal(await comparePurchase({...input,origin:{address:'x'.repeat(181)}},active),null);
});
