'use strict';

const sanitizeHtml = require('sanitize-html');
const { categorySlug, plain } = require('../utils/pb-editorial');
const view = require('../views/planetaboricua/viejeyers-english');
const booking = require('./pb-travel-booking');
const articles = require('../../data/pb-viejeyers-articles-en');
const planning = require('../../data/pb-viejeyers-planning-en');
const archives = require('../../data/pb-turistiando/archivo-caribex.json');
const originals = require('../../data/pb-turistiando/caribex.json');
const { englishHome, spanishHome, esc } = view;
const categories = new Map([
  ['Destinos y rutas', ['destinations-and-routes', 'Destinations and routes']],
  ['Avisos de viaje', ['travel-advisories', 'Travel advisories']],
  ['Planifica tu viaje', ['trip-planning', 'Trip planning']],
  ['Historias y cultura', ['stories-and-culture', 'Stories and culture']],
]);
const esTopics = new Map([...categories].map(([label, [id]]) => [id, categorySlug(label)]));
const enTopics = new Map([...esTopics].map(([en, es]) => [es, en]));
const originalBySource = new Map(originals.map(post => [post.sourceId, post]));
const archivePaths = new Map(archives.map(post => [
  new URL(post.originalUrl).pathname.replace(/\/$/, ''),
  englishHome + '/' + post.id,
]));
const archiveBySpanish = new Map(archives.map(post => [
  spanishHome + '/' + post.id,
  originalBySource.get(post.sourceId),
]));
const dateFormat = new Intl.DateTimeFormat('en-US', {dateStyle:'long', timeZone:'America/Puerto_Rico'});
const legacyNames = /\bcaribb?ex(?:\s+ai(?:tm|™)?)?\b/gi;
const retiredPitch = /^(?:[^a-z]*)(?:(?:ask|tell|let|try|use|start with|continue (?:exploring|reading)|explore)\b.{0,130}\b(?:sun ai|caribb?ex)|(?:plan your caribbean trip|explore 35 caribbean destinations|find hotels on booking\.com|find the right caribbean destination for your pace)\b)/i;


function href(path, parameters) {
  const query = new URLSearchParams(parameters).toString();
  return path + (query ? '?' + query : '');
}

function archiveBody(post) {
  return sanitizeHtml(post.originalHtml, {
    allowedTags:[...new Set([...sanitizeHtml.defaults.allowedTags, 'h1'])],
    allowedAttributes:{a:['href'],td:['colspan','rowspan','scope']},
    allowedSchemes:['https','mailto'],
    allowProtocolRelative:false,
    textFilter:text => text.replace(legacyNames, 'Viejeyers Travels')
      .replace(/(?: — |(?<=\. )|^)(?:Sun AI(?:, our Caribbean travel assistant,)? can help)\b[^.!?]*(?:[.!?]|$)/gi, ''),
    transformTags:{
      h1:'h2',
      a:(_tag, attrs) => {
        if (!/^https:\/\//i.test(attrs.href || '')) return {tagName:'span', attribs:{}};
        let url;
        try { url = new URL(attrs.href); } catch { return {tagName:'span', attribs:{}}; }
        const host = url.hostname;
        if (host === 'tpo.lu' || host.endsWith('.tpo.lu')) return {tagName:'span', attribs:{}};
        if (/^(?:www\.|blog\.)?yourcaribbeanexpert\.com$|^(?:www\.)?caribbex\.blogspot\.com$/i.test(host)) {
          const migrated = archivePaths.get(url.pathname.replace(/\/$/, ''));
          return migrated ? {tagName:'a', attribs:{href:migrated}} : {tagName:'span', attribs:{}};
        }
        return {tagName:'a', attribs:{href:url.href}};
      },
    },
    exclusiveFilter:frame => {
      if (!['p','span','a','div','li','h2','h3','h4','b','strong'].includes(frame.tag)) return false;
      const text = frame.text.trim();
      return !text || (text.length < 310 && (
        retiredPitch.test(text) || /^(?:[^a-z]*)(?:ask sun ai|continue (?:exploring|reading) viejeyers travels|search flights on expedia|hotels & flights on trip\.com|agoda)\b/i.test(text)
      ));
    },
  }).trim();
}

const archiveContent = new Map([...archiveBySpanish].map(([path, original]) => [path, archiveBody(original)]));
const archiveSummary = body => {
  const paragraph = [...body.matchAll(/<p>([\s\S]*?)<\/p>/g)]
    .map(([,text]) => text.replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim())
    .find(text => text.length >= 90 && !text.includes('Viejeyers Travels'));
  if (!paragraph) return 'From the Viejeyers Travels archive: Caribbean travel stories and ideas for planning your own trip.';
  return paragraph.length > 175 ? paragraph.slice(0,175).replace(/\s+\S*$/,'') + '…' : paragraph;
};
const archiveSummaries = new Map([...archiveContent].map(([path, body]) => [path, archiveSummary(body)]));

function englishArticle(post) {
  const spanish = post.href || spanishHome + '/' + post.slug;
  const archived = archiveBySpanish.get(spanish);
  const translated = Object.hasOwn(articles, spanish) ? articles[spanish] : null;
  if (!archived && !translated) return null;
  const title = translated?.title || archived.originalTitle.replace(legacyNames, 'Viejeyers Travels');
  const body = translated?.body || archiveContent.get(spanish);
  if (!body) return null;
  const summary = translated?.summary || archiveSummaries.get(spanish);
  const day = post.dateISO.length === 10 ? new Date(post.dateISO + 'T12:00:00Z') : new Date(post.dateISO);
  return {
    ...post, spanish, english:englishHome + '/' + (translated?.slug || post.slug),
    title, summary, body,
    author:post.authorName || (spanish.startsWith('/blog/') ? 'Iván Soto' : 'Planeta Boricua'),
    imageAlt:'', credit:post.imageCredit,
    date:dateFormat.format(day), dateISO:post.dateISO,
    category:categories.get(post.category)?.[1] || 'Travel',
    topic:categories.get(post.category)?.[0] || '',
    archive:!!archived,
  };
}

function localizedGuide(guide) {
  if (!Object.hasOwn(planning, guide.slug)) return null;
  const translated = planning[guide.slug];
  const spanish = spanishHome + '/planifica/' + guide.slug;
  const english = englishHome + '/plan/' + translated.slug;
  const links = guide.keys.map(key => booking.affiliateLink(key, guide.slug, 'en')).join('');
  return {
    ...translated, spanish, english, category:'Trip planning',
    body:translated.body + (links ? `<h2>Compare options for your dates</h2><p>Affiliate links. Planeta Boricua may receive a commission if you book. The provider handles bookings.</p><p class="vy-back">${links}</p>` : ''),
  };
}
const guides = booking.guides.map(localizedGuide).filter(Boolean);

function translatedPath(spanish) {
  const path = spanish.replace(/\/$/, '');
  if (path === spanishHome) return englishHome;
  if (path === spanishHome + '/planifica') return englishHome + '/plan';
  if (Object.hasOwn(articles, path)) return englishHome + '/' + articles[path].slug;
  if (archiveBySpanish.has(path)) return englishHome + '/' + path.split('/').at(-1);
  return guides.find(guide => guide.spanish === path)?.english;
}

function indexPaths(topic, page, search) {
  const number = page > 1 ? page : undefined;
  const es = esTopics.get(topic);
  return {
    spanish:href(spanishHome, [...(es ? [['tema',es]] : []), ...(number ? [['page',number]] : [])]),
    english:href(englishHome, [...(es ? [['topic',topic]] : []), ...(number ? [['page',number]] : [])]),
    spanishSelector:search ? spanishHome : undefined,
  };
}

function renderIndex(posts, query) {
  const topics = [...categories.values()].filter(([topic]) => posts.some(post => post.topic === topic));
  const current = topics.find(([topic]) => topic === query.topic);
  const search = typeof query.q === 'string' ? query.q.trim().slice(0,100) : '';
  const term = plain(search);
  const filtered = posts.filter(post => (!current || current[0] === post.topic)
    && (!term || plain([post.title,post.summary,post.category].join(' ')).includes(term)));
  const perPage = 9;
  const totalPages = search ? 1 : Math.max(1, Math.ceil(filtered.length / perPage));
  const pageNumber = search ? 1 : Math.min(totalPages, Math.max(1, parseInt(query.page,10) || 1));
  const visible = search ? filtered : filtered.slice((pageNumber-1)*perPage,pageNumber*perPage);
  const pageUrl = number => indexPaths(current?.[0], number).english;
  const paths = indexPaths(current?.[0], pageNumber, search);
  return view.index({
    posts:visible, topics, current, pageNumber, totalPages, search, results:filtered.length,
    spanish:paths.spanishSelector || paths.spanish, english:paths.english, pageUrl,
  });
}

function withSpanishIndex(html, category, page, search) {
  const topic = enTopics.get(category);
  const {spanish, english} = indexPaths(topic, page);
  if (search) {
    return html.replace('</head>', '<link rel="stylesheet" href="/css/pb-viejeyers-language.css?v=1"></head>')
      .replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, heading => heading + view.selector(englishHome, 'es'));
  }
  return view.withSpanishLanguage(html, spanish, english);
}

function sitemap(posts) {
  return [englishHome, englishHome + '/plan', ...guides.map(guide => guide.english), ...posts.map(post => post.english)]
    .map(path => `<url><loc>https://www.masboricuaqueunmofongo.com${esc(path)}</loc></url>`).join('');
}

module.exports = {
  englishHome, translatedPath, englishArticle, withSpanishIndex, withSpanishLanguage:view.withSpanishLanguage,
  renderIndex, renderArticle:view.article, renderPlanning:view.planning, guides, sitemap,
};
