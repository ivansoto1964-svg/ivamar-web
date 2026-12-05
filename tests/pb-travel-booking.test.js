'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const booking=require('../src/services/pb-travel-booking');
test('booking destinations preserve partner attribution and original Expedia collection',()=>{
  for(const key of Object.keys(booking.links)){
    const html=booking.affiliateLink(key,'test-guide');
    assert.match(html,/rel="sponsored noopener noreferrer"/);
    const url=new URL(html.match(/href="([^"]+)"/)[1].replace(/&amp;/g,'&'));
    if(key==='oeste')assert.equal(url.href,'https://expedia.com/affiliate/CveAXOc');
    else {assert.equal(url.searchParams.get('partner_id'),'SW7UD0N');assert.equal(url.searchParams.get('cmp'),'pb-turistiando-test-guide');}
  }
  assert.equal(booking.affiliateLink('unknown','test'),'');
});
test('five guides have distinct canonical URLs, disclosure and no unapproved supplier links',()=>{
  assert.equal(new Set(booking.guides.map(x=>x.slug)).size,5);
  for(const guide of booking.guides){
    const html=booking.render(guide);
    assert.ok(html.includes('rel="canonical" href="https://www.masboricuaqueunmofongo.com/turistiando/planifica/'+guide.slug+'"'));
    assert.ok(html.includes('Suscríbete al boletín'));
    assert.ok(!/tpo\.lu|undercovertourist\.com|airalo\.com/.test(html));
    if(guide.keys.length)assert.ok(html.indexOf('Enlaces de afiliado')<html.indexOf('data-pb-travel-provider'));
  }
  assert.ok(booking.render().includes('Planifica y reserva'));
});
