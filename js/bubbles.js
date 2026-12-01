/* Drifting light for the project page: soft bokeh and pollen that float slowly behind a few blocks (the hero, the band
   of numbers, the Design and Evolution sections). Each block marked data-bubbles="hero|dark|light" gets a canvas that
   stays in view while the block scrolls past (position: sticky inside an absolutely placed host), so the bubbles move
   with a little parallax: far ones slowly, near ones faster. Decoration only: aria-hidden, no pointer events, paused
   when the block is off screen or the tab is hidden, one still frame with reduced motion. Author: Kunlun Zhu. */
(function bubbles() {
  'use strict';
  const hosts = Array.from(document.querySelectorAll('[data-bubbles]'));
  if (!hosts.length || !document.createElement('canvas').getContext) return;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TAU = Math.PI * 2;

  // tints (r, g, b) and how strong each kind of block draws them
  const TINT = { honey: [231, 162, 27], pollen: [242, 196, 90], aqua: [126, 204, 189], mint: [120, 196, 172], cream: [255, 244, 214], white: [255, 255, 255] };
  // the hero and the dark band add light (screen), so the bubbles glow; the pale sections lay warm tints over the ground
  const KIND = {
    hero:  { n: 32, tints: ['cream', 'pollen', 'cream', 'white'], r: [4, 30], a: [0.22, 0.5], pollen: 0.5, dpr: 1.5, mix: 'screen' },
    dark:  { n: 26, tints: ['pollen', 'honey', 'mint', 'cream'], r: [4, 46], a: [0.1, 0.3], pollen: 0.35, dpr: 1, mix: 'screen' },
    light: { n: 20, tints: ['honey', 'pollen', 'aqua', 'pollen'], r: [6, 50], a: [0.06, 0.13], pollen: 0.3, dpr: 1, mix: 'source-over' },
  };
  // a soft disc with a faint brighter rim (bokeh), or a small bright dot with a halo (pollen); drawn once per tint
  const sprites = {};
  function sprite(tint, pollen) {
    const key = tint + (pollen ? 'p' : 'b');
    if (sprites[key]) return sprites[key];
    const s = 128, c = document.createElement('canvas'); c.width = c.height = s;
    const g = c.getContext('2d'), [r, gg, b] = TINT[tint], col = (a) => `rgba(${r},${gg},${b},${a})`;
    const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    if (pollen) { grad.addColorStop(0, col(1)); grad.addColorStop(0.22, col(0.9)); grad.addColorStop(0.4, col(0.25)); grad.addColorStop(1, col(0)); }
    else { grad.addColorStop(0, col(0.55)); grad.addColorStop(0.62, col(0.42)); grad.addColorStop(0.84, col(0.62)); grad.addColorStop(0.93, col(0.25)); grad.addColorStop(1, col(0)); }
    g.fillStyle = grad; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, TAU); g.fill();
    return (sprites[key] = c);
  }
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (a, b) => a + (b - a) * rnd();

  function Layer(host) {
    const kind = KIND[host.dataset.bubbles] || KIND.light;
    const box = document.createElement('div'); box.className = 'bub-host'; box.setAttribute('aria-hidden', 'true');
    const cv = document.createElement('canvas'); box.appendChild(cv);
    const before = host.querySelector(':scope > #hero-swarm') || host.firstChild;
    host.insertBefore(box, before);
    const ctx = cv.getContext('2d');
    let W = 0, H = 0, hostH = 0, dpr = 1, list = [], seen = false, raf = 0, last = 0, t = 0;
    function build() {
      seed = 7 + host.dataset.bubbles.length * 13 + (host.id || '').length;
      list = [];
      const n = Math.round(kind.n * Math.min(1.25, Math.max(0.45, W / 1300)));
      for (let i = 0; i < n; i++) {
        const pol = rnd() < kind.pollen, d = R(0.15, 1);              // depth: 1 near (big, fast), 0.15 far
        const tint = pol ? (rnd() < 0.7 ? 'pollen' : 'honey') : kind.tints[Math.floor(rnd() * kind.tints.length)];
        list.push({
          x: R(0, 1), y: R(0, 1), d, pol, img: sprite(tint, pol),
          r: pol ? R(2.2, 5.5) * (0.6 + d * 0.6) : R(kind.r[0], kind.r[1]) * (0.45 + d * 0.75),
          a: pol ? R(0.45, 0.85) : R(kind.a[0], kind.a[1]),
          vy: R(5, 16) * (0.4 + d), sway: R(6, 22), ph: R(0, TAU), fq: R(0.12, 0.35), tw: R(0, TAU),
        });
      }
    }
    function size() {
      dpr = Math.min(kind.dpr, window.devicePixelRatio || 1);
      W = host.clientWidth; hostH = host.clientHeight;
      H = Math.max(1, Math.min(hostH, window.innerHeight || 900));
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      cv.style.height = H + 'px';
      build(); draw();
    }
    // how far the top of the viewport has moved into the block (0 before it), for the parallax
    const into = () => Math.max(0, -host.getBoundingClientRect().top);
    function draw() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H); ctx.globalCompositeOperation = kind.mix;
      const s = into(), span = H + 120;
      for (const b of list) {
        // world position drifts up; the scroll moves it by a share that grows with nearness
        let y = (b.y * span - t * b.vy - s * (0.12 + 0.38 * b.d)) % span; if (y < 0) y += span; y -= 60;
        const x = b.x * W + Math.sin(t * b.fq + b.ph) * b.sway;
        const tw = b.pol ? 0.65 + 0.35 * Math.sin(t * 1.3 + b.tw) : 0.85 + 0.15 * Math.sin(t * 0.6 + b.tw);
        ctx.globalAlpha = b.a * tw;
        ctx.drawImage(b.img, x - b.r, y - b.r, b.r * 2, b.r * 2);
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    const tick = (now) => {
      if (!seen || document.hidden) { raf = 0; return; }
      const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60); last = now; t += dt;
      draw(); raf = requestAnimationFrame(tick);
    };
    const go = () => { if (calm) return; if (seen && !document.hidden && !raf) { last = 0; raf = requestAnimationFrame(tick); } };
    size();
    if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; go(); }).observe(host);
    else { seen = true; go(); }
    document.addEventListener('visibilitychange', go);
    let rt = 0;
    window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { if (host.clientWidth !== W || host.clientHeight !== hostH || Math.min(hostH, window.innerHeight) !== H) size(); }, 160); });
    // a block can grow after load (charts, the evolution demo): keep the canvas in step
    if ('ResizeObserver' in window) new ResizeObserver(() => { if (Math.abs(host.clientHeight - hostH) > 40 || host.clientWidth !== W) size(); }).observe(host);
  }
  hosts.forEach(Layer);
}());
