if (!window.waveGPU) {
let waveCanvas = document.querySelector('.wave');
const waveSection = document.querySelector('.header');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
let width, height, outputWidth, outputHeight;
let setLocalRunning;
let visible = false;
let introPresent = false;
let worker, engine, generation = 0;
let transferred = false;
function useLocalEngine() {
  worker?.terminate();
  worker = null;
  if (transferred) {
    const replacement = waveCanvas.cloneNode();
    waveCanvas.replaceWith(replacement);
    waveCanvas = replacement;
  }
  engine = createWaveEngine(waveCanvas);
  setLocalRunning = createWaveLoop(engine, finishWave);
}
try {
  if (!waveCanvas.transferControlToOffscreen) throw Error();
  worker = new Worker(new URL('wave-worker.js', document.currentScript.src));
  const canvas = waveCanvas.transferControlToOffscreen();
  transferred = true;
  worker.postMessage({ canvas }, [canvas]);
  worker.onerror = () => {
    useLocalEngine();
    outputWidth = undefined;
    resizeWave();
    if (introPresent && !reducedMotion.matches && !document.hidden) randomRipple();
  };
  worker.onmessage = ({ data }) => {
    if (data.fallback) worker.onerror();
    else if (data.generation === generation) finishWave();
  };
} catch {
  useLocalEngine();
}
let waveActive = false;
let rippleTimer, hasEntered = false;
let openingPending = !reducedMotion.matches && !location.hash;
let scrolling = false;

function resizeWave() {
  const w = Math.max(2, waveCanvas.clientWidth), h = Math.max(2, waveCanvas.clientHeight);
  if (w === outputWidth && h === outputHeight) return;
  outputWidth = w;
  outputHeight = h;
  width = Math.max(2, Math.round(w / waveCellSize));
  height = Math.max(2, Math.round(h / (waveCellSize * Math.SQRT1_2)));
  generation++;
  waveActive = false;
  updateWave();
  if (worker) worker.postMessage({ w, h });
  else engine.resizeWave(w, h);
}

function disturbWave(x, y, lift = 1, first = false) {
  generation++;
  waveActive = true;
  if (worker) worker.postMessage({ x, y, generation, lift, first });
  else if (first) engine.openWave(x, y, lift);
  else engine.disturbWave(x, y, lift);
  scheduleRipple();
}

function randomRipple(lift = 1, first = false) {
  disturbWave(Math.floor(width * (first ? 0.72 : 0.2 + Math.random() * 0.6)),
    Math.floor(height * (first ? 0.6 * waveSection.clientHeight / waveCanvas.clientHeight : 0.2 + Math.random() * 0.6)), lift, first);
  updateWave();
}

function scheduleRipple() {
  clearTimeout(rippleTimer);
  if (introPresent && !reducedMotion.matches && !document.hidden) {
    rippleTimer = setTimeout(randomRipple, 30000);
  }
}

function finishWave() {
  waveActive = false;
  if (introPresent && !reducedMotion.matches && !document.hidden) randomRipple();
}

function updateWave() {
  const running = visible && waveActive && !scrolling && !reducedMotion.matches && !document.hidden;
  if (worker) worker.postMessage({ running });
  else setLocalRunning(running);
}

waveSection.addEventListener('click', (event) => {
  if (reducedMotion.matches) return;
  const bounds = waveCanvas.getBoundingClientRect();
  disturbWave(Math.floor((event.clientX - bounds.left) / bounds.width * width),
    Math.floor((event.clientY - bounds.top) / bounds.height * height));
  updateWave();
});
function resizeSurface() {
  resizeWave();
  if (!openingPending && introPresent && !waveActive && !reducedMotion.matches && !document.hidden) randomRipple();
}
if (typeof ResizeObserver === 'function') new ResizeObserver(resizeSurface).observe(waveCanvas);
else window.addEventListener('resize', resizeSurface);
document.addEventListener('visibilitychange', () => {
  scheduleRipple();
  updateWave();
});
reducedMotion.addEventListener('change', () => {
  if (introPresent && !waveActive && !reducedMotion.matches && !document.hidden) randomRipple();
  else { scheduleRipple(); updateWave(); }
});
new IntersectionObserver(([entry]) => {
  const wasPresent = introPresent;
  visible = entry.isIntersecting && entry.intersectionRatio > 0;
  introPresent = entry.intersectionRatio >= 0.5;
  if (introPresent && !wasPresent) {
    if (!openingPending && (hasEntered || !waveActive) && !reducedMotion.matches && !document.hidden) randomRipple();
    else scheduleRipple();
    hasEntered = true;
  } else if (!introPresent) {
    clearTimeout(rippleTimer);
  }
  updateWave();
}, { threshold: [0, 0.5] }).observe(waveSection);
resizeWave();
window.addEventListener('opening-lift', (event) => {
  openingPending = false;
  if (!introPresent || reducedMotion.matches || document.hidden) return;
  disturbWave(Math.floor(width * (event.detail?.x ?? 0.72)),
    Math.floor(height * (event.detail?.y ?? 0.6) * waveSection.clientHeight / waveCanvas.clientHeight), 4, true);
  updateWave();
});
window.addEventListener('intro-scroll-start', () => { scrolling = true; updateWave(); });
window.addEventListener('intro-scroll-end', () => { scrolling = false; updateWave(); });
window.addEventListener('opening-release', () => {
  openingPending = false;
  if (worker) worker.postMessage({ release: true });
  else engine.releaseWave();
  updateWave();
});
window.addEventListener('opening-cancel', () => {
  openingPending = false;
  if (worker) worker.postMessage({ release: true });
  else engine.releaseWave();
  if (introPresent && !waveActive && !reducedMotion.matches && !document.hidden) randomRipple();
});
}
