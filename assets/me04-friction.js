(() => {
  'use strict';

  const M = window.ME04FrictionModel;
  const S = window.ME04Shared;
  const byId = id => document.getElementById(id);

  const state = {
    mode: 'block',
    surface: 'wood',
    muS: 0.35,
    muK: 0.25,
    mass: 4.0,
    appliedForce: 10.0,
    boxMass: 2.0,
    trayAcc: 2.5,
    showMicro: true,
    showNet: true,
    playing: false,
    t: 0,
    x: 0,
    v: 0,
    trayX: 0,
    trayV: 0,
    boxX: 0,
    boxV: 0,
    velHistory: [],
    activeCheckpoint: 'static',
  };

  const els = {
    modeBlock: byId('modeBlock'),
    modeTray: byId('modeTray'),
    surfacePresets: byId('surfacePresets'),
    muS: byId('muS'),
    muSOut: byId('muSOut'),
    muK: byId('muK'),
    muKOut: byId('muKOut'),
    mass: byId('mass'),
    massOut: byId('massOut'),
    appliedForce: byId('appliedForce'),
    appliedOut: byId('appliedOut'),
    releasePull: byId('releasePull'),
    boxMass: byId('boxMass'),
    boxMassOut: byId('boxMassOut'),
    trayAcc: byId('trayAcc'),
    trayAccOut: byId('trayAccOut'),
    blockControls: byId('blockControls'),
    trayControls: byId('trayControls'),
    showMicro: byId('showMicro'),
    showNet: byId('showNet'),
    play: byId('play'),
    reset: byId('reset'),
    checkpointBar: byId('checkpointBar'),
    statusBanner: byId('statusBanner'),
    sceneTitle: byId('sceneTitle'),
    fbdLegend: byId('fbdLegend'),
    apparatus: byId('apparatus'),
    readoutStrip: byId('readoutStrip'),
    curveTitle: byId('curveTitle'),
    curveChart: byId('curveChart'),
    velTitle: byId('velTitle'),
    velChart: byId('velChart'),
    workingBody: byId('workingBody'),
    quizBody: byId('quizBody'),
  };

  const QUIZ = [
    {
      en: 'A 4 kg block (f_s,max = 19.6 N) rests on a rough floor. You push it with 12 N and it stays still. What is the friction?',
      zh: '一個 4 kg 木塊（最大靜摩擦力 f_s,max = 19.6 N）靜置於粗糙地面。施力 12 N 後仍保持靜止，摩擦力是多少？',
      correct: 1,
      options: [
        { en: '19.6 N', zh: '19.6 N', hintEn: '19.6 N is the maximum possible static friction, not its value when F = 12 N.', hintZh: '19.6 N 是最大靜摩擦力，並不是施力 12 N 時的實際靜摩擦力。' },
        { en: '12 N (opposite to push)', zh: '12 N（與推力相反）' },
        { en: '0 N', zh: '0 N', hintEn: 'If friction were 0 N, a 12 N push would accelerate the block.', hintZh: '若摩擦力為 0 N，木塊便會在 12 N 推力下加速移動。' },
      ],
      explainEn: 'Static friction self-adjusts to match the applied force (f_s = 12 N) until F exceeds f_s,max.',
      explainZh: '靜摩擦力會自動調節至與外加推力相等（f_s = 12 N），直至外力超過 f_s,max 為止。',
    },
    {
      en: 'Once the block starts sliding at steady acceleration, what happens to the friction magnitude as you increase F further?',
      zh: '木塊開始滑動後，若繼續增大外加推力 F，動摩擦力的大小會有何變化？',
      correct: 2,
      options: [
        { en: 'It keeps increasing linearly with F.', zh: '隨 F 線性增大。', hintEn: 'Only static friction increases with F; kinetic friction stays nearly constant.', hintZh: '只有靜摩擦力會隨 F 增大，滑動後的動摩擦力近似不變。' },
        { en: 'It drops immediately to zero.', zh: '立即跌至零。', hintEn: 'Kinetic friction f_k = μ_k R still opposes relative sliding.', hintZh: '動摩擦力 f_k = μ_k R 仍會阻礙相對滑動。' },
        { en: 'It remains constant at f_k = μ_k R.', zh: '保持不變，維持在 f_k = μ_k R。' },
      ],
      explainEn: 'In the kinetic regime, f_k = μ_k R depends on surface roughness and normal reaction, not on F.',
      explainZh: '在動摩擦階段，f_k = μ_k R 只取決於接觸面性質與正反作用力 R，與外力 F 無關。',
    },
    {
      en: 'A small box rides on a tray accelerating to the right without slipping. Which way does friction on the box point?',
      zh: '小木塊放在向右加速的托盤上且沒有相對滑動，作用於木塊的摩擦力指向哪方？',
      correct: 0,
      options: [
        { en: 'To the right (providing F_net = ma).', zh: '向右（提供淨力 F_net = ma）。' },
        { en: 'To the left (opposing motion).', zh: '向左（阻礙運動）。', hintEn: 'Friction opposes RELATIVE motion/tendency! Without friction the box would lag left behind the tray, so static friction pulls it right.', hintZh: '摩擦力阻礙的是「相對滑動趨勢」：沒有摩擦力時木塊會相對向左落後，故靜摩擦力向右拉動木塊。' },
        { en: 'Zero friction because there is no slipping.', zh: '沒有滑動所以摩擦力為零。', hintEn: 'Only a horizontal net force can accelerate the box rightward with the tray.', hintZh: '木塊向右加速必須有向右的淨力，這正是由靜摩擦力提供。' },
      ],
      explainEn: 'Static friction acts to the right to prevent the box from lagging behind the accelerating tray.',
      explainZh: '靜摩擦力向右作用，防止木塊相對加速中的托盤向左滑落，並提供向右的加速度。',
    },
  ];

  function setPlayLabel(playing) {
    els.play.textContent = playing
      ? S.pick('Pause', '暫停')
      : S.pick('Play', '播放');
    window.labControlIcons?.render(els.play);
  }

  function resetKinematics() {
    state.t = 0;
    state.x = 0;
    state.v = 0;
    state.trayX = 0;
    state.trayV = 0;
    state.boxX = 0;
    state.boxV = 0;
    state.velHistory = [{ t: 0, v: 0, v2: 0 }];
  }

  function recordHistory() {
    const v1 = state.mode === 'block' ? state.v : state.boxV;
    const v2 = state.mode === 'block' ? 0 : state.trayV;
    const last = state.velHistory.at(-1);
    if (!last || state.t - last.t >= 0.04) {
      state.velHistory.push({ t: state.t, v: v1, v2 });
      if (state.velHistory.length > 260) {
        state.velHistory.shift();
      }
    }
  }

  function syncSurfaceButtons() {
    els.surfacePresets.querySelectorAll('button').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.surface === state.surface));
    });
  }

  function syncOutputs() {
    els.muS.value = state.muS;
    els.muK.value = state.muK;
    els.muK.max = state.muS.toFixed(2);
    els.muSOut.textContent = state.muS.toFixed(2);
    els.muKOut.textContent = state.muK.toFixed(2);
    els.mass.value = state.mass;
    els.massOut.textContent = `${state.mass.toFixed(1)} kg`;
    els.appliedForce.value = state.appliedForce;
    els.appliedOut.textContent = `${S.signed(state.appliedForce, 1)} N`;
    els.boxMass.value = state.boxMass;
    els.boxMassOut.textContent = `${state.boxMass.toFixed(1)} kg`;
    els.trayAcc.value = state.trayAcc;
    els.trayAccOut.textContent = `${S.signed(state.trayAcc, 1)} m s⁻²`;
    syncSurfaceButtons();
  }

  function applyCheckpoint(id) {
    state.activeCheckpoint = id;
    if (state.mode === 'block') {
      const ev0 = M.evaluateBlock({
        mass: state.mass,
        muS: state.muS,
        muK: state.muK,
        appliedForce: 0,
        velocity: 0,
      });
      if (id === 'rest') {
        state.playing = false;
        state.appliedForce = 0;
        resetKinematics();
      } else if (id === 'static') {
        state.playing = false;
        state.appliedForce = Math.round(Math.min(60, Math.max(2, ev0.fsMax * 0.55)) * 2) / 2;
        resetKinematics();
      } else if (id === 'threshold') {
        state.playing = false;
        state.appliedForce = Math.round(Math.min(60, ev0.fsMax * 0.98) * 2) / 2;
        resetKinematics();
      } else if (id === 'sliding') {
        state.appliedForce = Math.round(Math.min(60, ev0.fsMax * 1.35 + 2) * 2) / 2;
        resetKinematics();
        state.v = 0.8;
        state.velHistory = [{ t: 0, v: 0.8, v2: 0 }];
        state.playing = true;
      } else if (id === 'braking') {
        state.appliedForce = 0;
        resetKinematics();
        state.v = 4.2;
        state.velHistory = [{ t: 0, v: 4.2, v2: 0 }];
        state.playing = true;
      }
    } else {
      const info = M.evaluateTray({
        boxMass: state.boxMass,
        muS: state.muS,
        muK: state.muK,
        trayAcc: 0,
      });
      resetKinematics();
      if (id === 'together') {
        state.trayAcc = Math.min(8, Math.max(0.6, Math.round(info.aMax * 0.65 * 5) / 5));
        state.playing = true;
      } else if (id === 'tray_threshold') {
        state.trayAcc = Math.min(8, Math.round(info.aMax * 0.98 * 5) / 5);
        state.playing = true;
      } else if (id === 'slipping') {
        state.trayAcc = Math.min(8, Math.max(info.aMax + 2.2, 5.4));
        state.trayAcc = Math.round(state.trayAcc * 5) / 5;
        state.playing = true;
      }
    }
    setPlayLabel(state.playing);
    syncOutputs();
    renderAll();
  }

  function renderCheckpoints() {
    const label = S.pick('Stages:', '教學階段：');
    const items = state.mode === 'block'
      ? [
          ['rest', S.pick('At rest', '靜止')],
          ['static', S.pick('Static (F < f_s,max)', '靜摩擦')],
          ['threshold', S.pick('Just slipping (f_s,max)', '臨界最大靜摩擦')],
          ['sliding', S.pick('Sliding (f_k)', '滑動（動摩擦）')],
          ['braking', S.pick('Braking (F = 0)', '撤力煞停')],
        ]
      : [
          ['together', S.pick('Move together', '一起加速')],
          ['tray_threshold', S.pick('Threshold (μ_s g)', '臨界不打滑')],
          ['slipping', S.pick('Slipping on tray', '相對滑動')],
        ];
    els.checkpointBar.innerHTML = `<span class="checkpoints-label">${label}</span>` +
      items.map(([id, text]) =>
        `<button type="button" data-cp="${id}" aria-pressed="${state.activeCheckpoint === id}">${S.esc(text)}</button>`
      ).join('');
  }

  function renderLegend() {
    const items = state.mode === 'block'
      ? [
          ['--vec-weight', S.pick('Weight W', '重力 W'), false],
          ['--vec-normal', S.pick('Normal reaction R', '法向反作用力 R'), false],
          ['--vec-applied', S.pick('Applied force F', '外力 F'), false],
          ['--vec-friction', S.pick('Friction f', '摩擦力 f'), false],
          ...(state.showNet ? [['--vec-net', S.pick('Net force F_net', '淨力 F_net'), true]] : []),
        ]
      : [
          ['--vec-weight', S.pick('Weight W', '重力 W'), false],
          ['--vec-normal', S.pick('Normal reaction R', '法向反作用力 R'), false],
          ['--vec-friction', S.pick('Friction f (drives box)', '摩擦力 f（推動木塊）'), false],
          ['--vec-acc', S.pick('Acceleration a', '加速度 a'), true],
        ];
    els.fbdLegend.innerHTML = items.map(([cssVar, label, dashed]) =>
      `<span class="legend-item"><span class="legend-swatch ${dashed ? 'dashed' : ''}" style="color:var(${cssVar})${dashed ? '' : `;background:var(${cssVar})`}"></span>${S.esc(label)}</span>`
    ).join('');
  }

  function drawAsperityInset(x, y, moving, frictionMag) {
    const shift = moving ? (Math.sin(state.x * 26) * 6) : Math.max(-4, Math.min(4, state.appliedForce * 0.08));
    const statusText = moving
      ? S.pick('Skimming peaks → lower f_k', '峰頂擦過 → 動摩擦較小')
      : (Math.abs(frictionMag) > 0.1
          ? S.pick('Teeth interlocked → static f_s', '凹凸咬合 → 靜摩擦阻力')
          : S.pick('Microscopic contact teeth', '微觀粗糙接觸面'));
    return `
      <g transform="translate(${x} ${y})">
        <rect x="0" y="0" width="232" height="72" rx="6" fill="var(--panel)" stroke="var(--rule)" stroke-width="1.3"/>
        <text x="116" y="16" text-anchor="middle" fill="var(--accent)" font-size="11" font-weight="700">${S.esc(statusText)}</text>
        <g clip-path="url(#microClip)">
          <defs><clipPath id="microClip"><rect x="8" y="22" width="216" height="44" rx="3"/></clipPath></defs>
          <rect x="8" y="22" width="216" height="44" fill="var(--surface)"/>
          <path d="M8 22 H224 V42 L214 34 L200 44 L186 35 L172 44 L158 34 L144 45 L130 35 L116 44 L102 34 L88 45 L74 35 L60 44 L46 34 L32 45 L18 35 L8 42 Z"
            transform="translate(${shift.toFixed(1)} ${moving ? -3 : 0})"
            fill="var(--vec-applied)" fill-opacity="0.25" stroke="var(--vec-applied)" stroke-width="1.4"/>
          <path d="M8 66 H224 V46 L214 53 L200 44 L186 53 L172 44 L158 53 L144 43 L130 53 L116 43 L102 54 L88 44 L74 53 L60 44 L46 53 L32 44 L18 52 L8 46 Z"
            fill="var(--muted)" fill-opacity="0.28" stroke="var(--muted)" stroke-width="1.4"/>
        </g>
      </g>
    `;
  }

  function renderBlockMode() {
    const ev = M.evaluateBlock({
      mass: state.mass,
      muS: state.muS,
      muK: state.muK,
      appliedForce: state.appliedForce,
      velocity: state.v,
    });
    const moving = Math.abs(state.v) >= 1e-4;

    els.sceneTitle.innerHTML = `${S.pick('Block on Horizontal Surface', '水平面上的木塊與隔離體圖')}`;

    const bannerMap = {
      rest: ['ok', S.pick('At rest with zero applied force — no tendency to move, so friction f = 0 N.', '木塊靜止且沒有外加推力，沒有相對滑動趨勢，故摩擦力 f = 0 N。')],
      static: ['ok', S.pick(`Static equilibrium: friction self-adjusts to ${S.fmt(Math.abs(ev.friction), 1)} N to balance the ${S.fmt(Math.abs(state.appliedForce), 1)} N push/pull (a = 0).`, `靜力平衡：靜摩擦力自動調節至 ${S.fmt(Math.abs(ev.friction), 1)} N，剛好抵銷 ${S.fmt(Math.abs(state.appliedForce), 1)} N 外力（加速度 a = 0）。`)],
      threshold: ['warn', S.pick(`At the verge of slipping! Static friction has reached its maximum f_s,max = ${S.fmt(ev.fsMax, 1)} N.`, `臨界即將滑動！靜摩擦力已達最大值 f_s,max = ${S.fmt(ev.fsMax, 1)} N。`)],
      sliding: ['warn', S.pick(`Sliding! Friction drops to constant kinetic friction f_k = ${S.fmt(ev.fk, 1)} N opposing motion.`, `正在滑動！摩擦力跌至恆定的動摩擦力 f_k = ${S.fmt(ev.fk, 1)} N，方向與速度相反。`)],
      braking: ['bad', S.pick(`Decelerating under kinetic friction f_k = ${S.fmt(ev.fk, 1)} N until v reaches 0 m s⁻¹.`, `正在減速！動摩擦力 f_k = ${S.fmt(ev.fk, 1)} N 使木塊減速直至靜止。`)],
    };
    const [tone, msg] = bannerMap[ev.regime] || bannerMap.rest;
    els.statusBanner.className = `status-banner ${tone}`;
    els.statusBanner.textContent = msg;

    const cx = 345;
    const groundY = 208;
    const blockW = 104 + state.mass * 3;
    const blockH = 56 + state.mass * 2;
    const bx = cx - blockW / 2;
    const by = groundY - blockH;
    const cy = by + blockH / 2;

    const pxPerN = Math.min(2.4, 76 / Math.max(ev.weight * 0.9, Math.abs(state.appliedForce) * 0.55, 22));
    const vertLen = Math.min(58, Math.max(32, ev.weight * pxPerN * 0.72));
    const appLen = Math.abs(state.appliedForce) < 0.05 ? 0 : Math.min(138, Math.max(22, Math.abs(state.appliedForce) * pxPerN * 1.45));
    const fricLen = Math.abs(ev.friction) < 0.05 ? 0 : Math.min(138, Math.max(22, Math.abs(ev.friction) * pxPerN * 1.45));
    const netLen = Math.abs(ev.netForce) < 0.05 ? 0 : Math.min(138, Math.max(22, Math.abs(ev.netForce) * pxPerN * 1.45));

    const offsetPx = ((state.x * 55) % 40 + 40) % 40;
    let ticks = '';
    for (let tx = 40 - offsetPx; tx <= 700; tx += 40) {
      ticks += `<line x1="${tx.toFixed(1)}" y1="${groundY}" x2="${(tx - 10).toFixed(1)}" y2="${groundY + 12}" stroke="var(--rule)" stroke-width="1.5"/>`;
    }

    const appDir = Math.sign(state.appliedForce);
    const fricDir = Math.sign(ev.friction);
    const netDir = Math.sign(ev.netForce);
    const appStartX = appDir >= 0 ? cx + blockW / 2 : cx - blockW / 2;
    const appEndX = appStartX + appDir * appLen;

    const fricStartX = cx;
    const fricEndX = fricStartX + fricDir * fricLen;

    const velLen = Math.abs(state.v) < 0.02 ? 0 : Math.min(90, 20 + Math.abs(state.v) * 10);
    const velDir = Math.sign(state.v);

    const roughnessStroke = state.muS > 0.45 ? '4 2' : (state.muS > 0.2 ? '8 4' : 'none');

    els.apparatus.innerHTML = `
      <rect x="0" y="0" width="740" height="278" fill="var(--surface)"/>
      <rect x="24" y="${groundY}" width="692" height="44" fill="var(--panel)" stroke="none"/>
      <line x1="24" y1="${groundY}" x2="716" y2="${groundY}" stroke="var(--ink)" stroke-width="2.4" stroke-dasharray="${roughnessStroke}"/>
      ${ticks}
      <text x="42" y="246" fill="var(--muted)" font-size="12" class="mono">s = ${S.fmt(state.x, 2)} m</text>

      <!-- Block -->
      <rect x="${bx.toFixed(1)}" y="${by.toFixed(1)}" width="${blockW.toFixed(1)}" height="${blockH.toFixed(1)}" rx="5"
        fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2.2"/>
      <text x="${cx}" y="${cy + 5}" text-anchor="middle" fill="var(--ink)" font-size="15" font-weight="700" class="mono">${state.mass.toFixed(1)} kg</text>

      <!-- Spring pull hook indicator -->
      ${appLen > 0 ? `<circle cx="${appStartX.toFixed(1)}" cy="${(cy - 6).toFixed(1)}" r="4" fill="var(--vec-applied)"/>` : ''}

      <!-- Normal Reaction R (anchored at top face so block interior stays unobstructed) -->
      ${S.svgArrow(cx, by, cx, by - vertLen, {
        color: 'var(--vec-normal)',
        label: `R = ${S.fmt(ev.normal, 1)} N`,
        labelDx: -10,
        labelDy: 12,
        labelAnchor: 'end',
      })}

      <!-- Weight W (anchored at bottom face so block interior stays unobstructed) -->
      ${S.svgArrow(cx, groundY, cx, groundY + vertLen, {
        color: 'var(--vec-weight)',
        label: `W = ${S.fmt(ev.weight, 1)} N`,
        labelDx: 10,
        labelDy: -4,
        labelAnchor: 'start',
      })}

      <!-- Applied force F -->
      ${appLen > 0 ? S.svgArrow(appStartX, cy - 6, appEndX, cy - 6, {
        color: 'var(--vec-applied)',
        label: `F = ${S.fmt(Math.abs(state.appliedForce), 1)} N`,
        labelDx: appDir * 6,
        labelDy: -16,
        labelAnchor: appDir > 0 ? 'start' : 'end',
      }) : ''}

      <!-- Friction f along contact -->
      ${fricLen > 0 ? S.svgArrow(fricStartX, groundY - 3, fricEndX, groundY - 3, {
        color: 'var(--vec-friction)',
        label: `${moving ? 'f_k' : 'f_s'} = ${S.fmt(Math.abs(ev.friction), 1)} N`,
        labelDx: fricDir * 6,
        labelDy: 24,
        labelAnchor: fricDir > 0 ? 'start' : 'end',
      }) : ''}

      <!-- Net force F_net above block -->
      ${state.showNet && netLen > 0 ? S.svgArrow(cx, by - 28, cx + netDir * netLen, by - 28, {
        color: 'var(--vec-net)',
        dashed: true,
        label: `F_net = ${S.signed(ev.netForce, 1)} N`,
        labelDx: netDir * 6,
        labelDy: -10,
        labelAnchor: netDir > 0 ? 'start' : 'end',
      }) : ''}

      <!-- Velocity badge above -->
      ${velLen > 0 ? S.svgArrow(cx, 28, cx + velDir * velLen, 28, {
        color: 'var(--vec-vel)',
        width: 2.6,
        label: `v = ${S.signed(state.v, 2)} m/s`,
        labelDx: velDir * 6,
        labelDy: 5,
        labelAnchor: velDir > 0 ? 'start' : 'end',
      }) : `<text x="${cx}" y="30" text-anchor="middle" fill="var(--muted)" font-size="13" class="mono">v = 0.00 m s⁻¹ (${S.pick('stationary', '靜止')})</text>`}

      ${state.showMicro ? drawAsperityInset(496, 10, moving, ev.friction) : ''}
    `;

    els.readoutStrip.innerHTML = [
      [S.pick('Applied F', '外加力 F'), `${S.signed(state.appliedForce, 1)} N`, ''],
      [S.pick('Friction f', '摩擦力 f'), `${S.signed(ev.friction, 1)} N`, moving ? S.pick('Kinetic f_k', '動摩擦 f_k') : S.pick('Static f_s', '靜摩擦 f_s')],
      [S.pick('f_s,max / f_k', '最大靜 / 動摩擦'), `${S.fmt(ev.fsMax, 1)} / ${S.fmt(ev.fk, 1)} N`, `μ_s=${state.muS.toFixed(2)}, μ_k=${state.muK.toFixed(2)}`],
      [S.pick('Net Force F_net', '淨力 F_net'), `${S.signed(ev.netForce, 1)} N`, ''],
      [S.pick('Acceleration a', '加速度 a'), `${S.signed(ev.acc, 2)} m s⁻²`, ''],
      [S.pick('Velocity v', '速度 v'), `${S.signed(state.v, 2)} m s⁻¹`, ''],
    ].map(([lbl, val, sub]) => `
      <div class="kpi">
        <div class="kpi-label">${S.esc(lbl)}</div>
        <div class="kpi-val">${S.esc(val)}</div>
        ${sub ? `<div class="kpi-sub">${S.esc(sub)}</div>` : ''}
      </div>
    `).join('');

    renderFrictionCurve(ev);
    renderVelocityChart();
    els.workingBody.innerHTML = `
      <div class="step-math">
        <div class="step-line">1. <b>${S.pick('Normal reaction', '法向反作用力')}:</b> R = W = m g = ${state.mass.toFixed(1)} × 9.81 = <b>${S.fmt(ev.normal, 2)} N</b></div>
        <div class="step-line">2. <b>${S.pick('Friction limits', '摩擦極限值')}:</b> f<sub>s,max</sub> = μ<sub>s</sub> R = ${state.muS.toFixed(2)} × ${S.fmt(ev.normal, 2)} = <b>${S.fmt(ev.fsMax, 2)} N</b>; f<sub>k</sub> = μ<sub>k</sub> R = <b>${S.fmt(ev.fk, 2)} N</b></div>
        <div class="step-line">3. <b>${S.pick('Regime check', '狀態判斷')}:</b> ${moving
          ? S.pick(`Block is moving (v = ${S.fmt(state.v, 2)} m s⁻¹), so kinetic friction f = ${S.signed(ev.friction, 2)} N.`, `木塊正在移動（v = ${S.fmt(state.v, 2)} m s⁻¹），故動摩擦力 f = ${S.signed(ev.friction, 2)} N。`)
          : (Math.abs(state.appliedForce) <= ev.fsMax
              ? S.pick(`|F| = ${S.fmt(Math.abs(state.appliedForce), 1)} N ≤ f<sub>s,max</sub> → stays at rest, f<sub>s</sub> balances F.`, `|F| = ${S.fmt(Math.abs(state.appliedForce), 1)} N ≤ f<sub>s,max</sub> → 保持靜止，靜摩擦力抵銷外力。`)
              : S.pick(`|F| > f<sub>s,max</sub> → breaks away! Friction drops to f<sub>k</sub> = ${S.fmt(ev.fk, 2)} N.`, `|F| > f<sub>s,max</sub> → 開始滑動！摩擦力降至 f<sub>k</sub> = ${S.fmt(ev.fk, 2)} N。`))
        }</div>
        <div class="step-line">4. <b>${S.pick('Newton’s 2nd Law', '牛頓第二定律')}:</b> a = F<sub>net</sub> / m = ${S.signed(ev.netForce, 2)} / ${state.mass.toFixed(1)} = <b>${S.signed(ev.acc, 2)} m s⁻²</b></div>
      </div>
    `;
  }

  function renderFrictionCurve(ev) {
    els.curveTitle.innerHTML = S.pick('Friction |f| vs Applied Force |F|', '摩擦力 |f| －外力 |F| 關係圖');
    const curve = M.frictionCurvePoints({
      mass: state.mass,
      muS: state.muS,
      muK: state.muK,
      maxForce: Math.max(40, Math.abs(state.appliedForce) * 1.15),
    });
    const padL = 48, padR = 18, padT = 22, padB = 34;
    const w = 380 - padL - padR;
    const h = 210 - padT - padB;
    const maxY = Math.max(curve.fsMax * 1.28, 12);
    const maxX = Math.max(curve.topF, 20);
    const sx = fVal => padL + (fVal / maxX) * w;
    const sy = fVal => padT + h - (fVal / maxY) * h;

    const p0 = `${sx(0).toFixed(1)},${sy(0).toFixed(1)}`;
    const p1 = `${sx(curve.fsMax).toFixed(1)},${sy(curve.fsMax).toFixed(1)}`;
    const p2 = `${sx(curve.fsMax).toFixed(1)},${sy(curve.fk).toFixed(1)}`;
    const p3 = `${sx(maxX).toFixed(1)},${sy(curve.fk).toFixed(1)}`;

    const curX = Math.min(maxX, Math.abs(state.appliedForce));
    const curY = Math.abs(ev.friction);

    els.curveChart.innerHTML = `
      <rect x="0" y="0" width="380" height="210" fill="var(--surface)"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT + h}" x2="${padL + w}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${sy(curve.fsMax).toFixed(1)}" x2="${sx(curve.fsMax).toFixed(1)}" y2="${sy(curve.fsMax).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="4 3"/>
      <line x1="${padL}" y1="${sy(curve.fk).toFixed(1)}" x2="${sx(curve.fsMax).toFixed(1)}" y2="${sy(curve.fk).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="4 3"/>
      <line x1="${sx(curve.fsMax).toFixed(1)}" y1="${padT + h}" x2="${sx(curve.fsMax).toFixed(1)}" y2="${sy(curve.fsMax).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="4 3"/>
      <polyline points="${p0} ${p1}" fill="none" stroke="var(--vec-friction)" stroke-width="2.6"/>
      <line x1="${sx(curve.fsMax).toFixed(1)}" y1="${sy(curve.fsMax).toFixed(1)}" x2="${sx(curve.fsMax).toFixed(1)}" y2="${sy(curve.fk).toFixed(1)}" stroke="var(--vec-friction)" stroke-width="1.8" stroke-dasharray="4 3"/>
      <polyline points="${p2} ${p3}" fill="none" stroke="var(--vec-friction)" stroke-width="2.6"/>
      <circle cx="${sx(curX).toFixed(1)}" cy="${sy(curY).toFixed(1)}" r="5.5" fill="var(--action)" stroke="var(--surface)" stroke-width="1.8"/>
      <text x="${padL - 6}" y="${sy(curve.fsMax) + 4}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">f_s,max</text>
      <text x="${padL - 6}" y="${sy(curve.fk) + 4}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">f_k</text>
      <text x="${padL + w / 2}" y="200" text-anchor="middle" fill="var(--muted)" font-size="11.5">|F| (N)</text>
      <text x="15" y="${padT + h / 2}" text-anchor="middle" fill="var(--muted)" font-size="11.5" transform="rotate(-90 15 ${padT + h / 2})">|f| (N)</text>
      <text x="${sx(curve.fsMax * 0.45).toFixed(1)}" y="${(sy(curve.fsMax * 0.45) - 10).toFixed(1)}" fill="var(--accent)" font-size="11" font-weight="700" text-anchor="middle">${S.pick('Static', '靜摩擦')}</text>
      <text x="${sx((curve.fsMax + maxX) * 0.55).toFixed(1)}" y="${(sy(curve.fk) - 10).toFixed(1)}" fill="var(--vec-friction)" font-size="11" font-weight="700" text-anchor="middle">${S.pick('Kinetic', '動摩擦')}</text>
    `;
  }

  function renderVelocityChart() {
    els.velTitle.innerHTML = state.mode === 'block'
      ? S.pick('Velocity–Time Graph', '速度－時間圖')
      : S.pick('Box vs Tray Velocity–Time', '木塊與托盤速度－時間圖');
    const padL = 48, padR = 18, padT = 20, padB = 34;
    const w = 380 - padL - padR;
    const h = 210 - padT - padB;

    const maxT = Math.max(5, state.t);
    const minT = Math.max(0, maxT - 8);
    let maxAbsV = 5;
    for (const pt of state.velHistory) {
      maxAbsV = Math.max(maxAbsV, Math.abs(pt.v), Math.abs(pt.v2));
    }
    const yBound = Math.ceil(maxAbsV * 1.15);
    const sx = tVal => padL + ((tVal - minT) / Math.max(1, maxT - minT)) * w;
    const sy = vVal => padT + h / 2 - (vVal / yBound) * (h / 2);
    const zeroY = sy(0).toFixed(1);

    const pts1 = state.velHistory
      .filter(p => p.t >= minT - 0.1)
      .map(p => `${sx(p.t).toFixed(1)},${sy(p.v).toFixed(1)}`)
      .join(' ');
    const pts2 = state.mode === 'tray'
      ? state.velHistory.filter(p => p.t >= minT - 0.1).map(p => `${sx(p.t).toFixed(1)},${sy(p.v2).toFixed(1)}`).join(' ')
      : '';

    const last = state.velHistory.at(-1) || { t: 0, v: 0, v2: 0 };

    els.velChart.innerHTML = `
      <rect x="0" y="0" width="380" height="210" fill="var(--surface)"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${zeroY}" x2="${padL + w}" y2="${zeroY}" stroke="var(--rule)" stroke-width="1.3" stroke-dasharray="4 3"/>
      <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">+${yBound}</text>
      <text x="${padL - 6}" y="${Number(zeroY) + 4}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">0</text>
      <text x="${padL - 6}" y="${padT + h}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">−${yBound}</text>
      ${pts2 ? `<polyline points="${pts2}" fill="none" stroke="var(--muted)" stroke-width="2" stroke-dasharray="5 3"/>` : ''}
      ${pts1 ? `<polyline points="${pts1}" fill="none" stroke="var(--vec-vel)" stroke-width="2.6"/>` : ''}
      <circle cx="${sx(last.t).toFixed(1)}" cy="${sy(last.v).toFixed(1)}" r="4.5" fill="var(--vec-vel)"/>
      <text x="${padL + w / 2}" y="200" text-anchor="middle" fill="var(--muted)" font-size="11.5">t (s)</text>
      <text x="15" y="${padT + h / 2}" text-anchor="middle" fill="var(--muted)" font-size="11.5" transform="rotate(-90 15 ${padT + h / 2})">v (m/s)</text>
    `;
  }

  function renderTrayMode() {
    const info = M.evaluateTray({
      boxMass: state.boxMass,
      muS: state.muS,
      muK: state.muK,
      trayAcc: state.trayAcc,
    });
    els.sceneTitle.innerHTML = S.pick('Box Riding on an Accelerating Tray', '加速托盤上的木塊（靜摩擦力提供加速）');

    if (Math.abs(state.trayAcc) < 0.05) {
      els.statusBanner.className = 'status-banner ok';
      els.statusBanner.textContent = S.pick('Tray acceleration is 0 — no horizontal friction is needed on the box.', '托盤加速度為 0，木塊無需水平摩擦力。');
    } else if (!info.slipping) {
      els.statusBanner.className = 'status-banner ok';
      els.statusBanner.textContent = S.pick(
        `Moving together! Static friction (${S.signed(info.friction, 1)} N) points in the SAME direction as tray acceleration (|a_tray| ≤ μ_s g = ${S.fmt(info.aMax, 2)} m s⁻²).`,
        `沒有打滑！靜摩擦力 (${S.signed(info.friction, 1)} N) 與托盤加速方向相同，帶動木塊一起加速（|a_盤| ≤ μ_s g = ${S.fmt(info.aMax, 2)} m s⁻²）。`
      );
    } else {
      els.statusBanner.className = 'status-banner bad';
      els.statusBanner.textContent = S.pick(
        `Slipping! |a_tray| exceeds μ_s g (${S.fmt(info.aMax, 2)} m s⁻²), so box lags behind tray while kinetic friction accelerates it at ${S.signed(info.boxAcc, 2)} m s⁻².`,
        `發生打滑！|a_盤| 超過 μ_s g (${S.fmt(info.aMax, 2)} m s⁻²)，木塊相對托盤向後滑，動摩擦力只提供 ${S.signed(info.boxAcc, 2)} m s⁻² 加速度。`
      );
    }

    const groundY = 218;
    const trayW = 340;
    const trayCx = 370;
    const relShift = Math.max(-130, Math.min(130, (state.boxX - state.trayX) * 55));
    const boxW = 86 + state.boxMass * 2.5;
    const boxH = 54 + state.boxMass * 1.5;
    const boxCx = trayCx + relShift;
    const trayTop = groundY - 26;
    const boxBy = trayTop - boxH;
    const boxCy = boxBy + boxH / 2;

    const offsetPx = ((state.trayX * 55) % 40 + 40) % 40;
    let ticks = '';
    for (let tx = 40 - offsetPx; tx <= 700; tx += 40) {
      ticks += `<line x1="${tx.toFixed(1)}" y1="${groundY}" x2="${(tx - 10).toFixed(1)}" y2="${groundY + 12}" stroke="var(--rule)" stroke-width="1.5"/>`;
    }

    const pxPerN = Math.min(2.8, 70 / Math.max(info.weight, 18));
    const vertLen = Math.min(72, Math.max(36, info.weight * pxPerN * 0.85));
    const fricLen = Math.abs(info.friction) < 0.05 ? 0 : Math.min(120, Math.max(22, Math.abs(info.friction) * 2.4));
    const fDir = Math.sign(info.friction);
    const aTrayLen = Math.abs(state.trayAcc) < 0.05 ? 0 : Math.min(95, 18 + Math.abs(state.trayAcc) * 10);
    const tDir = Math.sign(state.trayAcc);

    els.apparatus.innerHTML = `
      <rect x="0" y="0" width="740" height="278" fill="var(--surface)"/>
      <rect x="24" y="${groundY}" width="692" height="36" fill="var(--panel)"/>
      <line x1="24" y1="${groundY}" x2="716" y2="${groundY}" stroke="var(--ink)" stroke-width="2.2"/>
      ${ticks}

      <!-- Wheeled tray -->
      <rect x="${trayCx - trayW / 2}" y="${trayTop}" width="${trayW}" height="18" rx="4" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
      <circle cx="${trayCx - 110}" cy="${groundY - 4}" r="6" fill="var(--muted)"/>
      <circle cx="${trayCx + 110}" cy="${groundY - 4}" r="6" fill="var(--muted)"/>
      ${aTrayLen > 0 ? S.svgArrow(trayCx, groundY + 24, trayCx + tDir * aTrayLen, groundY + 24, {
        color: 'var(--vec-acc)',
        dashed: true,
        label: `a_tray = ${S.signed(state.trayAcc, 1)} m/s²`,
        labelDx: tDir * 8,
        labelDy: 4,
        labelAnchor: tDir > 0 ? 'start' : 'end',
      }) : ''}

      <!-- Box on tray -->
      <rect x="${(boxCx - boxW / 2).toFixed(1)}" y="${boxBy.toFixed(1)}" width="${boxW.toFixed(1)}" height="${boxH.toFixed(1)}" rx="5"
        fill="var(--panel)" stroke="var(--accent)" stroke-width="2.2"/>
      <text x="${boxCx.toFixed(1)}" y="${(boxCy + 5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700" class="mono">${state.boxMass.toFixed(1)} kg</text>

      ${S.svgArrow(boxCx, boxBy, boxCx, boxBy - Math.min(54, vertLen), {
        color: 'var(--vec-normal)',
        label: `R = ${S.fmt(info.normal, 1)} N`,
        labelDx: -10,
        labelDy: 12,
        labelAnchor: 'end',
      })}
      ${S.svgArrow(boxCx, trayTop, boxCx, trayTop + Math.min(54, vertLen), {
        color: 'var(--vec-weight)',
        label: `W = ${S.fmt(info.weight, 1)} N`,
        labelDx: 10,
        labelDy: -4,
        labelAnchor: 'start',
      })}
      ${fricLen > 0 ? S.svgArrow(boxCx, trayTop - 3, boxCx + fDir * fricLen, trayTop - 3, {
        color: 'var(--vec-friction)',
        label: `${info.slipping ? 'f_k' : 'f_s'} = ${S.fmt(Math.abs(info.friction), 1)} N`,
        labelDx: fDir * 8,
        labelDy: -14,
        labelAnchor: fDir > 0 ? 'start' : 'end',
      }) : ''}
    `;

    els.readoutStrip.innerHTML = [
      [S.pick('Tray acc a_tray', '托盤加速度'), `${S.signed(state.trayAcc, 2)} m s⁻²`, ''],
      [S.pick('Box acc a_box', '木塊加速度'), `${S.signed(info.boxAcc, 2)} m s⁻²`, info.slipping ? S.pick('Slipping', '相對滑動') : S.pick('No slip', '無滑動')],
      [S.pick('Friction on box', '木塊所受摩擦力'), `${S.signed(info.friction, 1)} N`, S.pick('Forward drive', '向前推動')],
      [S.pick('Max no-slip a', '不打滑最大加速度'), `${S.fmt(info.aMax, 2)} m s⁻²`, `μ_s g`],
    ].map(([lbl, val, sub]) => `
      <div class="kpi">
        <div class="kpi-label">${S.esc(lbl)}</div>
        <div class="kpi-val">${S.esc(val)}</div>
        ${sub ? `<div class="kpi-sub">${S.esc(sub)}</div>` : ''}
      </div>
    `).join('');

    // Plot |f_box| vs |a_tray|
    els.curveTitle.innerHTML = S.pick('Box Friction |f| vs |a_tray|', '摩擦力 |f| － |a_盤| 關係圖');
    const padL = 48, padR = 18, padT = 22, padB = 34;
    const w = 380 - padL - padR, h = 210 - padT - padB;
    const maxA = Math.max(8, info.aMax * 1.35);
    const maxF = Math.max(info.fsMax * 1.28, 10);
    const sx = aVal => padL + (aVal / maxA) * w;
    const sy = fVal => padT + h - (fVal / maxF) * h;

    els.curveChart.innerHTML = `
      <rect x="0" y="0" width="380" height="210" fill="var(--surface)"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${padT + h}" x2="${padL + w}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <polyline points="${sx(0).toFixed(1)},${sy(0).toFixed(1)} ${sx(info.aMax).toFixed(1)},${sy(info.fsMax).toFixed(1)}" fill="none" stroke="var(--vec-friction)" stroke-width="2.5"/>
      <line x1="${sx(info.aMax).toFixed(1)}" y1="${sy(info.fsMax).toFixed(1)}" x2="${sx(info.aMax).toFixed(1)}" y2="${sy(info.fk).toFixed(1)}" stroke="var(--vec-friction)" stroke-dasharray="4 3"/>
      <polyline points="${sx(info.aMax).toFixed(1)},${sy(info.fk).toFixed(1)} ${sx(maxA).toFixed(1)},${sy(info.fk).toFixed(1)}" fill="none" stroke="var(--vec-friction)" stroke-width="2.5"/>
      <circle cx="${sx(Math.min(maxA, Math.abs(state.trayAcc))).toFixed(1)}" cy="${sy(Math.abs(info.friction)).toFixed(1)}" r="5.5" fill="var(--action)" stroke="var(--surface)" stroke-width="1.8"/>
      <text x="${padL - 6}" y="${sy(info.fsMax) + 4}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">f_s,max</text>
      <text x="${padL + w / 2}" y="200" text-anchor="middle" fill="var(--muted)" font-size="11.5">|a_tray| (m s⁻²)</text>
      <text x="15" y="${padT + h / 2}" text-anchor="middle" fill="var(--muted)" font-size="11.5" transform="rotate(-90 15 ${padT + h / 2})">|f| (N)</text>
    `;

    renderVelocityChart();
    els.workingBody.innerHTML = `
      <div class="step-math">
        <div class="step-line">1. <b>${S.pick('Max static acceleration', '不打滑最大加速度')}:</b> a<sub>max</sub> = μ<sub>s</sub> g = ${state.muS.toFixed(2)} × 9.81 = <b>${S.fmt(info.aMax, 2)} m s⁻²</b></div>
        <div class="step-line">2. <b>${S.pick('Horizontal FBD of box', '木塊水平隔離體圖')}:</b> ${info.slipping
          ? S.pick(`|a<sub>tray</sub>| > a<sub>max</sub> → slips! Box accelerates at μ<sub>k</sub> g = ${S.signed(info.boxAcc, 2)} m s⁻².`, `|a<sub>盤</sub>| > a<sub>max</sub> → 發生相對滑動，木塊加速度為 μ<sub>k</sub> g = ${S.signed(info.boxAcc, 2)} m s⁻²。`)
          : S.pick(`|a<sub>tray</sub>| ≤ a<sub>max</sub> → no slip! Static friction f<sub>s</sub> = m a<sub>tray</sub> = ${S.signed(info.friction, 2)} N.`, `|a<sub>盤</sub>| ≤ a<sub>max</sub> → 沒有打滑，靜摩擦力 f<sub>s</sub> = m a<sub>盤</sub> = ${S.signed(info.friction, 2)} N。`)}</div>
      </div>
    `;
  }

  function renderAll() {
    els.modeBlock.setAttribute('aria-pressed', String(state.mode === 'block'));
    els.modeTray.setAttribute('aria-pressed', String(state.mode === 'tray'));
    els.blockControls.hidden = state.mode !== 'block';
    els.trayControls.hidden = state.mode !== 'tray';
    els.showMicro.closest('label').hidden = state.mode !== 'block';
    els.showNet.closest('label').hidden = state.mode !== 'block';
    renderCheckpoints();
    renderLegend();
    if (state.mode === 'block') renderBlockMode();
    else renderTrayMode();
  }

  // Event wiring
  els.modeBlock.addEventListener('click', () => {
    state.mode = 'block';
    state.playing = false;
    state.activeCheckpoint = 'static';
    resetKinematics();
    setPlayLabel(false);
    renderAll();
  });

  els.modeTray.addEventListener('click', () => {
    state.mode = 'tray';
    state.playing = false;
    state.activeCheckpoint = 'together';
    resetKinematics();
    setPlayLabel(false);
    renderAll();
  });

  els.surfacePresets.addEventListener('click', e => {
    const btn = e.target.closest('button[data-surface]');
    if (!btn) return;
    const preset = M.SURFACES[btn.dataset.surface];
    if (!preset) return;
    state.surface = preset.id;
    state.muS = preset.muS;
    state.muK = preset.muK;
    syncOutputs();
    renderAll();
  });

  els.muS.addEventListener('input', () => {
    state.surface = 'custom';
    state.muS = els.muS.valueAsNumber;
    if (state.muK > state.muS) state.muK = Number((state.muS * 0.8).toFixed(2));
    syncOutputs();
    renderAll();
  });

  els.muK.addEventListener('input', () => {
    state.surface = 'custom';
    state.muK = Math.min(state.muS, els.muK.valueAsNumber);
    syncOutputs();
    renderAll();
  });

  els.mass.addEventListener('input', () => {
    state.mass = els.mass.valueAsNumber;
    syncOutputs();
    renderAll();
  });

  els.appliedForce.addEventListener('input', () => {
    state.appliedForce = els.appliedForce.valueAsNumber;
    const ev = M.evaluateBlock({ mass: state.mass, muS: state.muS, muK: state.muK, appliedForce: state.appliedForce, velocity: state.v });
    if (ev.regime === 'sliding' && !state.playing) {
      state.playing = true;
      setPlayLabel(true);
    }
    syncOutputs();
    renderAll();
  });

  els.releasePull.addEventListener('click', () => {
    state.appliedForce = 0;
    syncOutputs();
    renderAll();
  });

  els.boxMass.addEventListener('input', () => {
    state.boxMass = els.boxMass.valueAsNumber;
    syncOutputs();
    renderAll();
  });

  els.trayAcc.addEventListener('input', () => {
    state.trayAcc = els.trayAcc.valueAsNumber;
    syncOutputs();
    renderAll();
  });

  els.showMicro.addEventListener('change', () => {
    state.showMicro = els.showMicro.checked;
    renderAll();
  });

  els.showNet.addEventListener('change', () => {
    state.showNet = els.showNet.checked;
    renderAll();
  });

  els.checkpointBar.addEventListener('click', e => {
    const btn = e.target.closest('button[data-cp]');
    if (btn) applyCheckpoint(btn.dataset.cp);
  });

  els.play.addEventListener('click', () => {
    state.playing = !state.playing;
    setPlayLabel(state.playing);
  });

  els.reset.addEventListener('click', () => {
    state.playing = false;
    setPlayLabel(false);
    resetKinematics();
    renderAll();
  });

  let lastFrame = 0;
  function tick(now) {
    if (!lastFrame) lastFrame = now;
    const rawDt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    if (state.playing) {
      if (state.mode === 'block') {
        const next = M.stepBlock(
          { x: state.x, v: state.v },
          { mass: state.mass, muS: state.muS, muK: state.muK, appliedForce: state.appliedForce },
          rawDt
        );
        state.t += rawDt;
        state.x = next.x;
        state.v = next.v;
        recordHistory();
        if (next.v === 0 && Math.abs(state.appliedForce) <= next.fsMax && state.activeCheckpoint === 'braking') {
          state.playing = false;
          setPlayLabel(false);
        }
      } else {
        const info = M.evaluateTray({ boxMass: state.boxMass, muS: state.muS, muK: state.muK, trayAcc: state.trayAcc });
        state.t += rawDt;
        state.trayV += state.trayAcc * rawDt;
        state.trayX += state.trayV * rawDt;
        state.boxV += info.boxAcc * rawDt;
        state.boxX += state.boxV * rawDt;
        recordHistory();
        if (Math.abs(state.boxX - state.trayX) >= 2.35) {
          state.playing = false;
          setPlayLabel(false);
        }
      }
      renderAll();
    }
    requestAnimationFrame(tick);
  }

  S.createQuizController(els.quizBody, QUIZ);
  S.bindLanguageAndTheme(() => {
    setPlayLabel(state.playing);
    renderAll();
  });

  syncOutputs();
  setPlayLabel(false);
  renderAll();
  requestAnimationFrame(tick);
})();
