// #95 평가 층 시험. 엔진 코드가 아니라 이 보고서의 표와 그림을 재현하는 최소 계산이다.
// #89 의 같은 48세대 일곱 안(plans.mjs)을 #89 read() 로 읽고, 네 층으로 나눠 매긴다.
//   거르기: 저장소에서 원문확인한 법규 값만(#74 C2·C3 보행거리, #75 제15조의2 표 복도 너비). 판정은 세 값(통과 / 실패 / 미정).
//   알림:   #74 floorGrade 로 계단실 등급(피난·특별피난)이 요구되는지. 편집을 막지 않는다(D-108).
//   점수:   KPI 넷(전용률, 두 방향 열린 세대 비율, 건축면적 합, 높이). 무게·순위는 두지 않는다.
//   다양성 축: #89 형식 축 값(접근, 높이 비, 윤곽).
import { HOUSING } from '../2026-12-19-form-type-axes/plans.mjs';
import { read, T as AXIS_T } from '../2026-12-19-form-type-axes/form.mjs';
import { floorGrade } from '../2026-12-17-stair-grade-building/grade.mjs';

export const r1 = (x) => Math.round(x * 10) / 10;
export const r2 = (x) => Math.round(x * 100) / 100;
export const r3 = (x) => Math.round(x * 1000) / 1000;
const eu = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const mh = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]);

// ---- 거르기 값 (저장소에서 원문확인한 조항만) ----
// 보행거리: 시행령 제34조① 30 m, 단서 주요구조부 내화·불연 50 m (16층 이상 공동주택의 16층 이상 층 40 m). #74 C2·C3.
export const WALK = { base: 30, fireproof: 50, tall: 40 };
// 복도 유효너비: 규칙 제15조의2① 표 공동주택·오피스텔 줄. 양옆 거실 1.8 m, 기타 1.2 m. 영 제48조① 연면적 200㎡ 초과. #75 C1·rules.mjs WIDTH_TABLE.
export const CORRIDOR = { both: 1.8, other: 1.2, grossOver: 200 };
// 벽 두께: #75 corridorGeom 의 시험값 0.2 m (추정). 중심선에서 반씩 뺀다.
export const WALL_T = 0.2;

/** 세 값 판정. lo = 확실한 아래 한계, hi = 근사 위 한계, lim = 문턱(이하 통과). */
export function tri(lo, hi, lim) {
  if (lo > lim) return '실패';
  if (hi <= lim) return '통과';
  return '미정';
}

/**
 * 보행거리 근사. 세대 문 → 가장 가까운 계단실 문.
 *   lo = 직선거리(어떤 경로도 이보다 짧을 수 없다).
 *   hi = 맨해튼 거리 + 세대 안 가장 먼 꼭짓점 → 세대 문 맨해튼 거리(세대 안 실 배치 전의 근사. 엄밀한 위 한계는 아니다).
 * 법은 "거실 각 부분" 에서 잰다. 세대 안 실이 없는 평면 단계에서는 lo 만 확정이다.
 */
export function walking(r, plan) {
  const stairs = r.doors.filter((d) => d.sp.some((s) => r.use[s] === '계단실')).map((d) => d.at);
  if (!stairs.length) return null; // 줄집: 공용 계단 없음
  const rows = r.unitDoors.map((u) => {
    const poly = plan.rooms.find((x) => x.id === u.unit).poly;
    const near = stairs.reduce((b, s) => (eu(u.at, s) < eu(u.at, b) ? s : b));
    const inUnit = Math.max(...poly.map((p) => mh(p, u.at)));
    return { unit: u.unit, door: u.at, stair: near, lo: r1(eu(u.at, near)), corr: r1(mh(u.at, near)), inUnit: r1(inUnit), hi: r1(mh(u.at, near) + inUnit) };
  });
  const lo = Math.max(...rows.map((x) => x.lo));
  const hiRow = rows.reduce((b, x) => (x.hi > b.hi ? x : b));
  return { lo, hi: hiRow.hi, worst: hiRow, rows };
}

/** 복도 너비. 단계마다 판정이 바뀐다: 중심선 → 벽 두께 → 세대 안 실 배치(양옆이 거실인가). */
export function corridor(r, gross) {
  if (gross <= CORRIDOR.grossOver) return [];
  return r.m.groups.filter((g) => g.kind !== '코어 직접').map((g) => {
    const twoSided = g.outShare < AXIS_T.oneSide; // #89 문턱 0.5: 바깥에 면한 길이가 세대에 면한 길이의 반 미만이면 양옆이 세대
    const centre = g.width, clear = r2(g.width - WALL_T);
    // 세대 덩어리만 있을 때: 양옆이 세대여도 그 옆 실이 거실인지는 모른다 → 요구는 1.8 또는 1.2
    const need = twoSided ? [CORRIDOR.other, CORRIDOR.both] : [CORRIDOR.other];
    const verdict = (w) => (w >= Math.max(...need) ? '통과' : w < Math.min(...need) ? '실패' : '미정');
    return { kind: g.kind, twoSided, centre, clear, need, plan: verdict(centre), walls: verdict(clear),
      rooms: { 거실: clear >= (twoSided ? CORRIDOR.both : CORRIDOR.other) ? '통과' : '실패', 비거실: clear >= CORRIDOR.other ? '통과' : '실패' } };
  });
}

// ---- KPI ----
// 방향: +1 = 클수록 좋음, -1 = 작을수록 좋음. 방향은 이 보고서의 기본값이고, 사람이 사업마다 뒤집을 수 있다(결정 요청 가).
export const KPI = {
  net: { name: '전용률', unit: '%', dir: +1 },
  dual: { name: '두 방향 열린 세대', unit: '%', dir: +1 },
  foot: { name: '건축면적 합', unit: '㎡', dir: -1 },
  height: { name: '높이', unit: 'm', dir: -1 },
};

/** a 가 b 를 누르나(파레토 지배). 모든 KPI 에서 같거나 낫고 하나 이상에서 낫다. eps = 같다고 볼 허용 오차(비율). */
export function dominates(a, b, keys, eps = 0) {
  let strict = false;
  for (const k of keys) {
    const d = KPI[k].dir * (a[k] - b[k]);
    const tol = eps * Math.max(Math.abs(a[k]), Math.abs(b[k]), 1e-9);
    if (d < -tol) return false;
    if (d > tol) strict = true;
  }
  return strict;
}

/** 파레토 전선. rows: [{id, ...kpi}], keys: KPI 이름. 실패한 안은 넣지 않는다(Deb 2000 규칙 1). */
export function pareto(rows, keys, eps = 0) {
  return rows.map((a) => {
    const by = rows.filter((b) => b !== a && dominates(b, a, keys, eps)).map((b) => b.id);
    return { id: a.id, front: by.length === 0, by };
  });
}

// ---- 일곱 안 평가 ----
export function evaluate() {
  return HOUSING.map((plan) => {
    const r = read(plan);
    const m = r.m;
    const blocks = plan.blocks ?? 1;
    const floors = plan.floors;
    const H = r1(floors * plan.fh);
    const gross = m.foot * floors * blocks;
    const units = m.units * floors * blocks;
    const dualN = m.faceDirs.filter((n) => n >= 2).length;
    const w = walking(r, plan);
    const fireproofKnown = false; // 매스·평면 단계에서는 주요구조부 재료를 모른다
    const walkLim = fireproofKnown ? WALK.fireproof : WALK.base;
    const walk = w && {
      ...w,
      plan: tri(w.lo, Infinity, walkLim) === '실패' ? '실패' : '미정', // 평면(세대 덩어리): 세대 안이 없어 lo 만 확정
      base: tri(w.lo, w.hi, WALK.base), // 실 배치 근사 + 일반 구조 30 m
      fire: tri(w.lo, w.hi, WALK.fireproof), // 실 배치 근사 + 내화 50 m
    };
    const cor = corridor(r, gross);
    const fl = Array.from({ length: floors }, (_, i) => ({ n: i + 1, area: m.foot }));
    const grade = floorGrade({ n: floors, area: m.foot }, { residential: true, gallery: r.v.access === '편복도', fireproof: false, compartment200: false, floors: fl });
    const k = {
      net: r3(m.unitArea / m.foot),
      dual: r3(dualN / m.units),
      foot: r1(m.foot * blocks),
      height: H,
    };
    // 거르기 종합: 단계마다
    const pool = (xs) => (xs.includes('실패') ? '실패' : xs.includes('미정') ? '미정' : '통과');
    const filt = {
      mass: '통과', // 매스 단계에서 판정할 수 있는 확인된 조항이 이 일곱 안에 걸리지 않는다(아래 본문)
      plan: pool([...(walk ? [walk.plan] : []), ...cor.map((c) => c.walls)]),
      rooms: pool([...(walk ? [walk.base] : []), ...cor.map((c) => c.rooms.거실)]),
    };
    return {
      id: plan.id, name: plan.name, floors, blocks, units, gross: r1(gross),
      axes: { ...r.v }, m: { foot: m.foot, unitArea: m.unitArea, depth: m.depth, faceDirs: m.faceDirs, dualN, env: m.env, common: m.common },
      kpi: k, walk, corridor: cor, alert: { stairGrade: grade.grade, rule: grade.rule }, filter: filt,
      ok: r.ok,
    };
  });
}

// MAP-Elites 식 격자: 기술자 두 축의 칸마다 한 KPI 로 가장 좋은 안 하나만 남긴다(Mouret·Clune 2015 의 뼈대).
export function elites(rows, xAxis, yAxis, kpiKey) {
  const cells = {};
  for (const r of rows) {
    const key = `${r.axes[xAxis]}|${r.axes[yAxis]}`;
    const cur = cells[key];
    if (!cur || KPI[kpiKey].dir * (r.kpi[kpiKey] - cur.kpi[kpiKey]) > 0) cells[key] = r;
  }
  const kept = new Set(Object.values(cells).map((r) => r.id));
  return { cells: Object.fromEntries(Object.entries(cells).map(([k, r]) => [k, r.id])), dropped: rows.filter((r) => !kept.has(r.id)).map((r) => ({ id: r.id, cell: `${r.axes[xAxis]}|${r.axes[yAxis]}`, by: cells[`${r.axes[xAxis]}|${r.axes[yAxis]}`].id })) };
}
