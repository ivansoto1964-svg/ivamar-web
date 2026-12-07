'use strict';
const fs=require('node:fs'),path=require('node:path'),express=require('express'),crypto=require('node:crypto');
const sanitizeHtml=require('sanitize-html');
const siteAnalytics=require('./pb-site-analytics');
const {linkedTravelPosts}=require('./pb-travel-index');
const renderEditorialIndex=require('../views/pb-blog/index');
const renderEditorialPost=require('../views/pb-blog/post');
const travelBooking=require('./pb-travel-booking');
const english=require('./pb-viejeyers-english');
const {categorySlug}=require('../utils/pb-editorial');
const caribexMetrics=require('../../data/pb-caribex-metrics.json');
const caribexPosts=require('../../data/pb-turistiando/archivo-caribex.json');
const {covers:travelCovers,credits:travelCoverCredits,featuredCovers:featuredTravelCovers}=require('../../data/pb-turistiando-portadas.json');
const caribexSpanish=require('../../data/pb-caribex-es.json');
const caribexRoutes=new Map(caribexPosts.map(post=>[post.originalUrl,`/turistiando/${post.id}`]));
const ROOT=process.env.PB_TOURISM_DATA_DIR||'/data/pb-turismo';const SEED_DIR=path.join(__dirname,'../../data/pb-turistiando');
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const valid=id=>/^(caribex|viaje)-[a-f0-9]{16}$/.test(id);
function init(){
  fs.mkdirSync(ROOT,{recursive:true,mode:0o700});
  for(const filename of fs.readdirSync(SEED_DIR).filter(name=>name.endsWith('.json')).sort()){
    const posts=JSON.parse(fs.readFileSync(path.join(SEED_DIR,filename),'utf8'));
    for(const post of posts){
      const file=path.join(ROOT,post.id+'.json');
      try{fs.writeFileSync(file,JSON.stringify(post,null,2),{flag:'wx',mode:0o600});}
      catch(error){if(error.code!=='EEXIST')throw error;}
    }
  }
}
function get(id){if(!valid(id))return null;try{return JSON.parse(fs.readFileSync(path.join(ROOT,id+'.json'),'utf8'));}catch(e){if(e.code==='ENOENT')return null;throw e;}}
function all(){init();return fs.readdirSync(ROOT).filter(x=>/^(caribex|viaje)-[a-f0-9]{16}\.json$/.test(x)).map(x=>get(x.slice(0,-5))).filter(Boolean).sort((a,b)=>String(b.originalDate).localeCompare(String(a.originalDate)));}
function save(p){if(!valid(p.id))throw Error('Identificador inválido');init();const f=path.join(ROOT,p.id+'.json'),tmp=f+'.'+crypto.randomBytes(8).toString('hex')+'.tmp';try{fs.writeFileSync(tmp,JSON.stringify(p,null,2),{flag:'wx',mode:0o600});fs.renameSync(tmp,f);}finally{fs.rmSync(tmp,{force:true});}}
function layout(title,body){return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | Planeta Boricua</title><meta name="description" content="Viejeyers Travels con Iván Soto: experiencias, destinos e historias de viaje."><style>body{font:17px/1.6 system-ui;color:#19394c;background:#f8f9f6;margin:0}main{max-width:850px;padding:25px;margin:auto}a{color:#08757b}article,.card{background:white;border:1px solid #ddd;border-radius:12px;padding:22px;margin:14px 0}input,textarea,select{box-sizing:border-box;display:block;width:100%;font:16px system-ui;padding:12px;margin:6px 0 18px}textarea{height:340px}button{background:#08757b;color:white;padding:12px;border:0;border-radius:8px;cursor:pointer}img{max-width:100%;height:auto}label{font-weight:bold} .muted{color:#5b6d75}</style></head><body><main>${body}</main></body></html>`;}
const archiveSections=[
  ['destinos','Destinos y rutas'],
  ['cultura','Historias y cultura'],
  ['planifica','Planifica tu viaje'],
];
const isPublic=post=>post.status==='published'&&post.language==='es';
const isHttps=url=>/^https:\/\//i.test(url||'');
const originalDateFormat=new Intl.DateTimeFormat('es-PR',{dateStyle:'long',timeZone:'UTC'});
const formatViews=new Intl.NumberFormat('en-PR');
const views=count=>formatViews.format(count);
const travelBrand = text => String(text||'').replace(/caribb?ex(?:\s+ai(?:tm|™)?)?/gi,'Turistiando');
const legacyTravelLink = /^https?:\/\/(?:www\.|blog\.)?(?:yourcaribbeanexpert\.com|caribbex\.blogspot\.com)(?:[/?#]|$)/i;
const assistantPrompt = /^(?:consulta|dile|p[ií]de(?:le|la)|preg[uú]ntale|pregunte|deja que|explora)\b.{0,70}\b(?:sun ai|asistente de (?:caribex|turistiando)|turistiando (?:te ayude|qué ritmo|cómo viajas|lo que estás buscando|lo que realmente estás buscando))/i;
function caribexBody(post){
  return sanitizeHtml(caribexSpanish[post.id],{
    allowedTags:sanitizeHtml.defaults.allowedTags,
    allowedAttributes:{a:['href'],td:['colspan','rowspan'],th:['colspan','rowspan','scope']},
    allowedSchemes:['https','mailto'],
    allowProtocolRelative:false,
    textFilter:text=>travelBrand(text)
      .replace(/explorar 35 destinos del Caribe en Turistiando/gi,'Explorar las publicaciones de Turistiando')
      .replace(/Sun AI/gi,'Turistiando'),
    transformTags:{
      a:(tagName,attributes)=>{
        const href=attributes.href||'';
        // Historical links remain in the source archive, but do not send readers
        // through affiliate programs whose current approval is unconfirmed.
        if(/^https?:\/\/[^/]*\.tpo\.lu(?:\/|$)/i.test(href))return {tagName:'span',attribs:{}};
        const migrated=caribexRoutes.get(href.split(/[?#]/)[0]);
        if(migrated)return {tagName,attribs:{href:migrated}};
        if(legacyTravelLink.test(href)){
          const {pathname}=new URL(href);
          return pathname==='/'?{tagName,attribs:{href:'/turistiando'}}:{tagName:'span',attribs:{}};
        }
        return {tagName,attribs:{href}};
      },
    },
    exclusiveFilter:frame=>['p','a','span'].includes(frame.tag)
      && (!frame.text.trim()||assistantPrompt.test(frame.text.trim())),
  });
}
const caribexBodies=new Map(caribexPosts.map(post=>[post.id,caribexBody(post)]));
function dateLabel(date){
  const parsed=new Date(date?`${date}T00:00:00Z`:'');
  return Number.isFinite(parsed.valueOf())?originalDateFormat.format(parsed):date;
}
function postDate(date){
  return `<time datetime="${esc(date)}">${esc(dateLabel(date))}</time>`;
}
function publicPost(id){
  if(!valid(id))return null;
  let post=get(id);
  if(!post){
    init();
    post=get(id);
  }
  return post&&isPublic(post)?post:null;
}
function editorialPost(post,coverSize=640){
  const packageGuide=post.id==='viaje-6a0ea072640b49d1';
  const body=packageGuide
    ? post.body?.replace(/\n\nNueve opciones de vuelo y hospedaje para dos\n\n[\s\S]*?(?=\n\nPortada:)/,'')
    : post.body;
  const paragraphs=esc(body).split(/\n{2,}/);
  const sourceIndex=packageGuide ? paragraphs.findIndex(paragraph=>paragraph.startsWith('Fuentes para preparar el viaje\n')) : -1;
  const sources=sourceIndex>=0 ? paragraphs.splice(sourceIndex,1)[0] : '';
  const renderParagraph=paragraph=>`<p>${paragraph.replace(/\n/g,'<br>')}</p>`;
  // Persisted copies of this story may still contain its retired train links.
  const storyBody=post.id==='viaje-942f18a6bd3ce570'
    ? post.storyHtml?.replace(/<p><a (?:rel="sponsored" )?href="(?:https:\/\/gyg\.me\/xIWrn8X1|https:\/\/www\.thetrain\.com\/the-train\/schedule-route\/)">[^<]*<\/a><\/p>/g,'')
    : post.storyHtml;
  const storyHtml=typeof storyBody==='string' && storyBody
    ? sanitizeHtml(storyBody,{allowedTags:['h2','p','em','ul','li','a'],allowedAttributes:{a:['href','rel']},allowedSchemes:['https'],allowProtocolRelative:false})
    : '';
  const article=storyHtml||caribexBodies.get(post.id)||paragraphs.map(renderParagraph).join('');
  const booking=typeof post.affiliateUrl==='string' && /^https:\/\/expedia\.com\/affiliate\/[a-z0-9]+$/i.test(post.affiliateUrl)
    ? `${packageGuide ? "<p>En este enlace encontrarás nueve hoteles para tu estadía.</p>" : ""}<p><strong><a rel="sponsored" href="${esc(post.affiliateUrl)}">Compara vuelo + hotel para tus fechas en Expedia</a></strong></p><p><em>Enlace de afiliado. Planeta Boricua puede recibir una comisión si reservas.</em></p>`
    : '';
  const content=article+booking+(sources ? renderParagraph(sources) : '')+(packageGuide||storyHtml?'':travelBooking.recommendationPanel(post));
  const excerpt=post.summary||(caribexBodies.has(post.id)?String(post.body||'').split(/\n{2,}/)[0]:'');
  const historicalViews=caribexMetrics.articleViews[post.id];
  const archiveNote=Number.isInteger(historicalViews)
    ? `Publicado originalmente en Blogger. ${views(historicalViews)} vistas históricas de Turistiando al ${dateLabel(caribexMetrics.capturedOn)}.`
    : '';
  const selectedCover=featuredTravelCovers?.[post.id]||post.image||travelCovers[post.id]||'';
  const credit=travelCoverCredits[selectedCover];
  const originalCover=selectedCover.replace(/\/(?:s\d+|w\d+-h\d+)\//,`/s${coverSize}/`);
  return {
    slug:post.id,title:travelBrand(post.title),authorName:'Iván Soto',content,excerpt:travelBrand(excerpt),summary:travelBrand(excerpt),
    image:originalCover,imageAlt:credit?.alt, imageCredit:credit,
    category:archiveSections.find(([id])=>id===post.category)?.[1]||'Viajes',
    dateISO:post.originalDate,date:dateLabel(post.originalDate),
    updatedISO:post.updatedAt?.slice(0,10)||post.originalDate,
    readTime:Math.max(1,Math.ceil(content.replace(/<[^>]+>/g,' ').trim().split(/\s+/).length/200)),
    originalUrl:isHttps(post.originalUrl)?post.originalUrl:'',archiveNote,
  };
}
function publicEditorialPosts() {
   return all().filter(isPublic).map(post=>editorialPost(post));
}
function englishStories(editorial, {includeExpired = false} = {}) {
  return publicEditorialPosts()
    .concat(linkedTravelPosts({...editorial,includeExpired}))
    .map(english.englishArticle)
    .filter(Boolean)
    .sort((a,b)=>Date.parse(b.dateISO)-Date.parse(a.dateISO));
}
function spanishTravelPage(html, path) {
  return english.withSpanishLanguage(html, path, english.translatedPath(path));
}
function travelLayout(title,body){
  return layout(title,body).replace('</head>',`<style>
    .travel-report td,.travel-report th{padding:.6rem .8rem;border-bottom:1px solid #ddd;text-align:left}
  </style></head>`);
}
function router({requireAdmin,requireAdminCsrf,loadComments=()=>[],loadEditorial=()=>({}),ads}){const r=express.Router();const safe=(req,res,next)=>{res.set({'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow'});next()};
 const enRoot=english.englishHome;
 r.get(enRoot, (req,res)=>res.send(english.renderIndex(englishStories(loadEditorial()),req.query)));
 r.get(enRoot + '/plan', (_req,res)=>res.send(english.renderPlanning(english.guides)));
 r.get(enRoot + '/plan/:slug', (req,res,next)=>{
   const guide=english.guides.find(item=>item.english===enRoot+'/plan/'+req.params.slug);
   if(!guide)return next();
   res.send(english.renderArticle(guide));
 });
 r.get(enRoot + '/:slug', (req,res,next)=>{
   const path=enRoot+'/'+req.params.slug;
   const story=englishStories(loadEditorial(),{includeExpired:true}).find(item=>item.english===path);
   if(!story)return next();
   if(req.params.slug==='st-maarten-from-orlando')res.locals.skipAdSense=true;
   res.send(english.renderArticle(story));
 });
 r.get('/turistiando/planifica',(_req,res)=>res.send(spanishTravelPage(travelBooking.render(),'/turistiando/planifica')));
 r.get('/turistiando/planifica/:slug',(req,res,next)=>{
   const guide=travelBooking.guides.find(item=>item.slug===req.params.slug);
   if(!guide)return next();
   res.send(spanishTravelPage(travelBooking.render(guide),'/turistiando/planifica/'+guide.slug));
 });
 r.get('/turistiando',(req,res)=>{
   const posts=publicEditorialPosts().concat(linkedTravelPosts(loadEditorial()))
     .sort((a,b)=>Date.parse(b.dateISO)-Date.parse(a.dateISO));
   if(!posts.length)res.locals.skipAdSense=true;
   const categories=[...new Set(posts.map(post=>post.category))];
   const category=categories.some(name=>categorySlug(name)===req.query.tema)?req.query.tema:null;
   const search=typeof req.query.q==='string'?req.query.q.trim().slice(0,100):'';
   const normalize=text=>text.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
   const term=normalize(search);
   const filtered=posts.filter(post=>(!category||categorySlug(post.category)===category)
     &&(!term||normalize([post.title,post.excerpt,post.category,post.sourceLabel].join(' ')).includes(term)));
   const perPage=9;
   const totalPages=search?1:Math.max(1,Math.ceil(filtered.length/perPage));
   const page=search?1:Math.min(totalPages,Math.max(1,parseInt(req.query.page,10)||1));
   const visible=search?filtered:filtered.slice((page-1)*perPage,page*perPage);
   const archive=page===1&&!search?filtered.slice(perPage):[];
   const archiveNote=`${views(caribexMetrics.blogViews)} vistas históricas de Turistiando según Blogger al ${dateLabel(caribexMetrics.capturedOn)}. Las publicaciones conservan sus fechas originales.`;
   const html=renderEditorialIndex(visible,page,totalPages,category,search,categories,filtered.length,archive,{travel:true,archiveNote});
   const landing=!category&&!search&&page===1;
   const pageWithBooking=landing ? html : html
     .replace('</head>','<link rel="stylesheet" href="/css/pb-travel-booking.css?v=1"></head>')
     .replace('<div class="tools">',travelBooking.teaser()+'<div class="tools">');
   res.send(english.withSpanishIndex(pageWithBooking,category,page,search));
 });
 r.get('/turistiando/:id',(req,res,next)=>{
   const post=publicPost(req.params.id);
   if(!post)return next();
   const published=all().filter(isPublic);
   const index=published.findIndex(item=>item.id===post.id);
   const related=published.filter(item=>item.id!==post.id&&item.category===post.category).slice(0,3).map(item=>editorialPost(item));
   const prev=published[index+1];
   const nextPost=index>0?published[index-1]:null;
   const article=editorialPost(post,1200);
   const context={section:'turistiando',category:article.category,pageSlug:article.slug};
   const exclusiveOffer=post.id==='viaje-6a0ea072640b49d1';
   if(exclusiveOffer) res.locals.skipAdSense=true;
   const articleAds=exclusiveOffer ? null : ads && {select:options=>{
     const campaign=ads.select(options);
     // Do not promote legacy tracking links or flight-only campaigns here.
     return campaign && !/\.tpo\.lu|vuelos/i.test([campaign.destinationUrl,campaign.headline,campaign.cta].join(' ')) ? campaign : null;
   }};
   const top=articleAds?.select({...context,placement:'turistiando.top'});
   const first=articleAds?.select({...context,placement:'turistiando.inline_1',excludeIds:[top?.id].filter(Boolean)});
   const second=articleAds?.select({...context,placement:'turistiando.inline_2',excludeIds:[top?.id,first?.id].filter(Boolean)});
   const page=renderEditorialPost(article,related,prev&&editorialPost(prev),nextPost&&editorialPost(nextPost),
     loadComments(post.id),[],{top,first,second},{travel:true,stay22:!exclusiveOffer})
     .replace('</head>','<link rel="stylesheet" href="/css/pb-travel-booking.css?v=1"></head>');
   res.send(spanishTravelPage(page,'/turistiando/'+post.id));
 });
 r.get('/pb-control/turismo/metricas',safe,requireAdmin,(_req,res)=>{
   const siteViews=siteAnalytics.summary().allTime.pages;
   const articles=all().filter(post=>isPublic(post)&&caribexBodies.has(post.id));
   const rows=articles.map(post=>({
     post,pbViews:siteViews[`/turistiando/${post.id}`]||0,
     bloggerViews:caribexMetrics.articleViews[post.id],
   }));
   res.send(travelLayout('Métricas de Viejeyers Travels',`
     <a href="/pb-control/turismo">← Viejeyers Travels</a><h1>Métricas de Viejeyers Travels</h1>
     <p><strong>${views(caribexMetrics.blogViews)}</strong> vistas históricas de Turistiando, según Blogger al ${postDate(caribexMetrics.capturedOn)}.</p>
     <p><strong>${views(rows.reduce((total,row)=>total+row.pbViews,0))}</strong> vistas registradas en PB en las publicaciones de Viejeyers Travels.</p>
     <table class="travel-report"><thead><tr><th scope="col">Artículo</th><th scope="col">Vistas históricas en Blogger</th><th scope="col">Vistas en PB</th></tr></thead>
     <tbody>${rows.map(({post,pbViews,bloggerViews})=>`<tr><th scope="row"><a href="/turistiando/${post.id}">${esc(post.title)}</a></th><td>${views(bloggerViews)}</td><td>${views(pbViews)}</td></tr>`).join('')}</tbody></table>`));
 });
 r.get('/pb-control/turismo',safe,requireAdmin,(req,res)=>res.send(layout('Viejeyers Travels · Panel',`<a href="/pb-control">← Panel de control</a><h1>Viejeyers Travels</h1><p><a href="/pb-control/turismo/vista-previa">Ver vista privada de Viejeyers Travels</a> · <a href="/pb-control/turismo/metricas">Ver métricas de Viejeyers Travels</a> · <a href="/pb-control/ads">Gestionar publicidad</a></p><form method="post" action="/pb-control/turismo/nuevo"><input type="hidden" name="csrf" value="${esc(req.pbAdminSession.csrf)}"><button>Crear artículo nuevo</button></form><p>Aquí gestionas las fichas en español de Viejeyers Travels. El campo Contenido permite editar la introducción de cada ficha. Consulta la sección pública <a href="/turistiando">en español</a> o <a href="${english.englishHome}" lang="en">in English</a>.</p>${all().map(p=>`<article><a href="/pb-control/turismo/${p.id}">${esc(p.title)}</a> · ${esc(p.originalDate)} · ${p.status==='draft'?'Borrador':'Publicado'} · ${esc(p.language)}</article>`).join('')}`)));
 // Private review is restricted to administrators; drafts never use public URLs.
 const reviewable=p=>p.language==='es'&&!/^\[(?:fusionar|integrado)\b/i.test(String(p.title||''));
 const previewLayout=(title,body)=>layout(title,body).replace('</head>',`<style>
 .preview-top{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap}
 .preview-intro{padding:24px 0 12px}.preview-intro img{width:min(420px,100%)}
 .preview-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:16px}
 .preview-card{background:white;border:1px solid #dce6e5;border-radius:14px;overflow:hidden}
 .preview-card img{width:100%;height:170px;object-fit:contain;display:block}
 .preview-card div{padding:16px}.preview-card h2{font-size:1.18rem;line-height:1.3;margin:0 0 8px}
 .preview-card p{color:#53686d;margin:0;font-size:.91rem}.preview-note{background:#e7f5ef;border-radius:10px;padding:12px}
 .preview-article img{max-height:460px;width:100%;object-fit:contain}.preview-article div{white-space:pre-wrap;overflow-wrap:anywhere}
 </style></head>`);
 const previewImg=p=>/^https:\/\//i.test(String(p.image||''))?`<img src="${esc(p.image)}" alt="" loading="lazy" referrerpolicy="no-referrer">`:'';
 r.get('/pb-control/turismo/vista-previa',safe,requireAdmin,(req,res)=>{
   const posts=all().filter(reviewable);
   res.send(previewLayout('Vista previa privada · Viejeyers Travels',`
   <div class="preview-top"><a href="/pb-control/turismo">← Volver al panel</a><span>Vista privada · Solo administración</span></div>
   <header class="preview-intro"><img src="/img/viejeyers-travels.webp" alt="Viejeyers Travels con Iván Soto"><h1>Viejeyers Travels con Iván Soto</h1><p>Viajes, lugares y experiencias para descubrir a nuestro ritmo.</p></header>
   <p class="preview-note">Vista de revisión: aquí también aparecen borradores. Los artículos señalados para fusionar o ya integrados no aparecen en esta vista.</p>
   <div class="preview-grid">${posts.map(p=>`<article class="preview-card">${previewImg(p)}<div><h2><a href="/pb-control/turismo/vista-previa/${esc(p.id)}">${esc(p.title)}</a></h2><p>${esc(p.originalDate)} · ${p.status==='published'?'Publicado':'Borrador'}</p></div></article>`).join('')||'<p>Aún no hay artículos disponibles para revisar.</p>'}</div>`));
 });
 r.get('/pb-control/turismo/vista-previa/:id',safe,requireAdmin,(req,res)=>{
   if(!valid(req.params.id))return res.sendStatus(404);
   init();
   const p=get(req.params.id);if(!p||!reviewable(p))return res.sendStatus(404);
   res.send(previewLayout(p.title,`
   <div class="preview-top"><a href="/pb-control/turismo/vista-previa">← Vista de Viejeyers Travels</a><a href="/pb-control/turismo/${esc(p.id)}">Editar artículo</a></div>
   <article class="preview-article"><p class="preview-note">Vista privada · ${p.status==='published'?'Publicado':'Borrador'}</p><h1>${esc(p.title)}</h1><p class="muted">${esc(p.originalDate)}</p>${previewImg(p)}<div>${esc(p.body)}</div></article>`));
 });
 r.post('/pb-control/turismo/nuevo',safe,requireAdmin,requireAdminCsrf,(req,res)=>{const id='viaje-'+crypto.randomBytes(8).toString('hex');const now=new Date().toISOString();save({id,title:'Artículo nuevo',originalTitle:'Artículo nuevo',originalDate:now.slice(0,10),image:'',body:'',status:'draft',language:'es',sourceId:'',updatedAt:now});res.redirect('/pb-control/turismo/'+id);});
 r.get('/pb-control/turismo/:id',safe,requireAdmin,(req,res)=>{const p=get(req.params.id);if(!p)return res.sendStatus(404);res.send(layout('Editar artículo',`<a href="/pb-control/turismo">← Artículos</a><h1>Editar artículo</h1><p>Original: ${esc(p.originalTitle)} · ${esc(p.originalDate)}</p><form method="post"><input type="hidden" name="csrf" value="${esc(req.pbAdminSession.csrf)}"><label>Título<input name="title" required maxlength="180" value="${esc(p.title)}"></label><label>Fecha original<input type="date" name="originalDate" value="${esc(p.originalDate)}"></label><label>Imagen (enlace HTTPS)<input name="image" type="url" maxlength="2000" value="${esc(p.image)}"></label><label>Contenido<textarea name="body" required maxlength="30000">${esc(p.body)}</textarea></label><label>Idioma<select name="language"><option value="en" ${p.language==='en'?'selected':''}>Inglés original</option><option value="es" ${p.language==='es'?'selected':''}>Español revisado</option></select></label><label>Estado<select name="status"><option value="draft" ${p.status==='draft'?'selected':''}>Borrador</option><option value="published" ${p.status==='published'&&p.language==='es'?'selected':''}>Publicado</option></select></label><p>Para publicar, selecciona Español revisado. Comprueba los datos y la imagen.</p><button>Guardar</button></form>`));});
 r.post('/pb-control/turismo/:id',safe,requireAdmin,requireAdminCsrf,(req,res)=>{const p=get(req.params.id);if(!p)return res.sendStatus(404);const {title,body,language,status,originalDate,image}=req.body;if(typeof title!=='string'||!title.trim()||title.length>180||typeof body!=='string'||!body.trim()||body.length>30000||!['es','en'].includes(language)||!['draft','published'].includes(status)||!/^\d{4}-\d{2}-\d{2}$/.test(originalDate))return res.status(400).send('Datos inválidos.');if(typeof image!=='string'||image.length>2000||(image&&!/^https:\/\//i.test(image)))return res.status(400).send('Enlace de imagen inválido.');if(status==='published'&&language!=='es')return res.status(400).send('Revisa y traduce al español antes de publicar.');save({...p,title:title.trim(),body:body.trim(),image:image.trim(),language,status,originalDate,updatedAt:new Date().toISOString()});res.redirect('/pb-control/turismo/'+p.id);});return r;}
function sitemap(editorial){return '<url><loc>https://www.masboricuaqueunmofongo.com/turistiando</loc></url><url><loc>https://www.masboricuaqueunmofongo.com/turistiando/planifica</loc></url>'+travelBooking.guides.map(g=>`<url><loc>https://www.masboricuaqueunmofongo.com/turistiando/planifica/${g.slug}</loc></url>`).join('')+all().filter(isPublic).map(p=>`<url><loc>https://www.masboricuaqueunmofongo.com/turistiando/${p.id}</loc></url>`).join('')+english.sitemap(englishStories(editorial,{includeExpired:true}));}
module.exports={router,all,get,save,sitemap,spanishTravelPage,publicPost,publicEditorialPosts};
