(() => {
  'use strict';

  const pick = (en, zh) => (window.labLanguage ? window.labLanguage.pick(en, zh) : en);

  function fmt(value, dp = 2) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '0';
    const rounded = Number(num.toFixed(dp));
    if (Math.abs(rounded) < 10 ** (-dp - 1)) return (0).toFixed(dp);
    return rounded < 0 ? '−' + Math.abs(rounded).toFixed(dp) : rounded.toFixed(dp);
  }

  function fmtTrim(value, dp = 2) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '0';
    const rounded = Number(num.toFixed(dp));
    if (Math.abs(rounded) < 10 ** (-dp - 1)) return '0';
    const str = String(Math.abs(rounded));
    return rounded < 0 ? '−' + str : str;
  }

  function signed(value, dp = 2) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '0';
    const rounded = Number(num.toFixed(dp));
    if (Math.abs(rounded) < 10 ** (-dp - 1)) return '0.' + '0'.repeat(dp);
    return (rounded > 0 ? '+' : '−') + Math.abs(rounded).toFixed(dp);
  }

  function esc(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function svgArrow(x1, y1, x2, y2, opts = {}) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    const color = opts.color || 'var(--accent)';
    const width = opts.width || 3.2;
    const dashed = opts.dashed ? 'stroke-dasharray="6 4"' : '';
    const opacity = opts.opacity != null ? `opacity="${opts.opacity}"` : '';
    const forceAttr = opts.forceId ? ` data-force-id="${esc(opts.forceId)}" style="cursor:pointer"` : '';
    const selectedRing = opts.selected
      ? ` filter="drop-shadow(0 0 5px ${color})"`
      : '';

    let body = '';
    if (len >= 2) {
      const ux = dx / len;
      const uy = dy / len;
      const px = -uy;
      const py = ux;
      const head = Math.min(opts.headSize || 11, Math.max(6, len * 0.42));
      const wing = head * 0.48;
      const sx2 = x2 - ux * head * 0.72;
      const sy2 = y2 - uy * head * 0.72;
      const bx = x2 - ux * head;
      const by = y2 - uy * head;
      const p1x = (bx + px * wing).toFixed(1);
      const p1y = (by + py * wing).toFixed(1);
      const p2x = (bx - px * wing).toFixed(1);
      const p2y = (by - py * wing).toFixed(1);
      const hitArea = opts.forceId
        ? `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="transparent" stroke-width="20"/>`
        : '';
      const outline = opts.selected
        ? `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${sx2.toFixed(1)}" y2="${sy2.toFixed(1)}" stroke="var(--action)" stroke-width="${width + 5}" stroke-linecap="round" opacity="0.4"/>`
        : '';
      body = `
        ${hitArea}
        ${outline}
        <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${sx2.toFixed(1)}" y2="${sy2.toFixed(1)}"
          stroke="${color}" stroke-width="${width}" stroke-linecap="round" ${dashed}/>
        <polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${p1x},${p1y} ${p2x},${p2y}" fill="${color}"/>
      `;
    } else if (opts.showZeroDot) {
      body = `<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="4" fill="${color}"/>`;
    }

    let labelMarkup = '';
    if (opts.label) {
      const lx = (opts.labelX != null ? opts.labelX : x2 + (opts.labelDx || 0)).toFixed(1);
      const ly = (opts.labelY != null ? opts.labelY : y2 + (opts.labelDy || 0)).toFixed(1);
      const anchor = opts.labelAnchor || 'middle';
      const fontSize = opts.fontSize || 13;
      const cjkCount = (opts.label.match(/[\u3400-\u9fff]/g) || []).length;
      const asciiCount = opts.label.length - cjkCount;
      const approxW = Math.max(28, asciiCount * (fontSize * 0.58) + cjkCount * (fontSize * 1.02) + 14);
      const pillH = fontSize + 8;
      let rx = Number(lx) - approxW / 2;
      if (anchor === 'start') rx = Number(lx) - 5;
      if (anchor === 'end') rx = Number(lx) - approxW + 5;
      const ry = Number(ly) - fontSize * 0.78 - 3;
      const pill = opts.pill !== false
        ? `<rect x="${rx.toFixed(1)}" y="${ry.toFixed(1)}" width="${approxW.toFixed(1)}" height="${pillH.toFixed(1)}" rx="4" fill="var(--pill-bg)" stroke="${opts.selected ? 'var(--action)' : 'var(--rule)'}" stroke-width="${opts.selected ? 1.8 : 0.9}"/>`
        : '';
      labelMarkup = `
        ${pill}
        <text x="${lx}" y="${ly}" text-anchor="${anchor}" fill="${color}" font-size="${fontSize}" font-weight="700" class="mono">${esc(opts.label)}</text>
      `;
    }

    return `<g ${opacity}${forceAttr}${selectedRing}>${body}${labelMarkup}</g>`;
  }

  function createQuizController(container, questions) {
    if (!container) return { render() {} };
    container.setAttribute('data-lab-localized', '');
    const selected = new Map();

    function render() {
      const list = document.createElement('div');
      list.className = 'quiz-list';
      questions.forEach((q, qi) => {
        const item = document.createElement('div');
        item.className = 'quiz-item';

        const prompt = document.createElement('div');
        prompt.className = 'quiz-prompt';
        prompt.textContent = `${qi + 1}. ${pick(q.en, q.zh)}`;
        item.append(prompt);

        const opts = document.createElement('div');
        opts.className = 'quiz-opts';
        const chosen = selected.get(qi);

        q.options.forEach((opt, oi) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'quiz-opt';
          if (chosen !== undefined) {
            if (oi === q.correct && chosen === oi) btn.classList.add('is-correct');
            else if (chosen === oi && oi !== q.correct) btn.classList.add('is-wrong');
            else if (oi === q.correct && chosen !== q.correct) btn.classList.add('is-correct');
          }
          btn.textContent = pick(opt.en, opt.zh);
          btn.addEventListener('click', () => {
            selected.set(qi, oi);
            render();
          });
          opts.append(btn);
        });
        item.append(opts);

        if (chosen !== undefined) {
          const fb = document.createElement('div');
          const ok = chosen === q.correct;
          fb.className = `quiz-feedback ${ok ? 'ok' : 'bad'}`;
          const chosenOpt = q.options[chosen];
          const text = ok
            ? pick('Correct! ', '答對了！') + pick(q.explainEn, q.explainZh)
            : pick('Check misconception: ', '留意常見迷思：') +
              pick(chosenOpt.hintEn || q.explainEn, chosenOpt.hintZh || q.explainZh);
          fb.textContent = text;
          item.append(fb);
        }

        list.append(item);
      });
      container.replaceChildren(list);
    }

    window.addEventListener('lab-language-change', render);
    render();
    return { render };
  }

  function syncAugmentedUI() {
    const dark = document.documentElement.dataset.theme === 'tech' || document.documentElement.dataset.style === 'tech';
    document.querySelectorAll('.instrument').forEach(el => {
      if (dark) el.setAttribute('data-augmented-ui', 'tl-clip tr-clip br-clip bl-clip border');
      else el.removeAttribute('data-augmented-ui');
    });
  }

  function bindLanguageAndTheme(renderFn) {
    syncAugmentedUI();
    window.addEventListener('lab-language-change', renderFn);
    window.addEventListener('lab-theme-change', () => {
      syncAugmentedUI();
      renderFn();
    });
  }

  window.ME04Shared = {
    pick,
    fmt,
    fmtTrim,
    signed,
    esc,
    svgArrow,
    createQuizController,
    bindLanguageAndTheme,
  };
})();
