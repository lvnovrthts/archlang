// #178 나란히·겹쳐 보기 틀. 따라 그린 도면(traced/*.json)과 생성안을 같은 축척·같은 원점으로 놓고, 같은 재는 함수로 어긋남 표를 만든다.
// 다음 실행(도면을 열 수 있는 실행)은 traced/ 에 장마다 JSON 하나를 넣고 `node overlay.mjs traced/<장>.json` 을 돌리면 된다.
//
// traced 형식(m, 대지 남서 모서리 원점, 도로 남쪽으로 돌려 놓는다, y 위쪽 +):
// { id, sheet, isSchematic, scale, road: "S", outline: [[x,y],...],
//   ramps: [{ form, poly, path, entry:[x,y], exit:[x,y], exitDir: "N|E|S|W", grad:[%] }],
//   aisles: [[x0,y0,x1,y1], ...]   // 차로 사각형(구부러진 차로는 사각형 여럿으로)
//   cores: [[x0,y0,x1,y1], ...], columns: [[x,y], ...], stalls: 대수(도면 글자), stallRects: 선택 }
import { readFileSync } from 'node:fs';
import { V1, generate, toTraced, measure } from './plan.mjs';

const rect = (r) => [[r[0], r[1]], [r[2], r[1]], [r[2], r[3]], [r[0], r[3]]];
const closed = (P) => [...P, P[0]];
// 대지 윤곽을 0.3 m 벽 띠로(채움이 안쪽을 덮지 않게)
const walls = (O, role, t = 0.3) => {
  const xs = O.map((p) => p[0]), ys = O.map((p) => p[1]);
  const [x0, y0, x1, y1] = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  return [[x0, y0, x1, y0 + t], [x0, y1 - t, x1, y1], [x0, y0, x0 + t, y1], [x1 - t, y0, x1, y1]].map((r) => ({ kind: 'polygon', points: rect(r), role }));
};

// mode: 'plain'(한 장), 'ghost'(겹칠 때 원래 도면), 'accent'(겹칠 때 생성안)
export function planShapes(T, mode = 'plain', opt = {}) {
  const S = [];
  const lab = opt.labels !== false;
  if (mode === 'plain') {
    S.push(...walls(T.outline, 'cut'));
    for (const a of T.aisles) S.push({ kind: 'polygon', points: rect(a), role: 'space' });
    for (const f of T.stallRects || []) S.push({ kind: 'polygon', points: rect(f), role: 'beyond' });
    for (const r of T.ramps) {
      S.push({ kind: 'polygon', points: r.poly, role: 'zone', ...(lab ? { label: r.form, labelAt: opt.rampLabelAt || r.path[Math.floor(r.path.length / 2)] } : {}) });
      S.push({ kind: 'arrow', points: [r.path[0], ...r.path.slice(1)], role: 'accent' });
    }
    for (const c of T.cores) S.push({ kind: 'polygon', points: rect(c), role: 'mass', ...(lab ? { label: '코어' } : {}) });
    for (const c of T.columns) S.push({ kind: 'circle', at: c, r: 0.3, role: 'cut' });
  } else if (mode === 'ghost') {
    S.push({ kind: 'polyline', points: closed(T.outline), role: 'ghost' });
    for (const a of T.aisles) S.push({ kind: 'polygon', points: rect(a), role: 'ghost' });
    for (const r of T.ramps) S.push({ kind: 'polygon', points: r.poly, role: 'ghost' });
    for (const c of T.cores) S.push({ kind: 'polygon', points: rect(c), role: 'ghost' });
  } else {
    S.push(...walls(T.outline, 'cut'));
    for (const a of T.aisles) S.push({ kind: 'polyline', points: closed(rect(a)), role: 'beyond' });
    for (const r of T.ramps) S.push({ kind: 'polygon', points: r.poly, role: 'zone' });
    for (const c of T.cores) S.push({ kind: 'polygon', points: rect(c), role: 'mass' });
  }
  return S;
}

// 따라 그린 장 하나 → 같은 대지로 만든 생성안, 세 칸 그림, 어긋남 표
export function compare(T, P = V1, opt = {}) {
  const xs = T.outline.map((p) => p[0]), ys = T.outline.map((p) => p[1]);
  const site = [Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  const g = generate(P, site, { H: opt.H });
  const G = toTraced(g.pick, { sheet: `생성 ${P.name}` });
  const mT = measure(T), mG = measure(G);
  const keys = [
    ['rampPos', '램프 자리(m, 남서 모서리에서)'], ['rampForm', '램프 형식'], ['rampDir', '램프 방향'], ['loop', '순환 꼴'],
    ['dead', '막다른 길 수'], ['deadMax', '가장 긴 막다른 길(m)'], ['colSpan', '기둥 간격(m)'], ['coreDist', '램프 끝–코어(m)'], ['stalls', '대수'],
  ];
  const rows = keys.map(([k, name]) => {
    const a = mT[k], b = mG[k];
    const diff = typeof a === 'number' && typeof b === 'number' ? Math.round((b - a) * 10) / 10 : a === b ? '같음' : '다름';
    return [name, String(a ?? '—'), String(b ?? '—'), String(diff)];
  });
  const W = site[0], D = site[1];
  const panels = [
    { title: `${T.isSchematic ? '도식 예(실제 도면 아님)' : T.sheet}`, width: W, height: D, shapes: planShapes(T, 'plain') },
    { title: `생성 ${P.name}`, width: W, height: D, shapes: planShapes(G, 'plain') },
    { title: '겹침: 옅은 선 (a), 진한 선 (b)', width: W, height: D, shapes: [...planShapes(T, 'ghost'), ...planShapes(G, 'accent')] },
  ];
  return { site, gen: g.pick, G, mT, mG, rows, panels };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const T = JSON.parse(readFileSync(process.argv[2], 'utf8'));
  const c = compare(T);
  console.log(`${T.sheet} | 대지 ${c.site.join(' × ')} m`);
  for (const r of c.rows) console.log(r.join(' | '));
}
