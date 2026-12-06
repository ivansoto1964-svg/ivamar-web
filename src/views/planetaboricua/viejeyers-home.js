'use strict';

const { travelBrandName } = require('./editorial-sections');

const homeImage = '/img/pueblos/arecibo/faro.webp';
const homeStyles = '<link rel="stylesheet" href="/css/pb-viejeyers-home.css?v=1">';
const copy = {
  es: {
    byline:'Con Iván Soto',
    headline:'¿Y si nos vamos?',
    introduction:'Guías y cuentos de viaje para quienes se retiraron y quieren explorar por su cuenta. Desde Puerto Rico, Florida y donde nos lleve el camino.',
    stories:'Explora las historias',
    plan:'Planifica y reserva',
    planPath:'/turistiando/planifica',
    photoAlt:'Faro de Arecibo en un promontorio verde frente al Atlántico',
    guide:'Un fin de semana en Arecibo',
    guidePath:'/blog/arecibo-un-fin-de-semana-entre-el-faro-el-mar-y-el-autocine',
    region:'Arecibo, Puerto Rico',
    start:'Escoge por dónde empezar',
    cards:[
      ['Destinos y rutas', 'Ideas para escoger tu próxima escapada.', '/turistiando?tema=destinos-y-rutas'],
      ['Por la carretera 60', 'De Lake Wales a Yeehaw Junction con Iván.', '/blog/por-la-60-carreteras-largas-una-vaca-y-yeehaw-junction'],
      ['Guías para organizarte', 'Qué mirar antes de salir y cómo moverte al llegar.', '/turistiando?tema=planifica-tu-viaje'],
    ],
  },
  en: {
    byline:'With Iván Soto',
    headline:'Ready to get away?',
    introduction:'Travel stories and practical guides for retirees who want to explore on their own. From Puerto Rico, Florida and wherever the road takes us.',
    stories:'Explore the stories',
    plan:'Plan and book',
    planPath:'/en/viejeyers-travels/plan',
    photoAlt:'Arecibo Lighthouse on a green headland overlooking the Atlantic',
    guide:'A weekend in Arecibo',
    guidePath:'/en/viejeyers-travels/arecibo-weekend-lighthouse-and-drive-in',
    region:'Arecibo, Puerto Rico',
    start:'Pick a place to start',
    cards:[
      ['Destinations and routes', 'Ideas for choosing your next getaway.', '/en/viejeyers-travels?topic=destinations-and-routes'],
      ['Down Florida’s Route 60', 'Ride from Lake Wales to Yeehaw Junction with Iván.', '/en/viejeyers-travels/florida-route-60-and-the-desert-inn'],
      ['Practical travel guides', 'What to check before you go and how to get around.', '/en/viejeyers-travels?topic=trip-planning'],
    ],
  },
};

function renderTravelHome(language, languageControl) {
  const c = copy[language];
  return `<div class="viejeyers-home">
    <header class="viejeyers-home-hero">
      <div class="viejeyers-home-copy">
        <div class="viejeyers-home-top"><span>${c.byline}</span>${languageControl}</div>
        <h1><img src="/img/viejeyers-travels.webp" width="960" height="320" alt="${travelBrandName}"></h1>
        <p class="viejeyers-home-headline">${c.headline}</p>
        <p class="viejeyers-home-intro">${c.introduction}</p>
        <div class="viejeyers-home-actions">
          <a href="#viejeyers-historias">${c.stories} <span aria-hidden="true">↓</span></a>
          <a href="${c.planPath}">${c.plan}</a>
        </div>
      </div>
      <a class="viejeyers-home-photo" href="${c.guidePath}">
        <img src="${homeImage}" width="1600" height="1063" fetchpriority="high" alt="${c.photoAlt}">
        <span class="viejeyers-home-caption"><span>${c.region}</span><strong>${c.guide}</strong><span class="viejeyers-home-arrow" aria-hidden="true">↗</span></span>
      </a>
    </header>
    <section class="viejeyers-home-start" aria-labelledby="viejeyers-start-label">
      <h2 id="viejeyers-start-label">${c.start}</h2>
      <div class="viejeyers-home-cards">
        ${c.cards.map(([title, description, path]) => `<a href="${path}"><strong>${title}</strong><span>${description}</span><span class="viejeyers-home-arrow" aria-hidden="true">↗</span></a>`).join('')}
      </div>
    </section>
  </div>`;
}

module.exports = { homeImage, homeStyles, renderTravelHome };
