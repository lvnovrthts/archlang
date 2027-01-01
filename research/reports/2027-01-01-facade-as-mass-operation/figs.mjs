// #183 도판. 등각 그림은 draw.mjs(보이는 면만), 입면·단면·평면·개념도는 여기서 폴리곤으로 만든다. 좌표 m, y 위 +.
import { drawStep, panelsFigure } from './draw.mjs';
import { BIG, SMALL } from './blocks.mjs';
import { ENTRIES, DEPTHS, BANDS } from './dict.mjs';
import { VARIANTS, B3, GEOM } from './variants.mjs';
import { sunLimit } from '../2026-12-31-ordinary-remake/remake.mjs';

const r2 = (v) => Math.round(v * 100) / 100;
const R = (x0, y0, x1, y1, role, label, labelAt) => ({ kind: 'polygon', points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => [r2(x), r2(y)]), role, ...(label ? { label } : {}), ...(labelAt ? { labelAt } : {}) });
const L = (pts, role) => ({ kind: 'polyline', points: pts.map(([x, y]) => [r2(x), r2(y)]), role });
const T = (at, text, anchor = 'middle', size = 's') => ({ kind: 'text', at: at.map(r2), text, size, anchor });
const Dm = (a, b, offset, text = '') => ({ kind: 'dim', points: [a.map(r2), b.map(r2)], offset, text });
const bbox = (sh) => { const p = sh.flatMap((s) => s.points); return [Math.min(...p.map((q) => q[0])), Math.min(...p.map((q) => q[1])), Math.max(...p.map((q) => q[0])), Math.max(...p.map((q) => q[1]))]; };
const shift = (sh, dx, dy) => sh.map((s) => ({ ...s, points: s.points.map(([x, y]) => [r2(x + dx), r2(y + dy)]) }));
const ax = ([solids, ghost]) => drawStep({ solids, ghost });
/** 위(건물 크기)와 아래(층·창 크기)를 한 칸에 쌓는다 */
function stack(top, bot) { const a = bbox(top), b = bbox(bot), gap = 3; return [...shift(top, (b[0] + b[2]) / 2 - (a[0] + a[2]) / 2, b[3] + gap - a[1]), ...bot]; }

export function figures(cl) {
  const F = {};
  // F1 회의 스케치: 같은 덩어리, 세 동사 × 두 크기
  const one = (k) => ax(BIG[k]()), two = (k) => drawStep({ solids: SMALL[k]() });
  F.F1 = panelsFigure('F1', [
    { title: '비움 · 건물: 파내기', shapes: one('파내기') }, { title: '비움 · 칸: 칸 파기', shapes: two('칸 파기') },
    { title: '붙임 · 건물: 내밀기', shapes: one('내밀기') }, { title: '붙임 · 층: 바닥판 내밀기', shapes: two('바닥판 내밀기') },
    { title: '굽힘 · 건물: 겉 굽이기', shapes: one('겉 굽이기') }, { title: '굽힘 · 창: 창 부풀리기', shapes: two('창 부풀리기') },
  ], `같은 덩어리(16 × 10 m, 4층)에 세 동사를 두 크기에서 한 번씩 준 것. 12-31 회의 스케치를 데이터로 다시 그렸다 [${cl.meet}]. (a)(b) 비움: 모서리를 덜어 내기와 칸마다 로지아를 파기 (c)(d) 붙임: 위 두 층을 내밀기와 층마다 바닥판만 내밀기 (e)(f) 굽힘: 앞면을 물결로 굽히기와 두 층 창만 단면에서 부풀리기. 파랑은 그 조작이 바꾼 것, 옅은 선은 이전 덩어리다.`);
  // F2~F4 사전 v0: 항목마다 위(건물 크기, #171 이름) / 아래(층·창 크기, v0 이름)
  const bigOf = { 'E1': '뚫기', 'E2': '파내기', 'E3': '파내기(가운데)', 'E4': '내밀기', 'E5': '덧붙이기', 'E6': '내밀기(처마)', 'E7': '열주 두르기', 'E8': '겉 굽이기', 'E9': '비틀기', 'E10': '감싸기', 'E11': '감싸기 + 덧붙이기', 'E12': '겉 굽이기' };
  const smallOf = (e) => (e.id === 'E12' ? '겉 굽이기(면)' : e.name);
  const L3 = 'abcd';
  [['F2', 0], ['F3', 4], ['F4', 8]].forEach(([id, s], j) => {
    const part = ENTRIES.slice(s, s + 4);
    F[id] = panelsFigure(id, part.map((e) => ({ title: `${e.name} ← ${bigOf[e.id]}${e.status === '모자람' ? ' (모자람)' : ''}`, shapes: stack(ax(BIG[bigOf[e.id]]()), drawStep({ solids: SMALL[smallOf(e)]() })) })),
      `겉의 조작 사전 v0 (${j + 1}/3). 칸마다 위는 같은 일을 건물 크기에서 한 #171 의 이름, 아래는 층·창 크기에서 한 겉의 조작이다(같은 16 × 10 m, 4층 덩어리). ${part.map((e, i) => `(${L3[i]}) ${e.name}: ${e.sentence.replace(/\.$/, '')}`).join(' ')}. 제목의 "모자람"은 #171 에 맞는 동사가 없다는 뜻이다. 파랑은 바뀐 것, 옅은 선은 이전 덩어리. 사례 수는 표 2 [${cl.tally}, ${cl.d171}].`);
  });
  // F5 깊이 사다리
  {
    const lo = Math.log10(0.005), hi = Math.log10(10), Wd = 22, X = (v) => ((Math.log10(v) - lo) / (hi - lo)) * Wd, sh = [];
    for (const [a, b, name] of BANDS) { sh.push(R(X(a), 0, X(b), 17.6, name === '그늘' ? 'space' : 'grid')); sh.push(T([(X(a) + X(b)) / 2, 18.2], name, 'middle', 'l')); }
    sh.push(L([[0, 0], [Wd, 0]], 'cut'));
    for (const v of [0.01, 0.1, 1, 10]) { sh.push(L([[X(v), -0.3], [X(v), 0]], 'cut')); sh.push(T([X(v), -1], `${v} m`)); }
    const rows = [], mark = { '+': '물림 +', '−': '내밈 −', D: '겹 D', t: '두께' };
    DEPTHS.slice().sort((p, q) => p.v - q.v).forEach((d) => {
      const x = X(d.v), label = `${d.kind === '−' ? '−' : d.kind === '+' ? '+' : d.kind === 'D' ? 'D ' : 't '}${d.v} ${d.name}`, w = label.length * 0.62;
      let r = 0; while (rows[r] !== undefined && rows[r] > x - 0.15) r++; rows[r] = x + w;
      const y = 0.9 + r * 1.05;
      sh.push(L([[x, 0], [x, y]], d.kind === '−' ? 'accent' : 'note'));
      sh.push({ kind: 'dot', at: [r2(x), r2(y)], text: '', role: d.kind === '−' ? 'accent' : 'note' });
      sh.push(T([x + 0.15, y + 0.35], label, 'start'));
    });
    F.F5 = { id: 'F5', view: 'diagram', wide: true, width: Wd + 7, height: 20.5, shapes: [],
      caption: `깊이 사다리. 여덟 장의 "깊이(m)" 칸에 수가 적힌 값 ${DEPTHS.length}개를 로그 눈금에 놓았다(216채 가운데 깊이 칸에 수가 있는 것은 ${cl.depthN}채) [${cl.depth}]. + 는 물림, − 는 내밈(파랑), D 는 겹 사이 거리, t 는 벽·판 두께. 세 띠(0.3 m 아래 결, 0.3~1.5 m 그늘, 1.5 m 위 방)는 우리 해석이고, 1.5 m 는 사람이 서서 쓰는 깊이로 잡은 값이다. 어림이라 적힌 값(피셔, 칸달라마)도 그대로 옮겼다.` };
    F.F5.shapes = [...shift(sh.filter((s) => s.points), 0.5, 1.6), ...sh.filter((s) => s.at).map((s) => ({ ...s, at: [r2(s.at[0] + 0.5), r2(s.at[1] + 1.6)] }))];
  }
  // F6 되풀이와 변화: 같은 발코니, 다섯 값 (입면)
  {
    const W = 16, H = 14.4, BW = 4;
    const elev = (pick, gone = []) => { const sh = [R(0, 0, W, H, 'mass')]; for (let k = 1; k < 4; k++) sh.push(L([[0, k * 3.6], [W, k * 3.6]], 'note'));
      for (let k = 0; k < 4; k++) for (let i = 0; i < 4; i++) { const c = i * BW + BW / 2, w = k ? 2.2 : 3.2, s = k ? 0.9 : 0.3, h = k ? 1.9 : 2.7; sh.push(R(c - w / 2, k * 3.6 + s, c + w / 2, k * 3.6 + s + h, 'opening')); }
      for (const [k, i, w = 3.4] of pick) { const c = i * BW + BW / 2; sh.push(R(c - w / 2, k * 3.6 - 0.25, c + w / 2, k * 3.6 + 1.0, 'zone')); }
      for (const [k, i] of gone) { const c = i * BW + BW / 2; sh.push(R(c - 1.7, k * 3.6 - 0.25, c + 1.7, k * 3.6 + 1.0, 'ghost')); }
      return sh.map((s) => ({ ...s, points: s.points.map(([x, y]) => [r2(x + 0.5), r2(y + 0.5)]) })); };
    const all = [1, 2, 3].flatMap((k) => [0, 1, 2, 3].map((i) => [k, i]));
    const P = (title, shapes) => ({ title, width: W + 1, height: H + 1, shapes });
    F.F6 = { id: 'F6', view: 'elevation', units: 'm', wide: true, panels: [
      P('같게', elev(all)), P('번갈아', elev(all.filter(([k, i]) => (k + i) % 2 === 0))), P('조금씩', elev([1, 2, 3].flatMap((k) => [0, 1, 2, 3].map((i) => [k, i, 1.2 + 0.9 * (k - 1) + 0.25 * i])))),
      P('흩어서', elev([[1, 0], [1, 2], [2, 1], [2, 3], [3, 0], [3, 3]])), P('끊기', elev(all.filter(([k, i]) => !(k === 2 && i === 2)), [[2, 2]])),
    ], caption: `같은 조작(바닥판 내밀기)을 같은 입면에 되풀이하며 바꾸는 다섯 값. (a) 같게: 모든 칸 (b) 번갈아: 바둑판 (c) 조금씩: 폭이 층과 칸을 따라 자란다(아쿠아는 깊이가 이렇게 자란다) (d) 흩어서: 층마다 자리가 다르다(보스코 베르티칼레) (e) 끊기: 규칙을 한 곳에서 깬다(아쿠아의 유리 "못", 옅은 선). 여덟 장의 "되풀이와 변화" 칸을 낱말로 가르면 같게가 가장 많고 흩어서, 한 곳만 다르게, 조금씩, 번갈아 순이다 [${cl.rep}]. 파랑이 발코니다.` };
  }
  // F7 여섯 곳을 같은 단면 한 토막으로 (밖이 왼쪽, x = 0 이 벽의 바깥 선)
  {
    const H = 7.2, floor = (x0, x1) => [R(x0, -0.3, x1, 0, 'cut'), R(x0, 3.3, x1, 3.6, 'cut'), R(x0, 6.9, x1, 7.2, 'cut')];
    const wall = (x = 0) => [R(x, 0, x + 0.3, 0.9, 'cut'), R(x, 3.6, x + 0.3, 4.5, 'cut'), L([[x + 0.15, 0.9], [x + 0.15, 3.3]], 'opening'), L([[x + 0.15, 4.5], [x + 0.15, 6.9]], 'opening')];
    const P = (title, sh) => ({ title, width: 11, height: H + 2.4, shapes: sh.map((s) => (s.points ? { ...s, points: s.points.map(([x, y]) => [r2(x + 5.2), r2(y + 1.2)]) } : { ...s, at: [r2(s.at[0] + 5.2), r2(s.at[1] + 1.2)] })) });
    const inside = () => [T([3.6, 1.8], '안'), T([-4.4, 1.8], '밖')];
    F.F7 = { id: 'F7', view: 'section', units: 'm', wide: true, panels: [
      P('보에리: 바닥판 내밀기', [...floor(-3.0, 5), ...wall(), R(-3.0, 3.6, -2.5, 4.5, 'zone'), R(-3.0, 0, -2.5, 0.9, 'zone'), L([[-2.75, 4.5], [-2.75, 6.6]], 'beyond'), Dm([-3.0, 7.2], [0, 7.2], 0.5, '3.0'), ...inside()]),
      P('갱(아쿠아): 층마다 다른 깊이', [R(-1.2, -0.3, 5, 0, 'cut'), R(-3.0, 3.3, 5, 3.6, 'cut'), R(-0.6, 6.9, 5, 7.2, 'cut'), R(-1.2, 0, -1.15, 1.0, 'zone'), R(-3.0, 3.6, -2.95, 4.6, 'zone'), ...wall(), Dm([-3.0, 3.3], [0, 3.3], -0.6, '0.6~3.7 가운데 하나'), ...inside()]),
      P('라카톤 바살: 겹방 두르기', [...floor(-3.8, 5), R(-3.8, 0, -3.75, 3.3, 'zone'), R(-3.8, 3.6, -3.75, 6.9, 'zone'), L([[0.1, 0], [0.1, 3.3]], 'opening'), L([[0.1, 3.6], [0.1, 6.9]], 'opening'), Dm([-3.8, 7.2], [0, 7.2], 0.5, '3.8'), ...inside()]),
      P('헤더윅(랜턴): 두 층 창 부풀리기', [...floor(0, 5), R(0, 0, 0.3, 0.6, 'cut'), { kind: 'polygon', points: [[0, 0.6], [-0.5, 2.1], [-0.9, 3.9], [-0.5, 5.7], [0, 6.9], [0.05, 6.9], [-0.45, 5.7], [-0.85, 3.9], [-0.45, 2.1], [0.05, 0.6]], role: 'zone' }, Dm([-0.9, 7.2], [0, 7.2], 0.5, '어림 0.9'), ...inside()]),
      P('헤르조그 드 뫼롱(쉬첸마트): 겹 세우기', [...floor(-0.1, 5), L([[0.15, 0], [0.15, 3.3]], 'opening'), L([[0.15, 3.6], [0.15, 6.9]], 'opening'), R(-0.45, 0.2, -0.38, 3.2, 'zone'), R(-0.45, 3.8, -0.38, 6.8, 'zone'), L([[-0.38, 3.2], [-1.2, 2.5]], 'beyond'), Dm([-0.45, 7.2], [0, 7.2], 0.5, '어림'), ...inside()]),
      P('더시스템랩(플레이스 원): 칸 파기', [...floor(0, 5), R(0, 0, 0.5, 3.6, 'cut'), R(0, 3.6, 0.5, 4.2, 'cut'), R(0, 6.3, 0.5, 7.2, 'cut'), R(1.6, 4.2, 1.7, 6.3, 'zone'), R(0.5, 3.6, 1.6, 3.9, 'zone'), Dm([0, 7.2], [1.6, 7.2], 0.5, '어림 1.6'), ...inside()]),
    ], caption: `책임자가 든 여섯 곳의 발코니·창을 같은 단면 한 토막(두 층, 밖이 왼쪽, 벽의 바깥 선이 0)으로 다시 그렸다. 파랑이 겉의 조작이다. (a) 보스코 베르티칼레: 바닥판 3.0 m 내밀기와 화분 [${cl.six.보에리}] (b) 아쿠아: 층마다 0.6~3.7 m 사이 다른 깊이 [${cl.six.갱}] (c) 그랑 파르크: 3.8 m 바닥과 바깥 겹(폴리카보네이트) [${cl.six.라카톤}] (d) 랜턴 하우스: 두 층 창을 밖으로 부풀림 [${cl.six.헤더윅}] (e) 쉬첸마트슈트라세: 유리 앞 주철 판이 접혀 열림 [${cl.six.HdM}] (f) 플레이스 원: 덩어리 가운데를 파 유리를 물림 [${cl.six.시스템랩}]. "어림"이라 적은 깊이는 자료에 수가 없어 우리가 정한 값이다. 원본 도면을 옮기지 않고 여덟 장의 표 서술에서 재구성했다.` };
  }
  // F8 고정한 매스: B3 의 등각과 평면
  {
    const v0 = VARIANTS[0], S = B3.storeys, W = B3.W, D = B3.D;
    const plan = [L([[0, 0], [W, 0], [W, D], [0, D], [0, 0]], 'ghost'), ...S.map((s, k) => R(s.r.x0, s.r.y0, s.r.x1, s.r.y1, k === 0 ? 'mass' : 'beyond')), L([[0.5, 0], [0.5, D]], 'axis'), L([[W - 0.5, 0], [W - 0.5, D]], 'axis'), L([[0, D - 1.5], [W, D - 1.5]], 'axis'),
      Dm([S[0].r.x0, S[0].r.y0], [S[0].r.x1, S[0].r.y0], -1.2, `${r2(S[0].r.x1 - S[0].r.x0)}`), Dm([S[0].r.x1, S[0].r.y0], [S[0].r.x1, S[0].r.y1], -1.2, `${r2(S[0].r.y1 - S[0].r.y0)}`), Dm([1.5, 0], [1.5, S[0].r.y0], 0.6, `앞마당 ${r2(S[0].r.y0)}`), T([W / 2, -1], '길(남쪽)'), T([W / 2, (S[3].r.y0 + S[3].r.y1) / 2], '4층'), T([W / 2, (S[3].r.y1 + S[2].r.y1) / 2], '3층'), T([W / 2, (S[2].r.y1 + S[0].r.y1) / 2], '1·2층')];
    const axo = drawStep({ solids: v0.solids() }), b = bbox(axo), pw = W + 4, ph = D + 4, aw = b[2] - b[0] + 2, ah = b[3] - b[1] + 2, Wp = Math.max(pw, aw), Hp = Math.max(ph, ah);
    F.F8 = { id: 'F8', view: 'plan', units: 'm', wide: true, panels: [
      { title: '등각: 남서쪽 위에서', width: r2(Wp), height: r2(Hp), shapes: shift(axo, (Wp - (b[2] - b[0])) / 2 - b[0], (Hp - (b[3] - b[1])) / 2 - b[1]) },
      { title: '평면: 땅과 선', width: r2(Wp), height: r2(Hp), shapes: [...plan.filter((s) => s.points).map((s) => ({ ...s, points: s.points.map(([x, y]) => [r2(x + (Wp - W) / 2), r2(y + 2)]) })), ...plan.filter((s) => s.at).map((s) => ({ ...s, at: [r2(s.at[0] + (Wp - W) / 2), r2(s.at[1] + 2)] }))] },
    ], caption: `고정한 매스: #172 의 B3 ${B3.name}(땅 ${B3.site} m², 기록 건축면적 ${B3.bldg} m²)을 #172 의 규칙 그대로 다시 세운 기본 매스 [${cl.b3}]. (a) 등각. 창은 칸마다 하나, 0.15 m 물림(#138 의 보통 창 깊이) [${cl.m138}] (b) 평면. 몸통은 동·서 이격선(0.5 m, 점쇄선)과 북쪽 일조선(1.5 m)에 맞춘 네모이고, 3·4층은 정북 사선(옛 기준) 안으로 물러난다. 앞마당 ${r2(S[0].r.y0)} m 에 주차가 들어가 1층을 먹지 않는다. 이 매스는 열 안에서 바뀌지 않는다. 건폐율이 이미 ${r2(B3.bcr)}% 다 [${cl.b3m}].` };
  }
  // F9, F10 열 안 (등각). 칸 제목에 안 번호
  const vp = (v) => ({ title: `${v.id}. ${v.name}`, shapes: drawStep({ solids: v.solids() }) });
  F.F9 = panelsFigure('F9', [vp(VARIANTS[0]), ...VARIANTS.slice(1, 6).map(vp)], `같은 매스 × 겉의 조작 ①. 매스(F8)는 그대로 두고 길 쪽 면의 겉만 바꿨다. (a) 기본 (b) 띠와 벽기둥 0.2 m 돋우기(PC 판) (c) 창 0.7 m 물리기(치장 벽돌) (d) 칸 파기: 2~4층 칸을 바둑판으로 1.8 m(노출 콘크리트) (e) 돌출창 0.6 m 를 층마다 옆으로 밀며(금속 판) (f) 2~3층을 묶은 두 층 창을 0.9 m 부풀리기(벽돌 + 유리). 재료는 #138 의 짝에서 골랐다 [${cl.m138}]. 파랑이 바뀐 것이다. 치수는 예시값이다 [${cl.var}].`);
  F.F10 = panelsFigure('F10', [vp(VARIANTS[0]), ...VARIANTS.slice(6).map(vp)], `같은 매스 × 겉의 조작 ②. (a) 기본 (b) 발코니 1.5 m 를 층마다 다른 칸에 흩어 내밀고 화분(보에리처럼) (c) 바닥판을 면 전체에 0.4~2.2 m 물결로 내밀고 층마다 물결을 민다(아쿠아처럼) (d) 2~4층 앞 0.9 m 에 가로 살, 위로 갈수록 촘촘히(커튼월 + 금속 살) (e) 2~4층 앞에 2.4 m 겨울정원 겹방(라카톤 바살처럼) (f) 1층 위 캐노피 3.0 m 한 번. 파랑이 바뀐 것이다 [${cl.var}].`);
  // F11 땅에 비친 것: 벽선과 끝
  {
    const W = B3.W, D = B3.D, S = B3.storeys, y1s = sunLimit(D, S.at(-1).z1);
    const pp = (v) => { const sh = [L([[0, 0], [W, 0], [W, D], [0, D], [0, 0]], 'ghost'), R(S[0].r.x0, S[0].r.y0, S[0].r.x1, S[0].r.y1, 'mass'), L([[0.5, 0], [0.5, D]], 'axis'), L([[W - 0.5, 0], [W - 0.5, D]], 'axis'), L([[0, D - 1.5], [W, D - 1.5]], 'axis')];
      for (const e of v.enc.filter((e) => e.sign > 0)) sh.push({ kind: 'polygon', points: e.poly.map(([x, y]) => [r2(x), r2(y)]), role: 'zone' });
      for (const p of v.proj) sh.push({ kind: 'polygon', points: p.map(([x, y]) => [r2(x), r2(y)]), role: 'zone' });
      const ys = [S[0].r.y0, ...v.proj.flat().map((p) => p[1]), ...v.enc.filter((e) => e.sign > 0).flatMap((e) => e.poly.map((p) => p[1]))], f = Math.min(...ys);
      sh.push(Dm([W - 1.2, 0], [W - 1.2, f], 0.6, `${r2(f)}`));
      return { title: `${v.id}. ${v.name}`, width: W + 2, height: D + 1.5, shapes: sh.map((s) => ({ ...s, points: s.points.map(([x, y]) => [r2(x + 1), r2(y + 0.5)]) })) }; };
    F.F11 = { id: 'F11', view: 'plan', units: 'm', wide: true, panels: [0, 6, 7, 8, 9, 10].map((i) => pp(VARIANTS[i])),
      caption: `땅에 비친 것. 회색은 벽선 안(닫힌 몸통), 파랑은 내민 판·살·창과 겹방이 땅에 비친 자리, 치수는 길 경계에서 가장 앞선 것까지(m). 점쇄선은 동·서 이격선 0.5 m 와 북쪽 일조선 1.5 m. (a) 기본 (b) 흩은 발코니 (c) 굽이 발코니 (d) 루버 (e) 겹방 (f) 캐노피. 모두 남쪽에만 붙어 이격선과 일조선은 건드리지 않는다. 파랑을 건축면적에 넣는지는 법령 원문을 확인하지 못해 비워 둔다(표 7) [${cl.var}, ${cl.b3m}].` };
  }
  return F;
}
