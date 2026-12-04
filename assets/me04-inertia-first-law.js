(() => {
  'use strict';

  const M = window.ME04InertiaModel;
  const S = window.ME04Shared;
  const byId = id => document.getElementById(id);

  const state = {
    mode: 'air',
    surface: 'air',
    muK: 0,
    mass: 2.0,
    pulseForceSlider: 20,
    x: 1.8,
    v: 4.0,
    t: 1.5,
    pulseForce: 0,
    pulseRemaining: 0,
    history: [],
    beltOn: false,
    showGhost: true,
    v0: 10,
    brakeDecel: 5.0,
    busMass: 60,
    busTime: 1.65,
    playing: false,
    activeCheckpoint: 'glide',
  };

  const els = {
    modeAir: byId('modeAir'),
    modeBus: byId('modeBus'),
    airControls: byId('airControls'),
    busControls: byId('busControls'),
    surfacePresets: byId('surfacePresets'),
    mass: byId('mass'),
    massOut: byId('massOut'),
    pulseForce: byId('pulseForce'),
    pulseForceOut: byId('pulseForceOut'),
    givePush: byId('givePush'),
    brakePulse: byId('brakePulse'),
    beltToggle: byId('beltToggle'),
    showGhost: byId('showGhost'),
    v0: byId('v0'),
    v0Out: byId('v0Out'),
    brakeDecel: byId('brakeDecel'),
    brakeOut: byId('brakeOut'),
    busMass: byId('busMass'),
    busMassOut: byId('busMassOut'),
    busTime: byId('busTime'),
    busTimeOut: byId('busTimeOut'),
    play: byId('play'),
    reset: byId('reset'),
    checkpointBar: byId('checkpointBar'),
    statusBanner: byId('statusBanner'),
    sceneTitle: byId('sceneTitle'),
    legendRow: byId('legendRow'),
    apparatus: byId('apparatus'),
    readoutStrip: byId('readoutStrip'),
    forceChartTitle: byId('forceChartTitle'),
    forceChart: byId('forceChart'),
    velChartTitle: byId('velChartTitle'),
    velChart: byId('velChart'),
    workingBody: byId('workingBody'),
    quizBody: byId('quizBody'),
  };

  const QUIZ = [
    {
      en: 'An air-track glider receives a brief push and then glides across a frictionless track at 4 m s⁻¹. Once the hand lets go, what horizontal force acts on it?',
      zh: '氣墊導軌滑車受短暫推動後，在無摩擦軌道上以 4 m s⁻¹ 滑行。手放開後，作用於滑車的水平力是多少？',
      correct: 0,
      options: [
        { en: '0 N — no force is needed to sustain constant velocity.', zh: '0 N — 維持勻速運動不需要外力。' },
        { en: 'A forward "inertia force" pushing it along.', zh: '有一個向前的「慣性力」推着它前進。', hintEn: 'Inertia is a property of mass, NOT a force! No hand pushes once contact ends.', hintZh: '慣性是質量的內在屬性，並不是一種力；離開手後就再沒有推力。' },
        { en: 'Equal to m × v = 8 N.', zh: '等於 m × v = 8 N。', hintEn: 'Momentum p = mv is not a force. Net force equals mass × acceleration (m × 0 = 0 N).', hintZh: 'mv 是動量而非力。淨力等於 m × a = m × 0 = 0 N。' },
      ],
      explainEn: 'By Newton’s First Law, when net force is zero, an object already in motion continues at constant velocity.',
      explainZh: '根據牛頓第一定律，當淨力為零時，運動中的物體會保持原速度作勻速直線運動。',
    },
    {
      en: 'When a moving bus brakes suddenly, an unbelted passenger lunges toward the front windshield. Viewed from the ground, why does this happen?',
      zh: '行駛中的巴士突然煞車時，沒有扣安全帶的乘客會衝向前方。從地面參考系觀察，原因為何？',
      correct: 2,
      options: [
        { en: 'A forward inertial force throws the passenger ahead.', zh: '有一股向前的「慣性力」把乘客拋向前。', hintEn: 'In the ground frame, no forward horizontal force acts on the passenger at all.', hintZh: '在地面參考系中，根本沒有任何向前的水平力作用在乘客身上。' },
        { en: 'Friction from the smooth seat pushes the passenger forward.', zh: '座椅摩擦力把乘客向前推。', hintEn: 'Any small seat friction actually pulls backward with the bus, not forward.', hintZh: '若座椅有摩擦力，方向應是跟隨巴士向後拉，而非向前推。' },
        { en: 'The bus slows down, while the passenger keeps moving at original velocity v₀.', zh: '巴士減速，而乘客因慣性繼續保持原本的前進速度 v₀。' },
      ],
      explainEn: 'No backward braking force acts on the unbelted passenger, so they maintain v₀ while the bus floor slows down beneath them.',
      explainZh: '沒有安全帶提供向後的減速力，乘客因此維持原速 v₀ 繼續前進，而巴士本身則在減速。',
    },
    {
      en: 'A 2 kg trolley and a 6 kg trolley are pushed with the same 12 N pulse for 0.5 s on a smooth track. Which statement is true?',
      zh: '在光滑軌道上，用同樣 12 N 的力各推動 2 kg 和 6 kg 滑車 0.5 s。哪項敘述正確？',
      correct: 1,
      options: [
        { en: 'Both gain the same speed because the push was identical.', zh: '兩者獲得相同速率，因為推力相同。', hintEn: 'A larger mass means greater inertia and smaller acceleration a = F / m.', hintZh: '質量較大代表慣性較大，相同淨力下加速度 a = F / m 較小。' },
        { en: 'The 6 kg trolley has 3× the inertia, so it gains one-third the velocity change.', zh: '6 kg 滑車的慣性是 2 kg 的 3 倍，故速度改變只有三分之一。' },
        { en: 'Both require an ongoing push to keep gliding afterward.', zh: '推動後兩者都需要持續施力才會繼續滑行。', hintEn: 'Once gliding without friction, net force is zero so both coast forever at their final speeds.', hintZh: '在無摩擦情況下，滑車放手後淨力為零，皆會以末速度勻速滑行。' },
      ],
      explainEn: 'Mass measures inertia (resistance to velocity change): a = F / m, so triple mass yields a third of Δv.',
      explainZh: '質量正是慣性（抗拒速度改變的程度）的量度：質量三倍，相同衝量下的速度改變為三分之一。',
    },
  ];

  function seedHistoryForGlide(mass, pulseForce, muK) {
    // Seed a clean 1.5 s record: 0..0.40 s push pulse, then 0.40..1.50 s free response
    let sim = { x: 0, v: 0, t: 0, mass, muK, pulseForce, pulseRemaining: 0.40 };
    const hist = [{ t: 0, v: 0, netForce: evaluateSeed(mass, muK, 0, pulseForce) }];
    for (let i = 0; i < 38; i++) {
      sim = M.stepAirTrack(sim, 0.04);
      hist.push({ t: sim.t, v: sim.v, netForce: sim.netForce });
    }
    state.x = sim.x;
    state.v = sim.v;
    state.t = sim.t;
    state.pulseForce = sim.pulseForce;
    state.pulseRemaining = sim.pulseRemaining;
    state.history = hist;
  }

  function evaluateSeed(mass, muK, v, f) {
    return M.evaluateAirTrack({ mass, muK, v, pulseForce: f }).netForce;
  }

  function seedInitialGlide() {
    seedHistoryForGlide(state.mass, state.pulseForceSlider, state.muK);
  }

  function setPlayLabel(playing) {
    els.play.textContent = playing
      ? S.pick('Pause', '暫停')
      : S.pick('Play', '播放');
    window.labControlIcons?.render(els.play);
  }

  function syncSurfaceButtons() {
    els.surfacePresets.querySelectorAll('button').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.surface === state.surface));
    });
  }

  function syncBeltButton() {
    els.beltToggle.setAttribute('aria-pressed', String(state.beltOn));
    els.beltToggle.innerHTML = state.beltOn
      ? S.pick('Seatbelt: ON (Restrained)', '安全帶：已扣上（隨車減速）')
      : S.pick('Seatbelt: OFF (Unrestrained)', '安全帶：未扣上（無約束）');
  }

  function syncOutputs() {
    els.mass.value = state.mass;
    els.massOut.textContent = `${state.mass.toFixed(1)} kg`;
    els.pulseForce.value = state.pulseForceSlider;
    els.pulseForceOut.textContent = `${state.pulseForceSlider} N`;
    els.v0.value = state.v0;
    els.v0Out.textContent = `${state.v0} m s⁻¹`;
    els.brakeDecel.value = state.brakeDecel;
    els.brakeOut.textContent = `${state.brakeDecel.toFixed(1)} m s⁻²`;
    els.busMass.value = state.busMass;
    els.busMassOut.textContent = `${state.busMass} kg`;
    els.busTime.value = state.busTime;
    els.busTimeOut.textContent = `${state.busTime.toFixed(2)} s`;
    els.showGhost.checked = state.showGhost;
    syncSurfaceButtons();
    syncBeltButton();
  }

  function setMode(mode) {
    state.mode = mode;
    state.playing = false;
    setPlayLabel(false);
    els.modeAir.setAttribute('aria-pressed', String(mode === 'air'));
    els.modeBus.setAttribute('aria-pressed', String(mode === 'bus'));
    els.airControls.hidden = mode !== 'air';
    els.busControls.hidden = mode !== 'bus';
    if (mode === 'air') {
      applyCheckpoint('glide');
    } else {
      applyCheckpoint('no_belt');
    }
  }

  function renderCheckpoints() {
    const label = S.pick('Stages:', '教學情境：');
    const items = state.mode === 'air'
      ? [
          ['rest', S.pick('Before push (v = 0)', '推動前 (v = 0)')],
          ['push', S.pick('During push (F > 0)', '施力推動 (F > 0)')],
          ['glide', S.pick('Air-track glide (F_net = 0)', '氣墊勻速滑行 (F_net = 0)')],
          ['carpet', S.pick('Rough carpet (f opposes v)', '粗糙地毯 (摩擦阻礙)')],
          ['double_mass', S.pick('Double mass (2× inertia)', '雙倍質量 (2× 慣性)')],
        ]
      : [
          ['cruise', S.pick('Cruising (a = 0)', '勻速行駛 (a = 0)')],
          ['no_belt', S.pick('Brake — No seatbelt', '急煞車 — 無安全帶')],
          ['belt_on', S.pick('Brake — Seatbelt ON', '急煞車 — 佩帶安全帶')],
          ['heavy_pass', S.pick('Heavier passenger (90 kg)', '較重乘客 (90 kg)')],
        ];
    els.checkpointBar.innerHTML = `<span class="checkpoints-label">${label}</span>` +
      items.map(([id, text]) =>
        `<button type="button" data-cp="${id}" aria-pressed="${state.activeCheckpoint === id}">${S.esc(text)}</button>`
      ).join('');
  }

  function applyCheckpoint(id) {
    state.activeCheckpoint = id;
    state.playing = false;
    setPlayLabel(false);

    if (state.mode === 'air') {
      if (id === 'rest') {
        state.surface = 'air';
        state.muK = 0;
        state.mass = 2.0;
        state.x = 0;
        state.v = 0;
        state.t = 0;
        state.pulseForce = 0;
        state.pulseRemaining = 0;
        state.history = [{ t: 0, v: 0, netForce: 0 }];
      } else if (id === 'push') {
        state.surface = 'air';
        state.muK = 0;
        state.mass = 2.0;
        state.pulseForceSlider = 20;
        let sim = { x: 0, v: 0, t: 0, mass: 2.0, muK: 0, pulseForce: 20, pulseRemaining: 0.40 };
        const hist = [{ t: 0, v: 0, netForce: 20 }];
        for (let i = 0; i < 6; i++) {
          sim = M.stepAirTrack(sim, 0.04);
          hist.push({ t: sim.t, v: sim.v, netForce: sim.netForce });
        }
        state.x = sim.x;
        state.v = sim.v;
        state.t = sim.t;
        state.pulseForce = sim.pulseForce;
        state.pulseRemaining = sim.pulseRemaining;
        state.history = hist;
      } else if (id === 'glide') {
        state.surface = 'air';
        state.muK = 0;
        state.mass = 2.0;
        state.pulseForceSlider = 20;
        seedHistoryForGlide(2.0, 20, 0);
      } else if (id === 'carpet') {
        state.surface = 'carpet';
        state.muK = M.SURFACES.carpet.muK;
        state.mass = 2.0;
        state.pulseForceSlider = 20;
        // Brief push on smooth/carpet then 0.7s rough slowdown
        let sim = { x: 0, v: 0, t: 0, mass: 2.0, muK: 0, pulseForce: 20, pulseRemaining: 0.40 };
        const hist = [{ t: 0, v: 0, netForce: 20 }];
        for (let i = 0; i < 10; i++) {
          sim = M.stepAirTrack(sim, 0.04);
          hist.push({ t: sim.t, v: sim.v, netForce: sim.netForce });
        }
        sim.muK = state.muK;
        for (let i = 0; i < 8; i++) {
          sim = M.stepAirTrack(sim, 0.04);
          hist.push({ t: sim.t, v: sim.v, netForce: sim.netForce });
        }
        state.x = sim.x;
        state.v = sim.v;
        state.t = sim.t;
        state.pulseForce = 0;
        state.pulseRemaining = 0;
        state.history = hist;
      } else if (id === 'double_mass') {
        state.surface = 'air';
        state.muK = 0;
        state.mass = 4.0;
        state.pulseForceSlider = 20;
        seedHistoryForGlide(4.0, 20, 0);
      }
    } else {
      if (id === 'cruise') {
        state.v0 = 10;
        state.brakeDecel = 5.0;
        state.busMass = 60;
        state.beltOn = false;
        state.busTime = 0.65;
      } else if (id === 'no_belt') {
        state.v0 = 10;
        state.brakeDecel = 5.0;
        state.busMass = 60;
        state.beltOn = false;
        state.busTime = 1.65;
      } else if (id === 'belt_on') {
        state.v0 = 10;
        state.brakeDecel = 5.0;
        state.busMass = 60;
        state.beltOn = true;
        state.busTime = 1.65;
      } else if (id === 'heavy_pass') {
        state.v0 = 10;
        state.brakeDecel = 5.0;
        state.busMass = 90;
        state.beltOn = true;
        state.busTime = 1.65;
      }
    }
    syncOutputs();
    renderAll();
  }

  function triggerPulse(dir) {
    state.activeCheckpoint = null;
    state.pulseForce = dir * state.pulseForceSlider;
    state.pulseRemaining = 0.36;
    state.playing = true;
    setPlayLabel(true);
    if (!state.history.length) {
      state.history.push({ t: state.t, v: state.v, netForce: 0 });
    }
    renderAll();
  }

  function renderLegend() {
    const items = state.mode === 'air'
      ? [
          ['--vec-weight', S.pick('Weight W', '重力 W'), false],
          ['--vec-normal', S.pick('Normal R', '法向力 R'), false],
          ['--vec-applied', S.pick('Push F', '推力 F'), false],
          ['--vec-friction', S.pick('Friction f', '摩擦力 f'), false],
          ['--vec-vel', S.pick('Velocity v', '速度 v'), false],
        ]
      : [
          ['--vec-weight', S.pick('Weight W', '重力 W'), false],
          ['--vec-normal', S.pick('Normal R', '法向力 R'), false],
          ['--vec-applied', S.pick('Seatbelt F_belt', '安全帶拉力'), false],
          ['--vec-vel', S.pick('Velocity v', '速度 v'), false],
          ['--accent', S.pick('Inertia ghost (v₀)', '慣性虛影軌跡'), true],
        ];
    els.legendRow.innerHTML = items.map(([c, l, d]) =>
      `<span class="legend-item"><span class="legend-swatch ${d ? 'dashed' : ''}" style="color:var(${c})${d ? '' : `;background:var(${c})`}"></span>${S.esc(l)}</span>`
    ).join('');
  }

  function renderAirMode() {
    els.sceneTitle.textContent = S.pick('Air-Track Glider & Live Free-Body Diagram', '氣墊導軌滑車與即時隔離體圖');
    const ev = M.evaluateAirTrack({
      mass: state.mass,
      muK: state.muK,
      v: state.v,
      pulseForce: state.pulseRemaining > 0 ? state.pulseForce : 0,
    });

    if (ev.regime === 'glide') {
      els.statusBanner.className = 'status-banner ok';
      els.statusBanner.textContent = S.pick(
        `Zero horizontal net force (F_net = 0)! No force acts horizontally, yet the glider maintains steady velocity v = ${S.signed(state.v, 2)} m s⁻¹ by inertia.`,
        `水平淨力為零（F_net = 0）！雖然沒有任何水平力推動，滑車仍憑慣性保持勻速 v = ${S.signed(state.v, 2)} m s⁻¹ 前進。`
      );
    } else if (ev.regime === 'push') {
      els.statusBanner.className = 'status-banner warn';
      els.statusBanner.textContent = S.pick(
        `Brief push active: F_net = ${S.signed(ev.netForce, 1)} N accelerates the ${state.mass.toFixed(1)} kg mass at a = ${S.signed(ev.acc, 2)} m s⁻².`,
        `正在短暫推動：淨力 F_net = ${S.signed(ev.netForce, 1)} N 使 ${state.mass.toFixed(1)} kg 滑車產生加速度 a = ${S.signed(ev.acc, 2)} m s⁻²。`
      );
    } else if (ev.regime === 'slowing') {
      els.statusBanner.className = 'status-banner bad';
      els.statusBanner.textContent = S.pick(
        `Friction present (μ_k = ${state.muK.toFixed(2)}): f = ${S.signed(ev.friction, 1)} N opposes motion, decelerating the glider to rest.`,
        `存在阻力（μ_k = ${state.muK.toFixed(2)}）：摩擦力 f = ${S.signed(ev.friction, 1)} N 阻礙運動，使滑車逐漸減速停止。`
      );
    } else {
      els.statusBanner.className = 'status-banner';
      els.statusBanner.textContent = S.pick(
        `At rest (v = 0, F_net = 0). Inertia keeps the glider stationary until an unbalanced horizontal force acts. Click "Give Brief Push" to test.`,
        `處於靜止（v = 0，F_net = 0）。在未受不平衡外力前，慣性使滑車維持靜止。請點擊「短暫推動」。`
      );
    }

    const trackY = 198;
    const cx = 370;
    const gliderW = 94 + state.mass * 5;
    const gliderH = 44 + state.mass * 2;
    const bx = cx - gliderW / 2;
    const by = trackY - gliderH - (state.surface === 'air' ? 5 : 0);
    const cy = by + gliderH / 2;

    const pxPerN = Math.min(2.6, 56 / Math.max(ev.weight * 0.7, Math.abs(ev.appliedForce) * 0.55, 22));
    const vertLen = Math.min(54, Math.max(34, ev.weight * pxPerN * 0.85));
    const appLen = Math.abs(ev.appliedForce) < 0.1 ? 0 : Math.min(110, Math.max(28, Math.abs(ev.appliedForce) * 2.3));
    const fricLen = Math.abs(ev.friction) < 0.1 ? 0 : Math.min(110, Math.max(26, Math.abs(ev.friction) * 2.5));
    const velLen = Math.abs(state.v) < 0.05 ? 0 : Math.min(115, Math.max(26, Math.abs(state.v) * 16));

    // Scrolling reference ticks showing smooth velocity
    const pxPerM = 75;
    const shiftPx = ((state.x * pxPerM) % 60 + 60) % 60;
    let ticks = '';
    for (let tx = 40 - shiftPx; tx <= 700; tx += 60) {
      if (tx >= 36 && tx <= 704) {
        ticks += `<line x1="${tx.toFixed(1)}" y1="${trackY}" x2="${tx.toFixed(1)}" y2="${trackY + 10}" stroke="var(--rule)" stroke-width="1.5"/>`;
      }
    }
    let jets = '';
    if (state.surface === 'air') {
      for (let jx = 70; jx <= 670; jx += 40) {
        jets += `<line x1="${jx}" y1="${trackY - 4}" x2="${jx}" y2="${trackY}" stroke="var(--accent)" stroke-width="2" opacity="0.65"/>`;
      }
    }

    const appDir = Math.sign(ev.appliedForce);
    const fricDir = Math.sign(ev.friction);
    const vDir = Math.sign(state.v);

    const badgeMarkup = ev.regime === 'glide'
      ? `<g transform="translate(486, 234)">
           <rect x="0" y="0" width="234" height="34" rx="6" fill="var(--ok-bg)" stroke="var(--ok)" stroke-width="1.4"/>
           <text x="117" y="21" text-anchor="middle" fill="var(--ok)" font-size="12" font-weight="700">${S.esc(S.pick('F_horiz = 0 → Constant v!', '水平力 = 0 → 維持勻速！'))}</text>
         </g>`
      : '';

    const surfaceStyle = state.surface === 'carpet'
      ? 'stroke-dasharray="4 3" stroke="var(--vec-friction)"'
      : (state.surface === 'air' ? 'stroke="var(--accent)"' : 'stroke="var(--ink)"');

    // Build clean non-overlapping Applied F & Friction arrows outside left/right glider edges
    let horizArrows = '';
    if (appLen > 0) {
      const startX = appDir > 0 ? bx - 6 - appLen : bx + gliderW + 6 + appLen;
      const tipX = appDir > 0 ? bx - 6 : bx + gliderW + 6;
      horizArrows += S.svgArrow(startX, cy, tipX, cy, {
        color: 'var(--vec-applied)',
        label: `F = ${S.signed(ev.appliedForce, 0)} N`,
        labelDx: appDir > 0 ? -appLen / 2 : appLen / 2,
        labelDy: -14,
        labelAnchor: 'middle',
      });
    }
    if (fricLen > 0) {
      const fy = trackY - 3;
      const startX = fricDir > 0 ? cx + gliderW * 0.25 : cx - gliderW * 0.25;
      horizArrows += S.svgArrow(startX, fy, startX + fricDir * fricLen, fy, {
        color: 'var(--vec-friction)',
        label: `f = ${S.signed(ev.friction, 1)} N`,
        labelDx: fricDir > 0 ? 6 : -6,
        labelDy: 20,
        labelAnchor: fricDir > 0 ? 'start' : 'end',
      });
    }

    els.apparatus.innerHTML = `
      <rect x="0" y="0" width="740" height="280" fill="var(--surface)"/>
      <rect x="28" y="${trackY}" width="684" height="30" rx="3" fill="var(--panel)"/>
      ${jets}
      <line x1="28" y1="${trackY}" x2="712" y2="${trackY}" ${surfaceStyle} stroke-width="2.5"/>
      ${ticks}
      <text x="40" y="256" fill="var(--muted)" font-size="12" class="mono">s = ${state.x.toFixed(2)} m · t = ${state.t.toFixed(2)} s</text>
      ${badgeMarkup}

      ${velLen > 0 ? S.svgArrow(cx, 30, cx + vDir * velLen, 30, {
        color: 'var(--vec-vel)',
        width: 2.8,
        label: `v = ${S.signed(state.v, 2)} m s⁻¹`,
        labelDx: vDir * 8,
        labelDy: 5,
        labelAnchor: vDir > 0 ? 'start' : 'end',
      }) : `<text x="${cx}" y="32" text-anchor="middle" fill="var(--muted)" font-size="13" font-weight="700" class="mono">v = 0.00 m s⁻¹ (${S.pick('at rest', '靜止')})</text>`}

      <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${gliderW.toFixed(1)}" height="${gliderH.toFixed(1)}" rx="6"
        fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2.2"/>
      <text x="${cx}" y="${(cy + 5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700" class="mono">${state.mass.toFixed(1)} kg</text>

      ${S.svgArrow(cx, by, cx, by - vertLen, {
        color: 'var(--vec-normal)',
        label: `R = ${S.fmt(ev.normal, 1)} N`,
        labelDx: -10,
        labelDy: 12,
        labelAnchor: 'end',
      })}

      ${S.svgArrow(cx, trackY, cx, trackY + vertLen, {
        color: 'var(--vec-weight)',
        label: `W = ${S.fmt(ev.weight, 1)} N`,
        labelDx: 10,
        labelDy: -4,
        labelAnchor: 'start',
      })}

      ${horizArrows}
    `;

    els.readoutStrip.innerHTML = [
      [S.pick('Push Force F', '外加推力 F'), `${S.signed(ev.appliedForce, 1)} N`, ev.appliedForce !== 0 ? S.pick('Pulse active', '推動中') : S.pick('No hand push', '已放手')],
      [S.pick('Friction f', '摩擦力 f'), `${S.signed(ev.friction, 1)} N`, `μ_k = ${state.muK.toFixed(2)}`],
      [S.pick('Net Force F_net', '水平淨力 F_net'), `${S.signed(ev.netForce, 1)} N`, ''],
      [S.pick('Acceleration a', '加速度 a'), `${S.signed(ev.acc, 2)} m s⁻²`, `a = F_net / m`],
      [S.pick('Velocity v', '速度 v'), `${S.signed(state.v, 2)} m s⁻¹`, ''],
    ].map(([lbl, val, sub]) => `
      <div class="kpi">
        <div class="kpi-label">${S.esc(lbl)}</div>
        <div class="kpi-val">${S.esc(val)}</div>
        ${sub ? `<div class="kpi-sub">${S.esc(sub)}</div>` : ''}
      </div>
    `).join('');

    renderAirCharts();

    els.workingBody.innerHTML = `
      <div class="step-math">
        <div class="step-line">1. <b>${S.pick('Vertical balance', '垂直方向平衡')}:</b> R = W = m g = ${state.mass.toFixed(1)} × 9.81 = <b>${S.fmt(ev.normal, 1)} N</b></div>
        <div class="step-line">2. <b>${S.pick('Horizontal net force', '水平淨力')}:</b> F<sub>net</sub> = F<sub>push</sub> + f = ${S.signed(ev.appliedForce, 1)} + (${S.signed(ev.friction, 1)}) = <b>${S.signed(ev.netForce, 1)} N</b></div>
        <div class="step-line">3. <b>${S.pick('Inertia & Newton’s 1st Law', '慣性與牛頓第一定律')}:</b> a = F<sub>net</sub> / m = <b>${S.signed(ev.acc, 2)} m s⁻²</b>. ${
          Math.abs(ev.netForce) < 1e-6 && Math.abs(state.v) > 1e-4
            ? S.pick('Zero net force means zero acceleration — velocity stays constant forever!', '淨力為零代表加速度為零——滑車會保持原速度永遠作勻速運動！')
            : S.pick('Any non-zero net force changes the velocity.', '只要水平淨力不為零，速度便會改變。')
        }</div>
      </div>
    `;
  }

  function renderAirCharts() {
    els.forceChartTitle.textContent = S.pick('Horizontal Net Force F_net vs Time', '水平淨力 F_net －時間圖');
    els.velChartTitle.textContent = S.pick('Velocity v vs Time', '速度 v －時間圖');

    const pts = state.history.length ? state.history : [{ t: 0, v: state.v, netForce: 0 }];
    const maxT = Math.max(2.0, pts.at(-1).t);
    const minT = Math.max(0, maxT - 4.5);

    const drawSeries = (svgEl, getY, yBound, yLabel, color, dashZeroText) => {
      const padL = 48, padR = 16, padT = 18, padB = 34;
      const w = 380 - padL - padR;
      const h = 205 - padT - padB;
      const sx = tv => padL + ((tv - minT) / Math.max(1, maxT - minT)) * w;
      const sy = yv => padT + h / 2 - (yv / yBound) * (h / 2);
      const visible = pts.filter(p => p.t >= minT - 0.05);
      const poly = visible.map(p => `${sx(p.t).toFixed(1)},${sy(getY(p)).toFixed(1)}`).join(' ');
      const last = visible.at(-1) || pts.at(-1);

      svgEl.innerHTML = `
        <rect x="0" y="0" width="380" height="205" fill="var(--surface)"/>
        <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
        <line x1="${padL}" y1="${sy(0).toFixed(1)}" x2="${padL + w}" y2="${sy(0).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="4 3"/>
        <line x1="${padL}" y1="${padT + h}" x2="${padL + w}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
        ${poly ? `<polyline points="${poly}" fill="none" stroke="${color}" stroke-width="2.6"/>` : ''}
        <circle cx="${sx(last.t).toFixed(1)}" cy="${sy(getY(last)).toFixed(1)}" r="4.8" fill="var(--action)" stroke="var(--surface)" stroke-width="1.6"/>
        <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">+${yBound}</text>
        <text x="${padL - 6}" y="${sy(0) + 4}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">0</text>
        <text x="${padL - 6}" y="${padT + h}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">−${yBound}</text>
        <text x="${padL + w / 2}" y="196" text-anchor="middle" fill="var(--muted)" font-size="11.5">t (s)</text>
        <text x="15" y="${padT + h / 2}" text-anchor="middle" fill="var(--muted)" font-size="11" transform="rotate(-90 15 ${padT + h / 2})">${yLabel}</text>
        ${dashZeroText ? `<text x="${padL + w - 6}" y="${sy(0) - 8}" text-anchor="end" fill="var(--muted)" font-size="10" font-weight="600">${S.esc(dashZeroText)}</text>` : ''}
      `;
    };

    const maxF = Math.max(25, ...pts.map(p => Math.abs(p.netForce) * 1.15));
    const maxV = Math.max(5, Math.ceil(Math.max(...pts.map(p => Math.abs(p.v))) * 1.2));
    drawSeries(els.forceChart, p => p.netForce, Math.ceil(maxF / 5) * 5, 'F_net (N)', 'var(--vec-applied)', S.pick('Zero when gliding', '滑行時為零'));
    drawSeries(els.velChart, p => p.v, maxV, 'v (m/s)', 'var(--vec-vel)', S.pick('Flat line = constant v', '水平直線 = 勻速'));
  }

  function renderBusMode() {
    els.sceneTitle.textContent = S.pick('Bus Braking: Ground Reference Frame & Passenger FBD', '巴士煞車：地面參考系與乘客隔離體圖');
    const ev = M.evaluateBusBraking({
      v0: state.v0,
      brakeDecel: state.brakeDecel,
      mass: state.busMass,
      beltOn: state.beltOn,
      time: state.busTime,
    });

    if (ev.phase === 'cruise') {
      els.statusBanner.className = 'status-banner';
      els.statusBanner.textContent = S.pick(
        `Cruising uniformly at v₀ = ${state.v0} m s⁻¹ (t < 1.0 s). Both bus and passenger share the same forward velocity with zero horizontal force.`,
        `以初速 v₀ = ${state.v0} m s⁻¹ 勻速行駛中（t < 1.0 s）。巴士與乘客同速前進，水平淨力皆為零。`
      );
    } else if (ev.phase === 'sliding_forward') {
      els.statusBanner.className = 'status-banner warn';
      els.statusBanner.textContent = S.pick(
        `Bus braking (a_bus = −${state.brakeDecel.toFixed(1)} m s⁻²), while unbelted passenger has NO backward force — inertia keeps v_passenger = ${state.v0} m s⁻¹ forward!`,
        `巴士正急速減速（a = −${state.brakeDecel.toFixed(1)} m s⁻²），未扣安全帶的乘客沒有向後拉力——慣性令乘客繼續以原速 ${state.v0} m s⁻¹ 向前衝！`
      );
    } else if (ev.phase === 'impact') {
      els.statusBanner.className = 'status-banner bad';
      els.statusBanner.textContent = S.pick(
        `Unbelted passenger kept moving forward by inertia and struck the front seat/windscreen!`,
        `未扣安全帶的乘客因慣性繼續前衝，撞向前方座椅或擋風玻璃！`
      );
    } else if (ev.phase === 'braking') {
      els.statusBanner.className = 'status-banner ok';
      els.statusBanner.textContent = S.pick(
        `Seatbelt supplies backward braking force F_belt = ${S.fmt(Math.abs(ev.beltForce), 0)} N, keeping the passenger decelerating safely alongside the bus.`,
        `安全帶提供向後拉力 F_belt = ${S.fmt(Math.abs(ev.beltForce), 0)} N，使乘客與巴士保持同步減速。`
      );
    } else {
      els.statusBanner.className = 'status-banner';
      els.statusBanner.textContent = S.pick(
        `Bus has come to a complete stop (v_bus = 0). Drag the time scrubber to replay the braking moment.`,
        `巴士已完全停定（v = 0）。可拖動時間軸重看煞車瞬間。`
      );
    }

    const roadY = 232;
    const busW = 248;
    const busH = 104;
    const busLeft = 96;
    const busTop = roadY - 16 - busH;

    // Ground lamppost parallax markers scrolling past based on xBus
    const postOffset = ((ev.xBus * 30) % 140 + 140) % 140;
    let posts = '';
    for (let px = 420 - postOffset; px >= 20; px -= 140) {
      posts += `
        <line x1="${px.toFixed(1)}" y1="${roadY}" x2="${px.toFixed(1)}" y2="54" stroke="var(--rule)" stroke-width="2.5"/>
        <circle cx="${px.toFixed(1)}" cy="54" r="4" fill="var(--accent)" opacity="0.55"/>
      `;
    }

    const seatX = busLeft + 96;
    const passShiftPx = ev.relDrift * 52; // 1.6 m * 52 = 83.2 px max inside cabin (to front screen)
    const passX = seatX + passShiftPx;
    const ghostDrift = Math.min(138, (ev.xGhost - ev.xBus) * 52);
    const ghostX = seatX + ghostDrift;
    const showInertiaGhost = state.showGhost && (ev.xGhost - ev.xPass) > 0.04 && ev.phase !== 'cruise';

    const passBaseY = busTop + busH - 12;

    const drawPerson = (x, dashed) => {
      const stroke = dashed ? 'var(--accent)' : 'var(--ink)';
      const fill = dashed ? 'none' : 'var(--accent)';
      const dashAttr = dashed ? 'stroke-dasharray="4 3" opacity="0.7"' : '';
      return `
        <g ${dashAttr}>
          <circle cx="${x.toFixed(1)}" cy="${passBaseY - 46}" r="9" fill="${dashed ? 'none' : 'var(--panel)'}" stroke="${stroke}" stroke-width="2"/>
          <line x1="${x.toFixed(1)}" y1="${passBaseY - 37}" x2="${x.toFixed(1)}" y2="${passBaseY - 14}" stroke="${stroke}" stroke-width="2.6"/>
          <line x1="${x.toFixed(1)}" y1="${passBaseY - 14}" x2="${(x + 8).toFixed(1)}" y2="${passBaseY}" stroke="${stroke}" stroke-width="2.4"/>
          <line x1="${x.toFixed(1)}" y1="${passBaseY - 14}" x2="${(x - 6).toFixed(1)}" y2="${passBaseY}" stroke="${stroke}" stroke-width="2.4"/>
          <circle cx="${x.toFixed(1)}" cy="${passBaseY - 26}" r="2.5" fill="${fill}"/>
        </g>
      `;
    };

    // Right FBD Panel
    const fbdX = 606;
    const fbdCy = 152;
    const fbdLenV = 44;
    const beltLen = Math.abs(ev.beltForce) > 5 ? Math.min(68, Math.max(28, Math.abs(ev.beltForce) * 0.12)) : 0;

    els.apparatus.innerHTML = `
      <rect x="0" y="0" width="740" height="280" fill="var(--surface)"/>

      <!-- Left: Ground Frame Scene -->
      <rect x="14" y="14" width="452" height="252" rx="6" fill="var(--panel)" stroke="var(--rule)" stroke-width="1"/>
      <rect x="14" y="${roadY}" width="452" height="34" rx="4" fill="var(--panel-alt)"/>
      ${posts}
      <line x1="14" y1="${roadY}" x2="466" y2="${roadY}" stroke="var(--ink)" stroke-width="2"/>
      <text x="24" y="34" fill="var(--muted)" font-size="11.5" font-weight="700">${S.esc(S.pick('Ground Frame View', '地面參考系視角'))} · t = ${state.busTime.toFixed(2)} s</text>

      <!-- Bus Cabin -->
      <rect x="${busLeft}" y="${busTop}" width="${busW}" height="${busH}" rx="10" fill="var(--surface)" stroke="var(--ink)" stroke-width="2.2"/>
      <!-- Front windscreen highlight -->
      <path d="M${busLeft + busW - 42} ${busTop + 12} L${busLeft + busW - 8} ${busTop + 46} L${busLeft + busW - 8} ${busTop + 56} L${busLeft + busW - 42} ${busTop + 56} Z" fill="var(--panel-alt)" stroke="var(--rule)" stroke-width="1.4"/>
      <line x1="${seatX - 18}" y1="${passBaseY}" x2="${seatX - 18}" y2="${passBaseY - 40}" stroke="var(--muted)" stroke-width="4" stroke-linecap="round"/>
      <line x1="${seatX - 18}" y1="${passBaseY - 12}" x2="${seatX + 10}" y2="${passBaseY - 12}" stroke="var(--muted)" stroke-width="4" stroke-linecap="round"/>
      <circle cx="${busLeft + 54}" cy="${roadY - 12}" r="12" fill="var(--ink)"/>
      <circle cx="${busLeft + busW - 54}" cy="${roadY - 12}" r="12" fill="var(--ink)"/>

      <!-- Ghost unrestrained inertia silhouette -->
      ${showInertiaGhost ? `${drawPerson(ghostX, true)}${(ghostX - passX) > 22 ? `<text x="${ghostX.toFixed(1)}" y="${passBaseY - 59}" text-anchor="middle" fill="var(--accent)" font-size="10.5" font-weight="700" class="mono">v₀</text>` : ''}` : ''}
      <!-- Real passenger -->
      ${drawPerson(passX, false)}
      <!-- Seatbelt strap -->
      ${state.beltOn ? `<line x1="${seatX - 14}" y1="${passBaseY - 38}" x2="${passX + 6}" y2="${passBaseY - 14}" stroke="var(--vec-applied)" stroke-width="3.2"/>` : ''}

      <!-- Motion arrow above bus -->
      ${ev.vBus > 0.05 ? S.svgArrow(busLeft + 40, busTop - 22, busLeft + 40 + Math.min(120, ev.vBus * 8), busTop - 22, {
        color: 'var(--vec-vel)',
        label: `v_bus = ${ev.vBus.toFixed(1)} m/s`,
        labelDx: 8,
        labelDy: 4,
        labelAnchor: 'start',
        fontSize: 11.5,
      }) : `<text x="${busLeft + 120}" y="${busTop - 16}" text-anchor="middle" fill="var(--muted)" font-size="11.5" font-weight="700" class="mono">v_bus = 0.0 m/s</text>`}

      <!-- Right: Passenger FBD Inset -->
      <rect x="480" y="14" width="246" height="252" rx="6" fill="var(--panel)" fill-opacity="0.65" stroke="var(--accent)" stroke-width="1.4" stroke-dasharray="5 3"/>
      <text x="603" y="34" text-anchor="middle" fill="var(--accent)" font-size="12" font-weight="700">${S.esc(S.pick(`Passenger FBD (${state.busMass} kg)`, `乘客隔離體圖 (${state.busMass} kg)`))}</text>

      <rect x="${fbdX - 30}" y="${fbdCy - 20}" width="60" height="40" rx="6" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
      <text x="${fbdX}" y="${fbdCy + 5}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700" class="mono">${state.busMass} kg</text>

      ${S.svgArrow(fbdX, fbdCy - 20, fbdX, fbdCy - 20 - fbdLenV, {
        color: 'var(--vec-normal)',
        label: `R = ${S.fmt(ev.normal, 0)} N`,
        labelDx: 0,
        labelDy: -10,
        labelAnchor: 'middle',
        fontSize: 11.5,
      })}

      ${S.svgArrow(fbdX, fbdCy + 20, fbdX, fbdCy + 20 + fbdLenV, {
        color: 'var(--vec-weight)',
        label: `W = ${S.fmt(ev.weight, 0)} N`,
        labelDx: 0,
        labelDy: 18,
        labelAnchor: 'middle',
        fontSize: 11.5,
      })}

      ${beltLen > 0 ? S.svgArrow(fbdX - 30, fbdCy, fbdX - 30 - beltLen, fbdCy, {
        color: 'var(--vec-applied)',
        label: `F_belt = ${S.fmt(Math.abs(ev.beltForce), 0)} N`,
        labelDx: -6,
        labelDy: -14,
        labelAnchor: 'start',
        fontSize: 11,
      }) : (!state.beltOn && ev.phase === 'sliding_forward'
          ? `<text x="603" y="254" text-anchor="middle" fill="var(--warn)" font-size="11" font-weight="700">${S.esc(S.pick('No forward force! F_horiz = 0', '無水平推力！F_horiz = 0'))}</text>`
          : '')}
    `;

    els.readoutStrip.innerHTML = [
      [S.pick('Bus Speed v_bus', '巴士速度'), `${ev.vBus.toFixed(2)} m s⁻¹`, `a_bus = ${S.signed(ev.aBus, 1)} m s⁻²`],
      [S.pick('Passenger v_pass', '乘客速度'), `${ev.vPass.toFixed(2)} m s⁻¹`, `a_pass = ${S.signed(ev.aPass, 1)} m s⁻²`],
      [S.pick('Seatbelt Force F_belt', '安全帶拉力'), `${S.signed(ev.beltForce, 0)} N`, state.beltOn ? S.pick('Acts backward', '向後減速力') : S.pick('Unrestrained', '未佩帶')],
      [S.pick('Forward Drift', '車內前移距離'), `${ev.relDrift.toFixed(2)} m`, ev.hitFront ? S.pick('Hit front!', '撞及前方') : S.pick('Inside cabin', '安全區內')],
    ].map(([lbl, val, sub]) => `
      <div class="kpi">
        <div class="kpi-label">${S.esc(lbl)}</div>
        <div class="kpi-val">${S.esc(val)}</div>
        ${sub ? `<div class="kpi-sub">${S.esc(sub)}</div>` : ''}
      </div>
    `).join('');

    renderBusCharts(ev);

    els.workingBody.innerHTML = `
      <div class="step-math">
        <div class="step-line">1. <b>${S.pick('Before braking (t < 1.0 s)', '煞車前 (t < 1.0 s)')}:</b> v<sub>bus</sub> = v<sub>pass</sub> = <b>${state.v0} m s⁻¹</b>, F<sub>net</sub> = 0.</div>
        <div class="step-line">2. <b>${S.pick('Ground frame insight', '地面參考系分析')}:</b> ${state.beltOn
          ? S.pick(`Seatbelt exerts backward F_belt = m a = ${state.busMass} × (−${state.brakeDecel.toFixed(1)}) = <b>−${(state.busMass * state.brakeDecel).toFixed(0)} N</b> during braking.`, `煞車期間安全帶提供向後拉力 F_belt = m a = ${state.busMass} × (−${state.brakeDecel.toFixed(1)}) = <b>−${(state.busMass * state.brakeDecel).toFixed(0)} N</b>。`)
          : S.pick(`With seatbelt OFF, zero horizontal force acts on the passenger before impact, so inertia preserves constant velocity <b>+${state.v0} m s⁻¹</b>.`, `未扣安全帶時，碰撞前沒有水平力作用在乘客身上，因此乘客憑慣性繼續以 <b>+${state.v0} m s⁻¹</b> 前衝。`)
        }</div>
        <div class="step-line">3. <b>${S.pick('Mass & Inertia', '質量與慣性')}:</b> ${S.pick('Greater passenger mass requires proportionally larger F_belt to achieve the same braking deceleration.', '乘客質量愈大，所需向後煞車拉力亦按比例增大，以克服更大的慣性。')}</div>
      </div>
    `;
  }

  function renderBusCharts(curEv) {
    els.forceChartTitle.textContent = S.pick('Seatbelt Force F_belt vs Time', '安全帶拉力 F_belt －時間圖');
    els.velChartTitle.textContent = S.pick('Bus & Passenger Velocity vs Time', '巴士與乘客速度－時間圖');

    const samples = [];
    for (let tt = 0; tt <= 4.501; tt += 0.05) {
      samples.push({ t: tt, ...M.evaluateBusBraking({ v0: state.v0, brakeDecel: state.brakeDecel, mass: state.busMass, beltOn: state.beltOn, time: tt }) });
    }

    const padL = 48, padR = 16, padT = 18, padB = 34;
    const w = 380 - padL - padR;
    const h = 205 - padT - padB;
    const sx = tt => padL + (tt / 4.5) * w;

    // Chart 1: Belt force (0 down to -maxForce)
    const maxF = Math.max(400, Math.ceil((state.busMass * state.brakeDecel) / 100) * 100 + 100);
    const syF = fv => padT + 14 + ((-fv) / maxF) * (h - 20);
    const fPts = samples.map(p => `${sx(p.t).toFixed(1)},${syF(p.beltForce).toFixed(1)}`).join(' ');
    els.forceChart.innerHTML = `
      <rect x="0" y="0" width="380" height="205" fill="var(--surface)"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${syF(0).toFixed(1)}" x2="${padL + w}" y2="${syF(0).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="4 3"/>
      <line x1="${padL}" y1="${padT + h}" x2="${padL + w}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <polyline points="${fPts}" fill="none" stroke="var(--vec-applied)" stroke-width="2.6"/>
      <circle cx="${sx(state.busTime).toFixed(1)}" cy="${syF(curEv.beltForce).toFixed(1)}" r="4.8" fill="var(--action)" stroke="var(--surface)" stroke-width="1.6"/>
      <text x="${padL - 6}" y="${syF(0) + 4}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">0</text>
      <text x="${padL - 6}" y="${padT + h}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">−${maxF}</text>
      <text x="${padL + w / 2}" y="196" text-anchor="middle" fill="var(--muted)" font-size="11.5">t (s)</text>
      <text x="15" y="${padT + h / 2}" text-anchor="middle" fill="var(--muted)" font-size="11" transform="rotate(-90 15 ${padT + h / 2})">F_belt (N)</text>
    `;

    // Chart 2: v_bus (muted/blue) & v_pass (accent/red-orange)
    const maxV = Math.max(12, state.v0 + 2);
    const syV = vv => padT + h - (vv / maxV) * h;
    const busPts = samples.map(p => `${sx(p.t).toFixed(1)},${syV(p.vBus).toFixed(1)}`).join(' ');
    const passPts = samples.map(p => `${sx(p.t).toFixed(1)},${syV(p.vPass).toFixed(1)}`).join(' ');
    els.velChart.innerHTML = `
      <rect x="0" y="0" width="380" height="205" fill="var(--surface)"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT + h}" x2="${padL + w}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <polyline points="${busPts}" fill="none" stroke="var(--vec-vel)" stroke-width="2.6"/>
      <polyline points="${passPts}" fill="none" stroke="var(--vec-acc)" stroke-width="2.4" stroke-dasharray="${state.beltOn ? 'none' : '5 3'}"/>
      <circle cx="${sx(state.busTime).toFixed(1)}" cy="${syV(curEv.vPass).toFixed(1)}" r="4.8" fill="var(--action)" stroke="var(--surface)" stroke-width="1.6"/>
      <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">${maxV}</text>
      <text x="${padL - 6}" y="${padT + h}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">0</text>
      <text x="${padL + w / 2}" y="196" text-anchor="middle" fill="var(--muted)" font-size="11.5">t (s)</text>
      <text x="15" y="${padT + h / 2}" text-anchor="middle" fill="var(--muted)" font-size="11" transform="rotate(-90 15 ${padT + h / 2})">v (m/s)</text>
      <text x="${padL + w - 4}" y="${padT + 14}" text-anchor="end" fill="var(--vec-acc)" font-size="10.5" font-weight="700">${S.esc(S.pick('— v_pass  — v_bus', '虛線: 乘客  實線: 巴士'))}</text>
    `;
  }

  function renderAll() {
    renderCheckpoints();
    renderLegend();
    if (state.mode === 'air') renderAirMode();
    else renderBusMode();
    setPlayLabel(state.playing);
  }

  // Event Wiring
  els.modeAir.addEventListener('click', () => setMode('air'));
  els.modeBus.addEventListener('click', () => setMode('bus'));

  els.surfacePresets.addEventListener('click', e => {
    const btn = e.target.closest('button[data-surface]');
    if (!btn) return;
    state.activeCheckpoint = null;
    state.surface = btn.dataset.surface;
    state.muK = M.SURFACES[state.surface].muK;
    syncOutputs();
    renderAll();
  });

  els.mass.addEventListener('input', () => {
    state.activeCheckpoint = null;
    state.mass = Number(els.mass.value);
    syncOutputs();
    renderAll();
  });

  els.pulseForce.addEventListener('input', () => {
    state.activeCheckpoint = null;
    state.pulseForceSlider = Number(els.pulseForce.value);
    syncOutputs();
    renderAll();
  });

  els.givePush.addEventListener('click', () => triggerPulse(+1));
  els.brakePulse.addEventListener('click', () => triggerPulse(-1));

  els.beltToggle.addEventListener('click', () => {
    state.activeCheckpoint = null;
    state.beltOn = !state.beltOn;
    syncOutputs();
    renderAll();
  });

  els.showGhost.addEventListener('change', () => {
    state.showGhost = els.showGhost.checked;
    renderAll();
  });

  els.v0.addEventListener('input', () => {
    state.activeCheckpoint = null;
    state.v0 = Number(els.v0.value);
    syncOutputs();
    renderAll();
  });

  els.brakeDecel.addEventListener('input', () => {
    state.activeCheckpoint = null;
    state.brakeDecel = Number(els.brakeDecel.value);
    syncOutputs();
    renderAll();
  });

  els.busMass.addEventListener('input', () => {
    state.activeCheckpoint = null;
    state.busMass = Number(els.busMass.value);
    syncOutputs();
    renderAll();
  });

  els.busTime.addEventListener('input', () => {
    state.activeCheckpoint = null;
    state.busTime = Number(els.busTime.value);
    syncOutputs();
    renderAll();
  });

  els.checkpointBar.addEventListener('click', e => {
    const btn = e.target.closest('button[data-cp]');
    if (btn) applyCheckpoint(btn.dataset.cp);
  });

  els.play.addEventListener('click', () => {
    if (state.mode === 'bus' && state.busTime >= 4.48) state.busTime = 0;
    state.playing = !state.playing;
    setPlayLabel(state.playing);
  });

  els.reset.addEventListener('click', () => {
    if (state.mode === 'air') applyCheckpoint('glide');
    else applyCheckpoint('no_belt');
  });

  let lastTs = null;
  function tick(ts) {
    if (lastTs === null) lastTs = ts;
    const dt = Math.min(0.05, Math.max(0.001, (ts - lastTs) / 1000));
    lastTs = ts;

    if (state.playing) {
      if (state.mode === 'air') {
        const res = M.stepAirTrack({
          x: state.x,
          v: state.v,
          t: state.t,
          mass: state.mass,
          muK: state.muK,
          pulseForce: state.pulseForce,
          pulseRemaining: state.pulseRemaining,
        }, dt);
        state.x = res.x;
        state.v = res.v;
        state.t = res.t;
        state.pulseForce = res.pulseForce;
        state.pulseRemaining = res.pulseRemaining;
        const last = state.history.at(-1);
        if (!last || state.t - last.t >= 0.04) {
          state.history.push({ t: state.t, v: state.v, netForce: res.netForce });
          if (state.history.length > 240) state.history.shift();
        }
      } else {
        state.busTime = Math.min(4.5, state.busTime + dt);
        syncOutputs();
        if (state.busTime >= 4.5) {
          state.playing = false;
          setPlayLabel(false);
        }
      }
      renderAll();
    }
    requestAnimationFrame(tick);
  }

  S.createQuizController(els.quizBody, QUIZ);
  S.bindLanguageAndTheme(renderAll);
  seedInitialGlide();
  syncOutputs();
  renderAll();
  requestAnimationFrame(tick);
})();
