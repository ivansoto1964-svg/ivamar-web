document.querySelectorAll('[data-menu-photo]').forEach(form => {
  const input = form.querySelector('input[type=file]');
  const status = form.querySelector('[data-photo-status]');
  const button = form.querySelector('button');
  const imageKind = form.dataset.serviceImage;
  const isLogo = imageKind === 'logo';

  form.addEventListener('submit', async event => {
    if (form.hasAttribute("data-optional-photo") && !input.files[0]) return;
    event.preventDefault();
    if (button.disabled || !input.files[0]) return;

    button.disabled = true;
    status.textContent = 'Preparando la foto…';
    let bitmap;
    try {
      bitmap = await createImageBitmap(input.files[0]);
      const scale = Math.min(1, (isLogo ? 600 : 1800) / bitmap.width, (isLogo ? 600 : 2200) / bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const context = canvas.getContext('2d');
      if (!isLogo) {
        context.fillStyle = '#fff';
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      const format = isLogo ? 'image/webp' : 'image/jpeg';
      let photo = canvas.toDataURL(format, 0.9).split(',')[1];
      if (photo.length > 2_000_000) photo = canvas.toDataURL(format, 0.75).split(',')[1];
      if (photo.length > 2_000_000) throw new Error('La imagen es demasiado grande');
      form.elements.namedItem('photo').value = photo;
      status.textContent = 'Guardando la foto…';
      form.submit();
    } catch {
      status.textContent = imageKind
        ? 'No pudimos preparar la imagen. Prueba con un archivo JPG, PNG o WebP.'
        : 'No pudimos preparar esa foto. Prueba con una captura del menú.';
      button.disabled = false;
    } finally {
      bitmap?.close();
    }
  });
});
