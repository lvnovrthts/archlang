// #133 직접 돌려 보는 화면(play.html) 생성. 외부 파일 없이 혼자 열린다(three.js 도 쓰지 않는다, 순수 SVG).
// trees.mjs, draw.mjs, 회의의 tree.js 를 그대로 붙여 넣는다. 배색은 #131 프리셋 셋(먹, 파스텔 면, 분홍 단면)의 값을 나무에 맞게 옮겼다.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const strip = (s) => s.replace(/^import .*$/gm, '').replace(/^export \{[^}]*\};?$/gm, '').replace(/^export /gm, '');

export function playHtml(DIR, PICKS) {
  const code = [readFileSync(join(DIR, '../../cases/viewer-sketch/tree.js'), 'utf8'), strip(readFileSync(join(DIR, 'trees.mjs'), 'utf8')), strip(readFileSync(join(DIR, 'draw.mjs'), 'utf8'))].join('\n');
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>#133 나무 고르기: 직접 돌려 보기</title>
<style>
body{margin:0;padding:14px;font:14px/1.5 -apple-system,'Apple SD Gothic Neo','Noto Sans KR',sans-serif;background:#ECEFF2;color:#14161A}
h1{font-size:18px;margin:0 0 4px} p{margin:0 0 8px;color:#575D66}
.bar{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 8px;align-items:center} .bar b{font-weight:600;margin-right:2px}
button{font:inherit;padding:5px 10px;border:1px solid #CBD2D9;background:#fff;border-radius:6px;cursor:pointer;min-width:34px}
button[aria-pressed=true]{background:#14161A;color:#fff;border-color:#14161A}
select{font:inherit;padding:4px}
.views{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:8px}
figure{margin:0;background:#fff;border:1px solid #DEE3E8;padding:6px} figcaption{font-size:12px;color:#7B828C}
svg{width:100%;height:auto;display:block}
#info{font-size:12px;color:#575D66;margin:6px 0} table{border-collapse:collapse;font-size:12px;background:#fff} td,th{border:1px solid #DEE3E8;padding:3px 6px;text-align:right}
</style></head><body>
<h1>#133 나무 고르기: 직접 돌려 보기</h1>
<p>회의 스케치의 집(10 × 6 m) 옆 세 자리에 같은 방식의 나무를 심었다. 번호는 보고서 그림 5~7 의 번호와 같다. 남동쪽 큰 나무는 낙엽교목, 북쪽 두 그루는 상록교목으로 크기를 넣었다(#123 의 어림). 겨울에는 낙엽교목만 잎이 진다.</p>
<div class="bar" id="picks"><b>번호</b></div>
<div class="bar"><b>방식</b><select id="m"></select><b>그리는 법</b><select id="s"></select></div>
<div class="bar"><b>씨앗</b><button id="sd-">−</button><span id="sd">3</span><button id="sd+">+</button>
<b>크기</b><button id="plant">심을 때</button><button id="mature">자란 뒤</button>
<b>계절</b><button id="summer">여름</button><button id="winter">겨울</button>
<b>배색</b><select id="pal"><option value="0">먹</option><option value="1">파스텔 면</option><option value="2">분홍 단면</option></select></div>
<div id="info"></div>
<div class="views"><figure><div id="v-elev"></div><figcaption>남쪽 입면 · 그림자 왼쪽 위 45°</figcaption></figure><figure><div id="v-plan"></div><figcaption>평면 · 해는 남서쪽, 그림자 길이 0.5</figcaption></figure><figure><div id="v-axon"></div><figcaption>남서쪽에서 본 축측 · 그림자는 땅에만</figcaption></figure></div>
<p style="margin-top:10px"><button id="bench">이 기기에서 비용 재기</button></p><div id="cost"></div>
<script>
${code}
const PICKS = ${JSON.stringify(PICKS)};
// #131 프리셋(먹, 파스텔 면, 분홍 단면)의 바탕·선·그림자 값 + 나무 면 색(우리가 고른 값)
const PAL = [
  { paper: '#FFFFFF', ink: '#000000', edge: '#2B2B2B', faint: '#9AA0A6', face: '#FFFFFF', leaf: '#EEF1EC', shadow: ['#000000', 0.16] },
  { paper: '#F7F5F0', ink: '#1E1E1E', edge: '#55524D', faint: '#A39E95', face: '#F1D3CB', leaf: '#E1E9D0', shadow: ['#4E4A66', 0.18] },
  { paper: '#FBF8F2', ink: '#5A2A27', edge: '#6B5B57', faint: '#B5A39E', face: '#FBF8F2', leaf: '#E4E8DA', shadow: ['#5E6E88', 0.26] },
];
const SIZES = { plant: [{ H: 3.5, W: 1.5, B: 1.6 }, { H: 3.0, W: 1.5, B: 1.4 }, { H: 3.0, W: 1.5, B: 1.4 }], mature: [{ H: 12, W: 10, B: 2.8 }, { H: 8, W: 5, B: 2.5 }, { H: 8, W: 5, B: 2.5 }] };
const ORDER = ['grid', 'mass', 'space', 'zone', 'ghost', 'beyond', 'opening', 'cut', 'axis', 'accent', 'note'];
const st = { m: 'A', s: 2, seed: 3, size: 'mature', season: 'summer', pal: 0 };
const $ = (id) => document.getElementById(id);
function svgOf(shapes, pal, pad = 0.6) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const s of shapes) for (const p of s.points || (s.at ? [[s.at[0] - (s.r || 0), s.at[1] - (s.r || 0)], [s.at[0] + (s.r || 0), s.at[1] + (s.r || 0)]] : [])) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
  const k = 40, W = (x1 - x0 + 2 * pad) * k, H = (y1 - y0 + 2 * pad) * k, X = (x) => ((x - x0 + pad) * k).toFixed(1), Y = (y) => ((y1 - y + pad) * k).toFixed(1);
  const sty = (s) => ({ mass: 'fill:' + pal.shadow[0] + ';stroke:none', space: 'fill:' + (s.tree ? pal.leaf : pal.face) + ';stroke:none', beyond: 'fill:none;stroke:' + pal.edge + ';stroke-width:' + (s.tree ? 0.9 : 1.3), note: 'fill:none;stroke:' + pal.faint + ';stroke-width:0.6', cut: 'fill:none;stroke:' + pal.ink + ';stroke-width:2.4', opening: 'fill:none;stroke:' + pal.edge + ';stroke-width:0.7', ghost: 'fill:none;stroke:' + pal.faint + ';stroke-width:0.7;stroke-dasharray:4 3' }[s.role] || 'fill:none;stroke:#000');
  const shadow = shapes.filter((s) => s.role === 'mass'), rest = shapes.filter((s) => s.role !== 'mass');
  const one = (s) => {
    if (s.kind === 'circle') return '<circle cx="' + X(s.at[0]) + '" cy="' + Y(s.at[1]) + '" r="' + (s.r * k).toFixed(1) + '" style="' + sty(s) + '"/>';
    if (s.kind === 'polygon' || s.kind === 'polyline') return '<' + s.kind + ' points="' + s.points.map(([x, y]) => X(x) + ',' + Y(y)).join(' ') + '" style="' + sty(s) + '" stroke-linejoin="round" stroke-linecap="round"/>';
    return '';
  };
  // 그림자는 한 묶음으로 칠해 겹친 곳이 진해지지 않게 한다
  const shade = '<g opacity="' + pal.shadow[1] + '">' + shadow.map(one).join('') + '</g>';
  const out = shade + rest.map((s, i) => [s, i]).sort((a, b) => ORDER.indexOf(a[0].role) - ORDER.indexOf(b[0].role) || a[1] - b[1]).map(([s]) => {
    if (s.kind === 'circle') return '<circle cx="' + X(s.at[0]) + '" cy="' + Y(s.at[1]) + '" r="' + (s.r * k).toFixed(1) + '" style="' + sty(s) + '"/>';
    if (s.kind === 'polygon' || s.kind === 'polyline') return '<' + s.kind + ' points="' + s.points.map(([x, y]) => X(x) + ',' + Y(y)).join(' ') + '" style="' + sty(s) + '" stroke-linejoin="round" stroke-linecap="round"/>';
    return '';
  }).join('');
  return '<svg viewBox="0 0 ' + W.toFixed(0) + ' ' + H.toFixed(0) + '" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="' + pal.paper + '"/>' + out + '</svg>';
}
function trees() {
  const t0 = performance.now();
  const ts = SKETCH_TREES.map((T, i) => makeTree(st.m, SIZES[st.size][i], st.seed + i * 7, growTree));
  return { ts, ms: performance.now() - t0 };
}
function render() {
  const { ts, ms } = trees(), pal = PAL[st.pal];
  const clip = [-6, -6, 18, 16];
  for (const v of ['elev', 'plan', 'axon']) {
    const house = houseShapes(v, clip), sh = [];
    // 계절: 겨울이면 낙엽교목(첫째)은 가지만
    const boxes = v === 'plan' ? [] : HOUSE.boxes;
    ts.forEach((t, i) => { const T = { ...SIZES[st.size][i], o: SKETCH_TREES[i].o }; const sId = st.season === 'winter' && i === 0 ? 1 : st.s; if (!(st.season === 'winter' && i === 0)) sh.push(...treeShadow(t, T.o, v, T, HOUSE, clip)); sh.push(...STYLES.find((s) => s.id === sId).draw(t, T.o, v, boxes, T).map((s) => ({ ...s, tree: true }))); });
    $('v-' + v).innerHTML = svgOf([...house, ...sh], pal);
  }
  const tri = ts.reduce((a, t) => a + triangles(t), 0);
  $('info').textContent = METHODS.find((m) => m.id === st.m).name + ' × ' + STYLES.find((s) => s.id === st.s).name + ' · 씨앗 ' + st.seed + ' · 세 그루 만드는 데 ' + ms.toFixed(1) + ' ms · 3D 로 만들면 삼각형 ' + tri.toLocaleString() + ' 개(잎 판 포함)';
  $('sd').textContent = st.seed;
  document.querySelectorAll('#picks button').forEach((b) => b.setAttribute('aria-pressed', PICKS[b.dataset.i].m === st.m && PICKS[b.dataset.i].s === st.s));
  for (const [id, on] of [['plant', st.size === 'plant'], ['mature', st.size === 'mature'], ['summer', st.season === 'summer'], ['winter', st.season === 'winter']]) $(id).setAttribute('aria-pressed', on);
  $('m').value = st.m; $('s').value = st.s;
}
PICKS.forEach((p, i) => { const b = document.createElement('button'); b.textContent = p.n; b.dataset.i = i; b.onclick = () => { st.m = p.m; st.s = p.s; render(); }; $('picks').appendChild(b); });
for (const m of METHODS) $('m').insertAdjacentHTML('beforeend', '<option value="' + m.id + '">' + m.id + ' ' + m.name + '</option>');
for (const s of STYLES) $('s').insertAdjacentHTML('beforeend', '<option value="' + s.id + '">' + s.id + ' ' + s.name + '</option>');
$('m').onchange = (e) => { st.m = e.target.value; render(); }; $('s').onchange = (e) => { st.s = +e.target.value; render(); };
$('sd-').onclick = () => { st.seed = Math.max(1, st.seed - 1); render(); }; $('sd+').onclick = () => { st.seed++; render(); };
$('plant').onclick = () => { st.size = 'plant'; render(); }; $('mature').onclick = () => { st.size = 'mature'; render(); };
$('summer').onclick = () => { st.season = 'summer'; render(); }; $('winter').onclick = () => { st.season = 'winter'; render(); };
$('pal').onchange = (e) => { st.pal = +e.target.value; render(); };
// 비용: 방식마다 자란 뒤 크기(12 × 10) 한 그루를 아홉 번 만들어 가운데 값, 그리고 씨앗이 다른 쉰 그루
window.bench = function () {
  const rows = [];
  for (const m of METHODS) {
    const t = []; for (let i = 0; i < 9; i++) { const a = performance.now(); makeTree(m.id, SIZES.mature[0], 100 + i, growTree); t.push(performance.now() - a); }
    t.sort((a, b) => a - b); const a = performance.now(); for (let i = 0; i < 50; i++) makeTree(m.id, SIZES.mature[0], 200 + i, growTree); rows.push({ id: m.id, med: +t[4].toFixed(1), fifty: Math.round(performance.now() - a) });
  }
  $('cost').innerHTML = '<table><tr><th>방식</th><th>한 그루(ms, 가운데 값)</th><th>쉰 그루(ms)</th></tr>' + rows.map((r) => '<tr><td>' + r.id + '</td><td>' + r.med + '</td><td>' + r.fifty + '</td></tr>').join('') + '</table><p>' + navigator.userAgent + '</p>';
  return rows;
};
$('bench').onclick = () => window.bench();
render();
</script>
</body></html>
`;
}
