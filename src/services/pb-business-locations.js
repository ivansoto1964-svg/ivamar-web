'use strict';

const locationKey = value => String(value ?? '').normalize('NFD').replace(/\p{M}/gu,'')
  .toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const usStates = {
  AL:'Alabama', AK:'Alaska', AZ:'Arizona', AR:'Arkansas', CA:'California', CO:'Colorado',
  CT:'Connecticut', DE:'Delaware', DC:'Washington D. C.', FL:'Florida', GA:'Georgia', HI:'Hawái',
  ID:'Idaho', IL:'Illinois', IN:'Indiana', IA:'Iowa', KS:'Kansas', KY:'Kentucky', LA:'Luisiana',
  ME:'Maine', MD:'Maryland', MA:'Massachusetts', MI:'Michigan', MN:'Minnesota', MS:'Misisipi',
  MO:'Misuri', MT:'Montana', NE:'Nebraska', NV:'Nevada', NH:'New Hampshire', NJ:'Nueva Jersey',
  NM:'Nuevo México', NY:'Nueva York', NC:'Carolina del Norte', ND:'Dakota del Norte', OH:'Ohio',
  OK:'Oklahoma', OR:'Oregón', PA:'Pensilvania', RI:'Rhode Island', SC:'Carolina del Sur',
  SD:'Dakota del Sur', TN:'Tennessee', TX:'Texas', UT:'Utah', VT:'Vermont', VA:'Virginia',
  WA:'Washington', WV:'Virginia Occidental', WI:'Wisconsin', WY:'Wyoming'
};
const stateNames = new Map(Object.entries(usStates).flatMap(([code,name])=>[[locationKey(code),name],[locationKey(name),name]]));
Object.entries({
  hawaii:'Hawái', louisiana:'Luisiana', mississippi:'Misisipi', missouri:'Misuri',
  'new jersey':'Nueva Jersey','new mexico':'Nuevo México','new york':'Nueva York',
  'north carolina':'Carolina del Norte','north dakota':'Dakota del Norte',
  pennsylvania:'Pensilvania','south carolina':'Carolina del Sur','south dakota':'Dakota del Sur',
  'west virginia':'Virginia Occidental','washington dc':'Washington D. C.','district of columbia':'Washington D. C.'
}).forEach(([key,name])=>stateNames.set(key,name));

function stateSelect(name,selected='') {
  return `<select name="${name}"><option value="">Selecciona el estado</option>${Object.entries(usStates).sort((a,b)=>a[1].localeCompare(b[1],'es'))
    .map(([code,label])=>`<option value="${code}"${code===selected?' selected':''}>${label}</option>`).join('')}</select>`;
}

module.exports = {locationKey,stateNames,usStates,stateSelect};
