const assert = require('node:assert/strict');
const {withPBSiteShell,isPublicShellPath,renderSiteHeader} = require('../src/views/planetaboricua/site-shell');
const profile = require('../src/views/planetaboricua/artesano-perfil');
const sample = '<!doctype html><html><head><title>PB</title></head><body><nav><a href="/">Old</a></nav><main><form action="/blog/buscar"><input name="q"></form><nav aria-label="Páginas"><a href="?page=2">Siguiente</a></nav></main></body></html>';
for (const route of ['/pb-control','/pb-control/ads','/api/listings','/artesanos/mi-perfil','/artesanos/test/qr','/artesanos/test/qr.png','/artesanos/comunicaciones/salir/token','/turistiando/presentacion']) {
  assert.equal(isPublicShellPath(route),false,route);
  assert.equal(withPBSiteShell(sample,route),sample);
}
for (const route of ['/','/blog','/blog/prueba','/lo-mas-reciente','/agenda-boricua','/feria-artesanos','/recursos','/artesanos/taller-prueba','/pueblos/','/pueblos/arecibo/','/tu-negocio','/anunciate-en-pb','/turistiando','/turistiando/viaje-c2857686a3df91a4','/grupos-boricuas','/compartir-evento-boricua']) {
  const output=withPBSiteShell(sample,route);
  assert.equal((output.match(/id="pb-page-content"/g)||[]).length,1);
  assert.match(output,/<form action="\/blog\/buscar"><input name="q"><\/form>/);
  assert.match(output,/<nav aria-label="Páginas"><a href="\?page=2">Siguiente<\/a><\/nav>/);
  assert.match(output,/aria-label="Navegación principal"/);
  assert.match(output,/aria-label="Navegación móvil"/);
  assert.equal(withPBSiteShell(output,route),output,'Applying shell twice must be harmless');
  assert.ok(output.indexOf('id="pb-page-content"')>output.indexOf('aria-label="Navegación móvil"'));
  assert.doesNotMatch(output,/pb-shell-intro|pb-shell-mobile|Un planeta\./);
  assert.match(output, /href="\/blog"[^>]*>[\s\S]*?<span class="pb-nav-label">El Balcón<\/span>/);
  const desktop = output.match(/<nav class="pb-site-nav"[^>]*>([\s\S]*?)<\/nav>/)[1];
  const mobile = output.match(/<nav class="pb-site-panel" aria-label="Navegación móvil">([\s\S]*?)<\/nav>/)[1];
  for (const menu of [desktop,mobile]) {
    const destinations = [...menu.matchAll(/href="([^"]+)"/g)].map(match=>match[1]);
    const start = destinations.indexOf('/blog');
    assert.deepEqual(destinations.slice(start,start+3),['/blog','/lo-mas-reciente','/turistiando']);
    assert.equal(new Set(destinations).size,destinations.length);
  }
  assert.doesNotMatch(output,/aria-label="Secciones de Planeta Boricua"/);
  if (route === '/' || route === '/blog/prueba') {
    assert.equal((mobile.match(/href="\/#hero"/g) || []).length,1);
  }
  assert.match(desktop, /href="\/pueblos\/\?v=2"[^>]*>[\s\S]*?<span class="pb-nav-label">Nuestros pueblos<\/span><\/a>/);
  assert.match(mobile, /href="\/pueblos\/\?v=2"[^>]*>[\s\S]*?<span class="pb-nav-label">Nuestros pueblos<\/span><\/a>/);
  assert.doesNotMatch(output, /href="\/tu-negocio(?:[/?"]|$)|data-pb-business-promo/);
  assert.doesNotMatch(output,/href="\/(?:talento-boricua|donde-comer|crea-tu-menu)"/,'Deferred sections must not be activated');
}
const artisan={name:'Taller de prueba',ownerName:'Persona de prueba',desc:'Trabajo artesanal.',photo:'https://example.com/photo.jpg',whatsapp:'17875551212',gallery:[{image:'https://example.com/pieza.jpg',title:'Creación',description:'Detalle de la pieza.'}]};
const original=profile(artisan,{slug:'taller-prueba',categoryLabel:'Artesanía',locationLabel:'Puerto Rico',events:[],recommendations:[]});
const output=withPBSiteShell(original,'/artesanos/taller-prueba');
for (const existing of ['https://wa.me/17875551212','/a/taller-prueba','/artesanos/taller-prueba/manifest.json','id="artisan-gallery-title"','Creación','Detalle de la pieza.','id="pb-share-profile"']) assert.ok(output.includes(existing),existing);
assert.ok(output.includes('<article class="profile">'));
assert.doesNotMatch(output,/pb-shell-profile-trail/);
console.log('PB shared navigation and profile preservation tests passed');

// Each destination retains a visible name and a decorative icon on both surfaces.
const homepage = sample.replace('</main>', '<div class="pb-home-ad" aria-label="Publicidad destacada"></div></main>');
assert.doesNotMatch(withPBSiteShell(homepage,'/'), /data-pb-business-promo/);
const {renderPBSiteFooter} = require('../src/views/planetaboricua/site-footer');
assert.doesNotMatch(renderPBSiteFooter(), /href="\/tu-negocio(?:[/?"]|$)/);
const header=renderSiteHeader('/blog');
const iconLinks=[...header.matchAll(/<a href="([^"]+)"([^>]*)>([\s\S]*?)<\/a>/g)].filter(m=>m[3].includes('pb-nav-label'));
assert.equal(iconLinks.length,26);
assert.equal(iconLinks.filter(link=>link[1]==='https://asksavvo.com/' && link[3].includes('>Savvo<')).length,2);
for(const link of iconLinks){
 assert.match(link[3],/<svg[^>]*aria-hidden="true"[^>]*focusable="false"/);
 assert.match(link[3],/<span class="pb-nav-label">[^<]+<\/span>/);
}
assert.equal(iconLinks.filter(m=>m[1]==='/pueblos'&&m[3].includes('data-pb-icon="plate"')).length,2);
assert.doesNotMatch(header,/artesano-de-la-semana|Artesano de la Semana/i);
assert.equal(iconLinks.filter(m=>m[1]==='/blog'&&m[2].includes('aria-current="page"')).length,2);
assert.match(header,/data-pb-icon="menu"/);
assert.doesNotMatch(header,/<img[^>]*src="https?:/);

const landing = '<html lang="en"><head><title>Business</title></head><body><nav data-pb-local-nav><a href="#details">How it works</a></nav><main id="details">Business</main></body></html>';
const landingShell = withPBSiteShell(landing, '/tu-negocio/en');
assert.match(landingShell,/class="pb-site-header pb-editorial-header"/);
assert.match(landingShell,/src="\/img\/pb-logo-header.webp"/);
assert.match(landingShell,/aria-label="Search Planeta Boricua"/);
assert.match(landingShell,/data-pb-local-nav><a href="#details">How it works/);
assert.equal((landingShell.match(/id="pb-boletin"/g)||[]).length,1);
assert.match(landingShell,/href="#pb-boletin">Newsletter/);
assert.match(landingShell,/Subscribe for free/);
