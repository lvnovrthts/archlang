import { writeFileSync } from 'node:fs';
import { figs, mix } from './models.mjs';
import { svg } from './svg.mjs';
import { C8, WHERE, ENTRIES } from '../../research/reports/2027-01-01-facade-as-mass-operation/dict.mjs';
import { TOKENS } from '../../scripts/report/lib.mjs';
const A = {
 order: { n: '정갈한 질서', s: '질서', card: 187, url: 'GyQqwxTxnpUoG9VMXW2p3W', hold: '이웃과 구조가 이미 그어 둔 선',
  why: '입면은 집 안보다 도시에 속한다고 본다. 그래서 새로 지어내지 않고, 옆 건물의 층선과 기둥 간격을 받아 적는다.',
  form: '창이 같은 칸으로 서고, 깊이는 몇 cm 로 얕다. 그 얕은 그림자가 선을 또렷하게 만든다. 바꾸는 것은 하나뿐이다.',
  act: ['이웃의 층선과 기둥 칸에 맞춘다', '칸마다 같은 창을 뚫고 띠와 벽기둥을 0.12 m 돋운다', '한 층만 창 폭을 넓힌다'], ex: '콜렌베르크 사무소는 창 크기를 거의 그대로 두고 자리만 민다. 페더스톤 빌딩의 인방 골은 0.10 m 다.', no: '여러 값을 한꺼번에 바꾸는 것' },
 screen: { n: '스크린', s: '스크린', card: 188, url: 'AMobtQH4vR3fSdiN4ZH7f2', hold: '겹까지의 거리',
  why: '건물의 끝을 흐리고 싶어 한다. 벽에 창을 내는 대신, 벽 앞에 한 장을 더 건다.',
  form: '거리가 하는 일을 정한다. 몇 cm 면 눈을 속이고, 1 m 쯤이면 바람이 지나고, 2 m 가까이 되면 사람이 들어간다.',
  act: ['앞 벽을 유리로 비운다', '1 m 앞에 같은 살을 줄지어 세운다', '살 간격만 자리마다 바꾼다'], ex: '뉴 뮤지엄의 망은 바탕에서 0.038 m, GSW 본사의 겹은 약 1 m, 메탈 셔터 하우스는 1.7 m 떨어져 있다.', no: '창을 하나씩 따로 그리는 것' },
 weight: { n: '무거움', s: '무거움', card: 189, url: 'P8nfimK2TV6anQJfSWkdxV', hold: '덩어리',
  why: '벽을 막이 아니라 덩어리로 본다. 빛과 사람은 그 덩어리를 파낸 자리로 들어온다.',
  form: '구멍은 적고 아주 크거나, 벽돌 한 장만큼 작다. 유리를 안으로 물려 두께를 보여 준다. 실제로 두꺼운지보다 두께가 보이는지가 중요하다.',
  act: ['몇 곳만 비운다', '유리를 1.3 m 안으로 물린다', '한 재료의 켜로 온몸을 묶는다'], ex: '콜룸바 미술관의 벽은 0.60 m 다. 플란타호프 강당은 벽이 얇은데도 무겁게 보인다.', no: '유리를 벽 겉에 맞추는 것, 층마다 같은 창을 줄 세우는 것' },
 clear: { n: '투명', s: '투명', card: 190, url: 'SyoNcZ1SpwxgPkApRBnGop', hold: '벽이 하던 일',
  why: '벽을 없애려면 벽이 하던 일을 누군가 맡아야 한다. 받치기는 기둥과 코어가, 볕 막기는 두 번째 겹이 맡는다.',
  form: '비우고 나면 바닥판의 끝, 기둥 줄, 유리 이음만 남는다. 이 셋의 앞뒤가 곧 얼굴이다.',
  act: ['받치는 일을 기둥과 코어로 옮긴다', '둘레를 유리로 채운다', '눈높이를 비운 가는 겹을 앞에 건다'], ex: '뉴욕 타임스 빌딩의 막대는 유리에서 0.46 m 떨어져 있고, 그랑 파르크는 3.80 m 를 덧대 방을 만들었다.', no: '창을 하나씩 뚫는 것, 모서리를 두껍게 만드는 것' },
 volume: { n: '볼륨', s: '볼륨', card: 191, url: 'E7ugNPFoD5Dyja69pFZb4P', hold: '매스를 만진 손',
  why: '입면을 따로 그리지 않는다. 덩어리를 파고 내밀던 손을 그대로 창까지 가져온다.',
  form: '매스를 팠으면 창도 판다. 깊은 것은 몇 개만 두거나, 아니면 전부 똑같이 되풀이한다.',
  act: ['위쪽 모서리를 크게 판다', '같은 손으로 방 한 칸씩 1.8 m 판다', '창 하나만 반대로 1.5 m 내민다'], ex: '시몬스 홀은 벽 0.46 m 의 같은 창을 되풀이하고, 롱샹 예배당은 벽이 0 에서 3.0 m 까지 변한다.', no: '유리를 겉에 맞추거나 무늬로 꾸미는 것' },
 surface: { n: '표면의 통제와 변형', s: '표면', card: 192, url: 'Cey4MHxo8XDcWoRbQZdN27', hold: '조각의 크기와 간격',
  why: '자유는 규칙에서 나온다고 본다. 조각과 간격을 먼저 못 박고, 값 하나만 풀어 준다.',
  form: '조각은 같은데 깊이, 밀도, 각도, 색 가운데 하나가 조금씩 바뀌어 전체가 움직여 보인다.',
  act: ['같은 조각을 면 전체에 깐다', '내민 깊이만 조금씩 바꾼다', '입구에서만 조각을 비운다'], ex: '아쿠아 타워는 바닥판 두께를 0.23 m 로 두고 내민 깊이만 0.6 에서 3.7 m 까지 바꾼다.', no: '매스까지 비틀거나 재료를 여러 가지 섞는 것' },
 plan: { n: '평면과 이어진 공간', s: '평면', card: 193, url: 'PLYkLw2qwJwn3FyZvNUDZb', hold: '창가에서 일어나는 일',
  why: '입면을 면이 아니라 사람이 들어가는 띠로 본다. 앉을지, 머물지, 살지를 먼저 묻고 그만큼의 깊이를 준다.',
  form: '유리는 대개 맨 바깥에 있지 않다. 유리와 바깥 끝 사이에 방이 있고, 그 방의 칸막이와 살림이 얼굴이 된다.',
  act: ['유리 선을 안으로 옮기며 방마다 흔든다', '그 사이를 나눠 창가 방으로 쓴다', '바깥 끝에 여닫는 겹을 단다'], ex: '앉는 자리는 0.7 m 안팎, 보스코 베르티칼레의 발코니는 3.0 m, 라르브르 블랑은 7 m 가 넘는다.', no: '벽을 한 장의 면으로 다듬거나 무늬를 입히는 것' },
 struct: { n: '구조의 표현', s: '구조', card: 194, url: 'UUv47RvrZNUdvKj49jxroU', hold: '힘이 내려가는 길',
  why: '받치는 것이 곧 얼굴이라고 본다. 무엇이 받치는지 고르고, 나머지는 되도록 가볍게 채운다.',
  form: '뼈대 간격이 창이 되기도 하고 방이 되기도 한다. 유리가 뼈대의 앞인지, 속인지, 뒤인지에 따라 같은 뼈대가 다른 얼굴이 된다.',
  act: ['받치는 것을 둘레로 낸다', '유리를 뼈대 뒤로 1.1 m 물린다', '아래는 굵게, 위는 가늘게 한다'], ex: 'IBM 라 고드 연구소의 겉 조각은 깊이가 1.1 m 이고, 그 깊이가 그늘과 설비 자리를 함께 만든다.', no: '창을 하나씩 골라 뚫는 것, 뼈대 앞을 벽으로 덮는 것' },
};
// 단면 띠: 왼쪽이 바깥, 벽선 x=0, 안쪽이 +. 두 층
const px = (x) => (x + 2.4) * 20, py = (q) => (7.6 - q) * 20;
const R = (x0, x1, q0, q1, c) => `<rect class="${c}" x="${px(x0)}" y="${py(q1)}" width="${(x1 - x0) * 20}" height="${(q1 - q0) * 20}"/>`;
const slab = (x0) => [0, 3.6, 7.2].map((q) => R(x0, 3.6, q - 0.3, q, 'm')).join('');
const two = (f) => [0, 3.6].map(f).join('');
const gl = (x, q0, q1) => R(x - 0.04, x + 0.04, q0, q1, 'g');
const sec = {
 order: slab(0) + two((q) => R(0, 0.3, q, q + 0.9, 'm') + R(0, 0.3, q + 2.8, q + 3.3, 'm') + gl(0.15, q + 0.9, q + 2.8) + R(-0.12, 0, q + 3.0, q + 3.6, 'e') + R(0.45, 0.85, q, q + 3.3, 'f')),
 screen: slab(0) + two((q) => gl(0.1, q, q + 3.3) + R(1, 1.35, q, q + 3.3, 'f') + R(-1.05, 0, q + 3.5, q + 3.6, 'm')) + R(-1.15, -1.0, -0.1, 7.2, 'e'),
 weight: R(0, 3.6, -0.3, 0, 'm') + R(0, 1.3, 0, 0.9, 'f') + R(0, 1.3, 6.3, 7.2, 'f') + R(1.3, 3.6, 6.9, 7.2, 'm') + R(1.6, 3.6, 3.3, 3.6, 'm') + gl(1.3, 0.9, 6.3),
 clear: slab(0) + two((q) => gl(0.02, q, q + 3.3) + R(1.3, 1.6, q, q + 3.3, 'f') + [0.1, 0.4, 0.7, 2.5, 2.8, 3.1].map((t) => R(-0.65, -0.55, q + t, q + t + 0.1, 'e')).join('')),
 volume: R(0, 3.6, -0.3, 0, 'm') + R(0, 3.6, 3.3, 3.6, 'm') + R(0, 3.6, 6.9, 7.2, 'm') + gl(1.8, 0, 3.3) + R(-1.5, 0, 3.6, 3.8, 'e') + R(-1.5, 0, 6.6, 6.8, 'e') + gl(-1.45, 3.8, 6.6) + R(0, 0.3, 6.8, 6.9, 'm') + R(2.5, 2.8, 0, 3.3, 'f') + R(2.5, 2.8, 3.6, 6.9, 'f'),
 surface: slab(0) + two((q) => R(0, 0.3, q, q + 3.3, 'm') + R(0.45, 0.85, q, q + 3.3, 'f')) + Array.from({ length: 6 }, (_, i) => { const d = 0.1 + 0.55 * (0.5 + 0.5 * Math.sin(i * 0.95)); return R(-d, 0, i * 1.2 + 0.05, i * 1.2 + 1.15, 'e'); }).join(''),
 plan: slab(0) + gl(2.4, 0, 3.3) + gl(1.2, 3.6, 6.9) + R(2.7, 3.05, 0, 3.3, 'f') + R(2.7, 3.05, 3.6, 6.9, 'f') + R(0.02, 0.1, 0, 3.3, 'e') + R(0.02, 0.1, 3.6, 4.6, 'e'),
 struct: R(0.9, 3.6, -0.3, 0, 'm') + two((q) => R(0.9, 3.6, q + 3.3, q + 3.6, 'm') + gl(1.1, q, q + 3.3) + R(0, 0.9, q + 3.05, q + 3.6, 'f')) + R(0, 0.9, 0, 3.05, 'f') + R(0, 0.9, 3.6, 6.65, 'f'),
};
const secTxt = { order: '유리 0.15 m, 띠 −0.12 m', screen: '겹 −1 m, 기둥은 안', weight: '벽이 받친다, 유리 1.3 m', clear: '유리 0, 기둥 1.3 m, 겹 −0.6 m', volume: '판 창 1.8 m, 내민 창 −1.5 m', surface: '조각이 −0.1 ~ −0.65 m', plan: '유리 1.2 · 2.4 m, 겹은 바깥 끝', struct: '뼈대가 맨 앞, 유리 1.1 m' };
const secSvg = (k) => `<svg class="sec" viewBox="0 0 120 166" role="img" aria-label="${A[k].n}의 벽 단면"><line class="w" x1="${px(0)}" x2="${px(0)}" y1="2" y2="164"/>${sec[k]}</svg>`;
// 표
const N = Object.fromEntries(ENTRIES.map((e) => [e.id, e.name])), kk = (n) => N[WHERE[n]] ?? WHERE[n];
const keys = Object.keys(A), tot = {}, by = {};
C8.rows.forEach((r) => new Set(r.ops.map((o) => kk(o.name))).forEach((c) => { tot[c] = (tot[c] ?? 0) + 1; (by[c] ??= {})[r.card] = (by[c][r.card] ?? 0) + 1; }));
const G = [['자리 잡기', ['자리', '구조', '평면']], ['큰 손', ['매스']], ['겉의 조작', ['창 뚫기', '창 물리기', '칸 파기', '창 내밀기', '창 부풀리기', '판 내밀기', '띠·벽기둥 돋우기', '조각 돌리기', '겉 굽이기(면)', '겹 세우기', '바닥판 내밀기', '겹방 두르기']], ['마무리 값', ['재료', '변화']]];
const nOps = G.flatMap((g) => g[1]); for (const c of Object.keys(tot)) if (!nOps.includes(c)) throw c;
const cell = (c, k) => { const n = by[c][A[k].card] ?? 0, x = n / 27 / (tot[c] / 216); return `<td class="${n >= 4 && x >= 1.85 ? 'hi' : n ? '' : 'z'}">${n || '·'}</td>`; };
const matrix = `<table class="mx"><thead><tr><th></th>${keys.map((k) => `<th><span>${A[k].s}</span></th>`).join('')}</tr></thead>${G.map(([g, cs]) => `<tbody><tr><th class="grp" colspan="9">${g}</th></tr>${cs.map((c) => `<tr><th>${({ '겉 굽이기(면)': '겉 굽히기', '띠·벽기둥 돋우기': '띠·벽기둥', '창 부풀리기': '부푼 창', '조각 돌리기': '조각 돌림', '바닥판 내밀기': '바닥 내밀기', '겹방 두르기': '겹방' })[c] ?? c}</th>${keys.map((k) => cell(c, k)).join('')}</tr>`).join('')}</tbody>`).join('')}</table>`;
const art = (u, t) => `<a href="https://claude.ai/artifact/${u}">${t}</a>`;
const block = (k) => { const a = A[k], p = figs[k].panels; return `<section class="card" id="${k}"><h3>${a.n}</h3><p class="hold">먼저 붙드는 것은 ${a.hold}이다.</p>
<div class="txt"><p>${a.why}</p><p>${a.form}</p></div>
<ol class="steps">${p.map((q, i) => `<li>${svg(q)}<span>${i + 1}. ${a.act[i]}</span></li>`).join('')}</ol>
<p class="sub">${a.ex} 하지 않는 것은 ${a.no}이다. ${art(a.url, `#${a.card} 보고서`)}</p></section>`; };
const html = `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>입면 여덟 태도 종합</title>
<meta name="claude:search" content="건축가들이 입면에 접근하는 여덟 태도를 한 장으로 묶은 종합 보고서. 같은 건물 덩어리에 여덟 태도를 세 단계씩 입힌 등각 그림, 벽 단면 비교, 조작 횟수 표로 생각이 조형과 액션 조합이 되는 과정을 보여 준다. 회색과 파랑의 도면 같은 화면.">
<meta name="viewport" content="width=device-width, initial-scale=1">${TOKENS}<style>
:root{--mass:#e3e7ee;--space:#edf0f3;--zone:#c9d8ff;--zline:#2f5bd7;--hatch:#9aa3ae;--line:#3a3f47}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--mass:#343a44;--space:#272b32;--zone:#2b4285;--zline:#8fb0ff;--hatch:#69717d;--line:#b9c0c9}}
:root[data-theme=dark]{--mass:#343a44;--space:#272b32;--zone:#2b4285;--zline:#8fb0ff;--hatch:#69717d;--line:#b9c0c9}
main{max-width:1040px;margin:0 auto;padding:var(--space-8) var(--space-4) var(--space-12);word-break:keep-all;overflow-wrap:anywhere}
main>p,main>ul,main>ol{max-width:720px}p{margin:0 0 var(--space-3)}h2{margin-top:var(--space-12)}h3{margin-bottom:var(--space-2)}a{color:inherit}
.sub,figcaption{font-size:var(--fs-small);color:var(--text-secondary)}.sub{margin:var(--space-3) 0 0}
.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-card);padding:var(--space-4);margin:0 0 var(--space-4)}
.hold{font-weight:500}.txt{display:grid;gap:0 var(--space-6)}svg{display:block;width:100%;height:auto}
.steps{list-style:none;margin:var(--space-2) 0 0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:var(--space-3)}.steps li:nth-child(3){grid-column:1/-1}.steps span{display:block;font-size:var(--fs-small);margin-top:var(--space-1)}
.secs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:var(--space-4)}.secs div{font-size:var(--fs-caption);color:var(--text-secondary)}.secs b{display:block;font-weight:500;font-size:var(--fs-small);color:var(--text)}
.sec .m{fill:var(--mass);stroke:var(--line);stroke-width:.6}.sec .f{fill:var(--line)}.sec .g{fill:var(--zline);stroke:var(--zline);stroke-width:1}.sec .e{fill:var(--zone);stroke:var(--zline);stroke-width:.8}.sec .w{stroke:var(--hatch);stroke-width:.8;stroke-dasharray:3 2}
.key{display:flex;flex-wrap:wrap;gap:var(--space-2) var(--space-4);font-size:var(--fs-small);margin:0 0 var(--space-4)}.key i{display:inline-block;width:12px;height:12px;margin-right:6px;vertical-align:-1px;border:1px solid var(--line)}
.scroll{overflow-x:auto}.mx{border-collapse:collapse;width:100%;font-size:var(--fs-caption);font-variant-numeric:tabular-nums}.mx th{font-weight:400;text-align:left;white-space:nowrap;padding:5px 2px}.mx thead th{text-align:center;color:var(--text-secondary)}.mx td{text-align:center;padding:5px 1px;border:1px solid var(--surface);color:var(--text-secondary)}.mx .grp{color:var(--text-muted);padding-top:var(--space-3);border-bottom:1px solid var(--border)}.mx .hi{background:var(--zone);color:var(--text);font-weight:500}.mx thead span{writing-mode:vertical-rl;text-orientation:upright}@media(min-width:720px){.mx thead span{writing-mode:horizontal-tb}}.mx .z{color:var(--border-strong)}
.flow{list-style:none;padding:0;margin:0 0 var(--space-4);display:grid;gap:var(--space-2)}.flow li{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius);padding:var(--space-3) var(--space-4)}.flow b{display:block;font-weight:500}.flow span{font-size:var(--fs-small);color:var(--text-secondary)}
li{margin-bottom:var(--space-1)}
@media(min-width:720px){.steps{grid-template-columns:repeat(3,1fr)}.steps li:nth-child(3){grid-column:auto}.txt{grid-template-columns:1fr 1fr}.secs{grid-template-columns:repeat(4,minmax(0,1fr))}.card{padding:var(--space-6)}.mx{font-size:var(--fs-small)}.flow{grid-template-columns:repeat(5,1fr)}}
</style></head><body><main>
<h1>건축가는 창을 고르지 않고, 먼저 붙들 것을 고른다</h1>
<p>입면 여덟 장(#187~#194)에 나온 216채를 어휘(#183), 이론(#184), 조작의 엮음(#182)과 묶어 다시 읽었다. 답은 셋이다.</p>
<ol><li>접근: 여덟 태도는 모양의 이름이 아니라 가장 먼저 붙드는 것이 다르다. 선, 거리, 덩어리, 벽의 일, 손, 조각, 창가, 힘이다.</li>
<li>조형: 붙든 것이 벽 둘레에 있는 네 선의 앞뒤를 정하고, 그 앞뒤가 얼굴이 된다.</li>
<li>액션: 조합은 거의 한 문장으로 적힌다. 붙들고, 크게 한 번 만지고, 되풀이하고, 값 하나를 바꾸고, 꼭 필요한 데서만 끊는다.</li></ol>
<h2>같은 덩어리에 여덟 태도를 입히면</h2>
<p>14 × 10 m, 4층짜리 덩어리 하나를 두고 태도마다 세 번만 손을 댔다. 파란 것이 그 단계에서 바뀐 곳이다. 덩어리와 층 높이는 모두 같고 치수는 예시다.</p>
${keys.map(block).join('\n')}
<h2>생각이 조형이 되는 자리는 벽의 앞뒤다</h2>
<p>여덟 태도를 벽 단면으로 자르면 쓰는 재료가 같다. 뼈대, 벽의 바깥 선, 유리, 그리고 바깥에 덧댄 것이다. 무엇을 앞에 두고 얼마나 떼는지만 다르다. 스크린, 투명, 볼륨, 평면, 구조 다섯 장이 따로 조사하고도 이 선들을 나눠 적어야 한다는 같은 말에 닿았다.</p>
<div class="card"><p class="key"><span><i style="background:var(--line)"></i>받치는 것</span><span><i style="background:var(--zline)"></i>유리</span><span><i style="background:var(--zone)"></i>덧대거나 내민 것</span><span><i style="background:var(--mass)"></i>바닥과 벽</span></p>
<div class="secs">${keys.map((k) => `<div>${secSvg(k)}<b>${A[k].n}</b>${secTxt[k]}</div>`).join('')}</div>
<p class="sub">왼쪽이 바깥이다. 점선이 벽의 바깥 선이고, 점선에서 안쪽을 +, 바깥쪽을 −로 적었다. 위 그림과 같은 예시 치수다.</p></div>
<p>거리에도 고비가 있다. 0.3 m 아래는 결로 읽히고, 1.5 m 까지는 그늘이 되고, 그보다 깊으면 사람이 들어가는 방이 된다. 이 경계는 #183 에서 우리가 그은 해석이다.</p>
<h2>액션은 이렇게 조합된다</h2>
<ol class="flow"><li><b>1. 붙든다</b><span>선, 덩어리, 힘, 창가 가운데 하나를 고른다.</span></li><li><b>2. 크게 한 번</b><span>비우기, 파기, 걸기, 둘레로 내기처럼 큰 동사 하나를 쓴다.</span></li><li><b>3. 되풀이한다</b><span>같은 칸이나 같은 조각으로 퍼뜨린다.</span></li><li><b>4. 값 하나를 바꾼다</b><span>폭, 깊이, 간격, 굵기 가운데 하나만 움직인다.</span></li><li><b>5. 필요한 데서 끊는다</b><span>입구, 전망, 손이 닿는 곳에서만 규칙을 깬다.</span></li></ol>
<p>모든 건물이 다섯을 다 쓰지는 않는다. 무거움은 되풀이를 건너뛰는 때가 많고, 표면은 2번보다 3번이 먼저다. 다섯 마디는 건물에서 센 순서가 아니라, 여덟 장을 한 문장으로 읽으려고 우리가 세운 것이다.</p>
<p>우리 말로 옮기면 태도 하나가 매크로 액션 하나다. 그 안에 먼저 붙들 것, 큰 동사, 깊이 범위, 바꿀 값, 끊을 까닭, 하지 않을 것이 들어 있다. 손 하나하나는 앞에서 이야기한 여섯 칸(대상, 자리, 깊이, 되풀이, 변화, 맞춤)으로 적고, 끊을 까닭과 하지 않을 것은 태도에 적는다.</p>
<div class="card"><h3>태도마다 자주 쓰는 손</h3><div class="scroll">${matrix}</div><p class="sub">숫자는 태도마다 27채 가운데 그 손을 쓴 채의 수다. 파란 칸은 네 채 이상이면서 전체 평균의 두 배 가까이(1.85배)나 그보다 많이 쓴 곳이다.</p></div>
<p>매스는 거의 모든 태도가 쓴다. 태도를 가르는 것은 나머지다. 질서는 띠와 벽기둥, 스크린은 겹, 투명과 구조는 뼈대, 표면은 변화, 평면은 겹방이 두드러진다.</p>
<h2>두 태도를 섞을 때</h2>
<p>216채 가운데 202채가 다른 태도를 함께 가졌다. 자주 만나는 짝은 서로 다른 것을 붙든다.</p>
<div class="card"><ol class="steps">${mix.panels.map((p, i) => `<li>${svg(p)}<span>${['스크린과 표면, 22채. 하나는 거리를, 하나는 간격을 정한다.', '무거움과 볼륨, 14채. 하나는 덩어리를, 하나는 파는 손을 정한다.', '구조와 투명, 20채. 뼈대가 받치니 벽을 비울 수 있다.'][i]}</span></li>`).join('')}</ol></div>
<p>반대로 무거움은 스크린과도, 투명과도 한 채씩만 만났다. 무거움은 벽의 두께를 보여 주려 하고, 스크린은 가리려 하고, 투명은 없애려 한다. 같은 자리를 두고 바라는 것이 반대다.</p>
<p>#182 의 가설도 같은 쪽을 가리킨다. 매스에서 지저분함은 조작의 수가 아니라, 받은 것 없이 같은 자리를 다투는 데서 온다고 보았다. 그래서 입면의 조합 규칙으로 이렇게 제안한다. 붙드는 것이 다르면 섞고, 같은 선을 다투면 하나가 다른 하나의 선을 이어받게 한다. 드문 짝을 막자는 뜻은 아니다.</p>
<h2>이론과 맞대어 보면</h2>
<p>#184 의 스물다섯 사람은 세 갈래였다. 같은 규칙이 크기만 바꿔 되풀이된다는 쪽은 질서와 표면에, 두께가 곧 공간이라는 쪽은 무거움과 평면에, 겉과 몸은 따로라는 쪽은 스크린과 투명에 가깝다. 볼륨은 매스의 손이 창까지 내려오는 첫째 갈래에 가깝고, 구조는 어느 하나에 넣기 어렵다. 이 짝짓기는 이번에 새로 한 해석이다.</p>
<h2>아직 조심할 것</h2>
<ul><li>횟수는 에이전트가 자료를 읽고 나눈 것이다. 조작의 순서도 일부는 우리가 세웠다.</li><li>보고서 틀이 조작을 두세 개씩 적게 했으므로, 건물마다 조작 수가 비슷한 것은 발견이 아니다.</li><li>다섯 마디 문장과 섞는 규칙은 이번 종합에서 나온 가설이다. 고르기 화면으로 시험해 보아야 한다.</li><li>그림은 사진과 견주지 못했다. 건물의 치수에는 2차 자료와 어림이 섞여 있고, 등급은 각 보고서에 있다.</li></ul>
<p class="sub">함께 읽은 것: ${art('R2qM9rSk8ZxaddZXXnZZH1', '#182 조작의 엮음')}, ${art('UvqKpBz9vcyuuJx29cuxkh', '#183 입면을 매스 조작으로')}, ${art('VKVx6B9AHaKejNCZkVvVFV', '#184 매스와 입면의 이론')}. 2027-01-01 저녁 회의에서 만들었다. <a href="https://claude.ai/code/session_012YfDubCsmzBzN4gDrqd6Ks">만든 기록</a></p>
</main></body></html>`;
writeFileSync(new URL('./index.html', import.meta.url), html); console.log(html.length);
