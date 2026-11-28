// Each entry is one shopper source. The municipalities are verified locations,
// not an assertion that every special applies at every branch.
const listings = [
  ['amigo','Amigo','https://www.amigo.com/shopper','https://www.amigo.com/supermercados',
    'bayamon caguas ceiba guayama guaynabo juncos luquillo san-juan san-lorenzo toa-baja'],
  ['econo','Econo','https://www.superecono.com/shopper/','https://www.superecono.com/tiendas/',
    'aguada aguadilla aguas-buenas aibonito arecibo barceloneta barranquitas bayamon cabo-rojo caguas camuy canovanas carolina catano cayey coamo comerio fajardo florida guanica guayama hatillo humacao isabela jayuya juana-diaz lares las-piedras manati mayaguez morovis naguabo naranjito ponce rincon rio-grande salinas san-german san-juan san-lorenzo san-sebastian toa-alta toa-baja trujillo-alto utuado vega-baja yauco'],
  ['famcoop','Famcoop','https://www.famcooppr.com/shopper','https://www.famcooppr.com/localidades',
    'aguada arecibo barranquitas bayamon caguas camuy canovanas carolina catano ciales cidra comerio dorado florida juana-diaz lares manati morovis orocovis rincon rio-grande san-juan toa-alta toa-baja utuado vega-alta vega-baja villalba'],
  ['hatillo-kash-n-karry','Hatillo Kash N’ Karry','https://hatillokashnkarry.com/shopper/index.html','https://hatillokashnkarry.com/localidades/',
    'arecibo camuy hatillo quebradillas'],
  ['jf-montalvo','J. F. Montalvo','https://jfmontalvo.net/shopper/','https://jfmontalvo.net/tiendas/',
    'barceloneta bayamon camuy carolina catano corozal dorado fajardo guayama san-juan trujillo-alto'],
  ['mega-fresh','Mega Fresh','https://www.supermercadosmegafresh.com/','https://www.supermercadosmegafresh.com/',
    'barceloneta bayamon carolina ciales comerio corozal dorado loiza manati rio-grande san-juan toa-alta trujillo-alto vega-alta'],
  ['mi-gente','Mi Gente','https://www.supermercadosmigente.com/shoppermigente','https://www.supermercadosmigente.com/tiendasmigente',
    'bayamon carolina ceiba corozal maunabo naranjito'],
  ['mr-special','Mr. Special','https://supermercadosmrspecial.com/ahorros/shopper.asp','https://supermercadosmrspecial.com/serviciosalcliente/supermercados.asp',
    'aguada anasco cabo-rojo hormigueros isabela lajas lares mayaguez moca sabana-grande san-german san-sebastian vega-alta yauco'],
  ['pueblo','Pueblo','https://www.puebloweb.com/shopper','https://virtual.puebloweb.com/tiendas',
    'aguadilla arecibo arroyo bayamon carolina fajardo mayaguez ponce san-juan trujillo-alto'],
  ['ralphs','Ralph’s','https://ralphpr.net/shopper/','https://ralphpr.net/localidades/',
    'caguas cayey fajardo gurabo humacao juncos las-piedras naguabo rio-grande san-juan san-lorenzo yabucoa'],
  ['selectos','Selectos','https://selectospr.com/shopper/','https://selectospr.com/localidades/',
    'adjuntas aguada aguadilla aibonito anasco arecibo bayamon cabo-rojo caguas canovanas carolina ciales coamo corozal guayama guaynabo gurabo hatillo isabela juana-diaz lajas mayaguez moca morovis orocovis penuelas ponce sabana-grande san-juan san-sebastian santa-isabel toa-alta toa-baja utuado vega-alta'],
  ['supermax','SuperMax','https://www.supermaxonline.com/super-especiales.html','https://www.supermaxonline.com/localidades.html',
    'bayamon caguas carolina cidra dorado guaynabo manati ponce san-juan trujillo-alto vega-baja']
];
const localStores = [
  {name:'Colmado Milka',town:'culebra',url:'https://www.enculebra.com/stores'},
  {name:'Mayra Superette',town:'culebra',url:'https://www.enculebra.com/stores'},
  {name:'Colmado Costa del Sol',town:'culebra',url:'https://www.enculebra.com/stores'},
  {name:'Almacén Morales',town:'vieques',url:'https://www.descubrapuertorico.com/clasificado/almacen-morales/'},
  {name:'Supermercado Las Marías',town:'las-marias',url:'https://www.waze.com/es/live-map/directions/pr/las-marias/las-marias/supermercado-las-marias?to=place.ChIJKbrTJy3IAowRC60FAbmJRXg'},
  {name:'Supermercado ERICOB',town:'maricao',url:'https://www.waze.com/live-map/directions/pr/maricao/maricao/supermercado-ericob?to=place.ChIJubcBa2vKAowRKC_3eMO2WZY'},
  {name:'Supermercado Napo Vélez',town:'guayanilla',url:'https://www.waze.com/es/live-map/directions/pr/guayanilla/guayanilla/supermercado-napo-velez?to=place.ChIJI0_UHu0tHYwRYyeHPW9PrBk'},
  {name:'Plaza Tu Supermercado',town:'patillas',url:'https://www.waze.com/es/live-map/directions/plaza-tu-supermercado-calle-luis-munoz-rivera-patillas?to=place.w.192676020.1926694664.3384384'},
  ...['bayamon','carolina','san-juan','trujillo-alto'].map(town=>({name:'Plaza Loíza',town,url:'https://plazaloiza.com/localizaciones/'}))
];
const stores = listings.map(([id,name,url,locations,list])=>({id,name,url,locations,towns:list.split(' ')}));
module.exports = {stores,localStores};
