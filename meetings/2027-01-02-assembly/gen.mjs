// 1/2 조립 회의 종합: #196 관계 그래프와 #197 층위의 맞물림을 겹치고, #202 의 일곱 집을 잇는다.
// 입력: #196 actions.json(경로를 첫 인자로 줄 수 있다), plans.json(#202 F12~F14 의 SVG). 출력: index.html
import { readFileSync, writeFileSync } from 'node:fs';
const here = (p) => new URL(p, import.meta.url);
const A = JSON.parse(readFileSync(process.argv[2] ?? here('../../research/reports/2027-01-02-action-relation-graph/actions.json'), 'utf8')).actions;
const plans = JSON.parse(readFileSync(here('./plans.json'), 'utf8'));
const L = ['대지', '매스', '구조', '평면', '단면', '입면', '기물'];
// #197 표 2: 이 건물에서 함께 쓰는 자리. 없는 짝 셋(대지–구조, 구조–기물, 단면–기물)은 뺀다
const MEET = { '대지매스': '땅', '대지평면': '옆마당', '대지단면': '높이 10 m 선', '대지입면': '북쪽 벽면', '대지기물': '앞마당', '매스구조': '기둥 줄', '매스평면': '코어 자리', '매스단면': '물러난 윗면', '매스입면': '벽면', '매스기물': '앞마당', '구조평면': '기둥 줄', '구조단면': '바닥 끝', '구조입면': '벽면의 구간', '평면단면': '코어 자리', '평면입면': '벽면의 구간', '평면기물': '방', '단면입면': '층 띠', '입면기물': '창가' };
const takes = (a) => a.takes.flatMap(([p]) => [].concat(p));
const gives = {};
for (const a of A) for (const b of A) if (a.layer !== b.layer && a.gives.some((g) => takes(b).includes(g))) gives[[a.layer, b.layer].sort((x, y) => L.indexOf(x) - L.indexOf(y)).join('')] = 1;
const miss = Object.keys(MEET).filter((k) => !gives[k]), both = Object.keys(MEET).filter((k) => gives[k]);
console.log('넘겨주는 선이 있는 짝', Object.keys(gives).length, '/ 둘 다', both.length, '/ 맞물리는데 선이 없는 짝', miss);
if (miss.join() !== '대지단면,대지입면,매스평면,평면입면') throw new Error('본문과 셈이 다르다');

// 그림 1: 일곱 층위
const pos = L.map((_, i) => { const t = -Math.PI / 2 + (i * 2 * Math.PI) / 7; return [200 + 142 * Math.cos(t), 178 + 142 * Math.sin(t)]; });
const at = (n) => pos[L.indexOf(n)];
const seg = (k, c) => { const [p, q] = [at(k.slice(0, 2)), at(k.slice(2))]; return `<line x1="${p[0].toFixed(1)}" y1="${p[1].toFixed(1)}" x2="${q[0].toFixed(1)}" y2="${q[1].toFixed(1)}" class="${c}"/>`; };
const ring = `<svg viewBox="0 0 400 352" role="img" aria-label="층위 일곱의 맞물림과 넘겨주는 선">${both.map((k) => seg(k, 'thin')).join('')}${miss.map((k) => seg(k, 'gap')).join('')}${L.map((n) => { const [x, y] = at(n); return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="25" class="${n === '평면' ? 'node on' : 'node'}"/><text x="${x.toFixed(1)}" y="${(y + 5).toFixed(1)}" text-anchor="middle" class="nt">${n}</text>`; }).join('')}</svg>`;

// 띠 그림: [시작, 끝, 이름, 종류]
const strip = (len, parts, marks, label) => { const s = 340 / len, X = (v) => (10 + v * s).toFixed(1); return `<svg viewBox="0 0 360 74" role="img" aria-label="${label}"><rect x="10" y="14" width="340" height="32" class="base"/>${parts.map(([a, b, n, c]) => `<rect x="${X(a)}" y="14" width="${((b - a) * s).toFixed(1)}" height="32" class="${c}"/>${n ? `<text x="${X((a + b) / 2)}" y="35" text-anchor="middle" class="st">${n}</text>` : ''}`).join('')}${marks.map(([v, n, c = '', an = 'middle']) => `<line x1="${X(v)}" x2="${X(v)}" y1="8" y2="52" class="mk ${c}"/><text x="${X(v)}" y="66" text-anchor="${an}" class="sm ${c}">${n}</text>`).join('')}</svg>`; };
const core = [
  ['매스를 먼저 정하면', strip(20, [[0, 5.9, '앞마당', 'yard'], [6.2, 9.8, '침실', 'room'], [9.8, 15, '코어', 'bad']], [[14.7, '4층이 설 수 있는 끝', 'r']], '매스 먼저'), '코어가 0.3 m 모자라 4층에 들어가지 않는다.'],
  ['코어를 먼저 북쪽에 붙이면', strip(20, [[0, 2.4, '2.4', 'bad'], [2.7, 9.5, '', 'room'], [9.5, 14.7, '코어', 'core']], [[5, '주차에 필요한 깊이 5.0', 'r', 'start'], [14.7, '4층 끝']], '코어 먼저'), '건물이 남쪽으로 밀려 주차가 들어가지 않는다.'],
  ['주차를 먼저 정하면', strip(20, [[0, 5, '주차', 'yard'], [5.3, 8.9, '침실', 'room'], [8.9, 14.1, '코어', 'core'], [14.1, 14.7, '', 'free']], [[14.7, '4층 끝']], '주차 먼저'), '코어가 움직일 자리가 0.6 m 남는다.'],
];
const wall = [
  ['창을 먼저 정하면', strip(12, [[4.2, 6.6, '거실 창', 'core'], [3.05, 3.55, '', 'col'], [7.25, 7.75, '', 'col']], [[3.3, '칸막이·기둥'], [7.5, '칸막이·기둥']], '창 먼저'), '기둥은 칸막이 선 위나 오른쪽(8.1~9 m)에 설 수 있다.'],
  ['기둥을 먼저 정하면', strip(12, [[3.375, 5.75, '창 자리', 'bad'], [5.75, 6.25, '', 'col']], [[3.3, '칸막이', 'r'], [6, '기둥']], '기둥 먼저'), '칸막이를 3.3 m 에 두는 순간 창 자리가 0.2 m 모자란다.'],
];
const rows = (r) => r.map(([h, s, t]) => `<div class="row"><b>${h}</b>${s}<span>${t}</span></div>`).join('');

const P = [
  ['가 방', '방', '방 하나하나', '칸', '방마다 벽 선을 갖는다', '섬기는 띠가 방 사이를 가른다'],
  ['나 칸', '칸', '같은 칸과 대칭축', '팔라디오', '축 끝에 문과 창이 놓인다', '기둥 줄과 그대로 맞는다'],
  ['다 벽', '벽', '놓인 벽과 심', '미스', '둘레가 유리로 남는다', '코어가 한가운데로 온다'],
  ['라 길', '길', '걷는 길과 긴 창', '르 코르뷔지에', '남쪽 벽 전체가 긴 창이 된다', '덩어리가 길쭉해진다'],
  ['마 몸과 가구', '몸과 가구', '몸의 움직임과 붙박이', '그레이', '앉는 자리마다 창이 온다', '벽이 줄어 기둥이 자유롭다'],
  ['바 빈 곳', '빈 곳', '비운 마당', '승효상, 알토', '마당 쪽 벽이 얼굴이 된다', '덩어리가 ㄱ자로 꺾인다'],
  ['사 사이', '사이', '방과 방의 틈', '반 에이크, 니시자와', '상자마다 네 면이 생긴다', '덩어리가 여럿으로 나뉜다'],
];
const crop = { '가 방': '10 58 232 218', '나 칸': '10 8 240 262', '다 벽': '4 60 272 210', '바 빈 곳': '30 44 376 345', '사 사이': '28 14 370 430' };
const css = readFileSync(here('../2027-01-01-facade-synthesis/index.html'), 'utf8').match(/<style>[\s\S]*?<\/style>/)[0];
const art = (id, t) => `<a href="https://claude.ai/artifact/${id}">${t}</a>`;
writeFileSync(here('./index.html'), `<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>평면이 아직 따로 논다</title>
<meta name="claude:search" content="액션의 관계 그래프와 작은 상가주택의 층위 맞물림을 겹쳐, 평면이 매스와 입면에 이어지지 않은 곳을 찾은 종합 보고서. 일곱 층위를 이은 그림, 차례를 바꿀 때 남는 범위의 띠 그림, 같은 집의 평면 일곱 가지가 있다. 회색과 파랑의 도면 같은 화면.">
<meta name="viewport" content="width=device-width, initial-scale=1"><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500&display=swap" rel="stylesheet">
${css}<style>
:root{--zone:#c9d8ff;--zline:#2f5bd7;--room:#e3e7ee;--line:#3a3f47;--red:#b23a34;--redbg:#f6d5d2;--fig-cut-fill:#c9d0dc;--fig-accent:#2f5bd7;--fig-accent-bg:#e4ebff;--fig-mass:#e3e7ee}
@media (prefers-color-scheme:dark){:root:not([data-theme=light]){--zone:#2b4285;--zline:#8fb0ff;--room:#343a44;--line:#b9c0c9;--red:#e37a72;--redbg:#5a2a26;--fig-cut-fill:#4a515c;--fig-accent:#8fb0ff;--fig-accent-bg:#22305a;--fig-mass:#343a44}}
:root[data-theme=dark]{--zone:#2b4285;--zline:#8fb0ff;--room:#343a44;--line:#b9c0c9;--red:#e37a72;--redbg:#5a2a26;--fig-cut-fill:#4a515c;--fig-accent:#8fb0ff;--fig-accent-bg:#22305a;--fig-mass:#343a44}
main{max-width:960px;margin:0 auto;padding:var(--space-8) var(--space-4) var(--space-12);word-break:keep-all;overflow-wrap:anywhere}main>p,main>ol,main>ul{max-width:700px}p{margin:0 0 var(--space-3)}h2{margin-top:var(--space-12)}a{color:inherit}li{margin-bottom:var(--space-1)}
.card{background:var(--surface);border:1px solid var(--border);border-radius:var(--radius-card);padding:var(--space-4);margin:0 0 var(--space-4)}svg{display:block;width:100%;height:auto}.sub{font-size:var(--fs-small);color:var(--text-secondary);margin:var(--space-3) 0 0}
.ring{max-width:520px;margin:0 auto}.thin{stroke:var(--border-strong);stroke-width:1.5}.gap{stroke:var(--red);stroke-width:4;stroke-dasharray:9 6}.node{fill:var(--surface);stroke:var(--line);stroke-width:1.5}.node.on{fill:var(--redbg);stroke:var(--red)}.nt{font:500 15px var(--font-sans);fill:var(--text)}
.two{display:grid;gap:var(--space-4)}.row{margin-bottom:var(--space-4)}.row b{font-weight:500}.row span{font-size:var(--fs-small);color:var(--text-secondary)}
.base{fill:var(--surface-2)}.yard{fill:none;stroke:var(--border-strong)}.room{fill:var(--room)}.core{fill:var(--zone)}.bad{fill:var(--redbg)}.free{fill:none;stroke:var(--zline);stroke-dasharray:2 2}.col{fill:var(--line)}.st{font:400 12px var(--font-sans);fill:var(--text)}.sm{font:400 11.5px var(--font-sans);fill:var(--text-secondary)}.sm.r{fill:var(--red)}.mk{stroke:var(--text-muted);stroke-width:1}.mk.r{stroke:var(--red);stroke-width:2}
.plans{display:grid;grid-template-columns:1fr;gap:var(--space-4)}.plans .card{margin:0}.plans h3{margin:0 0 var(--space-1)}.plans dl{margin:var(--space-2) 0 0;font-size:var(--fs-small);display:grid;grid-template-columns:auto 1fr;gap:2px var(--space-3)}.plans dt{color:var(--text-secondary)}.plans dd{margin:0}.plans svg{max-height:300px}
.fig-label,.fig-text,.fig-text-s,.fig-text-l{font-family:var(--font-sans);font-size:12px;fill:var(--text-secondary);paint-order:stroke;stroke:var(--surface);stroke-width:3px;stroke-linejoin:round}.fig-dim,.fig-scale{display:none}.big text{font-size:16px}.plans+p{margin-top:var(--space-6)}
@media(min-width:720px){.two{grid-template-columns:1fr 1fr}.plans{grid-template-columns:1fr 1fr}.card{padding:var(--space-6)}}
</style></head><body><main>
<h1>평면이 아직 따로 논다</h1>
<p>액션끼리의 관계를 계산한 카드(#196)와 작은 상가주택 하나를 실제로 풀어 본 카드(#197)를 겹쳤다. 층위들이 서로 맞물리는지, 끊긴 곳은 어디인지 보려는 것이다.</p>
<ol><li>실제 건물에서 맞물리는 층위의 짝은 열여덟이다. 그 가운데 열넷은 액션만 적어도 관계가 계산된다.</li><li>나머지 넷은 맞물리는데도 이어지지 않는다. 평면과 매스, 평면과 입면, 대지와 단면, 대지와 입면이다.</li><li>정하는 차례를 바꿔 본 네 자리 가운데 셋이 이 끊긴 짝에 있다. 가장 세게 부딪치는 곳을 아직 적지 못한다는 뜻이다.</li></ol>
<h2>끊긴 짝 넷</h2>
<div class="card"><div class="ring">${ring}</div><p class="sub">회색 선은 실제로 맞물리고 관계도 계산되는 짝이다. 빨간 점선은 맞물리는데 자리를 넘겨주는 액션이 없는 짝이다. 대지에서 단면과 입면으로 가는 둘은 높이와 이웃 쪽 벽을 정하는 법규라서, 법규를 자리로 적으면 이어질 수 있다. 평면의 둘은 그렇지 않다.</p></div>
<h2>부딪치면 이렇게 된다</h2>
<p>아래는 15 × 20 m 땅의 4층 상가주택이다. 무엇을 먼저 정하느냐에 따라 뒤에 오는 것이 설 자리가 사라진다.</p>
<div class="two"><div class="card"><h3>평면과 매스: 코어 자리</h3><p class="sub" style="margin:0 0 16px">남쪽 길(왼쪽)에서 북쪽 이웃(오른쪽)까지 20 m 를 자른 띠</p>${rows(core)}</div>
<div class="card"><h3>평면과 입면: 창이 놓일 벽</h3><p class="sub" style="margin:0 0 16px">3층 남쪽 벽 12 m</p>${rows(wall)}<p>어느 쪽이 옳은 차례라는 뜻은 아니다. 두 층위가 같은 자리를 함께 바라고 있다는 것을 알아야, 막혔을 때 누가 비킬지 물을 수 있다.</p></div></div>
<h2>왜 끊겼나</h2>
<p>지금 액션은 매스가 자리를 내놓고 나머지가 받는 쪽으로 적혀 있다. 평면은 층을 나눈 바닥을 받아서 방을 놓고, 매스나 입면에는 아무것도 돌려주지 않는다. 그래서 평면에서 시작하는 설계를 적을 수 없다. 두 가지가 모자란다.</p>
<ol><li><b>관계의 종류가 하나뿐이다.</b> "넘겨준다"만 있고 "같은 자리를 함께 쓴다"가 없다. 코어 자리와 창이 놓일 벽은 한쪽이 주는 것이 아니라 둘이 나눠 쓰는 자리다.</li><li><b>평면이 내놓는 자리가 적다.</b> 방, 벽 선, 문 자리, 복도뿐이다.</li></ol>
<h2>평면이 내놓을 수 있는 것</h2>
<p>평면 카드(#202)는 방과 가구와 바라는 것이 같은 집을 일곱 가지로 풀었다. 건축가가 먼저 붙드는 것이 다르면 입면과 매스에 돌려주는 것도 달라진다. 입면과 매스 줄은 이번에 그림을 보고 붙인 해석이다.</p>
<div class="plans">${P.map(([k, n, h, who, e, m]) => `<div class="card${/바|사|라|마/.test(k[0]) ? ' big' : ''}"><h3>${n}</h3>${crop[k] ? plans[k].replace(/viewBox="[^"]*"/, `viewBox="${crop[k]}"`) : plans[k]}<dl><dt>붙드는 것</dt><dd>${h} (${who})</dd><dt>입면에</dt><dd>${e}</dd><dt>매스에</dt><dd>${m}</dd></dl></div>`).join('')}</div>
<p>단면 카드(#201)도 같은 쪽을 가리킨다. 아홉 채 가운데 여덟 채가 매스의 중간 높이, 곧 턱과 뜰과 틈과 비탈에서도 자리를 받았다. 층위가 만나는 곳은 맨 아래와 맨 위만이 아니다.</p>
<h2>그래서 정할 것</h2>
<ul><li>관계를 둘로 나눈다. <b>넘겨준다</b>와 <b>함께 쓴다</b>. 함께 쓰는 자리에는 범위(몇 m 에서 몇 m)와 성질(방향, 높이, 볕)을 단다.</li><li>평면의 액션에 내놓는 자리를 더한다. 안마당, 방 사이의 틈, 긴 창이 놓일 벽, 코어 자리부터 시작한다.</li><li>그다음 같은 건물로 다시 겹쳐, 빨간 선 넷이 사라지는지 본다.</li></ul>
<h2>조심할 것</h2>
<ul><li>상가주택은 가정한 건물 하나다. 다른 쓰임이면 맞물리는 짝과 끊긴 곳이 달라질 수 있다.</li><li>액션 40개의 칸은 에이전트가 채웠다. 선이 없다는 것은 건축에서 관계가 없다는 뜻이 아니라, 지금 적은 것에서 나오지 않는다는 뜻이다.</li><li>#196 은 코어 놓기를 구조에, #197 은 평면에 두었다. 코어를 평면의 일로 보느냐에 따라 평면과 매스 사이의 선이 달라진다.</li><li>주차 칸, 코어, 층 높이 일부는 어림이다. 법규 값은 법령 사본을 거친 것이다.</li></ul>
<p class="sub">함께 읽은 것: ${art('4ahAe3QyPvsvwuTTc1FUDR', '#196 관계 그래프')}, ${art('AEeLNMseqeMUEuhCxhnWM4', '#197 층위의 맞물림')}, ${art('2VDrem2PA8uTyem2zTWqze', '#201 단면 ②')}, ${art('9b3emz3bw9pVax9NzWEYvR', '#202 평면 ①')}. 2027-01-02 조립 회의에서 만들었다. <a href="https://claude.ai/code/session_012YfDubzK1hzf1EJm4PVLyV">만든 기록</a></p>
</main></body></html>`);
