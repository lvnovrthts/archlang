#!/usr/bin/env node
// #64 용어집 v0: research/glossary/glossary.md 를 읽어 항목·충돌·풀이를 세고, 후보 목록(candidates.json)이 모두 들어갔는지,
// 출처로 적은 ADR·정의서·보고서가 저장소에 있는지 검사한 뒤, 도판을 만들어 data.json 과 results.json 을 쓴다.
// 엔진이 아니다(0단계, 보고서 도판 파이프라인). 좌표는 m, y 위쪽 +.
// 사용법: node research/reports/2026-12-15-glossary-v0/gen.mjs && node scripts/report/build.mjs research/reports/2026-12-15-glossary-v0
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { article } from './article.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const ROOT = join(DIR, '..', '..', '..');
const r2 = (v) => Math.round(v * 100) / 100;

const checks = [];
function check(name, expected, got, pass) {
  checks.push({ name, expected: String(expected), got: String(got), pass });
  if (!pass) throw new Error(`검사 실패: ${name} (기대 ${expected}, 얻음 ${got})`);
}

// ---------- 용어집 읽기 ----------
const md = readFileSync(join(ROOT, 'research/glossary/glossary.md'), 'utf8');
const cells = (line) => line.split('|').slice(1, -1).map((c) => c.trim());
const sections = md.split(/\n(?=## )/);
const CATS = [];
const entries = [];
for (const sec of sections) {
  const m = sec.match(/^## (\d)\. (.+)/);
  if (!m || Number(m[1]) > 7) continue;
  const rows = sec.split('\n').filter((l) => l.startsWith('| ') && !l.startsWith('| 용어 ') && !l.startsWith('|---'));
  CATS.push({ no: Number(m[1]), name: m[2].trim(), n: rows.length });
  for (const r of rows) {
    const [term, def, en, src] = cells(r);
    entries.push({ cat: Number(m[1]), term, def, en, src });
  }
}
const confSec = sections.find((s) => s.startsWith('## 8.'));
const conflicts = confSec.split('\n').filter((l) => /^\| K\d+ /.test(l)).map((l) => {
  const [id, word, kind, uses, rec] = cells(l);
  return { id, word, kind, uses, rec, senses: (uses.match(/[①②③④⑤⑥]/g) || []).length };
});
const shortSec = sections.find((s) => s.startsWith('## 9.'));
const shorts = shortSec.split('\n').filter((l) => l.startsWith('- **')).map((l) => l.match(/^- \*\*(.+?)\*\*/)[1]);
const termSet = new Set(entries.map((e) => e.term));

// ---------- 검사 ----------
// G1 항목마다 네 칸이 다 찼다
const empty = entries.filter((e) => !e.term || !e.def || !e.en || !e.src);
check('G1 항목 네 칸(용어·정의·대응·출처)', 0, empty.length, empty.length === 0);
// G2 같은 이름의 항목이 둘 없다
const dup = entries.length - termSet.size;
check('G2 항목 이름 중복', 0, dup, dup === 0);
// G3 후보가 모두 용어집(항목 또는 충돌 목록)에 들어갔다
const cand = JSON.parse(readFileSync(join(DIR, 'candidates.json'), 'utf8')).candidates;
const conflictIds = new Set(conflicts.map((c) => c.id));
const missing = cand.filter((c) => !termSet.has(c.to) && !conflictIds.has(c.to));
check('G3 후보 → 용어집 대응', `${cand.length}/${cand.length}`, `${cand.length - missing.length}/${cand.length}${missing.length ? ' 빠짐: ' + missing.map((c) => c.c).join(', ') : ''}`, missing.length === 0);
// G4 출처 칸의 ADR·정의서·보고서가 저장소에 있다(형제 브랜치 보고서는 '브랜치' 표시)
const adrs = new Set(readdirSync(join(ROOT, 'docs/adr')).map((f) => (f.match(/^ADR-(\d{4})/) || [])[1]).filter(Boolean));
const els = new Set(readdirSync(join(ROOT, 'research/elements')).map((f) => f.replace(/\.md$/, '')));
const reps = new Set(readdirSync(join(ROOT, 'research/reports')));
const bad = [];
const srcText = entries.map((e) => e.src).join(' ') + ' ' + conflicts.map((c) => c.uses).join(' ') + ' ' + shortSec;
for (const a of srcText.matchAll(/ADR-(\d{4})/g)) if (!adrs.has(a[1])) bad.push('ADR-' + a[1]);
for (const a of srcText.matchAll(/(EL-[A-Za-z]+-[a-z-]+)/g)) if (!els.has(a[1])) bad.push(a[1]);
for (const a of srcText.matchAll(/R-(\d{4}-\d{2}-\d{2}-[a-z0-9-]+)/g)) {
  const slug = a[1].replace(/-$/, '');
  const onBranch = new RegExp(`R-${slug}[^)|]{0,12}브랜치`).test(srcText);
  if (!reps.has(slug) && !onBranch) bad.push('R-' + slug);
}
const nAdrRefs = new Set([...srcText.matchAll(/ADR-(\d{4})/g)].map((a) => a[1])).size;
check('G4 출처 파일이 저장소에 있음', 0, bad.length ? bad.join(', ') : 0, bad.length === 0);
// G5 출처 칸마다 알아볼 수 있는 출처 꼴이 하나 이상
const noSrc = entries.filter((e) => !/(ADR-\d{4}|EL-|R-20\d\d|#\d+|MTG-|CLAUDE\.md|docs\/|\.claude)/.test(e.src));
check('G5 출처 꼴', 0, noSrc.map((e) => e.term).join(', ') || 0, noSrc.length === 0);
// G6~G8 카드의 확인 방법: '기준점', '덧붙이는 영역', '세 점 호'
const find = (w) => entries.filter((e) => e.term.includes(w) || e.def.includes(w));
const kijun = entries.filter((e) => ['실 기준점', '단면 기준점 (cardinal)', '대지 기준점', '점 질서'].includes(e.term));
const k1 = conflicts.find((c) => c.word === '기준점');
check('G6 기준점: 네 갈래 항목, 충돌 K1 에 추천 넷', '4, 넷', `${kijun.length} (${kijun.map((e) => e.term).join(' / ')}), K1 뜻 ${k1.senses}`,
  kijun.length === 4 && ['실 기준점', '단면 기준점', '대지 기준점', '점 질서의 점'].every((w) => k1.rec.includes(w)));
const adds = entries.find((e) => e.term === '덧붙이는 영역');
check('G7 덧붙이는 영역: 항목과 출처(ADR-0026·0032)', '있음', adds ? adds.src : '없음', !!adds && /ADR-0026/.test(adds.src) && /ADR-0032/.test(adds.src));
const arc = entries.find((e) => e.term === '세 점 호');
check('G8 세 점 호: 항목, IFC 대응 IfcArcIndex', '있음', arc ? arc.en : '없음', !!arc && /IfcArcIndex/.test(arc.en));
// G9 충돌마다 추천 표기가 있다
check('G9 충돌마다 추천 표기', conflicts.length, conflicts.filter((c) => c.rec).length, conflicts.every((c) => c.rec));
// G10 짧은 풀이에 카드가 든 넷(DSL, DCEL, B-rep, medial axis)
const need4 = ['DSL', 'DCEL', 'B-rep', 'medial axis'];
check('G10 짧은 풀이: DSL·DCEL·B-rep·medial axis', '넷 모두', need4.filter((w) => shorts.some((s) => s.includes(w))).length, need4.every((w) => shorts.some((s) => s.includes(w))));

// 추정 표시 수
const estEntries = entries.filter((e) => /\(추정\)/.test(e.def + e.en)).length;
const estShorts = shortSec.split('\n').filter((l) => l.startsWith('- **') && /\(추정\)/.test(l)).length;

// ---------- 깊이 두 셈(K3 의 예): 피난 깊이와 그래프 깊이 ----------
// 실 A·B·C 가 한 줄. 외부–A 문, A–B 문, B–C 가상 경계. 피난 깊이는 문만 세고 가상 경계는 건넌다(ADR-0028 결정 3).
// 그래프 깊이는 통행 연결(문·트임)마다 한 단계(#55).
const LINKS = [['외부', 'A', 'door'], ['A', 'B', 'door'], ['B', 'C', 'virtual']];
function bfs(weight) {
  const d = { 외부: 0 };
  let changed = true;
  while (changed) {
    changed = false;
    for (const [p, q, k] of LINKS) for (const [u, v] of [[p, q], [q, p]]) {
      if (d[u] === undefined) continue;
      const nd = d[u] + weight(k);
      if (d[v] === undefined || nd < d[v]) { d[v] = nd; changed = true; }
    }
  }
  return d;
}
const egress = bfs((k) => (k === 'door' ? 1 : 0));
const graph = bfs(() => 1);
check('G11 깊이 두 셈이 C 에서 갈린다', '피난 2 · 그래프 3', `피난 ${egress.C} · 그래프 ${graph.C}`, egress.C === 2 && graph.C === 3);

// ---------- 세 점 호(그림 4) ----------
function circle3(a, b, c) {
  const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
  const ux = ((a[0] ** 2 + a[1] ** 2) * (b[1] - c[1]) + (b[0] ** 2 + b[1] ** 2) * (c[1] - a[1]) + (c[0] ** 2 + c[1] ** 2) * (a[1] - b[1])) / d;
  const uy = ((a[0] ** 2 + a[1] ** 2) * (c[0] - b[0]) + (b[0] ** 2 + b[1] ** 2) * (a[0] - c[0]) + (c[0] ** 2 + c[1] ** 2) * (b[0] - a[0])) / d;
  return { c: [ux, uy], r: Math.hypot(a[0] - ux, a[1] - uy) };
}
function arcPts(a, m, b, n = 32) {
  const { c, r } = circle3(a, m, b);
  const ang = (p) => Math.atan2(p[1] - c[1], p[0] - c[0]);
  let t0 = ang(a), t1 = ang(b), tm = ang(m);
  // a → m → b 를 지나는 쪽으로
  const norm = (t) => ((t % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ccw = norm(tm - t0) < norm(t1 - t0);
  const span = ccw ? norm(t1 - t0) : -norm(t0 - t1);
  return Array.from({ length: n + 1 }, (_, i) => { const t = t0 + (span * i) / n; return [r2(c[0] + r * Math.cos(t)), r2(c[1] + r * Math.sin(t))]; });
}
const sag = (a, m, b) => { // 처짐: 현 가운데에서 호까지(현에 수직)
  const { c, r } = circle3(a, m, b);
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  return r - Math.hypot(mid[0] - c[0], mid[1] - c[1]);
};
const P0 = [1, 1], P1 = [9, 1], M0 = [5, 3];
const s0 = sag(P0, M0, P1);
const P1b = [11, 1];
const Mfixed = M0; // fixed: mid 좌표 그대로
const k = (P1b[0] - P0[0]) / (P1[0] - P0[0]);
const Msim = [r2(P0[0] + (M0[0] - P0[0]) * k), r2(P0[1] + (M0[1] - P0[1]) * k)]; // similar: P0 기준 닮음(중앙각 유지)
const sFixed = sag(P0, Mfixed, P1b), sSim = sag(P0, Msim, P1b);
check('G12 세 점 호 닮음 재투영은 처짐 비율을 지킨다', r2(s0 / 8), r2(sSim / 10), Math.abs(s0 / 8 - sSim / 10) < 1e-9);

// ---------- 덧붙이는 영역(그림 3): 섞인 받침 열, 0점 선, 등분 내밂 ----------
const AX = 6; // 받침 기준선(격자 축) y
const COLS = [{ x: 2, h: 0.2 }, { x: 8, h: 0.35 }, { x: 14, h: 0.2 }]; // 기둥 반폭 섞임
const hmax = Math.max(...COLS.map((c) => c.h));
const Z = AX - hmax; // 0점 선(판 밖 = 아래쪽)
check('G13 0점 선 = 기준선 − 열 최대 반폭', r2(AX - 0.35), r2(Z), Math.abs(Z - (AX - 0.35)) < 1e-9);
const DLIST = [1.0, 2.4, 1.6, 2.2, 1.0]; // 등분점 x 2, 5, 8, 11, 14 의 d
const DX = [2, 5, 8, 11, 14];
function catmull(points, seg = 8) { // 점을 지나는 곡선(#51: nurbs = 지나는 곡선)의 시험용 근사
  const out = [];
  const P = [points[0], ...points, points.at(-1)];
  for (let i = 1; i < P.length - 2; i++) {
    for (let t = 0; t < seg; t++) {
      const u = t / seg;
      const f = (k) => 0.5 * ((2 * P[i][k]) + (-P[i - 1][k] + P[i + 1][k]) * u + (2 * P[i - 1][k] - 5 * P[i][k] + 4 * P[i + 1][k] - P[i + 2][k]) * u * u + (-P[i - 1][k] + 3 * P[i][k] - 3 * P[i + 1][k] + P[i + 2][k]) * u ** 3);
      out.push([r2(f(0)), r2(f(1))]);
    }
  }
  out.push(points.at(-1));
  return out;
}
const curve = catmull(DX.map((x, i) => [x, Z - DLIST[i]]));

// ---------- 도형 도우미 ----------
const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
const poly = (points, role, label, labelAt) => ({ kind: 'polygon', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const pl = (points, role, label, labelAt) => ({ kind: 'polyline', points, role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const txt = (at, text, o = {}) => ({ kind: 'text', at, text, size: o.size || 's', anchor: o.anchor || 'middle', ...(o.role ? { role: o.role } : {}) });
const dot = (at, text, role) => ({ kind: 'dot', at, ...(text ? { text } : {}), ...(role ? { role } : {}) });
const arrow = (points, role, text, textAt) => ({ kind: 'arrow', points, ...(role ? { role } : {}), ...(text ? { text } : {}), ...(textAt ? { textAt } : {}) });
const dim = (a, b, offset, text) => ({ kind: 'dim', points: [a, b], offset, ...(text !== undefined ? { text } : {}) });
const box = (x, y, w, h, label, role = 'mass') => poly(rect(x, y, x + w, y + h), role, label, [r2(x + w / 2), r2(y + h / 2)]);
const wallH = (x0, x1, y, t = 0.2) => poly(rect(x0, y - t / 2, x1, y + t / 2), 'cut');
const wallV = (x, y0, y1, t = 0.2) => poly(rect(x - t / 2, y0, x + t / 2, y1), 'cut');

// F1 후보 → 일곱 갈래 → 충돌·풀이
const nCand = cand.length;
const nIssues = new Set(cand.flatMap((c) => c.from).filter((f) => f.startsWith('#'))).size;
const nMtg = new Set(cand.flatMap((c) => c.from).filter((f) => f.startsWith('MTG'))).size;
const F1 = [];
F1.push(box(0.3, 5.2, 5.4, 3.0, `후보 ${nCand}`));
F1.push(txt([3.0, 4.5], `카드 ${nIssues}장 · 회의 ${nMtg}번`, { role: 'note' }));
const catY = (i) => 12.6 - i * 1.75;
CATS.forEach((c, i) => {
  const y = catY(i);
  F1.push(box(8.2, y, 8.4, 1.3, `${c.name} ${c.n}`, i % 2 ? 'mass' : 'space'));
  F1.push(arrow([[5.8, 6.7], [8.1, r2(y + 0.65)]], 'note'));
});
F1.push(box(18.6, 8.2, 4.6, 2.2, `충돌 ${conflicts.length}`, 'zone'));
F1.push(box(18.6, 4.4, 4.6, 2.2, `풀이 ${shorts.length}`, 'zone'));
F1.push(txt([20.9, 11.2], `항목 ${entries.length}`, { size: 'l' }));

// F2 같은 평면 위의 네 '기준점'
const F2 = [];
F2.push(poly(rect(0.5, 0.5, 25.5, 16.5), 'ghost', '대지 경계', [21.5, 15.6]));
for (const x of [5, 13, 21]) F2.push(pl([[x, 2.2], [x, 13.8]], 'axis'));
for (const y of [4, 12]) F2.push(pl([[2.6, y], [23.4, y]], 'axis'));
F2.push(poly(rect(5, 4, 13, 12), 'space'));
F2.push(poly(rect(13, 4, 21, 12), 'space'));
F2.push(wallH(5, 21, 4), wallH(5, 21, 12), wallV(5, 4, 12), wallV(13, 4, 12), wallV(21, 4, 12));
for (const x of [5, 13]) for (const y of [4, 12]) F2.push(poly(rect(x - 0.3, y - 0.3, x + 0.3, y + 0.3), 'cut'));
F2.push(poly(rect(21, 4, 21.8, 4.8), 'cut')); // 모서리 cardinal: 교점에 단면 왼쪽 아래 모서리
F2.push(poly(rect(20.7, 11.7, 21.3, 12.3), 'cut'));
F2.push(dot([21, 4], null, 'accent'), txt([21.7, 2.9], '단면 기준점', { role: 'accent', anchor: 'start' }));
F2.push(dot([9, 8], '실 기준점', 'accent'));
F2.push(dot([17, 8], '실 기준점', 'accent'));
F2.push(txt([9, 6.6], 'R1'), txt([17, 6.6], 'R2'));
F2.push(dot([9, 14.6], '점 질서의 점', 'accent'));
F2.push(arrow([[9, 14.6], [11.2, 14.6]], 'accent'));
F2.push(dot([0.5, 0.5], '대지 기준점(위경도)', 'accent'));
F2.push(txt([24.2, 4.0], '질서선', { role: 'note', anchor: 'start' }));

// F3 덧붙이는 영역: (a) 받침 열·0점 선 (b) 상수 d (c) 등분 내밂 + 지나는 곡선
const slabTop = 9.5;
const baseSlab = () => poly(rect(0.6, Z, 15.4, slabTop), 'space');
const support = () => [
  pl([[0.2, AX], [15.8, AX]], 'axis'),
  ...COLS.map((c) => poly(rect(c.x - c.h, AX - c.h, c.x + c.h, AX + c.h), 'cut')),
];
const zeroLine = () => pl([[0.6, Z], [15.4, Z]], 'accent');
const F3a = [baseSlab(), ...support(), zeroLine(), txt([8, 8.3], '기본 윤곽'), txt([15.6, AX + 1.2], '받침 기준선', { role: 'note', anchor: 'end' }), txt([3.6, Z - 0.8], '0점 선', { role: 'accent' }), arrow([[10.8, 3.8], [8.6, 5.5]], 'note'), txt([15.8, 3.2], '열 최대 반폭 0.35', { anchor: 'end', role: 'note' })];
const F3b = [baseSlab(), ...support(), zeroLine(), poly(rect(2, Z - 2, 14, Z), 'zone', 'adds', [8, Z - 1]), dim([14, Z], [14, Z - 2], -0.6, 'd 2.0'), txt([8, 8.3], '기본 윤곽')];
const F3c = [baseSlab(), ...support(), zeroLine(), poly([[2, Z], ...curve, [14, Z]], 'zone'),
  ...DX.map((x, i) => pl([[x, Z], [x, r2(Z - DLIST[i])]], 'note')),
  ...DX.map((x, i) => ({ kind: 'dot', at: [x, r2(Z - DLIST[i])] })),
  txt([8, 1.6], 'd 목록 + 보간', { role: 'accent' }), txt([8, 8.3], '기본 윤곽')];

// F4 세 점 호와 처짐, 끝이 움직일 때
const F4a = [
  pl(arcPts(P0, M0, P1), 'accent'),
  pl([P0, P1], 'note'),
  dim([5, 1], [5, r2(1 + s0)], 0.9, `처짐 ${r2(s0).toFixed(2)}`),
  dot(P0, 'p0'), dot(P1, 'p1'), dot(M0, 'mid', 'accent'),
  txt([5, 0.3], '현', { role: 'note' }),
];
const F4b = [
  pl(arcPts(P0, M0, P1), 'ghost'),
  pl(arcPts(P0, Mfixed, P1b), 'beyond'),
  pl(arcPts(P0, Msim, P1b), 'accent'),
  dot(P0, 'p0'), dot(P1b, 'p1′'), dot(Mfixed), dot(Msim, null, 'accent'), txt([4.2, 3.75], 'fixed'), txt([7.6, 4.2], 'similar', { role: 'accent' }),
  arrow([[9, 0.4], [10.9, 0.4]], 'note'),
];

// F5 같은 말 다른 뜻 지도(세 낱말)
const GROUPS = [
  { word: '기준점', recs: ['실 기준점', '단면 기준점', '대지 기준점', '점 질서의 점', '질서선(ADR-0026)'] },
  { word: '깊이', recs: ['춤(보)', '보는 깊이(뷰)', '피난 깊이(문 수)', '그래프 깊이(단계)', '가장 깊은 자리'] },
  { word: '겹-', recs: ['겹치기(DCEL)', '겹쳐 얹기(아이젠만)', '겹침(아이젠만)', '겹쳐 읽기(사례)', '겹친 자리(상태)'] },
];
const F5 = [];
GROUPS.forEach((g, gi) => {
  const gx = 0.4 + gi * 8.2;
  F5.push(box(gx, 13.2, 7.4, 1.6, g.word, 'zone'));
  const ys = g.recs.map((_, i) => 11.0 - i * 2.3);
  F5.push(pl([[gx + 0.5, 13.2], [gx + 0.5, r2(ys.at(-1) + 0.6)]], 'note'));
  g.recs.forEach((r, i) => {
    F5.push(box(gx + 1.3, ys[i], 6.1, 1.2, r));
    F5.push(arrow([[gx + 0.5, r2(ys[i] + 0.6)], [gx + 1.25, r2(ys[i] + 0.6)]], 'note'));
  });
});

// F6 깊이 두 셈
const F6 = [];
F6.push(poly(rect(2, 1.5, 8, 7.5), 'space'), poly(rect(8, 1.5, 14, 7.5), 'space'), poly(rect(14, 1.5, 20, 7.5), 'space'));
F6.push(wallH(2, 20, 1.5), wallH(2, 20, 7.5), wallV(20, 1.5, 7.5));
F6.push(wallV(2, 1.5, 3.6), wallV(2, 4.6, 7.5)); // 외부 문 자리 3.6~4.6
F6.push(wallV(8, 1.5, 3.6), wallV(8, 4.6, 7.5)); // A–B 문
F6.push(pl([[2, 3.6], [2.9, 3.6]], 'opening'), pl([[8, 3.6], [8.9, 3.6]], 'opening'));
F6.push(pl([[14, 1.6], [14, 7.4]], 'ghost', '가상 경계', [14, 8.3]));
F6.push(txt([5, 6.3], 'A', { size: 'l' }), txt([11, 6.3], 'B', { size: 'l' }), txt([17, 6.3], 'C', { size: 'l' }));
for (const [id, x] of [['A', 5], ['B', 11], ['C', 17]]) {
  F6.push(txt([x, 4.4], `피난 ${egress[id]}`));
  F6.push(txt([x, 3.0], `그래프 ${graph[id]}`, { role: 'accent' }));
}
F6.push(txt([0.9, 4.1], '외부'));

// ---------- data.json ----------
const nEntries = entries.length;
const vars = {
  nEntries, nCand, nIssues, nMtg, nConf: conflicts.length, nShort: shorts.length, nChecks: checks.length,
  nDiffMeaning: conflicts.filter((c) => c.kind === '다른 뜻').length,
  nDiffWord: conflicts.filter((c) => c.kind === '다른 말').length,
  nBoth: conflicts.filter((c) => c.kind === '둘 다').length,
  nEst: estEntries, nEstShort: estShorts, nAdr: nAdrRefs, nKijun: kijun.length,
  s0: r2(s0).toFixed(2), sFixed: r2(sFixed).toFixed(2), sSim: r2(sSim).toFixed(2), Z: r2(Z).toFixed(2),
  ...Object.fromEntries(CATS.map((c) => [`cat${c.no}`, c.n])),
};
const figures = [
  { id: 'F1', view: 'diagram', width: 23.6, height: 14.2, caption: `그림 1. 후보에서 용어집으로. 카드 ${nIssues}장의 결과 코멘트와 회의록 ${nMtg}편에 적힌 용어 후보 ${nCand}개(여러 곳에 나온 말은 한 번)를 일곱 갈래 항목 ${nEntries}개로 모았다. 같은 말이 여러 뜻으로 쓰이거나 같은 뜻이 여러 말로 쓰인 곳 ${conflicts.length}개는 충돌 목록에, 회의·보고서가 처음 쓸 때 붙일 짧은 풀이 ${shorts.length}개는 따로 두었다(검사 G1~G3) [C1, C2, C46].`, shapes: F1 },
  { id: 'F2', view: 'plan', width: 26, height: 17, caption: `그림 2. 한 평면 위의 네 '기준점'(가상 예). 실 기준점은 face 에 실 ID 를 붙이는 저장 좌표다(R1·R2 의 점) [C8, C9]. 단면 기준점은 기둥 단면의 어느 점을 교점에 맞출지다(오른쪽 아래 기둥은 왼쪽 아래 모서리를 맞춤) [C10]. 점 질서의 점은 이름과 방향(화살표)을 가진 질서 원자의 점이다 [C12]. 대지 기준점은 대지의 위경도다 [C11]. ADR-0026 의 '질서선·기준점'은 받침이 놓인 축을 가리키므로 '질서선'으로 부른다(가로 축선) [C13]. 원문 도판 없이 정의서 서술에서 재구성했다.`, shapes: F2 },
  { id: 'F3', view: 'plan', wide: true, caption: `그림 3. 덧붙이는 영역(가상 예, 받침 기둥 셋의 반폭이 0.20 · 0.35 · 0.20 로 섞임). (a) 0점 선은 받침 기준선을 판 밖으로 열 최대 반폭 0.35 만큼 민 선이다(y ${r2(Z).toFixed(2)}) [C15, C16]. (b) 상수 내밂: 0점 선에서 d 2.0 만큼 덧붙인다 [C14, C15]. (c) 등분 내밂: 기준선 등분점 다섯에 d 목록을 주고 그 점들을 지나는 곡선으로 잇는다(시험용 근사, 실제 nurbs 꼴은 #51) [C15]. 기본 윤곽(회색)은 그대로이고 바뀐 것은 파란 영역뿐이다.`, panels: [
    { title: '0점 선', width: 16, height: 10, shapes: F3a },
    { title: '상수 d', width: 16, height: 10, shapes: F3b },
    { title: '등분 d', width: 16, height: 10, shapes: F3c },
  ] },
  { id: 'F4', view: 'plan', wide: true, flow: true, caption: `그림 4. 세 점 호와 처짐(가상 예). (a) 원호 변을 두 끝 p0·p1 과 호 위 한 점 mid 로 적는다 [C17, C18]. 현 가운데에서 호까지의 높이가 처짐(sagitta)이고 여기서 ${r2(s0).toFixed(2)} 이다 [C20]. (b) p1 을 2 m 옮기면 mid_rule 에 따라 새 호가 달라진다. fixed 는 mid 좌표를 그대로 둬 처짐이 ${r2(sFixed).toFixed(2)} 로 줄고, similar 는 닮음으로 옮겨 처짐 ${r2(sSim).toFixed(2)}, 곧 현 길이에 대한 비율을 지킨다(검사 G12) [C20]. 흐린 선은 옮기기 전의 호다. #40 은 같은 높이를 '시위'라고 불렀다 [C19].`, panels: [
    { title: '세 점 호', width: 12, height: 5, shapes: F4a },
    { title: 'p1 을 옮김', width: 12, height: 5, shapes: F4b },
  ] },
  { id: 'F5', view: 'diagram', wide: true, width: 24.8, height: 15.4, caption: `그림 5. 같은 말 다른 뜻: 가장 자주 섞이는 세 낱말과 추천 표기. '기준점'은 다섯 자리에서 [C8~C13], '깊이'는 다섯 자리에서 [C21~C25], '겹-' 으로 시작하는 말은 다섯 뜻으로 쓰였다 [C26~C29]. 오른쪽 상자가 추천 표기다. 나머지 충돌 ${conflicts.length - 3}개는 표 2 와 용어집 8절에 있다.`, shapes: F5 },
  { id: 'F6', view: 'plan', width: 21, height: 9, caption: `그림 6. 같은 '깊이'라도 셈이 다르다(가상 예). 실 A·B·C 가 한 줄이고 외부–A, A–B 는 문, B–C 는 가상 경계다. 피난 깊이는 문만 세고 가상 경계는 건너므로 C 가 ${egress.C} 이다 [C24]. 통행 그래프의 깊이는 통행 연결마다 한 단계라 C 가 ${graph.C} 이다 [C25]. 두 값은 트임이 있는 평면에서 갈리므로(검사 G11), 회의와 보고서는 어느 깊이인지 이름을 붙여 말해야 한다(우리 해석).`, shapes: F6 },
];

const data = article(vars, { CATS, conflicts });
data.figures = figures;
const text = JSON.stringify(data);
if (/\{\{/.test(text)) throw new Error('치환되지 않은 자리표시: ' + text.match(/\{\{[^}]+\}\}/)[0]);
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
writeFileSync(join(DIR, 'results.json'), JSON.stringify({
  checks,
  counts: { entries: nEntries, categories: CATS, conflicts: conflicts.map(({ id, word, kind, senses }) => ({ id, word, kind, senses })), shorts, candidates: nCand, issues: nIssues, meetings: nMtg, estimated_entries: estEntries, estimated_shorts: estShorts, adr_cited: nAdrRefs },
  depth_example: { links: LINKS, egress, graph },
  arc_example: { p0: P0, p1: P1, mid: M0, sagitta: r2(s0), moved_p1: P1b, fixed: r2(sFixed), similar: { mid: Msim, sagitta: r2(sSim) } },
  adds_example: { axis_y: AX, columns: COLS, zero_line_y: r2(Z), d_list: DLIST, at_x: DX },
}, null, 1) + '\n');
console.log(checks.map((c) => `${c.pass ? '통과' : '실패'} ${c.name}: ${c.got}`).join('\n'));
console.log(`항목 ${nEntries}, 갈래 ${CATS.map((c) => c.name + ' ' + c.n).join(' / ')}, 충돌 ${conflicts.length}, 풀이 ${shorts.length}, 후보 ${nCand}, 추정 표시 항목 ${estEntries}·풀이 ${estShorts}`);
