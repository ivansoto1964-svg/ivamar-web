const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const { createPBAds } = require('../src/services/pb-ads');
const { insertAdsByProgress } = require('../src/views/planetaboricua/pb-ad');
const {renderEditorialAds} = require('../src/views/planetaboricua/pb-editorial-ads');
const { renderExplorePB } = require('../src/views/planetaboricua/explore-pb');

const legacyArticle = `<p>Entrada uno.<br />Entrada dos.<br /><strong>Título con salto<br />que no debe partirse</strong>.<br />Entrada cuatro.<br />Entrada cinco.<br />Entrada seis.<br />Entrada siete.<br />Entrada ocho.</p>`;
const placed = insertAdsByProgress(legacyArticle,[
  {progress:.4,html:'<aside>A</aside>'},
  {progress:.75,html:'<aside>B</aside>'}
]);

assert.ok(placed.includes('</p><aside>A</aside><p>'),'first ad must be inserted between valid paragraphs');
assert.ok(placed.includes('</p><aside>B</aside><p>'),'second ad must be inserted between valid paragraphs');
assert.strictEqual((placed.match(/<p>/g)||[]).length,(placed.match(/<\/p>/g)||[]).length,'paragraph tags must stay balanced');
assert.ok(placed.includes('<strong>Título con salto<br />que no debe partirse</strong>'),'inline formatting must remain intact');

const noSafeBoundary = insertAdsByProgress('Texto heredado sin bloques.',[{progress:.5,html:'<aside>A</aside>'}]);
assert.strictEqual(noSafeBoundary,'Texto heredado sin bloques.<aside>A</aside>','an ad without a safe boundary must be appended, never injected into text');

const explore = renderExplorePB([{title:'Publicación',href:'/publicacion',image:'/img/cuadrada.png',area:'PB'}]);
assert.match(explore,/\.pb-explore-image\{padding:\.25rem\}/);
assert.match(explore,/object-fit:contain/);
assert.doesNotMatch(explore,/object-fit:cover/);

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(),'pb-ads-rotation-'));
const seedFile = path.join(tempRoot,'campaigns.json');
const base = {
  headline:'Campaña',description:'Descripción',cta:'Ver',image:'/img/og-planetaboricua.jpg',imageAlt:'Imagen',
  destinationUrl:'https://example.com',type:'affiliate',vertical:'retail',status:'active',startsAt:'',endsAt:'',
  sections:['latest'],categories:[],placements:['latest.inline_1'],advertiser:'Prueba',affiliateNetwork:'Prueba',
  excludedArtisanCategories:[],createdAt:'2026-10-02T00:00:00.000Z',updatedAt:'2026-10-02T00:00:00.000Z'
};
fs.writeFileSync(seedFile,JSON.stringify([
  {...base,id:'pbad-high',internalName:'Alta',priority:10},
  {...base,id:'pbad-low',internalName:'Baja',priority:1}
]));

try {
  const service = createPBAds({liveDir:path.join(tempRoot,'live'),seedFile});
  const seen = new Set();
  for (let index = 0; index < 300; index += 1) {
    seen.add(service.select({section:'latest',placement:'latest.inline_1',pageSlug:`pagina-${index}`,now:'2026-10-02T12:00:00.000Z'}).id);
  }
  assert.deepStrictEqual([...seen].sort(),['pbad-high','pbad-low'],'lower-priority campaigns of the winning type must still rotate');

  const batch = require('../data/pb-ads/boriaguzao.json');
  const previousPlacements = ['home.after_hero','home.middle','home.before_footer','blog.top','latest.top'];
  service.importCampaigns(batch.map(item => ({
    ...item,
    placements:item.id.endsWith('-hogar') ? ['home.middle'] : previousPlacements
  })));
  const auto = batch.find(item => item.id.endsWith('-auto'));
  service.recordMetric(auto.id,'impression',{placement:'latest.top'});
  service.setStatus(auto.id,'inactive');
  const metricsFile = path.join(tempRoot,'live','metrics.json');
  const previousMetrics = fs.readFileSync(metricsFile);
  service.importCampaigns(batch,{previousPlacements});
  assert.deepStrictEqual(fs.readFileSync(metricsFile),previousMetrics);
  const migrated = service.list().find(item => item.id === auto.id);
  assert.strictEqual(migrated.status,'inactive');
  assert.strictEqual(migrated.destinationUrl,auto.destinationUrl);
  assert.deepStrictEqual(migrated.placements,auto.placements);
  assert.deepStrictEqual(service.list().find(item => item.id.endsWith('-hogar')).placements,['home.middle']);
  assert.deepStrictEqual(service.list().filter(item => ['pbad-high','pbad-low'].includes(item.id)).map(({id,placements}) => ({id,placements})),
    ['pbad-high','pbad-low'].map(id => ({id,placements:['latest.inline_1']})));
  service.save({...migrated,placements:previousPlacements},auto.id);
  service.importCampaigns(batch,{previousPlacements});
  assert.deepStrictEqual(service.list().find(item => item.id === auto.id).placements,previousPlacements,'admin changes must survive later restarts');
  service.setStatus(auto.id,'active');
  service.save({...migrated,status:'active'},auto.id);

  const wrap = count => Array.from({length:count},(_,index) => `<p>${('Texto del artículo con información. ').repeat(7)}${index + 1}</p>`).join('');
  const results = {auto:0,neutralAuto:0,other:0};
  for (let index = 0; index < 180; index += 1) {
    const context = {section:'latest',post:{slug:`prueba-${index}`,title:'Neumáticos para tu carro'}};
    const html = renderEditorialAds(wrap(20),service,context).body;
    assert.match(html,/3<\/p><aside[^>]+data-pb-placement="latest.inline_1"/,'the first card follows the third readable paragraph');
    const ids = [...html.matchAll(/data-pb-campaign="([^"]+)"/g)].map(match => match[1]);
    assert.strictEqual(ids.length,2);
    assert.strictEqual(new Set(ids).size,2);
    assert.match(html,/20<\/p><aside[^>]+data-pb-placement="latest.inline_2"/);
    if (ids[0] === auto.id) results.auto += 1; else results.other += 1;
    const neutral = renderEditorialAds(wrap(20),service,{...context,post:{slug:context.post.slug,title:'Una noticia de la comunidad'}}).body;
    if (neutral.match(/data-pb-campaign="([^"]+)"/)?.[1] === auto.id) results.neutralAuto += 1;
  }
  assert.ok(results.auto > 2 * results.neutralAuto && results.other > 0,'a relevant campaign should receive a greater share without blocking rotation');
  const nested = `<blockquote>${wrap(3)}</blockquote>${wrap(8)}`;
  const nestedResult = renderEditorialAds(nested,service,{section:'latest',post:{slug:'anidado',title:'Carros'}}).body;
  assert.match(nestedResult,/<\/blockquote>[\s\S]*3<\/p><aside[^>]*data-pb-placement="latest.inline_1"/);
  assert.doesNotMatch(nestedResult,/<blockquote>(?:(?!<\/blockquote>)[\s\S])*<aside/);

  const previousCreatives = require('../data/pb-ads/boriaguzao-creativos-anteriores.json');
  const beforeCreative = createPBAds({liveDir:path.join(tempRoot,'previous-creative'),seedFile});
  beforeCreative.importCampaigns(batch.map(item => ({...item,...previousCreatives[item.id]})));
  const paused = beforeCreative.setStatus(auto.id,'inactive');
  beforeCreative.recordMetric(batch[0].id,'impression',{placement:'home.middle'});
  const originalMetricBytes = fs.readFileSync(path.join(tempRoot,'previous-creative','metrics.json'));
  const custom = batch.find(item => item.id.endsWith('-gorras'));
  beforeCreative.save({...custom,image:'/img/shop/gorras-pr.webp',headline:'Titular propio'},custom.id);
  beforeCreative.importCampaigns(batch,{previousCreatives});
  const newAuto = beforeCreative.list().find(item => item.id===auto.id);
  assert.deepStrictEqual(
    {id:newAuto.id,status:newAuto.status,image:newAuto.image,destination:newAuto.destinationUrl,placements:newAuto.placements},
    {id:auto.id,status:paused.status,image:auto.image,destination:paused.destinationUrl,placements:paused.placements}
  );
  const customAfterUpdate = beforeCreative.list().find(item => item.id===custom.id);
  assert.strictEqual(customAfterUpdate.headline,'Titular propio');
  assert.strictEqual(customAfterUpdate.image,'/img/shop/gorras-pr.webp');
  assert.deepStrictEqual(fs.readFileSync(path.join(tempRoot,'previous-creative','metrics.json')),originalMetricBytes);
  beforeCreative.save({...newAuto,image:previousCreatives[auto.id].image},auto.id);
  beforeCreative.importCampaigns(batch,{previousCreatives});
  assert.strictEqual(beforeCreative.list().find(item => item.id===auto.id).image,previousCreatives[auto.id].image);

  const duplicate = service.save({...auto,internalName:'Misma imagen',destinationUrl:'https://example.com/otro',priority:100});
  const selection = {section:'latest',placement:'latest.inline_1',excludeCampaigns:[auto],preferredIds:[duplicate.id]};
  for (let index = 0; index < 25; index += 1) {
    assert.notStrictEqual(service.select({...selection,pageSlug:`imagen-${index}`})?.id,duplicate.id);
  }

} finally {
  fs.rmSync(tempRoot,{recursive:true,force:true});
}

console.log('PB Ads regression tests passed');
