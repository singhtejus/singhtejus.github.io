const viewer = document.querySelector('.photo-viewer');
const viewerImage = viewer.querySelector('img');
const viewerSource = viewer.querySelector('source');
const closeViewer = viewer.querySelector('.photo-viewer-close');
let lastPhoto;

document.querySelector('.photo-gallery').addEventListener('click', (event) => {
  const photo = event.target.closest('a');
  if (!photo || typeof viewer.showModal !== 'function') return;
  event.preventDefault();
  lastPhoto = photo;
  viewerSource.srcset = photo.dataset.heic || '';
  viewerImage.src = photo.href;
  viewerImage.alt = photo.querySelector('img').alt;
  viewer.showModal();
  closeViewer.focus();
});

closeViewer.addEventListener('click', () => viewer.close());
viewer.addEventListener('click', (event) => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener('close', () => {
  viewerSource.removeAttribute('srcset');
  viewerImage.removeAttribute('src');
  lastPhoto?.focus();
});
