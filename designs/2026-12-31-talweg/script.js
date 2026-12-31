/**
 * TALWEG — Atelier for Monolithic & Tectonic Architecture
 * Signature Effect: Interactive Blueprint CAD Crosshair Peel Engine
 * Multi-touch compatible, velocity aperture lerp, and structural coordinate projection
 */

document.addEventListener('DOMContentLoaded', () => {
  initCadPeelEngine();
  initTripartiteAccordion();
  initBadgeToggle();
});

/**
 * Dynamic Vector CAD Peeling Engine
 */
function initCadPeelEngine() {
  const viewports = document.querySelectorAll('.cad-viewport');
  
  viewports.forEach((viewport) => {
    const valX = viewport.querySelector('.val-x');
    const valY = viewport.querySelector('.val-y');
    const valRad = viewport.querySelector('.val-rad');
    const crosshairBadge = viewport.querySelector('.crosshair-badge');

    let lastTime = performance.now();
    let lastX = 0;
    let lastY = 0;
    let currentRadius = 150;
    let targetRadius = 150;
    let isPeeling = false;
    let animFrame = null;

    // High-performance spring lerp for velocity-reactive aperture
    function lerpLoop() {
      if (!isPeeling) return;
      currentRadius += (targetRadius - currentRadius) * 0.12;
      const radiusInt = Math.round(currentRadius);
      
      viewport.style.setProperty('--peel-radius', `${radiusInt}px`);
      viewport.style.setProperty('--peel-diameter', `${radiusInt * 2}px`);
      if (valRad) valRad.textContent = `${radiusInt}mm`;
      
      animFrame = requestAnimationFrame(lerpLoop);
    }

    function startPeel(clientX, clientY) {
      isPeeling = true;
      viewport.classList.add('is-peeling');
      const rect = viewport.getBoundingClientRect();
      lastX = clientX - rect.left;
      lastY = clientY - rect.top;
      lastTime = performance.now();
      animFrame = requestAnimationFrame(lerpLoop);
      updateCoords(clientX, clientY);
    }

    function stopPeel() {
      isPeeling = false;
      viewport.classList.remove('is-peeling');
      targetRadius = 150;
      if (animFrame) cancelAnimationFrame(animFrame);
    }

    function updateCoords(clientX, clientY) {
      const rect = viewport.getBoundingClientRect();
      const x = Math.max(0, Math.min(clientX - rect.left, rect.width));
      const y = Math.max(0, Math.min(clientY - rect.top, rect.height));

      // Pass CSS custom properties for radial mask and crosshairs
      viewport.style.setProperty('--cursor-x', `${x}px`);
      viewport.style.setProperty('--cursor-y', `${y}px`);
      viewport.style.setProperty('--mask-x', `${x}px`);
      viewport.style.setProperty('--mask-y', `${y}px`);

      // Architectural millimeter conversion scale (1:50 plan representation)
      const scaleMmPerPixel = 12.5;
      const architecturalX = (x * scaleMmPerPixel).toFixed(1);
      const architecturalY = (y * scaleMmPerPixel).toFixed(1);

      if (valX) valX.textContent = architecturalX;
      if (valY) valY.textContent = architecturalY;

      // Velocity expansion aperture calculation
      const now = performance.now();
      const dt = Math.max(1, now - lastTime);
      const dist = Math.hypot(x - lastX, y - lastY);
      const velocity = dist / dt;

      // Smooth expansion up to 280px upon swift sweeps
      targetRadius = Math.min(280, 140 + velocity * 70);

      // Smart edge boundary clamping for the coordinates HUD badge
      if (crosshairBadge) {
        const badgeWidth = 165;
        const badgeHeight = 100;

        if (x > rect.width - badgeWidth) {
          crosshairBadge.style.left = 'auto';
          crosshairBadge.style.right = `${rect.width - x + 16}px`;
        } else {
          crosshairBadge.style.right = 'auto';
          crosshairBadge.style.left = `${x + 16}px`;
        }

        if (y > rect.height - badgeHeight) {
          crosshairBadge.style.top = 'auto';
          crosshairBadge.style.bottom = `${rect.height - y + 16}px`;
        } else {
          crosshairBadge.style.bottom = 'auto';
          crosshairBadge.style.top = `${y + 16}px`;
        }
      }

      lastX = x;
      lastY = y;
      lastTime = now;
    }

    // Pointer events
    viewport.addEventListener('mouseenter', (e) => startPeel(e.clientX, e.clientY));
    viewport.addEventListener('mouseleave', stopPeel);
    viewport.addEventListener('mousemove', (e) => updateCoords(e.clientX, e.clientY));

    // Mobile touch events support
    viewport.addEventListener('touchstart', (e) => {
      if (e.touches.length > 0) {
        startPeel(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    viewport.addEventListener('touchmove', (e) => {
      if (e.touches.length > 0) {
        updateCoords(e.touches[0].clientX, e.touches[0].clientY);
      }
    }, { passive: true });

    viewport.addEventListener('touchend', stopPeel);
  });
}

/**
 * Tripartite Column Accordion Interaction & Counter Synchronization
 */
function initTripartiteAccordion() {
  const columns = document.querySelectorAll('.tripartite-col');
  const activeColCounter = document.getElementById('activeColNumber');

  columns.forEach((col) => {
    col.addEventListener('mouseenter', () => {
      activateColumn(col);
    });

    col.addEventListener('click', () => {
      activateColumn(col);
    });
  });

  function activateColumn(targetCol) {
    columns.forEach(c => c.classList.remove('active'));
    targetCol.classList.add('active');
    const indexStr = targetCol.getAttribute('data-index');
    if (activeColCounter && indexStr) {
      activeColCounter.textContent = indexStr;
    }
  }
}

/**
 * Collapsible Floating Effect Info Drawer & Accessibility
 */
function initBadgeToggle() {
  const badge = document.getElementById('effectBadge');
  const toggleBtn = document.getElementById('badgeToggle');

  if (!badge || !toggleBtn) return;

  toggleBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const isExpanded = badge.classList.toggle('expanded');
    toggleBtn.setAttribute('aria-expanded', isExpanded ? 'true' : 'false');
  });

  // Dismiss when clicking anywhere outside
  document.addEventListener('click', (e) => {
    if (!badge.contains(e.target) && badge.classList.contains('expanded')) {
      badge.classList.remove('expanded');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }
  });

  // Dismiss with Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && badge.classList.contains('expanded')) {
      badge.classList.remove('expanded');
      toggleBtn.setAttribute('aria-expanded', 'false');
    }
  });
}