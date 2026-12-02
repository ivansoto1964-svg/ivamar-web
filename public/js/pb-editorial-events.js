document.addEventListener('click', event => {
  const link = event.target.closest('a[data-pb-event]');
  if (!link || typeof window.gtag !== 'function') return;
  const zone = link.closest('.aguzao')?.dataset;
  window.gtag('event', link.dataset.pbEvent, {
    method:link.dataset.pbMethod,
    ...(zone && {region:zone.region,zone:zone.zone || 'all'}),
  });
});
