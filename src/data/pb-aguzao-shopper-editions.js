const {stores} = require('./pb-shoppers');

// A chain circular is shown as general advertising, without asserting that a
// particular branch has the advertised product. Dates belong to these editions.
const editions = [
  {
    id:'amigo-2026-11-26',
    store:'amigo',
    start:'2026-11-26',
    end:'2026-12-02',
    source:'https://cdn.shoppersdepuertorico.com/shopper-amigo-2026-11-26.pdf',
    rows:[
      ['Salsa de tomate Casera, estilo español','lata de 8 oz',37,'Límite de 10 latas por cliente por compra',1,'salsa_tomate'],
      ['Muslos de pollo frescos Mountaire','lb, empaque familiar',98,'',1,'cortes_pollo'],
      ['Arroz El Mago de grano mediano','bolsa de 3 lb',167,'Límite de 12 paquetes por cliente por compra',1,'arroz'],
      ['Cebolla amarilla','bolsa de 2 lb',99,'Excluye orgánica',1,'vegetales_frescos'],
      ['Queso rebanado Velveeta','paquete de 12 oz',200,'Variedades anunciadas',1,'queso'],
      ['Mantecado Nestlé Gold Edition u Oreo','envase de 1.5 qt',549,'Variedades anunciadas',1,'helados'],
      ['Papel sanitario Scott Comfort Plus','paquete de 6 mega rollos',399,'',1,'papel_bano'],
      ['Toallas sanitarias Nosotras Maxi Nocturna','paquete de 10',299,'',7,'higiene_menstrual'],
      ['Protectores diarios Nosotras','paquete de 46 normales o 50 largos',299,'Variedades anunciadas',7,'higiene_menstrual'],
      ['Jabón corporal Olay, Ivory o Safeguard','paquete de 6 a 10 barras',599,'Variedades anunciadas',7,'jabon_corporal'],
      ['Enjuague bucal TopCare Breath Defense Ice Mint','botella de 16 oz',549,'',7,'cuidado_bucal'],
      ['Detergente de ropa Arm & Hammer','envase de 130 a 140 oz',999,'Variedades anunciadas',7,'detergente_ropa'],
      ['Detergente de ropa Arm & Hammer','envase de 158.6 oz',1299,'Variedades anunciadas',7,'detergente_ropa'],
      ['Cerveza Medalla Light','sixpack de latas de 10 oz',549,'',8,'cerveza'],
      ['Cerveza Coronita Extra','sixpack de botellas de 7 oz',499,'',8,'cerveza'],
      ['Cerveza Heineken','sixpack de botellas de 12 oz',999,'Green, Light o Silver',8,'cerveza'],
      ['Cerveza Silver Key Light','paquete de 12 latas de 10 oz',799,'',8,'cerveza'],
      ['Vino Barefoot','botella de 750 ml',699,'Variedades anunciadas. Excluye Bubbly Pink Moscato',1,'vino'],
      ['Vino Puente Real','botella de 750 ml',569,'Variedades anunciadas',1,'vino'],
    ],
  },
  {
    id:'pueblo-2026-11-25',
    store:'pueblo',
    start:'2026-11-25',
    end:'2026-12-01',
    source:'https://embed-rech-01.dialog.cm/vocero.com/docs/pueblo_v_lido_noviembre_25-1_diciembre',
    rows:[
      ['Papas rojas o amarillas','bolsa de 5 lb',250,'',1,'papa_fresca'],
      ['Salsa de tomate Casera, estilo español','lata de 8 oz',37,'Límite de 10 latas por cliente por compra',1,'salsa_tomate'],
      ['Pan integral Country Hearth','paquete de 20 a 24 oz',399,'Variedades anunciadas',null,'pan_sandwich'],
      ['Pan Club Holsum','paquete de 24 oz',329,'Variedades anunciadas',null,'pan_sandwich'],
    ],
  },
].map(edition=>({...edition,retailer:stores.find(store=>store.id===edition.store)}));

module.exports = editions;
