(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (typeof root !== 'undefined') root.ME04FbdPracticeModel = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
  'use strict';

  const FORCE_TYPES = {
    W: { id: 'W', symbol: 'W', nameEn: 'Weight W', nameZh: '重力 W', colorVar: '--vec-weight' },
    R: { id: 'R', symbol: 'R', nameEn: 'Normal R', nameZh: '法向反作用力 R', colorVar: '--vec-normal' },
    f: { id: 'f', symbol: 'f', nameEn: 'Friction f', nameZh: '摩擦力 f', colorVar: '--vec-friction' },
    T: { id: 'T', symbol: 'T', nameEn: 'Tension T', nameZh: '張力 T', colorVar: '--vec-tension' },
    F_air: { id: 'F_air', symbol: 'F_air', nameEn: 'Air resistance', nameZh: '空氣阻力', colorVar: '--vec-vel' },
    F_push: { id: 'F_push', symbol: 'F_push', nameEn: 'Push / Hand', nameZh: '外加推力', colorVar: '--vec-applied' },
    N_contact: { id: 'N_contact', symbol: 'N', nameEn: 'Contact N (A→B)', nameZh: '接觸推力 N (A→B)', colorVar: '--vec-applied' },
    F_net: { id: 'F_net', symbol: 'F_net', nameEn: 'Net force F_net', nameZh: '淨力 F_net', colorVar: '--vec-net', isTrap: true },
  };

  const DIRECTIONS = ['up', 'down', 'left', 'right', 'up-left', 'up-right'];

  const MAGNITUDES = { short: 1, med: 2, long: 3 };

  const SCENARIOS = [
    {
      id: 'book_table',
      shape: 'block',
      titleEn: 'Stationary Book on Table',
      titleZh: '桌面上靜止的書本',
      promptEn: 'Draw the FBD for the book resting at rest on a horizontal table.',
      promptZh: '畫出平放在水平桌面上靜止書本的隔離體圖。',
      hintEn: 'Only vertical gravity W and support R from the table touch the book. Since a = 0, both arrows must have equal length.',
      hintZh: '只有向下的重力 W 和桌面提供的向上支持力 R。因靜止平衡，兩箭號長度必須相等。',
      explainEn: 'Earth pulls down (W) and the table pushes up (R). Since v = 0 and a = 0, R = W.',
      explainZh: '地球向下吸引書本（W），桌面向上支持書本（R）。因靜止平衡，R = W。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
        { type: 'R', dir: 'up', mag: 'med' },
      ],
      relations: [['equal', 'R', 'W']],
      traps: [
        {
          type: 'f',
          msgEn: 'No horizontal tendency to slide exists, so horizontal friction is zero on a level table.',
          msgZh: '書本沒有水平滑動趨勢，水平桌面上的靜摩擦力為零。',
        },
      ],
    },
    {
      id: 'rising_ball',
      shape: 'ball',
      titleEn: 'Rising Ball (After Release)',
      titleZh: '離手上升中的球（忽略空氣阻力）',
      promptEn: 'A ball was tossed upward and has LEFT the hand while still moving up (ignore air resistance). Draw its FBD.',
      promptZh: '一個球被垂直向上拋出，離手後仍在上升（忽略空氣阻力）。畫出球的隔離體圖。',
      hintEn: 'Once the ball leaves your hand, what touches it now? Ignore air resistance.',
      hintZh: '球已離開手掌且忽略空氣阻力，現時還有甚麼接觸並施力於它？',
      explainEn: 'After release, only Earth’s gravity W acts downward! Moving upward is due to initial velocity (inertia), NOT an upward force.',
      explainZh: '離手後只有向下的重力 W！球繼續向上飛是憑慣性維持初速，並不存在向上的「拋力」。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
      ],
      relations: [],
      traps: [
        {
          type: 'F_push',
          msgEn: 'Misconception trap! Once tossed, the hand no longer touches the ball — there is NO upward throwing force keeping it rising.',
          msgZh: '常見迷思！球一旦離手，手便不再接觸球，因此沒有向上的「推力 / 拋力」。',
        },
      ],
    },
    {
      id: 'ball_apex',
      shape: 'ball',
      titleEn: 'Ball at Highest Point (v = 0)',
      titleZh: '到達最高點（v = 0）的球',
      promptEn: 'At the very top of its flight, the ball is momentarily at rest (v = 0, ignore air resistance). Draw its FBD.',
      promptZh: '球到達最高點的一瞬靜止不動（v = 0，忽略空氣阻力）。畫出球的隔離體圖。',
      hintEn: 'Does Earth stop pulling when v = 0? If F_net were zero, the ball would hover at the ceiling!',
      hintZh: 'v = 0 時地球會暫停吸引球嗎？若此刻淨力為零，球便會永遠懸浮在空中！',
      explainEn: 'Even at v = 0, gravity W still pulls downward (a = −9.81 m s⁻²), reversing the ball’s velocity immediately.',
      explainZh: '即使在最高點瞬時靜止，重力 W 仍持續向下作用（a = −9.81 m s⁻²），使球隨即向下加速下落。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
      ],
      relations: [],
      traps: [
        {
          type: 'F_push',
          msgEn: 'No upward force balances gravity at the apex — the ball has downward acceleration g.',
          msgZh: '在最高點沒有向上的力抵銷重力，球仍具有向下的加速度 g。',
        },
      ],
    },
    {
      id: 'airtrack_glide',
      shape: 'block',
      titleEn: 'Glider on Frictionless Air Track (v = const)',
      titleZh: '氣墊導軌上勻速向右滑行的滑車',
      promptEn: 'A glider coasts RIGHT at steady velocity v on a horizontal frictionless air track after being pushed earlier. Draw its FBD.',
      promptZh: '滑車受推離手後，在無摩擦水平氣墊導軌上向右勻速滑行。畫出滑車的隔離體圖。',
      hintEn: 'By Newton’s First Law, no horizontal force is needed to keep gliding on a frictionless track.',
      hintZh: '根據牛頓第一定律，在無摩擦導軌上保持勻速前進並不需要任何水平力。',
      explainEn: 'Only vertical W and R balance out (R = W). Zero horizontal force maintains constant rightward velocity.',
      explainZh: '只有鉛垂方向的 W 與 R 互相平衡（R = W）。水平方向無受力，故能維持勻速向右滑行。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
        { type: 'R', dir: 'up', mag: 'med' },
      ],
      relations: [['equal', 'R', 'W']],
      traps: [
        {
          type: 'F_push',
          msgEn: 'Misconception trap! Motion does NOT require a forward force when there is no friction.',
          msgZh: '常見迷思！在無摩擦的情況下，保持運動並不需要額外向前的「維持力」。',
        },
        {
          type: 'f',
          msgEn: 'The air track is frictionless, so friction f = 0.',
          msgZh: '氣墊導軌表面無摩擦，不應加入摩擦力 f。',
        },
      ],
    },
    {
      id: 'block_slowing',
      shape: 'block',
      titleEn: 'Block Slowing Down on Rough Floor',
      titleZh: '在粗糙地面向右減速滑行的木塊',
      promptEn: 'After a kick, a block slides RIGHT across a rough horizontal floor and slows down. Draw its FBD.',
      promptZh: '木塊被踢後在粗糙水平地面上向右滑行並逐漸減速。畫出木塊的隔離體圖。',
      hintEn: 'The kick ended, so nothing pushes right; rough floor friction opposes the sliding direction.',
      hintZh: '腳已離開木塊故無向右推力；粗糙地面的動摩擦力方向與滑動方向相反。',
      explainEn: 'Weight W and normal R balance vertically, while kinetic friction f acts LEFT to decelerate the rightward motion.',
      explainZh: 'W 與 R 在垂直方向平衡，而動摩擦力 f 向左作用，使向右滑動的木塊減速。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
        { type: 'R', dir: 'up', mag: 'med' },
        { type: 'f', dir: 'left', mag: 'short' },
      ],
      relations: [['equal', 'R', 'W']],
      traps: [
        {
          type: 'F_push',
          msgEn: 'After release, no hand/foot pushes forward — velocity to the right is NOT a force!',
          msgZh: '離腳後已無推力！木塊繼續向右是因為慣性，不是受到向前的推力。',
        },
        {
          type: 'f',
          dir: 'right',
          msgEn: 'Check direction: friction opposes the rightward sliding motion, so f must point LEFT.',
          msgZh: '留意方向：木塊正向右滑行，動摩擦力阻礙滑動，故 f 必須指向左方。',
        },
      ],
    },
    {
      id: 'block_const_v',
      shape: 'block',
      titleEn: 'Block Pushed Right at Constant Velocity',
      titleZh: '在粗糙地面被推着向右勻速移動的木塊',
      promptEn: 'A hand pushes a block RIGHT across a rough floor at CONSTANT velocity. Draw its FBD (pay attention to lengths!).',
      promptZh: '手在粗糙地面上推着木塊以「恆定速度」向右移動。畫出木塊的隔離體圖（留意箭號長度！）。',
      hintEn: 'Constant velocity means a = 0 and horizontal forces balance: Push F_push must match friction f in length!',
      hintZh: '勻速移動代表 a = 0，水平受力必須平衡：推力 F_push 與摩擦力 f 的長度應相等！',
      explainEn: 'R = W vertically, and F_push = f horizontally (equal opposite arrows) give F_net = 0 so velocity remains constant.',
      explainZh: '垂直方向 R = W，水平方向推力與摩擦力大小相等（長度相同）、方向相反，故淨力為零並保持勻速。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
        { type: 'R', dir: 'up', mag: 'med' },
        { type: 'F_push', dir: 'right', mag: 'med' },
        { type: 'f', dir: 'left', mag: 'med' },
      ],
      relations: [
        ['equal', 'R', 'W'],
        ['equal', 'F_push', 'f'],
      ],
      traps: [
        {
          type: 'f',
          dir: 'right',
          msgEn: 'Friction opposes the motion to the right, so f points LEFT.',
          msgZh: '摩擦力阻礙向右的滑動，故應指向左方。',
        },
      ],
    },
    {
      id: 'lift_accel_up',
      shape: 'block',
      titleEn: 'Passenger in Lift Accelerating Upward',
      titleZh: '隨升降機向上加速的乘客',
      promptEn: 'A passenger stands inside a lift accelerating UPWARD (a ↑). Draw the passenger’s FBD (compare R vs W lengths!).',
      promptZh: '乘客站在向上加速（a ↑）的升降機內。畫出乘客的隔離體圖（比較 R 與 W 的箭號長度！）。',
      hintEn: 'Upward acceleration needs an upward net force R − W > 0, so make R strictly LONGER than W.',
      hintZh: '向上加速需要向上的淨力 R − W > 0，因此向上的支持力 R 必須嚴格長於重力 W。',
      explainEn: 'Normal reaction R > W gives F_net = R − W = ma upward; you feel heavier because R increases while W stays mg.',
      explainZh: '支持力 R 大於真實重力 W，提供向上的淨力 R − W = ma；人感到變重正是因為 R 增大了。',
      expected: [
        { type: 'W', dir: 'down', mag: 'short' },
        { type: 'R', dir: 'up', mag: 'long' },
      ],
      relations: [['greater', 'R', 'W']],
      traps: [
        {
          type: 'T',
          msgEn: 'The cable pulls the lift cabin, not directly on the passenger’s feet! The floor exerts Normal reaction R.',
          msgZh: '鋼索拉着升降機箱而非直接拉在乘客身上！地板施於乘客的是法向支持力 R。',
        },
      ],
    },
    {
      id: 'skydiver_terminal',
      shape: 'ball',
      titleEn: 'Skydiver at Terminal Velocity',
      titleZh: '達致終端速度下落的跳傘員',
      promptEn: 'A skydiver with an open parachute falls straight down at constant TERMINAL VELOCITY. Draw their FBD.',
      promptZh: '打開降落傘的跳傘員以恆定的「終端速度」垂直向下落。畫出跳傘員系統的隔離體圖。',
      hintEn: 'Constant velocity means zero acceleration (a = 0), so upward Air resistance F_air equals downward Weight W in length.',
      hintZh: '終端速度即勻速下落（a = 0），故向上的空氣阻力 F_air 與向下的重力 W 長度相等。',
      explainEn: 'At terminal velocity, upward air drag F_air completely balances downward weight W (F_net = 0, a = 0).',
      explainZh: '達致終端速度時，向上的空氣阻力 F_air 與向下的重力 W 完全平衡（淨力為零、a = 0）。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
        { type: 'F_air', dir: 'up', mag: 'med' },
      ],
      relations: [['equal', 'F_air', 'W']],
      traps: [
        {
          type: 'R',
          msgEn: 'Normal reaction R only comes from touching a solid surface, not air. Choose Air resistance F_air instead!',
          msgZh: '法向反作用力 R 只在接觸固體表面時出現；空氣施加的阻力請選「空氣阻力 F_air」。',
        },
      ],
    },
    {
      id: 'box_on_tray',
      shape: 'block',
      titleEn: 'Box on Accelerating Tray (No Slip)',
      titleZh: '放在向右加速托盤上的無滑動木塊',
      promptEn: 'A small box rests on a rough tray accelerating RIGHT without slipping (a →). Draw the FBD of the TOP BOX.',
      promptZh: '小木塊放在粗糙托盤上，隨托盤一同向右加速（無相對滑動）。畫出上方木塊的隔離體圖。',
      hintEn: 'No hand touches the top box! What horizontal force accelerates the box to the right with the tray?',
      hintZh: '沒有手推着上方木塊！靠甚麼水平力令木塊隨托盤一起向右加速？',
      explainEn: 'Without friction the box would lag left behind the accelerating tray, so static friction f acts RIGHT to supply F_net = ma.',
      explainZh: '若無摩擦，木塊會相對向左落後，因此托盤施予木塊的靜摩擦力 f 指向右方，提供加速所需的淨力。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
        { type: 'R', dir: 'up', mag: 'med' },
        { type: 'f', dir: 'right', mag: 'short' },
      ],
      relations: [['equal', 'R', 'W']],
      traps: [
        {
          type: 'F_push',
          msgEn: 'No hand pushes the top box directly — the tray exerts static friction f rightward!',
          msgZh: '並沒有手直接推上方木塊，加速力來自托盤向木塊施加的靜摩擦力 f！',
        },
        {
          type: 'f',
          dir: 'left',
          msgEn: 'Think carefully! Without friction, the box would lag LEFT relative to the moving tray. Static friction acts RIGHT to pull it along!',
          msgZh: '想一想！若無摩擦，木塊會相對於托盤向左落後，故靜摩擦力向右拉動木塊一起加速！',
        },
      ],
    },
    {
      id: 'hanging_lamp',
      shape: 'lamp',
      titleEn: 'Lamp Hanging from Two Angled Strings',
      titleZh: '由兩條對稱斜繩懸掛的吊燈',
      promptEn: 'A ceiling lamp hangs motionless at rest from two symmetric angled strings (↖ and ↗). Draw the lamp’s FBD.',
      promptZh: '一盞吊燈由兩條左右對稱的斜繩（↖ 與 ↗）靜止懸掛。畫出吊燈的隔離體圖。',
      hintEn: 'Include Weight W down plus TWO equal tension arrows along the strings: one up-left (↖) and one up-right (↗).',
      hintZh: '畫出向下的重力 W，並沿兩條繩索加上兩條長度相等的張力箭號：左上（↖）與右上（↗）。',
      explainEn: 'Two symmetric tensions T (up-left & up-right) balance horizontally and sum vertically to support Weight W.',
      explainZh: '兩條對稱斜張力 T（↖ 與 ↗）的水平分量抵銷，豎直分量之和則支持吊燈的重力 W。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
        { type: 'T', dir: 'up-left', mag: 'med' },
        { type: 'T', dir: 'up-right', mag: 'med' },
      ],
      relations: [['equalPair', 'T:up-left', 'T:up-right']],
      traps: [
        {
          type: 'T',
          dir: 'up',
          msgEn: 'The two strings pull obliquely along the wires (↖ and ↗), not vertically straight up.',
          msgZh: '兩條繩索斜向上拉，張力應沿繩方向分別指向「↖ 左上」與「↗ 右上」，而非正上方。',
        },
      ],
    },
    {
      id: 'stacked_top',
      shape: 'block',
      titleEn: 'Stacked Blocks (FBD of Top Block A Only)',
      titleZh: '疊放木塊（只畫上方木塊 A）',
      promptEn: 'Block A sits quietly on top of Block B resting on a table. Draw the FBD of TOP BLOCK A ONLY.',
      promptZh: '木塊 A 靜止疊放在桌上的木塊 B 頂部。只畫「上方木塊 A」的隔離體圖。',
      hintEn: 'Isolate Block A alone: only Earth (W) and Block B’s upward support (R) act ON Block A. Do not draw A’s push down on B!',
      hintZh: '隔離體圖只畫「作用在 A 身上」的力：即地球向下的重力 W，與 B 向上頂起 A 的支持力 R。切勿誤畫 A 向下壓 B 的力！',
      explainEn: 'Block A experiences only its own Weight W down and Normal support R up from Block B (R = W).',
      explainZh: '作用於木塊 A 的力只有自身的重力 W 及 B 對 A 向上的支持力 R（R = W）。',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
        { type: 'R', dir: 'up', mag: 'med' },
      ],
      relations: [['equal', 'R', 'W']],
      traps: [
        {
          type: 'F_push',
          msgEn: 'Everything is at rest; no external push acts on Block A.',
          msgZh: '兩木塊都靜止，並無外加推力作用在 A 上。',
        },
      ],
    },
    {
      id: 'two_blocks_front',
      shape: 'block',
      titleEn: 'Pushed Two-Block Train (FBD of Front Block B)',
      titleZh: '被推動的雙木塊（只畫前方木塊 B）',
      promptEn: 'A hand pushes Block A, accelerating Blocks A & B together RIGHT on a SMOOTH floor. Draw the FBD of FRONT BLOCK B ONLY.',
      promptZh: '手從左推木塊 A，使光滑地面上的 A 和 B 一起向右加速。只畫「前方木塊 B」的隔離體圖。',
      hintEn: 'Does the hand touch Block B? No! Choose Contact N (A→B) pointing right, plus balanced W and R (floor is smooth).',
      hintZh: '手有直接觸碰前方木塊 B 嗎？沒有！應選「接觸推力 N (A→B)」向右，並加上平衡的 W 和 R（地面無摩擦）。',
      explainEn: 'Only Block A touches Block B horizontally to exert contact push N_contact right. The hand’s push acts on A, not B!',
      explainZh: '水平方向只有木塊 A 直接擠壓並推動木塊 B（向右接觸推力 N）；手的推力直接作用於 A，而非 B！',
      expected: [
        { type: 'W', dir: 'down', mag: 'med' },
        { type: 'R', dir: 'up', mag: 'med' },
        { type: 'N_contact', dir: 'right', mag: 'short' },
      ],
      relations: [['equal', 'R', 'W']],
      traps: [
        {
          type: 'F_push',
          msgEn: 'Trap! The hand pushes Block A, NOT Block B directly. Choose Contact N (A→B) acting right on B!',
          msgZh: '常見陷阱！手推的是後方木塊 A，並沒有直接碰到 B；作用於 B 的向右推力是「接觸推力 N (A→B)」。',
        },
        {
          type: 'f',
          msgEn: 'The floor is smooth (frictionless), so friction f = 0.',
          msgZh: '題目指明地面光滑無摩擦，不應畫出摩擦力 f。',
        },
      ],
    },
  ];

  function forceKey(f) {
    return `${f.type}:${f.dir}`;
  }

  function gradeFbd(scenarioId, placedForces) {
    const scenario = SCENARIOS.find(s => s.id === scenarioId);
    if (!scenario) throw new Error(`Unknown scenario: ${scenarioId}`);
    const placed = Array.isArray(placedForces) ? placedForces : [];

    const issues = [];
    const trapsHit = [];
    const missing = [];
    const extra = [];
    const wrongDirection = [];
    const wrongMagnitude = [];

    // 1. Always flag F_net trap first
    if (placed.some(p => p.type === 'F_net')) {
      trapsHit.push('F_net');
      issues.push({
        en: 'Never draw F_net on an FBD! F_net is the resultant sum of real forces, not an extra physical force.',
        zh: '切勿在隔離體圖畫上「淨力 F_net」！淨力只是各真實力量的合力結果，並不是額外的力。',
      });
    }

    // 2. Empty FBD guard
    if (placed.length === 0) {
      trapsHit.push('empty');
      issues.push(
        scenario.id === 'ball_apex'
          ? {
              en: 'Empty FBD trap! At v = 0, Earth still pulls downward with Weight W.',
              zh: '空圖陷阱！即使最高點速度為零，地球依然向下施加重力 W。',
            }
          : {
              en: 'Add at least one real force arrow before checking.',
              zh: '請先在隔離體圖上加入至少一個力箭號。',
            }
      );
    }

    // 3. Scenario-specific misconception traps
    if (scenario.traps) {
      for (const tr of scenario.traps) {
        const hit = placed.find(p => p.type === tr.type && (!tr.dir || p.dir === tr.dir));
        if (hit) {
          trapsHit.push(`${tr.type}${tr.dir ? ':' + tr.dir : ''}`);
          issues.push({ en: tr.msgEn, zh: tr.msgZh });
        }
      }
    }

    // 4. Exact (type, dir) multiset matching
    const matchedExpected = [];
    const remainingPlaced = placed.map((p, idx) => ({ ...p, _idx: idx, _used: false }));
    const unmatchedExpected = [];

    for (const exp of scenario.expected) {
      const exactIdx = remainingPlaced.findIndex(p => !p._used && p.type === exp.type && p.dir === exp.dir);
      if (exactIdx !== -1) {
        remainingPlaced[exactIdx]._used = true;
        matchedExpected.push({ exp, placed: remainingPlaced[exactIdx] });
      } else {
        unmatchedExpected.push(exp);
      }
    }

    // Check wrong direction for unmatched expected forces before classifying missing/extra
    const stillMissing = [];
    for (const exp of unmatchedExpected) {
      const sameTypeIdx = remainingPlaced.findIndex(p => !p._used && p.type === exp.type);
      if (sameTypeIdx !== -1) {
        remainingPlaced[sameTypeIdx]._used = true;
        const p = remainingPlaced[sameTypeIdx];
        wrongDirection.push({ type: exp.type, expectedDir: exp.dir, gotDir: p.dir });
        const fMeta = FORCE_TYPES[exp.type];
        issues.push({
          en: `${fMeta.nameEn} is pointing ${p.dir} instead of ${exp.dir}.`,
          zh: `${fMeta.nameZh}的方向應指向「${dirLabelZh(exp.dir)}」，而不是「${dirLabelZh(p.dir)}」。`,
        });
      } else {
        stillMissing.push(exp);
      }
    }

    for (const exp of stillMissing) {
      missing.push({ type: exp.type, dir: exp.dir });
      const fMeta = FORCE_TYPES[exp.type];
      issues.push({
        en: `Missing ${fMeta.nameEn} (${exp.dir}).`,
        zh: `漏畫了${fMeta.nameZh}（${dirLabelZh(exp.dir)}）。`,
      });
    }

    for (const p of remainingPlaced) {
      if (!p._used) {
        extra.push({ type: p.type, dir: p.dir });
        if (p.type !== 'F_net') {
          const alreadyTrapped = (scenario.traps || []).some(tr => tr.type === p.type && (!tr.dir || tr.dir === p.dir));
          if (!alreadyTrapped) {
            const fMeta = FORCE_TYPES[p.type] || { nameEn: p.type, nameZh: p.type };
            issues.push({
              en: `Extra or duplicate force: ${fMeta.nameEn} (${p.dir}) does not act on this body.`,
              zh: `多餘或重複的力：並無${fMeta.nameZh}（${dirLabelZh(p.dir)}）作用於此隔離物體。`,
            });
          }
        }
      }
    }

    // 5. Magnitude/length comparisons among matched expected arrows
    const lookupMag = ref => {
      if (ref.includes(':')) {
        const hit = matchedExpected.find(m => forceKey(m.exp) === ref);
        return hit ? MAGNITUDES[hit.placed.mag] : null;
      }
      const hit = matchedExpected.find(m => m.exp.type === ref);
      return hit ? MAGNITUDES[hit.placed.mag] : null;
    };

    for (const rel of scenario.relations || []) {
      const [kind, aRef, bRef] = rel;
      const ma = lookupMag(aRef);
      const mb = lookupMag(bRef);
      if (ma === null || mb === null) continue;
      if ((kind === 'equal' || kind === 'equalPair') && ma !== mb) {
        wrongMagnitude.push({ kind, aRef, bRef });
        issues.push({
          en: `Check arrow lengths: ${labelRef(aRef)} and ${labelRef(bRef)} should have EQUAL length.`,
          zh: `留意箭號長度：${labelRef(aRef)} 與 ${labelRef(bRef)} 長度應相等。`,
        });
      } else if (kind === 'greater' && !(ma > mb)) {
        wrongMagnitude.push({ kind, aRef, bRef });
        issues.push({
          en: `Check arrow lengths: ${labelRef(aRef)} must be LONGER than ${labelRef(bRef)}.`,
          zh: `留意箭號長度：${labelRef(aRef)} 必須長於 ${labelRef(bRef)}。`,
        });
      }
    }

    const passed = issues.length === 0
      && trapsHit.length === 0
      && missing.length === 0
      && extra.length === 0
      && wrongDirection.length === 0
      && wrongMagnitude.length === 0;

    return {
      passed,
      issues,
      trapsHit,
      missing,
      extra,
      wrongDirection,
      wrongMagnitude,
      summaryEn: passed ? `Correct! ${scenario.explainEn}` : issues.map(i => i.en).join(' '),
      summaryZh: passed ? `完全正確！${scenario.explainZh}` : issues.map(i => i.zh).join(' '),
    };
  }

  function dirLabelZh(dir) {
    return ({
      up: '向上',
      down: '向下',
      left: '向左',
      right: '向右',
      'up-left': '左上',
      'up-right': '右上',
    })[dir] || dir;
  }

  function labelRef(ref) {
    return ref.replace(':up-left', ' (↖)').replace(':up-right', ' (↗)');
  }

  return {
    FORCE_TYPES,
    DIRECTIONS,
    MAGNITUDES,
    SCENARIOS,
    gradeFbd,
  };
});
