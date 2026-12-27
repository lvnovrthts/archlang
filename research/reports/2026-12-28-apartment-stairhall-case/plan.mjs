// #141 계단실형 아파트 전형 하나: 평면·기물·문. 좌표는 m, y 위쪽(북)이 +, 원점은 앞 발코니 구조 선과 세대 경계벽(구조 선)의 만남.
// 치수는 구조 선(벽 중심선)에 건다(ADR-0072 D-234). 겉면은 그리지 않는다.
// 이 평면은 원본 도면을 옮긴 것이 아니고, 공고문의 방 넓이(C1~C15)와 실 폭 평균(C16)에서 다시 짠 합성 전형이다.

export const UNIT = { W: 14.88, front: 1.5, rear: 7.2, balc: 8.7 }; // 세대 폭은 고양장항 84A1 의 적힌 치수 합(C26)

// 방: 이름, 다각형, 확장 전 넓이를 셀 때 앞 발코니(y<1.5)를 빼는지
const R = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const ROOMS = [
  { id: 'R2', name: '침실2', poly: R(0, 0, 3.0, 3.8), front: true },
  { id: 'R3', name: '침실3', poly: R(3.0, 0, 6.0, 3.8), front: true },
  { id: 'LDK', name: '거실·주방', poly: [[6, 0], [10.5, 0], [10.5, 4.4], [12, 4.4], [12, 7.2], [6, 7.2]], front: true },
  { id: 'R1', name: '침실1', poly: R(10.5, 0, 14.88, 4.4), front: true },
  { id: 'B1', name: '욕실', poly: R(0, 3.8, 2.0, 5.5) },
  { id: 'E', name: '현관', poly: R(0, 5.5, 2.0, 7.2) },
  { id: 'C', name: '복도', poly: [[2.0, 3.8], [6.0, 3.8], [6.0, 5.0], [3.4, 5.0], [3.4, 7.2], [2.0, 7.2]] },
  { id: 'A', name: '알파룸', poly: R(3.4, 5.0, 6.0, 7.2) },
  { id: 'D', name: '드레스룸', poly: R(12.0, 4.4, 14.88, 5.9) },
  { id: 'B2', name: '부부욕실', poly: R(12.0, 5.9, 14.88, 7.2) },
  { id: 'U', name: '다용도실', poly: R(6.0, 7.2, 10.5, 8.7), balcony: true },
];

// 문: 경첩 점 h, 닫힌 문짝 방향 u(벽을 따라), 열리는 쪽 n, 폭 w(개구부, 문틀 포함 가정: 방 0.9, 욕실 0.8, 현관 1.0)
export const DOORS = [
  { id: 'd-E', room: 'E', name: '현관문', h: [1.6, 7.2], u: [-1, 0], n: [0, 1], w: 1.0 },
  { id: 'd-R2', room: 'R2', name: '침실2 문', h: [2.95, 3.8], u: [-1, 0], n: [0, -1], w: 0.9 },
  { id: 'd-R3', room: 'R3', name: '침실3 문', h: [3.5, 3.8], u: [1, 0], n: [0, -1], w: 0.9 },
  { id: 'd-B1', room: 'B1', name: '욕실 문', h: [2.0, 5.1], u: [0, -1], n: [-1, 0], w: 0.8 },
  { id: 'd-A', room: 'A', name: '알파룸 문', h: [5.5, 5.0], u: [-1, 0], n: [0, 1], w: 0.9 },
  { id: 'd-R1', room: 'R1', name: '침실1 문', h: [10.6, 4.4], u: [1, 0], n: [0, -1], w: 0.9 },
  { id: 'd-D', room: 'D', name: '드레스룸 문', h: [12.2, 4.4], u: [1, 0], n: [0, 1], w: 0.8 },
  { id: 'd-B2', room: 'B2', name: '부부욕실 문', h: [12.1, 5.9], u: [1, 0], n: [0, 1], w: 0.8 },
  { id: 'd-U', room: 'U', name: '다용도실 문', h: [6.3, 7.2], u: [1, 0], n: [0, 1], w: 0.9 },
];
export const OPENINGS = [ // 문 없는 통로(현관 → 복도, 복도 → 거실)
  { a: [2.0, 5.7], b: [2.0, 6.9] },
  { a: [6.0, 3.8], b: [6.0, 5.0] },
];
export const doorSquare = (d) => {
  const [hx, hy] = d.h, p = [hx + d.u[0] * d.w, hy + d.u[1] * d.w], q = [hx + d.n[0] * d.w, hy + d.n[1] * d.w];
  const xs = [hx, p[0], q[0]], ys = [hy, p[1], q[1]];
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
};

// 기물: 몸체 [x0,y0,x1,y1], 쓰는 자리 zones. 크기·앞 자리는 #122 C43~C45, #125 F1 의 팩 값(추정)
// 놓는 자리는 이 전형에서 우리가 골랐다.
export const FURN = [
  // 침실2
  { room: 'R2', name: '1인 침대', body: [0, 1.7, 1.1, 3.7], zones: [[1.1, 1.7, 1.7, 3.7]] },
  { room: 'R2', name: '책상', body: [1.6, 0.05, 2.8, 0.65], zones: [[1.6, 0.65, 2.8, 1.55]] },
  { room: 'R2', name: '장', body: [2.4, 1.6, 3.0, 2.8], zones: [[1.7, 1.6, 2.4, 2.8]] },
  // 침실3 (거울)
  { room: 'R3', name: '1인 침대', body: [4.9, 1.7, 6.0, 3.7], zones: [[4.3, 1.7, 4.9, 3.7]] },
  { room: 'R3', name: '책상', body: [3.2, 0.05, 4.4, 0.65], zones: [[3.2, 0.65, 4.4, 1.55]] },
  { room: 'R3', name: '장', body: [3.0, 1.6, 3.6, 2.8], zones: [[3.6, 1.6, 4.3, 2.8]] },
  // 침실1
  { room: 'R1', name: '2인 침대', body: [12.78, 1.4, 14.88, 3.0], zones: [[12.78, 0.8, 14.88, 1.4], [12.78, 3.0, 14.88, 3.6], [12.18, 1.4, 12.78, 3.0]] },
  { room: 'R1', name: '화장대', body: [10.5, 0.9, 10.95, 1.9], zones: [[10.95, 0.9, 11.7, 1.9]] },
  // 거실·주방
  { room: 'LDK', name: '소파', body: [6.0, 1.0, 6.9, 3.2], zones: [[6.9, 1.0, 7.3, 3.2]] },
  { room: 'LDK', name: '거실 탁자', body: [7.35, 1.6, 7.85, 2.6], zones: [] },
  { room: 'LDK', name: 'TV 장', body: [10.05, 1.2, 10.5, 3.0], zones: [] },
  { room: 'LDK', name: '조리대', body: [7.3, 6.6, 11.1, 7.2], zones: [[7.3, 5.53, 11.1, 6.6]] },
  { room: 'LDK', name: '냉장고', body: [11.1, 6.3, 12.0, 7.2], zones: [[11.1, 5.4, 12.0, 6.3]] },
  { room: 'LDK', name: '식탁', body: [7.6, 4.2, 9.0, 5.0], zones: [[7.6, 3.75, 9.0, 4.2], [7.6, 5.0, 9.0, 5.45]] },
  // 알파룸(서재로 씀)
  { room: 'A', name: '책상', body: [3.5, 6.6, 4.7, 7.2], zones: [[3.5, 5.7, 4.7, 6.6]] },
  { room: 'A', name: '책장', body: [5.7, 6.0, 6.0, 7.2], zones: [[4.95, 6.0, 5.7, 7.2]] },
  // 욕실(공용)
  { room: 'B1', name: '욕조', body: [0, 3.8, 0.75, 5.3], zones: [] },
  { room: 'B1', name: '변기', body: [0.8, 4.8, 1.2, 5.5], zones: [[0.8, 4.2, 1.2, 4.8]] },
  { room: 'B1', name: '세면기', body: [1.3, 3.8, 1.8, 4.25], zones: [] },
  // 부부욕실
  { room: 'B2', name: '샤워', body: [13.98, 6.3, 14.88, 7.2], zones: [] },
  { room: 'B2', name: '변기', body: [13.5, 6.5, 13.9, 7.2], zones: [] },
  { room: 'B2', name: '세면기', body: [12.95, 6.75, 13.45, 7.2], zones: [] },
  // 드레스룸
  { room: 'D', name: '장', body: [13.0, 5.3, 14.88, 5.9], zones: [[13.0, 4.4, 14.88, 5.3]] },
  // 현관
  { room: 'E', name: '신발장', body: [0, 5.6, 0.4, 7.1], zones: [] },
  // 다용도실
  { room: 'U', name: '세탁기', body: [9.75, 7.25, 10.5, 7.95], zones: [[8.85, 7.25, 9.75, 7.95]] },
  { room: 'U', name: '건조기', body: [9.75, 7.95, 10.5, 8.65], zones: [[8.85, 7.95, 9.75, 8.65]] },
];

// ---- 검사: 몸체·문·쓰는 자리(D-243). 몸체–몸체, 몸체–문, 몸체–쓰는 자리, 방 밖 = 불가 / 쓰는 자리끼리, 쓰는 자리–문 = 불편
const EPS = 1e-6;
export const ov = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > EPS && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > EPS;
const inPoly = ([x, y], P) => { let c = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, yi] = P[i], [xj, yj] = P[j]; if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c; } return c; };
export const rectIn = (r, P) => { const e = 0.001; const pts = []; for (const fx of [0, 0.25, 0.5, 0.75, 1]) for (const fy of [0, 0.25, 0.5, 0.75, 1]) pts.push([r[0] + e + (r[2] - r[0] - 2 * e) * fx, r[1] + e + (r[3] - r[1] - 2 * e) * fy]); return pts.every((p) => inPoly(p, P)); };

export function checkRoom(poly, furn, doors) {
  const bad = [], meh = [];
  const sq = doors.map((d) => ({ d, r: doorSquare(d) }));
  furn.forEach((f, i) => {
    if (!rectIn(f.body, poly)) bad.push(`${f.name} 몸체가 방 밖`);
    f.zones.forEach((z) => { if (!rectIn(z, poly)) bad.push(`${f.name} 쓰는 자리가 방 밖`); });
    for (const { d, r } of sq) {
      if (ov(f.body, r)) bad.push(`${f.name} 몸체 × ${d.name}`);
      f.zones.forEach((z) => { if (ov(z, r)) meh.push(`${f.name} 쓰는 자리 × ${d.name}`); });
    }
    furn.forEach((g, j) => {
      if (j <= i) return;
      if (ov(f.body, g.body)) bad.push(`${f.name} × ${g.name} 몸체`);
      f.zones.forEach((z) => { if (ov(z, g.body)) bad.push(`${f.name} 쓰는 자리 × ${g.name} 몸체`); });
      g.zones.forEach((z) => { if (ov(z, f.body)) bad.push(`${g.name} 쓰는 자리 × ${f.name} 몸체`); });
      f.zones.forEach((z) => g.zones.forEach((w) => { if (ov(z, w)) meh.push(`${f.name} × ${g.name} 쓰는 자리`); }));
    });
  });
  return { bad, meh };
}

export function checkPlan() {
  const out = [];
  for (const room of ROOMS) {
    const furn = FURN.filter((f) => f.room === room.id);
    const doors = DOORS.filter((d) => { const r = doorSquare(d); return rectIn(r, room.poly); });
    out.push({ room: room.name, n: furn.length, ...checkRoom(room.poly, furn, doors) });
  }
  // 관계: 소파 앞면과 TV 장 앞면 사이(마주 봄 2.1~2.7, #125 C23)
  const sofa = FURN.find((f) => f.name === '소파'), tv = FURN.find((f) => f.name === 'TV 장');
  const gap = +(tv.body[0] - sofa.body[2]).toFixed(2);
  return { rooms: out, faceGap: gap };
}

// ---- 놓는 방법 세기: 침대·장·책상을 벽에 등 대어 0.1 m 걸음으로 놓아 본다(#125 의 셈을 단순하게 다시 짰다)
// 방은 [0,0]-[W,D] 사각형, 창은 아래 벽(y=0), 문은 위 벽 오른쪽 끝에서 0.05 안쪽(경첩이 오른쪽), 안으로 열림.
const place = (W, D, kind, wb, wl, zf, zside) => {
  // wb × wl: 몸체(벽에 붙는 변 × 깊이). zf: 앞 자리 깊이. zside: 옆 자리(침대)
  const out = [], st = 0.1;
  const walls = ['S', 'N', 'W', 'E'];
  for (const wall of walls) {
    if (wall === 'S' && kind !== 'desk') continue; // 창 아래에는 책상만
    const along = wall === 'S' || wall === 'N' ? W : D;
    for (let t = 0; t + wb <= along + EPS; t += st) {
      const t0 = +t.toFixed(2);
      let body, zones = [];
      if (wall === 'S') { body = [t0, 0, t0 + wb, wl]; zones = [[t0, wl, t0 + wb, wl + zf]]; }
      if (wall === 'N') { body = [t0, D - wl, t0 + wb, D]; zones = [[t0, D - wl - zf, t0 + wb, D - wl]]; }
      if (wall === 'W') { body = [0, t0, wl, t0 + wb]; zones = [[wl, t0, wl + zf, t0 + wb]]; }
      if (wall === 'E') { body = [W - wl, t0, W, t0 + wb]; zones = [[W - wl - zf, t0, W - wl, t0 + wb]]; }
      if (kind === 'bed') {
        // 머리를 벽에 댄다: 몸체 wb(폭) × wl(길이), 옆 자리 zside 는 한쪽(1인) 또는 양쪽+발치(2인)
        const sides = zside.two ? [[true, true]] : [[true, false], [false, true]];
        for (const [l, r] of sides) {
          const z = [];
          const [x0, y0, x1, y1] = body;
          if (wall === 'N' || wall === 'S') { if (l) z.push([x0 - zside.w, y0, x0, y1]); if (r) z.push([x1, y0, x1 + zside.w, y1]); if (zside.two) z.push(wall === 'N' ? [x0, y0 - zside.w, x1, y0] : [x0, y1, x1, y1 + zside.w]); }
          else { if (l) z.push([x0, y0 - zside.w, x1, y0]); if (r) z.push([x0, y1, x1, y1 + zside.w]); if (zside.two) z.push(wall === 'W' ? [x1, y0, x1 + zside.w, y1] : [x0 - zside.w, y0, x0, y1]); }
          out.push({ name: '침대', body: body.map((v) => +v.toFixed(2)), zones: z.map((q) => q.map((v) => +v.toFixed(2))) });
        }
        continue;
      }
      out.push({ name: kind === 'desk' ? '책상' : '장', body: body.map((v) => +v.toFixed(2)), zones: zones.map((q) => q.map((v) => +v.toFixed(2))) });
    }
  }
  return out;
};

export function countWays(W, D, set) {
  const poly = R(0, 0, W, D);
  const door = { name: '문', h: [W - 0.05, D], u: [-1, 0], n: [0, -1], w: 0.9 };
  const dsq = doorSquare(door);
  const cands = set.map((s) => place(W, D, s.kind, s.wb, s.wl, s.zf, s.zside).filter((f) => rectIn(f.body, poly) && f.zones.every((z) => rectIn(z, poly)) && !ov(f.body, dsq)));
  let ways = 0, clean = 0, first = null;
  const pick = [];
  const ok = (f) => pick.every((g) => !ov(f.body, g.body) && !f.zones.some((z) => ov(z, g.body)) && !g.zones.some((z) => ov(z, f.body)));
  const rec = (k) => {
    if (k === cands.length) {
      ways++;
      const meh = pick.some((f, i) => f.zones.some((z) => ov(z, dsq) || pick.some((g, j) => j > i && g.zones.some((w) => ov(z, w)))));
      if (!meh) { clean++; if (!first) first = pick.map((f) => ({ ...f })); }
      return;
    }
    for (const f of cands[k]) if (ok(f)) { pick.push(f); rec(k + 1); pick.pop(); }
  };
  rec(0);
  return { W, D, ways, clean, first, door };
}

export const SINGLE = [ // 1인 침실 묶음(#125 F1 팩): 침대 1.0×2.0 옆 0.6, 장 1.2×0.6 앞 0.9, 책상 1.2×0.6 의자 0.9
  { kind: 'bed', wb: 1.0, wl: 2.0, zf: 0, zside: { w: 0.6, two: false } },
  { kind: 'ward', wb: 1.2, wl: 0.6, zf: 0.9 },
  { kind: 'desk', wb: 1.2, wl: 0.6, zf: 0.9 },
];
export const DOUBLE = [ // 2인 침실 묶음: 침대 1.5×2.0 양옆·발치 0.6, 장 1.2×0.6 앞 0.9
  { kind: 'bed', wb: 1.5, wl: 2.0, zf: 0, zside: { w: 0.6, two: true } },
  { kind: 'ward', wb: 1.2, wl: 0.6, zf: 0.9 },
];
