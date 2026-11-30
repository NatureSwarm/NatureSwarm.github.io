/* The living layer of the hero, drawn on #hero-swarm. Three collectives of the paper, each doing what it is known for:
   - birds along the top: a flock with no leader in charge, steered by a few informed birds (drawn in teal) that know
     where to go while the rest only keep with their neighbours;
   - honeybees on the left: foragers fly between the comb and a patch of flowers, and one bee on the comb dances the
     waggle dance, its straight run pointing at the richest flower;
   - ants on the right: two paths lead from the nest to a leaf; every ant that walks a path marks it, the marks fade,
     and each ant picks a path by its marks, so the colony settles on the shorter path (the double-bridge experiment).
   On wide screens the hero shows the painted scene (media/brand/hero.jpg, drifting slowly): the bees then fly between
   its honeycomb and its flowers, and the ants walk along its branch, found from where the picture is at each moment.
   Every animal keeps clear of the text: the layer measures the text of .hero-inner and steers around it, and fades
   anything that drifts close. When a margin is too narrow (phones), bees and ants move to the band under the links.
   The layer pauses when the hero is off screen or the tab is hidden; with reduced motion it draws one still frame.
   Author: Kunlun Zhu. */
(function heroLife() {
  'use strict';
  const cv = document.getElementById('hero-swarm');
  if (!cv || !cv.getContext) return;
  const hero = cv.parentElement, inner = hero.querySelector('.hero-inner'), glance = document.querySelector('.glance');
  const art = hero.querySelector('.hero-art');
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fine = window.matchMedia && window.matchMedia('(pointer: fine)').matches;
  const ctx = cv.getContext('2d');
  const TAU = Math.PI * 2;
  let W = 0, H = 0, dpr = 1, keep = [], text = null, floor = 0, phone = false, deco = null;
  let seed = 11;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const R = (a, b) => a + (b - a) * rnd();
  const mouse = { x: -1e4, y: -1e4 };
  const C = {
    bird: '47, 75, 85', lead: '13, 128, 118', comb: '201, 144, 42', honey: '242, 196, 90',
    petal: ['244, 190, 206', '247, 222, 160', '226, 214, 246'],
    beeBody: '#e2a52f', beeStripe: '#3a2c18', beeHead: '#2e2418', beeThorax: '#6b4a1f',
    ant: '70, 46, 34', trail: '150, 96, 58', leaf: '#93bd62',
  };

  // ------------------------------------------------------------ where the text is
  function measure() {
    const hr = hero.getBoundingClientRect();
    keep = [];
    for (const el of inner.children) {
      if (!el.getClientRects().length) continue;
      const rg = document.createRange(); rg.selectNodeContents(el);
      let r = rg.getBoundingClientRect(); if (!r.width) r = el.getBoundingClientRect();
      keep.push({ l: r.left - hr.left, t: r.top - hr.top, r: r.right - hr.left, b: r.bottom - hr.top });
    }
    text = keep.reduce((u, k) => ({ l: Math.min(u.l, k.l), t: Math.min(u.t, k.t), r: Math.max(u.r, k.r), b: Math.max(u.b, k.b) }),
      { l: W, t: H, r: 0, b: 0 });
    floor = H;
    if (glance) floor = Math.min(H, glance.getBoundingClientRect().top - hr.top) - 6;
  }
  // how deep a point is inside the padded text (0 outside, 1 deep inside) and which way is out
  function inside(x, y, pad) {
    let best = null;
    for (const k of keep) {
      const l = k.l - pad, r = k.r + pad, t = k.t - pad, b = k.b + pad;
      if (x < l || x > r || y < t || y > b) continue;
      const d = [x - l, r - x, y - t, b - y], m = Math.min(...d), i = d.indexOf(m);
      const depth = Math.min(1, m / pad);
      if (!best || depth > best.depth) best = { depth, nx: i === 0 ? -1 : i === 1 ? 1 : 0, ny: i === 2 ? -1 : i === 3 ? 1 : 0 };
    }
    return best;
  }
  const fade = (x, y) => { const s = inside(x, y, 24); return s ? Math.max(0, 1 - s.depth * 1.6) : 1; };

  // ------------------------------------------------------------ the painted scene: where its comb, flowers and branch are now
  // Points of hero.jpg (2,400 by 1,300 pixels, drawn with background-size cover at 50% 42%); the picture drifts, so the
  // points are placed again at every time step from the picture's current box.
  const IMG = { w: 2400, h: 1300, px: 0.5, py: 0.42 };
  const COMB = [235, 300], BLOOMS = [[95, 915], [430, 560], [470, 160]];
  const BRANCH = [[2470, 675], [2270, 745], [2090, 835], [1960, 930], [1810, 1030], [1630, 1140], [1460, 1245], [1340, 1320]];
  let photo = false, pic = null;
  function picture() {
    const r = art.getBoundingClientRect(), hr = hero.getBoundingClientRect(), bw = art.offsetWidth || 1, bh = art.offsetHeight || 1;
    const s = Math.max(bw / IMG.w, bh / IMG.h), kx = r.width / bw, ky = r.height / bh;
    pic = { x0: r.left - hr.left + (bw - IMG.w * s) * IMG.px * kx, y0: r.top - hr.top + (bh - IMG.h * s) * IMG.py * ky, sx: s * kx, sy: s * ky };
  }
  const onPic = (ix, iy) => ({ x: pic.x0 + ix * pic.sx, y: pic.y0 + iy * pic.sy });
  function place() {
    picture();
    if (comb) Object.assign(comb, onPic(comb.ix, comb.iy));
    for (const f of flowers) Object.assign(f, onPic(f.ix, f.iy));
    if (paths.length) {
      const P = paths[0];
      P.pts = BRANCH.map(([x, y]) => onPic(x, y)); P.L = [0];
      for (let i = 1; i < P.pts.length; i++) P.L.push(P.L[i - 1] + Math.hypot(P.pts[i].x - P.pts[i - 1].x, P.pts[i].y - P.pts[i - 1].y));
      P.len = P.L[P.L.length - 1];
    }
    if (dancer) dancer.dir = Math.atan2(flowers[0].y - comb.y, flowers[0].x - comb.x);
  }

  // ------------------------------------------------------------ paths for the ants
  function bez(p0, c1, c2, p1, lo, hi) {
    const pts = [];
    for (let i = 0; i <= 90; i++) {
      const t = i / 90, u = 1 - t;
      pts.push({ x: Math.max(lo.x, Math.min(hi.x, u * u * u * p0.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * p1.x)),
        y: Math.max(lo.y, Math.min(hi.y, u * u * u * p0.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * p1.y)) });
    }
    const L = [0];
    for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
    return { pts, L, len: L[L.length - 1], tau: 0 };
  }
  function along(path, s) {
    const { pts, L, len } = path; s = Math.max(0, Math.min(len, s));
    let lo = 0, hi = L.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (L[m] < s) lo = m; else hi = m; }
    const p = pts[lo], q = pts[hi], f = (s - L[lo]) / Math.max(1e-6, L[hi] - L[lo]);
    const tx = q.x - p.x, ty = q.y - p.y, n = Math.hypot(tx, ty) || 1;
    return { x: p.x + tx * f, y: p.y + ty * f, tx: tx / n, ty: ty / n };
  }

  // ------------------------------------------------------------ the scene
  let birds = [], bees = [], dancer = null, flowers = [], comb = null, ants = [], paths = [], pher = [], food = null, nest = null;
  function build() {
    seed = 11;
    phone = W < 720;
    const gutL = text.l, gutR = W - text.r, band = floor - text.b;
    // birds: the flock lives in the strip above the text and may swing down the margins
    birds = [];
    const nb = phone ? 8 : W > 1500 ? 17 : 14, top = Math.max(18, text.t - 34);
    for (let i = 0; i < nb; i++) {
      birds.push({ x: R(0.15, 0.55) * W, y: R(10, top), vx: R(22, 34), vy: R(-6, 6), s: R(5.8, 7.6) * (phone ? 0.85 : 1),
        ph: R(0, TAU), fq: R(7.5, 9.5), glide: 0, lead: i < (phone ? 1 : 3) });
    }
    // bees and flowers: the left margin when it is wide enough, else the left of the band under the links
    let bz = null;
    if (gutL > 170) bz = { l: 22, r: gutL - 20, t: Math.max(text.t - 10, H * 0.16), b: Math.min(floor - 12, H * 0.84) };
    else if (band > 76) bz = { l: 12, r: W * 0.44, t: text.b + 16, b: floor - 10 };
    flowers = []; bees = []; comb = null; dancer = null;
    if (bz) {
      const w = bz.r - bz.l, h = bz.b - bz.t, wide = w > h;
      comb = wide ? { x: bz.l + w * 0.2, y: bz.t + h * 0.5, r: 7 } : { x: bz.l + w * 0.42, y: bz.t + h * 0.26, r: 8.5 };
      const spots = wide ? [[0.62, 0.38], [0.86, 0.66], [0.45, 0.78]] : [[0.62, 0.72], [0.28, 0.84], [0.8, 0.9]];
      spots.slice(0, phone ? 2 : 3).forEach(([fx, fy], i) => flowers.push({ x: bz.l + w * fx, y: bz.t + h * fy, c: C.petal[i], r: i === 0 ? 7.2 : R(5.2, 6.2), sway: R(0, TAU) }));
      const nbe = phone ? 3 : 6;
      for (let i = 0; i < nbe; i++) bees.push({ x: comb.x + R(-26, 26), y: comb.y + R(-26, 26), vx: 0, vy: 0, a: 0, st: i % 2 ? 'out' : 'home', to: flowers[0], wait: R(0, 2), ph: R(0, TAU) });
      dancer = { u: R(0, 1), dir: Math.atan2(flowers[0].y - comb.y, flowers[0].x - comb.x) };
    }
    // ants: the right margin when it is wide enough, else the right of the band under the links
    let az = null;
    if (gutR > 170) az = { l: text.r + 22, r: W - 10, t: Math.max(text.t + 30, H * 0.3), b: floor - 10 };
    else if (band > 76) az = { l: W * 0.54, r: W - 10, t: text.b + 16, b: floor - 10 };
    ants = []; pher = []; paths = []; food = null; nest = null;
    if (az) {
      const w = az.r - az.l, h = az.b - az.t, tall = h > w, lo = { x: az.l, y: az.t }, hi = { x: az.r, y: az.b };
      if (tall) {
        nest = { x: az.l + w * 0.56, y: az.b - 12 }; food = { x: az.l + w * 0.42, y: az.t + 16 };
        paths = [bez(nest, { x: nest.x - w * 0.16, y: nest.y - h * 0.35 }, { x: food.x - w * 0.12, y: food.y + h * 0.35 }, food, lo, hi),
          bez(nest, { x: nest.x + w * 0.6, y: nest.y - h * 0.15 }, { x: food.x + w * 0.66, y: food.y + h * 0.2 }, food, lo, hi)];
      } else {
        nest = { x: az.r - 16, y: az.t + h * 0.55 }; food = { x: az.l + 18, y: az.t + h * 0.45 };
        paths = [bez(nest, { x: nest.x - w * 0.3, y: nest.y - h * 0.25 }, { x: food.x + w * 0.3, y: food.y - h * 0.25 }, food, lo, hi),
          bez(nest, { x: nest.x - w * 0.2, y: nest.y + h * 0.9 }, { x: food.x + w * 0.2, y: food.y + h * 0.9 }, food, lo, hi)];
      }
      const na = phone ? 7 : 13;
      for (let i = 0; i < na; i++) {
        const br = i % 2, p = paths[br];
        ants.push({ br, s: R(0, p.len), dir: rnd() < 0.5 ? 1 : -1, v: R(19, 26), off: R(-2.2, 2.2), ph: R(0, TAU), stop: 0, lay: R(0, 0.3) });
      }
      ants.forEach((a) => { a.carry = a.dir < 0; });
    }
    if (photo) {
      // the painted scene: bees between its honeycomb and flowers, ants along its branch (from the right edge, the nest
      // side, down to the left, where the leaves are); nothing else is drawn under them
      comb = { ix: COMB[0], iy: COMB[1], r: 0 };
      flowers = BLOOMS.map(([ix, iy], i) => ({ ix, iy, c: C.petal[i], r: 6, sway: 0 }));
      bees = [];
      for (let i = 0; i < 6; i++) bees.push({ x: 0, y: 0, vx: 0, vy: 0, a: 0, st: i % 2 ? 'out' : 'home', to: flowers[i % 3], wait: R(0, 2), ph: R(0, TAU), fresh: true });
      dancer = { u: R(0, 1), dir: 0 };
      paths = [{ pts: [], L: [0], len: 1, tau: 0 }]; pher = []; nest = null; food = null; ants = [];
      for (let i = 0; i < 8; i++) ants.push({ br: 0, s: 0, f: R(0, 1), dir: rnd() < 0.5 ? 1 : -1, v: R(34, 48), off: R(18, 40), ph: R(0, TAU), stop: 0, lay: 0 });
      ants.forEach((a) => { a.carry = a.dir < 0; });
      place();
      ants.forEach((a) => { a.s = a.f * paths[0].len; });
      bees.forEach((e) => { e.x = comb.x + R(-30, 30); e.y = comb.y + R(-30, 30); });
    }
    paint();
  }
  // the faint drawing under the animals: a honeycomb around the comb, rings of soil around the nest
  function paint() {
    deco = document.createElement('canvas'); deco.width = cv.width; deco.height = cv.height;
    const g = deco.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (photo) return;
    if (comb) {
      const r = 15, dx = r * Math.sqrt(3), reach = phone ? 120 : 230;
      for (let j = -12; j <= 12; j++) {
        for (let i = -10; i <= 10; i++) {
          const x = comb.x + i * dx + (j & 1 ? dx / 2 : 0), y = comb.y + j * r * 1.5, d = Math.hypot(x - comb.x, y - comb.y);
          if (d > reach) continue;
          const al = 0.11 * (1 - d / reach) * fade(x, y);
          g.beginPath();
          for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g[k ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); }
          g.closePath(); g.strokeStyle = `rgba(${C.comb},${al.toFixed(3)})`; g.lineWidth = 1; g.stroke();
        }
      }
    }
    if (nest) {
      for (let k = 1; k <= 4; k++) {
        g.beginPath();
        for (let i = 0; i <= 60; i++) {
          const a = i / 60 * TAU, rr = k * 16 * (1 + 0.08 * Math.sin(a * 3 + k)), x = nest.x + Math.cos(a) * rr * 1.5, y = nest.y + Math.sin(a) * rr * 0.62;
          g[i ? 'lineTo' : 'moveTo'](x, y);
        }
        g.strokeStyle = `rgba(${C.trail},${(0.12 - k * 0.022).toFixed(3)})`; g.lineWidth = 1; g.stroke();
      }
    }
  }

  // ------------------------------------------------------------ one step of the world
  let clock = 0;
  const choose = () => { if (paths.length < 2) return 0; const k = 3, a = (k + paths[0].tau) ** 2, b = (k + paths[1].tau) ** 2; return rnd() < a / (a + b) ? 0 : 1; };
  function step(dt) {
    clock += dt;
    const t = clock;
    if (photo) place();
    // birds: boids; the informed birds also pull towards a slowly wandering goal in the strip above the text
    const top = Math.max(26, text.t - 40);
    // the goal sweeps from side to side along an arch: high over the text, lower in the margins
    const gx = W * (0.5 + 0.4 * Math.sin(t * 0.045)), side = Math.min(1, Math.abs(gx - W / 2) / Math.max(1, (text.r - text.l) / 2 + 40));
    const goal = { x: gx, y: Math.max(16, top * (0.5 + 0.25 * Math.sin(t * 0.12 + 1))) + (phone ? 0 : side * side * Math.max(0, text.t + (text.b - text.t) * 0.3 - top)) };
    for (const b of birds) {
      let ax = 0, ay = 0, cx = 0, cy = 0, mx = 0, my = 0, n = 0;
      for (const o of birds) {
        if (o === b) continue;
        const dx = o.x - b.x, dy = o.y - b.y, d2 = dx * dx + dy * dy;
        if (d2 < 120 * 120) { n++; cx += o.x; cy += o.y; mx += o.vx; my += o.vy; if (d2 < 22 * 22) { const d = Math.sqrt(d2) || 1; ax -= dx / d * 42; ay -= dy / d * 42; } }
      }
      if (n) { ax += (cx / n - b.x) * 0.3 + (mx / n - b.vx) * 0.9; ay += (cy / n - b.y) * 0.3 + (my / n - b.vy) * 0.9; }
      const pull = b.lead ? 1 : 0.12;
      ax += (goal.x - b.x) * 0.06 * pull; ay += (goal.y - b.y) * 0.14 * pull;
      const s = inside(b.x, b.y, 40); if (s) { ax += s.nx * 170 * s.depth; ay += (s.ny || -1) * 230 * s.depth; }
      const pdx = b.x - mouse.x, pdy = b.y - mouse.y, pd = Math.hypot(pdx, pdy);
      if (pd < 120) { ax += pdx / pd * 260 * (1 - pd / 120); ay += pdy / pd * 260 * (1 - pd / 120); }
      if (b.y < 10) ay += 80; if (b.x < 40) ax += (40 - b.x) * 3; if (b.x > W - 40) ax -= (b.x - W + 40) * 3;   // soft walls
      b.vx += ax * dt; b.vy += ay * dt;
      const sp = Math.hypot(b.vx, b.vy), cap = 64, low = 24;
      if (sp > cap) { b.vx *= cap / sp; b.vy *= cap / sp; } else if (sp < low) { b.vx *= low / sp; b.vy *= low / sp; }
      b.x += b.vx * dt; b.y += b.vy * dt;
      if (b.glide > 0) b.glide -= dt; else if (rnd() < dt * 0.25) b.glide = R(0.8, 2.2);
      b.ph += dt * b.fq * (b.glide > 0 ? 0.15 : 1);
    }
    // bees: out to a flower (the danced one more often), sip, home to the comb, rest, and again
    for (const e of bees) {
      if (e.wait > 0) {
        e.wait -= dt;
        const sip = e.st === 'sip', c = sip ? e.to : comb;
        e.x += (c.x + Math.cos(t * 2.6 + e.ph) * (sip ? 2 : 10) - e.x) * Math.min(1, dt * 4);
        e.y += (c.y - (sip ? 2 : 0) + Math.sin(t * 2.1 + e.ph) * (sip ? 1.5 : 8) - e.y) * Math.min(1, dt * 4);
        if (e.wait <= 0) {
          if (sip) e.st = 'home';
          else { e.st = 'out'; e.to = rnd() < 0.6 ? flowers[0] : flowers[1 + Math.floor(rnd() * (flowers.length - 1))] || flowers[0]; }
        }
        continue;
      }
      const g = e.st === 'out' ? { x: e.to.x, y: e.to.y - 2 } : comb;
      let dx = g.x - e.x, dy = g.y - e.y; const d = Math.hypot(dx, dy) || 1;
      if (d < 4) { e.wait = e.st === 'out' ? R(1.4, 3) : R(1.5, 4); e.st = e.st === 'out' ? 'sip' : 'rest'; continue; }
      dx /= d; dy /= d;
      const pdx = e.x - mouse.x, pdy = e.y - mouse.y, pd = Math.hypot(pdx, pdy);
      let px = 0, py = 0; if (pd < 70) { px = pdx / pd * 80 * (1 - pd / 70); py = pdy / pd * 80 * (1 - pd / 70); }
      const sp = Math.min(50, 18 + d * 0.6);
      e.vx += ((dx * sp + px) - e.vx) * Math.min(1, dt * 3); e.vy += ((dy * sp + py) - e.vy) * Math.min(1, dt * 3);
      const wob = Math.sin(t * 11 + e.ph) * 18;
      e.x += (e.vx - dy * wob) * dt; e.y += (e.vy + dx * wob) * dt;
      e.a = Math.atan2(e.vy, e.vx);
    }
    if (dancer) dancer.u += dt / 2.8;
    // ants: walk; at either end, turn and pick a path by its marks; each crossing marks the path walked
    if (paths.length) {
      for (const a of ants) {
        const p = along(paths[a.br], a.s);
        if (Math.hypot(p.x - mouse.x, p.y - mouse.y) < 52) a.stop = 0.5;
        if (a.stop > 0) { a.stop -= dt; continue; }
        a.s += a.dir * a.v * dt; a.ph += dt * a.v * 0.55;
        const P = paths[a.br];
        if (a.s >= P.len || a.s <= 0) {
          P.tau += 1;
          const atFood = a.s >= P.len;
          a.br = choose(); a.dir = atFood ? -1 : 1; a.carry = atFood; a.s = atFood ? paths[a.br].len : 0;
          a.stop = atFood ? R(0.4, 1.0) : R(0.6, 1.6); a.off = R(-2.2, 2.2);
        }
        if (!photo && (a.lay -= dt) <= 0) { a.lay = 0.28; const q = along(paths[a.br], a.s); pher.push({ x: q.x - q.ty * a.off * 0.4, y: q.y + q.tx * a.off * 0.4, t }); }
      }
      const ev = Math.exp(-dt / 40); paths.forEach((P) => { P.tau *= ev; });
      while (pher.length && t - pher[0].t > 6) pher.shift();
    }
  }

  // ------------------------------------------------------------ drawing
  function bird(b) {
    const al = (b.lead ? 0.78 : 0.5) * fade(b.x, b.y); if (al < 0.02) return;
    const s = b.s * (b.lead ? 1.08 : 1), flap = b.glide > 0 ? 0.85 : 0.5 + 0.5 * Math.sin(b.ph), span = s * (0.38 + 0.78 * flap), sweep = s * 0.22 * (1 - flap);
    ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(Math.atan2(b.vy, b.vx));
    const col = photo ? (b.lead ? '58, 66, 64' : '92, 96, 92') : (b.lead ? C.lead : C.bird);    // painted scene: its birds' grey
    ctx.fillStyle = `rgba(${col},${(photo ? al * 1.1 : al).toFixed(3)})`;
    ctx.beginPath(); ctx.ellipse(0, 0, s * 0.62, s * 0.15, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(s * 0.62, 0, s * 0.13, 0, TAU); ctx.fill();
    for (const k of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(s * 0.22, 0);
      ctx.quadraticCurveTo(s * 0.28, k * span * 0.62, -s * 0.28 - sweep, k * span);
      ctx.quadraticCurveTo(-s * 0.05, k * span * 0.42, -s * 0.22, 0); ctx.fill();
    }
    ctx.beginPath(); ctx.moveTo(-s * 0.55, 0); ctx.lineTo(-s * 0.92, -s * 0.2); ctx.lineTo(-s * 0.84, 0); ctx.lineTo(-s * 0.92, s * 0.2); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  function hexPath(x, y, r) { ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; ctx[i ? 'lineTo' : 'moveTo'](x + r * Math.cos(a), y + r * Math.sin(a)); } ctx.closePath(); }
  function drawComb() {
    if (!comb || photo) return;
    const r = comb.r, dx = r * Math.sqrt(3), cells = [[0, 0], [1, 0], [-1, 0], [0.5, -1], [-0.5, -1], [0.5, 1], [-0.5, 1], [1.5, -1], [-1.5, 1], [1, -2], [0, 2], [-1, 2]];
    cells.forEach(([i, j], n) => {
      const x = comb.x + i * dx, y = comb.y + j * r * 1.5, al = fade(x, y);
      hexPath(x, y, r - 0.8);
      if (n % 3 !== 1) { ctx.fillStyle = `rgba(${C.honey},${(0.42 * al).toFixed(3)})`; ctx.fill(); }
      ctx.lineWidth = 1.1; ctx.strokeStyle = `rgba(${C.comb},${(0.6 * al).toFixed(3)})`; ctx.stroke();
    });
  }
  function drawFlowers(t) {
    if (photo) return;
    for (const f of flowers) {
      const al = fade(f.x, f.y), rot = 0.16 * Math.sin(t * 0.7 + f.sway);
      ctx.save(); ctx.translate(f.x, f.y);
      ctx.strokeStyle = `rgba(104, 146, 96, ${(0.5 * al).toFixed(3)})`; ctx.lineWidth = 1.3;
      ctx.beginPath(); ctx.moveTo(0, 2); ctx.quadraticCurveTo(3, f.r * 2.2, -1, f.r * 3.8); ctx.stroke();
      ctx.fillStyle = `rgba(128, 170, 106, ${(0.45 * al).toFixed(3)})`; ctx.beginPath(); ctx.ellipse(2.4, f.r * 2.6, f.r * 0.55, f.r * 0.22, -0.6, 0, TAU); ctx.fill();
      ctx.rotate(rot);
      for (let i = 0; i < 5; i++) {
        ctx.save(); ctx.rotate(i * TAU / 5); ctx.fillStyle = `rgba(${f.c},${(0.95 * al).toFixed(3)})`;
        ctx.beginPath(); ctx.ellipse(0, -f.r * 0.62, f.r * 0.42, f.r * 0.62, 0, 0, TAU); ctx.fill();
        ctx.strokeStyle = `rgba(160, 120, 100, ${(0.28 * al).toFixed(3)})`; ctx.lineWidth = 0.6; ctx.stroke(); ctx.restore();
      }
      ctx.fillStyle = `rgba(226, 150, 34, ${al.toFixed(3)})`; ctx.beginPath(); ctx.arc(0, 0, f.r * 0.3, 0, TAU); ctx.fill();
      ctx.restore();
    }
  }
  function bee(x, y, a, t, ph) {
    const al = fade(x, y); if (al < 0.03) return;
    // over the painted scene the bees take the size of its distant bees and softer, warmer colours
    const sc = photo ? 3.4 * pic.sx : phone ? 1.1 : 1.3, beat = 0.55 + 0.45 * Math.abs(Math.sin(t * 38 + ph));
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(sc, sc); ctx.globalAlpha = al * (photo ? 0.92 : 1);
    ctx.fillStyle = photo ? 'rgba(255, 252, 240, 0.55)' : 'rgba(255, 255, 255, 0.8)'; ctx.strokeStyle = 'rgba(110, 92, 60, 0.4)'; ctx.lineWidth = photo ? 0.25 : 0.5;
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(0.2, s * 2.9, 3.1, 1.7 * beat, s * 0.45, 0, TAU); ctx.fill(); ctx.stroke(); }
    ctx.fillStyle = photo ? '#d89a32' : C.beeBody; ctx.beginPath(); ctx.ellipse(-1.7, 0, 3.5, 2.4, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = photo ? '#5a4122' : C.beeStripe; ctx.fillRect(-2.6, -2.2, 0.95, 4.4); ctx.fillRect(-4.3, -1.7, 0.8, 3.4);
    ctx.fillStyle = photo ? '#8a6128' : C.beeThorax; ctx.beginPath(); ctx.arc(1.4, 0, 1.75, 0, TAU); ctx.fill();
    ctx.fillStyle = photo ? '#45321c' : C.beeHead; ctx.beginPath(); ctx.arc(3.25, 0, 1.25, 0, TAU); ctx.fill();
    ctx.restore(); ctx.globalAlpha = 1;
  }
  function drawBees(t) {
    for (const e of bees) {
      const resting = e.wait > 0;
      const a = resting ? (e.st === 'sip' ? -Math.PI / 2 + 0.3 * Math.sin(t + e.ph) : e.ph + t * 0.4) : e.a;
      bee(e.x, e.y, a, t, e.ph);
    }
    if (dancer) {
      // a straight run that waggles, then a half loop back, the loops alternating sides: a figure of eight
      const L = photo ? 15 * 3.4 * pic.sx / 1.3 : 15, run = 0.42, dir = dancer.dir;
      const at = (v) => {
        const u = v % 1, side = Math.floor(v) % 2 ? 1 : -1;
        if (u < run) { const f = u / run; return { x: -L / 2 + L * f, y: Math.sin(f * TAU * 6) * L * 0.107, wag: true }; }
        const ang = Math.PI * (u - run) / (1 - run);
        return { x: L / 2 * Math.cos(ang), y: side * L / 2 * Math.sin(ang), wag: false };
      };
      const p = at(dancer.u), q = at(dancer.u + 0.004);
      const a = p.wag ? Math.sin((dancer.u % 1) * TAU * 6 / run) * 0.35 : Math.atan2(q.y - p.y, q.x - p.x);
      const cs = Math.cos(dir), sn = Math.sin(dir);
      bee(comb.x + p.x * cs - p.y * sn, comb.y + p.x * sn + p.y * cs, a + dir, t, 0.3);
    }
  }
  function ant(x, y, a, ph, carry) {
    // on the painted branch the ants take its scale and the colour of its ants, and pass under the result tiles
    const below = photo ? Math.max(0, Math.min(1, (floor - y) / 16)) : 1;
    const al = fade(x, y) * (photo ? 0.95 : 0.88) * below; if (al < 0.03) return;
    const sc = photo ? 4.2 * pic.sx : phone ? 1.0 : 1.15, g = Math.sin(ph);
    ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.scale(sc, sc);
    ctx.strokeStyle = ctx.fillStyle = `rgba(${photo ? '96, 38, 18' : C.ant},${al.toFixed(3)})`; ctx.lineWidth = photo ? 0.55 : 0.7; ctx.lineCap = 'round';
    [-0.7, 0.3, 1.2].forEach((lx, i) => {
      for (const s of [-1, 1]) {
        const swing = (i % 2 ? 1 : -1) * s * g * 1.2;
        ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx + 0.3 + swing * 0.5, s * 2); ctx.lineTo(lx - 0.6 + (i - 1) * 1.2 + swing, s * 3.4); ctx.stroke();
      }
    });
    ctx.beginPath(); ctx.ellipse(-3.3, 0, 2.5, 1.8, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(-1.2, 0, 0.7, 0.55, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0.4, 0, 1.5, 0.85, 0, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(2.5, 0, 1.25, 1.1, 0, 0, TAU); ctx.fill();
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(3.3, s * 0.4); ctx.lineTo(4.5, s * (1.6 + 0.3 * Math.sin(ph * 1.7))); ctx.lineTo(5.6, s * 1.2); ctx.stroke(); }
    if (carry) { ctx.fillStyle = C.leaf; ctx.beginPath(); ctx.ellipse(5.4, 0, 2.3, 1.3, 0.4, 0, TAU); ctx.fill(); }
    ctx.restore();
  }
  function drawAnts(t) {
    if (!paths.length) return;
    if (photo) {                          // the painted branch: only the ants, on the bark below the painted ones
      for (const a of ants) {
        const p = along(paths[0], a.s), sc = 4.2 * pic.sx, off = -(a.off * pic.sx + Math.sin(a.s * 0.05 + a.ph * 0.2) * sc * 0.8);
        ant(p.x - p.ty * off, p.y + p.tx * off, Math.atan2(p.ty * a.dir, p.tx * a.dir) + Math.sin(a.ph * 0.5) * 0.08,
          a.stop > 0 ? a.ph + Math.sin(t * 9) : a.ph, a.carry);
      }
      return;
    }
    // each path is drawn as strong as its share of the marks; fresh marks are the dots the ants leave
    const tot = paths[0].tau + paths[1].tau + 2;
    ctx.lineCap = 'round';
    for (const P of paths) {
      const share = (P.tau + 1) / tot;
      ctx.lineWidth = 1.5 + 2.5 * share; ctx.setLineDash([1.5, 5]);
      ctx.strokeStyle = `rgba(${C.trail},${(0.06 + 0.32 * share).toFixed(3)})`; ctx.beginPath();
      P.pts.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](p.x, p.y)); ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const p of pher) { const k = 1 - (t - p.t) / 6; ctx.fillStyle = `rgba(${C.trail},${(0.32 * k * fade(p.x, p.y)).toFixed(3)})`; ctx.beginPath(); ctx.arc(p.x, p.y, 1.2, 0, TAU); ctx.fill(); }
    // nest entrance and the leaf
    ctx.fillStyle = 'rgba(128, 92, 60, 0.26)'; ctx.beginPath(); ctx.ellipse(nest.x, nest.y + 2, 12, 5.5, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(58, 38, 26, 0.5)'; ctx.beginPath(); ctx.ellipse(nest.x, nest.y + 1.5, 3.8, 2.1, 0, 0, TAU); ctx.fill();
    ctx.save(); ctx.translate(food.x, food.y); ctx.rotate(-0.5);
    ctx.fillStyle = 'rgba(147, 189, 98, 0.85)'; ctx.beginPath(); ctx.moveTo(-11, 0); ctx.quadraticCurveTo(0, -8, 11, 0); ctx.quadraticCurveTo(0, 8, -11, 0); ctx.fill();
    ctx.strokeStyle = 'rgba(86, 128, 66, 0.65)'; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(-12, 0); ctx.lineTo(10, 0); ctx.stroke();
    for (const k of [-6, -1, 4]) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 3, -3); ctx.moveTo(k, 0); ctx.lineTo(k + 3, 3); ctx.stroke(); }
    ctx.restore();
    for (const a of ants) {
      const p = along(paths[a.br], a.s), wig = Math.sin(a.s * 0.18 + a.ph * 0.2) * 1.3;
      const x = p.x - p.ty * (a.off + wig), y = p.y + p.tx * (a.off + wig);
      ant(x, y, Math.atan2(p.ty * a.dir, p.tx * a.dir) + Math.sin(a.ph * 0.5) * 0.12, a.stop > 0 ? a.ph + Math.sin(t * 9) : a.ph, a.carry);
    }
  }
  function draw() {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    if (deco) ctx.drawImage(deco, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawComb(); drawFlowers(clock); drawAnts(clock); drawBees(clock);
    for (const b of birds) bird(b);
  }

  // ------------------------------------------------------------ size, run, pause
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1); W = hero.clientWidth; H = hero.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    photo = !!art && W >= 961 && /hero\.jpg/.test(getComputedStyle(art).backgroundImage);
    measure(); build(); clock = 0;
    if (calm) { for (let i = 0; i < 1500; i++) step(1 / 30); }
    draw();
  }
  size();
  let rt = 0;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(size, 150); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
  if (calm) return;
  if (fine) {
    hero.addEventListener('pointermove', (e) => { const r = hero.getBoundingClientRect(); mouse.x = e.clientX - r.left; mouse.y = e.clientY - r.top; });
    hero.addEventListener('pointerleave', () => { mouse.x = mouse.y = -1e4; });
  }
  let run = false, raf = 0, last = 0, seen = true;
  const tick = (now) => {
    if (!run) return;
    const dt = Math.min(0.05, last ? (now - last) / 1000 : 1 / 60); last = now;
    step(dt); draw();
    raf = requestAnimationFrame(tick);
  };
  const go = () => { run = seen && !document.hidden; cancelAnimationFrame(raf); last = 0; if (run) raf = requestAnimationFrame(tick); };
  if ('IntersectionObserver' in window) new IntersectionObserver((es) => { seen = es[es.length - 1].isIntersecting; go(); }).observe(hero);
  document.addEventListener('visibilitychange', go);
  go();
}());
