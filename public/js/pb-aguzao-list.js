(() => {
  const key = 'pb-aguzao-list-v1';
  let memory = [];

  function read() {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      if (Array.isArray(value)) return value.filter(item=>item && typeof item.name==='string').slice(0,100);
    } catch {}
    return memory.slice();
  }

  function write(items) {
    memory = items;
    try { localStorage.setItem(key,JSON.stringify(items)); } catch {}
  }

  function addWithDetails(names, note = '') {
    const items = read();
    const result = {added:0,existing:0,overLimit:0};
    for (const raw of names) {
      const name = raw.trim().replace(/\s+/g,' ').slice(0,100);
      if (!name) continue;
      if (items.some(item=>item.name.toLowerCase()===name.toLowerCase() && item.note===note)) {
        result.existing++;
        continue;
      }
      if (items.length>=100) {
        result.overLimit++;
        continue;
      }
      items.push({name,note,checked:false});
      result.added++;
    }
    write(items);
    return result;
  }

  function add(names, note) {
    return addWithDetails(names,note).added;
  }

  function saveOffer(offer, targetName = offer?.name) {
    if (!offer || typeof offer.name!=='string' || typeof offer.store!=='string' ||
        !Number.isInteger(offer.price) || offer.price<0 || typeof offer.unit!=='string' ||
        !/^\d{4}-\d{2}-\d{2}$/.test(offer.end) || typeof targetName!=='string') return false;
    const items = read();
    const keyFor = value => value.trim().normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
    const match = items.find(item=>!item.checked && keyFor(item.name)===keyFor(targetName))
      || items.find(item=>!item.checked && keyFor(item.name)===keyFor(offer.name));
    if (match) match.offer = offer;
    else {
      if (items.length>=100) return false;
      items.push({name:offer.name,note:'',checked:false,offer});
    }
    write(items);
    dispatchEvent(new Event('pb-aguzao-list-updated'));
    return true;
  }

  const localDate = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'});
  const displayDate = new Intl.DateTimeFormat('es-PR',{dateStyle:'medium',timeZone:'UTC'});
  function offerText(offer) {
    if (!offer || !/^\d{4}-\d{2}-\d{2}$/.test(offer.end) || !Number.isInteger(offer.price)) return '';
    const date = new Date(offer.end+'T12:00:00Z');
    if (!Number.isFinite(date.getTime())) return '';
    return [offer.name,offer.store,localDate.format(new Date())>offer.end
      ? 'Oferta vencida el '+displayDate.format(date)
      : '$'+(offer.price/100).toFixed(2)+' por '+offer.unit+' · hasta '+displayDate.format(date),
      localDate.format(new Date())<=offer.end ? offer.unitPrice : '',offer.terms,
      offer.general?'Confirma que aplique en tu sucursal':''].filter(Boolean).join(' · ');
  }

  window.pbAguzaoList = {read,write,add,addWithDetails,saveOffer,offerText,key};
})();
