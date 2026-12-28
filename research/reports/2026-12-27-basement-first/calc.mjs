// #143 지하 먼저 v0: 계산.
// 시험 대지 하나(60×50 m, 서쪽 도로)에 지하 먼저 순서의 기록을 펼치고, 진입 꼴 넷, 격자 맞춤, 전이 세 갈래, 환기 자리를 센다.
// 동사와 칸은 #117·#121·#142 를 흉내 낸 시험 표기이고 스키마가 아니다. 길이 m, 면적 ㎡.
// 법규 값은 법규 팩 값의 예다(ADR-0058). 출처와 등급은 data.json 의 주장표에 있다.

export const r2 = (x) => Math.round(x * 100) / 100;
export const r1 = (x) => Math.round(x * 10) / 10;

// ---------- 0. 값 ----------
export const LAW = {
  rampStraight: 0.17, // 주차장법 시행규칙 6조 1항 5호 라목(#121 C5)
  rampWidth2: 6.0, // 같은 호 다목, 50대 이상 2차로(#121 C4, C8)
  gateMin: 3.5, gate50: 5.5, // 6조 1항 4호(#121 C7)
  sightBack: 2.0, sightEye: 1.4, sightAngle: 60, // 6조 1항 2호(2차자료)
  alarmWithin: 3.0, // 6조 1항 10호(2차자료)
  crosswalk: 5.0, school: 20.0, // 5조 출입구 금지(2차자료)
  escapeW: 0.75, escapeH: 1.5, escapeFromDoor: 3.0, // 피난·방화규칙 25조 2항(2차자료)
  ventHeight: 2.0, // 설비규칙 11조의2, 23조 3항(2차자료)
};
export const EST = {
  ease: 3.6, // 완화구간 길이 어림(#121·#142, 별표 1 못 읽음)
  clear: 2.7, // 차로 맑은 높이(지상 차로 없는 단지, #142 C9)
  ceil: 0.6, // 지하 천장 구조(보 + 판) 어림(#121)
  transfer: 1.35, // 전이 판 춤 어림(#135, 스팬/6)
  soil: 0.8, // 교목 흙 0.7 + 배수 0.1(#123 C35)
  wallSlab: 0.21, frameSlab: 0.45, // #135 C46 바닥 구조 두께(벽식, 라멘)
  storey: 2.9, floors: 15, // 위층 층높이·층수 어림
  perCar: 20.0, // 직각 양쪽 대당 면적(#121 C17)
  // 환기 크기 어림(모두 추정): 환기 횟수, 갑 면 속도, 갑 유효율
  ach: 10, face: 2.5, free: 0.5,
  daWidth: 1.5, // 드라이 에어리어 폭 어림
  sharedNear: 4.5, // 차 길 가운데선에서 이 거리 안이면 '나란히 걷는다'(차로 반폭 3 + 1.5)
  exhaustFrom: 10, // 배기구를 현관·사람 문에서 띄우는 어림 거리
};

// ---------- 1. 시험 대지와 동 ----------
export const SITE = [0, 0, 60, 50];
export const BLOCK = [6, 29, 54, 41]; // 동 M1: 48 × 12, 판상 계단실형
export const B1 = [2, 2, 58, 45]; // 지하 1층 윤곽
export const CORES = [[15.6, 29, 20.4, 35], [39.6, 29, 44.4, 35]]; // 계단실 코어 둘(문은 남쪽 면, 지하에서는 차로 A2 변)
export const WALLS = Array.from({ length: 11 }, (_, k) => r2(BLOCK[0] + 4.8 * k)); // 위층 벽 줄(벽식 4.8 m)
export const AISLES = { A1: [23, 7, 58, 13], A2: [2, 23, 58, 29], A3: [8, 39, 58, 45], X1: [52, 7, 58, 45], X2: [2, 23, 8, 45] };

const area = (r) => (r[2] - r[0]) * (r[3] - r[1]);
export const rampLen = (depth) => r2(EST.ease + depth / LAW.rampStraight); // #142 식: 완화구간 + 층높이/17%

// ---------- 2. 지하 먼저 기록 ----------
// 줄마다 '정하는 것'과 '뒤 줄에 넘기는 조건'을 붙였다. 값은 시험값.
export const LOG = [
  { n: 1, 동사: '설정', 인자: { 단위: 'm', '법규 팩': '주차장법 시행규칙(제1604호)' }, 정함: '단위와 법규 팩', 넘김: '-' },
  { n: 2, 동사: '대지 놓기', 인자: { 대지: 'S', 윤곽: SITE, 도로: '서' }, 정함: '대지와 도로 변', 넘김: '출입구를 둘 수 있는 변' },
  { n: 3, 동사: '출입구 놓기', 인자: { 출입구: 'G', 종류: '차', 변: '서', 자리: [7, 13], 너비: 6.0 }, 정함: '차가 대지에 드는 점', 넘김: '램프 머리, 출구 시야, 경보장치 자리' },
  { n: 4, 동사: '출입구 놓기', 인자: { 출입구: 'P', 종류: '사람', 변: '서', 자리: [24, 27], 너비: 3.0 }, 정함: '사람이 대지에 드는 점', 넘김: 'G 와 띄움, 현관까지 땅 위 길' },
  { n: 5, 동사: '램프 놓기', 인자: { 램프: 'R', 꼴: '직선', 머리: 'G', 내림: 'B1', 너비: 6.0, '들어갈 차': '승용' }, 정함: '램프 띠(땅에서 빠지는 자리)', 넘김: '지하 1층에 닿는 점 = 차로 A1 의 시작' },
  { n: 6, 동사: '지하층 놓기', 인자: { 층: 'B1', 윤곽: B1, '차로 높이': EST.clear, 천장: EST.ceil, '위 흙': EST.soil }, 정함: 'B1 바닥 깊이 → 램프 길이', 넘김: '차로망을 펼 바닥' },
  { n: 7, 동사: '차로 놓기', 인자: { 차로: 'A1~A3, X1~X2', 형식: '직각 양쪽', 폭: 6.0, 순환: true }, 정함: '차로 띠와 주차 줄', 넘김: '기둥 줄이 설 자리(차로 변)' },
  { n: 8, 동사: '질서 놓기', 인자: { 질서: 'G1', 종류: '기둥 격자', 간격: '조건: 구획 n × 2.5 + 0.6 ≈ 위층 벽 줄', 층: 'B1' }, 정함: '조건만(값은 13줄과 맞춰 정함)', 넘김: '코어·위층이 맞출 줄' },
  { n: 9, 동사: '코어 놓기', 인자: { 코어: 'C1', 윤곽: CORES[0], 층: ['B1', 15], 문: '차로 A2 변' }, 정함: '사람이 차에서 내려 건물로 드는 점', 넘김: '위층 계단실 자리' },
  { n: 10, 동사: '코어 놓기', 인자: { 코어: 'C2', 윤곽: CORES[1], 층: ['B1', 15], 문: '차로 A2 변' }, 정함: '같음', 넘김: '같음' },
  { n: 11, 동사: '출입구 놓기', 인자: { 출입구: 'E1·E2', 종류: '사람', 층: 1, 이어짐: 'P' }, 정함: '땅 위 현관', 넘김: 'P → 현관 길' },
  { n: 12, 동사: '출입구 놓기', 인자: { 출입구: 'E1b·E2b', 종류: '사람', 층: 'B1', 이어짐: '차로 A2', 잠금: '전자출입' }, 정함: '지하 동 출입구', 넘김: '-' },
  { n: 13, 동사: '덩어리 놓기', 인자: { 덩어리: 'M1', 윤곽: BLOCK, 층: [1, 15], 구조: '벽식', '벽 줄': 4.8 }, 정함: '위층 벽 줄', 넘김: '8줄의 조건 검사(벽 줄 ↔ 기둥 줄)' },
  { n: 14, 동사: '판 놓기', 인자: { 판: 'T1', 역할: '전이', 층: 'B1 천장', 범위: 'M1 아래', 두께: EST.transfer }, 정함: '어긋난 벽 줄을 받는 판', 넘김: 'B1 깊이를 다시 계산(6줄로 되돌아감)' },
  { n: 15, 동사: '설비 놓기', 인자: { 설비: 'SA1', 종류: '급기구', 자리: '북서 조경면', 높이: '≥ 2.0 또는 접근 차단' }, 정함: '땅 위 구멍 자리', 넘김: '땅 나누기의 금지 영역' },
  { n: 16, 동사: '설비 놓기', 인자: { 설비: 'EA1', 종류: '배기구', 자리: '남동 모서리', 높이: '≥ 2.0' }, 정함: '같음', 넘김: '같음' },
  { n: 17, 동사: '설비 놓기', 인자: { 설비: 'DA1', 종류: '드라이 에어리어', 자리: 'M1 북면', 폭: EST.daWidth }, 정함: '지하 방의 빛·바람 자리', 넘김: '같음' },
];

// 깊이: 전이 판이 있으면 동 아래는 전이 춤 + 맑은 높이, 동 밖은 흙 + 천장 + 맑은 높이. 바닥은 한 높이라 큰 쪽.
export function depthOf(kind, soil) {
  const outside = soil + EST.ceil + EST.clear;
  if (kind === 'transfer') return r2(Math.max(EST.transfer + EST.clear, outside));
  return r2(outside);
}

// ---------- 3. 전이 세 갈래 ----------
export const CASES = [
  { id: 'transfer', name: '(a) 전이 판 있음', under: '주차', upper: '벽식' },
  { id: 'void', name: '(b) 전이 없음: 동 아래 비움', under: '기계·창고', upper: '벽식' },
  { id: 'frame', name: '(c) 전이 없음: 위층 기둥식', under: '주차', upper: '라멘(8.1 격자)' },
];
export function cases() {
  const b1 = area(B1), coreA = CORES.reduce((s, c) => s + area(c), 0), blockA = area(BLOCK);
  const out = [];
  for (const soil of [0, EST.soil]) for (const c of CASES) {
    const D = depthOf(c.id, soil);
    const usable = b1 - coreA - (c.id === 'void' ? blockA - coreA : 0);
    const underCars = c.id === 'void' ? 0 : Math.floor((blockA - coreA) / EST.perCar);
    const slab = c.id === 'frame' ? EST.frameSlab : EST.wallSlab;
    out.push({ id: c.id, name: c.name, soil, depth: D, ramp: rampLen(D), cars: Math.floor(usable / EST.perCar), underCars,
      dig: Math.round(b1 * D), height: r2(EST.floors * (EST.storey + slab - EST.wallSlab)) });
  }
  return out;
}

// ---------- 4. 격자 맞춤 ----------
export const GRIDS = [
  { s: 4.8, n: 1 }, { s: 5.6, n: 2 }, { s: 8.1, n: 3 }, { s: 9.6, n: 3 }, { s: 10.6, n: 4 },
];
export function grids() {
  return GRIDS.map(({ s, n }) => {
    const cols = []; for (let x = BLOCK[0]; x >= B1[0] - 1e-6; x -= s) cols.unshift(r2(x)); for (let x = BLOCK[0] + s; x <= B1[2] + 1e-6; x += s) cols.push(r2(x));
    const off = WALLS.map((w) => Math.min(...cols.map((c) => Math.abs(c - w))));
    const on = off.filter((d) => d <= 0.45).length;
    const stall = r2((s - 0.6) / n);
    return { s, n, stall, on, of: WALLS.length, worst: r2(Math.max(...off)), per100: r1((100 / s) * n), cols, ok: stall >= 2.5 };
  });
}

// ---------- 5. 진입 꼴 넷 ----------
// 같은 대지·같은 동. car = 차 길(지상 부분 + 램프 가운데 선), ped = 사람 길(대지 문 → 현관 둘). 램프 rect 는 땅에 난 구멍.
const R = (x0, y0, x1, y1) => [x0, y0, x1, y1];
export const FORMS = [
  { id: 'a', name: '(a) 한 변에 나란히', roads: ['서'],
    gateCar: R(0, 7, 0.01, 13), gatePed: R(0, 24, 0.01, 27), ramp: R(0, 6.7, 23.01, 13.3),
    car: [[-6, 10], [0, 10], [23.01, 10]], rampFrom: 1,
    ped: [[[-2, 25.5], [18, 25.5], [18, 29]], [[-2, 25.5], [42, 25.5], [42, 29]]], cores: CORES },
  { id: 'b', name: '(b) 두 변에 나눔', roads: ['서', '남'],
    gateCar: R(50, 0, 56, 0.01), gatePed: R(0, 24, 0.01, 27), ramp: R(49.7, 0, 56.3, 23.01),
    car: [[53, -6], [53, 0], [53, 23.01]], rampFrom: 1,
    ped: [[[-2, 25.5], [18, 25.5], [18, 29]], [[-2, 25.5], [42, 25.5], [42, 29]]], cores: CORES },
  { id: 'c', name: '(c) 마당을 함께 씀', roads: ['서'],
    gateCar: R(0, 17, 0.01, 23), gatePed: R(0, 23, 0.01, 26), ramp: R(30, 16.7, 53.01, 23.3),
    car: [[-6, 20], [30, 20], [53.01, 20]], rampFrom: 1,
    ped: [[[-2, 24.5], [18, 24.5], [18, 29]], [[-2, 24.5], [42, 24.5], [42, 29]]], cores: CORES },
  { id: 'd', name: '(d) 동 안으로 램프', roads: ['서'],
    gateCar: R(0, 31.7, 0.01, 38.3), gatePed: R(0, 20, 0.01, 23), ramp: R(0, 31.7, 29.01, 38.3), covered: R(6, 31.7, 29.01, 38.3),
    car: [[-6, 35], [0, 35], [29.01, 35]], rampFrom: 1,
    ped: [[[-2, 21.5], [32.4, 21.5], [32.4, 29]], [[-2, 21.5], [42, 21.5], [42, 29]]], cores: [[30, 29, 34.8, 35], CORES[1]], moved: { from: CORES[0], to: [30, 29, 34.8, 35] } },
];

const seg = (a, b, c, d) => {
  const den = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]);
  if (Math.abs(den) < 1e-12) return false;
  const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / den;
  const u = ((c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0])) / den;
  return t > 1e-9 && t < 1 - 1e-9 && u > 1e-9 && u < 1 - 1e-9;
};
const dSeg = (p, a, b) => {
  const vx = b[0] - a[0], vy = b[1] - a[1], L = vx * vx + vy * vy;
  const t = L ? Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / L)) : 0;
  return Math.hypot(p[0] - a[0] - t * vx, p[1] - a[1] - t * vy);
};
const len = (pl) => pl.slice(1).reduce((s, p, i) => s + Math.hypot(p[0] - pl[i][0], p[1] - pl[i][1]), 0);
const inSite = (p) => p[0] >= 0 && p[1] >= 0;

export function forms() {
  return FORMS.map((f) => {
    const car = f.car;
    let cross = 0;
    for (const pl of f.ped) for (let i = 1; i < pl.length; i++) for (let j = 1; j < car.length; j++) if (seg(pl[i - 1], pl[i], car[j - 1], car[j])) cross++;
    // 차가 대지 안 땅 위를 달리는 길이(램프 머리 전까지)
    const ground = car.slice(0, f.rampFrom + 1).map((p) => [Math.max(0, p[0]), Math.max(0, p[1])]);
    const carGround = ground.length >= 2 ? r2(len(ground)) : 0;
    // 사람 길 가운데 차 길(지상 + 열린 램프) 가까이를 걷는 길이: 0.25 m 간격 표본
    let near = 0;
    const seen = new Set();
    for (const pl of f.ped) for (let i = 1; i < pl.length; i++) {
      const a = pl[i - 1], b = pl[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.ceil(L / 0.25);
      for (let s = 0; s < k; s++) {
        const p = [a[0] + ((b[0] - a[0]) * s) / k, a[1] + ((b[1] - a[1]) * s) / k];
        if (!inSite(p)) continue;
        const key = `${r1(p[0])},${r1(p[1])}`;
        if (seen.has(key)) continue; seen.add(key);
        const d = Math.min(...car.slice(1).map((q, j) => dSeg(p, car[j], q)));
        if (d <= EST.sharedNear) near += L / k;
      }
    }
    const pedLen = f.ped.map((pl) => r2(len([[Math.max(0, pl[0][0]), pl[0][1]], ...pl.slice(1)])));
    const gap = (() => { const g = f.gateCar, p = f.gatePed; // 두 문 사이 대지 경계를 따라 잰 거리
      if (g[0] === p[0] && g[2] - g[0] < 0.1) return r2(Math.max(0, Math.max(p[1] - g[3], g[1] - p[3])));
      return r2((g[0] - 0) + (p[1] - 0)); })();
    const open = f.covered ? r2(area(f.ramp) - area(f.covered)) : r2(area(f.ramp));
    const lost1F = f.covered ? r2(area(f.covered)) : 0;
    const moved = f.moved ? r2(Math.abs(f.moved.to[0] - f.moved.from[0])) : 0;
    return { id: f.id, name: f.name, cross, carGround, near: r1(near), pedLen, gap, open, lost1F, moved };
  });
}

// ---------- 6. 환기 자리 ----------
export const VENTS = {
  SA1: { rect: [3, 43, 9, 47], kind: '급기구' },
  EA1: { rect: [51, 2.5, 57, 6.5], kind: '배기구' },
  DA1: { rect: [6, 41, 54, 41 + EST.daWidth], kind: '드라이 에어리어' },
  ESC: { rect: [27.6, 41, 28.35, 42.5], kind: '비상탈출구' },
};
const ctr = (r) => [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
const rectDist = (a, b) => Math.hypot(Math.max(0, b[0] - a[2], a[0] - b[2]), Math.max(0, b[1] - a[3], a[1] - b[3]));
export function vents() {
  const b1 = area(B1), h = EST.ceil + EST.clear;
  // 크기 어림(추정): 바닥 A × 높이 h × 환기 횟수 / 3600 = m³/s, 면 속도로 나누고 유효율로 나누면 갑 면적
  const per1000 = r2(((1000 * h * EST.ach) / 3600 / EST.face) / EST.free);
  const gross = r2((b1 * h * EST.ach) / 3600 / EST.face / EST.free);
  const sa = VENTS.SA1.rect, ea = VENTS.EA1.rect;
  const doors = { E1: [17.4, 28.4, 18.6, 29], E2: [41.4, 28.4, 42.6, 29], P: [0, 24, 0.5, 27], G: [0, 7, 0.5, 13] };
  const dist = {
    'SA1–EA1': r2(rectDist(sa, ea)),
    'EA1–E2': r2(rectDist(ea, doors.E2)), 'EA1–E1': r2(rectDist(ea, doors.E1)), 'EA1–P': r2(rectDist(ea, doors.P)),
    'SA1–램프 구멍': r2(rectDist(sa, FORMS[0].ramp)), 'EA1–램프 구멍': r2(rectDist(ea, FORMS[0].ramp)),
    'ESC–E1(현관)': r2(rectDist(VENTS.ESC.rect, doors.E1)),
  };
  const checks = [
    { what: 'EA1 이 현관·사람 문에서 어림 거리 이상', ok: Math.min(dist['EA1–E2'], dist['EA1–E1'], dist['EA1–P']) >= EST.exhaustFrom },
    { what: 'SA1 과 EA1 이 서로 반대편(어림 20 m 이상)', ok: dist['SA1–EA1'] >= 20 },
    { what: '비상탈출구가 출입구에서 3 m 이상', ok: dist['ESC–E1(현관)'] >= LAW.escapeFromDoor },
    { what: '구멍이 동·램프와 겹치지 않음', ok: [sa, ea].every((r) => rectDist(r, BLOCK) > 0 && rectDist(r, FORMS[0].ramp) > 0) },
  ];
  return { b1Area: b1, h, per1000, gross, side: r1(Math.sqrt(gross)), saArea: area(sa), eaArea: area(ea), dist, checks, ctr: { SA1: ctr(sa), EA1: ctr(ea) } };
}

export function runAll() {
  return { log: LOG.length, cases: cases(), grids: grids(), forms: forms(), vents: vents(), walls: WALLS };
}
