const title = document.querySelector('.header-text h1');
const pointerStars = [...document.querySelectorAll('.star')].map((element) => ({
  element,
  x: parseFloat(element.style.left) / 100,
  y: parseFloat(element.style.top) / 100,
  radius: parseFloat(element.style.width) / 2,
  trailSample: Math.random(),
}));
const starGrid = Array.from({ length: 100 }, () => []);
for (const star of pointerStars) {
  starGrid[Math.floor(star.y * 10) * 10 + Math.floor(star.x * 10)].push(star);
}
const highlightedStars = new Set();
let lightFrame = 0;
let cursorX = 0;
let cursorY = 0;
let pointerActive = false;
let titleLightSource = null;
let followFrame = 0;
let followX, followY, followTime;

function followCursor(now) {
  followFrame = 0;
  if (!pointerActive) return;
  if (followX === undefined) {
    followX = cursorX;
    followY = cursorY;
  }
  const elapsed = followTime === undefined ? 16 : Math.min(now - followTime, 50);
  followTime = now;
  const amount = 1 - Math.exp(-elapsed / 120);
  followX += (cursorX - followX) * amount;
  followY += (cursorY - followY) * amount;
  setTitleLight(followX, followY, 'pointer');
  if (Math.hypot(cursorX - followX, cursorY - followY) > 0.3) {
    followFrame = requestAnimationFrame(followCursor);
  } else {
    followTime = undefined;
  }
}

function setTitleLight(x, y, source) {
  const bounds = title.getBoundingClientRect();
  title.style.setProperty('--light-x', `${x - bounds.left}px`);
  title.style.setProperty('--light-y', `${y - bounds.top}px`);
  titleLightSource = source;
}

window.puppetTitleLight = {
  move(x, y) {
    const bounds = title.getBoundingClientRect();
    const pointerNearTitle = pointerActive &&
      cursorX >= bounds.left - 200 && cursorX <= bounds.right + 200 &&
      cursorY >= bounds.top - 135 && cursorY <= bounds.bottom + 135;
    if (!pointerNearTitle) setTitleLight(x, y, 'puppet');
  },
  clear() {
    if (titleLightSource !== 'puppet') return;
    if (pointerActive) setTitleLight(cursorX, cursorY, 'pointer');
    else {
      title.style.removeProperty('--light-x');
      title.style.removeProperty('--light-y');
      titleLightSource = null;
    }
  },
};

function clearTitleLight() {
  cancelAnimationFrame(lightFrame);
  cancelAnimationFrame(followFrame);
  lightFrame = 0;
  followFrame = 0;
  followX = followY = followTime = undefined;
  title.style.removeProperty('--light-x');
  title.style.removeProperty('--light-y');
  pointerActive = false;
  titleLightSource = null;
  for (const { element } of highlightedStars) {
    element.style.removeProperty('--star-fill');
    element.style.removeProperty('--star-glow');
    element.style.removeProperty('--trail-opacity');
    element.classList.remove('has-light');
  }
  highlightedStars.clear();
}

function highlightStars(x, y, fieldBounds) {
  // Include the previous selection so stars that just left the glow are cleared.
  const nearby = new Set(highlightedStars);
  const minX = Math.max(0, Math.floor((x - fieldBounds.left - 326) / fieldBounds.width * 10));
  const maxX = Math.min(9, Math.floor((x - fieldBounds.left + 320) / fieldBounds.width * 10));
  const minY = Math.max(0, Math.floor((y - fieldBounds.top - 246) / fieldBounds.height * 10));
  const maxY = Math.min(9, Math.floor((y - fieldBounds.top + 240) / fieldBounds.height * 10));
  for (let row = minY; row <= maxY; row++) {
    for (let column = minX; column <= maxX; column++) {
      for (const star of starGrid[row * 10 + column]) nearby.add(star);
    }
  }
  for (const star of nearby) {
    const dx = (x - fieldBounds.left - star.x * fieldBounds.width - star.radius) / 320;
    const dy = (y - fieldBounds.top - star.y * fieldBounds.height - star.radius) / 240;
    const strength = Math.abs(dx) >= 1 || Math.abs(dy) >= 1 ? 0 : Math.max(0, 1 - Math.hypot(dx, dy));
    if (strength > 0) {
      star.element.style.setProperty('--star-fill',
        `radial-gradient(circle, rgba(${255 - strength * 30}, ${255 - strength * 12}, ${255 - strength * 15}, ${0.8 + strength * 0.2}), rgba(${255 - strength * 155}, ${255 - strength * 75}, ${255 - strength * 35}, ${0.8 + strength * 0.15}))`);
      star.element.style.setProperty('--star-glow',
        `brightness(${1 + strength * 0.35}) drop-shadow(0 0 4px rgba(128, 201, 231, ${strength})) drop-shadow(0 0 9px rgba(138, 205, 232, ${strength * 0.9}))`);
      if (star.trailSample < 0.23) {
        star.element.style.setProperty('--trail-opacity', strength * 0.6);
        star.element.classList.add('has-light');
      } else {
        star.element.style.removeProperty('--trail-opacity');
        star.element.classList.remove('has-light');
      }
      highlightedStars.add(star);
    } else if (highlightedStars.delete(star)) {
      star.element.style.removeProperty('--star-fill');
      star.element.style.removeProperty('--star-glow');
      star.element.style.removeProperty('--trail-opacity');
      star.element.classList.remove('has-light');
    }
  }
}

window.addEventListener('pointermove', (event) => {
  if (event.pointerType === 'touch' && !event.target.closest('.header-text h1')) return;
  const isTouch = event.pointerType === 'touch';
  cursorX = event.clientX;
  cursorY = event.clientY;
  pointerActive = true;
  if (lightFrame) return;

  lightFrame = requestAnimationFrame(() => {
    lightFrame = 0;
    const fieldBounds = isTouch ? null : starfield.getBoundingClientRect();
    if (!followFrame) followFrame = requestAnimationFrame(followCursor);

    if (isTouch) return;

    highlightStars(cursorX, cursorY, fieldBounds);
  });
});

title.addEventListener('pointerdown', (event) => {
  if (event.pointerType !== 'touch') return;
  cursorX = event.clientX;
  cursorY = event.clientY;
  pointerActive = true;
  setTitleLight(cursorX, cursorY, 'pointer');
});
window.addEventListener('pointerup', (event) => {
  if (event.pointerType === 'touch') clearTitleLight();
});
window.addEventListener('pointercancel', (event) => {
  if (event.pointerType === 'touch') clearTitleLight();
});

window.addEventListener('pointerout', (event) => {
  if (!event.relatedTarget) clearTitleLight();
});
window.addEventListener('scroll', clearTitleLight, { passive: true });
window.addEventListener('blur', clearTitleLight);
