// #104 도판 생성. graph.mjs 의 데이터에서 SVG 폴리곤 도형을 만든다. 좌표는 m, y 위쪽이 +.
import { BUILDINGS, HOSPITAL, AIRPORT, SCHOOL, OUT, FIELDS, WARD, KINDS, kindCount, testHospital, runTest } from './graph.mjs';

const r2 = (x) => Math.round(x * 100) / 100;
const T = (at, text, o = {}) => ({ kind: 'text', at: at.map(r2), text, size: o.size ?? 's', anchor: o.anchor ?? 'middle', role: o.role ?? 'note' });
const box = (cx, cy, w, h, role = 'mass', label) => ({ kind: 'polygon', points: [[cx - w / 2, cy - h / 2], [cx + w / 2, cy - h / 2], [cx + w / 2, cy + h / 2], [cx - w / 2, cy + h / 2]].map((p) => p.map(r2)), role, ...(label ? { label } : {}) });
const rect = (x0, y0, x1, y1, role = 'mass') => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((p) => p.map(r2)), role });
const line = (pts, role = 'note') => ({ kind: 'polyline', points: pts.map((p) => p.map(r2)), role });
const arrow = (pts, role = 'note', text, textAt) => ({ kind: 'arrow', points: pts.map((p) => p.map(r2)), role, ...(text ? { text } : {}), ...(textAt ? { textAt: textAt.map(r2) } : {}) });

// 상자 가장자리에서 끊은 선분: 중심 a → 중심 b, 상자 반폭 hw, 반높이 hh
function clip(a, b, hw, hh) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  const t = Math.min(dx ? hw / Math.abs(dx) : Infinity, dy ? hh / Math.abs(dy) : Infinity);
  return [[a[0] + dx * t, a[1] + dy * t], [b[0] - dx * t, b[1] - dy * t]];
}

// ---------- F1 세 건물의 묶음 그래프 ----------
const SHORT = { 진단: '진단', 수술: '수술·중환자', 입구: '입구·로비', 공급: '공급·주방', 하역: '하역·폐기', 출발로비: '출발 로비', 게이트: '탑승 구역', 수하물: '수하물 처리', 운영: '항공사 운영', 입국: '입국심사', 수취: '수하물 수취', 도착홀: '도착 홀', 커브: '도로변', 검색: '보안검색', 상업: '상업', 현관: '현관·행정', 교실: '일반 교실', 과학: '과학실', 강당: '강당', 식당: '식당·주방', 체육: '체육관', 도서: '도서실', 교무: '교직원실', 외래: '외래', 응급: '응급', 병동: '병동', 관리: '관리', 영안: '영안실' };
const POS = {
  H: { 외래: [9.5, 11.5], 진단: [16, 11.5], 응급: [22.5, 11.5], 입구: [3, 7.5], 병동: [9.5, 7.5], 수술: [16, 7.5], 관리: [22.5, 7.5], 영안: [3, 2.6], 공급: [9.5, 1.8], 하역: [16, 1.8] },
  A: { 커브: [3, 11.5], 출발로비: [9.5, 11.5], 검색: [16, 11.5], 게이트: [22.5, 11.5], 운영: [29, 11.5], 수하물: [9.5, 6.5], 입국: [22.5, 6.5], 상업: [29, 6.5], 도착홀: [3, 1.8], 수취: [16, 1.8] },
  S: { 교무: [9.5, 11.5], 과학: [16, 11.5], 강당: [22.5, 11.5], 현관: [3, 6.5], 교실: [16, 6.5], 식당: [29, 6.5], 도서: [9.5, 1.8], 체육: [22.5, 1.8] },
};
const BW = 5, BH = 2.4;
const LAB = { 통과금지: '통과×', 흐름분리: '분리', 시선: '안 보임' };
const KROLE = { 통행: 'note', 인접: 'beyond', 가까움: 'axis' };
function buildingShapes(b, dy) {
  const P = Object.fromEntries(Object.entries(POS[b.id]).map(([k, [x, y]]) => [k, [x, y + dy]]));
  const S = [];
  // 선: 같은 짝은 하나로 합친다. 금지가 있으면 파란 선 + 이름, 물건은 화살표, 나머지는 종류별 선. 외부·자기 자신 선은 그리지 않는다(캡션)
  const pairs = new Map();
  for (const x of b.edges) {
    if (x.a === OUT || x.b === OUT || x.a === x.b) continue;
    const k = [x.a, x.b].sort().join('|');
    if (!pairs.has(k)) pairs.set(k, { a: x.a, b: x.b, kinds: [] });
    pairs.get(k).kinds.push(x);
  }
  for (const { a, b: bb, kinds } of pairs.values()) {
    const ban = kinds.find((x) => x.str === '금지');
    const goods = kinds.find((x) => x.kind === '물건');
    if (a === '도착홀' && bb === '게이트') {
      S.push(line([[3, 0.6 + dy], [3, 0.2 + dy], [25.8, 0.2 + dy], [25.8, 9.6 + dy], [25.0, 10.3 + dy]], 'accent'));
      S.push(T([26.0, 4.0 + dy], LAB[ban.kind], { role: 'accent', anchor: 'start' }));
      continue;
    }
    const [p, q] = clip(P[goods ? goods.a : a], P[goods ? goods.b : bb], BW / 2, BH / 2);
    if (ban) {
      S.push(line([p, q], 'accent'));
      const flat = Math.abs(p[1] - q[1]) < 0.01;
      const at = flat ? [(p[0] + q[0]) / 2, p[1] - 1.55] : [p[0] + (q[0] - p[0]) * 0.45 + 0.25, p[1] + (q[1] - p[1]) * 0.45 + 0.2];
      S.push(T(at, LAB[ban.kind] + (goods ? '·물건' : ''), { role: 'accent', anchor: flat ? 'middle' : 'start' }));
    } else if (goods) S.push(arrow([p, q], 'note'));
    else S.push(line([p, q], KROLE[kinds[0].kind]));
  }
  for (const cl of b.clusters) {
    const [x, y] = P[cl.id];
    S.push({ ...box(x, y, BW, BH, cl.type96 ? 'zone' : 'mass', SHORT[cl.id] || cl.name), labelAt: [x, r2(y + 0.45)] });
    S.push(T([x, y - 0.6], cl.type96 ? `→ ${cl.type96.replace('공항 여객터미널', '공항 터미널')}` : '유형 없음', { role: cl.type96 ? 'accent' : 'ghost' }));
  }
  S.push(T([0.4, 13.6 + dy], `(${{ H: 'a', A: 'b', S: 'c' }[b.id]}) ${b.name}`, { size: 'l', anchor: 'start' }));
  return S;
}
export const F1 = {
  id: 'F1', view: 'diagram', wide: true, width: 32, height: 43.6,
  caption: '세 건물의 묶음 그래프. 파란 상자는 #96 목록의 유형 이름이 붙는 묶음(상자 안 → 유형 이름), 회색 상자는 이름이 붙지 않는 묶음이다. 옅은 실선은 통행, 짙은 실선은 인접, 1점쇄선은 가까움, 화살표는 물건, 파란 선은 금지(통과×, 분리, 안 보임)다. 같은 짝에 선이 여럿이면 하나만 그렸다. 외부와의 선과 묶음 안의 선(예: 학교 배식대–식당, 과학 준비실–실험실)은 표 1 에만 적었다. (a) 종합병원: 묶음 열 가운데 다섯이 이름 없음(응급·진단·수술·관리·입구) [C1~C8]. (b) 공항 여객터미널: 다섯이 이름 없음이고 그중 보안검색·입국심사는 방이 아니라 확인 문이 넓어진 것이다 [C20~C25]. (c) 중·고등학교: 여덟 가운데 둘(현관·행정, 교직원실)만 이름 없음 [C30~C33]. 묶음과 선은 이 보고서가 기준의 서술에서 재구성했다.',
  shapes: [...buildingShapes(HOSPITAL, 29.4), ...buildingShapes(AIRPORT, 14.7), ...buildingShapes(SCHOOL, 0)],
};

// ---------- F2 요구사항 칸 목록: 숫자/말 × 판정 ----------
const COLS = ['됨', '기술자', '못함'];
const COLNAME = { 됨: '지금 됨', 기술자: '기술자가 더 필요', 못함: '못 함' };
const shapesF2 = [];
COLS.forEach((j, ci) => {
  const x0 = 3.2 + ci * 8.2;
  shapesF2.push(T([x0 + 4, 19.3], COLNAME[j], { size: 'l', role: j === '됨' ? 'accent' : 'note' }));
  ['숫자', '말'].forEach((form, ri) => {
    const y1 = ri === 0 ? 18.4 : 9.0, y0 = ri === 0 ? 9.4 : 0.2;
    shapesF2.push(rect(x0, y0, x0 + 8, y1, j === '됨' ? 'zone' : j === '기술자' ? 'ghost' : 'mass'));
    const items = FIELDS.filter((f) => f[2] === form && f[4] === j);
    items.forEach((f, k) => shapesF2.push(T([x0 + 0.4, y1 - 0.9 - k * 1.25], f[0], { anchor: 'start' })));
    shapesF2.push(T([x0 + 7.6, y0 + 0.6], `${items.length}칸`, { anchor: 'end', role: 'ghost' }));
  });
});
shapesF2.push(T([1.5, 13.9], '숫자', { size: 'l' }), T([1.5, 4.6], '말', { size: 'l' }));
export const F2 = {
  id: 'F2', view: 'diagram', wide: true, width: 28, height: 20,
  caption: `요구사항 칸 목록 v0(표 3)의 ${FIELDS.length}칸을 두 축에 놓았다. 가로는 도면에서 판정할 수 있는가(지금 됨 / 기술자가 더 필요 / 못 함), 세로는 기준이 그 칸을 숫자로 적는가 말로 적는가다. 숫자로 적힌 칸은 소음·차음·잔향·환기·공기질·온도처럼 재료와 설비가 정하는 값에 몰려 "못 함" 에 있고, 말로 적힌 칸은 통과 금지·흐름 분리·관찰처럼 방 사이의 관계라 "기술자" 에 있다 [C2~C5, C10~C17, C35~C37]. 판정 칸은 이 보고서의 판단이다.`,
  shapes: shapesF2,
};

// ---------- F3 병동을 방까지: 같은 축척의 면적 정사각형 ----------
const shapesF3 = [];
// (a) 1인실 19.0㎡ 를 정사각형으로, 침대 둘레 여유 3.6 × 3.7 m 를 넣어 본다
const s1 = Math.sqrt(19.0), en = Math.sqrt(4.5);
const ax = 1.6, ay = 21.6;
shapesF3.push(rect(ax, ay, ax + s1, ay + s1, 'space'), line([[ax, ay], [ax + s1, ay], [ax + s1, ay + s1], [ax, ay + s1], [ax, ay]], 'beyond'));
shapesF3.push(rect(ax + 0.38, ay + 0.33, ax + 0.38 + 3.6, ay + 0.33 + 3.7, 'zone'));
shapesF3.push(rect(ax + s1, ay + s1 - en, ax + s1 + en, ay + s1, 'mass'));
shapesF3.push({ kind: 'dim', points: [[ax + 0.38, ay + 0.33], [ax + 3.98, ay + 0.33]], offset: -1.0, text: '3.6' }, { kind: 'dim', points: [[ax + 0.38, ay + 0.33], [ax + 0.38, ay + 4.03]], offset: 1.0, text: '3.7' });
shapesF3.push(T([ax + 2.2, ay + 2.2], '침대 여유'), T([ax + s1 + en / 2, ay + s1 + 0.6], '샤워 4.5'), T([0.4, 30.9], '(a) 1인실 19.0 + 샤워 4.5㎡', { size: 'l', anchor: 'start' }));
// (b) 4인실 64.0㎡ 에 침대 여유 넷
const s4 = 8.0, bx = 14.4, by = 21.6;
shapesF3.push(rect(bx, by, bx + s4, by + s4, 'space'), line([[bx, by], [bx + s4, by], [bx + s4, by + s4], [bx, by + s4], [bx, by]], 'beyond'));
for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) shapesF3.push(rect(bx + 0.27 + i * 3.86, by + 0.2 + j * 3.9, bx + 0.27 + i * 3.86 + 3.6, by + 0.2 + j * 3.9 + 3.7, 'zone'));
shapesF3.push(T([bx - 0.4, 30.9], '(b) 4인실 64.0㎡(8 × 8 로 봄)', { size: 'l', anchor: 'start' }), T([bx + s4 + 0.4, by + 4], '여유 넷 = 53.3㎡', { anchor: 'start' }));
// (c) 지원실: 한 개 면적 정사각형을 여섯 칸 격자에
const sup = WARD.filter((w) => w[2] != null && !/^(1인실|4인실)/.test(w[0])).sort((a, b) => b[2] - a[2]);
const short = (n) => n.replace(/\(.*\)/, '').replace('·간이 주방', '').replace(' 보관·준비', '').replace('직원 ', '').replace('병동 ', '').replace(' 도구실', '').replace(' 물품실', '').replace(' 대기실', ' 대기');
sup.forEach((w, i) => {
  const col = i % 6, row = Math.floor(i / 6);
  const x0 = 0.6 + col * 5.6, y0 = 13.4 - row * 6.2, sd = Math.sqrt(w[2]);
  shapesF3.push(rect(x0, y0, x0 + sd, y0 + sd, /오물|청결|처분/.test(w[0]) ? 'zone' : 'mass'));
  shapesF3.push(T([x0, y0 - 0.6], `${short(w[0])}${w[1] > 1 ? ` ×${w[1]}` : ''} ${w[2]}`, { anchor: 'start' }));
});
shapesF3.push(T([0.4, 19.4], '(c) 지원실, 한 개 면적(㎡)', { size: 'l', anchor: 'start' }));
export const F3 = {
  id: 'F3', view: 'plan', wide: true, width: 34, height: 31.8,
  caption: '병동 하나(24병상, 1인실 20 + 4인실 1, 1인실 83%)를 방까지 펼친 것을 같은 축척의 정사각형으로 그렸다. 실제 평면이 아니라 면적을 정사각형으로 바꾼 개념도다. (a) 1인실 19.0㎡ 에 침대 둘레 여유 3.6 × 3.7 m(파랑)를 넣으면 들어간다. (b) 4인실 64.0㎡ 에 여유 넷(53.3㎡)이 8 × 8 m 안에 들어간다. 이처럼 "최소 치수" 칸은 면적만으로는 판정되지 않고 면 안에 사각형이 들어가는지를 봐야 한다. (c) 지원실은 한 개 면적의 정사각형이고, 파랑은 물건이 드나드는 방(청결 물품실·오물실·처분 대기실)이다. 숫자는 잉글랜드 HBN 04-01(2013) 의 예시 일정이다 [C9, C10, C12]. 4인실이 있으므로 처치실이 들어간다 [C10].',
  shapes: shapesF3,
};

// ---------- F4 두 층위 사이의 규칙 ----------
const shapesF4 = [];
const RW = 3.6, RH = 1.8;
const cl = (x0, x1, y0, name, rooms) => {
  shapesF4.push(rect(x0, y0, x1, y0 + 5, 'ghost'), T([(x0 + x1) / 2, y0 + 4.2], name));
  return rooms.map((rm, i) => { const c = [x0 + 0.6 + RW / 2 + i * 4.1, y0 + 2]; shapesF4.push(box(c[0], c[1], RW, RH, 'mass', rm)); return c; });
};
// (a) 필수 = 어느 하나
const ra = cl(0.4, 13.4, 23, '외래', ['대기', '진료', '처치']); const rb = cl(16.4, 29.4, 23, '진단', ['영상', '검사', '판독']);
shapesF4.push(line([[ra[2][0] + RW / 2, 25], [rb[0][0] - RW / 2, 25]], 'accent'), T([14.9, 26.0], '문 하나', { role: 'accent' }));
shapesF4.push(T([0.4, 29.3], '(a) 필수 → 어느 한 짝이면 된다(∃)', { size: 'l', anchor: 'start' }));
// (b) 금지 = 모두
const rc = cl(0.4, 13.4, 12, '병동', ['병실', '복도', '청결']); const rd = cl(16.4, 29.4, 12, '하역', ['하역장', '폐기', '서비스']);
rc.forEach((p, i) => rd.forEach((q, j) => shapesF4.push(line([[p[0] - 0.6 + j * 0.6, 13.1], [p[0] - 0.6 + j * 0.6, 11.5 - (i * 3 + j) * 0.13], [q[0] - 0.6 + i * 0.6, 11.5 - (i * 3 + j) * 0.13], [q[0] - 0.6 + i * 0.6, 13.1]], 'ghost'))));
shapesF4.push(T([14.9, 9.6], '아홉 짝 모두 문 없음', { role: 'accent' }));
shapesF4.push(T([0.4, 18.3], '(b) 금지 → 모든 짝에서 지킨다(∀)', { size: 'l', anchor: 'start' }));
// (c) 예외: 선의 끝 묶음 안
const re = cl(0.4, 9.6, 0.6, '병동(끝 묶음)', ['병실', '복도']); const rf = cl(10.4, 19.6, 0.6, '서비스 길', ['서비스', '승강기']); const rg = cl(20.4, 29.4, 0.6, '영안', ['영안실']);
const chain = [...re, ...rf, ...rg];
for (let i = 0; i < chain.length - 1; i++) shapesF4.push(arrow([[chain[i][0] + RW / 2, 2.6], [chain[i + 1][0] - RW / 2, 2.6]], 'accent'));
shapesF4.push(T([re[1][0], 0.95], '손님도 쓰는 복도', { role: 'accent' }));
shapesF4.push(T([0.4, 6.9], '(c) 예외 E1: 금지 선의 끝 묶음 안은 세지 않는다', { size: 'l', anchor: 'start' }));
export const F4 = {
  id: 'F4', view: 'diagram', wide: true, width: 30, height: 30,
  caption: '묶음 사이의 선이 방 사이의 선으로 내려오는 규칙. 회색 테두리가 묶음, 안의 상자가 방이다. (a) 필수 선(통행·인접·물건)은 두 묶음의 방 가운데 어느 한 짝이 이으면 채워진다. #82 가 1:n·n:1 대응에서 정한 "묶음을 한 점으로 줄인 판정" 과 같다 [C42]. (b) 금지 선(통행 금지, 흐름 분리, 통과 금지)은 모든 짝에서 지켜야 한다. (c) 그런데 시신 이송과 물품 공급은 병동 복도를 지나야 하고, 그 복도는 손님(면회객)도 쓴다. 금지를 끝 묶음 안까지 "모두" 로 내리면 지어질 수 있는 병원이 실패한다(표 4) [C46]. 그래서 끝 묶음 안은 세지 않는 예외 E1 을 시험했다. 규칙과 그림은 이 보고서의 제안이다.',
  shapes: shapesF4,
};

// ---------- F5 병원 하나로 시험: 두 안 ----------
const RP = {
  병동홀: [5, 3], 병동복도: [9.5, 3], 병실: [9.5, 5], 청결실: [14, 3], 오물실: [18.5, 3], 처분대기: [23, 3], 서비스복도3: [23, 5], 검체검사: [14, 5],
  공용복도2: [5, 0.8], 중환자실: [9.5, 0.8], 수술실: [14, 0.8], 서비스복도2: [23, 0.8],
  로비: [5, -1.6], 공용복도1: [9.5, -1.6], 외래대기: [14, -1.6], 진료실: [18.5, -1.6], 영상: [14, -3.6], 응급실: [18.5, -3.6], 관리실: [9.5, -3.6],
  서비스복도1: [23, -1.6], 청결창고: [23, -3.6], 주방: [27.5, -3.6], 하역장: [27.5, -1.6], 폐기물실: [27.5, 0.6], 영안실: [5, -3.6],
};
function hospitalShapes(variant, dy) {
  const G = testHospital(variant);
  const res = runTest(variant);
  const P = { ...RP };
  if (variant === 'B') P.검체검사 = [18.5, -5.4];
  const at = (id) => [P[id][0], P[id][1] + dy];
  const failPaths = res.filter((x) => x.ok === false && x.path).map((x) => x.path);
  const hot = new Set(failPaths.flat());
  const W = 3.7, H = 1.3;
  const S = [];
  S.push(rect(0.6, -6.4 + dy, 1.9, 5.9 + dy, 'mass'), T([1.25, 6.4 + dy], '일반 승강기'));
  S.push(rect(30.1, -6.4 + dy, 31.4, 5.9 + dy, 'mass'), T([30.75, 6.4 + dy], '서비스 승강기'));
  for (const [k, y] of [['3층 병동', 4], ['2층 수술', 0.8], ['1층', -2.6]]) S.push(T([32, y + dy], k, { anchor: 'start', role: 'ghost' }));
  const LIFT = { 일반승강기: 1.9, 서비스승강기: 30.1 };
  for (const [a, b, k] of G.links) {
    if (k !== '문' || a === OUT || b === OUT) continue;
    if (!P[a] && !LIFT[a] || !P[b] && !LIFT[b]) continue;
    const onPath = failPaths.some((fp) => fp.some((v, i) => (v === a && fp[i + 1] === b) || (v === b && fp[i + 1] === a)));
    let seg;
    if (LIFT[a] || LIFT[b]) {
      const room = LIFT[a] ? b : a, x = LIFT[a] ?? LIFT[b];
      const q = at(room);
      seg = [[x, q[1]], [q[0] + (x < q[0] ? -W / 2 : W / 2), q[1]]];
    } else seg = clip(at(a), at(b), W / 2, H / 2);
    S.push(line(seg, onPath ? 'accent' : 'note'));
  }
  for (const x of G.rooms) {
    if (!P[x.id]) continue;
    const role = hot.has(x.id) ? 'zone' : x.who.includes('손님') ? 'space' : 'mass';
    S.push(box(at(x.id)[0], at(x.id)[1], W, H, role, x.id));
  }
  const fails = res.filter((x) => x.ok === false);
  S.push(T([0.6, 7.6 + dy], `(${variant === 'A' ? 'a' : 'b'}) ${variant === 'A' ? '나쁜 안' : '고친 안'}: 묶음 선 ${res.length}개 중 실패 ${fails.length}`, { size: 'l', anchor: 'start', role: fails.length ? 'accent' : 'note' }));
  return S;
}
export const F5 = {
  id: 'F5', view: 'diagram', wide: true, width: 36, height: 30,
  caption: '병원 하나로 시험한 방 층위. 방 27개를 층별로 놓았고 선은 문이다(벽만 함께 쓰는 짝은 그리지 않았다). 옅은 칸은 손님(환자·면회객)이 쓰는 방, 회색은 안사람·물건만 쓰는 방이다. 병원 묶음 선 16개를 F4 의 규칙으로 내려 판정했다. (a) 나쁜 안: 검체검사를 병동 층에 두어 외래 환자가 병동 복도를 지나야 하고(통과 금지 실패), 하역장이 공용 복도로 열리고(흐름 분리 실패), 영안실에 닿는 길이 공용 복도뿐이다(시선 금지 실패). 파란 칸과 선이 실패한 경로다. (b) 고친 안: 검체검사를 1층 공용 복도에 붙이고 영안실을 서비스 복도로 돌리면 16개가 모두 통과한다. 다만 예외 E1 을 끄면 (b) 도 2개가 실패한다(병동 복도) [C46]. 배치는 이 보고서가 만든 시험용 방 그래프이고 평면이 아니다.',
  shapes: [...hospitalShapes('A', 22.0), ...hospitalShapes('B', 7.2)].map((s) => (s.points ? { ...s, points: s.points.map(([x, y]) => [x, r2(y)]) } : s)),
};

// ---------- F6 묶음 사이 선 종류 세기 ----------
const shapesF6 = [];
const CNT = BUILDINGS.map((b) => kindCount(b));
const ROLE = ['mass', 'zone', 'ghost'];
KINDS.forEach((k, i) => {
  const x0 = 1.2 + i * 4.2;
  CNT.forEach((n, j) => {
    const h = n[k] * 1.0;
    if (h > 0) shapesF6.push(rect(x0 + j * 1.2, 1.4, x0 + j * 1.2 + 1.0, 1.4 + h, ROLE[j]));
    shapesF6.push(T([x0 + j * 1.2 + 0.5, 1.4 + h + 0.45], String(n[k])));
  });
  const tag = ['통행', '인접'].includes(k) ? '#65' : ['시선', '물건'].includes(k) ? '#96' : '새 후보';
  shapesF6.push(T([x0 + 1.7, 0.85], k), T([x0 + 1.7, 0.1], tag, { role: tag === '새 후보' ? 'accent' : 'ghost' }));
});
shapesF6.push(line([[0.8, 1.4], [30.4, 1.4]], 'beyond'));
BUILDINGS.forEach((b, j) => { shapesF6.push(rect(20.6, 9.2 - j * 1.1, 21.4, 9.8 - j * 1.1, ROLE[j]), T([21.8, 9.5 - j * 1.1], b.name, { anchor: 'start' })); });
export const F6 = {
  id: 'F6', view: 'diagram', width: 31, height: 10.6,
  caption: '세 건물의 묶음 사이 선을 종류별로 셌다(외부·자기 자신 선 포함). 막대 셋은 왼쪽부터 종합병원·공항·학교다. 통행이 가장 많고, 지금 칸(#65 통행·인접, #96 시선·물건)에 없는 세 종류(통과 금지, 흐름 분리, 가까움)가 병원에 다섯, 공항에 셋, 학교에 넷 나온다. 학교의 넷은 모두 가까움이다 [C2~C8, C23, C31~C33, C44]. 이 보고서의 계산이다.',
  shapes: shapesF6,
};

export const FIGURES = [F1, F2, F3, F4, F5, F6];
