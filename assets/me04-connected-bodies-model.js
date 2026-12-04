(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.ME04ConnectedBodiesModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const G = 9.81;

  function fixZero(n) {
    return Math.abs(n) < 1e-12 ? 0 : n;
  }

  function evaluateContact({ m1 = 4, m2 = 2, force = 18, muK = 0, pushSide = 'left' }) {
    const mass1 = Math.max(0.5, Number(m1));
    const mass2 = Math.max(0.5, Number(m2));
    const F = Math.max(0, Number(force));
    const mu = Math.max(0, Number(muK));
    const side = pushSide === 'right' ? 'right' : 'left';

    const totalMass = mass1 + mass2;
    const f1 = mu * mass1 * G;
    const f2 = mu * mass2 * G;
    const fTotal = mu * totalMass * G;
    const moving = F > fTotal + 1e-9;

    let a = 0;
    let internalForce = 0;
    if (moving) {
      a = (F - fTotal) / totalMass;
      const frontMass = side === 'left' ? mass2 : mass1;
      internalForce = frontMass * (a + mu * G);
    } else {
      a = 0;
      const pushedFriction = side === 'left' ? f1 : f2;
      internalForce = Math.max(0, F - pushedFriction);
    }

    return {
      mode: 'contact',
      m1: mass1,
      m2: mass2,
      totalMass,
      force: F,
      muK: mu,
      pushSide: side,
      moving,
      a: fixZero(a),
      internalForce: fixZero(internalForce),
      f1: fixZero(f1),
      f2: fixZero(f2),
      fTotal: fixZero(fTotal),
      w1: mass1 * G,
      w2: mass2 * G,
    };
  }

  function evaluateString({ m1 = 4, m2 = 2, force = 18, muK = 0 }) {
    const mass1 = Math.max(0.5, Number(m1));
    const mass2 = Math.max(0.5, Number(m2));
    const F = Math.max(0, Number(force));
    const mu = Math.max(0, Number(muK));

    const totalMass = mass1 + mass2;
    const f1 = mu * mass1 * G;
    const f2 = mu * mass2 * G;
    const fTotal = mu * totalMass * G;
    const moving = F > fTotal + 1e-9;

    let a = 0;
    let tension = 0;
    if (moving) {
      a = (F - fTotal) / totalMass;
      tension = mass1 * (a + mu * G);
    } else {
      a = 0;
      tension = Math.max(0, F - f2);
    }

    return {
      mode: 'string',
      m1: mass1,
      m2: mass2,
      totalMass,
      force: F,
      muK: mu,
      moving,
      a: fixZero(a),
      tension: fixZero(tension),
      f1: fixZero(f1),
      f2: fixZero(f2),
      fTotal: fixZero(fTotal),
      w1: mass1 * G,
      w2: mass2 * G,
    };
  }

  function evaluatePulley({ m1 = 4, m2 = 2, muK = 0, held = false, layout = 'table' }) {
    const mass1 = Math.max(0.5, Number(m1));
    const mass2 = Math.max(0.5, Number(m2));
    const mu = Math.max(0, Number(muK));
    const isAtwood = layout === 'atwood';
    const isHeld = Boolean(held);

    const totalMass = mass1 + mass2;
    const w1 = mass1 * G;
    const w2 = mass2 * G;

    if (!isAtwood) {
      const f1 = mu * w1;
      if (isHeld || w2 <= f1 + 1e-9) {
        return {
          mode: 'pulley',
          layout: 'table',
          m1: mass1,
          m2: mass2,
          totalMass,
          muK: mu,
          held: isHeld,
          moving: false,
          direction: 0,
          a: 0,
          tension: fixZero(w2),
          tension1: fixZero(w2),
          tension2: fixZero(w2),
          f1: fixZero(f1),
          w1,
          w2,
          tensionRatio: 1,
        };
      }
      const a = (w2 - f1) / totalMass;
      const tension = mass2 * (G - a);
      return {
        mode: 'pulley',
        layout: 'table',
        m1: mass1,
        m2: mass2,
        totalMass,
        muK: mu,
        held: false,
        moving: true,
        direction: 1,
        a: fixZero(a),
        tension: fixZero(tension),
        tension1: fixZero(tension),
        tension2: fixZero(tension),
        f1: fixZero(f1),
        w1,
        w2,
        tensionRatio: w2 > 0 ? tension / w2 : 1,
      };
    }

    // Atwood machine (both hanging vertically over smooth pulley)
    if (isHeld) {
      return {
        mode: 'pulley',
        layout: 'atwood',
        m1: mass1,
        m2: mass2,
        totalMass,
        muK: 0,
        held: true,
        moving: false,
        direction: 0,
        a: 0,
        tension: fixZero(w2),
        tension1: fixZero(w1),
        tension2: fixZero(w2),
        f1: 0,
        w1,
        w2,
        tensionRatio: 1,
      };
    }

    const a = (w2 - w1) / totalMass; // + means m2 goes down, m1 goes up
    const tension = (2 * mass1 * mass2 * G) / totalMass;
    return {
      mode: 'pulley',
      layout: 'atwood',
      m1: mass1,
      m2: mass2,
      totalMass,
      muK: 0,
      held: false,
      moving: Math.abs(a) > 1e-9,
      direction: Math.abs(a) < 1e-9 ? 0 : Math.sign(a),
      a: fixZero(a),
      tension: fixZero(tension),
      tension1: fixZero(tension),
      tension2: fixZero(tension),
      f1: 0,
      w1,
      w2,
      tensionRatio: w2 > 0 ? tension / w2 : 1,
    };
  }

  return {
    G,
    evaluateContact,
    evaluateString,
    evaluatePulley,
  };
});
