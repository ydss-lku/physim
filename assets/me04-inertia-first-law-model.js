(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.ME04InertiaModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const G = 9.81;

  const SURFACES = {
    air: { id: 'air', muK: 0 },
    table: { id: 'table', muK: 0.08 },
    carpet: { id: 'carpet', muK: 0.30 },
  };

  function fixZero(n) {
    return Math.abs(n) < 1e-12 ? 0 : n;
  }

  function evaluateAirTrack(raw) {
    const mass = Math.max(0.5, Number(raw.mass ?? 2.0));
    const muK = Math.max(0, Number(raw.muK ?? 0));
    const v = Number(raw.v ?? 0);
    const pulseForce = Number(raw.pulseForce ?? 0);

    const weight = mass * G;
    const normal = weight;
    const fk = muK * normal;
    const appliedForce = pulseForce;

    let friction = 0;
    if (Math.abs(v) > 1e-6) {
      friction = -Math.sign(v) * fk;
    } else if (Math.abs(appliedForce) > 1e-6) {
      friction = Math.abs(appliedForce) <= fk + 1e-9
        ? -appliedForce
        : -Math.sign(appliedForce) * fk;
    }

    const netForce = fixZero(appliedForce + friction);
    const acc = fixZero(netForce / mass);

    let regime = 'rest';
    if (Math.abs(appliedForce) > 1e-6 && (Math.abs(v) > 1e-6 || Math.abs(acc) > 1e-6)) {
      regime = 'push';
    } else if (Math.abs(v) > 1e-6) {
      regime = Math.abs(friction) <= 1e-6 ? 'glide' : 'slowing';
    }

    return {
      weight: fixZero(weight),
      normal: fixZero(normal),
      fk: fixZero(fk),
      appliedForce: fixZero(appliedForce),
      friction: fixZero(friction),
      netForce,
      acc,
      regime,
    };
  }

  function stepAirTrack(simState, dt) {
    const totalDt = Math.max(0, Math.min(0.1, Number(dt ?? 0.016)));
    const mass = Math.max(0.5, Number(simState.mass ?? 2.0));
    const muK = Math.max(0, Number(simState.muK ?? 0));
    let x = Number(simState.x ?? 0);
    let v = Number(simState.v ?? 0);
    let t = Number(simState.t ?? 0);
    let pulseRemaining = Math.max(0, Number(simState.pulseRemaining ?? 0));
    let pulseForce = pulseRemaining > 1e-9 ? Number(simState.pulseForce ?? 0) : 0;

    const maxSub = 0.01;
    const steps = Math.max(1, Math.ceil(totalDt / maxSub));
    const subDt = totalDt / steps;

    for (let i = 0; i < steps; i++) {
      if (pulseRemaining <= 1e-9) {
        pulseRemaining = 0;
        pulseForce = 0;
      }
      const activeForce = pulseRemaining > 0 ? pulseForce : 0;
      const ev = evaluateAirTrack({ mass, muK, v, pulseForce: activeForce });

      if (Math.abs(v) > 1e-6) {
        const vCand = v + ev.acc * subDt;
        if ((v > 0 && vCand <= 0) || (v < 0 && vCand >= 0)) {
          const tZero = ev.acc !== 0 ? Math.min(subDt, Math.abs(v / ev.acc)) : subDt;
          x += 0.5 * v * tZero;
          if (Math.abs(activeForce) <= ev.fk + 1e-9) {
            v = 0;
          } else {
            const remDt = subDt - tZero;
            const post = evaluateAirTrack({ mass, muK, v: 0, pulseForce: activeForce });
            v = post.acc * remDt;
            x += 0.5 * v * remDt;
          }
        } else {
          x += 0.5 * (v + vCand) * subDt;
          v = vCand;
        }
      } else if (Math.abs(activeForce) > ev.fk + 1e-9) {
        v = ev.acc * subDt;
        x += 0.5 * v * subDt;
      } else {
        v = 0;
      }

      if (pulseRemaining > 0) {
        pulseRemaining = Math.max(0, pulseRemaining - subDt);
        if (pulseRemaining <= 1e-9) {
          pulseRemaining = 0;
          pulseForce = 0;
        }
      }
      t += subDt;
    }

    const finalEval = evaluateAirTrack({ mass, muK, v, pulseForce });
    return {
      mass,
      muK,
      x: fixZero(x),
      v: fixZero(v),
      t: fixZero(t),
      pulseForce: fixZero(pulseForce),
      pulseRemaining: fixZero(pulseRemaining),
      ...finalEval,
    };
  }

  function evaluateBusBraking({
    v0 = 10,
    brakeDecel = 5,
    mass = 60,
    beltOn = false,
    time = 0,
    cabinClearance = 1.6,
  } = {}) {
    const tBrakeStart = 1.0;
    const t = Math.max(0, Number(time));
    const u = Math.max(0.5, Number(v0));
    const d = Math.max(0.5, Number(brakeDecel));
    const m = Math.max(10, Number(mass));
    const belt = Boolean(beltOn);
    const clearance = Math.max(0.2, Number(cabinClearance));

    const weight = m * G;
    const normal = weight;
    const tStop = u / d;

    let xBus = 0;
    let xPass = 0;
    let vBus = u;
    let vPass = u;
    let aBus = 0;
    let aPass = 0;
    let beltForce = 0;
    let relDrift = 0;
    let hitFront = false;
    let phase = 'cruise';
    const xGhost = u * t;

    if (t < tBrakeStart) {
      xBus = u * t;
      xPass = xBus;
    } else {
      const tb = t - tBrakeStart;
      const tbClamped = Math.min(tb, tStop);
      vBus = Math.max(0, u - d * tb);
      aBus = tb < tStop - 1e-9 ? -d : 0;
      xBus = u * tBrakeStart + u * tbClamped - 0.5 * d * tbClamped * tbClamped;

      if (belt) {
        xPass = xBus;
        vPass = vBus;
        aPass = aBus;
        beltForce = m * aPass;
        relDrift = 0;
        hitFront = false;
        phase = aBus !== 0 ? 'braking' : 'stopped';
      } else {
        const dStop = 0.5 * d * tStop * tStop;
        const tImpact = dStop >= clearance - 1e-12
          ? Math.sqrt((2 * clearance) / d)
          : tStop + (clearance - dStop) / u;

        if (tb < tImpact - 1e-9) {
          xPass = u * t;
          vPass = u;
          aPass = 0;
          beltForce = 0;
          relDrift = xPass - xBus;
          hitFront = false;
          phase = 'sliding_forward';
        } else {
          xPass = xBus + clearance;
          vPass = vBus;
          aPass = aBus;
          beltForce = 0;
          relDrift = clearance;
          hitFront = true;
          phase = aBus !== 0 ? 'impact' : 'stopped';
        }
      }
    }

    return {
      xBus: fixZero(xBus),
      xPass: fixZero(xPass),
      xGhost: fixZero(xGhost),
      vBus: fixZero(vBus),
      vPass: fixZero(vPass),
      aBus: fixZero(aBus),
      aPass: fixZero(aPass),
      beltForce: fixZero(beltForce),
      weight: fixZero(weight),
      normal: fixZero(normal),
      relDrift: fixZero(relDrift),
      hitFront,
      phase,
      tBrakeStart,
      tStop: fixZero(tStop),
    };
  }

  return {
    G,
    SURFACES,
    evaluateAirTrack,
    stepAirTrack,
    evaluateBusBraking,
  };
});
