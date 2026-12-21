#!/usr/bin/env node
// #105 보고서 생성: replay.mjs 계산 → results.json + data.json(본문·표·도판). 외부 의존성 없음.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAll, replay, toModel, faces, number, QLOG, EDITS, LOGS, r3 } from './replay.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = runAll();
writeFileSync(join(DIR, 'results.json'), JSON.stringify(JSON.parse(JSON.stringify(R, (k, v) => (k === 'model' ? undefined : v))), null, 1) + '\n');

// ---------- 그리기 도우미 ----------
const r2 = (x) => Math.round(x * 100) / 100;
const P2 = (p) => p.map(r2);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (a) => Math.hypot(a[0], a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
const rect = (a, b, h = 0.1) => {
  const d = sub(b, a), L = len(d), n = [(-d[1] / L) * h, (d[0] / L) * h];
  return [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]].map(P2);
};
function arcPts(g, a, b, n = 24) {
  const t0 = Math.atan2(a[1] - g.c[1], a[0] - g.c[0]); let t1 = Math.atan2(b[1] - g.c[1], b[0] - g.c[0]);
  const tm = Math.atan2(g.mid[1] - g.c[1], g.mid[0] - g.c[0]);
  const wrap = (x) => ((x % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  let sw = wrap(t1 - t0); if (wrap(tm - t0) > sw) sw -= 2 * Math.PI;
  return Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (sw * i) / n; return [g.c[0] + g.r * Math.cos(t), g.c[1] + g.r * Math.sin(t)]; });
}
// 요소 목록 하나를 평면 도형으로. sh = 빈 배열에 쌓는다
function plan(m, { axes = null, ext = null, zone = [], ghostFaces = false, doorLabels = [], spaceText = null, axisRole = {}, extraLabel = {} } = {}) {
  const S = [], V = m.vertices, F = faces(m);
  // 실 = face 채움(강조할 실은 zone)
  for (const f of F) {
    const s = m.spaces.filter((x) => inPoly(x.at, f.poly));
    const role = s.some((x) => zone.includes(x.id)) ? 'zone' : s.length ? 'space' : ghostFaces ? 'ghost' : 'space';
    if (f.poly.length < 60) S.push({ kind: 'polygon', points: f.poly.map(P2), role });
  }
  if (axes && ext) {
    for (const [k, a] of Object.entries(axes)) {
      const role = axisRole[k] ?? 'axis';
      if (a.dir === 'x') { S.push({ kind: 'polyline', points: [[a.at, ext[1] - 0.6], [a.at, ext[3] + 0.6]], role }); S.push({ kind: 'text', at: [r2(a.at), r2(ext[3] + 1.0)], text: k, size: 's', anchor: 'middle', role: role === 'axis' ? 'note' : role }); }
      else { S.push({ kind: 'polyline', points: [[ext[0] - 0.6, a.at], [ext[2] + 0.6, a.at]], role }); S.push({ kind: 'text', at: [r2(ext[0] - 1.0), r2(a.at - 0.15)], text: k, size: 's', anchor: 'middle', role: 'note' }); }
    }
  }
  for (const e of m.edges) {
    const pts = e.path.map((k) => V[k]);
    if (e.kind === 'virtual') { S.push({ kind: 'polyline', points: pts.map(P2), role: 'note' }); continue; }
    if (e.geom?.type === 'arc') {
      const c = arcPts(e.geom, pts[0], pts.at(-1)); const out = c.map((p) => { const d = sub(p, e.geom.c), L = len(d); return [e.geom.c[0] + d[0] * (L + 0.1) / L, e.geom.c[1] + d[1] * (L + 0.1) / L]; }), inn = c.map((p) => { const d = sub(p, e.geom.c), L = len(d); return [e.geom.c[0] + d[0] * (L - 0.1) / L, e.geom.c[1] + d[1] * (L - 0.1) / L]; });
      S.push({ kind: 'polygon', points: [...out, ...inn.reverse()].map(P2), role: 'cut' }); continue;
    }
    // 직선 벽: 개구부 구간을 비운다
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + len(sub(pts[i], pts[i - 1])));
    const L = cum.at(-1), at = (s) => { let i = 0; while (i < pts.length - 2 && cum[i + 1] < s) i++; return lerp(pts[i], pts[i + 1], (s - cum[i]) / (cum[i + 1] - cum[i])); };
    const gaps = m.openings.filter((o) => o.host === e.id).map((o) => { const a = o.from === e.path[0] ? o.s : L - o.s - o.width; return { o, a, b: a + o.width }; }).sort((x, y) => x.a - y.a);
    let s0 = 0;
    const brk = [...cum.slice(1, -1)];
    const piece = (a, b) => { const cuts = [a, ...brk.filter((x) => x > a && x < b), b]; for (let i = 0; i + 1 < cuts.length; i++) S.push({ kind: 'polygon', points: rect(at(cuts[i]), at(cuts[i + 1])), role: 'cut' }); };
    for (const g of gaps) { if (g.a > s0) piece(s0, g.a); S.push({ kind: 'polyline', points: [P2(at(g.a)), P2(at(g.b))], role: 'opening' }); if (doorLabels.includes(g.o.id)) { const p = at((g.a + g.b) / 2); S.push({ kind: 'text', at: [r2(p[0] + 0.3), r2(p[1] - 1.1)], text: g.o.fill?.id ?? g.o.id, size: 's', anchor: 'start', role: 'accent' }); } s0 = g.b; }
    if (s0 < L) piece(s0, L);
  }
  for (const c of m.columns ?? []) { const p = typeof c.at === 'string' ? V[c.at] : null; if (p) S.push({ kind: 'polygon', points: [[p[0] - c.half, p[1] - c.half], [p[0] + c.half, p[1] - c.half], [p[0] + c.half, p[1] + c.half], [p[0] - c.half, p[1] + c.half]].map(P2), role: 'cut' }); }
  for (const s of m.spaces) {
    const t = spaceText ? spaceText(s) : s.id;
    S.push({ kind: 'dot', at: P2(s.at), role: zone.includes(s.id) ? 'accent' : 'note' });
    const lines = [[t, 'note'], ...(s.name ? [[s.name, 'note']] : []), ...(s.labels?.length ? [[`[${s.labels.join('·')}]`, 'accent']] : []), ...(extraLabel[s.id] ? [[extraLabel[s.id], 'note']] : [])];
    lines.forEach(([txt, role], i) => S.push({ kind: 'text', at: [r2(s.at[0]), r2(s.at[1] + (i === 0 ? 0.45 : -0.45 - (i - 1) * 0.7))], text: txt, size: 's', anchor: 'middle', role: i === 0 && zone.includes(s.id) ? 'accent' : role }));
  }
  return S;
}
const runLog = (L, opt) => { const st = replay(number(L.map(({ n, ...a }) => a)), opt); return { st, m: toModel(st) }; };
const FOLLOW = { 동사: '옮기기', 인자: { 대상: '2', Δ: 1.2 } };
const EXT = [0, 0, 10, 6];
const qPanel = (L, title, opt = {}) => { const { st, m } = runLog(L, opt.naming ? { naming: opt.naming } : undefined); return { title, width: 12.4, height: 8.6, shapes: plan(m, { axes: st.axes, ext: EXT, doorLabels: ['O1'], ...opt }) }; };

const F = [];
// F1 기록 → 요소 목록(캐시) → 파생
{
  const box = (x, y, w, h, t, role = 'mass', t2 = null) => [{ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], role }, { kind: 'text', at: [x + w / 2, y + h / 2 + (t2 ? 0.25 : -0.1)], text: t, size: 's', anchor: 'middle', role: 'note' }, ...(t2 ? [{ kind: 'text', at: [x + w / 2, y + h / 2 - 0.45], text: t2, size: 's', anchor: 'middle', role: 'note' }] : [])];
  const S = [
    ...box(0, 3.2, 3.6, 1.6, '액션 기록', 'zone', '원본, 저장'),
    ...box(5.0, 3.2, 3.6, 1.6, '요소 목록', 'mass', '캐시, 버려도 됨'),
    ...box(10.0, 3.2, 3.6, 1.6, 'DCEL·기술자', 'mass', '파생'),
    ...box(15.0, 3.2, 3.4, 1.6, '내보내기', 'mass', 'IFC 행'),
    ...box(5.0, 0.2, 3.6, 1.6, '스냅숏 k', 'ghost', '기록 번호·지문·판'),
    ...box(0, 6.2, 3.6, 1.4, '직접 편집', 'mass', '끌기·옮기기·지우기'),
    { kind: 'arrow', points: [[3.6, 4.0], [5.0, 4.0]], text: '펼치기', textAt: [4.3, 4.4], role: 'accent' },
    { kind: 'arrow', points: [[8.6, 4.0], [10.0, 4.0]], text: '1~9단계', textAt: [9.3, 4.4], role: 'note' },
    { kind: 'arrow', points: [[13.6, 4.0], [15.0, 4.0]], text: '11', textAt: [14.3, 4.4], role: 'note' },
    { kind: 'arrow', points: [[1.8, 6.2], [1.8, 4.8]], text: '끝에 붙임', textAt: [2.9, 5.5], role: 'accent' },
    { kind: 'arrow', points: [[6.8, 3.2], [6.8, 1.8]], role: 'ghost' },
    { kind: 'arrow', points: [[5.0, 1.0], [1.8, 1.0], [1.8, 3.2]], text: 'k 뒤만 다시', textAt: [3.4, 0.6], role: 'note' },
  ];
  F.push({ id: 'F1', view: 'diagram', width: 18.6, height: 8, shapes: S, caption: '원본은 액션 기록 하나다(ADR-0040). 기록을 차례로 펼친 요소 목록은 캐시이고, DCEL·기술자·IFC 행은 그 뒤의 파생이다. 직접 편집도 기록 끝에 붙는 액션이다(추천안). 스냅숏은 기록 k 번까지 펼친 요소 목록을 기록 번호·앞 기록 지문·엔진 판과 함께 둔 캐시로, 앞 기록을 고치면 k 뒤만 다시 펼친다. 이 보고서의 제안 그림이다 [C1, C2, C24, C25].' });
}
// F2 계약 v0.1: 동사 → 칸, 적는 액션 없는 칸
{
  const S = [];
  const verbs = ['격자·경로 놓기', '벽 그리기·경계 긋기', '뚫기', '실 놓기', '기둥·판 놓기', '쪼갬·합침의 결과', '끌기·옮기기', '정하기(새)', '설정(새)'];
  const fields = ['꼭짓점 좌표', '벽 path·두께·mid', '개구부', '실 ID·기준점', '실 부모', '실 이름·use', '기둥·판 base', '실 level', '실 req', 'tol·기본 두께'];
  const L = [[0, 0], [0, 1], [1, 1], [6, 0], [6, 1], [2, 2], [3, 3], [5, 3], [5, 4], [4, 6], [7, 5], [7, 6], [8, 9]];
  const none = [7, 8, 9];
  verbs.forEach((v, i) => { const y = 9.6 - i * 1.15; S.push({ kind: 'polygon', points: [[0, y - 0.42], [4.6, y - 0.42], [4.6, y + 0.42], [0, y + 0.42]], role: /새/.test(v) ? 'zone' : 'mass' }); S.push({ kind: 'text', at: [2.3, y - 0.12], text: v, size: 's', anchor: 'middle', role: 'note' }); });
  fields.forEach((f, j) => { const y = 9.8 - j * 1.05; S.push({ kind: 'polygon', points: [[8.4, y - 0.38], [12.8, y - 0.38], [12.8, y + 0.38], [8.4, y + 0.38]], role: none.includes(j) ? 'zone' : 'space' }); S.push({ kind: 'text', at: [10.6, y - 0.12], text: f, size: 's', anchor: 'middle', role: 'note' }); });
  for (const [i, j] of L) S.push({ kind: 'polyline', points: [[4.6, r2(9.6 - i * 1.15)], [8.4, r2(9.8 - j * 1.05)]], role: none.includes(j) || i >= 7 ? 'accent' : 'note' });
  S.push({ kind: 'text', at: [10.6, 10.75], text: '파란 칸: 지금 동사로는 적을 곳이 없음', size: 's', anchor: 'middle', role: 'accent' });
  F.push({ id: 'F2', view: 'diagram', width: 13, height: 11.4, shapes: S, caption: '변환 계약 v0.1 의 뼈대(표 1 을 줄여 그림). 왼쪽은 시험 표기의 동사, 오른쪽은 #78 표 1 과 그 뒤 결정(D-104 level, D-112 req)이 만든 원본 칸이다. 실 ID·기준점·부모는 쪼갬·합침 같은 편집의 결과 칸이 적는다. 파란 칸 셋(실 level, 실 req, 맞춤 허용 오차·기본 두께)은 #81 의 동사로는 적을 곳이 없어 새 동사 "정하기"·"설정" 이나 새 인자가 필요하다 [C3, C5, C6, C10].' });
}
// F3 벽 끌기 직후
{
  const E = EDITS.끌기;
  F.push({ id: 'F3', view: 'plan', flow: true, wide: true, panels: [
    qPanel(QLOG, '처음 (13개 기록)'),
    qPanel(E.append(), '끝에 붙이기 (14번 끌기)', { zone: ['S1'] }),
    qPanel(E.edit(), '앞 인자 고치기 (9번)', { zone: ['S2'] }),
  ], caption: '벽 끌기를 두 방식으로 적은 직후. (a) 10 × 6 m 한 실 S0 을 축 2 위의 칸막이 W5 가 쪼개고(9번), 문 D1 을 내고, 이름을 붙인 뒤, 13번 "면적이 30 ㎡ 이상인 실마다 라벨 \'큰 실\' 을 붙인다" 를 걸었다. (b) 끝에 붙이기: 14번 끌기(W5, Δx −3.6). W5 는 2.4 m 로 가고 거실 기준점은 다시 놓인다(D-028 알림). 13번은 그때 그 자리에서 이미 걸렸으므로 [큰 실] 은 14.4 ㎡ 가 된 거실에 남는다. (c) 앞 인자 고치기: 9번 W5 의 자리를 {축 2, d −3.6} 으로 고쳐 다시 펼친다. 벽·문·이름은 (b) 와 같지만 13번이 새 자리에서 다시 평가되어 [큰 실] 이 침실(45.6 ㎡)로 옮는다. replay.mjs 계산 [C11, C13, C14].' });
}
// F4 다음 편집: 축 옮기기
{
  const E = EDITS.끌기;
  const ar = { '2': 'accent' };
  F.push({ id: 'F4', view: 'plan', flow: false, wide: true, panels: [
    qPanel([...E.append(), FOLLOW], '끝에 붙이기 → 3.6 m', { axisRole: ar }),
    qPanel([...E.edit(), FOLLOW], '앞 고치기(축 참조 유지) → 3.6 m', { axisRole: ar }),
    qPanel([...E.editFixed(), FOLLOW], '앞 고치기(좌표로 굳힘) → 2.4 m', { axisRole: ar, zone: ['S1'] }),
  ], caption: '다음 편집 "축 2 를 1.2 m 동쪽으로 옮긴다" 를 그림 3 의 뒤에 붙였다(파란 축 = 옮긴 축 2, 7.2 m). (a) 끝에 붙이기와 (b) 축 참조를 지킨 앞 고치기는 W5 가 축을 따라 3.6 m 로 간다. 끌기가 자리 {ref, d} 의 d 만 바꿨기 때문이다(D-076). (c) 같은 앞 고치기라도 끌어 놓은 자리를 좌표(2.4 m)로 굳혀 적으면 W5 는 축을 따라가지 않는다. 벽이 어디로 가는지는 "끝에 붙이나, 앞을 고치나" 가 아니라 "끌기가 무엇을 적나" 가 정한다. (a)(b) 의 차이는 그림 3 과 같은 [큰 실] 자리뿐이다 [C8, C11, C14].' });
}
// F5 지우기 두 방식
{
  const E = EDITS.지우기;
  F.push({ id: 'F5', view: 'plan', flow: false, panels: [
    qPanel(E.append(), '끝에 붙이기: 지우기(W5)', { zone: ['S3'], spaceText: (s) => `${s.id} (S1+S2)` }),
    qPanel(E.edit(), '앞 고치기: 9번 기록 빼기', { zone: ['S0'], extraLabel: { S0: '보류 3: O1·S1·S2' } }),
  ], caption: '칸막이 W5 지우기를 두 방식으로. (a) 끝에 붙이기: 두 실이 합쳐져 새 ID S3(부모 S1·S2, D-026)이 되고, 문 D1 은 숙주와 함께 지워졌다고 지우기 기록의 결과에 적힌다. 이름(거실·침실)과 [큰 실] 은 물려받는 규칙이 없어 사라진다. (b) 앞 고치기: W5 를 만든 9번을 빼고 다시 펼치면 S0 가 쪼개지지 않고 그대로 남아 [큰 실] 을 받고, W5 를 가리키던 뚫기와 S1·S2 이름 정하기 세 기록이 보류(D-111)로 남는다. 결과가 가장 크게 갈리는 편집이다 [C12, C15, C16].' });
}
// F6 이름 맞춤 두 규칙 (앞 인자 고치기)
{
  const E = EDITS.끌기;
  F.push({ id: 'F6', view: 'plan', flow: false, panels: [
    qPanel(E.edit(), '맞춤 = 쪼갠 변의 쪽(위상)'),
    qPanel(E.edit(), '맞춤 = 기록된 기준점(기하)', { naming: 'at', ghostFaces: true }),
  ], caption: '앞 기록(9번 W5)을 고쳐 다시 펼칠 때 쪼갬의 새 ID 를 어느 face 에 붙이나. 9번 기록의 결과 칸에는 처음 쪼갤 때 엔진이 정한 S1(왼쪽, 기준점 3, 3)과 S2(오른쪽, 8, 3)가 있다. (a) 쪽으로 맞추면 W5 가 2.4 m 로 가도 거실·침실이 제자리에 서고, 벽 밖으로 나간 거실 기준점만 다시 놓인다. (b) 기록된 기준점으로 맞추면 두 점이 모두 오른쪽 face 에 들어가 충돌하고, 왼쪽 face 는 이름이 없다(흐린 face). 끝에 붙이기는 국소 편집이 위상을 따라가므로 이 문제를 만나지 않는다 [C17, C18, C19].' });
}
// F7 다시 펼치기 시험: 장면 1~3
{
  const sc = R.scenes;
  const m1 = toModel(replay(LOGS.E3c)), m2 = toModel(replay(LOGS.E2)), m3 = toModel(replay(LOGS.X2));
  const ax1 = replay(LOGS.E3c).axes, ax2 = replay(LOGS.E2).axes;
  F.push({ id: 'F7', view: 'plan', flow: false, wide: true, panels: [
    { title: `#38 세 자리: 기록 ${sc.E3c.records}개`, width: 12.4, height: 8.6, shapes: plan(m1, { axes: ax1, ext: [0, 0, 10, 6], zone: ['S1', 'S2'], spaceText: (s) => `${s.id} ←${s.parent}` }) },
    { title: `#32·#38 엇갈린 칸막이: ${sc.E2.records}개`, width: 12.4, height: 8.6, shapes: plan(m2, { axes: ax2, ext: [0, 0, 10, 5] }) },
    { title: `교차(순서 바꾼 기록): ${sc.X.records}개`, width: 12.4, height: 8.6, shapes: [...plan(m3, {}), ...sc.X.names2.map((x) => ({ kind: 'dot', at: x.at, text: x.d102, role: 'accent' }))] },
  ], caption: '#78 의 장면 1~3 을 액션 기록으로 적고 다시 펼친 요소 목록. (a) 경계 긋기 VB1 의 결과 칸이 S0 → S1·S2 쪼갬을 적으므로, #78 에서 DCEL 저장본이 잃었던 실 부모(←S0)가 기록에서 돌아온다. (b) 기둥 넷은 기둥 놓기 기록이 들고 있다. (c) 벽 기록의 순서만 바꾼 두 기록은 정규형으로 같지만 #38 build 의 교점 이름(X1·X2)은 갈렸다. 그림의 이름은 D-102 규칙(두 요소 ID 를 이름 순으로)으로 다시 붙인 것이고, 두 기록에서 같다 [C20, C21, C22].' });
}
// F8 장면 4·5
{
  const m4 = toModel(replay(LOGS.T2));
  const st5 = replay(LOGS.F53d1), st5b = replay(number([...LOGS.F53d1.map(({ n, ...a }) => a), { 동사: '옮기기', 인자: { 대상: '2', Δ: 0.5 } }]));
  const slab = (st, role) => { const m = toModel(st), s = m.slabs[0], o = s.outer; const S = [{ kind: 'polygon', points: [[o[0], o[1]], [o[2], o[1]], [o[2], o[3]], [o[0], o[3]]], role }]; for (const j of s.joinBoxes) { const b = j.box; S.push({ kind: 'polygon', points: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]].map(P2), role: 'cut' }); } return S; };
  const ax = (st, roles = {}) => Object.entries(st.axes).flatMap(([k, a]) => (a.dir === 'x' ? [{ kind: 'polyline', points: [[a.at, -1.8], [a.at, 7.8]], role: roles[k] ?? 'axis' }, { kind: 'text', at: [a.at, 8.2], text: k, size: 's', anchor: 'middle', role: 'note' }] : [{ kind: 'polyline', points: [[-1.8, a.at], [8.3, a.at]], role: 'axis' }]));
  const sh4 = plan(m4, { spaceText: (s) => `${s.id} ←${s.parent}` }).map((s) => (s.kind === 'dot' || s.kind === 'text' ? s : s)).filter((s) => !(s.kind === 'polygon' && s.role === 'space'));
  F.push({ id: 'F8', view: 'plan', flow: false, wide: true, panels: [
    { title: `#40 곡선 벽 실: 기록 ${R.scenes.T2.records}개`, width: 32, height: 12, shapes: sh4.map((s) => ({ ...s, ...(s.points ? { points: s.points.map((p) => [r2(p[0] + 16), r2(p[1] - 13)]) } : {}), ...(s.at ? { at: [r2(s.at[0] + 16), r2(s.at[1] - 13)] } : {}) })) },
    { title: '#53 판, d 1.0: joins 넷(파생)', width: 10.6, height: 10.6, shapes: [...ax(st5), ...slab(st5, 'mass')].map((s) => ({ ...s, ...(s.points ? { points: s.points.map((p) => [r2(p[0] + 2), r2(p[1] + 2)]) } : {}), ...(s.at ? { at: [r2(s.at[0] + 2), r2(s.at[1] + 2)] } : {}) })) },
    { title: '축 2 +0.5: 구멍이 기둥을 따라감', width: 10.6, height: 10.6, shapes: [...ax(st5b, { '2': 'accent' }), ...slab(st5b, 'mass')].map((s) => ({ ...s, ...(s.points ? { points: s.points.map((p) => [r2(p[0] + 2), r2(p[1] + 2)]) } : {}), ...(s.at ? { at: [r2(s.at[0] + 2), r2(s.at[1] + 2)] } : {}) })) },
  ], caption: '#78 의 장면 4·5 를 다시 펼친 결과. (a) 곡선 벽 실: 경로 놓기와 경로 좌표 {P1, s, d} 로 적은 기록을 펼치면 원호 벽 둘과 칸막이 Wp 가 #40 요소 목록과 정규형으로 같다. 칸막이의 쪼갬 결과가 S1a·S1b 의 부모 S1 을 적는데, #40 calc.mjs 의 요소 목록은 이 부모를 싣지 않았다. (b) 판: 기둥 놓기 넷과 판 놓기 하나만 기록하고 관통 구멍(joins)은 펼칠 때 계산한다. cuts 는 0 이다. (c) 축 2 를 0.5 m 옮기는 기록을 붙이면 기둥과 구멍이 함께 움직여 어긋남이 0 이다(#78 읽기 B 의 cuts 로 굳은 판은 0.18 ㎡ 어긋났다) [C20, C23].' });
}
// F9 캐시 무효화: 기록 띠
{
  const rows = [
    ['편집 장면 9번 W5', R.cache.q_w5_side],
    ['E2 2번 축 2', R.cache.e2_axis2],
    ['E2 16번 O3', R.cache.e2_o3],
  ];
  const S = []; const w = 0.62;
  rows.forEach(([name, c], i) => {
    const y = 6.4 - i * 2.6;
    S.push({ kind: 'text', at: [0, y + 0.95], text: `${name}: 다시 펼침 ${c.prefix.replayed} · 이름 의존 ${c.byName.rerun} · 요소 ${c.elements.changed}/${c.elements.total} 바뀜`, size: 's', anchor: 'start', role: 'note' });
    for (let n = 1; n <= c.records; n++) {
      const x = (n - 1) * w, role = n < c.editedAt ? 'ghost' : c.byName.list.includes(n) ? 'zone' : 'mass';
      S.push({ kind: 'polygon', points: [[x, y - 0.3], [x + w - 0.08, y - 0.3], [x + w - 0.08, y + 0.4], [x, y + 0.4]].map(P2), role });
      if (n === c.editedAt) S.push({ kind: 'arrow', points: [[r2(x + w / 2 - 0.04), y - 1.0], [r2(x + w / 2 - 0.04), y - 0.35]], role: 'accent' });
    }
    S.push({ kind: 'text', at: [r2((c.editedAt - 1) * w + 0.5), y - 1.2], text: `${c.editedAt}번 고침`, size: 's', anchor: 'start', role: 'accent' });
  });
  F.push({ id: 'F9', view: 'diagram', width: 13, height: 8, shapes: S, caption: '앞 기록 하나를 고쳤을 때 다시 계산하는 기록. 네모 하나가 기록 하나다. 흐린 네모는 고친 기록 앞이라 스냅숏으로 그대로 두는 것, 회색과 파란 네모는 접두 규칙(고친 기록부터 끝까지 다시 펼침)이 다시 펼치는 것, 그 가운데 파란 네모는 이름 의존 추적(고친 기록이 쓰는 이름을 읽는 기록만)이 다시 거는 것이다. 위: 편집 장면의 9번(W5 자리)을 고치면 뒤 다섯이 모두 의존한다. 13번 "~마다" 기록이 모든 실을 읽기 때문이다. 가운데: E2 의 축 2 를 고치면 19개 중 5개만 의존한다. 아래: 창 O3 만 고치면 하나다 [C26, C27].' });
}
// F10 들여오기
{
  const I = R.imp, m0 = toModel(replay(LOGS.E2));
  const im = I.model;
  F.push({ id: 'F10', view: 'plan', flow: true, panels: [
    { title: '1 들여오기(E2 요소 목록)', width: 12.4, height: 8, shapes: plan(m0, {}) },
    { title: '2 이름 · 3 끌기(W7 +0.5)', width: 12.4, height: 8, shapes: plan(im, { zone: ['S1a'] }) },
    { title: '4 축 2 옮기기 → 보류', width: 12.4, height: 8, shapes: [...plan(im, {}), { kind: 'polyline', points: [[6, -0.6], [6, 5.6]], role: 'ghost' }, { kind: 'text', at: [6, 6.3], text: '축 없음', size: 's', anchor: 'middle', role: 'accent' }] },
  ], caption: '"들여오기" 한 줄로 시작하는 기록. (a) 외부 IFC 처럼 요소 목록만 있는 E2 를 들여오기 기록 하나로 받으면, 그 기록만 펼친 요소 목록은 원래와 정규형으로 같다. (b) 그 뒤 편집은 여느 기록처럼 끝에 붙는다. 다만 꼭짓점이 좌표로만 들어왔으므로 끌기는 좌표를 바꾼다. (c) 들여온 요소에는 축 질서가 없어 "축 2 옮기기" 는 대상이 없어 보류된다. 축을 되찾는 일(#85, 기록 되찾기)이 들여오기 뒤의 별도 기록이어야 하는 까닭이다 [C28, C29].' });
}

// ---------- 표 ----------
const CONTRACT = [
  ['꼭짓점 좌표(축 교점·경로 좌표·점 질서)', '원본(질서 참조)', '격자 놓기·경로 놓기 + 벽 그리기의 점', '인자: 축 이름·값, 점 = {ref, d} 또는 {path, s, d} 또는 좌표', '1 질서 풀기 → 2 맞춤', '끌기·옮기기는 d 만 바꾼다(D-076)'],
  ['평면화가 만든 꼭짓점(X·T)', '파생', '없음(계산)', '-', '4 평면화', '이름은 D-102(두 요소 ID)'],
  ['벽 path·두께·kind, 가상 경계', '원본', '벽 그리기, 경계 긋기', '인자: 벽 ID, 점 목록, 두께(없으면 설정값)', '-', '지우기·끌기가 뒤에서 바꿈'],
  ['벽 arc 의 mid', '경로 위: 파생 / 경로 없는: 원본', '벽 그리기(곡선)', '인자: mid, mid_rule', '3 변 기하', '기록이 mid 를 들고 있어 흔들림 0(장면 4)'],
  ['개구부 host·from·s·width·채움', '원본', '뚫기, 옮기기(개구부)', '인자', '-(4 에서 조각에 붙임)', '숙주가 없으면 보류(D-111)'],
  ['실 ID', '원본(이름표)', '실 놓기(인자) / 쪼갬·합침·덧붙이기·올리기(결과 칸)', '결과: 새 ID + 쪽(왼쪽·오른쪽)', '6 실 라벨', '**다시 펼칠 때 새로 매기지 않는다**'],
  ['기준점', '원본(실어 나름)', '실 놓기(사람이 찍은 좌표) / 쪼갬 결과(규칙이면 좌표 안 적음)', '인자 또는 결과', '6, 이탈 검사(D-028)', '실어 나를 필요 없음: 기록이 들고 있다'],
  ['실 이름·use·stair_grade 덮어쓰기', '원본(실어 나름)', '**정하기(대상, 칸, 값)** — #81 동사에 없음', '인자', '-', '이름 바꾸기 = 정하기'],
  ['실 부모와 역할', '원본(편집 사건이 씀)', '쪼갬·합침·덧붙이기·올리기·지우기의 결과 칸', '결과: 부모 목록', '편집 알림 지점', '장면 1·4 에서 기록이 되살림'],
  ['실 경계·짝, 축 윤곽·구멍, 안목·면적, 인접·통행', '파생', '없음(계산)', '-', '5 face → 7 경계·인접', ''],
  ['기둥 위치·단면·재료군, pass_through', '원본(DCEL 밖)', '기둥 놓기, 정하기', '인자', '-', '장면 2 에서 기록이 들고 있음'],
  ['기둥·벽 위끝', '파생', '없음', '-', '8 위끝', ''],
  ['판 base·adds', '원본', '판 놓기, 덧붙이기(판)', '인자', '9 판 링', ''],
  ['판 cuts', '파생(원본은 판 숙주 개구부)', '뚫기(숙주 = 판)', '인자', '9', ''],
  ['관통 구멍(joins), 판 outline·holes·홈', '파생', '없음(기둥 놓기·판 놓기에서 계산)', '-', '8 → 9', '축을 옮기면 따라감(장면 5)'],
  ['부분 구성 기록', '색인', '부분 놓기(정의@판 + 인자), 풀기', '결과: 구성원 ID(부분 ID + 역할)', '다시 만듦', 'ADR-0037 결정 1 과 같음'],
  ['동선 기술자', '파생(술어만 원본)', '문장의 조건구·결과구', '인자', '10 기술자', ''],
  ['IFC 행, IfcOwnerHistory', '파생(내보내기)', '없음', '요소마다 마지막으로 쓴 기록에서', '11 내보내기', '새 행(이 보고서)'],
  ['실 level (D-104)', '원본', '**적는 액션 없음** — 지금은 "현재 레벨" 화면 상태', '제안: 실 놓기의 인자', '6 뒤 container 파생', 'v0 표 뒤에 생긴 칸'],
  ['실 req (D-112)', '원본', '**적는 액션 없음** — 물림만 쪼갬·합침 결과', '제안: 요구 잇기(새 동사)', '-', 'v0 표 뒤에 생긴 칸'],
  ['형식 기록 (D-117)', '원본', '형식 걸기(이름 + 범위 + 문장)', '인자', '-', 'v0 표 뒤에 생긴 칸'],
  ['맞춤 허용 오차·기본 두께·단위', '(표에 없음)', '**적는 액션 없음**', '제안: 설정(기록 첫 줄)', '2 맞춤', '장면 1 에서 빼면 tol 이 빈다'],
];
const EDIT_ROWS = Object.entries(R.edits).map(([k, e]) => {
  const a = e.append, d = e.edit;
  const diff = { 끌기: '13번 "~마다" 기록의 [큰 실] 이 거실(끝에 붙이기) / 침실(앞 고치기)', '문 옮기기': '없음(기록 길이만 14 / 13)', '이름 바꾸기': '없음(기록 길이만 14 / 13)', 지우기: `끝에 붙이기: S3(부모 S1·S2), D1 지움 알림 / 앞 고치기: S0 + [큰 실], 보류 ${d.now.held.length}` }[k];
  const recA = { 끌기: '14 끌기(W5, Δx −3.6)', '문 옮기기': '14 옮기기(O1, Δs +1.5)', '이름 바꾸기': '14 정하기(S2, 이름, 서재)', 지우기: '14 지우기(W5) → 결과 S1+S2 → S3' }[k];
  const recE = { 끌기: '9 벽 그리기(W5, 점 {축 2, d −3.6})', '문 옮기기': '10 뚫기(O1, s 2.0 → 3.5)', '이름 바꾸기': '12 정하기(S2, 이름, 침실 → 서재)', 지우기: '9 벽 그리기(W5) 빼기' }[k];
  const w5 = (s) => (s.w5x === null ? '없음' : `${s.w5x} m`);
  return [e.label, recA, recE, e.sameNow ? '같음' : '다름', e.sameNext ? '같음' : '다름', `${w5(a.next)} / ${w5(d.next)}`, diff];
});
const SC = R.scenes;
const verdict = (s) => s.rows.filter((r) => !r.same).map((r) => r.field).join('·') || '없음';
const SCENE_ROWS = [
  ['1 #38 세 자리 (다)', SC.E3c.records, SC.E3c.allSame ? '같음' : '다름', verdict(SC.E3c), '실 부모 S0 를 경계 긋기의 결과 칸이 적는다. 설정 기록을 빼면 tol 이 비고 기본 두께는 엔진 기본값에 기댄다'],
  ['2 #32·#38 엇갈린 칸막이', SC.E2.records, SC.E2.allSame ? '같음' : '다름', verdict(SC.E2), '기둥 넷은 기둥 놓기가 적는다. W5 가운데 꼭짓점·O3 반대 끝은 정규형이 흡수'],
  ['3 교차 칸막이(순서만 다른 두 기록)', SC.X.records, SC.X.allSame ? '같음' : '다름', verdict(SC.X), `#38 교점 이름 ${SC.X.buildNamesSame ? '같음' : '갈림'}, D-102 이름 ${SC.X.d102Same ? '같음' : '갈림'}`],
  ['4 #40 곡선 벽 실', SC.T2.records, SC.T2.allSame ? '같음' : '부모만 다름', verdict(SC.T2), `기록은 S1a·S1b 의 부모 S1 을 적는데 #40 요소 목록에는 없다. 입력 mid 곡선 벽은 끝 옮기기 뒤 r ${SC.T2.mid.r} m(#78 원래 ${SC.T2.mid.ref78}, 다시 읽기 ${SC.T2.mid.back78})`],
  ['5 #53 판(d 0 / d 1.0)', `${SC.F53.d0.records} / ${SC.F53.d1.records}`, '같음', '없음', `cuts 0, joins 4(홈 ${SC.F53.d0.notches} / 구멍 ${SC.F53.d1.holes}), 축 옮긴 뒤 어긋남 ${SC.F53.d1.afterMove.clash}`],
];
const C = R.cache;
const CACHE_ROWS = [
  ['편집 장면, 9번 W5 자리(쪽 맞춤)', `9 / ${C.q_w5_side.records}`, `${C.q_w5_side.prefix.kept} / ${C.q_w5_side.prefix.replayed}`, C.q_w5_side.byName.rerun, `${C.q_w5_side.elements.changed} / ${C.q_w5_side.elements.total}`, `${C.q_w5_side.faces.recomputed} / ${C.q_w5_side.faces.total}`, '거실·침실 남음, D1·D2 남음'],
  ['같은 편집(기준점 맞춤)', `9 / ${C.q_w5_at.records}`, `${C.q_w5_at.prefix.kept} / ${C.q_w5_at.prefix.replayed}`, C.q_w5_at.byName.rerun, `${C.q_w5_at.elements.changed} / ${C.q_w5_at.elements.total}`, `${C.q_w5_at.faces.recomputed} / ${C.q_w5_at.faces.total}`, '이름 충돌(한 face 에 둘), 문은 남음'],
  ['E2, 2번 축 2(6 → 6.6 m)', `2 / ${C.e2_axis2.records}`, `${C.e2_axis2.prefix.kept} / ${C.e2_axis2.prefix.replayed}`, C.e2_axis2.byName.rerun, `${C.e2_axis2.elements.changed} / ${C.e2_axis2.elements.total}`, `${C.e2_axis2.faces.recomputed} / ${C.e2_axis2.faces.total}`, '실 ID 넷 남음, 문 남음'],
  ['E2, 16번 창 O3(s 1.9 → 0.2)', `16 / ${C.e2_o3.records}`, `${C.e2_o3.prefix.kept} / ${C.e2_o3.prefix.replayed}`, C.e2_o3.byName.rerun, `${C.e2_o3.elements.changed} / ${C.e2_o3.elements.total}`, `${C.e2_o3.faces.recomputed} / ${C.e2_o3.faces.total}`, '모두 남음'],
];
const SNAP_RULES = [
  ['무엇을 두나', '기록 번호 k, 앞 k 기록의 지문(해시), 엔진·정의 판, 정규형 요소 목록, 그때의 알림·보류 목록', '기록에서 다시 만든 것과 같아야 한다(검사)'],
  ['언제 만드나', '들여오기 직후, 부분 풀기(D-075) 직후, 사람이 이름 붙인 판(저장·공유), 기록 N 개마다', 'N 은 시험값 100(추정, 근거 없음)'],
  ['언제 버리나', '기록 k 이하를 고치면 k 이상인 스냅숏 모두. 엔진·정의 판이 바뀌면 모두', '같은 기록이 다른 판에서 다른 결과를 낼 수 있다'],
  ['어디서 다시 펼치나', '고친 기록 바로 앞의 가장 가까운 스냅숏에서(접두 규칙)', '이름 의존 추적은 최적화로만. "~마다" 기록이 있으면 그 뒤는 모두'],
  ['기록 줄이기(압축)', '앞부분을 스냅숏 하나(들여오기 꼴)로 바꾸는 일은 사람이 명시할 때만, 원 기록은 보관', '되돌릴 수 없다. 자동으로 하지 않는다'],
];

// ---------- 출처와 주장 ----------
const BR = 'https://github.com/lvnovrthts/archlang/tree/claude/research-105-action-log-contract/research/reports/2026-12-21-action-log-contract';
const ADR = (n, slug) => `https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-${n}-${slug}.md`;
const SRC = [
  { id: 'S1', title: 'ADR-0040 원본은 액션 기록이고, 요소 목록은 거기서 계산하는 파생값이다', url: ADR('0040', 'source-is-action-log'), kind: '해설' },
  { id: 'S2', title: 'ADR-0038 DSL↔DCEL 변환 계약 v0 외 (D-100~D-107)', url: ADR('0038', 'contract-slab-edge-column-stair-pairs'), kind: '해설' },
  { id: 'S3', title: 'ADR-0039 액션 문장 꼴 v0 (D-108~D-111)', url: ADR('0039', 'action-sentence-req-key'), kind: '해설' },
  { id: 'S4', title: 'ADR-0037 부분 형식 v0 와 바깥 face 쪼개기 (D-074~D-079)', url: ADR('0037', 'part-form-outer-split'), kind: '해설' },
  { id: 'S5', title: 'ADR-0031 공간 ID 는 위상이 정하고, 기준점은 그 결과를 저장하는 좌표다 (D-026~D-028)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0031-space-id-topology-and-ref-point.md', kind: '해설' },
  { id: 'S6', title: '#78 보고서 DSL↔DCEL 변환 계약 v0 (표 1·표 2, roundtrip.mjs, results.json)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-17-dsl-dcel-contract', kind: '해설' },
  { id: 'S7', title: '#81 보고서 액션 문장 꼴 v0 (표 1·표 2)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-18-action-sentence', kind: '해설' },
  { id: 'S8', title: 'ADR-0042 형식은 범위가 붙은 기록으로 적는다 (D-117), ADR-0039 D-112(req)와 ADR-0038 D-104(level)', url: 'https://github.com/lvnovrthts/archlang/blob/main/docs/adr/ADR-0042-form-record-with-scope.md', kind: '해설' },
  { id: 'S9', title: 'Microsoft Azure Architecture Center, "Event Sourcing pattern"', url: 'https://learn.microsoft.com/en-us/azure/architecture/patterns/event-sourcing', kind: '해설' },
  { id: 'S10', title: 'M. Fowler, "Event Sourcing" (martinfowler.com, eaaDev)', url: 'https://martinfowler.com/eaaDev/EventSourcing.html', kind: '해설' },
  { id: 'S11', title: 'D. Marcheix (2006) "A Persistent Naming of Shells", CAD/CAM 학술 발표 PDF (LIAS)', url: 'https://www.lias-lab.fr/publications/7550/2006-CAD-CAM-Marcheix.pdf', kind: '논문' },
  { id: 'S12', title: 'buildingSMART IFC2x3 TC1, IfcOwnerHistory (ifcutilityresource, LBL 사본)', url: 'https://iaiweb.lbl.gov/Resources/IFC_Releases/R2x3_final/ifcutilityresource/lexical/ifcownerhistory.htm', kind: '표준' },
  { id: 'S13', title: 'buildingSMART IFC4.3 IfcOwnerHistory·IfcChangeActionEnum 문서 (접속 승인 시간 초과로 열지 못함)', url: 'https://ifc43-docs.standards.buildingsmart.org/IFC/RELEASE/IFC4x3/HTML/lexical/IfcOwnerHistory.htm', kind: '표준' },
  { id: 'S14', title: '이 보고서의 시험 스크립트와 결과 (replay.mjs, replay.test.mjs, gen.mjs, results.json)', url: BR, kind: '해설' },
  { id: 'S15', title: '작성자의 추론과 기억 (검증 필요)', url: '', kind: '해설' },
];
const V = 'research #105';
const c = (id, claim, source, locator, quote, grade) => ({ id, claim, source, locator, quote, grade, verifier: grade === '추정' ? '' : V });
const e = R.edits;
const CLAIMS = [
  c('C1', 'ADR-0040 결정 1(D-115 A)은 저장하는 원본을 액션 기록으로, 요소 목록과 DCEL 을 기록을 펼쳐 계산하는 파생값(저장해도 캐시)으로 정하고, 둘이 어긋나면 기록이 이긴다고 정한다.', 'S1', '결정 1', '둘이 어긋나면 액션 기록이 이긴다', '원문확인'),
  c('C2', 'ADR-0040 결정 2·3 은 사람이 요소를 직접 고치는 편집도 액션 하나로 기록에 남기고, 변환 계약의 "원본 칸" 을 "액션이 적는 칸" 으로 읽는다고 정하며, 캐시·스냅숏 규칙과 직접 편집의 꼴을 해야 할 일로 남긴다.', 'S1', '결정 2·3, 결과', '원본에 "액션 밖의 수정"은 없다', '원문확인'),
  c('C3', '#78 표 1 은 원본/파생 23행을 적고, DCEL 이 계산하지 못하는 원본(실 이름·use·부모, 기둥, 기준점 좌표, 입력 mid)을 "실어 나름" 으로 표시한다.', 'S6', '표 1, 원본과 파생 절', '', '원문확인'),
  c('C4', 'ADR-0038 결정 1(D-100 A)은 왕복을 정규형(벽 path = 끝 + 꺾인 점, 개구부 from = 정규 path 첫 꼭짓점, 기준점은 같은 face 면 동치, 생성 꼭짓점 뺌)까지 보장한다.', 'S2', '결정 1', '', '원문확인'),
  c('C5', '#81 의 문법표는 작용구의 동사로 합치기·쪼개기·뚫기·덧붙이기·올리기·옮기기·놓기·라벨 여덟을 든다. 값 칸을 바꾸는 동사와 설정 동사는 없다.', 'S7', '표 2 "동사" 행', '', '원문확인'),
  c('C6', 'ADR-0038 결정 5(D-104)는 실에 level(원본·필수)을 적게 하고, ADR-0039 결정 5(D-112)는 실 기록에 req 칸을 두며, 이 둘은 #78 표 1 보다 뒤에 정해졌다.', 'S8', 'ADR-0038 결정 5, ADR-0039 결정 5', '', '원문확인'),
  c('C7', 'ADR-0042 결정 1(D-117)은 형식 기록 한 줄을 형식 이름 + 걸리는 범위 + 액션 문장으로 적는다.', 'S8', 'ADR-0042 결정 1', '', '원문확인'),
  c('C8', 'ADR-0037 결정 3(D-076)은 풀린 원자가 자리 {ref, d} 를 그대로 지키고 좌표로 굳히지 않는다고 정한다.', 'S4', '결정 3', '좌표로 굳히지 않는다', '원문확인'),
  c('C9', 'ADR-0039 결정 1(D-108)은 조건구를 거는 순간 한 번 평가하되, 앞 기록을 고쳐 다시 펼칠 때는 기록 속 그 자리에서 평가한다고 정한다. 결정 3(D-110)은 "~마다" 를 ID 오름차순 스냅숏으로 건다.', 'S3', '결정 1·3', '', '원문확인'),
  c('C10', '시험: 장면 1 의 기록에서 설정 기록을 빼고 펼치면 요소 목록의 tol 이 비고, 벽 두께는 엔진 기본값 0.2 에 기댄다.', 'S14', 'results.json scenes.E3c.withoutSettings', '', '원문확인'),
  c('C11', `시험: 벽 끌기를 끝에 붙인 기록(14개)과 9번 인자를 고친 기록(13개)은 W5 자리·문·이름이 같지만, 13번 "~마다" 기록의 [큰 실] 이 거실(14.4 ㎡) / 침실(45.6 ㎡)로 갈린다. 축 2 옮기기 뒤 W5 는 둘 다 ${e.끌기.append.next.w5x} m 다.`, 'S14', 'results.json edits.끌기', '', '원문확인'),
  c('C12', `시험: 지우기를 끝에 붙이면 S1·S2 가 새 ID S3 로 합쳐지고 문 D1 이 숙주와 함께 지워진다. 9번 기록을 빼면 S0 가 남고 기록 ${e.지우기.edit.now.held.length}개(뚫기 O1, S1·S2 이름)가 보류된다.`, 'S14', 'results.json edits.지우기', '', '원문확인'),
  c('C13', '시험: 문 옮기기와 실 이름 바꾸기는 두 방식의 직후 결과와 축 옮기기 뒤 결과가 모두 같고, 기록 길이(14 / 13)만 다르다.', 'S14', 'results.json edits.문 옮기기, 이름 바꾸기', '', '원문확인'),
  c('C14', `시험: 9번을 고칠 때 끌어 놓은 자리를 좌표로 굳혀 적으면 축 2 옮기기 뒤 W5 가 ${e.끌기.editFixed.next.w5x} m 에 남아 축을 따라가지 않는다.`, 'S14', 'results.json edits.끌기.editFixed', '', '원문확인'),
  c('C15', 'ADR-0031 결정 1(D-026)은 face 가 생기거나 사라질 때만 새 ID 를 주고 둘 다 새 ID 로 하며 부모를 기록한다. 벽 옮기기는 ID 를 유지한다.', 'S5', '결정 1', '', '원문확인'),
  c('C16', 'ADR-0039 결정 4(D-111)는 이름 지목 대상이 다시 펼침에서 사라지면 보류로 정한다.', 'S3', '결정 4', '', '원문확인'),
  c('C17', 'ADR-0031 결정 3(D-028)은 이름은 위상(어느 face 를 따라왔나)이 정하고 기준점은 저장본에서 이름을 되찾는 좌표라고 하며, 편집 뒤 기준점이 넘어가면 따라간 face 안에 다시 놓고 알린다.', 'S5', '결정 3', '이름은 위상(어느 face 를 따라왔나)이 정하고', '원문확인'),
  c('C18', '시험: 9번을 고쳐 다시 펼칠 때 쪼갬 결과를 쪽(왼쪽·오른쪽)으로 맞추면 거실·침실이 남고, 기록된 기준점으로 맞추면 S1·S2 가 한 face 에 들어가 충돌하고 이름 없는 face 가 하나 생긴다.', 'S14', 'results.json editsAt.끌기, cache.q_w5_at', '', '원문확인'),
  c('C19', 'Marcheix(2006)는 이름 유지(persistent naming)를 처음 모델에서 고른 요소를 다시 계산한 모델에서 찾아 맞추는 문제로 정의하고, 앞 매개변수를 바꾸면 뒤 기능이 가리키던 요소가 사라지거나 둘로 쪼개질 수 있음을 예로 든다.', 'S11', '초록, 1·2절', 'identifying entities in an initial parametric model and matching them in the re-evaluated model', '원문확인'),
  c('C20', `시험: #78 다섯 장면을 액션 기록(${SC.E3c.records}·${SC.E2.records}·${SC.X.records}·${SC.T2.records}·${SC.F53.d0.records}개)으로 적어 펼치면 꼭짓점·벽·개구부·실 ID·이름·기준점·기둥이 정규형으로 같다. 장면 4 만 실 부모가 다르다.`, 'S14', 'results.json scenes', '', '원문확인'),
  c('C21', '#78 장면 3 에서 변 목록 순서만 바꾼 두 DSL 은 위상이 같지만 교점 이름(X1·X2)을 다르게 낸다. ADR-0038 결정 3(D-102)은 생성 꼭짓점 이름을 두 요소 ID 의 이름 순으로 정한다.', 'S2', '#78 장면 3, ADR-0038 결정 3', '', '원문확인'),
  c('C22', `시험: 기록 순서만 바꾼 두 기록에서 #38 build 의 교점 이름은 ${SC.X.buildNamesSame ? '같고' : '갈리고'}, D-102 규칙 이름은 ${SC.X.d102Same ? '같다' : '갈린다'}.`, 'S14', 'results.json scenes.X', '', '원문확인'),
  c('C23', `시험: 입력 mid 를 인자로 든 곡선 벽 기록은 끝 옮기기 뒤 반지름 ${SC.T2.mid.r} m 로 #78 의 원래 값(24.604)과 같다. #78 은 DCEL 에서 다시 읽은 mid 로 25.311 m 를 얻었다. 판 장면은 축 2 를 0.5 m 옮겨도 기둥과 구멍의 어긋남이 0 이다.`, 'S14', 'results.json scenes.T2.mid, scenes.F53', '', '원문확인'),
  c('C24', 'Microsoft 의 이벤트 소싱 설명은 스냅숏을 "N 개 사건마다" 같은 간격으로 만들고, 가장 최근 스냅숏을 읽은 뒤 그 뒤 사건만 다시 적용하라고 하며, 스냅숏은 사건 흐름을 대신하지 않는 최적화이고 언제든 다시 만들 수 있다고 쓴다.', 'S9', 'Problems and considerations, Entity state re-creation', 'Snapshots are an optimization, not a replacement for the eventstream.', '원문확인'),
  c('C25', '같은 문서는 사건 저장소를 고치지 말고 되돌림은 보상 사건을 더해서만 하라고 하며, 저장된 사건을 새 꼴로 다시 쓰는 제자리 이전은 감사 기록을 해치므로 마지막 수단이라고 쓴다.', 'S9', 'Versioning events', 'you should never update the event data', '원문확인'),
  c('C26', `시험: 편집 장면의 9번(13개 중)을 고치면 접두 규칙은 5개를 다시 펼치고, 이름 의존 추적도 5개 모두가 의존한다. 요소 ${C.q_w5_side.elements.total}개 중 ${C.q_w5_side.elements.changed}개, face ${C.q_w5_side.faces.total}개 중 ${C.q_w5_side.faces.recomputed}개가 바뀐다.`, 'S14', 'results.json cache.q_w5_side', '', '원문확인'),
  c('C27', `시험: E2 의 2번(축 2)을 고치면 접두 규칙은 ${C.e2_axis2.prefix.replayed}개, 이름 의존 추적은 ${C.e2_axis2.byName.rerun}개를 다시 걸고, 요소 ${C.e2_axis2.elements.changed}/${C.e2_axis2.elements.total}·face ${C.e2_axis2.faces.recomputed}/${C.e2_axis2.faces.total} 가 바뀐다. 16번(창 O3)만 고치면 ${C.e2_o3.prefix.replayed}개 / ${C.e2_o3.byName.rerun}개, 요소 ${C.e2_o3.elements.changed}개, face 0 이다.`, 'S14', 'results.json cache.e2_axis2, cache.e2_o3', '', '원문확인'),
  c('C28', 'Fowler 는 응용 상태가 사건 기록에서 온전히 나오므로 어디에든 캐시할 수 있다고 쓰고, 지난 사건이 틀렸으면 그 사건과 뒤 사건을 되돌린 뒤 고친 사건으로 다시 펼치는 방법(소급 사건)을 든다.', 'S10', 'Application State Storage, How it Works', 'you can cache it anywhere you like', '원문확인'),
  c('C29', 'Fowler 는 다시 펼칠 때 외부 조회의 응답을 처음에 기록해 두었다가 다시 쓰라고 하여, 지난 값이 그때와 같게 유지되게 한다.', 'S10', 'External Queries', '', '원문확인'),
  c('C30', `시험: E2 요소 목록을 들여오기 한 줄로 받으면 그 한 줄만 펼친 요소 목록이 원래와 정규형으로 같고, 뒤에 붙인 "축 2 옮기기" 는 축이 없어 보류된다.`, 'S14', 'results.json imp', '', '원문확인'),
  c('C31', 'IFC2x3 의 IfcOwnerHistory 는 소유 사용자·응용, 상태, 변경 행위(ChangeAction), 마지막 수정 날짜·사용자·응용, 생성 날짜를 칸으로 두어, 요소마다 생성과 마지막 변경 하나만 적는다.', 'S12', '속성 표', 'defines all history and identification related information', '원문확인'),
  c('C32', 'IFC4 에서 IfcChangeActionEnum 의 값은 NOCHANGE·MODIFIED·ADDED·DELETED·NOTDEFINED 이고, IfcRoot 의 OwnerHistory 는 선택 칸이 되었다. (IFC4.3 문서 쪽은 접속 승인 시간 초과로 열지 못했다.)', 'S13', '기억', '', '추정'),
  c('C33', '파라메트릭 CAD 의 직접 편집(면 밀기 등)은 상용 도구에서 기능 이력 끝에 새 기능으로 붙는 경우가 많다.', 'S15', '기억, 제품 문서 확인 안 함', '', '추정'),
  c('C34', '이 보고서의 시험 동사(설정, 격자·경로 놓기, 벽 그리기, 경계 긋기, 뚫기, 실 놓기, 정하기, 기둥·판 놓기, 라벨 걸기, 끌기, 점 옮기기, 옮기기, 지우기, 들여오기)는 #94 의 액션 객체 스키마 전의 시험 표기이며, 벽 그리기·실 놓기를 #81 의 "놓기" 로 묶을 수 있는지는 확인하지 않았다.', 'S15', '작성자 판단', '', '추정'),
  c('C35', `시험: 같은 기록을 두 번 펼치면 요소 목록이 글자까지 같다(결정성).`, 'S14', 'results.json det', '', '원문확인'),
];

// ---------- 본문 ----------
const data = {
  id: 'R-2026-12-21-action-log-contract',
  title: '변환 계약 v0.1: 원본을 액션 기록으로 다시 적기, 직접 편집의 액션 꼴과 캐시·스냅숏 규칙',
  date: '2026-12-21',
  dept: 'research',
  issue: 105,
  summary: [
    '#78 표 1 의 원본 칸을 "어느 액션이 적나" 로 다시 적었다(표 1, 22행). 실 ID·기준점·부모는 쪼갬·합침의 결과 칸이 적고, 적는 액션이 없는 칸은 셋이다: 실 level, 실 req, 맞춤 허용 오차·기본 두께(새 동사 "설정"·"정하기" 제안).',
    `#78 다섯 장면을 액션 기록으로 적어 펼치니 정규형으로 같았다. #78 이 "실어 나름" 으로 남긴 부모·기둥·기준점·입력 mid 는 기록이 들고 있어 따로 실을 필요가 없다(곡선 벽 반지름 흔들림 0.707 → 0). 장면 4 는 #40 요소 목록이 부모를 빠뜨린 것을 기록이 되살렸다.`,
    '직접 편집 넷 × 두 방식: 문 옮기기·이름 바꾸기는 결과가 같고, 벽 끌기는 "~마다" 기록이 다시 평가되어 라벨이 옮고, 지우기는 S3 대 S0 + 보류 3 으로 크게 갈린다. 축 옮기기 뒤 벽 자리는 방식이 아니라 끌기가 {ref, d} 를 지키느냐가 정한다.',
    '캐시: 고친 기록 앞은 스냅숏으로 두고 뒤를 다시 펼친다(접두 규칙). 이름 의존 추적은 E2 축 고침에서 19 → 5 로 줄지만 "~마다" 기록이 있으면 못 준다. 다시 펼칠 때 방 이름은 쪽(위상)으로 맞추면 살고 기록된 기준점으로 맞추면 충돌한다.',
    `주장 ${CLAIMS.length}개: 원문확인 ${CLAIMS.filter((x) => x.grade === '원문확인').length} / 2차자료 ${CLAIMS.filter((x) => x.grade === '2차자료').length} / 추정 ${CLAIMS.filter((x) => x.grade === '추정').length}. 결정 요청 다섯, 가장 중요한 것은 (가) 직접 편집은 끝에 붙인다.`,
  ],
  abstract: '12-19 조립 회의는 저장하는 원본을 액션 기록으로, 요소 목록을 거기서 계산하는 캐시로 정했다(ADR-0040). 그런데 변환 계약 v0(#78)은 요소 칸을 원본으로 적었다. 이 보고서는 그 계약의 원본 칸 하나하나를 "어느 액션이 어떤 인자로 적나" 로 다시 적고, #78 의 시험 장면 다섯을 액션 기록으로 적어 다시 펼쳐 보았다. 다섯 장면 모두 펼친 요소 목록이 정규형으로 원래와 같았고, #78 이 DCEL 밖에서 "실어 날라야" 했던 실 부모·기둥·기준점·입력 mid 는 기록이 처음부터 들고 있었다. 적는 액션이 없는 칸은 셋(실 level, 실 req, 허용 오차·기본 두께)이었다. 사람이 하는 직접 편집 넷을 기록 끝에 붙이는 방식과 앞 기록의 인자를 고치는 방식으로 각각 적어 보니, 문 옮기기와 이름 바꾸기는 같았지만 벽 끌기는 그 사이의 "~마다" 기록이 다시 평가되어 결과가 갈렸고, 지우기는 방 ID 와 보류된 기록까지 달라졌다. 그래서 직접 편집은 끝에 붙이고, 앞 기록 고치기는 사람이 기록을 골라 할 때만 쓰자고 제안한다. 앞 기록을 고칠 때는 그 앞을 스냅숏으로 두고 뒤만 다시 펼치며, 새 ID 는 기록의 결과 칸대로 쪽(위상)으로 맞춰야 방 이름이 산다. 모두 제안이고 계약·스키마·정의서는 바꾸지 않았다.',
  questions: [
    '#78 표 1 의 원본 칸 하나하나는 어느 액션이 적나. 적는 액션이 없는 칸이 있나.',
    '사람이 벽을 끌거나 문을 옮기는 편집은 기록 끝에 새 액션으로 붙나, 앞 액션의 인자를 고치나. 같은 편집을 두 방식으로 적으면 다시 펼친 결과와 다음 편집이 갈리나.',
    '앞 기록 하나를 고치면 캐시의 어디까지 버려야 하나. 긴 기록은 언제, 무엇을 남기고 스냅숏으로 줄이나.',
  ],
  sections: [
    { title: '원본이 바뀌었다: 요소 칸에서 액션 기록으로', body: [
      'ADR-0040 은 원본의 자리를 옮겼다. 저장하는 것은 액션 기록이고, 벽·방·DCEL 은 그 기록을 차례로 펼쳐 계산한 값이며, 저장하더라도 캐시다. 둘이 어긋나면 기록이 이긴다 [C1]. 같은 결정은 사람이 벽을 끄는 직접 편집도 액션 하나로 남기라고 했고, 계약의 "원본 칸" 을 "액션이 적는 칸" 으로 읽으라고 했다 [C2].',
      '#78 의 계약은 이 전환 전에 쓰였다. 표 1 은 23행의 칸을 원본과 파생으로 나눴고, DCEL 이 계산하지 못하는 실 부모·기둥·기준점 좌표·입력 mid 를 **실어 나르는 칸**, 곧 원본에서 그대로 옮겨 실어야 하는 칸으로 표시했다 [C3]. 왕복은 정규형까지 같음을 보장한다 [C4]. 원본이 기록이 되면 이 칸들은 "어느 액션이 적었나" 로 설명되어야 한다.',
      { figure: 'F1' },
      '그림 1 이 이 보고서가 쓰는 그림이다. 기록 한 줄은 동사와 **인자**, 곧 사람이 준 값과, **결과 칸**, 곧 그 액션을 처음 걸 때 엔진이 정해 기록에 남긴 값(새 실 ID, 쪼갠 변의 어느 쪽인가)으로 적는다. 다시 펼칠 때 인자는 다시 계산하고 결과 칸은 이름을 맞추는 데만 쓴다. 이것은 이벤트 소싱이 외부 조회의 응답을 처음에 기록해 두었다가 다시 펼칠 때 그대로 쓰는 것과 같은 장치다 [C29]. 동사와 칸 이름은 #94 의 액션 객체 스키마가 나오기 전의 시험 표기다 [C34].',
    ] },
    { title: '계약 v0.1: 원본 칸마다 적는 액션', body: [
      '표 1 은 #78 표 1 의 행에 "적는 액션", "인자·결과", "다시 펼칠 때 계산 단계" 를 붙이고, #78 뒤에 정해진 칸(실 level, req, 형식 기록)과 표에 없던 칸(허용 오차, IfcOwnerHistory)을 더한 것이다. 파생 칸은 적는 액션이 없는 것이 정상이다. 문제는 원본인데 적는 액션이 없는 칸이다.',
      { table: { caption: '표 1. 변환 계약 v0.1 제안. "적는 액션" 열이 이 보고서의 추가다. 굵은 글씨는 적는 액션이 없거나 새 동사가 필요한 곳. 계산 단계 번호는 #78 표 2 [C3, C5, C6, C7, C8]', head: ['칸', 'v0 판정', '적는 액션(시험 표기)', '인자·결과', '다시 펼칠 때', '비고'], rows: CONTRACT } },
      '**실어 나르는 칸**은 사라진다. 실 부모는 쪼갬·합침의 결과 칸이, 기둥은 기둥 놓기의 인자가, 사람이 찍은 기준점은 실 놓기의 인자가, 입력 mid 는 곡선 벽 그리기의 인자가 적는다. 우리 말로 바꾸면 DCEL 이 계산하지 못하는 원본을 DCEL 옆에 따로 싣던 일은, 원본이 기록이 되면서 기록이 늘 들고 있는 일이 되었다. 다만 쪼갬에서 규칙(D-027)으로 놓은 기준점은 좌표를 적지 않고 펼칠 때마다 규칙으로 다시 놓는 편이 낫다. 아래 질문 3 의 시험에서 보듯 적어 둔 좌표는 앞 기록을 고치면 낡는다.',
      { figure: 'F2' },
      '적는 액션이 없는 칸은 셋이다(그림 2). 첫째, 맞춤 허용 오차·기본 두께·단위는 어떤 액션도 적지 않는다. 장면 1 의 기록에서 첫 줄 설정을 빼고 펼치면 요소 목록의 tol 이 비고 벽 두께는 엔진 기본값에 기댄다 [C10]. 둘째, 실 level 은 원본·필수 칸인데 [C6] 시험 표기의 실 놓기에는 이 인자가 없어 "지금 보고 있는 레벨" 이라는 화면 상태에 기댄다. 셋째, 실 req 는 쪼갬·합침이 물려주는 규칙은 있지만 처음 잇는 동사가 없다. 여기에 더해 실 이름·use·stair_grade 덮어쓰기·pass_through 같은 값 칸은 #81 의 동사 여덟 가운데 맞는 것이 없다 [C5]. 그래서 새 동사 둘, 곧 기록 첫 줄의 **설정**과 값 칸 하나를 바꾸는 **정하기**를 제안하고, level 은 실 놓기의 인자로 둔다. 형식 기록은 이미 문장을 담는 칸이라 형식 걸기 액션으로 적힌다 [C7].',
    ] },
    { title: '다시 펼치기 시험: #78 의 다섯 장면', body: [
      '#78 의 장면 다섯을 액션 기록으로 적고 replay.mjs 로 펼쳐, #78 의 정규형 함수로 원래 요소 목록과 비교했다(표 2). 장면 3 은 벽 기록의 순서만 바꾼 두 기록을 서로 비교했다. 같은 기록을 두 번 펼치면 요소 목록은 글자까지 같았다 [C35].',
      { table: { caption: '표 2. 다시 펼치기 시험. "다른 칸" 은 정규형 비교에서 원래와 달랐던 칸이다(replay.mjs, results.json scenes) [C20, C22, C23]', head: ['장면', '기록 수', '정규형', '다른 칸', '비고'], rows: SCENE_ROWS } },
      '다섯 장면 모두 꼭짓점·벽·개구부·실 ID·이름·기준점·기둥이 같았다 [C20]. #78 에서 DCEL 저장본으로 다시 읽을 때 빠졌던 칸이 여기서는 빠지지 않는다. 장면 1 의 부모 S0 는 경계 긋기 VB1 의 결과 칸이 적고, 장면 2 의 기둥 넷은 기둥 놓기가 적는다(그림 7). 정규형이 필요한 까닭도 줄어든다. 장면 2 의 W5 를 가운데 꼭짓점까지 적은 것과 창을 반대 끝에서 잰 것은 기록의 인자 그대로 펼쳐지므로 글자까지 같았다.',
      { figure: 'F7' },
      '장면 3 은 기록 순서가 다른 두 기록이다. 원본이 기록이 되면 순서에는 뜻이 생긴다. 그래도 두 기록이 같은 평면을 낸다면 이름도 같아야 한다. 두 기록은 정규형으로 같았지만 #38 build 가 붙인 교점 이름은 갈렸고, D-102 규칙(두 요소 ID 를 이름 순으로)으로 다시 붙이면 같았다 [C21, C22]. 순서에 기대는 이름은 결과 칸에 적지 말고 규칙으로 만들어야 한다는 뜻이다.',
      '장면 4 에서는 다른 칸이 하나 나왔고, 원인은 기록 쪽이 아니었다. 칸막이 Wp 의 쪼갬 결과가 S1a·S1b 의 부모 S1 을 적는데, #40 calc.mjs 가 만든 요소 목록에는 부모가 없었다. plan.json 에는 부모가 있었으니 요소 목록을 만드는 단계가 빠뜨린 것이다. 입력 mid 시험도 했다. 경로 없는 곡선 벽을 mid 와 함께 그리고 한 끝을 옮기는 기록을 펼치면 반지름이 원래 값과 같았다. #78 에서 DCEL 이 다시 읽은 mid 로는 0.707 m 가 갈렸다 [C23].',
      { figure: 'F8' },
      '장면 5 의 판은 기둥 놓기 넷과 판 놓기 하나로 적힌다. 관통 구멍은 펼칠 때 계산되는 파생이라 기록에 없다. 그래서 축을 옮기는 기록을 붙이면 기둥과 구멍이 함께 움직인다(그림 8 c). #78 에서 기하만 다시 읽었을 때 구멍이 뚫기(cuts)로 굳어 기둥과 0.18 ㎡ 어긋났던 것과 대조된다 [C23].',
    ] },
    { title: '직접 편집: 끝에 붙이나, 앞 인자를 고치나', body: [
      '같은 편집을 두 꼴로 적을 수 있다. **끝에 붙이기**는 "W5 를 3.6 m 끈다" 를 기록 끝에 새 줄로 더한다. **앞 인자 고치기**는 W5 를 처음 그린 9번 줄의 자리를 고치고 뒤를 다시 펼친다. 시험 장면은 10 × 6 m 한 실을 축 2 위의 칸막이로 쪼개고 문을 내고 이름을 붙인 뒤, 13번에 "면적이 30 ㎡ 이상인 실마다 라벨 \'큰 실\' 을 붙인다" 를 건 13줄 기록이다(그림 3 a). 편집 넷을 두 꼴로 적고, 직후와 다음 편집(축 2 를 1.2 m 옮기기) 뒤를 비교했다(표 3).',
      { table: { caption: '표 3. 직접 편집 넷 × 두 방식. "축 뒤 W5" 는 다음 편집 뒤 칸막이의 x 좌표(끝에 붙이기 / 앞 고치기). 기록 번호는 편집 장면 기록(replay.mjs QLOG) [C11, C12, C13, C14]', head: ['편집', '끝에 붙이기', '앞 인자 고치기', '직후', '축 옮긴 뒤', '축 뒤 W5', '갈린 곳'], rows: EDIT_ROWS } },
      '문 옮기기와 이름 바꾸기는 두 꼴의 결과가 같았다 [C13]. 문은 숙주 벽에 붙어 있고 이름은 ID 에 붙어 있어, 그 사이의 기록이 이 값을 읽지 않기 때문이다. 다른 것은 기록의 길이와, 끝에 붙인 쪽만 "언제 무엇을 바꿨나" 가 남는다는 점이다.',
      { figure: 'F3' },
      '벽 끌기는 그 사이의 기록 때문에 갈렸다(그림 3). 끝에 붙이면 13번 "~마다" 기록은 끌기 전의 상태에서 이미 걸렸으므로 [큰 실] 이 거실에 남는다. 앞 인자를 고치면 13번은 새 자리의 상태에서 다시 평가되어 [큰 실] 이 침실로 옮는다 [C11]. 둘 다 규칙대로다. 조건구는 기록 속 그 자리에서 평가되기 때문이다 [C9]. 우리 말로 바꾸면 앞 인자 고치기는 "처음부터 이렇게 그렸다면" 을 묻고, 끝에 붙이기는 "그렇게 그린 뒤에 이렇게 고쳤다" 를 적는다. 사람이 벽을 끌 때 뜻하는 것은 뒤쪽이다. 사용자가 하지 않은 라벨 이동이 일어나지 않는다.',
      { figure: 'F4' },
      '확인 방법이 짚은 다음 편집, 곧 축 옮기기 뒤에 벽이 어디로 가는지는 방식이 아니라 끌기가 무엇을 적는지가 정했다(그림 4). 끌기가 자리 {축 2, d} 의 d 만 바꾸면 두 꼴 모두 벽이 축을 따라 3.6 m 로 간다. 끌어 놓은 자리를 좌표 2.4 m 로 굳혀 적으면 벽은 축을 따라가지 않는다 [C14]. D-076 은 풀린 원자의 자리를 좌표로 굳히지 않는다고 정했는데 [C8], 이 시험은 그 원칙을 끌기에도 그대로 써야 함을 보인다.',
      { figure: 'F5' },
      '지우기는 가장 크게 갈렸다(그림 5). 끝에 붙이면 두 실이 합쳐져 새 ID S3 가 되고(D-026 [C15]), 문 D1 은 숙주와 함께 지워졌다고 지우기 기록의 결과에 적힌다. 앞에서 W5 를 그린 기록을 빼면 S0 가 쪼개진 적이 없게 되어 그대로 남고, W5 를 가리키던 뚫기와 S1·S2 이름 정하기 세 기록이 보류된다 [C12, C16]. 앞 기록 빼기는 되돌리기(undo)와 비슷하지만, 그 뒤에 쌓인 기록을 끊어진 채 남긴다는 점이 다르다.',
      '그래서 직접 편집은 끝에 붙이고, 앞 인자 고치기는 사람이 기록 창에서 그 줄을 골라 고칠 때만 쓰기를 제안한다(결정 요청 가). 이벤트 소싱도 같은 쪽이다. 사건 저장소는 고치지 않고 되돌림은 보상 사건을 더해서만 하며 [C25], 지난 사건을 고쳐야 하면 그 뒤를 되돌리고 다시 펼친다 [C28]. 파라메트릭 CAD 의 직접 편집도 이력 끝에 새 기능으로 붙는 경우가 많다고 알고 있지만 이번에 제품 문서로 확인하지는 않았다 [C33].',
    ] },
    { title: '앞 기록을 고칠 때: 이름을 무엇으로 맞추나', body: [
      '앞 기록 고치기를 사람이 고를 수 있게 남겨 두면, 다시 펼칠 때 방 이름이 살아남는지가 문제다. 9번 W5 를 고쳐 다시 펼치면 쪼갬이 새 자리에서 다시 일어나고, 새 face 둘에 S1·S2 를 다시 붙여야 한다. 9번 기록의 결과 칸에는 처음 쪼갤 때 정한 S1(왼쪽, 기준점 3, 3)과 S2(오른쪽, 8, 3)가 있다.',
      { figure: 'F6' },
      '결과 칸의 쪽(쪼갠 변의 왼쪽·오른쪽)으로 맞추면 거실·침실이 제자리에 서고, 벽 밖으로 나간 기준점만 다시 놓인다. 기록된 기준점으로 맞추면 두 점이 모두 오른쪽 face 에 들어가 충돌하고 왼쪽 face 는 이름을 잃는다(그림 6) [C18]. ADR-0031 은 이미 "이름은 위상이 정하고 기준점은 이름을 되찾는 좌표" 라고 했다 [C17]. 이 시험은 그 말이 다시 펼침에서도 지켜져야 함을 보인다.',
      '이것은 파라메트릭 CAD 의 **이름 유지 문제**(persistent naming)와 같은 문제다. Marcheix 는 이것을 "처음 모델에서 고른 요소를 다시 계산한 모델에서 찾아 맞추는 일" 로 정의하고, 앞 매개변수를 바꾸면 뒤 기능이 가리키던 모서리가 사라지거나 둘로 쪼개지는 예를 든다 [C19]. 우리 말로 바꾸면 결과 칸은 기능 이력의 이름표이고, 쪽·부모·경계 요소 같은 위상 정보로 맞춰야 매개변수가 바뀌어도 살아남는다. 끝에 붙이기는 이 문제를 만나지 않는다. 국소 편집이 face 를 따라가며 ID 를 지키기 때문이다(D-026, D-028).',
    ] },
    { title: '캐시 무효화와 스냅숏', body: [
      '앞 기록 하나를 고치면 버릴 것은 그 기록 뒤의 캐시다. 그 앞은 고친 기록의 영향을 받지 않으므로 스냅숏으로 그대로 둔다. 이것을 **접두 규칙**이라 부르자. 더 줄이는 방법은 **이름 의존 추적**, 곧 고친 기록이 쓰는 이름(벽·꼭짓점·실 ID)을 읽는 뒤 기록만 다시 거는 것이다. 두 방법으로 네 경우를 세었다(표 4, 그림 9).',
      { table: { caption: '표 4. 앞 기록 하나를 고쳤을 때 다시 계산한 것과 그대로 둔 것. "접두" 는 그대로 둔 기록 / 다시 펼친 기록, "이름 의존" 은 다시 건 기록 수, "요소" 는 바뀐 요소 / 전체(꼭짓점·벽·개구부·실·기둥), "face" 는 바뀐 face / 전체 [C26, C27]', head: ['고친 예', '고친 번호', '접두', '이름 의존', '요소', 'face', '방 이름·문'], rows: CACHE_ROWS } },
      { figure: 'F9' },
      '편집 장면의 9번을 고치면 뒤 다섯 기록이 모두 의존했다. 13번 "~마다" 기록이 모든 실을 읽기 때문이다 [C26]. E2 처럼 조건구 기록이 없으면 이름 의존 추적은 축 하나 고침에서 19 를 5 로 줄였고, 창 하나 고침에서는 하나만 다시 걸고 face 는 하나도 다시 계산하지 않아도 됐다 [C27]. 그래서 접두 규칙을 계약으로 두고, 이름 의존 추적은 같은 결과를 내는 최적화로만 둔다. 둘이 다르면 접두 규칙이 맞다.',
      '방 이름과 문은 접두 규칙 안에서도 위 절의 이름 맞춤 규칙에 달렸다. 쪽으로 맞추면 네 경우 모두 이름과 문이 살아남았고, 기록된 기준점으로 맞추면 편집 장면에서 이름이 충돌했다(표 4 둘째 줄).',
      '스냅숏 규칙은 표 5 로 제안한다. 이벤트 소싱의 설명과 같은 원칙이다. 스냅숏은 일정한 간격으로 만들어 가장 최근 것에서 뒤 사건만 다시 적용하고, 스냅숏은 원본을 대신하지 않는 최적화이므로 언제든 버리고 다시 만들 수 있다 [C24]. 우리 쪽에서 더할 것은 둘이다. 엔진·정의의 판이 바뀌면 같은 기록이 다른 요소 목록을 낼 수 있으므로 스냅숏에 판을 적고 판이 바뀌면 모두 버린다. 그리고 기록 앞부분을 스냅숏 하나로 바꿔 기록을 줄이는 일은 원 기록을 고치는 일이므로 [C25], 자동으로 하지 않고 사람이 명시할 때만 원 기록을 보관한 채 한다.',
      { table: { caption: '표 5. 스냅숏 규칙 제안. N = 100 은 시험값이고 근거가 없다(추정) [C24, C25, C28]', head: ['항목', '규칙', '까닭·비고'], rows: SNAP_RULES } },
    ] },
    { title: '들여오기로 시작하는 기록', body: [
      '외부 IFC 처럼 요소 목록만 있을 때는 기록이 "들여오기" 한 줄로 시작한다. 그 줄의 인자는 출처와 요소 목록 전체다. E2 를 이렇게 받으면 그 한 줄만 펼친 요소 목록이 원래와 정규형으로 같았다 [C30]. 우리 말로 바꾸면 들여오기는 스냅숏과 같은 꼴의 액션이다. 기록 줄이기(표 5)도 앞부분을 들여오기 한 줄로 바꾸는 일로 적을 수 있다.',
      { figure: 'F10' },
      '들여오기 뒤의 편집은 여느 기록처럼 끝에 붙는다. 그러나 들여온 꼭짓점은 좌표로만 있어 질서 참조가 없다. 그래서 끌기는 좌표를 바꾸고, "축 2 옮기기" 는 대상이 없어 보류된다(그림 10 c) [C30]. 들여온 평면에서 축을 되찾는 일은 #85(요소 목록에서 기록 되찾기)의 몫이고, 되찾은 결과도 "읽어내기" 같은 별도 기록이어야 다시 펼칠 수 있다.',
      'IFC 쪽은 반대 방향의 단서를 준다. IFC2x3 의 IfcOwnerHistory 는 요소마다 소유 사용자·응용, 변경 행위, 마지막 수정 날짜·사용자·응용, 생성 날짜를 두어 생성과 마지막 변경 하나만 적는다 [C31]. IFC4 에서는 변경 행위 값이 추가·수정·삭제·변화 없음이고 이 칸 자체가 선택이 되었다고 알고 있지만 이번에 원문을 열지 못했다 [C32]. 우리 말로 바꾸면 IFC 는 기록이 아니라 상태의 형식이다. 그래서 들여오기는 기록을 되살리지 못하고, 내보내기에서 IfcOwnerHistory 는 요소마다 그것을 마지막으로 쓴 기록에서 계산하는 파생 행이 된다(표 1 끝에서 다섯째 줄).',
    ] },
  ],
  conclusion: [
    '첫째, 원본이 액션 기록이 되면 "실어 나르는 칸" 은 사라진다. 실 부모·기둥·기준점·입력 mid 는 기록이 늘 들고 있고, #78 의 다섯 장면은 기록에서 정규형으로 그대로 펼쳐졌다. 남은 빈칸은 적는 액션이 없는 셋(실 level, 실 req, 허용 오차·기본 두께)이다. 그래서 우리에게는 동사 둘(설정, 정하기)과 실 놓기의 level 인자, 그리고 #94 액션 객체에 "결과 칸" 이 필요하다.',
    '둘째, 직접 편집은 끝에 붙여야 한다. 문 옮기기·이름 바꾸기는 두 꼴이 같았지만, 벽 끌기는 사이의 "~마다" 기록을 다시 평가해 사용자가 하지 않은 변화를 만들었고, 지우기는 방 ID 와 보류 기록까지 바꿨다. 축을 옮길 때 벽이 따라가느냐는 방식이 아니라 끌기가 {ref, d} 를 지키느냐가 정한다. 그래서 끌기는 d 만 바꾸고, 앞 기록 고치기는 사람이 기록을 골라 할 때만 연다.',
    '셋째, 앞 기록을 고치면 그 앞은 스냅숏으로 두고 뒤를 다시 펼친다(접두 규칙). 이때 새 ID 는 결과 칸의 쪽(위상)으로 맞춰야 방 이름이 산다. 스냅숏은 기록 번호·지문·엔진 판을 단 캐시이고, 기록을 줄이는 압축은 사람이 명시할 때만 한다. 그래서 캐시는 언제 버려도 안전하고, 기록만 있으면 어떤 판이든 다시 만들 수 있다.',
    '남은 일: 결과 칸과 이름 맞춤을 쪼개기·합치기·덧붙이기·올리기·부분 풀기 전부에 적는 일, 부분·패턴이 든 긴 기록에서 앞 기록 고치기의 보류·알림이 어떻게 번지는지의 시험, 내보내기 때 IfcOwnerHistory 행을 기록에서 만드는 규칙과 IFC4 원문 확인이다.',
  ],
  method: '카드 #105 본문, 12-19 조립·12-20 계획 회의록, ADR-0031·0037·0038·0039·0040·0042, #78 보고서(data.json 표 1·2, roundtrip.mjs, results.json), #81 보고서(표 1·2), #38 models.json, #40 plan.json·calc.mjs 를 읽었다. replay.mjs 는 액션 기록을 펼쳐 #38 꼴의 요소 목록을 만드는 최소 계산이고, 앞 카드 스크립트(#78 normalize, #38 build, #40 dcel-arc build, #49 refPoint, #51 circle3)를 고치지 않고 가져다 쓴다. #78 다섯 장면은 기록으로 다시 적어 펼친 뒤 #78 의 정규형 함수로 비교했고, 직접 편집 넷은 13줄 편집 장면에서 두 꼴로 적어 직후와 축 옮기기 뒤를 비교했다. 캐시 무효화는 고치기 전후를 모두 펼쳐 요소·face 를 세고, 접두 규칙과 이름 의존 추적이 다시 거는 기록 수를 셌다. replay.test.mjs 가 결과를 npm test 에 넣는다. 외부 자료는 Microsoft 이벤트 소싱 설명, Fowler 의 Event Sourcing, Marcheix(2006) PDF, IFC2x3 IfcOwnerHistory(LBL 사본)를 웹에서 직접 열었다. IFC4.3 문서(buildingSMART)는 접속 승인 시간 초과로, FreeCAD 위키의 위상 이름 문제 쪽은 봇 차단으로 열지 못했다.',
  sources: SRC,
  claims: CLAIMS,
  figures: F,
  limitations: [
    '동사와 인자·결과 칸은 #94 전의 시험 표기다. 칸 이름과 동사 수는 #94 의 액션 객체 스키마로 바뀔 수 있다.',
    'replay.mjs 는 엔진이 아니다. 쪼갬은 결과 칸이 적힌 경우만 다루고, 덧붙이기·올리기·부분 풀기·판 덧붙이기는 펼치지 않았다. 판은 축 사각형 + 기둥 단면만 계산한다(#78 장면 5 와 같은 수준).',
    '앞 인자 고치기의 "좌표로 굳힘" 은 사람이 고를 수 있는 한 가지 꼴로 만든 대조군이다. 실제 화면에서 끌기가 어느 꼴을 낼지는 표면(UI)의 몫이다.',
    '이름 의존 추적은 인자 속 문자열과 ref 만 보는 단순판이다. 기하로만 닿는 의존(가까운 벽, 같은 face)은 보지 않으므로 계약이 아니라 최적화로만 제안했다.',
    'IFC4·IFC4.3 의 IfcOwnerHistory·IfcChangeActionEnum 은 접속 승인 시간 초과로 열지 못해 IFC2x3 원문과 기억으로 적었다(C32 추정). 상용 CAD 의 직접 편집 처리(C33)도 기억이다.',
    '스냅숏 간격 N = 100 은 근거 없는 시험값이다. 긴 기록(수천 줄)에서 펼치는 시간은 재지 않았다.',
  ],
  next: [
    '이름 맞춤 v0: 쪼개기·합치기·덧붙이기·올리기·부분 풀기의 결과 칸(새 ID, 쪽, 부모, 경계 요소 묶음)으로 앞 기록 고치기 뒤에 ID 를 맞추는 규칙을 장면별로 시험할 수 있나(파라메트릭 CAD 의 이름 유지 문헌 대조 포함).',
    '부분·패턴이 든 긴 기록(#55 현관 전이, #68 포치)에서 앞 기록 하나를 고치면 보류·알림이 몇 개, 어디까지 번지나. 기록 창에서 사람에게 무엇을 보여 줘야 하나.',
  ],
};
// 그림 번호를 본문에 놓인 순서로 다시 매긴다
const FMAP = { F3: 'F5', F4: 'F6', F5: 'F7', F6: 'F8', F7: 'F3', F8: 'F4' };
let js = JSON.stringify(data).replace(/\bF(\d+)\b/g, (m) => FMAP[m] ?? m).replace(/그림 (\d+)/g, (m, d) => `그림 ${(FMAP['F' + d] ?? 'F' + d).slice(1)}`);
const out = JSON.parse(js); out.figures.sort((a, b) => Number(a.id.slice(1)) - Number(b.id.slice(1)));
writeFileSync(join(DIR, 'data.json'), JSON.stringify(out, null, 1) + '\n');
console.log('data.json', CLAIMS.length, '주장', F.length, '도판', CLAIMS.reduce((m, x) => ((m[x.grade] = (m[x.grade] || 0) + 1), m), {}));
