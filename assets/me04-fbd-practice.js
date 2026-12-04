(() => {
  'use strict';

  const M = window.ME04FbdPracticeModel;
  const S = window.ME04Shared;
  const byId = id => document.getElementById(id);

  const state = {
    idx: 0,
    selectedType: 'W',
    selectedDir: 'down',
    selectedMag: 'med',
    placed: [],
    lastResult: null,
    showHint: false,
    revealed: false,
    statuses: {}, // scenarioId -> 'pending' | 'mastered' | 'needs-fix'
    streak: 0,
    attempts: 0,
    passes: 0,
  };

  M.SCENARIOS.forEach(s => { state.statuses[s.id] = 'pending'; });

  const els = {
    scoreBar: byId('scoreBar'),
    typePalette: byId('typePalette'),
    dirPad: byId('dirPad'),
    magPicker: byId('magPicker'),
    addArrow: byId('addArrow'),
    clearAll: byId('clearAll'),
    placedList: byId('placedList'),
    checkBtn: byId('checkBtn'),
    hintBtn: byId('hintBtn'),
    revealBtn: byId('revealBtn'),
    nextBtn: byId('nextBtn'),
    scenarioStrip: byId('scenarioStrip'),
    statusBanner: byId('statusBanner'),
    sceneTitle: byId('sceneTitle'),
    promptText: byId('promptText'),
    legendRow: byId('legendRow'),
    apparatus: byId('apparatus'),
    rulesBody: byId('rulesBody'),
    trackerBody: byId('trackerBody'),
  };

  const DIR_META = [
    ['up-left', '↖', 'Up-Left', '左上'],
    ['up', '↑', 'Up', '向上'],
    ['up-right', '↗', 'Up-Right', '右上'],
    ['left', '←', 'Left', '向左'],
    ['down', '↓', 'Down', '向下'],
    ['right', '→', 'Right', '向右'],
  ];

  const MAG_META = [
    ['short', 'Short', '短'],
    ['med', 'Med', '中'],
    ['long', 'Long', '長'],
  ];

  function currentScenario() {
    return M.SCENARIOS[state.idx];
  }

  function dirArrowGlyph(dir) {
    return (DIR_META.find(d => d[0] === dir) || ['', '?'])[1];
  }

  function loadScenario(index) {
    state.idx = (index + M.SCENARIOS.length) % M.SCENARIOS.length;
    state.placed = [];
    state.lastResult = null;
    state.showHint = false;
    state.revealed = false;
    renderAll();
  }

  function addOrUpdateArrow() {
    state.lastResult = null;
    state.revealed = false;
    const existing = state.placed.find(f => f.type === state.selectedType && f.dir === state.selectedDir);
    if (existing) {
      existing.mag = state.selectedMag;
    } else {
      state.placed.push({
        type: state.selectedType,
        dir: state.selectedDir,
        mag: state.selectedMag,
      });
    }
    renderAll();
  }

  function checkCurrent() {
    const sc = currentScenario();
    const res = M.gradeFbd(sc.id, state.placed);
    state.lastResult = res;
    state.attempts += 1;
    if (res.passed) {
      state.passes += 1;
      if (state.statuses[sc.id] !== 'mastered') {
        state.statuses[sc.id] = 'mastered';
      }
      state.streak += 1;
    } else {
      if (state.statuses[sc.id] === 'pending') {
        state.statuses[sc.id] = 'needs-fix';
      }
      state.streak = 0;
    }
    renderAll();
  }

  function renderScoreBar() {
    const mastered = M.SCENARIOS.filter(s => state.statuses[s.id] === 'mastered').length;
    const pct = Math.round((mastered / M.SCENARIOS.length) * 100);
    const accPct = state.attempts > 0 ? Math.round((state.passes / state.attempts) * 100) : 100;
    els.scoreBar.innerHTML = `
      <div class="score-bar">
        <div class="kpi"><div class="kpi-label">${S.pick('Mastered', '已掌握')}</div><div class="kpi-val">${mastered} / ${M.SCENARIOS.length}</div></div>
        <div class="kpi"><div class="kpi-label">${S.pick('Streak', '連對')}</div><div class="kpi-val">${state.streak}</div></div>
        <div class="kpi"><div class="kpi-label">${S.pick('Accuracy', '準確率')}</div><div class="kpi-val">${state.attempts ? `${accPct}%` : '—'}</div></div>
      </div>
      <div class="score-progress" title="${pct}%"><div style="width:${pct}%"></div></div>
    `;
  }

  function renderPalette() {
    els.typePalette.innerHTML = Object.values(M.FORCE_TYPES).map(ft => `
      <button type="button" data-ftype="${ft.id}" aria-pressed="${state.selectedType === ft.id}">
        <span class="placed-dot" style="background:var(${ft.colorVar})"></span>
        <span>${S.esc(S.pick(ft.nameEn, ft.nameZh))}</span>
      </button>
    `).join('');

    els.dirPad.innerHTML = DIR_META.map(([id, sym, en, zh]) => `
      <button type="button" data-dir="${id}" aria-pressed="${state.selectedDir === id}" title="${S.esc(S.pick(en, zh))}">
        ${sym}
      </button>
    `).join('');

    els.magPicker.innerHTML = MAG_META.map(([id, en, zh]) => `
      <button type="button" data-mag="${id}" aria-pressed="${state.selectedMag === id}" style="flex:1 1 60px">
        ${S.esc(S.pick(en, zh))}
      </button>
    `).join('');
  }

  function renderPlacedList() {
    if (!state.placed.length) {
      els.placedList.innerHTML = `<div style="font-size:0.82rem;color:var(--muted);padding:4px 2px">${S.esc(S.pick('No force arrows placed yet. Pick a force, direction & length above.', '尚未加入箭號，請先選擇力的類型、方向及長度。'))}</div>`;
      return;
    }

    els.placedList.innerHTML = state.placed.map((item, idx) => {
      const ft = M.FORCE_TYPES[item.type];
      return `
        <div class="placed-item">
          <span class="placed-dot" style="background:var(${ft.colorVar})"></span>
          <span class="placed-label">${dirArrowGlyph(item.dir)} ${S.esc(S.pick(ft.nameEn, ft.nameZh))}</span>
          <span class="mag-mini">
            <button type="button" data-idx="${idx}" data-setmag="short" aria-pressed="${item.mag === 'short'}">S</button>
            <button type="button" data-idx="${idx}" data-setmag="med" aria-pressed="${item.mag === 'med'}">M</button>
            <button type="button" data-idx="${idx}" data-setmag="long" aria-pressed="${item.mag === 'long'}">L</button>
          </span>
          <button type="button" class="remove-btn" data-remove="${idx}" aria-label="Remove">×</button>
        </div>
      `;
    }).join('');
  }

  function renderScenarioStrip() {
    const label = S.pick('Scenarios:', '情境練習：');
    els.scenarioStrip.innerHTML = `<span class="checkpoints-label">${label}</span>` +
      M.SCENARIOS.map((sc, i) => {
        const st = state.statuses[sc.id];
        const cls = st === 'mastered' ? 'scenario-pill is-done' : (st === 'needs-fix' ? 'scenario-pill is-needs-fix' : 'scenario-pill');
        const curAttr = i === state.idx ? ' aria-current="step"' : '';
        const mark = st === 'mastered' ? ' ✓' : '';
        return `<button type="button" class="${cls}" data-scidx="${i}"${curAttr} title="${S.esc(S.pick(sc.titleEn, sc.titleZh))}">${i + 1}${mark}</button>`;
      }).join('');
  }

  function renderBanner(sc) {
    if (state.revealed) {
      els.statusBanner.className = 'status-banner warn';
      els.statusBanner.textContent = S.pick(
        `Model Answer shown (dashed green overlay): ${sc.explainEn}`,
        `標準答案（右側以虛線顯示）：${sc.explainZh}`
      );
    } else if (state.lastResult) {
      if (state.lastResult.passed) {
        els.statusBanner.className = 'status-banner ok';
        els.statusBanner.textContent = S.pick(state.lastResult.summaryEn, state.lastResult.summaryZh);
      } else {
        els.statusBanner.className = state.lastResult.trapsHit.length ? 'status-banner bad' : 'status-banner warn';
        els.statusBanner.textContent = S.pick(state.lastResult.summaryEn, state.lastResult.summaryZh);
      }
    } else if (state.showHint) {
      els.statusBanner.className = 'status-banner warn';
      els.statusBanner.textContent = S.pick(`Hint: ${sc.hintEn}`, `提示：${sc.hintZh}`);
    } else {
      els.statusBanner.className = 'status-banner';
      els.statusBanner.textContent = S.pick(
        'Build the free-body diagram on the right pane, then click "Check FBD".',
        '請在右側空白區域畫出受力箭號，完成後點擊「核對隔離體圖」。'
      );
    }
  }

  function renderSceneSetup(sc) {
    // Left pane: x=14..346, y=14..291
    const cx = 180;
    const baseRing = (x, y, w, h, rx = 8) =>
      `<rect x="${x - 10}" y="${y - 10}" width="${w + 20}" height="${h + 20}" rx="${rx + 4}" fill="none" stroke="var(--ok)" stroke-width="1.6" stroke-dasharray="5 3"/>`;

    let art = '';
    if (sc.id === 'book_table') {
      art = `
        <rect x="46" y="188" width="268" height="16" rx="3" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        <line x1="72" y1="204" x2="72" y2="262" stroke="var(--ink)" stroke-width="4"/>
        <line x1="288" y1="204" x2="288" y2="262" stroke="var(--ink)" stroke-width="4"/>
        ${baseRing(cx - 46, 146, 92, 42)}
        <rect x="${cx - 46}" y="146" width="92" height="42" rx="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        <text x="${cx}" y="172" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">${S.pick('Book (v = 0)', '書本 (靜止)')}</text>
      `;
    } else if (sc.id === 'rising_ball') {
      art = `
        <circle cx="${cx}" cy="242" r="14" fill="var(--panel-alt)" stroke="var(--rule)" stroke-width="1.5" stroke-dasharray="3 3"/>
        <text x="${cx + 22}" y="247" fill="var(--muted)" font-size="11">${S.pick('Hand released below', '下方手已離球')}</text>
        ${baseRing(cx - 22, 108, 44, 44, 22)}
        <circle cx="${cx}" cy="130" r="22" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        ${S.svgArrow(cx + 38, 152, cx + 38, 86, { color: 'var(--vec-vel)', width: 2.4, label: 'v ↑', labelDx: 6, labelDy: 10, labelAnchor: 'start', fontSize: 12 })}
      `;
    } else if (sc.id === 'ball_apex') {
      art = `
        <path d="M${cx} 252 V132" stroke="var(--rule)" stroke-dasharray="4 4" stroke-width="1.6"/>
        ${baseRing(cx - 22, 92, 44, 44, 22)}
        <circle cx="${cx}" cy="114" r="22" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        <text x="${cx}" y="72" text-anchor="middle" fill="var(--vec-vel)" font-size="12.5" font-weight="700" class="mono">${S.pick('Top: v = 0 (turning)', '最高點：v = 0')}</text>
      `;
    } else if (sc.id === 'airtrack_glide') {
      art = `
        <rect x="34" y="196" width="292" height="24" rx="3" fill="var(--panel-alt)"/>
        <line x1="34" y1="196" x2="326" y2="196" stroke="var(--accent)" stroke-width="2.4"/>
        ${baseRing(cx - 42, 146, 84, 42)}
        <rect x="${cx - 42}" y="146" width="84" height="42" rx="5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        <text x="${cx}" y="172" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">${S.pick('Glider', '滑車')}</text>
        ${S.svgArrow(cx - 30, 112, cx + 48, 112, { color: 'var(--vec-vel)', width: 2.5, label: 'v = const → (μ=0)', labelDx: 0, labelDy: -12, labelAnchor: 'middle', fontSize: 11.5 })}
      `;
    } else if (sc.id === 'block_slowing') {
      art = `
        <rect x="34" y="196" width="292" height="24" rx="3" fill="var(--panel-alt)"/>
        <line x1="34" y1="196" x2="326" y2="196" stroke="var(--vec-friction)" stroke-width="2.4" stroke-dasharray="5 3"/>
        ${baseRing(cx - 42, 152, 84, 44)}
        <rect x="${cx - 42}" y="152" width="84" height="44" rx="5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        <text x="${cx}" y="178" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">${S.pick('Rough floor', '粗糙地面')}</text>
        ${S.svgArrow(cx - 32, 112, cx + 38, 112, { color: 'var(--vec-vel)', width: 2.4, label: S.pick('v → (slowing)', '向右減速'), labelDx: 0, labelDy: -12, labelAnchor: 'middle', fontSize: 11.5 })}
      `;
    } else if (sc.id === 'block_const_v') {
      art = `
        <rect x="34" y="196" width="292" height="24" rx="3" fill="var(--panel-alt)"/>
        <line x1="34" y1="196" x2="326" y2="196" stroke="var(--vec-friction)" stroke-width="2.4" stroke-dasharray="5 3"/>
        <rect x="${cx - 88}" y="160" width="38" height="26" rx="4" fill="var(--vec-applied)" fill-opacity="0.25" stroke="var(--vec-applied)" stroke-width="1.8"/>
        <text x="${cx - 69}" y="177" text-anchor="middle" fill="var(--vec-applied)" font-size="11" font-weight="700">${S.pick('Hand', '手')}</text>
        ${baseRing(cx - 42, 152, 84, 44)}
        <rect x="${cx - 42}" y="152" width="84" height="44" rx="5" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        <text x="${cx}" y="178" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">${S.pick('Block', '木塊')}</text>
        ${S.svgArrow(cx - 30, 112, cx + 44, 112, { color: 'var(--vec-vel)', width: 2.4, label: S.pick('v = const →', '勻速 →'), labelDx: 0, labelDy: -12, labelAnchor: 'middle', fontSize: 11.5 })}
      `;
    } else if (sc.id === 'lift_accel_up') {
      art = `
        <line x1="${cx}" y1="40" x2="${cx}" y2="78" stroke="var(--muted)" stroke-width="3"/>
        <rect x="108" y="78" width="144" height="156" rx="6" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        ${baseRing(cx - 24, 134, 48, 84)}
        <circle cx="${cx}" cy="152" r="12" fill="var(--surface)" stroke="var(--accent)" stroke-width="2"/>
        <line x1="${cx}" y1="164" x2="${cx}" y2="196" stroke="var(--accent)" stroke-width="3"/>
        <line x1="${cx}" y1="196" x2="${cx - 10}" y2="220" stroke="var(--accent)" stroke-width="2.5"/>
        <line x1="${cx}" y1="196" x2="${cx + 10}" y2="220" stroke="var(--accent)" stroke-width="2.5"/>
        ${S.svgArrow(cx + 96, 192, cx + 96, 122, { color: 'var(--vec-acc)', width: 2.6, label: 'a ↑', labelDx: 0, labelDy: -10, labelAnchor: 'middle', fontSize: 12 })}
      `;
    } else if (sc.id === 'skydiver_terminal') {
      art = `
        <path d="M126 112 Q180 56 234 112 Z" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        <line x1="134" y1="112" x2="${cx}" y2="164" stroke="var(--muted)" stroke-width="1.5"/>
        <line x1="226" y1="112" x2="${cx}" y2="164" stroke="var(--muted)" stroke-width="1.5"/>
        ${baseRing(cx - 60, 74, 120, 126)}
        <circle cx="${cx}" cy="176" r="16" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        ${S.svgArrow(cx + 82, 134, cx + 82, 198, { color: 'var(--vec-vel)', width: 2.4, label: 'v = const ↓', labelDx: 0, labelDy: 18, labelAnchor: 'middle', fontSize: 11.5 })}
      `;
    } else if (sc.id === 'box_on_tray') {
      art = `
        <rect x="64" y="200" width="232" height="28" rx="4" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${cx}" y="220" text-anchor="middle" fill="var(--muted)" font-size="11" font-weight="700">${S.pick('Rough Tray (a →)', '加速托盤 (a →)')}</text>
        ${baseRing(cx - 38, 148, 76, 42)}
        <rect x="${cx - 38}" y="156" width="76" height="44" rx="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        <text x="${cx}" y="182" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">${S.pick('Box', '木塊')}</text>
        ${S.svgArrow(cx - 34, 112, cx + 38, 112, { color: 'var(--vec-acc)', width: 2.5, label: S.pick('a → (no slip)', '共同向右加速'), labelDx: 0, labelDy: -12, labelAnchor: 'middle', fontSize: 11.5 })}
      `;
    } else if (sc.id === 'hanging_lamp') {
      art = `
        <rect x="44" y="66" width="272" height="12" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="1.8"/>
        <line x1="96" y1="78" x2="${cx}" y2="160" stroke="var(--vec-tension)" stroke-width="2.6"/>
        <line x1="264" y1="78" x2="${cx}" y2="160" stroke="var(--vec-tension)" stroke-width="2.6"/>
        ${baseRing(cx - 30, 146, 60, 44)}
        <rect x="${cx - 30}" y="156" width="60" height="34" rx="8" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        <text x="${cx}" y="178" text-anchor="middle" fill="var(--ink)" font-size="12.5" font-weight="700">${S.pick('Lamp', '吊燈')}</text>
      `;
    } else if (sc.id === 'stacked_top') {
      art = `
        <rect x="44" y="216" width="272" height="18" rx="3" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="1.8"/>
        <rect x="116" y="168" width="128" height="48" rx="4" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>
        <text x="${cx}" y="197" text-anchor="middle" fill="var(--muted)" font-size="13" font-weight="700">${S.pick('Block B', '下方木塊 B')}</text>
        ${baseRing(136, 122, 88, 44)}
        <rect x="136" y="122" width="88" height="44" rx="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        <text x="${cx}" y="149" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">${S.pick('Block A', '木塊 A')}</text>
      `;
    } else {
      // two_blocks_front
      art = `
        <rect x="34" y="196" width="292" height="22" rx="3" fill="var(--panel-alt)"/>
        <line x1="34" y1="196" x2="326" y2="196" stroke="var(--accent)" stroke-width="2.2"/>
        <rect x="46" y="164" width="38" height="24" rx="4" fill="var(--vec-applied)" fill-opacity="0.25" stroke="var(--vec-applied)" stroke-width="1.8"/>
        <text x="65" y="180" text-anchor="middle" fill="var(--vec-applied)" font-size="11" font-weight="700">${S.pick('Hand', '手')}</text>
        <rect x="92" y="146" width="76" height="50" rx="4" fill="var(--panel)" stroke="var(--ink)" stroke-width="2"/>
        <text x="130" y="176" text-anchor="middle" fill="var(--muted)" font-size="13" font-weight="700">A</text>
        ${baseRing(170, 146, 76, 50)}
        <rect x="170" y="146" width="76" height="50" rx="4" fill="var(--surface)" stroke="var(--accent)" stroke-width="2.2"/>
        <text x="208" y="176" text-anchor="middle" fill="var(--ink)" font-size="13" font-weight="700">B</text>
        ${S.svgArrow(140, 112, 224, 112, { color: 'var(--vec-acc)', width: 2.5, label: 'a → (μ=0)', labelDx: 0, labelDy: -12, labelAnchor: 'middle', fontSize: 11.5 })}
      `;
    }

    return `
      <rect x="14" y="14" width="332" height="277" rx="6" fill="var(--panel)" stroke="var(--rule)" stroke-width="1"/>
      <text x="26" y="34" fill="var(--accent)" font-size="12" font-weight="700">${S.esc(S.pick('Physical Situation (Target in dashed box)', '物理情境（虛線框為隔離物體）'))}</text>
      ${art}
    `;
  }

  function renderFbdArrows(list, fbdX, fbdCy, isGhostModel) {
    const lenMap = { short: 36, med: 56, long: 76 };
    const countsByDir = {};
    list.forEach(item => {
      countsByDir[item.dir] = (countsByDir[item.dir] || 0) + 1;
    });
    const seenByDir = {};

    return list.map(item => {
      const idxInDir = seenByDir[item.dir] || 0;
      seenByDir[item.dir] = idxInDir + 1;
      const totalInDir = countsByDir[item.dir];
      const offset = (idxInDir - (totalInDir - 1) / 2) * 26;

      const len = lenMap[item.mag] || 56;
      const ft = M.FORCE_TYPES[item.type] || { symbol: item.type, colorVar: '--accent' };
      const color = isGhostModel ? 'var(--ok)' : `var(${ft.colorVar})`;

      let x1 = fbdX, y1 = fbdCy, x2 = fbdX, y2 = fbdCy;
      let labelDx = 0, labelDy = 0, labelAnchor = 'middle';

      if (item.dir === 'up') {
        x1 = fbdX + offset;
        x2 = fbdX + offset;
        y1 = fbdCy - 20;
        y2 = y1 - len;
        labelDx = offset !== 0 ? (offset > 0 ? 8 : -8) : 0;
        labelAnchor = offset !== 0 ? (offset > 0 ? 'start' : 'end') : 'middle';
        labelDy = -12;
      } else if (item.dir === 'down') {
        x1 = fbdX + offset;
        x2 = fbdX + offset;
        y1 = fbdCy + 20;
        y2 = y1 + len;
        labelDx = offset !== 0 ? (offset > 0 ? 8 : -8) : 0;
        labelAnchor = offset !== 0 ? (offset > 0 ? 'start' : 'end') : 'middle';
        labelDy = 18;
      } else if (item.dir === 'left') {
        x1 = fbdX - 28;
        y1 = fbdCy + offset;
        x2 = x1 - len;
        y2 = y1;
        labelDx = len / 2;
        labelDy = -14;
        labelAnchor = 'middle';
      } else if (item.dir === 'right') {
        x1 = fbdX + 28;
        y1 = fbdCy + offset;
        x2 = x1 + len;
        y2 = y1;
        labelDx = -len / 2;
        labelDy = -14;
        labelAnchor = 'middle';
      } else if (item.dir === 'up-left') {
        x1 = fbdX - 16;
        y1 = fbdCy - 18;
        x2 = x1 - len * 0.68;
        y2 = y1 - len * 0.78;
        labelDx = -8;
        labelDy = -10;
        labelAnchor = 'end';
      } else if (item.dir === 'up-right') {
        x1 = fbdX + 16;
        y1 = fbdCy - 18;
        x2 = x1 + len * 0.68;
        y2 = y1 - len * 0.78;
        labelDx = 8;
        labelDy = -10;
        labelAnchor = 'start';
      }

      return S.svgArrow(x1, y1, x2, y2, {
        color,
        dashed: isGhostModel,
        opacity: isGhostModel ? 0.85 : 1,
        label: isGhostModel ? `${ft.symbol} ✓` : ft.symbol,
        labelDx,
        labelDy,
        labelAnchor,
        fontSize: 12,
      });
    }).join('');
  }

  function renderWorkspace(sc) {
    const fbdX = 545;
    const fbdCy = 154;

    const bodySvg = sc.shape === 'ball'
      ? `<circle cx="${fbdX}" cy="${fbdCy}" r="22" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2.2"/>`
      : `<rect x="${fbdX - 28}" y="${fbdCy - 20}" width="56" height="40" rx="5" fill="var(--panel-alt)" stroke="var(--ink)" stroke-width="2.2"/>`;

    const modelOverlay = state.revealed
      ? renderFbdArrows(sc.expected, fbdX, fbdCy, true)
      : '';
    const userArrows = renderFbdArrows(state.placed, fbdX, fbdCy, false);

    els.apparatus.innerHTML = `
      <rect x="0" y="0" width="740" height="305" fill="var(--surface)"/>
      ${renderSceneSetup(sc)}

      <!-- Right: Interactive FBD Workspace -->
      <rect x="362" y="14" width="364" height="277" rx="6" fill="var(--surface)" stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="5 3"/>
      <text x="374" y="34" fill="var(--accent)" font-size="12" font-weight="700">${S.esc(S.pick('Your Isolated FBD Canvas', '你的隔離體圖畫布'))}</text>
      ${bodySvg}
      ${modelOverlay}
      ${userArrows}
    `;
  }

  function renderDrawers() {
    els.rulesBody.innerHTML = `
      <div class="step-math">
        <div class="step-line">1. <b>${S.pick('Isolate ONLY the chosen object', '只隔離指定的一個物體')}:</b> ${S.pick('Include only forces acting ON that body, never forces it exerts on something else.', '只畫作用在「該物體身上」的力，切勿畫上它反過來施給其他物體的力。')}</div>
        <div class="step-line">2. <b>${S.pick('Gravity + Real Contacts only', '只有重力與真實接觸力')}:</b> ${S.pick('Always check Earth’s gravity W downward, then list everything physically touching the body (surface R/f, rope T, hand, air).', '先考慮向下的重力 W，再檢查有哪些物體實際接觸它（表面支持力/摩擦力、繩張力、空氣阻力等）。')}</div>
        <div class="step-line">3. <b>${S.pick('Ban phantom forces', '嚴禁誤畫「幻象力」')}:</b> ${S.pick('Never draw F_net on an FBD, and never draw a forward "push/inertia force" after a hand lets go.', '切勿在隔離體圖上畫出「淨力 F_net」，也不要在離手後誤畫向前的「推動力／慣性力」。')}</div>
        <div class="step-line">4. <b>${S.pick('Match relative arrow lengths', '配合加速度檢查箭號長度')}:</b> ${S.pick('If a = 0 along an axis, opposing arrows must have EQUAL length; if accelerating, the leading force must be LONGER.', '若某方向加速度為零，相反箭號必須等長；若有加速，淨力方向上的箭號必須較長。')}</div>
      </div>
    `;

    els.trackerBody.innerHTML = `
      <div class="placed-list">
        ${M.SCENARIOS.map((sc, i) => {
          const st = state.statuses[sc.id];
          const badge = st === 'mastered'
            ? `<span style="color:var(--ok);font-weight:700">✓ ${S.pick('Mastered', '已掌握')}</span>`
            : (st === 'needs-fix'
                ? `<span style="color:var(--warn);font-weight:700">${S.pick('Needs fix', '待改正')}</span>`
                : `<span style="color:var(--muted)">${S.pick('Pending', '未作答')}</span>`);
          return `
            <div class="placed-item">
              <span style="font-weight:700;min-width:24px">#${i + 1}</span>
              <span class="placed-label">${S.esc(S.pick(sc.titleEn, sc.titleZh))}</span>
              ${badge}
            </div>
          `;
        }).join('')}
      </div>
    `;
  }

  function renderAll() {
    const sc = currentScenario();
    renderScoreBar();
    renderPalette();
    renderPlacedList();
    renderScenarioStrip();
    renderBanner(sc);
    els.sceneTitle.textContent = S.pick(`Scenario ${state.idx + 1}/12 · ${sc.titleEn}`, `情境 ${state.idx + 1}/12 · ${sc.titleZh}`);
    els.promptText.textContent = S.pick(sc.promptEn, sc.promptZh);
    els.legendRow.innerHTML = [
      ['--vec-weight', 'W', false],
      ['--vec-normal', 'R', false],
      ['--vec-friction', 'f', false],
      ['--vec-tension', 'T', false],
      ['--vec-applied', 'F_push / N', false],
      ['--ok', S.pick('Model (if shown)', '標準答案 (如開啟)'), true],
    ].map(([c, l, d]) =>
      `<span class="legend-item"><span class="legend-swatch ${d ? 'dashed' : ''}" style="color:var(${c})${d ? '' : `;background:var(${c})`}"></span>${S.esc(l)}</span>`
    ).join('');
    renderWorkspace(sc);
    renderDrawers();
    els.revealBtn.setAttribute('aria-pressed', String(state.revealed));
  }

  // Event Wiring
  els.typePalette.addEventListener('click', e => {
    const btn = e.target.closest('button[data-ftype]');
    if (!btn) return;
    state.selectedType = btn.dataset.ftype;
    renderPalette();
  });

  els.dirPad.addEventListener('click', e => {
    const btn = e.target.closest('button[data-dir]');
    if (!btn) return;
    state.selectedDir = btn.dataset.dir;
    renderPalette();
  });

  els.magPicker.addEventListener('click', e => {
    const btn = e.target.closest('button[data-mag]');
    if (!btn) return;
    state.selectedMag = btn.dataset.mag;
    renderPalette();
  });

  els.addArrow.addEventListener('click', addOrUpdateArrow);

  els.clearAll.addEventListener('click', () => {
    state.placed = [];
    state.lastResult = null;
    renderAll();
  });

  els.placedList.addEventListener('click', e => {
    const magBtn = e.target.closest('button[data-setmag]');
    if (magBtn) {
      const idx = Number(magBtn.dataset.idx);
      if (state.placed[idx]) {
        state.placed[idx].mag = magBtn.dataset.setmag;
        state.lastResult = null;
        renderAll();
      }
      return;
    }
    const remBtn = e.target.closest('button[data-remove]');
    if (remBtn) {
      const idx = Number(remBtn.dataset.remove);
      state.placed.splice(idx, 1);
      state.lastResult = null;
      renderAll();
    }
  });

  els.scenarioStrip.addEventListener('click', e => {
    const btn = e.target.closest('button[data-scidx]');
    if (btn) loadScenario(Number(btn.dataset.scidx));
  });

  els.checkBtn.addEventListener('click', checkCurrent);
  els.hintBtn.addEventListener('click', () => {
    state.showHint = !state.showHint;
    renderAll();
  });
  els.revealBtn.addEventListener('click', () => {
    state.revealed = !state.revealed;
    renderAll();
  });
  els.nextBtn.addEventListener('click', () => loadScenario(state.idx + 1));

  S.bindLanguageAndTheme(renderAll);
  loadScenario(0);
})();
