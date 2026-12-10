/* محرك الرسوم المتحركة للتمارين: شخصية مرسومة بالخطوط تتحرك بين وضعيات */
(function () {
  const L = { torso: 42, neck: 6, head: 7, upper: 19, fore: 18, thigh: 25, shin: 24, foot: 8 };
  const FL = 146; // مستوى الكاحل على الأرض
  const C = { near: '#e2e8f0', far: '#64748b', eq: '#475569', eq2: '#334155', acc: '#f97316', floor: '#334155' };

  const rad = (a) => (a * Math.PI) / 180;
  const dir = (a) => [Math.sin(rad(a)), Math.cos(rad(a))];
  const add = (p, v, s = 1) => [p[0] + v[0] * s, p[1] + v[1] * s];
  const f = (n) => n.toFixed(1);

  function ik(root, target, l1, l2, bend) {
    const dx = target[0] - root[0], dy = target[1] - root[1];
    const d = Math.hypot(dx, dy);
    const dd = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, d));
    const base = Math.atan2(dy, dx);
    const a = Math.acos((l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd));
    const ang = base + bend * a;
    return [[root[0] + l1 * Math.cos(ang), root[1] + l1 * Math.sin(ang)], [root[0] + dd * Math.cos(base), root[1] + dd * Math.sin(base)]];
  }
  function fk(root, a1, a2, l1, l2) {
    const m = add(root, dir(a1), l1);
    return [m, add(m, dir(a2), l2)];
  }

  function solve(p) {
    const J = {};
    const t = p.t;
    J.hip = p.hip;
    J.sh = add(p.hip, dir(t), L.torso);
    J.neck = add(J.sh, dir(t + (p.hd || 0)), L.neck);
    J.head = add(J.sh, dir(t + (p.hd || 0)), L.neck + L.head);
    J.legs = [0, 1].map((i) => {
      const s = p.legs[i];
      const kb = (p.kb || [-1, -1])[i];
      const ls = p.ls || [1, 1];
      const r = Array.isArray(s) ? ik(p.hip, s, L.thigh * ls[0], L.shin * ls[1], kb) : fk(p.hip, s.a[0], s.a[1], L.thigh * ls[0], L.shin * ls[1]);
      const fa = (p.fa || [90, 90])[i];
      return { knee: r[0], ankle: r[1], toe: fa == null ? null : add(r[1], dir(fa), L.foot) };
    });
    J.arms = [0, 1].map((i) => {
      const s = p.arms[i];
      const sc = p.as || [1, 1];
      const l1 = L.upper * sc[0], l2 = L.fore * sc[1];
      const eb = (p.eb || [1, 1])[i];
      let r;
      if (Array.isArray(s)) r = ik(J.sh, s, l1, l2, eb);
      else if (s.r) {
        const ph = rad(180 - t);
        const v = [s.r[0] * Math.cos(ph) - s.r[1] * Math.sin(ph), s.r[0] * Math.sin(ph) + s.r[1] * Math.cos(ph)];
        r = ik(J.sh, add(J.sh, v), l1, l2, eb);
      } else r = fk(J.sh, s.a[0] + t - 180, s.a[1] + t - 180, l1, l2);
      return { elbow: r[0], hand: r[1] };
    });
    return J;
  }

  function lerp(a, b, u) {
    if (typeof b === 'number' && typeof a === 'number') return a + (b - a) * u;
    if (Array.isArray(b) && Array.isArray(a)) return b.map((v, i) => lerp(a[i], v, u));
    if (b && typeof b === 'object' && a && typeof a === 'object' && !Array.isArray(a)) {
      const o = {};
      for (const k in b) o[k] = k in a ? lerp(a[k], b[k], u) : b[k];
      return o;
    }
    return u < 0.5 && a !== undefined ? a : b;
  }
  const ease = (u) => (u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2);

  function poseAt(ex, ms) {
    const k = ex.k;
    const total = k.reduce((s, x) => s + x[1] + x[2], 0);
    let tau = ms % total;
    for (let i = 0; i < k.length; i++) {
      const [pose, tr, hold] = k[i];
      if (tau < tr) {
        const prev = k[(i - 1 + k.length) % k.length][0];
        const u = tau / tr;
        return lerp(prev, pose, ex.lin ? u : ease(u));
      }
      tau -= tr;
      if (tau < hold) return pose;
      tau -= hold;
    }
    return k[0][0];
  }

  const line = (a, b, c, w = 5) => `<line x1="${f(a[0])}" y1="${f(a[1])}" x2="${f(b[0])}" y2="${f(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const circ = (p, r, fill, extra = '') => `<circle cx="${f(p[0])}" cy="${f(p[1])}" r="${r}" fill="${fill}" ${extra}/>`;

  function figure(J) {
    let s = '';
    const leg = (g, c) => {
      s += line(J.hip, g.knee, c) + line(g.knee, g.ankle, c);
      if (g.toe) s += line(g.ankle, g.toe, c, 4);
    };
    const arm = (g, c) => {
      s += line(J.sh, g.elbow, c, 4.5) + line(g.elbow, g.hand, c, 4.5);
    };
    leg(J.legs[1], C.far);
    arm(J.arms[1], C.far);
    s += line(J.hip, J.sh, C.near, 7) + line(J.sh, J.neck, C.near, 5);
    s += circ(J.head, L.head, C.near);
    leg(J.legs[0], C.near);
    return s;
  }
  function nearArm(J) {
    const g = J.arms[0];
    return line(J.sh, g.elbow, C.near, 4.5) + line(g.elbow, g.hand, C.near, 4.5);
  }

  /* ===== المعدات ===== */
  const floor = `<line x1="0" y1="149" x2="240" y2="149" stroke="${C.floor}" stroke-width="2"/>`;
  function bench(x1, x2, top) {
    return `<rect x="${x1}" y="${top}" width="${x2 - x1}" height="6" rx="2" fill="${C.eq}"/>` +
      line([x1 + 6, top + 6], [x1 + 6, 148], C.eq2, 4) + line([x2 - 6, top + 6], [x2 - 6, 148], C.eq2, 4);
  }
  const plate = (p, r = 12) => circ(p, r, C.acc, 'fill-opacity="0.9"') + circ(p, 3, '#1e293b');
  const db = (p) => circ(p, 6, C.acc) + circ(p, 2, '#1e293b');
  const dbV = (p) => `<rect x="${f(p[0] - 4)}" y="${f(p[1] - 9)}" width="8" height="18" rx="2" fill="${C.acc}"/>`;

  /* ===== التمارين ===== */
  const STAND = { hip: [120, 97], t: 180, legs: [[122, FL], [118, FL]], arms: [{ a: [0, 0] }, { a: [0, 0] }] };
  const P = (base, o) => Object.assign({}, base, o);

  const EX = {};

  // مشي بميلان
  {
    const y = 138;
    const b = { hip: [118, 92], t: 180, fa: [90, 90] };
    EX.walk = {
      lin: true,
      bg: () => `<path d="M60 141 L190 133 L190 139 L60 147 Z" fill="${C.eq}"/>` + line([182, 134], [170, 74], C.eq2, 4) +
        `<rect x="158" y="66" width="24" height="10" rx="2" fill="${C.eq2}"/>` + line([170, 90], [146, 90], C.eq2, 3),
      k: [
        [P(b, { hip: [118, 91], legs: [[134, y - 1], [102, y + 1]], fa: [90, 60], arms: [{ a: [-25, 10] }, { a: [25, 75] }] }), 320, 0],
        [P(b, { hip: [118, 88], legs: [[119, y], [114, y - 9]], fa: [90, 70], arms: [{ a: [0, 30] }, { a: [0, 30] }] }), 320, 0],
        [P(b, { hip: [118, 91], legs: [[102, y + 1], [134, y - 1]], fa: [60, 90], arms: [{ a: [25, 75] }, { a: [-25, 10] }] }), 320, 0],
        [P(b, { hip: [118, 88], legs: [[114, y - 9], [119, y]], fa: [70, 90], arms: [{ a: [0, 30] }, { a: [0, 30] }] }), 320, 0],
      ],
    };
  }

  // رفع الرجل الجانبي مستلقي على الجنب
  {
    const b = { hip: [138, 140], t: -90, fa: [null, null], arms: [[106, 146], [58, 143]], eb: [-1, 1] };
    const down = P(b, { legs: [{ a: [91, 91] }, { a: [92, 92] }] });
    const up = P(b, { legs: [{ a: [128, 128] }, { a: [92, 92] }] });
    EX.abd = {
      bg: () => `<rect x="40" y="145" width="180" height="4" rx="2" fill="${C.eq2}"/>`,
      k: [[down, 1100, 300], [up, 900, 600]],
    };
  }

  // رفع الرجل المفرودة
  {
    const b = { hip: [140, 141], t: -90, arms: [[128, 146], [126, 146]], eb: [-1, -1], kb: [-1, -1] };
    const down = P(b, { legs: [{ a: [92, 92] }, [172, FL]], fa: [182, 90] });
    const up = P(b, { legs: [{ a: [130, 130] }, [172, FL]], fa: [220, 90] });
    EX.slr = {
      bg: () => `<rect x="40" y="145" width="180" height="4" rx="2" fill="${C.eq2}"/>`,
      k: [[down, 1100, 400], [up, 1000, 900]],
    };
  }

  // سكوات بالبار للبنش
  {
    const up = P(STAND, { hip: [120, 97], legs: [[124, FL], [120, FL]], arms: [{ a: [-35, 150] }, { a: [-30, 150] }] });
    const down = P(up, { hip: [101, 116], t: 142 });
    EX.boxsq = {
      bg: () => bench(70, 104, 121),
      fg: (J) => plate(add(J.arms[0].hand, [-2, 1]), 11),
      k: [[up, 900, 500], [down, 1500, 400]],
    };
    const gup = P(up, { arms: [{ r: [9, 9] }, { r: [8, 9] }], eb: [1, 1] });
    const gdown = P(gup, { hip: [101, 116], t: 142 });
    EX.gobsq = {
      bg: () => bench(70, 104, 121),
      fg: (J) => dbV(J.arms[0].hand),
      k: [[gup, 900, 500], [gdown, 1500, 400]],
    };
  }

  // بنش برس
  {
    const b = { hip: [140, 113], t: -90, legs: [[172, FL], [168, FL]], kb: [-1, -1], eb: [1, 1] };
    const up = P(b, { arms: [[100, 77], [99, 77]], as: [1, 1] });
    const down = P(b, { arms: [[104, 101], [103, 101]], as: [0.6, 1] });
    const bg = () => bench(68, 160, 120);
    EX.bench = { bg, fg: (J) => plate(J.arms[0].hand, 13), k: [[up, 900, 400], [down, 1500, 200]] };
    EX.dbbench = { bg, fg: (J) => db(J.arms[0].hand), k: [[up, 900, 400], [down, 1500, 200]] };
  }

  // عقلة
  {
    const legs = [{ a: [15, -30] }, { a: [22, -22] }];
    const bottom = { hip: [119, 93], t: 180, legs, fa: [20, 20], arms: [[120, 14], [118, 14]], eb: [1, 1] };
    const top = P(bottom, { hip: [123, 70], t: 190 });
    const bg = () => line([168, 12], [168, 148], C.eq2, 5) + line([168, 12], [112, 12], C.eq2, 4) + circ([120, 13], 3.5, C.eq);
    EX.pullup = { bg, k: [[bottom, 1600, 400], [top, 1100, 300]] };
    EX.negpull = { bg, k: [[top, 500, 700], [bottom, 5000, 500]], label: true };
  }

  // جهاز سحب الظهر
  {
    const b = { hip: [112, 118], t: 190, legs: [[140, FL], [136, FL]], eb: [1, 1] };
    const top = P(b, { arms: [[123, 44], [121, 44]], as: [1, 1] });
    const bottom = P(b, { arms: [[116, 78], [114, 78]], as: [0.6, 1] });
    EX.latpd = {
      bg: () => line([172, 148], [172, 10], C.eq2, 5) + line([172, 12], [128, 12], C.eq2, 4) + circ([128, 13], 4, C.eq) +
        bench(96, 130, 122) + circ([136, 107], 5, C.eq),
      fg: (J) => line([128, 13], J.arms[0].hand, '#94a3b8', 1.5) + line(add(J.arms[0].hand, [-6, 0]), add(J.arms[0].hand, [6, 0]), C.acc, 4),
      k: [[top, 1400, 300], [bottom, 900, 300]],
    };
  }

  // رومانيان ديدلفت بالدنابل
  {
    const up = { hip: [121, 99], t: 180, legs: [[123, FL], [119, FL]], arms: [{ a: [0, 0] }, { a: [0, 0] }] };
    const down = P(up, { hip: [94, 108], t: 110, arms: [{ a: [70, 70] }, { a: [70, 70] }] });
    EX.rdl = { fg: (J) => db(J.arms[0].hand), k: [[up, 1100, 500], [down, 1600, 300]] };
  }

  // ضغط
  {
    const b = { legs: [[52, 142], [50, 142]], fa: [20, 20], arms: [[137, 146], [135, 146]], eb: [1, 1] };
    const up = P(b, { hip: [97.7, 124.4], t: 111 });
    const down = P(b, { hip: [100.5, 135.2], t: 98 });
    EX.pushup = { k: [[up, 900, 400], [down, 1200, 150]] };
  }

  // بلانك
  {
    const p = { hip: [103.3, 133.5], t: 100, legs: [[55, 142], [53, 142]], fa: [20, 20], arms: [[161, 146], [159, 146]], eb: [1, 1] };
    EX.plank = {
      fg: (J, ms) => {
        const u = (ms % 4000) / 4000;
        return `<rect x="70" y="20" width="100" height="6" rx="3" fill="${C.eq2}"/><rect x="70" y="20" width="${f(100 * u)}" height="6" rx="3" fill="${C.acc}"/>` +
          `<text x="120" y="44" text-anchor="middle" fill="#94a3b8" font-size="11">ثبات ٣٠-٤٥ ثانية</text>`;
      },
      k: [[p, 1, 4000]],
    };
  }

  // ديدلفت بالبار
  {
    const bottom = { hip: [96, 121], t: 122, hd: -10, legs: [[122, FL], [118, FL]], arms: [[125, 135], [123, 135]], eb: [1, 1] };
    const top = P(bottom, { hip: [121, 98], t: 180, hd: 0, arms: [[123, 93], [121, 93]] });
    EX.deadlift = { fg: (J) => plate(J.arms[0].hand, 13), k: [[bottom, 1300, 500], [top, 1100, 500]] };
  }

  // ديدلفت بالدنابل
  {
    const bottom = { hip: [96, 128], t: 128, hd: -10, legs: [[122, FL], [118, FL]], arms: [[124, 138], [122, 138]], eb: [1, 1] };
    const top = P(bottom, { hip: [121, 98], t: 180, hd: 0, arms: [[122, 93], [120, 93]] });
    EX.ddl = { fg: (J) => db(J.arms[0].hand), k: [[bottom, 1300, 500], [top, 1100, 500]] };
  }

  // جهاز ثني الرجل (Leg Curl) منبطح
  {
    const b = { hip: [100, 111], t: 90, hd: 0, arms: [[168, 122], [166, 122]], eb: [-1, -1] };
    const ext = P(b, { legs: [{ a: [-92, -90] }, { a: [-92, -90] }], fa: [0, 0] });
    const cur = P(b, { legs: [{ a: [-92, -172] }, { a: [-92, -172] }], fa: [-82, -82] });
    EX.legcurl = {
      bg: () => bench(50, 172, 119),
      fg: (J) => line([76, 119], J.legs[0].ankle, C.eq, 4) + circ(add(J.legs[0].ankle, [0, 4]), 5, C.acc),
      k: [[ext, 1300, 300], [cur, 900, 300]],
    };
  }

  // ثني الرجل بالمنشفة على الأرض
  {
    const b = { arms: [[122, 146], [120, 146]], eb: [-1, -1], kb: [-1, -1], fa: [180, 180] };
    const ext = P(b, { hip: [134, 131], t: -74, legs: [[180, 144], [178, 144]] });
    const cur = P(b, { hip: [132, 126], t: -69, legs: [[158, 144], [156, 144]] });
    EX.slidecurl = {
      bg: () => `<rect x="40" y="145" width="180" height="4" rx="2" fill="${C.eq2}"/>`,
      fg: (J) => `<rect x="${f(J.legs[0].ankle[0] - 8)}" y="145" width="18" height="3" rx="1" fill="${C.acc}"/>`,
      k: [[ext, 1300, 300], [cur, 1000, 300]],
    };
  }

  // ضغط أكتاف بالدنابل جالس
  {
    const b = { hip: [104, 117], t: 180, legs: [[138, FL], [134, FL]] };
    const down = P(b, { arms: [{ a: [40, 172] }, { a: [38, 172] }], as: [0.4, 1] });
    const up = P(b, { arms: [{ a: [176, 180] }, { a: [176, 180] }], as: [1, 1] });
    EX.ohp = {
      bg: () => bench(90, 128, 121) + line([93, 121], [93, 64], C.eq, 5),
      fg: (J) => db(J.arms[0].hand),
      k: [[down, 1400, 300], [up, 1000, 300]],
    };
  }

  // سحب دنبل بيد وحدة
  {
    const b = { hip: [100, 97], t: 97, hd: 5, legs: [[102, FL], [74, 114]], fa: [90, 180], kb: [-1, -1], eb: [1, -1] };
    const down = P(b, { arms: [[141, 128], [140, 121]] });
    const up = P(b, { arms: [[124, 98], [140, 121]] });
    EX.row = {
      bg: () => bench(66, 150, 122),
      fg: (J) => db(J.arms[0].hand),
      k: [[down, 1300, 300], [up, 900, 300]],
    };
  }

  // صعود على البنش
  {
    const p0 = { hip: [114, 99], t: 174, legs: [[140, 117], [112, FL]], arms: [{ a: [6, 6] }, { a: [6, 6] }] };
    const pm = { hip: [132, 82], t: 172, legs: [[142, 117], [122, 109]], arms: [{ a: [8, 8] }, { a: [8, 8] }] };
    const p1 = { hip: [146, 70], t: 178, legs: [[143, 117], [152, 117]], arms: [{ a: [2, 2] }, { a: [2, 2] }] };
    EX.stepup = {
      bg: () => bench(128, 180, 120),
      fg: (J) => db(J.arms[0].hand),
      k: [[p0, 700, 400], [pm, 600, 0], [p1, 600, 400], [pm, 700, 0]],
    };
  }

  // جهاز الرجل (ليق برس)
  {
    const hip = [104, 128];
    const u = [0.675, -0.736], pp = [0.736, 0.675];
    const b = { hip, t: 232, arms: [[96, 128], [94, 128]], eb: [1, 1], fa: [225, 225] };
    const down = P(b, { legs: [add(hip, u, 32.6), add(add(hip, u, 32.6), [-3, 0])] });
    const up = P(b, { legs: [add(hip, u, 47.5), add(add(hip, u, 47.5), [-3, 0])] });
    const r1 = add(add(hip, u, 22), pp, 18), r2 = add(add(hip, u, 95), pp, 18);
    EX.legpress = {
      bg: () => line(r1, r2, C.eq2, 5) + line(r1, [r1[0], 148], C.eq2, 4) + line(r2, [r2[0], 148], C.eq2, 4) +
        line([108, 136], [58, 100], C.eq, 6) + line([96, 134], [126, 134], C.eq, 6) + line([112, 136], [112, 148], C.eq2, 4),
      fg: (J) => {
        const c = add(J.legs[0].ankle, u, 4);
        return line(add(c, pp, 14), add(c, pp, -16), C.eq, 5) + plate(add(add(c, u, 12), pp, 6), 10);
      },
      k: [[down, 1400, 300], [up, 1000, 300]],
    };
  }

  // جهاز الصدر
  {
    const b = { hip: [104, 117], t: 180, legs: [[136, FL], [132, FL]], eb: [1, 1] };
    const s = P(b, { arms: [[114, 80], [112, 80]] });
    const e = P(b, { arms: [[140, 80], [138, 80]] });
    EX.chest = {
      bg: () => bench(90, 126, 121) + line([93, 121], [93, 62], C.eq, 5) + line([180, 148], [180, 28], C.eq2, 5),
      fg: (J) => {
        const h = J.arms[0].hand;
        return line([180, 32], add(h, [0, -7]), C.eq, 3) + line(add(h, [0, -7]), add(h, [0, 7]), C.acc, 4);
      },
      k: [[s, 1300, 300], [e, 900, 200]],
    };
  }

  // ضغط بأرجل مرفوعة
  {
    const b = { legs: [[50, 117], [48, 117]], fa: [20, 20], arms: [[141, 146], [139, 146]], eb: [1, 1] };
    const up = P(b, { hip: [98.8, 112.7], t: 95 });
    const down = P(b, { hip: [98.5, 124], t: 82 });
    EX.declpush = { bg: () => bench(22, 72, 121), k: [[up, 900, 400], [down, 1200, 150]] };
  }

  // Dead Bug
  {
    const b = { hip: [132, 140], t: -90, kb: [-1, -1], fa: [180, 180] };
    const A = P(b, { arms: [{ a: [450, 450] }, { a: [450, 450] }], legs: [[156, 116], [154, 116]] });
    const B = P(b, { arms: [{ a: [540, 540] }, { a: [450, 450] }], legs: [[156, 116], [180, 134]], fa: [180, 150] });
    const Cc = P(b, { arms: [{ a: [450, 450] }, { a: [540, 540] }], legs: [[180, 134], [154, 116]], fa: [150, 180] });
    EX.deadbug = {
      bg: () => `<rect x="40" y="145" width="180" height="4" rx="2" fill="${C.eq2}"/>`,
      k: [[A, 900, 200], [B, 1000, 400], [A, 1000, 200], [Cc, 1000, 400]],
    };
  }

  // رفع الرجل الجانبي واقف (منظر أمامي)
  {
    const b = { hip: [120, 97], t: 180, fa: [null, null], arms: [[128, 101], [90, 90]], eb: [1, -1] };
    const down = P(b, { legs: [{ a: [4, 4] }, { a: [-4, -4] }] });
    const up = P(b, { legs: [{ a: [38, 38] }, { a: [-4, -4] }] });
    EX.standabd = {
      bg: () => line([86, 40], [86, 148], C.eq2, 5),
      k: [[down, 1100, 300], [up, 900, 500]],
    };
  }

  // رفع الرجل المفرودة جالس على البنش
  {
    const b = { hip: [100, 117], t: 182, arms: [[94, 121], [92, 121]], eb: [1, 1], kb: [-1, -1] };
    const down = P(b, { legs: [{ a: [54, 54] }, [132, FL]], fa: [144, 90] });
    const up = P(b, { legs: [{ a: [90, 90] }, [132, FL]], fa: [180, 90] });
    EX.seatslr = { bg: () => bench(70, 120, 121), k: [[down, 1100, 400], [up, 1000, 900]] };
  }

  // رفرفة جانبي بالدنابل (منظر أمامي)
  {
    const b = { hip: [120, 97], t: 180, legs: [{ a: [6, 6] }, { a: [-6, -6] }], fa: [null, null] };
    const down = P(b, { arms: [{ a: [12, 8] }, { a: [-12, -8] }] });
    const up = P(b, { arms: [{ a: [88, 92] }, { a: [-88, -92] }] });
    EX.latraise = { fg: (J) => db(J.arms[1].hand) + db(J.arms[0].hand), k: [[down, 1400, 300], [up, 1000, 300]] };
  }

  // رفع الركب معلّق على العقلة
  {
    const b = { hip: [119, 93], t: 180, arms: [[120, 14], [118, 14]], eb: [1, 1] };
    const down = P(b, { legs: [{ a: [2, 2] }, { a: [5, 5] }], fa: [20, 20] });
    const up = P(b, { legs: [{ a: [95, 5] }, { a: [98, 8] }], fa: [60, 60] });
    EX.hkr = {
      bg: () => line([168, 12], [168, 148], C.eq2, 5) + line([168, 12], [112, 12], C.eq2, 4) + circ([120, 13], 3.5, C.eq),
      k: [[down, 1300, 300], [up, 900, 300]],
    };
  }

  // ضم الركب جالس على البنش
  {
    const b = { hip: [110, 116], t: 220, arms: [[92, 118], [90, 118]], eb: [-1, -1] };
    const ext = P(b, { legs: [{ a: [100, 100] }, { a: [102, 102] }], fa: [190, 190] });
    const tuck = P(b, { legs: [{ a: [150, 30] }, { a: [152, 32] }], fa: [120, 120] });
    EX.benchtuck = { bg: () => bench(78, 128, 121), k: [[ext, 1200, 300], [tuck, 900, 300]] };
  }

  // ثني الرجل بالدنبل منبطح على البنش
  {
    const b = { hip: [100, 111], t: 90, hd: 0, arms: [[168, 122], [166, 122]], eb: [-1, -1] };
    const ext = P(b, { legs: [{ a: [-92, -90] }, { a: [-92, -90] }], fa: [0, 0] });
    const cur = P(b, { legs: [{ a: [-92, -165] }, { a: [-92, -165] }], fa: [-75, -75] });
    EX.dbcurl = {
      bg: () => bench(62, 172, 119),
      fg: (J) => db(J.legs[0].ankle),
      k: [[ext, 1300, 300], [cur, 900, 300]],
    };
  }

  // جهاز فتح الرجلين (منظر أمامي)
  {
    const b = { hip: [120, 112], t: 180, ls: [0.65, 1], fa: [null, null], arms: [[100, 116], [140, 116]], eb: [1, -1] };
    const cl = P(b, { legs: [{ a: [22, 0] }, { a: [-22, 0] }] });
    const op = P(b, { legs: [{ a: [75, 0] }, { a: [-75, 0] }] });
    EX.abdm = {
      bg: () => `<rect x="105" y="58" width="30" height="56" rx="4" fill="${C.eq2}"/><rect x="96" y="112" width="48" height="7" rx="2" fill="${C.eq}"/>` + line([120, 119], [120, 148], C.eq2, 5),
      fg: (J) => {
        const k0 = J.legs[0].knee, k1 = J.legs[1].knee;
        return `<rect x="${f(k0[0] + 3)}" y="${f(k0[1] - 2)}" width="5" height="16" rx="2" fill="${C.acc}"/><rect x="${f(k1[0] - 8)}" y="${f(k1[1] - 2)}" width="5" height="16" rx="2" fill="${C.acc}"/>`;
      },
      k: [[cl, 1300, 300], [op, 900, 400]],
    };
  }

  // جهاز مد الرجل بمدى محدود (٩٠ إلى ٤٥ درجة)
  {
    const b = { hip: [104, 108], t: 180, arms: [[104, 114], [102, 114]], eb: [1, 1] };
    const d = P(b, { legs: [{ a: [90, 0] }, { a: [92, 2] }], fa: [90, 92] });
    const u = P(b, { legs: [{ a: [90, 45] }, { a: [92, 47] }], fa: [135, 137] });
    EX.legext = {
      bg: () => `<rect x="80" y="112" width="52" height="7" rx="2" fill="${C.eq}"/>` + line([86, 112], [86, 58], C.eq, 5) + line([106, 119], [106, 148], C.eq2, 5) + circ([129, 109], 3, C.eq2),
      fg: (J) => line([129, 109], J.legs[0].ankle, C.eq, 3) + circ(add(J.legs[0].ankle, [3, 2]), 5, C.acc),
      k: [[d, 1300, 300], [u, 900, 400]],
    };
  }

  // جهاز السحب جالس (Seated Row)
  {
    const b = { hip: [104, 112], t: 180, legs: [[136, 127], [134, 127]], fa: [70, 70], eb: [1, 1] };
    const s0 = P(b, { arms: [[139, 80], [137, 80]], t: 172 });
    const s1 = P(b, { arms: [[116, 82], [114, 82]], t: 182 });
    EX.seatrow = {
      bg: () => `<rect x="88" y="116" width="34" height="7" rx="2" fill="${C.eq}"/>` + line([105, 123], [105, 148], C.eq2, 5) +
        `<rect x="124" y="70" width="6" height="34" rx="2" fill="${C.eq}"/>` + line([127, 104], [127, 148], C.eq2, 4) +
        line([128, 131], [150, 120], C.eq, 5) + line([178, 30], [178, 148], C.eq2, 5),
      fg: (J) => { const h = J.arms[0].hand; return line(h, [178, 70], C.eq, 3) + line(add(h, [0, -6]), add(h, [0, 6]), C.acc, 4); },
      k: [[s0, 1300, 300], [s1, 900, 300]],
    };
  }

  // جهاز ضغط الأكتاف
  {
    const b = { hip: [104, 117], t: 180, legs: [[138, FL], [134, FL]] };
    const down = P(b, { arms: [{ a: [40, 172] }, { a: [38, 172] }], as: [0.4, 1] });
    const up = P(b, { arms: [{ a: [172, 180] }, { a: [172, 180] }], as: [1, 1] });
    EX.shpress = {
      bg: () => bench(90, 128, 121) + line([93, 121], [93, 56], C.eq, 5) + line([70, 148], [70, 30], C.eq2, 5),
      fg: (J) => { const h = J.arms[0].hand; return line([70, 34], add(h, [0, 4]), C.eq, 3) + line(add(h, [-1, -5]), add(h, [1, 6]), C.acc, 4); },
      k: [[down, 1400, 300], [up, 1000, 300]],
    };
  }

  // جهاز البطن (Ab Crunch Machine)
  {
    const b = { hip: [104, 117], legs: [[136, FL], [132, FL]], arms: [{ a: [35, 160] }, { a: [33, 160] }] };
    const up = P(b, { t: 182, hd: 0 });
    const dn = P(b, { t: 138, hd: -15 });
    EX.abmach = {
      bg: () => bench(88, 126, 121) + line([90, 121], [90, 70], C.eq, 5) + `<rect x="128" y="132" width="16" height="6" rx="3" fill="${C.eq}"/>`,
      fg: (J) => circ(J.arms[0].hand, 4.5, C.acc),
      k: [[up, 1300, 300], [dn, 900, 400]],
    };
  }

  // Pallof Press بالكابل
  {
    const b = { hip: [118, 97], t: 180, legs: [[128, FL], [110, FL]], kb: [-1, -1] };
    const inn = P(b, { arms: [{ r: [10, 14] }, { r: [10, 14] }], eb: [1, 1] });
    const out = P(b, { arms: [{ r: [36, 12] }, { r: [36, 12] }], eb: [1, 1] });
    EX.pallof = {
      bg: () => `<rect x="168" y="20" width="10" height="128" rx="2" fill="${C.eq2}" opacity=".6"/>`,
      fg: (J) => { const h = J.arms[0].hand; return line(h, [170, 80], '#94a3b8', 1.5) + line(add(h, [0, -4]), add(h, [0, 4]), C.acc, 4) +
        `<text x="120" y="22" text-anchor="middle" fill="#94a3b8" font-size="10">الكابل جاي من جنبك · لا تخلّيه يلفّك</text>`; },
      k: [[inn, 900, 200], [out, 900, 1500]],
    };
  }

  // ثبات بدنبل في يد وحدة (Suitcase Hold)
  {
    const p = { hip: [120, 97], t: 180, legs: [[122, FL], [118, FL]], arms: [{ a: [0, 0] }, { a: [-4, -4] }] };
    EX.suitcase = {
      fg: (J, ms) => {
        const u = (ms % 4000) / 4000;
        return `<rect x="${f(J.arms[0].hand[0] - 4)}" y="${f(J.arms[0].hand[1] - 2)}" width="8" height="18" rx="2" fill="${C.acc}"/>` +
          `<rect x="70" y="6" width="100" height="6" rx="3" fill="${C.eq2}"/><rect x="70" y="6" width="${f(100 * u)}" height="6" rx="3" fill="${C.acc}"/>` +
          `<text x="120" y="26" text-anchor="middle" fill="#94a3b8" font-size="11">ثبات ٣٠-٤٥ ثانية · جسمك مستقيم</text>`;
      },
      k: [[p, 1, 4000]],
    };
  }

  // جهاز ضم الرجلين (منظر أمامي)
  {
    const b = { hip: [120, 112], t: 180, ls: [0.65, 1], fa: [null, null], arms: [[100, 116], [140, 116]], eb: [1, -1] };
    const op = P(b, { legs: [{ a: [80, 0] }, { a: [-80, 0] }] });
    const cl = P(b, { legs: [{ a: [16, 0] }, { a: [-16, 0] }] });
    EX.addm = {
      bg: () => `<rect x="105" y="58" width="30" height="56" rx="4" fill="${C.eq2}"/><rect x="96" y="112" width="48" height="7" rx="2" fill="${C.eq}"/>` + line([120, 119], [120, 148], C.eq2, 5),
      fg: (J) => {
        const k0 = J.legs[0].knee, k1 = J.legs[1].knee;
        return `<rect x="${f(k0[0] - 8)}" y="${f(k0[1] - 2)}" width="5" height="16" rx="2" fill="${C.acc}"/><rect x="${f(k1[0] + 3)}" y="${f(k1[1] - 2)}" width="5" height="16" rx="2" fill="${C.acc}"/>`;
      },
      k: [[op, 1300, 300], [cl, 900, 400]],
    };
  }

  // رفع السمانة على جهاز الرجل
  {
    const hip = [104, 128];
    const u = [0.675, -0.736], pp = [0.736, 0.675];
    const an = add(hip, u, 47.5);
    const b = { hip, t: 232, arms: [[96, 128], [94, 128]], eb: [1, 1], legs: [an, add(an, [-3, 0])] };
    const dn = P(b, { fa: [250, 250] });
    const up = P(b, { fa: [185, 185] });
    EX.lpcalf = {
      bg: EX.legpress.bg,
      fg: (J) => {
        const c = add(J.legs[0].toe, u, 2);
        return line(add(c, pp, 10), add(c, pp, -20), C.eq, 5) + plate(add(add(c, u, 12), pp, 2), 10) +
          `<text x="120" y="22" text-anchor="middle" fill="#94a3b8" font-size="10">رجولك ثابتة · الحركة من الكاحل بس</text>`;
      },
      k: [[dn, 1100, 300], [up, 800, 500]],
    };
  }

  // رفع السمانة واقف على الجهاز
  {
    const b = { t: 180, arms: [{ a: [40, 172] }, { a: [38, 170] }], as: [0.9, 0.9] };
    const dn = P(b, { hip: [120, 93], legs: [[122, 141], [120, 141]], fa: [105, 105] });
    const up = P(b, { hip: [121, 85], legs: [[124, 133], [122, 133]], fa: [45, 45] });
    EX.calf = {
      bg: () => `<rect x="125" y="139" width="34" height="9" rx="2" fill="${C.eq}"/>` + line([170, 148], [170, 30], C.eq2, 5),
      fg: (J) => { const s = J.sh; return line([170, s[1] - 4], [s[0] + 4, s[1] - 4], C.eq, 4) + `<rect x="${f(s[0] - 7)}" y="${f(s[1] - 9)}" width="16" height="6" rx="3" fill="${C.acc}"/>`; },
      k: [[dn, 1100, 300], [up, 800, 500]],
    };
  }

  // جهاز ظهر سفلي ٤٥ درجة
  {
    const b = { hip: [124, 94], legs: [[89, 130], [87, 130]], fa: [45, 45], kb: [1, 1], arms: [{ a: [40, 175] }, { a: [36, 172] }], as: [0.7, 0.7] };
    const dn = P(b, { t: 25, hd: 10 });
    const up = P(b, { t: 135, hd: 0 });
    EX.backext = {
      bg: () => line([84, 136], [128, 100], C.eq, 6) + line([128, 100], [128, 148], C.eq2, 5) + line([84, 136], [84, 148], C.eq2, 4) +
        `<rect x="74" y="133" width="22" height="5" rx="2" fill="${C.eq}"/>` + circ([130, 96], 6, C.eq),
      k: [[up, 1400, 400], [dn, 1300, 200]],
    };
  }

  // دفع الترايسبس بالكابل
  {
    const b = { hip: [116, 97], legs: [[120, FL], [114, FL]], t: 174 };
    const up = P(b, { arms: [{ a: [-8, 115] }, { a: [-10, 113] }] });
    const dn = P(b, { arms: [{ a: [-6, -2] }, { a: [-8, -4] }] });
    EX.pushdown = {
      bg: () => line([160, 148], [160, 14], C.eq2, 5) + circ([156, 20], 4, C.eq),
      fg: (J) => { const h = J.arms[0].hand; return line(h, [156, 20], '#94a3b8', 1.5) + line(add(h, [-3, 0]), add(h, [4, 0]), C.acc, 5); },
      k: [[up, 900, 300], [dn, 1000, 400]],
    };
  }

  function render(id, ms) {
    const ex = EX[id];
    if (!ex) return '';
    const J = solve(poseAt(ex, ms));
    return floor + (ex.bg ? ex.bg(J, ms) : '') + figure(J) + (ex.fg ? ex.fg(J, ms) : '') + nearArm(J);
  }

  /* تشغيل فقط للرسوم الظاهرة على الشاشة */
  const live = new Set();
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target)))) : null;
  function mount(svg) {
    if (io) io.observe(svg); else live.add(svg);
  }
  const t0 = performance.now();
  function loop(now) {
    live.forEach((svg) => {
      if (svg.dataset.paused === '1') return;
      const speed = parseFloat(svg.dataset.speed || '1');
      svg.__t = (svg.__t || 0) + (now - (svg.__last || now)) * speed;
      svg.__last = now;
      svg.querySelector('g').innerHTML = render(svg.dataset.ex, svg.__t);
    });
    live.forEach((svg) => (svg.__last = now));
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  function unmount(svg) {
    if (io) io.unobserve(svg);
    live.delete(svg);
  }
  window.Anim = { EX, render, mount, unmount };
})();
