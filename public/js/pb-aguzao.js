(() => {
  const page = document.querySelector('.aguzao');
  const list = window.pbAguzaoList;
  if (!page || !list || !page.querySelector('[data-list-form]')) return;
  const panels = [...page.querySelectorAll('[data-ba-panel]')];
  const tabs = [...page.querySelectorAll('[data-ba-tab]')];
  const toolbar = page.querySelector('.ba-task-nav');
  let activePanel = page.dataset.region==='fl' ? 'shoppers' : 'ofertas';

  function showPanel() {
    const target = location.hash.slice(1);
    const panel = panels.find(section=>section.id===target);
    if (panel) activePanel = panel.id;
    if (target==='zona') page.querySelector('[data-ba-zone]').open = true;
    for (const section of panels) section.hidden = section.id!==activePanel;
    for (const tab of tabs) {
      if (tab.hash==='#'+activePanel) tab.setAttribute('aria-current','true');
      else tab.removeAttribute('aria-current');
    }
    if (panel) requestAnimationFrame(()=>(panel.id==='comercios' ? panel : toolbar).scrollIntoView({block:'nearest'}));
  }
  addEventListener('hashchange',showPanel);
  showPanel();

  const viewer = page.querySelector('[data-shopper-dialog]');
  if (viewer && typeof viewer.showModal==='function') {
    const content = viewer.querySelector('[data-shopper-content]');
    let request;
    let opener;
    page.addEventListener('click',async event=>{
      const link = event.target.closest('a[data-shopper-view]');
      if (!link || event.defaultPrevented || event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      request?.abort();
      const load = new AbortController();
      request = load;
      const message = document.createElement('p');
      message.setAttribute('role','status');
      message.textContent = 'Abriendo el shopper…';
      content.replaceChildren(message);
      if (!viewer.open) viewer.showModal();
      try {
        const response = await fetch(link.href,{signal:AbortSignal.any([load.signal,AbortSignal.timeout(10000)])});
        if (!response.ok) throw new Error();
        const html = new DOMParser().parseFromString(await response.text(),'text/html');
        const flyer = html.querySelector('#visor-shopper');
        if (!flyer) throw new Error();
        if (!load.signal.aborted) content.replaceChildren(flyer);
      } catch {
        if (load.signal.aborted) return;
        message.textContent = 'No pudimos cargar el visor.';
        const retry = document.createElement('a');
        retry.href = link.href;
        retry.textContent = 'Abrir en Bori-Aguza’o';
        content.append(retry);
      }
    });
    viewer.addEventListener('close',()=>{
      request?.abort();
      content.replaceChildren();
      opener?.focus({preventScroll:true});
    });
  }
  const locationContext = {region:page.dataset.region,zone:page.dataset.zone || 'all'};
  try {
    const region = page.dataset.region;
    if (region) {
      sessionStorage.setItem('pb-aguzao-zone-'+region,page.dataset.zone);
      for (const link of page.querySelectorAll('[data-buy-region]:not([aria-current])')) {
        const targetRegion = link.dataset.buyRegion;
        const zone = sessionStorage.getItem('pb-aguzao-zone-'+targetRegion);
        if (!zone) continue;
        const url = new URL(link.href);
        url.searchParams.set(targetRegion==='fl'?'zona':'pueblo',zone);
        link.href = url.href;
      }
    }
  } catch {}
  const track = (name, data) => {
    if (typeof window.gtag==='function') window.gtag('event',name,{...locationContext,...data});
  };
  const offerResult = page.querySelector('[data-offer-result]');
  if (offerResult) track('bori_aguzao_offer_search',{result:offerResult.dataset.offerResult});
  const entries = page.querySelector('[data-list-items]');
  const status = page.querySelector('[data-list-status]');
  const pdf = page.querySelector('[data-list-pdf]');
  const empty = page.querySelector('[data-list-empty]');
  const navCount = page.querySelector('[data-list-count]');
  const offersForm = page.querySelector('[data-list-offers]');
  const offersButton = offersForm?.querySelector('[type=submit]');
  const offersStatus = page.querySelector('[data-list-offers-status]');
  const offersResults = page.querySelector('[data-list-offers-results]');
  const askNayeli = page.querySelector('[data-nayeli-list-search]');
  const pending = () => list.read().filter(item=>!item.checked);
  let searching = false;

  function text(parent,tag,value) {
    const node = document.createElement(tag);
    node.textContent = value;
    parent.append(node);
    return node;
  }

  function shopperLink(parent,href,label,shopperId) {
    try {
      const url = new URL(href);
      if (url.protocol!=='https:' || url.username || url.password) return;
      const link = text(parent,'a',label);
      if (shopperId && /^[a-z0-9-]+$/.test(shopperId)) {
        const params = new URLSearchParams({shopper:shopperId});
        if (page.dataset.region==='pr' && page.dataset.zone) params.set('pueblo',page.dataset.zone);
        link.href = '/bori-aguzao?'+params+'#visor-shopper';
        link.dataset.shopperView = '';
      } else {
        link.href = url.href;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
      }
      link.dataset.pbEvent = 'bori_aguzao_shopper_open';
      link.dataset.pbMethod = 'notebook';
    } catch {}
  }

  function updateCount() {
    const count = pending().length;
    navCount.textContent = count;
    if (offersButton) offersButton.disabled = searching || !count;
    if (askNayeli) askNayeli.disabled = !count;
  }

  function renderSavedRoute() {
    const route = page.querySelector('[data-saved-route]');
    route.replaceChildren();
    const date = new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Puerto_Rico'}).format(new Date());
    const offers = pending().map(item=>item.offer).filter(offer=>offer && offer.end>=date);
    const addresses = [...new Set(offers.map(offer=>offer.address).filter(Boolean))];
    if (!offers.length) return;
    if (addresses.length) {
      const map = new URL('https://www.google.com/maps/dir/');
      const stops = addresses.slice(0,4);
      map.search = new URLSearchParams({api:'1',destination:stops.at(-1),travelmode:'driving'});
      if (stops.length>1) map.searchParams.set('waypoints',stops.slice(0,-1).join('|'));
      const link = text(route,'a','Ver mi ruta en Google Maps');
      link.className = 'ba-secondary';
      link.href = map.href;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.dataset.pbEvent = 'bori_aguzao_route_open';
      link.dataset.pbMethod = 'saved_offers';
      if (addresses.length>4) text(route,'p','La ruta incluye las primeras cuatro sucursales guardadas.');
    }
    if (offers.some(offer=>!offer.address)) text(route,'p','Para añadir una oferta general a la ruta, primero confirma en qué sucursal aplica.');
  }

  function renderList() {
    const items = list.read();
    empty.hidden = Boolean(items.length);
    pdf.disabled = !items.length;
    updateCount();
    navCount.hidden = !items.length;
    entries.replaceChildren();
    const groups = new Map();
    items.forEach((item,index) => {
      const store = item.offer?.store || '';
      if (!groups.has(store)) {
        if (store || items.some(row=>row.offer)) text(entries,'h3',store || 'Sin tienda elegida');
        const group = text(entries,'ul','');
        group.className = 'ba-list';
        groups.set(store,group);
      }
      const row = document.createElement('li');
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.checked = item.checked;
      checkbox.setAttribute('aria-label','Marcar como comprado: '+item.name);
      checkbox.addEventListener('change', () => {
        item.checked = checkbox.checked;
        list.write(items);
        updateCount();
        renderSavedRoute();
      });
      const details = document.createElement('div');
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
      const originalName = item.name;
      input.addEventListener('blur',()=>{
        if (!input.value.trim()) input.value = item.name;
        if (item.offer && item.name!==originalName) {
          delete item.offer;
          list.write(items);
          renderList();
        }
      });
      details.append(input);
      if (item.note) {
        const note = document.createElement('small');
        note.textContent = item.note;
        details.append(note);
      }
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = '×';
      remove.setAttribute('aria-label','Quitar '+item.name);
      remove.addEventListener('click', () => {
        items.splice(index,1);
        list.write(items);
        renderList();
        page.querySelector('#ba-item').focus();
        status.textContent = 'Artículo eliminado.';
      });
      const offer = list.offerText(item.offer);
      if (offer) {
        const detail = document.createElement('small');
        detail.textContent = offer;
        details.append(detail);
        const shopperId = item.offer.shopperId || item.offer.store?.split(' · ')[0].toLowerCase().replace(/[’']/g,'').replace(/\s+/g,'-');
        shopperLink(details,item.offer.href,'Ver shopper',shopperId);
      }
      if (offersForm) {
        const search = document.createElement('button');
        search.type = 'button';
        search.className = 'ba-list-search';
        search.textContent = 'Buscar especial';
        search.hidden = item.checked;
        search.setAttribute('aria-label','Buscar especial de '+item.name);
        search.addEventListener('click',()=>findOffers([item.name],'item'));
        details.append(search);
        checkbox.addEventListener('change',()=>{ search.hidden = item.checked; });
        input.addEventListener('input',()=>search.setAttribute('aria-label','Buscar especial de '+item.name));
      }
      row.append(checkbox,details,remove);
      groups.get(store).append(row);
    });
    renderSavedRoute();
  }

  const listForm = page.querySelector('[data-list-form]');
  listForm.addEventListener('submit', event => {
    event.preventDefault();
    const input = listForm.querySelector('textarea');
    const items = input.value.split(/[,;\n]/).filter(item=>item.trim());
    const result = list.addWithDetails(items);
    if (result.added || result.existing) input.value = '';
    renderList();
    status.textContent = [
      result.added ? result.added+' '+(result.added===1?'artículo añadido.':'artículos añadidos.') : '',
      result.existing ? result.existing+' ya en la libreta.' : '',
      result.overLimit ? 'La libreta admite hasta 100 artículos.' : '',
    ].filter(Boolean).join(' ') || 'Escribe al menos un artículo.';
    input.focus();
  });
  for (const button of page.querySelectorAll('[data-list-add]')) {
    button.addEventListener('click', () => {
      if (button.dataset.listOffer) {
        if (button.dataset.saved) {
          location.hash = 'mi-libreta';
          return;
        }
        if (list.saveOffer(JSON.parse(button.dataset.listOffer),button.dataset.listTarget)) {
          button.textContent = 'Oferta guardada · Ver libreta';
          button.dataset.saved = 'yes';
          track('bori_aguzao_offer_saved',{method:'product_search'});
        } else button.textContent = 'La libreta está llena';
        return;
      }
      const added = list.add([button.dataset.listAdd],button.dataset.listNote);
      renderList();
      button.textContent = added ? 'Añadido a tu lista' : 'Ver mi lista';
      if (!added) location.hash = 'mi-libreta';
    });
  }
  function showOffers(results) {
    offersResults.replaceChildren();
    const groups = new Map();
    for (const match of results.links) {
      const {shoppingGroup,shoppingOffer:offer} = match;
      if (!groups.has(shoppingGroup)) {
        text(offersResults,'h3',shoppingGroup);
        const group = text(offersResults,'div','');
        group.className = 'shoppers-grid';
        groups.set(shoppingGroup,group);
      }
      const card = text(groups.get(shoppingGroup),'article','');
      card.className = 'shopper';
      text(card,'h4',offer?.name || shoppingGroup);
      text(card,'p',offer ? list.offerText(offer) : match.detail);
      if (offer) {
        const button = text(card,'button','Guardar esta oferta');
        button.className = 'ba-secondary';
        button.type = 'button';
        button.addEventListener('click',()=>{
          const saved = list.saveOffer(offer,shoppingGroup);
          button.textContent = saved ? 'Oferta guardada' : 'La libreta está llena';
          if (saved) track('bori_aguzao_offer_saved',{method:'notebook'});
        });
      }
      shopperLink(card,match.href,'Ver shopper',match.shopperId);
    }
  }

  async function findOffers(items,method) {
      if (searching || !items.length) return;
      searching = true;
      updateCount();
      offersResults.replaceChildren();
      offersStatus.textContent = 'Buscando precios vigentes…';
      offersStatus.focus();
      const town = offersForm.elements.pueblo.value;
      try {
        const response = await fetch('/api/bori-aguzao/ofertas',{
          method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify({items,town}),signal:AbortSignal.timeout(14000),
        });
        if (!response.ok) throw new Error();
        const data = await response.json();
        offersStatus.textContent = data.indexedStores?.length ? data.reply : 'Todavía no hay precios vigentes verificados para esta zona.';
        showOffers(data);
        if (!data.found) {
          const fallback = text(offersResults,'a','Ver shoppers oficiales de tu zona');
          fallback.className = 'ba-secondary';
          fallback.href = '#shoppers';
        }
        track('bori_aguzao_notebook_search',{result:data.found ? 'found' : data.indexedStores?.length ? 'empty' : 'no_coverage',method});
      } catch {
        offersStatus.textContent = 'No pudimos buscar los especiales. Tu lista sigue guardada.';
      } finally {
        searching = false;
        updateCount();
      }
  }

  if (offersForm) {
    offersForm.addEventListener('submit',event=>{
      event.preventDefault();
      findOffers(pending().map(item=>item.name),'list');
    });
  }

  pdf.addEventListener('click',async () => {
    pdf.disabled = true;
    status.textContent = 'Preparando el PDF…';
    try {
      const response = await fetch('/bori-aguzao/libreta.pdf',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({items:list.read().map(item=>({
          ...item,note:[list.offerText(item.offer),item.note].filter(Boolean).join(' · '),
        }))}),signal:AbortSignal.timeout(15000)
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
    if (askNayeli) {
      askNayeli.hidden = false;
      askNayeli.addEventListener('click',()=>dispatchEvent(new CustomEvent('pb-aguzao-ask-nayeli',{
        detail:{town:offersForm.elements.pueblo.value},
      })));
    }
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
