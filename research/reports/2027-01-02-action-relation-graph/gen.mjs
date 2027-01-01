#!/usr/bin/env node
// #196 생성: actions.json + graph.mjs 의 셈 → 도판과 글 → data.json. 수는 모두 셈에서 온다(손으로 적지 않는다).
// 사용: node research/reports/2027-01-02-action-relation-graph/gen.mjs && node scripts/report/build.mjs research/reports/2027-01-02-action-relation-graph
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { all, A, BY, D, LAYERS, takePlaces } from './graph.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R = all();
const r2 = (v) => +(+v).toFixed(2);
const f2 = (v) => (+v).toFixed(2);
const rect = (x0, y0, x1, y1, role) => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [r2(x), r2(y)]), role });
const T = (x, y, text, anchor = 'middle', size = 's', role) => ({ kind: 'text', at: [r2(x), r2(y)], text, anchor, size, ...(role ? { role } : {}) });
const L = (pts, role) => ({ kind: 'polyline', points: pts.map(([x, y]) => [r2(x), r2(y)]), role });
const AR = (pts, role = 'note', text) => ({ kind: 'arrow', points: pts.map(([x, y]) => [r2(x), r2(y)]), role, ...(text ? { text } : {}) });
const N = (id) => BY[id].name;
const G = R.G, GB = R.GB, gp = R.gaps, M = R.m182, MB = R.m182B, S = R.sim;
const figs = [];

// ---------- F1 자리의 꼴 다섯 ----------
{
  const W = 14, H = 11;
  const box = () => rect(2, 0.5, 12, 9.5, 'mass');
  const ground = () => L([[0, 0.5], [14, 0.5]], 'beyond');
  const panels = [
    { title: '면: 옆면', shapes: [ground(), box(), rect(2, 3.5, 12, 6.5, 'zone'), { kind: 'dim', points: [[12.8, 3.5], [12.8, 6.5]], offset: 0.6, text: '층 범위' }, T(7, 10.4, '방위·층·폭')] },
    { title: '선: 처마 선·벽 밑선', shapes: [ground(), box(), L([[2, 9.5], [12, 9.5]], 'accent'), L([[2, 0.5], [12, 0.5]], 'accent'), T(7, 10.4, 'z·길이'), T(7, 1.6, '벽 밑선')] },
    { title: '점: 기둥 점', shapes: [rect(2, 1, 12, 9, 'ghost'), ...[3, 7, 11].flatMap((x) => [2, 5, 8].map((y) => ({ kind: 'circle', at: [x, y], r: 0.35, role: 'accent' }))), ...[3, 7, 11].map((x) => L([[x, 1], [x, 9]], 'grid')), ...[2, 5, 8].map((y) => L([[2, y], [12, y]], 'grid')), T(7, 10.2, '좌표·간격')] },
    { title: '빈 곳: 뜰', shapes: [{ kind: 'polygon', points: [[2, 1], [12, 1], [12, 9], [2, 9], [2, 1], [5, 3.5], [5, 6.5], [9, 6.5], [9, 3.5], [5, 3.5]], role: 'mass' }, rect(5, 3.5, 9, 6.5, 'zone'), T(7, 10.2, '넓이·깊이')] },
    { title: '몸: 층 켜', shapes: [ground(), box(), ...[3.5, 6.5].map((y) => L([[2, y], [12, y]], 'beyond')), rect(2, 6.5, 12, 9.5, 'zone'), T(7, 10.4, '층·높이')] },
  ].map((p) => ({ ...p, width: W, height: H }));
  figs.push({ id: 'F1', view: 'diagram', panels, caption: `자리의 꼴 다섯. 카드가 든 넷(면·선·점·빈 곳)에 "몸"을 더해야 40장이 다 적혔다: 기단과 탑·중정 파기·층 나누기는 면이 아니라 몸이나 한 켜를 받는다. 자리 ${gp.place.length}개의 꼴은 면 ${gp.shapeCount.면}, 선 ${gp.shapeCount.선}, 점 ${gp.shapeCount.점}, 빈 곳 ${gp.shapeCount['빈 곳']}, 몸 ${gp.shapeCount.몸}. 파랑은 그 자리, 위의 글은 자리가 달고 나오는 범위의 줄임이다(전체는 표 2). 모양은 예시다 [C6, C7].` });
}

// ---------- F2 층위 그래프 ----------
{
  const cx = 30, cy = 24, rad = 17, pos = {};
  LAYERS.forEach((l, i) => { const a = Math.PI / 2 - (i * 2 * Math.PI) / LAYERS.length; pos[l] = [cx + rad * Math.cos(a), cy + rad * Math.sin(a)]; });
  const sh = [];
  const mx = Math.max(...LAYERS.flatMap((a) => LAYERS.filter((b) => b !== a).map((b) => G.lay[a][b])));
  for (const a of LAYERS) for (const b of LAYERS) {
    if (a === b || !G.lay[a][b]) continue;
    const [x0, y0] = pos[a], [x1, y1] = pos[b], dx = x1 - x0, dy = y1 - y0, len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len, off = 0.9;
    const p0 = [x0 + ux * 4 - uy * off, y0 + uy * 4 + ux * off], p1 = [x1 - ux * 4 - uy * off, y1 - uy * 4 + ux * off];
    const v = G.lay[a][b];
    sh.push(AR([p0, p1], v >= mx / 4 ? 'accent' : 'note'));
    sh.push(T(p0[0] + (p1[0] - p0[0]) * 0.3 - uy * 1.6, p0[1] + (p1[1] - p0[1]) * 0.3 + ux * 1.6, String(v)));
  }
  for (const l of LAYERS) { const [x, y] = pos[l]; sh.push({ kind: 'circle', at: [x, y], r: 3.4, role: l === '매스' ? 'zone' : 'mass' }); sh.push(T(x, y + 0.6, l, 'middle', 'l')); sh.push(T(x, y - 1.6, `안 ${G.lay[l][l]}`)); }
  figs.push({ id: 'F2', view: 'diagram', width: 60, height: 48, shapes: sh, caption: `층위 사이의 이어받음(앞 층위의 액션이 내놓은 자리를 뒤 층위의 액션이 받는 수). 동그라미 안의 "안"은 같은 층위 안의 수. 굵은 파랑은 ${Math.ceil(mx / 4)} 이상. 매스가 입면(${G.lay['매스']['입면']})·단면(${G.lay['매스']['단면']})·대지(${G.lay['매스']['대지']})·구조(${G.lay['매스']['구조']})로 자리를 내놓고, 단면이 매스(${G.lay['단면']['매스']})로 되돌려 준다(층 켜). 평면으로 들어가는 것은 단면(${G.lay['단면']['평면']})과 구조(${G.lay['구조']['평면']})뿐이다. 모두 손으로 그은 선이 아니라 actions.json 의 받는 자리·내놓는 자리에서 셈한 것이다 [C9, C10].` });
}

// ---------- F3 관계 행렬 ----------
{
  const order = LAYERS.flatMap((l) => A.filter((a) => a.layer === l));
  const n = order.length, cs = 1.25, lab = 9.5, top = n * cs, sh = [];
  const idx = Object.fromEntries(order.map((a, i) => [a.id, i]));
  const inh = new Set(G.edges.map((e) => `${e.from}>${e.to}`));
  const comp = new Map(G.pairs.filter((p) => p.comp.length).map((p) => [[p.a, p.b].sort().join('|'), 1]));
  order.forEach((a, i) => {
    sh.push(T(lab - 0.4, top - i * cs - cs / 2, a.name, 'end'));
    order.forEach((b, j) => {
      if (i === j) return;
      const x = lab + j * cs, y = top - (i + 1) * cs, k = [a.id, b.id].sort().join('|');
      const I = inh.has(`${a.id}>${b.id}`), C = comp.has(k);
      if (I && C) sh.push(rect(x + 0.1, y + 0.1, x + cs - 0.1, y + cs - 0.1, 'accent'));
      else if (I) sh.push(rect(x + 0.1, y + 0.1, x + cs - 0.1, y + cs - 0.1, 'zone'));
      else if (C) sh.push(rect(x + 0.35, y + 0.35, x + cs - 0.35, y + cs - 0.35, 'mass'));
    });
  });
  let k = 0;
  for (const l of LAYERS) { const c = A.filter((a) => a.layer === l).length; if (k) { sh.push(L([[lab, top - k * cs], [lab + n * cs, top - k * cs]], 'grid')); sh.push(L([[lab + k * cs, 0], [lab + k * cs, top]], 'grid')); } sh.push(T(lab + (k + c / 2) * cs, top + 1.2, l)); k += c; }
  sh.push(rect(lab, 0, lab + n * cs, top, 'grid'));
  figs.push({ id: 'F3', view: 'diagram', width: r2(lab + n * cs + 0.5), height: r2(top + 2.4), shapes: sh, wide: true, caption: `액션 ${A.length}장의 관계 행렬(줄 → 칸). 파란 칸 = 줄의 액션이 내놓은 자리를 칸의 액션이 받는다(이어받음, ${G.edges.length}개의 방향 있는 선). 작은 회색 칸 = 둘이 같은 자리 꼴을 바꾼다(다툼). 진한 파랑 = 둘 다. 짝 ${G.pairs.length}개로 세면 이어받음 ${G.count.이어받음}, 다툼 ${G.count.다툼}, 둘 다 ${G.count['둘 다']}, 상관없음 ${G.count.상관없음}. 줄과 칸은 층위 순서로 놓았다. 매스 줄에서 입면 칸으로 파랑이 몰리고(옆면), 평면·단면·입면이 바닥판을 두고 다툰다 [C9, C11].` });
}

// ---------- F4 매스 놓기에서 기물까지 ----------
{
  const targets = A.filter((a) => a.layer === '기물');
  const routes = targets.map((t) => R.paths.to[t.id]);
  const bw = 11, gap = 4, rh = 5, sh = [];
  const H = routes.length * rh + 3;
  routes.forEach((r, i) => {
    const y = H - 3 - i * rh;
    r.forEach((id, j) => {
      const x = j * (bw + gap);
      sh.push(rect(x, y - 1.6, x + bw, y + 1.6, BY[id].layer === '기물' ? 'zone' : 'mass'));
      sh.push(T(x + bw / 2, y, N(id)));
      if (j < r.length - 1) {
        const via = G.edges.find((e) => e.from === id && e.to === r[j + 1]).via[0];
        sh.push(AR([[x + bw, y], [x + bw + gap, y]], 'accent'));
        sh.push(T(x + bw + gap / 2, y + 2.3, via.replace('*', ''), 'middle', 's'));
      }
    });
  });
  const W = Math.max(...routes.map((r) => r.length)) * (bw + gap) - gap;
  figs.push({ id: 'F4', view: 'diagram', width: r2(W + 0.5), height: r2(H + 1), shapes: sh, caption: `확인 방법 1: "매스 놓기"에서 기물 다섯까지 가장 짧은 길(너비 우선 탐색). 화살표 위의 글은 넘겨준 자리다. 마당의 기물은 매스가 내놓은 벽 밑선(또는 남은 땅)에서 한두 걸음, 실 안의 가구는 층 나누기 → 실 놓기를 거쳐 세 걸음이다. 매스 놓기에서 닿지 않는 액션은 ${R.paths.unreached.map(N).join(', ')}뿐이다(축에서 시작하는 다른 뿌리) [C12].` });
}

// ---------- F5 #182 맞대기 ----------
{
  const rows = [
    ['적을 수 없음', M.cnt['적을 수 없음'], 'ghost'], ['같은 카드', M.cnt['같은 카드'] ?? 0, 'ghost'],
    ['A 맞음', M.cnt.맞음, 'zone'], ['A 거꾸로', M.cnt.거꾸로 ?? 0, 'mass'], ['A 놓침', M.cnt.놓침 ?? 0, 'accent'], ['A 헛이음', M.cnt.헛이음 ?? 0, 'accent'],
    ['B 맞음', MB.cnt.맞음, 'zone'], ['B 거꾸로', MB.cnt.거꾸로 ?? 0, 'mass'], ['B 놓침', MB.cnt.놓침 ?? 0, 'accent'], ['B 헛이음', MB.cnt.헛이음 ?? 0, 'accent'],
  ];
  const lab = 12, k = 0.55, sh = [], rhh = 3.2, H = rows.length * rhh + 4;
  rows.forEach(([name, v, role], i) => { const y = H - 3 - i * rhh - (i >= 2 ? 1 : 0) - (i >= 6 ? 1 : 0); sh.push(T(lab - 0.8, y, name, 'end')); if (v) sh.push(rect(lab, y - 1.1, lab + v * k, y + 1.1, role)); sh.push(T(lab + v * k + 0.8, y, String(v), 'start')); });
  figs.push({ id: 'F5', view: 'diagram', width: r2(lab + 50 * k + 5), height: r2(H), shapes: sh, caption: `#182 의 고리 ${M.total}개와 맞대기. 고리의 두 조작을 이 카드의 액션으로 옮길 수 있는 것이 ${M.comparable}개다(적을 수 없음 ${M.cnt['적을 수 없음']}: 나선 감기·기울이기·돌려 쌓기 등 카드가 없는 조작). A = 적은 그대로. B = "바꿈으로 받은 자리는 바뀐 채 다시 내놓는다"를 더한 것(몸을 바꾸면 옆면·지붕 면도 다시 나온다). 맞음은 이어받음·대비 고리에 선이 같은 방향으로 있거나 따로 고리에 선이 없는 것, 거꾸로는 선이 반대 방향, 놓침은 선이 없는 것, 헛이음은 따로 고리에 선이 있는 것 [C13~C15].` });
}

// ---------- F6 닮은 정도: 구조 거리 × 글 거리 ----------
{
  const W = 44, H = 34, ox = 6, oy = 5, sx = (W - ox - 2), sy = (H - oy - 3), sh = [];
  const px = (s) => ox + s * sx, py = (t) => oy + (t - 0.5) / 0.5 * sy;
  sh.push(L([[ox, oy], [ox + sx, oy]], 'beyond')); sh.push(L([[ox, oy], [ox, oy + sy]], 'beyond'));
  [0, 0.25, 0.5, 0.75, 1].forEach((v) => sh.push(T(px(v), oy - 1.5, String(v))));
  [0.5, 0.75, 1].forEach((v) => sh.push(T(ox - 0.8, py(v), String(v), 'end')));
  sh.push(T(ox + sx / 2, oy - 3.6, '구조 칸 거리(변형 여섯 칸 0.6 + 받는·내놓는 자리 0.4) →'));
  sh.push(T(ox - 0.5, oy + sy + 1.8, '↑ 글 거리(글자 2-gram)', 'start'));
  const hl = new Set(S.probes.map((p) => `${p.a}|${p.b}`));
  for (const p of S.P) { if (hl.has(`${p.a}|${p.b}`)) continue; sh.push({ kind: 'circle', at: [r2(px(p.s)), r2(py(Math.max(0.5, p.t)))], r: 0.16, role: 'ghost' }); }
  const lbl = { 'E2|E3': [0.9, 0, 'start'], 'E1|E3': [0, 1.2], 'E1|E2': [0.9, 0, 'start'], 'M7|M11': [0, -1.2], 'M8|M9': [-0.9, 0, 'end'], 'M7|E4': [0, 1.2], 'M6|E3': [0, 1.2], 'F3|S4': [0, -1.2] };
  for (const p of S.probes) { const x = px(p.s), y = py(Math.max(0.5, p.t)); sh.push({ kind: 'circle', at: [r2(x), r2(y)], r: 0.45, role: 'accent' }); const d = lbl[`${p.a}|${p.b}`] || [0, 1.2, 'middle']; sh.push(T(x + d[0], y + d[1], `${N(p.a)}·${N(p.b)}`, d[2] || 'middle')); }
  figs.push({ id: 'F6', view: 'diagram', width: W, height: H, shapes: sh, caption: `액션 짝 ${S.n}개의 두 거리. 가로는 구조 칸 거리(변형 여섯 칸이 다른 몫 × 0.6 + 받는 자리·내놓는 자리의 자카드 거리 × 0.2 씩), 세로는 이름과 액션 문장의 글자 2-gram 코사인 거리(0.5 아래는 0.5 에 붙임). 두 거리의 순위 상관은 ${f2(S.rho)}로 약하다. 파랑은 견주려고 고른 짝. 창 뚫기·창 내밀기는 구조로는 가깝고(변형 두 칸만 다름) 글로는 멀다. 내밀기·물러나기는 글로 가장 가까운 축에 들지만 구조로는 중간이다 [C16~C19].` });
}

// ---------- F7 가까운 짝 열 ----------
{
  const rows = S.topS, lab = 22, k = 20, sh = [], rh = 3, H = rows.length * rh + 5;
  sh.push(T(0, H - 1.2, '막대: 구조 거리 · 오른쪽: 글 거리 순위', 'start'));
  rows.forEach((p, i) => { const y = H - 4.2 - i * rh; sh.push(T(lab - 0.8, y, `${N(p.a)} · ${N(p.b)}`, 'end')); sh.push(rect(lab, y - 0.9, lab + p.s * k, y + 0.9, BY[p.a].layer === BY[p.b].layer ? 'zone' : 'accent')); sh.push(T(lab + p.s * k + 0.8, y, `${f2(p.s)} · 글 ${Math.round(p.rt)}위`, 'start')); });
  figs.push({ id: 'F7', view: 'diagram', width: lab + k * 0.4 + 16, height: r2(H), shapes: sh, caption: `확인 방법 2: 구조 칸으로 잰 가장 가까운 짝 열. 테두리만 파란 막대는 층위를 건넌 짝(나무 심기·파고라 놓기). 오른쪽 수는 구조 거리와, 같은 짝의 글 거리 순위(780짝 가운데)다. 열 가운데 글로도 가까운 짝(글 순위 ${S.n}짝 중 50위 안)은 ${S.topS.filter((p) => p.rt <= 50).length}개뿐이다. 나무 심기·파고라 놓기는 #146 이 손으로 적은 "넘겨준다"와 같은 짝이다. 거리가 같은 짝은 글 거리로 순서를 정했다 [C16, C20].` });
}

// ---------- 표 ----------
const placeCell = (a) => a.takes.map(([p, u]) => `${Array.isArray(p) ? p.join(' 또는 ') : p}${u === '바꿈' ? '(바꿈)' : ''}`).join(', ');
const chg = (a) => `${a.change.verb} · ${a.change.target} · ${a.change.axis} · ${a.change.dir} · ${a.change.scale} · ${a.change.repeat}`;
const cardTable = { caption: `표 1. 액션 카드 ${A.length}장의 자리 표(actions.json 에서 생성). 받는 자리의 "(바꿈)"은 그 자리를 고치거나 써 버리는 것, 표시가 없으면 기대기만 한다. 변형은 동사 · 대상 · 축 · 방향(안 = 덜어 냄·물림, 밖 = 늘림·내밈) · 크기 · 되풀이. 말은 만든 사람이나 자료의 말이고 없으면 "모름". * 는 새 자리 이름. 값 매김은 모두 우리 해석이다 [C6, C8].`,
  head: ['층위', '액션', '받는 자리', '변형', '내놓는 자리', '말'], rows: LAYERS.flatMap((l) => A.filter((a) => a.layer === l).map((a) => [l, `${a.name} (${a.src})`, placeCell(a), chg(a), a.gives.join(', '), a.words])) };
const placeTable = { caption: `표 2. 붙을 자리 이름 목록 v0. 꼴, 어디서 오나(액션이 아니면 땅·법·이웃·요구·사전 밖), 달고 나오는 범위, 내놓는 액션과 받는 액션. * 는 이 카드가 새로 쓴 이름이다 [C6, C7].`,
  head: ['자리', '꼴', '범위', '내놓는 것', '받는 것'], rows: gp.place.map((p) => [p.note ? `${p.name}: ${p.note}` : p.name, p.shape, p.range, p.givers.length ? p.givers.map(N).join(', ') : `(${p.origin})`, p.takers.length ? p.takers.map(N).join(', ') : '없음']) };
const gapTable = { caption: '표 3. 빈 자리. 위: 내놓는 액션은 있는데 받는 액션이 없는 자리. 아래: 받을 자리를 어느 액션도(입력도) 내놓지 않는 액션 [C12].',
  head: ['무엇', '이름', '읽기'], rows: [
    ...gp.unreceived.map((p) => ['아무도 받지 않는 자리', `${p.name} (${p.givers.map(N).join(', ')})`, p.person ? '사람이 쓰는 자리. 액션이 받지 않는 것이 맞다' : ['뜰', '선큰*', '몸 아래*', '턱 면*', '덩어리 사이 틈*', '발코니 면*'].includes(p.name) ? '마당·기물 액션이 받아야 할 바깥 자리. 머무는 면 놓기가 남은 땅만 받아서 빠졌다' : ['두 층 빈 곳*', '반 층 턱*', '복도'].includes(p.name) ? '안의 자리. 실·가구 액션이 받아야 하나 카드가 없다' : '다음 층위(지붕 마감·구조 검사·입면 재료)가 받을 자리'] ),
    ...gp.homeless.map((a) => ['받을 자리가 없는 액션', a.name, `받는 "${takePlaces(a).filter((q) => D.places[q].origin === '사전 밖').join(', ')}"를 내놓는 칸 가르기가 #183 에서 사전 밖에 있다`]),
  ] };
const missTable = { caption: `표 4. #182 고리 가운데 A 에서 놓친 것의 짝(앞 → 뒤)과 수. B 에서 ${(M.cnt.놓침 ?? 0) - (MB.cnt.놓침 ?? 0)}개가 맞음으로 바뀐다 [C14, C15].`,
  head: ['앞 → 뒤', '고리 수'], rows: Object.entries(M.missPairs).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, String(v)]) };
const simTable = { caption: '표 5. 견주려고 고른 짝의 두 거리와 순위(짝 780개 가운데, 1위가 가장 가깝다) [C16~C19].',
  head: ['짝', '구조 거리 (순위)', '변형 칸만', '글 거리 (순위)'], rows: S.probes.map((p) => [`${N(p.a)} · ${N(p.b)}`, `${f2(p.s)} (${Math.round(p.rs)})`, f2(p.c), `${f2(p.t)} (${Math.round(p.rt)})`]) };
const topTTable = { caption: '표 6. 글로 잰 가장 가까운 짝 다섯과 그 짝의 구조 거리 순위 [C18].',
  head: ['짝', '글 거리', '구조 거리 (순위)'], rows: S.topT.slice(0, 5).map((p) => [`${N(p.a)} · ${N(p.b)}`, f2(p.t), `${f2(p.s)} (${Math.round(p.rs)})`]) };

// ---------- 주장 ----------
const claims = [];
const c = (claim, source, locator, quote, grade, verifier = '') => claims.push({ id: `C${claims.length + 1}`, claim, source, locator, quote, grade, verifier });
c('ADR-0081 D-278 은 액션을 받는 자리, 변형, 내놓는 자리 세 칸으로 적고, 관계는 내놓은 자리를 누가 받는지에서 계산하며 순서는 고정된 연쇄로 적지 않는다고 적었다.', 'S1', '결정 1 (D-278)', '', '원문확인', '이 카드');
c('ADR-0081 은 자리의 이름 목록과 범위의 꼴, 액션의 닮은 정도를 재는 법을 정하지 않은 것으로 남기고 #196 에서 시험한다고 적었다.', 'S1', '정하지 않은 것 1·2', '', '원문확인', '이 카드');
c('ADR-0066 D-202 는 관계를 짝마다 적지 않고 필요한 것 / 정하는 것에서 계산하고, 손 판정이 계산을 덮어쓴다고 적었다.', 'S2', '결정 3 (D-202)', '', '원문확인', '이 카드');
c('1/1 저녁 회의에서 책임자는 액션이 붙는 자리와 새로 만드는 자리를 내놓고 변형도 기술이 되어, 액션의 관계와 성질을 구조화할 수 있다고 말했다.', 'S3', '논의 7절', '이것만으로도 우리는, 액션과 액션의 관계, 액션 각각의 성질을 구조화할 수 있겠지.', '원문확인', '이 카드');
c('같은 회의에서 진행은 글의 유사도로 재면 "창 파기"와 "창 내밀기"처럼 변형이 반대인 것이 가깝게 나올 수 있다고 했고, 회의록은 이를 추정으로 적었다.', 'S3', '논의 7절 진행 발언', '', '원문확인', '이 카드');
c(`이 카드는 대지·매스·구조·평면·단면·입면·기물 ${LAYERS.length}층위의 액션 ${A.length}장(층위마다 ${Math.min(...LAYERS.map((l) => A.filter((a) => a.layer === l).length))}장 이상)을 받는 자리·변형·내놓는 자리 세 칸으로 모두 적었다. 이름은 #171·#183·#186·#146·#82·요소 정의서에 이미 있는 것을 썼다.`, 'S12', 'actions.json actions', '', '추정');
c(`자리 ${gp.place.length}개를 적는 데 꼴 다섯이 들었다: 면 ${gp.shapeCount.면}, 선 ${gp.shapeCount.선}, 점 ${gp.shapeCount.점}, 빈 곳 ${gp.shapeCount['빈 곳']}, 몸 ${gp.shapeCount.몸}. 몸(몸, 층 켜)은 카드가 든 네 꼴에 없던 것이다.`, 'S12', 'actions.json places, graph.mjs gaps().shapeCount', '', '원문확인', 'node graph.mjs');
c('변형 칸은 동사·대상·축·방향·크기·되풀이 여섯 값으로 40장 모두에 값이 들어갔다. #183 의 여섯 칸(대상·자리·깊이·되풀이·변화·맞춤) 가운데 대상·되풀이는 같고, 깊이는 방향의 부호로만 남겼다.', 'S12', 'actions.json change', '', '추정');
c(`받는 자리와 내놓는 자리를 맞대 계산하면 방향 있는 이어받음 선 ${G.edges.length}개가 나오고, 짝 ${G.pairs.length}개는 이어받음 ${G.count.이어받음}, 다툼 ${G.count.다툼}, 둘 다 ${G.count['둘 다']}, 상관없음 ${G.count.상관없음}이다.`, 'S12', 'graph.mjs graph()', '', '원문확인', 'node graph.mjs');
c(`층위 사이 이어받음은 매스 → 입면 ${G.lay['매스']['입면']}, 매스 → 단면 ${G.lay['매스']['단면']}, 매스 → 대지 ${G.lay['매스']['대지']}이 가장 많고, 평면으로 들어오는 선은 단면 ${G.lay['단면']['평면']}, 구조 ${G.lay['구조']['평면']}뿐이다.`, 'S12', 'graph.mjs graph().lay', '', '원문확인', 'node graph.mjs');
const hubs = gp.place.map((p) => [p.name, p.givers.length, p.takers.length]).sort((a, b) => b[1] * b[2] - a[1] * a[2]);
c(`다툼은 바닥판(${G.pairs.filter((p) => p.comp.includes('바닥판')).length}짝), 남은 땅(${G.pairs.filter((p) => p.comp.includes('남은 땅*')).length}짝), 몸·옆면에 몰린다. 내놓는 액션 × 받는 액션이 가장 많은 자리는 ${hubs.slice(0, 3).map(([n, g, t]) => `${n}(${g} × ${t})`).join(', ')}이다.`, 'S12', 'graph.mjs graph().pairs, gaps().place', '', '원문확인', 'node graph.mjs');
c(`매스 놓기에서 너비 우선으로 ${R.paths.reach.length}장에 닿고, 기물 다섯 모두에 길이 있다. 닿지 않는 것은 ${R.paths.unreached.map(N).join(', ')}이다. 아무도 받지 않는 자리는 ${gp.unreceived.length}개, 받을 자리가 없는 액션은 ${gp.homeless.map((a) => a.name).join(', ')} 하나다.`, 'S12', 'graph.mjs paths(), gaps()', '', '원문확인', 'node graph.mjs');
c(`#182 의 고리 ${M.total}개 가운데 두 조작을 모두 이 카드의 액션으로 옮길 수 있는 것은 ${M.comparable}개이고, 그 가운데 계산이 맞힌 것은 ${M.cnt.맞음}, 거꾸로 ${M.cnt.거꾸로 ?? 0}, 놓침 ${M.cnt.놓침 ?? 0}, 헛이음 ${M.cnt.헛이음 ?? 0}이다.`, 'S12', 'graph.mjs match182()', '', '원문확인', 'node graph.mjs');
c(`놓친 고리는 물러나기·중정 파기·파내기·들어올리기처럼 몸을 바꾸는 액션 다음에 몰린다. "바꿈으로 받은 자리는 바뀐 채 다시 내놓는다"를 더하면(B) 맞음이 ${MB.cnt.맞음}, 놓침이 ${MB.cnt.놓침 ?? 0}이 되고, 다툼 짝 ${G.count.다툼}개는 모두 "둘 다"로 바뀐다.`, 'S12', 'graph.mjs match182(graph({pass:true}))', '', '원문확인', 'node graph.mjs');
c('#182 의 고리 120개는 한 사람이 적은 추정이고, 차례와 받은 것(자리·선)을 한 줄씩 적었다.', 'S4', 'links.mjs 머리 주석 1~11줄', '', '원문확인', '이 카드');
c(`구조 칸 거리와 글 거리의 순위 상관은 ${f2(S.rho)}이다(짝 ${S.n}개).`, 'S12', 'graph.mjs similarity()', '', '원문확인', 'node graph.mjs');
const pr = (a, b) => S.probes.find((p) => p.a === a && p.b === b);
c(`창 뚫기·창 내밀기는 구조 거리 ${f2(pr('E1', 'E3').s)}(${Math.round(pr('E1', 'E3').rs)}위)로 가깝고 글 거리로는 ${Math.round(pr('E1', 'E3').rt)}위다. 창 물리기·창 내밀기는 구조 ${Math.round(pr('E2', 'E3').rs)}위, 글 ${Math.round(pr('E2', 'E3').rt)}위다.`, 'S12', 'graph.mjs similarity().probes', '', '원문확인', 'node graph.mjs');
c(`글로 가장 가까운 짝은 ${S.topT.slice(0, 3).map((p) => `${N(p.a)}·${N(p.b)}`).join(', ')}로, 이름 끝의 같은 동사("세우기", "놓기", "내밀기")가 거리를 정했다.`, 'S12', 'graph.mjs similarity().topT', '', '원문확인', 'node graph.mjs');
c('구조 거리는 변형 칸의 방향을 다른 칸과 같은 무게로 세므로, 방향만 반대인 짝(안 ↔ 밖)이 가깝게 나온다. 이것은 우리 거리 정의에서 나오는 성질이다.', 'S12', 'graph.mjs changeDist', '', '추정');
c('#146 은 기물과 나무 사이에 "넘겨준다"(나무가 어릴 때 파고라가 그늘을 맡는다)를 손으로 적었다.', 'S8', '표 2 "기물 · 나무" 줄', '', '원문확인', '이 카드');
c('#183 은 겉의 조작 열둘 가운데 창 뚫기·창 물리기·창 내밀기를 각각 뚫기·파내기·덧붙이기 동사에 대상 "창"을 붙인 것으로 적었다.', 'S6', '표 3', '', '원문확인', '이 카드');
c('#183 은 칸 가르기·비례로 나누기 같은 "자리" 칸 이름 11개를 겉의 조작 사전 밖(질서 액션)으로 두었다.', 'S6', '표 2 "자리" 줄', '', '원문확인', '이 카드');
c('#120 은 액션 24개의 짝 276개를 칸의 교집합으로 열어 준다·겨룬다·흔든다·상관없다로 계산했고, 새 대상을 만드는 액션 뒤에 칸이 다시 비는 것을 흔든다로 셈했다.', 'S9', '초록, rel.mjs 1~13줄', '', '원문확인', '이 카드');
c('#136 은 형식 61개의 정하는 것 / 필요한 것으로 손 판정 시험 짝 128 가운데 124를 맞혔다.', 'S10', '요약 2줄', '', '원문확인', '이 카드');
c('graphify(Graphify-Labs/graphify)의 README 는 이 실행에서 열지 못했다(가져오기 권한 요청이 시간 안에 답을 받지 못함).', 'S11', '저장소 첫 화면', '', '원문확인', '이 카드');
c('graphify 류 도구는 글과 코드에서 LLM·구문 분석으로 마디와 변을 뽑고, 변마다 뽑은 것 / 추론한 것을 표시하며, 무리 찾기로 묶고 연결이 많은 마디를 따로 보인다고 기억한다. 이 저장소가 그것인지는 확인하지 않았다.', 'S11', '확인 못함', '', '추정');
c('#171 사전은 늘이기·덧붙이기·중정 파기 등 매스 조작마다 "X 가 있을 때, Y 한다" 꼴의 액션 문장을 둔다.', 'S5', 'ops.mjs OPS', '', '원문확인', '이 카드');
c('#186 은 단면 조작 여덟(쌓기, 이중 층고, 스킵 플로어, 라움플란, 필로티, 반지하·선큰, 계단식 바닥, 지붕 들기)을 #101 이름과 대조했다.', 'S7', '표 "조작 여덟과 #101"', '', '원문확인', '이 카드');
c('#82 는 필지 요소의 영역(구조·입면·주차·조경·보차 동선·가구)마다 액션 문장과 최소 칸을 적었다.', 'S13', '표 3, 표 4', '', '원문확인', '이 카드');

// ---------- 글 ----------
const Q = [
  '대지·매스·구조·평면·단면·입면·기물의 액션을 같은 세 칸(받는 자리, 변형, 내놓는 자리)으로 적을 수 있나. 자리마다 붙는 범위는 어떤 꼴인가.',
  '내놓는 자리와 받는 자리를 맞대면 관계 그래프가 저절로 나오나. 어디서 끊기나.',
  '변형을 적은 칸으로 액션끼리 닮은 정도를 잴 수 있나.',
];
const sections = [
  { title: '1. 일곱 층위의 액션 40장을 같은 세 칸으로', body: [
    `1/1 회의에서 책임자는 액션이 붙는 자리를 받고 새 자리를 내놓으며, 그 사이의 변형까지 적으면 액션끼리의 관계와 각각의 성질을 구조화할 수 있다고 말했다 [C4]. ADR-0081 은 이것을 세 칸(받는 자리, 변형, 내놓는 자리)으로 정했지만 자리의 이름과 범위의 꼴은 비워 두었다 [C1, C2]. 이 절은 그 칸에 실제로 40장을 넣어 본다.`,
    `**액션 카드**, 곧 한 액션의 받는 자리·변형·내놓는 자리·말을 한 줄로 적은 것은 일곱 층위 모두에서 적혔다. 층위마다 네 장 이상, 이름은 이미 있는 사전의 것을 썼다(표 1) [C6, C27~C29]. 카드는 폴더의 actions.json 한 파일이고, 아래의 모든 수는 graph.mjs 가 이 파일에서 셈한다.`,
    { table: cardTable },
    `받는 자리에는 한 가지 구분이 더 필요했다. **바꿈**, 곧 받은 자리를 고치거나 써 버리는 것(중정 파기가 몸을 판다)과 **기댐**, 곧 자리에 붙기만 하는 것(겹 세우기가 옆면 앞에 선다)이다. 이 구분이 없으면 "같은 자리를 다툼"을 셀 수 없다. 우리 말로 바꾸면, 바꿈은 #120 의 "정하는 칸"이고 기댐은 "필요한 칸"이다 [C23].`,
    `자리의 꼴은 카드가 든 넷(면, 선, 점, 빈 곳)에 **몸**을 더해 다섯이 들었다[F1]. 기단과 탑은 낮은 몸 위에, 중정 파기는 몸 안에, 내밀기와 물러나기는 층 켜 하나에 붙는다. 면이나 빈 곳으로 적으면 무엇을 바꾸는지가 사라진다 [C7].`,
    { figure: 'F1' },
    `자리는 범위를 달고 나온다. 면은 방위·층 범위·폭, 선은 높이·길이, 점은 좌표·간격, 빈 곳은 넓이·깊이·열린 쪽, 몸은 높이 구간이다(표 2). 범위는 받는 액션이 고를 수 있는 값의 구간이다. 예를 들어 옆면의 "층 범위 [k0, k1]"가 있어야 바닥판 내밀기가 2층 위에만 붙는다는 조건을 적을 수 있다. 이 범위들은 우리 제안이고 출처가 있는 값이 아니다 [C7].`,
    { table: placeTable },
    `변형 칸은 동사·대상·축·방향·크기·되풀이 여섯 값으로 40장에 모두 값이 들어갔다. #183 의 여섯 칸과 견주면 대상과 되풀이는 같고, 깊이는 방향의 부호로만 남겼다 [C8]. 만든 사람의 말은 마당(#146)·입면(#183)·단면(#186) 카드에만 있고, 매스·구조·평면 카드 대부분은 "모름"이다. #171 의 까닭 칸(볕·조망·규제 …)은 건물 사례에 달린 것이라 액션 카드로 옮기지 않았다.`,
  ] },
  { title: '2. 맞대면 관계 그래프가 나온다, 그리고 끊기는 곳', body: [
    `내놓는 자리와 받는 자리를 맞대기만 해도 그래프가 나온다. 40장에서 방향 있는 이어받음 선 ${G.edges.length}개가 생기고, 짝 ${G.pairs.length}개 가운데 ${G.count.이어받음 + G.count['둘 다']}짝이 이어받고 ${G.count.다툼 + G.count['둘 다']}짝이 같은 자리를 다툰다[F3] [C9]. 손으로 그은 선은 하나도 없다. #136 이 형식끼리 같은 방식(정하는 것 / 필요한 것)으로 손 판정 128짝 가운데 124를 맞혔고 [C24], 이 카드는 그것을 액션과 자리 이름으로 옮긴 것이다. ADR-0066 의 "관계는 칸에서 계산한다"가 자리 이름으로도 성립한다 [C3].`,
    `층위로 묶으면 매스가 거의 모든 층위에 자리를 내놓는다[F2]. 매스 → 입면 ${G.lay['매스']['입면']}, 매스 → 단면 ${G.lay['매스']['단면']}, 매스 → 대지 ${G.lay['매스']['대지']}이다 [C10]. 책임자가 말한 "매스라는 것 자체가 평입단의 경계를 만드는 일"이 수로 보인다. 단면은 층 켜를 만들어 매스의 내밀기·물러나기에 되돌려 준다. 순서를 사슬로 적지 않아도, 층위가 서로 자리를 주고받는 것이 그대로 드러난다.`,
    { figure: 'F2' },
    { figure: 'F3' },
    `다툼은 몇 자리에 몰린다. 바닥판은 실 놓기·복도 잇기·코어 놓기·이중 층고·계단식 바닥·바닥판 내밀기가 함께 바꾸는 자리이고, 남은 땅은 길·머무는 면·나무·덧붙이기·선큰이 함께 쓴다 [C11]. 우리 말로 바꾸면 이 둘이 평면과 마당의 "나눠 쓰는 땅"이다. 다툼은 자리 꼴 단위의 셈이라 "같은 바닥판의 같은 곳에 놓이면"이라는 조건이 붙는다. 실제로 다투는지는 범위가 겹치는지로 다시 봐야 한다(#137 의 구간 겹치기).`,
    `확인 방법 1의 답은 "이어진다"이다. 매스 놓기에서 너비 우선으로 ${R.paths.reach.length}장에 닿고 기물 다섯 모두에 길이 있다[F4] [C12]. 마당의 벤치는 매스가 내놓은 벽 밑선에 바로 등을 대고, 탁자·파고라는 남은 땅 → 머무는 면을 거친다. 실 안의 가구는 층 나누기 → 실 놓기를 거친다. 닿지 않는 ${R.paths.unreached.length}장(${R.paths.unreached.map(N).join(', ')})은 끊긴 것이 아니라 또 하나의 뿌리다. 축을 먼저 긋는 설계는 매스 놓기를 거치지 않는다.`,
    { figure: 'F4' },
    `끊기는 곳은 둘이다. 첫째, 아무도 받지 않는 자리가 ${gp.unreceived.length}개다(표 3). 그 가운데 뜰·선큰·몸 아래·턱 면·덩어리 사이 틈은 매스가 만든 바깥 자리인데 마당 액션이 받지 않는다. 머무는 면 놓기가 "남은 땅"만 받게 적었기 때문이다. 둘째, 받을 자리가 없는 액션은 창 뚫기 하나다. 창 뚫기는 면을 가른 "칸"을 받는데, 그 칸을 내놓는 칸 가르기를 #183 이 사전 밖에 두었다 [C12, C22]. 빈 곳이 우리 언어의 빠진 곳을 정확히 가리킨다: 바깥 자리를 받는 마당 액션과, 면을 가르는 질서 액션이다.`,
    { table: gapTable },
    `#182 의 고리와 맞대면 절반 남짓을 맞힌다[F5]. 고리 ${M.total}개 가운데 두 조작을 모두 이 카드로 옮길 수 있는 것이 ${M.comparable}개이고, 계산이 그대로 맞힌 것은 ${M.cnt.맞음}개다. 거꾸로 ${M.cnt.거꾸로 ?? 0}, 놓침 ${M.cnt.놓침 ?? 0}, 헛이음 ${M.cnt.헛이음 ?? 0} [C13]. 못 옮긴 ${M.cnt['적을 수 없음']}개는 나선 감기·기울이기·돌려 쌓기·다리로 잇기처럼 40장에 카드가 없는 조작이 낀 것이다. #182 의 고리도 한 사람이 적은 추정이므로, 이 수는 정답률이 아니라 두 기록이 얼마나 같은 말을 하는가이다 [C15].`,
    { figure: 'F5' },
    `놓친 고리에는 꼴이 있다(표 4). 물러나기·중정 파기·파내기·들어올리기처럼 몸을 바꾸는 액션 다음에 지붕 꼴 정하기나 다른 몸 조작이 오는 경우다. 적은 그대로(A)는 중정 파기가 뜰과 옆면만 내놓으므로 지붕 꼴 정하기가 받을 지붕 면이 없다. "바꿈으로 받은 자리는 바뀐 채 다시 내놓는다"는 규칙 하나를 더하면(B) 맞음이 ${MB.cnt.맞음}개로 오르고 놓침이 ${MB.cnt.놓침 ?? 0}개로 준다 [C14]. 이것은 #120 이 "새 대상을 만들면 칸이 다시 빈다"로 셈한 흔든다와 같은 현상이다 [C23]. 대신 B 에서는 다툼만 있는 짝이 사라진다. 같은 자리를 바꾸는 두 액션은 언제나 서로 이어받는 것으로도 읽히기 때문이다.`,
    { table: missTable },
  ] },
  { title: '3. 변형 칸으로 닮은 정도를 잰다', body: [
    `구조 칸으로 잰 거리와 글로 잰 거리는 서로 다른 것을 본다[F6]. **구조 거리**는 변형 여섯 칸 가운데 다른 칸의 몫(무게 0.6)에 받는 자리·내놓는 자리의 자카드 거리(0.2 씩)를 더한 것이고, **글 거리**는 이름과 액션 문장의 글자 2-gram 코사인 거리다. 짝 ${S.n}개에서 두 거리의 순위 상관은 ${f2(S.rho)}이다 [C16].`,
    { figure: 'F6' },
    `글은 이름 끝의 동사를 따라간다. 글로 가장 가까운 짝은 ${S.topT.slice(0, 3).map((p) => `${N(p.a)}·${N(p.b)}`).join(', ')}인데, 벽 세우기와 겹 세우기는 구조로는 가장 먼 축이다(표 6) [C18]. 반대로 구조로 가장 가까운 짝 열(나무 심기·파고라 놓기, 늘이기·나란히 놓기, 벤치·앉음벽, 중정 파기·파내기 …) 가운데 글로도 가까운 것은 ${S.topS.filter((p) => p.rt <= 50).length}개뿐이다[F7].`,
    { table: topTTable },
    `"창 파기"와 "창 내밀기"는 글로는 갈리지만, 우리 구조 거리로도 갈리지 않았다. 창 뚫기·창 내밀기는 구조 거리 ${f2(pr('E1', 'E3').s)}로 ${Math.round(pr('E1', 'E3').rs)}위, 창 물리기·창 내밀기는 ${Math.round(pr('E2', 'E3').rs)}위다(표 5) [C17]. 회의에서 걱정한 것(글이 반대 변형을 가깝게 본다) [C5]은 문장 전체를 넣으니 일어나지 않았고, 거꾸로 구조 거리가 반대 변형을 가깝게 봤다. 까닭은 거리 정의에 있다. 방향(안 ↔ 밖)을 다른 칸과 같은 한 칸으로 세어, 대상·축·크기·되풀이가 같은 창 둘은 방향과 동사만 달라 가깝다 [C19, C21].`,
    { table: simTable },
    `우리 말로 바꾸면, 닮은 정도는 두 가지로 나눠 읽어야 한다. 대상·자리·크기가 같고 방향만 반대인 짝은 **맞수**, 곧 같은 자리에서 서로를 대신하지만 결과가 반대인 짝이다(창 물리기 ↔ 창 내밀기, 내밀기 ↔ 물러나기). 방향까지 같은 짝은 **갈음**, 곧 같은 일을 다른 방법으로 하는 짝이다(나무 심기 ↔ 파고라 놓기). 확인 방법 2의 짝 열[F7]에서 맨 위 나무 심기·파고라 놓기는 #146 이 손으로 적은 "넘겨준다"와 같은 짝이다 [C20]. 책임자가 닮았다고 보는지는 회의에서 확인할 일이다.`,
    { figure: 'F7' },
  ] },
  { title: '4. graphify 와 견주기: 가져올 것과 안 맞는 것', body: [
    `graphify(Graphify-Labs/graphify)의 README 는 이 실행에서 열지 못했다 [C25]. 아래는 기억에 기댄 것이라 모두 추정이다. 우리가 기억하는 graphify 류 도구는 코드·글·그림 묶음에서 마디와 변을 뽑아 지식 그래프를 만들고, 변마다 "뽑은 것 / 추론한 것"을 달고, 무리 찾기로 묶으며, 연결이 많은 마디를 따로 보인다 [C26].`,
    { list: [
      '가져올 것 ①: 변마다 출처 표시. 우리로 옮기면 "자리에서 계산한 관계 / 사람이 덮어쓴 관계 / 사례에서 본 관계(#182)" 세 갈래다. ADR-0066 D-202 의 덮어쓰기를 기록으로 남기는 꼴이다 [C3].',
      '가져올 것 ②: 무리 찾기. 이어받음 그래프에서 서로 촘촘히 주고받는 액션 묶음은 ADR-0066 의 매크로 액션 후보다. 이 카드에서는 하지 않았다.',
      '가져올 것 ③: 연결이 많은 마디 보이기. 우리 그래프에서는 마디가 액션이 아니라 자리일 때 뜻이 있다. 옆면·몸·1층 바닥이 가장 많이 주고받는다 [C11].',
      '안 맞는 것 ①: 글에서 관계를 뽑기. 우리 관계는 받는·내놓는 자리에서 계산한다. 글에서 뽑으면 "세우기"끼리 묶이는 일이 생긴다(3절) [C18].',
      '안 맞는 것 ②: 글의 임베딩으로 닮음 재기. 같은 까닭이다. 책임자가 말한 "잠재 공간의 유사도"는 글이 아니라 변형 칸 위에 두는 것이 맞다고 본다(우리 해석).',
    ] },
    `정리하면 graphify 에서 가져올 것은 그래프를 만드는 방법이 아니라 그래프를 보여 주고 고치는 방법이다. 변을 어디서 얻느냐는 우리가 이미 정했다(자리에서 계산).`,
  ] },
];
const conclusion = [
  `첫째, 일곱 층위의 액션 40장이 모두 같은 세 칸으로 적히고, 자리의 꼴은 면·선·점·빈 곳에 몸을 더해 다섯이다. 그래서 우리에게는, 층위마다 사전을 따로 두지 않아도 한 파일(actions.json)로 층위가 만나는 곳이 기록된다. 자리 이름 ${gp.place.length}개가 v0 목록이다.`,
  `둘째, 맞대기만 해도 관계 그래프가 나오고 매스 놓기에서 기물까지 길이 이어진다. #182 의 고리와는 ${M.comparable}개 중 ${M.cnt.맞음}개(되내놓기 규칙을 더하면 ${MB.cnt.맞음}개)가 맞았다. 끊기는 곳은 바깥 자리를 받는 마당 액션과 면을 가르는 질서 액션(칸 가르기)이고, 몸을 바꾸는 액션이 자리를 다시 내놓는지는 정해야 한다(결정 요청 가).`,
  `셋째, 변형 칸으로 닮은 정도를 잴 수 있고 글의 유사도와는 약하게만 맞는다(순위 상관 ${f2(S.rho)}). 다만 방향을 한 칸으로 세면 반대 변형이 가깝게 나온다. 그래서 닮은 정도는 하나의 수가 아니라 "갈음"과 "맞수" 둘로 내야 한다. 남은 일: 범위가 겹칠 때만 다툼으로 세기, 칸 가르기와 바깥 자리 마당 액션을 카드로 더하기, 이어받음 그래프의 무리 찾기(매크로 후보), graphify README 원문 확인.`,
];
const sources = [
  { id: 'S1', title: 'ADR-0081 액션은 붙을 자리를 받고, 변형을 일으키고, 새 자리를 내놓는다 (docs/adr/ADR-0081-actions-take-and-give-places.md)', kind: '해설' },
  { id: 'S2', title: 'ADR-0066 엔진의 핵심은 액션 조합 모델이다 (docs/adr/ADR-0066-action-combination-model.md)', kind: '해설' },
  { id: 'S3', title: '회의록 2027-01-01 저녁 회의 (meetings/2027-01-01-evening.md)', kind: '원전' },
  { id: 'S4', title: '#182 건축가는 매스 조작을 어떻게 엮나 (research/reports/2027-01-01-mass-operation-combos/, links.mjs)', kind: '해설' },
  { id: 'S5', title: '#171 매스 조작 사전 (research/reports/2026-12-31-mass-operation-dictionary/ops.mjs, cases.mjs)', kind: '해설' },
  { id: 'S6', title: '#183 입면도 매스 조작이다 (research/reports/2027-01-01-facade-as-mass-operation/)', kind: '해설' },
  { id: 'S7', title: '#186 건축가의 단면 만드는 법 ① (research/reports/2027-01-01-architect-section-1/)', kind: '해설' },
  { id: 'S8', title: '#146 조경 ②: 길, 머무는 면, 나무의 차례로 마당 짜기 (research/reports/2027-01-01-yard-sequence/)', kind: '해설' },
  { id: 'S9', title: '#120 순서 없는 액션 관계 v0 (research/reports/2026-12-25-action-relations/)', kind: '해설' },
  { id: 'S10', title: '#136 조합 판정 시험 v0 (research/reports/2026-12-26-combination-test/)', kind: '해설' },
  { id: 'S11', title: 'Graphify-Labs/graphify (GitHub 저장소)', url: 'https://github.com/Graphify-Labs/graphify', kind: '해설' },
  { id: 'S12', title: '이 카드의 액션 카드와 셈 (actions.json, graph.mjs, gen.mjs)', kind: '도면' },
  { id: 'S13', title: '#82 필지 요소 1차 목록 (research/reports/2026-12-24-site-elements/)', kind: '해설' },
];
const n = (g) => claims.filter((x) => x.grade === g).length;
const counts = `주장 ${claims.length}개: 원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}`;
const data = {
  id: 'R-2027-01-02-action-relation-graph',
  title: '액션 카드와 관계 그래프 v0: 받는 자리·변형·내놓는 자리만 적어 관계가 계산되나',
  date: '2027-01-02', dept: 'research', issue: 196,
  summary: [
    `일곱 층위 액션 ${A.length}장을 받는 자리·변형(여섯 값)·내놓는 자리로 actions.json 에 적었다. 자리 ${gp.place.length}개, 꼴은 면·선·점·빈 곳에 몸을 더해 다섯. 받는 자리는 바꿈/기댐으로 갈라야 다툼을 셀 수 있다.`,
    `맞대기만으로 이어받음 선 ${G.edges.length}개, 짝 ${G.pairs.length}개 중 이어받음 ${G.count.이어받음 + G.count['둘 다']}·다툼 ${G.count.다툼 + G.count['둘 다']}. 매스 놓기에서 기물 다섯까지 모두 길이 있다. 끊긴 곳: 아무도 안 받는 바깥 자리(뜰·선큰·몸 아래 …)와 칸 가르기(사전 밖)를 기다리는 창 뚫기.`,
    `#182 고리 ${M.total}개 중 옮길 수 있는 ${M.comparable}개에서 ${M.cnt.맞음}개 맞음, "바꾼 자리는 다시 내놓는다"를 더하면 ${MB.cnt.맞음}개.`,
    `닮은 정도: 구조 칸 거리와 글 거리의 순위 상관 ${f2(S.rho)}. 글은 동사 끝("세우기")을 따라가고, 구조 거리는 방향만 반대인 창 뚫기·창 내밀기를 가깝게 본다 → 갈음과 맞수로 나눠 내자. graphify README 는 접속 불가(추정으로 둠).`,
    `${counts}. 결정 요청 셋(가장 중요: 바꾼 자리를 다시 내놓는 규칙).`,
  ],
  abstract: `ADR-0081 은 액션을 받는 자리, 변형, 내놓는 자리 세 칸으로 적고 관계는 자리에서 계산하기로 했지만, 자리의 이름과 범위, 닮은 정도를 재는 법은 비워 두었다. 이 보고서는 대지·매스·구조·평면·단면·입면·기물의 액션 ${A.length}장을 이미 있는 사전의 이름으로 그 세 칸에 적고(actions.json), 관계 그래프·빈 자리·닮은 정도를 스크립트로 셈했다. 세 칸은 일곱 층위 모두에 적혔고, 자리의 꼴은 면·선·점·빈 곳에 몸을 더해 다섯이 들었다. 맞대기만으로 이어받음 선 ${G.edges.length}개가 나오고 매스 놓기에서 기물까지 길이 이어진다. #182 가 손으로 적은 매스 조작의 고리와는 옮길 수 있는 ${M.comparable}개 가운데 ${M.cnt.맞음}개가 맞았고, 몸을 바꾼 액션이 바뀐 자리를 다시 내놓게 하면 ${MB.cnt.맞음}개로 오른다. 끊긴 곳은 매스가 내놓은 뜰·선큰 같은 바깥 자리를 받는 마당 액션이 없다는 것과, 창 뚫기가 기다리는 칸을 내놓는 칸 가르기가 사전 밖에 있다는 것이다. 닮은 정도는 변형 칸으로 잴 수 있지만 글의 유사도와는 약하게만 맞고(순위 상관 ${f2(S.rho)}), 방향만 반대인 짝을 가깝게 보므로 "갈음"과 "맞수" 둘로 나눠 내야 한다. graphify 는 원문을 열지 못해 추정으로 견줬다.`,
  questions: Q,
  method: `액션 ${A.length}장과 자리 ${gp.place.length}개를 actions.json 에 적었다(값 매김은 우리 해석, 추정). 이름과 문장은 #171 ops.mjs, #183 표 1, #186 표, #146 표 1·2·4, #82 표 3·4, 요소 정의서에서 가져왔다. graph.mjs 가 (1) 이어받음(A 가 내놓는 자리 ∈ B 가 받는 자리)과 다툼(둘이 같은 자리 꼴을 바꿈)을 계산하고 (2) 매스 놓기에서 너비 우선 탐색으로 길을 찾고 (3) #182 의 고리 120개를 #171 이름 → 카드 대응표(map182)로 옮겨 맞대고 (4) 구조 칸 거리와 글자 2-gram 코사인 거리를 짝 ${S.n}개에 대해 셈한다. 외부 의존성은 없다. gen.mjs 가 셈에서 도판과 글의 수를 만든다. 계산 결과를 적은 주장은 원문확인(node graph.mjs 로 재현), 값 매김에 기댄 주장은 추정으로 적었다. graphify 는 WebFetch 로 열려 했으나 권한 요청이 시간 안에 답을 받지 못해 열지 못했다.`,
  sections, conclusion, sources, claims,
  figures: figs,
  limitations: [
    'actions.json 의 받는 자리·내놓는 자리·변형 값은 한 사람(이 카드)이 매긴 추정이다. #182 의 고리도 한 사람의 추정이라, 맞대기는 두 추정이 얼마나 같은 말을 하는가를 보일 뿐이다.',
    '자리를 이름(꼴) 단위로 맞대므로 다툼은 "같은 자리에 놓이면"의 조건부다. 범위가 실제로 겹치는지는 셈하지 않았다.',
    '#182 고리 46개는 40장에 카드가 없는 조작(나선 감기, 기울이기, 돌려 쌓기, 다리로 잇기 등)이 끼어 견주지 못했다. 둘러 놓기는 나란히 놓기 카드로 옮겨 뜰 대신 덩어리 사이 틈을 내놓는 것으로 셈했다.',
    '구조 거리의 무게(0.6 / 0.2 / 0.2)와 글 거리(글자 2-gram)는 임의로 정했다. 학습 임베딩은 범위 밖이다.',
    'graphify README(https://github.com/Graphify-Labs/graphify)는 접속 불가(가져오기 권한 요청이 시간 안에 답을 받지 못함)라 4절은 모두 추정이다. 우회해서 열지 않았다.',
    '스키마 파일은 바꾸지 않았다(A등급). 자리 이름은 제안이고 결정이 아니다.',
  ],
  next: [
    '범위가 겹칠 때만 다툼으로 세면 다툼 짝이 몇으로 주나(#137 의 구간 겹치기와 합치기).',
    '칸 가르기(입면의 질서 액션)와 바깥 자리(뜰·선큰·몸 아래·턱 면)를 받는 마당 액션을 카드로 더하면 빈 자리가 닫히나.',
    '이어받음 그래프의 무리 찾기로 나온 묶음이 #182 의 되풀이 엮음(K1~K11)과 맞나.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log(`data.json: 도판 ${figs.length}, ${counts}`);
