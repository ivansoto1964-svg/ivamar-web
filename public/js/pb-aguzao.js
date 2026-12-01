(() => {
  const page = document.querySelector('.aguzao');
  const list = window.pbAguzaoList;
  if (!page || !list) return;
  const offerResult = page.querySelector('[data-offer-result]');
  if (offerResult && typeof window.gtag === 'function') {
    window.gtag('event','bori_aguzao_offer_search',{result:offerResult.dataset.offerResult});
  }
  const entries = page.querySelector('[data-list-items]');
  const status = page.querySelector('[data-list-status]');
  const pdf = page.querySelector('[data-list-pdf]');
  const empty = page.querySelector('[data-list-empty]');
  const navCount = page.querySelector('[data-list-count]');

  function renderList() {
    const items = list.read();
    empty.hidden = Boolean(items.length);
    pdf.disabled = !items.length;
    navCount.textContent = items.filter(item=>!item.checked).length;
    navCount.hidden = !items.length;
    entries.replaceChildren();
    items.forEach((item,index) => {
      const row = document.createElement('li');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = item.checked;
      checkbox.setAttribute('aria-label','Marcar como comprado: '+item.name);
      checkbox.addEventListener('change', () => {
        item.checked = checkbox.checked;
        list.write(items);
        navCount.textContent = items.filter(entry=>!entry.checked).length;
      });
      const text = document.createElement('div');
      const input = document.createElement('input');
      input.type = 'text';
      input.value = item.name;
      input.maxLength = 100;
      input.setAttribute('aria-label','Editar artículo '+(index+1));
      input.addEventListener('input', () => {
        const name = input.value.trim();
        if (!name) return;
        item.name = name;
        checkbox.setAttribute('aria-label','Marcar como comprado: '+name);
        list.write(items);
      });
      input.addEventListener('blur',()=>{ if (!input.value.trim()) input.value = item.name; });
      text.append(input);
      if (item.note) {
        const note = document.createElement('small');
        note.textContent = item.note;
        text.append(note);
      }
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label','Quitar '+item.name);
      remove.addEventListener('click', () => {
        items.splice(index,1);
        list.write(items);
        renderList();
        (entries.children[index]?.querySelector('button') || page.querySelector('#ba-item')).focus();
        status.textContent = 'Artículo eliminado.';
      });
      row.append(checkbox,text,remove);
      entries.append(row);
    });
  }

  const listForm = page.querySelector('[data-list-form]');
  listForm.addEventListener('submit', event => {
    event.preventDefault();
    const input = listForm.querySelector('input');
    const added = list.add([input.value]);
    if (added) input.value = '';
    renderList();
    status.textContent = added ? 'Artículo añadido.' : 'Ese artículo ya está en la lista o se alcanzó el máximo de 100.';
    input.focus();
  });
  for (const button of page.querySelectorAll('[data-list-add]')) {
    button.addEventListener('click', () => {
      const added = list.add([button.dataset.listAdd],button.dataset.listNote);
      renderList();
      button.textContent = added ? 'Añadido a tu lista' : 'Ver mi lista';
      if (!added) location.hash = 'mi-libreta';
    });
  }
  pdf.addEventListener('click',async () => {
    pdf.disabled = true;
    status.textContent = 'Preparando el PDF…';
    try {
      const response = await fetch('/bori-aguzao/libreta.pdf',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({items:list.read()}),signal:AbortSignal.timeout(15000)
      });
      if (!response.ok || !response.headers.get('content-type')?.startsWith('application/pdf')) throw new Error();
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement('a');
      a.href = url;
      a.download = 'mi-libreta-bori-aguzao.pdf';
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(()=>URL.revokeObjectURL(url),30000);
      status.textContent = 'PDF preparado.';
    } catch {
      status.textContent = 'No se pudo descargar el PDF. Intenta de nuevo.';
    } finally { pdf.disabled = !list.read().length; }
  });
  addEventListener('pb-aguzao-list-updated',renderList);
  addEventListener('storage',event=>{ if (event.key===list.key) renderList(); });
  renderList();

  const open = page.querySelector('[data-open-nayeli]');
  const launcher = document.querySelector('.pb-nayeli-launch');
  if (launcher) {
    open.hidden = false;
    open.addEventListener('click',()=>launcher.click());
  }

  const filter = page.querySelector('[data-demo-filter]');
  if (filter) {
    const normalize = text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLowerCase();
    const offers = [...page.querySelectorAll('[data-demo-offer]')];
    function findOffers() {
      const data = new FormData(filter);
      const terms = normalize(data.get('query')).split(/\s+/).filter(Boolean);
      let count = 0;
      for (const offer of offers) {
        const searchable = normalize(offer.textContent+' '+offer.dataset.search);
        offer.hidden = (data.get('area') && offer.dataset.area!==data.get('area'))
          || (data.get('group') && offer.dataset.group!==data.get('group'))
          || !terms.every(term=>searchable.includes(term));
        if (!offer.hidden) count++;
      }
      page.querySelector('[data-demo-results]').textContent =
        count ? count+' '+(count===1?'oferta de ejemplo':'ofertas de ejemplo') : 'Sin ejemplos para esos filtros.';
    }
    filter.addEventListener('input',findOffers);
    filter.addEventListener('submit',event=>{ event.preventDefault(); findOffers(); });
    findOffers();
  }

  const business = page.querySelector('[data-business-form]');
  const expiry = business.elements.expires;
  expiry.min = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'}).format(new Date());
  business.addEventListener('submit',event => {
    event.preventDefault();
    const fields = new FormData(business);
    const message = [
      'Negocio: '+fields.get('business'),
      'Oferta: '+fields.get('offer'),
      'Sucursales: '+fields.get('locations'),
      'Vence: '+fields.get('expires'),
      'Enlace al shopper: '+(fields.get('url') || ''),
    ].join('\n');
    location.href = 'mailto:masboricuaqueunmofongo@gmail.com?subject='+encodeURIComponent('Oferta para Bori-Aguza’o')+'&body='+encodeURIComponent(message);
  });
})();
