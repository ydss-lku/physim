(() => {
  'use strict';

  const M = window.ME04ThirdLawModel;
  const S = window.ME04Shared;
  const byId = id => document.getElementById(id);

  const state = {
    mode: 'explorer',
    scene: 'book',
    explode: 85,
    showPairs: true,
    showBalanced: true,
    selectedForces: ['N_on_book', 'N_on_table'],
    activeCheckpoint: 'book_norm',
    massA: 80,
    massB: 40,
    pushForce: 120,
    playing: false,
    t: 0,
    duration: 0.6,
    maxTime: 2.2,
  };

  const els = {
    modeExplorer: byId('modeExplorer'),
    modePush: byId('modePush'),
    explorerControls: byId('explorerControls'),
    pushControls: byId('pushControls'),
    scenePicker: byId('scenePicker'),
    explode: byId('explode'),
    explodeOut: byId('explodeOut'),
    showPairs: byId('showPairs'),
    showBalanced: byId('showBalanced'),
    clearPick: byId('clearPick'),
    massA: byId('massA'),
    massAOut: byId('massAOut'),
    massB: byId('massB'),
    massBOut: byId('massBOut'),
    pushForce: byId('pushForce'),
    pushForceOut: byId('pushForceOut'),
    play: byId('play'),
    reset: byId('reset'),
    checkpointBar: byId('checkpointBar'),
    statusBanner: byId('statusBanner'),
    sceneTitle: byId('sceneTitle'),
    legendRow: byId('legendRow'),
    apparatus: byId('apparatus'),
    readoutStrip: byId('readoutStrip'),
    explorerDiagCard: byId('explorerDiagCard'),
    classifierBody: byId('classifierBody'),
    pushCharts: byId('pushCharts'),
    forceChart: byId('forceChart'),
    velChart: byId('velChart'),
    workingBody: byId('workingBody'),
    quizBody: byId('quizBody'),
  };

  const QUIZ = [
    {
      en: 'A book rests on a table. Which force forms an action–reaction pair with the Earth’s gravitational pull W on the book?',
      zh: '書本靜置於桌面上。哪一個力與地球對書本的重力 W 構成「作用力與反作用力對」？',
      correct: 2,
      options: [
        { en: 'The normal reaction R by the table on the book', zh: '桌面作用於書本的法向反作用力 R', hintEn: 'R and W both act on the book and are different types (normal vs gravity). They are balanced forces, not an action–reaction pair!', hintZh: 'R 和 W 都作用於書本（同一物體），且性質不同（支持力與重力），它們只是「平衡力」，而非作用力與反作用力對。' },
        { en: 'The downward push N by the book on the table', zh: '書本向下壓桌面的力 N', hintEn: 'That is a contact (normal) force between book and table, not gravity.', hintZh: '書本壓桌面的是法向接觸力，與重力性質不同。' },
        { en: 'The upward gravitational pull W′ by the book on the Earth', zh: '書本向上吸引地球的萬有引力 W′' },
      ],
      explainEn: 'Action–reaction pairs act on DIFFERENT bodies (Book ↔ Earth) and have the SAME nature (both gravitational).',
      explainZh: '作用力與反作用力必須作用於不同物體（書本 ↔ 地球）且屬同一性質（同為萬有引力）。',
    },
    {
      en: 'An 80 kg adult and a 40 kg child stand on frictionless ice and push each other apart. Compare the push forces on them during contact.',
      zh: '80 kg 成人與 40 kg 小孩在無摩擦冰面上互相推開。接觸期間兩人所受的推力大小有何關係？',
      correct: 1,
      options: [
        { en: 'The adult exerts twice as much force on the child.', zh: '成人施予小孩的力是小孩施予成人的兩倍。', hintEn: 'The child accelerates twice as fast ONLY because m_child is half, NOT because the force is larger!', hintZh: '小孩加速度較大只是因為質量較小（a = F/m），並非所受力較大！' },
        { en: 'Both forces have the exact same magnitude at every instant.', zh: '在每一刻，兩人所受的推力大小完全相等。' },
        { en: 'The child exerts more force because they move faster.', zh: '小孩移動較快，故施力較大。', hintEn: 'Newton’s 3rd Law guarantees |F_AB| = |F_BA| regardless of mass or speed.', hintZh: '牛頓第三定律確保無論質量或速率如何，|F_AB| = |F_BA| 恆成立。' },
      ],
      explainEn: 'By Newton’s Third Law, F_A→B and F_B→A are always equal in magnitude and opposite in direction; the 2nd Law (a = F/m) causes the unequal accelerations.',
      explainZh: '根據牛頓第三定律，互推力永遠大小相等、方向相反；加速不同是因為牛頓第二定律 a = F/m。',
    },
    {
      en: 'In a steady tug-of-war, Team A pulls the rope left and Team B pulls right. Which pair is NOT an action–reaction pair?',
      zh: '拔河僵持時，A 隊向左拉繩，B 隊向右拉繩。下列哪一對「不是」作用力與反作用力對？',
      correct: 0,
      options: [
        { en: 'Friction by ground on Team A and friction by ground on Team B', zh: '地面對 A 隊的摩擦力 與 地面對 B 隊的摩擦力' },
        { en: 'Pull by Team A on the rope and pull by the rope on Team A', zh: 'A 隊拉繩的力 與 繩拉 A 隊的力', hintEn: 'These act on different bodies (A ↔ rope) and are the same tension interaction.', hintZh: '這對力作用於不同物體（A 隊 ↔ 繩），屬同一張力互動。' },
        { en: 'Push by Team A’s boots on ground and friction by ground on Team A', zh: 'A 隊鞋底推地面的力 與 地面對 A 隊的摩擦力', hintEn: 'Boots ↔ ground friction is a valid action–reaction pair.', hintZh: '鞋底與地面之間的摩擦屬於同一互動對。' },
      ],
      explainEn: 'Ground→A and Ground→B involve two separate interactions with the ground, not a single mutual interaction between A and B.',
      explainZh: '地面對 A 與地面對 B 涉及兩個不同的接觸互動，並非兩物體之間的直接相互作用力對。',
    },
  ];

  function setPlayLabel(playing) {
    els.play.textContent = playing ? S.pick('Pause', '暫停') : S.pick('Play', '播放');
    window.labControlIcons?.render(els.play);
  }

  function syncOutputs() {
    els.explode.value = state.explode;
    els.explodeOut.textContent = `${state.explode}%`;
    els.massA.value = state.massA;
    els.massAOut.textContent = `${state.massA} kg`;
    els.massB.value = state.massB;
    els.massBOut.textContent = `${state.massB} kg`;
    els.pushForce.value = state.pushForce;
    els.pushForceOut.textContent = `${state.pushForce} N`;
    els.scenePicker.querySelectorAll('button').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.scene === state.scene));
    });
  }

  function renderCheckpoints() {
    const label = S.pick('Quick Compare:', '快速對比：');
    const items = state.mode === 'explorer'
      ? [
          ['book_bal', S.pick('Balanced (W vs R)', '平衡力（W 與 R）')],
          ['book_norm', S.pick('Normal Pair (R vs N)', '接觸力對（R 與 N）')],
          ['book_grav', S.pick("Gravity Pair (W vs W')", "重力對（W 與 W'）")],
          ['tug_trap', S.pick('Tug-of-War Trap', '拔河常見迷思')],
        ]
      : [
          ['ratio_11', S.pick('Equal (60 vs 60 kg)', '同質量 (60 : 60)')],
          ['ratio_21', S.pick('2:1 (80 vs 40 kg)', '二比一 (80 : 40)')],
          ['ratio_31', S.pick('3:1 (90 vs 30 kg)', '三比一 (90 : 30)')],
        ];
    els.checkpointBar.innerHTML = `<span class="checkpoints-label">${label}</span>` +
      items.map(([id, text]) =>
        `<button type="button" data-cp="${id}" aria-pressed="${state.activeCheckpoint === id}">${S.esc(text)}</button>`
      ).join('');
  }

  function applyCheckpoint(id) {
    state.activeCheckpoint = id;
    if (state.mode === 'explorer') {
      state.explode = 90;
      if (id === 'book_bal') {
        state.scene = 'book';
        state.selectedForces = ['W_on_book', 'N_on_book'];
      } else if (id === 'book_norm') {
        state.scene = 'book';
        state.selectedForces = ['N_on_book', 'N_on_table'];
      } else if (id === 'book_grav') {
        state.scene = 'book';
        state.selectedForces = ['W_on_book', 'W_on_earth'];
      } else if (id === 'tug_trap') {
        state.scene = 'tug';
        state.selectedForces = ['f_floor_A', 'f_floor_B'];
      }
    } else {
      state.t = 0;
      if (id === 'ratio_11') { state.massA = 60; state.massB = 60; }
      if (id === 'ratio_21') { state.massA = 80; state.massB = 40; }
      if (id === 'ratio_31') { state.massA = 90; state.massB = 30; }
      state.playing = true;
      setPlayLabel(true);
    }
    syncOutputs();
    renderAll();
  }

  function renderExplorer() {
    els.sceneTitle.textContent = S.pick('Exploded FBD Explorer (Click any 2 arrows to test)', '分離隔離體圖（點擊任意兩個力箭號測試）');
    els.legendRow.innerHTML = [
      ['--vec-normal', S.pick('Normal / Tension', '法向力 / 張力'), false],
      ['--vec-weight', S.pick('Gravity', '萬有引力'), false],
      ['--vec-friction', S.pick('Friction', '摩擦力'), false],
      ['--accent', S.pick('Action–Reaction link', '作用力－反作用力連線'), true],
    ].map(([c, l, d]) =>
      `<span class="legend-item"><span class="legend-swatch ${d ? 'dashed' : ''}" style="color:var(${c})${d ? '' : `;background:var(${c})`}"></span>${S.esc(l)}</span>`
    ).join('');

    const sep = state.explode / 100;
    const isSelected = id => state.selectedForces.includes(id);
    const sceneForces = M.SCENES[state.scene].forces;
    const forceLabel = f => S.pick(f.labelEn, f.labelZh);

    // Build scene positions and force endpoints cleanly
    let bodiesSvg = '';
    const anchors = {}; // forceId -> { x1, y1, x2, y2, midX, midY, color, labelOpts }

    if (state.scene === 'book') {
      const bx = 370 - sep * 238;
      const by = 122 + sep * 24;
      const tx = 370;
      const ty = 140 + sep * 8;
      const ex = 370 + sep * 238;
      const ey = 204;

      bodiesSvg = `
        ${sep > 0.25 && !state.showBalanced ? `<rect x="${(bx - 90).toFixed(1)}" y="38" width="180" height="224" rx="8" fill="none" stroke="var(--rule)" stroke-dasharray="4 3"/>` : ''}
        <rect x="${(bx - 48).toFixed(1)}" y="${(by - 18).toFixed(1)}" width="96" height="36" rx="4" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${bx.toFixed(1)}" y="${(by + 5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700">${S.pick('Book', '書本')}</text>

        ${sep > 0.25 ? `<rect x="${(tx - 86).toFixed(1)}" y="${(ty - 22).toFixed(1)}" width="172" height="122" rx="8" fill="none" stroke="var(--rule)" stroke-dasharray="4 3"/>` : ''}
        <rect x="${(tx - 72).toFixed(1)}" y="${ty.toFixed(1)}" width="144" height="16" rx="3" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>
        <line x1="${(tx - 54).toFixed(1)}" y1="${(ty + 16).toFixed(1)}" x2="${(tx - 54).toFixed(1)}" y2="${(ty + 52).toFixed(1)}" stroke="var(--ink)" stroke-width="4"/>
        <line x1="${(tx + 54).toFixed(1)}" y1="${(ty + 16).toFixed(1)}" x2="${(tx + 54).toFixed(1)}" y2="${(ty + 52).toFixed(1)}" stroke="var(--ink)" stroke-width="4"/>
        <text x="${tx.toFixed(1)}" y="${(ty + 12).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="11.5" font-weight="700">${S.pick('Table', '桌面')}</text>

        ${sep > 0.25 ? `<rect x="${(ex - 88).toFixed(1)}" y="${(ey - 86).toFixed(1)}" width="176" height="124" rx="8" fill="none" stroke="var(--rule)" stroke-dasharray="4 3"/>` : ''}
        <path d="M${(ex - 70).toFixed(1)} ${(ey + 18).toFixed(1)} Q${ex.toFixed(1)} ${(ey - 18).toFixed(1)} ${(ex + 70).toFixed(1)} ${(ey + 18).toFixed(1)} Z" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${ex.toFixed(1)}" y="${(ey + 13).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">${S.pick('Earth', '地球')}</text>
      `;

      if (state.showBalanced && sep > 0.2) {
        bodiesSvg += `<rect x="${(bx - 90).toFixed(1)}" y="38" width="180" height="224" rx="8" fill="var(--ok)" fill-opacity="0.06" stroke="var(--ok)" stroke-width="1.5"/>
          <text x="${bx.toFixed(1)}" y="255" text-anchor="middle" fill="var(--ok)" font-size="10.5" font-weight="700">${S.pick('Balanced on Book', '書本上的平衡力')}</text>`;
      }

      anchors.N_on_book = { x1: bx, y1: by - 18, x2: bx, y2: by - 64, color: 'var(--vec-normal)', labelDx: 0, labelDy: -12, labelAnchor: 'middle' };
      anchors.W_on_book = { x1: bx, y1: by + 18, x2: bx, y2: by + 64, color: 'var(--vec-weight)', labelDx: 0, labelDy: 20, labelAnchor: 'middle' };
      anchors.N_on_table = { x1: tx, y1: ty + 16, x2: tx, y2: ty + 60, color: 'var(--vec-normal)', labelDx: 0, labelDy: 20, labelAnchor: 'middle' };
      anchors.W_on_earth = { x1: ex, y1: ey, x2: ex, y2: ey - 52, color: 'var(--vec-weight)', labelDx: 0, labelDy: -12, labelAnchor: 'middle' };
    } else if (state.scene === 'hanging') {
      const bx = 370 - sep * 238;
      const by = 148;
      const sx = 370;
      const sy = 126;
      const ex = 370 + sep * 238;
      const ey = 204;

      bodiesSvg = `
        <rect x="44" y="12" width="652" height="12" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="1.5"/>
        ${sep > 0.25 && !state.showBalanced ? `<rect x="${(bx - 90).toFixed(1)}" y="38" width="180" height="224" rx="8" fill="none" stroke="var(--rule)" stroke-dasharray="4 3"/>` : ''}
        <rect x="${(bx - 44).toFixed(1)}" y="${(by - 22).toFixed(1)}" width="88" height="44" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${bx.toFixed(1)}" y="${(by + 5).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700">${S.pick('Block', '木塊')}</text>

        ${sep > 0.25 ? `<rect x="${(sx - 86).toFixed(1)}" y="78" width="172" height="148" rx="8" fill="none" stroke="var(--rule)" stroke-dasharray="4 3"/>` : ''}
        <line x1="${sx.toFixed(1)}" y1="24" x2="${sx.toFixed(1)}" y2="${(sy - 7).toFixed(1)}" stroke="var(--vec-tension)" stroke-width="4"/>
        <circle cx="${sx.toFixed(1)}" cy="${sy.toFixed(1)}" r="7" fill="var(--surface)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${(sx + 16).toFixed(1)}" y="${(sy - 4).toFixed(1)}" text-anchor="start" fill="var(--ink)" font-size="12.5" font-weight="700">${S.pick('String', '細繩')}</text>

        ${sep > 0.25 ? `<rect x="${(ex - 88).toFixed(1)}" y="${(ey - 86).toFixed(1)}" width="176" height="124" rx="8" fill="none" stroke="var(--rule)" stroke-dasharray="4 3"/>` : ''}
        <path d="M${(ex - 70).toFixed(1)} ${(ey + 18).toFixed(1)} Q${ex.toFixed(1)} ${(ey - 18).toFixed(1)} ${(ex + 70).toFixed(1)} ${(ey + 18).toFixed(1)} Z" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${ex.toFixed(1)}" y="${(ey + 13).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">${S.pick('Earth', '地球')}</text>
      `;

      if (state.showBalanced && sep > 0.2) {
        bodiesSvg += `<rect x="${(bx - 90).toFixed(1)}" y="38" width="180" height="224" rx="8" fill="var(--ok)" fill-opacity="0.06" stroke="var(--ok)" stroke-width="1.5"/>
          <text x="${bx.toFixed(1)}" y="255" text-anchor="middle" fill="var(--ok)" font-size="10.5" font-weight="700">${S.pick('Balanced on Block', '木塊上的平衡力')}</text>`;
      }

      anchors.T_on_block = { x1: bx, y1: by - 22, x2: bx, y2: by - 66, color: 'var(--vec-tension)', labelDx: 0, labelDy: -12, labelAnchor: 'middle' };
      anchors.W_on_block = { x1: bx, y1: by + 22, x2: bx, y2: by + 66, color: 'var(--vec-weight)', labelDx: 0, labelDy: 20, labelAnchor: 'middle' };
      anchors.T_on_string = { x1: sx, y1: sy + 7, x2: sx, y2: sy + 56, color: 'var(--vec-tension)', labelDx: 0, labelDy: 20, labelAnchor: 'middle' };
      anchors.W_on_earth = { x1: ex, y1: ey, x2: ex, y2: ey - 52, color: 'var(--vec-weight)', labelDx: 0, labelDy: -12, labelAnchor: 'middle' };
    } else {
      // Tug of war
      const ax = 265 - sep * 125;
      const bx = 475 + sep * 125;
      const py = 112;
      const fy = 186 + sep * 48;

      bodiesSvg = `
        <line x1="${(ax + 40).toFixed(1)}" y1="${py}" x2="${(bx - 40).toFixed(1)}" y2="${py}" stroke="var(--muted)" stroke-width="2" stroke-dasharray="5 4"/>
        <rect x="336" y="${py - 12}" width="68" height="24" rx="4" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.5"/>
        <text x="370" y="${py + 4}" text-anchor="middle" fill="var(--ink)" font-size="11" font-weight="700">${S.pick('Rope', '繩索')}</text>

        <rect x="${(ax - 42).toFixed(1)}" y="${py - 32}" width="84" height="64" rx="8" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${ax.toFixed(1)}" y="${py + 5}" text-anchor="middle" fill="var(--ink)" font-size="15" font-weight="700">${S.pick('Team A', 'A 隊')}</text>

        <rect x="${(bx - 42).toFixed(1)}" y="${py - 32}" width="84" height="64" rx="8" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${bx.toFixed(1)}" y="${py + 5}" text-anchor="middle" fill="var(--ink)" font-size="15" font-weight="700">${S.pick('Team B', 'B 隊')}</text>

        <rect x="40" y="${fy.toFixed(1)}" width="660" height="28" rx="4" fill="var(--panel)" stroke="var(--ink)" stroke-width="1.8"/>
        <text x="370" y="${(fy + 19).toFixed(1)}" text-anchor="middle" fill="var(--ink)" font-size="12.5" font-weight="700">${S.pick('Rough Floor', '粗糙地面')}</text>
      `;

      if (state.showBalanced && sep > 0.2) {
        bodiesSvg += `
          <rect x="${(ax - 98).toFixed(1)}" y="${py - 48}" width="196" height="114" rx="6" fill="var(--ok)" fill-opacity="0.06" stroke="var(--ok)" stroke-width="1.4"/>
          <rect x="${(bx - 98).toFixed(1)}" y="${py - 48}" width="196" height="114" rx="6" fill="var(--ok)" fill-opacity="0.06" stroke="var(--ok)" stroke-width="1.4"/>
        `;
      }

      anchors.F_B_on_A = { x1: ax + 42, y1: py - 8, x2: ax + 96, y2: py - 8, color: 'var(--vec-tension)', labelDx: 0, labelDy: -14, labelAnchor: 'middle' };
      anchors.f_floor_A = { x1: ax - 14, y1: py + 32, x2: ax - 76, y2: py + 32, color: 'var(--vec-friction)', labelDx: 0, labelDy: 20, labelAnchor: 'middle' };
      anchors.F_A_on_B = { x1: bx - 42, y1: py - 8, x2: bx - 96, y2: py - 8, color: 'var(--vec-tension)', labelDx: 0, labelDy: -14, labelAnchor: 'middle' };
      anchors.f_floor_B = { x1: bx + 14, y1: py + 32, x2: bx + 76, y2: py + 32, color: 'var(--vec-friction)', labelDx: 0, labelDy: 20, labelAnchor: 'middle' };
      anchors.f_A_on_floor = { x1: ax - 14, y1: fy + 2, x2: ax + 56, y2: fy + 2, color: 'var(--vec-friction)', labelDx: 10, labelDy: 20, labelAnchor: 'start' };
      anchors.f_B_on_floor = { x1: bx + 14, y1: fy + 2, x2: bx - 56, y2: fy + 2, color: 'var(--vec-friction)', labelDx: -10, labelDy: 20, labelAnchor: 'end' };
    }

    // Draw action-reaction connectors between mutual pairs
    let linksSvg = '';
    if (state.showPairs) {
      const byPair = new Map();
      for (const f of sceneForces) {
        if (!byPair.has(f.pairId)) byPair.set(f.pairId, []);
        byPair.get(f.pairId).push(f);
      }
      for (const pair of byPair.values()) {
        if (pair.length === 2) {
          const a1 = anchors[pair[0].id];
          const a2 = anchors[pair[1].id];
          const m1x = (a1.x1 + a1.x2) / 2;
          const m1y = (a1.y1 + a1.y2) / 2;
          const m2x = (a2.x1 + a2.x2) / 2;
          const m2y = (a2.y1 + a2.y2) / 2;
          const cx = (m1x + m2x) / 2;
          const cy = Math.abs(m2x - m1x) > 300
            ? Math.max(m1y, m2y) + 195
            : Math.min(m1y, m2y) - 28;
          linksSvg += `<path d="M${m1x.toFixed(1)} ${m1y.toFixed(1)} Q${cx.toFixed(1)} ${cy.toFixed(1)} ${m2x.toFixed(1)} ${m2y.toFixed(1)}"
            fill="none" stroke="var(--accent)" stroke-width="1.8" stroke-dasharray="6 4" opacity="0.72"/>`;
        }
      }
    }

    let arrowsSvg = '';
    for (const f of sceneForces) {
      const a = anchors[f.id];
      arrowsSvg += S.svgArrow(a.x1, a.y1, a.x2, a.y2, {
        color: a.color,
        label: forceLabel(f),
        labelDx: a.labelDx,
        labelDy: a.labelDy,
        labelAnchor: a.labelAnchor,
        fontSize: 11.5,
        forceId: f.id,
        selected: isSelected(f.id),
      });
    }

    els.apparatus.innerHTML = `
      <rect x="0" y="0" width="740" height="310" fill="var(--surface)"/>
      ${bodiesSvg}
      ${linksSvg}
      ${arrowsSvg}
    `;

    // Diagnostic pair classifier
    const result = state.selectedForces.length === 2
      ? M.classifyPair(state.scene, state.selectedForces[0], state.selectedForces[1])
      : null;

    if (!result) {
      els.statusBanner.className = 'status-banner';
      els.statusBanner.textContent = S.pick(
        `Selected ${state.selectedForces.length}/2 forces. Click any two force arrows above to test whether they form an Action–Reaction pair.`,
        `已選取 ${state.selectedForces.length}/2 個力。請點擊上方任意兩個力箭號，檢驗它們是否構成作用力與反作用力對。`
      );
      els.classifierBody.innerHTML = `<p style="margin:0;color:var(--muted)">${S.pick('Click two force arrows on the diagram (or use the Quick Compare buttons above).', '點擊示意圖上兩個力箭號（或按上方「快速對比」按鈕）。')}</p>`;
    } else {
      const okTag = v => v ? `<span style="color:var(--ok);font-weight:700">✓ ${S.pick('Yes', '是')}</span>` : `<span style="color:var(--bad);font-weight:700">✗ ${S.pick('No', '否')}</span>`;
      if (result.relation === 'action-reaction') {
        els.statusBanner.className = 'status-banner ok';
        els.statusBanner.textContent = S.pick(
          `Action–Reaction Pair! ${result.f1.labelEn} and ${result.f2.labelEn} are equal, opposite, same nature, and act on DIFFERENT bodies.`,
          `作用力與反作用力對！${result.f1.labelZh} 與 ${result.f2.labelZh} 大小相等、方向相反、性質相同，並作用於不同物體。`
        );
      } else if (result.relation === 'balanced') {
        els.statusBanner.className = 'status-banner warn';
        els.statusBanner.textContent = S.pick(
          `Balanced Forces (NOT Action–Reaction)! Both forces act on the SAME body (${result.f1.body}) and have different natures.`,
          `平衡力（並非作用力與反作用力）！兩個力都作用於同一物體，且屬於不同性質的力。`
        );
      } else {
        els.statusBanner.className = 'status-banner bad';
        els.statusBanner.textContent = S.pick(
          `Neither an action–reaction pair nor a balanced pair — they do not share a single mutual interaction between two objects.`,
          `既不是作用力與反作用力對，也不是平衡力——它們並非同一對物體之間的直接相互作用。`
        );
      }

      els.classifierBody.innerHTML = `
        <div class="readout-strip">
          <div class="kpi"><div class="kpi-label">${S.pick('1. Equal magnitude', '1. 大小相等')}</div><div class="kpi-val">${okTag(result.sameMagnitude)}</div></div>
          <div class="kpi"><div class="kpi-label">${S.pick('2. Opposite direction', '2. 方向相反')}</div><div class="kpi-val">${okTag(result.oppositeDirection)}</div></div>
          <div class="kpi"><div class="kpi-label">${S.pick('3. Same nature', '3. 性質相同')}</div><div class="kpi-val">${okTag(result.sameNature)}</div></div>
          <div class="kpi"><div class="kpi-label">${S.pick('4. Different bodies (same pair)', '4. 不同物體（同一互動對）')}</div><div class="kpi-val">${okTag(result.differentBodies && result.mutualInteraction)}</div></div>
        </div>
      `;
    }

    els.readoutStrip.innerHTML = `
      <div class="kpi"><div class="kpi-label">${S.pick('Selected Force 1', '已選取力 1')}</div><div class="kpi-val" style="font-size:1rem">${S.esc(state.selectedForces[0] ? S.pick(sceneForces.find(f=>f.id===state.selectedForces[0])?.labelEn || '—', sceneForces.find(f=>f.id===state.selectedForces[0])?.labelZh || '—') : '—')}</div></div>
      <div class="kpi"><div class="kpi-label">${S.pick('Selected Force 2', '已選取力 2')}</div><div class="kpi-val" style="font-size:1rem">${S.esc(state.selectedForces[1] ? S.pick(sceneForces.find(f=>f.id===state.selectedForces[1])?.labelEn || '—', sceneForces.find(f=>f.id===state.selectedForces[1])?.labelZh || '—') : '—')}</div></div>
      <div class="kpi"><div class="kpi-label">${S.pick('Classification', '分類結果')}</div><div class="kpi-val">${result ? (result.relation === 'action-reaction' ? S.pick('Action–Reaction', '作用與反作用') : (result.relation === 'balanced' ? S.pick('Balanced Forces', '平衡力') : S.pick('Neither', '兩者皆非'))) : S.pick('Pick 2 arrows', '請選兩箭號')}</div></div>
    `;

    els.workingBody.innerHTML = `
      <div class="step-math">
        <div class="step-line"><b>${S.pick('Action–Reaction Pair', '作用力與反作用力對')}:</b> ${S.pick('Always acts on TWO DIFFERENT bodies (A ↔ B), same force type, and equal magnitude even during acceleration.', '永遠作用於兩個不同物體（A ↔ B），屬同一力學性質，即使在加速期間大小仍完全相等。')}</div>
        <div class="step-line"><b>${S.pick('Balanced Forces', '平衡力')}:</b> ${S.pick('Act on the SAME body, can have different natures (e.g., gravity W and normal reaction R), and sum to zero only in equilibrium.', '作用於同一物體，性質可以不同（例如重力 W 與支持力 R），只有在靜力或勻速平衡時合力才為零。')}</div>
      </div>
    `;
  }

  function renderPushOff() {
    els.sceneTitle.textContent = S.pick('Unequal-Mass Push-Off on Frictionless Ice', '無摩擦冰面上的不等質量互推');
    els.legendRow.innerHTML = [
      ['--vec-applied', S.pick('Push force F_AB & F_BA', '互推力 F_AB 與 F_BA'), false],
      ['--vec-vel', S.pick('Velocity v', '速度 v'), true],
    ].map(([c, l, d]) =>
      `<span class="legend-item"><span class="legend-swatch ${d ? 'dashed' : ''}" style="color:var(${c})${d ? '' : `;background:var(${c})`}"></span>${S.esc(l)}</span>`
    ).join('');

    const ev = M.evaluatePushOff({
      massA: state.massA,
      massB: state.massB,
      pushForce: state.pushForce,
      duration: state.duration,
      time: state.t,
    });

    els.statusBanner.className = ev.inContact ? 'status-banner ok' : 'status-banner';
    els.statusBanner.textContent = ev.inContact
      ? S.pick(
          `Pushing apart! Twin force gauges BOTH read ${ev.forceMag} N (|F_BA| = |F_AB|), while accelerations differ by mass: a_A = ${S.signed(ev.aA, 2)} m s⁻², a_B = ${S.signed(ev.aB, 2)} m s⁻².`,
          `正在互推！兩邊測力計讀數完全相等（皆為 ${ev.forceMag} N），但因質量不同而產生不同加速度：a_A = ${S.signed(ev.aA, 2)} m s⁻²，a_B = ${S.signed(ev.aB, 2)} m s⁻²。`
        )
      : S.pick(
          `Contact ended (F = 0 N). Both trolleys coast apart at constant velocities: v_A = ${S.signed(ev.vA, 2)} m s⁻¹, v_B = ${S.signed(ev.vB, 2)} m s⁻¹.`,
          `接觸結束（互推力 F = 0 N）。兩架小車各自保持勻速滑行：v_A = ${S.signed(ev.vA, 2)} m s⁻¹，v_B = ${S.signed(ev.vB, 2)} m s⁻¹。`
        );

    const wA = 62 + state.massA * 0.45;
    const wB = 62 + state.massB * 0.45;
    const scaleX = 52;
    const cxA = Math.max(70, 370 - wA / 2 - 6 + ev.xA * scaleX);
    const cxB = Math.min(670, 370 + wB / 2 + 6 + ev.xB * scaleX);
    const groundY = 232;
    const forceLen = ev.inContact ? Math.min(115, 28 + ev.forceMag * 0.35) : 0;

    els.apparatus.innerHTML = `
      <rect x="0" y="0" width="740" height="310" fill="var(--surface)"/>
      <rect x="24" y="${groundY}" width="692" height="28" fill="var(--panel)"/>
      <line x1="24" y1="${groundY}" x2="716" y2="${groundY}" stroke="var(--ink)" stroke-width="2.2"/>
      <line x1="370" y1="45" x2="370" y2="${groundY}" stroke="var(--rule)" stroke-dasharray="4 4"/>
      <text x="370" y="36" text-anchor="middle" fill="var(--muted)" font-size="11.5" class="mono">t = ${state.t.toFixed(2)} s</text>

      <!-- Trolley A -->
      <rect x="${(cxA - wA / 2).toFixed(1)}" y="${groundY - 64}" width="${wA.toFixed(1)}" height="50" rx="6" fill="var(--panel-alt)" stroke="var(--vec-normal)" stroke-width="2.2"/>
      <circle cx="${(cxA - wA * 0.28).toFixed(1)}" cy="${groundY - 7}" r="7" fill="var(--ink)"/>
      <circle cx="${(cxA + wA * 0.28).toFixed(1)}" cy="${groundY - 7}" r="7" fill="var(--ink)"/>
      <text x="${cxA.toFixed(1)}" y="${groundY - 34}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700" class="mono">A: ${state.massA} kg</text>

      <!-- Trolley B -->
      <rect x="${(cxB - wB / 2).toFixed(1)}" y="${groundY - 64}" width="${wB.toFixed(1)}" height="50" rx="6" fill="var(--panel-alt)" stroke="var(--vec-tension)" stroke-width="2.2"/>
      <circle cx="${(cxB - wB * 0.28).toFixed(1)}" cy="${groundY - 7}" r="7" fill="var(--ink)"/>
      <circle cx="${(cxB + wB * 0.28).toFixed(1)}" cy="${groundY - 7}" r="7" fill="var(--ink)"/>
      <text x="${cxB.toFixed(1)}" y="${groundY - 34}" text-anchor="middle" fill="var(--ink)" font-size="14" font-weight="700" class="mono">B: ${state.massB} kg</text>

      <!-- Twin Equal Force Gauges -->
      <rect x="115" y="54" width="165" height="44" rx="6" fill="var(--panel)" stroke="var(--vec-applied)" stroke-width="1.6"/>
      <text x="197" y="72" text-anchor="middle" fill="var(--muted)" font-size="11">${S.pick('Force on A |F_B→A|', 'A 所受推力 |F_B→A|')}</text>
      <text x="197" y="90" text-anchor="middle" fill="var(--vec-applied)" font-size="16" font-weight="700" class="mono">${ev.forceMag.toFixed(0)} N</text>

      <rect x="460" y="54" width="165" height="44" rx="6" fill="var(--panel)" stroke="var(--vec-applied)" stroke-width="1.6"/>
      <text x="542" y="72" text-anchor="middle" fill="var(--muted)" font-size="11">${S.pick('Force on B |F_A→B|', 'B 所受推力 |F_A→B|')}</text>
      <text x="542" y="90" text-anchor="middle" fill="var(--vec-applied)" font-size="16" font-weight="700" class="mono">${ev.forceMag.toFixed(0)} N</text>

      ${forceLen > 0 ? S.svgArrow(cxA - wA / 2, groundY - 40, cxA - wA / 2 - forceLen, groundY - 40, {
        color: 'var(--vec-applied)',
        label: `F_B→A = ${ev.forceMag} N`,
        labelDx: 0,
        labelDy: -16,
        labelAnchor: 'middle',
      }) : ''}
      ${forceLen > 0 ? S.svgArrow(cxB + wB / 2, groundY - 40, cxB + wB / 2 + forceLen, groundY - 40, {
        color: 'var(--vec-applied)',
        label: `F_A→B = ${ev.forceMag} N`,
        labelDx: 0,
        labelDy: -16,
        labelAnchor: 'middle',
      }) : ''}

      ${Math.abs(ev.vA) > 0.02 ? S.svgArrow(cxA, groundY - 82, cxA - Math.min(80, 20 + Math.abs(ev.vA) * 14), groundY - 82, {
        color: 'var(--vec-vel)',
        dashed: true,
        label: `v_A = ${S.signed(ev.vA, 2)} m/s`,
        labelDx: 0,
        labelDy: -14,
        labelAnchor: 'middle',
      }) : ''}
      ${Math.abs(ev.vB) > 0.02 ? S.svgArrow(cxB, groundY - 82, cxB + Math.min(80, 20 + Math.abs(ev.vB) * 14), groundY - 82, {
        color: 'var(--vec-vel)',
        dashed: true,
        label: `v_B = ${S.signed(ev.vB, 2)} m/s`,
        labelDx: 0,
        labelDy: -14,
        labelAnchor: 'middle',
      }) : ''}
    `;

    els.readoutStrip.innerHTML = [
      [S.pick('Force on A', 'A 所受力 F_B→A'), `${S.signed(ev.forceOnA, 0)} N`, ''],
      [S.pick('Force on B', 'B 所受力 F_A→B'), `${S.signed(ev.forceOnB, 0)} N`, S.pick('Strictly equal!', '大小恆相等')],
      [S.pick('Acc a_A vs a_B', '加速度 a_A 與 a_B'), `${S.signed(ev.aA, 2)} / ${S.signed(ev.aB, 2)} m s⁻²`, 'a = F / m'],
      [S.pick('Final v_A vs v_B', '末速度 v_A 與 v_B'), `${S.signed(ev.vA, 2)} / ${S.signed(ev.vB, 2)} m s⁻¹`, ''],
    ].map(([l, v, s]) => `
      <div class="kpi"><div class="kpi-label">${S.esc(l)}</div><div class="kpi-val">${S.esc(v)}</div>${s ? `<div class="kpi-sub">${S.esc(s)}</div>` : ''}</div>
    `).join('');

    renderPushCharts(ev);
    els.workingBody.innerHTML = `
      <div class="step-math">
        <div class="step-line">1. <b>${S.pick('Newton’s 3rd Law', '牛頓第三定律')}:</b> |F<sub>B→A</sub>| = |F<sub>A→B</sub>| = <b>${state.pushForce} N</b> ${S.pick('(during Δt = 0.60 s contact).', '（於接觸時間 Δt = 0.60 s 內）。')}</div>
        <div class="step-line">2. <b>${S.pick('Newton’s 2nd Law', '牛頓第二定律')}:</b> a<sub>A</sub> = −${state.pushForce} / ${state.massA} = <b>${S.fmt(-state.pushForce / state.massA, 2)} m s⁻²</b>; a<sub>B</sub> = +${state.pushForce} / ${state.massB} = <b>+${S.fmt(state.pushForce / state.massB, 2)} m s⁻²</b></div>
        <div class="step-line">3. <b>${S.pick('Speed ratio', '速率比')}:</b> |v<sub>B</sub>| / |v<sub>A</sub>| = m<sub>A</sub> / m<sub>B</sub> = ${state.massA} / ${state.massB} = <b>${(state.massA / state.massB).toFixed(2)}</b></div>
      </div>
    `;
  }

  function renderPushCharts() {
    const padL = 48, padR = 16, padT = 18, padB = 32;
    const w = 380 - padL - padR, h = 205 - padT - padB;
    const sx = t => padL + (t / state.maxTime) * w;

    // Force-time graph
    const maxF = 260;
    const syF = f => padT + h / 2 - (f / maxF) * (h / 2);
    const tC = Math.min(state.t, state.duration);
    const fPointsB = `${sx(0).toFixed(1)},${syF(state.pushForce).toFixed(1)} ${sx(state.duration).toFixed(1)},${syF(state.pushForce).toFixed(1)} ${sx(state.duration).toFixed(1)},${syF(0).toFixed(1)} ${sx(state.maxTime).toFixed(1)},${syF(0).toFixed(1)}`;
    const fPointsA = `${sx(0).toFixed(1)},${syF(-state.pushForce).toFixed(1)} ${sx(state.duration).toFixed(1)},${syF(-state.pushForce).toFixed(1)} ${sx(state.duration).toFixed(1)},${syF(0).toFixed(1)} ${sx(state.maxTime).toFixed(1)},${syF(0).toFixed(1)}`;

    els.forceChart.innerHTML = `
      <rect x="0" y="0" width="380" height="205" fill="var(--surface)"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${syF(0).toFixed(1)}" x2="${padL + w}" y2="${syF(0).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="4 3"/>
      <polyline points="${fPointsB}" fill="none" stroke="var(--vec-tension)" stroke-width="2.4"/>
      <polyline points="${fPointsA}" fill="none" stroke="var(--vec-normal)" stroke-width="2.4"/>
      <line x1="${sx(state.t).toFixed(1)}" y1="${padT}" x2="${sx(state.t).toFixed(1)}" y2="${padT + h}" stroke="var(--action)" stroke-width="1.8"/>
      <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">+${maxF}</text>
      <text x="${padL - 6}" y="${padT + h}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">−${maxF}</text>
      <text x="${sx(tC * 0.5).toFixed(1)}" y="${(syF(state.pushForce) - 6).toFixed(1)}" text-anchor="middle" fill="var(--vec-tension)" font-size="10.5" font-weight="700">F_A→B</text>
      <text x="${sx(tC * 0.5).toFixed(1)}" y="${(syF(-state.pushForce) + 13).toFixed(1)}" text-anchor="middle" fill="var(--vec-normal)" font-size="10.5" font-weight="700">F_B→A</text>
      <text x="${padL + w / 2}" y="196" text-anchor="middle" fill="var(--muted)" font-size="11">t (s)</text>
    `;

    // Velocity-time graph
    const vAEnd = (-state.pushForce / state.massA) * state.duration;
    const vBEnd = (state.pushForce / state.massB) * state.duration;
    const maxV = Math.max(4, Math.ceil(Math.max(Math.abs(vAEnd), Math.abs(vBEnd)) * 1.2));
    const syV = v => padT + h / 2 - (v / maxV) * (h / 2);

    const vPtsB = `${sx(0).toFixed(1)},${syV(0).toFixed(1)} ${sx(state.duration).toFixed(1)},${syV(vBEnd).toFixed(1)} ${sx(state.maxTime).toFixed(1)},${syV(vBEnd).toFixed(1)}`;
    const vPtsA = `${sx(0).toFixed(1)},${syV(0).toFixed(1)} ${sx(state.duration).toFixed(1)},${syV(vAEnd).toFixed(1)} ${sx(state.maxTime).toFixed(1)},${syV(vAEnd).toFixed(1)}`;
    const ev = M.evaluatePushOff({ massA: state.massA, massB: state.massB, pushForce: state.pushForce, duration: state.duration, time: state.t });

    els.velChart.innerHTML = `
      <rect x="0" y="0" width="380" height="205" fill="var(--surface)"/>
      <line x1="${padL}" y1="${padT}" x2="${padL}" y2="${padT + h}" stroke="var(--ink)" stroke-width="1.5"/>
      <line x1="${padL}" y1="${syV(0).toFixed(1)}" x2="${padL + w}" y2="${syV(0).toFixed(1)}" stroke="var(--rule)" stroke-dasharray="4 3"/>
      <polyline points="${vPtsB}" fill="none" stroke="var(--vec-tension)" stroke-width="2.4"/>
      <polyline points="${vPtsA}" fill="none" stroke="var(--vec-normal)" stroke-width="2.4"/>
      <circle cx="${sx(state.t).toFixed(1)}" cy="${syV(ev.vB).toFixed(1)}" r="4.5" fill="var(--vec-tension)"/>
      <circle cx="${sx(state.t).toFixed(1)}" cy="${syV(ev.vA).toFixed(1)}" r="4.5" fill="var(--vec-normal)"/>
      <text x="${padL - 6}" y="${padT + 8}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">+${maxV}</text>
      <text x="${padL - 6}" y="${padT + h}" text-anchor="end" fill="var(--muted)" font-size="10.5" class="mono">−${maxV}</text>
      <text x="${padL + w - 8}" y="${(syV(vBEnd) - 6).toFixed(1)}" text-anchor="end" fill="var(--vec-tension)" font-size="10.5" font-weight="700">v_B</text>
      <text x="${padL + w - 8}" y="${(syV(vAEnd) + 13).toFixed(1)}" text-anchor="end" fill="var(--vec-normal)" font-size="10.5" font-weight="700">v_A</text>
      <text x="${padL + w / 2}" y="196" text-anchor="middle" fill="var(--muted)" font-size="11">t (s)</text>
    `;
  }

  function renderAll() {
    els.modeExplorer.setAttribute('aria-pressed', String(state.mode === 'explorer'));
    els.modePush.setAttribute('aria-pressed', String(state.mode === 'pushoff'));
    els.explorerControls.hidden = state.mode !== 'explorer';
    els.pushControls.hidden = state.mode !== 'pushoff';
    els.explorerDiagCard.hidden = state.mode !== 'explorer';
    els.pushCharts.hidden = state.mode !== 'pushoff';
    renderCheckpoints();
    if (state.mode === 'explorer') renderExplorer();
    else renderPushOff();
  }

  els.modeExplorer.addEventListener('click', () => {
    state.mode = 'explorer';
    state.playing = false;
    state.activeCheckpoint = 'book_norm';
    setPlayLabel(false);
    renderAll();
  });

  els.modePush.addEventListener('click', () => {
    state.mode = 'pushoff';
    state.playing = false;
    state.t = 0;
    state.activeCheckpoint = 'ratio_21';
    setPlayLabel(false);
    renderAll();
  });

  els.scenePicker.addEventListener('click', e => {
    const btn = e.target.closest('button[data-scene]');
    if (!btn) return;
    state.scene = btn.dataset.scene;
    if (state.scene === 'book') state.selectedForces = ['N_on_book', 'N_on_table'];
    if (state.scene === 'hanging') state.selectedForces = ['T_on_block', 'W_on_block'];
    if (state.scene === 'tug') state.selectedForces = ['F_B_on_A', 'F_A_on_B'];
    syncOutputs();
    renderAll();
  });

  els.explode.addEventListener('input', () => {
    state.explode = els.explode.valueAsNumber;
    syncOutputs();
    renderAll();
  });

  els.showPairs.addEventListener('change', () => {
    state.showPairs = els.showPairs.checked;
    renderAll();
  });

  els.showBalanced.addEventListener('change', () => {
    state.showBalanced = els.showBalanced.checked;
    renderAll();
  });

  els.clearPick.addEventListener('click', () => {
    state.selectedForces = [];
    renderAll();
  });

  els.apparatus.addEventListener('click', e => {
    const g = e.target.closest('[data-force-id]');
    if (!g || state.mode !== 'explorer') return;
    const id = g.dataset.forceId;
    if (state.selectedForces.includes(id)) {
      state.selectedForces = state.selectedForces.filter(x => x !== id);
    } else if (state.selectedForces.length >= 2) {
      state.selectedForces = [state.selectedForces[1], id];
    } else {
      state.selectedForces = [...state.selectedForces, id];
    }
    state.activeCheckpoint = '';
    renderAll();
  });

  els.massA.addEventListener('input', () => {
    state.massA = els.massA.valueAsNumber;
    syncOutputs();
    renderAll();
  });

  els.massB.addEventListener('input', () => {
    state.massB = els.massB.valueAsNumber;
    syncOutputs();
    renderAll();
  });

  els.pushForce.addEventListener('input', () => {
    state.pushForce = els.pushForce.valueAsNumber;
    syncOutputs();
    renderAll();
  });

  els.checkpointBar.addEventListener('click', e => {
    const btn = e.target.closest('button[data-cp]');
    if (btn) applyCheckpoint(btn.dataset.cp);
  });

  els.play.addEventListener('click', () => {
    if (state.t >= state.maxTime) state.t = 0;
    state.playing = !state.playing;
    setPlayLabel(state.playing);
  });

  els.reset.addEventListener('click', () => {
    state.playing = false;
    state.t = 0;
    setPlayLabel(false);
    renderAll();
  });

  let last = 0;
  function tick(now) {
    if (!last) last = now;
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    if (state.playing && state.mode === 'pushoff') {
      state.t = Math.min(state.maxTime, state.t + dt);
      if (state.t >= state.maxTime) {
        state.playing = false;
        setPlayLabel(false);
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
