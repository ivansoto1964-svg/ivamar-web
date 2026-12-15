const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const TYPES = new Set(['direct', 'affiliate', 'internal']);
const STATUSES = new Set(['draft', 'active', 'inactive', 'archived']);
const VERTICALS = new Set(['general', 'retail', 'travel', 'internal']);
const BILLING_MODELS = new Set(['none', 'flat', 'monthly', 'cpm', 'cpc', 'affiliate']);
const PAYMENT_STATUSES = new Set(['not_applicable', 'pending_invoice', 'invoiced', 'partially_paid', 'paid', 'overdue', 'void']);
const TYPE_RANK = { direct:3, affiliate:2, internal:1 };
const PLACEMENT_CATALOG = [
  {id:'home.after_hero',section:'home',sectionLabel:'Portada',label:'Debajo del hero'},
  {id:'home.middle',section:'home',sectionLabel:'Portada',label:'Zona intermedia'},
  {id:'home.before_footer',section:'home',sectionLabel:'Portada',label:'Antes del footer'},
  {id:'blog.top',section:'blog',sectionLabel:'El Balcón',label:'Debajo del encabezado'},
  {id:'blog.inline_1',section:'blog',sectionLabel:'El Balcón',label:'Dentro del artículo 1'},
  {id:'blog.inline_2',section:'blog',sectionLabel:'El Balcón',label:'Dentro del artículo 2'},
  {id:'latest.top',section:'latest',sectionLabel:'Lo más reciente',label:'Debajo del encabezado'},
  {id:'latest.inline_1',section:'latest',sectionLabel:'Lo más reciente',label:'Dentro de publicación 1'},
  {id:'latest.inline_2',section:'latest',sectionLabel:'Lo más reciente',label:'Dentro de publicación 2'},
  {id:'turistiando.top',section:'turistiando',sectionLabel:'Turistiando',label:'Debajo del encabezado'},
  {id:'turistiando.inline_1',section:'turistiando',sectionLabel:'Turistiando',label:'Dentro del artículo 1'},
  {id:'turistiando.inline_2',section:'turistiando',sectionLabel:'Turistiando',label:'Dentro del artículo 2'},
  {id:'artisan.after_profile',section:'artisan',sectionLabel:'Perfil de artesano',label:'Después del perfil y sus herramientas'}
];
const PLACEMENTS = new Set(PLACEMENT_CATALOG.map(item => item.id));
const SECTIONS = new Set(PLACEMENT_CATALOG.map(item => item.section));
const IMAGE_TYPES = [
  { mime:'image/jpeg', ext:'jpg', test:buffer => buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
  { mime:'image/png', ext:'png', test:buffer => buffer.slice(0,8).equals(Buffer.from([0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a])) },
  { mime:'image/webp', ext:'webp', test:buffer => buffer.slice(0,4).toString() === 'RIFF' && buffer.slice(8,12).toString() === 'WEBP' }
];

function cleanText(value, max = 500) {
  return String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0,max);
}

function cleanList(value, allowed, max = 30) {
  const items = Array.isArray(value) ? value : String(value || '').split(',');
  return [...new Set(items.map(item => cleanText(item,80)).filter(item => item && (!allowed || allowed.has(item))))].slice(0,max);
}

function safeDestination(value, type) {
  const raw = String(value || '').trim();
  if (type === 'internal' && /^\/[a-z0-9/_?&=.%+#-]*$/i.test(raw) && !raw.startsWith('//')) return raw;
  let url;
  try { url = new URL(raw); } catch (_) { throw new Error('Incluye un enlace de destino válido.'); }
  if (url.protocol !== 'https:') throw new Error('El enlace de destino debe usar HTTPS.');
  url.username = '';
  url.password = '';
  return url.toString();
}

function safeImage(value) {
  const raw = String(value || '').trim();
  if (/^\/media\/pb-ads\/[a-f0-9-]+\.(?:jpg|png|webp)$/i.test(raw)) return raw;
  if (/^\/img\/[a-z0-9/_-]+\.(?:jpg|jpeg|png|webp)$/i.test(raw)) return raw;
  throw new Error('Sube un banner JPG, PNG o WebP para servirlo directamente desde Planeta Boricua.');
}

function artisanEligible(campaign) {
  return campaign?.type === 'internal' || campaign?.vertical === 'travel';
}

function isoDate(value, label) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) throw new Error(`${label} no es válida.`);
  return date.toISOString();
}

function dateOnly(value, label) {
  const text = cleanText(value,10);
  if (!text) return '';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text) || Number.isNaN(new Date(`${text}T00:00:00Z`).getTime())) throw new Error(`${label} no es válida.`);
  return text;
}

function money(value, label) {
  if (value === '' || value == null) return 0;
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0 || amount > 10000000) throw new Error(`${label} debe ser una cantidad válida mayor o igual a cero.`);
  return Number(amount.toFixed(2));
}

function validateCampaign(input, current = null) {
  const type = cleanText(input.type,20);
  const status = cleanText(input.status,20);
  if (!TYPES.has(type)) throw new Error('Selecciona un tipo de campaña válido.');
  if (!STATUSES.has(status)) throw new Error('Selecciona un estado válido.');
  const internalName = cleanText(input.internalName,120);
  const headline = cleanText(input.headline,140);
  const description = cleanText(input.description,240);
  const cta = cleanText(input.cta || current?.cta || 'Conocer más',60);
  const imageAlt = cleanText(input.imageAlt,180);
  if (!internalName || !headline || !cta || !imageAlt) throw new Error('Completa nombre interno, titular, CTA y texto alternativo.');
  const requestedVertical = cleanText(input.vertical || current?.vertical || (type === 'internal' ? 'internal' : 'general'),20);
  const vertical = type === 'internal' ? 'internal' : requestedVertical;
  if (!VERTICALS.has(vertical)) throw new Error('Selecciona una clasificación de inventario válida.');
  const startsAt = isoDate(input.startsAt, 'La fecha de inicio');
  const endsAt = isoDate(input.endsAt, 'La fecha de finalización');
  if (startsAt && endsAt && new Date(endsAt) <= new Date(startsAt)) throw new Error('La fecha final debe ser posterior al inicio.');
  const sections = cleanList(input.sections, SECTIONS);
  const placements = cleanList(input.placements, PLACEMENTS);
  if (!sections.length || !placements.length) throw new Error('Selecciona por lo menos una sección y una posición.');
  if (placements.some(item => !sections.includes(item.split('.')[0]))) throw new Error('Cada posición debe pertenecer a una sección seleccionada.');
  if (sections.includes('artisan') && !artisanEligible({type,vertical})) throw new Error('Los perfiles de artesanos solo aceptan promociones internas o campañas de viajes.');
  const now = new Date().toISOString();
  const billingModel = cleanText(input.billingModel ?? current?.billingModel ?? 'none',30);
  const paymentStatus = cleanText(input.paymentStatus ?? current?.paymentStatus ?? 'not_applicable',30);
  if (!BILLING_MODELS.has(billingModel)) throw new Error('Selecciona un modelo de cobro válido.');
  if (!PAYMENT_STATUSES.has(paymentStatus)) throw new Error('Selecciona un estado de pago válido.');
  return {
    ...(current?.placementsMigrated ? {placementsMigrated:true} : {}),
    ...(current?.creativeMigrated ? {creativeMigrated:true} : {}),
    ...(current?.brandMigrated ? {brandMigrated:true} : {}),
    id:current?.id || `pbad-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    internalName,
    headline,
    description,
    cta,
    image:safeImage(input.image || current?.image || ''),
    imageAlt,
    destinationUrl:safeDestination(input.destinationUrl, type),
    type,
    vertical,
    status,
    startsAt,
    endsAt,
    sections,
    categories:cleanList(input.categories,null,40),
    placements,
    priority:Math.max(0,Math.min(100,Number.parseInt(input.priority,10) || 0)),
    advertiser:cleanText(input.advertiser,120),
    affiliateNetwork:cleanText(input.affiliateNetwork,80),
    billingModel,
    currency:'USD',
    rateAmount:money(input.rateAmount ?? current?.rateAmount, 'La tarifa'),
    agreedAmount:money(input.agreedAmount ?? current?.agreedAmount, 'El importe acordado'),
    invoiceNumber:cleanText(input.invoiceNumber ?? current?.invoiceNumber,80),
    paymentStatus,
    invoiceDate:dateOnly(input.invoiceDate ?? current?.invoiceDate, 'La fecha de factura'),
    dueDate:dateOnly(input.dueDate ?? current?.dueDate, 'La fecha de vencimiento'),
    paidAt:dateOnly(input.paidAt ?? current?.paidAt, 'La fecha de pago'),
    amountPaid:money(input.amountPaid ?? current?.amountPaid, 'El ingreso confirmado'),
    commercialNotes:cleanText(input.commercialNotes ?? current?.commercialNotes,500),
    excludedArtisanCategories:cleanList(input.excludedArtisanCategories,null,40),
    createdAt:current?.createdAt || now,
    updatedAt:now
  };
}

function disclosure(campaign) {
  if (campaign.type === 'affiliate') return 'Publicidad · Enlace afiliado';
  if (campaign.type === 'internal') return 'Promoción de Planeta Boricua';
  return 'Publicidad';
}

function wordCount(html) {
  return String(html || '').replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,' ').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ').replace(/&(?:nbsp|amp|quot|#\d+);/gi,' ').trim().split(/\s+/).filter(Boolean).length;
}

function createPBAds(options = {}) {
  const liveDir = options.liveDir || process.env.PB_ADS_DIR || '/data/pb-ads';
  const seedFile = options.seedFile || path.join(__dirname,'../../data/pb-ads/campaigns.json');
  const campaignsFile = path.join(liveDir,'campaigns.json');
  const metricsFile = path.join(liveDir,'metrics.json');
  const mediaDir = path.join(liveDir,'media');
  let cache = { stamp:-1, items:[] };

  function ensureDir() { fs.mkdirSync(liveDir,{recursive:true}); }
  function sourceFile() { return fs.existsSync(campaignsFile) ? campaignsFile : seedFile; }
  function read() {
    const file = sourceFile();
    try {
      const stamp = fs.statSync(file).mtimeMs;
      if (cache.stamp === stamp) return cache.items;
      const parsed = JSON.parse(fs.readFileSync(file,'utf8'));
      cache = {stamp,items:Array.isArray(parsed) ? parsed : []};
    } catch (_) { cache = {stamp:0,items:[]}; }
    return cache.items;
  }
  function write(items) {
    ensureDir();
    const temp = `${campaignsFile}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(temp,JSON.stringify(items,null,2));
    fs.renameSync(temp,campaignsFile);
    cache = {stamp:-1,items:[]};
    return read();
  }
  function list() { return read().map(item => ({...item,disclosure:disclosure(item)})); }
  function save(input, id = '') {
    const items = read().slice();
    const index = id ? items.findIndex(item => item.id === id) : -1;
    if (id && index < 0) return null;
    const saved = validateCampaign(input,index >= 0 ? items[index] : null);
    if (index >= 0) items[index] = saved; else items.push(saved);
    write(items);
    return saved;
  }
  function importCampaigns(batch,{previousPlacements,previousCreatives,previousBrands} = {}) {
    if (!Array.isArray(batch) || batch.length < 1 || batch.length > 100) {
      throw new Error('El archivo debe contener entre 1 y 100 campañas.');
    }
    // Read from disk without the public serving fallback. An unreadable store
    // must never be replaced by a fresh batch.
    const items = JSON.parse(fs.readFileSync(sourceFile(),'utf8'));
    if (!Array.isArray(items)) throw new Error('El archivo de campañas no es válido.');
    const existing = new Map(items.map((item,index) => [item.id,index]));
    const seen = new Set();
    const added = [];
    const skipped = [];
    let migrated = 0;
    for (const [index,input] of batch.entries()) {
      try {
        const id = input?.id;
        if (typeof id !== 'string' || !/^pbad-[a-z0-9-]{1,75}$/.test(id)) {
          throw new Error('Usa un identificador pbad- seguido de letras minúsculas, números o guiones.');
        }
        if (seen.has(id)) throw new Error('El identificador está repetido en el archivo.');
        seen.add(id);
        const previousCreative = previousCreatives?.[id];
        const previousBrand = previousBrands?.[id];
        if (existing.has(id)) {
          skipped.push(id);
          const index = existing.get(id);
          const current = items[index];
          const movePlacements = previousPlacements && !current.placementsMigrated;
          const refreshCreative = previousCreative && !current.creativeMigrated;
          const refreshBrand = previousBrand && !current.brandMigrated;
          if (movePlacements || refreshCreative || refreshBrand) {
            const updated = {...current};
            if (movePlacements) {
              updated.placementsMigrated = true;
              const usesDefault = current.placements?.length === previousPlacements.length &&
                previousPlacements.every(placement => current.placements.includes(placement));
              if (usesDefault) {
                updated.placements = input.placements.filter(placement => current.sections?.includes(placement.split('.')[0]));
                updated.updatedAt = new Date().toISOString();
              }
            }
            if (refreshCreative) {
              updated.creativeMigrated = true;
              // Keep an administrator's chosen image, copy and alt text.
              for (const field of ['image','imageAlt','headline','cta']) {
                if (current[field] !== previousCreative[field] ||
                    (field === 'imageAlt' && current.image !== previousCreative.image)) continue;
                updated[field] = field === 'image' ? safeImage(input[field]) : input[field];
                if (updated[field] !== current[field]) updated.updatedAt = new Date().toISOString();
              }
            }
            if (refreshBrand) {
              updated.brandMigrated = true;
              for (const [field,length] of [['internalName',120],['description',240]]) {
                if (current[field] !== previousBrand[field]) continue;
                updated[field] = cleanText(input[field],length);
                if (updated[field] !== current[field]) updated.updatedAt = new Date().toISOString();
              }
            }
            items[index] = updated;
            migrated += 1;
          }
          continue;
        }
        added.push(validateCampaign(input,{id,placementsMigrated:!!previousPlacements,creativeMigrated:!!previousCreative,brandMigrated:!!previousBrand}));
      } catch (error) {
        throw new Error(`Campaña ${index + 1}: ${error.message}`);
      }
    }
    if (added.length || migrated) write([...items,...added]);
    return {added:added.map(item => item.id),skipped};
  }
  function setStatus(id,status) {
    if (!['active','inactive'].includes(status)) throw new Error('Estado no válido.');
    const items = read().slice();
    const index = items.findIndex(item => item.id === id);
    if (index < 0) return null;
    if (items[index].status === 'archived') throw new Error('Una campaña archivada no puede reactivarse.');
    items[index] = {...items[index],status,updatedAt:new Date().toISOString()};
    write(items);
    return items[index];
  }
  function remove(id) {
    const items = read().slice();
    const index = items.findIndex(item => item.id === id);
    if (index < 0) return false;
    items[index] = {...items[index],status:'archived',updatedAt:new Date().toISOString()};
    write(items);
    return true;
  }
  function select(context = {}) {
    const now = context.now ? new Date(context.now) : new Date();
    const section = cleanText(context.section,40);
    const placement = cleanText(context.placement,80);
    const category = cleanText(context.category,80).toLowerCase();
    const artisanCategory = cleanText(context.artisanCategory,80).toLowerCase();
    const excluded = new Set(context.excludeIds || []);
    const excludeCampaigns = context.excludeCampaigns || [];
    const preferred = new Set(context.preferredIds || []);
    const eligible = read().filter(item => {
      if (excluded.has(item.id) || item.status !== 'active') return false;
      if (excludeCampaigns.some(previous => previous.id === item.id || previous.image === item.image || previous.destinationUrl === item.destinationUrl)) return false;
      if (item.startsAt && now < new Date(item.startsAt)) return false;
      if (item.endsAt && now >= new Date(item.endsAt)) return false;
      if (!item.sections?.includes(section) || !item.placements?.includes(placement)) return false;
      if (section === 'artisan' && !artisanEligible(item)) return false;
      if (item.categories?.length && !item.categories.some(value => value.toLowerCase() === category)) return false;
      if (section === 'artisan' && artisanCategory && item.excludedArtisanCategories?.some(value => value.toLowerCase() === artisanCategory)) return false;
      return true;
    });
    eligible.sort((a,b) => (TYPE_RANK[b.type]-TYPE_RANK[a.type]) || (Number(b.priority)-Number(a.priority)) || a.id.localeCompare(b.id));
    if (!eligible.length) return null;
    const topRank = TYPE_RANK[eligible[0].type];
    // Preserve the commercial order (direct > affiliate > internal), but rotate
    // through every eligible campaign in the winning type. Previously only
    // campaigns tied at the exact highest priority could ever appear, which
    // made a small group of PB Ads repeat indefinitely.
    const pool = eligible.filter(item => TYPE_RANK[item.type] === topRank);
    const key = `${context.pageSlug || ''}|${placement}|${now.toISOString().slice(0,13)}`;
    const hash = crypto.createHash('sha256').update(key).digest().readUInt32BE(0);
    const weighted = pool.map(item => {
      const relevant = preferred.has(item.id) || (context.preferTravel && item.vertical === 'travel');
      return {item,weight:Math.max(1,(Number(item.priority)||0) + 1) * (relevant ? 5 : 1)};
    });
    const totalWeight = weighted.reduce((sum,entry) => sum + entry.weight,0);
    let ticket = hash % totalWeight;
    const chosen = weighted.find(entry => {
      ticket -= entry.weight;
      return ticket < 0;
    })?.item || pool[0];
    return {...chosen,disclosure:disclosure(chosen)};
  }
  function findActive(id) {
    const item = read().find(campaign => campaign.id === id);
    if (!item || item.status !== 'active') return null;
    const now = new Date();
    if ((item.startsAt && now < new Date(item.startsAt)) || (item.endsAt && now >= new Date(item.endsAt))) return null;
    return item;
  }
  function saveImageData(dataUrl) {
    const match = String(dataUrl || '').match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
    if (!match) throw new Error('La imagen debe ser JPG, PNG o WebP.');
    const buffer = Buffer.from(match[2],'base64');
    if (!buffer.length || buffer.length > 750*1024) throw new Error('El banner no puede superar 750 KB.');
    const type = IMAGE_TYPES.find(item => item.mime === match[1] && item.test(buffer));
    if (!type) throw new Error('El contenido del archivo no coincide con una imagen permitida.');
    fs.mkdirSync(mediaDir,{recursive:true});
    const name = `${crypto.createHash('sha256').update(buffer).digest('hex').slice(0,24)}.${type.ext}`;
    const full = path.join(mediaDir,name);
    if (!fs.existsSync(full)) fs.writeFileSync(full,buffer,{flag:'wx'});
    return `/media/pb-ads/${name}`;
  }
  function recordMetric(id,event,context = {}) {
    if (!['impression','click'].includes(event) || !findActive(id)) return false;
    ensureDir();
    let metrics = {};
    try { metrics = JSON.parse(fs.readFileSync(metricsFile,'utf8')); } catch (_) {}
    if (!metrics || Array.isArray(metrics) || typeof metrics !== 'object') metrics = {};
    const day = new Date().toISOString().slice(0,10);
    metrics[day] ||= {};
    metrics[day][id] ||= {impressions:0,clicks:0,placements:{}};
    metrics[day][id][event === 'click' ? 'clicks' : 'impressions'] += 1;
    const placement = cleanText(context.placement,80) || 'unknown';
    metrics[day][id].placements[placement] ||= {impressions:0,clicks:0};
    metrics[day][id].placements[placement][event === 'click' ? 'clicks' : 'impressions'] += 1;
    const temp = `${metricsFile}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(temp,JSON.stringify(metrics,null,2));
    fs.renameSync(temp,metricsFile);
    return true;
  }
  function summary(days = 30) {
    let metrics = {};
    try { metrics = JSON.parse(fs.readFileSync(metricsFile,'utf8')); } catch (_) {}
    const cutoff = new Date(); cutoff.setUTCHours(0,0,0,0); cutoff.setUTCDate(cutoff.getUTCDate()-Math.max(1,days)+1);
    const totals = new Map(list().map(item => [item.id,{id:item.id,name:item.internalName,status:item.status,type:item.type,impressions:0,clicks:0}]));
    for (const [day,campaigns] of Object.entries(metrics || {})) {
      if (new Date(`${day}T00:00:00Z`) < cutoff) continue;
      for (const [id,value] of Object.entries(campaigns || {})) {
        const row = totals.get(id) || {id,name:id,status:'unknown',type:'unknown',impressions:0,clicks:0};
        row.impressions += Number(value.impressions)||0;
        row.clicks += Number(value.clicks)||0;
        totals.set(id,row);
      }
    }
    return [...totals.values()].map(row => ({...row,ctr:row.impressions ? Number((row.clicks*100/row.impressions).toFixed(2)) : 0}));
  }
  function commercialSummary() {
    const rows = list().filter(item => item.status !== 'archived');
    const totals = rows.reduce((result,item) => {
      const agreed = Number(item.agreedAmount)||0;
      const paid = Number(item.amountPaid)||0;
      result.agreedAmount += agreed;
      result.confirmedRevenue += paid;
      result.outstanding += Math.max(agreed-paid,0);
      result[item.paymentStatus || 'not_applicable'] = (result[item.paymentStatus || 'not_applicable'] || 0) + 1;
      return result;
    },{campaigns:rows.length,agreedAmount:0,confirmedRevenue:0,outstanding:0});
    for (const key of ['agreedAmount','confirmedRevenue','outstanding']) totals[key] = Number(totals[key].toFixed(2));
    return totals;
  }
  function inventory(nowValue = new Date()) {
    const now = nowValue instanceof Date ? nowValue : new Date(nowValue);
    const campaigns = list().filter(item => item.status !== 'archived');
    let metrics = {};
    try { metrics = JSON.parse(fs.readFileSync(metricsFile,'utf8')); } catch (_) {}
    const cutoff = new Date(); cutoff.setUTCHours(0,0,0,0); cutoff.setUTCDate(cutoff.getUTCDate()-29);
    const placementMetrics = new Map();
    for (const [day,dayCampaigns] of Object.entries(metrics || {})) {
      if (new Date(`${day}T00:00:00Z`) < cutoff) continue;
      for (const values of Object.values(dayCampaigns || {})) {
        for (const [placement,counts] of Object.entries(values?.placements || {})) {
          const total = placementMetrics.get(placement) || {impressions:0,clicks:0};
          total.impressions += Number(counts?.impressions)||0;
          total.clicks += Number(counts?.clicks)||0;
          placementMetrics.set(placement,total);
        }
      }
    }
    const rows = PLACEMENT_CATALOG.map(slot => {
      const assigned = campaigns.filter(item => item.placements?.includes(slot.id));
      const live = assigned.filter(item => item.status === 'active'
        && (!item.startsAt || now >= new Date(item.startsAt))
        && (!item.endsAt || now < new Date(item.endsAt)));
      const future = assigned.filter(item => item.status === 'active' && item.startsAt && now < new Date(item.startsAt));
      const paused = assigned.filter(item => item.status === 'inactive');
      const status = live.length ? 'occupied' : future.length ? 'reserved' : paused.length ? 'paused' : 'available';
      const counts = placementMetrics.get(slot.id) || {impressions:0,clicks:0};
      return {...slot,status,campaigns:assigned.length,liveCampaigns:live.map(item => item.internalName),futureCampaigns:future.map(item => item.internalName),impressions:counts.impressions,clicks:counts.clicks,ctr:counts.impressions ? Number((counts.clicks*100/counts.impressions).toFixed(2)) : 0};
    });
    const totals = rows.reduce((result,row) => {
      result[row.status] += 1;
      return result;
    },{available:0,occupied:0,reserved:0,paused:0,total:rows.length});
    return {rows,totals};
  }
  function commercialCsv() {
    const metricRows = new Map(summary().map(item => [item.id,item]));
    const safe = value => {
      let text = String(value ?? '');
      if (/^[=+\-@]/.test(text)) text = `'${text}`;
      return `"${text.replace(/"/g,'""')}"`;
    };
    const headers = ['campaña','anunciante','tipo','estado','modelo_cobro','tarifa_usd','importe_acordado_usd','factura','estado_pago','fecha_factura','vence','fecha_pago','ingreso_confirmado_usd','impresiones_30_dias','clics_30_dias','ctr_30_dias','notas'];
    const rows = list().map(item => {
      const metric = metricRows.get(item.id) || {};
      return [item.internalName,item.advertiser,item.type,item.status,item.billingModel || 'none',item.rateAmount || 0,item.agreedAmount || 0,item.invoiceNumber,item.paymentStatus || 'not_applicable',item.invoiceDate,item.dueDate,item.paidAt,item.amountPaid || 0,metric.impressions || 0,metric.clicks || 0,metric.ctr || 0,item.commercialNotes].map(safe).join(',');
    });
    return [headers.map(safe).join(','),...rows].join('\n');
  }
  function resetMetrics(id) {
    const campaignId = cleanText(id,120);
    if (!campaignId || !list().some(item => item.id === campaignId)) return false;
    ensureDir();
    let metrics = {};
    try { metrics = JSON.parse(fs.readFileSync(metricsFile,'utf8')); } catch (_) {}
    if (!metrics || Array.isArray(metrics) || typeof metrics !== 'object') metrics = {};
    for (const campaigns of Object.values(metrics)) {
      if (campaigns && typeof campaigns === 'object') delete campaigns[campaignId];
    }
    const temp = `${metricsFile}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(temp,JSON.stringify(metrics,null,2));
    fs.renameSync(temp,metricsFile);
    return true;
  }
  return {list,save,importCampaigns,setStatus,remove,select,findActive,saveImageData,recordMetric,resetMetrics,summary,commercialSummary,commercialCsv,inventory,wordCount,mediaDir,placements:[...PLACEMENTS],sections:[...SECTIONS]};
}

module.exports = {createPBAds,validateCampaign,wordCount,disclosure,artisanEligible,TYPES,STATUSES,VERTICALS,BILLING_MODELS,PAYMENT_STATUSES,PLACEMENTS,PLACEMENT_CATALOG,SECTIONS};
