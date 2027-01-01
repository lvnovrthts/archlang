// #200 고르는 화면(pick.html). #183 의 pick.mjs 를 따랐다: 이름은 가리고 파랑(바뀐 것 칠하기)은 회색으로 바꾼다.
// 답은 이 기기의 localStorage 에만 남고, "답 복사"로 회의에 붙인다. 다 고른 뒤 "이름 열기"로 태도 이름을 연다.
// 외부 파일을 부르지 않는다(글꼴·스크립트 모두 파일 안).
import { render, to2 } from '../../../meetings/2027-01-01-facade-synthesis/facade.mjs';

const f2 = (v) => +v.toFixed(2);
const FILL = { mass: 'fill:#E3E7EE;stroke:#23272D;stroke-width:.06', zone: 'fill:#E3E7EE;stroke:#23272D;stroke-width:.06', space: 'fill:#F7F8FA;stroke:#23272D;stroke-width:.06', beyond: 'fill:none;stroke:#23272D;stroke-width:.06', opening: 'fill:none;stroke:#23272D;stroke-width:.04', accent: 'fill:none;stroke:#23272D;stroke-width:.06', note: 'fill:none;stroke:#8A9099;stroke-width:.03' };
function svgOf(solids, box) {
  const shapes = render(solids, { hatch: 0.5, shade: false });
  const [x0, y0, x1, y1] = box;
  const d = shapes.map((s) => `<path style="${FILL[s.role] ?? FILL.note}" d="M${s.points.map(([x, y]) => `${f2(x)} ${f2(-y)}`).join('L')}${s.kind === 'polygon' ? 'Z' : ''}"/>`).join('');
  return `<svg viewBox="${f2(x0)} ${f2(-y1)} ${f2(x1 - x0)} ${f2(y1 - y0)}" role="img" stroke-linejoin="round">${d}</svg>`;
}
// cards = [{ id, name, solids }]. 같은 축척으로 그리려고 전체 범위를 하나로 잡는다
export function pickHtml(cards, order) {
  const pts = cards.flatMap((c) => c.solids.flatMap((q) => q.faces.flatMap((f) => f.pts)).map(to2));
  const box = [Math.min(...pts.map((p) => p[0])) - 0.5, Math.min(...pts.map((p) => p[1])) - 0.5, Math.max(...pts.map((p) => p[0])) + 0.5, Math.max(...pts.map((p) => p[1])) + 0.5];
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
  const html = order.map((id, i) => `<section class="card" data-id="${id}"><div class="no">${i + 1}</div><div class="nm">${byId[id].name}</div>${svgOf(byId[id].solids, box)}<div class="btns"><button data-v="좋다">좋다</button><button data-v="아니다">아니다</button><button data-v="모름">모르겠다</button></div></section>`).join('\n');
  const map = JSON.stringify(Object.fromEntries(order.map((id, i) => [i + 1, `${id} ${byId[id].name}`])));
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>#200 태도 고르기: 같은 덩어리, 다른 건물</title>
<style>
:root{--bg:#F4F6F8;--card:#fff;--ink:#14161A;--sub:#575D66;--line:#D5D9DF;--on:#1F2937}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--ink);font-family:'Noto Sans KR','Noto Sans CJK KR',system-ui,sans-serif;line-height:1.5}
header{padding:16px 16px 4px;max-width:900px;margin:0 auto}h1{font-size:19px;margin:0 0 6px}p{margin:0 0 8px;color:var(--sub);font-size:14.5px;word-break:keep-all}
main{display:grid;grid-template-columns:1fr;gap:12px;padding:8px 12px 130px;max-width:900px;margin:0 auto}
@media(min-width:620px){main{grid-template-columns:1fr 1fr}}
.card{background:var(--card);border-radius:14px;padding:10px 12px 12px;position:relative;border:2px solid transparent}
.card.좋다{border-color:#2E7D5B}.card.아니다{border-color:#9AA1AB}.card.모름{border-color:#C9A227}
.no{position:absolute;top:8px;left:12px;font-weight:700;font-size:17px;color:var(--sub)}
.nm{display:none;position:absolute;top:10px;right:12px;font-size:14px;font-weight:600;color:#2F5BD7;max-width:70%;text-align:right}
body.open .nm{display:block}
svg{width:100%;height:260px;display:block}
.btns{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}
button{font:inherit;font-size:15px;padding:10px 4px;border-radius:10px;border:1px solid var(--line);background:#fff;color:var(--ink)}
button.on{background:var(--on);color:#fff;border-color:var(--on)}
footer{position:fixed;left:0;right:0;bottom:0;background:#fff;border-top:1px solid var(--line);padding:10px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
footer span{flex:1;font-size:14px;color:var(--sub)}footer button{flex:none;padding:10px 12px}
</style></head><body>
<header><h1>같은 덩어리, 어느 건물이 좋은가</h1>
<p>#175 생성기가 300㎡ 땅에 낸 근생 매스 둘(네모 그대로, 볕 계단)에 입면의 태도를 입힌 ${order.length}안이다. 실제 크기이고 1층은 모두 같다(왼쪽 가게와 입구, 오른쪽 주차 4대). 어떤 태도인지는 가렸다. 처음 본 느낌대로 눌러 주세요.</p>
<p>다 누른 뒤 아래 "이름 열기"로 태도 이름을 연다. 이름을 연 뒤에 그 이름처럼 보이는지 보면 된다. 답은 이 휴대폰에만 남고 "답 복사"로 회의에 붙인다.</p></header>
<main>
${html}
</main>
<footer><span id="cnt">0 / ${order.length}</span><button id="open">이름 열기</button><button id="copy">답 복사</button><button id="reset">지우기</button></footer>
<script>
const KEY='archlang-200-pick',MAP=${map};
const st=JSON.parse(localStorage.getItem(KEY)||'{}');
const cards=[...document.querySelectorAll('.card')];
function paint(){cards.forEach((c,i)=>{const v=st[i+1];c.className='card'+(v?' '+v:'');c.querySelectorAll('button').forEach(b=>b.classList.toggle('on',b.dataset.v===v));});document.getElementById('cnt').textContent=Object.keys(st).filter(k=>k!=='opened').length+' / '+cards.length;if(st.opened)document.body.classList.add('open');document.getElementById('open').textContent=document.body.classList.contains('open')?'이름 닫기':'이름 열기';}
cards.forEach((c,i)=>c.querySelectorAll('button').forEach(b=>b.onclick=()=>{st[i+1]=b.dataset.v;localStorage.setItem(KEY,JSON.stringify(st));paint();}));
document.getElementById('open').onclick=()=>{const o=!document.body.classList.contains('open');document.body.classList.toggle('open',o);if(o&&!st.opened){st.opened=Object.keys(st).length;localStorage.setItem(KEY,JSON.stringify(st));}paint();};
document.getElementById('copy').onclick=async()=>{const t='#200 태도 고르기 (화면 번호 → 안: 답)'+(st.opened!==undefined?' / 이름을 연 때: '+st.opened+'개 답한 뒤':'')+'\\n'+cards.map((c,i)=>(i+1)+' → '+MAP[i+1]+': '+(st[i+1]||'안 누름')).join('\\n');try{await navigator.clipboard.writeText(t);alert('복사했다');}catch(e){prompt('아래 글을 복사하세요',t);}};
document.getElementById('reset').onclick=()=>{if(confirm('답을 모두 지울까요?')){for(const k in st)delete st[k];localStorage.removeItem(KEY);document.body.classList.remove('open');paint();}};
paint();
</script></body></html>
`;
}
