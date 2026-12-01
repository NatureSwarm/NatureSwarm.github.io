/* "How NatureSwarm decides, one time step": the interactive schematic of the Design section (#decide in index.html).
   It plays Fig. 2a-c of the manuscript step by step for drone 3 of one district: it observes, its record merges with
   the records of drones in radio range (the newer report kept), the record offers options shaped by the mechanisms,
   its own language model picks one and it acts. Three more scenarios start under a coordinator, which the team
   follows only while it serves the drones promptly, and show each of the three signals that make the drones decide for
   themselves. Every place, report, option and threshold is one of the figure or of the page; nothing is simulated.
   The markup in index.html is the static version; this script only switches classes on it. Controls: play and
   pause, previous and next, a track of the steps, speed and the scenario chips. It plays once it comes into view,
   pauses off screen, and with reduced motion becomes a stepper the reader clicks through. Author: Kunlun Zhu. */
(function decide() {
  'use strict';
  const root = document.getElementById('decide');
  if (!root) return;
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r) => (r || root).querySelector(s);
  const $$ = (s, r) => Array.from((r || root).querySelectorAll(s));
  const by = (sel, key) => { const o = {}; $$(sel).forEach((e) => { o[e.dataset[key]] = e; }); return o; };
  const tog = (el, c, on) => { if (el && el.classList.contains(c) !== !!on) el.classList.toggle(c, !!on); };
  const txt = (el, t) => { if (el && el.textContent !== t) el.textContent = t; };

  // ------------------------------------------------------------------ the parts of the static markup
  const area = by('.m-areas rect', 'a'), drone = by('.m-dr', 'd'), order = by('.m-orders path', 'o'), opt = by('.m-opts g', 'opt');
  const badMarks = $$('.m-bad g'), base = $('.m-base'), range = $('.m-range'), links = $('.m-links'), pkts = $('.m-pkts');
  const call = $('.m-call'), v13 = $('.m-v13');
  const legend = $('#dc-legend'), signals = $('#dc-signals'), sig = by('#dc-signals li', 'sig'), then = $('.dc-then');
  const stepsHost = $('#dc-steps'), countEl = $('#dc-count'), prompt = $('#dc-prompt'), record = $('#dc-record'), mechList = $('#dc-mechs');
  const codeEl = $('.dc-code');
  const line = by('[data-l]', 'l'), dots = $('.dc-dots'), cell = by('.dc-grid i', 'g'), row = by('.dc-rows li', 'r'), mech = by('.dc-mechs li', 'm');
  const bar = $('#dc-bar'), scenHost = $('#dc-scen'), playBtn = $('#dc-play'), prevBtn = $('#dc-prev'), nextBtn = $('#dc-next'), track = $('#dc-track');
  const speedPick = $('#dc-speed'), live = $('#dc-live');
  const HOME = { 3: [205, 487] }, JOIN = [352, 590];
  const MERGED = ['1', '2', '3', '5', '6'], BAD = ['2', '6', '7', '8'], WAIT = ['1', '2', '4', '5', '6', '7', '8', '3'];

  // ------------------------------------------------------------------ what each step does to the scene
  // A step is fx(p, s): it moves the scene state s to progress p (0 to 1) of the step. The state of step k is
  // computed from scratch each frame by running the earlier steps to their end, so jumping anywhere is exact.
  const at = (p, a, b) => p >= a && (b == null || p < b);
  const observe = (p, s) => {
    s.scan = p < 0.92;
    if (p > 0.22) { s.own = true; s.hot.add('g10'); }
    if (p > 0.48) { s.rows.v14 = true; s.hot.add('v14'); }
  };
  const merge = (p, s) => {
    s.range = true;
    if (p > 0.12) { s.links = true; s.pk = p < 0.96; s.chips.news = true; s.hotChip = 'news'; }
    if (p > 0.3) { s.merged = true; s.hot.add('gm'); }
    if (p > 0.45) { s.rows.v15 = true; s.hot.add('v15'); }
    if (p > 0.56) { s.rows.v13 = true; s.v13 = true; s.hot.add('v13'); }
    if (p > 0.67) { s.rows.d1 = true; s.hot.add('d1'); }
    if (p > 0.78) { s.rows.d4 = true; s.hot.add('d4'); }
  };
  const after = (s) => { s.links = false; };
  const options = (p, s) => {
    after(s);
    if (p > 0.02) { s.chips.map = true; if (at(p, 0.02, 0.2)) { s.hotChip = 'map'; s.hot.add('areas'); } }
    if (p > 0.2) { s.chips.first = true; if (at(p, 0.2, 0.4)) { s.hotChip = 'first'; s.hot.add('v14'); s.hot.add('v15'); } }
    if (p > 0.4) { s.chips.fade = true; if (at(p, 0.4, 0.6)) { s.hotChip = 'fade'; s.hot.add('v13'); } }
    if (p > 0.47) { s.struck = true; s.v13 = false; }
    if (p > 0.6) { s.chips.call = true; s.call = true; if (at(p, 0.6, 0.8)) { s.hotChip = 'call'; s.hot.add('d4'); } }
    if (p > 0.8) s.lines = 1 + Math.min(3, Math.floor((p - 0.8) / 0.05));
  };
  const pick = (p, s) => {
    after(s);
    s.lines = 5;
    s.think = at(p, 0.15, 0.62);
    if (p > 0.62) { s.reply = true; s.pick = true; }
  };
  const act = (p, s) => {
    after(s);
    if (p > 0.08) { s.moved = true; s.range = false; }
    if (p > 0.75) s.call = false;
  };
  // under a coordinator
  const under = (p, s) => {
    s.coord = true; s.base = 'on'; s.co = true; s.recWait = true;
    s.orders = Math.min(8, Math.ceil(p / 0.6 * 8));
  };
  const SIGNAL = {
    idle: (p, s) => {
      s.count = 'idle';
      s.wait = Math.min(8, Math.floor(p / 0.78 * 8) + 1);
      s.idle = Math.min(9, Math.floor(p / 0.8 * 9) + 1);
      if (p > 0.8) s.fired = 'idle';
    },
    orders: (p, s) => {
      s.count = 'orders'; s.flow = p < 0.3;
      if (p > 0.25) s.bad = Math.min(4, Math.floor((p - 0.25) / 0.48 * 4) + 1);
      if (p > 0.8) s.fired = 'orders';
    },
    silent: (p, s) => {
      s.count = 'silent'; s.base = 'silent';
      if (p > 0.1) s.coord = false;
      s.silentN = Math.min(6, Math.floor(p / 0.8 * 6) + 1);
      if (p > 0.8) s.fired = 'silent';
    },
  };
  const selfish = (p, s) => {
    s.self = true; s.coord = false; s.co = false; s.wait = 0; s.bad = 0;
    if (s.base === 'on') s.base = 'idle';
    s.chips.drop = true; s.hotChip = 'drop';
    if (p > 0.35) s.recWait = false;
  };
  const recall = (p, s) => {           // the record, as it stands when the drones take over, and what it offers
    s.recWait = false;
    if (p > 0.04) { s.own = true; s.rows.v14 = true; s.range = true; }
    if (p > 0.1) { s.links = p < 0.4; s.pk = p < 0.38; s.chips.news = true; s.merged = true; s.rows.v15 = true; s.rows.v13 = true; s.v13 = true; if (p < 0.4) s.hotChip = 'news'; }
    if (p > 0.18) { s.rows.d1 = true; s.rows.d4 = true; }
    if (p > 0.4) { s.chips.map = true; if (at(p, 0.4, 0.5)) { s.hotChip = 'map'; s.hot.add('areas'); } }
    if (p > 0.5) { s.chips.first = true; if (at(p, 0.5, 0.6)) { s.hotChip = 'first'; s.hot.add('v14'); s.hot.add('v15'); } }
    if (p > 0.6) { s.chips.fade = true; s.struck = true; s.v13 = false; if (at(p, 0.6, 0.7)) { s.hotChip = 'fade'; s.hot.add('v13'); } }
    if (p > 0.7) { s.chips.call = true; s.call = true; if (at(p, 0.7, 0.8)) { s.hotChip = 'call'; s.hot.add('d4'); } }
    if (p > 0.8) s.lines = 1 + Math.min(3, Math.floor((p - 0.8) / 0.05));
  };

  const PICK = ['Its own language model picks one', 'The drone’s own model reads the options and replies with one number.'];
  const ACT = ['It acts', 'Drone 3 replies “2” and joins drone 4 at the trapped victim in area 15.'];
  const coordinated = (key, title, text) => [
    { co: true, dur: 3.4, fx: under, t: ['The team starts under a coordinator', 'Orders come from the base. The drones follow them only while the coordinator serves them promptly.'] },
    { co: true, dur: 5, fx: SIGNAL[key], t: [title, text] },
    { dur: 3.6, fx: selfish, t: ['The drones decide for themselves', 'Any one of the three signals is enough. Honeybee foragers that wait too long to unload make a similar switch.'] },
    { dur: 6.4, fx: recall, t: ['Its record offers options', 'Drone 3’s record, merged with its neighbours’ records, offers options shaped by the mechanisms.'] },
    { dur: 4.4, fx: pick, t: PICK },
    { dur: 3.6, fx: act, t: ACT },
  ];
  const SCN = {
    normal: { name: 'Normal day', steps: [
      { dur: 3.6, fx: observe, t: ['It observes', 'Drone 3 notes the areas it has searched and the victims it sees.'] },
      { dur: 4.4, fx: merge, t: ['Records merge in radio range', 'Drones 1 and 5 are within range. Their records merge with drone 3’s, and the newer report is kept.'] },
      { dur: 7, fx: options, t: ['Its record offers options', 'Mechanisms from nature shape the options: finished work, fresh reports, old reports that fade, calls for help.'] },
      { dur: 4.4, fx: pick, t: PICK },
      { dur: 3.6, fx: act, t: ACT },
    ] },
    idle: { name: 'Coordinator overloaded', steps: coordinated('idle', 'Idle drones wait for orders', 'Drones that finish a task wait for the coordinator’s reply. Once 9 or more idle drones await orders, the signal fires.') },
    orders: { name: 'Orders unusable', steps: coordinated('orders', 'A reply with unusable orders', 'The coordinator replies, but half of the orders in the reply cannot be used. That alone fires the signal.') },
    silent: { name: 'Base goes silent', steps: coordinated('silent', 'The base goes silent', 'No word comes from the base. After 6 time steps without word, the signal fires.') },
  };
  const ORDER = ['normal', 'idle', 'orders', 'silent'];

  function blank() {
    return { scan: false, own: false, merged: false, rows: {}, hot: new Set(), struck: false, v13: false, range: false, links: false, pk: false,
      chips: {}, hotChip: null, lines: 0, think: false, reply: false, pick: false, moved: false, call: false,
      coord: false, orders: 0, flow: false, base: 'none', co: false, recWait: false, wait: 0, idle: 0, bad: 0, silentN: 0, count: null, fired: null, self: false };
  }
  let scn = 'normal', step = 0, p = 1;
  const steps = () => SCN[scn].steps;
  function compute() {
    const s = blank(), list = steps();
    for (let i = 0; i < step; i++) {
      list[i].fx(1, s);
      s.hot.clear(); s.hotChip = null; s.scan = false; s.think = false; s.pk = false; s.flow = false;
    }
    list[step].fx(p, s);
    return s;
  }

  // ------------------------------------------------------------------ drawing the state
  function render(s) {
    const coordScn = scn !== 'normal';
    // the map
    Object.keys(area).forEach((k) => {
      const searched = (k === '10' && s.own) || (MERGED.indexOf(k) >= 0 && s.merged);
      tog(area[k], 'searched', searched);
      tog(area[k], 'hot', searched && (s.hot.has('areas') || (k === '10' && s.hot.has('g10')) || (k !== '10' && s.hot.has('gm'))));
    });
    tog(area['7'], 'opt', s.lines >= 2 && !s.moved); tog(area['11'], 'opt', s.lines >= 4 && !s.moved);
    tog(opt['1'], 'on', s.lines >= 2 && !s.moved); tog(opt['2'], 'on', s.lines >= 3 && (!s.moved || s.pick)); tog(opt['3'], 'on', s.lines >= 4 && !s.moved);
    tog(opt['2'], 'pick', s.pick); tog(opt['1'], 'fade', s.pick); tog(opt['3'], 'fade', s.pick);
    tog(range, 'on', s.range); tog(links, 'on', s.links); tog(pkts, 'on', s.pk);
    tog(call, 'on', s.call); tog(v13, 'on', s.v13);
    tog(base, 'on', s.base === 'on'); tog(base, 'silent', s.base === 'silent'); tog(base, 'shown', s.base !== 'none');
    Object.keys(order).forEach((k, i) => {
      tog(order[k], 'on', s.coord && i < s.orders);
      tog(order[k], 'flow', s.coord && (s.flow || s.count === 'idle' || (s.count == null && s.coord)));
      tog(order[k], 'bad', s.coord && BAD.indexOf(k) >= 0 && BAD.indexOf(k) < s.bad);
    });
    badMarks.forEach((g, i) => tog(g, 'on', s.coord && i < s.bad));
    Object.keys(drone).forEach((k) => {
      tog(drone[k], 'co', s.co);
      tog(drone[k], 'wait', WAIT.indexOf(k) < s.wait);
    });
    const d3 = drone['3'], xy = s.moved ? JOIN : HOME[3], tf = 'translate(' + xy[0] + 'px, ' + xy[1] + 'px)';
    if (d3.style.transform !== tf) d3.style.transform = tf;
    tog(d3, 'scan', s.scan);
    // the legend or the signals
    if (legend.hidden !== coordScn) legend.hidden = coordScn;
    if (signals.hidden !== !coordScn) signals.hidden = !coordScn;
    Object.keys(sig).forEach((k) => {
      const li = sig[k], mine = s.count === k || s.fired === k;
      tog(li, 'count', mine && s.fired !== k); tog(li, 'fired', s.fired === k);
      const n = $('.sig-n', li);
      txt(n, !mine ? '' : k === 'idle' ? s.idle + ' idle' : k === 'silent' ? s.silentN + (s.silentN > 1 ? ' time steps' : ' time step') : s.fired === k ? 'half' : '');
    });
    tog(then, 'on', s.self);
    // the record
    tog(record, 'waiting', s.recWait);
    Object.keys(cell).forEach((k) => {
      const c = cell[k], own = k === '10', on = c.classList.contains('ck') && (own ? s.own : s.merged);
      tog(c, 'on', on);
      tog(c, 'hot', on && (s.hot.has('areas') || (own && s.hot.has('g10')) || (!own && s.hot.has('gm'))));
    });
    Object.keys(row).forEach((k) => { tog(row[k], 'pending', !s.rows[k]); tog(row[k], 'hot', !!s.rows[k] && s.hot.has(k)); });
    tog(row.v13, 'struck', s.struck);
    Object.keys(mech).forEach((k) => { tog(mech[k], 'on', !!s.chips[k]); tog(mech[k], 'hot', s.hotChip === k); });
    // what the model reads
    for (let i = 0; i <= 4; i++) tog(line[i], 'on', i < s.lines);
    tog(codeEl, 'empty', s.lines === 0);
    tog(line[2], 'pick', s.pick);
    tog(line[5], 'on', s.reply); tog(dots, 'on', s.think);
    // the steps and the track
    stepEls.forEach((b, i) => {
      tog(b, 'done', i < step); tog(b, 'now', i === step); tog(b, 'later', i > step);
      if (i === step) { b.setAttribute('aria-current', 'step'); b.style.setProperty('--p', p.toFixed(3)); } else if (b.hasAttribute('aria-current')) b.removeAttribute('aria-current');
    });
    segEls.forEach((b, i) => { const f = i < step ? 1 : i === step ? p : 0; b.style.setProperty('--f', f.toFixed(3)); tog(b, 'now', i === step); });
    txt(countEl, 'Step ' + (step + 1) + ' of ' + steps().length);
  }

  // ------------------------------------------------------------------ the steps of the current scenario
  let stepEls = [], segEls = [];
  function buildSteps() {
    stepsHost.innerHTML = ''; track.innerHTML = '';
    stepEls = steps().map((st, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button'; b.className = 'dc-step' + (st.co ? ' co' : '');
      b.innerHTML = '<b>' + (i + 1) + '</b><span><strong></strong><em></em></span>';
      b.querySelector('strong').textContent = st.t[0]; b.querySelector('em').textContent = st.t[1];
      b.addEventListener('click', () => jump(i));
      li.appendChild(b); stepsHost.appendChild(li);
      return b;
    });
    segEls = steps().map((st, i) => {
      const b = document.createElement('button');
      b.type = 'button'; b.className = st.co ? 'co' : '';
      b.setAttribute('aria-label', 'Step ' + (i + 1) + ': ' + st.t[0]);
      b.innerHTML = '<i></i>';
      b.addEventListener('click', () => jump(i));
      track.appendChild(b);
      return b;
    });
    $$('button', scenHost).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scn === scn)));
  }
  function announce(withName) {
    const st = steps()[step];
    live.textContent = (withName ? SCN[scn].name + '. ' : '') + 'Step ' + (step + 1) + ' of ' + steps().length + ': ' + st.t[0] + '. ' + st.t[1];
  }

  // ------------------------------------------------------------------ playing
  let wants = false, visible = false, raf = 0, last = 0, hold = 0, speed = 1, started = false;
  const running = () => wants && visible && !document.hidden;
  function syncButton() {
    const label = wants ? 'Pause' : 'Play';
    playBtn.setAttribute('aria-label', label);
    playBtn.querySelector('span').textContent = label;
    playBtn.querySelector('path').setAttribute('d', wants ? 'M6 4.5h3v11H6zM11 4.5h3v11h-3z' : 'M6 4.5v11l9-5.5z');
  }
  function loop(now) {
    raf = 0;
    if (!running()) return;
    const dt = Math.min(0.1, last ? (now - last) / 1000 : 1 / 60); last = now;
    const list = steps();
    if (p < 1) p = Math.min(1, p + dt * speed / list[step].dur);
    else if (step < list.length - 1) { step += 1; p = 0; announce(false); }
    else if ((hold += dt * speed) > 2.6) {             // the end of a scenario: on to the next one
      hold = 0; scn = ORDER[(ORDER.indexOf(scn) + 1) % ORDER.length]; step = 0; p = 0; buildSteps(); announce(true);
    }
    render(compute());
    raf = requestAnimationFrame(loop);
  }
  function kick() { if (running() && !raf) { last = 0; raf = requestAnimationFrame(loop); } }
  function setWants(on) { wants = on && !calm; syncButton(); kick(); }
  function jump(i) {
    step = Math.max(0, Math.min(steps().length - 1, i)); hold = 0;
    p = wants ? 0 : 1;
    render(compute()); announce(false);
  }
  function setScenario(k) {
    if (!SCN[k]) return;
    scn = k; step = 0; hold = 0; p = wants ? 0 : 1;
    buildSteps(); render(compute()); announce(true);
  }

  // ------------------------------------------------------------------ wiring
  root.classList.add('live');
  bar.hidden = false; scenHost.hidden = false;
  if (calm) { playBtn.hidden = true; speedPick.hidden = true; root.classList.add('stepper'); }
  playBtn.addEventListener('click', () => {
    // from a finished step (after a jump, or at the end) play starts that step again; the last one starts the scenario again
    if (!wants && p >= 1) { if (step === steps().length - 1) step = 0; p = 0; hold = 0; announce(false); }
    started = true; setWants(!wants);
  });
  prevBtn.addEventListener('click', () => jump(step - 1));
  nextBtn.addEventListener('click', () => jump(step + 1));
  $$('button', scenHost).forEach((b) => b.addEventListener('click', () => setScenario(b.dataset.scn)));
  $$('input', speedPick).forEach((r) => r.addEventListener('change', () => { if (r.checked) speed = +r.value; }));
  document.addEventListener('visibilitychange', kick);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      const e = es[es.length - 1];
      visible = e.isIntersecting && e.intersectionRatio >= 0.2;
      // the first time it comes into view it starts from the first step and plays by itself
      if (visible && !started && !calm) { started = true; step = 0; p = 0; announce(true); setWants(true); }
      kick();
    }, { threshold: [0, 0.2, 0.4] }).observe(root);
  } else { visible = true; }
  buildSteps();
  if (!calm) { step = 0; p = 0; }
  render(compute());
  syncButton();
}());
