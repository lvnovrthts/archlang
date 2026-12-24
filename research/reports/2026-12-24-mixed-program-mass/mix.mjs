// #117 한 매스에 프로그램 섞기 v0: 계산.
// 기능 범위와 형식 범위를 따로 적은 시험 기록(무지개떡)을 펼쳐 어긋남, 용도 바꾸기 뒤 다시 검사할 것, 안 넷의 다양성 축 후보를 센다.
// 동사와 칸은 #105·#108 을 흉내 낸 시험 표기이고 스키마가 아니다. 길이 m, 면적 m².

export const r2 = (x) => Math.round(x * 100) / 100;

// ---------- 1. 무지개떡 시험 기록 ----------
// 1층 상가, 2~3층 업무, 4~7층 주거. 층고·격자·전이 판 두께는 시험값(추정).
export const LOG = [
  { n: 1, 동사: '설정', 인자: { 단위: 'm', '허용 오차': 0.001 } },
  { n: 2, 동사: '덩어리 놓기', 인자: { 덩어리: 'M1', 윤곽: [0, 0, 24, 16], 층고: [4.5, 3.9, 3.9, 2.9, 2.9, 2.9, 2.9] } },
  { n: 3, 동사: '기능 범위 놓기', 인자: { 범위: 'F1', 덩어리: 'M1', 층: [1, 1], 용도: '상업' } },
  { n: 4, 동사: '기능 범위 놓기', 인자: { 범위: 'F2', 덩어리: 'M1', 층: [2, 3], 용도: '업무' } },
  { n: 5, 동사: '기능 범위 놓기', 인자: { 범위: 'F3', 덩어리: 'M1', 층: [4, 7], 용도: '주거' } },
  { n: 6, 동사: '질서 놓기', 인자: { 질서: 'G1', 종류: '격자', 간격: [8, 8], 층: [1, 3], 쓰는: ['F1', 'F2'] } },
  { n: 7, 동사: '질서 놓기', 인자: { 질서: 'G2', 종류: '벽 줄', 간격: [4, 16], 층: [4, 7], 쓰는: ['F3'] } },
  { n: 8, 동사: '판 놓기', 인자: { 판: 'T1', 역할: '전이', 층: [3, 3], 자리: '위', 두께: 1.2 } },
  { n: 9, 동사: '코어 놓기', 인자: { 코어: 'C1', 윤곽: [0, 6, 4, 10], 층: [1, 7], 쓰는: ['F3'] } },
  { n: 10, 동사: '코어 놓기', 인자: { 코어: 'C2', 윤곽: [20, 6, 24, 10], 층: [1, 3], 쓰는: ['F1', 'F2'] } },
  { n: 11, 동사: '설비 놓기', 인자: { 설비: 'S1', 종류: '샤프트', 윤곽: [4, 8, 5.5, 10], 층: [1, 7], 쓰는: ['F3'] } },
  { n: 12, 동사: '설비 놓기', 인자: { 설비: 'X1', 종류: '천장 설비 띠', 층: [1, 3], 쓰는: ['F1', 'F2'] } },
  { n: 13, 동사: '출입구 놓기', 인자: { 출입구: 'D1', 면: '남', 층: 1, 이어짐: 'C1', 쓰는: ['F3'] } },
  { n: 14, 동사: '출입구 놓기', 인자: { 출입구: 'D2', 면: '남', 층: 1, 이어짐: 'C2', 쓰는: ['F2'] } },
  { n: 15, 동사: '출입구 놓기', 인자: { 출입구: 'D3', 면: '남', 층: 1, 이어짐: 'F1', 쓰는: ['F1'] } },
  { n: 16, 동사: '형식 범위 놓기', 인자: { 형식: 'E1', 칸: '외피', 값: '열린 기단', 층: [1, 1], 쓰는: ['F1'] } },
  { n: 17, 동사: '형식 범위 놓기', 인자: { 형식: 'E2', 칸: '외피', 값: '띠창 입면', 층: [2, 7], 쓰는: ['F2', 'F3'] } },
];

const KIND = { 질서: '구조 간격', 코어: '코어', 설비: '설비', 출입구: '출입구', 판: '전이 판' };

// 기록을 펼친다: 층별 높이, 기능 범위, 형식 범위(쓰는 범위 칸이 있는 것).
export function replay(log) {
  const st = { floors: [], fn: {}, forms: [], order: [] };
  for (const l of log) {
    const a = l.인자;
    if (l.동사 === '덩어리 놓기') { let z = 0; st.floors = a.층고.map((h, i) => { const f = { n: i + 1, z: r2(z), h }; z += h; return f; }); st.rect = a.윤곽; }
    else if (l.동사 === '기능 범위 놓기') { st.fn[a.범위] = { id: a.범위, floors: [...a.층], use: a.용도 }; st.order.push(a.범위); }
    else if (l.동사 === '범위 쪼개기') {
      const p = st.fn[a.범위]; delete st.fn[a.범위]; st.order = st.order.filter((x) => x !== a.범위);
      const lo = { id: `${a.범위}a`, floors: [p.floors[0], a.층 - 1], use: p.use }; const hi = { id: `${a.범위}b`, floors: [a.층, p.floors[1]], use: p.use };
      for (const q of [lo, hi]) if (q.floors[0] <= q.floors[1]) { st.fn[q.id] = q; st.order.push(q.id); }
      // 다른 줄이 가리키던 쓰는 범위는 결과 칸의 쪼갬 단서로 둘 다 물려받는다(#105 D-129)
      for (const f of st.forms) if (f.uses.includes(a.범위)) f.uses = f.uses.flatMap((u) => (u === a.범위 ? [lo.id, hi.id].filter((x) => st.fn[x]) : [u]));
    } else if (l.동사 === '정하기') { if (st.fn[a.대상] && a.칸 === '용도') st.fn[a.대상].use = a.값; }
    else if (a.쓰는) {
      const key = Object.keys(KIND).find((k) => a[k]);
      const id = key ? a[key] : a.형식;
      const kind = key ? KIND[key] : a.칸;
      const floors = Array.isArray(a.층) ? [...a.층] : [a.층, a.층];
      st.forms.push({ id, kind, value: a.값 || (a.간격 ? `${a.종류} ${a.간격[0]} m` : a.종류 || ''), floors, uses: [...a.쓰는], n: l.n });
    }
  }
  return st;
}

export const fnAt = (st, n) => Object.values(st.fn).find((f) => n >= f.floors[0] && n <= f.floors[1]);
const fnBoundaries = (st) => { const b = []; for (let n = 1; n < st.floors.length; n++) if (fnAt(st, n).id !== fnAt(st, n + 1).id) b.push(n); return b; };

// 형식 범위마다: 지나감(쓰지 않는 기능 범위 층을 덮음), 함께 씀(쓰는 범위 둘 이상), 기능 경계를 가로지름.
export function mismatches(st) {
  const out = [];
  const B = fnBoundaries(st);
  for (const f of st.forms) {
    const passed = [];
    for (let n = f.floors[0]; n <= f.floors[1]; n++) { const g = fnAt(st, n); if (!f.uses.includes(g.id) && !passed.includes(g.id)) passed.push(g.id); }
    const crosses = B.filter((b) => b >= f.floors[0] && b < f.floors[1]);
    const shared = f.uses.length > 1;
    if (passed.length) out.push({ id: f.id, kind: f.kind, type: '지나감', detail: passed });
    if (shared) out.push({ id: f.id, kind: f.kind, type: '함께 씀', detail: f.uses, crosses });
  }
  // 기능 경계인데 형식이 하나도 바뀌지 않는 칸(구조·층고·외피·코어 끝 가운데)
  const silent = [];
  for (const b of B) {
    const changes = st.forms.filter((f) => f.floors[1] === b || f.floors[0] === b + 1).map((f) => f.kind);
    const hChange = st.floors[b - 1].h !== st.floors[b].h;
    silent.push({ at: b, changes: [...new Set(changes)], hChange });
  }
  return { list: out, boundaries: silent };
}

// ---------- 2. 용도 바꾸기와 다시 검사할 것 ----------
// 사람이 3층 띠를 눌러 업무 → 주거로 칠한다(ADR-0059: 범위 쪼개기 + 정하기).
export const EDIT = [
  { n: 18, 동사: '범위 쪼개기', 인자: { 범위: 'F2', 층: 3 } },
  { n: 19, 동사: '정하기', 인자: { 대상: 'F2b', 칸: '용도', 값: '주거' } },
];

const WHY = {
  '구조 간격': (f, use) => (f.uses.some((u) => u.startsWith('F2')) ? `3층 ${use}가 ${f.value} 위에 선다. 벽 줄 G2 를 3층으로 내리고 전이 판을 2층 위로 옮길지, 3층을 격자 위 가벼운 벽으로 둘지` : '격자 범위 밖이 바뀌었는지 확인'),
  코어: (f) => (f.uses.includes('F3') ? '주거 코어가 3층을 지나만 가다가 이제 3층에 문을 열어야 한다(지나감 → 씀)' : '업무 코어가 3층 주거에 서면 주택 계단·승강기 분리에 걸린다. 코어 층 범위를 [1, 2] 로 줄일지'),
  설비: (f) => (f.uses.includes('F3') ? '주거 샤프트가 3층에서 가지를 내야 한다(지나감 → 씀)' : '천장 설비 띠에서 3층을 뺄지(주거 바닥 난방·배관으로 바뀜)'),
  외피: () => '외피 범위는 그대로(업무·주거를 이미 함께 덮음). 3층 창이 주거의 채광·환기 조건을 채우는지만 확인',
  출입구: (f) => (f.uses.includes('F3') ? '주거 출입 D1 은 그대로. 들어오는 세대 수가 늘었는지만 확인' : '업무 출입 D2 가 쪼개기 복사로 3층 주거까지 쓰는 것으로 남는다. 쓰는 칸에서 F2b 를 뺄 것'),
};

export function recheck(before, after, floor) {
  const rows = [];
  const use = fnAt(after, floor).use;
  const split = Object.keys(before.fn).filter((k) => !after.fn[k]);
  for (const f of before.forms) {
    const onFloor = floor >= f.floors[0] && floor <= f.floors[1];
    const viaUse = f.uses.some((u) => split.includes(u));
    if (!onFloor && !viaUse) continue;
    const g = after.forms.find((x) => x.id === f.id);
    const inherited = g.uses.filter((u) => after.fn[u] && after.fn[u].use !== before.fn[u.replace(/[ab]$/, '')]?.use);
    rows.push({ id: f.id, kind: f.kind, by: onFloor ? (viaUse ? '층 + 쓰는 칸' : '층') : '쓰는 칸', inherited, why: WHY[f.kind] ? WHY[f.kind](f, use) : '확인' });
  }
  // 층고 띠는 덩어리 칸에 있으므로 따로 본다
  const h = before.floors[floor - 1].h;
  const hUse = { 상업: 4.5, 업무: 3.9, 주거: 2.9 }[use];
  rows.push({ id: "M1.층고[3]", kind: "층고", by: "덩어리 칸", inherited: [], why: `${h} m 그대로 두면 주거 시험값 ${hUse} m 보다 ${r2(h - hUse)} m 높다. 낮추면 위 4개 층이 ${r2(h - hUse)} m 내려와 건물 높이가 바뀐다` });
  return rows;
}

// ---------- 3. 같은 프로그램, 한 매스 대 쪼갠 안 ----------
// 블록: [x0, x1, 바닥 z, 층수, 층고, 기능, 구조]. 깊이 16 m 고정, 단면은 x–z.
const D = 16;
export const SCHEMES = {
  A: { name: '한 매스, 층으로 쌓기(무지개떡)', blocks: [[0, 24, 0, 1, 4.5, '상업', 'R'], [0, 24, 4.5, 2, 3.9, '업무', 'R'], [0, 24, 12.3, 4, 2.9, '주거', 'W']],
    share: { 코어: [['상업', '업무']], 출입구: [], 구조: [['상업', '업무']], 외피: [['업무', '주거']] } },
  B: { name: '한 매스, 세로로 나누기', blocks: [[0, 24, 0, 1, 4.5, '상업', 'R'], [0, 8, 4.5, 6, 3.9, '업무', 'R'], [8, 24, 4.5, 6, 2.9, '주거', 'W']],
    share: { 코어: [['상업', '업무']], 출입구: [], 구조: [['상업', '업무']], 외피: [['업무', '주거']] } },
  C: { name: '기단 하나 + 탑 둘', blocks: [[0, 24, 0, 1, 4.5, '상업', 'R'], [0, 8, 4.5, 6, 3.9, '업무', 'R'], [12, 24, 4.5, 8, 2.9, '주거', 'W']],
    share: { 코어: [['상업', '업무']], 출입구: [], 구조: [['상업', '업무']], 외피: [] } },
  D: { name: '용도마다 한 동(세 매스)', blocks: [[0, 12, 0, 2, 4.5, '상업', 'R'], [16, 28, 0, 4, 3.9, '업무', 'R'], [32, 44, 0, 8, 2.9, '주거', 'W']],
    share: { 코어: [], 출입구: [], 구조: [], 외피: [] } },
};
export const USES3 = ['상업', '업무', '주거'];
export const blockRect = ([x0, x1, z, k, h]) => [x0, z, x1, z + k * h];

const touch = (a, b) => { const [ax0, az0, ax1, az1] = blockRect(a); const [bx0, bz0, bx1, bz1] = blockRect(b); const e = 1e-6; return ax0 <= bx1 + e && bx0 <= ax1 + e && az0 <= bz1 + e && bz0 <= az1 + e && ((Math.min(ax1, bx1) - Math.max(ax0, bx0)) > e || (Math.min(az1, bz1) - Math.max(az0, bz0)) > e); };
function components(bs) { const seen = new Set(); let c = 0; for (let i = 0; i < bs.length; i++) { if (seen.has(i)) continue; c++; const st = [i]; seen.add(i); while (st.length) { const j = st.pop(); for (let k = 0; k < bs.length; k++) if (!seen.has(k) && touch(bs[j], bs[k])) { seen.add(k); st.push(k); } } } return c; }

// 공유 경계 길이(단면에서): 두 블록이 맞닿는 선분 길이
function contact(a, b) {
  const [ax0, az0, ax1, az1] = blockRect(a); const [bx0, bz0, bx1, bz1] = blockRect(b); const e = 1e-6;
  if (Math.abs(az1 - bz0) < e || Math.abs(bz1 - az0) < e) return { len: Math.max(0, Math.min(ax1, bx1) - Math.max(ax0, bx0)), dir: '수평' };
  if (Math.abs(ax1 - bx0) < e || Math.abs(bx1 - ax0) < e) return { len: Math.max(0, Math.min(az1, bz1) - Math.max(az0, bz0)), dir: '수직' };
  return { len: 0 };
}

export function axes(s) {
  const bs = s.blocks;
  const area = bs.reduce((t, [x0, x1, , k]) => t + (x1 - x0) * D * k, 0);
  const groundComp = components(bs);
  const upper = bs.filter((b) => b[2] > 0.01 || b[3] > 1).map((b) => (b[2] > 0.01 ? b : [b[0], b[1], b[4], b[3] - 1, b[4], b[5], b[6]])).filter((b) => b[3] > 0);
  const towerComp = components(upper);
  // 함께 씀 지수 H: 기능 짝 3 × 칸 4 가운데 함께 쓰는 칸의 비율
  const pairs = 3; const H = Object.values(s.share).reduce((t, v) => t + v.length, 0) / (pairs * 4);
  // 경계 일치 B: 기능이 맞닿는 선 가운데 구조가 함께 바뀌는(전이·구조 경계) 길이의 비율
  let fl = 0; let al = 0; const dirs = new Set();
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
    if (bs[i][5] === bs[j][5]) continue; const c = contact(bs[i], bs[j]); if (!c.len) continue;
    fl += c.len; dirs.add(c.dir); if (bs[i][6] !== bs[j][6]) al += c.len;
  }
  const B = fl ? al / fl : 1;
  // 외피 비: (땅에 닿지 않은 둘레 × 깊이 + 단면 넓이 × 2) ÷ 연면적. 맞닿은 선은 빼고 센다.
  let per = 0; let sec = 0;
  for (const b of bs) { const [x0, z0, x1, z1] = blockRect(b); per += 2 * (x1 - x0) + 2 * (z1 - z0) - (z0 < 1e-6 ? (x1 - x0) : 0); sec += (x1 - x0) * (z1 - z0); }
  for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) per -= 2 * contact(bs[i], bs[j]).len;
  const skin = (per * D + 2 * sec) / area;
  const height = Math.max(...bs.map((b) => blockRect(b)[3]));
  return { area: r2(area), Mground: groundComp, Mtower: towerComp, H: r2(H), B: r2(B), fnContact: r2(fl), dirs: [...dirs], skin: r2(skin), height: r2(height) };
}

// ---------- 4. 경계 꼴 목록 v0 ----------
export const BOUNDARY = [
  { id: 'B1', name: '층으로 쌓기', verb: '쌓기', line: '기능 범위 놓기 {덩어리: M1, 층: [2, 3], 용도: 업무}', state: '적힘', why: '기능 범위의 층 칸 하나로 경계가 정해진다', cases: '무지개떡, 드 로테르담(탑 안)' },
  { id: 'B2', name: '한 층 안에서 나누기', verb: '나누기', line: '범위 쪼개기 {범위: F1, x: 16} / 정하기 {대상: F1b, 칸: 용도, 값: 업무}', state: '적힘', why: '#108 E6 과 같다. 다만 1층의 출입구 셋처럼 기능이 다른 출입이 한 범위에 끼면, 나누지 않은 범위는 그 몫을 적지 못한다', cases: '무지개떡 1층, 드 로테르담 기단' },
  { id: 'B3', name: '여러 층을 뚫는 빈 곳을 함께 쓰기', verb: '함께 쓰기', line: '비우기 {덩어리: M1, 층: [2, 3], 윤곽: …} / 정하기 {대상: V1, 칸: 쓰는, 값: [F2, F3]}', state: '막힘', why: '빈 곳을 만드는 비우기는 있으나 그 빈 곳을 어느 기능 범위들이 쓰는지 적을 칸이 없다. 기능 범위는 층 단위라 두 층에 걸친 빈 곳의 몫이 둘 중 어디에도 들지 않는다', cases: '시애틀 거실(3층, 15 m), 국립도서관 안' },
  { id: 'B4', name: '이어진 바닥으로 경계 흐리기', verb: '흐리기', line: '범위 늘리기 {범위: F1, 층: [1, 2]} (+ 판 놓기 {걸친 레벨: [1, 2]}, ADR-0046)', state: '일부', why: '겹친 두 범위의 면적을 어디에 셀지 정할 수 없어 면적 KPI 가 미정이 된다(#108). 기운 바닥 위의 경계 자리는 층 번호로 가리킬 수 없다', cases: '쿤스트할, 시애틀 책 나선(6~9층), 쥐시외 안' },
  { id: 'B5', name: '덩어리에서 파내기', verb: '파내기', line: '빼기 {덩어리: M1, 윤곽: 3차원} / 기능 범위 놓기 {윤곽: 빈 곳 V1}', state: '막힘', why: '기능 범위는 덩어리 + 층 범위로만 적힌다. 덩어리 안에 떠 있는 3차원 빈 곳을 범위로 삼을 칸이 없다. 층마다 평면 윤곽으로 쪼개면 근사는 되지만 범위 하나가 여러 줄로 흩어진다', cases: '국립도서관 안' },
  { id: 'B6', name: '범위마다 밀어 쌓기', verb: '밀기', line: '변 옮기기 {덩어리: M1, 층: [2, 3], 변: 서, d: 3}', state: '적힘', why: '#108 E4 와 같다. 기능 범위의 층과 변 옮기기의 층을 같게 두면 형식이 기능을 따른다. 층고가 다른 범위가 옆에 서면(세로 나누기) 덩어리 하나의 층고 칸으로는 적지 못한다', cases: '시애틀 플랫폼, 드 로테르담 블록' },
];
