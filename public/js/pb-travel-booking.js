(() => {
  document.addEventListener('click', event => {
    const link=event.target.closest?.('a[data-pb-travel-offer]');
    if(!link || navigator.webdriver || document.visibilityState!=='visible') return;
    if(typeof window.gtag==='function') window.gtag('event','pb_travel_affiliate_click',{
      provider:link.dataset.pbTravelProvider,
      offer:link.dataset.pbTravelOffer,
      guide:link.dataset.pbTravelGuide,
      transport_type:'beacon'
    });
  });
})();
