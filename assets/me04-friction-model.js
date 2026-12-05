(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.ME04FrictionModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const G = 9.81;

  const SURFACES = {
    ice: { id: 'ice', mu: 0.10 },
    wood: { id: 'wood', mu: 0.35 },
    sandpaper: { id: 'sandpaper', mu: 0.65 },
  };

  function fixZero(n) {
    return Math.abs(n) < 1e-12 ? 0 : n;
  }

  function resolveMu(params) {
    const surfacePreset = params.surface ? SURFACES[params.surface] : undefined;
    return Math.max(0, Number(params.mu ?? surfacePreset?.mu ?? params.muS ?? 0.35));
  }

  function sanitizeParams(params) {
    const mass = Math.max(0.5, Number(params.mass ?? 4));
    const mu = resolveMu(params);
    const appliedForce = Number(params.appliedForce ?? 0);
    const velocity = Number(params.velocity ?? 0);
    return { mass, mu, appliedForce, velocity };
  }

  function evaluateBlock(rawParams) {
    const { mass, mu, appliedForce, velocity } = sanitizeParams(rawParams);
    const weight = mass * G;
    const normal = weight;
    const fMax = mu * normal;

    let friction = 0;
    let netForce = 0;
    let acc = 0;
    let regime = 'rest';

    if (Math.abs(velocity) < 1e-4) {
      if (Math.abs(appliedForce) <= fMax + 1e-9) {
        friction = -appliedForce;
        netForce = 0;
        acc = 0;
        if (Math.abs(appliedForce) < 1e-6) {
          regime = 'rest';
        } else if (fMax > 0 && Math.abs(appliedForce) >= fMax * 0.96) {
          regime = 'threshold';
        } else {
          regime = 'static';
        }
      } else {
        const dir = Math.sign(appliedForce);
        friction = -dir * fMax;
        netForce = appliedForce + friction;
        acc = netForce / mass;
        regime = 'sliding';
      }
    } else {
      const dirV = Math.sign(velocity);
      friction = -dirV * fMax;
      netForce = appliedForce + friction;
      acc = netForce / mass;
      regime = (appliedForce * velocity <= 0 && Math.abs(appliedForce) <= fMax + 1e-9)
        ? 'braking'
        : 'sliding';
    }

    return {
      weight: fixZero(weight),
      normal: fixZero(normal),
      fMax: fixZero(fMax),
      fsMax: fixZero(fMax),
      fk: fixZero(fMax),
      friction: fixZero(friction),
      netForce: fixZero(netForce),
      acc: fixZero(acc),
      regime,
    };
  }

  function stepBlock(state, rawParams, dt) {
    const { mass, mu, appliedForce } = sanitizeParams(rawParams);
    let x = Number(state.x ?? 0);
    let v = Number(state.v ?? 0);
    const stepDt = Math.max(0, Math.min(0.05, Number(dt ?? 0.016)));

    const current = evaluateBlock({ mass, mu, appliedForce, velocity: v });
    if (Math.abs(v) < 1e-4) {
      if (Math.abs(appliedForce) <= current.fMax + 1e-9) {
        v = 0;
        return { x, v: 0, ...evaluateBlock({ mass, mu, appliedForce, velocity: 0 }) };
      }
      // Breakaway from rest
      v = current.acc * stepDt;
      x += 0.5 * v * stepDt;
      return { x, v: fixZero(v), ...evaluateBlock({ mass, mu, appliedForce, velocity: v }) };
    }

    const vCandidate = v + current.acc * stepDt;
    if ((v > 0 && vCandidate <= 0) || (v < 0 && vCandidate >= 0)) {
      const tZero = current.acc !== 0 ? Math.min(stepDt, Math.abs(v / current.acc)) : stepDt;
      x += 0.5 * v * tZero;
      if (Math.abs(appliedForce) <= current.fMax + 1e-9) {
        v = 0;
      } else {
        const restDt = stepDt - tZero;
        const post = evaluateBlock({ mass, mu, appliedForce, velocity: 0 });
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
      ...evaluateBlock({ mass, mu, appliedForce, velocity: v }),
    };
  }

  function evaluateTray(rawParams = {}) {
    const m = Math.max(0.5, Number(rawParams.boxMass ?? 2));
    const mu = resolveMu(rawParams);
    const aTray = Number(rawParams.trayAcc ?? 0);

    const weight = m * G;
    const normal = weight;
    const fMax = mu * normal;
    const aMax = fMax / m;

    let slipping = false;
    let boxAcc = aTray;
    let friction = m * aTray;
    let relAcc = 0;

    if (Math.abs(aTray) > aMax + 1e-9) {
      slipping = true;
      const dir = Math.sign(aTray);
      friction = dir * fMax;
      boxAcc = friction / m;
      relAcc = boxAcc - aTray;
    }

    return {
      weight: fixZero(weight),
      normal: fixZero(normal),
      fMax: fixZero(fMax),
      fsMax: fixZero(fMax),
      fk: fixZero(fMax),
      aMax: fixZero(aMax),
      slipping,
      boxAcc: fixZero(boxAcc),
      friction: fixZero(friction),
      relAcc: fixZero(relAcc),
    };
  }

  function frictionCurvePoints(rawParams = {}) {
    const mass = Number(rawParams.mass ?? 4);
    const maxForce = Number(rawParams.maxForce ?? 40);
    const normal = Math.max(0.5, mass) * G;
    const mu = resolveMu(rawParams);
    const fMax = mu * normal;
    const topF = Math.max(maxForce, fMax * 1.35, 10);
    return {
      fMax,
      fsMax: fMax,
      fk: fMax,
      topF,
      points: [
        { F: 0, f: 0 },
        { F: fMax, f: fMax },
        { F: topF, f: fMax },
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
