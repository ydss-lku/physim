import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const Inertia = require('../assets/me04-inertia-first-law-model.js');
const Fbd = require('../assets/me04-fbd-practice-model.js');

function closeTo(actual, expected, tol = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= tol, `expected ${actual} to be close to ${expected}`);
}

test('Inertia model: air-track push, uniform zero-force glide, 2x inertia mass & carpet braking', () => {
  // Brief 20 N push for 0.4 s on 2.0 kg frictionless glider reaches v = 4.0 m s^-1
  let sim = { x: 0, v: 0, t: 0, mass: 2.0, muK: 0, pulseForce: 20, pulseRemaining: 0.40 };
  for (let i = 0; i < 40; i++) {
    sim = Inertia.stepAirTrack(sim, 0.01);
  }
  closeTo(sim.v, 4.0, 1e-4);
  assert.equal(sim.pulseForce, 0);
  assert.equal(sim.netForce, 0);
  assert.equal(sim.regime, 'glide');

  // Step 2.0 s more with zero net force: speed remains constant at 4.0 m s^-1
  const xBefore = sim.x;
  for (let i = 0; i < 40; i++) {
    sim = Inertia.stepAirTrack(sim, 0.05);
  }
  closeTo(sim.v, 4.0, 1e-4);
  closeTo(sim.x - xBefore, 8.0, 1e-3);
  assert.equal(sim.netForce, 0);

  // Double mass (4.0 kg) with same impulse acquires half the speed (2.0 m s^-1)
  let heavy = { x: 0, v: 0, t: 0, mass: 4.0, muK: 0, pulseForce: 20, pulseRemaining: 0.40 };
  for (let i = 0; i < 40; i++) {
    heavy = Inertia.stepAirTrack(heavy, 0.01);
  }
  closeTo(heavy.v, 2.0, 1e-4);

  // Rough carpet decelerates small velocity cleanly to rest at v = 0 without reversing
  const stopped = Inertia.stepAirTrack({
    x: 1.0, v: 0.03, t: 2.0, mass: 2.0, muK: 0.30, pulseForce: 0, pulseRemaining: 0,
  }, 0.05);
  assert.equal(stopped.v, 0);
  assert.equal(stopped.friction, 0);
  assert.equal(stopped.regime, 'rest');
});

test('Inertia model: bus braking unbelted inertia vs belted deceleration & short-stop clearance', () => {
  // Cruise before braking
  const cruise = Inertia.evaluateBusBraking({ v0: 10, brakeDecel: 5, mass: 60, beltOn: false, time: 0.5 });
  assert.equal(cruise.phase, 'cruise');
  closeTo(cruise.vPass, 10);
  closeTo(cruise.relDrift, 0);

  // Unbelted passenger maintains constant v0 while bus decelerates before impact
  const slide = Inertia.evaluateBusBraking({ v0: 10, brakeDecel: 5, mass: 60, beltOn: false, time: 1.5, cabinClearance: 1.6 });
  assert.equal(slide.phase, 'sliding_forward');
  closeTo(slide.vBus, 7.5);
  closeTo(slide.vPass, 10.0);
  closeTo(slide.aPass, 0);
  closeTo(slide.beltForce, 0);
  closeTo(slide.relDrift, 0.625);
  assert.equal(slide.hitFront, false);

  // Unbelted passenger eventually hits front clearance at t >= 1.8 s
  const hit = Inertia.evaluateBusBraking({ v0: 10, brakeDecel: 5, mass: 60, beltOn: false, time: 2.0, cabinClearance: 1.6 });
  assert.equal(hit.hitFront, true);
  closeTo(hit.relDrift, 1.6);
  closeTo(hit.vPass, hit.vBus);

  // Belted passenger decelerates with the bus, requiring F_belt = m * a
  const belted = Inertia.evaluateBusBraking({ v0: 10, brakeDecel: 5, mass: 60, beltOn: true, time: 1.5 });
  assert.equal(belted.phase, 'braking');
  closeTo(belted.vPass, belted.vBus);
  closeTo(belted.beltForce, -300);
  closeTo(belted.relDrift, 0);
  assert.equal(belted.hitFront, false);

  // Short-stop edge case where bus stops before drift reaches clearance: passenger keeps gliding at v0 until impact
  const shortStop = Inertia.evaluateBusBraking({ v0: 4, brakeDecel: 8, mass: 60, beltOn: false, time: 1.55, cabinClearance: 1.6 });
  assert.equal(shortStop.hitFront, false);
  closeTo(shortStop.vBus, 0);
  closeTo(shortStop.vPass, 4);
  const shortHit = Inertia.evaluateBusBraking({ v0: 4, brakeDecel: 8, mass: 60, beltOn: false, time: 1.80, cabinClearance: 1.6 });
  assert.equal(shortHit.hitFront, true);
  closeTo(shortHit.vPass, 0);
});

test('FBD Practice model: all 12 curated scenarios pass model answers & catch key misconception traps', () => {
  assert.equal(Fbd.SCENARIOS.length, 12);

  // 1. All 12 expected solutions pass strictly
  for (const sc of Fbd.SCENARIOS) {
    const res = Fbd.gradeFbd(sc.id, sc.expected);
    assert.equal(res.passed, true, `Expected solution failed for scenario ${sc.id}: ${res.summaryEn}`);
  }

  // 2. Drawing F_net is always caught as a trap
  const netTrap = Fbd.gradeFbd('book_table', [
    { type: 'W', dir: 'down', mag: 'med' },
    { type: 'R', dir: 'up', mag: 'med' },
    { type: 'F_net', dir: 'up', mag: 'short' },
  ]);
  assert.equal(netTrap.passed, false);
  assert.ok(netTrap.trapsHit.includes('F_net'));

  // 3. Rising ball phantom throwing force trap
  const risingTrap = Fbd.gradeFbd('rising_ball', [
    { type: 'W', dir: 'down', mag: 'med' },
    { type: 'F_push', dir: 'up', mag: 'med' },
  ]);
  assert.equal(risingTrap.passed, false);
  assert.ok(risingTrap.trapsHit.includes('F_push'));

  // 4. Ball at apex empty FBD trap
  const apexTrap = Fbd.gradeFbd('ball_apex', []);
  assert.equal(apexTrap.passed, false);
  assert.ok(apexTrap.trapsHit.includes('empty'));

  // 5. Block slowing wrong friction direction trap
  const slowTrap = Fbd.gradeFbd('block_slowing', [
    { type: 'W', dir: 'down', mag: 'med' },
    { type: 'R', dir: 'up', mag: 'med' },
    { type: 'f', dir: 'right', mag: 'short' },
  ]);
  assert.equal(slowTrap.passed, false);
  assert.equal(slowTrap.wrongDirection.length, 1);

  // 6. Relative length enforcement (lift accelerating upward requires R > W)
  const liftEqualFail = Fbd.gradeFbd('lift_accel_up', [
    { type: 'W', dir: 'down', mag: 'med' },
    { type: 'R', dir: 'up', mag: 'med' },
  ]);
  assert.equal(liftEqualFail.passed, false);
  assert.equal(liftEqualFail.wrongMagnitude.length, 1);

  // 7. Constant velocity equal horizontal arrows enforcement
  const constVUnequalFail = Fbd.gradeFbd('block_const_v', [
    { type: 'W', dir: 'down', mag: 'med' },
    { type: 'R', dir: 'up', mag: 'med' },
    { type: 'F_push', dir: 'right', mag: 'long' },
    { type: 'f', dir: 'left', mag: 'short' },
  ]);
  assert.equal(constVUnequalFail.passed, false);
  assert.equal(constVUnequalFail.wrongMagnitude.length, 1);

  // 8. Hanging lamp symmetric angled tension check (accepts matching pair, rejects asymmetric)
  const lampAsymFail = Fbd.gradeFbd('hanging_lamp', [
    { type: 'W', dir: 'down', mag: 'short' },
    { type: 'T', dir: 'up-left', mag: 'short' },
    { type: 'T', dir: 'up-right', mag: 'long' },
  ]);
  assert.equal(lampAsymFail.passed, false);
  assert.equal(lampAsymFail.wrongMagnitude.length, 1);

  // 9. Box on tray leftward friction trap
  const trayTrap = Fbd.gradeFbd('box_on_tray', [
    { type: 'W', dir: 'down', mag: 'med' },
    { type: 'R', dir: 'up', mag: 'med' },
    { type: 'f', dir: 'left', mag: 'short' },
  ]);
  assert.equal(trayTrap.passed, false);
  assert.ok(trayTrap.trapsHit.includes('f:left'));

  // 10. Two pushed blocks front block B rejects direct F_push
  const frontTrap = Fbd.gradeFbd('two_blocks_front', [
    { type: 'W', dir: 'down', mag: 'med' },
    { type: 'R', dir: 'up', mag: 'med' },
    { type: 'F_push', dir: 'right', mag: 'short' },
  ]);
  assert.equal(frontTrap.passed, false);
  assert.ok(frontTrap.trapsHit.includes('F_push'));
});
