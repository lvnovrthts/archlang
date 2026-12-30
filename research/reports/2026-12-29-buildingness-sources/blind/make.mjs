// #162 이름을 가린 화면을 만든다: blind/index.html 한 파일(자료와 그리기 코드를 심음). node blind/make.mjs
// 씨앗 0~5 × 네 무리 = 24안. 차례는 고정 씨앗으로 섞는다. 무리 이름은 "다 골랐어요"를 누른 뒤에만 보인다.
// 누른 것은 이 기기의 localStorage 에만 가볍게 둔다(막히면 그냥 넘어간다). 서버로 보내지 않는다.
import { readFileSync, writeFileSync } from 'node:fs';
import { make, GROUPS, GROUP_IDS } from '../exp.mjs';
import { rng } from '../gen.mjs';

const here = new URL('.', import.meta.url).pathname;
export const SEEDS = [0, 1, 2, 3, 4, 5];
export function blindItems() {
  const items = SEEDS.flatMap((s) => GROUP_IDS.map((g) => make(s, g)));
  const r = rng(0x162), order = items.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order.map((i) => items[i]);
}
if (import.meta.url === `file://${process.argv[1]}`) {
  const items = blindItems();
  const W = Math.max(...items.map((it) => it.site.W)), D = Math.max(...items.map((it) => it.site.D)), H = Math.max(...items.map((it) => it.floors.at(-1).z1)) + 1;
  const DATA = { W, D, H, names: Object.fromEntries(GROUP_IDS.map((g) => [g, GROUPS[g].name])), items: items.map((it) => ({ g: it.g, s: it.s, W: it.site.W, D: it.site.D, fl: it.floors.map((f) => [f.z0, f.z1, f.parts.map((p) => [p.bot, p.top])]) })) };
  const drawSrc = readFileSync(here + '../draw.mjs', 'utf8').replace(/^\/\/.*$/gm, '').replace(/export /g, '');
  const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>#162 건물다움 — 이름을 가린 화면</title>
<style>
:root{--bg:#F6F7F9;--card:#fff;--line:#D5DBE3;--text:#1C2127;--sub:#5B6673;--acc:#2F5FD0;--accbg:#E8EEFB;--T:#F4F6F8;--S:#C3CDD8;--Wf:#DFE5EC;--ink:#3A4450}
@media (prefers-color-scheme:dark){:root{--bg:#14171B;--card:#1C2025;--line:#2E343C;--text:#E6E9ED;--sub:#9AA4B0;--acc:#7FA2F0;--accbg:#1F2A40;--T:#3A414A;--S:#252A31;--Wf:#2F353D;--ink:#AAB4BF}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 Inter,system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;word-break:keep-all}
header{padding:16px 16px 8px}h1{font-size:18px;margin:0 0 6px}p.sub{margin:0 0 6px;color:var(--sub);font-size:13px}
main{padding:4px 12px 120px;max-width:1100px;margin:0 auto}
.grid{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;align-items:end}@media(min-width:700px){.grid{grid-template-columns:repeat(4,1fr)}}@media(min-width:1000px){.grid{grid-template-columns:repeat(6,1fr)}}
.cell{background:var(--card);border:2px solid var(--line);border-radius:10px;padding:4px;position:relative;cursor:pointer;font:inherit;color:inherit;text-align:left;width:100%}
.cell svg{width:100%;height:auto;display:block}.cell .no{position:absolute;left:8px;top:4px;font-size:12px;color:var(--sub)}
.cell[aria-pressed=true]{border-color:var(--acc);background:var(--accbg)}.cell[aria-pressed=true] .no::after{content:" · 건물답다";color:var(--acc);font-weight:600}
.cell .grp{font-size:12px;color:var(--sub);min-height:0}.cell .grp:empty{display:none}
.bar{position:fixed;left:0;right:0;bottom:0;background:var(--card);border-top:1px solid var(--line);padding:10px 12px;display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.bar .cnt{font-size:14px;margin-right:auto}button.btn{border:1px solid var(--line);background:var(--card);color:var(--text);border-radius:8px;padding:8px 12px;font:inherit;font-size:14px;cursor:pointer}
button.btn.pri{background:var(--acc);border-color:var(--acc);color:#fff}
table{border-collapse:collapse;margin:12px 0;font-size:14px;width:100%;max-width:520px}td,th{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left}th{color:var(--sub);font-weight:500}
#result{display:none}#result.on{display:block}
</style></head><body>
<header><h1>건물다운 것을 골라 주세요</h1>
<p class="sub">매스 ${DATA.items.length}안입니다. 네 가지 만드는 법에서 같은 수(여섯)씩, 같은 씨앗(대지·목표 연면적·주된 생각)으로 만들어 섞었습니다. 어느 법에서 왔는지는 가렸습니다.</p>
<p class="sub">건물답다고 느끼는 안을 누르세요(몇 개든). 다 고르면 아래 "다 골랐어요"를 누르면 법마다 몇 개 골랐는지 보입니다. 남서쪽 위에서 본 등각 축측, 모두 같은 축척, 점선은 대지입니다.</p></header>
<main>
<section id="result"><h2 style="font-size:16px;margin:8px 0">법마다 고른 수</h2><table id="tbl"></table><p class="sub">이 수는 이 기기에만 남습니다. 회의에서 화면을 보며 말로 알려 주시면 회의록에 적습니다.</p></section>
<div class="grid" id="g"></div>
</main>
<div class="bar"><span class="cnt" id="cnt">고른 것 0 / ${DATA.items.length}</span><button class="btn" id="reset">다시</button><button class="btn pri" id="done">다 골랐어요</button></div>
<script>
const DATA=${JSON.stringify(DATA)};
${drawSrc}
const FILL={T:'var(--T)',S:'var(--S)',W:'var(--Wf)'};
function svg(it){
  const faces=facesOfFloors(it.fl.map(([z0,z1,ps])=>({z0,z1,parts:ps.map(([bot,top])=>({bot,top}))}))),fr=frame(DATA.W,DATA.D,DATA.H),pad=2,site=siteFace(it.W,it.D),vs=[...site,...faces.flatMap(f=>f.pts)].map(p=>p[1]);fr.v0=Math.min(...vs);fr.v1=Math.max(Math.max(...vs),fr.v0+DATA.D*0.9); // 가로 축척은 모두 같게, 세로는 안마다 잘라 빈 위쪽을 줄임
  const w=fr.u1-fr.u0+2*pad,h=fr.v1-fr.v0+2*pad,X=u=>(u-fr.u0+pad).toFixed(2),Y=v=>(h-pad-(v-fr.v0)).toFixed(2);
  const P=(pts,st)=>'<polygon points="'+pts.map(([u,v])=>X(u)+','+Y(v)).join(' ')+'" style="'+st+'"/>';
  return '<svg viewBox="0 0 '+w.toFixed(1)+' '+h.toFixed(1)+'" role="img" aria-label="매스">'+P(site,'fill:none;stroke:var(--sub);stroke-width:.25;stroke-dasharray:1 .8')+faces.map(f=>P(f.pts,'fill:'+FILL[f.face]+';stroke:var(--ink);stroke-width:.18;stroke-linejoin:round')).join('')+'</svg>';
}
const KEY='archlang-162-blind';let sel=new Set(),done=false;
try{const v=JSON.parse(localStorage.getItem(KEY)||'null');if(v&&Array.isArray(v.sel)){sel=new Set(v.sel);done=!!v.done}}catch(e){}
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify({sel:[...sel],done}))}catch(e){}};
const g=document.getElementById('g');
g.innerHTML=DATA.items.map((it,i)=>'<button class="cell" aria-pressed="false" data-i="'+i+'"><span class="no">'+(i+1)+'</span>'+svg(it)+'<div class="grp"></div></button>').join('');
function paint(){
  g.querySelectorAll('.cell').forEach(b=>{const i=+b.dataset.i;b.setAttribute('aria-pressed',sel.has(i));b.querySelector('.grp').textContent=done?DATA.names[DATA.items[i].g]+' · 씨앗 '+DATA.items[i].s:''});
  document.getElementById('cnt').textContent='고른 것 '+sel.size+' / '+DATA.items.length;
  const r=document.getElementById('result');r.classList.toggle('on',done);
  if(done){const rows=Object.keys(DATA.names).map(k=>{const all=DATA.items.map((it,i)=>[it,i]).filter(([it])=>it.g===k),n=all.filter(([,i])=>sel.has(i)).length;return '<tr><td>'+DATA.names[k]+'</td><td>'+n+' / '+all.length+'</td><td>'+all.filter(([,i])=>sel.has(i)).map(([,i])=>i+1).join(', ')+'</td></tr>'}).join('');document.getElementById('tbl').innerHTML='<tr><th>만드는 법</th><th>고른 수</th><th>고른 번호</th></tr>'+rows}
}
g.addEventListener('click',e=>{const b=e.target.closest('.cell');if(!b)return;const i=+b.dataset.i;sel.has(i)?sel.delete(i):sel.add(i);save();paint()});
document.getElementById('done').onclick=()=>{done=true;save();paint();window.scrollTo({top:0,behavior:'smooth'})};
document.getElementById('reset').onclick=()=>{sel=new Set();done=false;save();paint()};
paint();
</script></body></html>`;
  writeFileSync(here + 'index.html', html);
  console.log('blind/index.html', (html.length / 1024).toFixed(0), 'KB', DATA.items.map((it) => it.g[0]).join(''));
}
