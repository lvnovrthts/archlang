// #112 작업 화면과 조작 방식 v0: 계산 부분.
// 1. 작업 화면의 판(panel) 목록: 판마다 보이는 원본 칸과, 고칠 때 붙는 줄(PANELS).
// 2. 펜 표시 → 액션 줄 대응표 v0(PEN): 표시 종류 × 놓인 자리 × 뷰 → 줄. 동사는 #105·#106·#108·#110 시험 표기에 있는 것만 쓴다.
// 3. 무지개떡 손·펜 조작(TOUCH): #108 의 편집 여덟(EDITS)을 그대로 가져와 몸짓을 붙인다.
// 4. 겹친 질서의 프레임 고르기(OPTIONS, frameStroke): #106 의 두 건물 기록을 다시 펼친 기하 위에서 펜 선 하나를 네 규칙으로 맞춘다.
// 줄 표기는 시험 표기이고 스키마가 아니다.
import { replay, FISHER, JEWISH, voidsOf, P_PTS } from '../2026-12-21-axis-order-forms/log.mjs';
import { EDITS } from '../2026-12-23-diagram-view/diagram.mjs';

export const r2 = (x) => Math.round(x * 100) / 100;
const rad = (d) => (d * Math.PI) / 180;
const dir = (deg) => [Math.cos(rad(deg)), Math.sin(rad(deg))];
const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]];
const mul = (a, k) => [a[0] * k, a[1] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1];
const cross = (a, b) => a[0] * b[1] - a[1] * b[0];
export const angleOf = (a, b) => { const d = sub(b, a); return ((Math.atan2(d[1], d[0]) * 180) / Math.PI + 360) % 180; };

// ---------- 1. 판 목록 ----------
// shows: 보이는 원본 칸, edits: 고치면 기록에 붙는 것(또는 '고치지 않음'), basis: 근거 ADR·보고서
export const PANELS = [
  { id: 'P1', name: '기록 창', where: '아래 왼쪽', shows: '액션 기록 줄(기록 번호, 건 주체, 동사, 인자, 결과 칸)과 지금 펼친 위치', edits: '새 줄은 늘 끝에 붙는다. 앞 줄은 이 창에서 골라 인자를 고칠 때만 바뀌고, 뒤 줄을 다시 펼쳐 보류·알림을 보인다', basis: 'ADR-0040, ADR-0047(D-128), ADR-0053' },
  { id: 'P2', name: '질서 층', where: '왼쪽', shows: '질서 놓기 줄이 만든 격자·축·경로·레벨과 각 질서에 걸린 형식(계산 칸)', edits: '숨기기·잠그기는 화면 상태(줄 없음). 축을 끌면 옮기기, 새 질서는 격자 놓기·경로 놓기 줄', basis: 'ADR-0048(D-133, D-134), EL-X-grid, EL-X-axis' },
  { id: 'P3', name: '형식 기록', where: '오른쪽 위', shows: '형식 기록(이름, 범위, 액션 문장)과 걸린 질서, 결과구 판정', edits: '이름·범위를 고치면 정하기 줄. 문장을 고르면 기록 창의 그 줄로 간다', basis: 'ADR-0042, ADR-0048, ADR-0051' },
  { id: 'P4', name: '캔버스', where: '가운데', shows: '기록을 다시 펼친 상태(스냅숏, 파생)를 뷰 하나로 그림: 평면, 쌓기 단면(무지개떡), 버블', edits: '펜·손가락 조작이 줄 미리보기를 거쳐 끝에 붙는다(표 3·4)', basis: 'ADR-0047(D-131), ADR-0059, EL-X-view' },
  { id: 'P5', name: '줄 미리보기', where: '캔버스 위 띠', shows: '펜 표시가 만든 후보 줄(아직 기록 밖)과 읽어 주기 글', edits: '확인하면 줄 묶음이 끝에 붙고, 다른 해석을 고르면 후보가 바뀐다', basis: 'ADR-0060(D-170, D-171)' },
  { id: 'P6', name: '대화', where: '아래 오른쪽', shows: '사람 말과 번역 출력(줄 묶음, 되물음, 거절)', edits: '줄 묶음을 확인하면 끝에 붙는다. 되물음의 후보 줄을 누르면 그 줄이 붙는다', basis: 'ADR-0060' },
  { id: 'P7', name: '평가', where: '오른쪽 아래', shows: '값마다 층(거르기, 알림, 점수, 다양성 축)과 통과·미정·실패', edits: '값을 끌지 않는다. "요구로 걸기" 손잡이가 요구 줄을 붙인다', basis: 'ADR-0054, ADR-0059(D-168)' },
  { id: 'P8', name: '위 띠', where: '맨 위', shows: '설정 줄(단위, 허용 오차), 엔진·정의 판, 기록 길이, 뷰 고르기', edits: '설정을 고치면 설정 줄. 되돌리기는 끝 줄 빼기', basis: 'ADR-0047(D-130), ADR-0058' },
];

// ---------- 2. 펜 표시 → 액션 줄 ----------
// verb 가 null 이면 동사 없음. line 은 줄의 시험 표기. from 은 그 동사를 쓴 보고서.
export const PEN = [
  { mark: '곧은 선', at: '실 안, 두 벽 사이', view: '평면', verb: '벽 그리기', line: '벽 그리기 {벽: W6, 점: [끝1, 끝2]} (끝은 가까운 축에 붙임)', from: '#105, #110', note: '결과 칸에 쪼갬(왼쪽·오른쪽 실)' },
  { mark: '곧은 선', at: '층 띠 하나 안', view: '쌓기', verb: '범위 쪼개기', line: '범위 쪼개기 {범위: P1, x: 16}', from: '#108 E6', note: '' },
  { mark: '곧은 선', at: '매스를 끝에서 끝까지 가로지름', view: '쌓기·매스', verb: '덩어리 쪼개기', line: '덩어리 쪼개기 {덩어리: M1, x: 12}', from: '#108 E5', note: '테디의 자르기와 같은 꼴[C32]' },
  { mark: '곧은 선', at: '두 노드 사이', view: '버블', verb: '요구 변 놓기', line: '요구 변 놓기 {끝: [가게, 출입홀], 종류: ?}', from: '#108 source.json', note: '종류(통행·인접·시선)는 되물음' },
  { mark: '화살표', at: '벽에서 시작', view: '평면', verb: '끌기', line: '끌기 {벽: W5, Δ: [-1.2, 0]}', from: '#105, #110', note: 'Δ 는 축에 붙인 값' },
  { mark: '화살표', at: '문·창에서 시작, 벽을 따라', view: '평면', verb: '옮기기', line: '옮기기 {대상: O1, Δ: 1.5}', from: '#105', note: '' },
  { mark: '화살표', at: '층 띠의 옆 끝에서 안으로', view: '쌓기', verb: '변 옮기기', line: '변 옮기기 {덩어리: M1, 층: [7, 8], 변: 서, d: -4}', from: '#108 E4', note: '' },
  { mark: '화살표', at: '맨 위 층에서 위로', view: '쌓기', verb: '층 더하기', line: '층 더하기 {덩어리: M1, 수: 1}', from: '#108 E2', note: '층고를 말하지 않았으면 비우고 알림(D-170)' },
  { mark: '동그라미', at: '요소를 둘러쌈', view: '모두', verb: '(고르기)', line: '줄 없음. 고른 것은 화면 상태', from: '-', note: '다음 표시의 대상이 된다' },
  { mark: '닫힌 선', at: '빈 대지', view: '매스', verb: '덩어리 놓기', line: '덩어리 놓기 {덩어리: M2, 윤곽: [...]}', from: '#108 source.json', note: '둘 이상이면 이음 없음을 알림(ADR-0051)' },
  { mark: '닫힌 선', at: '층 띠 여럿에 걸침', view: '쌓기', verb: '비우기', line: '비우기 {덩어리: M1, 층: [2, 3], 윤곽: [4, 4, 10, 12]}', from: '#108 E7', note: '' },
  { mark: '용도 칩 + 문지르기', at: '층 띠', view: '쌓기', verb: '범위 쪼개기 + 정하기', line: '범위 쪼개기 {범위: P3, 층: 3} + 정하기 {대상: P3a, 칸: 용도, 값: 공공}', from: '#108 E1', note: 'D-166 줄임말' },
  { mark: '손글씨 낱말', at: '실 안', view: '평면', verb: '정하기', line: '정하기 {대상: S2, 칸: name, 값: 서재}', from: '#105, #110', note: '글씨를 읽는 일은 손글씨 인식기(바깥)에 맡김' },
  { mark: '손글씨 수', at: '요소 곁', view: '평면', verb: '정하기', line: '정하기 {대상: W5, 칸: thickness, 값: 0.25}', from: '#110', note: '어느 칸인지 모호하면 되물음' },
  { mark: '손글씨 문장', at: '아무 데', view: '모두', verb: '(번역)', line: '번역 계약 출력: 줄 묶음 · 되물음 · 거절', from: '#110', note: '그린 자리의 요소가 대상 후보가 된다' },
  { mark: '낙서(덧칠)', at: '요소 위', view: '평면', verb: '지우기', line: '지우기 {대상: W5}', from: '#105', note: '테디의 낙서 판정[C33]. 결과 칸에 합침' },
  { mark: '낙서(덧칠)', at: '층 띠 위', view: '쌓기', verb: '층 덜기', line: '층 덜기 {덩어리: M1, 층: 2}', from: '#108 E3', note: '' },
  { mark: '벽 위 짧은 두 획', at: '벽 위', view: '평면', verb: '뚫기', line: '뚫기 {개구부: O3, 숙주: W2, from: 3A, s: 2, 채움: ?}', from: '#105, #110', note: '문·창은 되물음' },
  { mark: '굽은 화살표(돌림)', at: '실·매스 위', view: '평면', verb: null, line: '동사 없음. 격자 놓기(돌린 국소 격자) + 다시 놓기로 펼칠 줄임말 후보', from: 'ADR-0048', note: 'D-178' },
  { mark: '구름·물음표', at: '아무 데', view: '모두', verb: null, line: '동사 없음. 모델을 바꾸지 않는 메모', from: '-', note: 'D-178' },
];

// ---------- 3. 무지개떡 손·펜 조작 ----------
export const fmtLine = (l) => `${l.동사} {${Object.entries(l.인자).map(([k, v]) => `${k}: ${Array.isArray(v) ? `[${v.join(', ')}]` : v}`).join(', ')}}`;
const E = Object.fromEntries(EDITS.map((e) => [e.id, e]));
export const TOUCH = [
  { id: 'T0', act: '층 고르기', hand: '손가락 한 번 누르기', edit: null, lines: [], note: '줄 없음. 고른 층이 띠로 밝아지고 기록 창은 그 범위를 만든 줄(16)을 가리킨다' },
  { id: 'T1', act: '용도 칠하기', hand: '왼손으로 용도 칩, 펜으로 층 띠 문지르기', edit: 'E1' },
  { id: 'T2', act: '경계 끌기(흐리기)', hand: '펜으로 층 사이 경계선을 위로 끌기', edit: 'E8' },
  { id: 'T3', act: '한 층 안에서 나누기', hand: '펜으로 층 띠 안에 세로 선 → 칠하기', edit: 'E6' },
  { id: 'T4', act: '층 더하기', hand: '손가락으로 맨 위 띠를 위로 끌기', edit: 'E2' },
  { id: 'T5', act: '층 덜기', hand: '펜으로 층 띠 위에 낙서', edit: 'E3' },
  { id: 'T6', act: '위쪽 줄이기', hand: '펜 화살표를 층 띠 옆 끝에서 안으로', edit: 'E4' },
  { id: 'T7', act: '매스 쪼개기', hand: '펜으로 매스를 끝에서 끝까지 가로지르는 선', edit: 'E5' },
  { id: 'T8', act: '여러 층 비우기', hand: '펜으로 여러 띠에 걸친 닫힌 선', edit: 'E7' },
].map((t) => (t.edit ? { ...t, lines: E[t.edit].lines.map(fmtLine), note: E[t.edit].name } : t));

// 매스 스케치: 하나 / 여럿 / 칼선. 윤곽은 [x0, y0, x1, y1] (#108 덩어리 놓기 꼴)
export const SKETCH = [
  { id: 'K1', title: '닫힌 선 하나', boxes: [[0, 0, 24, 16]], lines: ['덩어리 놓기 {덩어리: M1, 윤곽: [0, 0, 24, 16]}'], note: '' },
  { id: 'K2', title: '닫힌 선 둘', boxes: [[0, 0, 12, 16], [16, 2, 26, 12]], lines: ['덩어리 놓기 {덩어리: M1, 윤곽: [0, 0, 12, 16]}', '덩어리 놓기 {덩어리: M2, 윤곽: [16, 2, 26, 12]}'], note: '알림: 매스 둘, 이음 없음(ADR-0051)' },
  { id: 'K3', title: '하나 + 칼선', boxes: [[0, 0, 24, 16]], cut: 12, lines: ['덩어리 놓기 {덩어리: M1, 윤곽: [0, 0, 24, 16]}', '덩어리 쪼개기 {덩어리: M1, x: 12}'], note: '' },
];

// ---------- 4. 겹친 질서의 프레임 고르기 ----------
export const OPTIONS = [
  { id: '가', name: '나중 질서가 이김', rule: '펜 선이 닿은 질서 가운데 기록에서 가장 늦게 놓인 것 하나로 선 전체를 맞춘다' },
  { id: '나', name: '공간의 국소 격자(C′)', rule: '선을 공간마다 나눠 그 공간의 격자로 맞춘다. 교차로 겹친 칸은 어느 격자인지 정하지 못한다(미정)' },
  { id: '다', name: '사람이 지정', rule: '사람이 질서 칩으로 고른 하나로 선 전체를 맞춘다' },
  { id: '라', name: '전이 구역', rule: '겹친 칸 밖은 (나)처럼 맞추고, 겹친 칸 안은 맞추지 않고 두 끝을 곧게 잇는다' },
];

// 선분과 볼록 다각형 경계의 첫 교차(p 에서 d 방향, t>0)
function firstHit(p, d, poly) {
  let best = Infinity;
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i], b = poly[(i + 1) % poly.length], e = sub(b, a), den = cross(d, e);
    if (Math.abs(den) < 1e-12) continue;
    const w = sub(a, p), t = cross(w, e) / den, s = cross(w, d) / den;
    if (t > 1e-9 && s >= -1e-9 && s <= 1 + 1e-9) best = Math.min(best, t);
  }
  return best;
}
// 방향 θ(0~180) 에 가장 가까운 격자 방향(각 a 와 a+90 중)
export function nearestDir(theta, a) {
  const c = [a, a + 90].map((x) => ((x % 180) + 180) % 180);
  const diff = (x) => { const d = Math.abs(x - theta) % 180; return Math.min(d, 180 - d); };
  return diff(c[0]) <= diff(c[1]) ? c[0] : c[1];
}
// 선 a→b 를 각 φ 로, 가운데점을 지나게 맞추고 a·b 를 그 선에 내린다(방향만 맞춘다, 자리는 펜대로)
function aligned(a, b, phi) {
  const m = mul(add(a, b), 0.5); let u = dir(phi);
  if (dot(u, sub(b, a)) < 0) u = mul(u, -1);
  return [add(m, mul(u, dot(sub(a, m), u))), add(m, mul(u, dot(sub(b, m), u)))];
}
// 한 끝(p)에서 그 공간의 격자 방향으로, 상대 공간의 경계에 닿을 때까지
function towards(p, q, phi, other) {
  let u = dir(phi);
  if (dot(u, sub(q, p)) < 0) u = mul(u, -1);
  const t = firstHit(p, u, other);
  return Number.isFinite(t) ? add(p, mul(u, t)) : null;
}

// scene: { stroke:[a,b], A:{id, angle, poly, n}, B:{id, angle, poly, n}, mode:'교차'|'덮기', person } — A 는 a 쪽 공간, n 은 기록에서 놓인 순서
export function frameStroke(option, sc) {
  const [a, b] = sc.stroke, th = angleOf(a, b);
  const later = sc.A.n > sc.B.n ? sc.A : sc.B;
  const whole = (g) => ({ frame: g.id, phi: nearestDir(th, g.angle), segs: [aligned(a, b, nearestDir(th, g.angle))], gap: null });
  if (option === '가') return { ...whole(later), why: `${later.id} 가 더 늦게 놓였다` };
  if (option === '다') return { ...whole(sc.person === sc.A.id ? sc.A : sc.B), why: `사람이 ${sc.person} 를 골랐다` };
  const pa = nearestDir(th, sc.A.angle), pb = nearestDir(th, sc.B.angle);
  const ea = towards(a, b, pa, sc.B.poly), eb = towards(b, a, pb, sc.A.poly);
  if (!ea || !eb) throw new Error('끝 선이 상대 공간에 닿지 않는다');
  const segs = [[a, ea], [eb, b]];
  if (option === '나') {
    if (sc.mode === '덮기') return { frame: `${sc.A.id}/${sc.B.id}`, segs: [...segs, [ea, eb]], gap: null, why: '덮기면 위 공간이 정한다' };
    return { frame: `${sc.A.id}/${sc.B.id}`, segs, gap: [ea, eb], why: '교차로 겹친 칸은 두 공간 모두의 것이다' };
  }
  if (option === '라') return { frame: `${sc.A.id}/전이/${sc.B.id}`, segs, bridge: [ea, eb], gap: null, why: '겹친 칸은 어느 격자에도 맞추지 않는다' };
  throw new Error(`모르는 선택지 ${option}`);
}

// ---- #106 두 건물의 장면 ----
const F = replay(FISHER), J = replay(JEWISH);
export const fisherState = F, jewishState = J;
const seqOf = (log, sid) => log.findIndex((s) => s.id === sid);
// 피셔: 침실동 S1(G1, 0°, F1) 에서 거실동 S2(G2, 45°, F3) 로 현관 겹침을 지나는 칸막이 선
export const FISHER_SCENE = {
  building: '피셔 하우스', mode: '교차', person: 'G1',
  stroke: [[4.0, 5.0], [5.6, 9.6]],
  A: { id: 'G1', angle: F.grids.G1.angle, poly: F.spaces.S1.polys[0], n: seqOf(FISHER, 'F1'), space: 'S1 침실동' },
  B: { id: 'G2', angle: F.grids.G2.angle, poly: F.spaces.S2.polys[0], n: seqOf(FISHER, 'F3'), space: 'S2 거실동' },
  overlap: F.spaces['S2∩S1'].polys[0], window: [2, 4.5, 8, 10.5],
};
// 유대인 박물관: 띠 B(경로 P 의 둘째 토막, J1) 위에서 빈칸 줄 L(G4, 0°, J4) 을 가로지르는 선.
const seg = [P_PTS[1], P_PTS[2]];
const segAngle = (Math.atan2(seg[1][1] - seg[0][1], seg[1][0] - seg[0][0]) * 180) / Math.PI;
const BQ = J.spaces.B.quads[1]; // 둘째 토막의 띠 사각형
export const JEWISH_SCENE = {
  building: '유대인 박물관', mode: '교차', person: 'P',
  stroke: [[36, 9], [31, -9]],
  // 위·아래 두 끝은 모두 띠 안이고, 가운데가 빈칸(띠 ∩ 줄)을 지난다. "상대 공간"은 줄 L 이다.
  A: { id: 'P', angle: segAngle, poly: [[-8, -2], [158, -2], [158, 2], [-8, 2]], n: seqOf(JEWISH, 'J1'), space: '띠 B' },
  B: { id: 'G4', angle: J.grids.G4.angle, poly: [[-8, -2], [158, -2], [158, 2], [-8, 2]], n: seqOf(JEWISH, 'J4'), space: '빈칸 줄 L' },
  bandQuad: BQ, overlap: voidsOf(J)[1], window: [20, -13, 46, 13],
};
// 유대인 박물관은 선의 두 끝이 모두 띠(P)에 있고 가운데만 줄(G4)과 겹친다. 끝마다 P 로 맞추고 줄 경계에서 멈춘다.
export function frameJewish(option, sc = JEWISH_SCENE) {
  const [a, b] = sc.stroke, th = angleOf(a, b);
  if (option === '가') { const g = sc.A.n > sc.B.n ? sc.A : sc.B; return { frame: g.id, phi: nearestDir(th, g.angle), segs: [aligned(a, b, nearestDir(th, g.angle))], gap: null, why: `${g.id} 가 더 늦게 놓였다` }; }
  if (option === '다') { const g = sc.person === sc.A.id ? sc.A : sc.B; return { frame: g.id, phi: nearestDir(th, g.angle), segs: [aligned(a, b, nearestDir(th, g.angle))], gap: null, why: `사람이 ${g.id} 를 골랐다` }; }
  const pa = nearestDir(th, sc.A.angle);
  const ea = towards(a, b, pa, sc.B.poly), eb = towards(b, a, pa, sc.B.poly);
  const segs = [[a, ea], [eb, b]];
  if (option === '나') return { frame: `${sc.A.id}/?/${sc.A.id}`, segs, gap: [ea, eb], why: '교차로 겹친 빈칸은 띠와 줄 모두의 것이다' };
  if (option === '라') return { frame: `${sc.A.id}/전이/${sc.A.id}`, segs, bridge: [ea, eb], gap: null, why: '빈칸은 어느 격자에도 맞추지 않는다' };
  throw new Error(`모르는 선택지 ${option}`);
}
export const runFisher = (o) => frameStroke(o, FISHER_SCENE);
export const runJewish = (o) => frameJewish(o);

// 결과를 한 줄 꼴로: 고른 질서와 선 조각의 각
export function summarize(res) {
  const angs = res.segs.map(([p, q]) => r2(angleOf(p, q)));
  return { frame: res.frame, angles: angs, gap: !!res.gap, bridge: !!res.bridge, why: res.why };
}
