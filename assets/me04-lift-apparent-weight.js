(() => {
  'use strict';
  const M = window.ME04LiftModel;
  const S = window.ME04Shared;
  const { pick } = S;
  const $ = id => document.getElementById(id);
  const modes = ['up', 'down', 'hold', 'brake', 'freeFall'];
  const fmt = (x, digits = 1) => S.fmt(Math.round(x * 10 ** digits) / 10 ** digits, digits);
  function text(node, value) {
    if (node.textContent !== value) node.textContent = value;
  }

  const QUIZ = [
    {
      en: 'A 60 kg passenger is going up and slowing down at 2.0 m/s². What is the scale reading?',
      zh: '升降機向上移動，以 2.0 m/s² 減速。乘客的質量為 60 kg，磅秤的讀數是多少？',
      correct: 2,
      options: ['708.6 N', '588.6 N', '468.6 N'].map(n => ({ en: n, zh: n })),
      explainEn: 'The acceleration is downwards. R = 60 × (9.81 − 2.0) = 468.6 N.',
      explainZh: '加速度向下，所以 R = 60 × (9.81 − 2.0) = 468.6 N。',
    },
    {
      en: 'For the same passenger, when is R greater than W in both cases?',
      zh: '對同一乘客而言，哪一組的兩種情況都會令 R 大於 W？',
      correct: 0,
      options: [
        { en: 'Speeding up on the way up and slowing down on the way down', zh: '上升加速和下降減速' },
        { en: 'Speeding up in either direction', zh: '上升加速和下降加速' },
        { en: 'Going up at constant speed and slowing down on the way down', zh: '勻速上升和下降減速' },
      ],
      explainEn: 'In both cases the acceleration is upwards, so R − W = ma > 0.',
      explainZh: '上升加速和下降減速時，加速度都向上，所以 R − W = ma > 0。',
    },
    {
      en: 'What happens to W and R in free fall?',
      zh: '自由下落時，W 和 R 有甚麼變化？',
      correct: 1,
      options: [
        { en: 'W = R = 0', zh: 'W = R = 0' },
        { en: 'W = mg, R = 0', zh: 'W = mg，R = 0' },
        { en: 'W = R = mg', zh: 'W = R = mg' },
      ],
      explainEn: 'The passenger and scale fall together. Gravity still acts, but the scale exerts no force on the passenger.',
      explainZh: '乘客和磅秤一起自由下落。乘客仍受重力作用，磅秤的支持力則為零。',
    },
  ];

  // History contains the initial conditions of each segment, never a future trip.
  // The same analytic solution drives playback, slider review, and the two plots.
  let state = M.initial();
  let segments = [state];
  let earliest = 0;
  let end = 0;
  let running = false;
  let last = 0;
  let frame = 0;

  function at(t) {
    const start = segments.findLast(s => s.t <= t) || segments[0];
    return M.advance(start, t - start.t);
  }

  function record(next) {
    while (segments.length && segments.at(-1).t >= next.t) segments.pop();
    segments.push(next);
    state = next;
    end = state.t;
    // Keep one anchor before the visible history, including long periods of coasting.
    earliest = Math.max(earliest, end - 20);
    while (segments.length > 1 && segments[1].t < earliest) segments.shift();
  }

  function step(now) {
    if (!running) return;
    const t = state.t + Math.max(0, now - last) / 1000;
    last = now;
    if (t <= end) {
      state = at(t);
    } else {
      // If a frame crosses the speed limit or the end of braking, insert that
      // exact transition once, so R jumps vertically and v never overshoots.
      const current = segments.at(-1);
      if (t >= current.until) record(M.advance(current, current.until - current.t));
      state = at(t);
      end = t;
      earliest = Math.max(earliest, end - 20);
    }
    if (state.t >= end && !state.velocity && !state.acc) running = false;
  }
  function paint() {
    cancelAnimationFrame(frame);
    render();
    if (running && !document.hidden) frame = requestAnimationFrame(tick);
  }
  function tick() {
    step(performance.now());
    paint();
  }

  for (const mode of modes) {
    $(mode).addEventListener('click', () => {
      const now = performance.now();
      step(now);
      record(M.command(state, mode));
      running = Boolean(state.velocity || state.acc);
      last = now;
      paint();
    });
  }

  $('play').addEventListener('click', () => {
    const now = performance.now();
    const resume = !running;
    step(now);
    running = resume;
    last = now;
    paint();
  });
  $('reset').addEventListener('click', () => {
    running = false;
    state = M.initial(state.mass, state.strength);
    earliest = 0;
    end = 0;
    segments = [state];
    paint();
  });
  for (const id of ['mass', 'strength']) {
    $(id).addEventListener('input', () => {
      step(performance.now());
      const updated = { ...state, [id]: $(id).valueAsNumber };
      record(M.command(updated, updated.mode));
      paint();
    });
  }
  $('timeline').addEventListener('input', () => {
    running = false;
    state = at(Math.max(earliest, Math.min(end, $('timeline').valueAsNumber)));
    paint();
  });
  document.addEventListener('visibilitychange', () => {
    last = performance.now();
    paint();
  });

  function phase({ velocity: v, acc: a, mode }) {
    if (mode === 'freeFall') return pick('Free fall', '自由下落');
    if (!a && !v) return pick('At rest', '靜止');
    const up = (v || a) > 0;
    if (!a) return up ? pick('Up · steady speed', '勻速上升') : pick('Down · steady speed', '勻速下降');
    if (v * a < 0) return up ? pick('Up · slowing down', '上升減速') : pick('Down · slowing down', '下降減速');
    return up ? pick('Up · speeding up', '上升加速') : pick('Down · speeding up', '下降加速');
  }

  // Start with the car in view, then follow it. The world scale stays linear:
  // 108 drawing units per metre, with the initial platform at 0 m.
  const levels = $('levels');
  levels.innerHTML = Array.from({ length: 7 }, (_, i) =>
    '<g transform="translate(0 ' + (i * 108) + ')">' +
    '<path d="M60 0H378M70 54h10m274 0h15M69 27h10m-10 54h10" stroke="currentColor" opacity=".45" stroke-width="2"/>' +
    '<text x="57" y="6"></text></g>').join('');
  const marks = levels.querySelectorAll('text');
  let oldIndex;
  function track(y, velocity) {
    const offset = -44 * Math.tanh(y / 1.8);
    const base = 316 + offset + y * 108;
    const index = Math.floor(base / 108) + 1;
    $('car').setAttribute('transform', 'translate(0 ' + offset.toFixed(2) + ')');
    // Fade the metre graduations before they can strobe during prolonged free fall.
    const opacity = Math.min(1, Math.max(0, (12 - Math.abs(velocity)) / 5));
    levels.style.opacity = opacity;
    if (!opacity) return;
    levels.setAttribute('transform', 'translate(0 ' + (base - index * 108).toFixed(2) + ')');
    if (index !== oldIndex) {
      marks.forEach((node, i) => {
        const label = fmt(index - i, 0) + ' m';
        text(node, label);
        node.style.fontSize = Math.min(1, 4.5 / label.length) + 'em';
      });
      oldIndex = index;
    }
  }

  // A single, fixed 0.12 drawing units per newton, even when mass changes.
  // Both arrows start at the passenger dot. No minimum length or zero-force stub.
  function arrow(id, force, direction) {
    const y = 186 + direction * force * 0.12;
    const shoulder = y - direction * 14;
    const d = force === 0 ? '' :
      `M17 186V${shoulder}H10L20 ${y}L30 ${shoulder}H23V186Z`;
    if ($(id).getAttribute('d') !== d) $(id).setAttribute('d', d);
  }

  function reading(id, number, decimals) {
    const node = $(id);
    text(node, S.signed(number, decimals));
    const group = node.closest('.reading');
    const sign = String(Math.sign(number));
    if (group.dataset.sign !== sign) group.dataset.sign = sign;
    if (id === 'velocity') {
      // The speed indicator fills as the car approaches its drive speed.
      const half = 25 * Math.min(1, Math.abs(number) / M.MAX_SPEED);
      const wing = Math.min(8, half * .75);
      const d = `M10 ${29 + half}V${29 - half}m${-wing} ${wing}l${wing} ${-wing}l${wing} ${wing}`;
      const path = group.querySelector('path');
      if (path.getAttribute('d') !== d) path.setAttribute('d', d);
    }
  }

  function render() {
    const { velocity, acc, mass, strength, mode, y } = state;
    const { normal, weight, netForce } = M.evaluateInstant(state);
    const stationary = !velocity && !acc;
    const label = phase(state);
    text($('phase'), label);
    text($('relation'), normal === 0 ? 'R = 0' : acc > 0 ? 'R > W' : acc < 0 ? 'R < W' : 'R = W');
    $('relation').toggleAttribute('data-unequal', acc !== 0);
    track(y, velocity);
    $('ropes').style.display = mode === 'freeFall' ? 'none' : '';
    text($('scale'), fmt(normal) + ' N');
    text($('normal'), fmt(normal));
    text($('weight'), fmt(weight));
    arrow('rArrow', normal, -1);
    arrow('wArrow', weight, 1);
    reading('velocity', velocity, 2);
    reading('acceleration', acc, mode === 'freeFall' ? 2 : 1);
    for (const id of modes) {
      const pressed = String(id === mode && !stationary);
      if ($(id).getAttribute('aria-pressed') !== pressed) $(id).setAttribute('aria-pressed', pressed);
    }
    $('brake').disabled = stationary;
    $('hold').disabled = stationary;
    $('play').disabled = stationary && state.t >= end;
    const toggle = running || $('play').disabled ? pick('Pause', '暫停') : pick('Resume', '繼續播放');
    if ($('play').textContent !== toggle) {
      $('play').textContent = toggle;
      window.labControlIcons.render($('play'));
    }
    if ($('mass').valueAsNumber !== mass) $('mass').value = mass;
    if ($('strength').valueAsNumber !== strength) $('strength').value = strength;
    text($('massOut'), mass + ' kg');
    text($('strengthOut'), fmt(strength) + ' m/s²');
    if ($('working').open) {
      text($('weightCalc'), `W = mg = ${mass} × 9.81 = ${fmt(weight)} N`);
      text($('normalCalc'), `R = m(g + a) = ${mass} × (9.81 ${acc < 0 ? '−' : '+'} ${fmt(Math.abs(acc), 2)}) = ${fmt(normal)} N`);
      text($('netCalc'), `R − W = ma = ${fmt(netForce)} N`);
    }
    if ($('graphs').open) plot();
  }

  // Keep both sides of each acceleration/mass change at the same time.
  function plot() {
    const from = earliest;
    const rows = [at(from)];
    for (const start of segments) {
      if (start.t <= from) continue;
      const prev = rows.at(-1);
      rows.push({ ...prev, velocity: start.velocity, t: start.t }, start);
    }
    rows.push(at(end));
    const sx = t => 50 + (t - from) * 16.6;
    const maxV = Math.max(8, ...rows.map(s => Math.ceil(Math.abs(s.velocity) / 4) * 4));
    const maxF = Math.ceil(Math.max(...rows.map(s => s.mass * (M.G + Math.max(0, s.acc)))) / 200) * 200;
    const value = (s, key) => key === 'velocity' ? s.velocity : M.evaluateInstant(s)[key];
    function draw(id, key, title, min, max) {
      const sy = n => 143 - 118 * (n - min) / (max - min);
      const line = k => rows.map(s => sx(s.t) + ',' + sy(value(s, k))).join(' ');
      const chart = $(id);
      if (chart.dataset.max !== String(max)) {
        chart.dataset.max = max;
        let grid = '';
        for (let i = 0; i <= 4; i++) {
          const n = min + i * (max - min) / 4;
          const x = 50 + i * 83;
          grid += `<path d="M50 ${sy(n)}H382M${x} 25V143" stroke="var(--rule)" opacity=".45"/>
            <text x="43" y="${sy(n) + 4}" text-anchor="end">${fmt(n, 0)}</text>
            <text x="${x}" y="160" class="time" text-anchor="middle"></text>`;
        }
        chart.innerHTML = `<g fill="var(--muted)">${grid}<text x="50" y="15" fill="currentColor" font-weight="700">${title}</text>
          <text x="215" y="178" text-anchor="middle">t / s</text></g>
          <path d="M50 25V143M50 ${sy(0)}H382" stroke="var(--muted)" fill="none"/>
          ${key === 'normal' ? `<polyline class="reference" fill="none" stroke="var(--vec-weight)" stroke-width="2" stroke-dasharray="5 4"/>
          <text x="125" y="15" fill="var(--vec-weight)">– – W</text>` : ''}
          <polyline class="trace" fill="none" stroke="currentColor" stroke-width="2.5"/>
          <path class="cursor" stroke="var(--muted)" stroke-dasharray="3 4"/>
          <circle r="4" fill="currentColor"/>`;
      }
      chart.querySelectorAll('.time').forEach((tick, i) => text(tick, fmt(from + i * 5, from ? 1 : 0)));
      if (key === 'normal') chart.querySelector('.reference').setAttribute('points', line('weight'));
      chart.querySelector('.trace').setAttribute('points', line(key));
      chart.querySelector('.cursor').setAttribute('d', `M${sx(state.t)} 25V143`);
      const point = chart.querySelector('circle');
      point.setAttribute('cx', sx(state.t));
      point.setAttribute('cy', sy(value(state, key)));
    }
    draw('velChart', 'velocity', 'v / m s⁻¹', -maxV, maxV);
    draw('normalChart', 'normal', 'R / N', 0, maxF);
    $('timeline').min = from;
    $('timeline').max = end;
    $('timeline').value = state.t;
    $('timeline').disabled = end === 0;
    text($('timeOut'), fmt(state.t, 2) + ' s');
  }

  function localize() {
    document.querySelectorAll('main [data-en][data-zh]').forEach(node => {
      text(node, pick(node.dataset.en, node.dataset.zh));
    });
    const labels = {
      apparatus: pick('Lift and scale, height in metres', '升降機及磅秤，高度以米為單位'),
      velChart: pick('Velocity against time, positive upwards', '速度與時間的關係，向上為正'),
      normalChart: pick('Normal reaction and weight against time', '支持力及重量與時間的關係'),
      strength: pick('Acceleration magnitude when starting or braking', '起動及煞停時的加速度大小')
    };
    for (const [id, label] of Object.entries(labels)) $(id).setAttribute('aria-label', label);
    $('strength').title = labels.strength;
    $('brake').title = pick('Brake to rest', '減速至停');
    $('up').title = pick('Accelerate towards +6 m/s', '加速至向上 6 m/s');
    $('down').title = pick('Accelerate towards −6 m/s', '加速至向下 6 m/s');
    window.labControlIcons.render($('reset'));
    window.labControlIcons.render($('play'));
    render();
  }
  for (const id of ['graphs', 'working']) $(id).addEventListener('toggle', render);
  S.createQuizController($('quizBody'), QUIZ);
  S.bindLanguageAndTheme(localize);
  localize();
})();
