#!/usr/bin/env node
// #176 보고서 생성: 도면 목록(글자로 읽은 것), 기준 비교, 램프 그리는 법 도판을 만들고 data.json·results.json 을 쓴다.
// 사용법: node research/reports/2026-12-31-ramp-position-forms/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-31-ramp-position-forms
// 이 실행은 도면 그림을 한 장도 보지 못했다(예약 실행의 네트워크 막힘). 도면의 글자만 WebFetch 로 읽었다.
// 그래서 목록의 자리·형식·폭·반경 칸은 글자가 말하지 않으면 비운다. 상세 도판은 실제 도면이 아니라 기준값으로 그린 그리는 법이다.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;
const P = (pts) => pts.map(([x, y]) => [r2(x), r2(y)]);
const rect = (x0, y0, x1, y1) => P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);
const poly = (points, role, extra = {}) => ({ kind: 'polygon', points: P(points), role, ...extra });
const line = (points, role, extra = {}) => ({ kind: 'polyline', points: P(points), role, ...extra });
const text = (at, t, extra = {}) => ({ kind: 'text', at: P([at])[0], text: t, ...extra });
const dim = (a, b, t, offset = 0.8) => ({ kind: 'dim', points: P([a, b]), text: t, offset });
const arrow = (points, role = 'accent', extra = {}) => ({ kind: 'arrow', points: P(points), role, ...extra });
const arc = (c, r, a0, a1, n = 24) => Array.from({ length: n + 1 }, (_, i) => {
  const a = a0 + ((a1 - a0) * i) / n;
  return [c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)];
});
const sector = (c, ri, ro, a0, a1, n = 24) => [...arc(c, ro, a0, a1, n), ...arc(c, ri, a1, a0, n)];

// ---- 기준값 (등급은 주장표) ----
const K = {
  H: 3.3, // 층높이(#142 C25 추정)
  gS: 0.17, // 직선 최대 물매 (C2)
  gC: 0.14, // 곡선 최대 물매 (C2)
  Lt: 3.6, // 완화 구간 길이(추정 C8)
  wS1: 3.3, wS2: 6.0, wC1: 3.6, wC2: 6.5, // 폭 (C1)
  Ri: 6.0, Ri50: 5.0, // 내변반경 (C4)
  clear: 2.3, // 높이 (C6)
  soffit: 0.6, // 위층 바닥 판 + 보 어림(추정 C10)
  kerb: 0.3, wall: 0.3,
};
const res = { K };

// ==== 1. 도면 목록: 글자로 읽은 것만 ====
// s: 출처 id, c: 주장 id. 빈칸은 '—'. 본 방법은 모두 '글자만(그림 못 봄)', 회의 기록은 따로.
const INV = [
  { s: 'S10', c: 'C11', id: 'IE-305680', name: '세인트폴 주거(더블린 라헤니) 1627-OMP-00-B1-DR-A-XX-11001', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/305680/Drawings/Architecture/Proposed%20Basement%20Layout%20Plan.pdf', scale: '1:500', n: '465', grad: '1:9 (11.1%)', note: '"Ramp" "Gradient 1:9"' },
  { s: 'S11', c: 'C12', id: 'IE-320285', name: '세인트테레사(몽크스타운) D1 지하 -1층 1706A-OMP-D1-B1-DR-A-1007', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/320285/FINAL/Planning%20Application/OMP/Architectural%20Drawings/1706A-OMP-D1-B1-DR-A-1007.pdf', scale: '1:200', n: '81', grad: '1:12 · 1:9 · 1:20', note: 'FFL +16.55 / +19.30' },
  { s: 'S12', c: 'C13', id: 'IE-313331a', name: '포스터스타운 노스(소즈) PL-21-301 반지하·지하 주차', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/313331/2.%20Application%20Drawings/Architecture/PL-21-301J%20-%20Undercroft-Basement%20Car%20Parking.pdf', scale: '1:400', n: '300 (지하 206, 반지하 94)', grad: '1:10 (10%)', note: '"RAMP 1:10"' },
  { s: 'S13', c: 'C14', id: 'IE-304782', name: '마운트 세인트앤스(밀타운) 1806-OMP-BLX-ZZ-DR-A-XX-10002 평면·단면', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/304782/Planning%20Drawings/Architecture/1806-OMP-BLX-ZZ-DR-A-XX-10002%20-%20Undercroft%20Car%20Parking%20Apartment%20Block%20A%20&%20Block%20B%20-%20Plans%20&%20Section%20A-A.pdf', scale: '1:200', n: '64', grad: '1:20 (5%)', note: '"ramp g@1:20", G.F.L. +18.00 / B.L. +14.60' },
  { s: 'S14', c: 'C15', id: 'IE-314458', name: '옴니 플라자(산트리) OMN-JFA-ZZ-B0-DR-A-PB000', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/314458/Architecture/OMN-JFA-ZZ-B0-DR-A-PB000%20Proposed%20Basement%20Plan.pdf', scale: '1:200', n: '213', grad: '1:12? (글자 연결 불확실)', note: '"2600mm RAMP VERTICAL CLEARANCE", "1:12 29.16 m"' },
  { s: 'S15', c: 'C16', id: 'CA-2224', name: '3115 Hurontario St(미시소가) AZ203 지하 P1', url: 'https://www.mississauga.ca/wp-content/uploads/2026/03/25130045/Underground-Parking-P1-OZ-OPA-22-24-W7-March-2026.pdf', scale: '1:150', n: '34 (방문)', grad: '15% · 7.5%', len: '10.13 + 11.78 (15%), 3.65 (7.5%)', note: '"2.5m Clearance Above Ramp"', meet: true },
  { s: 'S16', c: 'C17', id: 'CA-2508', name: '900 Lakeshore Rd W(미시소가) A104 P1', url: 'https://www.mississauga.ca/wp-content/uploads/2025/09/26112830/Parking-Level-P1-OZ-OPA-25-8-W2-March-2026.pdf', scale: '1:150', n: '60', grad: '최대 15% · 7.5%', note: '"PARKING SPACES BELOW RAMP FROM GRADE"' },
  { s: 'S17', c: 'C18', id: 'CA-2415', name: '어린밀스 타운센터(미시소가) A154.S P1', url: 'https://mississauga.ca/wp-content/uploads/2025/01/02104223/oz-opa-24-15-w9-underground-parking-plan-p1-december-2024.pdf', scale: '1:400', n: '736', grad: '15% · 7.5%', radius: '"R 15000"(무엇의 반경인지 글자로 모름)', note: '"RAMP FROM GROUND FLOOR" "TO P2"' },
  { s: 'S18', c: 'C19', id: 'CA-Bloor', name: '1840-1850 Bloor St(미시소가) A-102 P1', url: 'https://mississauga.ca/wp-content/uploads/2024/09/16101926/Underground-Parking-Plan-Level-P1-August-2024.pdf', scale: '1:250', n: '1035(전체)', grad: '15% · 7.5% · 5%', len: '21.00 (15%) + 3.65 (7.5%); 5.00 (5%)', note: '램프 둘(차고 A·B)' },
  { s: 'S19', c: 'C23', id: 'IE-306102a', name: '클레어몬트 CLR-HJL-A-1121 B01·B02 주차', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/306102/5.%20Claremont%20Final%20PDFs/Planning%20Drawings/1.%20Architecture/CLR-HJL-A-%201121%20-%20Parking%20Plan%20-%20%20B01%20-%20LOWER%20GROUND%20LEVEL,%20B02%20-%20BASEMENT%20PLAN.pdf', scale: '1:500', n: '439 (B 239, LG 200)', note: '"RAMP TO BASEMENT" / "RAMP FROM BASEMENT"' },
  { s: 'S20', c: 'C20', id: 'IE-306102b', name: '클레어몬트 지하 도로 배치 PPT-BMD-XX-ZZ-DR-C-1026', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/306102/5.%20Claremont%20Final%20PDFs/Planning%20Drawings/2.%20Engineering/11.0%20Basement%20Road%20Layout%20Part2-18.386-C1026.pdf', scale: '1:2000@A1', note: '램프 글자 없음' },
  { s: 'S21', c: 'C21', id: 'IE-311591a', name: '휴스턴 사우스 쿼터 RAU-ZZ-00-DR-A-GAP-06097 -1층', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/311591/RAU%20Documents/01%20GA%20Plans/RAU-ZZ-00-DR-A-GAP-06097%20-%20Proposed%20Car%20Park%20Level%20-1.pdf', scale: '1:200', n: '카클럽 8', note: '두 차로 램프(-1↔-2) 새 선형으로 다시, 한 차로 램프 철거' },
  { s: 'S22', c: 'C20', id: 'IE-311591b', name: '휴스턴 사우스 쿼터 HSQ-CSC-XX-XX-DR-C-0119', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/311591/CS%20Consulting/Drawings/HSQ-CSC-XX-XX-DR-C-0119_Residential_Basement%20Layout.pdf', scale: '1:500', note: '램프 글자 없음' },
  { s: 'S23', c: 'C20', id: 'IE-313331b', name: '포스터스타운 노스 PL-21-303 지하 주차', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/313331/2.%20Application%20Drawings/Architecture/PL-21-303J%20-%20Basement%20Car%20Parking.pdf', scale: '1:200', note: '램프 글자 없음' },
  { s: 'S24', c: 'C20', id: 'IE-309026a', name: '글레나먹 로드 170063-2101 지하 1층', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/309026/2.%20Application%20Drawings/Engineering/170063-2101%20Basement%20Level%201%20Layout.pdf', scale: '1:250?', note: '"RAMP TO BASEMENT LEVEL 1/2"' },
  { s: 'S25', c: 'C20', id: 'IE-309026b', name: '글레나먹 로드 170063-2102 지하 2층', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/309026/2.%20Application%20Drawings/Engineering/170063-2102%20Basement%20level%202%20Layout.pdf', scale: '1:200?', note: '램프 글자 없음' },
  { s: 'S26', c: 'C22', id: 'IE-305982a', name: '노크나캐라 지구 센터 5168265/ATK/HT/0106', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/305982/Planning%20Drawings/Traffic%20and%20Roads/HT%200106%20Basement%20Carpark%20-%20General%20Arrangement.pdf', scale: '1:250', note: '"VEHICULAR ENTRY/EXIT RAMP", "HEADROOM REDUCED TO 2.25m"' },
  { s: 'S27', c: 'C20', id: 'IE-305982b', name: '노크나캐라 지구 센터 5168265/ATK/HT/0107', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/305982/Planning%20Drawings/Traffic%20and%20Roads/HT%200107%20Basement%20Carpark%20-%20Carpark%20Plan.pdf', scale: '1:200', n: '181', note: '램프 글자 없음' },
  { s: 'S28', c: 'C20', id: 'IE-310413a', name: '케넴(호스) HOW-MCA-00-B1-DR-A-1109', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/310413/SHD%20Application%20-%20Kenelm/05%20-MCA%20Architects%20-%20Architecture/Architecture%20Drawings/1109%20-%20Proposed%20Basement%20Floor%20Plan.pdf', scale: '1:200', n: '132', note: '"VEHICULAR RAMP TO GROUND LEVEL"' },
  { s: 'S29', c: 'C20', id: 'IE-310413b', name: '케넴(호스) HOW-BMD-00-ZZ-DR-C1002', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/310413/SHD%20Application%20-%20Kenelm/08%20-%20BMCE%20-%20Engineering%20Services%20&%20Traffic/Engineering%20Services%20&%20Traffic%20Drawings/C1002%20Proposed%20Basement%20Layout.pdf', scale: '1:500', note: '램프 글자 없음' },
  { s: 'S30', c: 'C20', id: 'IE-305319', name: '클롱그리핀 14동 PL-004', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/305319/Clongriffin%20SHD%202/Architecture/Block%2014/Block%2014%20Basement%20Plan.pdf', scale: '1:250', n: '지하 162', note: '램프 글자 없음' },
  { s: 'S31', c: 'C20', id: 'IE-304346', name: '시버스(쿨록) 334_WS_02_-01', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/304346/CHIVERS%20SHD%20SUBMISSION%20APRIL%202019/Architectural%20Drawings%20and%20Report/Basement/334_WS_02_-01-%20Proposed%20Basement%20Plan.pdf', scale: '1:250 / 1:500', n: '181', note: '"RAMP" 한 번' },
  { s: 'S32', c: 'C20', id: 'IE-312132', name: '코넬스코트 COR-HJL-SW-B1-DR-A-10B1', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/312132/Cornelscourt%20SHD%20Application%20Documents/3%20Design%20Drawings/1%20Architecture/COR-HJL-SW-B1-DR-A-10B1-P2%20-%20GA%20PLANS%20-%20BASEMENT%20LEVEL.pdf', scale: '1:200', n: '236', note: '"PROPOSED ACCESS FROM N11"' },
  { s: 'S33', c: 'C20', id: 'IE-314171', name: '베일리 깁슨 2 PL-1009 지하 평면', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/314171/Bailey%20Gibson%202%20SHD/5.%20HJL/Drawings/PL-1009%20Basement%20Plan.pdf', scale: '1:200', n: '78 + 10 (+ 이륜 14)', note: '램프 글자 없음', meet: true },
  { s: 'S34', c: 'C20', id: 'IE-304028', name: '오페라 사이트(리머릭) 2B 지하 OPRA-ACM-Z2B-BF-DR-AR-11000', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/304028/Planning%20Drawings/Architecture/Parcel%202B%20-%20Proposed%20Basement%20Floor%20Plan.pdf', scale: '1:100', note: '램프 글자 없음' },
];
res.inventory = { sheets: INV.length, withGradient: INV.filter((r) => r.grad).length, withWidth: 0, withRadiusText: INV.filter((r) => r.radius).length, seenByEye: 0 };

// 회의 기록(12-30)으로만 아는 꼴
const MEET = [
  { who: '더블린 비치로드 아파트 BRA-PUN-PA-B1-DR-C-D2-0421', pos: '대지 모서리 따라', form: '굽은(모서리 따라 내려감)', radius: '중심선 약 10.6', grad: '가운데 16.6%, 위아래 완화', c: 'C25' },
  { who: '베일리 깁슨 2 PL-1009 (IE-314171)', pos: '—', form: '90° 굽은', radius: '—', grad: '—', c: 'C26' },
  { who: '3115 Hurontario P1 (CA-2224)', pos: '엘리베이터 코어 옆', form: '90° 굽은', radius: '—', grad: '15% · 7.5%(글자)', c: 'C26' },
];

// ==== 2. 글자에서 셈한 것 ====
res.textCalc = {
  bloor: r2(21.0 * 0.15 + 3.65 * 0.075),
  hurontario: r2((10.13 + 11.78) * 0.15 + 3.65 * 0.075),
  milltown: r2(18.0 - 14.6),
  monkstown: r2(19.3 - 16.55),
  dublin: { arc90: r2((10.6 * Math.PI) / 2), drop166: r2(((10.6 * Math.PI) / 2) * 0.166), drop14: r2(((10.6 * Math.PI) / 2) * 0.14) },
};

// ==== 3. 그리는 법: 공통 ====
// 종단: 구간 [{L, g}] 를 위에서부터. z(s) 를 돌려준다
function profile(segs, z0 = 0) {
  const pts = [[0, z0]];
  let s = 0, z = z0;
  for (const g of segs) { s += g.L; z -= g.L * g.g; pts.push([s, z]); }
  const zAt = (t) => {
    let ss = 0, zz = z0;
    for (const g of segs) { if (t <= ss + g.L) return zz - (t - ss) * g.g; ss += g.L; zz -= g.L * g.g; }
    return zz;
  };
  const sAt = (zt) => { // zt 에 처음 닿는 s
    let ss = 0, zz = z0;
    for (const g of segs) { const z1 = zz - g.L * g.g; if (z1 <= zt + 1e-9 && g.g > 0) return ss + (zz - zt) / g.g; ss += g.L; zz = z1; }
    return ss;
  };
  return { pts, L: s, zEnd: z, zAt, sAt };
}
// 종단 칸: 램프 판(두께 0.3)과 위 바닥 판(아래면 −soffit), 머리 걸림 구간
function sectionPanel({ title, segs, z0, above, labels, extraLeft = 4, extraRight = 10, ceilFrom }) {
  const pr = profile(segs, z0);
  const sh = [];
  const L = pr.L;
  const top = pr.pts;
  const bot = [...top].reverse().map(([s, z]) => [s, z - 0.3]);
  sh.push(poly([...top, ...bot], 'cut', { label: '' }));
  // 위아래 바닥
  sh.push(poly(rect(-extraLeft, z0 - 0.3, 0, z0), 'cut'));
  sh.push(poly(rect(L, pr.zEnd - 0.3, L + extraRight, pr.zEnd), 'cut'));
  // 위 바닥 판(아래면 = above - soffit). ceilFrom 부터 오른쪽 끝까지
  if (above != null) {
    sh.push(poly(rect(ceilFrom, above - K.soffit, L + extraRight, above), 'beyond', { label: '위 바닥 판', labelAt: [L + extraRight - 3, above + 0.5] }));
  }
  // 구간 글자
  let s = 0;
  segs.forEach((g, i) => {
    const zm = pr.zAt(s + g.L / 2);
    if (labels?.[i]) sh.push(text([s + g.L / 2, zm + 0.55], labels[i], { size: 's' }));
    s += g.L;
  });
  return { title, view: 'section', width: r2(L + extraLeft + extraRight), height: r2(Math.max(4.6, (above ?? z0) - pr.zEnd + 1.6)), pr, sh, offX: extraLeft, offY: -(pr.zEnd - 0.8) };
}
const shift = (shapes, dx, dy) => shapes.map((s) => {
  const o = { ...s };
  if (o.points) o.points = o.points.map(([x, y]) => [r2(x + dx), r2(y + dy)]);
  if (o.at) o.at = [r2(o.at[0] + dx), r2(o.at[1] + dy)];
  if (o.labelAt) o.labelAt = [r2(o.labelAt[0] + dx), r2(o.labelAt[1] + dy)];
  if (o.textAt) o.textAt = [r2(o.textAt[0] + dx), r2(o.textAt[1] + dy)];
  return o;
});
const finishSection = (p, extra = []) => ({ title: p.title, view: 'section', width: p.width, height: p.height, shapes: shift([...p.sh, ...extra], p.offX, p.offY) });

// ==== 3a. 직선 램프 (지상 → 지하 1층) ====
const tS = K.gS / 2; // 완화 물매 8.5%
const LmS = (K.H - 2 * K.Lt * tS) / K.gS;
const segS = [{ L: K.Lt, g: tS }, { L: LmS, g: K.gS }, { L: K.Lt, g: tS }];
const prS = profile(segS, 0);
const clashLevel = -K.soffit - K.clear; // 이 높이 아래로 내려가야 위 바닥 판 밑으로 들 수 있다
const sClashS = prS.sAt(clashLevel);
res.straight = { Lm: r2(LmS), L: r2(prS.L), sClash: r2(sClashS), openLen: r2(sClashS), clashLevel: r2(clashLevel) };
function straightPlan() {
  const L = prS.L, W = K.wS2, sh = [];
  sh.push(poly(rect(-4, -1.5, 0, W + 1.5), 'mass', { label: '도로', labelAt: [-2, W / 2] }));
  sh.push(poly(rect(0, 0, L, W), 'space'));
  sh.push(poly(rect(0, 0, K.Lt, W), 'zone', { label: '완화', labelAt: [K.Lt / 2, W - 1] }));
  sh.push(poly(rect(L - K.Lt, 0, L, W), 'zone', { label: '완화', labelAt: [L - K.Lt / 2, W - 1] }));
  sh.push(poly(rect(0, -K.wall, L + 6, 0), 'cut'));
  sh.push(poly(rect(0, W, L + 6, W + K.wall), 'cut'));
  sh.push(line([[0, K.kerb], [L, K.kerb]], 'beyond'));
  sh.push(line([[0, W - K.kerb], [L, W - K.kerb]], 'beyond'));
  sh.push(line([[0, W / 2], [L, W / 2]], 'axis'));
  sh.push(poly(rect(L, 0, L + 6, W), 'space', { label: '지하 차로', labelAt: [L + 3, W / 2] }));
  // 머리 걸림: 이 앞은 위가 트여야 한다
  sh.push(line([[sClashS, -1.2], [sClashS, W + 1.2]], 'accent', { label: '' }));
  sh.push(text([sClashS / 2, -0.9], '← 위가 트인 구간 →', { size: 's', role: 'accent' }));
  sh.push(text([sClashS + 0.3, -0.9], '위 바닥 판 끝', { size: 's', anchor: 'start', role: 'accent' }));
  sh.push(arrow([[3, W / 4], [L - 3, W / 4]], 'accent', { text: '내려감' }));
  sh.push(arrow([[L - 3, (3 * W) / 4], [3, (3 * W) / 4]], 'note'));
  sh.push(dim([0, W + K.wall], [L, W + K.wall], `${r2(L)}`, 1.0));
  sh.push(dim([L + 6, 0], [L + 6, W], `${W}`, -0.8));
  return { title: '평면: 두 차로 6.0, 연석 0.3', view: 'plan', width: r2(L + 12), height: r2(W + 4), shapes: shift(sh, 4, 1.6) };
}
const secS = sectionPanel({ title: `종단: 8.5% · 17% · 8.5%, 길이 ${r2(prS.L)}`, segs: segS, z0: 0, above: 0, ceilFrom: sClashS, labels: ['8.5%', '17%', '8.5%'] });
const fStraight = {
  id: 'F3', view: 'plan', wide: true,
  panels: [straightPlan(), finishSection(secS, [
    line([[sClashS, clashLevel], [sClashS, -K.soffit]], 'accent'),
    text([sClashS - 0.4, clashLevel + 1.6], `맑은 높이 ${K.clear}`, { size: 's', anchor: 'end', role: 'accent' }),
    text([-2, 0.6], '도로 0', { size: 's' }),
    text([prS.L + 9.5, prS.zEnd + 0.5], `지하 1층 −${K.H}`, { size: 's', anchor: 'end' }),
  ])],
};

// ==== 3b. ㄷ자 램프 (지하 1층 → 지하 2층, 평평한 되돌이) ====
const Ri = K.Ri50, Wl = K.wC1; // 50대 이하 내변반경 5, 곡선 1차로 3.6
const hHalf = K.H / 2;
const LmU = (hHalf - 2 * K.Lt * tS) / K.gS;
const Lf = 2 * K.Lt + LmU; // 한 날개 길이
const rc = Ri + Wl / 2;
const landArc = Math.PI * rc;
const segU = [{ L: K.Lt, g: tS }, { L: LmU, g: K.gS }, { L: K.Lt, g: tS }, { L: landArc, g: 0 }, { L: K.Lt, g: tS }, { L: LmU, g: K.gS }, { L: K.Lt, g: tS }];
const prU = profile(segU, 0);
res.uturn = { Ri, Wl, flight: r2(Lf), LmU: r2(LmU), island: r2(2 * Ri), footprint: [r2(Lf + Ri + Wl + K.wall), r2(2 * (Ri + Wl + K.wall))], landArc: r2(landArc), L: r2(prU.L), zLanding: r2(-hHalf) };
function uPlan() {
  const sh = [];
  const yo = Ri + Wl; // 바깥 선
  // 날개 둘: 위 날개(+y) 는 왼→오 내려감, 아래 날개(−y) 는 오→왼
  sh.push(poly(rect(0, Ri, Lf, yo), 'space'));
  sh.push(poly(rect(0, -yo, Lf, -Ri), 'space'));
  sh.push(poly(rect(0, Ri, K.Lt, yo), 'zone'));
  sh.push(poly(rect(Lf - K.Lt, Ri, Lf, yo), 'zone'));
  sh.push(poly(rect(0, -yo, K.Lt, -Ri), 'zone'));
  sh.push(poly(rect(Lf - K.Lt, -yo, Lf, -Ri), 'zone'));
  // 되돌이 평평한 반원
  sh.push(poly(sector([Lf, 0], Ri, yo, -Math.PI / 2, Math.PI / 2), 'space', { label: '되돌이 0%', labelAt: [Lf + rc * 0.72, rc * 0.72] }));
  // 가운데 섬
  sh.push(poly([...rect(0, -Ri, Lf, Ri).slice(0, 2), ...arc([Lf, 0], Ri, -Math.PI / 2, Math.PI / 2).slice(1, -1), ...rect(0, -Ri, Lf, Ri).slice(2)], 'mass', { label: '섬', labelAt: [Lf / 2, 0] }));
  // 바깥 벽
  sh.push(poly(rect(0, yo, Lf, yo + K.wall), 'cut'));
  sh.push(poly(rect(0, -yo - K.wall, Lf, -yo), 'cut'));
  sh.push(poly(sector([Lf, 0], yo, yo + K.wall, -Math.PI / 2, Math.PI / 2), 'cut'));
  sh.push(line(arc([Lf, 0], rc, Math.PI / 2, -Math.PI / 2), 'axis'));
  sh.push(arrow([[1, yo - Wl / 2], [Lf - 1, yo - Wl / 2]], 'accent', { text: '지하 1층에서', textAt: [Lf / 2, Ri - 1.2] }));
  sh.push(arrow([[Lf - 1, -yo + Wl / 2], [1, -yo + Wl / 2]], 'accent', { text: '지하 2층으로', textAt: [Lf / 2, -Ri + 1.2] }));
  sh.push(dim([Lf, 0], [Lf, -Ri], `내변 ${Ri}`, 0.0));
  sh.push(dim([0, yo + K.wall], [Lf, yo + K.wall], `${r2(Lf)}`, 1.0));
  sh.push(dim([-0.5, -yo], [-0.5, yo], `${r2(2 * yo)}`, 1.0));
  const W = Lf + yo + K.wall + 1.5;
  return { title: `평면: 한 차로 ${Wl}, 내변반경 ${Ri}`, view: 'plan', width: r2(W + 2.5), height: r2(2 * yo + 4), shapes: shift(sh, 2.5, yo + 2) };
}
const secU = sectionPanel({ title: `종단(가운데 선을 편 것): 날개 ${r2(Lf)} · 되돌이 ${r2(landArc)} · 날개`, segs: segU, z0: 0, above: K.H, ceilFrom: -4, labels: ['', '17%', '', '0%', '', '17%', ''] });
const fU = { id: 'F4', view: 'plan', wide: true, panels: [uPlan(), finishSection(secU, [text([-2, 0.6], '지하 1층 0', { size: 's' }), text([prU.L + 9.5, prU.zEnd + 0.5], `지하 2층 −${K.H}`, { size: 's', anchor: 'end' })])] };

// ==== 3c. 굽은 램프 90° (지상 → 지하 1층, 대지 모서리) ====
const RiC = K.Ri, WC = K.wC2, RoC = RiC + WC;
const rm = RiC + WC / 4; // 물매 잰 선(추정 C9)
const tC = K.gC / 2; // 곡선 쪽 완화 7%
const arcM = (rm * Math.PI) / 2;
const dropFix = K.Lt * tS + arcM * K.gC + K.Lt * tC;
const aStr = (K.H - dropFix) / K.gS; // 위 직선 17% 길이
const segC = [{ L: K.Lt, g: tS }, { L: aStr, g: K.gS }, { L: arcM, g: K.gC }, { L: K.Lt, g: tC }];
const prC = profile(segC, 0);
const sClashC = prC.sAt(clashLevel);
res.curved = { RiC, WC, rm: r2(rm), arcM: r2(arcM), aStr: r2(aStr), L: r2(prC.L), sClash: r2(sClashC), widen: r2(K.wC2 - K.wS2), arcOuter: r2((RoC * Math.PI) / 2), arcInner: r2((RiC * Math.PI) / 2) };
function curvedPlan() {
  const sh = [];
  const yTop = K.Lt + aStr; // 위 직선의 길이(도로 경계 = yTop)
  const xI = RiC + (K.wC2 - K.wS2); // 직선 쪽 안쪽 선(넓힘 전)
  // 대지 모서리: 북쪽 도로, 동쪽 경계
  sh.push(poly(rect(-12, yTop, RoC + 1.5, yTop + 3.5), 'mass', { label: '도로', labelAt: [-6, yTop + 1.75] }));
  sh.push(line([[RoC + K.wall, yTop], [RoC + K.wall, -RoC - 2]], 'ghost', { label: '경계', labelAt: [RoC + 1.4, yTop - 6] }));
  // 위 직선(폭 6.0)과 넓힘 쐐기
  sh.push(poly(rect(xI, 0, RoC, yTop), 'space'));
  sh.push(poly([[xI, 0], [RiC, 0], [xI, 3]], 'accent'));
  sh.push(poly(rect(xI, yTop - K.Lt, RoC, yTop), 'zone', { label: '완화 8.5%', labelAt: [(xI + RoC) / 2, yTop - K.Lt / 2] }));
  // 굽은 부분(폭 6.5)
  sh.push(poly(sector([0, 0], RiC, RoC, 0, -Math.PI / 2), 'space'));
  sh.push(poly(sector([0, 0], RiC, RiC + (K.wC2 - K.wS2), 0, -Math.PI / 2), 'accent', { label: '' }));
  // 아래 직선(완화 7%) 서쪽으로
  sh.push(poly(rect(-K.Lt, -RoC, 0, -RiC), 'zone', { label: '완화', labelAt: [-K.Lt / 2, -RoC + 1.2] }));
  sh.push(poly(rect(-K.Lt - 8, -RoC, -K.Lt, -RiC), 'space', { label: '지하 차로', labelAt: [-K.Lt - 4, -RoC + 1.2] }));
  // 벽: 바깥(대지 경계 쪽), 안쪽 섬
  sh.push(poly(rect(RoC, 0, RoC + K.wall, yTop), 'cut'));
  sh.push(poly(sector([0, 0], RoC, RoC + K.wall, 0, -Math.PI / 2), 'cut'));
  sh.push(poly(rect(-K.Lt - 8, -RoC - K.wall, 0, -RoC), 'cut'));
  sh.push(poly(rect(xI - K.wall, 3, xI, yTop), 'cut'));
  sh.push(poly([[RiC - K.wall, 0], [RiC, 0], [xI, 3], [xI - K.wall, 3]], 'cut'));
  sh.push(poly(sector([0, 0], RiC - K.wall, RiC, 0, -Math.PI / 2), 'cut'));
  sh.push(poly(rect(-K.Lt - 8, -RiC, 0, -RiC + K.wall), 'cut'));
  sh.push(poly([[0, 0], ...arc([0, 0], RiC - K.wall, 0, -Math.PI / 2)], 'mass', { label: '섬', labelAt: [1.8, -1.8] }));
  // 연석·가운데 선·물매 선
  sh.push(line(arc([0, 0], RoC - K.kerb, 0, -Math.PI / 2), 'beyond'));
  sh.push(line(arc([0, 0], RiC + K.kerb, 0, -Math.PI / 2), 'beyond'));
  sh.push(line([[(RiC + RoC) / 2, yTop], ...arc([0, 0], (RiC + RoC) / 2, 0, -Math.PI / 2), [-K.Lt - 8, -(RiC + RoC) / 2]], 'axis'));
  sh.push(line([[rm, yTop], ...arc([0, 0], rm, 0, -Math.PI / 2), [-K.Lt, -rm]], 'accent', { label: '', }));
  sh.push(text([xI - 0.6, yTop - K.Lt - 2], '물매 잰 선', { size: 's', anchor: 'end', role: 'accent' }));
  // 머리 걸림 점(물매 잰 선 위 chainage → 평면 점)
  const ptAt = (s) => {
    if (s <= yTop) return [rm, yTop - s];
    if (s <= yTop + arcM) { const a = -(s - yTop) / rm; return [rm * Math.cos(a), rm * Math.sin(a)]; }
    return [-(s - yTop - arcM), -rm];
  };
  const pc = ptAt(sClashC);
  sh.push({ kind: 'dot', at: P([pc])[0], role: 'accent', text: '여기서부터 위층 바닥 가능' });
  sh.push(arrow([ptAt(1), ptAt(yTop - 1)], 'accent'));
  sh.push(dim([0, 0], [RiC, 0], `내변 ${RiC}`, 0.6));
  sh.push(dim([RiC, -0.2], [RoC, -0.2], `${WC}`, -0.9));
  const W = RoC + K.Lt + 8 + 3.5;
  return { title: `평면: 내변 ${RiC}, 폭 ${WC}(직선 ${K.wS2}에서 넓힘)`, view: 'plan', width: r2(W), height: r2(yTop + 3.5 + RoC + 2.5), shapes: shift(sh, K.Lt + 8 + 0.5, RoC + 2.5) };
}
const secC = sectionPanel({ title: `종단(물매 잰 선을 편 것): 길이 ${r2(prC.L)}`, segs: segC, z0: 0, above: 0, ceilFrom: sClashC, labels: ['8.5%', '17%', '14% (굽은)', '7%'] });
const fC = { id: 'F5', view: 'plan', wide: true, panels: [curvedPlan(), finishSection(secC, [text([-2, 0.6], '도로 0', { size: 's' }), text([prC.L + 9.5, prC.zEnd + 0.5], `지하 1층 −${K.H}`, { size: 's', anchor: 'end' }), line([[sClashC, clashLevel], [sClashC, -K.soffit]], 'accent')])] };

// ==== 4. 형식 분류 그림(두 장, 같은 축척 아이콘) ====
const band = (x0, y0, x1, y1, role = 'space') => poly(rect(x0, y0, x1, y1), role);
const icon = (title, shapes) => ({ title, width: 26, height: 26, shapes });
const A = (pts, t) => arrow(pts, 'accent', t ? { text: t } : {});
const taxA = [
  icon('직선', [band(10, 1, 16, 25), poly(rect(10, 21.4, 16, 25), 'zone'), poly(rect(10, 1, 16, 4.6), 'zone'), A([[13, 23], [13, 3]])]),
  icon('꺾인 직선', [band(10, 13, 16, 25), poly(rect(10, 2, 16, 13), 'ghost'), poly([[10, 13], [16, 13], [21.2, 4], [15.2, 4]], 'space'), A([[13, 23], [13, 14], [18, 5.5]])]),
  icon('ㄱ자(평평한 꺾임)', [band(3, 17, 17, 23), band(17, 17, 23, 23, 'zone'), band(17, 3, 23, 17), A([[4, 20], [20, 20], [20, 4]])]),
  icon('ㄷ자(되돌이)', [band(2, 17.4, 15, 21), band(2, 5, 15, 8.6), poly(sector([15, 13], 4.4, 8, -Math.PI / 2, Math.PI / 2), 'zone'), poly([...rect(2, 8.6, 15, 17.4).slice(0, 2), ...arc([15, 13], 4.4, -Math.PI / 2, Math.PI / 2).slice(1, -1), ...rect(2, 8.6, 15, 17.4).slice(2)], 'mass'), A([[3, 19.2], [14, 19.2]]), A([[14, 6.8], [3, 6.8]])]),
  icon('굽은(90°)', [band(16, 14, 22.5, 25), poly(sector([10, 14], 6, 12.5, 0, -Math.PI / 2), 'space'), band(2, 1.5, 10, 8), A([[19.25, 24], [19.25, 14], ...arc([10, 14], 9.25, 0, -Math.PI / 2, 8), [3, 4.75]])]),
];
const taxB = [
  icon('나선(원형)', [poly(sector([13, 13], 6, 9.6, 0, 2 * Math.PI, 48), 'space'), { kind: 'circle', at: [13, 13], r: 6, role: 'mass' }, A(arc([13, 13], 7.8, Math.PI / 2, -Math.PI, 16))]),
  icon('반 층 엇갈림', [band(1, 2, 12, 24, 'ghost'), band(14, 2, 25, 24, 'ghost'), band(12, 15, 14, 21, 'zone'), band(12, 5, 14, 11, 'zone'), A([[11, 18], [15, 18]]), A([[15, 8], [11, 8]]), text([6.5, 13], '+0', { size: 's' }), text([19.5, 13], '−1/2', { size: 's' })]),
  icon('기운 바닥', [band(3, 2, 23, 24, 'space'), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => line([[3, 3 + k * 2.6], [8, 3 + k * 2.6]], 'beyond')), ...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => line([[18, 3 + k * 2.6], [23, 3 + k * 2.6]], 'beyond')), A([[13, 23], [13, 3]], '≤ 1:20')]),
  icon('한 차로 · 두 차로', [band(3, 1, 6.3, 25), band(12, 1, 18, 25), line([[15, 1], [15, 25]], 'axis'), A([[4.65, 23], [4.65, 3]]), A([[13.5, 23], [13.5, 3]]), A([[16.5, 3], [16.5, 23]])]),
  icon('오르내림 나눔', [band(2, 1, 5.3, 25), band(20.7, 1, 24, 25), band(5.3, 1, 20.7, 6, 'ghost'), A([[3.65, 23], [3.65, 3]]), A([[22.35, 3], [22.35, 23]])]),
];
const fTaxA = { id: 'F1', view: 'plan', wide: true, panels: taxA };
const fTaxB = { id: 'F2', view: 'plan', wide: true, panels: taxB };

// ==== 5. 물매 그림: 도면 글자와 국내 한도 ====
const GR = [
  ['밀타운(IE)', [5.0]],
  ['몽크스타운(IE)', [5.0, 8.33, 11.11]],
  ['산트리(IE)*', [8.33]],
  ['소즈(IE)', [10.0]],
  ['라헤니(IE)', [11.11]],
  ['Bloor(CA)', [5.0, 7.5, 15.0]],
  ['Hurontario(CA)', [7.5, 15.0]],
  ['Lakeshore(CA)', [7.5, 15.0]],
  ['Erin Mills(CA)', [7.5, 15.0]],
  ['비치로드(IE)†', [16.6]],
];
function gradFig() {
  const sx = 3, x0 = 22, rowH = 3.2, top = GR.length * rowH + 6.5;
  const X = (p) => x0 + p * sx;
  const sh = [];
  for (let p = 0; p <= 20; p += 5) {
    sh.push(line([[X(p), 1.5], [X(p), top - 1]], 'grid'));
    sh.push(text([X(p), 0.6], `${p}%`, { size: 's' }));
  }
  const lim = [[17, '17 직선'], [14, '14 곡선'], [8.5, '8.5 도로 3 m'], [7, '7 도로 곡선']];
  lim.forEach(([p, t], i) => {
    sh.push(line([[X(p), 1.5], [X(p), top - 1]], 'accent'));
    sh.push(text([X(p) + (i % 2 ? -0.4 : 0.4), top - 0.2 - (i % 2) * 1.6], t, { size: 's', anchor: i % 2 ? 'end' : 'start', role: 'accent' }));
  });
  GR.forEach(([name, vals], i) => {
    const y = top - 5.5 - i * rowH;
    sh.push(text([x0 - 1, y], name, { size: 's', anchor: 'end' }));
    sh.push(line([[X(0), y], [X(Math.max(...vals)), y]], 'ghost'));
    vals.forEach((v) => sh.push({ kind: 'dot', at: [r2(X(v)), r2(y)], text: `${v}` }));
  });
  return { id: 'F6', view: 'diagram', wide: true, width: r2(X(20) + 4), height: r2(top + 0.8), shapes: sh };
}
const fGrad = gradFig();
res.gradRows = GR;

// ==== 주장·출처 ====
const SRC = [
  { id: 'S1', title: '저장소: #142 램프 꼴 넷과 회전 궤적 (R-2026-12-27-parking-ramp). 주차장법 시행규칙 제6조를 원문확인한 보고서', url: 'https://github.com/lvnovrthts/archlang/tree/main/research/reports/2026-12-27-parking-ramp/', kind: '해설' },
  { id: 'S2', title: '저장소: #176 카드 본문 (주차 ① 램프의 자리와 형식)', url: 'https://github.com/lvnovrthts/archlang/issues/176', kind: '원전' },
  { id: 'S3', title: '저장소: 12-30 저녁 회의록 2절 "주차: 실제 도면부터" (meetings/2026-12-30-evening.md)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-30-evening.md', kind: '원전' },
  { id: 'S4', title: '권성대·김윤미·남창규·하태준, 주차장 램프 형식 결정 및 제원 산정에 관한 연구, 대한토목학회논문집 33(5), 2013, 2021–2031쪽', url: 'https://koreascience.kr/article/JAKO201330258587578.pdf', kind: '논문' },
  { id: 'S5', title: '권성대 외, 주차장 램프의 종단곡선 제원 산정에 관한 연구, 2015 (초록)', url: 'https://koreascience.kr/article/JAKO201518564243849.page?lang=ko', kind: '논문' },
  { id: 'S6', title: 'IStructE, Car park design (version 1.0, 2023) 앞부분(목차·용어)', url: 'https://www.istructe.org/IStructE/media/Public/Prelims-Car-park-design.pdf', kind: '해설' },
  { id: 'S7', title: 'Dublin City Council, Development Plan 16.38.8 Multi-Storey Car Parks', url: 'https://www.dublincity.ie/ga/node/7537', kind: '원전' },
  { id: 'S8', title: 'LTA Singapore, Quick Guide for Development Proposals Issue 17 (2025-07)', url: 'https://www.lta.gov.sg/content/dam/ltagov/who_we_are/statistics_and_publications/quick_guide_for_development_proposals/quick_guide_17.pdf', kind: '원전' },
  { id: 'S9', title: '이 보고서의 계산: gen.mjs, results.json', kind: '도면' },
  ...INV.map((r) => ({ id: r.s, title: `도면 ${r.id}: ${r.name} (글자만 읽음)`, url: r.url, kind: '도면' })),
  { id: 'S35', title: '어림과 기억(출처 없음)', kind: '해설' },
];

const T = res.textCalc;
const CL = [
  ['C1', '경사로 차로 너비는 직선 1차로 3.3 m·2차로 6.0 m, 곡선 1차로 3.6 m·2차로 6.5 m 이상이고, 벽에서 0.3 m 이상의 연석 부분을 너비에 넣는다.', 'S1', '#142 C1 (제6조 제1항 제5호 다목)', '2차자료'],
  ['C2', '종단 물매는 직선 부분 17%, 곡선 부분 14% 를 넘지 못한다.', 'S1', '#142 C2 (같은 호 라목)', '2차자료'],
  ['C3', '도로와 닿는 곳에서 3 m 이내의 오르막은 직선 8.5%, 곡선 7% 를 넘지 못한다.', 'S1', '#142 C3 (같은 호 바목)', '2차자료'],
  ['C4', '곡선 부분은 내변반경 6 m(50대 이하 5 m) 이상으로 돌 수 있어야 한다.', 'S1', '#142 C4 (같은 호 나목)', '2차자료'],
  ['C5', '50대 이상의 경사로는 너비 6 m 이상의 2차로를 두거나 들어가는 길과 나가는 길을 나눈다.', 'S1', '#142 C5 (같은 호 사목 1))', '2차자료'],
  ['C6', '지하식 노외주차장의 높이는 바닥에서 2.3 m 이상이다.', 'S1', '#142 C6 (같은 호 가목)', '2차자료'],
  ['C7', '50대 이상의 경사로에는 물매가 최대 물매의 1/2 이하인 완화 구간을 둔다.', 'S1', '#142 C7 (같은 호 사목 2))', '2차자료'],
  ['C8', '완화 구간 길이(별표 1)는 이번에도 열지 못했다. #142 의 어림 3.6 m 를 이어 쓴다.', 'S35', '#142 C8 어림', '추정'],
  ['C9', '곡선 14% 를 어느 선에서 재는지 법문에 없다. 안쪽 차로 가운데(내변 + 너비/4)에서 잰다고 본다.', 'S35', '#142 C11 해석', '추정'],
  ['C10', '층높이 3.3 m, 위 바닥 판과 보의 두께 0.6 m 는 어림이다. 그러면 램프는 −2.9 m 아래에서야 위층 바닥 밑으로 들 수 있다.', 'S35', '#142 C25 어림', '추정'],
  ['C11', `라헤니 지하 평면(1:500)의 글자에는 "Ramp", "Gradient 1:9" 와 지하 주차 465대가 있다.`, 'S10', '1627-OMP-00-B1-DR-A-XX-11001 글자 층', '2차자료'],
  ['C12', '몽크스타운 D1 지하 −1층(1:200)의 글자에는 램프 물매 1:12, 1:9, 1:20 셋과 81대, FFL +16.55·+19.30 이 있다.', 'S11', '1706A-OMP-D1-B1-DR-A-1007 글자 층', '2차자료'],
  ['C13', '소즈 PL-21-301(1:400)의 글자에는 "RAMP 1:10" 과 300대(지하 206, 반지하 94)가 있다.', 'S12', 'PL-21-301 글자 층', '2차자료'],
  ['C14', '밀타운 반지하 주차 평면·단면(1:200)의 글자에는 "ramp g@1:20", 64대, G.F.L. +18.00 과 B.L. +14.60 이 있다.', 'S13', '1806-OMP-BLX-ZZ-DR-A-XX-10002 글자 층', '2차자료'],
  ['C15', '산트리 지하 평면(1:200)의 글자에는 "2600mm RAMP VERTICAL CLEARANCE" 와 213대가 있고, "1:12 29.16 m" 는 램프 글자와 이어지는지 알 수 없다.', 'S14', 'OMN-JFA-ZZ-B0-DR-A-PB000 글자 층', '2차자료'],
  ['C16', '3115 Hurontario P1(1:150)의 글자에는 15% 와 7.5% 물매, 길이 10.13·11.78·3.65 m, 램프 위·아래 맑은 높이 2.5 m 가 있다.', 'S15', 'AZ203 글자 층', '2차자료'],
  ['C17', '900 Lakeshore P1(1:150)의 글자에는 "MAX SLOPE 15%", "MAX SLOPE 7.5%", "PARKING SPACES BELOW RAMP FROM GRADE" 와 60대가 있다.', 'S16', 'A104 글자 층', '2차자료'],
  ['C18', 'Erin Mills P1(1:400)의 글자에는 7.5%, 15%, "R 15000" 과 736대가 있다. R 15000 이 무엇의 반경인지는 글자로 알 수 없다.', 'S17', 'A154.S 글자 층', '2차자료'],
  ['C19', 'Bloor P1(1:250)의 글자에는 차고 A·B 램프마다 "21.00m @ 15 %", "3.65m @ 7.5 %" 와 따로 "5.00m @ 5 %" 가 있다.', 'S18', 'A-102 글자 층', '2차자료'],
  ['C20', '나머지 열넷의 글자에는 램프 이름이나 "RAMP" 만 있거나 그것도 없고, 물매·폭·반경은 없다(표 1).', 'S33', '표 1 의 각 장 글자 층', '2차자료'],
  ['C21', '휴스턴 사우스 쿼터 −1층(1:200)의 글자는 −1↔−2층 두 차로 램프를 새 선형과 종단으로 다시 짓고, 지상↔−1층 한 차로 램프를 철거한다고 쓴다.', 'S21', 'RAU-ZZ-00-DR-A-GAP-06097 글자 층', '2차자료'],
  ['C22', '노크나캐라 지하 배치(1:250)의 글자에는 "VEHICULAR ENTRY/EXIT RAMP" 와 "HEADROOM REDUCED TO 2.25m" 가 있다.', 'S26', '5168265/ATK/HT/0106 글자 층', '2차자료'],
  ['C23', '클레어몬트 주차 평면(1:500)은 "RAMP TO BASEMENT" 와 "RAMP FROM BASEMENT" 를 따로 적고, 전체 439대다.', 'S19', 'CLR-HJL-A-1121 글자 층', '2차자료'],
  ['C24', '스물다섯 장 어느 글자에도 램프 폭과 램프의 안쪽·바깥쪽 반경이 숫자로 붙어 있지 않다.', 'S9', '표 1 전체', '2차자료'],
  ['C25', '12-30 회의가 그림으로 본 더블린 비치로드 지하 램프는 대지 모서리를 따라 굽어 내려가고, 중심선 반경 약 10.6 m, 가운데 물매 16.6%, 위아래 완화 구간이 적혀 있다.', 'S2', '카드 "도면을 여는 길"', '2차자료'],
  ['C26', '12-30 회의는 미시소가 P1(3115 Hurontario)과 베일리 깁슨 2(314171)의 램프가 90도로 굽어 내려가고, 앞의 것은 엘리베이터 코어 옆에 붙어 있다고 적었다.', 'S3', '회의록 2절', '2차자료'],
  ['C27', '권성대 외(2013)는 광주의 주차장 49곳(주거·산업·상업)을 조사했고, 주행 시험 곳 표는 곡선 램프 16곳, 직선 램프 33곳이다(합 49 는 우리 셈).', 'S4', '2022쪽 1.3절, 표 4(2027쪽), 표 7~8(2029쪽)', '2차자료'],
  ['C28', '같은 논문은 곡선 램프를 반시계 방향, 물매 12% 이하로(13% 이상 피함), 직선 램프를 13~14%(15% 이상 피함)로 권한다.', 'S4', '2031쪽 결론', '2차자료'],
  ['C29', '같은 논문은 곡선 반경을 자료 한계로 고려하지 않았다.', 'S4', '2028쪽', '2차자료'],
  ['C30', 'IStructE 의 2023 판은 물매가 1:20 보다 가파르면 차량 램프, 1:20 보다 완만한 주차 바닥의 기운 부분은 주차 램프라 나누고, 램프 요건은 5.3.10 절에 둔다. 앞부분에는 수치가 없다.', 'S6', '용어, 목차 5.3.10', '2차자료'],
  ['C31', '더블린시 개발계획 16.38.8 은 지하·다층 주차장의 배치 기준을 IStructE 권고 4판(2011)에 맡긴다.', 'S7', '16.38.8', '2차자료'],
  ['C32', '싱가포르 LTA 지침은 한 차로 램프 맑은 폭을 직선 3.6 m, 곡선 4.2 m 로 두고, 바닥과 만나는 곳에 1:20, 1~1.5 m 완화를 권하며, 주차 통로를 겸하는 램프는 1:20 보다 가파르지 않게 한다.', 'S8', '8·9·10절', '2차자료'],
  ['C33', `계산: Bloor 의 글자 길이로 내려가는 높이는 21.00 × 15% + 3.65 × 7.5% = ${T.bloor} m, Hurontario 는 (10.13 + 11.78) × 15% + 3.65 × 7.5% = ${T.hurontario} m 다.`, 'S9', 'results.json textCalc', '2차자료'],
  ['C34', `계산: 비치로드의 90° 굽음이 중심선 반경 10.6 m 라면 호 길이는 ${T.dublin.arc90} m 이고, 16.6% 로 ${T.dublin.drop166} m, 국내 곡선 한도 14% 로는 ${T.dublin.drop14} m 내려간다.`, 'S9', 'results.json textCalc.dublin', '추정'],
  ['C35', `계산: 직선 두 차로 램프(완화 3.6 m × 8.5% 두 번 + 17%)는 층높이 3.3 에 ${res.straight.L} m 이고, 위 바닥 판 밑으로 들 수 있는 것은 램프 머리에서 ${res.straight.sClash} m 부터다.`, 'S9', 'results.json straight', '원문확인'],
  ['C36', `계산: ㄷ자 램프(50대 이하, 1차로 3.6, 내변 5)는 날개 하나가 ${res.uturn.flight} m, 가운데 섬 폭 ${res.uturn.island} m, 바깥 크기 ${res.uturn.footprint[0]} × ${res.uturn.footprint[1]} m 다.`, 'S9', 'results.json uturn', '원문확인'],
  ['C37', `계산: 90° 굽은 두 차로 램프(내변 6, 폭 6.5, 물매 잰 선 r = ${res.curved.rm})는 굽은 호가 ${res.curved.arcM} m 로 ${r2(res.curved.arcM * K.gC)} m 만 내려가므로 위에 17% 직선 ${res.curved.aStr} m 가 더 든다. 전체 ${res.curved.L} m, 위층 바닥은 ${res.curved.sClash} m 부터 덮을 수 있다.`, 'S9', 'results.json curved', '원문확인'],
  ['C38', '형식마다 쓰이는 조건(표 3)은 우리 어림이다. 실제 도면으로 세지 않았다.', 'S35', '기억·어림', '추정'],
  ['C39', '카드는 WebFetch 가 주는 PDF 글자는 도면을 본 것으로 세지 않는다고 적는다.', 'S2', '카드 "도면을 여는 길" 첫 줄', '원문확인'],
  ['C40', '카드는 #170 의 새 안이 모두 직선인 까닭이 #167 의 R2(굽은 램프는 큰 시설에만) 거르기였고, 그 거르기는 실제 도면 근거가 없으니 쓰지 않는다고 적는다.', 'S2', '카드 "배경" 둘째 줄', '원문확인'],
  ['C41', '라헤니(1:9)와 몽크스타운(1:9)의 가장 가파른 글자 물매 11.1%, 소즈의 10% 는 국내 직선 한도 17% 보다 한참 낮고, 미시소가 넷의 15% 는 그 사이다.', 'S9', 'F6, results.json gradRows', '2차자료'],
  ['C42', '밀타운의 G.F.L. +18.00 과 B.L. +14.60 이 1층과 지하 바닥이라면 높이 차는 3.40 m 다. 약자의 뜻은 도면 글자에 없다.', 'S13', '글자 층 + 셈', '추정'],
];
const claims = CL.map(([id, claim, source, locator, grade]) => ({ id, claim, source, locator, quote: '', grade, ...(grade === '원문확인' && source === 'S9' ? { verifier: 'gen.mjs' } : {}) }));
const gradeCount = claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});
res.grades = gradeCount;

// ---- 표 ----
const e = (v) => v || '—';
const invTable = {
  caption: '표 1. 도면 목록(25장, 프로젝트 19곳). 모두 WebFetch 로 PDF 의 글자 층만 읽었고 그림은 보지 못했다. 대지·층수·램프 자리·형식·폭은 글자가 말하지 않아 비웠다("—"). "회의" 표시는 12-30 회의가 그림으로 본 장이다(표 2).',
  head: ['#', '도면', '축척', '대수(글자)', '램프 글자', '물매', '길이', '반경', '자리·형식·폭', '본 방법', '근거'],
  rows: INV.map((r, i) => [String(i + 1), `${r.id} ${r.name}`, r.scale, e(r.n), e(r.note), e(r.grad), e(r.len), e(r.radius), r.meet ? '그림은 회의(표 2)' : '—', '글자만(그림 못 봄)', r.c]),
};
const meetTable = {
  caption: '표 2. 그림으로 본 램프(12-30 회의 기록). 이 실행이 본 것이 아니라 회의가 본 것을 옮겼다.',
  head: ['도면', '자리', '형식', '반경', '물매', '근거'],
  rows: MEET.map((m) => [m.who, m.pos, m.form, m.radius, m.grad, m.c]),
};
const taxTable = {
  caption: '표 3. 형식 열 가지와 쓰이는 조건(우리 어림, 실제 도면으로 세지 않음). 법정 치수는 표 4.',
  head: ['형식', '그리는 꼴', '쓰이는 조건(어림)', '자리(어림)', '근거'],
  rows: [
    ['직선', '곧은 띠 + 위아래 완화', '대지 깊이가 램프 길이(층마다 약 23 m)보다 길 때', '경계 벽 따라, 도로에서 곧게', 'C35, C38'],
    ['꺾인 직선', '곧은 띠 둘, 사이에 작은 각', '대지 경계가 꺾여 있거나 도로가 비스듬할 때', '경계 따라', 'C38'],
    ['ㄱ자', '곧은 띠 둘 + 평평한 네모 꺾임', '깊이가 모자라 한 번 꺾어야 할 때, 모서리 대지', '모서리', 'C38'],
    ['ㄷ자(되돌이)', '나란한 띠 둘 + 반원 되돌이 + 가운데 섬', '층마다 같은 자리로 내려가는 여러 층 지하, 폭이 넓을 때', '건물 밑 한 구석, 섬에 코어나 칸', 'C36, C38'],
    ['굽은(90°)', '고리 띠 + 넓힘 + 안쪽 섬', '모서리 대지, 도로에서 들어와 바로 옆으로 꺾어야 할 때', '모서리(C25), 코어 옆(C26)', 'C25, C26, C37'],
    ['나선(원형)', '고리 띠 한 바퀴 + 가운데 기둥', '층이 많고 면적이 좁을 때, 큰 시설', '건물 밖 한 덩이', 'C38'],
    ['반 층 엇갈림', '반 층씩 어긋난 바닥 둘 + 짧은 램프', '지상 주차 건물, 대지 폭이 칸 줄 넷 이상', '건물 가운데', 'C38'],
    ['기운 바닥', '칸이 붙은 바닥 자체가 1:20 이하로 기움', '큰 주차 건물(칸과 램프를 합침)', '건물 전체', 'C30, C32'],
    ['한 차로 · 두 차로', '폭 3.3·3.6 / 6.0·6.5', '50대 이상이면 두 차로 또는 나눔', '—', 'C1, C5'],
    ['오르내림 나눔', '한 차로 램프 둘을 따로', '두 차로가 들어가지 않는 좁은 대지, 큰 시설의 들고 남', '다른 경계 둘', 'C5, C23'],
  ],
};
const stdTable = {
  caption: '표 4. 국내 기준과 해외 도면·지침의 차이. 국내는 #142 가 원문을 확인한 값을 다시 옮겼다(이번에 법령을 다시 열지 못함). 해외 도면 값은 글자 층에서 읽은 것이다.',
  head: ['항목', '국내(주차장법 시행규칙 제6조)', '해외 도면 글자', '해외 지침', '근거'],
  rows: [
    ['직선 최대 물매', '17%', '아일랜드 1:9~1:10 (10~11.1%), 미시소가 15%', '국내 논문 권고 13~14%', 'C2, C11~C19, C28'],
    ['곡선 최대 물매', '14%', '비치로드 16.6%(회의 기록)', '국내 논문 권고 12% 이하', 'C2, C25, C28'],
    ['완화 구간', '최대의 1/2 이하, 길이는 별표 1(미확인, 3.6 어림)', '미시소가 7.5% × 3.65 m, 아일랜드 1:20', 'LTA 1:20 × 1~1.5 m', 'C7, C8, C16, C19, C32'],
    ['도로에 닿는 3 m', '직선 8.5%, 곡선 7%', '미시소가 7.5% 구간이 그 자리인지는 그림을 봐야 앎', '—', 'C3, C16'],
    ['1차로 폭', '직선 3.3, 곡선 3.6', '글자에 없음', 'LTA 직선 3.6, 곡선 4.2(맑은 폭)', 'C1, C24, C32'],
    ['2차로 폭', '직선 6.0, 곡선 6.5', '글자에 없음', '—', 'C1, C24'],
    ['안쪽 반경', '내변 6 (50대 이하 5)', '비치로드 중심선 약 10.6, Erin Mills "R 15000"(무엇인지 모름)', 'LTA 수치 없음', 'C4, C18, C25, C32'],
    ['높이', '2.3 m', '미시소가 램프 위·아래 2.5, 산트리 2.6, 노크나캐라 2.25 로 줄어듦', '—', 'C6, C15, C16, C22'],
    ['50대 이상', '2차로 6 m 또는 들고 남 나눔', '클레어몬트 "TO"·"FROM" 따로', '—', 'C5, C23'],
  ],
};
const calcTable = {
  caption: '표 5. 그리는 법 셋의 셈(층높이 3.3, 완화 3.6 m, 위 바닥 판 0.6 은 어림).',
  head: ['도판', '꼴', '평면 크기', '종단 길이', '위가 트여야 하는 길이', '근거'],
  rows: [
    ['F3', '직선 두 차로 6.0', `${res.straight.L} × ${K.wS2 + 2 * K.wall}`, `${res.straight.L} (17% 구간 ${res.straight.Lm})`, `${res.straight.sClash}`, 'C35'],
    ['F4', 'ㄷ자 1차로 3.6, 내변 5', `${res.uturn.footprint[0]} × ${res.uturn.footprint[1]}`, `${res.uturn.L} (날개 ${res.uturn.flight} × 2 + 되돌이 ${res.uturn.landArc})`, '없음(지하 층 사이)', 'C36'],
    ['F5', '굽은 90° 두 차로 6.5, 내변 6', `${r2(RoC + K.wall + K.Lt)} × ${r2(RoC + K.wall + K.Lt + aStr)} 어림`, `${res.curved.L} (17% 직선 ${res.curved.aStr} + 굽은 ${res.curved.arcM})`, `${res.curved.sClash}`, 'C37'],
  ],
};

// ---- 본문 ----
const data = {
  id: 'R-2026-12-31-ramp-position-forms',
  title: '램프의 자리와 형식: 도면 목록, 기준 비교, 그리는 법',
  date: '2026-12-31',
  dept: 'research',
  issue: 176,
  summary: [
    '공개 지하주차장 도면 25장(아일랜드 21, 캐나다 미시소가 4)을 찾아 목록을 만들었다. 예약 실행은 네트워크가 막혀 그림을 한 장도 보지 못했고 PDF 글자만 읽었다. 자리·형식·폭 칸은 비웠다.',
    '글자에서 나온 물매: 아일랜드 1:9~1:20(5~11.1%), 미시소가 15% + 완화 7.5%. 국내 한도(직선 17, 곡선 14)보다 완만하다. 25장 어디에도 램프 폭·반경 숫자는 없었다.',
    '그림으로 본 굽은 램프 셋은 12-30 회의 기록뿐이다(비치로드 모서리, 314171·Hurontario 90°). 직선:굽은 비율은 우리 눈으로 세지 못했고, 광주 49곳 시험표의 33:16 만 2차자료로 있다.',
    '그리는 법 도판 셋(직선, ㄷ자, 굽은 90°)을 평면 + 종단으로 그렸다. 굽은 램프는 호가 짧아 17% 직선이 더 들고, 위층 바닥은 램프 머리에서 19~21 m 넘어야 덮인다. 다시 그리기 12장은 다음 실행.',
    `주장 ${claims.length}개: 원문확인 ${gradeCount['원문확인'] || 0} / 2차자료 ${gradeCount['2차자료'] || 0} / 추정 ${gradeCount['추정'] || 0}`,
  ],
  abstract: `책임자는 "램프 위치랑 형식만 주구장창 파서" 실제 도면에서 배우자고 했다 [C40]. 이 보고서는 그 첫 단계를 절반만 했다. 공개 계획 신청 도면 25장을 찾아 PDF 의 글자(제목란, 축척, 램프 주석, 대수)를 읽고 표로 만들었지만, 예약 실행의 네트워크가 막혀 그림을 한 장도 보지 못했다. 카드는 글자만 읽은 것을 도면을 본 것으로 세지 않으므로 [C39], 램프의 자리·형식·폭·반경 칸은 비웠고 직선과 굽은 램프의 비율도 세지 않았다. 대신 글자가 말하는 것은 분명하다. 해외 도면의 물매는 1:20 에서 15% 사이로 국내 한도보다 완만하고 [C11~C19, C41], 폭과 반경은 어느 장에도 숫자로 적혀 있지 않다 [C24]. 회의가 그림으로 본 셋은 모두 굽은 램프였다 [C25, C26]. 나머지 절반은 그리는 법이다. 국내 기준값으로 직선, ㄷ자, 굽은 90° 램프를 평면과 종단으로 함께 그려 완화 구간, 넓힘, 안쪽 섬, 머리 걸림 자리를 보였다 [C35~C37]. 실제 도면 열두 장을 같은 축척으로 다시 그리는 일은 도면을 볼 수 있는 실행으로 넘긴다.`,
  questions: [
    '실제 도면에서 램프는 대지의 어디에, 어느 방향으로 놓이나(경계 따라, 모서리, 건물 밑, 마당 밑). 도로와 만나는 각과 차가 서는 자리는.',
    '형식은 무엇이 있고 각각 언제 쓰이나: 직선, 꺾인 직선, ㄱ자, ㄷ자, 굽은, 나선, 반 층 엇갈림, 기운 바닥, 한 차로/두 차로, 오르내림 나눔.',
    '램프를 제대로 그리려면 무엇이 있어야 하나: 폭, 안쪽·바깥쪽 반경, 완화 구간, 물매, 굽은 곳의 넓힘, 벽과 연석, 머리 위 높이가 걸리는 자리.',
  ],
  method: 'WebSearch 로 아일랜드 계획위원회(pleanala.ie)와 미시소가시(mississauga.ca)의 지하 주차 평면 PDF 를 찾고, 각 PDF 를 WebFetch 로 열어 글자 층(제목란, 축척, 램프 주석, 대수, 바닥 높이)만 받았다. WebFetch 는 작은 모델이 글자를 요약해 돌려주므로, 원문 PDF 를 직접 본 것이 아니라 2차자료로 매겼다. 셸에서 PDF 를 받아 그림으로 바꾸는 길(카드의 curl + pdftoppm)은 예약 실행의 프록시가 막아 쓰지 못했고 우회하지 않았다. 그림으로 본 램프 정보는 12-30 회의 기록과 카드 본문에서만 옮겼다. 국내 기준은 #142 가 원문을 확인한 값을 다시 인용했다(이번 실행은 법령 원문을 다시 열지 않았으므로 2차자료). 해외 지침은 IStructE 앞부분, 더블린시 개발계획, 싱가포르 LTA 지침의 글자를 읽었다. 그리는 법 도판은 gen.mjs 가 기준값으로 평면 폴리곤과 종단을 함께 계산해 그렸고, 계산 결과는 results.json 에 있다.',
  sources: SRC,
  claims,
  sections: [
    {
      title: '무엇을 모았고, 무엇을 보지 못했나',
      body: [
        '도면은 25장, 프로젝트로는 19곳이다. 아일랜드 계획위원회의 대규모 주택 신청(SHD) 도면이 21장, 캐나다 미시소가시의 용도 변경 신청 도면이 4장이다 [C11~C23]. 표 1 이 장마다 축척, 글자에 적힌 대수, 램프 주석을 적는다.',
        '이 표의 어느 칸도 그림을 보고 채운 것이 아니다. 이번 예약 실행은 셸의 네트워크가 막혀 PDF 를 그림으로 바꿀 수 없었고, WebFetch 는 PDF 의 글자만 준다. 카드는 이것을 도면을 본 것으로 세지 않는다 [C39]. 그래서 램프의 자리, 형식, 폭, 대지 크기와 꼴, 층수 칸은 모두 비웠다. 우리 말로 바꾸면, 표 1 은 분석 결과가 아니라 회의가 그림을 열어 볼 순서표다.',
        { table: invTable },
        '글자만으로도 알 수 있는 것은 셋이다. 첫째, 물매를 적은 장이 아홉이다 [C11~C19]. 둘째, 램프 폭과 반경은 25장 어디에도 숫자로 적혀 있지 않다 [C24]. 평면의 램프 폭은 적지 않고 그림의 치수선으로 읽게 둔다는 뜻으로 보이며, 이것은 그림을 봐야 채울 수 있다. 셋째, 램프 위·아래 높이를 적은 장이 셋이다(2.25, 2.5, 2.6 m) [C15, C16, C22].',
        '그림으로 본 램프는 12-30 회의가 연 세 장뿐이다(표 2). 셋 다 굽은 램프다. 더블린 비치로드는 대지 모서리를 따라 굽어 내려가고 중심선 반경이 약 10.6 m, 물매가 16.6% 다 [C25]. 미시소가 3115 Hurontario 와 더블린 314171 은 90° 로 굽고, 앞의 것은 엘리베이터 코어 옆에 붙어 있다 [C26].',
        { table: meetTable },
        { note: '질문 1(자리와 방향)의 답은 이번에 낼 수 없다. 글자에 있는 단서는 "램프 밑에 주차 칸"(900 Lakeshore) [C17], "N11 에서 들어옴"(코넬스코트), "들어가는 램프와 나오는 램프를 따로"(클레어몬트) [C23] 정도이고, 모서리·코어 옆이라는 두 사례는 회의 기록이다 [C25, C26].' },
      ],
    },
    {
      title: '형식 열 가지',
      body: [
        '카드가 든 형식 열 가지를 같은 축척의 작은 평면으로 그렸다(F1, F2). 이 그림은 실제 도면을 따라 그린 것이 아니라 형식마다 꼭 있어야 하는 부분을 보이는 그림이다. 파란 띠가 차로, 연한 칸이 완화 구간이나 평평한 꺾임, 회색이 섬이다.',
        { figure: 'F1' },
        { figure: 'F2' },
        '형식을 가르는 것은 차가 방향을 바꾸는 자리다. 직선과 꺾인 직선은 방향을 거의 바꾸지 않는다. ㄱ자와 ㄷ자는 평평한 바닥에서 방향을 바꾸고, 굽은 것과 나선은 내려가면서 바꾼다. 반 층 엇갈림과 기운 바닥은 주차 바닥 자체가 램프 노릇을 한다. IStructE 가 1:20 을 경계로 차량 램프와 주차 램프를 나누는 것도 이 차이다 [C30]. 우리 분류에서는 "방향 바꿈이 평평한가, 기울었나"와 "칸이 붙나, 안 붙나" 두 축이 형식을 가른다.',
        '형식마다 쓰이는 조건은 표 3 에 어림으로 적었다 [C38]. 실제 도면으로 센 수가 아니다. 형식별 장수와 직선:굽은 비율은 그림을 본 장으로만 셀 수 있어 이번에 비웠다. 쓸 수 있는 유일한 수는 광주 49곳 논문의 시험표로, 곡선 16곳과 직선 33곳이다 [C27]. 이 수는 램프 전수 조사가 아니라 주행 시험 곳의 목록이라 비율로 쓰기에는 약하다.',
        { table: taxTable },
        '#170 이 굽은 꼴을 모두 거른 규칙(굽은 램프는 큰 시설에만)은 근거가 없다 [C40]. 회의가 본 세 장이 모두 굽은 램프였고 그중 둘은 대지 모서리나 코어 옆의 작은 자리다 [C25, C26]. 세 장으로 규칙을 세울 수는 없지만, 적어도 "작은 대지에는 직선"이라는 거르기를 다시 쓸 이유는 없다.',
      ],
    },
    {
      title: '국내 기준과 해외 도면의 차이',
      body: [
        '해외 도면에 적힌 물매는 국내 한도보다 완만하다. 아일랜드 도면은 1:9(11.1%)가 가장 가파르고, 1:10, 1:12, 1:20 이 나온다 [C11~C15]. 미시소가 넷은 모두 15% 에 7.5% 완화를 붙인다 [C16~C19]. 국내 직선 한도 17% 를 넘는 값은 회의가 본 비치로드 곡선의 16.6% 뿐이고, 그것도 국내 곡선 한도 14% 는 넘는다 [C25, C41]. F6 이 이 값들을 국내 한도선과 함께 놓는다.',
        { figure: 'F6' },
        '미시소가 글자의 길이를 더하면 한 층을 내려가는 높이가 나온다. Bloor 는 3.42 m, Hurontario 는 3.56 m 다 [C33]. 15% 로 3.3 m 를 내려가려면 완화 없이도 22 m 가 든다. 국내 17% 를 그대로 쓰는 우리 램프(F3, 23.0 m)는 미시소가 램프보다 짧고 가파르다.',
        { table: stdTable },
        '폭과 반경은 해외 쪽 비교가 비었다. 도면 글자에는 숫자가 없고 [C24], 읽은 지침 가운데 숫자를 준 것은 싱가포르 LTA 하나다(1차로 직선 3.6, 곡선 4.2 m) [C32]. IStructE 의 수치는 본문(5.3.10)에 있어 이번에 열지 못했다 [C30]. 국내 논문은 법 한도보다 낮은 물매(곡선 12% 이하, 직선 13~14%)를 권한다 [C28]. 우리 말로 바꾸면, 법 한도 17·14% 는 "넘으면 안 되는 값"이고 도면들이 실제로 고르는 값은 그보다 한 단계 낮다.',
      ],
    },
    {
      title: '램프를 그리는 법: 평면과 종단을 함께',
      body: [
        '램프는 평면 한 장으로 그릴 수 없다. 평면의 길이와 폭은 종단의 물매와 완화 구간이 정하고, 종단의 머리 걸림은 평면에서 위층 바닥이 어디서 시작하는지를 정한다. 그래서 세 도판 모두 왼쪽에 평면, 오른쪽에 같은 축척의 종단을 둔다. 값은 국내 기준이고 [C1~C7], 완화 길이 3.6 m, 층높이 3.3 m, 위 바닥 판 0.6 m 는 어림이다 [C8, C10].',
        { h3: '직선 램프 (지상 → 지하 1층)' },
        `직선 두 차로 램프는 23.0 m 다 [C35]. 도로 쪽 완화 3.6 m(8.5%), 17% 구간 15.8 m, 바닥 쪽 완화 3.6 m 이다. 연석은 벽에서 0.3 m 안쪽에 있고 너비 6.0 에 들어간다 [C1]. 램프 머리에서 ${res.straight.sClash} m 까지는 위층 바닥을 덮을 수 없다. 바닥 판 아래로 맑은 높이 2.3 m 를 남기려면 램프 면이 −2.9 m 보다 낮아야 하기 때문이다 [C6, C10, C35]. 그래서 지상 → 지하 램프는 거의 전부가 건물 밖이거나 따로 지붕을 얹은 자리에 놓인다.`,
        { figure: 'F3' },
        { h3: 'ㄷ자 램프 (지하 1층 → 지하 2층)' },
        `ㄷ자 램프를 그리면 가운데 섬이 먼저 생긴다. 내변반경 5 m 를 지키며 되돌면 두 날개 사이가 10 m 벌어진다 [C4, C36]. 이 섬은 칸이나 코어를 놓을 자리이고, 날개 둘을 붙여 그리면 차가 돌 수 없다. 날개 하나는 반 층(1.65 m)을 내려가 13.3 m 이고, 바깥 크기는 ${res.uturn.footprint[0]} × ${res.uturn.footprint[1]} m 다 [C36]. 지하 층 사이에 놓이므로 위 바닥 판과의 머리 걸림은 없다.`,
        { figure: 'F4' },
        { h3: '굽은 램프 90° (지상 → 지하 1층, 대지 모서리)' },
        `굽은 램프는 호만으로는 한 층을 내려가지 못한다. 내변 6, 폭 6.5 로 90° 를 돌면 물매 잰 선의 호가 12.0 m 이고 14% 로 1.68 m 만 내려간다. 나머지는 도로 쪽 17% 직선 6.3 m 가 맡는다 [C37]. 굽은 곳은 직선 폭 6.0 에서 안쪽으로 0.5 m 넓히고(F5 의 진한 띠) [C1], 안쪽은 섬, 바깥은 대지 경계 벽이다. 위층 바닥은 램프 머리에서 ${res.curved.sClash} m 넘어 굽은 곳의 끝 무렵에야 덮을 수 있다 [C37].`,
        { figure: 'F5' },
        '비치로드처럼 중심선 반경을 10.6 m 로 키우면 90° 호가 16.7 m 가 되어, 16.6% 로는 2.76 m 를, 국내 곡선 한도 14% 로는 2.33 m 를 내려간다 [C34]. 국내 기준으로 비치로드 꼴을 따라 그리면 직선 구간이 1 m 남짓 더 들어야 한다. 이것이 #178 이 실제 도면과 견줄 첫 차이가 된다.',
        { table: calcTable },
      ],
    },
  ],
  conclusion: [
    '첫째, 해외 도면의 램프는 국내 한도보다 한 단계 완만한 물매를 고르고(아일랜드 10~11%, 미시소가 15% + 7.5% 완화), 폭과 반경은 글자로 적지 않는다 [C11~C19, C24, C41]. 그래서 우리 램프 생성은 물매를 법 한도(17·14%)로 고정하지 말고 15% 같은 "고르는 값"을 기본으로 두고, 폭과 반경은 그림에서 재는 값으로 다룬다. 어떤 값을 기본으로 할지는 결정 요청(#176-나)으로 남긴다.',
    '둘째, 램프를 그리려면 평면과 종단을 함께 계산해야 한다. 지상 → 지하 램프는 머리에서 약 19~21 m 를 위가 트이게 두어야 하고, ㄷ자는 내변반경 때문에 10 m 섬이 생기며, 굽은 90° 는 호만으로 한 층을 못 내려가 직선이 붙는다 [C35~C37]. 그래서 다음 생성기는 램프를 "평면 띠"가 아니라 "평면 경로 + 종단 구간 + 위가 트인 길이"로 적는다.',
    '셋째, 실제 도면을 눈으로 본 장은 이번에 0장이다 [C39]. 그림으로 본 셋(회의 기록)은 모두 굽은 램프다 [C25, C26]. 그래서 직선만 남기던 거르기는 쓰지 않고, 형식별 장수·비율과 열두 장 다시 그리기는 도면을 볼 수 있는 실행(회의, 또는 허용 도메인을 넓힌 예약 실행)에서 표 1 의 순서대로 한다. 같은 벽은 #177·#178 에도 있다(decisions.md #176-가).',
  ],
  figures: [
    { ...fTaxA, caption: '형식 열 가지 중 다섯: 방향을 거의 바꾸지 않거나 평평한 곳·내려가며 바꾸는 꼴(같은 축척, 한 칸 26 m). 파란 띠는 차로, 연한 칸은 완화 구간이나 평평한 꺾임, 회색은 섬, 화살표는 내려가는 방향이다. (a) 직선: 위아래 완화. (b) 꺾인 직선: 경계를 따라 한 번 꺾음, 흐린 선은 꺾지 않았을 때. (c) ㄱ자: 평평한 네모에서 90° 꺾음. (d) ㄷ자: 반원 되돌이와 가운데 섬. (e) 굽은 90°: 내려가며 돎. 실제 도면을 따라 그린 것이 아니라 형식의 뼈대를 보인 그림이다 [C38].' },
    { ...fTaxB, caption: '형식 열 가지 중 나머지 다섯(같은 축척). (a) 나선: 가운데 기둥을 한 바퀴 돎. (b) 반 층 엇갈림: 반 층 어긋난 바닥 둘 사이 짧은 램프(연한 칸) 둘. (c) 기운 바닥: 칸이 붙은 바닥 자체가 1:20 이하로 기움 [C30, C32]. (d) 한 차로(3.3)와 두 차로(6.0). (e) 오르내림 나눔: 한 차로 램프 둘을 서로 다른 경계에 [C5, C23]. 조건은 표 3(어림) [C38].' },
    { ...fStraight, caption: `직선 두 차로 램프 그리는 법(평면과 종단, 같은 축척). (a) 평면: 굵은 선은 벽, 가는 선은 벽에서 0.3 m 안쪽 연석, 점선은 가운데 선, 연한 칸은 위아래 완화 구간 3.6 m, 진한 세로선은 위층 바닥이 시작할 수 있는 자리다. (b) 종단: 8.5% → 17% → 8.5% 로 3.3 m 를 ${res.straight.L} m 에 내려간다. 위 바닥 판(가는 선, 두께 0.6 어림)은 램프 면이 −2.9 m 아래로 내려간 ${res.straight.sClash} m 부터만 놓을 수 있다 [C1, C2, C6, C7, C35].` },
    { ...fU, caption: `ㄷ자 램프 그리는 법(지하 1층 → 지하 2층, 50대 이하). (a) 평면: 한 차로 날개 둘(3.6)이 평평한 반원 되돌이로 이어지고, 내변반경 5 m 때문에 가운데에 폭 10 m 의 섬이 생긴다. 굵은 선은 바깥 벽, 연한 칸은 날개 끝 완화. (b) 종단(가운데 선을 편 것): 날개마다 반 층(1.65)을 내려가고 되돌이는 평평하다. 위 바닥 판 아래면이 +2.7 이라 머리 걸림이 없다 [C1, C4, C7, C36].` },
    { ...fC, caption: `굽은 90° 두 차로 램프 그리는 법(지상 → 지하 1층, 대지 모서리). (a) 평면: 북쪽 도로에서 곧게 들어와 대지 경계 벽을 따라 90° 돌아 서쪽 지하 차로로 나간다. 굽은 곳은 폭 6.0 → 6.5 로 안쪽을 넓혔다(진한 띠와 쐐기). 안쪽 반경 6 m, 진한 곡선은 물매를 잰 선(r = ${res.curved.rm}), 점은 위층 바닥을 덮을 수 있는 첫 자리다. (b) 종단(물매 잰 선을 편 것): 8.5% 완화 → 17% 직선 ${res.curved.aStr} m → 굽은 14% ${res.curved.arcM} m → 7% 완화 [C1~C4, C9, C37].` },
    { ...fGrad, caption: '도면 글자에 적힌 램프 물매(점)와 국내 한도(세로선). 위에서부터 아일랜드 다섯 곳과 미시소가 넷, 맨 아래는 회의 기록의 비치로드다. 아일랜드는 1:20~1:9, 미시소가는 15% + 7.5% 완화다. * 산트리 1:12 는 램프 글자와 이어지는지 불확실. † 비치로드는 굽은 구간의 값(회의 기록) [C2, C3, C11~C19, C25].' },
  ],
  limitations: [
    '도면 그림을 한 장도 보지 못했다. 예약 실행의 셸 프록시가 pleanala.ie, mississauga.ca, limerick.ie, koreascience.kr, amazonaws 를 막았고, 우회하지 않았다. 표 1 의 모든 값은 WebFetch 가 돌려준 글자 층이다.',
    'WebFetch 는 작은 모델이 PDF 글자를 요약해 주므로 글자가 틀리거나 빠질 수 있다(몇 장은 OCR 이 깨졌다고 스스로 적었다). 그래서 도면 글자 주장은 모두 2차자료로 매겼다.',
    '국내 기준은 이번에 법령 원문을 다시 열지 않고 #142 의 원문확인 값을 옮겼다. 완화 구간 길이(별표 1)는 여전히 열지 못했다.',
    'IStructE 의 램프 수치(5.3.10)는 본문이라 열지 못했다. 영국 지방정부 지침(버밍엄)은 목차만 나왔다. 토론토·미시소가 조례의 램프 물매 조항은 찾지 못했다.',
    '"가져올 것" 가운데 열두 장 다시 그리기와 형식별 장수·비율은 채우지 못했다. 그리는 법 도판 셋은 실제 도면이 아니라 국내 기준값으로 그린 것이다.',
    '도면 목록은 아일랜드·캐나다의 대규모 주거에 치우쳐 있고 국내 도면은 0장이다(세움터 가이드 별첨은 찾지 못함).',
  ],
  next: [
    '도면을 볼 수 있는 실행에서 표 1 의 순서대로 PDF 를 그림으로 열어 자리·형식·폭·반경을 채우고, 열두 장을 같은 축척으로 다시 그린다. 굽은 램프가 있는 장(314171, Hurontario, Erin Mills, 비치로드)을 먼저 연다.',
    '#177 은 이 목록과 회의 기록의 "코어 옆 굽은 램프"에서 시작하고, #178 은 F5 와 비치로드의 차이(굽은 호의 물매, 직선 덧붙임)를 첫 견줌으로 쓴다.',
  ],
};

writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify(res, null, 1) + '\n');
console.log(JSON.stringify({ straight: res.straight, uturn: res.uturn, curved: res.curved, textCalc: res.textCalc, grades: gradeCount, claims: claims.length }, null, 1));
