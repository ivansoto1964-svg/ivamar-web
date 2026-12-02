(() => {
  const form = document.querySelector('[data-compare-form]');
  if (!form || !window.pbAguzaoList) return;
  const result = document.querySelector('[data-compare-result]');
  const status = document.querySelector('[data-compare-status]');
  const submit = form.querySelector('[type=submit]');
  const sample = form.querySelector('[data-compare-sample]');
  const zone = form.closest('.aguzao').dataset.zone || 'all';
  const address = form.elements.address;
  const locate = form.querySelector('[data-use-location]');
  const locationStatus = form.querySelector('[data-location-status]');
  let position = null;
  let locationRequest = 0;

  if (navigator.geolocation) {
    locate.hidden = false;
    locate.addEventListener('click',()=>{
      const request = ++locationRequest;
      locate.disabled = true;
      result.replaceChildren();
      status.textContent = '';
      locationStatus.textContent = 'Buscando tu ubicación…';
      navigator.geolocation.getCurrentPosition(({coords})=>{
        if (request!==locationRequest) return;
        locate.disabled = false;
        const {latitude,longitude} = coords;
        if (latitude<17.7 || latitude>18.65 || longitude<-67.99 || longitude>-65.15) {
          position = null;
          locationStatus.textContent = 'El comparador usa puntos de salida en Puerto Rico. Escribe una dirección en la isla.';
          return;
        }
        position = {latitude:Number(latitude.toFixed(4)),longitude:Number(longitude.toFixed(4))};
        address.value = '';
        locationStatus.textContent = 'Ubicación detectada. Se usará como punto de salida.';
      },()=>{
        if (request!==locationRequest) return;
        position = null;
        locate.disabled = false;
        locationStatus.textContent = 'No pudimos obtener tu ubicación. Puedes escribir tu dirección.';
      },{enableHighAccuracy:false,timeout:10000,maximumAge:0});
    });
  }
  address.addEventListener('input',()=>{
    ++locationRequest;
    position = null;
    locate.disabled = false;
    locationStatus.textContent = '';
    result.replaceChildren();
    status.textContent = '';
  });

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

  function addRoute(text,href,method,parent,privateOrigin) {
    // Buttons keep personal origins out of automatic outbound-link analytics.
    if (privateOrigin) {
      const button = element('button',text,parent);
      button.type = 'button';
      button.className = 'ba-secondary';
      button.addEventListener('click',()=>{
        window.open(href,'_blank','noopener,noreferrer');
        if (typeof window.gtag==='function') window.gtag('event','bori_aguzao_route_open',{method,region:'pr',zone});
      });
      return;
    }
    const route = link(text,href,parent);
    route.dataset.pbEvent = 'bori_aguzao_route_open';
    route.dataset.pbMethod = method;
  }

  function chooseStop() {
    const market = form.elements.destination.selectedOptions[0].dataset.market;
    const options = [...form.elements.stop.options];
    options.forEach(option=>{ option.disabled = option.dataset.market===market; });
    if (form.elements.stop.selectedOptions[0]?.disabled) {
      form.elements.stop.value = options.find(option=>!option.disabled).value;
    }
  }

  function render(data,origin) {
    result.replaceChildren();
    element('h3',data.recommendStop ? 'La parada podría convenirte' : 'Tu compra por sucursal',result);
    if (typeof origin==='string') {
      element('p','Ejemplo desde la plaza de '+(origin==='arecibo'?'Arecibo':'Hatillo')+'.',result);
    }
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
    const privateOrigin = typeof origin==='object';
    addRoute('Ver ruta directa',data.directRoute,'direct',routes,privateOrigin);
    if (data.splitRoute) {
      addRoute('Ver ruta con parada',data.splitRoute,'stop',routes,privateOrigin);
    }

    const group = (title,rows,field)=>{
      if (!rows.length) return;
      element('h4',title,result);
      const list = element('ul','',result);
      for (const row of rows) {
        const offer = row[field];
        const item = element('li',`${row.name} · ${offer.price} por ${row.unit}${row.quantity!==1?` × ${row.quantity} = ${offer.subtotal}`:''}`,list);
        const source = element('small',`Vigente hasta el ${new Intl.DateTimeFormat('es-PR',{dateStyle:'medium',timeZone:'UTC'}).format(new Date(offer.end+'T12:00:00Z'))}${offer.terms?' · '+offer.terms:''} · `,item);
        const shopper = element('a','Ver shopper',source);
        const params = new URLSearchParams({shopper:offer.shopperId});
        if (zone!=='all') params.set('pueblo',zone);
        shopper.href = '/bori-aguzao?'+params+'#visor-shopper';
        shopper.dataset.shopperView = '';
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
    if (locate.disabled) {
      status.textContent = 'Espera a que se confirme tu ubicación.';
      return;
    }
    const typedAddress = address.value.trim();
    if (typedAddress && typedAddress.length<3) {
      status.textContent = 'Escribe una dirección o un punto de referencia en Puerto Rico.';
      address.focus();
      return;
    }
    const origin = position || (typedAddress ? {address:typedAddress} : method==='example' ? sample.dataset.sampleOrigin : null);
    if (!origin) {
      status.textContent = 'Usa tu ubicación o escribe una dirección para comparar tu ruta.';
      address.focus();
      return;
    }
    const fields = Object.fromEntries(new FormData(form));
    delete fields.address;
    fields.maxMinutes = Number(fields.maxMinutes);
    fields.extraCost = Number(fields.extraCost);
    submit.disabled = sample.disabled = address.disabled = locate.disabled = true;
    status.textContent = 'Comparando precios y ruta…';
    try {
      const response = await fetch('/api/bori-aguzao/comparar',{
        method:'POST',headers:{'Content-Type':'application/json'},
        body:JSON.stringify({...fields,origin,items}),signal:AbortSignal.timeout(14000),
      });
      if (!response.ok) throw new Error();
      const data = await response.json();
      render(data,origin);
      if (typeof window.gtag === 'function') window.gtag('event','bori_aguzao_compare_result',{has_comparison:Boolean(data.comparable),method,zone});
      status.textContent = data.comparable ? 'Comparación lista.' : 'No se encontraron precios comparables.';
    } catch {
      status.textContent = 'No pudimos comparar tu compra ahora mismo. Intenta nuevamente.';
    } finally { submit.disabled = sample.disabled = address.disabled = locate.disabled = false; }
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
