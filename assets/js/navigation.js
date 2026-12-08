const sectionLinks = [...document.querySelectorAll('.floating-nav a[href^="#"]')].map((link) => ({
  link,
  section: document.querySelector(link.getAttribute('href')),
}));
let navigationFrame = 0;
const intro = document.querySelector('.home .header');
const sky = document.querySelector('.sky-anchor');
const resumeSection = document.querySelector('.home #resume');
let lastSkyOpacity;

function updateNavigation() {
  navigationFrame = 0;
  if (intro) {
    const bottom = intro.getBoundingClientRect().bottom;
    const skyOpacity = Math.max(0, Math.min(1, bottom / window.innerHeight));
    if (sky && skyOpacity !== lastSkyOpacity) {
      sky.style.opacity = skyOpacity;
      lastSkyOpacity = skyOpacity;
    }
  }
  if (resumeSection) {
    const bounds = resumeSection.getBoundingClientRect();
    document.documentElement.classList.toggle('resume-scrolling', bounds.top < window.innerHeight * 0.8 && bounds.bottom > 0);
  }
  let current = sectionLinks[0];
  for (const entry of sectionLinks) {
    if (entry.section.getBoundingClientRect().top <= window.innerHeight * 0.35) {
      current = entry;
    }
  }
  if (window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) {
    current = sectionLinks[sectionLinks.length - 1];
  }
  for (const entry of sectionLinks) {
    if (entry === current) entry.link.setAttribute('aria-current', 'location');
    else entry.link.removeAttribute('aria-current');
  }
}

function scheduleNavigation() {
  if (!navigationFrame) navigationFrame = requestAnimationFrame(updateNavigation);
}

window.addEventListener('scroll', scheduleNavigation, { passive: true });
window.addEventListener('resize', scheduleNavigation);
window.addEventListener('pageshow', scheduleNavigation);
updateNavigation();
