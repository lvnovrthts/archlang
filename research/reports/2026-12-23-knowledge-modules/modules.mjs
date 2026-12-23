// #107 지식 모듈 구조 v0 시험. 엔진 코드가 아니라 이 보고서의 표·그림을 재현하는 최소 계산이다.
// 모듈 꼴은 시험 표기다. schema/ 와 요소 정의서는 바꾸지 않는다(A등급).
//   코어: 원자·관계·동사·문장 꼴·기록 계약·평가 자리. 이름 공간 'core' 는 보호된다(모듈이 다시 정의하지 못함).
//   모듈: 이름 공간 + 판(semver) + 코어 판 요구 + 의존 + 내보냄(액션·술어·형식·재료·문턱) + 채우는 자리.
//   기록: 첫 줄 '설정' 이 모듈 판을 잠그고(잠금), 판을 바꾸는 일은 끝에 붙는 '판 바꾸기' 줄이다.

export const r2 = (x) => Math.round(x * 100) / 100;

// ---------- 판(semver) ----------
export const parse = (v) => {
  const m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v);
  if (!m) throw new Error(`판 형식이 틀렸다: ${v}`);
  return m.slice(1).map(Number);
};
const cmp = (a, b) => { const x = parse(a), y = parse(b); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] - y[i]; return 0; };
/** '^1.2.0' = 같은 MAJOR(0.x 는 같은 MINOR) 이면서 그 판 이상. '1.2.0' = 정확히 그 판. */
export function satisfies(v, range) {
  if (!range.startsWith('^')) return cmp(v, range) === 0;
  const base = range.slice(1), [M, m] = parse(base), [vM, vm] = parse(v);
  if (cmp(v, base) < 0) return false;
  return M === 0 ? vM === 0 && vm === m : vM === M;
}

// ---------- 코어 ----------
// 코어는 이름과 꼴만 갖는다. 값(두께, 문턱, 형식 이름)은 갖지 않는다.
export const CORE = {
  name: 'core', ver: '0.1.0',
  enums: { 재료군: ['concrete', 'masonry', 'steel', 'wood', 'gypsum', 'glass', 'composite', 'other'] }, // EL-IfcWall material_group 정본
  verbs: ['놓기', '쪼개기', '합치기', '뚫기', '덧붙이기', '올리기', '옮기기', '라벨', '설정', '정하기', '판 바꾸기'],
  nouns: ['벽', '실', '축', '격자', '레벨', '판', '기둥', '보', '개구부', '문', '창', '난간', '대지', '구역', '점 질서', '뷰'],
  // 자리(slot): 모듈이 채우는 빈칸. 코어는 자리의 꼴과 판정 알고리즘만 준다.
  slots: {
    '재료': { 꼴: '{이름, 재료군(코어 열거), 두께, 우선순위}', 여럿: true },
    '복합 액션': { 꼴: '{이름, 인자 서명, 펼침, 결과 칸 꼴}', 여럿: true },
    '형식': { 꼴: '{이름, 범위, 액션 문장}', 여럿: true },
    '술어': { 꼴: '{이름, 읽는 칸, 참·거짓·모름}', 여럿: true },
    '다양성 축': { 꼴: '{이름, 값}', 여럿: true },
    '거르기 문턱': { 꼴: '{값, 쪽(이상·이하), 문턱(조건 → 수), 적용, 조항}', 여럿: false }, // 값마다 한 팩만
  },
};

// ---------- 예시 모듈 ----------
// 재료 모듈: 철근콘크리트 벽 종류(값은 시험값. 0.20 은 EL-IfcWall 기본값(추정)과 같게 둠)
const matBase = (ver, walls, note) => ({
  name: 'mat.rc-kr', ver, core: '^0.1.0', deps: {}, note,
  exports: { 재료: walls, 술어: [{ 이름: '내력벽인가', 읽는: '벽.재료' }] },
});
export const MODULES = [
  matBase('1.0.0', [
    { 이름: '내력벽', 재료군: 'concrete', 두께: 0.20, 우선순위: 2 },
    { 이름: '칸막이벽', 재료군: 'gypsum', 두께: 0.10, 우선순위: 1 },
  ], '처음 판'),
  matBase('1.1.0', [
    { 이름: '내력벽', 재료군: 'concrete', 두께: 0.20, 우선순위: 2 },
    { 이름: '칸막이벽', 재료군: 'gypsum', 두께: 0.10, 우선순위: 1 },
    { 이름: '내력벽250', 재료군: 'concrete', 두께: 0.25, 우선순위: 2 },
  ], 'MINOR: 새 이름 하나를 더함. 있던 이름의 뜻은 그대로'),
  matBase('2.0.0', [
    { 이름: '내력벽', 재료군: 'concrete', 두께: 0.25, 우선순위: 2 },
    { 이름: '칸막이벽', 재료군: 'gypsum', 두께: 0.10, 우선순위: 1 },
  ], 'MAJOR: 있던 이름(내력벽)의 두께가 바뀜'),
  // 디자인 언어 모듈: 중복도 띠(복합 액션 + 형식 + 술어 + 다양성 축). 기본 벽 종류를 재료 모듈에서 읽으므로 의존이 있다.
  ...['0.2.0', '0.3.0'].map((ver) => ({
    name: 'lang.corridor', ver, core: '^0.1.0', deps: { 'mat.rc-kr': ver === '0.2.0' ? '^1.0.0' : '^2.0.0' },
    note: ver === '0.2.0' ? '재료 모듈 1.x 에 맞춤' : '재료 모듈 2.x 에 맞춤(펼침은 같음)',
    exports: {
      '복합 액션': [{ 이름: '중복도 띠', 인자: ['길이', '복도', '칸', '깊이', '벽?'], 펼침: ['축 둘 놓기', '벽 놓기 ×(2 + 칸 × 2 + 2)', '실 놓기 ×(칸 × 2 + 1)'], 기본: { 벽: 'mat.rc-kr/내력벽' } }],
      형식: [{ 이름: '중복도형', 범위: '층', 문장: '중복도 띠 한 줄' }],
      술어: [{ 이름: '복도가 곧다', 읽는: '복도 실의 윤곽' }],
      '다양성 축': [{ 이름: '칸 수', 값: '정수' }],
    },
  })),
  // 법규 팩: 거르기 문턱. 값은 저장소에서 원문확인한 조항만(#75 C1~C4, #74 C2·C3). 쪽 'min' = 이상이어야 통과.
  {
    name: 'kr.law.bldg', ver: '1.0.0', core: '^0.1.0', deps: {}, note: '기준일 2026-12(시험). 조문이 바뀌어 문턱이 바뀌면 MAJOR',
    fills: ['거르기 문턱'],
    exports: {
      '거르기 문턱': [
        { 값: '복도 유효너비', 쪽: 'min', 적용: '공동주택 · 연면적 200㎡ 초과', 문턱: { 양옆거실: 1.8, 기타: 1.2 }, 조항: '피난방화규칙 제15조의2① 표(공동주택·오피스텔 줄), 영 제48조①' },
        { 값: '보행거리', 쪽: 'max', 적용: '거실 각 부분 → 직통계단', 문턱: { 기본: 30, 내화: 50, '16층 이상 공동주택': 40 }, 조항: '시행령 제34조①' },
      ],
      술어: [{ 이름: '양옆 거실', 읽는: '복도에 면한 실의 용도' }, { 이름: '내화 구조', 읽는: '주요구조부 재료' }],
    },
  },
  // 충돌 시험용 모듈(예시가 아님)
  { name: 'kr.law.local', ver: '0.1.0', core: '^0.1.0', deps: {}, note: '시험용: 같은 자리를 채우는 둘째 팩', fills: ['거르기 문턱'], exports: { '거르기 문턱': [{ 값: '복도 유효너비', 쪽: 'min', 적용: '전부', 문턱: { 양옆거실: 2.0, 기타: 1.5 }, 조항: '(가상의 지역 조례)' }] } },
  { name: 'bad.override', ver: '0.1.0', core: '^0.1.0', deps: {}, note: '시험용: 코어 이름을 다시 정의', exports: { 'core/벽': { 두께: 0.3 } } },
];
export const find = (name, ver) => MODULES.find((m) => m.name === name && m.ver === ver);

// ---------- 잠금 풀기와 충돌 규칙 ----------
// R1 이름은 '이름공간/이름' 으로만 가리킨다. 짧은 이름이 같아도 충돌이 아니다.
// R2 코어 이름 공간(core/…)과 코어 열거는 모듈이 다시 정의하지 못한다(덧붙이기만).
// R3 한 값만 받는 자리(거르기 문턱의 값마다)를 두 모듈이 채우면, 기록이 순서를 적지 않는 한 멈춘다.
// R4 한 잠금에 같은 모듈은 한 판만. 의존 범위를 못 맞추면 멈춘다(조용히 다른 판을 고르지 않는다).
// R5 잠금에 적힌 판이 없으면 멈춘다(가장 가까운 판으로 바꾸지 않는다).
export function resolve(lock, order = []) {
  const errors = [], mods = [];
  for (const [name, ver] of Object.entries(lock)) {
    if (name === 'core') { if (ver !== CORE.ver) errors.push(`R5 코어 판 ${ver} 이 없다`); continue; }
    const m = find(name, ver);
    if (!m) { errors.push(`R5 ${name}@${ver} 이 없다(다른 판으로 바꾸지 않는다)`); continue; }
    mods.push(m);
  }
  for (const m of mods) {
    if (!satisfies(lock.core, m.core)) errors.push(`R4 ${m.name}@${m.ver} 은 코어 ${m.core} 를 요구`);
    for (const [d, range] of Object.entries(m.deps)) {
      if (!lock[d]) errors.push(`R4 ${m.name}@${m.ver} 의 의존 ${d} 가 잠금에 없다`);
      else if (!satisfies(lock[d], range)) errors.push(`R4 ${m.name}@${m.ver} 은 ${d} ${range} 를 요구하는데 잠금은 ${lock[d]}`);
    }
    for (const k of Object.keys(m.exports)) {
      if (k.startsWith('core/')) errors.push(`R2 ${m.name} 이 코어 이름 ${k} 를 다시 정의`);
      else if (!CORE.slots[k]) errors.push(`R2 ${m.name} 의 ${k} 는 코어가 내준 자리가 아니다`);
    }
  }
  // R3: 거르기 문턱은 값마다 한 모듈
  const owner = {};
  for (const m of mods) for (const t of m.exports['거르기 문턱'] ?? []) (owner[t.값] ??= []).push(m.name);
  const thresholds = {};
  for (const [val, names] of Object.entries(owner)) {
    if (names.length > 1) {
      const pick = order.find((n) => names.includes(n));
      if (!pick) { errors.push(`R3 '${val}' 문턱을 ${names.join('·')} 가 함께 채운다(순서 없음)`); continue; }
      thresholds[val] = { from: pick, ...mods.find((m) => m.name === pick).exports['거르기 문턱'].find((t) => t.값 === val) };
    } else thresholds[val] = { from: names[0], ...mods.find((m) => m.name === names[0]).exports['거르기 문턱'].find((t) => t.값 === val) };
  }
  const materials = {};
  for (const m of mods) for (const w of m.exports.재료 ?? []) {
    if (!CORE.enums.재료군.includes(w.재료군)) errors.push(`R2 ${m.name}/${w.이름} 의 재료군 ${w.재료군} 은 코어 열거에 없다`);
    materials[`${m.name}/${w.이름}`] = w; // R1: 이름 공간이 붙은 이름이 열쇠
  }
  const actions = {};
  for (const m of mods) for (const a of m.exports['복합 액션'] ?? []) actions[`${m.name}/${a.이름}`] = { ...a, from: `${m.name}@${m.ver}` };
  return { ok: errors.length === 0, errors, lock: { ...lock }, materials, actions, thresholds };
}

// ---------- 기록과 펼침 ----------
// 기록 k 까지 펼칠 때의 잠금 = 0번 '설정' 의 모듈 목록에 k 까지의 '판 바꾸기' 줄을 차례로 덮은 것.
export function lockAt(log, k = log.length - 1) {
  const lock = { ...log[0].모듈 };
  for (const line of log.slice(1, k + 1)) if (line.동사 === '판 바꾸기') {
    for (const [n, v] of Object.entries(line.판)) { if (v === null) delete lock[n]; else lock[n] = v; }
  }
  return lock;
}

/** 중복도 띠 펼침: x 방향 길이 L, 복도 중심선 너비 c, 양쪽 칸 n 개(깊이 d). 벽 중심선 좌표(m). */
function corridorStrip({ 길이: L, 복도: c, 칸: n, 깊이: d }, wall) {
  const walls = [], rooms = [];
  const yS = 0, yC0 = d, yC1 = d + c, yN = d + c + d;
  const W = (id, a, b) => walls.push({ id, a, b, 재료: wall.key, 두께: wall.두께, 재료군: wall.재료군 });
  W('W-s', [0, yS], [L, yS]); W('W-c0', [0, yC0], [L, yC0]); W('W-c1', [0, yC1], [L, yC1]); W('W-n', [0, yN], [L, yN]);
  W('W-w', [0, yS], [0, yN]); W('W-e', [L, yS], [L, yN]);
  const b = L / n;
  for (let i = 1; i < n; i++) { W(`W-s${i}`, [i * b, yS], [i * b, yC0]); W(`W-n${i}`, [i * b, yC1], [i * b, yN]); }
  for (let i = 0; i < n; i++) {
    rooms.push({ id: `S${i + 1}`, poly: [[i * b, yS], [(i + 1) * b, yS], [(i + 1) * b, yC0], [i * b, yC0]], 쪽: '남' });
    rooms.push({ id: `N${i + 1}`, poly: [[i * b, yC1], [(i + 1) * b, yC1], [(i + 1) * b, yN], [i * b, yN]], 쪽: '북' });
  }
  rooms.push({ id: 'C', poly: [[0, yC0], [L, yC0], [L, yC1], [0, yC1]], 쪽: '복도', 용도: '복도' });
  return { walls, rooms, corridor: { id: 'C', centre: c, walls: ['W-c0', 'W-c1'] } };
}

export function expand(log, k = log.length - 1) {
  const R = resolve(lockAt(log, k), log[0].순서 ?? []);
  if (!R.ok) return { stopped: true, errors: R.errors, lock: R.lock };
  let model = { walls: [], rooms: [], corridor: null, 용도: log[0].용도 ?? null, 연면적: null };
  const trace = [];
  for (const line of log.slice(1, k + 1)) {
    if (line.동사 === '판 바꾸기') { trace.push(`${line.n} 판 바꾸기 ${JSON.stringify(line.판)}`); continue; }
    const act = R.actions[line.동사];
    if (act) {
      const wallKey = line.인자.벽 ?? act.기본.벽;
      const w = R.materials[wallKey];
      if (!w) return { stopped: true, errors: [`${line.n}: 재료 ${wallKey} 가 잠금 안 모듈에 없다`], lock: R.lock };
      Object.assign(model, corridorStrip(line.인자, { key: wallKey, ...w }));
      model.연면적 = line.인자.길이 * (2 * line.인자.깊이 + line.인자.복도);
      trace.push(`${line.n} ${line.동사} → 벽 ${model.walls.length}·실 ${model.rooms.length} (${act.from}, 벽 ${wallKey} ${w.두께})`);
    } else if (line.동사 === '정하기') {
      for (const r of model.rooms) if (line.대상.includes(r.id) || line.대상.includes(`*${r.쪽}`)) r.용도 = line.값;
      trace.push(`${line.n} 정하기 ${line.대상.join(',')} 용도=${line.값}`);
    } else return { stopped: true, errors: [`${line.n}: 동사 ${line.동사} 를 아는 모듈이 잠금에 없다`], lock: R.lock };
  }
  return { stopped: false, lock: R.lock, model, trace, judge: judge(model, R) };
}

// ---------- 판정(코어 알고리즘 + 팩의 문턱) ----------
const LIVING = new Set(['세대(거실)', '거실']);
/** 세 값: 범위 [lo, hi] 가 문턱 쪽에 온전히 있으면 통과, 온전히 반대쪽이면 실패, 걸치면 미정. */
export function tri(lo, hi, lim, side) {
  if (side === 'min') { if (lo >= lim - 1e-9) return '통과'; if (hi < lim - 1e-9) return '실패'; return '미정'; }
  if (hi <= lim + 1e-9) return '통과'; if (lo > lim + 1e-9) return '실패'; return '미정';
}
export function judge(model, R) {
  const c = model.corridor;
  if (!c) return [];
  const [w0, w1] = c.walls.map((id) => model.walls.find((w) => w.id === id));
  const clear = r2(c.centre - w0.두께 / 2 - w1.두께 / 2);
  const t = R.thresholds['복도 유효너비'];
  if (!t) return [{ 값: '복도 유효너비', 잰값: clear, 판정: '미정', 까닭: '팩 없음: 이 값을 거르는 문턱이 잠금에 없다' }];
  // 적용 조건(공동주택·연면적 200㎡ 초과)
  if (model.용도 == null || model.연면적 == null) return [{ 값: '복도 유효너비', 잰값: clear, 판정: '미정', 까닭: '적용 조건을 읽을 칸이 비었다', from: t.from }];
  if (model.용도 !== '공동주택' || model.연면적 <= 200) return [{ 값: '복도 유효너비', 잰값: clear, 판정: '통과', 까닭: '적용 대상 아님', from: t.from }];
  const sides = ['남', '북'].map((s) => model.rooms.filter((r) => r.쪽 === s).map((r) => r.용도));
  const known = sides.every((u) => u.every((x) => x));
  const both = known && sides.every((u) => u.some((x) => LIVING.has(x)));
  const lim = known ? (both ? t.문턱.양옆거실 : t.문턱.기타) : null;
  const v = known ? tri(clear, clear, lim, t.쪽) : tri(clear, clear, t.문턱.기타, t.쪽) === '실패' ? '실패' : tri(clear, clear, t.문턱.양옆거실, t.쪽) === '통과' ? '통과' : '미정';
  return [{ 값: '복도 유효너비', 잰값: clear, 문턱: lim, 판정: v, 까닭: known ? (both ? '양옆 거실' : '기타 복도') : '옆 실 용도 모름', from: t.from }];
}

// ---------- 시험 기록 ----------
export const BASE_LOCK = { core: '0.1.0', 'mat.rc-kr': '1.0.0', 'lang.corridor': '0.2.0', 'kr.law.bldg': '1.0.0' };
export const makeLog = (lock = BASE_LOCK, extra = []) => [
  { n: 0, 동사: '설정', 단위: 'm', 허용오차: 0.01, 용도: '공동주택', 모듈: { ...lock } },
  { n: 1, 동사: 'lang.corridor/중복도 띠', 인자: { 길이: 24, 복도: 1.4, 칸: 4, 깊이: 6 } },
  { n: 2, 동사: '정하기', 대상: ['*남'], 칸: '용도', 값: '세대(거실)' },
  { n: 3, 동사: '정하기', 대상: ['*북'], 칸: '용도', 값: '계단실·창고' },
  ...extra.map((e, i) => ({ n: 4 + i, ...e })),
];

export function scenarios() {
  const out = {};
  const L = makeLog();
  out.A = { 이름: '잠금 그대로(재료 1.0.0)', ...expand(L) };
  out.A2 = { 이름: '같은 기록 다시 펼침', ...expand(makeLog()) };
  out.B = { 이름: '법규 팩 없음', ...expand(makeLog({ core: '0.1.0', 'mat.rc-kr': '1.0.0', 'lang.corridor': '0.2.0' })) };
  out.C = { 이름: '재료 1.1.0(MINOR)', ...expand(makeLog({ ...BASE_LOCK, 'mat.rc-kr': '1.1.0' })) };
  const up1 = makeLog(BASE_LOCK, [{ 동사: '판 바꾸기', 판: { 'mat.rc-kr': '2.0.0' } }]);
  out.D1 = { 이름: '재료만 2.0.0 으로', ...expand(up1) };
  const up2 = makeLog(BASE_LOCK, [{ 동사: '판 바꾸기', 판: { 'mat.rc-kr': '2.0.0', 'lang.corridor': '0.3.0' } }]);
  out.D2 = { 이름: '재료 2.0.0 + 디자인 언어 0.3.0', ...expand(up2) };
  out.D2prefix = { 이름: '같은 기록을 판 바꾸기 앞(줄 3)까지', ...expand(up2, 3) };
  out.E = { 이름: '없는 판 1.0.1', ...expand(makeLog({ ...BASE_LOCK, 'mat.rc-kr': '1.0.1' })) };
  out.F1 = { 이름: '두 법규 팩, 순서 없음', ...expand(makeLog({ ...BASE_LOCK, 'kr.law.local': '0.1.0' })) };
  const withOrder = makeLog({ ...BASE_LOCK, 'kr.law.local': '0.1.0' }); withOrder[0].순서 = ['kr.law.local', 'kr.law.bldg'];
  out.F2 = { 이름: '두 법규 팩, 순서 적음(지역 먼저)', ...expand(withOrder) };
  out.G = { 이름: '코어 이름 다시 정의', ...expand(makeLog({ ...BASE_LOCK, 'bad.override': '0.1.0' })) };
  return out;
}
