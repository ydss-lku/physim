(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.ME04FrictionModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const G = 9.81;

  const SURFACES = {
    ice: { id: 'ice', muS: 0.10, muK: 0.05 },
    wood: { id: 'wood', muS: 0.35, muK: 0.25 },
    sandpaper: { id: 'sandpaper', muS: 0.65, muK: 0.50 },
  };

  function fixZero(n) {
    return Math.abs(n) < 1e-12 ? 0 : n;
  }

  function sanitizeParams(params) {
    const mass = Math.max(0.5, Number(params.mass ?? 4));
    const muS = Math.max(0, Number(params.muS ?? 0.35));
    const muK = Math.min(muS, Math.max(0, Number(params.muK ?? 0.25)));
    const appliedForce = Number(params.appliedForce ?? 0);
    const velocity = Number(params.velocity ?? 0);
    return { mass, muS, muK, appliedForce, velocity };
  }

  function evaluateBlock(rawParams) {
    const { mass, muS, muK, appliedForce, velocity } = sanitizeParams(rawParams);
    const weight = mass * G;
    const normal = weight;
    const fsMax = muS * normal;
    const fk = muK * normal;

    let friction = 0;
    let netForce = 0;
    let acc = 0;
    let regime = 'rest';

    if (Math.abs(velocity) < 1e-4) {
      if (Math.abs(appliedForce) <= fsMax + 1e-9) {
        friction = -appliedForce;
        netForce = 0;
        acc = 0;
        if (Math.abs(appliedForce) < 1e-6) {
          regime = 'rest';
        } else if (fsMax > 0 && Math.abs(appliedForce) >= fsMax * 0.96) {
          regime = 'threshold';
        } else {
          regime = 'static';
        }
      } else {
        const dir = Math.sign(appliedForce);
        friction = -dir * fk;
        netForce = appliedForce + friction;
        acc = netForce / mass;
        regime = 'sliding';
      }
    } else {
      const dirV = Math.sign(velocity);
      friction = -dirV * fk;
      netForce = appliedForce + friction;
      acc = netForce / mass;
      regime = (appliedForce * velocity <= 0 && Math.abs(appliedForce) <= fk + 1e-9)
        ? 'braking'
        : 'sliding';
    }

    return {
      weight: fixZero(weight),
      normal: fixZero(normal),
      fsMax: fixZero(fsMax),
      fk: fixZero(fk),
      friction: fixZero(friction),
      netForce: fixZero(netForce),
      acc: fixZero(acc),
      regime,
    };
  }

  function stepBlock(state, rawParams, dt) {
    const { mass, muS, muK, appliedForce } = sanitizeParams(rawParams);
    let x = Number(state.x ?? 0);
    let v = Number(state.v ?? 0);
    const stepDt = Math.max(0, Math.min(0.05, Number(dt ?? 0.016)));

    const current = evaluateBlock({ mass, muS, muK, appliedForce, velocity: v });
    if (Math.abs(v) < 1e-4) {
      if (Math.abs(appliedForce) <= current.fsMax + 1e-9) {
        v = 0;
        return { x, v: 0, ...evaluateBlock({ mass, muS, muK, appliedForce, velocity: 0 }) };
      }
      // Breakaway from rest
      v = current.acc * stepDt;
      x += 0.5 * v * stepDt;
      return { x, v: fixZero(v), ...evaluateBlock({ mass, muS, muK, appliedForce, velocity: v }) };
    }

    const vCandidate = v + current.acc * stepDt;
    if ((v > 0 && vCandidate <= 0) || (v < 0 && vCandidate >= 0)) {
      const tZero = current.acc !== 0 ? Math.min(stepDt, Math.abs(v / current.acc)) : stepDt;
      x += 0.5 * v * tZero;
      if (Math.abs(appliedForce) <= current.fsMax + 1e-9) {
        v = 0;
      } else {
        const restDt = stepDt - tZero;
        const post = evaluateBlock({ mass, muS, muK, appliedForce, velocity: 0 });
        v = post.acc * restDt;
        x += 0.5 * v * restDt;
      }
    } else {
      x += 0.5 * (v + vCandidate) * stepDt;
      v = vCandidate;
    }

    return {
      x,
      v: fixZero(v),
      ...evaluateBlock({ mass, muS, muK, appliedForce, velocity: v }),
    };
  }

  function evaluateTray({ boxMass = 2, muS = 0.35, muK = 0.25, trayAcc = 0 }) {
    const m = Math.max(0.5, Number(boxMass));
    const ms = Math.max(0, Number(muS));
    const mk = Math.min(ms, Math.max(0, Number(muK)));
    const aTray = Number(trayAcc);

    const weight = m * G;
    const normal = weight;
    const fsMax = ms * normal;
    const fk = mk * normal;
    const aMax = ms * G;

    let slipping = false;
    let boxAcc = aTray;
    let friction = m * aTray;
    let relAcc = 0;

    if (Math.abs(aTray) > aMax + 1e-9) {
      slipping = true;
      const dir = Math.sign(aTray);
      boxAcc = dir * mk * G;
      friction = m * boxAcc;
      relAcc = boxAcc - aTray;
    }

    return {
      weight: fixZero(weight),
      normal: fixZero(normal),
      fsMax: fixZero(fsMax),
      fk: fixZero(fk),
      aMax: fixZero(aMax),
      slipping,
      boxAcc: fixZero(boxAcc),
      friction: fixZero(friction),
      relAcc: fixZero(relAcc),
    };
  }

  function frictionCurvePoints({ mass = 4, muS = 0.35, muK = 0.25, maxForce = 40 }) {
    const normal = Math.max(0.5, mass) * G;
    const ms = Math.max(0, muS);
    const mk = Math.min(ms, Math.max(0, muK));
    const fsMax = ms * normal;
    const fk = mk * normal;
    const topF = Math.max(maxForce, fsMax * 1.35, 10);
    return {
      fsMax,
      fk,
      topF,
      points: [
        { F: 0, f: 0 },
        { F: fsMax, f: fsMax },
        { F: fsMax, f: fk },
        { F: topF, f: fk },
      ],
    };
  }

  return {
    G,
    SURFACES,
    evaluateBlock,
    stepBlock,
    evaluateTray,
    frictionCurvePoints,
  };
});
