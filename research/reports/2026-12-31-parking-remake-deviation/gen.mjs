// #178 보고서 생성: calc.mjs 의 값으로 도판과 data.json, results.json 을 쓴다. HTML 은 scripts/report/build.mjs 가 만든다.
import { writeFileSync } from 'node:fs';
import { run, split } from './calc.mjs';
import { V0, V1, V2, generate, toTraced, r2 } from './plan.mjs';
import { planShapes } from './overlay.mjs';

const DIR = new URL('.', import.meta.url).pathname;
const { res, cmp } = run();
const fx = (v) => (v > 0 ? `+${v}` : `${v}`);
const BR = 'https://github.com/lvnovrthts/archlang/tree/claude/research-178-remake-deviation/research/reports/2026-12-31-parking-remake-deviation';

// ---------- 도판 ----------
const figures = [];

// F1 사전 등록
{
  const S = [];
  const box = (x0, title, lines, role) => {
    S.push({ kind: 'polygon', points: [[x0, 3], [x0 + 11, 3], [x0 + 11, 15], [x0, 15]], role });
    S.push({ kind: 'text', at: [x0 + 5.5, 14], text: title, size: 'l' });
    lines.forEach((t, i) => S.push({ kind: 'text', at: [x0 + 5.5, 12.4 - i * 1.25], text: t, size: 's' }));
  };
  const short = (arr) => arr.map((s) => s.sheet);
  box(0, `규칙용 ${split.sets.rules.length}장`, short(split.sets.rules), 'mass');
  box(12.5, `조정용 ${split.sets.tune.length}장`, short(split.sets.tune), 'space');
  box(25, `시험용 ${split.sets.test.length}장`, short(split.sets.test), 'zone');
  S.push({ kind: 'arrow', points: [[5.5, 3], [5.5, 1]], text: 'v0 의 값', textAt: [5.5, 0.3], role: 'accent' });
  S.push({ kind: 'arrow', points: [[18, 3], [18, 1]], text: 'v0 재고 v1·v2 로 고침', textAt: [18, 0.3], role: 'accent' });
  S.push({ kind: 'arrow', points: [[30.5, 3], [30.5, 1]], text: '고친 뒤에만 잼', textAt: [30.5, 0.3], role: 'accent' });
  figures.push({
    id: 'F1', view: 'diagram', width: 36, height: 15.5, units: 'm', shapes: S,
    caption: `사전 등록한 나눔(split.json, 생성기를 돌리기 전에 따로 커밋). 규칙용 장(회색)에서만 v0 의 값과 규칙을 고르고, 조정용 장(흰 칸)으로 v0 을 재어 고치며, 시험용 장(파란 칸)은 다 고친 뒤에만 잰다. 장 번호는 #176 표 1 을 따른다. 어느 장도 그림을 보지 않았고 글자 값만 쓴다 [C3, C19].`,
  });
}

// F2 몽크스타운 대지(1,413 ㎡, 1:1.5 가정): v0 → v2
const mk = split.sets.test.find((s) => s.sheet === 'IE-320285').known;
const mkSite = res.monk.find((m) => m.ar === 1.5).site;
const mkPlan = {};
for (const P of [V0, V2]) mkPlan[P.name] = generate(P, mkSite, { H: mk.drop }).pick;
figures.push({
  id: 'F2', view: 'plan', units: 'm', flow: true, wide: true,
  caption: `몽크스타운 D1 의 글자 값(주차 1,413 ㎡, 내려가는 높이 2.75 m)만 넣어 만든 지하 평면. 대지 꼴은 글자에 없어 1:1.5 직사각형(${mkSite.join(' × ')} m, 도로 남쪽)으로 가정했다. 파란 면이 램프, 화살표가 차 길, 회색이 코어, 점이 기둥이다. (a) v0(물매 15%): 직선 램프가 서쪽 벽을 따라 ${mkPlan.v0.R.L} m, 칸 ${mkPlan.v0.stalls.length}대. (b) v2(물매 10%, 큰 반경 굽은 꼴 후보 더함): 직선 램프가 길어져 대지 깊이(${mkSite[1]} m)에 들어가지 않으므로 ㄷ자 램프(종단 ${mkPlan.v2.R.L} m)가 뽑히고, 코어가 ㄷ자 섬 안에 선다. 칸 ${mkPlan.v2.stalls.length}대. 원래 도면은 81대다 [C13, C22]. 원래 도면의 그림은 보지 못했다.`,
  panels: [
    { title: `v0 · ${mkPlan.v0.R.label} · ${mkPlan.v0.stalls.length}대`, width: mkSite[0], height: mkSite[1], shapes: planShapes(toTraced(mkPlan.v0), 'plain', { labels: false }) },
    { title: `v2 · ${mkPlan.v2.R.label} · ${mkPlan.v2.stalls.length}대`, width: mkSite[0], height: mkSite[1], shapes: planShapes(toTraced(mkPlan.v2), 'plain', { labels: false }) },
  ],
});

// F3 물매: 원래 글자 값과 v0·v1
{
  const rows = [...res.tune.v0.filter((r) => r.grad).map((r) => ({ r, set: '조정' })), ...res.test.v0.filter((r) => r.grad).map((r) => ({ r, set: '시험' }))];
  const Y = (g) => 1.5 + g * 0.6;
  const S = [];
  const W = 4 + rows.length * 5.5;
  S.push({ kind: 'polyline', points: [[1.5, Y(0)], [W, Y(0)]], role: 'beyond' });
  for (const g of [5, 10, 15]) { S.push({ kind: 'polyline', points: [[1.5, Y(g)], [W, Y(g)]], role: 'grid' }); S.push({ kind: 'text', at: [0.8, Y(g)], text: `${g}%`, size: 's' }); }
  S.push({ kind: 'polyline', points: [[1.5, Y(17)], [W, Y(17)]], role: 'axis', label: '국내 직선 한도 17%', labelAt: [W - 5, Y(17) + 0.6] });
  rows.forEach(({ r, set }, i) => {
    const x = 4.5 + i * 5.5;
    const st = r.grad.stated;
    if (st.length > 1) S.push({ kind: 'polyline', points: [[x, Y(Math.min(...st))], [x, Y(Math.max(...st))]], role: 'cut' });
    for (const g of st) S.push({ kind: 'circle', at: [x, Y(g)], r: 0.3, role: 'cut' });
    S.push({ kind: 'circle', at: [x - 1.2, Y(V0.g)], r: 0.35, role: 'ghost' });
    S.push({ kind: 'circle', at: [x + 1.2, Y(V1.g)], r: 0.35, role: 'zone' });
    S.push({ kind: 'text', at: [x, 0.6], text: `${r.sheet.replace('IE-', '')}`, size: 's' });
    S.push({ kind: 'text', at: [x, Y(V0.g) + 1], text: set, size: 's' });
  });
  S.push({ kind: 'text', at: [W - 6, Y(2.2)], text: '왼 v0 · 가운데 원래 · 오른 v1', size: 's' });
  figures.push({
    id: 'F3', view: 'diagram', width: W + 0.5, height: Y(17) + 1.5, units: 'm', shapes: S,
    caption: `주 구간 물매의 어긋남(세로 1칸 5%). 검은 점이 원래 도면 글자의 물매(여럿이면 선으로 이음), 옅은 점이 v0(15%), 파란 점이 v1·v2(10%)다. 왼쪽 셋이 조정용, 오른쪽 둘이 시험용이다. v0 은 조정용에서 +${res.tune.v0[0].grad.diff}·+${res.tune.v0[1].grad.diff}·+${res.tune.v0[2].grad.diff}%p 가팔랐고, 고친 v1 은 시험용 둘에서 ${res.test.v1[0].grad.diff}%p 로 원래 글자 범위 안에 든다 [C20, C21]. 산트리 값은 글자 연결이 불확실하다 [C11].`,
  });
}

// F4 종단: 밀타운(높이 3.4)
{
  const mill = split.sets.tune.find((s) => s.sheet === 'IE-304782').known;
  const prof = (P) => {
    const main = (mill.drop - (2 * P.Lt * P.gT) / 100) / (P.g / 100);
    const pts = [[0, 0], [P.Lt, -(P.Lt * P.gT) / 100], [P.Lt + main, -(P.Lt * P.gT) / 100 - (main * P.g) / 100], [2 * P.Lt + main, -mill.drop]];
    return pts.map((p) => [r2(p[0] + 2), r2(p[1] + 5)]);
  };
  const Wd = 74, sec = (pts, title, extra = []) => ({
    title, width: Wd, height: 6.5,
    shapes: [
      { kind: 'polyline', points: [[0, 5], [2, 5]], role: 'cut' },
      { kind: 'polyline', points: [[pts[pts.length - 1][0], 5 - mill.drop], [Wd, 5 - mill.drop]], role: 'cut' },
      { kind: 'polyline', points: [[2, 5], [Wd, 5]], role: 'ghost' },
      { kind: 'polyline', points: pts, role: 'accent' },
      { kind: 'dim', points: [[2, 5 - mill.drop], [pts[pts.length - 1][0], 5 - mill.drop]], offset: -0.8, text: '' },
      ...extra,
    ],
  });
  const flat = [[2, 5], [2 + mill.drop / 0.05, 5 - mill.drop]];
  figures.push({
    id: 'F4', view: 'section', units: 'm', wide: true,
    caption: `밀타운(조정용)의 글자 값으로 그린 램프 종단(같은 축척). 지상 +18.00 과 지하 +14.60 사이 3.4 m 를 내려간다 [C9]. (a) v0: 15% 와 7.5% 완화로 ${res.tune.v0[0].len.gen} m. (b) v1: 10% 와 5% 완화로 ${res.tune.v1[0].len.gen} m. (c) 글자에 적힌 1:20 이 램프 전체에 걸린다고 보면 ${res.tune.v0[0].len.ifFlatAll} m 다. 그 1:20 이 램프 전체인지 일부인지는 그림을 봐야 안다(추정) [C26].`,
    panels: [
      sec(prof(V0), 'v0 15%'),
      sec(prof(V1), 'v1 10%'),
      sec(flat, '1:20 전체라면(추정)'),
    ],
  });
}

// F5 형식 섞임
{
  const bars = [
    ['회의가 본 3장', { 직선: 0, '굽은 90°': 3, ㄷ자: 0, 못놓음: 0 }],
    ['광주 49곳(논문)', { 직선: 33, '굽은 90°': 16, ㄷ자: 0, 못놓음: 0 }],
    ['#170 식(직선만)', res.mix.only170.c],
    ['v0', res.mix.v0.c], ['v1', res.mix.v1.c], ['v2', res.mix.v2.c],
  ];
  const S = [];
  const L = 26, x0 = 9;
  const roles = { 직선: 'mass', '굽은 90°': 'zone', ㄷ자: 'accent', 못놓음: 'ghost' };
  bars.forEach(([name, c], i) => {
    const y = 13 - i * 2.2;
    const tot = Object.values(c).reduce((a, b) => a + b, 0);
    let x = x0;
    S.push({ kind: 'text', at: [x0 - 0.5, y + 0.7], text: name, anchor: 'end', size: 's' });
    for (const k of ['직선', '굽은 90°', 'ㄷ자', '못놓음']) {
      if (!c[k]) continue;
      const w = (L * c[k]) / tot;
      S.push({ kind: 'polygon', points: [[x, y], [x + w, y], [x + w, y + 1.4], [x, y + 1.4]], role: roles[k] });
      if (w > 1.6) S.push({ kind: 'text', at: [x + w / 2, y + 0.7], text: `${c[k]}`, size: 's' });
      x += w;
    }
  });
  [['직선', 'mass'], ['굽은 90°', 'zone'], ['ㄷ자', 'accent'], ['못 놓음', 'ghost']].forEach(([k, role], i) => {
    const x = x0 + i * 6.8;
    S.push({ kind: 'polygon', points: [[x, 0.3], [x + 1, 0.3], [x + 1, 1.1], [x, 1.1]], role });
    S.push({ kind: 'text', at: [x + 1.4, 0.7], text: k, anchor: 'start', size: 's' });
  });
  figures.push({
    id: 'F5', view: 'diagram', width: 36, height: 15, units: 'm', shapes: S,
    caption: `램프 형식의 섞임. 위 둘은 원래 자료(회의가 그림으로 본 3장 [C6, C7], 광주 논문의 주행 시험 49곳 [C17]), 아래 넷은 가상 대지 ${res.mix.sites}곳(폭 24~72 × 깊이 24~56 m, 도로 남쪽)에 생성기를 돌린 결과다. 직선만 두던 #170 식은 ${res.mix.only170.c.직선}곳이 직선이고 ${res.mix.only170.c.못놓음}곳은 램프를 못 놓는다. v0 은 직선 ${res.mix.v0.c.직선}·굽은 ${res.mix.v0.c['굽은 90°']}, v1·v2 는 직선 ${res.mix.v1.c.직선}·ㄷ자 ${res.mix.v1.c.ㄷ자}·굽은 ${res.mix.v1.c['굽은 90°']} 이다 [C25].`,
  });
}

// F6 나란히·겹쳐 보기(도식 예)
figures.push({
  id: 'F6', view: 'plan', units: 'm', wide: true, panels: cmp.panels,
  caption: `나란히·겹쳐 보는 틀이 도는 모습. (a)는 틀을 시험하려고 지어낸 도식 평면이고 실제 도면이 아니다(traced/schematic-demo.json). (b)는 같은 대지 윤곽(${cmp.site.join(' × ')} m)만 받아 v2 가 만든 평면, (c)는 둘을 같은 원점·같은 축척으로 겹친 것이다(옅은 선이 (a), 진한 선이 (b)). 어긋남 표 6 의 값은 overlay.mjs 가 두 평면에 같은 재는 함수를 돌려 낸다 [C29].`,
});

// ---------- 표 ----------
const NA = (why) => `도면 미확인(${why})`;
const testCol = (sheet) => {
  const r0 = res.test.v0.find((r) => r.sheet === sheet), r1 = res.test.v1.find((r) => r.sheet === sheet);
  return { r0, r1 };
};
const tests = split.sets.test.map((s) => s.sheet);
const cell = {
  grad: (sh) => { const { r0, r1 } = testCol(sh); return r0.grad ? `원래 ${r0.grad.stated.join('·')}% → v0 ${fx(r0.grad.diff)} / v1 ${fx(r1.grad.diff)}%p` : NA('글자에 없음'); },
  ramps: (sh) => { const { r1 } = testCol(sh); return r1.ramps.text ? `글자 ${r1.ramps.text} / 생성 ${r1.ramps.gen}` : `생성 ${r1.ramps.gen} / ${NA('글자에 없음')}`; },
  clear: (sh) => { const { r1 } = testCol(sh); return r1.clear ? `원래 ${r1.clear.stated} / 생성 ${r1.clear.gen} (${fx(r1.clear.diff)})` : NA('글자에 없음'); },
  stalls: (sh) => sh === 'IE-320285' ? `원래 81 / v0 ${Math.min(...res.monk.map((m) => m.v0.stalls))}~${Math.max(...res.monk.map((m) => m.v0.stalls))} / v2 ${Math.min(...res.monk.map((m) => m.v2.stalls))}~${Math.max(...res.monk.map((m) => m.v2.stalls))} (대지 꼴 가정)` : `원래 ${split.sets.test.find((s) => s.sheet === sh).known.stalls} / ${NA('대지 윤곽 없음')}`,
};
const devTable = {
  caption: '표 3. 시험용 네 장의 어긋남(v1 을 고친 뒤에 잼). 하나의 점수로 묶지 않는다. "도면 미확인"의 까닭: 그림 = 그림을 못 봄(#176-가), 윤곽 = 대지 윤곽·도로·코어 자리가 글자에 없어 평면을 만들 수 없음. 물매는 생성 값 − 원래 글자의 가장 가파른 값.',
  head: ['항목', ...split.sets.test.map((s) => `${s.sheet.replace('IE-', '')} ${s.name.split('(')[0].split(' ')[0]}`)],
  rows: [
    ['램프 자리(m)', ...tests.map(() => NA('그림'))],
    ['램프 형식', ...tests.map(() => NA('그림'))],
    ['램프 방향', ...tests.map((sh) => (sh === 'IE-312132' ? '글자: N11 에서 듦 / ' + NA('그림·윤곽') : NA('그림')))],
    ['순환 꼴', ...tests.map(() => NA('그림'))],
    ['막다른 길 수', ...tests.map(() => NA('그림'))],
    ['기둥 간격', ...tests.map(() => NA('그림'))],
    ['코어와의 거리', ...tests.map(() => NA('그림'))],
    ['대수', ...tests.map(cell.stalls)],
    ['주 구간 물매', ...tests.map(cell.grad)],
    ['램프 수', ...tests.map(cell.ramps)],
    ['램프 맑은 높이(m)', ...tests.map(cell.clear)],
  ],
};
const tuneTable = {
  caption: '표 2. 조정용 네 장으로 잰 v0 과, 고친 v1 의 값. 이 장들을 보고 고쳤으므로 v1 의 값은 시험이 아니라 맞춘 값이다.',
  head: ['장', '원래 글자', 'v0', 'v1', '고친 까닭의 종류'],
  rows: [
    ...res.tune.v0.map((r, i) => {
      const r1 = res.tune.v1[i];
      if (r.grad) return [`${r.sheet} ${r.name.split('(')[0]}`, `물매 ${r.grad.stated.join('·')}%${r.grad.uncertain ? '(불확실)' : ''}`, `15% (${fx(r.grad.diff)})`, `10% (${fx(r1.grad.diff)})`, '규칙이 틀림: 미시소가 값을 아일랜드에 옮김'];
      return [`${r.sheet} ${r.name.split('(')[0]}`, `램프 글자 ${r.ramps.text}번, ${split.sets.tune[i].known.stalls}대`, `램프 ${r.ramps.gen}`, `램프 ${r1.ramps.gen}`, '맞음(고치지 않음)'];
    }),
    ['IE-314458 산트리', '램프 위 맑은 높이 2.6 m', '2.3 (−0.3)', '2.3 (−0.3)', '원래 도면 사정: 2.3 은 최소값, 도면은 더 높게 둠'],
    ['IE-304782 밀타운', '높이 3.4 m, 1:20', `램프 ${res.tune.v0[0].len.gen} m`, `램프 ${res.tune.v1[0].len.gen} m`, `1:20 전체라면 ${res.tune.v0[0].len.ifFlatAll} m(추정): 그림을 봐야 앎`],
  ],
};
const monkTable = {
  caption: '표 4. 몽크스타운 D1 의 주차 면적 1,413 ㎡ 에 대지 꼴 셋을 가정해 만든 결과. 원래 도면은 81대(17.4 ㎡/대)다.',
  head: ['대지 꼴(가정)', '판', '고른 형식', '칸', '램프 길이(m)', '막다른 길(규칙 A 전 → 후)', '램프 끝–코어(m)'],
  rows: res.monk.flatMap((m) => ['v0', 'v1', 'v2'].map((v) => [`1:${m.ar} (${m.site.join(' × ')})`, v, m[v].form, String(m[v].stalls), String(m[v].L), `${m[v].deadNoA} → ${m[v].dead}`, String(m[v].coreDist)])),
};
const mixTable = {
  caption: `표 5. 원래 자료의 형식과 생성한 형식. 아래 넷은 가상 대지 ${res.mix.sites}곳에서 생성기가 고른 형식의 수다.`,
  head: ['자료', '직선', '굽은 90°', 'ㄷ자', '못 놓음', '근거'],
  rows: [
    ['회의가 그림으로 본 3장(규칙용)', '0', '3', '0', '—', 'C6, C7'],
    ['광주 49곳(주행 시험 목록)', '33', '16', '—', '—', 'C17'],
    ...[['#170 식(직선만)', 'only170'], ['v0', 'v0'], ['v1', 'v1'], ['v2', 'v2']].map(([n, k]) => [n, ...['직선', '굽은 90°', 'ㄷ자', '못놓음'].map((f) => String(res.mix[k].c[f])), 'C25']),
  ],
};
const demoTable = {
  caption: '표 6. 도식 예(F6)에서 틀이 낸 어긋남 표. (a)는 지어낸 평면이므로 이 값은 틀이 도는지 보이는 것일 뿐 결과가 아니다.',
  head: ['항목', '(a) 도식 예', '(b) 생성 v2', '차이'],
  rows: res.demo.rows,
};

// ---------- 주장표 ----------
const S176 = 'S1', S177 = 'S2';
const claims = [
  { id: 'C1', claim: '카드는 #176·#177 의 도면 여섯 장 이상으로 되만들기를 하되, 규칙을 뽑은 장과 시험할 장을 나누고 시험할 장은 만들기 전에 정해 적으라고 한다.', source: 'S3', locator: '#178 본문 "가져올 것" 첫 줄', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C2', claim: '책임자는 12-30 회의에서 램프를 그리는 방식이 서툴고 도면 참고가 덜하며, 직선으로 편 램프만 넣는 것이 이상하다고 말했다.', source: 'S4', locator: '2절 "주차: 실제 도면부터"', quote: '램프는 왜 또 갑자기 직선으로 쫙쫙 핀 것만 넣는 건데', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C3', claim: '#176 은 공개 도면 25장의 글자 층만 읽었고 그림은 0장 보았으며, 25장 어디에도 램프 폭·반경 숫자가 없다.', source: S176, locator: '#176 1절, C24, C39', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C4', claim: '예약 실행의 셸은 도면이 있는 누리집(pleanala.ie, mississauga.ca 등)에 프록시 403 을 받고, 도면 PDF 를 URL 로 여는 것은 승인을 기다리다 실패한다. 이번 실행을 띄운 진행 세션이 다시 확인했다.', source: S177, locator: '#177 C5, #176-가; 이번 실행 지시', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C5', claim: '규칙용의 미시소가 네 장은 모두 주 구간 15% 에 7.5% 완화를 적고, Bloor 와 Hurontario 의 글자 길이로 셈한 한 층 높이는 3.42 m 와 3.56 m 다.', source: S176, locator: '#176 C16~C19, C33, results.json textCalc', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C6', claim: '규칙용의 더블린 비치로드 램프는 대지 모서리를 따라 굽어 내려가고 중심선 반경 약 10.6 m, 물매 16.6% 다(12-30 회의가 그림으로 봄).', source: S176, locator: '#176 C25, 표 2', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C7', claim: '규칙용의 3115 Hurontario 와 베일리 깁슨 2 램프는 90° 로 굽어 내려가고, 앞의 것은 엘리베이터 코어 곁에 붙어 있다(12-30 회의 기록).', source: S177, locator: '#177 C2, #176 C26', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C8', claim: '규칙용 장 가운데 클레어몬트(439대)는 드는 램프와 나는 램프를 따로 적고, Erin Mills(736대)와 Bloor(1,035대)도 램프 글자가 둘이다. Hurontario(34대)와 900 Lakeshore(60대)는 하나다.', source: S176, locator: '#176 표 1 의 6~10행, C23', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C9', claim: '조정용 밀타운 장은 64대, 램프 1:20, 지상 +18.00 과 지하 +14.60 을 적는다(높이 차 3.4 m).', source: 'S6', locator: '#176 C14, 표 1 의 4행', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C10', claim: '조정용 소즈 PL-21-301 은 300대(지하 206, 반지하 94)와 "RAMP 1:10" 을 적는다.', source: 'S7', locator: '#176 C13, 표 1 의 3행', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C11', claim: '조정용 산트리 장은 213대, 램프 위 맑은 높이 2.6 m 를 적고, "1:12" 가 램프에 걸린 값인지는 글자 연결이 불확실하다.', source: 'S8', locator: '#176 C15, 표 1 의 5행', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C12', claim: '조정용 케넴 1109 는 132대와 "VEHICULAR RAMP TO GROUND LEVEL" 한 번을 적는다.', source: 'S9', locator: '#176 표 1 의 19행', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C13', claim: '시험용 몽크스타운 D1 은 81대, 물매 1:12·1:9·1:20, 바닥 +16.55 와 +19.30(높이 차 2.75 m)을 적고, 같은 신청의 다른 장에 램프 1:14.5 와 주차장 1,413 ㎡ 가 적혀 있다.', source: 'S10', locator: '#176 C12·textCalc, #177 C28', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C14', claim: '시험용 라헤니 장은 465대와 "Ramp" "Gradient 1:9" 를 적는다.', source: 'S11', locator: '#176 C11, 표 1 의 1행', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C15', claim: '시험용 노크나캐라 장은 181대, "VEHICULAR ENTRY/EXIT RAMP", 맑은 높이를 2.25 m 로 줄인다는 글자를 적는다.', source: 'S12', locator: '#176 C22, 표 1 의 17·18행', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C16', claim: '시험용 코넬스코트 장은 236대와 "PROPOSED ACCESS FROM N11" 을 적는다.', source: 'S13', locator: '#176 표 1 의 23행, #177 C30', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C17', claim: '광주 49곳 논문의 주행 시험 목록은 곡선 16곳, 직선 33곳이다. 램프 전수 조사가 아니라 시험 곳의 목록이다.', source: S176, locator: '#176 C27', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C18', claim: '#177-가 의 추천안 A 는 막다른 통로를 두 방향일 때만, 칸 여섯 + 1 m(16 m) 이하로 두고 넘으면 고리로 닫는 것이다. 결정이 아니라 추천이다.', source: S177, locator: '#177 decisions.md #177-가, C7·C8', quote: '', grade: '2차자료', verifier: '' },
  { id: 'C19', claim: '계산: 나눔(규칙용 7, 조정용 4, 시험용 4)은 split.json 으로 생성기 코드보다 먼저 커밋했다(커밋 81626c6).', source: 'S5', locator: 'split.json, git log', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C20', claim: `계산: v0(15%)은 조정용 밀타운·소즈·산트리에서 원래 글자보다 ${fx(res.tune.v0[0].grad.diff)}·${fx(res.tune.v0[1].grad.diff)}·${fx(res.tune.v0[2].grad.diff)}%p 가파르고, 고친 v1(10%)은 ${fx(res.tune.v1[0].grad.diff)}·${fx(res.tune.v1[1].grad.diff)}·${fx(res.tune.v1[2].grad.diff)}%p 다.`, source: 'S5', locator: 'calc.mjs sheetRow, results.json tune', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C21', claim: `계산: 시험용 몽크스타운·라헤니의 물매 어긋남은 v0 ${fx(res.test.v0[0].grad.diff)}·${fx(res.test.v0[1].grad.diff)}%p 에서 v1 ${fx(res.test.v1[0].grad.diff)}·${fx(res.test.v1[1].grad.diff)}%p 로 줄었다(원래 글자의 가장 가파른 값 11.11% 와의 차).`, source: 'S5', locator: 'results.json test', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C22', claim: `계산: 몽크스타운의 1,413 ㎡ 에 대지 꼴 셋(1:1, 1:1.5, 1:2)을 가정하면 생성 칸은 v0 ${res.monk.map((m) => m.v0.stalls).join('·')}대, v2 ${res.monk.map((m) => m.v2.stalls).join('·')}대로 원래 81대에 크게 못 미친다.`, source: 'S5', locator: 'results.json monk, 표 4', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C23', claim: '계산: 램프 수 규칙(400대 이상이면 둘)은 라헤니에서 2를 내지만 글자에는 "Ramp" 가 한 번이다. 노크나캐라·케넴은 1 과 1 로 같다.', source: 'S5', locator: 'results.json test·tune ramps', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C24', claim: '계산: 생성기의 맑은 높이 2.3 m 는 노크나캐라의 2.25 m 보다 0.05 m 높고 산트리의 2.6 m 보다 0.3 m 낮다.', source: 'S5', locator: 'results.json clear', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C25', claim: `계산: 가상 대지 ${res.mix.sites}곳에서 고른 형식은 #170 식 직선 ${res.mix.only170.c.직선}(못 놓음 ${res.mix.only170.c.못놓음}), v0 직선 ${res.mix.v0.c.직선}·굽은 ${res.mix.v0.c['굽은 90°']}·ㄷ자 ${res.mix.v0.c.ㄷ자}, v1 직선 ${res.mix.v1.c.직선}·굽은 ${res.mix.v1.c['굽은 90°']}·ㄷ자 ${res.mix.v1.c.ㄷ자}, v2 직선 ${res.mix.v2.c.직선}·굽은 ${res.mix.v2.c['굽은 90°']}·ㄷ자 ${res.mix.v2.c.ㄷ자} 이다.`, source: 'S5', locator: 'results.json mix', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C26', claim: `계산: 밀타운의 높이 3.4 m 를 내려가는 램프는 v0 ${res.tune.v0[0].len.gen} m, v1 ${res.tune.v1[0].len.gen} m 이고, 1:20 을 램프 전체에 걸면 ${res.tune.v0[0].len.ifFlatAll} m 다.`, source: 'S5', locator: 'results.json tune len, F4', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C27', claim: '몽크스타운의 17.4 ㎡/대 는 우리 칸·차로(2.5 × 5.0, 차로 6.0)의 겹줄 순면적 20 ㎡/대 보다 작다. 그래서 1,413 ㎡ 는 지하 전체가 아니거나(램프·코어 밖) 칸 치수가 더 작을 것이다.', source: 'S14', locator: '우리 셈과 추론', quote: '', grade: '추정', verifier: '' },
  { id: 'C28', claim: 'v1 에서 굽은 램프가 사라진 까닭은 10% 에서 굽기 앞 직선이 길어져 램프 상자가 커지고, 생성기가 그 상자 전체(섬과 바깥 모서리 포함)를 칸에서 빼기 때문이다.', source: 'S14', locator: '우리 셈과 추론(plan.mjs build 의 blocks)', quote: '', grade: '추정', verifier: '' },
  { id: 'C29', claim: '계산: 도식 예에 틀을 돌리면 램프 자리 차이, 형식·방향의 같고 다름, 막다른 길 수와 길이, 기둥 간격, 램프 끝–코어 거리, 대수가 한 표로 나온다. 도식 예는 지어낸 평면이다.', source: 'S5', locator: 'overlay.mjs, traced/schematic-demo.json, 표 6', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C30', claim: '생성기의 칸 줄 짜임(연결 통로 벽 쪽 세로 칸 줄)을 다듬는 동안 1,413 ㎡ 정사각 대지로 한 번 돌려 보았다. 그래서 몽크스타운의 대수 칸은 완전히 가려진 시험이 아니다.', source: 'S5', locator: '이번 실행의 작업 기록', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
  { id: 'C31', claim: '#167 의 "굽은 램프는 큰 시설에만" 규칙이 #170 에서 직선만 남겼다고 12-30 회의가 짚었다.', source: 'S4', locator: '2절 "진행이 찾은 까닭"', quote: '', grade: '원문확인', verifier: 'research 세션(이번 실행)' },
];

const sources = [
  { id: 'S1', title: '저장소: #176 램프의 자리와 형식(R-2026-12-31-ramp-position-forms), 브랜치 claude/research-176-ramp-forms 의 data.json·results.json·decisions.md', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-176-ramp-forms/research/reports/2026-12-31-ramp-position-forms', kind: '해설' },
  { id: 'S2', title: '저장소: #177 순환 동선·코어·기둥과 램프(R-2026-12-31-parking-circulation-core), 브랜치 claude/research-177-parking-circulation-core', url: 'https://github.com/lvnovrthts/archlang/tree/claude/research-177-parking-circulation-core/research/reports/2026-12-31-parking-circulation-core', kind: '해설' },
  { id: 'S3', title: '저장소: #178 카드 본문(주차 ③ 분석한 대로 지하 평면 만들어 보기)', url: 'https://github.com/lvnovrthts/archlang/issues/178', kind: '원전' },
  { id: 'S4', title: '저장소: 12-30 저녁 회의록 2절(meetings/2026-12-30-evening.md)', url: 'https://github.com/lvnovrthts/archlang/blob/main/meetings/2026-12-30-evening.md', kind: '원전' },
  { id: 'S5', title: '이 보고서의 계산: split.json, plan.mjs, calc.mjs, overlay.mjs, results.json', url: BR, kind: '도면' },
  { id: 'S6', title: '도면 IE-304782 마운트 세인트앤스(밀타운) 10002 (#176 이 글자만 읽음, 이번 실행은 열지 못함)', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/304782/Planning%20Drawings/Architecture/1806-OMP-BLX-ZZ-DR-A-XX-10002%20-%20Undercroft%20Car%20Parking%20Apartment%20Block%20A%20&%20Block%20B%20-%20Plans%20&%20Section%20A-A.pdf', kind: '도면' },
  { id: 'S7', title: '도면 IE-313331a 포스터스타운 노스(소즈) PL-21-301 (#176 이 글자만 읽음)', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/313331/2.%20Application%20Drawings/Architecture/PL-21-301J%20-%20Undercroft-Basement%20Car%20Parking.pdf', kind: '도면' },
  { id: 'S8', title: '도면 IE-314458 옴니 플라자(산트리) PB000 (#176 이 글자만 읽음)', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/314458/Architecture/OMN-JFA-ZZ-B0-DR-A-PB000%20Proposed%20Basement%20Plan.pdf', kind: '도면' },
  { id: 'S9', title: '도면 IE-310413a 케넴(호스) 1109 (#176 이 글자만 읽음)', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/310413/SHD%20Application%20-%20Kenelm/05%20-MCA%20Architects%20-%20Architecture/Architecture%20Drawings/1109%20-%20Proposed%20Basement%20Floor%20Plan.pdf', kind: '도면' },
  { id: 'S10', title: '도면 IE-320285 세인트테레사(몽크스타운) D1 1007 (#176 이 글자만 읽음)', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/320285/FINAL/Planning%20Application/OMP/Architectural%20Drawings/1706A-OMP-D1-B1-DR-A-1007.pdf', kind: '도면' },
  { id: 'S11', title: '도면 IE-305680 세인트폴(라헤니) 11001 (#176 이 글자만 읽음)', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/305680/Drawings/Architecture/Proposed%20Basement%20Layout%20Plan.pdf', kind: '도면' },
  { id: 'S12', title: '도면 IE-305982a 노크나캐라 지구 센터 HT 0106 (#176 이 글자만 읽음)', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/305982/Planning%20Drawings/Traffic%20and%20Roads/HT%200106%20Basement%20Carpark%20-%20General%20Arrangement.pdf', kind: '도면' },
  { id: 'S13', title: '도면 IE-312132 코넬스코트 10B1 (#176 이 글자만 읽음)', url: 'https://www.pleanala.ie/publicaccess/EIAR-NIS/312132/Cornelscourt%20SHD%20Application%20Documents/3%20Design%20Drawings/1%20Architecture/COR-HJL-SW-B1-DR-A-10B1-P2%20-%20GA%20PLANS%20-%20BASEMENT%20LEVEL.pdf', kind: '도면' },
  { id: 'S14', title: '우리 추론(출처 없음)', kind: '해설' },
];

const grades = claims.reduce((a, c) => ((a[c.grade] = (a[c.grade] || 0) + 1), a), {});

const m15 = res.monk.find((m) => m.ar === 1.5);
const data = {
  id: 'R-2026-12-31-parking-remake-deviation',
  title: '분석한 대로 지하 평면 만들어 보기: 글자로 잰 어긋남과 겹쳐 보는 틀',
  date: '2026-12-31',
  dept: 'research',
  issue: 178,
  summary: [
    '도면 그림을 한 장도 못 봤다(프록시, #176-가). 그래서 #176·#177 이 글자로 읽은 15장을 규칙용 7·조정용 4·시험용 4 로 먼저 나눠 커밋하고, 글자 값만으로 잰다.',
    `물매는 v0(미시소가 15%)이 아일랜드 장보다 5~10%p 가팔랐고, 10% 로 고친 뒤 시험용 둘에서 ${fx(res.test.v0[0].grad.diff)} → ${fx(res.test.v1[0].grad.diff)}%p 로 가까워졌다.`,
    `몽크스타운 1,413 ㎡ 에서 만든 칸은 ${Math.min(...res.monk.map((m) => m.v2.stalls))}~${Math.max(...res.monk.map((m) => m.v0.stalls))}대로 원래 81대에 크게 못 미친다. 면적의 뜻과 램프 상자 셈이 까닭 후보다.`,
    `형식은 직선만으로 몰리지 않지만(v0 직선 ${res.mix.v0.c.직선}·굽은 ${res.mix.v0.c['굽은 90°']}), 물매를 낮추면 굽은 램프가 사라진다(v1·v2 굽은 0). 다음에 고칠 것 1순위다.`,
    '램프 자리·순환·막다른 길·기둥·코어 칸은 모두 "도면 미확인"이다. 대신 따라 그린 JSON 만 넣으면 같은 축척으로 겹치고 표를 내는 틀을 만들었다.',
  ],
  abstract: `카드는 실제 도면의 대지 윤곽·도로·코어 자리만 주고 #176·#177 의 규칙으로 지하 평면을 만들어, 원래 도면과 얼마나 어긋나는지 재라고 했다 [C1]. 이번 예약 실행은 그 바탕인 도면 그림을 한 장도 열지 못했다. 셸의 프록시가 도면 누리집을 막고, URL 로 여는 것은 승인을 기다리다 실패한다 [C4]. 우회하지 않았고, 이 벽은 결정 요청 #176-가 가 이미 올려 두었다. 그래서 할 수 있는 만큼만 했다. #176·#177 이 PDF 글자에서 읽은 값(대수, 물매, 층 높이, 맑은 높이, 램프 글자)이 있는 15장을 규칙용 7, 조정용 4, 시험용 4 로 나눠 생성기보다 먼저 커밋했고 [C19], 규칙용 장의 값으로 v0 을 만들어 조정용 장으로 재고 고친 뒤 시험용 장을 쟀다. 잴 수 있었던 것은 물매, 램프 수, 맑은 높이, 한 장의 대수뿐이다. 물매는 고친 뒤 시험용에서 ${fx(res.test.v0[0].grad.diff)}%p 에서 ${fx(res.test.v1[0].grad.diff)}%p 로 가까워졌고 [C21], 대수는 몽크스타운에서 크게 못 미쳤다 [C22]. 형식은 v0 에서 직선과 굽은 램프가 섞였지만 물매를 낮춘 뒤 굽은 램프가 사라졌다 [C25]. 램프 자리·형식·방향, 순환 꼴, 막다른 길, 기둥 간격, 코어 거리는 그림이 있어야 재므로 모두 "도면 미확인"으로 두었다. 대신 도면을 따라 그린 JSON 한 장만 넣으면 같은 축척으로 나란히·겹쳐 그리고 같은 표를 내는 틀을 만들어 지어낸 도식 한 장으로 돌려 보였다 [C29].`,
  questions: [
    '실제 도면의 대지 윤곽, 도로, 코어 자리만 주고 #176·#177 의 규칙으로 지하 평면을 만들면 원래 도면과 얼마나 다른가.',
    '어긋난 곳은 규칙이 틀려서인가, 규칙이 없어서인가, 원래 도면에 사정이 있어서인가.',
    '무엇을 고치면 가장 많이 가까워지나.',
  ],
  sources,
  claims,
  method: '#176·#177 브랜치의 data.json·results.json·decisions.md 를 git show 로 읽어, 도면 글자 값이 있는 장을 골랐다. 생성기를 짜기 전에 장을 규칙용·조정용·시험용으로 나눠 split.json 으로 커밋했다(C19). 생성기(plan.mjs)는 #176 의 형식 셋(직선, 굽은 90°, ㄷ자)과 그리는 법(평면 경로 + 종단 구간), #177 의 짝 묶음(G1 칸 띠 코어, G4 굽은 램프 끝 곁 코어, G6 ㄷ자 섬 코어)과 #177-가 추천안 A(막다른 통로 16 m, 추천안 가정)를 쓰고, 대지 남서쪽에서 들어가는 꼴 가운데 칸이 가장 많은 것을 고른다. 재는 함수(measure)는 따라 그린 도면과 생성안에 똑같이 쓰이도록 같은 JSON 형식(traced)을 받는다. calc.mjs 가 조정용 → 고침 → 시험용 차례로 재고, gen.mjs 가 도판과 data.json 을 쓴다. 도면 그림은 보지 않았다.',
  sections: [
    {
      title: '무엇을 할 수 없었고, 그래서 무엇을 했나',
      body: [
        '이 카드의 중심, 곧 원래 도면과 만든 도면을 같은 축척으로 겹쳐 보는 일은 이번에 할 수 없었다. 예약 실행의 셸은 도면이 있는 누리집에 프록시 403 을 받고, URL 로 PDF 를 여는 것은 승인을 기다리다 실패한다 [C4]. #176 도 같은 벽에 막혀 25장의 글자만 읽었고, 그림은 0장 보았다 [C3]. 회의 세션에서만 도면이 열렸다는 것도 같은 기록에 있다 [C7].',
        '그래서 카드의 질문을 글자 값이 닿는 데까지만 좁혔다. 대지 윤곽과 도로, 코어 자리는 어느 장의 글자에도 없다. 평면을 만들 입력이 없으니 시험용 장마다 평면을 만들 수 없고, 주차 면적이 적힌 한 장(몽크스타운)만 대지 꼴을 가정해 만들었다 [C13]. 나머지는 장마다 글자가 주는 값(물매, 램프 수, 맑은 높이, 대수)만 생성기의 값과 견준다.',
        { note: '이 보고서의 어긋남 표는 "도면 미확인" 칸이 대부분이다. 빈칸이 아니라 까닭을 적은 칸이다. 그림 = 그림을 못 봄(#176-가), 윤곽 = 대지 윤곽·도로·코어 자리가 글자에 없음. 도면을 열 수 있는 실행은 traced/ 에 장마다 JSON 하나를 넣고 overlay.mjs 를 돌리면 이 칸들이 채워진다(7절).' },
      ],
    },
    {
      title: '시험할 장을 먼저 정했다',
      body: [
        `장은 셋으로 나눴다(F1). **규칙용**, 곧 #176·#177 이 규칙을 뽑을 때 근거로 쓴 장은 회의가 그림으로 본 셋(Hurontario, 베일리 깁슨 2, 비치로드)과 램프 수·물매의 근거가 된 넷(900 Lakeshore, Erin Mills, Bloor, 클레어몬트)이다 [C5~C8]. **조정용**은 v0 을 재고 한 번 고치는 데 쓰는 장 넷이고, **시험용**은 다 고친 뒤에만 재는 장 넷이다 [C9~C16]. 이 나눔은 생성기를 짜기 전에 split.json 으로 따로 커밋했다 [C19].`,
        { figure: 'F1' },
        '나눔에는 새는 곳이 둘 있다. 첫째, #176 의 결론("해외 물매가 국내보다 완만")은 아일랜드 장들도 보고 썼으므로, v0 의 물매는 그 결론이 아니라 규칙용 장의 값(미시소가 15%)으로만 정했다 [C5]. 둘째, 생성기의 칸 줄 짜임을 다듬는 동안 1,413 ㎡ 정사각 대지로 한 번 돌려 보았다 [C30]. 몽크스타운의 대수 칸은 그만큼 가려지지 않은 시험이다.',
      ],
    },
    {
      title: '생성기: #176·#177 의 규칙을 그대로',
      body: [
        '생성기는 램프를 고르고, 그 끝에 차로를 잇고, 차로 양쪽에 칸을 편다. 램프는 #176 의 형식 셋(직선, 굽은 90°, ㄷ자)을 모두 후보로 두고, #176 의 그리는 법대로 평면 경로와 종단 구간(완화 → 주 구간 → 완화)을 함께 셈한다. 코어는 #177 의 짝 묶음을 따라 직선이면 칸 띠 가운데(G1), 굽은 90° 면 램프 끝 곁(G4), ㄷ자면 가운데 섬 안(G6)에 둔다. 막다른 통로는 #177-가 추천안 A 를 "추천안 가정"으로 써서 16 m 를 넘으면 연결 통로를 더해 고리로 닫는다 [C18]. 셋 가운데 칸이 가장 많은 꼴을 고른다. 직선을 먼저 거르지 않는다 [C31].',
        `F2 는 시험용 몽크스타운의 글자 값만 넣고 대지 꼴을 1:1.5 로 가정해 만든 평면이다. v0 은 직선 램프 ${mkPlan.v0.R.L} m 로 칸 ${mkPlan.v0.stalls.length}대를, 고친 v2 는 ㄷ자 램프로 칸 ${mkPlan.v2.stalls.length}대를 낸다. 원래 도면은 81대다 [C13, C22]. 이 그림은 원래 도면과 겹쳐 볼 수 없다. 원래 그림을 못 봤기 때문이다.`,
        { figure: 'F2' },
        { table: monkTable },
        `대수가 크게 모자란 까닭은 둘 가운데 하나로 보인다. 원래 도면의 17.4 ㎡/대 는 우리 칸과 차로의 겹줄 순면적(20 ㎡/대)보다도 작다. 그래서 1,413 ㎡ 는 램프와 코어를 뺀 주차 바닥만이거나, 칸 치수가 우리 것보다 작을 것이다 [C27]. 생성기 쪽에도 까닭이 있다. 램프의 바깥 상자를 통째로 칸에서 빼고, 16 m 겹줄 묶음이 대지 깊이에 맞지 않으면 남는 띠를 버린다(표 4 의 1:1 에서 ${res.monk[0].v0.stalls}대) [C28]. 어느 쪽이 큰지는 그림을 봐야 가른다.`,
      ],
    },
    {
      title: '어긋남 표: 잴 수 있는 칸과 없는 칸',
      body: [
        '조정용 장에서 가장 크게 어긋난 것은 물매다(표 2, F3). v0 은 미시소가 장에서 가져온 15% 를 쓰는데, 아일랜드 조정용 셋의 글자는 1:20, 1:10, 1:12 다 [C9~C11]. 그래서 v0 은 5~10%p 가팔랐다 [C20]. 우리 분류에서는 이것을 "규칙이 틀림"으로 본다. 한 나라의 고르는 값을 다른 나라 도면에 그대로 옮겼기 때문이다.',
        { table: tuneTable },
        { figure: 'F3' },
        `물매가 바뀌면 램프 길이가 바뀐다. 밀타운의 3.4 m 를 v0 은 ${res.tune.v0[0].len.gen} m, v1 은 ${res.tune.v1[0].len.gen} m 로 내려간다. 글자의 1:20 이 램프 전체라면 ${res.tune.v0[0].len.ifFlatAll} m 가 되는데, 그것이 전체인지 일부인지는 그림을 봐야 안다(F4) [C26]. 맑은 높이는 산트리가 2.6 m 로 생성기의 2.3 m 보다 높다 [C24]. 2.3 m 는 최소값이므로 이것은 규칙이 틀린 것이 아니라 원래 도면이 넉넉히 둔 사정이다.`,
        { figure: 'F4' },
        '시험용 네 장은 v1 을 고친 뒤에 쟀다(표 3). 열한 항목 가운데 글자로 잴 수 있는 것은 물매, 램프 수, 맑은 높이, 대수 넷이고, 그나마 장마다 한두 칸이다. 카드가 든 램프 자리·형식·방향, 순환 꼴, 막다른 길 수, 기둥 간격, 코어와의 거리는 네 장 모두 "도면 미확인"이다.',
        { table: devTable },
        `잰 칸에서 읽히는 것은 셋이다. 물매는 고친 뒤 두 장 모두 원래 글자 범위 안에 든다(${fx(res.test.v0[0].grad.diff)} → ${fx(res.test.v1[0].grad.diff)}%p) [C21]. 램프 수는 라헤니에서 어긋난다. 규칙용 장에서 뽑은 "400대 이상이면 둘"이 465대에 2를 내지만 글자에는 "Ramp" 가 한 번이다 [C14, C23]. 글자가 한 번이라고 램프가 하나라는 뜻은 아니므로 이 칸은 그림으로 다시 봐야 한다. 노크나캐라는 램프 하나와 맑은 높이 2.25 m 를 적어, 생성기의 국내 최소 2.3 m 보다 낮다 [C15, C24]. 나라마다 기준이 다르다는 사정이다.`,
      ],
    },
    {
      title: '고치기: 한 번 고치고 다시 잰 값',
      body: [
        `첫 번째 고침(v1)은 물매다. 주 구간 물매를 "그 맥락의 도면이 고르는 가장 가파른 값"으로 두는 규칙은 그대로 두고, 아일랜드 맥락의 값을 조정용 장에서 다시 골랐다(10%, 완화 1:20). 조정용에서 어긋남이 +10·+5·+6.67 에서 +5·0·+1.67%p 로 줄었고 [C20], 시험용 둘에서도 +3.89 에서 −1.11%p 로 줄었다 [C21]. 이것이 이번에 유일하게 "고친 뒤가 시험용 도면에 가깝다"고 말할 수 있는 칸이다.`,
        `고침은 다른 칸을 멀게 했다. 물매를 낮추자 램프가 길어져 몽크스타운의 칸이 줄었고(표 4), 형식 고르기에서 굽은 램프가 사라졌다(${res.mix.v0.c['굽은 90°']}곳 → ${res.mix.v1.c['굽은 90°']}곳) [C22, C25]. 그래서 두 번째로 고쳤다(v2). 규칙용 장 비치로드의 큰 반경(중심선 10.6 m) 굽은 꼴을 후보에 더해 호가 더 많이 내려가게 했다 [C6]. 그러나 가상 대지 어디서도 큰 반경 굽은 꼴이 뽑히지 않아 섞임은 v1 과 같았다 [C25]. 우리 추정으로는 까닭이 형식이 아니라 셈법에 있다. 생성기가 굽은 램프의 바깥 상자 전체를 칸에서 빼므로, 섬과 바깥 모서리 땅을 늘 버린다 [C28].`,
        { list: [
          '규칙이 틀림: 물매(미시소가 값을 아일랜드에 옮김) → v1 에서 고침. 램프 수 400대 문턱(라헤니) → 그림 확인 뒤 고칠 것.',
          '규칙이 없음: 램프를 놓을 변과 모서리를 고르는 규칙(지금은 늘 남서쪽), 램프 상자 안 섬·램프 밑 칸(#177 의 R10 고침), 나라별 칸 치수.',
          '원래 도면의 사정: 맑은 높이 2.6·2.25 m(나라와 설계의 여유), 몽크스타운 1,413 ㎡ 의 뜻.',
          '도면 미확인: 램프 자리·형식·방향, 순환 꼴, 막다른 길, 기둥 간격, 코어 거리.',
        ] },
      ],
    },
    {
      title: '직선 램프로만 몰리는가',
      body: [
        `몰리지 않지만, 물매를 따라 섞임이 크게 바뀐다(F5, 표 5). 직선만 두던 #170 식은 가상 대지 ${res.mix.sites}곳 가운데 ${res.mix.only170.c.직선}곳에 직선을 놓고 ${res.mix.only170.c.못놓음}곳은 램프를 못 놓는다. v0 은 직선 ${res.mix.v0.c.직선}곳, 굽은 90° ${res.mix.v0.c['굽은 90°']}곳으로 섞인다. 물매를 10% 로 낮춘 v1·v2 는 직선 ${res.mix.v1.c.직선}곳, ㄷ자 ${res.mix.v1.c.ㄷ자}곳이고 굽은 램프가 없다 [C25].`,
        { figure: 'F5' },
        { table: mixTable },
        '원래 자료와 견주면 v1·v2 는 굽은 램프가 모자란다. 회의가 그림으로 본 세 장은 모두 굽은 램프였고 [C6, C7], 광주 논문의 시험 목록도 셋에 하나가 곡선이다 [C17]. 두 자료 모두 램프 전체의 비율로 쓰기에는 약하지만, 적어도 "굽은 램프 0" 은 원래 자료와 맞지 않는다. 이것이 다음에 고칠 것의 1순위다.',
      ],
    },
    {
      title: '나란히·겹쳐 보는 틀',
      body: [
        '도면을 열 수 있는 실행이 바로 쓰도록, 따라 그린 도면 한 장을 JSON 하나로 적는 형식(traced)과 그것을 생성안과 같은 축척으로 놓는 스크립트를 만들었다. 형식은 대지 윤곽, 램프(꼴, 차 길, 들머리, 끝, 방향, 물매), 차로 사각형, 코어, 기둥, 대수다. 원점은 대지 남서 모서리, 도로는 남쪽으로 돌려 놓는다. 생성안도 같은 형식으로 내보내므로 재는 함수 하나가 양쪽을 똑같이 잰다.',
        'F6 은 이 틀을 지어낸 도식 한 장으로 돌린 것이다. 실제 도면이 아니다. (a) 도식, (b) 같은 대지 윤곽으로 만든 v2, (c) 둘을 겹친 것이고, 표 6 이 틀이 낸 어긋남이다 [C29]. 이 예에서도 램프 자리가 30 m 넘게 어긋나는데, 생성기가 램프를 늘 남서쪽에 두기 때문이다. 실제 도면이 들어오면 이 칸이 가장 먼저 크게 어긋날 것으로 본다.',
        { figure: 'F6' },
        { table: demoTable },
      ],
    },
    {
      title: '다음에 고칠 것의 차례',
      body: [
        '고칠 것은 잰 어긋남이 큰 차례, 그리고 고치는 데 그림이 필요 없는 차례로 놓았다. 셋째부터는 그림이 있어야 고친다.',
        { list: [
          '1. 램프 상자 셈: 굽은 램프·ㄷ자의 섬과 바깥 모서리, 맑은 높이가 남는 램프 밑에 칸을 허용한다(#177 의 R10 고침, 900 Lakeshore 의 "램프 밑 칸"). 물매를 낮춰도 굽은 램프가 사라지지 않는지 다시 잰다 [C25, C28].',
          '2. 램프를 놓을 변과 모서리 고르기: 도로 변 두 모서리와 가운데, 돌려 놓기. 도식 예에서도 램프 자리가 가장 크게 어긋났다 [C29].',
          '3. 나라별 칸 치수와 면적의 뜻: 몽크스타운 1,413 ㎡ 가 무엇을 잰 값인지 그림으로 확인하고 칸 치수를 맥락 값으로 둔다 [C27].',
          '4. 램프 수 문턱(400대): 라헤니를 그림으로 보고 다시 정한다 [C23].',
          '5. 순환 꼴·막다른 길·기둥·코어 거리: 시험용 네 장을 traced 로 따라 그린 뒤 처음으로 잰다.',
        ] },
      ],
    },
  ],
  conclusion: [
    `첫째, 글자로 잴 수 있었던 칸 가운데 고친 뒤 시험용에 가까워진 것은 물매 하나다(${fx(res.test.v0[0].grad.diff)} → ${fx(res.test.v1[0].grad.diff)}%p) [C21]. 미시소가 값을 아일랜드에 옮긴 것이 틀렸고, 물매는 "맥락의 고르는 값"으로 두어야 한다 [C20]. 그래서 우리에게는 #176-나(기본 물매)를 나라·맥락별 값으로 답하는 근거가 하나 생겼다. 다만 장이 다섯뿐이다. 결정 요청 #178-나 로 남긴다.`,
    `둘째, 한 칸을 고치면 다른 칸이 멀어진다. 물매를 낮추자 대수가 줄고 굽은 램프가 사라졌다 [C22, C25]. 그래서 어긋남은 하나의 점수로 묶지 말고 칸마다 따로 재야 하고, 생성기의 다음 고침은 형식이 아니라 램프 상자를 칸에서 빼는 셈법(섬·램프 밑 칸)이다 [C28]. 이것은 결정 요청 #178-가 로 남긴다.`,
    '셋째, 카드가 묻는 램프 자리·형식·방향, 순환 꼴, 막다른 길, 기둥 간격, 코어 거리는 이번에 한 칸도 재지 못했다. 도면 그림이 없기 때문이다 [C3, C4]. 대신 따라 그린 JSON 만 넣으면 같은 축척으로 겹치고 같은 표를 내는 틀이 준비되어 있다 [C29]. 그래서 다음 도면 실행은 시험용 네 장(몽크스타운, 라헤니, 노크나캐라, 코넬스코트)을 traced 로 따라 그리는 것부터 하면 된다. 도면을 열 길은 결정 요청 #176-가 가 이미 묻고 있고, traced 형식을 그 실행의 입력으로 받을지는 #178-다 로 남긴다.',
  ],
  figures,
  limitations: [
    '도면 그림을 한 장도 보지 못했다(C4). 장마다의 글자 값은 #176·#177 이 WebFetch 로 읽은 것을 옮겼고, 이번 실행은 그 PDF 를 다시 열지 못했다.',
    '대지 윤곽·도로·코어 자리가 글자에 없어 시험용 장의 평면을 만들 수 없었다. 몽크스타운만 대지 꼴 셋을 가정해 만들었다.',
    '물매 비교는 "가장 가파른 글자 값"과의 차다. 글자 값이 램프의 어느 구간인지 모른다. 산트리의 1:12 는 글자 연결이 불확실하다.',
    '조정용 장으로 고쳤으므로 조정용의 v1 값은 시험이 아니다. 시험용 장은 넷이고 물매가 적힌 장은 둘뿐이다. 몽크스타운 대수는 생성기를 다듬다 한 번 본 셈이다(C30).',
    '생성기는 시험판이다. 램프를 늘 남서쪽에 두고, 램프 바깥 상자를 통째로 칸에서 빼며, 지하 한 층만 다룬다. 칸 치수는 국내 값 하나다.',
    '형식 섞임(F5)은 가상 대지 35곳의 결과다. 실제 대지의 분포가 아니다. 원래 자료 둘(회의 3장, 광주 49곳)은 비율로 쓰기에 약하다.',
    '도식 예(F6)는 지어낸 평면이다. 표 6 은 틀이 도는지만 보인다.',
  ],
  next: [
    '도면을 열 수 있는 실행(#176-가 의 가)에서 시험용 네 장을 traced 형식으로 따라 그려 표 3 의 "도면 미확인" 칸을 채운다. 규칙용 일곱 장도 따라 그려 규칙을 다시 센다.',
    '생성기 v3: 램프 상자 안 섬·램프 밑 칸 허용과 램프를 놓을 변 고르기를 넣고, 물매를 낮춰도 굽은 램프가 남는지 다시 잰다.',
  ],
};

writeFileSync(DIR + 'data.json', JSON.stringify(data, null, 1) + '\n');
const out = { ...res, mix: { only170: res.mix.only170.c, v0: res.mix.v0.c, v1: res.mix.v1.c, v2: res.mix.v2.c, sites: res.mix.sites, picksV0: res.mix.v0.picks, picksV2: res.mix.v2.picks }, grades };
delete out.params;
out.params = { v0: { g: V0.g, gT: V0.gT, Lt: V0.Lt, H: V0.H }, v1: { g: V1.g, gT: V1.gT }, v2: { forms: V2.forms, RcBig: V2.RcBig } };
writeFileSync(DIR + 'results.json', JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify({ grades, claims: claims.length, figures: figures.length, monk15: m15.v2.stalls }));
