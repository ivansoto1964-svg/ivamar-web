const {test} = require('node:test');
const assert = require('node:assert/strict');
const {comparePurchase} = require('../src/services/pb-aguzao-compare');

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
