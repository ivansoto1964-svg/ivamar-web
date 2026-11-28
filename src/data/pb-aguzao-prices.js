const branches = [
  {id:'econo-arecibo',label:'Econo · Arecibo',address:'Supermercados Econo, Bo. Santana, PR-2 km 70.2, Arecibo, Puerto Rico',market:'econo'},
  {id:'econo-hatillo',label:'Econo · Hatillo',address:'Supermercados Econo, Calle Truncado 506, Hatillo, Puerto Rico',market:'econo'},
  {id:'kash-hatillo',label:'Hatillo Kash N’ Karry · Hatillo',address:'Hatillo Kash N Karry, PR-2 km 87.1, Hatillo, Puerto Rico',market:'kash'},
  {id:'kash-arecibo',label:'Hatillo Kash N’ Karry · Arecibo',address:'Hatillo Kash N Karry, 508 Avenida Catalina Santiago, Arecibo, Puerto Rico',market:'kash'},
];

const markets = {
  econo:{start:'2026-11-26',end:'2026-12-02',source:'https://pr-shoppers.com/shopper/Econo?id=7047'},
  kash:{start:'2026-11-27',end:'2026-12-02',source:'https://pr-shoppers.com/shopper/Hatillo-Kash-N-Karry?id=7048'},
};

// Product aliases match only curated, comparable presentations. Prices are per
// listed unit in cents; volume-only offers must not be priced as single units.
const products = [
  ['Pernil trasero congelado','lb',['pernil','pernil trasero','pernil de cerdo'],{econo:[78,'Límite 1 pernil, en su empaque original'],kash:[98,'Límite 2 perniles por compra']}],
  ['Chuck steak de res fresco DelPais','lb',['chuck steak','chuck steak de res'],{kash:[389,'Res de Puerto Rico']}],
  ['Huevos medianos','docena',['huevos','huevos medianos'],{econo:[125,'Límite 4 docenas']}],
  ['Chuletas de cerdo, corte de centro','lb',['chuletas','chuletas de cerdo'],{econo:[125,'Límite 5 lb']}],
  ['Carne molida de res','lb',['carne molida','carne molida de res'],{econo:[278,'Límite 5 lb']}],
  ['Pechuga de pollo congelada sin hueso','paquete de 8 lb',['pechuga de pollo','pechugas de pollo'],{econo:[1795,'Límite 2 paquetes']}],
  ['Aceite vegetal','envase de 96 oz',['aceite','aceite vegetal','aceite de cocinar','aceite para cocinar'],{econo:[598,'Coloso; límite 4 envases'],kash:[798,'Mazola, variedades anunciadas']}],
  ['Papel higiénico Econo','paquete de 18 rollos',['papel higienico','papel sanitario'],{econo:[598,'Límite 4 paquetes']}],
  ['Mollejas de pollo congeladas','lb',['mollejas','mollejas de pollo'],{kash:[88]}],
  ['Guineos verdes','lb',['guineos verdes'],{kash:[78]}],
  ['Habichuelas en agua y sal','lata de 15.5 oz',['habichuelas','habichuelas enlatadas'],{kash:[68,'Criada, variedades anunciadas']}],
  ['Pasta seca','paquete de 16 oz',['pasta','pastas'],{kash:[125,'Allegra, variedades anunciadas']}],
  ['Queso de papa','paquete de 6 oz',['queso de papa'],{kash:[125,'Nufarm media luna']}],
  ['Arroz de grano mediano','bolsa de 3 lb',['arroz','arroz grano mediano','arroz de grano mediano'],{kash:[167,'El Mago o Sello Rojo']}],
  ['Papas amarillas o rojas','bolsa de 5 lb',['papas','papas para cocinar','papas amarillas','papas rojas'],{econo:[300,'Amarillas o rojas, según surtido']}],
  ['Cebolla amarilla','bolsa de 2 lb',['cebolla','cebollas','cebolla amarilla'],{econo:[167]}],
  ['Piña','lb',['piña','pina'],{econo:[78,'Sin corona']}],
  ['Berenjena','lb',['berenjena','berenjenas'],{econo:[98]}],
  ['Manzanas rojas','bolsa de 3 lb',['manzanas','manzanas rojas'],{econo:[398]}],
  ['Leche UHT','envase de 32 oz',['leche uht','leche de caja'],{econo:[218,'Borden, variedades anunciadas']}],
  ['Leche UHT sin lactosa','envase de 32 oz',['leche sin lactosa','leche uht sin lactosa'],{kash:[268,'Indulac, variedades anunciadas']}],
  ['Blanqueador','envase de 120 oz',['blanqueador','cloro'],{kash:[167,'Bleach & Clean']}],
];

module.exports = {branches,markets,products};
