(() => {
  'use strict';

  const M = window.ME04LiftModel;
  const S = window.ME04Shared;
  const byId = id => document.getElementById(id);

  const state = {
    mode: 'journey', // 'journey' | 'sandbox'
    mass: 60,
    t: 3.5,
    freeFall: false,
    ffTime: 0,
    playing: false,
    velDir: 'up', // 'up' | 'rest' | 'down'
    sandboxAcc: 2.0,
    activeCp: 'accel_up',
  };

  const els = {
    modeJourney: byId('modeJourney'),
    modeSandbox: byId('modeSandbox'),
    mass: byId('mass'),
    massOut: byId('massOut'),
    journeyControls: byId('journeyControls'),
    timeline: byId('timeline'),
    timeOut: byId('timeOut'),
    play: byId('play'),
    reset: byId('reset'),
    sandboxControls: byId('sandboxControls'),
    velDirPicker: byId('velDirPicker'),
    sandboxAcc: byId('sandboxAcc'),
    accOut: byId('accOut'),
    sbZero: byId('sbZero'),
    sbFreeFall: byId('sbFreeFall'),
    checkpointBar: byId('checkpointBar'),
    statusBanner: byId('statusBanner'),
    sceneTitle: byId('sceneTitle'),
    legendRow: byId('legendRow'),
    apparatus: byId('apparatus'),
    readoutStrip: byId('readoutStrip'),
    journeyCharts: byId('journeyCharts'),
    velChart: byId('velChart'),
    normalChart: byId('normalChart'),
    workingBody: byId('workingBody'),
    quizBody: byId('quizBody'),
  };

  const QUIZ = [
    {
      en: 'A 60 kg student rides a lift moving UPWARD and SLOWING DOWN (decelerating at 2.0 m s⁻²). What does the scale read?',
      zh: '一位 60 kg 學生乘搭升降機「向上移動但正在減速」（向下加速度 2.0 m s⁻²）。磅秤讀數如何？',
      correct: 2,
      options: [
        { en: 'Greater than 589 N because the lift is moving upward.', zh: '大於 589 N，因為升降機正在向上移動。', hintEn: 'Velocity direction does NOT decide R! Slowing down while moving up means acceleration points DOWNWARD.', hintZh: '運動方向（向上或向下）不決定視重！向上移動但減速，加速度其實向下！' },
        { en: 'Exactly 589 N.', zh: '剛好等於 589 N。', hintEn: 'R equals mg only when a = 0 (at rest or uniform velocity).', hintZh: '只有當 a = 0（靜止或勻速）時，R 才等於 mg。' },
        { en: 'Less than 589 N (R = m(g − 2) = 469 N).', zh: '小於 589 N（R = m(g − 2) = 469 N）。' },
      ],
      explainEn: 'Because the lift decelerates while moving up, acceleration a = −2.0 m s⁻² (downward), so R = m(g + a) < mg.',
      explainZh: '向上減速代表加速度向下（a = −2.0 m s⁻²），因此 R = m(g + a) < mg，學生感到變輕。',
    },
    {
      en: 'Which two stages of a lift journey produce the EXACT same scale reading greater than mg?',
      zh: '在升降機行程的哪兩個階段，磅秤會顯示完全相同且大於 mg 的讀數？',
      correct: 0,
      options: [
        { en: 'Accelerating upward and decelerating downward.', zh: '向上加速 與 向下減速。' },
        { en: 'Accelerating upward and accelerating downward.', zh: '向上加速 與 向下加速。', hintEn: 'Accelerating downward has downward acceleration (a < 0), making R < mg.', hintZh: '向下加速時加速度向下（a < 0），會令 R < mg。' },
        { en: 'Uniform motion upward and decelerating downward.', zh: '向上勻速 與 向下減速。', hintEn: 'Uniform motion has a = 0 so R = mg, whereas decelerating downward has upward a so R > mg.', hintZh: '勻速時 a = 0（R = mg），而向下減速時加速度向上（R > mg）。' },
      ],
      explainEn: 'Both "speeding up upward" and "slowing down while moving downward" have UPWARD acceleration (a > 0), giving identical R = m(g + a) > mg.',
      explainZh: '「向上加速」和「向下減速」的加速度方向皆向上（a > 0），故產生相同的視重 R = m(g + a) > mg。',
    },
    {
      en: 'If the lift cable snaps and the cabin falls freely (a = −g), what happens to the student’s true weight W and scale reading R?',
      zh: '若升降機鋼纜斷裂並自由下落（a = −g），學生的真實重力 W 和磅秤讀數 R 會怎樣？',
      correct: 1,
      options: [
        { en: 'Both W and R become zero.', zh: 'W 和 R 同時變為零。', hintEn: 'Gravity W = mg never disappears! Earth still pulls the student down at 9.81 m s⁻².', hintZh: '真實重力 W = mg 並沒有消失！地球仍在向下吸引學生，使學生以 g 自由下落。' },
        { en: 'True weight W stays mg, while scale reading R drops to 0 N.', zh: '真實重力 W 仍維持 mg，但磅秤讀數 R 跌至 0 N。' },
        { en: 'R stays equal to mg because the student stands on the scale.', zh: 'R 仍等於 mg，因為學生仍踩在磅秤上。', hintEn: 'Because both student and scale fall at g, they no longer press against each other (R = 0).', hintZh: '由於學生與磅秤同時以 g 下落，兩者之間不再互相擠壓，故 R = 0 N。' },
      ],
      explainEn: 'Weightlessness means zero contact/normal force (R = 0), NOT zero gravity (W = mg remains unchanged).',
      explainZh: '「無重狀態」是指支持力 R = 0，而非地球引力消失；重力 W = mg 保持不變。',
    },
  ];

  function setPlayLabel(playing) {
    els.play.textContent = playing ? S.pick('Pause', '暫停') : S.pick('Play', '播放');
    window.labControlIcons?.render(els.play);
  }

  function currentSample() {
    if (state.mode === 'sandbox') {
      const v = state.velDir === 'up' ? 3.5 : (state.velDir === 'down' ? -3.5 : 0);
      return {
        ...M.evaluateInstant({ mass: state.mass, acc: state.sandboxAcc, velocity: v }),
        y: state.velDir === 'up' ? 18 : (state.velDir === 'down' ? 18 : 18),
        phaseId: 'sandbox',
      };
    }
    if (state.freeFall) {
      return M.sampleFreeFall(state.ffTime, state.mass, 36);
    }
    return M.sampleJourney(state.t, state.mass);
  }

  function syncOutputs() {
    els.mass.value = state.mass;
    els.massOut.textContent = `${state.mass} kg`;
    els.timeline.value = state.t;
    els.timeOut.textContent = state.freeFall ? S.pick('Free fall', '自由落體') : `${state.t.toFixed(2)} s`;
    els.sandboxAcc.value = state.sandboxAcc;
    els.accOut.textContent = `${S.signed(state.sandboxAcc, 2)} m s⁻²`;
    els.velDirPicker.querySelectorAll('button').forEach(b => {
      b.setAttribute('aria-pressed', String(b.dataset.vdir === state.velDir));
    });
  }

  function renderCheckpoints() {
    if (state.mode === 'sandbox') {
      const label = S.pick('Quick Compare (Notice R only depends on a!):', '快速對比（留意 R 只取決於加速度 a！）：');
      const items = [
        ['sb_up_pos', S.pick('Up + Accel +2 (R > W)', '向上＋加速 +2')],
        ['sb_dn_pos', S.pick('Down + Accel +2 (R > W)', '向下＋加速 +2')],
        ['sb_up_neg', S.pick('Up + Decel −2 (R < W)', '向上＋減速 −2')],
        ['sb_dn_neg', S.pick('Down + Accel −2 (R < W)', '向下＋加速 −2')],
      ];
      els.checkpointBar.innerHTML = `<span class="checkpoints-label">${label}</span>` +
        items.map(([id, t]) => `<button type="button" data-cp="${id}" aria-pressed="${state.activeCp === id}">${S.esc(t)}</button>`).join('');
      return;
    }

    const label = S.pick('Journey Stages:', '行程階段：');
    const items = [
      ['rest_bottom', S.pick('Rest (R = W)', '靜止')],
      ['accel_up', S.pick('Accel Up (R > W)', '向上加速')],
      ['uniform_up', S.pick('Uniform Up (R = W)', '向上勻速')],
      ['decel_up', S.pick('Decel Up (R < W)', '向上減速')],
      ['accel_down', S.pick('Accel Down (R < W)', '向下加速')],
      ['decel_down', S.pick('Decel Down (R > W)', '向下減速')],
      ['free_fall', S.pick('Free Fall (R = 0)', '斷纜自由落體')],
    ];
    els.checkpointBar.innerHTML = `<span class="checkpoints-label">${label}</span>` +
      items.map(([id, t]) => `<button type="button" data-cp="${id}" aria-pressed="${state.activeCp === id}">${S.esc(t)}</button>`).join('');
  }

  function applyCheckpoint(id) {
    state.activeCp = id;
    if (state.mode === 'sandbox') {
      if (id === 'sb_up_pos') { state.velDir = 'up'; state.sandboxAcc = 2.0; }
      if (id === 'sb_dn_pos') { state.velDir = 'down'; state.sandboxAcc = 2.0; }
      if (id === 'sb_up_neg') { state.velDir = 'up'; state.sandboxAcc = -2.0; }
      if (id === 'sb_dn_neg') { state.velDir = 'down'; state.sandboxAcc = -2.0; }
      syncOutputs();
      renderAll();
      return;
    }

    state.playing = false;
    setPlayLabel(false);
    if (id === 'free_fall') {
      state.freeFall = true;
      state.ffTime = 0;
      state.playing = true;
      setPlayLabel(true);
    } else {
      state.freeFall = false;
      const phase = M.JOURNEY_PHASES.find(p => p.id === id);
      if (phase) state.t = phase.midT;
    }
    syncOutputs();
    renderAll();
  }

  function renderLegend() {
    els.legendRow.innerHTML = [
      ['--vec-normal', S.pick('Scale reading R', '支持力 / 視重 R'), false],
      ['--vec-weight', S.pick('True weight W = mg', '真實重力 W = mg'), false],
      ['--vec-net', S.pick('Net force F_net', '淨力 F_net'), true],
      ['--vec-vel', S.pick('Velocity v', '速度 v'), false],
    ].map(([c, l, d]) =>
      `<span class="legend-item"><span class="legend-swatch ${d ? 'dashed' : ''}" style="color:var(${c})${d ? '' : `;background:var(${c})`}"></span>${S.esc(l)}</span>`
    ).join('');
  }

  function renderApparatus(sample) {
    const shaftX = 44, shaftW = 280, shaftTop = 22, shaftBot = 258;
    const cabinH = 112, cabinW = 166;
    const cabinX = shaftX + (shaftW - cabinW) / 2;
    const yNorm = Math.max(0, Math.min(1, sample.y / 36));
    const travel = shaftBot - shaftTop - cabinH - 12;
    const cabinY = shaftBot - cabinH - 6 - yNorm * travel;

    // Floor ticks
    const floors = [
      [0, 'G/F'],
      [12, '4/F'],
      [24, '8/F'],
      [36, '12/F'],
    ];
    const floorMarks = floors.map(([m, name]) => {
      const fy = shaftBot - 6 - (m / 36) * travel;
      return `<line x1="${shaftX}" y1="${fy.toFixed(1)}" x2="${shaftX + shaftW}" y2="${fy.toFixed(1)}" stroke="var(--grid-line)" stroke-dasharray="4 4"/>
              <text x="${shaftX - 8}" y="${(fy + 4).toFixed(1)}" text-anchor="end" fill="var(--muted)" font-size="11" class="mono">${name}</text>`;
    }).join('');

    const cableColor = state.freeFall ? 'var(--bad)' : 'var(--ink)';
    const cableSvg = state.freeFall
      ? `<path d="M${cabinX + cabinW / 2} ${shaftTop} L${cabinX + cabinW / 2 - 4} ${(cabinY - 18).toFixed(1)} M${cabinX + cabinW / 2 + 4} ${(cabinY - 8).toFixed(1)} L${cabinX + cabinW / 2} ${cabinY.toFixed(1)}" stroke="${cableColor}" stroke-width="2.5" stroke-dasharray="4 3"/>`
      : `<line x1="${cabinX + cabinW / 2}" y1="${shaftTop}" x2="${cabinX + cabinW / 2}" y2="${cabinY.toFixed(1)}" stroke="${cableColor}" stroke-width="2.6"/>`;

    const floatOffset = sample.status === 'weightless' ? -6 : 0;
    const personFootY = cabinY + cabinH - 18 + floatOffset;

    // Right panel: Isolated FBD of Passenger
    const fbdX = 548, fbdCy = 152;
    const pxPerN = Math.min(0.14, 72 / Math.max(sample.weight, sample.normal, 400));
    const lenW = Math.min(82, Math.max(40, sample.weight * pxPerN));
    const lenR = sample.normal <= 0.05 ? 0 : Math.min(106, Math.max(22, sample.normal * pxPerN));
    const lenNet = Math.abs(sample.netForce) < 0.5 ? 0 : Math.min(68, Math.max(18, Math.abs(sample.netForce) * pxPerN));
    const netDir = Math.sign(sample.netForce); // + is up in physics -> -y in SVG

    const vLen = Math.abs(sample.velocity) < 0.05 ? 0 : Math.min(60, 18 + Math.abs(sample.velocity) * 6);
    const vDir = Math.sign(sample.velocity);

    const toneColor = sample.status === 'heavier'
      ? 'var(--warn)'
      : (sample.status === 'lighter' || sample.status === 'weightless' ? 'var(--bad)' : 'var(--ok)');

    els.apparatus.innerHTML = `
      <rect x="0" y="0" width="740" height="280" fill="var(--surface)"/>

      <!-- Shaft -->
      <rect x="${shaftX}" y="${shaftTop}" width="${shaftW}" height="${shaftBot - shaftTop}" fill="var(--panel)" stroke="var(--rule)" stroke-width="1.6"/>
      ${floorMarks}
      ${cableSvg}

      <!-- Lift Cabin -->
      <rect x="${cabinX}" y="${cabinY.toFixed(1)}" width="${cabinW}" height="${cabinH}" rx="6" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.2"/>
      <!-- Scale platform -->
      <rect x="${cabinX + 34}" y="${(cabinY + cabinH - 18).toFixed(1)}" width="98" height="14" rx="3" fill="var(--panel-alt)" stroke="${toneColor}" stroke-width="2"/>
      <text x="${cabinX + cabinW / 2}" y="${(cabinY + cabinH - 7).toFixed(1)}" text-anchor="middle" fill="${toneColor}" font-size="10.5" font-weight="700" class="mono">
        ${S.fmt(sample.normal, 0)} N (${S.fmt(sample.apparentMass, 1)} kg)
      </text>

      <!-- Student inside cabin -->
      <g transform="translate(${cabinX + cabinW / 2} ${personFootY.toFixed(1)})">
        <line x1="-8" y1="0" x2="-5" y2="-22" stroke="var(--ink)" stroke-width="3.2" stroke-linecap="round"/>
        <line x1="8" y1="0" x2="5" y2="-22" stroke="var(--ink)" stroke-width="3.2" stroke-linecap="round"/>
        <rect x="-11" y="-48" width="22" height="28" rx="5" fill="var(--accent)" fill-opacity="0.22" stroke="var(--ink)" stroke-width="2"/>
        <circle cx="0" cy="-58" r="9" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
      </g>

      <!-- Cabin velocity indicator beside shaft -->
      ${vLen > 0 ? S.svgArrow(shaftX + shaftW + 24, 150, shaftX + shaftW + 24, 150 - vDir * vLen, {
        color: 'var(--vec-vel)',
        label: `v = ${S.signed(sample.velocity, 1)} m/s`,
        labelDx: 0,
        labelDy: vDir > 0 ? -12 : 18,
        labelAnchor: 'middle',
        fontSize: 11.5,
      }) : `<text x="${shaftX + shaftW + 24}" y="152" text-anchor="middle" fill="var(--muted)" font-size="11.5" class="mono">v = 0</text>`}

      <!-- Right FBD Box -->
      <rect x="415" y="18" width="305" height="244" rx="8" fill="var(--panel)" fill-opacity="0.5" stroke="var(--rule)" stroke-dasharray="5 3"/>
      <text x="568" y="39" text-anchor="middle" fill="var(--accent)" font-size="13.5" font-weight="700">
        ${S.pick('Passenger FBD (Mass', '乘客隔離體圖（質量')} ${state.mass} kg)
      </text>

      <!-- Passenger mass badge in FBD -->
      <rect x="${fbdX - 30}" y="${fbdCy - 20}" width="60" height="40" rx="6" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
      <text x="${fbdX}" y="${fbdCy + 5}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700" class="mono">${state.mass} kg</text>

      <!-- Normal R up (edge-anchored above 60 kg box) -->
      ${lenR > 0 ? S.svgArrow(fbdX, fbdCy - 20, fbdX, fbdCy - 20 - lenR * 0.72, {
        color: 'var(--vec-normal)',
        label: `R = ${S.fmt(sample.normal, 0)} N`,
        labelDx: -10,
        labelDy: 10,
        labelAnchor: 'end',
        fontSize: 12,
      }) : `<text x="${fbdX}" y="${fbdCy - 30}" text-anchor="middle" fill="var(--bad)" font-size="12" font-weight="700" class="mono">R = 0 N</text>`}

      <!-- True Weight W down (edge-anchored below 60 kg box) -->
      ${S.svgArrow(fbdX, fbdCy + 20, fbdX, fbdCy + 20 + lenW * 0.72, {
        color: 'var(--vec-weight)',
        label: `W = ${S.fmt(sample.weight, 0)} N`,
        labelDx: 10,
        labelDy: -2,
        labelAnchor: 'start',
        fontSize: 12,
      })}

      <!-- Net force F_net on far right -->
      ${lenNet > 0 ? S.svgArrow(668, fbdCy, 668, fbdCy - netDir * lenNet, {
        color: 'var(--vec-net)',
        dashed: true,
        label: `F_net = ${S.signed(sample.netForce, 0)} N`,
        labelDx: 0,
        labelDy: netDir > 0 ? -12 : 18,
        labelAnchor: 'middle',
        fontSize: 11.5,
      }) : `<text x="668" y="${fbdCy + 4}" text-anchor="middle" fill="var(--ok)" font-size="11.5" font-weight="700" class="mono">F_net = 0</text>`}
    `;
  }

  function renderCharts(sample) {
    const padL = 48, padR = 16, padT = 18, padB = 32;
    const w = 380 - padL - padR, h = 205 - padT - padB;
    const sx = t => padL + (t / M.TOTAL_DURATION) * w;

    // Sample full 0..22s curve cleanly
    const vPts = [];
    const rPts = [];
    const trueW = state.mass * M.G;
    let maxR = trueW * 1.4;
    for (let t = 0; t <= M.TOTAL_DURATION + 0.001; t += 0.25) {
      const s = M.sampleJourney(t, state.mass);
      vPts.push([t, s.velocity]);
      rPts.push([t, s.normal]);
      if (s.normal > maxR) maxR = s.normal;
    }

    const syV = v => padT + h / 2 - (v / 8) * (h / 2);
    const vPoly = vPts.map(([t, v]) => `${sx(t).toFixed(1)},${syV(v).toFixed(1)}`).join(' ');

    const maxRBound = Math.ceil(maxR / 100) * 100;
    const syR = r => padT + h - (r / maxRBound) * h;
    const rPoly = rPts.map(([t, r]) => `${sx(t).toFixed(1)},${syR(r).toFixed(1)}`).join(' ');

    const showCursor = state.mode === 'journey' && !state.freeFall;

    els.velChart.innerHTML = `
      <rect x="0" y="0" width="380" height="205" fill="var(--surface)"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${syV(0).toFixed(1)}" x2="${padL + w}" y2="${syV(0).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="4 3"/>
      <polyline points="${vPoly}" fill="none" stroke="var(--vec-vel)" stroke-width="2.5"/>
      ${showCursor ? `<circle cx="${sx(state.t).toFixed(1)}" cy="${syV(sample.velocity).toFixed(1)}" r="5" fill="var(--action)" stroke="var(--surface)" stroke-width="1.6"/>` : ''}
      <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">+8</text>
      <text x="${padL - 6}" y="${(syV(0) + 4).toFixed(1)}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">0</text>
      <text x="${padL - 6}" y="${padT + h}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">−8</text>
      <text x="${padL + w / 2}" y="196" text-anchor="middle" fill="var(--muted)" font-size="11">t (s)</text>
      <text x="15" y="${padT + h / 2}" text-anchor="middle" fill="var(--muted)" font-size="11" transform="rotate(-90 15 ${padT + h / 2})">v (m/s)</text>
    `;

    els.normalChart.innerHTML = `
      <rect x="0" y="0" width="380" height="205" fill="var(--surface)"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT + h}" x2="${padL + w}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${syR(trueW).toFixed(1)}" x2="${padL + w}" y2="${syR(trueW).toFixed(1)}" stroke="var(--vec-weight)" stroke-dasharray="5 3"/>
      <polyline points="${rPoly}" fill="none" stroke="var(--vec-normal)" stroke-width="2.5"/>
      ${showCursor ? `<circle cx="${sx(state.t).toFixed(1)}" cy="${syR(sample.normal).toFixed(1)}" r="5" fill="var(--action)" stroke="var(--surface)" stroke-width="1.6"/>` : ''}
      <text x="${padL - 6}" y="${(syR(trueW) + 4).toFixed(1)}" text-anchor="end" fill="var(--vec-weight)" font-size="10.5" font-weight="700" class="mono">W</text>
      <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">${maxRBound}</text>
      <text x="${padL - 6}" y="${padT + h}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">0</text>
      <text x="${padL + w / 2}" y="196" text-anchor="middle" fill="var(--muted)" font-size="11">t (s)</text>
      <text x="15" y="${padT + h / 2}" text-anchor="middle" fill="var(--muted)" font-size="11" transform="rotate(-90 15 ${padT + h / 2})">R (N)</text>
    `;
  }

  function renderAll() {
    els.modeJourney.setAttribute('aria-pressed', String(state.mode === 'journey'));
    els.modeSandbox.setAttribute('aria-pressed', String(state.mode === 'sandbox'));
    els.journeyControls.hidden = state.mode !== 'journey';
    els.sandboxControls.hidden = state.mode !== 'sandbox';
    els.journeyCharts.hidden = state.mode !== 'journey';

    renderCheckpoints();
    renderLegend();

    const sample = currentSample();
    if (sample.status === 'weightless') {
      els.statusBanner.className = 'status-banner bad';
      els.statusBanner.textContent = S.pick(
        `Apparent weightlessness! Acceleration a = −g, so normal reaction R drops to 0 N — yet true weight W remains ${S.fmt(sample.weight, 1)} N!`,
        `無重狀態！加速度 a = −g，磅秤支持力 R 跌至 0 N——但真實重力 W 仍然維持 ${S.fmt(sample.weight, 1)} N！`
      );
    } else if (sample.status === 'heavier') {
      els.statusBanner.className = 'status-banner warn';
      els.statusBanner.textContent = S.pick(
        `Feels HEAVIER (R > W): upward acceleration (a = ${S.signed(sample.acc, 2)} m s⁻²) requires R = ${S.fmt(sample.normal, 1)} N > W (${S.fmt(sample.weight, 1)} N).`,
        `感到變重（R > W）：向上加速度（a = ${S.signed(sample.acc, 2)} m s⁻²）需要較大支持力 R = ${S.fmt(sample.normal, 1)} N > W（${S.fmt(sample.weight, 1)} N）。`
      );
    } else if (sample.status === 'lighter') {
      els.statusBanner.className = 'status-banner warn';
      els.statusBanner.textContent = S.pick(
        `Feels LIGHTER (R < W): downward acceleration (a = ${S.signed(sample.acc, 2)} m s⁻²) gives R = ${S.fmt(sample.normal, 1)} N < W (${S.fmt(sample.weight, 1)} N).`,
        `感到變輕（R < W）：向下加速度（a = ${S.signed(sample.acc, 2)} m s⁻²）令支持力 R = ${S.fmt(sample.normal, 1)} N < W（${S.fmt(sample.weight, 1)} N）。`
      );
    } else {
      els.statusBanner.className = 'status-banner ok';
      els.statusBanner.textContent = S.pick(
        `Normal weight (R = W = ${S.fmt(sample.weight, 1)} N): zero acceleration (a = 0), whether resting or moving at constant velocity.`,
        `正常視重（R = W = ${S.fmt(sample.weight, 1)} N）：加速度為零（a = 0），不論靜止還是勻速升降皆一樣。`
      );
    }

    renderApparatus(sample);
    if (state.mode === 'journey') renderCharts(sample);

    els.readoutStrip.innerHTML = [
      [S.pick('True Weight W', '真實重力 W'), `${S.fmt(sample.weight, 1)} N`, S.pick('Never changes', '恆定不變')],
      [S.pick('Scale Reading R', '磅秤讀數 R'), `${S.fmt(sample.normal, 1)} N`, `${S.fmt(sample.apparentMass, 1)} kg ${S.pick('apparent', '視質量')}`],
      [S.pick('Net Force F_net', '淨力 R − W'), `${S.signed(sample.netForce, 1)} N`, ''],
      [S.pick('Acceleration a', '加速度 a'), `${S.signed(sample.acc, 2)} m s⁻²`, ''],
      [S.pick('Velocity v', '速度 v'), `${S.signed(sample.velocity, 2)} m s⁻¹`, ''],
    ].map(([l, v, s]) => `
      <div class="kpi"><div class="kpi-label">${S.esc(l)}</div><div class="kpi-val">${S.esc(v)}</div>${s ? `<div class="kpi-sub">${S.esc(s)}</div>` : ''}</div>
    `).join('');

    els.workingBody.innerHTML = `
      <div class="step-math">
        <div class="step-line">1. <b>${S.pick('True weight', '真實重力')}:</b> W = m g = ${state.mass} × 9.81 = <b>${S.fmt(sample.weight, 1)} N</b></div>
        <div class="step-line">2. <b>${S.pick('Take upward as positive (+)', '設向上為正方向 (+)')}:</b> R − W = m a</div>
        <div class="step-line">3. <b>${S.pick('Normal reaction / Scale reading', '計算支持力／視重 R')}:</b> R = max(0, m(g + a)) = ${state.mass} × (9.81 ${sample.liftAcc >= 0 ? '+' : '−'} ${Math.abs(sample.liftAcc).toFixed(2)}) = <b>${S.fmt(sample.normal, 1)} N</b></div>
      </div>
    `;
  }

  els.modeJourney.addEventListener('click', () => {
    state.mode = 'journey';
    state.playing = false;
    state.freeFall = false;
    state.activeCp = 'accel_up';
    setPlayLabel(false);
    syncOutputs();
    renderAll();
  });

  els.modeSandbox.addEventListener('click', () => {
    state.mode = 'sandbox';
    state.playing = false;
    state.freeFall = false;
    state.activeCp = 'sb_up_pos';
    setPlayLabel(false);
    syncOutputs();
    renderAll();
  });

  els.mass.addEventListener('input', () => {
    state.mass = els.mass.valueAsNumber;
    syncOutputs();
    renderAll();
  });

  els.timeline.addEventListener('input', () => {
    state.freeFall = false;
    state.playing = false;
    state.t = els.timeline.valueAsNumber;
    state.activeCp = currentSample().phaseId;
    setPlayLabel(false);
    syncOutputs();
    renderAll();
  });

  els.velDirPicker.addEventListener('click', e => {
    const b = e.target.closest('button[data-vdir]');
    if (!b) return;
    state.velDir = b.dataset.vdir;
    state.activeCp = '';
    syncOutputs();
    renderAll();
  });

  els.sandboxAcc.addEventListener('input', () => {
    state.sandboxAcc = els.sandboxAcc.valueAsNumber;
    state.activeCp = '';
    syncOutputs();
    renderAll();
  });

  els.sbZero.addEventListener('click', () => {
    state.sandboxAcc = 0;
    state.activeCp = '';
    syncOutputs();
    renderAll();
  });

  els.sbFreeFall.addEventListener('click', () => {
    state.sandboxAcc = -M.G;
    state.activeCp = '';
    syncOutputs();
    renderAll();
  });

  els.checkpointBar.addEventListener('click', e => {
    const b = e.target.closest('button[data-cp]');
    if (b) applyCheckpoint(b.dataset.cp);
  });

  els.play.addEventListener('click', () => {
    if (state.freeFall) {
      state.ffTime = 0;
      state.playing = true;
    } else {
      if (state.t >= M.TOTAL_DURATION) state.t = 0;
      state.playing = !state.playing;
    }
    setPlayLabel(state.playing);
  });

  els.reset.addEventListener('click', () => {
    state.playing = false;
    state.freeFall = false;
    state.t = 0;
    state.ffTime = 0;
    state.activeCp = 'rest_bottom';
    setPlayLabel(false);
    syncOutputs();
    renderAll();
  });

  let last = 0;
  function tick(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (state.playing && state.mode === 'journey') {
      if (state.freeFall) {
        state.ffTime += dt;
        const sample = M.sampleFreeFall(state.ffTime, state.mass, 36);
        if (sample.landed) {
          state.playing = false;
          setPlayLabel(false);
        }
      } else {
        state.t += dt;
        if (state.t >= M.TOTAL_DURATION) {
          state.t = M.TOTAL_DURATION;
          state.playing = false;
          setPlayLabel(false);
        }
        state.activeCp = M.sampleJourney(state.t, state.mass).phaseId;
      }
      syncOutputs();
      renderAll();
    }
    requestAnimationFrame(tick);
  }

  S.createQuizController(els.quizBody, QUIZ);
  S.bindLanguageAndTheme(() => {
    setPlayLabel(state.playing);
    syncOutputs();
    renderAll();
  });

  syncOutputs();
  setPlayLabel(false);
  renderAll();
  requestAnimationFrame(tick);
})();
