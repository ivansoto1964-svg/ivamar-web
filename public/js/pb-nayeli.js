(() => {
  const widget = document.querySelector('[data-nayeli]');
  if (!widget) return;
  const dialog = widget.querySelector('dialog');
  const launcher = widget.querySelector('.pb-nayeli-launch');
  const form = dialog.querySelector('form');
  const input = form.querySelector('textarea');
  const submit = form.querySelector('[type=submit]');
  const scroll = dialog.querySelector('.pb-nayeli-scroll');
  const messages = dialog.querySelector('.pb-nayeli-messages');
  const status = dialog.querySelector('.pb-nayeli-status');
  const history = [];
  let busy = false;
  let pendingShoppingItems = null;
  let previousShoppingItems;
  const onShoppingPage = widget.dataset.nayeli === 'aguzao';
  const language = window.pbNayeliShoppingLanguage;
  const pageUrl = new URL(location.href);
  const region = pageUrl.pathname.endsWith('/florida-central') ? 'fl' : 'pr';
  const areaKey = 'pb-nayeli-shopping-area-' + region;
  const places = onShoppingPage ? Array.from(document.getElementById('aguzao-area')?.options || [])
    .filter(option=>option.value)
    .map(option=>({label:option.text,area:{slug:option.value,region}})) : [];
  places.push({label:'Puerto Rico',area:{slug:'todo-pr',region:'pr'}},
    {label:'Florida Central',area:{slug:'todo-fl',region:'fl'}});
  let shoppingArea = null;
  if (onShoppingPage) {
    const selected = pageUrl.searchParams.get(region==='fl'?'zona':'pueblo') || document.getElementById('aguzao-area')?.value;
    let remembered;
    try { remembered = window.localStorage?.getItem(areaKey); } catch {}
    if (selected || remembered) shoppingArea = {slug:selected || remembered,region};
  }

  function measure(name) {
    if (typeof window.gtag === 'function') window.gtag('event',name,{section:widget.dataset.nayeli});
  }

  function link(container,label,href,affiliate) {
    const url = new URL(href,location.href);
    if ((url.protocol!=='https:' && url.origin!==location.origin) || url.username || url.password) return;
    const a = document.createElement('a');
    a.textContent = label;
    a.href = url.href;
    if (url.origin!==location.origin) {
      a.target = '_blank';
      a.rel = 'noopener';
    }
    if (affiliate) a.rel = (a.rel+' sponsored').trim();
    a.addEventListener('click',()=>{
      measure('nayeli_result_click');
      if (url.origin===location.origin && url.pathname===location.pathname && url.hash) dialog.close();
    });
    container.append(a);
  }

  function show(role,text,result) {
    const item = document.createElement('div');
    item.className = 'pb-nayeli-message '+role;
    if (!result) item.textContent = text;
    else {
      const allowed = new Set([...(result.allowedPaths || []),'https://chatgpt.com/']);
      const used = new Set();
      const pattern = /\*\*([^*\n]+)\*\*|\[([^\]\n]+)\]\\?\(\s*([^()\s\\]+)\s*\\?\)/g;
      let end = 0;
      for (const match of text.matchAll(pattern)) {
        const [part,bold,label,value] = match;
        item.append(text.slice(end,match.index));
        if (bold) {
          const strong = document.createElement('strong');
          strong.textContent = bold;
          item.append(strong);
        } else {
          const href = value.replace(/^https:\/\/(?:www\.)?masboricuaqueunmofongo\.com(?=\/)/,'');
          if (allowed.has(href) && !used.has(href)) {
            link(item,label,href);
            used.add(href);
          } else item.append(label);
        }
        end = match.index+part.length;
      }
      item.append(text.slice(end));
      if (result.links?.length) {
        const list = document.createElement('ul');
        list.className = 'pb-nayeli-links';
        let previousGroup;
        for (const value of result.links) {
          const row = document.createElement('li');
          if (value.shoppingGroup && value.shoppingGroup!==previousGroup) {
            const title = document.createElement('strong');
            title.textContent = value.shoppingGroup;
            row.append(title,document.createElement('br'));
          }
          previousGroup = value.shoppingGroup;
          link(row,value.label,value.href,value.affiliate);
          const detail = [value.detail,value.attribution,value.affiliate?'Enlace de afiliado · PB puede recibir una comisión':''].filter(Boolean).join(' · ');
          if (detail) {
            const small = document.createElement('small');
            small.textContent = detail;
            row.append(small);
          }
          if (value.shoppingItem && window.pbAguzaoList) {
            const add = document.createElement('button');
            add.type = 'button';
            add.className = 'pb-nayeli-list-add';
            add.textContent = 'Añadir a mi lista';
            add.addEventListener('click',()=>{
              const added = value.shoppingOffer
                ? window.pbAguzaoList.saveOffer(value.shoppingOffer,value.shoppingGroup || value.shoppingItem)
                : window.pbAguzaoList.add([value.shoppingItem]);
              dispatchEvent(new Event('pb-aguzao-list-updated'));
              if (added) measure('nayeli_shopping_list');
              add.textContent = added ? 'Añadido a mi lista' : 'Ya está en tu lista o alcanzaste el máximo';
              add.disabled = true;
            });
            row.append(add);
          }
          list.append(row);
        }
        item.append(list);
      }
      if (result.mapSource) {
        const source = document.createElement('small');
        source.className = 'pb-nayeli-source';
        source.translate = false;
        source.textContent = 'Google Maps';
        item.append(source);
      }
    }
    messages.append(item);
    scroll.scrollTop = scroll.scrollHeight;
  }

  launcher.addEventListener('click',()=>{
    dialog.showModal();
    measure('nayeli_open');
  });
  if (onShoppingPage) addEventListener('pb-aguzao-ask-nayeli',event=>{
    shoppingArea = {slug:event.detail.town || 'todo-pr',region:'pr'};
    launcher.click();
    if (busy) return;
    input.value = 'Busca especiales para mi lista';
    form.requestSubmit();
  });
  dialog.querySelector('.pb-nayeli-close').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>launcher.focus());
  for (const button of dialog.querySelectorAll('[data-nayeli-example]')) {
    button.addEventListener('click',()=>{
      if (busy) return;
      input.value = button.textContent;
      input.focus();
    });
  }
  function addToShoppingList(message) {
    const list = window.pbAguzaoList;
    if (!list) return null;
    const parsed = language.parseList(message,{onShoppingPage,places});
    if (!parsed) return null;
    const {items,area} = parsed;
    if (area) shoppingArea = area;
    const {added,existing,overLimit} = list.addWithDetails(items);
    dispatchEvent(new Event('pb-aguzao-list-updated'));
    show('user',message);
    const confirmation = [
      added ? `¡Listo! Añadí ${added} ${added===1?'artículo':'artículos'} a tu libreta.` : '',
      existing ? `${existing} ya ${existing===1?'estaba':'estaban'} en tu libreta.` : '',
      overLimit ? `Quedaron sin guardar ${overLimit} por el límite de 100 artículos.` : '',
      onShoppingPage && (existing || overLimit) ? `Voy a buscar especiales para ${items.length===1?'ese artículo':'los '+items.length+' artículos que me pediste'}.` : '',
    ].filter(Boolean).join(' ');
    show('assistant',confirmation, {
      links:[{label:'Ver mi lista',href:widget.dataset.nayeli==='aguzao'?'#mi-libreta':'/bori-aguzao#mi-libreta'}]
    });
    if (added) measure('nayeli_shopping_list');
    return items;
  }

  form.addEventListener('submit',async event=>{
    event.preventDefault();
    const message = input.value.trim();
    if (!message || busy) return;
    const text = language.normalize(message);
    if (pendingShoppingItems && /^(?:ok|okay|gracias|dale|perfecto|esta bien)$/.test(text)) {
      input.value = '';
      show('user',message);
      show('assistant','Dime tu municipio o escribe «Puerto Rico» para seguir con tu lista.');
      return;
    }
    const comparesNotebook = onShoppingPage && language.isBasketComparison(text);
    const addedItems = comparesNotebook ? null : addToShoppingList(message);
    const asksForNotebookPrices = onShoppingPage && /^(?:busca(?:me)?|ver|muestra(?:me)?) (?:los )?(?:especiales|precios|ofertas) (?:para|de) mi (?:lista|libreta)[.!?]*$/i.test(message);
    let shoppingItems;
    if (addedItems) {
      input.value = '';
      status.textContent = '';
      if (!onShoppingPage) return;
      shoppingItems = addedItems;
    } else if (asksForNotebookPrices || comparesNotebook) {
      shoppingItems = window.pbAguzaoList?.read().filter(item=>!item.checked).map(item=>item.name);
      if (asksForNotebookPrices && !shoppingItems?.length) {
        input.value = '';
        show('user',message);
        show('assistant','Tu libreta no tiene artículos pendientes. Dime qué necesitas comprar para empezar.');
        return;
      }
    } else if (pendingShoppingItems && !/[,;\n]/.test(message) && message.length<=75
      && !/\b(?:busca|busco|dime|necesito|quiero|que|hay|ofertas?|especiales?|shoppers?)\b/.test(text)) {
      shoppingItems = pendingShoppingItems;
    }
    pendingShoppingItems = null;
    if (shoppingItems && !shoppingArea && (addedItems || asksForNotebookPrices)) {
      pendingShoppingItems = shoppingItems;
      input.value = '';
      if (!addedItems) show('user',message);
      show('assistant','¿En qué municipio de Puerto Rico o ciudad de Florida quieres buscar esos especiales? También puedes decir «Puerto Rico».');
      return;
    }
    busy = true;
    submit.disabled = true;
    input.value = '';
    status.textContent = 'Nayeli está buscando…';
    if (!addedItems) show('user',message);
    measure('nayeli_question');
    try {
      const response = await fetch('/api/pb-nayeli',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({message,history:history.slice(-6),section:widget.dataset.nayeli,shoppingItems,previousShoppingItems:shoppingItems ? undefined : previousShoppingItems,shoppingArea}),signal:AbortSignal.timeout(25000)
      });
      const result = await response.json();
      if (!response.ok || !result.ok) throw new Error(result.error);
      show('assistant',result.reply,result);
      if (result.needsShoppingArea && shoppingItems) pendingShoppingItems = shoppingItems;
      else if (shoppingItems?.length) previousShoppingItems = shoppingItems;
      if (result.shoppingArea) {
        shoppingArea = result.shoppingArea;
        try { window.localStorage?.setItem('pb-nayeli-shopping-area-' + shoppingArea.region,shoppingArea.slug); } catch {}
      }
      history.push({role:'user',content:message},{role:'assistant',content:result.reply});
      if (history.length>6) history.splice(0,history.length-6);
      status.textContent = '';
    } catch (error) {
      if (shoppingItems && !shoppingArea) pendingShoppingItems = shoppingItems;
      status.textContent = error instanceof TypeError || error instanceof SyntaxError || error.name==='TimeoutError'
        ? 'No pude conectar. Intenta de nuevo en un ratito.' : error.message;
      if (!input.value) input.value = message;
    } finally {
      busy = false;
      submit.disabled = false;
    }
  });
})();
