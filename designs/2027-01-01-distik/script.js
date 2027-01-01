/* ==========================================================================
   DISTIK // CLIENT SYSTEM KINETICS & WEBGL THERMAL PEEL ENGINE
   ========================================================================== */

document.addEventListener('DOMContentLoaded', () => {
  initClock();
  initCursorTracker();
  initAudioSynthesizer();
  initVelocityCounterbalance();
  initWaveOscillator();
  initThermalLookbook();
  initCartManifestDrawer();
  initCalibrationSimulation();
  initEffectInfoBadge();
});

/* 1. HUD UTC REALTIME CLOCK */
function initClock() {
  const clockEl = document.getElementById('hudClock');
  if (!clockEl) return;
  
  function updateClock() {
    const now = new Date();
    const utc = now.toUTCString().split(' ')[4] + ' UTC';
    clockEl.textContent = utc;
  }
  setInterval(updateClock, 1000);
  updateClock();
}

/* 2. CUSTOM HUD RETICLE CURSOR */
function initCursorTracker() {
  const tracker = document.getElementById('cursorTracker');
  const coordsEl = document.getElementById('cursorCoords');
  if (!tracker) return;

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    tracker.style.left = `${mouseX}px`;
    tracker.style.top = `${mouseY}px`;

    if (coordsEl) {
      coordsEl.textContent = `${(mouseX / window.innerWidth * 100).toFixed(1)} // ${(mouseY / window.innerHeight * 100).toFixed(1)}`;
    }
  });

  const interactiveElements = document.querySelectorAll('a, button, .garment-card, .manifest-cell');
  interactiveElements.forEach(el => {
    el.addEventListener('mouseenter', () => {
      tracker.style.width = '48px';
      tracker.style.height = '48px';
      tracker.style.borderColor = '#CCFF00';
      triggerAudioChirp(880, 0.04);
    });
    el.addEventListener('mouseleave', () => {
      tracker.style.width = '28px';
      tracker.style.height = '28px';
      tracker.style.borderColor = 'var(--accent)';
    });
  });
}

/* 3. SYNTHETIC WEB AUDIO FEEDBACK (ZERO ASSET DEPENDENCY) */
let audioCtx = null;
let audioEnabled = false;

function initAudioSynthesizer() {
  const btn = document.getElementById('audioToggle');
  if (!btn) return;

  btn.addEventListener('click', () => {
    if (!audioCtx) {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    audioEnabled = !audioEnabled;
    btn.classList.toggle('active', audioEnabled);
    btn.textContent = audioEnabled ? 'AUDIO [ACTIVE]' : 'AUDIO [OFF]';
    if (audioEnabled) {
      triggerAudioChirp(520, 0.08, 'triangle');
    }
  });
}

function triggerAudioChirp(freq = 440, duration = 0.05, type = 'sine') {
  if (!audioEnabled || !audioCtx) return;
  try {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.5, audioCtx.currentTime + duration);
    
    gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + duration);
    
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + duration);
  } catch (err) {
    // Gracefully ignore audio constraints
  }
}

/* 4. OPPOSING VELOCITY KINETIC TRACKS */
function initVelocityCounterbalance() {
  const trackNorth = document.getElementById('trackNorth');
  const trackSouth = document.getElementById('trackSouth');
  if (!trackNorth || !trackSouth) return;

  let lastScrollY = window.scrollY;
  let smoothOffset = 0;

  function tick() {
    const targetOffset = window.scrollY * 0.35;
    smoothOffset += (targetOffset - smoothOffset) * 0.1;
    trackNorth.style.transform = `translateX(${-smoothOffset % 800}px)`;
    trackSouth.style.transform = `translateX(${(smoothOffset % 800) - 400}px)`;
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

/* 5. CANVAS WAVE OSCILLATOR FOR TELEMETRY RAIL */
function initWaveOscillator() {
  const canvas = document.getElementById('waveGraph');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let step = 0;

  function drawWave() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#CCFF00';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    
    for (let x = 0; x < canvas.width; x++) {
      const y = (canvas.height / 2) + Math.sin((x * 0.18) + step) * 10 + Math.cos((x * 0.08) - step * 0.5) * 4;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    step += 0.08;
    requestAnimationFrame(drawWave);
  }
  drawWave();
}

/* 6. SIGNATURE EFFECT: MULTI-MODE WEBGL THERMAL PEEL ENGINE */
function initThermalLookbook() {
  const container = document.querySelector('.thermal-stage-container');
  const canvas = document.getElementById('thermalCanvas');
  const cards = document.querySelectorAll('.garment-card');
  const hudEl = document.getElementById('thermalHud');
  const hudTemp = document.getElementById('hudTempDisplay');
  const hudCoord = document.getElementById('hudCoordDisplay');
  const modeButtons = document.querySelectorAll('.mode-btn');
  const labelShader = document.getElementById('activeShaderLabel');

  if (!container || !canvas || cards.length === 0) return;

  const gl = canvas.getContext('webgl');
  if (!gl) {
    console.warn('DISTIK: WebGL 1.0 unsupported. CSS fallback engaged.');
    return;
  }

  function resizeCanvas() {
    const rect = container.getBoundingClientRect();
    canvas.width = rect.width;
    canvas.height = rect.height;
    gl.viewport(0, 0, canvas.width, canvas.height);
  }

  resizeCanvas();
  window.addEventListener('resize', resizeCanvas);

  // Shaders definition
  const vsSource = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = (a_pos + 1.0) * 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  const fsSource = `
    precision mediump float;
    varying vec2 v_uv;
    uniform vec2 u_resolution;
    uniform vec2 u_mouse;
    uniform float u_time;
    uniform float u_intensity;
    uniform int u_mode; // 0: FLIR, 1: NIGHT_VISION, 2: MONO_STATIC

    vec3 getFLIR(float t) {
      vec3 c0 = vec3(0.01, 0.03, 0.15);
      vec3 c1 = vec3(0.55, 0.0, 0.85);
      vec3 c2 = vec3(1.0, 0.12, 0.02);
      vec3 c3 = vec3(0.8, 1.0, 0.0);
      vec3 c4 = vec3(1.0, 1.0, 1.0);
      if (t < 0.25) return mix(c0, c1, t * 4.0);
      if (t < 0.5)  return mix(c1, c2, (t - 0.25) * 4.0);
      if (t < 0.75) return mix(c2, c3, (t - 0.5) * 4.0);
      return mix(c3, c4, (t - 0.75) * 4.0);
    }

    vec3 getNVG(float t) {
      vec3 c0 = vec3(0.0, 0.08, 0.02);
      vec3 c1 = vec3(0.1, 0.65, 0.18);
      vec3 c2 = vec3(0.8, 1.0, 0.75);
      return mix(c0, mix(c1, c2, t), t);
    }

    vec3 getMono(float t) {
      return vec3(t * 0.95);
    }

    void main() {
      vec2 st = gl_FragCoord.xy / u_resolution.xy;
      vec2 mNorm = u_mouse / u_resolution;
      mNorm.y = 1.0 - mNorm.y; // Invert WebGL coordinate

      float d = distance(st, mNorm);
      float ripple = sin(d * 42.0 - u_time * 6.0) * 0.05 * u_intensity;
      float field = smoothstep(0.42, 0.02, d) * u_intensity;
      float heatVal = clamp(field * 1.5 + ripple, 0.0, 1.0);

      vec3 color = vec3(0.0);
      if (u_mode == 0) {
        color = getFLIR(heatVal);
      } else if (u_mode == 1) {
        color = getNVG(heatVal);
      } else {
        color = getMono(heatVal);
      }

      float alpha = smoothstep(0.02, 0.2, heatVal) * 0.88 * u_intensity;
      gl_FragColor = vec4(color, alpha);
    }
  `;

  function compileShader(src, type) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
      console.error(gl.getShaderInfoLog(s));
      gl.deleteShader(s);
      return null;
    }
    return s;
  }

  const vs = compileShader(vsSource, gl.VERTEX_SHADER);
  const fs = compileShader(fsSource, gl.FRAGMENT_SHADER);
  const program = gl.createProgram();
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.useProgram(program);

  const quadBuffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
    -1, -1,  1, -1, -1,  1,
    -1,  1,  1, -1,  1,  1
  ]), gl.STATIC_DRAW);

  const aPos = gl.getAttribLocation(program, 'a_pos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const uRes = gl.getUniformLocation(program, 'u_resolution');
  const uMouse = gl.getUniformLocation(program, 'u_mouse');
  const uTime = gl.getUniformLocation(program, 'u_time');
  const uIntensity = gl.getUniformLocation(program, 'u_intensity');
  const uMode = gl.getUniformLocation(program, 'u_mode');

  let currentMode = 0; // 0: FLIR, 1: NVG, 2: MONO
  let targetIntensity = 0.0;
  let currentIntensity = 0.0;
  let mouseX = 0;
  let mouseY = 0;
  let startT = performance.now();

  // Mode switchers
  modeButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      modeButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const modeKey = btn.getAttribute('data-shader');
      if (modeKey === 'flir') {
        currentMode = 0;
        labelShader.textContent = 'FRAGMENT_IR_PEEL';
      } else if (modeKey === 'night') {
        currentMode = 1;
        labelShader.textContent = 'NVG_PHOSPHOR_ARRAY';
      } else {
        currentMode = 2;
        labelShader.textContent = 'STATIC_MONOCHROME';
      }
      triggerAudioChirp(600, 0.06, 'square');
    });
  });

  // Garment card interactivity
  cards.forEach(card => {
    const coordSpan = card.querySelector('.scatter-coord');
    const originalCoords = coordSpan ? coordSpan.textContent : '';
    const baseTemp = parseFloat(card.getAttribute('data-temp') || '38.0');

    card.addEventListener('mouseenter', () => {
      targetIntensity = 1.0;
      canvas.classList.add('active');
      if (hudEl) hudEl.classList.add('active');
      triggerAudioChirp(340, 0.05);
    });

    card.addEventListener('mouseleave', () => {
      targetIntensity = 0.0;
      if (hudEl) hudEl.classList.remove('active');
      if (coordSpan) coordSpan.textContent = originalCoords;
    });

    card.addEventListener('mousemove', (e) => {
      const containerRect = container.getBoundingClientRect();
      mouseX = e.clientX - containerRect.left;
      mouseY = e.clientY - containerRect.top;

      // Dynamic HUD update
      if (hudEl) {
        hudEl.style.left = `${mouseX}px`;
        hudEl.style.top = `${mouseY}px`;
        const fluctuatingTemp = (baseTemp + (Math.sin(performance.now() * 0.01) * 3.5)).toFixed(1);
        if (hudTemp) hudTemp.textContent = `${fluctuatingTemp}°C`;
        if (hudCoord) hudCoord.textContent = `LOC [${Math.round(mouseX)}, ${Math.round(mouseY)}]`;
      }

      // Scatter typography coordinates
      if (coordSpan) {
        const rx = (e.offsetX + (Math.random() - 0.5) * 8).toFixed(1);
        const ry = (e.offsetY + (Math.random() - 0.5) * 8).toFixed(1);
        coordSpan.textContent = `[X: ${rx} // Y: ${ry}] [HEAT_SURGE: ${(baseTemp + Math.random() * 4).toFixed(1)}°C]`;
      }
    });
  });

  // WebGL Render Loop
  function render() {
    const elapsed = (performance.now() - startT) * 0.001;
    currentIntensity += (targetIntensity - currentIntensity) * 0.12;

    if (currentIntensity < 0.005 && targetIntensity === 0.0) {
      canvas.classList.remove('active');
    }

    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform2f(uMouse, mouseX, mouseY);
    gl.uniform1f(uTime, elapsed);
    gl.uniform1f(uIntensity, currentIntensity);
    gl.uniform1i(uMode, currentMode);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);
}

/* 7. INTERACTIVE CART MANIFEST SYSTEM */
function initCartManifestDrawer() {
  const cartBtn = document.getElementById('cartBtn');
  const cartModal = document.getElementById('cartModal');
  const closeBtn = document.getElementById('cmCloseBtn');
  const backdrop = document.getElementById('cmBackdrop');
  const counter = document.getElementById('cartCounter');
  const body = document.getElementById('cmBody');
  const totalValEl = document.getElementById('cmTotalVal');
  const acquireBtns = document.querySelectorAll('.acquire-btn');
  const checkoutBtn = document.getElementById('cmCheckoutBtn');

  let cart = [];

  function updateCartUI() {
    if (counter) counter.textContent = cart.length;
    
    if (!body) return;
    if (cart.length === 0) {
      body.innerHTML = '<div class="cm-empty">NO TACTICAL UNITS COMMANDEERED.</div>';
      if (totalValEl) totalValEl.textContent = '$0.00';
      return;
    }

    let sum = 0;
    body.innerHTML = '';
    cart.forEach((item, index) => {
      sum += item.price;
      const row = document.createElement('div');
      row.className = 'cm-item';
      row.innerHTML = `
        <div>
          <div class="cm-item-name">${item.name}</div>
          <div class="cm-item-price">$${item.price}.00 USD // MIL_SPEC</div>
        </div>
        <button class="cm-item-del" data-index="${index}">[PURGE]</button>
      `;
      body.appendChild(row);
    });

    if (totalValEl) totalValEl.textContent = `$${sum.toFixed(2)}`;

    // Purge item events
    body.querySelectorAll('.cm-item-del').forEach(delBtn => {
      delBtn.addEventListener('click', (e) => {
        const idx = parseInt(delBtn.getAttribute('data-index') || '0', 10);
        cart.splice(idx, 1);
        updateCartUI();
        triggerAudioChirp(260, 0.05, 'sawtooth');
      });
    });
  }

  function openModal() {
    if (cartModal) {
      cartModal.classList.add('open');
      cartModal.setAttribute('aria-hidden', 'false');
      triggerAudioChirp(480, 0.05);
    }
  }

  function closeModal() {
    if (cartModal) {
      cartModal.classList.remove('open');
      cartModal.setAttribute('aria-hidden', 'true');
      triggerAudioChirp(320, 0.04);
    }
  }

  if (cartBtn) cartBtn.addEventListener('click', openModal);
  if (closeBtn) closeBtn.addEventListener('click', closeModal);
  if (backdrop) backdrop.addEventListener('click', closeModal);

  acquireBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      const name = btn.getAttribute('data-item') || 'SPEC_ITEM';
      const price = parseFloat(btn.getAttribute('data-price') || '500');
      cart.push({ name, price });
      updateCartUI();
      openModal();
      triggerAudioChirp(720, 0.08, 'square');
    });
  });

  if (checkoutBtn) {
    checkoutBtn.addEventListener('click', () => {
      if (cart.length === 0) return;
      checkoutBtn.textContent = 'DISPATCH ENCRYPTED // APPROVED';
      triggerAudioChirp(880, 0.15, 'triangle');
      setTimeout(() => {
        cart = [];
        updateCartUI();
        checkoutBtn.textContent = 'INITIALIZE SECURE DISPATCH';
        closeModal();
      }, 1200);
    });
  }
}

/* 8. FLIR CALIBRATION SIMULATION BUTTON */
function initCalibrationSimulation() {
  const btn = document.getElementById('calibrateBtn');
  const tempEl = document.getElementById('telemetryTemp');
  const dialNum = document.getElementById('dialNum');
  const dialFill = document.getElementById('dialFill');

  if (!btn) return;

  btn.addEventListener('click', () => {
    btn.querySelector('span').textContent = 'CALIBRATING SENSORS...';
    triggerAudioChirp(700, 0.1, 'sawtooth');

    let step = 0;
    const interval = setInterval(() => {
      step++;
      const val = (92 + Math.random() * 7.9).toFixed(1);
      if (dialNum) dialNum.textContent = val;
      if (dialFill) dialFill.style.width = `${val}%`;
      if (tempEl) tempEl.textContent = `-${Math.floor(20 + Math.random() * 8)}°C / +${Math.floor(45 + Math.random() * 8)}°C`;

      if (step > 6) {
        clearInterval(interval);
        btn.querySelector('span').textContent = 'CALIBRATION LOCKED';
        setTimeout(() => {
          btn.querySelector('span').textContent = 'RUN FLIR CALIBRATION';
        }, 1800);
      }
    }, 120);
  });
}

/* 9. COLLAPSIBLE SIGNATURE EFFECT INFO BADGE */
function initEffectInfoBadge() {
  const toggleBtn = document.getElementById('effectBadgeToggle');
  const drawer = document.getElementById('effectBadgeDrawer');
  const chevron = document.getElementById('badgeChevron');

  if (!toggleBtn || !drawer || !chevron) return;

  toggleBtn.addEventListener('click', () => {
    const isOpen = drawer.classList.toggle('active');
    chevron.classList.toggle('open', isOpen);
    toggleBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    triggerAudioChirp(isOpen ? 540 : 400, 0.04);
  });
}
