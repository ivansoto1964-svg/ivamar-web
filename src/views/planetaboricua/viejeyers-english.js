'use strict';

const { travelBrandName } = require('./editorial-sections');
const { homeImage, homeStyles, renderTravelHome } = require('./viejeyers-home');
const origin = 'https://www.masboricuaqueunmofongo.com';
const spanishHome = '/turistiando';
const englishHome = '/en/viejeyers-travels';
const esc = value => String(value ?? '').replace(/[&<>"']/g, char => ({
  '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
}[char]));

function alternates(spanish, english) {
  return `<link rel="alternate" hreflang="es" href="${esc(origin + spanish)}"><link rel="alternate" hreflang="en" href="${esc(origin + english)}">`;
}

function selector(path, language) {
  const isEnglish = language === 'en';
  const link = (code, title) => `<a href="${esc(path)}" lang="${code}" hreflang="${code}">${title}</a>`;
  return `<nav class="viejeyers-language" aria-label="${isEnglish ? 'Reading language' : 'Idioma de lectura'}">${isEnglish
    ? `${link('es', 'Español')} <span lang="en" aria-current="page">English</span>`
    : `<span lang="es" aria-current="page">Español</span> ${link('en', 'English')}`}</nav>`;
}

function withSpanishLanguage(html, spanish, english) {
  if (!english || !html.includes('</head>')) return html;
  const control = selector(english, 'es');
  if (!/<h1\b[^>]*>[\s\S]*?<\/h1>/i.test(html)) return html;
  const page = html.replace('</head>', alternates(spanish, english) +
    '<link rel="stylesheet" href="/css/pb-viejeyers-language.css?v=1"></head>');
  return page.includes('<!--VIEJEYERS_LANGUAGE-->')
    ? page.replace('<!--VIEJEYERS_LANGUAGE-->', control)
    : page.replace(/<h1\b[^>]*>[\s\S]*?<\/h1>/i, heading => heading + control);
}

function page({title, description, spanish, english, noindex = false, image, article = false, landing = false}, content) {
  const canonical = esc(origin + english);
  const socialImage = esc(image && (/^https:\/\//i.test(image) || /^\/(?!\/)/.test(image))
    ? new URL(image, origin).href : origin + '/img/og-planetaboricua.jpg');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)} — Planeta Boricua</title><meta name="description" content="${esc(description)}">
<link rel="canonical" href="${canonical}">${noindex ? '<meta name="robots" content="noindex,follow">' : alternates(spanish, english)}
<meta property="og:type" content="${article ? 'article' : 'website'}"><meta property="og:locale" content="en_US">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(description)}"><meta property="og:url" content="${canonical}"><meta property="og:image" content="${socialImage}">
<link rel="stylesheet" href="/css/pb-viejeyers-language.css?v=1"><link rel="stylesheet" href="/css/pb-viejeyers-english.css?v=1">${landing ? homeStyles : ''}
</head><body class="viejeyers-en${landing ? ' viejeyers-landing' : ''}"><a class="vy-skip" href="#vy-main">Skip to content</a>
<header class="vy-header"><a href="/"><img src="/img/pb-logo-header.webp" width="46" height="39" alt="">Planeta Boricua</a><nav aria-label="Travel navigation"><a href="${englishHome}">Travel stories</a><a href="${englishHome}/plan">Plan your trip</a></nav></header>
<main id="vy-main">${content}</main>
<footer class="vy-footer"><p>${travelBrandName} · A Planeta Boricua travel section</p><a href="/">Planeta Boricua</a> <a href="/privacidad-boricua">Privacy <span lang="es">(Español)</span></a></footer>
</body></html>`;
}

function storyCard(post) {
  return `<article class="vy-card">${post.image ? `<a href="${esc(post.english)}" tabindex="-1" aria-hidden="true"><img src="${esc(post.image)}" width="480" height="280" loading="lazy" alt=""></a>` : ''}
<div><p class="vy-category">${esc(post.category)}</p><h2><a href="${esc(post.english)}">${esc(post.title)}</a></h2><p>${esc(post.summary)}</p>${post.dateISO ? `<time datetime="${esc(post.dateISO)}">${esc(post.date)}</time>` : ''}</div></article>`;
}

function index({posts, topics, current, pageNumber, totalPages, search, results, spanish, english, pageUrl}) {
  const title = current?.[1] || travelBrandName;
  const description = 'Travel stories and practical guides for retirees ready to explore on their own. From Puerto Rico, Florida and the Caribbean.';
  const chips = [['', 'All stories'], ...topics];
  const landing = !current && !search && pageNumber === 1;
  const languageControl = selector(spanish, 'en');
  const intro = landing ? renderTravelHome('en', languageControl)
    : `<section class="vy-intro"><h1>${esc(title)}</h1>${languageControl}<p>${description}</p></section>`;
  return page({title, description, spanish, english, noindex:!!search, landing, image:landing ? homeImage : undefined}, `
${intro}
<section class="vy-tools" id="viejeyers-historias" aria-label="Find travel stories">
<form role="search" action="${englishHome}"><label for="vy-query">Search travel stories</label><div><input type="search" id="vy-query" name="q" value="${esc(search)}" maxlength="100"><button>Search</button></div></form>
<nav aria-label="Travel topics">${chips.map(([slug,label]) => `<a href="${englishHome}${slug ? '?topic=' + esc(slug) : ''}"${(!current && !slug) || current?.[0] === slug ? ' aria-current="page"' : ''}>${esc(label)}</a>`).join('')}</nav></section>
<p class="vy-count">${results} ${results === 1 ? 'story' : 'stories'}${search ? ' for “' + esc(search) + '”' : ''}</p>
<section class="vy-grid" aria-label="Stories">${posts.length ? posts.map(storyCard).join('') : '<p>No stories matched your search.</p>'}</section>
${totalPages > 1 ? `<nav class="vy-pagination" aria-label="Pages">${pageNumber > 1 ? `<a href="${esc(pageUrl(pageNumber - 1))}">← Previous</a>` : ''}
<span>Page ${pageNumber} of ${totalPages}</span>${pageNumber < totalPages ? `<a href="${esc(pageUrl(pageNumber + 1))}">Next →</a>` : ''}</nav>` : ''}`);
}

function article(post) {
  const {title, summary:description, spanish, english, image, imageAlt, credit, dateISO, date, author, body, category, archive} = post;
  return page({title, description, spanish, english, image, article:true}, `
<article class="vy-story"><header><p class="vy-category">${esc(category)}</p><h1>${esc(title)}</h1>
${selector(spanish, 'en')}<p class="vy-summary">${esc(description)}</p>
${dateISO || author ? `<p class="vy-meta">${author ? esc(author) : ''}${author && dateISO ? ' · ' : ''}${dateISO ? `<time datetime="${esc(dateISO)}">${esc(date)}</time>` : ''}</p>` : ''}</header>
${image ? `<figure class="vy-cover"><img src="${esc(image)}" alt="${esc(imageAlt || '')}">${credit ? `<figcaption>Photo by <a href="${esc(credit.source)}">${esc(credit.author)}</a> · <a href="${esc(credit.licenseUrl)}">${esc(credit.license)}</a>. Resized.</figcaption>` : ''}</figure>` : ''}
${archive ? '<p class="vy-meta">From the travel archive. Check current schedules and prices before planning your trip.</p>' : ''}<div class="vy-body">${body}</div>
<p class="vy-back"><a href="${englishHome}">← More travel stories</a> <a href="${englishHome}/plan">Plan your trip →</a></p></article>`);
}

function planning(guides) {
  const title = 'Plan your trip';
  const description = 'Compare activities, places to stay and travel costs in Puerto Rico, Central Florida and the Caribbean.';
  const spanish = spanishHome + '/planifica';
  return page({title, description, spanish, english:englishHome + '/plan'}, `
<section class="vy-intro"><p class="vy-category">${travelBrandName}</p><h1>${title}</h1>${selector(spanish, 'en')}<p>${description}</p></section>
<section class="vy-grid" aria-label="Planning guides">${guides.map(storyCard).join('')}</section>`);
}

module.exports = { englishHome, spanishHome, esc, withSpanishLanguage, selector, index, article, planning };
