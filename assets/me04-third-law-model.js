(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.ME04ThirdLawModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const SCENES = {
    book: {
      id: 'book',
      forces: [
        {
          id: 'N_on_book',
          labelEn: 'R (Table → Book)',
          labelZh: 'R（桌面 → 書本）',
          shortLabel: 'R',
          body: 'book',
          partner: 'table',
          nature: 'normal',
          dir: 'up',
          pairId: 'norm_bt',
          balanceGroup: 'book_eq',
        },
        {
          id: 'W_on_book',
          labelEn: 'W (Earth → Book)',
          labelZh: 'W（地球 → 書本）',
          shortLabel: 'W',
          body: 'book',
          partner: 'earth',
          nature: 'gravity',
          dir: 'down',
          pairId: 'grav_eb',
          balanceGroup: 'book_eq',
        },
        {
          id: 'N_on_table',
          labelEn: 'N (Book → Table)',
          labelZh: 'N（書本 → 桌面）',
          shortLabel: 'N',
          body: 'table',
          partner: 'book',
          nature: 'normal',
          dir: 'down',
          pairId: 'norm_bt',
          balanceGroup: null,
        },
        {
          id: 'W_on_earth',
          labelEn: "W' (Book → Earth)",
          labelZh: "W'（書本 → 地球）",
          shortLabel: "W'",
          body: 'earth',
          partner: 'book',
          nature: 'gravity',
          dir: 'up',
          pairId: 'grav_eb',
          balanceGroup: null,
        },
      ],
    },
    hanging: {
      id: 'hanging',
      forces: [
        {
          id: 'T_on_block',
          labelEn: 'T (String → Block)',
          labelZh: 'T（細繩 → 木塊）',
          shortLabel: 'T',
          body: 'block',
          partner: 'string',
          nature: 'tension',
          dir: 'up',
          pairId: 'tens_bs',
          balanceGroup: 'block_eq',
        },
        {
          id: 'W_on_block',
          labelEn: 'W (Earth → Block)',
          labelZh: 'W（地球 → 木塊）',
          shortLabel: 'W',
          body: 'block',
          partner: 'earth',
          nature: 'gravity',
          dir: 'down',
          pairId: 'grav_eb',
          balanceGroup: 'block_eq',
        },
        {
          id: 'T_on_string',
          labelEn: "T' (Block → String)",
          labelZh: "T'（木塊 → 細繩）",
          shortLabel: "T'",
          body: 'string',
          partner: 'block',
          nature: 'tension',
          dir: 'down',
          pairId: 'tens_bs',
          balanceGroup: null,
        },
        {
          id: 'W_on_earth',
          labelEn: "W' (Block → Earth)",
          labelZh: "W'（木塊 → 地球）",
          shortLabel: "W'",
          body: 'earth',
          partner: 'block',
          nature: 'gravity',
          dir: 'up',
          pairId: 'grav_eb',
          balanceGroup: null,
        },
      ],
    },
    tug: {
      id: 'tug',
      forces: [
        {
          id: 'F_B_on_A',
          labelEn: 'F (B → A)',
          labelZh: 'F（B → A）',
          shortLabel: 'F_BA',
          body: 'A',
          partner: 'B',
          nature: 'tension',
          dir: 'right',
          pairId: 'pull_ab',
          balanceGroup: 'A_eq',
        },
        {
          id: 'f_floor_A',
          labelEn: 'f (Floor → A)',
          labelZh: 'f（地面 → A）',
          shortLabel: 'f_A',
          body: 'A',
          partner: 'floor',
          nature: 'friction',
          dir: 'left',
          pairId: 'fric_af',
          balanceGroup: 'A_eq',
        },
        {
          id: 'F_A_on_B',
          labelEn: 'F (A → B)',
          labelZh: 'F（A → B）',
          shortLabel: 'F_AB',
          body: 'B',
          partner: 'A',
          nature: 'tension',
          dir: 'left',
          pairId: 'pull_ab',
          balanceGroup: 'B_eq',
        },
        {
          id: 'f_floor_B',
          labelEn: 'f (Floor → B)',
          labelZh: 'f（地面 → B）',
          shortLabel: 'f_B',
          body: 'B',
          partner: 'floor',
          nature: 'friction',
          dir: 'right',
          pairId: 'fric_bf',
          balanceGroup: 'B_eq',
        },
        {
          id: 'f_A_on_floor',
          labelEn: "f' (A → Floor)",
          labelZh: "f'（A → 地面）",
          shortLabel: "f'_A",
          body: 'floor',
          partner: 'A',
          nature: 'friction',
          dir: 'right',
          pairId: 'fric_af',
          balanceGroup: null,
        },
        {
          id: 'f_B_on_floor',
          labelEn: "f' (B → Floor)",
          labelZh: "f'（B → 地面）",
          shortLabel: "f'_B",
          body: 'floor',
          partner: 'B',
          nature: 'friction',
          dir: 'left',
          pairId: 'fric_bf',
          balanceGroup: null,
        },
      ],
    },
  };

  function opposite(d1, d2) {
    return (
      (d1 === 'up' && d2 === 'down') ||
      (d1 === 'down' && d2 === 'up') ||
      (d1 === 'left' && d2 === 'right') ||
      (d1 === 'right' && d2 === 'left')
    );
  }

  function classifyPair(sceneId, id1, id2) {
    const scene = SCENES[sceneId];
    if (!scene || id1 === id2) return null;
    const f1 = scene.forces.find(f => f.id === id1);
    const f2 = scene.forces.find(f => f.id === id2);
    if (!f1 || !f2) return null;

    const sameMagnitude = true; // All equilibrium pairs in these scenes share equal magnitude.
    const oppositeDirection = opposite(f1.dir, f2.dir);
    const sameNature = f1.nature === f2.nature;
    const differentBodies = f1.body !== f2.body;
    const mutualInteraction = f1.pairId === f2.pairId;
    const sameBodyBalanced = Boolean(f1.balanceGroup && f1.balanceGroup === f2.balanceGroup);

    let relation = 'neither';
    if (mutualInteraction && oppositeDirection && differentBodies && sameNature) {
      relation = 'action-reaction';
    } else if (sameBodyBalanced && oppositeDirection) {
      relation = 'balanced';
    }

    return {
      relation,
      sameMagnitude,
      oppositeDirection,
      sameNature,
      differentBodies,
      mutualInteraction,
      f1,
      f2,
    };
  }

  function evaluatePushOff({ massA = 80, massB = 40, pushForce = 120, duration = 0.6, time = 0 }) {
    const mA = Math.max(10, Number(massA));
    const mB = Math.max(10, Number(massB));
    const F = Math.max(0, Number(pushForce));
    const dur = Math.max(0.1, Number(duration));
    const t = Math.max(0, Number(time));

    const inContact = t <= dur + 1e-9;
    const forceOnB = inContact ? F : 0;
    const forceOnA = inContact ? -F : 0;

    const aA = forceOnA / mA;
    const aB = forceOnB / mB;

    const tActive = Math.min(t, dur);
    const tCoast = Math.max(0, t - dur);

    const vA = (-F / mA) * tActive;
    const vB = (F / mB) * tActive;

    const xA = 0.5 * (-F / mA) * tActive * tActive + vA * tCoast;
    const xB = 0.5 * (F / mB) * tActive * tActive + vB * tCoast;

    return {
      time: t,
      inContact,
      forceMag: inContact ? F : 0,
      forceOnA: forceOnA === 0 ? 0 : forceOnA,
      forceOnB,
      aA: aA === 0 ? 0 : aA,
      aB,
      vA: vA === 0 ? 0 : vA,
      vB,
      xA: xA === 0 ? 0 : xA,
      xB,
    };
  }

  return {
    SCENES,
    classifyPair,
    evaluatePushOff,
  };
});
