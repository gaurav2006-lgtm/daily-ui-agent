/**
 * KINESCOPE // Hi-Fi Audiovisual Broadcast Console Engine
 * Signature Effect: Acoustic Phosphor Oscilloscope Wave-Mask with Velocity Slicing
 * Layout Twist: Bisecting SMPTE Timecode Axis scrubbing interactive filmstrip carousel
 */

document.addEventListener('DOMContentLoaded', () => {
  // 1. DOM References
  const stageViewport = document.getElementById('stage-viewport');
  const filmstripTrack = document.getElementById('filmstrip-track');
  const cells = document.querySelectorAll('.film-cell');
  const liveSmpte = document.getElementById('live-smpte');
  const playhead = document.getElementById('playhead-cursor');
  const axisRuler = document.getElementById('axis-ruler');
  const rulerTicks = document.getElementById('ruler-ticks');
  const activeClipLabel = document.getElementById('active-clip-label');
  const telemetryAccel = document.getElementById('telemetry-accel');
  const emitterStatus = document.getElementById('emitter-status');
  const btnPlayPause = document.getElementById('btn-play-pause');
  const playbackText = document.getElementById('playback-text');
  const btnResetHead = document.getElementById('btn-reset-head');
  const masterTally = document.getElementById('master-tally');
  const synthToggle = document.getElementById('synth-toggle');
  const audioCarrierReadout = document.getElementById('audio-carrier-readout');

  // Badge Elements
  const badgeToggle = document.getElementById('badge-toggle');
  const badgeDrawer = document.getElementById('badge-drawer');
  const badgeChevron = badgeToggle.querySelector('.badge-chevron');

  // 2. Generate Ruler Ticks with Sub-divisions
  function generateRuler() {
    const totalTicks = 96;
    let html = '';
    for (let i = 0; i < totalTicks; i++) {
      const isMajor = i % 6 === 0;
      const frame = (i * 2.5).toFixed(0);
      const label = isMajor ? `:${frame < 10 ? '0' + frame : frame}` : '';
      html += `<div class="ruler-tick ${isMajor ? 'major' : ''}">${label}</div>`;
    }
    rulerTicks.innerHTML = html;
  }
  generateRuler();

  // 3. State Management
  let isPlaying = true;
  let totalFrames = 134020;
  let currentScrubProgress = 0.2;
  let targetScrubProgress = 0.2;
  let carouselTranslateX = 0;
  let maxTrackScroll = 0;

  // Pointer Physics for Signature Oscilloscope
  const pointer = {
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    velocity: 0,
    filteredVelocity: 0,
    lastTime: performance.now()
  };

  // 4. Web Audio API Analog Synthesizer Simulator
  let audioCtx = null;
  let oscNode = null;
  let gainNode = null;
  let isSynthActive = false;

  function initWebAudio() {
    if (audioCtx) return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioContextClass();
      oscNode = audioCtx.createOscillator();
      gainNode = audioCtx.createGain();

      oscNode.type = 'sawtooth';
      oscNode.frequency.setValueAtTime(142, audioCtx.currentTime);

      // Subtle harmonic low-pass filter
      const filter = audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(800, audioCtx.currentTime);

      gainNode.gain.setValueAtTime(0.0001, audioCtx.currentTime);

      oscNode.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(audioCtx.destination);
      oscNode.start();
    } catch (err) {
      console.warn('Audio Context unsupported or muted.', err);
    }
  }

  function setSynthFreq(hz) {
    if (audioCtx && oscNode && isSynthActive) {
      oscNode.frequency.setTargetAtTime(hz, audioCtx.currentTime, 0.05);
    }
  }

  synthToggle.addEventListener('click', () => {
    initWebAudio();
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    isSynthActive = !isSynthActive;
    synthToggle.classList.toggle('active', isSynthActive);
    synthToggle.textContent = isSynthActive ? 'DSP ONLINE' : 'ENGAGE DSP';

    if (gainNode) {
      const targetGain = isSynthActive ? 0.05 : 0.0001;
      gainNode.gain.setTargetAtTime(targetGain, audioCtx.currentTime, 0.05);
    }
  });

  // 5. Timecode Formatter (SMPTE HH:MM:SS:FF at 59.94/60fps)
  function formatSMPTE(frames) {
    const fps = 60;
    const totalSecs = Math.floor(frames / fps);
    const f = frames % fps;
    const s = totalSecs % 60;
    const m = Math.floor(totalSecs / 60) % 60;
    const h = Math.floor(totalSecs / 3600);

    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(h)}:${pad(m)}:${pad(s)}:${pad(f)}`;
  }

  // 6. Kinetic Carousel Geometry & Active Reel Sync
  function calculateDimensions() {
    if (!filmstripTrack || !stageViewport) return;
    const trackWidth = filmstripTrack.scrollWidth;
    const viewportWidth = stageViewport.clientWidth;
    maxTrackScroll = Math.max(0, trackWidth - viewportWidth + 120);
  }
  calculateDimensions();
  window.addEventListener('resize', calculateDimensions);

  function updateCarouselPosition() {
    carouselTranslateX = -targetScrubProgress * maxTrackScroll;
    filmstripTrack.style.transform = `translateX(${carouselTranslateX}px)`;
    playhead.style.left = `${targetScrubProgress * 100}%`;

    // Highlight matching active cell and update readouts
    const cellCount = cells.length;
    const activeIndex = Math.min(cellCount - 1, Math.max(0, Math.floor(targetScrubProgress * cellCount)));

    cells.forEach((cell, idx) => {
      const isActive = idx === activeIndex;
      cell.classList.toggle('active', isActive);
      if (isActive) {
        const title = cell.getAttribute('data-title');
        const carrier = cell.getAttribute('data-carrier');
        activeClipLabel.textContent = `${title} [00${idx + 1}]`;
        audioCarrierReadout.textContent = `ONLINE // ${carrier} // STEREO CORRELATION +0.94`;

        // Adjust synth frequency dynamically to match reel
        const hzMatch = carrier.match(/(\d+)\s*Hz/);
        if (hzMatch && hzMatch[1]) {
          setSynthFreq(parseFloat(hzMatch[1]));
        }
      }
    });
  }

  // 7. Scrubber Drag Interaction via Bisecting Axis
  let isDraggingRuler = false;

  function handleRulerPointer(e) {
    const rect = axisRuler.getBoundingClientRect();
    const clientX = e.clientX || (e.touches && e.touches[0].clientX) || 0;
    const progress = Math.min(Math.max((clientX - rect.left) / rect.width, 0), 1);
    targetScrubProgress = progress;
    currentScrubProgress = progress;
    totalFrames = Math.floor(progress * 216000);
    liveSmpte.textContent = formatSMPTE(totalFrames);
    updateCarouselPosition();
  }

  axisRuler.addEventListener('mousedown', (e) => {
    isDraggingRuler = true;
    handleRulerPointer(e);
  });

  window.addEventListener('mousemove', (e) => {
    if (isDraggingRuler) handleRulerPointer(e);
  });

  window.addEventListener('mouseup', () => {
    isDraggingRuler = false;
  });

  // Direct Stage Viewport Dragging (Kinetic Pan)
  let isPanningViewport = false;
  let panStartX = 0;
  let panStartProgress = 0;

  stageViewport.addEventListener('mousedown', (e) => {
    if (e.target.closest('button') || e.target.closest('input')) return;
    isPanningViewport = true;
    panStartX = e.clientX;
    panStartProgress = targetScrubProgress;
  });

  window.addEventListener('mousemove', (e) => {
    if (!isPanningViewport) return;
    const deltaX = e.clientX - panStartX;
    const progressShift = -deltaX / (maxTrackScroll || 900);
    targetScrubProgress = Math.min(Math.max(panStartProgress + progressShift, 0), 1);
    totalFrames = Math.floor(targetScrubProgress * 216000);
    liveSmpte.textContent = formatSMPTE(totalFrames);
    updateCarouselPosition();
  });

  window.addEventListener('mouseup', () => {
    isPanningViewport = false;
  });

  // 8. Signature Effect: Phosphor Oscilloscope Vector Wave-Mask Canvas
  const canvasInstances = [];

  cells.forEach((cell, idx) => {
    const canvas = cell.querySelector('.oscilloscope-canvas');
    const ctx = canvas ? canvas.getContext('2d') : null;
    if (!canvas || !ctx) return;

    let isHovered = false;
    let localPhase = Math.random() * Math.PI * 2;
    const baseHz = 140 * (idx + 1);

    function resizeCanvas() {
      const rect = canvas.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = rect.width * dpr;
      canvas.height = rect.height * dpr;
      ctx.scale(dpr, dpr);
    }
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);

    cell.addEventListener('mouseenter', () => {
      isHovered = true;
      emitterStatus.textContent = `EMITTING [CARRIER ${baseHz}Hz]`;
      emitterStatus.classList.add('accent');
      if (isSynthActive) setSynthFreq(baseHz);
    });

    cell.addEventListener('mouseleave', () => {
      isHovered = false;
      emitterStatus.textContent = 'READY [525L NTSC]';
      emitterStatus.classList.remove('accent');
    });

    canvasInstances.push({
      canvas,
      ctx,
      cell,
      getHovered: () => isHovered,
      getPhase: () => localPhase,
      advancePhase: (amt) => (localPhase += amt),
      baseHz
    });
  });

  // Pointer Acceleration Tracking
  window.addEventListener('mousemove', (e) => {
    const now = performance.now();
    const dt = Math.max(now - pointer.lastTime, 14);
    const dx = e.clientX - pointer.prevX;
    const dy = e.clientY - pointer.prevY;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const instantVelocity = dist / dt;

    pointer.velocity = instantVelocity;
    pointer.filteredVelocity += (instantVelocity - pointer.filteredVelocity) * 0.18;
    pointer.prevX = e.clientX;
    pointer.prevY = e.clientY;
    pointer.lastTime = now;

    if (telemetryAccel) {
      telemetryAccel.textContent = `${(pointer.filteredVelocity * 10).toFixed(2)} px/ms`;
    }
  });

  // Oscilloscope Multi-Harmonic Phosphor Render Loop
  function renderOscilloscopes() {
    canvasInstances.forEach(({ canvas, ctx, getHovered, getPhase, advancePhase, baseHz }) => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const width = canvas.width / dpr;
      const height = canvas.height / dpr;
      const hovered = getHovered();

      // Phosphor Persistence Clear
      ctx.fillStyle = hovered ? 'rgba(5, 7, 10, 0.24)' : 'rgba(5, 7, 10, 0.42)';
      ctx.fillRect(0, 0, width, height);

      if (!hovered) {
        // Idle subtle harmonic carrier wire
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(0, 240, 118, 0.22)';
        ctx.lineWidth = 1.2;
        ctx.moveTo(0, height / 2);
        for (let x = 0; x < width; x += 5) {
          const y = height / 2 + Math.sin(x * 0.02 + getPhase()) * 2.5;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
        advancePhase(0.02);
        return;
      }

      // Interactive Acceleration Modulated Oscillograph Ribbon
      advancePhase(0.05 + pointer.filteredVelocity * 0.09);
      const phase = getPhase();

      const baseAmp = 28;
      const dynamicAmp = Math.min(baseAmp + pointer.filteredVelocity * 75, height * 0.44);
      const freqMod = 0.03 + (baseHz % 50) * 0.0004 + Math.min(pointer.filteredVelocity * 0.015, 0.04);

      // 1. Dual Chromatic Echo Dispersion
      ctx.beginPath();
      ctx.strokeStyle = 'rgba(0, 240, 118, 0.3)';
      ctx.lineWidth = 1.5;
      for (let x = 0; x <= width; x += 3) {
        const echoY = height / 2 + Math.sin(x * freqMod + phase + 0.8) * (dynamicAmp * 0.65);
        if (x === 0) ctx.moveTo(x, echoY);
        else ctx.lineTo(x, echoY);
      }
      ctx.stroke();

      // 2. High-Energy Phosphor Core Ribbon
      ctx.beginPath();
      ctx.strokeStyle = '#00f076';
      ctx.lineWidth = 2.4;
      ctx.shadowColor = '#00f076';
      ctx.shadowBlur = 14;

      for (let x = 0; x <= width; x += 3) {
        const fundamental = Math.sin(x * freqMod + phase) * dynamicAmp;
        const subHarmonic = Math.cos(x * (freqMod * 2.2) - phase * 1.4) * (dynamicAmp * 0.3);
        const turbulence = (Math.random() - 0.5) * (pointer.filteredVelocity * 3.5);
        const y = height / 2 + fundamental + subHarmonic + turbulence;

        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;

      // 3. Precision Voltage Tick Crossbars
      ctx.strokeStyle = 'rgba(245, 243, 236, 0.2)';
      ctx.lineWidth = 1;
      for (let markX = 50; markX < width; markX += 80) {
        ctx.beginPath();
        ctx.moveTo(markX, height / 2 - dynamicAmp * 0.9);
        ctx.lineTo(markX, height / 2 + dynamicAmp * 0.9);
        ctx.stroke();
      }
    });

    requestAnimationFrame(renderOscilloscopes);
  }
  renderOscilloscopes();

  // 9. Real-Time SMPTE Playhead Tick & VU Meter Modulation
  const vuFills = document.querySelectorAll('.vu-fill');
  const clipLeds = document.querySelectorAll('.vu-clip-led');

  function masterClockLoop() {
    if (isPlaying) {
      totalFrames += 1;
      liveSmpte.textContent = formatSMPTE(totalFrames);

      // Modulate VU Meter fills to simulate real live channel activity
      vuFills.forEach((fill, index) => {
        const base = 42 + index * 10;
        const noise = Math.sin(Date.now() * 0.007 + index * 1.5) * 26 + (Math.random() - 0.5) * 6;
        const peak = Math.max(12, Math.min(98, base + noise));
        fill.style.height = `${peak}%`;

        // Clip LED flicker if over 92%
        if (clipLeds[index]) {
          clipLeds[index].classList.toggle('active', peak > 92);
        }
      });
    }
    requestAnimationFrame(masterClockLoop);
  }
  masterClockLoop();

  // 10. Transport Controls
  btnPlayPause.addEventListener('click', () => {
    isPlaying = !isPlaying;
    playbackText.textContent = isPlaying ? 'BROADCASTING' : 'PAUSED';
    btnPlayPause.classList.toggle('active', isPlaying);
    masterTally.style.opacity = isPlaying ? '1' : '0.2';

    if (!isPlaying) {
      vuFills.forEach((f) => (f.style.height = '6%'));
      clipLeds.forEach((led) => led.classList.remove('active'));
    }
  });

  btnResetHead.addEventListener('click', () => {
    totalFrames = 0;
    targetScrubProgress = 0;
    currentScrubProgress = 0;
    liveSmpte.textContent = formatSMPTE(0);
    updateCarouselPosition();
  });

  // 11. Stem Rail Interactive Buttons & Rotary Knobs
  const muteButtons = document.querySelectorAll('.mute-btn');
  const soloButtons = document.querySelectorAll('.solo-btn');

  muteButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('active');
      const parent = btn.closest('.stem-strip');
      const vu = parent.querySelector('.vu-fill');
      if (btn.classList.contains('active')) {
        vu.style.opacity = '0.15';
      } else {
        vu.style.opacity = '1';
      }
    });
  });

  soloButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      btn.classList.toggle('active');
      const parent = btn.closest('.stem-strip');
      parent.classList.toggle('active-bus', btn.classList.contains('active'));
    });
  });

  // Rotary Knob Drag Interaction
  const knobIndicators = document.querySelectorAll('.knob-indicator');
  knobIndicators.forEach((knob) => {
    let isTurning = false;
    let startY = 0;
    const dial = knob.querySelector('.knob-dial');
    const rotor = knob.querySelector('.knob-rotor');
    const readout = knob.querySelector('.knob-readout');

    knob.addEventListener('mousedown', (e) => {
      isTurning = true;
      startY = e.clientY;
    });

    window.addEventListener('mousemove', (e) => {
      if (!isTurning) return;
      const delta = (startY - e.clientY) * 1.2;
      let currentVal = parseInt(dial.getAttribute('data-val') || '50', 10);
      let newVal = Math.min(100, Math.max(0, currentVal + delta * 0.2));
      dial.setAttribute('data-val', Math.round(newVal));
      readout.textContent = `${Math.round(newVal)}%`;
      const deg = (newVal / 100) * 270 - 135;
      rotor.style.transform = `translateX(-50%) rotate(${deg}deg)`;
      startY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      isTurning = false;
    });
  });

  // 12. Effect Info Badge Collapsible Drawer
  let isBadgeOpen = false;
  badgeToggle.addEventListener('click', () => {
    isBadgeOpen = !isBadgeOpen;
    badgeDrawer.classList.toggle('is-open', isBadgeOpen);
    badgeChevron.classList.toggle('open', isBadgeOpen);
    badgeToggle.setAttribute('aria-expanded', isBadgeOpen ? 'true' : 'false');
  });
});