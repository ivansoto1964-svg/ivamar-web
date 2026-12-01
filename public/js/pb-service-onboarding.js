'use strict';

const submitEvents = new Set(['pb_service_preview','pb_service_request_access','pb_service_checkout','pb_shop_preview','pb_shop_request_access','pb_shop_checkout']);
const clickEvents = new Set(['pb_service_contact','pb_service_qr_download','pb_shop_contact','pb_shop_qr_download']);

const draftForm = document.getElementById('business-draft');
const checkoutButton = document.querySelector('[data-draft-checkout] button');
const draftStatus = document.querySelector('[data-draft-status]');

if (draftForm && checkoutButton && draftStatus) {
  const snapshot = () => new URLSearchParams(new FormData(draftForm)).toString();
  const savedValues = snapshot();
  const updateCheckout = () => {
    const hasChanges = snapshot() !== savedValues;
    checkoutButton.disabled = hasChanges;
    draftStatus.textContent = hasChanges ? 'Guarda tus cambios para continuar al pago.' : '';
  };
  draftForm.addEventListener('input', updateCheckout);
  draftForm.addEventListener('change', updateCheckout);
  window.addEventListener('pageshow', updateCheckout);
}

document.addEventListener('submit', event => {
  const name = event.target.dataset.pbServiceSubmit;
  if (submitEvents.has(name) && typeof window.gtag === 'function') window.gtag('event',name);
});

document.addEventListener('click', async event => {
  const link = event.target.closest('a[data-pb-event]');
  if (link && clickEvents.has(link.dataset.pbEvent) && typeof window.gtag === 'function') {
    window.gtag('event',link.dataset.pbEvent,{method:link.dataset.pbMethod});
  }
  if (!event.target.closest('[data-service-copy]')) return;
  const field = document.querySelector('[data-service-link]');
  const status = document.querySelector('[data-service-copy-status]');
  try {
    await navigator.clipboard.writeText(field.value);
    status.textContent = 'Enlace copiado.';
  } catch {
    field.focus();
    field.select();
    status.textContent = 'El enlace quedó seleccionado para que puedas copiarlo.';
  }
});

const published = document.querySelector('[data-service-published][data-service-paid="yes"]');
if (published && typeof window.gtag === 'function') {
  const key = 'pb-service-published-' + published.dataset.servicePublished;
  try {
    if (!sessionStorage.getItem(key)) {
      window.gtag('event','pb_service_publication_confirmed');
      sessionStorage.setItem(key,'1');
    }
  } catch {
    // Analytics cannot interrupt access to the public page or QR.
  }
}
