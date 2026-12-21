#!/usr/bin/env node
// #106 축·질서를 형식에 잇기: 두 건물의 액션 기록을 다시 펼쳐 기준 꼴과 견주고, 도판과 표를 만들어
// article.json 의 {{자리}} 에 넣은 뒤 data.json 과 results.json 을 쓴다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { add, sub, mul, unit, leftN, dirOf, rot, offsetPolyline, clipConvex, rasterDiff, components, area, meet, len, r2 } from './geom.mjs';
import { FISHER, JEWISH, P_PTS, BAND, STRIP, workaroundLog, replay, FORMS, ordersOf, angleBetween, voidsOf, footprint } from './log.mjs';
import { REF } from './ref.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const checks = [];
const check = (name, want, got) => checks.push({ name, want, got, pass: JSON.stringify(want) === JSON.stringify(got) });
const near = (name, limit, got) => checks.push({ name, want: `≤ ${limit}`, got, pass: got <= limit });

// ---- 1. 다시 펼치기와 견주기 (확인 방법 1) ----
const f = replay(FISHER), j = replay(JEWISH), f2 = replay(FISHER), j2 = replay(JEWISH);
check('같은 기록을 두 번 펼치면 같다(피셔)', JSON.stringify(f), JSON.stringify(f2));
check('같은 기록을 두 번 펼치면 같다(유대인 박물관)', JSON.stringify(j), JSON.stringify(j2));
const dS1 = rasterDiff(f.spaces.S1.polys, [REF.fisher.S1]), dS2 = rasterDiff(f.spaces.S2.polys, [REF.fisher.S2]);
near('피셔: 다시 그린 침실동 = 기준 꼴(대칭차 m²)', 0.1, dS1.diff);
near('피셔: 다시 그린 거실동 = 기준 꼴(대칭차 m²)', 0.1, dS2.diff);
const ov = f.spaces['S2∩S1'].polys;
check('피셔: 겹친 칸(현관)은 하나', 1, ov.length);
check('피셔: 두 격자 사이 각', 45, angleBetween(f, 'G1', 'G2'));
const dB = rasterDiff(j.spaces.B.polys, [REF.jewish.band], 0.1), dV = rasterDiff(voidsOf(j), REF.jewish.voids, 0.1);
const bandA = footprint(j, 'B');
near('유대인 박물관: 다시 그린 띠 = 기준 꼴(대칭차가 넓이의 0.1% 이하, 반올림 오차)', Math.round(bandA) / 1000, dB.diff);
near('유대인 박물관: 다시 그린 빈칸 = 기준 꼴(대칭차 m²)', 0.5, dV.diff);
const nV = components(voidsOf(j));
check('유대인 박물관: 빈칸 수', 5, nV);
check('유대인 박물관: 정원 기둥 수', 49, j.cols.length);
const w = replay(workaroundLog()), dW = rasterDiff(w.spaces.B.polys, [REF.jewish.band], 0.1);
check('우회 기록(직사각형 합치기)은 기준 꼴과 다르다', true, dW.diff > 50);
const blockedF = FISHER.filter((s) => s.판정 === '막힘').map((s) => s.id), blockedJ = JEWISH.filter((s) => s.판정 === '막힘').map((s) => s.id);
check('막힌 문장은 다시 펼칠 때 건너뛴다', [...blockedF, ...blockedJ], [...f.blocked, ...j.blocked]);
const LOG = [...FISHER, ...JEWISH];
check('확인 방법 2: 막힌·우회 문장마다 모자란 품사가 한 줄', 0, LOG.filter((s) => s.판정 !== '적힘' && !/^(동사|기술자|관계): [^\n]+$/.test(s.모자람)).length);
check('적힌 문장은 모자란 품사가 비었다', 0, LOG.filter((s) => s.판정 === '적힘' && s.모자람).length);

// 질서를 고치면 형식 값이 바뀐다
const f30 = replay(FISHER, { G2: { angle: 30 } }), d30 = rasterDiff(f30.spaces.S2.polys, [REF.fisher.S2]);
check('피셔: G2 를 30° 로 고치면 겹친 칸은 남는다', 1, f30.spaces['S2∩S1'].polys.length);
const jUp = replay(JEWISH, { G4: { origin: [-8, 14] } }), jRot = replay(JEWISH, { G4: { angle: 25 } });
const nUp = components(voidsOf(jUp)), nRot = components(voidsOf(jRot));
check('축 V 를 14 m 옮기면 빈칸 수가 바뀐다', true, nUp !== nV);
check('축 V 를 25° 돌리면 빈칸 수가 바뀐다', true, nRot !== nV);
// 형식 기록이 걸린 질서는 문장에서 계산된다
const which = (k) => (k.건물 === '피셔 하우스' ? f : j);
const derived = FORMS.map((k) => ({ k, o: ordersOf(k, which(k)) }));
const WANT = { K1: ['G1', 'G2'], K2: ['L0', 'L1', 'R'], K3: ['P'], K4: ['B1', 'G4', 'P', 'R'], K5: ['G3'] };
for (const { k, o } of derived) check(`${k.id} ${k.형식}: 문장에서 계산한 질서 = 뜻한 질서`, WANT[k.id], Object.keys(o).sort());

// ---- 2. 도판 도구 ----
const poly = (points, role, o = {}) => ({ kind: 'polygon', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const line = (points, role = 'axis', o = {}) => ({ kind: 'polyline', points: points.map(([x, y]) => [r2(x), r2(y)]), role, ...o });
const text = (at, t, size, o = {}) => ({ kind: 'text', at: [r2(at[0]), r2(at[1])], text: t, ...(size ? { size } : {}), ...o });
const arrow = (points, role = 'accent', o = {}) => ({ kind: 'arrow', points, role, ...o });
const dim = (a, b, offset, t) => ({ kind: 'dim', points: [a, b], offset, ...(t ? { text: t } : {}) });
const mv = (s, x, y) => s.map((o) => ({ ...o, ...(o.points ? { points: o.points.map(([a, b]) => [r2(a + x), r2(b + y)]) } : {}), ...(o.at ? { at: [r2(o.at[0] + x), r2(o.at[1] + y)] } : {}), ...(o.labelAt ? { labelAt: [o.labelAt[0] + x, o.labelAt[1] + y] } : {}) }));
// 두께 있는 벽(선분 하나)
function wall(a, b, t = 0.3, role = 'cut') {
  const u = unit(sub(b, a)), n = mul(leftN(u), t / 2), e = mul(u, t / 2), A0 = sub(a, e), B0 = add(b, e);
  return poly([sub(A0, n), sub(B0, n), add(B0, n), add(A0, n)], role);
}
const chain = (pts, t = 0.5) => pts.slice(0, -1).map((q, i) => wall(q, pts[i + 1], t));
const ring = (p, t, role) => p.map((q, i) => wall(q, p[(i + 1) % p.length], t, role));
// 격자 축선
function gridLines(g, ext = 1.5, role = 'axis') {
  const W = (s, t) => add(add(g.o, mul(g.u, s)), mul(g.n, t));
  const [s0, s1, t0, t1] = [Math.min(...g.us), Math.max(...g.us), Math.min(...g.vs), Math.max(...g.vs)];
  return [...g.us.map((s) => line([W(s, t0 - ext), W(s, t1 + ext)], role)), ...g.vs.map((t) => line([W(s0 - ext, t), W(s1 + ext, t)], role))];
}
const figures = [];
const fig = (id, view, o, caption) => figures.push({ id, view, units: view === 'diagram' ? '' : 'm', caption, ...o });

// 유대인 박물관 평면 조각
const jm = (st, { axes = true, voids = true, extra = true } = {}) => {
  const out = [poly(st.spaces.B.polys[0], 'mass')];
  out.push(...chain(st.walls.W1.line), ...chain(st.walls.W2.line));
  if (voids) for (const v of voidsOf(st)) out.push(poly(v, 'zone'));
  if (axes) { out.push(line(st.paths.P, 'axis')); const g = st.grids.G4; out.push(line([g.o, add(g.o, mul(g.u, 166))], 'axis')); }
  if (extra) {
    out.push(poly(st.spaces.T.polys[0], 'cut'));
    for (const c of st.cols) { const h = c.size / 2; out.push(poly([[c.at[0] - h, c.at[1] - h], [c.at[0] + h, c.at[1] - h], [c.at[0] + h, c.at[1] + h], [c.at[0] - h, c.at[1] + h]], 'cut')); }
  }
  return out;
};
const UG = { J: [9, 6], A1: [44, 14], A2: [35, -49], A3: [-17, -11] }; // 지하 축 셋(추정)
const ugAxes = () => ['A1', 'A2', 'A3'].map((k) => line([UG.J, UG[k]], 'note'));
// 피셔 평면 조각
const fisher = (st, { grids = true, ent = true } = {}) => {
  const out = [poly(st.spaces.S1.polys[0], 'mass'), poly(st.spaces.S2.polys[0], 'mass')];
  if (ent) out.push(poly(st.spaces['S2∩S1'].polys[0], 'zone'));
  out.push(...ring(st.spaces.S1.polys[0], 0.3), ...ring(st.spaces.S2.polys[0], 0.3));
  if (grids) out.push(...gridLines(st.grids.G1, 1.2), ...gridLines(st.grids.G2, 1.2));
  return out;
};

// F1 같은 축척 평면
{
  const sh = [...jm(j), ...ugAxes(), text([-16, 41], '유대인 박물관', 'l', { anchor: 'start' }), text([150, 3.6], '축 V', 's'), text([162, -15], '경로 P', 's'), text([-18.5, -22.5], '탑', 's'), text([35, -62], '정원', 's'), text([28, 16], 'A1', 's'), text([25, -26], 'A2', 's'), text([-6, -5], 'A3', 's'),
    ...mv(fisher(f), 168, 8), text([168, 33], '피셔 하우스', 'l'), text([171.5, 3], 'G1', 's'), text([181, 26], 'G2', 's')];
  fig('F1', 'plan', { width: 220, height: 108, wide: true, shapes: mv(sh, 32, 66) }, `두 건물의 평면을 같은 축척으로 다시 그렸다. 왼쪽 유대인 박물관은 꺾인 띠(회색) 위에 경로 P 와 곧은 축 V 를 겹쳤고, 둘이 만나는 다섯 자리가 빈칸(파랑)이다. A1~A3 은 지하의 세 축, 아래는 49 기둥 정원, 왼쪽 아래는 따로 선 탑이다. 오른쪽의 작은 것이 피셔 하우스다. 두 입방체가 저마다의 격자 G1, G2 위에 45° 어긋나 놓였다. 피셔 하우스의 두 변 길이는 원문 [C1, C2], 유대인 박물관의 모든 좌표는 사진과 서술을 근사한 추정이다 [C8, C18, C43, C46]. 원본 도면을 옮기지 않고 서술에서 재구성했다.`);
}
// F2 피셔 하우스 기록 다시 펼치기
{
  const g1 = gridLines(f.grids.G1, 1.2), g2 = gridLines(f.grids.G2, 1.2), S1 = f.spaces.S1.polys[0], S2 = f.spaces.S2.polys[0];
  const P = f.grids.G2.o;
  const arc = Array.from({ length: 10 }, (_, i) => add(P, mul(dirOf((45 * i) / 9), 2.6)));
  const a = [poly(S1, 'mass'), ...ring(S1, 0.3), ...g1, text([3.9, 3.9], 'S1', 'l'), text([-1.8, 9.2], 'G1', 's')];
  const b = [poly(S1, 'ghost'), ...g1.map((s) => ({ ...s, role: 'ghost' })), ...g2, line(arc, 'accent'), text([8.4, 8.2], '45°', 's'), { kind: 'dot', at: P.map(r2), text: '' }, text([10.8, 15.8], 'G2', 's')];
  const c = [poly(S1, 'mass'), poly(S2, 'mass'), ...ring(S1, 0.3), ...ring(S2, 0.3), ...g2.map((s) => ({ ...s, role: 'ghost' })), text([3.9, 3.9], 'S1', 'l'), text([5.2, 12.5], 'S2', 'l')];
  const d = [...fisher(f, { grids: false }), text([3.9, 3.9], '침실동', 's'), text([5.2, 12.5], '거실동', 's'), arrow([[9.9, 5.9], [5.1, 7.3]], 'note', { text: '현관', textAt: [11.4, 5.5] }), line([[4.6, -1.5], [4.6, 19]], 'note'), text([3.6, -1.1], 'a', 's'), text([3.6, 18.6], 'a', 's')];
  const T = (s) => mv(s, 2, 2);
  fig('F2', 'plan', { flow: true, panels: [{ title: 'F1·F2 격자 G1, 실 S1', width: 15, height: 22, shapes: T(a) }, { title: 'F3 G2 를 45° 돌려 놓기', width: 15, height: 22, shapes: T(b) }, { title: 'F4 G2 칸에 S2', width: 15, height: 22, shapes: T(c) }, { title: 'F5 교차로 올리기', width: 15, height: 22, shapes: T(d) }] },
    `피셔 하우스의 액션 기록을 다시 펼친 차례. (a) 격자 G1 의 한 칸에 침실동을 놓는다. (b) G1 의 북쪽 축 위 한 점에 격자 G2 를 45° 돌려 놓는다. 돌린 것은 실이 아니라 질서다. (c) G2 의 칸에 거실동을 놓는다. (d) 두 실을 교차로 올려 겹친 칸을 따로 세우고 "현관" 이라 부른다. 다시 그린 두 실은 기준 꼴과 대칭차 ${dS1.diff + dS2.diff} m² 로 같다 [C1~C3, C7, C38]. 맞닿는 자리는 추정이다 [C46]. a–a 는 그림 4 (a) 의 단면선.`);
}
// F3 유대인 박물관 기록 다시 펼치기
{
  const a = [line(j.paths.P, 'axis'), ...chain(j.walls.W1.line), ...chain(j.walls.W2.line), poly(j.spaces.B.polys[0], 'mass'), text([135, -2], 'P', 'l'), text([4, 39], 'W1', 's'), text([-12, 27], 'W2', 's'), text([60, 3], '띠 B', 'l'), ...P_PTS.map((p) => ({ kind: 'dot', at: p, text: '' }))];
  const g = j.grids.G4, Lr = j.spaces.L.polys[0];
  const b = [poly(Lr, 'ghost'), ...jm(j, { axes: false, voids: false }), ...gridLines(g, 0, 'axis').slice(2), ...voidsOf(j).map((v) => poly(v, 'zone')), ...ugAxes(), text([154, 5.5], 'V', 'l'), text([12, -4.5], 'V1', 's'), text([33, 5], 'V2', 's'), text([62, -4.5], 'V3', 's'), text([86, 5], 'V4', 's'), text([110, -4.5], 'V5', 's'), text([-18.5, -22.5], 'T', 's'), text([35, -62], 'G3', 's')];
  const T = (s) => mv(s, 30, 64);
  fig('F3', 'plan', { wide: true, panels: [{ title: 'J1·J2 경로 P 에서 벽 둘을 띄워 띠 B', width: 190, height: 110, shapes: T(a) }, { title: 'J4~J10 축 V 의 줄을 교차로 올려 빈칸 V1~V5', width: 190, height: 110, shapes: T(b) }] },
    `유대인 박물관의 액션 기록을 다시 펼친 결과. (a) 꼭짓점 일곱의 경로 P 를 놓고, 벽 W1·W2 를 양쪽으로 ${BAND / 2} m 띄워 세우면 사이에 꺾인 띠가 생긴다. (b) 곧은 축 V 를 가운데 둔 폭 ${STRIP} m 의 줄을 띠 위에 교차로 올리면 겹친 다섯 칸이 빈칸이 된다. 줄의 나머지(옅은 선)는 "외부" 라벨로 덮어 둔다(우회). 탑, 49 기둥 정원, 지하 축 셋은 띠 밖에 따로 놓았다. 다시 그린 띠는 기준 꼴과 대칭차 ${dB.diff} m²(넓이의 ${((dB.diff / bandA) * 100).toFixed(2)}%, 꼭짓점 반올림 오차), 빈칸은 ${dV.diff} m² 다 [C8, C9, C18, C20, C39]. 꺾임의 수·각·폭은 추정이다 [C43].`);
}
// F4 단면 같은 축척
{
  const H = 7; // z 를 위로 7 m 올려 그린다
  const Z = (s) => mv(s, 0, H);
  const lv = (z, x0, x1, name) => [line([[x0, z], [x1, z]], 'grid'), text([x0 - 0.3, z + 0.5], name, 's', { anchor: 'end' })];
  const slab = (x0, x1, z, t = 0.3) => poly([[x0, z - t], [x1, z - t], [x1, z], [x0, z]], 'cut');
  const wv = (x, z0, z1, t = 0.3) => poly([[x - t / 2, z0], [x + t / 2, z0], [x + t / 2, z1], [x - t / 2, z1]], 'cut');
  // (a) 피셔: 단면선 a–a (x = 4.6) 위의 y 를 가로로
  const o = 3, y1 = REF.fisher.S1[2][1], P = f.grids.G2.o;
  const sExit = (() => { // x = 4.6 선이 거실동을 빠져나가는 y
    const S2 = REF.fisher.S2; let best = P[1];
    for (let i = 0; i < 4; i++) { const a = S2[i], b = S2[(i + 1) % 4]; if ((a[0] - 4.6) * (b[0] - 4.6) <= 0 && a[0] !== b[0]) { const t = (4.6 - a[0]) / (b[0] - a[0]); best = Math.max(best, a[1] + t * (b[1] - a[1])); } }
    return best;
  })();
  const fy = (y) => y + o;
  const A = [
    line([[0, 0], [fy(9), 0], [fy(17.6), -4.27], [26, -4.27]], 'beyond'),
    poly([[fy(9.4), 0], [fy(sExit), 0], [fy(sExit), -4.27], [fy(9.4 + 4.27 * 0.6), -4.27]], 'cut'),
    slab(fy(0), fy(y1), 0), slab(fy(0), fy(y1), 2.9, 0.25), slab(fy(0), fy(y1), 6.4, 0.35), wv(fy(0), 0, 6.4), wv(fy(y1), 0, 6.4),
    slab(fy(P[1]), fy(sExit), 0), slab(fy(P[1]), fy(sExit), 6.4, 0.35), wv(fy(sExit), 0, 6.4),
    poly([[fy(y1), 0], [fy(sExit), 0], [fy(sExit), 6.05], [fy(y1), 6.05]], 'space'), poly([[fy(P[1]), 0], [fy(y1), 0], [fy(y1), 6.05], [fy(P[1]), 6.05]], 'zone'),
    ...lv(0, 1.4, 24, 'L0'), ...lv(2.9, 1.4, fy(y1), 'L1'), ...lv(6.4, 1.4, 24, 'R'), ...lv(-4.27, 22, 26, 'B'),
    text([fy(3.9), 1.45], '침실동', 's'), text([fy(13), 3], '거실동', 's'), dim([fy(sExit) + 1.2, 0], [fy(sExit) + 1.2, 5.49], 0.2, '18ft'),
  ];
  // (b) 유대인 박물관: 띠를 가로지른 단면(빈칸 V4 자리)
  const segU = unit(sub(P_PTS[4], P_PTS[3])), nrm = leftN(segU), sinA = Math.abs(nrm[1]);
  const vw = STRIP / sinA, x0 = 6, x1 = x0 + BAND, c = (x0 + x1) / 2;
  const B = [
    line([[0, 0], [x0, 0]], 'beyond'), line([[x1, 0], [26, 0]], 'beyond'),
    wv(x0, -5.4, 15.5, 0.45), wv(x1, -5.4, 15.5, 0.45), slab(x0, x1, -5, 0.4), slab(x0, x1, 15.5, 0.5),
    ...[0, 5, 10].flatMap((z) => [slab(x0, c - vw / 2, z), slab(c + vw / 2, x1, z)]),
    poly([[c - vw / 2, -5], [c + vw / 2, -5], [c + vw / 2, 15], [c - vw / 2, 15]], 'zone'),
    ...lv(-5, 2.5, 22, 'B1'), ...lv(0, 2.5, 22, 'L0'), ...lv(5, 2.5, 22, 'L1'), ...lv(10, 2.5, 22, 'L2'), ...lv(15, 2.5, 22, 'R'),
    text([c, 16.8], '빈칸 V4', 's'), dim([x1 + 1.5, -5], [x1 + 1.5, 15], 0.3, '20 m'), dim([x0, -6.6], [x1, -6.6], 0, `${BAND} m`),
  ];
  // (c) 망명의 정원과 탑: 기운 바닥에 수직인 기둥
  const al = 8, u = dirOf(al), nn = leftN(u), g0 = [1.5, 0];
  const C = [line([[0, 0], g0, add(g0, mul(u, 21))], 'beyond'), poly([g0, add(g0, mul(u, 21)), add(add(g0, mul(u, 21)), [0, -0.6]), add(g0, [0, -0.6])], 'cut'),
    ...Array.from({ length: 7 }, (_, i) => { const b0 = add(g0, mul(u, 1.5 + 3 * i)), h = 0.5; return poly([add(b0, mul(u, -h)), add(b0, mul(u, h)), add(add(b0, mul(u, h)), mul(nn, 6)), add(add(b0, mul(u, -h)), mul(nn, 6))], 'cut'); }),
    poly([[23.5, 0], [27.5, 0], [27.5, 24], [23.5, 24]], 'beyond'), text([25.5, 12], '탑', 's'), dim([29.5, 0], [29.5, 24], 0, '24 m'), text([9, 9.5], '정원', 's'), line([g0, add(g0, [21, 0])], 'note'), text([19.5, 0.9], `${al}°`, 's')];
  const pw = 31, ph = 33;
  fig('F4', 'section', { panels: [{ title: '피셔 하우스 a–a', width: pw, height: ph, shapes: Z(A) }, { title: '유대인 박물관, 빈칸을 지나는 띠의 단면', width: pw, height: ph, shapes: Z(B) }, { title: '망명의 정원과 탑', width: pw, height: ph, shapes: Z(C) }] },
    `세 단면을 같은 축척으로. (a) 피셔 하우스는 침실동이 두 층, 거실동이 18 ft 높이의 한 칸이고, 뒤쪽은 돌 기단 위에 선다. 겹친 칸(파랑)이 현관이다 [C4, C5, C7]. (b) 유대인 박물관의 빈칸은 지하에서 지붕까지 모든 슬래브를 뚫는다. 레벨 B1·L0~R 와 20 m 높이는 2차 자료에 맞춘 추정이다 [C9, C13, C14, C44]. (c) 망명의 정원은 바닥이 기울고 기둥이 그 바닥에 수직으로 서며, 탑은 24 m 다 [C16, C22]. 기울기 8°, 기둥 높이 6 m 는 추정이다 [C45]. 레벨은 수평면뿐이어서 (c) 의 기운 바닥과 기둥은 지금 기록으로 적히지 않는다(JB4).`);
}
// F5 꺾인 자리: 경로 띄우기 대 직사각형 합치기
{
  const win = [[4, -42], [40, -42], [40, -6], [4, -6]];
  const clipAll = (polys) => polys.map((p) => clipConvex(p, win)).filter(Boolean);
  const bq = clipAll(j.spaces.B.quads), rq = clipAll(w.spaces.B.polys);
  const p1 = P_PTS[1], u0 = unit(sub(P_PTS[1], P_PTS[0])), u1 = unit(sub(P_PTS[2], P_PTS[1]));
  const n0 = leftN(u0), n1 = leftN(u1), mOut = meet(add(p1, mul(n0, -BAND / 2)), u0, add(p1, mul(n1, -BAND / 2)), u1);
  const wedge = [p1, add(p1, mul(n0, -BAND / 2)), mOut, add(p1, mul(n1, -BAND / 2))];
  const pl = (s) => line(s, 'axis');
  const a = [...bq.map((q) => poly(q, 'mass')), pl([add(p1, mul(u0, -14)), p1, add(p1, mul(u1, 14))]), { kind: 'dot', at: p1, text: '' }, text([p1[0] + 1.8, p1[1] + 1.2], 'P1', 's')];
  const b = [...bq.map((q) => poly(q, 'ghost')), ...rq.map((q) => poly(q, 'mass')), poly(wedge, 'zone'), pl([add(p1, mul(u0, -14)), p1, add(p1, mul(u1, 14))]), text([mOut[0] + 0.5, mOut[1] - 1.6], '빠짐', 's')];
  const T = (s) => mv(s, -4, 42);
  fig('F5', 'plan', { panels: [{ title: '경로에서 벽을 띄운 띠(J1·J2)', width: 36, height: 36, shapes: T(a) }, { title: '토막마다 직사각형을 놓고 합친 띠(우회)', width: 36, height: 36, shapes: T(b) }] },
    `꺾인 자리 P1 을 크게 본 것. (a) 경로에서 벽을 띄우면 두 벽이 꺾인 자리에서 만나 맞댄 모서리가 생긴다. (b) 경로 없이 토막마다 돌린 격자 위에 직사각형 실을 놓고 합치면, 바깥 모서리마다 쐐기(파랑)가 빠진다. 꺾임 여섯 자리에서 띠 전체의 대칭차가 ${dW.diff} m²(빠짐 ${dW.onlyB} m², 남음 ${dW.onlyA} m²)였다 [C40]. 같은 띠를 적으려면 경로가 하나의 질서로 있어야 한다.`);
}
// F6 기하 조작 목록 v0
{
  const sq = [[-3, -3], [3, -3], [3, 3], [-3, 3]];
  const r1 = [poly(sq, 'ghost'), poly(sq.map((p) => rot(p, 30)), 'mass'), line([rot([-5, 0], 30), rot([5, 0], 30)], 'axis'), line([rot([0, -5], 30), rot([0, 5], 30)], 'axis')];
  const bendP = [[-5.5, -3], [-0.5, 2.5], [5.5, -1.5]];
  const bL = offsetPolyline(bendP, 1.2), bR = offsetPolyline(bendP, -1.2);
  const r2_ = [poly([[-5.5, -1.2], [5.5, -1.2], [5.5, 1.2], [-5.5, 1.2]].map((p) => add(p, [0, -3.5])), 'ghost'), poly([...bL, ...[...bR].reverse()], 'mass'), line(bendP, 'axis')];
  const band = [[-5.5, -2], [5.5, -2], [5.5, 2], [-5.5, 2]], strip = [[-1.5, -5], [1.5, -5], [1.5, 5], [-1.5, 5]].map((p) => rot(p, -25));
  const r3 = [poly(band, 'mass'), poly(strip, 'ghost'), poly(clipConvex(band, strip), 'zone'), line([rot([0, -5.5], -25), rot([0, 5.5], -25)], 'axis')];
  const r4 = [0, 1, 2, 3].map((k) => poly([[-3, -2], [3, -2], [3, 2], [-3, 2]].map((p) => rot(p, 12 * k)), k === 3 ? 'mass' : 'ghost'));
  r4.push({ kind: 'dot', at: [0, 0], text: '' });
  const r5 = [poly([[-2, -4.5], [2, -4.5], [2, 4.5], [-2, 4.5]], 'ghost'), poly([[-2, -4.5], [2, -4.5], [4.5, 4.5], [0.5, 4.5]], 'mass'), ...[-4.5, -1.5, 1.5, 4.5].map((z) => line([[-5, z], [5.5, z]], 'grid'))];
  const arcTop = Array.from({ length: 13 }, (_, i) => { const x = -5 + (10 * i) / 12; return [x, 1.5 + 2.2 * Math.cos((x / 5) * (Math.PI / 2))]; });
  const r6 = [poly([[-5, -3], [5, -3], [5, 1.5], [-5, 1.5]], 'ghost'), poly([[-5, -3], [5, -3], ...arcTop.reverse()], 'mass'), line([[-5.5, -3], [5.5, -3]], 'grid')];
  const P6 = (s) => mv(s, 6.5, 6);
  fig('F6', 'diagram', { panels: [
    { title: '회전: 질서로 적힘', width: 13, height: 12, shapes: P6(r1) }, { title: '꺾기: 질서로 적힘', width: 13, height: 12, shapes: P6(r2_) }, { title: '자르기: 우회', width: 13, height: 12, shapes: P6(r3) },
    { title: '비틀기: 막힘', width: 13, height: 12, shapes: P6(r4) }] },
    '평면에서 보는 기하 조작 넷. 옅은 선이 조작 전, 회색이 조작 뒤, 일점쇄선이 조작을 이끄는 질서다. 회전과 꺾기는 질서(돌린 격자, 경로)를 놓으면 실체가 따라와 적힌다. 자르기는 교차로 올리기와 라벨로 우회한다. 비틀기는 층마다 돌린 판(위에서 본 것)이어서, 격자가 층마다 달라질 수 없는 지금은 막힌다. 판정 근거는 표 3 [C25, C26, C28, C29, C35].');
  fig('F8', 'diagram', { panels: [{ title: '기울이기: 막힘', width: 13, height: 12, shapes: P6(r5) }, { title: '곡면: 평면 곡선만', width: 13, height: 12, shapes: P6(r6) }] },
    '단면에서 보는 기하 조작 둘. 가는 수평선이 레벨이다. 기울이기는 레벨이 수평면뿐이라 기운 면을 적을 질서가 없다. 곡면은 평면의 원호까지만 적히고, 단면의 휜 지붕 같은 면은 면 위 격자 정의서가 없어 적히지 않는다 [C27, C31~C33].');
}
// F7 질서를 고치면 형식 값이 바뀐다
{
  const ghostVoids = voidsOf(j).map((v) => poly(v, 'ghost'));
  const panel = (st, n, tt) => [poly(st.spaces.B.polys[0], 'mass'), ...ghostVoids, ...voidsOf(st).map((v) => poly(v, 'zone')), line(st.paths.P, 'axis'), line([st.grids.G4.o, add(st.grids.G4.o, mul(st.grids.G4.u, 166))], 'accent'), text([76, -48], `빈칸 ${n}`, 'l')];
  const T = (s) => mv(s, 30, 66);
  fig('F7', 'plan', { wide: true, panels: [{ title: '축 V 를 북쪽으로 14 m 옮김', width: 190, height: 116, shapes: T(panel(jUp, nUp, '')) }, { title: '축 V 를 25° 돌림', width: 190, height: 116, shapes: T(panel(jRot, nRot, '')) }] },
    `질서 하나만 고쳐 기록을 다시 펼친 결과. 옅은 선이 원래 빈칸 다섯, 파랑이 새 빈칸이다. (a) 축 V 를 14 m 옮기면 꺾인 꼭짓점 가까이에서 줄이 띠를 두 번 지나 조각이 이어지고 빈칸이 ${nUp} 개가 된다. (b) 25° 돌리면 ${nRot} 개다 [C41]. 형식 "끊는 선" 의 값(빈칸 수)은 실이 아니라 질서 둘의 관계에서 나온다. 그래서 질서를 고치면 그 형식 기록의 결과구를 다시 검사해야 한다.`);
}

// ---- 3. 표 ----
const rowOf = (s) => [s.id, [s.조건 ? `${s.조건},` : '(조건구 생략)', s.작용, s.결과 ?? ''].filter(Boolean).join(' '), s.판정, s.모자람 || '-'];
const ord = (o) => Object.entries(o).map(([k, v]) => `${k}(${v.join('·')})`).join(', ');
const OPS = [
  ['회전', '격자를 원점·각으로 놓는다(G2 를 G1 에 대해 45°). 실은 돌린 격자의 칸에 놓인다', '실·매스를 직접 돌리는 동사가 없다', '질서로 적힘', '동사: 돌리기(실·매스). 질서 쪽 표기로 펼쳐지는 줄임말로 둘 수 있다', 'C26, C34, C30'],
  ['꺾기', '경로(꺾은선)를 놓고 벽을 띄워 세운다(J1·J2)', '매스를 점마다 꺾는 동사가 없다(#98)', '질서로 적힘', '동사: 꺾기(매스). 단면 접기도 같다', 'C28, C30, C40'],
  ['자르기', '교차로 올리고 남는 조각에 라벨(J6·J7). 벽·슬래브는 뚫기', '덩어리에서 덩어리를 빼는 동사가 없다(#98)', '우회', '동사: 자르기(겹친 곳만 남기기)·빼기', 'C29, C30, C36'],
  ['비틀기', '층마다 다른 각의 격자가 필요하다. 격자는 모든 레벨이 함께 쓴다', '층 차례를 묻는 기술자, 판 돌리기가 없다(#98)', '막힘', '관계: 격자가 걸리는 레벨 범위. 층 차례 기술자도 없다', 'C35, C30'],
  ['기울이기', '레벨은 수평면이다. 기운 면 질서가 없다', '층마다 옮기기로 계단꼴 근사(#98), 경사 슬래브·기둥은 범위 밖', '막힘', '기술자: 면의 기울기(레벨·바닥). 동사 기울이기', 'C32, C30, C22'],
  ['곡면', '축은 직선·원호, 벽 원호는 세 점 호, 면 위 격자는 목록에만 있다', '2곡률 면(B-rep)은 범위 밖', '평면 곡선만', '기술자: 면 위 (u, v) 좌표와 곡률. 면 위 격자 정의서가 없다', 'C27, C31, C33'],
];
const nOk = LOG.filter((s) => s.판정 === '적힘').length, nAround = LOG.filter((s) => s.판정 === '우회').length, nBlk = LOG.filter((s) => s.판정 === '막힘').length;
const TABLES = {
  fisher: { caption: `표 1. 피셔 하우스의 액션 기록. 문장 꼴은 #81 의 "(조건구)일 때, (작용구)한다. 그러면 (결과구)이다" [C25]. 적힘 ${FISHER.filter((s) => s.판정 === '적힘').length} / 막힘 ${blockedF.length}. 막힌 문장은 다시 펼칠 때 건너뛴다 [C38].`, head: ['문장', '조건구 · 작용구 · 결과구', '판정', '모자란 품사'], rows: FISHER.map(rowOf) },
  jewish: { caption: `표 2. 유대인 박물관의 액션 기록. 적힘 ${JEWISH.filter((s) => s.판정 === '적힘').length} / 우회 ${nAround} / 막힘 ${blockedJ.length}. 좌표와 높이는 추정이다 [C39, C43, C44].`, head: ['문장', '조건구 · 작용구 · 결과구', '판정', '모자란 품사'], rows: JEWISH.map(rowOf) },
  ops: { caption: '표 3. 기하 조작 목록 v0. 질서 쪽은 축·격자·경로·레벨로, 실체 쪽은 실·벽·매스의 동사로 적을 수 있는지 본 것이다. 근거 열의 번호는 부록 A.', head: ['조작', '질서 쪽에서', '실체 쪽에서', '판정', '모자란 품사', '근거'], rows: OPS.map(([a, b, c, d, e, g]) => [a, b, c, d, e, `[${g}]`]) },
  forms: { caption: '표 4. 형식 기록(ADR-0042 꼴)과 걸린 질서. "걸린 질서" 열은 문장의 작용에서 계산한 값이다. 바탕 = 그 위에 놓임, 기준 = 다른 질서의 자리를 정함, 교차 = 두 질서가 겹친 자리 [C24, C42].', head: ['형식 기록', '범위', '문장', '결과구', '걸린 질서(계산)'], rows: derived.map(({ k, o }) => [`${k.건물}: ${k.형식}`, k.범위, k.문장.join(' '), k.결과, ord(o)]) },
};

// ---- 4. 글에 넣기 ----
const g = (k) => art.claims.filter((c) => c.grade === k).length;
const vars = {
  nLog: LOG.length, nOk, nAround, nBlk, nF: FISHER.length, nFok: FISHER.filter((s) => s.판정 === '적힘').length, nFb: blockedF.length, nJ: JEWISH.length, nJok: JEWISH.filter((s) => s.판정 === '적힘').length, nJb: blockedJ.length,
  dS: r2(dS1.diff + dS2.diff), dB: dB.diff, dBp: ((dB.diff / bandA) * 100).toFixed(2), dV: dV.diff, nV, dW: dW.diff, dWm: dW.onlyB, dWx: dW.onlyA, dWp: ((dW.diff / bandA) * 100).toFixed(1), d30: d30.diff, nUp, nRot,
  bandA: Math.round(bandA), floorSum: (Math.round((bandA * 4) / 100) * 100).toLocaleString('en-US'), floorPct: Math.round(((bandA * 4) / 15500) * 100),
  nChecks: checks.length, nPass: checks.filter((c) => c.pass).length, nClaims: art.claims.length, g1: g('원문확인'), g2: g('2차자료'), g3: g('추정'),
  nForms: FORMS.length, nDerivedOk: derived.filter(({ k, o }) => JSON.stringify(Object.keys(o).sort()) === JSON.stringify(WANT[k.id])).length,
  vMiss: LOG.filter((s) => s.모자람.startsWith('동사')).length, dMiss: LOG.filter((s) => s.모자람.startsWith('기술자')).length, rMiss: LOG.filter((s) => s.모자람.startsWith('관계')).length,
};
const fill = (x) => (typeof x === 'string' ? x.replace(/\{\{(\w+)\}\}/g, (_, k) => { if (!(k in vars)) throw new Error(`자리 ${k} 없음`); return vars[k]; }) : Array.isArray(x) ? x.map(fill) : x && typeof x === 'object' ? (x.tableFrom ? { table: TABLES[x.tableFrom] } : Object.fromEntries(Object.entries(x).map(([k, v]) => [k, fill(v)]))) : x);
figures.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...fill(art), figures }, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({ checks, vars, compare: { fisherS1: dS1, fisherS2: dS2, band: dB, voids: dV, workaround: dW, fisher30: d30 }, edits: { fisherAngle30: angleBetween(f30, 'G1', 'G2'), voidsMoved14: nUp, voidsRotated25: nRot }, forms: derived.map(({ k, o }) => ({ id: k.id, 형식: k.형식, 범위: k.범위, 문장: k.문장, 결과: k.결과, 걸린질서: o })) }, null, 1) + '\n');
const bad = checks.filter((c) => !c.pass);
for (const c of bad) console.log('실패', c.name, JSON.stringify(c.want), JSON.stringify(c.got));
console.log(`검사 ${checks.length - bad.length}/${checks.length} 통과`);
if (process.argv.includes('--vars')) console.log(JSON.stringify(vars));
if (bad.length) process.exitCode = 1;
