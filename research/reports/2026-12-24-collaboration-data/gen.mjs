#!/usr/bin/env node
// #113 보고서 생성: collab.mjs 계산 → results.json + data.json(본문·표·도판). 외부 의존성 없음.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { writeFileSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { runAll, METHODS, CASES, BASE, BASE_N } from './collab.mjs';
import { replay, toModel, faces, number } from '../2026-12-21-action-log-contract/replay.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
// 펼치기 시간은 기계마다 달라서, 이미 잰 값이 있으면 그것을 쓴다(그림이 빌드마다 바뀌지 않게). 다시 재려면 results.json 을 지운다
const prev = existsSync(join(DIR, 'results.json')) ? JSON.parse(readFileSync(join(DIR, 'results.json'), 'utf8')) : null;
const R = { ...runAll({ withTiming: !prev?.timing }), ...(prev?.timing ? { timing: prev.timing } : {}) };
writeFileSync(join(DIR, 'results.json'), JSON.stringify(R, null, 1) + '\n');
const get = (c, m, o = 'AB') => R.rows.find((r) => r.case === c && r.method === m && r.order === o);
const MS = Object.keys(METHODS);

// ---------- 그리기 도우미 ----------
const r2 = (x) => Math.round(x * 100) / 100;
const P2 = (p) => p.map(r2);
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const len = (a) => Math.hypot(a[0], a[1]);
const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const rect = (x, y, w, h, role, extra = {}) => ({ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(P2), role, ...extra });
const txt = (x, y, text, role = 'note', anchor = 'middle', size = 's') => ({ kind: 'text', at: [r2(x), r2(y)], text, size, anchor, role });
const arrow = (pts, role = 'note', text, textAt) => ({ kind: 'arrow', points: pts.map(P2), role, ...(text ? { text, textAt: P2(textAt) } : {}) });
const box = (x, y, w, h, lines, role = 'mass', lh = 0.62) => [rect(x, y, w, h, role), ...lines.map((s, i) => txt(x + w / 2, y + h / 2 + ((lines.length - 1) / 2 - i) * lh - 0.1, s))];
const wallRect = (a, b, h = 0.1) => {
  const d = sub(b, a), L = len(d), n = [(-d[1] / L) * h, (d[0] / L) * h];
  return [[a[0] + n[0], a[1] + n[1]], [b[0] + n[0], b[1] + n[1]], [b[0] - n[0], b[1] - n[1]], [a[0] - n[0], a[1] - n[1]]];
};
function inPoly(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > p[1] !== yj > p[1] && p[0] < ((xj - xi) * (p[1] - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}
// 기록 하나를 펼쳐 (ox, oy) 에 평면으로 그린다. 직선 벽만(이 장면은 직선뿐)
function plan(log, ox, oy, { zoneW5 = false, doorLabel = true } = {}) {
  const m = toModel(replay(number(log))), F = faces(m), S = [], V = m.vertices, o = (p) => P2([p[0] + ox, p[1] + oy]);
  for (const f of F) S.push({ kind: 'polygon', points: f.poly.map(o), role: 'space' });
  for (const e of m.edges) {
    const a = V[e.path[0]], b = V[e.path[1]], L = len(sub(b, a));
    const role = zoneW5 && e.id === 'W5' ? 'zone' : 'cut';
    const gaps = m.openings.filter((x) => x.host === e.id).map((x) => { const s0 = x.from === e.path[0] ? x.s : L - x.s - x.width; return [s0, s0 + x.width, x]; }).sort((p, q) => p[0] - q[0]);
    let s = 0;
    const piece = (u, v) => S.push({ kind: 'polygon', points: wallRect(lerp(a, b, u / L), lerp(a, b, v / L)).map(o), role });
    for (const [u, v, x] of gaps) {
      if (u > s) piece(s, u);
      S.push({ kind: 'polyline', points: [o(lerp(a, b, u / L)), o(lerp(a, b, v / L))], role: 'opening' });
      if (x.id === 'O1' && doorLabel) { const p = lerp(a, b, (u + v) / 2 / L); S.push(txt(p[0] + ox + 0.35, p[1] + oy, 'D1', 'accent', 'start')); }
      s = v;
    }
    if (s < L) piece(s, L);
  }
  for (const sp of m.spaces) {
    const f = F.find((x) => inPoly(sp.at, x.poly));
    const c = f ? [f.poly.reduce((t, p) => t + p[0], 0) / f.poly.length, f.poly.reduce((t, p) => t + p[1], 0) / f.poly.length] : sp.at;
    S.push(txt(c[0] + ox, c[1] + oy + 0.35, sp.name ?? sp.id));
    S.push(txt(c[0] + ox, c[1] + oy - 0.4, `${r2(f ? Math.abs(f.area) : 0)}㎡`));
  }
  return { S, m };
}
const linesText = (r) => r.added.map((a, i) => {
  const n = BASE_N + 1 + i;
  const what = a.동사 === '끌기' ? `끌기 W5 Δx ${a.인자.Δ[0] > 0 ? '+' : '−'}${Math.abs(a.인자.Δ[0]).toFixed(1)}` : a.동사 === '지우기' ? '지우기 W5' : a.동사 === '옮기기' ? `옮기기 O1 +${a.인자.Δ}` : `정하기 S2 이름 ${a.인자.값}`;
  return `${n}  ${a.누가}  ${what}${a.도장 ? '  ' + a.도장 : ''}${a.다시씀 ? '  (다시 씀)' : ''}`;
});

const F = [];
// ---------- F1 동시 편집이 일어나는 자리 ----------
{
  const S = [
    ...box(0, 6.2, 6.4, 3.6, ['A 의 화면', '기록 1~13 을 펼쳐 봄', 'W5 를 끌어 x 5.0 에 놓음']),
    ...box(17.6, 6.2, 6.4, 3.6, ['B 의 화면', '기록 1~13 을 펼쳐 봄', 'W5 를 끌어 x 7.5 에 놓음']),
    ...box(8.6, 6.6, 6.8, 2.8, ['합치는 자리', '서버 · 또는 각자의 규칙'], 'zone'),
    rect(3, 0.4, 18, 3.6, 'space'),
    txt(12, 3.35, '함께 쓰는 액션 기록'),
    txt(12, 2.45, '1 … 13  두 사람이 함께 본 줄'),
    txt(12, 1.65, '14 ?   15 ?', 'accent'),
    txt(12, 0.85, '어느 줄이 몇 번에, 어떤 꼴로 붙나'),
    arrow([[6.4, 8.0], [8.6, 8.0]], 'accent', '줄 + 기준 13', [7.5, 8.55]),
    arrow([[17.6, 8.0], [15.4, 8.0]], 'accent', '줄 + 기준 13', [16.5, 8.55]),
    arrow([[12, 6.6], [12, 4.0]], 'note', '붙임', [12.8, 5.3]),
    arrow([[7.5, 4.0], [3.2, 6.2]], 'ghost', '다시 펼침', [4.4, 4.7]),
    arrow([[16.5, 4.0], [20.8, 6.2]], 'ghost', '다시 펼침', [19.6, 4.7]),
  ];
  F.push({ id: 'F1', view: 'diagram', width: 24, height: 10.2, shapes: S, caption: '원본이 액션 기록이면(ADR-0040) 동시 편집의 물음은 하나로 줄어든다. 같은 13줄을 본 두 사람이 각자 줄을 하나씩 만들었을 때, 그 둘을 공유 기록의 14·15번에 어떤 순서와 어떤 꼴로 붙이는가다. 합치는 자리는 서버일 수도 있고(중앙 순서, OT, 잠금) 각자가 같은 규칙을 돌리는 것일 수도 있다(CRDT). 이 보고서가 그린 개념도다 [C1, C2].' });
}

// ---------- F2 같은 벽 동시 끌기: 방식마다 최종 기록 ----------
{
  const S = [], rowH = 2.5, top = 13.4;
  S.push(txt(3.1, top - 0.2, '방식', 'note'), txt(12.4, top - 0.2, '14·15번 줄(A 먼저 도착)', 'note'), txt(22.6, top - 0.2, '결과', 'note'));
  MS.forEach((k, i) => {
    const r = get('K1', k), y = top - 0.9 - (i + 1) * rowH + 0.3;
    S.push(rect(0, y, 6.2, rowH - 0.4, i === 1 ? 'zone' : 'mass'));
    S.push(txt(3.1, y + (rowH - 0.4) / 2 + 0.3, `${k}`, 'note'), txt(3.1, y + (rowH - 0.4) / 2 - 0.4, METHODS[k].name.replace('(', ' (')));
    const L = linesText(r);
    const extra = [...r.refused.map((x) => `${x.who} 의 줄 없음: ${x.why}`), ...r.kept.map((x) => `${x.who} 의 값 ${x.값.toFixed(1)}: ${x.남는곳}`)];
    [...L, ...extra].slice(0, 3).forEach((t, j) => S.push(txt(6.8, y + rowH - 0.85 - j * 0.68, t, j < L.length ? 'note' : 'accent', 'start')));
    const v = r.result.w5x, who = r.intent.A ? 'A 의 뜻' : r.intent.B ? 'B 의 뜻' : '누구의 뜻도 아님';
    S.push(txt(22.6, y + (rowH - 0.4) / 2 + 0.3, `W5 x = ${v.toFixed(1)}`, 'accent'), txt(22.6, y + (rowH - 0.4) / 2 - 0.4, who));
  });
  F.push({ id: 'F2', view: 'diagram', width: 25.6, height: 13.8, shapes: S, caption: '같은 벽 W5(x 6.0)를 A 는 −1.0 m(→ 5.0), B 는 +1.5 m(→ 7.5) 끌었고, A 의 줄이 먼저 도착했다. 방식마다 기록 14·15번에 실제로 남는 줄과 펼친 W5 자리다. 가는 두 Δ 가 더해져 6.5, 나는 서버가 B 의 Δ 를 +2.5 로 다시 적어 7.5, 다는 우선인 A 가 이겨 B 의 줄을 없애고, 라는 도장 (14, B) 가 이겨 B 의 줄을 다시 적고 A 의 값을 충돌 목록에 둔다. 마는 B 가 잠금을 얻지 못해 줄이 없다. 파란 칸(나)이 이 보고서의 추천 바탕이다. collab.mjs 결과에서 그렸다 [C29, C33].' });
}

// ---------- F3 같은 벽 동시 끌기: 방식마다 평면 ----------
{
  const S = [], cols = 3, gx = 13, gy = 11.4;
  const panels = [{ t: '기준 (13줄, x 6.0)', log: BASE, base: true }, ...MS.map((k) => ({ t: `${k} ${METHODS[k].name}`, log: get('K1', k).added, r: get('K1', k) }))];
  panels.forEach((p, i) => {
    const ox = (i % cols) * gx, oy = (1 - Math.floor(i / cols)) * gy + 1.2;
    const log = p.base ? BASE : [...BASE, ...p.log];
    S.push(...plan(log, ox, oy, { zoneW5: !p.base, doorLabel: false }).S);
    S.push(txt(ox + 5, oy + 8.3, p.t, p.base ? 'note' : 'accent'));
    for (const [x, who] of [[5, 'A'], [7.5, 'B']]) {
      S.push({ kind: 'polyline', points: [[ox + x, oy - 0.3], [ox + x, oy + 6.3]], role: 'ghost' });
      S.push(txt(ox + x, oy + 7.25, who, 'note'));
    }
    if (p.base) S.push(arrow([[ox + 6, oy + 6.6], [ox + 5.1, oy + 6.6]], 'accent'), arrow([[ox + 6, oy + 6.6], [ox + 7.4, oy + 6.6]], 'accent'));
    const foot = p.base ? '두 사람이 함께 본 상태' : p.r.intent.A ? 'A 의 뜻이 남음' : p.r.intent.B ? 'B 의 뜻이 남음' : '누구의 뜻도 아님';
    S.push(txt(ox + 5, oy - 0.9, foot, p.base ? 'note' : 'accent'));
  });
  F.push({ id: 'F3', view: 'plan', wide: true, width: 36, height: 22.4, shapes: S, caption: '그림 2 의 기록을 펼친 평면(10 × 6 m, #105 편집 장면). 옅은 세로선 A·B 는 두 사람이 놓은 자리(5.0, 7.5)이고, 파란 벽이 합친 뒤의 W5 다. (가) 두 Δ 가 더해져 6.5 m 에 서고 거실 39 ㎡ · 침실 21 ㎡ 로, 두 사람 누구도 그리지 않은 평면이 된다. (나)·(라)는 B 의 자리 7.5, (다)·(마)는 A 의 자리 5.0 이다. 도착 순서를 바꾸면 (나)는 A, (마)는 B 로 뒤집히고 (가)·(다)·(라)는 그대로다(표 2). collab.mjs 결과를 #105 replay.mjs 로 펼쳐 그렸다 [C29, C39].' });
}

// ---------- F4 벽 지우기 + 그 벽의 문 옮기기 ----------
{
  const S = [], gx = 13, gy = 10.6;
  const cases = [
    { t: 'A 먼저: 가·나, 라(늘)', r: get('K3', '가', 'AB'), foot: ['15번 보류: O1 없음', 'B 의 문 옮기기가 기록에 남고 멈춤'] },
    { t: 'B 먼저: 가·나·다', r: get('K3', '가', 'BA'), foot: ['14번 문 옮김 → 15번 지우기', '알림: 문이 숙주와 함께 지워짐'] },
    { t: 'A 먼저: 다(OT)·마(잠금)', r: get('K3', '다', 'AB'), foot: ['B 의 줄 없음', '다: 변환으로 없앰 / 마: 잠김 거절'] },
    { t: 'B 먼저: 마(잠금)', r: get('K3', '마', 'BA'), foot: ['A 의 지우기 거절(O1 잠김)', '벽이 남고 문은 3.5 m 로'] },
  ];
  cases.forEach((c, i) => {
    const ox = (i % 2) * gx, oy = (1 - Math.floor(i / 2)) * gy + 2;
    S.push(...plan([...BASE, ...c.r.added], ox, oy).S);
    S.push(txt(ox + 5, oy + 6.9, c.t, 'accent'));
    S.push(txt(ox + 5, oy - 0.8, c.foot[0], 'accent'), txt(ox + 5, oy - 1.5, c.foot[1], 'note'));
  });
  F.push({ id: 'F4', view: 'plan', width: 23, height: 19.6, shapes: S, caption: '뜻이 부딪는 편집: A 는 칸막이 W5 를 지우고, B 는 같은 순간 W5 에 걸린 문 D1(O1)을 1.5 m 옮겼다. 모든 방식이 한 결과로 수렴하지만, 도면 넷 가운데 셋은 같은 합친 실 S3(60 ㎡)이고 기록과 알림만 다르다. (a) A 가 먼저 붙으면 B 의 줄은 보류로 남는다. CRDT(라)는 도장 순서 때문에 늘 이 꼴이다. (b) B 가 먼저면 문을 옮긴 뒤 숙주와 함께 지운다. (c) OT 는 B 의 줄을 없애고, 잠금은 거절한다. (d) 잠금에서 B 가 먼저 쥐면 A 의 지우기가 거절되어 벽이 남는다. 어느 방식도 "B 가 옮긴 문을 지워도 되는가" 를 묻지 않는다. collab.mjs 결과에서 그렸다 [C16, C31].' });
}

// ---------- F5 데이터 자리 넷 ----------
{
  const S = [], W = 7;
  const client = (x, y, t) => [{ kind: 'circle', at: [x, y], r: 0.55, role: 'mass' }, txt(x, y - 1.05, t)];
  // (a) 중앙 클라우드 DB
  let ox = 0;
  S.push(txt(ox + 3, 9.5, '중앙 클라우드 DB', 'accent'));
  S.push(...box(ox + 1.2, 6.2, 3.6, 1.6, ['서버(문서마다)'], 'zone'));
  S.push(...box(ox + 1.2, 3.8, 3.6, 1.3, ['DB · 저장소'], 'mass'));
  S.push({ kind: 'polyline', points: [[ox + 3, 6.2], [ox + 3, 5.1]], role: 'note' });
  for (const [x, t] of [[0.8, 'A'], [3, 'B'], [5.2, 'C']]) { S.push(...client(ox + x, 1.8, t)); S.push({ kind: 'polyline', points: [[ox + x, 2.35], [ox + 3, 3.8]], role: 'note' }); }
  // (b) 로컬 우선 + 중계
  ox = W;
  S.push(txt(ox + 3, 9.5, '로컬 우선 + 중계', 'accent'));
  S.push(...box(ox + 1.2, 6.2, 3.6, 1.6, ['중계 · 보관'], 'mass'));
  for (const [x, t] of [[0.8, 'A'], [3, 'B'], [5.2, 'C']]) { S.push(...client(ox + x, 1.8, t)); S.push(rect(ox + x - 0.6, 2.75, 1.2, 0.6, 'zone')); S.push({ kind: 'polyline', points: [[ox + x, 3.35], [ox + 3, 6.2]], role: 'note' }); }
  S.push(txt(ox + 3, 8.7, '파란 칸 = 각자 기록 사본', 'note'));
  // (c) P2P
  ox = 2 * W;
  S.push(txt(ox + 3, 9.5, 'P2P', 'accent'));
  const P = [[ox + 1, 2], [ox + 5, 2], [ox + 3, 5.6]];
  for (let i = 0; i < 3; i++) for (let j = i + 1; j < 3; j++) S.push({ kind: 'polyline', points: [P[i], P[j]], role: 'note' });
  ['A', 'B', 'C'].forEach((t, i) => S.push(...client(P[i][0], P[i][1], t)));
  S.push(...box(ox + 1.6, 7.0, 2.8, 1.1, ['신호 서버'], 'ghost'));
  // (d) 블록체인 + 오프체인
  ox = 3 * W;
  S.push(txt(ox + 3, 9.5, '블록체인 + 오프체인', 'accent'));
  for (let i = 0; i < 4; i++) { S.push(rect(ox + 0.2 + i * 1.5, 6.6, 1.1, 1.1, 'mass')); if (i) S.push({ kind: 'polyline', points: [[ox + i * 1.5 - 0.2, 7.15], [ox + 0.2 + i * 1.5, 7.15]], role: 'note' }); }
  S.push(txt(ox + 3, 6.0, '해시·서명만', 'note'));
  S.push(...box(ox + 1.2, 3.4, 3.6, 1.3, ['파일 저장소'], 'mass'));
  for (const [x, t] of [[0.8, 'A'], [5.2, 'B']]) { S.push(...client(ox + x, 1.8, t)); S.push({ kind: 'polyline', points: [[ox + x, 2.35], [ox + 3, 3.4]], role: 'note' }); }
  F.push({ id: 'F5', view: 'diagram', wide: true, width: 28, height: 10, shapes: S, caption: '데이터를 둘 자리 넷의 연결 모양. (a) 피그마처럼 문서마다 서버가 순서를 정하고 DB 가 원본을 둔다. (b) 각자 기록 사본을 들고 끊겨도 편집하며, 서버는 중계와 보관만 한다(로컬 우선). (c) 서버 없이 서로 직접 잇지만, 처음 만나는 데는 신호 서버가 따로 필요하다(추정). (d) 블록체인에는 큰 모델 파일을 올리기 어려워 해시와 서명만 올리고 파일은 밖에 둔다. 이 보고서가 그린 개념도다 [C8, C15, C16, C23, C34].' });
}

// ---------- F6 권한 모델 v0 ----------
{
  const S = [
    ...box(0, 6.4, 5.4, 2.6, ['개인', '내 갈래 기록', '(작업 중, WIP)'], 'mass'),
    ...box(7.2, 6.4, 5.4, 2.6, ['팀', '팀 기록 본 줄', '(공유)'], 'zone'),
    ...box(14.4, 6.4, 5.4, 2.6, ['확정 판', '기록 k + 모듈 잠금', '(출판, 읽기 전용)'], 'mass'),
    ...box(21.6, 6.4, 4.4, 2.6, ['보관', '읽기 전용'], 'ghost'),
    ...box(7.2, 0.6, 12.6, 2.6, ['공개 (커뮤니티)', '모듈 · 유형 카드 · 예제 기록의 판 붙은 사본'], 'mass'),
    arrow([[5.4, 7.7], [7.2, 7.7]], 'accent', '보이기', [6.3, 9.45]),
    arrow([[12.6, 7.7], [14.4, 7.7]], 'accent', '확정', [13.5, 9.45]),
    arrow([[19.8, 7.7], [21.6, 7.7]], 'note', '보관', [20.7, 9.45]),
    arrow([[17.1, 6.4], [15.3, 3.2]], 'accent', '출판: 사본 + 판', [18.9, 4.8]),
    arrow([[10.2, 3.2], [3.2, 6.4]], 'note', '가져오기: 판 잠금 한 줄', [4.2, 4.3]),
    txt(13, 10.1, '팀 안 역할: 소유자 · 편집 · 보기', 'note'),
  ];
  F.push({ id: 'F6', view: 'diagram', wide: true, width: 26, height: 10.6, shapes: S, caption: '권한 모델 v0(제안). 위 줄은 ISO 19650 공통 데이터 환경의 네 상태(작업 중 → 공유 → 출판 → 보관)에 우리 기록의 자리를 맞춘 것이다. 개인 갈래는 팀 기록 k 번에서 갈라진 줄 묶음이고, "보이기" 는 그 묶음을 팀 기록 끝에 붙이는 일이다. 확정 판은 기록 번호와 모듈 판 잠금(ADR-0058)으로 정해지는 읽기 전용 스냅숏이다. 공개는 팀 기록과 이어지지 않은 판 붙은 사본이고, 가져가는 쪽은 판 잠금 한 줄만 붙인다. 원본이 새 판을 내도 가져간 기록은 그대로다(피그마 커뮤니티 사본과 같은 꼴). 이 보고서가 그린 개념도다 [C3, C22, C25, C26].' });
}

// ---------- F7 계산 자리 + 펼치기 시간 ----------
{
  const lane = (y, t, items) => [rect(0, y, 12, 2.4, 'ghost'), txt(0.3, y + 1.95, t, 'accent', 'start'), ...items.map(([x, w, s]) => [rect(x, y + 0.25, w, 1.05, 'mass'), txt(x + w / 2, y + 0.68, s)]).flat()];
  const A = [
    ...lane(6.2, '메인 스레드', [[0.3, 3.6, '그리기 · 입력'], [4.2, 3.6, '고른 것 강조']]),
    ...lane(3.4, '워커 (브라우저)', [[0.3, 3.8, '끝 줄 펼치기'], [4.4, 3.2, '겹침 · 검사'], [7.9, 3.8, '평가 미리보기']]),
    ...lane(0.6, '서버', [[0.3, 2.6, '순서 · 합침'], [3.2, 3.6, '스냅숏 · 전체'], [7.1, 4.6, 'IFC · 탐색']]),
  ];
  const T = R.timing, maxMs = Math.max(160, Math.ceil(Math.max(...T.map((t) => t.ms)) / 40) * 40), sx = 10 / 800, sy = 6 / maxMs, ox = 1.4, oy = 1.4;
  const G = [
    { kind: 'polyline', points: [[ox, oy], [ox + 10.2, oy]], role: 'note' },
    { kind: 'polyline', points: [[ox, oy], [ox, oy + 6.4]], role: 'note' },
    { kind: 'polyline', points: T.map((t) => P2([ox + t.N * sx, oy + t.ms * sy])), role: 'accent' },
    ...T.map((t) => ({ kind: 'dot', at: P2([ox + t.N * sx, oy + t.ms * sy]), role: 'accent' })),
    ...T.filter((t) => t.N >= 100).map((t) => txt(ox + t.N * sx, oy + t.ms * sy + 0.55, `${t.ms}`, 'note')),
    ...[0, 400, 800].map((n) => txt(ox + n * sx, oy - 0.6, `${n}`, 'note')),
    txt(ox + 5.1, oy - 1.25, '기록 줄 수', 'note'),
    ...[0, maxMs / 2, maxMs].map((v) => txt(ox - 0.25, oy + v * sy, `${v}`, 'note', 'end')),
    txt(ox + 0.2, oy + 6.75, 'ms (처음부터 펼치기)', 'note', 'start'),
  ];
  F.push({ id: 'F7', view: 'diagram', panels: [{ title: '계산의 자리(제안)', width: 12, height: 8.6, shapes: A }, { title: '펼치기 시간(이 기계)', width: 12, height: 8.6, shapes: G }], caption: `(a) 무거운 계산을 세 자리에 나눈 제안. 화면을 그리는 메인 스레드는 비워 두고, 끌기 중 미리보기·겹침·평가는 브라우저 워커에서, 순서 정하기·스냅숏·IFC 내보내기·대안 탐색은 서버에서 한다. 같은 엔진 코드를 양쪽에서 돌린다는 가정이다. (b) #105 편집 장면 13줄 뒤에 끌기를 붙여 N 줄로 늘리고 처음부터 펼친 시간(세 번 중 가운데, Node 22, 이 보고서를 만든 기계 한 대). 13줄 ${T[0].ms} ms, 800줄 ${T.at(-1).ms} ms 다. 끌기마다 면을 다시 계산하는 시험 스크립트라 엔진 속도가 아니며, 줄 수에 따라 늘어난다는 꼴만 본다 [C27, C28, C32].` });
}

// ---------- 표 ----------
const yn = (b) => (b ? '남음' : '-');
const T1 = {
  caption: '표 1. 동시 편집 방식 다섯과 액션 기록. "같은 벽" 칸은 그림 2·3 의 시험(A 먼저 / B 먼저 도착) [C5~C16, C29, C33, C38]',
  head: ['방식', '기록에 붙는 꼴', '같은 벽 W5 (A 먼저 / B 먼저)', '진 쪽의 뜻', '서버', '끊겼을 때', '사례'],
  rows: [
    ['가 중앙 순서, Δ 그대로', '도착순으로 번호. 줄은 받은 그대로', `${get('K1', '가').result.w5x} / ${get('K1', '가', 'BA').result.w5x}`, '둘 다 더해져 누구의 뜻도 아님', '순서만 정함', '다시 접속해 끝에 붙임', '#105 끌기를 그대로 쓰면 이 꼴'],
    ['나 중앙 순서 + 값 덮어쓰기', '도착순. 같은 칸이면 나중 줄을 목표값으로 다시 적음', `${get('K1', '나').result.w5x} / ${get('K1', '나', 'BA').result.w5x}`, '앞 줄로 남지만 덮임. 화면이 한 번 튐', '순서 + 다시 적기', '새로 받아 내 줄을 다시 걺', '피그마(속성마다 서버에 마지막 온 값)'],
    ['다 OT', '받은 줄을 이미 건 줄에 맞춰 변환. 같은 칸은 우선순위', `${get('K1', '다').result.w5x} / ${get('K1', '다', 'BA').result.w5x}`, '변환으로 없어짐. 늘 같은 쪽이 짐', '보통 중앙 변환 서버', '변환할 줄이 쌓임', '구글 독스·웨이브(글자)'],
    ['라 CRDT (램포트 LWW)', '도장 (램포트, 행위자) 순으로 늘어놓음. 같은 칸은 큰 도장', `${get('K1', '라').result.w5x} / ${get('K1', '라', 'BA').result.w5x}`, '충돌 목록에 보관, 보여 줄 수 있음', '없어도 됨(중계만)', '오래 끊겨도 나중에 합침', '오토머지·Yjs'],
    ['마 잠금', '먼저 쥔 쪽 줄만 붙음', `${get('K1', '마').result.w5x} / ${get('K1', '마', 'BA').result.w5x}`, '그 자리에서 거절, 화면 되돌림', '잠금 관리', '잠금이 풀리지 않을 수 있음(추정)', 'BIM 작업 공유의 요소 빌리기(추정)'],
  ],
};
const resCell = (r) => {
  const v = r.result;
  if (r.case === 'K1') return `x ${v.w5x}`;
  if (r.case === 'K2') return `x ${v.w5x}, ${v.spaces.find((s) => s.id === 'S2')?.name}`;
  return v.w5x === null ? `S3${v.held.length ? ', 보류 ' + v.held.join('') : ''}` : `벽 남음, 문 ${v.openings.find((o) => o.id === 'O1').s}`;
};
const T2 = {
  caption: '표 2. 세 경우 × 다섯 방식 × 도착 순서. 칸마다 펼친 결과, 괄호는 기록에 줄이 없는 사람(거절·없앰). OT 는 A 와 B 의 사이트 기록이 줄은 달라도 펼친 결과가 모두 같았다(수렴 6/6) [C29~C31, C33]',
  head: ['경우', '순서', ...MS.map((k) => `${k} ${METHODS[k].name}`)],
  rows: Object.keys(CASES).flatMap((c) => ['AB', 'BA'].map((o) => [`${c} ${CASES[c].label}`, o === 'AB' ? 'A 먼저' : 'B 먼저', ...MS.map((k) => { const r = get(c, k, o); return resCell(r) + (r.refused.length ? ` (${r.refused.map((x) => x.who).join('')})` : ''); })])),
};
const T3 = {
  caption: '표 3. 데이터를 둘 자리. 비용 칸은 돈만이 아니라 운영·개발·속도·보안의 대가다. 등급은 그 행의 근거 가운데 가장 약한 것 [C4, C8, C11, C15~C21, C23, C34~C36]',
  head: ['자리', '어떻게', '사례', '좋은 점', '비용 · 감수할 점', '근거 (등급)'],
  rows: [
    ['중앙 클라우드 DB', '문서마다 서버가 줄 순서를 정하고, 관계형 DB 에 기록 줄을 덧붙여 쌓는다. 파일·스냅숏은 객체 저장소', '피그마(문서마다 프로세스, 그 밖의 자료는 Postgres 위 LiveGraph)', '순서가 하나라 기록과 바로 맞는다. 권한·백업·검색을 한곳에서. 책임자 메모의 "클라우드 기반 DB 까지" 와 같다', '서버·DB 를 늘 켜 두는 운영비, 접속 수에 따라 는다(추정). 끊기면 편집이 제한된다. 회사가 멈추면 자료도 멈춘다', 'C4, C8, C11 원문확인 · C36 추정'],
    ['자체 서버(설치형)', '같은 꼴을 고객 회사 서버에 설치', '스펙클(직접 서버를 띄울 수 있음)', '도면이 회사 밖으로 나가지 않는다', '설치·판 올리기·지원을 회사마다 따로 해야 한다(추정)', 'C20 원문확인 · C36 추정'],
    ['로컬 우선 + 중계', '각자 기록 사본을 들고(브라우저 저장소) 편집하고, 서버는 줄을 중계·보관만', 'Yjs(IndexedDB 저장, 웹소켓 중계), 잉크 앤 스위치 로컬 우선', '끊겨도 편집, 빠름. 서버가 없어져도 사본이 남는다', '같은 칸 충돌을 앱이 풀어야 한다. 기록이 길어져 느려진다. 합치기 규칙이 모든 동사에 필요하다', 'C15, C16 원문확인'],
    ['P2P', '서버 없이 서로 직접 줄을 주고받는다', 'y-webrtc(시연용으로 권함)', '서버 비용이 가장 적다', '처음 잇는 신호 서버가 여전히 필요하고, 함께 켜져 있지 않은 팀원과는 맞출 수 없다. 권한을 강제할 자리가 없다(추정)', 'C15 원문확인 · C34 추정'],
    ['블록체인 + 오프체인', '줄의 해시·서명만 사슬에 올리고 모델은 밖에 둔다', 'BIM 연구(IPFS 에 모델, 사슬에 기록)', '누가 언제 무엇을 했는지 위변조를 확인할 수 있다', '큰 설계 파일을 올리기에 맞지 않는다. 공개 사슬은 줄마다 수수료와 확정 지연이 든다(추정). 끌기마다 줄이 생기는 편집에는 너무 느리다(추정)', 'C23 원문확인 · C35 추정'],
    ['공통 데이터 환경(CDE)', '파일·모델 묶음을 상태(작업 중·공유·출판·보관)와 승인으로 관리', 'ISO 19650 의 CDE, 상용 문서 관리', '건설 쪽 발주·납품 관행과 맞는다', '실시간 편집이 아니라 묶음 단위 승인이다. 우리 기록을 넣으려면 상태 = 기록 번호로 옮겨 적어야 한다', 'C22 2차자료'],
  ],
};
const T4 = {
  caption: '표 4. 권한 모델 v0(제안). 팀 안의 역할은 소유자·편집·보기 셋(피그마 꼴), 파일은 폴더(팀)의 역할을 물린다 [C3, C22, C24~C26]',
  head: ['층', '들어 있는 것', '누가 읽나', '누가 줄을 붙이나', '다음 층으로', 'CDE 상태', '지키는 수단(제안)'],
  rows: [
    ['개인', '내 갈래 기록(팀 기록 k 번에서 갈라진 줄 묶음), 시험안', '나', '나', '"보이기": 묶음을 팀 기록 끝에 붙임(동시 편집 규칙을 그대로 탐)', '작업 중', 'DB 행 수준 보안: 작성자 = 나'],
    ['팀', '팀 기록 본 줄, 스냅숏, 팀 전용 모듈 판(재료·법규 팩), 댓글', '팀의 보기 이상', '편집 이상', '"확정": 기록 번호 k 와 모듈 잠금에 이름·승인자를 단 줄', '공유', '행 수준 보안: 팀 id. 정책이 없으면 아무 행도 안 보임'],
    ['확정 판', '기록 1..k + 모듈 잠금 + 엔진 판(지문)', '팀 + 받는 사람(보기 링크)', '아무도(읽기 전용)', '내보내기(IFC·DSL), 보관', '출판 · 보관', '판 지문, 객체 저장소'],
    ['공개', '모듈·유형 카드·예제 기록의 판 붙은 사본. 줄의 "누가" 는 올린 사람으로 바꿈', '누구나', '올린 사람만 새 판', '가져오기 = 판 잠금 한 줄(ADR-0058). 원본 새 판이 가져간 기록을 바꾸지 않음', '(CDE 밖)', '공개 저장소, 판 번호, 서명(열린 질문)'],
  ],
};
const T5 = {
  caption: '표 5. 무거운 계산의 자리(제안). 시간은 그림 7(b) 외에는 재지 않았다 [C27, C28, C32, C37]',
  head: ['계산', '언제', '자리', '까닭'],
  rows: [
    ['끝 줄 하나 펼치기(끌기 미리보기)', '끄는 동안 계속', '브라우저 워커', '메인 스레드를 막지 않는다. 결과(바뀐 요소)만 메인으로 보낸다'],
    ['처음부터 펼치기(문서 열기)', '열 때 한 번', '서버 스냅숏 + 워커가 나머지 줄', `800줄 ${R.timing.at(-1).ms} ms(시험 스크립트). 스냅숏(D-131)이 있으면 k 뒤만`],
    ['겹침·세 단 검사(ADR-0056, ADR-0060)', '줄을 붙일 때마다', '워커 + 서버가 다시 확인', '붙이기 전에 사람에게 보여야 하고, 서버는 받은 줄을 믿지 않고 다시 검사한다'],
    ['평가(KPI, ADR-0054)', '바꿀 때 미리보기, 확정 때 전체', '워커(미리보기) / 서버(전체)', '안이 커지면 수 초 걸릴 수 있다(추정)'],
    ['동시 편집 합치기', '줄이 도착할 때', '서버', '순서를 하나로 정하는 자리(표 1 의 가·나)'],
    ['IFC 내보내기(#111), 대안 탐색', '요청 때', '서버 일괄', '파일이 크고 오래 걸린다. 탐색은 안 수천 개를 펼친다(추정)'],
  ],
};

// ---------- 출처 ----------
const sources = [
  { id: 'S1', title: 'Evan Wallace, "How Figma\'s multiplayer technology works" (2019-10-16, 피그마 블로그 글의 저자 사본. figma.com 원문 쪽은 접속 승인 시간 초과)', url: 'https://madebyevan.com/figma/how-figmas-multiplayer-technology-works/', kind: '원전' },
  { id: 'S2', title: 'Rudi Chen, Slava Kim, "LiveGraph: real-time data fetching at Figma" (피그마 블로그)', url: 'https://www.figma.com/blog/livegraph-real-time-data-fetching-at-figma/', kind: '원전' },
  { id: 'S3', title: 'Figma Learn, File and project permissions', url: 'https://help.figma.com/hc/en-us/articles/35361119554711', kind: '원전' },
  { id: 'S4', title: 'Figma Learn, Publish Community files', url: 'https://help.figma.com/hc/en-us/articles/360040035974-Publish-Community-files', kind: '원전' },
  { id: 'S5', title: 'Speckle Docs, Key concepts', url: 'https://docs.speckle.systems/developers/key-concepts', kind: '원전' },
  { id: 'S6', title: 'Speckle Docs, Data schema: concepts', url: 'https://docs.speckle.systems/developers/data-schema/concepts', kind: '원전' },
  { id: 'S7', title: 'Stephen Hamil, "Common Data Environments" (NBS, 2019-04-05)', url: 'https://www.thenbs.com/knowledge/common-data-environments', kind: '해설' },
  { id: 'S8', title: 'Kleppmann, Wiggins, van Hardenberg, McGranaghan, "Local-first software: you own your data, in spite of the cloud" (Ink & Switch 2019, Onward! 2019)', url: 'https://inkandswitch.com/essay/local-first/', kind: '논문' },
  { id: 'S9', title: 'Automerge Docs, Conflicts', url: 'https://automerge.org/docs/reference/documents/conflicts/', kind: '원전' },
  { id: 'S10', title: 'Yjs Docs (전체 텍스트판, 앞 100,000자)', url: 'https://docs.yjs.dev/llms-full.txt', kind: '원전' },
  { id: 'S11', title: 'Wikipedia, Operational transformation', url: 'https://en.wikipedia.org/wiki/Operational_transformation', kind: '해설' },
  { id: 'S12', title: 'Chung, Caldas, Leite, "An Analysis of Blockchain Technology and Smart Contracts for Building Information Modeling", ITcon 27 (2022) 972–990', url: 'https://www.itcon.org/papers/2022_47-ITcon-Chung.pdf', kind: '논문' },
  { id: 'S13', title: 'PostgreSQL Documentation, 5.10 Row Security Policies', url: 'https://www.postgresql.org/docs/current/ddl-rowsecurity.html', kind: '원전' },
  { id: 'S14', title: 'MDN, Web Workers API', url: 'https://developer.mozilla.org/Web/API/Web_Workers_API', kind: '원전' },
  { id: 'S15', title: 'MDN, WebAssembly concepts', url: 'https://developer.mozilla.org/en-US/docs/WebAssembly/Guides/Concepts', kind: '원전' },
  { id: 'S16', title: '이 보고서의 시험 스크립트와 결과 (collab.mjs, collab.test.mjs, gen.mjs, results.json)', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-113-collaboration-data/research/reports/2026-12-24-collaboration-data', kind: '해설' },
  { id: 'S17', title: 'archlang ADR-0040, ADR-0047, ADR-0058 (docs/adr/)', url: 'https://github.com/lvnovrthts/archlang/tree/main/docs/adr', kind: '원전' },
  { id: 'S18', title: '책임자 메모, 12-21 회의 앞머리 (meetings/2026-12-21-owner-memo.md)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-21-owner-memo.md', kind: '원전' },
  { id: 'S19', title: '#105 변환 계약 v0.1 보고서와 replay.mjs (research/reports/2026-12-21-action-log-contract/)', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-21-action-log-contract', kind: '원전' },
  { id: 'S20', title: '작성자의 추론과 기억 (검증 필요)', url: '', kind: '해설' },
];

const k1 = (m, o = 'AB') => get('K1', m, o).result.w5x;
const conv = R.rows.filter((r) => r.sites).every((r) => r.sites.converge);
const T = R.timing;
const claims = [
  ['C1', 'ADR-0040: 저장하는 원본은 액션 기록이고 요소 목록은 거기서 계산하는 파생값(캐시)이며, 둘이 어긋나면 기록이 이긴다. 사람이 요소를 직접 고치는 편집도 액션 하나로 기록에 남는다.', 'S17', 'ADR-0040 결정 1·2', '', '원문확인'],
  ['C2', 'ADR-0047(D-128, D-129): 직접 편집은 늘 기록 끝에 새 줄로 붙고, 기록 한 줄은 인자 + 결과 칸(엔진이 정한 새 ID 와 위상 단서)이다. 결과 절은 이 꼴이 "작업 기록을 주고받는 동시 편집(#113)의 바탕과 같은 꼴" 이라고 적었다.', 'S17', 'ADR-0047 결정 1·2, 결과', '', '원문확인'],
  ['C3', 'ADR-0058(D-163): 지식 모듈의 판 목록은 기록의 0번 설정 줄에 잠그고, 판 바꾸기는 사람이 거는 한 줄로 끝에 붙으며, 잠근 판이 없으면 펼치지 않고 멈춘다.', 'S17', 'ADR-0058 결정 1', '', '원문확인'],
  ['C4', '책임자 메모(12-21): 피그마 같은 협업은 무조건 가능해야 하고, 데이터 동시성이 건축 산업의 중대한 문제이며, 데이터를 서버·P2P·블록체인 어디에 둘지, DB 와 보안, 계산 속도("속도가 생명")를 고민해야 하고, ERP 는 당장 목표로 삼지 않고 클라우드 기반 DB 까지만 한다.', 'S18', '협업 3절, 데이터 프로세싱 1~3절, 끝의 * 메모', '', '원문확인'],
  ['C5', '피그마는 OT 도 참된 CRDT 도 쓰지 않으며, 서버가 중앙 권한이다.', 'S1', '"How OTs and CRDTs informed our multiplayer approach" 절', "Figma isn't using true CRDTs though.", '원문확인'],
  ['C6', '피그마에서 두 사람이 같은 객체의 같은 속성을 바꾸면 문서에는 서버에 마지막으로 도착한 값이 남는다. 글쓴이는 이를 시각 도장 없는 last-writer-wins 레지스터에 견주며, 서버가 사건 순서를 정하기 때문이라고 썼다.', 'S1', '"Syncing object properties" 절', 'the document will just end up with the last value that was sent to the server', '원문확인'],
  ['C7', '피그마 클라이언트는 자기 속성 변경을 서버 확인을 기다리지 않고 곧바로 걸고, 아직 확인받지 못한 자기 변경과 부딪는 서버 변경은 버려 화면이 깜박이지 않게 한다.', 'S1', '"Syncing object properties" 절', '', '원문확인'],
  ['C8', '피그마 서버는 동시 편집 문서마다 프로세스를 따로 띄우고, 그 문서를 편집하는 모든 사람이 그 프로세스에 접속한다.', 'S1', '"Background context: Figma\'s setup, OTs, and more" 절', 'Our servers currently spin up a separate process for each multiplayer document.', '원문확인'],
  ['C9', '피그마 문서는 HTML DOM 과 비슷한 객체 나무이고, 객체 ID → 속성 → 값의 두 단 맵으로 볼 수 있다.', 'S1', '"How a Figma document is structured" 절', '', '원문확인'],
  ['C10', '피그마는 오래 오프라인으로 편집할 수 있고, 다시 접속하면 새 사본을 받아 오프라인 편집을 그 위에 다시 건다. 지운 객체의 자료는 서버가 아니라 지운 사람의 되돌리기 버퍼에 남는다.', 'S1', '"Background context", "Implementing undo" 절', '', '원문확인'],
  ['C11', '피그마 LiveGraph 는 Postgres 위의 실시간 조회 층으로 DB 복제 흐름을 읽어 갱신을 보내며, 쓰기와 충돌 해결은 파일 단위의 동시 편집 서비스가 맡는다.', 'S2', '본문 첫 절(LiveGraph 소개)', 'a data fetching layer on top of Postgres', '원문확인'],
  ['C12', 'OT 는 1989 년 Ellis 와 Gibbs 의 GROVE 에서 시작했고, 2009 년 구글 웨이브·구글 독스의 협업 기능에 쓰였다. Jupiter·웨이브 OT 는 중앙 변환 서버를 둔다.', 'S11', '본문 첫 절, 비교 표', '', '2차자료'],
  ['C13', '여러 OT 알고리즘의 수렴 증명은 복잡하고 틀리기 쉽다는 지적이 있고, 구글 웨이브 개발자도 OT 구현이 어렵다고 했다.', 'S11', '정확성 문단(Li & Li 인용), Joseph Gentle 인용', '', '2차자료'],
  ['C14', '오토머지는 같은 속성을 동시에 바꾸면 모든 노드에서 같은 승자를 고르며, 기준은 벽시계가 아니라 연산 ID(카운터, 동점이면 행위자 ID)다. 진 값은 버리지 않고 충돌 목록(getConflicts)에 남는다.', 'S9', 'Conflicts 쪽 본문', 'The other values are not lost. They are merely relegated to a conflicts object.', '원문확인'],
  ['C15', 'Yjs 는 협업 앱을 위한 CRDT 로 중앙의 진실 원본이 필요 없고 네트워크 기술을 가리지 않는다. y-webrtc 는 클라이언트끼리 직접 잇고(시연용으로 권함), y-websocket 은 보통의 클라이언트-서버 꼴이며, y-indexeddb 는 변경을 브라우저 DB 에 저장한다.', 'S10', 'Introduction, Connection Provider, Offline Support 절', "Yjs doesn't need a central source of truth.", '원문확인'],
  ['C16', '로컬 우선 소프트웨어 글은 이상 일곱(스피너 없음, 여러 기기, 네트워크는 선택, 매끄러운 협업, 오래 감, 기본 보안·사생활, 소유와 통제)을 들고, CRDT 에서 같은 객체의 같은 속성을 동시에 바꾸면 충돌 값을 남겨 앱이나 사람에게 맡긴다고 썼다. 변경 이력이 커져 성능 문제가 생기고 네트워크 층은 풀리지 않은 문제라고도 했다.', 'S8', '"Seven ideals" 절, CRDT 절과 한계 문단', '', '원문확인'],
  ['C17', '같은 글은 피그마·구글 독스를 서버 중심의 웹 앱으로 묶고, 공급자가 문을 닫으면 그 작업은 "참으로 내 것이었던 적이 없다" 고 썼다.', 'S8', '기존 데이터 저장 방식 비교 절', 'was never truly yours', '원문확인'],
  ['C18', '스펙클은 파일 대신 객체 묶음을 모델에 저장하고, 모델은 프로젝트, 프로젝트는 워크스페이스 안에 있다. 바뀔 때마다 새 판(version)이 생기고 이력과 판 비교를 둔다.', 'S5', 'Key concepts 쪽', 'Instead of files, Speckle stores sets of objects in Models.', '원문확인'],
  ['C19', '스펙클 객체 그래프(2026.9 이전 판)에서 객체 id 는 내용 기반 해시이고, 큰 속성은 떼어 참조 ID 로 바꾸며, 같은 객체를 중복 없이 여러 번 참조한다. 판 기록은 referencedObject 로 뿌리 묶음을 가리킨다.', 'S6', 'Data schema concepts 쪽', '', '원문확인'],
  ['C20', '스펙클은 서버를 직접 띄워 쓸 수 있다고 적는다.', 'S5', 'Key concepts 쪽', '', '원문확인'],
  ['C21', '읽은 스펙클 문서 두 쪽에는 실시간 동시 편집이나 같은 객체 동시 수정의 처리 설명이 없다(판 단위 기록·비교·댓글만 있다).', 'S5', 'Key concepts, Data schema concepts 두 쪽 전체', '', '원문확인'],
  ['C22', 'PAS 1192·ISO 19650 은 정보를 모으고 관리하고 퍼뜨리는 공통 데이터 환경(CDE)을 요구하며, 정보 묶음은 작업 중 → 공유 → 출판을 거쳐 보관될 수 있고, 상태 사이를 옮길 때 합의된 승인 절차가 있어야 하며, 묶음마다 고유 ID 와 상태·개정·분류 속성을 단다.', 'S7', 'Introduction 절', '', '2차자료'],
  ['C23', 'BIM 과 블록체인을 분석한 논문은 블록체인이 BIM 모델 같은 큰 설계 파일을 저장하기에 본래 맞지 않는다고 쓰고, 모델을 IPFS 에 따로 두는 연구를 소개하며, 블록체인이 정말 필요한지 따져야 한다고 했다.', 'S12', '979쪽, 982쪽', 'blockchains are inherently unsuitable for storing large-sized design files like BIM models', '원문확인'],
  ['C24', 'PostgreSQL 의 행 보안 정책은 사용자마다 어떤 행을 읽고 고칠 수 있는지 제한한다. 표에 정책이 없으면 기본 거부로 아무 행도 보이지 않는다. 슈퍼유저와 BYPASSRLS 역할은 늘 우회하고, 표 소유자도 FORCE 를 걸지 않으면 우회한다.', 'S13', '5.10 절', 'If no policy exists for the table, a default-deny policy is used', '원문확인'],
  ['C25', '피그마 파일·폴더 권한은 보기·편집·소유자 셋이고, 파일은 들어 있는 폴더의 역할을 늘 물려받으며 파일마다 끌 수 없다.', 'S3', '권한 표, "Inherited user roles" 절', "Files always inherit user roles from the folder they're in", '원문확인'],
  ['C26', '피그마 커뮤니티에 파일을 올리면 스냅숏이 올라가고, 복제한 사람은 원본의 갱신·판 이력·댓글 없는 새 사본을 받는다. 새 판을 올려도 이미 복제된 사본은 바뀌지 않는다.', 'S4', '"Publish files", "Publish updates to a file" 절', 'Anyone who duplicates the file gets a new copy, without any updates', '원문확인'],
  ['C27', '웹 워커는 웹 앱의 메인 실행 스레드와 다른 배경 스레드에서 스크립트를 돌려 UI 스레드를 막지 않는다. 워커 안에서는 DOM 을 직접 다룰 수 없고, 주고받는 자료는 postMessage 로 복사된다.', 'S14', 'Concepts and usage 절', 'The data is copied rather than shared.', '원문확인'],
  ['C28', 'WebAssembly 는 여러 언어로 쓴 코드를 웹에서 원래에 가까운 속도로 돌리며, C·C++·Rust 의 컴파일 대상으로 설계되었다.', 'S15', '"What is WebAssembly?" 절', 'run code written in multiple languages on the web at near-native speed', '원문확인'],
  ['C29', `시험(같은 벽 동시 끌기, W5 x 6.0, A −1.0 / B +1.5): A 먼저 / B 먼저 도착일 때 W5 는 가 ${k1('가')} / ${k1('가', 'BA')}, 나 ${k1('나')} / ${k1('나', 'BA')}, 다 ${k1('다')} / ${k1('다', 'BA')}, 라 ${k1('라')} / ${k1('라', 'BA')}, 마 ${k1('마')} / ${k1('마', 'BA')} m 다. 가는 어느 순서에서도 두 사람의 자리(5.0, 7.5)가 아니다.`, 'S16', 'results.json rows (case K1)', '', '원문확인'],
  ['C30', '시험(다른 칸: A 가 W5 끌기, B 가 S2 이름을 서재로): 다섯 방식 × 두 순서 모두 W5 5.0, S2 "서재" 로 같다.', 'S16', 'results.json rows (case K2)', '', '원문확인'],
  ['C31', '시험(A 가 W5 지우기, B 가 W5 의 문 O1 옮기기): 모든 경우에 W5 가 지워지면 S1·S2 가 S3(60 ㎡)로 합쳐지고 O1 도 사라진다. A 가 먼저 붙는 가·나와 라(늘)에서는 B 의 15번 줄이 보류로 남고, B 가 먼저면 "숙주와 함께 지움" 알림이 뜬다. OT 는 A 먼저일 때 B 의 줄을 없애고, 잠금은 나중 쪽을 거절하며, B 가 먼저 쥐면 벽이 남고 문이 3.5 m 로 간다.', 'S16', 'results.json rows (case K3)', '', '원문확인'],
  ['C32', `시험: #105 편집 장면에 끌기 줄을 붙여 N 줄로 늘리고 처음부터 펼친 시간(Node 22, 이 기계 한 대, 세 번 중 가운데)은 ${T.map((t) => `${t.N}줄 ${t.ms} ms`).join(', ')} 이다.`, 'S16', 'results.json timing', '', '원문확인'],
  ['C33', `시험: OT 방식에서 A 사이트와 B 사이트의 기록은 줄 수와 Δ 가 다르지만(예: A 는 1줄, B 는 2줄), 펼친 결과는 서버 기록과 모두 같았다(${R.rows.filter((r) => r.sites).length} 경우 중 ${R.rows.filter((r) => r.sites?.converge).length}).`, 'S16', 'results.json rows[].sites', '', '원문확인'],
  ['C34', 'WebRTC 같은 P2P 연결도 처음 서로를 찾는 신호 서버와, 방화벽·NAT 를 넘지 못할 때의 중계 서버가 필요하다.', 'S20', '기억', '', '추정'],
  ['C35', '공개 블록체인은 거래마다 수수료가 들고 확정까지 수 초~수 분이 걸려, 끌기 한 번마다 줄이 생기는 편집의 순서 정하기에는 너무 느리다.', 'S20', '기억과 추론', '', '추정'],
  ['C36', '관리형 클라우드 DB·객체 저장소·상시 웹소켓 서버의 비용은 저장량·접속 수·켜 둔 시간에 따라 다달이 늘고, 설치형은 고객사마다 설치·판 올리기 비용이 따로 든다.', 'S20', '기억과 추론(가격표 확인 안 함)', '', '추정'],
  ['C37', 'ECMAScript 는 Math.sin 같은 함수를 구현마다 근사하도록 허용하므로, 브라우저와 서버의 엔진이 다르면 같은 기록에서 소수점 끝자리가 다른 결과가 날 수 있다.', 'S20', '기억(명세 원문 확인 안 함)', '', '추정'],
  ['C38', 'Revit 작업 공유는 중앙 모델과 각자의 로컬 사본을 두고, 요소를 고치려면 그 요소를 빌려(소유해) 잠그는 방식이다.', 'S20', '기억(제품 문서 확인 안 함)', '', '추정'],
  ['C39', '#105 의 끌기 줄은 벽 꼭짓점 자리 {ref, d} 의 d 에 Δ 를 더하는 상대 편집이고(D-076), 좌표로 굳히지 않는다. 같은 장면의 기준 상태에서 W5 는 x 6.0, 거실 36 ㎡ · 침실 24 ㎡ 다.', 'S19', 'replay.mjs VERBS.끌기, QLOG; results.json base', '', '원문확인'],
].map(([id, claim, source, locator, quote, grade]) => ({ id, claim, source, locator, quote, grade, verifier: source === 'S20' ? '' : source === 'S16' ? 'research #113' : 'research #113 (웹 문서 직접 열람)' }));

const tally = claims.reduce((t, c) => ((t[c.grade] = (t[c.grade] ?? 0) + 1), t), {});
const gradeLine = `원문확인 ${tally['원문확인'] ?? 0} / 2차자료 ${tally['2차자료'] ?? 0} / 추정 ${tally['추정'] ?? 0}`;

const data = {
  id: 'R-2026-12-24-collaboration-data',
  title: '협업과 데이터 위치 v0: 동시 편집 방식, 액션 기록과 맞추기, 권한 모델, 개발자에게 물을 것',
  date: '2026-12-24',
  dept: 'research',
  issue: 113,
  summary: [
    `같은 벽을 두 사람이 동시에 끈 시험(#105 장면)을 다섯 방식으로 돌렸다. Δ 를 그대로 붙이면 ${k1('가')} m 로 누구의 뜻도 아니고, 값 덮어쓰기(피그마 꼴)는 도착 순서, OT 는 우선순위, CRDT 는 도장이 승자를 정한다. 잠금은 나중 쪽을 거절한다(그림 2·3, 표 2).`,
    '추천 바탕: 서버가 번호를 매기는 중앙 순서 + 줄마다 기준 번호 + 같은 칸이면 나중 줄을 목표값으로 다시 적고 진 값은 충돌 목록에 보관·알림. 지우기 ↔ 문 옮기기 같은 뜻의 충돌은 어느 방식도 묻지 않는다(그림 4).',
    '데이터 자리: 클라우드 관계형 DB(기록 줄 덧붙이기) + 객체 저장소(스냅숏·파일)를 v0 으로. P2P 는 권한을 지킬 자리가 없고, 블록체인은 큰 모델과 끌기 속도에 맞지 않는다(표 3).',
    '권한 v0: 개인 갈래(작업 중) → 팀 기록(공유) → 확정 판(출판) → 보관, 공개는 판 붙은 사본(표 4, 그림 6). 계산은 메인 스레드를 비우고 워커·서버로(표 5, 그림 7). 개발자에게 물을 것 10, 결정 요청 넷(D-180~D-183, 가장 중요 D-180).',
    `주장 ${claims.length}개: ${gradeLine}. figma.com 의 멀티플레이어 원문 쪽은 접속 승인 시간 초과로 저자 사본을 읽었다.`,
  ],
  abstract: `원본이 액션 기록이고 직접 편집도 기록 끝에 붙는다면(ADR-0040, ADR-0047), 피그마 같은 동시 편집은 "같은 기록을 본 두 사람의 줄을 어떤 순서와 꼴로 붙이나" 라는 한 물음이 된다. 이 보고서는 #105 의 편집 장면을 그대로 가져와, 두 사람이 같은 벽을 반대로 끈 경우, 서로 다른 칸을 고친 경우, 한 사람이 벽을 지우고 다른 사람이 그 벽의 문을 옮긴 경우를 다섯 방식(중앙 순서, 값 덮어쓰기, OT, CRDT, 잠금)으로 합쳐 펼쳤다. 다른 칸은 모든 방식이 문제없이 합쳤다. 같은 칸에서는 #105 의 끌기가 Δ 를 적는 상대 편집이라, 순서만 정하면 두 Δ 가 더해져 누구도 그리지 않은 ${k1('가')} m 벽이 선다. 줄에 "기준 번호" 를 달아 같은 칸을 알아보고 나중 줄을 목표값으로 다시 적으면 피그마처럼 한 사람의 값이 남으며, 진 값은 오토머지처럼 충돌 목록에 보관해 보여 줄 수 있다. 지우기와 문 옮기기처럼 뜻이 부딪는 경우는 다섯 방식 모두 한 결과로 수렴했지만 아무도 사람에게 묻지 않았다. 데이터 자리는 피그마·스펙클·ISO 19650 의 공통 데이터 환경을 견주어 클라우드 관계형 DB 를 v0 으로 제안하고, 권한은 공통 데이터 환경의 네 상태에 우리 기록의 자리를 맞추어 개인·팀·확정·공개로 나눈다. 정할 것은 결정 요청 넷으로 남기고, 구현 쪽 물음 열 개를 개발자에게 넘긴다.`,
  questions: [
    '동시 편집 방식(중앙 서버 + 순서, OT, CRDT, 잠금)은 각각 액션 기록과 어떻게 맞나. 두 사람이 같은 벽을 동시에 끌면 무엇이 남나.',
    '데이터는 어디에 두나(클라우드 DB, P2P, 블록체인). 선택지와 비용, 피그마·스펙클·BIM 공통 데이터 환경(ISO 19650 CDE) 사례.',
    '팀 내부 자료와 커뮤니티 공개 자료를 나누는 권한 모델 v0 은 어떤 꼴인가(#107 지식 모듈과 함께).',
    '무거운 계산(다시 펼치기, 겹침, 평가)은 브라우저·서버·워커 중 어디서 하나.',
  ],
  sections: [
    {
      title: '1. 물음을 줄이기: 동시 편집은 기록에 줄을 붙이는 순서와 꼴의 문제다',
      body: [
        '원본이 액션 기록이라는 결정은 동시 편집의 물음을 좁힌다. ADR-0040 은 요소 목록을 기록에서 계산하는 파생값으로 두었고, 사람이 벽을 끄는 직접 편집도 액션 하나로 기록에 남긴다고 했다 [C1]. ADR-0047 은 그 줄이 늘 기록 끝에 붙고, 한 줄은 인자와 결과 칸으로 이뤄진다고 정하면서 이 꼴이 동시 편집의 바탕과 같다고 적었다 [C2]. 그래서 두 사람이 함께 일할 때 맞춰야 하는 것은 벽과 방이 아니라 기록 줄의 순서다.',
        { figure: 'F1' },
        '그림 1 이 이 보고서의 틀이다. 두 사람이 기록 1~13 을 똑같이 펼쳐 보다가 거의 같은 순간에 줄을 하나씩 만든다. 이때 각자 화면은 이미 자기 줄을 건 상태로 보이고, 공유 기록의 14·15번은 아직 비어 있다. **합치는 자리**, 곧 두 줄의 순서와 꼴을 정하는 규칙이 서버에 있으면 중앙 방식이고, 모두가 같은 규칙을 각자 돌리면 CRDT 방식이다. 이 보고서는 줄마다 그 사람이 본 마지막 번호를 **기준 번호**로 함께 보낸다고 가정했다. 기준 번호는 지금 기록 칸에 없는 것으로, 이 보고서의 제안이다.',
        '책임자는 12-21 메모에서 피그마 같은 협업을 "무조건" 요구했고, 데이터 동시성을 건축 산업의 중대한 문제로 짚었으며, ERP 는 빼고 클라우드 기반 DB 까지만 하자고 했다 [C4]. 아래 절들은 이 범위 안에서 방식을 견주고, 구현을 정하지 않고 선택지와 대가만 남긴다.',
      ],
    },
    {
      title: '2. 다섯 방식을 같은 벽에 돌려 보기',
      body: [
        '시험 장면은 #105 의 편집 장면 그대로다. 10 × 6 m 한 실을 축 2 위의 칸막이 W5(x 6.0)가 거실 36 ㎡ · 침실 24 ㎡ 로 나누고, W5 에 문 D1 이 걸려 있다. #105 의 끌기 줄은 벽 꼭짓점 자리의 d 에 Δ 를 더하는 상대 편집이다 [C39]. A 는 W5 를 −1.0 m(→ 5.0), B 는 +1.5 m(→ 7.5) 끌었다. collab.mjs 는 두 줄을 다섯 방식으로 합친 뒤 #105 의 replay.mjs 를 고치지 않고 불러 펼친다.',
        { h3: '다섯 방식' },
        '**중앙 순서**는 서버가 도착순으로 번호를 매겨 끝에 붙이는 방식이다(가). 피그마는 OT 도 참된 CRDT 도 아닌 이 계열이고, 서버가 중앙 권한이다 [C5]. 피그마는 같은 속성을 두 사람이 바꾸면 서버에 마지막으로 온 값을 남긴다 [C6]. 이것을 우리 기록에 옮긴 것이 **값 덮어쓰기**다(나). 같은 칸이면 서버가 나중 줄의 Δ 를 "지금 자리 → 그 사람이 놓은 자리" 로 다시 계산해 적는다. 피그마 클라이언트는 아직 확인받지 않은 자기 값과 부딪는 서버 값을 버려 깜박임을 막는다 [C7].',
        '**OT**(operational transformation)는 받은 연산을 이미 건 연산에 맞춰 변환해 거는 방식이다(다). 1989 년에 시작해 구글 독스에 쓰였고, 중앙 변환 서버를 두는 꼴이 많다 [C12]. 수렴 증명이 어렵다는 지적이 있다 [C13]. 시험에서는 같은 칸 끌기끼리는 우선순위(A 가 앞)로, 지워진 숙주에 걸린 편집은 없애는 것으로 변환했다. **CRDT** 는 서버 없이도 모든 사본이 같은 결과에 이르게 짠 자료 구조다(라). 오토머지는 같은 속성의 동시 변경에서 연산 ID(카운터, 동점이면 행위자)로 늘 같은 승자를 고르고 진 값을 충돌 목록에 남긴다 [C14]. 시험에서는 줄마다 도장 (램포트 14, 행위자)을 달아 도장 순으로 늘어놓았다. **잠금**은 누르는 순간 대상 요소(와 숙주, 거기 걸린 개구부)를 먼저 쥔 쪽만 줄을 붙이는 방식이다(마). BIM 작업 공유에서 요소를 빌리는 방식과 닮았다 [C38].',
        { figure: 'F2' },
        { figure: 'F3' },
        `결과는 그림 2·3 과 같다. 가는 두 Δ 가 더해져 W5 가 ${k1('가')} m 에 서고, 거실 39 ㎡ · 침실 21 ㎡ 로 아무도 그리지 않은 평면이 된다. 나·라는 B 의 7.5, 다·마는 A 의 5.0 이다. 도착 순서를 바꾸면 나는 A 로, 마는 B 로 뒤집히고, 가·다·라는 그대로다 [C29]. 서로 다른 칸을 고친 경우(A 끌기, B 실 이름)는 다섯 방식 모두 두 편집을 다 살렸다 [C30]. OT 에서 A 와 B 의 사이트 기록은 줄 수와 Δ 가 달랐지만 펼친 결과는 모두 같았다 [C33].`,
        { table: T1 },
        { table: T2 },
        '우리 말로 바꾸면, 상대 편집(Δ)을 순서만 정해 붙이는 것은 동시 편집에서 안전하지 않다. 이 문제는 방식이 아니라 줄의 꼴에서 온다. 기준 번호가 있으면 서버는 "B 가 본 13번 뒤에 같은 칸(W5.x)을 바꾼 줄이 이미 있다" 를 알 수 있고, 그때만 B 의 줄을 목표값으로 다시 적으면 된다. 같은 칸을 알아보는 방법이 생기면 나머지 방식의 차이는 "누가 이기나" 와 "진 쪽에 무엇을 보여 주나" 로 줄어든다.',
        { h3: '뜻이 부딪는 경우: 지우기와 문 옮기기' },
        { figure: 'F4' },
        '같은 칸이 아니어도 뜻이 부딪는다. A 가 W5 를 지우는 순간 B 가 W5 의 문을 옮기면, 모든 방식이 한 결과로 수렴하지만 결과는 대개 "문이 사라진 합친 실 S3" 이고 차이는 기록과 알림뿐이다 [C31]. 로컬 우선 소프트웨어 글도 CRDT 는 충돌 값을 남겨 앱이나 사람에게 맡긴다고 썼다 [C16]. 우리 해석으로는 이것이 동시성 규칙만으로 풀리지 않는 부분이다. #105 의 보류·알림은 이미 있으므로, 남의 줄 때문에 내 줄이 보류되거나 없어졌을 때 그 사람에게 "되살리기" 를 묻는 화면이 필요하다.',
      ],
    },
    {
      title: '3. 데이터는 어디에 두나',
      body: [
        '피그마는 문서마다 서버 프로세스를 띄워 그 문서의 순서를 정하고 [C8], 문서 밖의 자료(파일 목록, 댓글)는 Postgres 위의 실시간 조회 층 LiveGraph 로 보낸다 [C11]. 문서는 객체 ID → 속성 → 값의 맵이다 [C9]. 오프라인 편집은 다시 접속할 때 새 사본 위에 다시 거는 방식이다 [C10]. 우리 말로 바꾸면 피그마의 "값 맵" 자리에 우리는 "기록 줄 목록" 을 두는 셈이고, 문서마다 순서를 정하는 서버라는 뼈대는 그대로 쓸 수 있다.',
        '스펙클은 다른 극이다. 파일 대신 객체 묶음을 모델에 두고 바뀔 때마다 새 판을 만들며 [C18], 객체 id 는 내용 해시라 같은 객체는 중복 없이 참조된다 [C19]. 서버를 직접 띄울 수 있다 [C20]. 읽은 문서에는 실시간 동시 편집 설명이 없었다 [C21]. 스펙클의 판은 우리 기록의 "확정 판" 에 가깝고, 내용 해시는 #105 스냅숏의 지문과 같은 장치다.',
        'ISO 19650 의 **공통 데이터 환경**(CDE), 곧 프로젝트 정보를 모으고 관리하고 퍼뜨리는 한 자리는 정보 묶음을 작업 중 → 공유 → 출판 → 보관의 상태로 옮기고, 옮길 때마다 승인을 거친다 [C22]. 건설 쪽 관행은 실시간 편집이 아니라 묶음 단위 승인이다. 우리 기록에서는 상태를 "기록 번호 k 까지" 로 적을 수 있다(4절).',
        { figure: 'F5' },
        { table: T3 },
        '블록체인은 위변조 확인에는 쓸모가 있지만, BIM 같은 큰 설계 파일을 저장하기에 본래 맞지 않고 정말 필요한지부터 따져야 한다는 분석이 있다 [C23]. 끌기마다 줄이 생기는 우리 편집에 공개 사슬의 확정 지연을 걸기는 어렵다(추정) [C35]. P2P 는 서버 비용이 적지만 Yjs 도 직접 연결을 시연용으로 권하고 [C15], 신호·중계 서버가 따로 필요하다(추정) [C34]. 로컬 우선은 끊겨도 빠르게 편집하고 자료를 사용자가 갖는 장점이 크다 [C16, C17]. 다만 같은 칸 충돌을 앱이 풀어야 하고 모든 동사에 합치기 규칙이 필요하다.',
        '우리 분류에서는 v0 을 "클라우드 관계형 DB 에 기록 줄을 덧붙여 쌓고, 스냅숏과 내보낸 파일은 객체 저장소에" 로 두는 것이 책임자의 범위(클라우드 DB 까지)와 가장 가깝다 [C4]. 위변조 확인이 필요하면 블록체인 대신 줄마다 앞 줄 해시를 다는 해시 사슬로 같은 효과를 낼 수 있는지 개발자에게 묻는다(6절). 비용은 다달이 켜 두는 서버·DB 값과 접속 수에 따라 는다(추정) [C36].',
      ],
    },
    {
      title: '4. 권한 모델 v0: 개인·팀·확정·공개',
      body: [
        '권한은 CDE 의 네 상태에 우리 기록의 자리를 맞추면 단순해진다. **개인 갈래**는 팀 기록 k 번에서 갈라져 나만 줄을 붙이는 묶음이고, CDE 의 작업 중에 해당한다. "보이기" 는 그 묶음을 팀 기록 끝에 붙이는 일이라 2절의 동시 편집 규칙을 그대로 탄다. **확정 판**은 기록 1..k 와 모듈 판 잠금(ADR-0058)으로 정해지는 읽기 전용 스냅숏이다 [C3, C22].',
        { figure: 'F6' },
        { table: T4 },
        '팀 안의 역할은 피그마처럼 소유자·편집·보기 셋으로 시작하고, 파일은 폴더(팀)의 역할을 물려받는 꼴이 단순하다 [C25]. DB 쪽에서는 PostgreSQL 의 행 보안 정책으로 "이 팀의 행만" 을 강제할 수 있다. 정책이 없으면 기본 거부라 실수로 열리지 않지만, 표 소유자와 우회 역할은 따로 막아야 한다 [C24].',
        '공개 층은 팀 기록과 잇지 않는다. 피그마 커뮤니티는 올린 파일의 스냅숏을 두고, 가져간 사람은 원본의 갱신·이력·댓글이 없는 사본을 받으며, 원본이 새 판을 내도 사본은 바뀌지 않는다 [C26]. 이것은 ADR-0058 의 판 잠금과 같은 성질이다 [C3]. 우리 해석으로는 공개 모듈을 가져오는 일을 "판 잠금 한 줄" 로 적으면, 공개 쪽이 바뀌어도 팀의 기록은 같은 결과를 낸다. 공개 사본에서는 줄의 "누가" 를 올린 사람으로 바꿔 팀원의 이름이 새지 않게 한다.',
      ],
    },
    {
      title: '5. 무거운 계산은 어디서 하나',
      body: [
        '화면을 그리는 메인 스레드는 비워 두는 것이 원칙이다. 웹 워커는 메인 스레드와 다른 배경 스레드에서 스크립트를 돌려 UI 를 막지 않지만, DOM 을 직접 다루지 못하고 자료는 복사로 주고받는다 [C27]. 그래서 끌기 중 미리보기처럼 자주 도는 펼치기는 워커에서 하고, 바뀐 요소만 메인으로 보내는 꼴이 맞다. WebAssembly 는 C·C++·Rust 로 쓴 코드를 원래에 가까운 속도로 돌릴 수 있어, 엔진이 느려지면 옮겨 갈 자리다 [C28].',
        { figure: 'F7' },
        `시험 스크립트로 처음부터 펼치는 시간을 재 보니 13줄 ${T[0].ms} ms, 800줄 ${T.at(-1).ms} ms 였다 [C32]. 시험 스크립트는 끌기마다 면을 다시 계산하므로 엔진의 속도가 아니며, 줄이 늘수록 늘어난다는 꼴만 본다. 우리 해석으로는 #105 의 스냅숏(D-131)이 문서 열기를, 끝 줄만 펼치는 증분 계산이 끌기 미리보기를 맡아야 한다.`,
        { table: T5 },
        '서버와 브라우저가 같은 기록에서 같은 결과를 내야 동시 편집이 수렴한다. 그런데 삼각함수 같은 수학 함수는 실행 엔진마다 근사가 다를 수 있다(추정) [C37]. 같은 엔진 코드를 양쪽에서 돌리고, 결과를 반올림해 비교하는 규칙이 필요하다. 이것도 개발자에게 넘긴다.',
      ],
    },
    {
      title: '6. 개발자에게 물을 것',
      body: [
        '아래는 연구만으로 정할 수 없고 구현 경험이 필요한 물음이다. 각 물음은 이 보고서의 절과 근거를 단다 [C8, C15, C24, C37].',
        {
          list: [
            '문서 하나 = 서버 프로세스 하나(피그마 꼴)로 시작해도 되나. 한 문서의 동시 편집 인원과 기록 길이는 어디까지 버티나(2·3절, C8).',
            '기록 줄 저장을 Postgres 한 표(문서, 번호, 줄 JSON, 기준 번호, 누가, 시각)의 덧붙이기로 충분한가, 이벤트 저장 전용 DB 가 필요한가(3절).',
            '스냅숏(요소 목록 캐시)은 DB 의 JSON 열과 객체 저장소 중 어디에 두고, 문서를 열 때 "스냅숏 + 남은 줄" 을 서버와 브라우저 중 누가 펼치나(5절).',
            '오프라인을 어디까지 허용하나: 몇 분 끊김 뒤 다시 걸기(피그마 꼴)인가, 며칠 오프라인(로컬 우선·CRDT)인가(2·3절, C10, C15).',
            '같은 칸 감지에 쓸 "칸 주소"(W5.x 같은)를 동사마다 줄만 보고 뽑을 수 있나, 쪼개기·지우기처럼 펼쳐 봐야 아는 줄은 어떻게 하나(2절).',
            '엔진을 TypeScript 하나로 브라우저·서버에서 같이 돌릴지, Rust → WebAssembly 로 갈지. 수학 함수 근사 차이에서 결정성을 어떻게 지키나(5절, C37).',
            '팀 경계를 PostgreSQL 행 보안 정책으로 지킬지, 앱 서버에서만 막을지. 우회 역할 관리는(4절, C24).',
            '위변조 확인이 필요하면 블록체인 없이 줄마다 앞 줄 해시를 다는 해시 사슬로 충분한가(3절).',
            '고객 도면의 기밀: 저장 암호화로 충분한가, 종단간 암호화가 필요한가. 종단간이면 서버가 펼치기·IFC 내보내기를 못 하는 문제는 어떻게 하나(3·5절).',
            '공개 모듈의 배포: npm·깃허브 꼴(판 번호, 서명)의 바깥 저장소인가, 우리 DB 안의 공개 층인가(4절).',
          ],
        },
      ],
    },
  ],
  conclusion: [
    '첫째, 동시 편집의 난점은 방식보다 줄의 꼴에 있다. #105 의 끌기처럼 Δ 를 적는 줄을 순서만 정해 붙이면 두 사람 누구도 그리지 않은 벽이 선다. 그래서 우리에게는 줄마다 기준 번호를 달고 같은 칸을 알아보는 규칙이 먼저 필요하다. 그 위에서 v0 은 서버가 번호를 매기는 중앙 순서와 값 덮어쓰기(피그마 꼴)로 충분하고, 진 값은 충돌 목록에 남겨 보여 준다(D-180 추천).',
    '둘째, 데이터 자리는 클라우드 관계형 DB + 객체 저장소가 책임자의 범위와 맞고 기록과도 바로 맞는다. P2P 는 권한을 강제할 자리가 없고, 블록체인은 큰 모델과 끌기 속도에 맞지 않는다. 그래서 우리에게는 "기록 줄 = DB 행, 확정 판 = 기록 번호 + 판 잠금" 이라는 대응이 개발자와 이야기할 출발점이 된다(D-181).',
    '셋째, 권한은 CDE 의 네 상태(작업 중·공유·출판·보관)에 개인 갈래·팀 기록·확정 판·보관을 맞추고, 공개는 판 붙은 사본으로 분리하면 ADR-0058 의 판 잠금과 그대로 이어진다(D-182). 계산은 메인 스레드를 비우고 워커와 서버로 나눈다(D-183). 남은 일은 결과 칸의 새 ID 가 동시 편집에서 겹치는 문제와, 긴 기록의 펼치기 속도를 실제로 재는 일이다.',
  ],
  method: '카드 #113 본문, 책임자 메모(12-21), ADR-0040·0047·0058·0060, 12-23 저녁 회의록, ops/progress.md 의 research 절, #105 보고서(replay.mjs, results.json)를 읽었다. 같은 날 카드 #111·#112 의 보고서는 결정 번호와 용어를 맞추려고 훑었다. collab.mjs 는 #105 의 편집 장면(13줄)을 받아 두 사람의 편집 하나씩을 다섯 방식으로 합치고, #105 replay.mjs 를 고치지 않고 불러 펼친다. 세 경우 × 다섯 방식 × 두 도착 순서 = 30 번을 돌렸고, OT 는 두 사이트의 기록도 따로 펼쳐 수렴을 확인했다. 펼치기 시간은 끌기 줄을 붙여 13~800 줄로 늘려 Node 22 에서 쟀다. collab.test.mjs 가 수치를 npm test 에 넣는다. 외부 자료는 피그마 멀티플레이어 글(저자 사본)·LiveGraph 글·도움말 두 쪽, 스펙클 문서 두 쪽, NBS 의 CDE 해설, 로컬 우선 소프트웨어 글, 오토머지·Yjs 문서, OT 위키백과, BIM·블록체인 논문(ITcon 2022), PostgreSQL 5.10 절, MDN 웹 워커·WebAssembly 쪽을 웹에서 직접 열었다.',
  sources,
  claims,
  figures: F,
  limitations: [
    'figma.com 의 "How Figma\'s multiplayer technology works" 원문 쪽은 접속 승인 시간 초과로 열지 못해 저자(Evan Wallace) 사이트의 사본을 읽었다. ISO 19650 원문은 유료라 열지 않고 NBS 해설로 적었다(C22 2차자료).',
    'collab.mjs 는 서버도 CRDT 라이브러리도 아니다. 다섯 방식을 이 장면에 맞춘 최소 규칙으로 흉내 냈다. 같은 칸 감지는 W5.x·S2.name·O1.s 처럼 손으로 붙인 칸 주소로 했고, 동사마다 칸 주소를 뽑는 규칙은 만들지 않았다.',
    'OT 의 우선순위(A 가 앞), CRDT 의 행위자 순서(B 가 큼), 잠금 범위(요소 + 숙주 + 걸린 개구부)는 시험을 위한 선택이다. 다르게 고르면 승자가 바뀐다.',
    '쪼개기·합치기처럼 결과 칸에 새 ID 를 적는 줄이 동시에 생기면 ID 가 겹칠 수 있다(둘 다 S3). 이 시험은 한 사람만 새 ID 를 만드는 경우만 돌렸다.',
    '펼치기 시간은 이 기계 한 대에서 시험 스크립트로 잰 값이고, 브라우저·워커·서버의 실제 시간은 재지 않았다. 비용(C34~C36)은 가격표를 확인하지 않은 추정이다.',
    'Yjs 문서는 전체 텍스트판의 앞 100,000자만 읽었고, Y.Map 의 같은 키 동시 쓰기 규칙은 확인하지 못했다. Revit 작업 공유(C38)는 기억이다.',
    '결정 요청 번호 D-180~D-183 은 같은 시각에 도는 #114 와 겹칠 수 있어 회의에서 다시 매길 수 있다.',
  ],
  next: [
    '동시 편집 v1: 새 ID 와 결과 칸의 충돌. 두 사람이 같은 실을 동시에 쪼개거나 합칠 때 결과 칸의 새 ID(S3 등)가 겹치는 문제를 사람별 ID 공간·서버 발급·다시 이름 붙이기로 시험하고, 동사마다 "칸 주소" 를 뽑는 규칙 v0 을 만든다.',
    '펼치기 속도 측정 v0: 1천~1만 줄 기록에서 처음부터 펼치기, 스냅숏 + 남은 줄, 끝 줄 증분 펼치기의 시간을 Node 와 브라우저 워커에서 재고, 스냅숏 간격 N = 100(D-131 시험값)을 다시 본다.',
  ],
};
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('data.json', F.length, 'figures', claims.length, 'claims', gradeLine);
