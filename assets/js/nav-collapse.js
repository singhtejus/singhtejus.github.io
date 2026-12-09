const floatingNav = document.querySelector('.floating-nav');
const navReveal = floatingNav.querySelector('.nav-reveal');

for (const type of ['dragstart', 'contextmenu']) {
  document.addEventListener(type, (event) => {
    const selector = type === 'contextmenu' ? 'img, .photo-gallery, .photo-viewer' : 'img, .photo-gallery a';
    if (event.target.closest(selector)) event.preventDefault();
  });
}

function setMenuOpen(open) {
  floatingNav.classList.toggle('is-open', open);
  navReveal.setAttribute('aria-expanded', String(open));
  navReveal.setAttribute('aria-label', open ? 'Close navigation' : 'Open navigation');
}

navReveal.addEventListener('click', () => {
  setMenuOpen(navReveal.getAttribute('aria-expanded') !== 'true');
});
floatingNav.addEventListener('click', (event) => {
  if (event.target.closest('a')) setMenuOpen(false);
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && navReveal.getAttribute('aria-expanded') === 'true') {
    setMenuOpen(false);
    navReveal.focus();
  }
});
