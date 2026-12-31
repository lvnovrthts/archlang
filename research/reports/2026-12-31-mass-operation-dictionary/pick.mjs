// #171 고르는 화면(pick.html). 휴대폰에서 열여섯 안을 하나씩 보고 "예쁘다 / 못생겼다 / 모르겠다"를 누른다.
// 이름과 규칙은 가린다(12-29 #162 의 이름 가린 화면처럼). 답은 이 기기의 localStorage 에만 남고, 아래 단추로 글을 복사해 회의에 붙인다.
// 그림은 12-29 회의 스케치(status/daily/2026-12-29/sketch/mass-ops.mjs)와 같은 색칠: 면의 기울기로 밝기만 바꾸고 파랑은 쓰지 않는다.
import { visible, AXON } from './mass.mjs';

const f2 = (v) => +v.toFixed(2);
function svgOf(solids, ground) {
  const regs = visible(solids, AXON, { ground });
  const pts = regs.flatMap((r) => r.pts), xs = pts.map((p) => p[0]), ys = pts.map((p) => -p[1]);
  const x0 = Math.min(...xs) - 1, x1 = Math.max(...xs) + 1, y0 = Math.min(...ys) - 1, y1 = Math.max(...ys) + 1;
  const body = regs.map((r) => {
    const d = r.pts.map(([x, y]) => `${f2(x)},${f2(-y)}`).join(' ');
    if (r.f.tone === 'ground') return `<polygon points="${d}" fill="none" stroke="#7B828C" stroke-width=".12" stroke-dasharray=".6 .4"/>`;
    const n = r.f.n, t = Math.max(0, Math.min(1, 0.42 + 0.5 * n[2] - 0.3 * n[0] - 0.02 * n[1])), L = 74 + t * 23;
    return `<polygon points="${d}" fill="oklch(${L.toFixed(1)}% 0.012 255)" stroke="#23272D" stroke-width=".14" stroke-linejoin="round"/>`;
  }).join('');
  return `<svg viewBox="${f2(x0)} ${f2(y0)} ${f2(x1 - x0)} ${f2(y1 - y0)}" role="img">${body}</svg>`;
}

export function pickHtml(picks, order) {
  const cards = order.map((id, i) => {
    const p = picks.find((q) => q.id === id);
    return `<section class="card" data-id="${id}"><div class="no">${i + 1}</div>${svgOf(p.solids(), p.ground)}<div class="btns"><button data-v="예쁨">예쁘다</button><button data-v="못생김">못생겼다</button><button data-v="모름">모르겠다</button></div></section>`;
  }).join('\n');
  // 화면 번호(1~16) → 안 번호(id). 보고서 표 9 가 안 번호로 규칙을 적는다
  const map = JSON.stringify(Object.fromEntries(order.map((id, i) => [i + 1, id])));
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>#171 매스 고르기: 예쁜 것과 못생긴 것</title>
<style>
:root{--bg:#F4F6F8;--card:#fff;--ink:#14161A;--sub:#575D66;--line:#D5D9DF;--on:#1F2937}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:'Noto Sans KR','Noto Sans CJK KR',system-ui,sans-serif;line-height:1.5}
header{padding:16px 16px 4px}h1{font-size:19px;margin:0 0 6px}p{margin:0 0 8px;color:var(--sub);font-size:14.5px;word-break:keep-all}
main{display:grid;grid-template-columns:1fr;gap:12px;padding:8px 12px 120px;max-width:900px;margin:0 auto}
@media(min-width:620px){main{grid-template-columns:1fr 1fr}}
.card{background:var(--card);border-radius:14px;padding:10px 12px 12px;position:relative;border:2px solid transparent}
.card.예쁨{border-color:#2E7D5B}.card.못생김{border-color:#B4443A}.card.모름{border-color:#9AA1AB}
.no{position:absolute;top:8px;left:12px;font-weight:700;font-size:17px;color:var(--sub)}
svg{width:100%;height:240px;display:block}
.btns{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}
button{font:inherit;font-size:15px;padding:10px 4px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink)}
button.on{background:var(--on);color:#fff;border-color:var(--on)}
footer{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid var(--line);padding:10px 12px;display:flex;gap:8px;align-items:center}
footer span{flex:1;font-size:14px;color:var(--sub)}footer button{flex:none;padding:10px 14px}
</style></head><body>
<header><h1>매스 열여섯 안: 예쁜 것과 못생긴 것</h1>
<p>같은 300 m² 근생 땅(15 × 20 m, 남쪽이 길)에 조작을 한두 개 준 매스다. 어떤 조작인지, 어떤 규칙을 시험하는지는 가렸다. 처음 본 느낌대로 하나씩 눌러 주세요.</p>
<p>답은 이 휴대폰에만 남는다. 다 누르면 아래 "답 복사"로 글을 복사해 회의에 붙인다. 규칙과의 대응은 보고서 표 9.</p></header>
<main>
${cards}
</main>
<footer><span id="cnt">0 / ${order.length}</span><button id="copy">답 복사</button><button id="reset">지우기</button></footer>
<script>
const KEY='archlang-171-pick',MAP=${map};
const st=JSON.parse(localStorage.getItem(KEY)||'{}');
const cards=[...document.querySelectorAll('.card')];
function paint(){cards.forEach((c,i)=>{const v=st[i+1];c.className='card'+(v?' '+v:'');c.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));});document.getElementById('cnt').textContent=Object.keys(st).length+' / '+cards.length;}
cards.forEach((c,i)=>c.querySelectorAll('button').forEach(b=>b.onclick=()=>{st[i+1]=b.dataset.v;localStorage.setItem(KEY,JSON.stringify(st));paint();}));
document.getElementById('copy').onclick=async()=>{const t='#171 고르기 (화면 번호 → 안 번호: 답)\\n'+cards.map((c,i)=>(i+1)+' → 안 '+MAP[i+1]+': '+(st[i+1]||'안 누름')).join('\\n');try{await navigator.clipboard.writeText(t);alert('복사했다');}catch(e){prompt('아래 글을 복사하세요',t);}};
document.getElementById('reset').onclick=()=>{if(confirm('답을 모두 지울까요?')){for(const k in st)delete st[k];localStorage.removeItem(KEY);paint();}};
paint();
</script></body></html>
`;
}
