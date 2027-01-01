#!/usr/bin/env node
// #175 보고서 자료 생성: gen2.mjs 를 땅 넷에 돌려 도판(SVG 폴리곤), 함께 도는 화면 자료(mass.js),
// 새 일조 기준 치수 파일(ranges-2027.json), data.json 을 쓴다. 손으로 고치지 않는다.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { generate, check, LOTS, OPS, RULE, meshOf, ccw, sunDist, topAt } from './gen2.mjs';
import { ARTICLE } from './article.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const r2 = (v) => Math.round(v * 100) / 100;
const RES = LOTS.map((l) => generate(l));
const CHK = RES.map((r) => check(r));

// ---------- 도로 다각형 ----------
function roadsOf(r) {
  const s = r.lot.site, n = s.length;
  return r.lot.roads.map((rd) => {
    const a = s[rd.edge], b = s[(rd.edge + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nn = [(b[1] - a[1]) / l, -(b[0] - a[0]) / l], u = [(b[0] - a[0]) / l, (b[1] - a[1]) / l];
    const ext = 8, A = [a[0] - u[0] * ext, a[1] - u[1] * ext], B = [b[0] + u[0] * ext, b[1] + u[1] * ext];
    return [A, B, [B[0] + nn[0] * rd.width, B[1] + nn[1] * rd.width], [A[0] + nn[0] * rd.width, A[1] + nn[1] * rd.width]].map((p) => p.map(r2));
  });
}

// ---------- 축측 그림(남서쪽 위에서). 보이는 면만, 먼 것부터 ----------
const PX = ([x, y, z]) => [r2((x - y) * 0.866), r2((x + y) * 0.5 + z)];
function facesOf(p) {
  const f = ccw(p.foot), n = f.length, out = [], top = (q) => topAt(p, q);
  out.push({ pts: f.map((q) => [q[0], q[1], top(q)]), d: f.reduce((s, q) => s + q[0] + q[1], 0) / n, z: Math.max(...f.map(top)), top: true });
  for (let i = 0; i < n; i++) {
    const a = f[i], b = f[(i + 1) % n], nx = b[1] - a[1], ny = -(b[0] - a[0]);
    if (-nx - ny <= 1e-9) continue; // 남서쪽을 보지 않는 면
    if (top(a) - p.z0 < 1e-6 && top(b) - p.z0 < 1e-6) continue;
    out.push({ pts: [[a[0], a[1], p.z0], [b[0], b[1], p.z0], [b[0], b[1], top(b)], [a[0], a[1], top(a)]], d: (a[0] + a[1] + b[0] + b[1]) / 2, z: p.z0 });
  }
  return out;
}
function axonPanel(r, s, title) {
  const carBoxes = s.cars.map((c) => ({ foot: c.foot, z0: 0, z1: 1.4 }));
  const faces = [...s.pieces, ...carBoxes].flatMap(facesOf).sort((a, b) => b.d - a.d || a.z - b.z || (a.top ? 1 : -1));
  const ground = [r.lot.site, ...roadsOf(r)];
  const shapes = [
    ...roadsOf(r).map((p) => ({ kind: 'polygon', points: p.map((q) => PX([q[0], q[1], 0])), role: 'grid' })),
    { kind: 'polygon', points: r.lot.site.map((q) => PX([q[0], q[1], 0])), role: 'ghost' },
    ...faces.map((f) => ({ kind: 'polygon', points: f.pts.map(PX), role: 'mass' })),
  ];
  void ground;
  return { title, shapes };
}
function normalize(panels) {
  const all = panels.flatMap((p) => p.shapes.flatMap((s) => s.points || [s.at]));
  const x0 = Math.min(...all.map((p) => p[0])) - 0.5, y0 = Math.min(...all.map((p) => p[1])) - 0.5;
  const W = Math.max(...all.map((p) => p[0])) - x0 + 0.5, H = Math.max(...all.map((p) => p[1])) - y0 + 0.5;
  return panels.map((p) => ({ title: p.title, width: r2(W), height: r2(H), shapes: p.shapes.map((s) => ({ ...s, ...(s.points ? { points: s.points.map(([x, y]) => [r2(x - x0), r2(y - y0)]) } : {}), ...(s.at ? { at: [r2(s.at[0] - x0), r2(s.at[1] - y0)] } : {}) })) }));
}

// ---------- 도판 ----------
const figs = [];
// F1 일조 단면: 옛 기준과 새 기준
{
  const env = (rule) => { const pts = [[1.5, 0]]; for (let h = 0.1; h <= 24.01; h += 0.1) pts.push([r2(sunDist(h, rule)), r2(h)]); return pts; };
  const simp = (pts) => pts.filter((p, i) => i === 0 || i === pts.length - 1 || !(pts[i - 1][0] === p[0] && pts[i + 1][0] === p[0]) && !(Math.abs((pts[i + 1][0] - p[0]) * (p[1] - pts[i - 1][1]) - (p[0] - pts[i - 1][0]) * (pts[i + 1][1] - p[1])) < 1e-6));
  const base = (label) => [
    { kind: 'polyline', points: [[0, 0], [14, 0]], role: 'cut' },
    { kind: 'polyline', points: [[0, 0], [0, 25]], role: 'axis', label: '정북 경계', labelAt: [3, 24] },
  ];
  const mk = (rule, title, extra = []) => ({ title, width: 14, height: 25, shapes: [...base(), { kind: 'polyline', points: simp(env(rule)), role: rule === 'new' ? 'accent' : 'beyond' }, ...extra,
    { kind: 'dim', points: [[0, 10], [1.5, 10]], offset: 0.8, text: '1.5' }, { kind: 'dim', points: [[0, 17], [rule === 'new' ? 5 : 8.5, 17]], offset: 0.8, text: rule === 'new' ? '5' : '8.5' },
    { kind: 'text', at: [7, 3], text: '남쪽(내 땅)', size: 's' }] });
  const gain = [[1.5, 10], [5, 10], [5, 17], [8.5, 17], [5, 10]];
  figs.push({ id: 'F1', view: 'section', flow: false, caption: '정북 일조 사선을 정북 경계에서 남쪽으로 자른 단면으로 견준다. (a) 옛 기준(옛 시행령 제86조 제1항): 높이 10 m 까지 1.5 m, 그 위는 높이의 반. (b) 새 기준(건축법 제61조 제1항, 2026-11-12 시행): 10 m 초과 17 m 이하가 5 m 로 고정된다. (c) 두 선 사이(파란 영역)가 새 기준으로 더 쓸 수 있게 된 자리다. 17 m 를 넘으면 두 기준이 같다. 조문 서술에서 다시 그렸다 [C1, C2, C4, C5]',
    panels: [mk('old', '옛 기준'), mk('new', '새 기준'), { title: '늘어난 자리', width: 14, height: 25, shapes: [...base(), { kind: 'polygon', points: [[5, 10], [5, 17], [8.5, 17]], role: 'zone', label: '+', labelAt: [6.2, 15] }, { kind: 'polyline', points: simp(env('old')), role: 'ghost' }, { kind: 'polyline', points: simp(env('new')), role: 'accent' }] }] });
  void gain;
}
// F2 땅 넷 평면: 띄움선, 네모, 비운 1층, 차
{
  const panels = RES.map((r, i) => {
    const s = r.schemes.find((x) => x.id === 'plain');
    const sh = [
      ...roadsOf(r).map((p) => ({ kind: 'polygon', points: p, role: 'space', label: '도로' })),
      { kind: 'polygon', points: r.lot.site, role: 'cut' },
      { kind: 'polygon', points: r.ctx.inset, role: 'ghost' },
      { kind: 'polygon', points: s.box.foot, role: 'mass', label: '네모', labelAt: (() => { const q = s.rect, x = s.vr.s === 'L' ? q.R - 0.3 * q.W : q.L + 0.3 * q.W; return r.ctx.toW([x, q.v0 + 0.8 * (q.v1 - q.v0)]).map(r2); })() },
      { kind: 'polygon', points: [[s.vr.a, s.vr.v0], [s.vr.b, s.vr.v0], [s.vr.b, s.vr.v1], [s.vr.a, s.vr.v1]].map(r.ctx.toW), role: 'zone' },
      ...s.cars.map((c) => ({ kind: 'polygon', points: c.foot.map((p) => p.map(r2)), role: 'note' })),
      { kind: 'arrow', points: [[r2(Math.max(...r.lot.site.map((p) => p[0])) + 2), r2(Math.max(...r.lot.site.map((p) => p[1])) - 3)], [r2(Math.max(...r.lot.site.map((p) => p[0])) + 2), r2(Math.max(...r.lot.site.map((p) => p[1])))]], text: '북', role: 'note' },
    ];
    return { title: r.lot.name, shapes: sh };
  });
  // 같은 축척: 모든 칸을 같은 틀로
  const all = panels.flatMap((p) => p.shapes.flatMap((s) => s.points));
  const x0 = Math.min(...all.map((p) => p[0])), y0 = Math.min(...all.map((p) => p[1]));
  const W = Math.max(...all.map((p) => p[0])) - x0, H = Math.max(...all.map((p) => p[1])) - y0;
  void W; void H;
  const norm = panels.map((p) => { const pts = p.shapes.flatMap((s) => s.points), a = Math.min(...pts.map((q) => q[0])), b = Math.min(...pts.map((q) => q[1])); return { title: p.title, width: r2(Math.max(...pts.map((q) => q[0])) - a + 1), height: r2(Math.max(...pts.map((q) => q[1])) - b + 1), shapes: p.shapes.map((s) => ({ ...s, points: s.points.map(([x, y]) => [r2(x - a + 0.5), r2(y - b + 0.5)]), ...(s.labelAt ? { labelAt: [r2(s.labelAt[0] - a + 0.5), r2(s.labelAt[1] - b + 0.5)] } : {}) })) }; });
  figs.push({ id: 'F2', view: 'plan', wide: true, caption: '땅 넷과 "네모 그대로" 안의 1층. 굵은 선이 땅, 옅은 선이 띄움선(도로 쪽 1 m, 이웃 쪽 0.5 m), 회색이 땅에 맞춘 네모, 파란 칸이 비운 1층, 가는 네모가 차 자리다. (a) 회의의 300㎡: 네 대를 두 대씩 앞뒤로. (b) 좁은 땅: 앞너비가 모자라 1층 앞을 통째로 비우고 한 대. (c) 모퉁이 땅: 차 들목을 모퉁이 반대쪽(서쪽)에 둔다. (d) 반듯하지 않은 땅: 네모를 앞 도로 변에 맞춰 돌렸다. 위가 정북 [C12, C14, C20]', panels: norm });
}
// F3~ : 땅마다 안들의 축측
let fi = 3;
const lotFig = {};
RES.forEach((r, li) => {
  const chunks = [];
  for (let i = 0; i < r.schemes.length; i += 5) chunks.push(r.schemes.slice(i, i + 5));
  chunks.forEach((ch, ci) => {
    const panels = normalize(ch.map((s, k) => axonPanel(r, s, s.n)));
    const id = `F${fi++}`;
    (lotFig[r.lot.id] ||= []).push(id);
    const desc = ch.map((s, k) => `(${'abcde'[k]}) ${s.n}: ${s.floors}층, 높이 ${s.h} m, 용적률 ${Math.round(s.far)}%, 차 ${s.N}대${s.note ? `, ${s.note}` : ''}`).join('. ');
    figs.push({ id, view: 'axon', wide: true, caption: `${r.lot.name}(${LOTS.find((l) => l.id === r.lot.id).note}, ${Math.round(r.lot.area)}㎡)에서 생성기가 낸 안${chunks.length > 1 ? ` ${ci + 1}/${chunks.length}` : ''}. 남서쪽 위에서 본 축측이고 칸마다 축척이 같다. ${desc}. 모두 같은 원칙(건폐 60%, 용적 200%, 띄움, 새 일조 기준, 서울 주차 대수)을 만드는 단계에서 지켰다 [C14, C15]`, panels });
  });
});

// ---------- 표 ----------
const opRows = OPS.map((o) => [o.n, o.idea, o.rule.align, o.rule.size, o.rule.when]);
const resRows = OPS.map((o) => [o.n, ...RES.map((r) => { const s = r.schemes.find((x) => x.id === o.id); if (s) return `${s.floors}층 ${s.h}m · 용적 ${Math.round(s.far)}% · 차 ${s.N}`; return `안 냄: ${r.skipped.find((x) => x.id === o.id).why}`; })]);
const skipRows = RES.flatMap((r) => r.skipped.map((k) => [r.lot.name, k.n, k.why]));
const n300 = RES[0].schemes.length, nOther = RES.slice(1).map((r) => r.schemes.length);

// ---------- 함께 도는 화면 자료 ----------
const view = RES.map((r) => ({
  id: r.lot.id, name: r.lot.name, note: LOTS.find((l) => l.id === r.lot.id).note, area: r.lot.area, site: r.lot.site.map((p) => p.map(r2)), roads: roadsOf(r),
  schemes: r.schemes.map((s) => ({ n: s.n, idea: s.idea, rule: s.rule, note: s.note, floors: s.floors, h: s.h, gfa: Math.round(s.gfa), far: Math.round(s.far), N: s.N, tandem: s.tandem,
    bcr: CHK[RES.indexOf(r)].find((c) => c.id === s.id).bcr,
    box: meshOf([s.box]), mass: meshOf(s.pieces), cars: s.cars.map((c) => ({ at: c.at.map(r2), ang: r2(c.ang) })) })),
  skipped: r.skipped,
}));
const car = meshOf([{ foot: [[-0.9, -2.2], [0.9, -2.2], [0.9, 2.2], [-0.9, 2.2]], z0: 0.3, z1: 0.9 }, { foot: [[-0.8, -1.1], [0.8, -1.1], [0.8, 1.5], [-0.8, 1.5]], z0: 0.9, z1: 1.45 }]);
writeFileSync(join(DIR, 'mass.js'), '// gen.mjs 가 생성. 손으로 고치지 않는다\nwindow.MASS=' + JSON.stringify({ car, lots: view }) + ';\n');

// ---------- 새 기준 치수 파일 ----------
const old = JSON.parse(readFileSync(join(DIR, '../2026-12-29-neighborhood-dims-reasons/ranges.json'), 'utf8'));
const ranges = {
  ...old,
  id: 'ranges-2027-01-01-neighborhood',
  version: '0.2.0',
  report: 'R-2027-01-01-mass-generator-v2',
  issue: 175,
  read_date: '2027-01-01',
  based_on: '#158 ranges.json(0.1.0). 관측 구간(dims)은 그대로 옮기고 rules 만 새 기준으로 고쳤다. 원본은 고치지 않는다.',
  rules: {
    ...old.rules,
    sunlight: {
      name: '정북 방향 일조 사선(건축법 제61조 제1항, 2026-11-12 시행. 옛 시행령 제86조 제1항은 삭제)',
      zones: '전용주거지역, 일반주거지역',
      bands: [{ upTo: 10, d: 1.5 }, { upTo: 17, d: 5 }, { above: 17, d: 'h/2' }],
      formula: 'd(h) = h ≤ 10 ? 1.5 : h ≤ 17 ? 5 : h / 2  (정북 인접 대지경계선에서, m)',
      inverse: 'Hmax(d) = d < 1.5 ? 0 : d < 5 ? 10 : d < 8.5 ? 17 : 2d',
      applies: '2026-11-12 이후 허가 신청·심의 신청·신고분(2차자료). 거리는 조례로 정하는 거리 이상',
      src: 'S1, S2, S3', g: '원문확인',
      old: { formula: 'd(h) = h ≤ 10 ? 1.5 : h / 2', src: '#158 S16', note: '#158 ranges.json 의 값' },
    },
    parking: {
      name: '부설주차장 대수(근린생활시설)',
      perM2: 200, perM2Src: 'S8(주차장법 시행령 별표 1, 해설)', perM2G: '2차자료',
      seoulPerM2: 134, seoulSrc: 'S9(논문이 서울시 조례를 인용)', seoulG: '2차자료',
      formula: 'N = max(1, round(시설면적 ÷ 134))  (서울, 0.5 이상 올림은 추정)',
      tandem: { rule: '총 8대 이하 자주식이면 차로 폭 특례, 5대 이하면 두 대까지 앞뒤로(직렬) 배치', src: 'S10(주차장법 시행규칙 제11조 제5항, 요약 본문)', g: '2차자료' },
      roadAsAisle: { rule: '8대 이하, 보도·차도 구분 없는 12 m 미만 도로면 도로를 차로로 쓴다(도로 중앙선까지 포함해 6 m 이상)', src: 'S10', g: '2차자료' },
      stall: { w: 2.5, l: 5.0, src: 'S8(주차장법 시행규칙 제3조, 해설)', g: '2차자료' },
    },
  },
};
writeFileSync(join(DIR, 'ranges-2027.json'), JSON.stringify(ranges, null, 1) + '\n');

// ---------- data.json ----------
const counts = (cl) => ['원문확인', '2차자료', '추정'].map((g) => `${g} ${cl.filter((c) => c.grade === g).length}`).join(' / ');
const fill = (s) => s.replaceAll('{{counts}}', counts(ARTICLE.claims)).replaceAll('{{n300}}', String(n300)).replaceAll('{{nOther}}', nOther.join('·')).replaceAll('{{F300}}', lotFig.A.join(', ')).replaceAll('{{FB}}', lotFig.B.join(', ')).replaceAll('{{FC}}', lotFig.C.join(', ')).replaceAll('{{FD}}', lotFig.D.join(', '));
const walk = (v) => (typeof v === 'string' ? fill(v) : Array.isArray(v) ? v.map(walk) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)])) : v);
const data = walk({ ...ARTICLE, figures: figs });
// 표와 도판 자리 넣기
data.sections = data.sections.map((s) => ({ ...s, body: s.body.flatMap((b) => (b === '{{OP_TABLE}}' ? [{ table: { caption: '12-30 열 채의 조작을 규칙으로: 무엇에 맞추나, 크기는 어디서 오나, 언제 쓰나. 생성기(gen2.mjs)의 OPS 가 이 표를 그대로 쓴다 [C14, C16]', head: ['조작', '하는 일', '맞추는 것', '크기는 어디서', '언제 쓰나'], rows: opRows } }]
  : b === '{{RES_TABLE}}' ? [{ table: { caption: '땅 넷 × 조작 열. 낸 안은 층수·높이·용적률·차 대수, 내지 않은 조작은 까닭. 0.25 m 격자로 다시 잰 검사(gen2.test.mjs)를 모두 통과했다 [C14, C15]', head: ['조작', ...RES.map((r) => `${r.lot.name}(${r.lot.area}㎡)`)], rows: resRows } }]
  : b === '{{SKIP_TABLE}}' ? [{ table: { caption: '그 땅에 맞지 않아 내지 않은 조작과 까닭(생성기가 만들기 전에 남긴 말 그대로) [C14]', head: ['땅', '조작', '까닭'], rows: skipRows } }]
  : b === '{{LOT_FIGS}}' ? [...lotFig.A, ...lotFig.B, ...lotFig.C, ...lotFig.D].map((f) => ({ figure: f }))
  : [b])) }));
writeFileSync(join(DIR, 'data.json'), JSON.stringify(data, null, 1) + '\n');
console.log('figures', figs.length, 'claims', counts(ARTICLE.claims), 'schemes', RES.map((r) => r.schemes.length).join('/'));
for (const [i, r] of RES.entries()) for (const c of CHK[i]) if (c.setBad || c.sunBad || c.outside || c.carHit || c.carOut || c.cars < c.need) console.log('검사 실패', r.lot.name, c);
