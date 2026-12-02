(() => {
  const form = document.querySelector('[data-compare-form]');
  if (!form || !window.pbAguzaoList) return;
  const result = document.querySelector('[data-compare-result]');
  const status = document.querySelector('[data-compare-status]');
  const submit = form.querySelector('[type=submit]');
  const sample = form.querySelector('[data-compare-sample]');
  const zone = form.closest('.aguzao').dataset.zone || 'all';

  function element(tag,text,parent) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    parent.append(node);
    return node;
  }

  function link(text,href,parent) {
    const node = element('a',text,parent);
    node.href = href;
    node.target = '_blank';
    node.rel = 'noopener noreferrer';
    return node;
  }

  function chooseStop() {
    const market = form.elements.destination.selectedOptions[0].dataset.market;
    const options = [...form.elements.stop.options];
    options.forEach(option=>{ option.disabled = option.dataset.market===market; });
    if (form.elements.stop.selectedOptions[0]?.disabled) {
      form.elements.stop.value = options.find(option=>!option.disabled).value;
    }
  }

  function render(data) {
    result.replaceChildren();
    element('h3',data.recommendStop ? 'La parada podría convenirte' : 'Tu compra por sucursal',result);
    if (data.comparable) {
      const summary = element('div','',result);
      summary.className = 'ba-compare-summary';
      for (const [value,label] of [
        [data.savings,'Ahorro en productos'],
        [data.extraMinutes===null ? 'Sin estimado' : '+'+data.extraMinutes+' min','Desvío estimado'],
        [data.comparable+' de '+data.rows.length,'Artículos comparados'],
      ]) {
        const metric = element('p','',summary);
        element('strong',value,metric);
        element('small',label,metric);
      }
      element('p',`Comparación de ${data.comparable} de ${data.rows.length} artículos: ${data.directTotal} en ${data.main} frente a ${data.splitTotal} con las mejores ofertas de las dos tiendas.`,result);
      element('p',data.hasSavings ? 'El ahorro en productos es antes de gasolina e impuestos.' : 'En los artículos comparables, la segunda tienda no reduce el costo.',result);
      if (data.hasSavings) {
        if (data.hasGasCost) element('p','Ahorro después de la gasolina indicada: '+data.netSavings+'.',result);
        if (data.exceedsMax) element('p','El desvío supera tu límite de tiempo.',result);
      }
    } else {
      element('p','No hay precios comparables vigentes para estos artículos en ambas tiendas. A continuación ves los precios disponibles en cada una.',result);
    }
    const routes = element('div','',result);
    routes.className = 'ba-compare-routes';
    const direct = link('Ver ruta directa',data.directRoute,routes);
    direct.dataset.pbEvent = 'bori_aguzao_route_open';
    direct.dataset.pbMethod = 'direct';
    if (data.splitRoute) {
      const split = link('Ver ruta con parada',data.splitRoute,routes);
      split.dataset.pbEvent = 'bori_aguzao_route_open';
      split.dataset.pbMethod = 'stop';
    }

    const group = (title,rows,field)=>{
      if (!rows.length) return;
      element('h4',title,result);
      const list = element('ul','',result);
      for (const row of rows) {
        const offer = row[field];
        const item = element('li',`${row.name} · ${offer.price} por ${row.unit}${row.quantity!==1?` × ${row.quantity} = ${offer.subtotal}`:''}`,list);
        const source = element('small',`Vigente hasta el ${new Intl.DateTimeFormat('es-PR',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(offer.end+'T12:00:00Z'))}${offer.terms?' · '+offer.terms:''} · `,item);
        const shopper = link('Ver shopper',offer.source,source);
        shopper.dataset.pbEvent = 'bori_aguzao_shopper_open';
        shopper.dataset.pbMethod = 'compare';
      }
    };
    // Keep the route aligned with the recommendation. If the detour is
    // unverified or too long, show its lower prices as an alternative only.
    const atStop = data.rows.filter(row=>row.stop && (!row.direct || row.stop.total<row.direct.total));
    const atMain = data.rows.filter(row=>row.direct && (!data.recommendStop || !atStop.includes(row)));
    group((data.recommendStop?'Primera parada: ':'Precios en ')+data.other,atStop,'stop');
    group((data.recommendStop?'Destino: ':'Precios en ')+data.main,atMain,'direct');

    const missing = data.rows.filter(row=>!(row.direct && row.stop) && !row.reason);
    const duplicates = data.rows.filter(row=>row.reason);
    if (duplicates.length) element('p','Combina las cantidades de estos artículos repetidos en una sola línea: '+duplicates.map(row=>row.input).join(', ')+'.',result);
    if (missing.length) element('p','Fuera del total comparado porque falta precio en una o ambas tiendas: '+missing.map(row=>row.input).join(', ')+'.',result);
    element('small','Precios publicados en los circulares. El surtido puede variar por sucursal. Confirma disponibilidad antes de salir.',result);
  }

  async function compare(items, method) {
    result.replaceChildren();
    if (!items.length) {
      status.textContent = 'Añade artículos pendientes a tu libreta o prueba con tres artículos.';
      return;
    }
    const fields = Object.fromEntries(new FormData(form));
    fields.maxMinutes = Number(fields.maxMinutes);
    fields.extraCost = Number(fields.extraCost);
    submit.disabled = sample.disabled = true;
    status.textContent = 'Comparando precios y ruta…';
    try {
      const response = await fetch('/api/bori-aguzao/comparar',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...fields,items}),signal:AbortSignal.timeout(14000),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      render(data);
      if (typeof window.gtag === 'function') window.gtag('event','bori_aguzao_compare_result',{has_comparison:Boolean(data.comparable),method,zone});
      status.textContent = data.comparable ? 'Comparación lista.' : 'No se encontraron precios comparables.';
    } catch {
      status.textContent = 'No pudimos comparar tu compra ahora mismo. Intenta nuevamente.';
    } finally { submit.disabled = sample.disabled = false; }
  }

  form.elements.destination.addEventListener('change',chooseStop);
  form.addEventListener('invalid',event=>{
    const options = event.target.closest('details');
    if (options) options.open = true;
  },true);
  chooseStop();
  form.addEventListener('submit',event=>{
    event.preventDefault();
    compare(window.pbAguzaoList.read().filter(item=>!item.checked).map(item=>item.name),'notebook');
  });
  sample.addEventListener('click',()=>{
    if (form.reportValidity()) compare(['aceite vegetal','pernil','papas'],'example');
  });
})();
