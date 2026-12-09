const sectionLinks = [...document.querySelectorAll('.floating-nav a[href^="#"]')].map((link) => ({
  link,
  section: document.querySelector(link.getAttribute('href')),
}));
let navigationFrame = 0;
const intro = document.querySelector('.home .header');
const sky = document.querySelector('.sky-anchor');
const contactLinks = document.querySelector('#contact-links');
let lastSkyOpacity;
let activeNavigation;
let scrollingTimer;

function highlightContact() {
  contactLinks.classList.remove('is-highlighted');
  void contactLinks.offsetWidth;
  contactLinks.classList.add('is-highlighted');
}

document.querySelector('.floating-nav a[href="#contact-links"]').addEventListener('click', highlightContact);
contactLinks.addEventListener('animationend', () => contactLinks.classList.remove('is-highlighted'));
window.addEventListener('pageshow', () => {
  if (location.hash === '#contact-links') highlightContact();
});

function updateNavigation() {
  navigationFrame = 0;
  const skyOpacity = intro ? Math.max(0, Math.min(1, intro.getBoundingClientRect().bottom / window.innerHeight)) : null;
  let current = sectionLinks[0];
  for (const entry of sectionLinks) {
    if (entry.section.getBoundingClientRect().top <= window.innerHeight * 0.35) {
      current = entry;
    }
  }
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
    current = sectionLinks[sectionLinks.length - 1];
  }
  if (current?.section.id === 'contact-links' && location.hash === '#about-me') {
    current = sectionLinks.find(entry => entry.section.id === 'about-me');
  }
  if (sky && skyOpacity !== null && skyOpacity !== lastSkyOpacity) {
    sky.style.opacity = skyOpacity;
    lastSkyOpacity = skyOpacity;
  }
  if (current !== activeNavigation) {
    activeNavigation?.link.removeAttribute('aria-current');
    current?.link.setAttribute('aria-current', 'location');
    activeNavigation = current;
  }
}

function scheduleNavigation() {
  if (!navigationFrame) navigationFrame = requestAnimationFrame(updateNavigation);
}

window.addEventListener('scroll', () => {
  scheduleNavigation();
  if (!intro || intro.getBoundingClientRect().bottom <= 0) return;
  if (!scrollingTimer) {
    document.documentElement.classList.add('intro-scrolling');
    window.dispatchEvent(new Event('intro-scroll-start'));
  }
  clearTimeout(scrollingTimer);
  scrollingTimer = setTimeout(() => {
    scrollingTimer = null;
    document.documentElement.classList.remove('intro-scrolling');
    window.dispatchEvent(new Event('intro-scroll-end'));
  }, 180);
}, { passive: true });
window.addEventListener('resize', scheduleNavigation);
window.addEventListener('hashchange', scheduleNavigation);
window.addEventListener('pageshow', scheduleNavigation);
updateNavigation();
