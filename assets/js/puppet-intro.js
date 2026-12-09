const stage = document.querySelector('.puppet-stage');
const introSection = document.querySelector('.header');
const introMotion = matchMedia('(prefers-reduced-motion: reduce)');
const handCanvas = stage.querySelector('.puppet-mesh');
const fallback = stage.querySelector('.puppet-fallback');
const threads = [...stage.querySelectorAll('.puppet-strings path')];
const fingers = [
  { pivot: [390, 510], tip: [255, 790], angle: -16, curl: 0.96, radius: 298, phase: 0.00 },
  { pivot: [555, 620], tip: [375, 1050], angle: 29, curl: 0.825, radius: 176, phase: 0.12 },
  { pivot: [695, 660], tip: [555, 1290], angle: 5, curl: 0.94, radius: 85, phase: 0.23 },
  { pivot: [820, 640], tip: [715, 1190], angle: 6, curl: 0.95, radius: 75, phase: 0.30 },
  { pivot: [895, 595], tip: [860, 1030], angle: 8, curl: 0.96, radius: 65, phase: 0.37 },
];
const handSize = [1199, 1312];
const imageScale = 0.86;
const wristExtension = 380;
const imageSize = [1038, 1515];
const wrist = [650, 400];
const pinchStart = 1.9;
const pinchDuration = 0.75;
const pullStart = pinchStart + pinchDuration + fingers[1].phase;
const releaseStart = pullStart + 1.2;
const releaseDelay = 0.35;
const retreatStart = releaseStart + 1.05;

function ease(value) {
  const x = Math.max(0, Math.min(1, value));
  return x * x * (3 - 2 * x);
}

// Each finger gently moves the surrounding mesh. Weights fade toward the palm
// and across the gaps, so neighboring triangles always share the same vertices.
function fingerOffsets(x, y) {
  return fingers.map(finger => {
    const dx = finger.tip[0] - finger.pivot[0];
    const dy = finger.tip[1] - finger.pivot[1];
    const length = Math.hypot(dx, dy);
    const ux = dx / length, uy = dy / length;
    const px = x - finger.pivot[0], py = y - finger.pivot[1];
    const along = (px * ux + py * uy) / length;
    const across = Math.abs(px * uy - py * ux);
    const weight = ease((along - 0.05) / 0.9) * Math.exp(-0.5 * (across / (2 * finger.radius)) ** 2);
    const angle = finger.angle * Math.PI / 180;
    const rotatedX = px * Math.cos(angle) - py * finger.curl * Math.sin(angle);
    const rotatedY = px * Math.sin(angle) + py * finger.curl * Math.cos(angle);
    return [(rotatedX - px) * weight, (rotatedY - py) * weight];
  });
}

function deformPoint(x, y, offsets, drives) {
  let dx = 0, dy = 0;
  for (let i = 0; i < fingers.length; i++) {
    dx += offsets[i][0] * drives[i];
    dy += offsets[i][1] * drives[i];
  }
  return [x + dx, y + dy];
}

function createHandMesh(image) {
  const gl = handCanvas.getContext('webgl', { alpha: true, premultipliedAlpha: true });
  if (!gl) return null;
  function shader(type, source) {
    const result = gl.createShader(type);
    gl.shaderSource(result, source);
    gl.compileShader(result);
    if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(result));
    return result;
  }
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER, `
    attribute vec2 point;
    attribute vec2 uv;
    uniform vec2 viewport;
    uniform vec2 origin;
    uniform vec2 wrist;
    uniform float scale;
    uniform float tilt;
    varying vec2 texturePoint;
    void main() {
      vec2 p = point - wrist;
      float c = cos(tilt), s = sin(tilt);
      vec2 position = origin + scale * (wrist + vec2(c*p.x-s*p.y, s*p.x+c*p.y));
      gl_Position = vec4(2.0 * position.x / viewport.x - 1.0, 1.0 - 2.0 * position.y / viewport.y, 0.0, 1.0);
      texturePoint = uv;
    }
  `));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, `
    precision mediump float;
    uniform sampler2D image;
    varying vec2 texturePoint;
    void main() { gl_FragColor = texture2D(image, texturePoint); }
  `));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);

  const columns = 64, rows = 72;
  const vertices = [];
  const data = new Float32Array((columns + 1) * (rows + 1) * 4);
  const indices = [];
  for (let row = 0; row <= rows; row++) {
    for (let col = 0; col <= columns; col++) {
      const x = handSize[0] * col / columns;
      const y = -wristExtension / imageScale + (handSize[1] + wristExtension / imageScale) * row / rows;
      vertices.push({ x, y, offsets: fingerOffsets(x, y) });
      const i = (row * (columns + 1) + col) * 4;
      data[i + 2] = x * imageScale / imageSize[0];
      data[i + 3] = (y * imageScale + wristExtension) / imageSize[1];
      if (row < rows && col < columns) {
        const n = row * (columns + 1) + col;
        indices.push(n, n + 1, n + columns + 1, n + 1, n + columns + 2, n + columns + 1);
      }
    }
  }
  const vertexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_DRAW);
  for (const [name, offset] of [['point', 0], ['uv', 8]]) {
    const location = gl.getAttribLocation(program, name);
    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 16, offset);
  }
  const indexBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indexBuffer);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(indices), gl.STATIC_DRAW);
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.uniform1i(gl.getUniformLocation(program, 'image'), 0);

  return function draw(width, height, x, y, scale, tilt, drives) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pixelWidth = Math.max(1, Math.round(width * dpr));
    const pixelHeight = Math.max(1, Math.round(height * dpr));
    if (handCanvas.width !== pixelWidth || handCanvas.height !== pixelHeight) {
      handCanvas.width = pixelWidth;
      handCanvas.height = pixelHeight;
    }
    gl.viewport(0, 0, pixelWidth, pixelHeight);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    vertices.forEach((vertex, i) => {
      let x = vertex.x, y = vertex.y;
      for (let j = 0; j < fingers.length; j++) {
        x += vertex.offsets[j][0] * drives[j];
        y += vertex.offsets[j][1] * drives[j];
      }
      data[i * 4] = x;
      data[i * 4 + 1] = y;
    });
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
    gl.uniform2f(gl.getUniformLocation(program, 'viewport'), width, height);
    gl.uniform2f(gl.getUniformLocation(program, 'origin'), x, y);
    gl.uniform2f(gl.getUniformLocation(program, 'wrist'), wrist[0], wrist[1]);
    gl.uniform1f(gl.getUniformLocation(program, 'scale'), scale);
    gl.uniform1f(gl.getUniformLocation(program, 'tilt'), tilt);
    gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
  };
}

if (!introMotion.matches && !location.hash) {
  const asset = new Image();
  asset.src = 'assets/images/silver-hand-long-wrist.png';
  (asset.decode ? asset.decode().catch(() => {}) : Promise.resolve()).then(() => {
    if (!asset.naturalWidth || document.hidden || introSection.getBoundingClientRect().bottom <= 0) {
      window.dispatchEvent(new Event('opening-cancel'));
      return;
    }
    let drawMesh;
    try { drawMesh = createHandMesh(asset); } catch { drawMesh = null; }
    if (!drawMesh) {
      handCanvas.style.display = 'none';
      fallback.style.display = 'block';
    }
    stage.classList.add('is-playing');
    let start, animation;
    let lifted = false, released = false, cancelled = false;
    let scrolling = false, visible = true, pausedAt;
    let handOverTitle = false;
    const stringControls = fingers.map(() => ({ x: 0, y: 0, vx: 0, vy: 0 }));
    let stringTime;
    const fingertipOffsets = fingers.map(finger => fingerOffsets(...finger.tip));
    const width = stage.clientWidth, height = stage.clientHeight;
    const handWidth = Math.max(85, Math.min(155, width * 0.12)) * 0.5;
    const scale = handWidth / handSize[0];
    const titleBounds = document.querySelector('.header-text h1').getBoundingClientRect();
    const sectionBounds = introSection.getBoundingClientRect();
    const margin = 48;
    const choices = [];
    for (let row = 0; row <= 11; row++) {
      for (let col = 1; col <= 9; col++) {
        const x = col / 10, y = 0.25 + row * 0.05;
        const screenX = sectionBounds.left + x * width;
        const screenY = sectionBounds.top + y * height;
        if (screenX < titleBounds.left - margin || screenX > titleBounds.right + margin ||
            screenY < titleBounds.top - margin || screenY > titleBounds.bottom + margin) {
          choices.push({ x, y });
        }
      }
    }
    const target = choices.length ? choices[Math.floor(Math.random() * choices.length)] : { x: 0.5, y: 0.8 };
    const wave = introSection.querySelector('.wave');
    const gridWidth = Math.max(2, Math.round(wave.clientWidth / (window.waveGPU ? 8 : waveCellSize)));
    const gridHeight = Math.max(2, Math.round(wave.clientHeight / ((window.waveGPU ? 8 : waveCellSize) * Math.SQRT1_2)));
    const cellX = Math.round(gridWidth * target.x);
    const cellY = window.waveGPU
      ? Math.round(gridHeight * (1 - target.y * height / wave.clientHeight))
      : Math.floor(gridHeight * target.y * height / wave.clientHeight);
    const waveX = (cellX + (window.waveGPU ? 0 : 0.25)) / gridWidth;
    const waveY = (window.waveGPU ? 1 - cellY / gridHeight : (cellY + 0.25) / gridHeight) * wave.clientHeight / height;
    const targetX = cellX * wave.clientWidth / (window.waveGPU ? gridWidth - 1 : gridWidth);
    const targetY = (window.waveGPU ? 1 - cellY / (gridHeight - 1) : cellY / gridHeight) * wave.clientHeight;
    const pinchDrives = drawMesh ? fingers.map(finger => ease((pullStart - pinchStart - finger.phase) / pinchDuration)) : fingers.map(() => 0);
    const pinch = fingers.slice(0, 2).map((finger, index) => deformPoint(...finger.tip, fingertipOffsets[index], pinchDrives));
    const pinchX = (pinch[0][0] + pinch[1][0]) / 2 - wrist[0];
    const pinchY = (pinch[0][1] + pinch[1][1]) / 2 - wrist[1];
    const pinchTilt = (-8 + 2 * Math.sin(pullStart * 1.1)) * Math.PI / 180;
    const handX = targetX + 1 - (wrist[0] + pinchX * Math.cos(pinchTilt) - pinchY * Math.sin(pinchTilt)) * scale;
    const handY = targetY - (wrist[1] + pinchX * Math.sin(pinchTilt) + pinchY * Math.cos(pinchTilt)) * scale;

    function cancel() {
      if (cancelled) return;
      cancelled = true;
      cancelAnimationFrame(animation);
      stage.classList.remove('is-playing');
      if (handOverTitle) window.puppetTitleLight?.clear();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('intro-scroll-start', pauseForScroll);
      window.removeEventListener('intro-scroll-end', resumeAfterScroll);
      observer.disconnect();
      handCanvas.removeEventListener('webglcontextlost', cancel);
      window.dispatchEvent(new Event('opening-cancel'));
    }
    function pause() {
      if (pausedAt !== undefined) return;
      pausedAt = performance.now();
      cancelAnimationFrame(animation);
    }
    function resume() {
      if (cancelled || scrolling || !visible || pausedAt === undefined) return;
      if (start !== undefined) start += performance.now() - pausedAt;
      pausedAt = undefined;
      animation = requestAnimationFrame(frame);
    }
    function pauseForScroll() { scrolling = true; pause(); }
    function resumeAfterScroll() { scrolling = false; resume(); }
    function onResize() { if (stage.clientWidth !== width) cancel(); }
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) resume();
      else pause();
    });
    observer.observe(introSection);
    handCanvas.addEventListener('webglcontextlost', cancel, { once: true });
    window.addEventListener('resize', onResize);
    window.addEventListener('intro-scroll-start', pauseForScroll);
    window.addEventListener('intro-scroll-end', resumeAfterScroll);

    function frame(now) {
      if (document.hidden || introMotion.matches) return cancel();
      if (start === undefined) start = now;
      const time = (now - start) / 1000;
      const stringStep = stringTime === undefined ? 0 : Math.min((time - stringTime), 1 / 30);
      stringTime = time;
      const descentProgress = Math.min(1, time / 2.5);
      const descent = 1 - (1 - descentProgress ** 2) ** 4;
      const lifting = ease((time - pullStart) / (openingPullSteps / 60));
      const retreatProgress = Math.max(0, Math.min(1, (time - retreatStart) / 2));
      const retreat = 0.99 * ease(retreatProgress) + 0.01 * (1 - (1 - retreatProgress) ** 2);
      const stringRetreat = Math.min(1, retreatProgress * 8);
      const dropProgress = Math.max(0, Math.min(1, (time - releaseStart - releaseDelay) / (retreatStart - releaseStart - releaseDelay)));
      const drop = 7 * Math.sin(Math.PI * dropProgress) ** 2.3 * Math.sin(1.5 * Math.PI * dropProgress);
      const x = handX;
      const pullDistance = window.waveGPU ? 6 * wave.clientHeight / gridHeight : 0;
      const y = handY - (1 - descent) * height * 0.8 - lifting * pullDistance + drop - retreat * height;
      const tilt = (-8 + 2 * Math.sin(time * 1.1) * (1 - retreat)) * Math.PI / 180;
      const drives = fingers.map((finger, index) => {
        const close = ease((time - pinchStart - finger.phase) / pinchDuration);
        const releaseTime = time - releaseStart;
        const releasePhase = index < 2 ? finger.phase : fingers[1].phase;
        const release = ease((releaseTime - releasePhase * 0.45 + Math.max(0, releaseTime - releaseDelay) * 0.5) / 0.9);
        const sway = Math.sin(time * 2.1 + index * 0.75) * 0.055 * (1 - descent);
        const remainingCurl = index < 2 ? 0.4 : 0;
        return close * (1 - (1 - remainingCurl) * release) + sway;
      });
      const meshDrives = drawMesh ? drives : fingers.map(() => 0);
      if (drawMesh) drawMesh(width, height, x, y, scale, tilt, meshDrives);
      else fallback.style.transform = `translate(${x}px, ${y}px) scale(${scale}) translate(${wrist[0]}px, ${wrist[1]}px) rotate(${tilt}rad) translate(${-wrist[0]}px, ${-wrist[1]}px) translate(0, ${-wristExtension / imageScale}px) scale(${1 / imageScale})`;

      const stageBounds = stage.getBoundingClientRect();
      const handLeft = stageBounds.left + x + 150 * scale;
      const handRight = stageBounds.left + x + 1030 * scale;
      const handTop = stageBounds.top + y + 100 * scale;
      const handBottom = stageBounds.top + y + 1290 * scale;
      const lightX = (handLeft + handRight) / 2;
      const lightY = (handTop + handBottom) / 2;
      const overTitle = lightX >= titleBounds.left - 300 && lightX <= titleBounds.right + 300 &&
        lightY >= titleBounds.top - 200 && lightY <= titleBounds.bottom + 200;
      if (overTitle) {
        window.puppetTitleLight?.move(lightX, lightY, titleBounds);
      } else if (handOverTitle) {
        window.puppetTitleLight?.clear();
      }
      handOverTitle = overTitle;

      fingers.forEach((finger, index) => {
        const point = deformPoint(...finger.tip, fingertipOffsets[index], meshDrives);
        const dx = point[0] - wrist[0], dy = point[1] - wrist[1];
        const endX = x + (wrist[0] + dx * Math.cos(tilt) - dy * Math.sin(tilt)) * scale;
        const endY = y + (wrist[1] + dx * Math.sin(tilt) + dy * Math.cos(tilt)) * scale;
        const anchorX = targetX + (index - 2) * handWidth * 0.30;
        const slack = (1 - Math.max(0, Math.min(1, drives[index]))) * (5 + 2 * Math.sin(time * 1.7 + index));
        const controlX = (anchorX + endX) / 2 + (index % 2 ? -slack : slack);
        const controlY = endY * 0.55;
        const control = stringControls[index];
        if (!stringStep) {
          control.x = controlX;
          control.y = controlY;
        } else {
          const stiffness = 100 - 50 * stringRetreat;
          const damping = 18 - 5 * stringRetreat;
          control.vx += (stiffness * (controlX - control.x) - damping * control.vx) * stringStep;
          control.vy += (stiffness * (controlY - control.y) - damping * control.vy) * stringStep;
          control.x += control.vx * stringStep;
          control.y += control.vy * stringStep;
        }
        threads[index].setAttribute('d', `M ${anchorX} 0 Q ${control.x} ${control.y} ${endX} ${endY}`);
      });
      if (!lifted && time >= pullStart) {
        lifted = true;
        window.dispatchEvent(new CustomEvent('opening-lift', { detail: { x: waveX, y: waveY } }));
      }
      if (!released && time >= releaseStart + releaseDelay) {
        released = true;
        window.dispatchEvent(new Event('opening-release'));
      }
      if (time < retreatStart + 2.1) animation = requestAnimationFrame(frame);
      else {
        stage.classList.remove('is-playing');
        if (handOverTitle) window.puppetTitleLight?.clear();
        window.removeEventListener('resize', onResize);
        window.removeEventListener('intro-scroll-start', pauseForScroll);
        window.removeEventListener('intro-scroll-end', resumeAfterScroll);
        observer.disconnect();
        handCanvas.removeEventListener('webglcontextlost', cancel);
      }
    }
    animation = requestAnimationFrame(frame);
  });
}
