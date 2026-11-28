// Fictional offers for the 2036 preview only.
const date = '14 al 20 de julio de 2036';
const places = new Map([
  ['arecibo', 'Arecibo, PR'], ['hatillo', 'Hatillo, PR'],
  ['lake-wales', 'Lake Wales, FL'], ['lakeland', 'Lakeland, FL'], ['tampa', 'Tampa, FL'],
]);

const offers = [
  { id:'canasta-arecibo', place:'arecibo', group:'Supermercado', name:'Muslos de pollo', business:'Mercado La Canasta', price:'$1.49', unit:'por libra', terms:'Paquete familiar. Hasta 2 por persona.', keywords:'pollo carne libra chicken' },
  { id:'fogoncito-hatillo', place:'hatillo', group:'Comida', name:'Almuerzo criollo', business:'El Fogoncito del Norte', price:'$8.95', unit:'por plato', terms:'Arroz, habichuelas y pollo guisado. De 11 a. m. a 2 p. m.', keywords:'pollo arroz habichuelas almuerzo restaurante' },
  { id:'herramienta-hatillo', place:'hatillo', group:'Ferretería', name:'Pintura interior mate', business:'Ferretería La Herramienta', price:'$19.99', unit:'por galón', terms:'Blanco. Hasta agotar existencias.', keywords:'pintura galon hogar paint' },
  { id:'barberia-arecibo', place:'arecibo', group:'Belleza', name:'Corte y barba', business:'Barbería La Esquina', price:'$25.00', unit:'por servicio', terms:'De martes a jueves, con cita.', keywords:'corte barba barberia peluqueria salon' },
  { id:'plaza-lake-wales', place:'lake-wales', group:'Supermercado', name:'Pechuga de pollo', business:'Mercado La Plaza', price:'$2.49', unit:'por libra', terms:'Pechuga sin hueso. Compra máxima de 5 lb.', keywords:'pollo carne libra chicken' },
  { id:'plaza-lakeland', place:'lakeland', group:'Supermercado', name:'Arroz grano mediano', business:'Mercado La Plaza', price:'$3.99', unit:'bolsa de 5 lb', terms:'Una bolsa por cliente.', keywords:'arroz grano bolsa rice' },
  { id:'sazon-tampa', place:'tampa', group:'Comida', name:'Combo de mofongo', business:'Sazón de la Bahía', price:'$12.00', unit:'por persona', terms:'Incluye bebida. Disponible hasta las 4 p. m.', keywords:'mofongo almuerzo restaurante comida' },
  { id:'studio-tampa', place:'tampa', group:'Belleza', name:'Lavado y secado', business:'Estudio Brisa', price:'$30.00', unit:'por servicio', terms:'Cita previa. Aplica a cabello corto y mediano.', keywords:'lavado pelo cabello secado salon belleza peluqueria' },
];

module.exports = { date, places, offers };
