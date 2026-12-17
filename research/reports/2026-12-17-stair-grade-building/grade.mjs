#!/usr/bin/env node
// #74 계단실 등급(stair_grade)을 건물 입력(층수·바닥면적·용도·주요구조부)에서 채우고, 그 결과로 문마다 egress_required(규칙 T1)를 계산한다.
// 근거 조문: 건축법 시행령 제34조·제35조(대통령령 제36817호, 2026.11.12. 시행), 피난방화규칙 제9조(국토교통부령 제1631호, 2026.10.6. 시행).
// 이것은 리서치 시험 스크립트다. 엔진이 아니다. 실행: node grade.mjs → results.json
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const RANK = { 직통: 0, 피난: 1, 특별피난: 2 };
const byRank = ['직통', '피난', '특별피난'];
export const maxGrade = (gs) => byRank[Math.max(0, ...gs.map((g) => RANK[g]))];

// 층 번호: 지상 n층 = n, 지하 n층 = -n (0 은 없다).
export const floorName = (n) => (n > 0 ? `${n}F` : `B${-n}`);

/**
 * 층 하나에 요구되는 계단실 등급(층 등급).
 * b = { residential: 공동주택, gallery: 갓복도식, fireproof: 주요구조부 내화·불연, compartment200: 5층 이상 200㎡ 이내마다 방화구획, floors: [...] }
 * f = { n, area }  (area = 그 층 바닥면적 ㎡)
 * 돌려주는 값: { grade, rule }  rule 은 근거 조문 표기.
 */
export function floorGrade(f, b) {
  const top = b.residential ? 16 : 11;
  // 제35조②: (갓복도식 공동주택 제외) 11층(공동주택 16층) 이상 층, 지하 3층 이하 층. 바닥면적 400㎡ 미만 층 제외.
  if (!(b.residential && b.gallery) && f.n >= top && f.area >= 400) return { grade: '특별피난', rule: '영35②' };
  if (f.n <= -3 && f.area >= 400) return { grade: '특별피난', rule: '영35②' };
  // 제35조①: 5층 이상 또는 지하 2층 이하인 층의 직통계단 → 피난 또는 특별피난.
  if (f.n >= 5 || f.n <= -2) {
    // 단서: 주요구조부 내화·불연 + (5층 이상 층 바닥면적 합계 200㎡ 이하 | 200㎡ 이내마다 방화구획). 지상층에만 적용(추정, D-099).
    if (f.n >= 5 && b.fireproof) {
      const sum5 = b.floors.filter((x) => x.n >= 5).reduce((s, x) => s + x.area, 0);
      if (sum5 <= 200) return { grade: '직통', rule: '영35①단서1' };
      if (b.compartment200) return { grade: '직통', rule: '영35①단서2' };
    }
    return { grade: '피난', rule: '영35①' };
  }
  return { grade: '직통', rule: '영34①' };
}

/**
 * 제34조②: 직통계단 2개소 이상이 필요한가. 이 시험은 제4호(제1~3호 외 용도, 3층 이상 층 거실 400㎡)와 제5호(지하층 거실 200㎡)만 본다.
 * 업무시설(오피스텔 제외)이 제1~3호 밖이라는 것은 추정(C14).
 */
export function needsTwoStairs(b) {
  const hits = [];
  for (const f of b.floors) {
    if (f.n >= 3 && f.habitable >= 400) hits.push(`${floorName(f.n)} 영34②4`);
    if (f.n < 0 && f.habitable >= 200) hits.push(`${floorName(f.n)} 영34②5`);
  }
  return { two: hits.length > 0, hits };
}

/**
 * 계단 하나의 등급. mode 'stair' = 지나는 층 등급의 최댓값을 계단 전체에(D-096 추천안 A),
 * mode 'floor' = 층마다 그 층 등급을 그 층의 문에만(D-096 B안).
 * 추가로 둔 직통계단도 같은 조건을 받는다(법제처 20-0035, C17): 계단마다 따로 계산하고 '필수 계단만' 거르지 않는다.
 */
export function stairGrade(stair, b) {
  const served = b.floors.filter((f) => stair.serves.includes(f.n));
  return maxGrade(served.map((f) => floorGrade(f, b).grade));
}

/**
 * 문마다 egress_required (문 정의서 규칙 T1, v0.6 제안).
 * 층마다 계단 st 에 대해: 등급이 피난이면 Ds(복도 → 계단실) 하나, 특별피난이면 Ds(복도 → 부속실)와 Dv(부속실 → 계단실).
 * 피난층(1F)은 계단에서 밖으로 나가는 방향이라 이 표에 넣지 않는다(T1 은 '계단실로 들어가는' 문만 본다).
 * 옥외 피난계단(outdoor)은 규칙 제9조②2 나목에 열림 방향 문구가 없어 T1 을 켜지 않는다(D-098 추천안).
 */
export function doorTable(b, mode = 'stair') {
  const rows = [];
  for (const st of b.stairs) {
    const sg = stairGrade(st, b);
    for (const n of st.serves) {
      if (n === 1) continue;
      const f = b.floors.find((x) => x.n === n);
      const g = mode === 'stair' ? sg : floorGrade(f, b).grade;
      const doors = sg === '특별피난' ? [['Ds', '복도', '부속실'], ['Dv', '부속실', '계단실']] : [['Ds', '복도', '계단실']];
      for (const [k, from, to] of doors) {
        const req = !st.outdoor && (g === '피난' || g === '특별피난');
        const law = !req ? '-' : g === '특별피난' ? '규칙 9②3 카목' : '규칙 9②1 바목';
        rows.push({ floor: floorName(n), n, stair: st.id, door: `${st.id}-${floorName(n)}-${k}`, kind: k, from, to, grade: g, egress_required: req, law });
      }
    }
  }
  return rows;
}

// ---------- 예제 건물 ----------
const range = (a, z) => Array.from({ length: z - a + 1 }, (_, i) => a + i).filter((n) => n !== 0);

/** A: 지상 5층 업무시설, RC(주요구조부 내화), 층마다 150㎡. 계단 하나. */
export function buildingA(area = 150) {
  return {
    id: area === 150 ? 'A' : "A'",
    name: `지상 5층 업무시설, 층 ${area}㎡`,
    residential: false, gallery: false, fireproof: true, compartment200: false,
    floors: range(1, 5).map((n) => ({ n, area, habitable: Math.round(area * 0.8) })),
    stairs: [{ id: 'ST', serves: range(1, 5), outdoor: false }],
  };
}

/** B: 지상 12층·지하 3층 업무시설, RC. 1~11층 600㎡, 12층 350㎡(후퇴), 지하 600㎡(B3 은 주차·기계, 거실 없음). 계단 둘. */
export function buildingB() {
  const floors = range(-3, 12).map((n) => {
    const area = n === 12 ? 350 : 600;
    const habitable = n === -3 ? 0 : n < 0 ? 150 : Math.round(area * 0.8);
    return { n, area, habitable };
  });
  return {
    id: 'B', name: '지상 12층·지하 3층 업무시설',
    residential: false, gallery: false, fireproof: true, compartment200: false,
    floors,
    stairs: [{ id: 'ST1', serves: range(-3, 12), outdoor: false }, { id: 'ST2', serves: range(-3, 12), outdoor: false }],
  };
}

export function run() {
  const out = {};
  for (const b of [buildingA(150), buildingA(250), buildingB()]) {
    out[b.id] = {
      name: b.name,
      floors: b.floors.map((f) => ({ ...f, name: floorName(f.n), ...floorGrade(f, b) })),
      stairs: b.stairs.map((s) => ({ id: s.id, grade: stairGrade(s, b) })),
      two: needsTwoStairs(b),
      doors: { stair: doorTable(b, 'stair'), floor: doorTable(b, 'floor') },
    };
  }
  // 등급 지도: 일반 건축물(내화, 단서 해당 없음)과 공동주택(갓복도식 아님)에서 층 번호 × 바닥면적 → 층 등급
  const map = (residential) => {
    const rows = [];
    for (const n of range(-4, 18)) {
      const cells = [];
      for (let a = 0; a <= 800; a += 10) {
        const b = { residential, gallery: false, fireproof: false, compartment200: false, floors: [{ n, area: a }] };
        cells.push(floorGrade({ n, area: a }, b).grade);
      }
      rows.push({ n, cells });
    }
    return rows;
  };
  out.map = { general: map(false), residential: map(true) };
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const r = run();
  writeFileSync(new URL('./results.json', import.meta.url), JSON.stringify(r, null, 1));
  for (const k of ['A', "A'", 'B']) {
    console.log(k, r[k].stairs.map((s) => `${s.id}:${s.grade}`).join(' '), r[k].two.two ? '2개소' : '1개소',
      r[k].floors.map((f) => `${f.name}:${f.grade}`).join(' '));
    console.log('  doors stair-mode req', r[k].doors.stair.filter((d) => d.egress_required).length, '/', r[k].doors.stair.length,
      ' floor-mode req', r[k].doors.floor.filter((d) => d.egress_required).length, '/', r[k].doors.floor.length);
  }
}
