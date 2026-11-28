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
  {
    id:'hatillo-kash-n-karry-2026-11-27',
    store:'hatillo-kash-n-karry',
    start:'2026-11-27',
    end:'2026-12-02',
    source:'https://pr-shoppers.com/shopper/Hatillo-Kash-N-Karry?id=7048',
    rows:[
      ['Salsa de tomate Criada','lata de 8 oz',38,'Variedades anunciadas',null,'salsa_tomate'],
      ['Salchichas de pollo Carmela','lata de 5 oz',78,'',null,'embutidos'],
    ],
  },
  {
    id:'mr-special-2026-11-19',
    store:'mr-special',
    start:'2026-11-19',
    end:'2026-12-02',
    source:'https://cdn.shoppersdepuertorico.com/shopper-mr-special-2026-11-19.pdf',
    rows:[
      ['Mantequilla en barra Brookfield','paquete de 16 oz',499,'Original o sin sal',null,'mantequilla'],
      ['Tocineta ahumada Gwaltney','paquete de 12 oz',399,'Hardwood Smoked',null,'tocineta'],
      ['Queso crema Brookfield','barra de 8 oz',125,'Original o reducido en grasa. Anunciado también a 4 por $5.00',1,'queso'],
      ['Queso media luna Brookfield','paquete de 6 oz',166,'Variedades anunciadas. Anunciado también a 3 por $4.98',null,'queso'],
      ['Queso media luna Brookfield','paquete de 8 oz',200,'Variedades anunciadas. Anunciado también a 2 por $4.00',null,'queso'],
      ['Papas congeladas para freír Mity Fresh','paquete de 14 oz',125,'Anunciadas también a 4 por $5.00',null,'papas_congeladas'],
      ['Vegetales congelados Mity Fresh','paquete de 16 oz',250,'Variedades anunciadas. Anunciados también a 2 por $5.00',null,'vegetales_congelados'],
      ['Mazorcas de maíz congeladas Mity Fresh','paquete de 4 u 8',429,'',null,'vegetales_congelados'],
      ['Detergente de ropa Ace Simply','envase de 129 oz',1000,'Variedades anunciadas. Anunciado también a 2 por $20.00',null,'detergente_ropa'],
      ['Detergente de ropa Arm & Hammer','envase de 96.2 oz o 106 oz',949,'Variedades anunciadas',null,'detergente_ropa'],
      ['Detergente de ropa Gain Flings','paquete de 31 cápsulas',799,'Variedades anunciadas',null,'detergente_ropa'],
      ['Detergente de ropa Ariel o Ace','envase de 73 a 84 oz',1000,'Variedades anunciadas. Anunciado también a 2 por $20.00',null,'detergente_ropa'],
      ['Líquido para fregar Palmolive','envase de 20 oz',229,'Variedades anunciadas',null,'detergente_platos'],
    ],
  },
].map(edition=>({...edition,retailer:stores.find(store=>store.id===edition.store)}));

module.exports = editions;
