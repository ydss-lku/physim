(() => {
  'use strict';

  const M = window.ME04ConnectedBodiesModel;
  const S = window.ME04Shared;
  const byId = id => document.getElementById(id);

  const state = {
    mode: 'contact',
    fbdView: 'system', // 'system' | 'split'
    m1: 4.0,
    m2: 2.0,
    force: 24.0,
    muK: 0.0,
    pushSide: 'left',
    pulleyLayout: 'table', // 'table' | 'atwood'
    held: false,
    playing: false,
    t: 0,
    v: 0,
    disp: 0,
  };

  const els = {
    modeContact: byId('modeContact'),
    modeString: byId('modeString'),
    modePulley: byId('modePulley'),
    m1: byId('m1'),
    m1Out: byId('m1Out'),
    m2: byId('m2'),
    m2Out: byId('m2Out'),
    forceControl: byId('forceControl'),
    driveForce: byId('driveForce'),
    forceOut: byId('forceOut'),
    muControl: byId('muControl'),
    muK: byId('muK'),
    muOut: byId('muOut'),
    contactExtra: byId('contactExtra'),
    flipPush: byId('flipPush'),
    pulleyExtra: byId('pulleyExtra'),
    layoutTable: byId('layoutTable'),
    layoutAtwood: byId('layoutAtwood'),
    toggleHold: byId('toggleHold'),
    play: byId('play'),
    reset: byId('reset'),
    viewBar: byId('viewBar'),
    statusBanner: byId('statusBanner'),
    sceneTitle: byId('sceneTitle'),
    legendRow: byId('legendRow'),
    apparatus: byId('apparatus'),
    readoutStrip: byId('readoutStrip'),
    compTitle: byId('compTitle'),
    compChart: byId('compChart'),
    workingBody: byId('workingBody'),
    quizBody: byId('quizBody'),
  };

  const QUIZ = [
    {
      en: 'Blocks A (4 kg) and B (2 kg) touch on a smooth floor. A 24 N horizontal force pushes A from the left, then is moved to push B from the right. What changes?',
      zh: '木塊 A（4 kg）與 B（2 kg）在光滑地面緊貼並排。先以 24 N 從左推 A，再改為以 24 N 從右推 B。哪個物理量會改變？',
      correct: 1,
      options: [
        { en: 'The acceleration decreases when pushing the lighter block.', zh: '推較輕的木塊時，系統加速度會減小。', hintEn: 'Total mass is 6 kg in both cases, so a = 24 / 6 = 4.0 m s⁻² is identical!', hintZh: '兩種情況總質量皆為 6 kg，故整體加速度 a = 24 / 6 = 4.0 m s⁻² 完全相同！' },
        { en: 'The internal contact force N increases (from 8 N to 16 N), while a stays 4.0 m s⁻².', zh: '木塊間的接觸力 N 增大（由 8 N 增至 16 N），加速度維持 4.0 m s⁻²。' },
        { en: 'Both acceleration and internal contact force remain identical.', zh: '加速度與接觸力皆維持不變。', hintEn: 'The contact force accelerates whichever block is in front: 2 kg × 4 = 8 N vs 4 kg × 4 = 16 N!', hintZh: '接觸力只推動前方的木塊：2 kg × 4 = 8 N，而反方向則要推動 4 kg × 4 = 16 N！' },
      ],
      explainEn: 'Acceleration depends on total mass (F / (m₁+m₂)), whereas the internal contact force pushes only the front block (m_front × a).',
      explainZh: '系統加速度取決於總質量，而接觸力只需推動前方的木塊（m_前 × a），故兩邊施力會得到不同的接觸力。',
    },
    {
      en: 'A 4 kg trolley on a smooth table is pulled by a 2 kg hanging mass over a light pulley. Compare the string tension T with the hanging weight m₂g.',
      zh: '桌面上 4 kg 小車經輕滑輪被 2 kg 懸垂砝碼拉動並加速下降。繩張力 T 與懸垂砝碼重量 m₂g 有何關係？',
      correct: 2,
      options: [
        { en: 'T = m₂g because the hanging block carries its own weight.', zh: 'T = m₂g，因為砝碼的重量等於繩張力。', hintEn: 'If T = m₂g, the net force on m₂ would be zero and it could NOT accelerate downward!', hintZh: '若 T = m₂g，砝碼所受淨力為零，就不可能向下加速！' },
        { en: 'T > m₂g because the table trolley pulls back.', zh: 'T > m₂g，因為小車在後面拉住它。', hintEn: 'If T > m₂g, the hanging block would accelerate upward.', hintZh: '若 T > m₂g，淨力向上，砝碼會向上加速而非下降。' },
        { en: 'T < m₂g because the hanging mass accelerates downward (m₂g − T = m₂a).', zh: 'T < m₂g，因為砝碼向下加速（m₂g − T = m₂a）。' },
      ],
      explainEn: 'Only when the system is held stationary (a = 0) does T = m₂g. Once accelerating downward, T = m₂(g − a) < m₂g.',
      explainZh: '只有系統被鎖定靜止（a = 0）時 T 才等於 m₂g；當向下加速時，必須有 m₂g > T。',
    },
    {
      en: 'In an Atwood machine, m₁ = 3 kg and m₂ = 3 kg hang on either side of a smooth pulley. What are a and T?',
      zh: '阿特伍德機兩側分別懸掛 m₁ = 3 kg 和 m₂ = 3 kg。系統的加速度 a 與繩張力 T 分別是多少？',
      correct: 0,
      options: [
        { en: 'a = 0 m s⁻², T = 3g (≈ 29.4 N)', zh: 'a = 0 m s⁻²，T = 3g（約 29.4 N）' },
        { en: 'a = 0 m s⁻², T = 6g', zh: 'a = 0 m s⁻²，T = 6g', hintEn: 'Tension in one continuous string equals the weight on ONE side, not the sum of both sides!', hintZh: '同一條繩的張力只需平衡單側的 3g 重量，並非兩側總和 6g！' },
        { en: 'a = 0 m s⁻², T = 0 N', zh: 'a = 0 m s⁻²，T = 0 N', hintEn: 'Each 3 kg block has gravity acting down, so the string must pull up with T = 3g.', hintZh: '每個木塊都受重力向下拉，繩必須提供向上張力 T = 3g 才能保持平衡。' },
      ],
      explainEn: 'The net driving force (m₂ − m₁)g = 0 so a = 0, and each block’s FBD gives T = m₁g = 29.4 N.',
      explainZh: '兩邊重力互相抵銷故 a = 0，由單一木塊的隔離體圖可得 T = m₁g = 29.4 N。',
    },
  ];

  function setPlayLabel(playing) {
    els.play.textContent = playing ? S.pick('Pause', '暫停') : S.pick('Play', '播放');
    window.labControlIcons?.render(els.play);
  }

  function resetMotion() {
    state.t = 0;
    state.v = 0;
    state.disp = 0;
  }

  function compute() {
    if (state.mode === 'contact') {
      return M.evaluateContact({ m1: state.m1, m2: state.m2, force: state.force, muK: state.muK, pushSide: state.pushSide });
    }
    if (state.mode === 'string') {
      return M.evaluateString({ m1: state.m1, m2: state.m2, force: state.force, muK: state.muK });
    }
    return M.evaluatePulley({ m1: state.m1, m2: state.m2, muK: state.muK, held: state.held, layout: state.pulleyLayout });
  }

  function syncOutputs() {
    els.m1.value = state.m1;
    els.m1Out.textContent = `${state.m1.toFixed(1)} kg`;
    els.m2.value = state.m2;
    els.m2Out.textContent = `${state.m2.toFixed(1)} kg`;
    els.driveForce.value = state.force;
    els.forceOut.textContent = `${state.force.toFixed(1)} N`;
    els.muK.value = state.muK;
    els.muOut.textContent = state.muK.toFixed(2);
    els.layoutTable.setAttribute('aria-pressed', String(state.pulleyLayout === 'table'));
    els.layoutAtwood.setAttribute('aria-pressed', String(state.pulleyLayout === 'atwood'));
    els.toggleHold.setAttribute('aria-pressed', String(state.held));
    els.toggleHold.innerHTML = state.held
      ? S.pick('Release clamp (let move)', '釋放夾具（讓系統運動）')
      : S.pick('Hold system stationary', '鎖定系統靜止（對比 T = m₂g）');
  }

  function renderViewBar() {
    const label = S.pick('FBD View:', '受力圖視角：');
    const items = [
      ['system', S.pick('Whole System (m₁ + m₂)', '整體系統 (m₁ + m₂)')],
      ['split', S.pick('Split FBDs (Body 1 & 2)', '分開隔離體圖 (1 與 2)')],
    ];
    els.viewBar.innerHTML = `<span class="checkpoints-label">${label}</span>` +
      items.map(([id, txt]) =>
        `<button type="button" data-view="${id}" aria-pressed="${state.fbdView === id}">${S.esc(txt)}</button>`
      ).join('') +
      `<button type="button" data-preset="smooth">${S.pick('Smooth (μ=0)', '光滑')}</button>` +
      `<button type="button" data-preset="rough">${S.pick('Rough (0.2)', '粗糙')}</button>`;
  }

  function renderLegend(res) {
    const items = [
      ['--vec-applied', S.pick('External force', '外力'), false],
      ['--vec-tension', res.mode === 'contact' ? S.pick('Contact force N', '接觸力 N') : S.pick('Tension T', '繩張力 T'), false],
      ['--vec-friction', S.pick('Friction f', '摩擦力 f'), false],
      ['--vec-acc', S.pick('Acceleration a', '加速度 a'), true],
    ];
    els.legendRow.innerHTML = items.map(([c, l, d]) =>
      `<span class="legend-item"><span class="legend-swatch ${d ? 'dashed' : ''}" style="color:var(${c})${d ? '' : `;background:var(${c})`}"></span>${S.esc(l)}</span>`
    ).join('');
  }

  function renderSplitFBDs(res) {
    const title1 = `m₁ = ${res.m1.toFixed(1)} kg`;
    const title2 = `m₂ = ${res.m2.toFixed(1)} kg`;
    const c1 = 190, c2 = 550, cy = 148;
    let body1Arrows = '';
    let body2Arrows = '';

    const scaleF = 1.65;
    const len = val => Math.min(82, Math.max(24, Math.abs(val) * scaleF));

    if (res.mode === 'contact') {
      // Body 1
      body1Arrows += S.svgArrow(c1, cy - 26, c1, cy - 62, { color: 'var(--vec-normal)', label: `R₁=${S.fmt(res.w1, 1)}N`, labelDx: -8, labelDy: 10, labelAnchor: 'end', fontSize: 11 });
      body1Arrows += S.svgArrow(c1, cy + 26, c1, cy + 62, { color: 'var(--vec-weight)', label: `W₁=${S.fmt(res.w1, 1)}N`, labelDx: 8, labelDy: -2, labelAnchor: 'start', fontSize: 11 });
      if (res.pushSide === 'left' && res.force > 0) {
        body1Arrows += S.svgArrow(c1 - 36 - len(res.force), cy, c1 - 36, cy, { color: 'var(--vec-applied)', label: `F=${S.fmt(res.force, 1)}N`, labelDx: -6, labelDy: -14, labelAnchor: 'middle', fontSize: 11.5 });
      }
      if (res.internalForce > 0.05) {
        if (res.pushSide === 'left') {
          body1Arrows += S.svgArrow(c1 + 36 + len(res.internalForce), cy, c1 + 36, cy, { color: 'var(--vec-tension)', label: `N=${S.fmt(res.internalForce, 1)}N`, labelDx: 4, labelDy: -14, labelAnchor: 'start', fontSize: 11.5 });
        } else {
          body1Arrows += S.svgArrow(c1 + 36, cy, c1 + 36 - len(res.internalForce), cy, { color: 'var(--vec-tension)', label: `N=${S.fmt(res.internalForce, 1)}N`, labelDx: -4, labelDy: -14, labelAnchor: 'end', fontSize: 11.5 });
        }
      }
      if (res.f1 > 0.05 && res.moving) {
        const dirFric = res.pushSide === 'left' ? -1 : 1;
        body1Arrows += S.svgArrow(c1, cy + 28, c1 + dirFric * len(res.f1), cy + 28, { color: 'var(--vec-friction)', label: `f₁=${S.fmt(res.f1, 1)}N`, labelDx: dirFric * 8, labelDy: 16, labelAnchor: dirFric > 0 ? 'start' : 'end', fontSize: 11 });
      }

      // Body 2
      body2Arrows += S.svgArrow(c2, cy - 26, c2, cy - 62, { color: 'var(--vec-normal)', label: `R₂=${S.fmt(res.w2, 1)}N`, labelDx: -8, labelDy: 10, labelAnchor: 'end', fontSize: 11 });
      body2Arrows += S.svgArrow(c2, cy + 26, c2, cy + 62, { color: 'var(--vec-weight)', label: `W₂=${S.fmt(res.w2, 1)}N`, labelDx: 8, labelDy: -2, labelAnchor: 'start', fontSize: 11 });
      if (res.pushSide === 'right' && res.force > 0) {
        body2Arrows += S.svgArrow(c2 + 36 + len(res.force), cy, c2 + 36, cy, { color: 'var(--vec-applied)', label: `F=${S.fmt(res.force, 1)}N`, labelDx: 6, labelDy: -14, labelAnchor: 'middle', fontSize: 11.5 });
      }
      if (res.internalForce > 0.05) {
        if (res.pushSide === 'left') {
          body2Arrows += S.svgArrow(c2 - 36, cy, c2 - 36 + len(res.internalForce), cy, { color: 'var(--vec-tension)', label: `N=${S.fmt(res.internalForce, 1)}N`, labelDx: -10, labelDy: -14, labelAnchor: 'end', fontSize: 11.5 });
        } else {
          body2Arrows += S.svgArrow(c2 - 36 - len(res.internalForce), cy, c2 - 36, cy, { color: 'var(--vec-tension)', label: `N=${S.fmt(res.internalForce, 1)}N`, labelDx: -4, labelDy: -14, labelAnchor: 'end', fontSize: 11.5 });
        }
      }
      if (res.f2 > 0.05 && res.moving) {
        const dirFric = res.pushSide === 'left' ? -1 : 1;
        body2Arrows += S.svgArrow(c2, cy + 28, c2 + dirFric * len(res.f2), cy + 28, { color: 'var(--vec-friction)', label: `f₂=${S.fmt(res.f2, 1)}N`, labelDx: dirFric * 8, labelDy: 16, labelAnchor: dirFric > 0 ? 'start' : 'end', fontSize: 11 });
      }
    } else if (res.mode === 'string') {
      // Body 1 trailing on left, pulled right by T
      body1Arrows += S.svgArrow(c1, cy - 26, c1, cy - 62, { color: 'var(--vec-normal)', label: `R₁=${S.fmt(res.w1, 1)}N`, labelDx: -8, labelDy: 10, labelAnchor: 'end', fontSize: 11 });
      body1Arrows += S.svgArrow(c1, cy + 26, c1, cy + 62, { color: 'var(--vec-weight)', label: `W₁=${S.fmt(res.w1, 1)}N`, labelDx: 8, labelDy: -2, labelAnchor: 'start', fontSize: 11 });
      if (res.tension > 0.05) {
        body1Arrows += S.svgArrow(c1 + 36, cy, c1 + 36 + len(res.tension), cy, { color: 'var(--vec-tension)', label: `T=${S.fmt(res.tension, 1)}N`, labelDx: 4, labelDy: -14, labelAnchor: 'start', fontSize: 11.5 });
      }
      if (res.f1 > 0.05 && res.moving) {
        body1Arrows += S.svgArrow(c1, cy + 28, c1 - len(res.f1), cy + 28, { color: 'var(--vec-friction)', label: `f₁=${S.fmt(res.f1, 1)}N`, labelDx: -8, labelDy: 16, labelAnchor: 'end', fontSize: 11 });
      }

      // Body 2 leading on right, pulled right by F and left by T
      body2Arrows += S.svgArrow(c2, cy - 26, c2, cy - 62, { color: 'var(--vec-normal)', label: `R₂=${S.fmt(res.w2, 1)}N`, labelDx: -8, labelDy: 10, labelAnchor: 'end', fontSize: 11 });
      body2Arrows += S.svgArrow(c2, cy + 26, c2, cy + 62, { color: 'var(--vec-weight)', label: `W₂=${S.fmt(res.w2, 1)}N`, labelDx: 8, labelDy: -2, labelAnchor: 'start', fontSize: 11 });
      if (res.force > 0.05) {
        body2Arrows += S.svgArrow(c2 + 36, cy, c2 + 36 + len(res.force), cy, { color: 'var(--vec-applied)', label: `F=${S.fmt(res.force, 1)}N`, labelDx: 4, labelDy: -14, labelAnchor: 'start', fontSize: 11.5 });
      }
      if (res.tension > 0.05) {
        body2Arrows += S.svgArrow(c2 - 36, cy, c2 - 36 - len(res.tension), cy, { color: 'var(--vec-tension)', label: `T=${S.fmt(res.tension, 1)}N`, labelDx: -4, labelDy: -14, labelAnchor: 'end', fontSize: 11.5 });
      }
      if (res.f2 > 0.05 && res.moving) {
        body2Arrows += S.svgArrow(c2, cy + 28, c2 - len(res.f2), cy + 28, { color: 'var(--vec-friction)', label: `f₂=${S.fmt(res.f2, 1)}N`, labelDx: -8, labelDy: 16, labelAnchor: 'end', fontSize: 11 });
      }
    } else if (res.layout === 'table') {
      // Body 1 on table
      body1Arrows += S.svgArrow(c1, cy - 26, c1, cy - 62, { color: 'var(--vec-normal)', label: `R₁=${S.fmt(res.w1, 1)}N`, labelDx: -8, labelDy: 10, labelAnchor: 'end', fontSize: 11 });
      body1Arrows += S.svgArrow(c1, cy + 26, c1, cy + 62, { color: 'var(--vec-weight)', label: `W₁=${S.fmt(res.w1, 1)}N`, labelDx: 8, labelDy: -2, labelAnchor: 'start', fontSize: 11 });
      body1Arrows += S.svgArrow(c1 + 36, cy, c1 + 36 + len(res.tension), cy, { color: 'var(--vec-tension)', label: `T=${S.fmt(res.tension, 1)}N`, labelDx: 4, labelDy: -14, labelAnchor: 'start', fontSize: 11.5 });
      if (res.f1 > 0.05) {
        body1Arrows += S.svgArrow(c1, cy + 28, c1 - len(res.f1), cy + 28, { color: 'var(--vec-friction)', label: `f₁=${S.fmt(res.f1, 1)}N`, labelDx: -8, labelDy: 16, labelAnchor: 'end', fontSize: 11 });
      }
      // Body 2 hanging
      body2Arrows += S.svgArrow(c2, cy - 26, c2, cy - 26 - len(res.tension), { color: 'var(--vec-tension)', label: `T=${S.fmt(res.tension, 1)}N`, labelDx: 10, labelDy: 10, labelAnchor: 'start', fontSize: 11.5 });
      body2Arrows += S.svgArrow(c2, cy + 26, c2, cy + 26 + len(res.w2), { color: 'var(--vec-weight)', label: `m₂g=${S.fmt(res.w2, 1)}N`, labelDx: 10, labelDy: -4, labelAnchor: 'start', fontSize: 11.5 });
    } else {
      // Atwood both vertical
      body1Arrows += S.svgArrow(c1, cy - 26, c1, cy - 26 - len(res.tension1), { color: 'var(--vec-tension)', label: `T=${S.fmt(res.tension1, 1)}N`, labelDx: 10, labelDy: 10, labelAnchor: 'start', fontSize: 11.5 });
      body1Arrows += S.svgArrow(c1, cy + 26, c1, cy + 26 + len(res.w1), { color: 'var(--vec-weight)', label: `m₁g=${S.fmt(res.w1, 1)}N`, labelDx: 10, labelDy: -4, labelAnchor: 'start', fontSize: 11.5 });

      body2Arrows += S.svgArrow(c2, cy - 26, c2, cy - 26 - len(res.tension2), { color: 'var(--vec-tension)', label: `T=${S.fmt(res.tension2, 1)}N`, labelDx: 10, labelDy: 10, labelAnchor: 'start', fontSize: 11.5 });
      body2Arrows += S.svgArrow(c2, cy + 26, c2, cy + 26 + len(res.w2), { color: 'var(--vec-weight)', label: `m₂g=${S.fmt(res.w2, 1)}N`, labelDx: 10, labelDy: -4, labelAnchor: 'start', fontSize: 11.5 });
    }

    return `
      <rect x="0" y="0" width="740" height="285" fill="var(--surface)"/>
      <rect x="18" y="16" width="342" height="252" rx="8" fill="var(--panel)" fill-opacity="0.45" stroke="var(--rule)" stroke-dasharray="5 3"/>
      <text x="189" y="38" text-anchor="middle" fill="var(--accent)" font-size="13.5" font-weight="700" class="mono">${S.pick('Isolated FBD 1', '隔離體圖 1')}: ${title1}</text>
      <rect x="${c1 - 36}" y="${cy - 26}" width="72" height="52" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
      <text x="${c1}" y="${cy + 5}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700" class="mono">m₁</text>
      ${body1Arrows}

      <rect x="380" y="16" width="342" height="252" rx="8" fill="var(--panel)" fill-opacity="0.45" stroke="var(--rule)" stroke-dasharray="5 3"/>
      <text x="551" y="38" text-anchor="middle" fill="var(--accent)" font-size="13.5" font-weight="700" class="mono">${S.pick('Isolated FBD 2', '隔離體圖 2')}: ${title2}</text>
      <rect x="${c2 - 36}" y="${cy - 26}" width="72" height="52" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
      <text x="${c2}" y="${cy + 5}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700" class="mono">m₂</text>
      ${body2Arrows}
    `;
  }

  function renderSystemView(res) {
    const shift = Math.max(-95, Math.min(95, state.disp * 32));
    if (res.mode === 'contact' || res.mode === 'string') {
      const groundY = 222;
      const w1 = 68 + res.m1 * 3.5;
      const w2 = 68 + res.m2 * 3.5;
      const gap = res.mode === 'contact' ? 0 : 72;
      const totalW = w1 + w2 + gap;
      const startX = 370 - totalW / 2 + shift;
      const b1x = startX;
      const b2x = startX + w1 + gap;
      const cy = groundY - 32;

      const loopX = b1x - 16;
      const loopW = totalW + 32;

      let arrows = '';
      if (res.mode === 'contact') {
        if (res.pushSide === 'left' && res.force > 0) {
          arrows += S.svgArrow(b1x - 86, cy, b1x, cy, { color: 'var(--vec-applied)', label: `F=${S.fmt(res.force, 1)}N`, labelDx: -10, labelDy: -14, labelAnchor: 'end' });
        } else if (res.pushSide === 'right' && res.force > 0) {
          arrows += S.svgArrow(b2x + w2 + 86, cy, b2x + w2, cy, { color: 'var(--vec-applied)', label: `F=${S.fmt(res.force, 1)}N`, labelDx: 10, labelDy: -14, labelAnchor: 'start' });
        }
      } else {
        arrows += `<line x1="${(b1x + w1).toFixed(1)}" y1="${cy}" x2="${b2x.toFixed(1)}" y2="${cy}" stroke="var(--vec-tension)" stroke-width="3.2"/>`;
        if (res.force > 0) {
          arrows += S.svgArrow(b2x + w2, cy, b2x + w2 + 86, cy, { color: 'var(--vec-applied)', label: `F=${S.fmt(res.force, 1)}N`, labelDx: 4, labelDy: -14, labelAnchor: 'start' });
        }
      }

      if (res.fTotal > 0.05 && res.moving) {
        const dirF = res.mode === 'contact' && res.pushSide === 'right' ? 1 : -1;
        const fx = 370 + shift;
        arrows += S.svgArrow(fx, groundY - 2, fx + dirF * 74, groundY - 2, {
          color: 'var(--vec-friction)',
          label: `f_total=${S.fmt(res.fTotal, 1)}N`,
          labelDx: 0,
          labelDy: 24,
          labelAnchor: 'middle',
        });
      }

      if (res.a > 0.02) {
        const dirA = res.mode === 'contact' && res.pushSide === 'right' ? -1 : 1;
        arrows += S.svgArrow(370 + shift, 54, 370 + shift + dirA * 85, 54, {
          color: 'var(--vec-acc)',
          dashed: true,
          label: `a = ${S.fmt(res.a, 2)} m/s²`,
          labelDx: dirA * 8,
          labelDy: 5,
          labelAnchor: dirA > 0 ? 'start' : 'end',
        });
      }

      return `
        <rect x="0" y="0" width="740" height="285" fill="var(--surface)"/>
        <rect x="24" y="${groundY}" width="692" height="40" fill="var(--panel)"/>
        <line x1="24" y1="${groundY}" x2="716" y2="${groundY}" stroke="var(--ink)" stroke-width="2.2"/>

        <!-- Dashed System Boundary -->
        <rect x="${loopX.toFixed(1)}" y="${groundY - 94}" width="${loopW.toFixed(1)}" height="106" rx="14"
          fill="var(--accent)" fill-opacity="0.06" stroke="var(--accent)" stroke-width="2" stroke-dasharray="7 4"/>
        <text x="${(loopX + loopW / 2).toFixed(1)}" y="${groundY - 102}" text-anchor="middle" fill="var(--accent)" font-size="12.5" font-weight="700">
          ${S.pick('System boundary (internal force cancels): M =', '整體系統框（內力互相抵銷）：總質量 =')} ${res.totalMass.toFixed(1)} kg
        </text>

        <rect x="${b1x.toFixed(1)}" y="${groundY - 64}" width="${w1.toFixed(1)}" height="64" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2.2"/>
        <text x="${(b1x + w1 / 2).toFixed(1)}" y="${cy + 5}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700" class="mono">m₁=${res.m1.toFixed(1)}</text>

        <rect x="${b2x.toFixed(1)}" y="${groundY - 64}" width="${w2.toFixed(1)}" height="64" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2.2"/>
        <text x="${(b2x + w2 / 2).toFixed(1)}" y="${cy + 5}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700" class="mono">m₂=${res.m2.toFixed(1)}</text>

        ${arrows}
      `;
    }

    if (res.layout === 'table') {
      const tableY = 128;
      const pulleyX = 486;
      const pulleyY = 114;
      const m1x = Math.max(95, Math.min(390, 235 + state.disp * 34));
      const m2y = Math.max(155, Math.min(238, 172 + state.disp * 34));

      return `
        <rect x="0" y="0" width="740" height="285" fill="var(--surface)"/>
        <!-- Table -->
        <rect x="50" y="${tableY}" width="420" height="122" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>
        <circle cx="${pulleyX}" cy="${pulleyY}" r="14" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2.5"/>
        <line x1="470" y1="${tableY}" x2="${pulleyX}" y2="${pulleyY}" stroke="var(--ink)" stroke-width="3"/>

        <!-- String -->
        <line x1="${m1x + 42}" y1="${tableY - 26}" x2="${pulleyX}" y2="${pulleyY - 14}" stroke="var(--vec-tension)" stroke-width="2.6"/>
        <line x1="${pulleyX + 14}" y1="${pulleyY}" x2="${pulleyX + 14}" y2="${m2y}" stroke="var(--vec-tension)" stroke-width="2.6"/>

        <!-- Trolley m1 -->
        <rect x="${(m1x - 42).toFixed(1)}" y="${tableY - 52}" width="84" height="44" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        <circle cx="${(m1x - 24).toFixed(1)}" cy="${tableY - 5}" r="5" fill="var(--ink)"/>
        <circle cx="${(m1x + 24).toFixed(1)}" cy="${tableY - 5}" r="5" fill="var(--ink)"/>
        <text x="${m1x.toFixed(1)}" y="${tableY - 25}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700" class="mono">m₁=${res.m1.toFixed(1)}</text>

        <!-- Hanging m2 -->
        <rect x="${pulleyX - 14}" y="${m2y.toFixed(1)}" width="56" height="44" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${pulleyX + 14}" y="${(m2y + 27).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700" class="mono">m₂=${res.m2.toFixed(1)}</text>

        ${res.f1 > 0.05 ? S.svgArrow(m1x, tableY - 2, m1x - 58, tableY - 2, { color: 'var(--vec-friction)', label: `f₁=${S.fmt(res.f1, 1)}N`, labelDx: -6, labelDy: 22, labelAnchor: 'end', fontSize: 11.5 }) : ''}
        ${S.svgArrow(pulleyX + 14, m2y + 44, pulleyX + 14, m2y + 84, { color: 'var(--vec-weight)', label: `m₂g=${S.fmt(res.w2, 1)}N`, labelDx: 10, labelDy: -10, labelAnchor: 'start', fontSize: 11.5 })}
        ${res.held ? `<rect x="${m1x - 66}" y="${tableY - 46}" width="18" height="44" rx="2" fill="var(--bad)"/><text x="${m1x - 76}" y="${tableY - 20}" text-anchor="end" fill="var(--bad)" font-size="12" font-weight="700">${S.pick('HELD', '已鎖定')}</text>` : ''}
        ${!res.held && res.a > 0.02 ? S.svgArrow(m1x, 42, m1x + 76, 42, { color: 'var(--vec-acc)', dashed: true, label: `a = ${S.fmt(res.a, 2)} m/s²`, labelDx: 8, labelDy: 4, labelAnchor: 'start' }) : ''}
      `;
    }

    // Atwood machine system view
    const px = 370, py = 54, rP = 20;
    const shiftY = Math.max(-55, Math.min(55, state.disp * 32));
    const y1 = 152 - shiftY;
    const y2 = 152 + shiftY;
    return `
      <rect x="0" y="0" width="740" height="285" fill="var(--surface)"/>
      <rect x="260" y="16" width="220" height="12" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="1.6"/>
      <line x1="${px}" y1="28" x2="${px}" y2="${py}" stroke="var(--ink)" stroke-width="3.5"/>
      <circle cx="${px}" cy="${py}" r="${rP}" fill="var(--panel)" stroke="var(--ink)" stroke-width="2.5"/>

      <line x1="${px - rP}" y1="${py}" x2="${px - rP}" y2="${y1.toFixed(1)}" stroke="var(--vec-tension)" stroke-width="2.8"/>
      <line x1="${px + rP}" y1="${py}" x2="${px + rP}" y2="${y2.toFixed(1)}" stroke="var(--vec-tension)" stroke-width="2.8"/>

      <rect x="${px - rP - 34}" y="${y1.toFixed(1)}" width="68" height="48" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
      <text x="${px - rP}" y="${(y1 + 29).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700" class="mono">m₁=${res.m1.toFixed(1)}</text>

      <rect x="${px + rP - 34}" y="${y2.toFixed(1)}" width="68" height="48" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
      <text x="${px + rP}" y="${(y2 + 29).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700" class="mono">m₂=${res.m2.toFixed(1)}</text>

      ${S.svgArrow(px - rP, y1 + 48, px - rP, y1 + 88, { color: 'var(--vec-weight)', label: `m₁g=${S.fmt(res.w1, 1)}N`, labelDx: -10, labelDy: -8, labelAnchor: 'end', fontSize: 11.5 })}
      ${S.svgArrow(px + rP, y2 + 48, px + rP, y2 + 88, { color: 'var(--vec-weight)', label: `m₂g=${S.fmt(res.w2, 1)}N`, labelDx: 10, labelDy: -8, labelAnchor: 'start', fontSize: 11.5 })}
    `;
  }

  function renderComparator(res) {
    const padL = 175, maxBar = 470;
    let rows = [];
    if (res.mode === 'pulley') {
      els.compTitle.textContent = S.pick('Why Tension T ≠ Hanging Weight m₂g', '為何繩張力 T 不等於 m₂g？');
      const refMax = Math.max(res.w2, res.tension, 10);
      rows = [
        [S.pick('Hanging weight m₂g', '懸垂重量 m₂g'), res.w2, refMax, 'var(--vec-weight)'],
        [S.pick('String tension T', '繩張力 T'), res.tension, refMax, 'var(--vec-tension)'],
      ];
    } else if (res.mode === 'contact') {
      els.compTitle.textContent = S.pick('Push Left vs Push Right (Same a, Different N)', '從左推 vs 從右推（加速度相同，接觸力 N 不同）');
      const alt = M.evaluateContact({ m1: state.m1, m2: state.m2, force: state.force, muK: state.muK, pushSide: state.pushSide === 'left' ? 'right' : 'left' });
      const refMax = Math.max(res.force, res.internalForce, alt.internalForce, 10);
      rows = [
        [S.pick(`Current N (push ${state.pushSide})`, `目前 N（從${state.pushSide === 'left' ? '左' : '右'}推）`), res.internalForce, refMax, 'var(--vec-tension)'],
        [S.pick(`Flipped N (push ${state.pushSide === 'left' ? 'right' : 'left'})`, `反向 N（從${state.pushSide === 'left' ? '右' : '左'}推）`), alt.internalForce, refMax, 'var(--muted)'],
      ];
    } else {
      els.compTitle.textContent = S.pick('External Pull F vs Internal Tension T', '外拉力 F 與繩張力 T 的比例');
      const refMax = Math.max(res.force, 10);
      rows = [
        [S.pick('External pull F', '外拉力 F'), res.force, refMax, 'var(--vec-applied)'],
        [S.pick('Internal tension T', '繩張力 T'), res.tension, refMax, 'var(--vec-tension)'],
      ];
    }

    els.compChart.innerHTML = `<rect x="0" y="0" width="740" height="120" fill="var(--surface)"/>` +
      rows.map(([label, val, maxVal, color], i) => {
        const y = 24 + i * 48;
        const bw = Math.max(4, (val / maxVal) * maxBar);
        return `
          <text x="${padL - 12}" y="${y + 20}" text-anchor="end" fill="var(--ink)" font-size="13" font-weight="600">${S.esc(label)}</text>
          <rect x="${padL}" y="${y + 4}" width="${maxBar}" height="24" rx="4" fill="var(--panel)" stroke="var(--rule)"/>
          <rect x="${padL}" y="${y + 4}" width="${bw.toFixed(1)}" height="24" rx="4" fill="${color}" fill-opacity="0.85"/>
          <text x="${padL + bw + 8}" y="${y + 21}" fill="var(--ink)" font-size="13" font-weight="700" class="mono">${S.fmt(val, 1)} N</text>
        `;
      }).join('');
  }

  function renderAll() {
    els.modeContact.setAttribute('aria-pressed', String(state.mode === 'contact'));
    els.modeString.setAttribute('aria-pressed', String(state.mode === 'string'));
    els.modePulley.setAttribute('aria-pressed', String(state.mode === 'pulley'));
    els.forceControl.hidden = state.mode === 'pulley';
    els.contactExtra.hidden = state.mode !== 'contact';
    els.pulleyExtra.hidden = state.mode !== 'pulley';
    els.muControl.hidden = state.mode === 'pulley' && state.pulleyLayout === 'atwood';

    renderViewBar();
    const res = compute();
    renderLegend(res);

    if (res.mode === 'contact') {
      els.sceneTitle.textContent = S.pick('Two Blocks in Contact', '緊貼並排木塊');
      els.statusBanner.className = res.moving ? 'status-banner ok' : 'status-banner warn';
      els.statusBanner.textContent = res.moving
        ? S.pick(`Pushing from ${res.pushSide}: system accelerates at ${S.fmt(res.a, 2)} m s⁻²; internal contact force N = ${S.fmt(res.internalForce, 2)} N.`, `從${res.pushSide === 'left' ? '左' : '右'}側施力：系統加速度為 ${S.fmt(res.a, 2)} m s⁻²，木塊間接觸力 N = ${S.fmt(res.internalForce, 2)} N。`)
        : S.pick(`Applied force F ≤ total friction (${S.fmt(res.fTotal, 1)} N) → system remains stationary (a = 0).`, `外力未超過總摩擦力（${S.fmt(res.fTotal, 1)} N），系統保持靜止（a = 0）。`);
    } else if (res.mode === 'string') {
      els.sceneTitle.textContent = S.pick('Two Blocks Linked by a Light String', '輕繩連接的兩個木塊');
      els.statusBanner.className = res.moving ? 'status-banner ok' : 'status-banner warn';
      els.statusBanner.textContent = S.pick(`Whole system accelerates at ${S.fmt(res.a, 2)} m s⁻²; string tension T = ${S.fmt(res.tension, 2)} N (< F).`, `整體加速度為 ${S.fmt(res.a, 2)} m s⁻²；細繩張力 T = ${S.fmt(res.tension, 2)} N（小於外拉力 F）。`);
    } else {
      els.sceneTitle.textContent = res.layout === 'table'
        ? S.pick('Table Trolley & Hanging Mass Pulley', '桌面小車與懸垂重物滑輪系統')
        : S.pick('Atwood Machine', '阿特伍德機');
      els.statusBanner.className = res.held ? 'status-banner warn' : 'status-banner ok';
      if (res.held) {
        els.statusBanner.textContent = S.pick(`System HELD stationary (a = 0) → Tension equals hanging weight T = m₂g = ${S.fmt(res.w2, 2)} N.`, `系統被鎖定靜止（a = 0）→ 繩張力等於懸垂重量 T = m₂g = ${S.fmt(res.w2, 2)} N。`);
      } else if (res.layout === 'table' && res.moving) {
        els.statusBanner.textContent = S.pick(`System released! m₂ accelerates downward at ${S.fmt(res.a, 2)} m s⁻², so T (${S.fmt(res.tension, 2)} N) < m₂g (${S.fmt(res.w2, 2)} N).`, `系統釋放後 m₂ 向下加速（a = ${S.fmt(res.a, 2)} m s⁻²），故繩張力 T（${S.fmt(res.tension, 2)} N）< m₂g（${S.fmt(res.w2, 2)} N）。`);
      } else {
        els.statusBanner.textContent = S.pick(`Acceleration |a| = ${S.fmt(Math.abs(res.a), 2)} m s⁻²; Tension T = ${S.fmt(res.tension, 2)} N.`, `系統加速度 |a| = ${S.fmt(Math.abs(res.a), 2)} m s⁻²；繩張力 T = ${S.fmt(res.tension, 2)} N。`);
      }
    }

    els.apparatus.innerHTML = state.fbdView === 'split' ? renderSplitFBDs(res) : renderSystemView(res);
    renderComparator(res);

    const internalName = res.mode === 'contact' ? S.pick('Contact Force N', '接觸力 N') : S.pick('Tension T', '繩張力 T');
    const internalVal = res.mode === 'contact' ? res.internalForce : res.tension;
    els.readoutStrip.innerHTML = [
      [S.pick('Acceleration a', '加速度 a'), `${S.fmt(Math.abs(res.a), 2)} m s⁻²`, `M = ${res.totalMass.toFixed(1)} kg`],
      [internalName, `${S.fmt(internalVal, 2)} N`, ''],
      [S.pick('Net force on m₁', 'm₁ 所受淨力'), `${S.fmt(res.m1 * Math.abs(res.a), 2)} N`, 'm₁ × a'],
      [S.pick('Net force on m₂', 'm₂ 所受淨力'), `${S.fmt(res.m2 * Math.abs(res.a), 2)} N`, 'm₂ × a'],
    ].map(([l, v, s]) => `
      <div class="kpi"><div class="kpi-label">${S.esc(l)}</div><div class="kpi-val">${S.esc(v)}</div>${s ? `<div class="kpi-sub">${S.esc(s)}</div>` : ''}</div>
    `).join('');

    els.workingBody.innerHTML = `
      <div class="step-math">
        <div class="step-line">1. <b>${S.pick('Whole-system step (internal forces cancel)', '第一步：整體系統法（內力抵銷）')}:</b> ΣF<sub>ext</sub> = (m₁ + m₂) a → <b>a = ${S.fmt(Math.abs(res.a), 2)} m s⁻²</b></div>
        <div class="step-line">2. <b>${S.pick('Isolated FBD step', '第二步：隔離體圖求內力')}:</b> ${internalName} = <b>${S.fmt(internalVal, 2)} N</b></div>
      </div>
    `;
  }

  els.modeContact.addEventListener('click', () => { state.mode = 'contact'; state.playing = false; resetMotion(); setPlayLabel(false); renderAll(); });
  els.modeString.addEventListener('click', () => { state.mode = 'string'; state.playing = false; resetMotion(); setPlayLabel(false); renderAll(); });
  els.modePulley.addEventListener('click', () => { state.mode = 'pulley'; state.playing = false; resetMotion(); setPlayLabel(false); renderAll(); });

  els.m1.addEventListener('input', () => { state.m1 = els.m1.valueAsNumber; resetMotion(); syncOutputs(); renderAll(); });
  els.m2.addEventListener('input', () => { state.m2 = els.m2.valueAsNumber; resetMotion(); syncOutputs(); renderAll(); });
  els.driveForce.addEventListener('input', () => { state.force = els.driveForce.valueAsNumber; resetMotion(); syncOutputs(); renderAll(); });
  els.muK.addEventListener('input', () => { state.muK = els.muK.valueAsNumber; resetMotion(); syncOutputs(); renderAll(); });

  els.flipPush.addEventListener('click', () => {
    state.pushSide = state.pushSide === 'left' ? 'right' : 'left';
    resetMotion();
    renderAll();
  });

  els.layoutTable.addEventListener('click', () => { state.pulleyLayout = 'table'; state.playing = false; resetMotion(); syncOutputs(); setPlayLabel(false); renderAll(); });
  els.layoutAtwood.addEventListener('click', () => { state.pulleyLayout = 'atwood'; state.playing = false; resetMotion(); syncOutputs(); setPlayLabel(false); renderAll(); });
  els.toggleHold.addEventListener('click', () => { state.held = !state.held; if (state.held) { state.playing = false; setPlayLabel(false); } resetMotion(); syncOutputs(); renderAll(); });

  els.viewBar.addEventListener('click', e => {
    const vBtn = e.target.closest('button[data-view]');
    if (vBtn) { state.fbdView = vBtn.dataset.view; renderAll(); return; }
    const pBtn = e.target.closest('button[data-preset]');
    if (pBtn) { state.muK = pBtn.dataset.preset === 'smooth' ? 0 : 0.2; resetMotion(); syncOutputs(); renderAll(); }
  });

  els.play.addEventListener('click', () => {
    state.playing = !state.playing;
    setPlayLabel(state.playing);
  });

  els.reset.addEventListener('click', () => {
    state.playing = false;
    resetMotion();
    setPlayLabel(false);
    renderAll();
  });

  let last = 0;
  function tick(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (state.playing) {
      const res = compute();
      const dir = (res.mode === 'contact' && res.pushSide === 'right') ? -1 : 1;
      const effA = res.mode === 'pulley' && res.layout === 'atwood' ? res.a : dir * res.a;
      if (res.moving && Math.abs(effA) > 1e-4) {
        state.t += dt;
        state.v += effA * dt;
        state.disp += state.v * dt;
        if (Math.abs(state.disp) >= 2.2) {
          state.playing = false;
          setPlayLabel(false);
        }
        renderAll();
      }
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
