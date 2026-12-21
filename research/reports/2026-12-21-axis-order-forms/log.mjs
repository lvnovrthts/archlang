// #106 두 건물의 액션 기록(#81 꼴)과 다시 펼치는 스크립트.
// 문장마다 사람 말(조건구·작용구·결과구), 판정(적힘·우회·막힘), 모자란 품사, 그리고 다시 펼칠 수 있는 작용(do)을 둔다.
// 막힌 문장은 do 가 없고, 다시 펼칠 때 건너뛰며 '막힘'으로 남는다.
// 치수: 피셔 하우스 두 입방체의 평면 치수는 국가등록문서(C1, C2), 나머지 자리·높이와 유대인 박물관의 모든 좌표는 추정(C30~C34).
import { add, mul, dirOf, leftN, offsetPolyline, clipConvex, area, sub, len } from './geom.mjs';

export const FT = 0.3048;
const A = 25.5 * FT, LW = 28.5 * FT, LD = 23.5 * FT; // 침실동 한 변, 거실동 두 변

// ---- 피셔 하우스 ----
export const FISHER = [
  { id: 'F1', 조건: '', 작용: `격자 G1 을 원점 (0, 0) 에 0° 로 놓고, 축을 u = 0, ${A.toFixed(2)} 와 v = 0, ${A.toFixed(2)} 에 둔다.`, 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '격자', id: 'G1', origin: [0, 0], angle: 0, us: [0, A], vs: [0, A] }] },
  { id: 'F2', 조건: '격자 G1 의 칸 c 가 있을 때', 작용: 'c 에 실 "침실동" S1 을 놓는다.', 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '실', id: 'S1', name: '침실동', grid: 'G1', cell: [0, 1, 0, 1] }] },
  { id: 'F3', 조건: '', 작용: 'G1 의 축 v1 위 4.6 m, 안쪽 0.9 m 점에 격자 G2 를 G1 에 대해 45° 돌려 놓는다.', 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '격자', id: 'G2', frame: 'G1', origin: [4.6, A - 0.9], angle: 45, us: [0, LW], vs: [0, LD] }] },
  { id: 'F4', 조건: '격자 G2 의 칸 c 가 있을 때', 작용: 'c 에 실 "거실동" S2 를 놓는다.', 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '실', id: 'S2', name: '거실동', grid: 'G2', cell: [0, 1, 0, 1] }] },
  { id: 'F5', 조건: 'S2 가 S1 과 겹칠 때', 작용: 'S2 를 S1 위에 교차로 올리고, 겹친 칸에 라벨 "현관" 을 붙인다.', 판정: '적힘', 모자람: '',
    do: [{ v: '올리기', id: 'S2', on: 'S1', mode: '교차', label: '현관' }] },
  { id: 'F6', 조건: '', 작용: '레벨 B(−4.27), L0(0), L1(2.9), R(6.4) 를 놓는다.', 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '레벨', id: 'B', z: -4.27 }, { v: '놓기', n: '레벨', id: 'L0', z: 0 }, { v: '놓기', n: '레벨', id: 'L1', z: 2.9 }, { v: '놓기', n: '레벨', id: 'R', z: 6.4 }] },
  { id: 'F7', 조건: '', 작용: 'S2 를 L0~R 에 걸치고(두 층 높이), S1 은 L0~L1, L1~R 두 층으로 쪼갠다.', 판정: '적힘', 모자람: '',
    do: [{ v: '걸치기', id: 'S2', from: 'L0', to: 'R' }, { v: '걸치기', id: 'S1', from: 'L0', to: 'R', storeys: ['L0', 'L1', 'R'] }] },
  { id: 'FB1', 조건: '', 작용: 'S2 를 S1 북벽에 대고 45° 돌린다.', 판정: '막힘', 모자람: '동사: 실·매스를 돌리기(실이 국소 격자를 데리고 다니는 D-005 C′안이 아직 ADR 이 아니다)' },
  { id: 'FB2', 조건: '', 작용: '', 결과: '그러면 두 동은 서로 45° 돌아 모서리로만 맞닿는다.', 판정: '막힘', 모자람: '기술자: 두 격자 사이의 각 각(G1, G2). 모서리로 맞닿음이라는 관계도 없다' },
];

// ---- 유대인 박물관(리베스킨트 동) ----
export const P_PTS = [[0, 32], [20, -22], [50, 28], [72, -22], [102, 26], [120, -28], [150, -12]];
export const BAND = 12, STRIP = 4;
export const JEWISH = [
  { id: 'J1', 조건: '', 작용: '경로 P 를 꼭짓점 일곱 개의 꺾은선으로 놓는다.', 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '경로', id: 'P', points: P_PTS }] },
  { id: 'J2', 조건: '', 작용: `벽 W1 과 W2 를 경로 P 에서 양쪽으로 ${BAND / 2} m 띄워 세우고, 두 끝을 벽 W3, W4 로 닫는다. 그러면 사이에 실 "띠" B 가 생긴다.`, 판정: '적힘', 모자람: '',
    do: [{ v: '세우기', n: '벽', id: 'W1', path: 'P', d: BAND / 2 }, { v: '세우기', n: '벽', id: 'W2', path: 'P', d: -BAND / 2 }, { v: '닫기', id: 'B', walls: ['W1', 'W2'], name: '띠' }] },
  { id: 'J3', 조건: '', 작용: '레벨 B1(−5), L0(0), L1(5), L2(10), R(15) 를 놓는다.', 판정: '적힘', 모자람: '',
    do: [['B1', -5], ['L0', 0], ['L1', 5], ['L2', 10], ['R', 15]].map(([id, z]) => ({ v: '놓기', n: '레벨', id, z })) },
  { id: 'J4', 조건: '', 작용: `격자 G4 를 (−8, 0) 에 0° 로 놓고, 가운데 축 V 와 그 양쪽 ${STRIP / 2} m 의 축을 둔다.`, 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '격자', id: 'G4', origin: [-8, 0], angle: 0, us: [0, 166], vs: [-STRIP / 2, 0, STRIP / 2], axisNames: { v: ['V-', 'V', 'V+'] } }] },
  { id: 'J5', 조건: '', 작용: 'G4 의 칸 줄에 실 "빈칸 줄" L 을 놓는다.', 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '실', id: 'L', name: '빈칸 줄', grid: 'G4', cell: [0, 1, 0, 2] }] },
  { id: 'J6', 조건: 'L 이 B 와 겹칠 때', 작용: 'L 을 B 위에 교차로 올리고, 겹친 칸마다 라벨 "빈칸" 을 붙인다.', 판정: '적힘', 모자람: '',
    do: [{ v: '올리기', id: 'L', on: 'B', mode: '교차', label: '빈칸' }] },
  { id: 'J7', 조건: 'L 의 조각이 B 밖에 있을 때', 작용: '그 조각에 라벨 "외부" 를 붙인다.', 판정: '우회', 모자람: '동사: 자르기(겹친 곳만 남기고 버리기). 지금은 라벨로 덮어 둘 뿐이다',
    do: [{ v: '라벨', id: 'L−B', label: '외부' }] },
  { id: 'J8', 조건: '라벨 "빈칸" 이 붙은 실 V 마다', 작용: 'V 를 B1~R 에 걸치고, 지나는 슬래브마다 뚫는다.', 판정: '적힘', 모자람: '',
    do: [{ v: '걸치기', label: '빈칸', from: 'B1', to: 'R', pierce: true }] },
  { id: 'J9', 조건: '', 작용: '띠 밖에 예각 다각형 실 "탑" T 를 놓고 L0~R24 에 걸친다.', 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '레벨', id: 'R24', z: 24 }, { v: '놓기', n: '실', id: 'T', name: '탑', poly: [[-26, -20], [-11, -15], [-14, -6], [-21, -9]] }, { v: '걸치기', id: 'T', from: 'L0', to: 'R24' }] },
  { id: 'J10', 조건: '격자 G3 의 교점마다', 작용: '한 변 1 m 의 기둥을 놓는다(7 × 7).', 판정: '적힘', 모자람: '',
    do: [{ v: '놓기', n: '격자', id: 'G3', origin: [26, -58], angle: 0, us: [0, 3, 6, 9, 12, 15, 18], vs: [0, 3, 6, 9, 12, 15, 18] }, { v: '놓기', n: '기둥', grid: 'G3', every: true, size: 1 }] },
  { id: 'JB1', 조건: '', 작용: '덩어리 M 을 점 목록 P 마다 꺾는다.', 판정: '막힘', 모자람: '동사: 매스 꺾기(#98 과 같다). 평면에서는 J1·J2 처럼 질서로 적힌다' },
  { id: 'JB2', 조건: '', 작용: '', 결과: '그러면 빈칸은 축 V 가 경로 P 를 가로지르는 자리마다 하나씩 있다.', 판정: '막힘', 모자람: '관계: 가로지른다(축이 경로를). 교차 수를 세는 기술자도 없다' },
  { id: 'JB3', 조건: '', 작용: '지하 축 A1~A3 을 따라 바닥이 내려가는 통로를 놓는다.', 판정: '막힘', 모자람: '기술자: 바닥·레벨의 기울기. 경사 바닥은 12-06 회의에서 범위 밖으로 두었다' },
  { id: 'JB4', 조건: '', 작용: '정원 바닥 면 E 를 레벨에서 기울이고, 기둥을 E 에 수직으로 세운다.', 판정: '막힘', 모자람: '동사: 기울이기(면을). 기둥 방향을 적는 기술자도 없다' },
  { id: 'JB5', 조건: '', 작용: '외벽 W1 에 층을 가로지르는 기운 띠 창을 낸다.', 판정: '막힘', 모자람: '기술자: 개구부 윤곽(평행사변형). 지금 개구부는 벽 위 직사각형(s, 높이, 폭)이다' },
];

// 우회 기록: 경로 없이 꺾인 토막마다 돌린 격자 + 직사각형 실 → 합치기
export function workaroundLog(pts = P_PTS, w = BAND) {
  const S = [{ id: 'X0', 조건: '', 작용: '(경로 없이) 꺾인 토막마다 돌린 격자 위에 직사각형 실을 놓고 모두 합친다.', 판정: '우회', 모자람: '', do: [] }];
  for (let i = 0; i < pts.length - 1; i++) {
    const d = sub(pts[i + 1], pts[i]);
    S[0].do.push({ v: '놓기', n: '격자', id: `H${i}`, origin: pts[i], angle: (Math.atan2(d[1], d[0]) * 180) / Math.PI, us: [0, len(d)], vs: [-w / 2, w / 2] });
    S[0].do.push({ v: '놓기', n: '실', id: `R${i}`, grid: `H${i}`, cell: [0, 1, 0, 1] });
  }
  S[0].do.push({ v: '합치기', ids: pts.slice(0, -1).map((_, i) => `R${i}`), id: 'B' });
  return S;
}

// ---- 다시 펼치기 ----
export function replay(log, edit = {}) {
  const st = { grids: {}, paths: {}, levels: {}, walls: {}, spaces: {}, cols: [], labels: {}, blocked: [], applied: [], orderUse: [] };
  const world = (g, s, t) => add(add(g.o, mul(g.u, s)), mul(g.n, t));
  const use = (sid, order, role) => st.orderUse.push({ sentence: sid, order, role });
  for (const sen of log) {
    if (!sen.do) { st.blocked.push(sen.id); continue; }
    st.applied.push(sen.id);
    for (const a0 of sen.do) {
      const a = { ...a0, ...(edit[a0.id] || {}) };
      if (a.v === '놓기' && a.n === '격자') {
        let o = a.origin, ang = a.angle;
        if (a.frame) { const f = st.grids[a.frame]; o = world(f, ...a.origin); ang = f.angle + a.angle; use(sen.id, a.frame, '기준'); }
        const u = dirOf(ang);
        st.grids[a.id] = { id: a.id, o, angle: ang, u, n: leftN(u), us: a.us, vs: a.vs, names: a.axisNames };
        use(sen.id, a.id, '놓음');
      } else if (a.v === '놓기' && a.n === '경로') {
        st.paths[a.id] = a.points; use(sen.id, a.id, '놓음');
      } else if (a.v === '놓기' && a.n === '레벨') {
        st.levels[a.id] = a.z;
      } else if (a.v === '놓기' && a.n === '실') {
        if (a.grid) {
          const g = st.grids[a.grid], [i0, i1, j0, j1] = a.cell;
          const poly = [[g.us[i0], g.vs[j0]], [g.us[i1], g.vs[j0]], [g.us[i1], g.vs[j1]], [g.us[i0], g.vs[j1]]].map(([s, t]) => world(g, s, t));
          st.spaces[a.id] = { id: a.id, name: a.name, polys: [poly], quads: [poly], order: a.grid };
          use(sen.id, a.grid, '바탕');
        } else st.spaces[a.id] = { id: a.id, name: a.name, polys: [a.poly], quads: [a.poly] };
      } else if (a.v === '세우기' && a.n === '벽') {
        st.walls[a.id] = { id: a.id, line: offsetPolyline(st.paths[a.path], a.d), path: a.path };
        use(sen.id, a.path, '바탕');
      } else if (a.v === '닫기') {
        const [L, R] = a.walls.map((w) => st.walls[w].line);
        const quads = L.slice(0, -1).map((p, i) => [p, L[i + 1], R[i + 1], R[i]]);
        st.spaces[a.id] = { id: a.id, name: a.name, polys: [[...L, ...[...R].reverse()]], quads, order: st.walls[a.walls[0]].path };
      } else if (a.v === '올리기') {
        const top = st.spaces[a.id], bot = st.spaces[a.on], pieces = [];
        for (const q of bot.quads) for (const t of top.quads) { const c = clipConvex(q, t); if (c) pieces.push(c); }
        st.spaces[`${a.id}∩${a.on}`] = { id: `${a.id}∩${a.on}`, polys: pieces, quads: pieces, label: a.label };
        if (top.order) use(sen.id, top.order, '교차');
        if (bot.order) use(sen.id, bot.order, '교차');
        st.labels[a.label] = `${a.id}∩${a.on}`;
      } else if (a.v === '라벨') {
        st.labels[a.label] = a.id;
      } else if (a.v === '걸치기') {
        const id = a.id ?? st.labels[a.label];
        Object.assign(st.spaces[id], { from: a.from, to: a.to, storeys: a.storeys, pierce: a.pierce });
        for (const l of new Set([a.from, a.to, ...(a.storeys ?? [])])) use(sen.id, l, '바탕');
      } else if (a.v === '놓기' && a.n === '기둥') {
        const g = st.grids[a.grid];
        for (const s of g.us) for (const t of g.vs) st.cols.push({ at: world(g, s, t), size: a.size, grid: a.grid, angle: g.angle });
        use(sen.id, a.grid, '바탕');
      } else if (a.v === '합치기') {
        const polys = a.ids.flatMap((i) => st.spaces[i].polys);
        for (const i of a.ids) delete st.spaces[i];
        st.spaces[a.id] = { id: a.id, polys, quads: polys };
      } else throw new Error(`모르는 작용 ${a.v} ${a.n ?? ''}`);
    }
  }
  return st;
}

// ---- 형식 기록(ADR-0042 꼴) + 걸린 질서(이 보고서의 제안: 문장에서 계산) ----
export const FORMS = [
  { id: 'K1', 건물: '피셔 하우스', 형식: '돌려 맞댐', 범위: '건물', 문장: ['F1', 'F2', 'F3', 'F4', 'F5'], 결과: '각(G1, G2) = 45°, S1 ∩ S2 ≠ 없음', 뜻: ['G1', 'G2'] },
  { id: 'K2', 건물: '피셔 하우스', 형식: '두 층 높이 한 칸(거실동)', 범위: 'S2', 문장: ['F6', 'F7'], 결과: 'S2 는 L0~R', 뜻: [] },
  { id: 'K3', 건물: '유대인 박물관', 형식: '선(꺾인 띠)', 범위: '새 동 B1~R', 문장: ['J1', 'J2', 'J3'], 결과: '띠 폭 = 12 m', 뜻: ['P'] },
  { id: 'K4', 건물: '유대인 박물관', 형식: '끊는 선(빈칸 줄)', 범위: 'L ∩ B', 문장: ['J4', 'J5', 'J6', 'J7', 'J8'], 결과: '빈칸 수 = 교차 수(P, V)', 뜻: ['G4', 'P'] },
  { id: 'K5', 건물: '유대인 박물관', 형식: '격자(정원 기둥)', 범위: '정원', 문장: ['J10'], 결과: '기둥 49', 뜻: ['G3'] },
];
// 형식 기록이 걸린 질서를 문장의 작용에서 계산한다(놓음은 빼고, 바탕·기준·교차만).
export function ordersOf(form, st) {
  const out = {};
  for (const u of st.orderUse) if (form.문장.includes(u.sentence) && u.role !== '놓음') (out[u.order] ??= new Set()).add(u.role);
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, [...v].sort()]));
}

// 질서 기술자 두 개(제안): 두 격자 사이 각, 경로와 축 띠의 교차 수
export const angleBetween = (st, a, b) => Math.round(((st.grids[b].angle - st.grids[a].angle) % 360) * 100) / 100;
export const voidsOf = (st) => st.spaces['L∩B']?.polys ?? [];
export const footprint = (st, id) => st.spaces[id].polys.reduce((s, p) => s + Math.abs(area(p)), 0);
