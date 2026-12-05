const gallery = document.querySelector('[data-gallery]');

if (gallery) {
  const photos = Array.from(gallery.querySelectorAll('[data-gallery-photo]'));
  const image = gallery.querySelector('[data-gallery-image]');
  const full = gallery.querySelector('[data-gallery-full]');
  const caption = gallery.querySelector('[data-gallery-caption]');
  const count = gallery.querySelector('[data-gallery-count]');
  const strip = gallery.querySelector('.model-thumbnails');
  let active = 0;

  function showPhoto(index) {
    const next = (index + photos.length) % photos.length;
    const photo = photos[next];
    photos[active].removeAttribute('aria-current');
    photo.setAttribute('aria-current', 'true');
    active = next;
    image.alt = photo.dataset.label;
    image.width = Number(photo.dataset.width);
    image.height = Number(photo.dataset.height);
    image.src = photo.href;
    full.href = photo.href;
    caption.textContent = photo.dataset.label;
    count.textContent = (active + 1) + ' из ' + photos.length;

    const stripBounds = strip.getBoundingClientRect();
    const photoBounds = photo.getBoundingClientRect();
    if (photoBounds.left < stripBounds.left || photoBounds.right > stripBounds.right) {
      strip.scrollLeft += photoBounds.left - stripBounds.left - (strip.clientWidth - photoBounds.width) / 2;
    }
  }

  photos.forEach((photo, index) => {
    photo.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showPhoto(index);
    });
  });
  gallery.querySelector('[data-gallery-prev]').addEventListener('click', () => showPhoto(active - 1));
  gallery.querySelector('[data-gallery-next]').addEventListener('click', () => showPhoto(active + 1));
  gallery.querySelector('[data-gallery-nav]').hidden = false;
}
