(() => {
  const byId = id => document.getElementById(id);
  const voltage = byId('voltage');
  const gap = byId('gap');
  const holdVoltage = byId('hold-voltage');
  const holdGap = byId('hold-gap');
  const signed = value => value < 0 ? '−' + Math.abs(value) : value > 0 ? '+' + value : '0';
  const pick = (en, zh) => window.labLanguage.pick(en, zh);
  const apparatus = byId('apparatus');
  const spatial = byId('spatial-view');
  const initialView = {yaw:32, pitch:18};
  let view = {...initialView};
  let is3D = false;
  let drag = null;

  function drawSpatial() {
    const volts = voltage.valueAsNumber;
    const cm = gap.valueAsNumber;
    const halfGap = 26 * cm;
    const yaw = view.yaw * Math.PI / 180;
    const pitch = view.pitch * Math.PI / 180;
    const cos = Math.cos(yaw), sin = Math.sin(yaw);
    const tilt = Math.sin(pitch), rise = Math.cos(pitch);
    // Orthographic camera. Keep the scale fixed as the student changes d.
    const depth = 218 * Math.abs(sin) + 110 * cos;
    const scale = Math.min(1.12, 131 / (120 * rise + depth * Math.abs(tilt)));
    const project = (x,y,z) => [
      310 + scale * (x * cos - z * sin),
      176 + scale * (y * rise + (x * sin + z * cos) * tilt)
    ];
    const polygon = (points, fill, opacity = 1) =>
      `<polygon points="${points.join(' ')}" fill="${fill}" fill-opacity="${opacity}" stroke="#748b96" stroke-width="1.3"/>`;
    const near = sin >= 0 ? 1 : -1;
    function plate(side) {
      const x = side * halfGap;
      const outer = x + side * 10;
      const face = side === near ? outer : x;
      const polarity = -side * Math.sign(volts);
      const edge = tilt >= 0 ? -120 : 120;
      const corners = [project(face,-120,-110),project(face,-120,110),
        project(face,120,110),project(face,120,-110)];
      const parts = [
        polygon(corners, 'url(#metal)', side === near ? .32 : .58),
        polygon([project(x,edge,-110),project(x,edge,110),project(outer,edge,110),project(outer,edge,-110)], '#c2d1d6'),
        polygon([project(x,-120,110),project(outer,-120,110),project(outer,120,110),project(x,120,110)], '#7e929d')
      ];
      if (polarity) {
        for (const y of [-88,0,88]) {
          const [px,py] = project(face,y,90);
          parts.push(`<path d="M${px-5} ${py}h10${polarity>0 ? ` M${px} ${py-5}v10` : ''}" stroke="var(--ink)" stroke-width="2.5"/>`);
        }
      }
      const tint = polarity > 0 ? 'positive' : polarity < 0 ? 'negative' : 'muted';
      const labelX = 310 + side * Math.max(54, scale * Math.abs(outer * cos));
      const top = 176 - scale * (120 * rise + (Math.abs(outer * sin) + 110 * cos) * Math.abs(tilt));
      parts.push(`<text x="${labelX}" y="${top-12}" style="fill:var(--${tint})">${signed(side<0 ? volts : 0)} V</text>`);
      return parts.join('');
    }
    const parts = [plate(-near)];
    // A 3D bundle samples the cross-section in both height and depth.
    const count = Math.round(Math.abs(volts) * 100 / cm / 20);
    const layers = Math.max(1, Math.round(Math.sqrt(count / 2)));
    for (let layer = 0; layer < layers; layer++) {
      const rows = Math.floor(count / layers) + Number(layer < count % layers);
      const z = 210 * ((layer + .5) / layers - .5);
      for (let row = 0; row < rows; row++) {
        const y = 228 * ((row + .5) / rows - .5);
        const start = project(-halfGap,y,z), end = project(halfGap,y,z);
        const angle = Math.atan2(end[1]-start[1],end[0]-start[0]) * 180 / Math.PI;
        const [cx,cy] = project(0,y,z);
        parts.push(`<path d="M${start}L${end}" stroke="var(--field)" stroke-width="2.2"/>
          <path transform="translate(${cx} ${cy}) rotate(${angle + (volts<0 ? 180 : 0)})" d="M7 0L-6 -4.5V4.5Z" fill="var(--field)"/>`);
      }
    }
    parts.push(plate(near), `<text x="310" y="345" class="measure">d = ${cm.toFixed(1)} cm</text>`);
    spatial.innerHTML = parts.join('');
  }

  function drawPlate(x, potential, polarity) {
    const tint = polarity > 0 ? 'var(--positive)' : polarity < 0 ? 'var(--negative)' : 'var(--muted)';
    // Surface charge signs indicate polarity only. Line spacing encodes field magnitude.
    const marks = polarity ? [88, 175, 262].map(y =>
      `<path d="M${x-5} ${y}h10${polarity > 0 ? ` M${x} ${y-5}v10` : ''}" stroke="#273740" stroke-width="2.1"/>`
    ).join('') : '';
    return `<text x="${x}" y="35" style="fill:${tint}">${signed(potential)} V</text>
      <rect x="${x-10}" y="54" width="20" height="240" rx="2" fill="url(#metal)" stroke="#65777f"/>
      <rect x="${x-10}" y="54" width="20" height="240" rx="2" fill="url(#plate-grain)"/>${marks}`;
  }

  function render() {
    const volts = voltage.valueAsNumber;
    const cm = gap.valueAsNumber;
    const strength = Math.abs(volts) / (cm / 100);
    const reading = String(Number(strength.toFixed(1)));
    const gapText = cm.toFixed(1) + ' cm';
    byId('voltage-value').value = signed(volts) + ' V';
    byId('gap-value').value = gapText;
    byId('strength').value = reading;
    voltage.setAttribute('aria-valuetext', signed(volts) + ' V');
    gap.setAttribute('aria-valuetext', gapText);
    voltage.disabled = holdVoltage.checked;
    gap.disabled = holdGap.checked;

    // The labelled distance is measured between the inner conducting surfaces.
    const left = 310 - 26 * cm;
    const right = 310 + 26 * cm;
    byId('plates').innerHTML = drawPlate(left - 10, volts, Math.sign(volts))
      + drawPlate(right + 10, 0, -Math.sign(volts));
    byId('leads').innerHTML = `<path d="M36 174H${left-20} M${right+20} 174H584" stroke="var(--muted)"/>
      <g fill="var(--surface)" stroke="var(--muted)"><circle cx="31" cy="174" r="5"/><circle cx="589" cy="174" r="5"/></g>`;
    const count = volts === 0 ? 0 : Math.max(1, Math.round(strength / 20));
    const arrows = [];
    const direction = Math.sign(volts);
    for (let i = 0; i < count; i++) {
      const y = 54 + (i + .5) * 240 / count;
      arrows.push(`<path d="M${left} ${y}H${right}" fill="none" stroke="currentColor" stroke-width="1.7"/>
        <path d="M${310+6*direction} ${y}l${-12*direction} -4v8z" fill="currentColor"/>`);
    }
    byId('field-lines').innerHTML = arrows.join('');
    byId('dimension').innerHTML = `<path d="M${left} 302v20 M${right} 302v20 M${left} 315H${right}"
      fill="none" stroke="var(--muted)" stroke-width="1.4"/>
      <path d="M${left} 315l8 -3v6z M${right} 315l-8 -3v6z" fill="var(--muted)"/>
      <text x="310" y="345" class="measure">d = ${gapText}</text>`;

    const directionText = volts > 0 ? pick('left to right', '由左至右')
      : volts < 0 ? pick('right to left', '由右至左') : pick('no field', '沒有電場');
    byId('diagram-title').textContent = pick('Electric field between parallel plates', '平行板之間的電場');
    document.querySelector('.views').setAttribute('aria-label', pick('View', '視角'));
    byId('orbit-hint').textContent = pick('Drag or use arrow keys to rotate', '拖曳或用方向鍵旋轉');
    byId('home-view').textContent = pick('Reset view', '重設視角');
    if (is3D) drawSpatial();
    byId('diagram-description').textContent = pick(
      `Left plate ${signed(volts)} V, right plate 0 V. Separation ${gapText}. Field ${reading} V/m, ${directionText}.`,
      `左板 ${signed(volts)} V，右板 0 V。板距 ${gapText}。場強 ${reading} V/m，${directionText}。`);
  }

  function changeView(next) {
    is3D = next;
    drag = null;
    byId('view-2d').setAttribute('aria-pressed', String(!next));
    byId('view-3d').setAttribute('aria-pressed', String(next));
    byId('flat-view').style.display = next ? 'none' : '';
    spatial.style.display = next ? '' : 'none';
    byId('orbit-tools').hidden = !next;
    if (next) {
      apparatus.setAttribute('tabindex','0');
      apparatus.setAttribute('aria-describedby','orbit-hint');
      drawSpatial();
    } else {
      apparatus.removeAttribute('tabindex');
      apparatus.removeAttribute('aria-describedby');
    }
  }
  function rotate(yaw, pitch) {
    view.yaw = Math.max(-65, Math.min(65, yaw));
    view.pitch = Math.max(-45, Math.min(45, pitch));
    drawSpatial();
  }
  byId('view-2d').addEventListener('click', () => changeView(false));
  byId('view-3d').addEventListener('click', () => changeView(true));
  byId('home-view').addEventListener('click', () => rotate(initialView.yaw, initialView.pitch));
  apparatus.addEventListener('pointerdown', event => {
    if (!is3D || !event.isPrimary || event.button !== 0) return;
    drag = {id:event.pointerId, x:event.clientX, y:event.clientY, ...view};
    apparatus.setPointerCapture(event.pointerId);
  });
  apparatus.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    const degrees = 150 / apparatus.clientWidth;
    rotate(drag.yaw + (event.clientX-drag.x)*degrees, drag.pitch + (event.clientY-drag.y)*degrees);
  });
  apparatus.addEventListener('lostpointercapture', () => { drag = null; });
  apparatus.addEventListener('keydown', event => {
    const delta = {ArrowLeft:[-5,0], ArrowRight:[5,0], ArrowUp:[0,-5], ArrowDown:[0,5]}[event.key];
    if (!is3D || !delta) return;
    event.preventDefault();
    rotate(view.yaw + delta[0], view.pitch + delta[1]);
  });

  function syncFrame() {
    const night = document.documentElement.dataset.theme === 'tech';
    for (const [element, shape] of [[document.querySelector('.instrument'), 'tl-clip tr-clip br-clip bl-clip border'], [byId('reset'), 'tl-clip br-clip']]) {
      if (night) element.setAttribute('data-augmented-ui', shape);
      else element.removeAttribute('data-augmented-ui');
    }
  }
  for (const input of [voltage, gap, holdVoltage, holdGap]) input.addEventListener('input', render);
  byId('reset').addEventListener('click', () => {
    voltage.value = voltage.defaultValue;
    gap.value = gap.defaultValue;
    holdVoltage.checked = holdGap.checked = false;
    view = {...initialView};
    render();
  });
  window.addEventListener('lab-language-change', render);
  window.addEventListener('lab-theme-change', syncFrame);
  syncFrame();
  render();
})();
