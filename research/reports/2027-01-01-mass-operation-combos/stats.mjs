// #182 셈. #171 의 108채(cases.mjs)와 이 폴더의 엮음 기록(links.mjs)에서 모든 수를 낸다(손으로 적지 않는다).
// 우연히 함께 나올 기댓값: 건물마다 조작 수와 조작마다 나온 건물 수를 그대로 두고 건물×조작 표를 섞는다(커브볼, Strona 외 2014).
import { cases, REASONS } from '../2026-12-31-mass-operation-dictionary/cases.mjs';
import { LINKS } from './links.mjs';

// 조작의 무리(갈래보다 잘게): 엮음을 읽는 단위. 이름은 우리 제안
export const FAM = {
  축: { name: '축·몸 꼴', ops: ['늘이기', '꺾기', '휘기', '접기', '갈래 뻗기', '빗살', '띠', '고리 닫기', '나선 감기', '선 다발', '가로지르기', '면으로 풀기'] },
  여럿: { name: '여러 덩어리', ops: ['나란히 놓기', '맞물리기', '둘러 놓기', '흩어 놓기', '작은 상자 모으기', '직각 섞어 놓기', '다발 묶기', '엇갈려 쌓기', '돌려 쌓기', '윤곽 안에 담기', '어긋나 잇기'] },
  단: { name: '기단과 탑', ops: ['기단과 탑'] },
  붙임: { name: '붙이기·내밀기', ops: ['덧붙이기', '코어 내놓기', '다리로 잇기', '내밀기'] },
  비움: { name: '비우기', ops: ['중정 파기', '뚫기', '파내기', '매트', '벌리기'] },
  들기: { name: '들기·묻기', ops: ['들어올리기', '묻기'] },
  윤곽: { name: '높이 따라 윤곽', ops: ['좁히기', '굵기 바꾸기', '비틀기', '물러나기', '깎기', '기울이기', '면 쪼개기'] },
  지붕: { name: '지붕·바닥 면', ops: ['지붕 꼴 정하기', '비탈 지붕 잇기', '끌어올리기', '바닥 기울이기'] },
  겉: { name: '겉 두르기', ops: ['감싸기', '열주 두르기', '겉 굽이기'] },
  구조: { name: '사전 밖(구조·벽·움직임)', ops: ['벽 세우기', '막 걸기', '매달아 꼴 찾기', '구조에 매달기', '구조로 정하기', '움직이기'] },
};
export const famOf = Object.fromEntries(Object.entries(FAM).flatMap(([k, f]) => f.ops.map((o) => [o, k])));
// 조작이 일하는 자리(같은 자리를 두 조작이 다투는지 보려고). 우리 값 매김
export const PLACE = {
  몸꼴: [...FAM.축.ops, '맞물리기', '윤곽 안에 담기'], 배치: ['나란히 놓기', '둘러 놓기', '흩어 놓기', '작은 상자 모으기', '직각 섞어 놓기', '다발 묶기', '어긋나 잇기', '다리로 잇기'],
  층: ['엇갈려 쌓기', '돌려 쌓기', '기단과 탑'], 옆: ['덧붙이기', '코어 내놓기'], 위층변: ['내밀기'], 가운데: ['중정 파기', '매트', '벌리기'], 아래: ['뚫기', '파내기', '들어올리기'],
  땅: ['묻기'], 지붕: ['지붕 꼴 정하기', '비탈 지붕 잇기', '끌어올리기', '깎기', '막 걸기'], 윤곽: ['좁히기', '굵기 바꾸기', '비틀기', '물러나기', '면 쪼개기'], 벽면: ['기울이기'], 바닥: ['바닥 기울이기'], 겉: ['감싸기', '열주 두르기', '겉 굽이기', '움직이기'],
  구조: ['벽 세우기', '매달아 꼴 찾기', '구조에 매달기', '구조로 정하기'],
};
export const placeOf = Object.fromEntries(Object.entries(PLACE).flatMap(([k, l]) => l.map((o) => [o, k])));

// 되풀이되는 엮음 후보: 앞 무리(또는 조작) → 뒤 무리. 이름과 문장은 우리 제안
const F = (k) => FAM[k].ops;
export const COMBOS = [
  { id: 'K1', name: '나눈 덩어리마다 지붕', a: [...F('여럿'), '기단과 탑'], b: ['지붕 꼴 정하기', '비탈 지붕 잇기', '끌어올리기'], lines: ['덩어리 M 이 있을 때, M 을 단위 U 로 나눠 나란히(또는 기단 위에) 놓는다.', '단위 U 마다, U 의 지붕을 같은 꼴 R 로 바꾸고 용마루를 U 의 긴 축에 맞춘다.'] },
  { id: 'K2', name: '여러 덩어리 사이를 비우기', a: [...F('여럿'), '기단과 탑'], b: F('비움'), lines: ['덩어리 M 이 있을 때, M 을 덩어리 목록 U 로 나눠 놓는다.', 'U 사이(또는 U 가 두른 가운데)에 빈 곳 V 가 남을 때, V 를 하늘이나 길까지 연다.'] },
  { id: 'K3', name: '선을 긋고 곁에 붙이거나 내밀기', a: F('축'), b: F('붙임'), lines: ['축 L 이 있을 때, L 을 따라 폭 W 의 몸을 놓는다.', '몸의 변 E 가 L 과 나란할 때, E 에 덩어리를 덧붙이거나 위층을 D m 내민다.'] },
  { id: 'K4', name: '뜰을 파고 둘레 면을 기울이기', a: F('비움'), b: [...F('지붕'), ...F('윤곽')], lines: ['덩어리 M 의 깊이가 D m 를 넘을 때, M 가운데를 하늘까지 비운다.', '뜰 V 둘레의 몸 R 에서, R 의 지붕이나 바닥의 모서리 P 를 까닭 쪽으로 기울인다.'] },
  { id: 'K5', name: '몸을 정하고 겉을 한 겹', a: [...F('축'), ...F('여럿'), '기단과 탑', ...F('붙임'), ...F('윤곽'), ...F('비움')], b: F('겉'), lines: ['덩어리 M(축·쌓기·비우기 어느 것이든)이 정해졌을 때,', 'M 에서 D m 떨어진 껍질 S(망·기둥 열·굽은 겉)로 M 을 두른다.'] },
  { id: 'K6', name: '기단 위 몸에 한 가지 더', a: ['기단과 탑'], b: [...F('윤곽'), ...F('지붕'), ...F('겉'), '다리로 잇기', '벌리기'], lines: ['덩어리 P 가 세 층보다 낮을 때, P 위에 몸 T 를 놓는다.', 'T 에만, T 를 비틀거나 기울이거나 지붕 꼴 R 을 얹거나 기둥 열을 두른다.'] },
  { id: 'K7', name: '들어 올리고 아래·위를 쓰기', a: ['들어올리기'], b: [...F('붙임'), ...F('비움'), ...F('지붕'), ...F('윤곽'), ...F('축'), '다발 묶기'], lines: ['덩어리 M 이 땅에 닿을 때, M 을 한 층 위로 옮기고 기둥을 놓는다.', '비운 1층 G 나 M 의 윗면에서, 마당을 파거나 판을 내밀거나 지붕 꼴을 얹는다.'] },
  { id: 'K8', name: '높이 따라 윤곽을 바꾸고 아래·가운데를 비우기', a: F('윤곽'), b: [...F('비움'), '들어올리기'], lines: ['덩어리 M 이 있을 때, M 의 윤곽을 높이 z 에서 k(z) 배로 바꾼다(좁히기·불리기·깎기).', '바뀐 윤곽 아래 남은 자리 G 에서, G 를 비워 마당이나 뜰로 연다.'] },
  { id: 'K9', name: '묻고 위를 열기', a: ['묻기'], b: [...F('비움'), ...F('지붕'), '막 걸기', '내밀기'], lines: ['땅 T 가 비탈이거나 높이를 낮춰야 할 때, 덩어리 M 의 아래 K 층을 T 아래로 내린다.', 'M 의 윗면(땅과 같은 높이)에서, 뜰을 파거나 지붕을 얹어 빛을 들인다.'] },
  { id: 'K11', name: '긴 몸에 지붕 한 꼴', a: F('축'), b: ['지붕 꼴 정하기', '비탈 지붕 잇기', '끌어올리기'], lines: ['축 L 이 있을 때, L 을 따라 폭 W 의 몸을 놓는다.', '몸 M 이 L 을 따라 길 때, M 의 지붕을 L 을 따라 한 꼴 R 로 바꾼다(볼트·굽이·박공).'] },
  { id: 'K10', name: '흩거나 나눈 덩어리를 다리로', a: [...F('여럿'), '기단과 탑'], b: ['다리로 잇기'], lines: ['덩어리 S, T 를 틈 D 를 두고 놓는다.', 'S 와 T 가 떨어져 있을 때, 층 K 에서 S 와 T 사이에 다리 B 를 놓는다.'] },
];

const r1 = (x) => Math.round(x * 10) / 10;
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2 ** 32; }; }
// 커브볼: 두 건물을 골라 서로 없는 조작을 맞바꾼다. 행 합·열 합이 그대로다
function curveball(rows, rand, n) {
  const R = rows.map((r) => [...r]);
  for (let t = 0; t < n; t++) {
    const i = Math.floor(rand() * R.length); let j = Math.floor(rand() * (R.length - 1)); if (j >= i) j++;
    const A = new Set(R[i]), B = new Set(R[j]);
    const a = R[i].filter((x) => !B.has(x)), b = R[j].filter((x) => !A.has(x));
    if (!a.length || !b.length) continue;
    const pool = [...a, ...b];
    for (let k = pool.length - 1; k > 0; k--) { const m = Math.floor(rand() * (k + 1)); [pool[k], pool[m]] = [pool[m], pool[k]]; }
    const na = pool.slice(0, a.length), nb = pool.slice(a.length);
    R[i] = [...R[i].filter((x) => B.has(x)), ...na]; R[j] = [...R[j].filter((x) => A.has(x)), ...nb];
  }
  return R;
}

export function stats({ perms = 2000, seed = 182 } = {}) {
  const C = cases();
  const multi = C.filter((c) => c.ops.length >= 2);
  const missing = multi.filter((c) => !LINKS[c.name]).map((c) => c.name);
  if (missing.length) throw new Error('엮음 기록이 없다: ' + missing.join(', '));
  // 차례를 적용한 기록
  const rec = multi.map((c) => {
    const [ord, ls] = LINKS[c.name];
    if (ord.length !== c.ops.length || ls.length !== c.ops.length - 1) throw new Error('차례·고리 수가 맞지 않다: ' + c.name);
    const ops = [...ord].map((d) => c.ops[+d]);
    const links = ls.map((s, i) => {
      const m = s.match(/^(이|대|따)(\d)?(선)?(자)?\s+(.*)$/); if (!m) throw new Error('고리 형식: ' + c.name + ' ' + s);
      const from = m[2] ? +m[2] - 1 : null, to = i + 1;
      const giver = from === null ? ops[i] : ops[from], recv = ops[to];
      const sameWhy = giver.why === recv.why && giver.why !== '?';
      return { rel: m[1], from, to, line: !!m[3], place: !!m[4], why: sameWhy, note: m[5], a: giver.op, b: recv.op };
    });
    return { ...c, ops, links, raw: c.ops };
  });
  const allLinks = rec.flatMap((c) => c.links);
  const rel = { 이: 0, 대: 0, 따: 0 }; allLinks.forEach((l) => rel[l.rel]++);
  const hand = { 선: allLinks.filter((l) => l.line).length, 자: allLinks.filter((l) => l.place).length, 까: allLinks.filter((l) => l.why).length, 없음: allLinks.filter((l) => !l.line && !l.place && !l.why).length };
  const nopsDist = { 1: 0, 2: 0, 3: 0, 4: 0 }; C.forEach((c) => nopsDist[c.ops.length]++);
  const mainPosRaw = { 첫: 0, 가운데: 0, 끝: 0 }, mainPos = { 첫: 0, 가운데: 0, 끝: 0 };
  for (const c of rec) {
    const p = (ops) => { const i = ops.findIndex((o) => o.main); return i === 0 ? '첫' : i === ops.length - 1 ? '끝' : '가운데'; };
    mainPosRaw[p(c.raw)]++; mainPos[p(c.ops)]++;
  }
  const reorder = rec.filter((c) => LINKS[c.name][0] !== [...Array(c.ops.length).keys()].join('')).map((c) => c.name);
  // 무리의 차례: 앞 → 뒤 (고리마다 받은 쪽 기준이 아니라 이웃한 두 조작)
  const famKeys = Object.keys(FAM);
  const trans = Object.fromEntries(famKeys.map((a) => [a, Object.fromEntries(famKeys.map((b) => [b, 0]))]));
  for (const c of rec) for (let i = 0; i + 1 < c.ops.length; i++) trans[famOf[c.ops[i].op]][famOf[c.ops[i + 1].op]]++;
  const famPos = Object.fromEntries(famKeys.map((k) => [k, { 첫: 0, 뒤: 0 }]));
  for (const c of rec) c.ops.forEach((o, i) => famPos[famOf[o.op]][i === 0 ? '첫' : '뒤']++);
  // 관계별 까닭 같음 비율
  const whyBy = Object.fromEntries(['이', '대', '따'].map((r) => { const L = allLinks.filter((l) => l.rel === r); return [r, { n: L.length, why: L.filter((l) => l.why).length }]; }));
  // 커브볼 기댓값
  const rows = C.map((c) => [...new Set(c.ops.map((o) => o.op))]);
  const hasAB = (row, A, B) => { const s = new Set(row); const a = A.filter((x) => s.has(x)), b = B.filter((x) => s.has(x)); return a.length && b.length && (a.length > 1 || b.length > 1 || a[0] !== b[0]); };
  const collide = (row) => { const seen = {}; let n = 0; for (const o of row) { const p = placeOf[o]; if (seen[p]) n = 1; seen[p] = 1; } return n; };
  const obsCombo = COMBOS.map((k) => rows.filter((r) => hasAB(r, k.a, k.b)).length);
  const obsColl = rows.filter((r) => collide(r)).length;
  const rand = rng(seed); let cur = rows; const nullCombo = COMBOS.map(() => []), nullColl = [];
  cur = curveball(cur, rand, 5000);
  for (let t = 0; t < perms; t++) {
    cur = curveball(cur, rand, 200);
    COMBOS.forEach((k, i) => nullCombo[i].push(cur.filter((r) => hasAB(r, k.a, k.b)).length));
    nullColl.push(cur.filter((r) => collide(r)).length);
  }
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const combos = COMBOS.map((k, i) => {
    const bl = rec.filter((c) => hasAB(c.ops.map((o) => o.op), k.a, k.b));
    // 차례: a 무리가 b 무리보다 먼저인 건물, a→b 고리가 이어받음인 건물
    const inOrder = bl.filter((c) => { const ia = c.ops.findIndex((o) => k.a.includes(o.op)), ib = c.ops.map((o) => k.b.includes(o.op)).lastIndexOf(true); return ia >= 0 && ib > ia; });
    const handed = bl.filter((c) => c.links.some((l) => k.b.includes(l.b) && (l.from === null ? false : k.a.includes(c.ops[l.from].op)) && l.rel !== '따'));
    const exp = mean(nullCombo[i]); const p = (nullCombo[i].filter((v) => v >= obsCombo[i]).length + 1) / (perms + 1);
    return { ...k, obs: obsCombo[i], exp: r1(exp), ratio: exp ? Math.round((obsCombo[i] / exp) * 100) / 100 : null, p: Math.round(p * 1000) / 1000, names: bl.map((c) => c.name), inOrder: inOrder.length, handed: handed.length, whyTop: topWhy(bl, k.b) };
  });
  const coll = { obs: obsColl, exp: r1(mean(nullColl)), p: Math.round(((nullColl.filter((v) => v <= obsColl).length + 1) / (perms + 1)) * 1000) / 1000, names: C.filter((c) => collide([...new Set(c.ops.map((o) => o.op))])).map((c) => c.name + '(' + collPlaces(c) + ')') };
  // 같은 자리에 둘 이상 놓인 조작 쌍이 무슨 관계였나(엮음 기록에서), 따로인 고리는 다른 자리였나
  const samePlace = rec.flatMap((c) => c.links.map((l) => ({ c: c.name, l, same: placeOf[l.a] === placeOf[l.b] })));
  const placeRel = { 같은자리: { 이: 0, 대: 0, 따: 0 }, 다른자리: { 이: 0, 대: 0, 따: 0 } };
  samePlace.forEach(({ l, same }) => placeRel[same ? '같은자리' : '다른자리'][l.rel]++);
  // 추천: 바로 앞 조작의 무리(지금 매스의 상태) → 다음 조작
  const nextBy = Object.fromEntries(famKeys.map((k) => [k, {}]));
  for (const c of rec) c.links.forEach((l, i) => { const prev = famOf[c.ops[i].op]; const o = c.ops[l.to]; const e = (nextBy[prev][o.op] ||= { n: 0, names: [], why: {}, hand: { 선: 0, 자: 0, 까: 0 }, rel: { 이: 0, 대: 0, 따: 0 } }); e.n++; e.names.push(c.name); e.why[o.why] = (e.why[o.why] || 0) + 1; if (l.line) e.hand.선++; if (l.place) e.hand.자++; if (l.why) e.hand.까++; e.rel[l.rel]++; });
  const opN = {}; rec.forEach((c) => c.ops.slice(1).forEach((o) => (opN[o.op] = (opN[o.op] || 0) + 1)));
  const recs = famKeys.filter((k) => k !== '구조').map((k) => {
    const tot = Object.values(nextBy[k]).reduce((s, e) => s + e.n, 0);
    const list = Object.entries(nextBy[k]).sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])).slice(0, 3).map(([op, e]) => ({ op, ...e, why: topKey(e.why) }));
    return { fam: k, tot, list };
  });
  // 첫 조작: 시작 도형 → 첫 조작의 무리
  const firstBy = {}; for (const c of rec) { const k = c.start; (firstBy[k] ||= {}); const f = famOf[c.ops[0].op]; firstBy[k][f] = (firstBy[k][f] || 0) + 1; }
  // 까닭 없음
  const noWhy = C.filter((c) => c.ops.some((o) => o.why === '?'));
  const byN = [2, 3, 4].map((n) => { const L = rec.filter((c) => c.ops.length === n).flatMap((c) => c.links); return { n, bldg: rec.filter((c) => c.ops.length === n).length, links: L.length, 따: L.filter((l) => l.rel === '따').length, 이: L.filter((l) => l.rel === '이').length }; });
  return { placeRel, C, N: C.length, rec, allLinks, rel, hand, nopsDist, mainPos, mainPosRaw, reorder, trans, famPos, whyBy, combos, coll, recs, firstBy, noWhy, byN, perms };
}
function topWhy(bl, B) { const w = {}; for (const c of bl) for (const o of c.ops) if (B.includes(o.op)) w[o.why] = (w[o.why] || 0) + 1; return topKey(w); }
function topKey(w) { const e = Object.entries(w).filter(([k]) => k !== '?').sort((a, b) => b[1] - a[1]); return e.length ? REASONS[e[0][0]] : '자료에 없음'; }
function collPlaces(c) { const s = {}; for (const o of new Set(c.ops.map((x) => x.op))) { const p = placeOf[o]; (s[p] ||= []).push(o); } return Object.entries(s).filter(([, l]) => l.length > 1).map(([p, l]) => `${p}: ${l.join('·')}`).join('; '); }
