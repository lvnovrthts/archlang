#!/usr/bin/env node
// #69 보고서 생성: edits.mjs 계산 → results.json + data.json 의 도판·계산표. 본문 글은 article.json.
// 실행: node gen.mjs && node ../../../scripts/report/build.mjs .
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { all, Local6, prairieK2, ARMS, PV, FP, siteModel } from './edits.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
execFileSync(process.execPath, [join(DIR, 'edits.mjs')]); // results.json
const A = all();
const r2 = (x) => Math.round(x * 100) / 100;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], add = (a, b) => [a[0] + b[0], a[1] + b[1]], mul = (a, k) => [a[0] * k, a[1] * k];
const unit = (a) => mul(a, 1 / Math.hypot(a[0], a[1])), left = (u) => [-u[1], u[0]];
const rect = (P, Q, h) => { const u = unit(sub(Q, P)), n = mul(left(u), h); return [add(P, n), add(Q, n), sub(Q, n), sub(P, n)]; };
const fmt = (x) => (Number.isInteger(x) ? x.toFixed(1) : String(r2(x)));
const tr = (o) => (p) => [r2(p[0] + o[0]), r2(p[1] + o[1])];

// ---------- 그리기 도우미 ----------
function walls(model, o, { accent = [], ghost = [] } = {}) {
  const V = model.vertices, out = [], T = tr(o);
  for (const e of model.edges) {
    const pts = e.path.map((v) => V[v]);
    if (e.kind === 'virtual') { out.push({ kind: 'polyline', points: pts.map(T), role: accent.includes(e.id) ? 'accent' : ghost.includes(e.id) ? 'ghost' : 'note' }); continue; }
    const role = accent.includes(e.id) ? 'accent' : ghost.includes(e.id) ? 'ghost' : 'cut';
    const ops = (model.openings ?? []).filter((x) => x.host === e.id).map((x) => (x.from === e.path[0] ? [x.s, x.s + x.width] : null)).filter(Boolean);
    let acc = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
      const P = pts[i], Q = pts[i + 1], L = Math.hypot(...sub(Q, P)), u = unit(sub(Q, P)), at = (s) => add(P, mul(u, s));
      let t = 0;
      for (const [s0, s1] of ops.map(([a, b]) => [a - acc, b - acc]).filter(([a]) => a >= -1e-9 && a < L)) {
        if (s0 > t) out.push({ kind: 'polygon', points: rect(at(t), at(s0), 0.1).map(T), role });
        out.push({ kind: 'polyline', points: [T(at(s0)), T(at(s1))], role: 'opening' }); t = s1;
      }
      if (L > t) out.push({ kind: 'polygon', points: rect(at(t), at(L), 0.1).map(T), role });
      acc += L;
    }
  }
  return out;
}
const faces = (st, o, { zone = [], label = true, dy = 0.6, names = false, accent = [] } = {}) => st.local.faces.flatMap((f) => {
  const small = f.area < 6;
  const s = st.model.spaces.find((x) => x.id === f.space);
  const out = [{ kind: 'polygon', points: f.outer.map(tr(o)), role: zone.includes(f.space) ? 'zone' : 'space' }];
  if (label && s) out.push({ kind: 'dot', at: tr(o)(s.at), role: accent.includes(f.space) ? 'accent' : undefined }, { kind: 'text', at: tr(o)(small ? [s.at[0] + 1.4, s.at[1] - 0.2] : [s.at[0], s.at[1] + dy]), text: f.space + (names && s.name ? ` ${s.name}` : ''), size: 's', ...(small ? { anchor: 'start' } : {}) });
  return out;
});
const arrowsOn = (segs, o, { inset = 0.3, role = 'accent' } = {}) => segs.map(([P, Q]) => {
  const L = Math.hypot(...sub(Q, P)), u = unit(sub(Q, P)), n = mul(left(u), inset), t = Math.min(0.4, L / 4);
  return { kind: 'arrow', points: [add(add(P, mul(u, t)), n), add(sub(Q, mul(u, t)), n)].map(tr(o)), role };
});
const T = (o, at, text, extra = {}) => ({ kind: 'text', at: tr(o)(at), text, size: 's', ...extra });

// ---------- 그림 1: 프레리 덧붙이기를 끝까지(#54 그림 3 의 다시 그리기) ----------
const P = A.prairie, O1 = [1.1, 1.1];
const fpShape = (o) => { const h = FP.w / 2, [cx, cy] = FP.c; return [{ kind: 'polygon', role: 'cut', points: [[cx - h, cy - h], [cx + h, cy - h], [cx + h, cy + h], [cx - h, cy + h]].map(tr(o)) }]; };
const stK3 = P.states[5], stK4 = P.states[10];
const F1 = {
  id: 'F1', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 1. #54 그림 3 의 프레리 덧붙이기를 이번에는 국소 편집만으로 끝까지 돌렸다(edits.mjs 의 prairie, 3.6m 격자, 가운데 검은 사각형은 벽난로). 점은 실의 기준점, 파란 영역은 그 단계에서 바깥 face 쪼개기로 새로 생긴 실이다. (a) 거실 S1(벽난로 면 + 1.2 의 벽 넷). (b) 팔 넷(KS·KN·KW·KE)을 하나씩 덧붙인다. 팔마다 바깥 face 쪼개기 한 번이고, 새 실 S2~S5 는 새 ID 를 받는다. 거실 벽은 가상 경계(가는 선, 트임)로 바꾸고 남쪽 팔에 문 OD 를 낸다. #54 에서는 (a)→(b) 의 첫 팔에서 '유계 face 를 두 유계 face 로 쪼개는 경우만 다룬다' 오류가 났다. (c) 모서리 넷(Q1~Q4)을 덧붙여 실 아홉. 모든 상태 ${P.states.length}개에서 국소 편집이 원본에서 전체를 다시 계산한 결과와 face·면적·인접·ID 가 같고, 마지막 평면은 #54 의 전체 재계산(K4)과 face 아홉·ID 아홉이 모두 같다. 근거 C3, C6, C12, C13.`,
  panels: [
    { title: '거실 S1', st: P.states[0], zone: [] },
    { title: '팔 넷 덧붙임 + 트임', st: stK3, zone: ['S2', 'S3', 'S4', 'S5'] },
    { title: '모서리 넷: 실 9', st: stK4, zone: ['S6', 'S7', 'S8', 'S9'] },
  ].map(({ title, st, zone }) => ({ title, width: 13, height: 13, shapes: [...faces(st, O1, { zone, dy: -0.75 }), ...walls(st.model, O1), ...fpShape(O1)] })),
};

// ---------- 그림 2: 덧붙이기 한 번의 국소 편집(KS) ----------
const L = new Local6(prairieK2());
const path = ARMS[0][1];
const steps = [];
const cyc = (loc, h0) => loc.cycle(h0).map((i) => [loc.V[loc.H[i].origin], loc.V[loc.dest(i)]]);
const f0cycle = (loc) => { const h = Object.values(loc.H).find((x) => x.face === 'F0'); return cyc(loc, h.id); };
for (let i = 0; i + 1 < path.length; i++) {
  {
    L.begin(); L.insertEdge(path[i], path[i + 1], 'KS', 'wall', PV[path[i + 1]]); const t = L.end();
    steps.push({ touched: [...t.he].filter((x) => L.H[x]).map((x) => [L.V[L.H[x].origin], L.V[L.dest(x)]]), ev: t.events.at(-1), f0: f0cycle(L), nf: t.events.at(-1).nf ? cyc(L, Object.values(L.H).find((x) => x.face === t.events.at(-1).nf).id) : null, he: t.he.size });
  }
}
const O2 = [-1.9, 1.0];
const kmodel = (k) => { const m = prairieK2(); const vs = path.slice(0, k + 2); for (const v of vs) m.vertices[v] = PV[v]; m.edges.push({ id: 'KS', kind: 'wall', path: vs, thickness: 0.2 }); return m; };
const F2 = {
  id: 'F2', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 2. 남쪽 팔 KS 하나를 덧붙이는 국소 편집 세 번(확대). 가는 화살표는 무한 face(외부)의 경계 순환이고 시계 방향으로 돈다. (a) g11 에서 새 꼭짓점 g10 으로 안테나: half-edge ${steps[0].he}개를 고치고, 안테나는 외부 순환에 들어간다(앞뒤로 한 번씩 지난다). (b) g10 에서 g20 으로 안테나를 늘인다(${steps[1].he}개). (c) g20 에서 있던 꼭짓점 g21 로 이으면 같은 순환의 두 꼭짓점이 이어져 순환이 둘이 된다(${steps[2].he}개). 넓이가 양수인 반시계 순환(굵은 파란 화살표)이 새 face, 곧 실 S2 가 되고, 넓이가 음수인 시계 순환은 무한 face 에 남는다. 이것이 여섯째 국소 편집 splitOuter 다. #47 은 두 순환이 모두 양수일 때만 쪼갰다. 근거 C4, C9, C10, C11.`,
  panels: steps.map((s, i) => ({
    title: ["안테나 g11→g10", "안테나 g10→g20", "이어 닫기: 쪼개기"][i], width: 7.6, height: 9.0,
    shapes: [
      ...(i === 2 ? [{ kind: 'polygon', points: [PV.g10, PV.g20, PV.g21, PV.g11].map(tr(O2)), role: 'zone' }] : []),
      { kind: 'polygon', points: [PV.g11, PV.g21, PV.g22, PV.g12].map(tr(O2)), role: 'space' },
      ...walls(kmodel(i), O2, { accent: ['KS'] }),
      ...arrowsOn(s.f0, O2, { inset: 0.35, role: 'note' }),
      ...(s.nf ? arrowsOn(s.nf, O2, { inset: 0.4, role: 'accent' }) : []),
      T(O2, [5.4, 4.6], 'S1'), ...(i === 2 ? [T(O2, [5.4, 1.6], 'S2 (새 face)')] : []),
      T(O2, [3.6, 3.9], 'g11', { anchor: 'end' }), T(O2, [7.2, 3.9], 'g21', { anchor: 'start' }),
      ...(i >= 0 ? [T(O2, [3.3, -0.6], 'g10')] : []), ...(i >= 1 ? [T(O2, [7.5, -0.6], 'g20')] : []),
    ],
  })),
};

// ---------- 그림 3: 대지 face 의 구멍 둘레 쪼개기, 기준점 ----------
const S0 = A.site, S1 = A.siteFix, O3 = [0.6, 0.8];
const yA = S0.states[1], yB = S1.states[1];
const siteBase = S0.states[0];
const yAtNew = yB.model.spaces.find((s) => s.id === 'Y0').at;
const F3 = {
  id: 'F3', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 3. 대지 경계(가는 선, 30 × 20)가 있으면 건물 밖은 무한 face 가 아니라 유계 face '대지 나머지'(기록 Y0)이고, 건물 윤곽은 그 face 의 구멍이다. (a) 처음: 홀 S1(10 × 6)과 Y0. Y0 의 기준점은 건물 남쪽 (15, 4)다. (b) 남쪽 방(6 × 4)을 덧붙이면 Y0 의 구멍 둘레가 쪼개져 새 face S2 가 생긴다. Y0 의 바깥 경계는 그대로라 제안 규칙으로는 Y0 의 ID 를 지킨다. 그러나 Y0 의 기준점이 새 방 안에 들어가, 원본에서 다시 계산하면 새 방은 '${yA.full.faces.find((f) => f.space.startsWith('충돌')).space}', 대지는 '이름 없음'이 된다(파란 글자). 편집 뒤 이 검사가 알림을 낸다. (c) Y0 의 기준점을 ADR-0031 규칙(근사)으로 대지 나머지 안의 (${yAtNew.join(', ')})에 다시 놓으면 전체 재계산과 같아진다. 근거 C7, C14, C15, C16.`,
  panels: [
    { title: '처음: S1 과 대지 Y0', shapes: [...faces(siteBase, O3, { dy: 0.9 }), ...walls(siteBase.model, O3)] },
    { title: '덧붙임: Y0 점이 새 방 안', shapes: [...faces(yA, O3, { zone: ['S2'], dy: 0.9, label: false }), ...walls(yA.model, O3, { accent: ['WS'] }), { kind: 'dot', at: tr(O3)([15, 9]) }, T(O3, [15, 9.9], 'S1'), { kind: 'dot', at: tr(O3)([15, 4]), role: 'accent' }, T(O3, [15, 4.9], 'Y0 · S2'), T(O3, [15, 0.8], '전체: 충돌(Y0·S2)', { role: 'accent' }), T(O3, [5, 17], '전체: 이름 없음', { role: 'accent' })] },
    { title: '알림 → Y0 기준점 다시 놓음', shapes: [...faces(yB, O3, { zone: ['S2'], dy: 0.9 }), ...walls(yB.model, O3, { accent: ['WS'] }), { kind: 'dot', at: tr(O3)([15, 4]), role: 'ghost' }, { kind: 'arrow', points: [tr(O3)([14.6, 4.3]), tr(O3)([5.9, 14.3])], role: 'accent' }] },
  ].map((p) => ({ ...p, width: 31.2, height: 21.6 })),
};

// ---------- 그림 4: 중정 닫기와 구멍 옮기기, 다시 열기 ----------
const C = A.court, C47 = A.court47, O4 = [0.7, 0.7];
const pav = (o, role) => ({ kind: 'polygon', points: [[7, 2], [9, 2], [9, 4], [7, 4]].map(tr(o)), role });
const F4 = {
  id: 'F4', view: 'plan', units: 'm', wide: true, flow: true,
  caption: `그림 4. 덧붙이기가 안마당을 닫으면 무한 face 에 있던 다른 건물이 새 face 의 구멍으로 옮겨 간다(edits.mjs 의 court). (a) ㄷ자 건물(서실 S1·북실 S2·동실 S3)과 안마당에 따로 선 정자 S4. 정자의 바깥 둘레는 무한 face 의 구멍이다. (b) 문벽 WG(파란 선)로 안마당을 닫는다: 바깥 face 쪼개기로 중정 S5 가 새 ID 를 받고, 정자의 둘레 순환(파란 테)이 무한 face 에서 S5 의 구멍으로 옮겨진다. 국소 편집은 무한 face 의 다른 구멍 ${C.states[1].notes.find((n) => n.startsWith('읽은')).match(/검사한 다른 구멍 (\d+)/)[1]}개를 점 하나로 검사해 옮긴다. 중정의 기준점은 무게중심이 정자에 가까워(여유 부족) 가장 깊은 자리로 놓였다. (c) WG 를 지우면(떼어내기) S5 는 ID 가 끝나고 무한 face 가 남아 (a)와 같아진다. #47 의 변 지우기를 그대로 쓰면 이때 무한 face 를 지워 국소 DCEL 이 깨진다. 세 상태 모두 전체 재계산과 같다. 근거 C17, C18, C19.`,
  panels: [
    { title: '처음: ㄷ자 + 정자', st: C.states[0], extra: [] },
    { title: 'WG 로 닫음: 중정 S5', st: C.states[1], zone: ['S5'], accentW: ['WG'], extra: [pav(O4, 'accent')] },
    { title: 'WG 지움: S5 끝', st: C.states[2], ghostE: true, extra: [{ kind: 'polyline', points: [[4, 0], [12, 0]].map(tr(O4)), role: 'ghost' }] },
  ].map(({ title, st, zone = [], accentW = [], extra }) => ({ title, width: 17.4, height: 13.4, shapes: [...faces(st, O4, { zone, dy: 0.8 }), ...walls(st.model, O4, { accent: accentW }), ...extra] })),
};
void C47;

// ---------- 그림 5: ID 계보, 세 읽기 ----------
const cols = ['프레리 KS 덧붙이기', '대지 남쪽 방', '중정 닫기', '중정 다시 열기'];
const rowsR = [
  ['(가) 제안', ['S2 새 · 부모 없음', 'S2 새 · 영역 부모 Y0', 'S5 새 · 부모 없음', 'S5 끝 · 외부 그대로'], [0, 0, 0, 0]],
  ['(나) D-026 글자대로', ['S2 새 · 부모 없음', 'S2 새 + Y0 → 새 ID', 'S5 새 · 부모 없음', 'S5 끝 · 외부 그대로'], [0, 1, 0, 0]],
  ['(다) 이웃이 부모', ['S2 새 · 부모 S1', 'S2 새 · 부모 S1', 'S5 새 · 부모 S1·S3', 'S5 끝'], [2, 2, 2, 0]],
];
const CW = 7.4, X0 = 11.8, lin = [];
cols.forEach((c, i) => lin.push({ kind: 'text', at: [X0 + i * CW, 9.0], text: c, size: 's' }));
rowsR.forEach(([nm, cells, flag], r) => {
  const y = 7.0 - r * 2.6;
  lin.push({ kind: 'text', at: [0.2, y - 0.1], text: nm, size: 's', anchor: 'start' });
  cells.forEach((t, c) => {
    const x = X0 + c * CW;
    lin.push({ kind: 'polygon', points: [[x - 3.45, y - 0.8], [x + 3.45, y - 0.8], [x + 3.45, y + 0.8], [x - 3.45, y + 0.8]], role: flag[c] === 1 ? 'accent' : flag[c] === 2 ? 'zone' : 'mass' });
    lin.push({ kind: 'text', at: [x, y - 0.15], text: t, size: 's' });
  });
});
const F5 = {
  id: 'F5', view: 'diagram', wide: true,
  caption: '그림 5. 바깥 face 쪼개기와 떼어내기에 ID 규칙을 세 가지로 읽은 결과(그림 1·3·4 의 장면). 상자 하나가 그 연산 뒤의 ID 와 부모다. (가) 제안: 새 face 만 새 ID, 옛 face(외부 또는 구멍이 바뀐 실)는 ID 유지, 옛 face 가 실이면 영역 부모로 적는다. (나) D-026 을 글자 그대로("쪼개기는 둘 다 새 ID"): 외부에는 ID 가 없어 (가)와 같지만, 대지처럼 옛 face 가 실이면 그 실도 새 ID 를 받는다(굵은 파란 테). 방 하나 붙일 때마다 대지 ID 가 바뀐다. (다) 덧붙인 경로가 닿은 이웃 실을 부모로: 이웃은 면적을 내준 적이 없는데 부모가 되고, 중정처럼 이웃이 둘이면 부모가 둘이 된다(파란 채움). 결정 요청 (가)의 세 안이다. 근거 C5, C7, C8, C20.',
  width: 37.0, height: 9.8, shapes: lin,
};

// ---------- 표 ----------
const yes = (b) => (b ? '같음' : '다름');
const chainName = { prairie: '프레리', site: '대지(알림만)', siteFix: '대지(고침)', court: '중정', court47: '중정(#47 지우기)', grid: '격자 12실', e3: 'E3(되풀이)' };
const cmpRows = [];
for (const [k, c] of Object.entries(A).filter(([, c]) => c?.states)) for (const st of c.states.slice(1)) {
  const rd = (st.notes || []).find((n) => n.startsWith('읽은'));
  cmpRows.push([
    chainName[k], st.title,
    st.touched ? `${st.touched.he}${st.touched.fc ? ` + face 칸 ${st.touched.fc}` : ''} / ${st.touched.totalHe}` : '-',
    rd ? rd.replace('읽은 순환: ', '') : '-',
    st.error ? `국소 DCEL 깨짐: ${st.error}` : `${yes(st.cmp.faces)} · ${yes(st.cmp.areas)} · ${yes(st.cmp.adjacency)} · ${yes(st.cmp.ids)}`,
    (st.notes || []).filter((n) => !n.startsWith('읽은')).join(' / ') || '-',
  ]);
}
const tableCmp = {
  caption: '표 2. 국소 편집과 전체 재계산의 대조(edits.mjs → results.json, 시험 outer.test.mjs). 고친 half-edge 는 연결(next·prev·twin)을 고치거나 새로 만들거나 지운 수 + face 칸만 바꾼 수 / 편집 뒤 전체 수. 읽은 순환은 splitOuter 가 넓이 부호를 보려고 돈 두 순환의 길이와, 옛 face 의 다른 구멍을 점 하나로 검사한 수. 대조는 face(바깥 경계와 구멍) · 면적 · 인접(실 쌍, 경유 요소, 통행) · 실 ID 순',
  head: ['장면', '연산', '고친 half-edge / 전체', '읽은 순환', '국소 = 전체 (face · 면적 · 인접 · ID)', 'ID · 기준점 · 알림'],
  rows: cmpRows,
};

const art = JSON.parse(readFileSync(join(DIR, 'article.json'), 'utf8'));
const tables = { cmp: tableCmp };
for (const s of art.sections) s.body = s.body.map((b) => (b && b.gen ? { table: tables[b.gen] } : b));
const good = Object.entries(A).filter(([k, c]) => c?.states && k !== 'court47' && k !== 'site').flatMap(([, c]) => c.states.slice(1));
const nSame = good.filter((s) => s.cmp.all).length;
const fill = (x) => x.replaceAll('{{nOps}}', String(good.length)).replaceAll('{{nSame}}', String(nSame));
art.summary = art.summary.map(fill); art.abstract = fill(art.abstract);
art.sections.forEach((s) => { s.body = s.body.map((b) => (typeof b === 'string' ? fill(b) : b)); });
art.conclusion = art.conclusion.map(fill);
writeFileSync(join(DIR, 'data.json'), JSON.stringify({ ...art, figures: [F1, F2, F3, F4, F5] }, null, 1) + '\n');
console.log('상태(대지 알림만·#47 지우기 제외)', good.length, '같음', nSame);
