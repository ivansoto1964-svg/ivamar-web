const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {createPBAds} = require('../src/services/pb-ads');
const {renderPBAd} = require('../src/views/planetaboricua/pb-ad');
const renderOffers = require('../src/views/planetaboricua/bori-aguzao');
const {commercialUrl,legacySavings} = require('../src/services/pb-savvo-brand');
const campaigns = require('../data/pb-ads/boriaguzao.json');
const previousBrands = require('../data/pb-ads/boriaguzao-marca-anterior.json');

test('Ahorro local conserva herramientas, enlace comercial y atribución', () => {
  assert.equal(legacySavings('/florida-central','/bori-aguzao/florida-central?zona=lake-wales'),'/ahorro-local/florida-central?zona=lake-wales');
  assert.equal(legacySavings('','/bori-aguzao?return=%2F%2Fexample.test'),'/ahorro-local?return=%2F%2Fexample.test');
  const home = renderOffers('', 'pr');
  assert.ok(home.includes('href="'+commercialUrl+'"'));
  assert.match(home,/action="\/ahorro-local\/buscar#ofertas"/);
  assert.match(home,/id="mi-libreta"/);
  assert.match(home,/id="shoppers"/);
  assert.match(home,/src="\/img\/savvo-marca.svg"/);
  assert.match(renderOffers('','fl'),/rel="canonical" href="https:\/\/www\.masboricuaqueunmofongo\.com\/ahorro-local\/florida-central"/);
  for (const campaign of campaigns) {
    const html = renderPBAd({...campaign,disclosure:'Publicidad'}, {compact:true});
    assert.match(html,/savvo-marca\.svg/);
    assert.ok(html.includes('/pb-ads/click/'+campaign.id));
    assert.match(campaign.destinationUrl,/^https:\/\/www\.amazon\.com\/shop\/planetaboricua(?:\/list\/[A-Z0-9]+)?\?tag=boriaguzao-20(?:&|$)/);
  }
});

test('migración de cinco campañas conserva destinos, métricas, estado y ajustes manuales', t => {
  const liveDir = fs.mkdtempSync(path.join(os.tmpdir(),'pb-savvo-brand-'));
  t.after(()=>fs.rmSync(liveDir,{recursive:true,force:true}));
  const ads = createPBAds({liveDir});
  const old = campaigns.map(campaign=>({...campaign,...previousBrands[campaign.id]}));
  old[1].description = 'Descripción personalizada';
  ads.importCampaigns(old);
  ads.setStatus(old[0].id,'inactive');
  ads.recordMetric(old[1].id,'impression',{placement:'home.after_hero'});
  const metrics = fs.readFileSync(path.join(liveDir,'metrics.json'));
  assert.deepEqual(ads.importCampaigns(campaigns,{previousBrands}),{added:[],skipped:old.map(c=>c.id)});
  const current = ads.list().filter(c=>previousBrands[c.id]);
  assert.equal(current.length,5);
  assert.equal(current.find(c=>c.id===old[0].id).status,'inactive');
  assert.equal(current.find(c=>c.id===old[1].id).description,'Descripción personalizada');
  for (const campaign of current) {
    assert.match(campaign.internalName,/^Savvo/);
    const before = old.find(c=>c.id===campaign.id);
    assert.equal(campaign.destinationUrl,before.destinationUrl);
    assert.deepEqual(campaign.placements,before.placements);
  }
  assert.deepEqual(fs.readFileSync(path.join(liveDir,'metrics.json')),metrics);
  ads.importCampaigns(campaigns,{previousBrands});
  assert.deepEqual(ads.list().filter(c=>previousBrands[c.id]),current);
});
