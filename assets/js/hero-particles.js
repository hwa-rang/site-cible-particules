
(() => {
  const canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d', { alpha: true });

  const BG_COLOR = '#E8ECF0';
  const TEXT = ['HERE TO MAKE', 'YOUR STORIES', '     LEGENDARY'];

  const ACCENT_COLORS = [
    { r: 25, g: 26, b: 30 },
    { r: 25, g: 26, b: 30 },
    { r: 25, g: 26, b: 30 },
    { r: 25, g: 26, b: 30 },
  ];

  let DPR = window.devicePixelRatio || 1;
  let W = 0, H = 0;
  let particles = [];
  let mouse = { x: -9999, y: -9999, prevX: -9999, prevY: -9999, active: false };
  let mouseVelX = 0, mouseVelY = 0;

  const INFLUENCE_RADIUS = 95;     // rayon de déplacement des particules = largeur de la traînée
  const HALO_RADIUS = 65;          // rayon du halo lumineux (indépendant de la traînée)
  const PUSH_STRENGTH = 22;        // plus fort → particules s'envolent plus loin
  const DRIFT_FRICTION = 0.925;    // plus proche de 1 → glissent plus longtemps
  const SETTLE_BASE = 0.03;        // rappel minimal quand la particule est loin de l'origine
  const SETTLE_EASE = 1.25;        // accélération du rappel à l'approche de l'origine
  const PARTICLE_SIZE = 1.5;       // taille de rendu des particules déplacées
  const FLOAT_NOISE = 0.12;

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    const hero = canvas.parentElement;
    W = hero.clientWidth;
    H = hero.clientHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    buildParticles();
  }

  let textLayer = null;
  let textLayerCtx = null;

  function drawTextTo(targetCtx, width, height) {
    const fittingLine = 'HERE TO MAKE';
    targetCtx.font = `700 100px "Manrope", "Helvetica Neue", Helvetica, Arial, sans-serif`;
    const baseMetric = targetCtx.measureText(fittingLine).width;
    const targetWidth = width * 0.96;
    let fontSize = (targetWidth / baseMetric) * 100;
    if (width < 768) fontSize = Math.min(fontSize, width * 0.18);

    const lineHeight = fontSize * 0.92;
    targetCtx.fillStyle = '#191A1E';
    targetCtx.textBaseline = 'alphabetic';
    targetCtx.font = `700 ${fontSize}px "Manrope", "Helvetica Neue", Helvetica, Arial, sans-serif`;

    const totalHeight = lineHeight * 3;
    const firstBaseline = (height - totalHeight) / 2 + fontSize * 0.85;
    const leftBleed = -fontSize * 0.08;

    const legendaryText = 'LEGENDARY';
    const legendaryWidth = targetCtx.measureText(legendaryText).width;
    const legendaryX = width - legendaryWidth + fontSize * 0.08;

    targetCtx.fillText('HERE TO MAKE', leftBleed, firstBaseline);
    targetCtx.fillText('YOUR STORIES', leftBleed, firstBaseline + lineHeight);
    targetCtx.fillText('LEGENDARY',    legendaryX, firstBaseline + lineHeight * 2);

    return { fontSize, lineHeight };
  }

  function buildParticles() {
    textLayer = document.createElement('canvas');
    textLayer.width = W * DPR;
    textLayer.height = H * DPR;
    textLayerCtx = textLayer.getContext('2d');
    textLayerCtx.scale(DPR, DPR);
    drawTextTo(textLayerCtx, W, H);

    const off = document.createElement('canvas');
    off.width = W;
    off.height = H;
    const octx = off.getContext('2d');
    drawTextTo(octx, W, H);

    const imgData = octx.getImageData(0, 0, W, H).data;
    const step = 2;

    const newParticles = [];
    for (let y = 0; y < H; y += step) {
      for (let x = 0; x < W; x += step) {
        const idx = (y * W + x) * 4;
        const alpha = imgData[idx + 3];
        const r = imgData[idx];
        if (alpha > 128 && r < 80) {
          newParticles.push({
            hx: x,
            hy: y,
            x: x,
            y: y,
            vx: 0,
            vy: 0,
            color: ACCENT_COLORS[(Math.random() * ACCENT_COLORS.length) | 0],
            colorIntensity: 0,
            displaced: 0,
          });
        }
      }
    }
    particles = newParticles;
  }

  function onMouseMove(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.prevX = mouse.x;
    mouse.prevY = mouse.y;
    const nx = e.clientX - rect.left;
    const ny = e.clientY - rect.top;
    mouseVelX = nx - mouse.x;
    mouseVelY = ny - mouse.y;
    mouse.x = nx;
    mouse.y = ny;
    mouse.active = true;
  }

  function onMouseLeave() {
    mouse.x = -9999;
    mouse.y = -9999;
    mouse.active = false;
    mouseVelX = 0;
    mouseVelY = 0;
  }

  function onTouchMove(e) {
    if (e.touches.length > 0) {
      const rect = canvas.getBoundingClientRect();
      const t = e.touches[0];
      mouse.prevX = mouse.x;
      mouse.prevY = mouse.y;
      const nx = t.clientX - rect.left;
      const ny = t.clientY - rect.top;
      mouseVelX = nx - mouse.x;
      mouseVelY = ny - mouse.y;
      mouse.x = nx;
      mouse.y = ny;
      mouse.active = true;
    }
  }

  function onTouchEnd() {
    mouse.x = -9999;
    mouse.y = -9999;
    mouse.active = false;
  }

  function animate() {
    ctx.fillStyle = BG_COLOR;
    ctx.fillRect(0, 0, W, H);

    if (textLayer) {
      ctx.drawImage(textLayer, 0, 0, W, H);
    }

    const moveMag = Math.hypot(mouseVelX, mouseVelY);
    const moveDirX = moveMag > 0.01 ? mouseVelX / moveMag : 0;
    const moveDirY = moveMag > 0.01 ? mouseVelY / moveMag : 0;

    const activeParticles = [];

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      if (mouse.active) {
        const dx = p.x - mouse.x;
        const dy = p.y - mouse.y;
        const dSq = dx * dx + dy * dy;
        const radiusSq = INFLUENCE_RADIUS * INFLUENCE_RADIUS;

        if (dSq < radiusSq) {
          const d = Math.sqrt(dSq) || 0.001;
          const norm = d / INFLUENCE_RADIUS;
          // falloff : plus la valeur est basse, plus la traînée est large/diffuse sur les bords
          const force = Math.exp(-4.0 * norm * norm);

          const pushX = (dx / d) * PUSH_STRENGTH * force;
          const pushY = (dy / d) * PUSH_STRENGTH * force;

          const windStrength = Math.min(moveMag * 0.3, 8) * force;
          const windX = moveDirX * windStrength;
          const windY = moveDirY * windStrength;

          const jitterX = (Math.random() - 0.5) * 1.6 * force;
          const jitterY = (Math.random() - 0.5) * 1.6 * force;

          p.vx += pushX + windX + jitterX;
          p.vy += pushY + windY + jitterY;

          p.colorIntensity = Math.min(1, p.colorIntensity + force * 0.6);
        }
      }

      const homeDx = p.hx - p.x;
      const homeDy = p.hy - p.y;
      const distFromHome = Math.hypot(homeDx, homeDy);

      if (distFromHome > 1) {
        const noiseAmount = Math.min(distFromHome / 60, 1) * FLOAT_NOISE;
        p.vx += (Math.random() - 0.5) * noiseAmount;
        p.vy += (Math.random() - 0.5) * noiseAmount;
      }

      p.vx *= DRIFT_FRICTION;
      p.vy *= DRIFT_FRICTION;

      p.x += p.vx;
      p.y += p.vy;

      // Retour ease-in : lent au départ, accélère en s'approchant de la destination
      if (distFromHome > 0.2) {
        const normalizedDist = Math.min(distFromHome / 280, 1);
        const easeIn = Math.pow(1 - normalizedDist, 3);
        const settleFactor = SETTLE_BASE + easeIn * SETTLE_EASE;
        p.x += homeDx * settleFactor;
        p.y += homeDy * settleFactor;
      }

      if (distFromHome < 2) {
        p.colorIntensity *= 0.9;
      } else {
        p.colorIntensity *= 0.992;
      }

      if (distFromHome > 3) {
        activeParticles.push({ p, distFromHome });
      }
    }

    if (activeParticles.length) {
      for (let i = 0; i < activeParticles.length; i++) {
        const { p, distFromHome } = activeParticles[i];
        // ← MODIFIÉ : était / 9 — transition d'effacement plus graduelle = bords flous
        const eraseStrength = Math.min((distFromHome - 3) / 22, 1);
        ctx.globalAlpha = eraseStrength;
        ctx.fillStyle = BG_COLOR;
        ctx.fillRect(p.hx - 0.5, p.hy - 0.5, 3, 3);
      }
      ctx.globalAlpha = 1;
    }

    if (mouse.active) {
      const lensRadius = HALO_RADIUS * 2.0;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      ctx.filter = 'blur(10px)';

      const halos = [
        { color: 'rgba(128, 16, 255, 0.75)', ox: -18, oy: -10, rMul: 0.95 }, // violet
        { color: 'rgba(114, 255, 45, 0.55)', ox:  20, oy:   6, rMul: 1.05 }, // lime
        { color: 'rgba(128, 16, 255, 0.55)', ox:   6, oy:  20, rMul: 0.85 }, // violet
        { color: 'rgba(114, 255, 45, 0.45)', ox: -10, oy:  16, rMul: 1.15 }, // lime
      ];

      for (let i = 0; i < halos.length; i++) {
        const h = halos[i];
        const r = lensRadius * h.rMul;
        const cx = mouse.x + h.ox;
        const cy = mouse.y + h.oy;
        const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
        grad.addColorStop(0, h.color);
        grad.addColorStop(0.4, h.color.replace(/[\d.]+\)$/, '0.25)'));
        grad.addColorStop(0.75, h.color.replace(/[\d.]+\)$/, '0.05)'));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
      }

      const coreR = HALO_RADIUS * 0.55;
      const coreGrad = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, coreR);
      coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
      coreGrad.addColorStop(0.4, 'rgba(255, 255, 255, 0.15)');
      coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = coreGrad;
      ctx.fillRect(mouse.x - coreR, mouse.y - coreR, coreR * 2, coreR * 2);

      ctx.restore();
    }

    for (let i = 0; i < activeParticles.length; i++) {
      const { p, distFromHome } = activeParticles[i];

      const ci = p.colorIntensity;
      const c = p.color;
      // Particules noires, opacité variable : min 80% pour rester bien visibles
      const alpha = Math.max(0.8, ci);
      ctx.fillStyle = `rgba(${c.r}, ${c.g}, ${c.b}, ${alpha})`;

      const size = PARTICLE_SIZE;
      ctx.fillRect(p.x | 0, p.y | 0, size, size);
    }

    if (mouse.active) {
      const lensRadius = HALO_RADIUS * 1.4;
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const angle = Math.atan2(mouseVelY, mouseVelX);
      const velMag = Math.min(Math.hypot(mouseVelX, mouseVelY) * 0.4, 12);
      const offsetLen = 6 + velMag;

      const lenses = [
        {
          x: mouse.x + Math.cos(angle) * offsetLen,
          y: mouse.y + Math.sin(angle) * offsetLen,
          color: 'rgba(128, 16, 255, 0.55)',
        },
        {
          x: mouse.x - Math.cos(angle) * offsetLen,
          y: mouse.y - Math.sin(angle) * offsetLen,
          color: 'rgba(114, 255, 45, 0.5)',
        },
        {
          x: mouse.x + Math.cos(angle + Math.PI / 2) * offsetLen * 0.6,
          y: mouse.y + Math.sin(angle + Math.PI / 2) * offsetLen * 0.6,
          color: 'rgba(128, 16, 255, 0.4)',
        },
      ];

      for (let i = 0; i < lenses.length; i++) {
        const l = lenses[i];
        const grad = ctx.createRadialGradient(l.x, l.y, 0, l.x, l.y, lensRadius);
        grad.addColorStop(0, l.color);
        grad.addColorStop(0.35, l.color.replace(/[\d.]+\)$/, '0.18)'));
        grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(
          l.x - lensRadius, l.y - lensRadius,
          lensRadius * 2, lensRadius * 2
        );
      }

      const core = ctx.createRadialGradient(mouse.x, mouse.y, 0, mouse.x, mouse.y, 40);
      core.addColorStop(0, 'rgba(255, 240, 255, 0.35)');
      core.addColorStop(1, 'rgba(255, 240, 255, 0)');
      ctx.fillStyle = core;
      ctx.fillRect(mouse.x - 40, mouse.y - 40, 80, 80);

      ctx.restore();
    }

    mouseVelX *= 0.8;
    mouseVelY *= 0.8;

    requestAnimationFrame(animate);
  }

  function start() {
    resize();
    animate();
  }

  window.addEventListener('resize', () => {
    clearTimeout(window._resizeTO);
    window._resizeTO = setTimeout(resize, 120);
  });
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mouseleave', onMouseLeave);
  canvas.addEventListener('touchmove', onTouchMove, { passive: true });
  canvas.addEventListener('touchend', onTouchEnd);

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(start);
  } else {
    start();
  }
})();
