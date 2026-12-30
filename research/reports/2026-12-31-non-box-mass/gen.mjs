#!/usr/bin/env node
// #179 도판 생성: models.mjs 의 열 채를 남서쪽 위 등각(#165~#169 와 같은 AXON)으로 투영해 보이는 면만 폴리곤으로 만들고,
// article.mjs 에 figures, 검사표, 등급 수를 더해 data.json 을 쓴다. 먼저 ten.mjs 를 돌려 ten-results.json 을 만든다.
import { writeFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { visible, keyhole, AXON } from './mass.mjs';
import { TEN } from './models.mjs';
import { ARTICLE } from './article.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const R2 = (v) => +v.toFixed(2);
const poly = (points, role) => ({ kind: 'polygon', points: points.map(([x, y]) => [R2(x), R2(y)]), role });
const line = (pts, role) => ({ kind: 'polyline', points: pts.map((p) => AXON.to([p[0], p[1], 0])).map(([x, y]) => [R2(x), R2(y)]), role });
const tone = (list, t) => list.map((s) => ({ ...s, tone: t }));
function render(solids) {
  const out = [];
  for (const r of visible(solids, AXON)) {
    const t = r.f.tone, up = r.f.n[2] > 0.3;
    const role = t === 'zone' ? 'zone' : up ? 'space' : 'mass';
    out.push(poly(r.holes.length ? keyhole(r.pts, r.holes) : r.pts, role));
    if (role === 'space') out.push({ kind: 'polyline', points: [...r.pts, r.pts[0]].map(([x, y]) => [R2(x), R2(y)]), role: 'beyond' });
  }
  return out;
}
const ground = (d, axis) => [line([...d.site, d.site[0]], 'grid'), ...(axis ? d.axis.map((a) => line(a, 'axis')) : [])];
const bbox = (sh) => { const p = sh.flatMap((s) => s.points); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; };
const shift = (sh, dx, dy) => sh.map((s) => ({ ...s, points: s.points.map(([x, y]) => [R2(x + dx), R2(y + dy)]) }));
function panels(list) {
  const boxes = list.map((d) => bbox(d.sh)), W = Math.max(...boxes.map((b) => b[2] - b[0])), H = Math.max(...boxes.map((b) => b[3] - b[1])), m = 0.04 * Math.max(W, H);
  return list.map((d, i) => { const b = boxes[i]; return { title: d.title, width: R2(W + 2 * m), height: R2(H + 2 * m), shapes: shift(d.sh, m + (W - (b[2] - b[0])) / 2 - b[0], m - b[1]) }; });
}
// 갈래 그림: 땅과 축 → 몸통 폭(한 층) → 몸통 높이 → 큰 조작 하나
function family(id, i, caption) {
  const d = TEN[i], body = d.stages[1], fin = d.stages[2], z1 = d.levels[1];
  const steps = [
    ['축·흐름을 긋는다', [...ground(d, true)]],
    ['폭을 입힌다', [...ground(d, false), ...render(tone(body.map((s) => ({ ...s, z1: Math.min(s.z1, s.z0 + z1) })), 'zone'))]],
    ['높이를 준다', [...ground(d, false), ...render(tone(body, 'mass'))]],
    ['큰 조작 하나', [...ground(d, false), ...render(fin.map((s) => ({ ...s, tone: s.op ? 'zone' : 'mass' })))]],
  ];
  return { id, view: 'axon', units: 'm', wide: true, flow: true, panels: panels(steps.map(([title, sh]) => ({ title, sh }))), caption };
}
function finals(id, idx, caption) {
  return { id, view: 'axon', units: 'm', wide: true, panels: panels(idx.map((i, k) => ({ title: TEN[i].n, sh: [...ground(TEN[i], false), ...render(tone(TEN[i].stages[2], 'mass'))] }))), caption };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const res = JSON.parse(readFileSync(join(DIR, 'ten-results.json'), 'utf8'));
  const art = structuredClone(ARTICLE);
  const n = (g) => art.claims.filter((c) => c.grade === g).length;
  const fill = (s) => s.replace('{{counts}}', `주장 ${art.claims.length}개: 원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')}`);
  art.summary = art.summary.map(fill);
  const tbl = { caption: '열 채 검사(ten.mjs, 0.25m 격자). 면적은 어림값, 1층의 빈 자리는 연면적에서 뺐다. 이격·일조는 어긋난 격자 칸 수(0 이면 지킴). 차는 근생만(있음/필요).', head: ['안', '갈래', '쓰임', '대지(㎡)', '층', '높이(m)', '연면적(㎡)', '건폐율', '용적률', '이격·일조', '차'], rows: res.map((r, i) => [`${i + 1}. ${r.n}`, { A: '길쭉한 것', B: '흐름', C: '축과 가지', D: '흩어 놓은 여러 채', E: '고리' }[TEN[i].fam], TEN[i].use, String(r.site), String(r.fl), String(r.h), String(r.gfa), `${r.bcr}%`, `${r.far}%`, r.setbackBad + r.sunBad === 0 ? '지킴' : '어긋남', r.cars !== undefined ? `${r.cars}/${r.carsNeed}` : '지하(가정)']) };
  art.sections = art.sections.map((s) => ({ ...s, body: s.body.map((b) => (b === '{{TEN_TABLE}}' ? { table: tbl } : b)) }));
  art.figures = [
    family('F1', 4, '길쭉한 것: 청년주택(70×36m 땅). 동서 축을 긋고 폭 11m 의 판을 입힌 뒤, 1층을 비워 들어 올린다. 점쇄선이 먼저 그은 축, 파란 부분이 그 칸에서 더하거나 바꾼 것이다. 우리 모형(models.mjs L1)을 다시 그렸다.'),
    family('F2', 5, '흐름을 따른 것: 기숙사(72×40m 땅, 남쪽에 개울). 개울의 굽이를 옮긴 중심선에 폭 10m 를 입히고, 물에 가까운 서쪽 끝만 두 층으로 낮춘다. 베이커 하우스의 까닭(남쪽과 강을 보는 방을 늘림, C17)을 빌렸다. 우리 모형 L2.'),
    family('F3', 6, '축과 가지: 유치원(68×40m 땅). 동서 등뼈와 남북 가지 넷을 긋고, 등뼈 폭 7m·가지 폭 7.5m 를 입힌 뒤 가지 끝 6m 를 한 층으로 낮춘다. 가지 사이는 10m 다. 우리 모형 L3.'),
    family('F4', 8, '흩어 놓은 여러 채: 공방·전시 마을(60×45m 땅). 땅을 가로지르는 골목 둘을 먼저 긋고, 일곱 채를 한 층으로 흩은 뒤 쓰임대로 높이를 달리한다. 모리야마 주택의 까닭(채마다 작은 마당, 창이 마주 보지 않음, C4)을 빌렸다. 우리 모형 L5.'),
    family('F5', 9, '고리: 어린이 도서관(55×45m 땅). 마당을 두르는 타원 길을 긋고 폭 8m 의 고리를 두 층으로 세운 뒤, 남쪽 한 곳의 1층을 비워 마당 문을 낸다. 후지 유치원의 까닭(가운데가 없는 고리, 끝없이 도는 지붕, C6)을 빌렸다. 우리 모형 L6.'),
    finals('F6', [0, 1, 2, 3], '300㎡ 안팎 땅의 근생 넷(마무리 단계). 같은 축척. 먼저 그은 축이나 흐름은 ten.html 의 첫 단계에서 볼 수 있다. 땅의 꼴이 시작을 정했다: (a) 30×10m 의 얕은 땅, (b) 반지름 40m 로 굽은 길, (c)(d) 20×15m·15×20m 의 보통 땅.'),
    finals('F7', [4, 5, 6, 7, 8, 9], '1,000~3,000㎡ 땅의 여섯(마무리 단계). 같은 축척. 쓰임은 이 카드가 정했다(청년주택, 기숙사, 유치원, 노인요양시설, 공방·전시, 어린이 도서관).'),
  ];
  delete art.figureList;
  writeFileSync(join(DIR, 'data.json'), JSON.stringify(art, null, 1) + '\n');
  console.log(`data.json: 도판 ${art.figures.length}, 칸 ${art.figures.reduce((s, f) => s + f.panels.length, 0)}, 주장 ${art.claims.length} (원문확인 ${n('원문확인')} / 2차자료 ${n('2차자료')} / 추정 ${n('추정')})`);
}
