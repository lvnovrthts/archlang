// #183 고르는 화면(pick.html). 휴대폰에서 같은 근생 매스에 겉만 바꾼 열 안을 보고 "재밌다 / 그저 그렇다 / 모르겠다"를 누른다.
// #171 의 pick.mjs 를 따랐다: 이름과 조작은 가리고, 면의 기울기로 밝기만 바꾸며 파랑은 쓰지 않는다. 답은 이 기기의 localStorage 에만 남는다.
import { visible, AXON } from './mass.mjs';
import { VARIANTS, SITE } from './variants.mjs';

const f2 = (v) => +v.toFixed(2);
function svgOf(solids, ground) {
  const regs = visible(solids, AXON, { ground });
  const pts = regs.flatMap((r) => r.pts), xs = pts.map((p) => p[0]), ys = pts.map((p) => -p[1]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const body = regs.map((r) => {
    const d = r.pts.map(([x, y]) => `${f2(x)},${f2(-y)}`).join(' ');
    if (r.f.tone === 'ground') return `<polygon points="${d}" fill="none" stroke="#7B828C" stroke-width=".08" stroke-dasharray=".5 .35"/>`;
    const n = r.f.n, t = Math.max(0, Math.min(1, 0.42 + 0.5 * n[2] - 0.3 * n[0] - 0.02 * n[1])), L = 72 + t * 25;
    return `<polygon points="${d}" fill="oklch(${L.toFixed(1)}% 0.012 255)" stroke="#23272D" stroke-width=".07" stroke-linejoin="round"/>`;
  }).join('');
  return `<svg viewBox="${f2(x0)} ${f2(y0)} ${f2(x1 - x0)} ${f2(y1 - y0)}" role="img">${body}</svg>`;
}
// 화면 차례(고정): 안 번호가 얕은 것부터 깊은 것으로 읽히지 않게 섞었다
export const ORDER = [6, 2, 9, 4, 1, 7, 10, 3, 8, 5];

export function pickHtml() {
  const base = VARIANTS[0];
  const cards = ORDER.map((id, i) => `<section class="card" data-id="${id}"><div class="no">${i + 1}</div>${svgOf(VARIANTS[id].solids(), SITE)}<div class="btns"><button data-v="재밌다">재밌다</button><button data-v="그저">그저 그렇다</button><button data-v="모름">모르겠다</button></div></section>`).join('\n');
  const map = JSON.stringify(Object.fromEntries(ORDER.map((id, i) => [i + 1, id])));
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>#183 겉 고르기: 매스는 같은데 재밌는 것</title>
<style>
:root{--bg:#F4F6F8;--card:#fff;--ink:#14161A;--sub:#575D66;--line:#D5D9DF;--on:#1F2937}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:'Noto Sans KR','Noto Sans CJK KR',system-ui,sans-serif;line-height:1.5}
header{padding:16px 16px 4px;max-width:900px;margin:0 auto}h1{font-size:19px;margin:0 0 6px}p{margin:0 0 8px;color:var(--sub);font-size:14.5px;word-break:keep-all}
.ref{background:var(--card);border-radius:14px;padding:8px 12px;margin:8px 0}.ref b{font-size:14px;color:var(--sub)}
main{display:grid;grid-template-columns:1fr;gap:12px;padding:8px 12px 120px;max-width:900px;margin:0 auto}
@media(min-width:620px){main{grid-template-columns:1fr 1fr}}
.card{background:var(--card);border-radius:14px;padding:10px 12px 12px;position:relative;border:2px solid transparent}
.card.재밌다{border-color:#2E7D5B}.card.그저{border-color:#9AA1AB}.card.모름{border-color:#C9A227}
.no{position:absolute;top:8px;left:12px;font-weight:700;font-size:17px;color:var(--sub)}
svg{width:100%;height:250px;display:block}.ref svg{height:170px}
.btns{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}
button{font:inherit;font-size:15px;padding:10px 4px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink)}
button.on{background:var(--on);color:#fff;border-color:var(--on)}
footer{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid var(--line);padding:10px 12px;display:flex;gap:8px;align-items:center}
footer span{flex:1;font-size:14px;color:var(--sub)}footer button{flex:none;padding:10px 14px}
</style></head><body>
<header><h1>매스는 같은데, 어느 것이 재밌나</h1>
<p>#172 의 평범한 근생(땅 284 m², 4층) 하나를 고정하고 길 쪽 겉만 바꾼 열 안이다. 어떤 조작인지는 가렸다. 처음 본 느낌대로 하나씩 눌러 주세요.</p>
<div class="ref"><b>기준: 아무것도 안 한 매스</b>${svgOf(base.solids(), SITE)}</div>
<p>답은 이 휴대폰에만 남는다. 다 누르면 아래 "답 복사"로 글을 복사해 회의에 붙인다. 안 번호와 조작은 보고서 표 6.</p></header>
<main>
${cards}
</main>
<footer><span id="cnt">0 / ${ORDER.length}</span><button id="copy">답 복사</button><button id="reset">지우기</button></footer>
<script>
const KEY='archlang-183-pick',MAP=${map};
const st=JSON.parse(localStorage.getItem(KEY)||'{}');
const cards=[...document.querySelectorAll('.card')];
function paint(){cards.forEach((c,i)=>{const v=st[i+1];c.className='card'+(v?' '+v:'');c.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));});document.getElementById('cnt').textContent=Object.keys(st).length+' / '+cards.length;}
cards.forEach((c,i)=>c.querySelectorAll('button').forEach(b=>b.onclick=()=>{st[i+1]=b.dataset.v;localStorage.setItem(KEY,JSON.stringify(st));paint();}));
document.getElementById('copy').onclick=async()=>{const t='#183 겉 고르기 (화면 번호 → 안 번호: 답)\\n'+cards.map((c,i)=>(i+1)+' → 안 '+MAP[i+1]+': '+(st[i+1]||'안 누름')).join('\\n');try{await navigator.clipboard.writeText(t);alert('복사했다');}catch(e){prompt('아래 글을 복사하세요',t);}};
document.getElementById('reset').onclick=()=>{if(confirm('답을 모두 지울까요?')){for(const k in st)delete st[k];localStorage.removeItem(KEY);paint();}};
paint();
</script></body></html>
`;
}
