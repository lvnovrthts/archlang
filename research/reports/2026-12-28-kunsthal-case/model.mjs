// #140 쿤스트할(OMA, 1992) 개념 모형, 형식 기록, 검사.
// 경고: 이 실행은 웹 페이지와 도면을 열 수 없었다. 높이 차 6 m(#101 C38, 원문확인 재인용)를 뺀
// 모든 치수와 자리는 기억에 기댄 추정이다. 숫자를 바꾸면 그림과 검사가 따라 바뀐다.
// 좌표: x 동쪽 +, y 북쪽 +, z 위 +. 상자 남쪽(y=0)이 둑, 북쪽(y=60)이 뮤지엄파크다. 단위 m.
// 치수는 구조 선(기둥 중심선, 슬래브 끝선)에 건다(D-234). 겉면은 구법이 더한 셈 값이라 여기서는 그리지 않는다.
import { verdictOf, node } from '../2026-12-25-form-overlap-merge/merge.mjs';

// ---------- 치수 (출처 종류: '적힌 값' | '문으로 추론' | '기억') ----------
export const DIMS = [
  { key: 'dz', label: '공원과 둑의 높이 차', v: 6, kind: '적힌 값', grade: '원문확인', ref: 'C2' },
  { key: 'W', label: '상자 동서 길이(구조 선)', v: 60, kind: '기억', grade: '추정', ref: 'C5' },
  { key: 'D', label: '상자 남북 길이(구조 선)', v: 60, kind: '기억', grade: '추정', ref: 'C5' },
  { key: 'road', label: '도로 폭(남쪽 가장자리, y 0~7)', v: 7, kind: '기억', grade: '추정', ref: 'C6' },
  { key: 'r1', label: '바깥 경사로 폭(x 26~32)', v: 6, kind: '기억', grade: '추정', ref: 'C7' },
  { key: 'r2', label: '안쪽 경사로 폭(x 32~36)', v: 4, kind: '기억', grade: '추정', ref: 'C8' },
  { key: 'bridge', label: '경사로가 둑 높이로 도로를 건너는 길이(y −4~10)', v: 14, kind: '기억', grade: '추정', ref: 'C7' },
  { key: 'audHi', label: '강당 바닥 높은 끝(y 30)', v: 6, kind: '기억', grade: '추정', ref: 'C9' },
  { key: 'audLo', label: '강당 바닥 낮은 끝(y 60)', v: 3.5, kind: '기억', grade: '추정', ref: 'C9' },
  { key: 'roofW', label: '서쪽 지붕 높이', v: 12, kind: '기억', grade: '추정', ref: 'C5' },
  { key: 'roofE', label: '홀 2 지붕 높이', v: 13, kind: '기억', grade: '추정', ref: 'C11' },
  { key: 'span2', label: '홀 2 동서 기둥 없는 폭(x 36~60)', v: 24, kind: '기억', grade: '추정', ref: 'C11' },
  { key: 'gridW', label: '서쪽 기둥 간격', v: 6, kind: '기억', grade: '추정', ref: 'C12' },
  { key: 'gridH1', label: '홀 1 기둥 간격', v: 4.5, kind: '기억', grade: '추정', ref: 'C12' },
];
const V = Object.fromEntries(DIMS.map((d) => [d.key, d.v]));
export const { W, D, dz } = V;
export const LV = { park: 0, dike: dz, roofW: V.roofW, roofE: V.roofE };
export const X = { w1: 26, r1a: 26, r1b: 32, r2a: 32, r2b: 36, e0: 36 };
export const Y = { road0: 0, road1: V.road, bridgeEnd: 10, audS: 30, h2N: 45 };

// ---------- 경사로 ----------
// 바깥 경사로 R1: 둑(y=−4, z=6) → 도로 위를 둑 높이로 건넘(y=10) → 공원(y=60, z=0)
export const R1 = { x: [X.r1a, X.r1b], pts: [[-4, dz], [Y.bridgeEnd, dz], [D, 0]] };
export const rampSlope = dz / (D - Y.bridgeEnd); // 오르내림 / 수평
// 안쪽 경사로 R2: 입구(바깥 경사로 중간)에서 남으로 둑 높이까지 오른다. 기울기는 R1 과 같다고 둔다(추정).
export const entrance = { y: Y.bridgeEnd + (D - Y.bridgeEnd) / 2, z: dz / 2 };
export const R2 = { x: [X.r2a, X.r2b], pts: [[Y.bridgeEnd, dz], [entrance.y, entrance.z], [D, 0]] };
export const zOnRamp = (y, pts = R1.pts) => {
  for (let i = 0; i < pts.length - 1; i++) {
    const [y0, z0] = pts[i], [y1, z1] = pts[i + 1];
    if (y >= y0 && y <= y1) return z0 + ((z1 - z0) * (y - y0)) / (y1 - y0);
  }
  return null;
};
// 강당 바닥(서쪽 북반, y 30~60)도 북으로 내려간다
export const audSlope = (V.audHi - V.audLo) / (D - Y.audS);
export const zAud = (y) => V.audHi - audSlope * (y - Y.audS);

// ---------- 구역(범위). 범위 나무: 건물 ⊃ 구역 ⊃ 면 ----------
export const ZONES = [
  { id: 'Z1', name: '도로', box: [0, Y.road0, W, Y.road1], z: [0, dz - 0.9], use: '동서로 지나는 차도(건물 아래)', open: true },
  { id: 'Z2', name: '바깥 경사로', box: [X.r1a, -4, X.r1b, D], z: [0, dz], use: '남북으로 지나는 공공 경사로', open: true },
  { id: 'Z3', name: '안쪽 경사로·입구', box: [X.r2a, Y.road1, X.r2b, D], z: [0, dz], use: '입구와 안쪽 경사로' },
  { id: 'Z4', name: '식당', box: [0, Y.audS, X.w1, D], z: [0, V.audLo], use: '공원 높이, 천장이 강당 바닥을 따라 기운다' },
  { id: 'Z5', name: '강당', box: [0, Y.audS, X.w1, D], z: [V.audLo, V.roofW], use: '기운 바닥의 강당' },
  { id: 'Z6', name: '홀 3', box: [0, 0, X.w1, Y.audS], z: [dz, V.roofW], use: '둑 높이, 도로 위' },
  { id: 'Z7', name: '홀 1', box: [X.e0, Y.road1, W, D], z: [0, dz], use: '공원 높이, 기둥이 촘촘하다' },
  { id: 'Z8', name: '홀 2', box: [X.e0, 0, W, Y.h2N], z: [dz, V.roofE], use: '둑 높이, 기둥 없는 큰 칸, 도로 위' },
  { id: 'Z9', name: '옥상 마당', box: [X.e0, Y.h2N, W, D], z: [dz, dz], use: '홀 1 지붕 위 바깥 마당' },
  { id: 'Z10', name: '서쪽 아래칸', box: [0, Y.road1, X.w1, Y.audS], z: [0, dz], use: '홀 3 아래 지원 공간(쓰임 모름)' },
];
export const zone = (id) => ZONES.find((z) => z.id === id);

// ---------- 기둥 (구조 선) ----------
// 서쪽: 6 m 격자. 강당 구역에서는 아래(식당)와 위(강당 지붕을 받치는) 기둥 줄이 어긋난다고 둔다(기억, 추정).
// 홀 1: 4.5 m 촘촘한 격자, 둑 높이(홀 2 바닥)에서 끝난다. 홀 2: 기둥 없음, 지붕 보가 24 m 를 건넌다.
export function columns() {
  const out = [];
  const g = V.gridW;
  for (let x = g; x < X.w1; x += g) {
    for (let y = Y.road1 + 2; y <= D - 1; y += g) {
      const inAud = y > Y.audS;
      out.push({ x, y, z: [0, inAud ? zAud(y) : dz], zone: inAud ? 'Z4' : 'Z10', layer: '아래' });
      // 위 기둥: 강당은 반 칸 밀린 줄(어긋남), 홀 3 은 같은 줄
      const dx = inAud ? g / 2 : 0;
      if (x + dx < X.w1) out.push({ x: x + dx, y, z: [inAud ? zAud(y) : dz, V.roofW], zone: inAud ? 'Z5' : 'Z6', layer: '위' });
    }
  }
  // 홀 3 은 도로 위로 나온다: 도로 남쪽 가장자리(y=0)에 기둥 줄 하나가 땅까지 내려간다
  for (let x = g; x < X.w1; x += g) out.push({ x, y: 0.0, z: [0, V.roofW], zone: 'Z6', layer: '통' });
  const h = V.gridH1;
  for (let x = X.e0 + h; x < W - 0.1; x += h) for (let y = Y.road1 + h; y < D - 0.1; y += h) out.push({ x, y, z: [0, dz], zone: 'Z7', layer: '아래' });
  // 홀 2 의 남쪽 끝 기둥(도로 남쪽 가장자리)
  for (const x of [X.e0, W]) out.push({ x, y: 0, z: [0, V.roofE], zone: 'Z8', layer: '통' });
  return out;
}
// 전이 검사(#135 D-223): 위 기둥 아래 0.45 m 안에 아래 기둥이 없으면 전이 부재가 필요하다
export const TRANSFER_TOL = 0.45;
export function transfers(cols = columns()) {
  const up = cols.filter((c) => c.layer === '위');
  const low = cols.filter((c) => c.layer === '아래' || c.layer === '통');
  return up.map((c) => {
    const near = low.filter((l) => Math.abs(l.y - c.y) < 0.01).map((l) => Math.abs(l.x - c.x));
    const d = near.length ? Math.min(...near) : Infinity;
    return { ...c, offset: d, needs: d > TRANSFER_TOL };
  });
}

// ---------- 면과 재료 ----------
// 면마다 가로 구간(면 안 범위)을 나눠 구법과 입면 유형을 적는다. 면 안 범위는 지금 기록 꼴에 없다(못 적음 F15).
// 구법 이름은 #138 의 아홉(M1~M9). 골 폴리카보네이트·강 그레이팅은 목록 밖.
export const FACES = {
  남: [
    { from: 0, to: 26, z: [dz, V.roofW], mat: '석재 판(트래버틴)', M: 'M3', E: 'E5 패널 판', q: ['판 줄눈', '벽이 받침', '고름', '홑'] },
    { from: 26, to: 36, z: [dz, V.roofW], mat: '(경사로·입구 구멍)', M: null, E: '구멍', q: ['-', '-', '-', '-'] },
    { from: 36, to: 60, z: [dz, V.roofE], mat: '유리', M: 'M5', E: 'E4 유리 격자', q: ['멀리언 격자', '뼈대가 뒤로', '고름', '홑'] },
  ],
  북: [
    { from: 0, to: 26, z: [0, V.roofW], mat: '유리(식당·강당)', M: 'M5', E: 'E4 유리 격자', q: ['멀리언 격자', '뼈대가 뒤로', '고름', '홑'] },
    { from: 26, to: 32, z: [0, V.roofW], mat: '(경사로 구멍)', M: null, E: '구멍', q: ['-', '-', '-', '-'] },
    { from: 32, to: 60, z: [0, dz], mat: '골 폴리카보네이트', M: null, E: 'E6 이음매 없는 면', q: ['나누지 않음', '뼈대가 뒤로', '고름', '홑'] },
    { from: 36, to: 60, z: [dz, V.roofE], mat: '노출 콘크리트 + 유리', M: 'M1', E: 'E1 구멍 벽', q: ['구멍', '벽이 받침', '변주', '홑'] },
  ],
  동: [
    { from: 0, to: 45, z: [dz, V.roofE], mat: '골 폴리카보네이트', M: null, E: 'E6 이음매 없는 면', q: ['나누지 않음', '뼈대가 뒤로', '고름', '홑'] },
    { from: 7, to: 60, z: [0, dz], mat: '유리', M: 'M5', E: 'E4 유리 격자', q: ['멀리언 격자', '뼈대가 뒤로', '고름', '홑'] },
  ],
  서: [
    { from: 0, to: 30, z: [dz, V.roofW], mat: '석재 판(트래버틴)', M: 'M3', E: 'E5 패널 판', q: ['판 줄눈', '벽이 받침', '고름', '홑'] },
    { from: 30, to: 60, z: [0, V.roofW], mat: '유리 + 석재 띠', M: 'M5', E: 'E2 띠창', q: ['층 띠', '뼈대가 뒤로', '고름', '홑'] },
  ],
};

// ---------- 형식 기록 (범위마다 한 줄) ----------
// br: 갈래, f: 형식 이름, scope: 구역 id 또는 '건물'. grade 는 이 줄(이름 + 범위)의 등급.
export const LINES = [
  { id: 'K1', br: '매스', f: '상자 하나', scope: '건물', grade: '추정', basis: 'C5. #98 매스 형식에 "상자 하나"는 따로 없다(형식 없음 = 바탕)' },
  { id: 'K2', br: '매스', f: '꿰뚫기(길이 지난다)', scope: '건물', grade: '추정', basis: 'C6, C7. 목록 61개 밖. 새 형식 후보' },
  { id: 'K3', br: '단면', f: '이어진 경사', scope: 'Z2', grade: '원문확인', basis: 'C1, C2: 경사로가 6 m 를 건너 두 땅을 잇는다' },
  { id: 'K4', br: '단면', f: '이어진 경사', scope: 'Z3', grade: '추정', basis: 'C8' },
  { id: 'K5', br: '단면', f: '경사 바닥', scope: 'Z5', grade: '추정', basis: 'C1(기운 바닥판), C9(강당)' },
  { id: 'K6', br: '단면', f: '쌓기', scope: 'Z7', grade: '추정', basis: '홀 1 위에 홀 2·옥상 마당이 얹힌다(C10)' },
  { id: 'K7', br: '단면', f: '필로티', scope: 'Z6', grade: '추정', basis: '홀 3 이 도로 위에 얹힌다(C6). 반만 빈 필로티(#101)' },
  { id: 'K8', br: '단면', f: '필로티', scope: 'Z8', grade: '추정', basis: '홀 2 도 도로 위(C6)' },
  { id: 'K9', br: '평면', f: '고리', scope: '건물', grade: '추정', basis: 'C10: 경사로와 홀을 한 바퀴로 잇는 동선(로드맵의 예상)' },
  { id: 'K10', br: '평면', f: '열린 한 칸', scope: 'Z8', grade: '추정', basis: 'C11: 기둥 없는 홀 2' },
  { id: 'K11', br: '입면', f: '드러난 뼈대', scope: 'Z8', grade: '추정', basis: 'C13: 지붕 위로 드러난 보' },
  { id: 'K12', br: '입면', f: '온 유리', scope: 'Z4', grade: '추정', basis: 'C14: 공원 쪽 유리' },
  { id: 'K13', br: '입면', f: '들어 올림', scope: 'Z6', grade: '추정', basis: '도로 위로 든 홀 3 의 남쪽 면(C6)' },
  { id: 'K14', br: '구조', f: '구조형식(라멘, RC) @ 땅~지붕 × 서쪽', scope: 'Z4', grade: '추정', basis: 'C12. D-223 꼴' },
  { id: 'K15', br: '구조', f: '구조형식(라멘, RC, 어긋난 기둥) @ 강당', scope: 'Z5', grade: '추정', basis: 'C12. "어긋난 기둥"은 형식 16개 밖' },
  { id: 'K16', br: '구조', f: '구조형식(무량판, 촘촘한 기둥) @ 홀 1', scope: 'Z7', grade: '추정', basis: 'C12' },
  { id: 'K17', br: '구조', f: '구조형식(트러스 지붕·큰 보, 강) @ 홀 2', scope: 'Z8', grade: '추정', basis: 'C11, C13' },
  { id: 'K18', br: '재료', f: '구법(석재 판) @ 남·서 위', scope: 'Z6', grade: '추정', basis: 'C14. #138 M3' },
  { id: 'K19', br: '재료', f: '구법(커튼월) @ 북 서쪽', scope: 'Z4', grade: '추정', basis: 'C14. #138 M5' },
  { id: 'K20', br: '재료', f: '구법(골 폴리카보네이트)', scope: 'Z8', grade: '추정', basis: 'C14. #138 아홉 밖' },
];
export const PARENT = Object.fromEntries([['건물', null], ...ZONES.map((z) => [z.id, '건물'])]);
const up = (s) => { const out = []; for (let x = s; x; x = PARENT[x]) out.push(x); return out; };
export function meet(a, b, coarse = false) {
  if (coarse) return '건물';
  if (a.scope === b.scope) return a.scope;
  if (up(a.scope).includes(b.scope)) return a.scope;
  if (up(b.scope).includes(a.scope)) return b.scope;
  return null;
}
const TABLE_BR = ['평면', '단면', '입면', '매스'];
export function judge(a, b) {
  if (!TABLE_BR.includes(a.br) || !TABLE_BR.includes(b.br)) return '표 밖 갈래';
  const v = verdictOf(node(a.br, a.f), node(b.br, b.f));
  if (v == null) return '표 밖 형식';
  if (a.br !== b.br) return v === '빈' ? '갈래 사이 빈' : v;
  return v === '빈' ? '갈래 안 빈' : v;
}
export function check(lines = LINES, coarse = false) {
  const out = [];
  for (let i = 0; i < lines.length; i++) for (let j = i + 1; j < lines.length; j++) {
    const at = meet(lines[i], lines[j], coarse);
    if (!at) continue;
    if (lines[i].br === lines[j].br && lines[i].f === lines[j].f) continue; // 같은 형식이 다른 범위에 두 번
    out.push({ a: lines[i].id, b: lines[j].id, at, forms: [`${lines[i].br} ${lines[i].f}`, `${lines[j].br} ${lines[j].f}`], result: judge(lines[i], lines[j]) });
  }
  return out;
}
export const count = (res) => res.reduce((t, r) => ({ ...t, [r.result]: (t[r.result] || 0) + 1 }), {});

// ---------- 건물의 특징 22개를 우리 언어로 적어 본다 ----------
// s: 적힘 | 부분 | 못 적음. how: 어떻게 적었나 또는 왜 못 적나. need: 모자란 것.
export const FEATURES = [
  { id: 'F1', t: '정사각 상자 하나', s: '적힘', how: '매스 상자 + 구조 선 치수', need: '' },
  { id: 'F2', t: '동서 도로가 건물 아래를 지난다', s: '부분', how: '단면 필로티(Z6·Z8)로 근사', need: '"길이 지난다" 관계, 도로가 대지 요소인지' },
  { id: 'F3', t: '남북 공공 경사로가 상자를 가로지른다', s: '부분', how: '기운 판(ADR-0046 제안) + 범위 Z2', need: '기운 판 원자 확정, 바깥인데 건물 안인 자리' },
  { id: 'F4', t: '경사로가 둑 높이로 도로를 건넌다', s: '적힘', how: '판 @ 둑 레벨 + 아래 비움', need: '' },
  { id: 'F5', t: '공원과 둑의 높이 차 6 m', s: '부분', how: '레벨 둘(공원, 둑)', need: '대지의 높이 차(땅 요소)' },
  { id: 'F6', t: '입구가 경사로 중간에 있다', s: '못 적음', how: '문이 기운 판 위에 선다', need: '기운 바닥 위 문의 높이 기준' },
  { id: 'F7', t: '안쪽 경사로가 바깥 경사로와 나란하다', s: '부분', how: '기운 판 둘 + 유리 벽', need: '"나란하다" 관계(같은 기울기 묶기)' },
  { id: 'F8', t: '강당 바닥이 기운다', s: '부분', how: '단면 경사 바닥(이름만), 기운 판', need: '기운 판 원자' },
  { id: 'F9', t: '식당 천장이 강당 바닥을 따라 기운다', s: '못 적음', how: '방 높이가 한 값이 아니다', need: '방 높이를 면으로 적기' },
  { id: 'F10', t: '홀 1: 공원 높이, 촘촘한 기둥', s: '적힘', how: '구조형식(무량판) @ Z7 + 격자 4.5', need: '' },
  { id: 'F11', t: '홀 2: 둑 높이, 기둥 없는 큰 칸', s: '적힘', how: '평면 열린 한 칸 + 큰 보', need: '' },
  { id: 'F12', t: '홀 3: 도로 위로 든 칸', s: '적힘', how: '단면 필로티 + 범위 Z6', need: '' },
  { id: 'F13', t: '동선이 한 바퀴로 이어진다', s: '부분', how: '평면 고리(한 층 안의 고리만)', need: '층을 오르내리는 고리(나선 동선)' },
  { id: 'F14', t: '구역마다 구조 방식이 다르다', s: '적힘', how: '구조형식 @ 범위 네 줄(D-223)', need: '' },
  { id: 'F15', t: '강당 기둥이 아래 기둥과 어긋난다', s: '부분', how: '기둥 자리 + 전이 검사(D-223)', need: '"어긋남이 의도"라는 표시(전이를 요구하지 않는 어긋남)' },
  { id: 'F16', t: '지붕 위로 드러난 큰 보', s: '부분', how: '입면 드러난 뼈대(이름만)', need: '보가 지붕 밖으로 나오는 자리' },
  { id: 'F17', t: '면마다 재료가 다르다', s: '적힘', how: '구법 @ 면(D-226)', need: '' },
  { id: 'F18', t: '면 하나에 재료 여럿(콜라주)', s: '못 적음', how: '면 안 가로 구간이 기록 꼴에 없다', need: '면 안 범위(가로 구간)' },
  { id: 'F19', t: '골 폴리카보네이트 외피', s: '못 적음', how: '#138 구법 아홉 밖', need: '반투명 골판 구법' },
  { id: 'F20', t: '석재 판(트래버틴)', s: '적힘', how: '구법(석재 판)', need: '' },
  { id: 'F21', t: '유리 면', s: '적힘', how: '구법(커튼월)', need: '' },
  { id: 'F22', t: '옥상 마당', s: '부분', how: '판 @ 둑 레벨, 바깥 공간', need: '지붕 위 바깥 공간의 쓰임' },
];
export function tallyFeatures(fs = FEATURES) {
  const n = (s) => fs.filter((f) => f.s === s).length;
  const ok = n('적힘'), part = n('부분'), no = n('못 적음');
  return { total: fs.length, ok, part, no, pct: Math.round((100 * (ok + 0.5 * part)) / fs.length), pctStrict: Math.round((100 * ok) / fs.length) };
}

// ---------- 경사로 따라 걷기 (확인 방법 1) ----------
export function walk() {
  const st = [];
  for (const y of [-4, 3, 10, 20, entrance.y, 45, D]) {
    const z = +zOnRamp(y).toFixed(2);
    const left = y < 0 ? '둑' : y < Y.audS ? (z >= dz - 0.01 ? '홀 3 벽' : '홀 3 벽, 그 아래 아래칸') : y < D ? '식당 위 강당 유리' : '공원';
    const right = y < 0 ? '둑' : y < Y.road1 ? '홀 2 벽' : y < D ? '유리 너머 안쪽 경사로, 그 너머 홀 1' : '공원';
    const head = y >= 0 && y < Y.road1 ? '하늘(다리 아래로 도로)' : '하늘(지붕 없음, 추정)';
    st.push({ y, z, left, right, head, note: Math.abs(y - entrance.y) < 0.01 ? '입구(안쪽 경사로로 들어감)' : y === Y.bridgeEnd ? '경사 시작' : '' });
  }
  return st;
}

export const RAMP_LIMIT = 1 / 12; // 비교용 무장애 경사로 기울기(추정, 원문 미확인)
export const results = () => {
  const tr = transfers();
  const res = check(), coarse = check(LINES, true);
  return {
    dims: DIMS,
    rampSlope: +rampSlope.toFixed(4), rampRatio: +(1 / rampSlope).toFixed(1), rampDeg: +((Math.atan(rampSlope) * 180) / Math.PI).toFixed(1),
    audSlope: +audSlope.toFixed(4), audRatio: +(1 / audSlope).toFixed(1),
    entrance,
    transfers: { up: tr.length, needs: tr.filter((t) => t.needs).length, offsets: [...new Set(tr.map((t) => +t.offset.toFixed(2)))] },
    columns: columns().length,
    check: { pairs: res.length, count: count(res), list: res },
    coarse: { pairs: coarse.length, count: count(coarse) },
    features: tallyFeatures(),
    walk: walk(),
  };
};
