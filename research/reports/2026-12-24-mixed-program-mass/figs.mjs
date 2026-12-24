// #117 도판. 모든 그림은 원문 서술과 우리 계산에서 다시 그린 폴리곤이다(원본 도면을 옮기지 않음).
import { r2, replay, fnAt, LOG, EDIT, SCHEMES, blockRect } from './mix.mjs';

const P = (pts) => pts.map((p) => p.map(r2));
export const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points: P(points), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt: labelAt.map(r2) } : {}) });
export const pl = (points, role) => ({ kind: 'polyline', points: P(points), role });
export const txt = (at, text, o = {}) => ({ kind: 'text', at: at.map(r2), text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
export const dot = (at, text, role) => ({ kind: 'dot', at: at.map(r2), ...(text ? { text } : {}), ...(role ? { role } : {}) });
export const circ = (at, r, role, label) => ({ kind: 'circle', at: at.map(r2), r, role, ...(label ? { label } : {}) });
export const arr = (points, role, text, textAt) => ({ kind: 'arrow', points: P(points), role: role || 'note', ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
export const dim = (a, b, offset, text) => ({ kind: 'dim', points: P([a, b]), offset, ...(text ? { text } : {}) });
export const box = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const outline = (x0, y0, x1, y1, role = 'accent') => pl([...box(x0, y0, x1, y1), [x0, y0]], role);

// 기능 색: 상업 zone(파랑), 업무 mass(회색), 주거 space(옅음)
export const FNROLE = { 상업: 'zone', 업무: 'mass', 주거: 'space', 공공: 'zone' };

// ---------- F1: 국립도서관 안 + 드 로테르담 (같은 축척) ----------
export function F1() {
  const tgb = [
    poly(box(0, 0, 80, 80), 'mass'),
    poly([[10, 52], [34, 50], [36, 68], [12, 70]], 'space', '빈 곳'),
    poly([[44, 40], [70, 44], [68, 62], [46, 60]], 'space', '빈 곳'),
    poly([[14, 18], [40, 14], [44, 34], [16, 38]], 'space', '빈 곳'),
    poly([[50, 10], [70, 12], [68, 26], [52, 28]], 'space', '빈 곳'),
    poly(box(39, 0, 41.5, 80), 'cut'), poly(box(5, 0, 7.5, 80), 'cut'),
    ...[16, 32, 48, 64].map((z) => pl([[0, z], [80, z]], 'beyond')),
    outline(0, 0, 80, 80),
    txt([60, 74], '서고 덩어리'),
    dot([11.5, 64], '①', 'accent'), dot([41.5, 50], '②', 'accent'),
  ];
  const dr = [];
  dr.push(poly(box(0, 0, 110, 20), 'zone', '기단: 로비·회의·식당', [55, 7]));
  const tw = [
    { x: 0, parts: [[20, 150, '주거']] },
    { x: 40, parts: [[20, 80, '호텔'], [80, 150, '사무']] },
    { x: 80, parts: [[20, 150, '사무']] },
  ];
  for (const t of tw) {
    for (const [z0, z1, u] of t.parts) {
      // 위 블록은 85 m 에서 4 m 밀린다(겹친 블록, 치수는 추정)
      const lo = [Math.max(z0, 20), Math.min(z1, 85)]; const hi = [Math.max(z0, 85), z1];
      const loTall = lo[1] - lo[0] >= 10;
      if (lo[1] > lo[0]) dr.push(poly(box(t.x, lo[0], t.x + 30, lo[1]), u === '사무' ? 'mass' : 'space', loTall ? u : '', [t.x + 15, (lo[0] + lo[1]) / 2]));
      if (hi[1] > hi[0]) dr.push(poly(box(t.x + 4, hi[0], t.x + 34, hi[1]), u === '사무' ? 'mass' : 'space', loTall ? '' : u, [t.x + 19, (hi[0] + hi[1]) / 2]));
    }
    dr.push(outline(t.x, 20, t.x + 30, 85)); dr.push(outline(t.x + 4, 85, t.x + 34, 150));
    dr.push(poly(box(t.x + 12, 0, t.x + 18, 150), 'cut'));
    dr.push(dot([t.x + 15, 2.5], '', 'accent'));
  }
  dr.push(outline(0, 0, 110, 20));
  dr.push(dot([40, 80], '①', 'accent'), dot([75, 20], '②', 'accent'));
  return {
    id: 'F1', view: 'section', wide: true, units: 'm',
    caption: '그림 1. 한 매스에 섞은 OMA 건물 둘의 개념 단면(같은 축척). 색 띠는 기능 범위(파랑 = 공공·상업, 회색 = 사무, 옅음 = 주거·빈 곳), 파란 선은 형식 범위(매스 윤곽, 블록), 검은 띠는 코어·승강기(위치 추정). (a) 국립도서관 안: 서고라는 꽉 찬 덩어리에서 공공 공간을 빈 곳으로 파냈다 [C12]. 빈 곳의 수와 모양, 승강기 자리는 추정이다 [C13]. ① 빈 곳이 층 선을 가로지른다(기능 범위가 층 범위가 아님). ② 승강기가 덩어리와 빈 곳을 함께 꿴다. (b) 드 로테르담: 세 탑이 기단 하나를 함께 쓰고 기단에 탑마다 로비가 있다(점 셋) [C24, C27]. 탑마다 용도와 블록이 밀리는 높이는 추정이다 [C28]. ① 가운데 탑의 호텔·사무 경계와 블록 경계가 다른 높이에 있다. ② 매스(기단)는 함께, 출입(로비)은 나눔. 원문 서술에서 재구성했고 원본 도면을 옮기지 않았다.',
    panels: [{ title: '국립도서관 안(1989, 안)', width: 80, height: 80, shapes: tgb }, { title: '드 로테르담(2013)', width: 110, height: 150, shapes: dr }],
  };
}

// ---------- 무지개떡 단면(공용) ----------
export function cakeSection(st, { ox = 0, oy = 0, marks = true, highlight = null, labels = true } = {}) {
  const out = [];
  const W = 24;
  const at = (x, z) => [x + ox, z + oy];
  const B = (x0, z0, x1, z1) => box(...at(x0, z0), ...at(x1, z1));
  for (const f of st.floors) {
    const g = fnAt(st, f.n);
    out.push(poly(B(0, f.z, W, f.z + f.h), FNROLE[g.use]));
  }
  // 기능 범위 이름은 범위마다 한 번
  if (labels) for (const g of Object.values(st.fn)) { const a = st.floors[g.floors[0] - 1].z; const b = st.floors[g.floors[1] - 1]; out.push(txt(at(12, (a + b.z + b.h) / 2), `${g.id} ${g.use}`)); }
  for (const f of st.floors.slice(1)) out.push(pl([at(0, f.z), at(W, f.z)], 'beyond'));
  // 형식: 격자 G1 기둥 선(1~3층), 벽 줄 G2(4~7층), 전이 판 T1, 코어 C1·C2, 샤프트 S1
  const z3 = st.floors[3].z; const top = st.floors.at(-1).z + st.floors.at(-1).h;
  for (const x of [8, 16]) out.push(pl([at(x, 0), at(x, z3 - 0.6)], 'axis'));
  for (const x of [4, 12, 20]) out.push(pl([at(x, z3 + 0.6), at(x, top)], 'beyond'));
  for (const x of [8, 16]) out.push(pl([at(x, z3 + 0.6), at(x, top)], 'beyond'));
  out.push(poly(B(0, z3 - 0.6, W, z3 + 0.6), 'cut'));
  out.push(poly(B(0, 0, 3.2, top), 'cut'));
  out.push(poly(B(20.8, 0, 24, z3 - 0.6), 'cut'));
  out.push(outline(...at(0, 0), ...at(W, top)));
  if (highlight) { const f = st.floors[highlight - 1]; out.push(pl([...B(0, f.z, W, f.z + f.h), at(0, f.z)], 'accent')); }
  return out;
}

// ---------- F2: 시애틀 + 쿤스트할 + 무지개떡 (같은 축척) ----------
export function F2(st) {
  const sea = [
    poly(box(0, 0, 80, 8), 'mass', '플랫폼: 직원·주차', [28, 4]),
    poly([[6, 8], [82, 8], [82, 23], [6, 23]], 'space', '거실(3층)', [28, 15.5]),
    poly(box(2, 23, 72, 29), 'mass', '플랫폼: 회의', [28, 26]),
    poly(box(8, 29, 78, 33), 'space'),
    poly([[10, 33], [76, 33], [76, 47], [10, 47]], 'zone', '책 나선(6~9층)', [30, 45.3]),
    poly(box(4, 47, 86, 53), 'space', '열람실', [28, 50]),
    poly(box(16, 53, 70, 57), 'mass'),
    ...[36.5, 40, 43.5].map((z) => pl([[10, z], [76, z]], 'beyond')),
    pl([[10, 33], [76, 36.5]], 'note'), pl([[76, 36.5], [10, 40]], 'note'),
    poly(box(56, 0, 61, 57), 'cut'),
    pl([[0, 0], [0, 8], [6, 8], [6, 23], [2, 23], [2, 29], [8, 29], [8, 33], [10, 33], [10, 47], [4, 47], [4, 53], [16, 53], [16, 57], [70, 57], [70, 53], [86, 53], [86, 47], [76, 47], [76, 33], [78, 33], [78, 29], [72, 29], [72, 23], [82, 23], [82, 8], [80, 8], [80, 0], [0, 0]], 'accent'),
    dot([76, 38], '①', 'accent'), dot([82, 15.5], '②', 'accent'), dot([86, 50], '③', 'accent'),
  ];
  const kun = [
    poly([[0, 0], [30, 6.4], [30, 7], [0, 0.6]], 'zone'),
    poly(box(32, 0, 60, 6.4), 'mass', '홀', [46, 3.2]),
    poly(box(0, 7, 30, 15), 'space', '전시', [15, 11]),
    poly([[30, 7], [60, 9.5], [60, 15], [30, 15]], 'space', '강당', [50, 12.5]),
    pl([[0, 7], [30, 7]], 'beyond'),
    outline(0, 0, 60, 15),
    txt([9, 4.2], '경사로'),
    dot([30, 6.7], '①', 'accent'), dot([60, 9.5], '②', 'accent'),
  ];
  const cake = cakeSection(st, { labels: false });
  return {
    id: 'F2', view: 'section', wide: true, units: 'm',
    caption: '그림 2. 시애틀 중앙도서관, 쿤스트할, 우리 무지개떡 시험 건물의 개념 단면(같은 축척). 색 띠는 기능 범위, 파란 선은 외피 하나(형식 범위), 검은 띠는 코어. (a) 시애틀: 다섯 플랫폼(회색)과 그 사이 넷(옅음·파랑) [C14, C15]. 11층 건물이고 책 나선은 6~9층을 잇는 이어진 길이며, 3층 거실은 높이 50피트(약 15 m)다 [C16, C17]. ① 책 나선은 기능 범위 하나가 층 넷에 걸친다. ② 거실 하나가 높은 빈 곳으로 층 여럿을 차지한다. ③ 외피 하나가 모든 기능 범위를 덮고, 기능 경계에서 외피 꼴이 꺾인다 [C18]. 플랫폼 높이와 길이, 코어 자리는 추정이다 [C20]. (b) 쿤스트할: 경사로가 6 m 높이 차를 건너 두 쪽 땅을 잇고 기운 바닥이 홀과 전시를 끊김 없이 잇는다 [C22, C23]. ① 경사로가 층 사이를 지난다. ② 강당 바닥이 기운다. 치수는 추정. (c) 무지개떡(그림 3 의 축소). 원문 서술에서 재구성했고 원본 도면을 옮기지 않았다.',
    panels: [{ title: '시애틀 중앙도서관(2004)', width: 94, height: 58, shapes: sea }, { title: '쿤스트할(1992)', width: 66, height: 16, shapes: kun }, { title: '무지개떡(시험)', width: 24, height: 24, shapes: cake }],
  };
}

// ---------- F3: 무지개떡 단면 자세히 ----------
export function F3(st) {
  const s = cakeSection(st);
  const top = st.floors.at(-1).z + st.floors.at(-1).h;
  const z2 = st.floors[1].z; const z4 = st.floors[3].z;
  s.push(dim([26.5, 0], [26.5, z2], 0, 'E1'), dim([26.5, z2], [26.5, top], 0, 'E2'));
  for (const f of [st.floors[0], st.floors[1], st.floors[4]]) s.push(txt([-1.2, f.z + f.h / 2], `${f.h}`, { anchor: 'end' }));
  s.push(txt([1.6, top + 1.2], 'C1'), txt([22.4, z4 - 2], 'C2'), txt([12, z4 + 1.4], 'T1 전이'));
  s.push(dot([1.6, 6.4], '①', 'accent'), dot([22.4, 2.2], '②', 'accent'), dot([26.5, z4], '③', 'accent'), dot([8, 2.2], '④', 'accent'));
  return {
    id: 'F3', view: 'section', units: 'm', width: 30, height: 27,
    caption: '그림 3. 무지개떡 시험 건물의 단면(y = 8 m, 북쪽을 봄). 기능 범위 F1 상업(파랑), F2 업무(회색), F3 주거(옅음)를 색 띠로, 형식 범위를 선으로 겹쳤다: 1~3층 기둥 격자 8 m(일점쇄선), 4~7층 벽 줄 4 m(가는 선), 3층 위 전이 판 T1, 코어 C1(주거, 1~7층)과 C2(상가·업무, 1~3층), 외피 E1(1층)·E2(2~7층) 치수선, 왼쪽 숫자는 층고(m). 어긋남 번호는 표 3 과 같다. ① C1 이 1~3층을 쓰지 않고 지나간다. ② C2 가 기능 경계(1|2)를 넘어 상업과 업무를 함께 쓴다. ③ E2 가 기능 경계(3|4)를 넘어 업무와 주거를 함께 덮는다. ④ 격자 G1 이 1|2 경계를 넘는다. 층고·격자·전이 판 두께는 시험값이다 [C32]. 우리 계산 [C40, C41].',
    shapes: s.map((x) => (x.points ? { ...x, points: x.points.map(([a, b]) => [r2(a + 3), r2(b + 1)]) } : x.at ? { ...x, at: [r2(x.at[0] + 3), r2(x.at[1] + 1)] } : x)),
  };
}

// ---------- F4: 무지개떡 평면 1·3·5층 ----------
export function F4(st) {
  const cols = [0, 8, 16, 24].flatMap((x) => [0, 8, 16].map((y) => [x, y]));
  const base = (use) => [poly(box(0, 0, 24, 16), FNROLE[use])];
  const p1 = [
    ...base('상업'),
    poly(box(0, 4, 6, 12), 'space', '주거 로비', [4, 13.6]),
    poly(box(18, 4, 24, 12), 'mass'),
    poly(box(0, 6, 3.2, 10), 'cut'), poly(box(20.8, 6, 24, 10), 'cut'), poly(box(4, 8, 5.5, 10), 'cut'),
    ...cols.map((p) => circ(p, 0.35, 'cut')),
    pl([[6, 4], [6, 12]], 'accent'), pl([[18, 4], [18, 12]], 'accent'),
    dot([3, 0], 'D1', 'accent'), dot([21, 0], 'D2', 'accent'), dot([12, 0], 'D3', 'accent'),
    txt([12, 9], '가게(F1)'), txt([20, 13.6], '업무 로비'),
  ];
  const p3 = [
    ...base('업무'),
    poly(box(0, 6, 3.2, 10), 'cut'), poly(box(20.8, 6, 24, 10), 'cut'), poly(box(4, 8, 5.5, 10), 'cut'),
    ...cols.map((p) => circ(p, 0.35, 'cut')),
    txt([12, 8], '업무(F2)'), txt([2, 12], 'C1 지나감'), txt([22, 12], 'C2 씀'),
  ];
  const p5 = [
    ...base('주거'),
    ...[4, 8, 12, 16, 20].map((x) => poly(box(x - 0.1, 0, x + 0.1, 16), 'cut')),
    poly(box(0, 6, 3.2, 10), 'cut'), poly(box(4, 8, 5.5, 10), 'cut'),
    ...cols.map((p) => circ(p, 0.35, 'ghost')),
    poly(box(0, 7.2, 24, 8.8), 'zone'),
    txt([14, 12.5], '주거(F3)'), txt([2, 12], 'C1 씀'),
  ];
  return {
    id: 'F4', view: 'plan', wide: true, units: 'm',
    caption: '그림 4. 무지개떡 시험 건물의 평면(같은 축척). (a) 1층: 기능 범위는 F1 상업 하나지만 그 안에 주거 출입 D1 과 로비(C1 앞), 업무 출입 D2 와 로비(C2 앞), 가게 출입 D3 가 함께 있다. 주택의 출입구·계단·승강기를 다른 시설과 분리하라는 규정 때문에 C1 과 D1 은 상가·업무와 나뉜다 [C29]. 파란 선은 1층 안에서 나눈 경계(경계 꼴 B2). (b) 3층: 업무가 C2 를 쓰고 C1 은 지나만 간다. 기둥 격자 8 m. (c) 5층: 벽 줄 4 m(검은 띠)와 가운데 복도(파랑). 옅은 원은 아래층 기둥이다. 벽 줄 일곱(양 끝 면 포함) 가운데 넷(x = 0, 8, 16, 24)만 기둥 선 위에 오고 셋(x = 4, 12, 20)은 전이 판 T1 이 받는다. 상부 벽식·하부 라멘은 국내 주상복합에 흔한 짝이다 [C31]. 치수는 시험값 [C32].',
    panels: [{ title: '1층', width: 24, height: 16, shapes: p1 }, { title: '3층', width: 24, height: 16, shapes: p3 }, { title: '5층', width: 24, height: 16, shapes: p5 }],
  };
}

// ---------- F5: 경계 꼴 여섯 ----------
export function F5() {
  const W = 12; const H = 10;
  const frame = () => outline(0, 0, W, H);
  const p = [];
  p.push({ title: 'B1 쌓기', shapes: [poly(box(0, 0, W, 3.5), 'zone'), poly(box(0, 3.5, W, 6.5), 'mass'), poly(box(0, 6.5, W, H), 'space'), frame()] });
  p.push({ title: 'B2 나누기', shapes: [poly(box(0, 0, 7, H), 'zone'), poly(box(7, 0, W, H), 'mass'), pl([[7, 0], [7, H]], 'accent'), frame()] });
  p.push({ title: 'B3 빈 곳 함께', shapes: [poly(box(0, 0, W, 5), 'mass'), poly(box(0, 5, W, H), 'space'), poly(box(3, 2.5, 9, 7.5), 'zone'), dot([9, 7.5], '?', 'accent'), frame()] });
  p.push({ title: 'B4 흐리기', shapes: [poly([[0, 0], [W, 0], [W, 6], [0, 2]], 'zone'), poly([[0, 2], [W, 6], [W, H], [0, H]], 'space'), pl([[0, 2], [W, 6]], 'accent'), frame()] });
  p.push({ title: 'B5 파내기', shapes: [poly(box(0, 0, W, H), 'mass'), poly([[2, 5.5], [7, 5], [7.5, 8.5], [2.5, 9]], 'space'), poly([[5, 1], [10, 1.5], [9.5, 4.5], [4.5, 4]], 'space'), frame()] });
  p.push({ title: 'B6 밀어 쌓기', shapes: [poly(box(0, 0, 9, 3.5), 'zone'), poly(box(2, 3.5, 11, 6.5), 'mass'), poly(box(1, 6.5, 12, H), 'space'), pl([[0, 0], [9, 0], [9, 3.5], [11, 3.5], [11, 6.5], [12, 6.5], [12, H], [1, H], [1, 6.5], [2, 6.5], [2, 3.5], [0, 3.5], [0, 0]], 'accent')] });
  return {
    id: 'F5', view: 'section', wide: true, units: 'm',
    caption: '그림 5. 기능끼리의 경계 꼴 여섯(개념 단면, 같은 축척). 색은 서로 다른 기능 범위, 파란 선은 형식이 기능 경계를 따르는 자리. B1 층으로 쌓기, B2 한 층 안에서 나누기, B3 여러 층을 뚫는 빈 곳을 함께 쓰기(빈 곳이 어느 범위의 것인지 적을 칸이 없음, ?), B4 이어진(기운) 바닥으로 경계 흐리기, B5 덩어리에서 파내기, B6 범위마다 밀어 쌓기. 액션 문장과 적힘 판정은 표 4 [C45]. 사례는 표 1 [C12, C14, C16, C22].',
    panels: p.map((x) => ({ ...x, width: W, height: H })),
  };
}

// ---------- F6: 용도 바꾸기 전 → 후 ----------
export function F6(before, after) {
  const a = cakeSection(before);
  const b = cakeSection(after, { highlight: 3 });
  const z3 = after.floors[2];
  b.push(dot([1.6, z3.z + z3.h / 2], '1', 'accent'), dot([22.4, z3.z + z3.h / 2], '2', 'accent'), dot([8, z3.z + 0.8], '3', 'accent'), dot([16, z3.z + z3.h - 0.6], '4', 'accent'), dot([24, z3.z + z3.h / 2], '5', 'accent'));
  return {
    id: 'F6', view: 'section', flow: true, units: 'm',
    caption: '그림 6. 3층 하나의 용도를 업무에서 주거로 바꾼다. (a) 전. (b) 후: 사람에게는 3층 띠를 한 번 칠한 것이고, 기록에는 범위 쪼개기 {F2, 층 3} + 정하기 {F2b, 용도, 주거} 두 줄이 붙는다(ADR-0059) [C6, C42]. 파란 테두리가 바뀐 층, 번호는 다시 검사할 자리다: 1 주거 코어 C1 이 3층에 문을 열어야 함, 2 업무 코어 C2 가 주거 층에 섬(분리 규정), 3 기둥 격자 8 m 위의 주거, 4 3층 층고 3.9 m 대 주거 2.9 m, 5 외피 E2(그대로인지 확인). 전체 목록은 표 5. 우리 계산.',
    panels: [{ title: '전', width: 26, height: 24, shapes: a }, { title: '후', width: 26, height: 24, shapes: b }],
  };
}

// ---------- F7: 같은 프로그램, 안 넷 ----------
export function F7(ax) {
  const panels = Object.entries(SCHEMES).map(([k, s]) => {
    const sh = [];
    for (const b of s.blocks) {
      const [x0, z0, x1, z1] = blockRect(b);
      sh.push(poly(box(x0, z0, x1, z1), FNROLE[b[5]]));
      for (let i = 1; i < b[3]; i++) sh.push(pl([[x0, z0 + i * b[4]], [x1, z0 + i * b[4]]], 'beyond'));
    }
    for (const b of s.blocks) { const [x0, z0, x1, z1] = blockRect(b); sh.push(pl([...box(x0, z0, x1, z1), [x0, z0]], b[6] === 'R' ? 'accent' : 'beyond')); }
    const w = Math.max(...s.blocks.map((b) => b[1]));
    return { title: `${k} ${s.name}`, width: w, height: 28, shapes: sh };
  });
  return {
    id: 'F7', view: 'section', wide: true, units: 'm',
    caption: `그림 7. 같은 프로그램(상업 384 ㎡, 업무 768 ㎡, 주거 1,536 ㎡, 깊이 16 m)을 네 가지로 푼 단면(같은 축척). 파랑 = 상업, 회색 = 업무, 옅음 = 주거. 파란 테두리는 라멘 격자 범위, 가는 테두리는 벽식 범위. (a) 안 A 한 매스에 층으로 쌓기, (b) 안 B 한 매스를 세로로 나누기(업무와 주거의 층고가 달라 옆 층이 맞지 않는다), (c) 안 C 기단 하나 위에 탑 둘, (d) 안 D 용도마다 한 동. 다양성 축 후보 값은 표 6 [C43, C44]. 우리 계산, 층고는 시험값.`,
    panels,
  };
}
