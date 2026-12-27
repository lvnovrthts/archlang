// #126 차양 깊이: 해 각도 계산과 도판 도형. 엔진이 아니다. 보고서 도판 파이프라인이다. 외부 의존성 없음.
// 좌표는 m, y 위쪽이 +. 단면은 왼쪽이 밖(x < 0), 벽 바깥 면이 x = 0 이다. 평면은 아래쪽이 밖(y < 0).
// 해 위치는 표준 천문식(고도 sin α = sin φ sin δ + cos φ cos δ cos H)으로 낸다. 태양시 기준, 대기 굴절·균시차는 무시한다(추정).
// 창·벽·차양 치수는 그리기용 시험값이다. 제품 추천이 아니다.

export const LAT = 37.57; // 서울(추정: 기억한 값, 시청 부근)
export const DEC = { 하지: 23.44, 춘추분: 0, 동지: -23.44 };
export const FACE = { 남: 0, 동: -90, 서: 90, 북: 180 }; // 방위각: 남 0, 서 +
const R = Math.PI / 180;
export const r2 = (v) => Math.round(v * 1000) / 1000;
export const r1 = (v) => Math.round(v * 10) / 10;

// 해: 고도 alt, 방위 az(남 0, 서 +), 도
export function sun(dec, hour, lat = LAT) {
  const H = 15 * (hour - 12) * R, d = dec * R, f = lat * R;
  const alt = Math.asin(Math.sin(f) * Math.sin(d) + Math.cos(f) * Math.cos(d) * Math.cos(H)) / R;
  const az = Math.atan2(Math.sin(H) * Math.cos(d), Math.cos(H) * Math.cos(d) * Math.sin(f) - Math.sin(d) * Math.cos(f)) / R;
  return { alt, az };
}
// 면에 대한 해: 수평 그림자각 g(HSA, 면의 법선에서 잰 방위 차), 수직 그림자각 O(VSA, 단면에 비친 고도 = 프로파일 각). 면 뒤면 null
export function rel(s, face) {
  let g = s.az - face;
  while (g > 180) g -= 360;
  while (g <= -180) g += 360;
  if (s.alt <= 0 || Math.abs(g) >= 90) return null;
  return { g, O: Math.atan(Math.tan(s.alt * R) / Math.cos(g * R)) / R, alt: s.alt };
}

// ---------- 도형 도우미 ----------
export const rect = (x0, y0, x1, y1) => [[r2(x0), r2(y0)], [r2(x1), r2(y0)], [r2(x1), r2(y1)], [r2(x0), r2(y1)]];
export const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
export const line = (points, role, o = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
export const text = (at, t, o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, size: 's', role: 'note', ...o });
export const dim = (a, b, offset, t) => ({ kind: 'dim', points: [[r2(a[0]), r2(a[1])], [r2(b[0]), r2(b[1])]], offset, ...(t ? { text: t } : {}) });
export const shift = (s, dx, dy) => {
  const m = ([x, y]) => [r2(x + dx), r2(y + dy)];
  const o = { ...s };
  if (s.points) o.points = s.points.map(m);
  if (s.at) o.at = m(s.at);
  if (s.labelAt) o.labelAt = m(s.labelAt);
  if (s.textAt) o.textAt = m(s.textAt);
  return o;
};

// ---------- 2D 광선 ----------
function segHit(p, d, a, b) {
  // 반직선 p + t d (t>0) 와 선분 ab 의 교점 t
  const ex = b[0] - a[0], ey = b[1] - a[1];
  const den = d[0] * ey - d[1] * ex;
  if (Math.abs(den) < 1e-12) return null;
  const t = ((a[0] - p[0]) * ey - (a[1] - p[1]) * ex) / den;
  const u = ((a[0] - p[0]) * d[1] - (a[1] - p[1]) * d[0]) / den;
  return t > 1e-9 && u >= 0 && u <= 1 ? t : null;
}
export function firstHit(p, d, obstacles) {
  let best = null;
  for (const pg of obstacles) for (let i = 0; i < pg.length; i++) {
    const t = segHit(p, d, pg[i], pg[(i + 1) % pg.length]);
    if (t !== null && (best === null || t < best)) best = t;
  }
  return best;
}

// ---------- 단면의 기본 칸: 한 층, 창 하나 ----------
// 층 바닥 0, 위층 바닥판 2.75~3.0, 창대 0.9, 창 머리 2.4(창 높이 1.5), 벽 두께 0.3, 유리는 겉면에서 0.1 안.
export const XMIN = -1.65, YMAX = 3.4; // 단면 칸의 그림 범위(바깥 끝, 위 끝)
export const BAY = { sill: 0.9, head: 2.4, slab: 2.75, top: 3.0, T: 0.3, g: 0.1, room: 3.0 };

// 차양 꼴 여덟. obs(계절) = 단면에서 볕을 막는 다각형, draw(계절) = 그림 도형(벽 제외), edge = 그림에 긋는 경계 광선의 기준점
export function TYPES(D) {
  const B = BAY;
  const plate = rect(-D, 2.65, 0, 2.75);
  const blades = [];
  for (let y = 2.75; y > B.sill + 0.05; y -= 0.25) blades.push(rect(-0.32, y - 0.02, -0.2, y));
  blades.push(rect(-0.32, 2.73, 0, 2.75)); // 위 틀: 루버 묶음을 바닥판 끝에 건다
  const eave = [[-0.9, 2.62], [B.T, 3.02], [B.T, 3.2], [-0.9, 2.8]];
  const crateH = [rect(-0.5, 2.65, 0, 2.75), rect(-0.5, 1.62, 0, 1.7)];
  const awnOpen = [[0, 2.72], [-0.9, 2.2], [-0.9, 2.17], [0, 2.69]];
  return [
    { id: 'T1', name: '처마', short: '처마', ifc: 'IfcRoof · IfcSlab(ROOF) 의 내밀기', host: '지붕', obs: () => [eave], draw: () => [poly(eave, 'cut')], top: true },
    { id: 'T2', name: '수평 차양판', short: '차양판', ifc: 'IfcShadingDevice (USERDEFINED)', host: '창 머리 · 면', obs: () => [plate], draw: () => [poly(plate, 'cut')], label: [-D / 2, 2.98] },
    { id: 'T3', name: '수평 루버', short: '가로 루버', ifc: 'IfcShadingDevice (JALOUSIE: 고정이면 USERDEFINED)', host: '창 앞', obs: () => blades, draw: () => blades.map((b) => poly(b, 'cut')), label: [-0.26, 2.98] },
    { id: 'T4', name: '발코니(내민 바닥)', short: '발코니', ifc: 'IfcSlab(FLOOR) 내밀기 + IfcRailing', host: '바닥판', obs: () => [rect(-1.5, B.slab, 0, B.top)],
      draw: () => [poly(rect(-1.5, B.slab, 0, B.top), 'cut'), line([[-1.48, B.top], [-1.48, 3.4]], 'beyond'), poly(rect(-1.5, -0.25, 0, 0), 'cut'), line([[-1.48, 0], [-1.48, 1.1]], 'beyond')], label: [-0.75, 3.2] },
    { id: 'T5', name: '수직 핀', short: '세로 핀', ifc: 'IfcShadingDevice (USERDEFINED)', host: '창 옆 · 면', obs: () => [], draw: () => [poly(rect(-0.4, 0.8, 0, B.slab), 'beyond')], label: [-0.2, 3.0] },
    { id: 'T6', name: '격자(브리즈솔레이유)', short: '격자', ifc: 'IfcShadingDevice 여럿 + 면 범위 배열', host: '면(켜)', obs: () => crateH, draw: () => [...crateH.map((c) => poly(c, 'cut')), poly(rect(-0.5, 0.8, 0, B.slab), 'beyond')], label: [-0.25, 2.98] },
    { id: 'T7', name: '깊은 창', short: '깊은 창', ifc: 'IfcWindow 깊이(IfcWindowLiningProperties.LiningOffset)', host: '창 · 벽 두께', deep: true, obs: () => [], draw: () => [], label: [0.3, 3.2] },
    { id: 'T8', name: '움직이는 차양(어닝)', short: '어닝', ifc: 'IfcShadingDevice (AWNING · SHUTTER · JALOUSIE)', host: '창 머리', move: true,
      obs: (season) => (season === '하지' ? [awnOpen] : [rect(-0.18, 2.6, 0, 2.75)]),
      draw: (season) => (season === '하지' ? [poly(awnOpen, 'cut'), poly(rect(-0.18, 2.6, 0, 2.75), 'cut')] : [poly(rect(-0.18, 2.6, 0, 2.75), 'cut'), poly(awnOpen, 'ghost')]), label: [-0.45, 3.05] },
  ];
}

// 벽(깊은 창이면 두께 0.6, 유리 0.5 안)
export function walls(t) {
  const T = t.deep ? 0.6 : BAY.T, g = t.deep ? 0.5 : BAY.g;
  const sl = t.id === 'T4' ? null : rect(0, -0.25, BAY.room, 0);
  const W = [rect(0, 0, T, BAY.sill), rect(0, BAY.head, T, BAY.slab)];
  const slab = t.top ? rect(T, BAY.slab, BAY.room, BAY.top + 0.2) : rect(0, BAY.slab, BAY.room, BAY.top);
  return { T, g, W, slab, floor: sl };
}

// 창의 볕 든 구간: 유리 위 점에서 해 쪽으로 쏜 광선이 막히지 않으면 볕
export function litGlass(t, season, O) {
  const { g, W, slab } = walls(t);
  const obs = [...W, slab, ...t.obs(season)];
  const d = [-Math.cos(O * R), Math.sin(O * R)];
  const N = 300, lit = [];
  for (let i = 0; i < N; i++) {
    const y = BAY.sill + (BAY.head - BAY.sill) * (i + 0.5) / N;
    lit.push(firstHit([g, y], d, obs) === null);
  }
  const iv = [];
  let a = null;
  lit.forEach((v, i) => {
    const y = BAY.sill + (BAY.head - BAY.sill) * i / N;
    if (v && a === null) a = y;
    if (!v && a !== null) { iv.push([a, y]); a = null; }
  });
  if (a !== null) iv.push([a, BAY.head]);
  return { shade: 1 - lit.filter(Boolean).length / N, iv };
}

// 단면 칸 한 장: 벽·바닥·차양 + 하지·동지 광선과 실내에 든 볕
export function sectionShapes(t, rays) {
  const { T, g, W, slab, floor } = walls(t);
  const out = [];
  for (const w of W) out.push(poly(w, 'cut'));
  out.push(poly(slab, 'cut'));
  if (floor) out.push(poly(floor, 'cut'));
  out.push(line([[g, BAY.sill], [g, BAY.head]], 'opening'));
  out.push(line([[BAY.room, 0], [BAY.room, BAY.slab]], 'beyond'));
  const res = {};
  for (const { season, O } of rays) {
    for (const s of t.draw(season)) if (!out.some((o) => JSON.stringify(o.points) === JSON.stringify(s.points))) out.push(s);
    if (O === null) { res[season] = null; continue; }
    const L = litGlass(t, season, O);
    res[season] = r2(L.shade);
    const tn = Math.tan(O * R);
    const land = (y) => { const x = g + y / tn; return x <= BAY.room ? [[x, 0]] : [[BAY.room, y - (BAY.room - g) * tn]]; };
    for (const [a, b] of L.iv) {
      if (b - a < 0.01) continue;
      const la = land(a)[0], lb = land(b)[0];
      const pts = [[g, a], [g, b], lb];
      if (lb[0] >= BAY.room - 1e-9 && la[1] <= 1e-9) pts.push([BAY.room, 0]);
      pts.push(la);
      out.push(poly(pts, season === '동지' ? 'zone' : 'mass'));
    }
    // 바깥 광선 둘: 유리 머리와 창대에 닿는 선(막히면 막힌 자리까지)
    const d = [-Math.cos(O * R), Math.sin(O * R)];
    const obs = [...W, slab, ...t.obs(season)];
    for (const y of [BAY.head - 0.01, BAY.sill + 0.01]) {
      const tt = firstHit([g, y], d, obs);
      const Lmax = Math.min((g - XMIN) / Math.cos(O * R), (YMAX - y) / Math.sin(O * R));
      const far = [g + d[0] * Lmax, y + d[1] * Lmax];
      if (tt === null) out.push(line([far, [g, y]], season === '하지' ? 'accent' : 'note'));
      else {
        const hit = [g + d[0] * tt, y + d[1] * tt];
        const t2 = firstHit(far, [-d[0], -d[1]], obs);
        const stop = t2 === null ? hit : [far[0] - d[0] * t2, far[1] - d[1] * t2];
        out.push(line([far, stop], season === '하지' ? 'accent' : 'note'));
      }
    }
  }
  return { shapes: out, res, T, g };
}

// 평면의 세로 핀: 창 폭 2.4 를 간격 s 로 나눈 핀(깊이 df). 수평 그림자각 g 로 유리의 그늘 비율
export function finPlan(s, df, gdeg, W = 2.4) {
  const fins = [];
  for (let x = 0; x <= W + 1e-9; x += s) fins.push(rect(x - 0.025, -df, x + 0.025, 0));
  const wallL = rect(-0.6, 0, 0, 0.3), wallR = rect(W, 0, W + 0.6, 0.3);
  const obs = [...fins, wallL, wallR];
  const gy = 0.1;
  const d = [Math.sin(gdeg * R), -Math.cos(gdeg * R)]; // 서쪽 해(g>0)는 면을 바라볼 때 오른쪽에서 온다고 그린다
  const N = 400, lit = [];
  for (let i = 0; i < N; i++) {
    const x = W * (i + 0.5) / N;
    lit.push(firstHit([x, gy], d, obs) === null);
  }
  return { fins, walls: [wallL, wallR], obs, shade: 1 - lit.filter(Boolean).length / N, d };
}
