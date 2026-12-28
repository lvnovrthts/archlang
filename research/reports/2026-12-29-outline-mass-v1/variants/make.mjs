// #159 펼친 화면을 만든다: variants/index.html 한 파일(자료와 그리기 코드를 모두 심음). node variants/make.mjs
// 탭 둘: (1) 견주기 — #153 의 방식과 v1 을 같은 수(24)로, 이름을 가리고 같은 그림체로. (2) 펼친 화면 — 골격 묶음을 먼저, 누르면 치수를 바꾼 다섯 안과 기록.
import { readFileSync, writeFileSync } from 'node:fs';
import { v1Population, oldPopulation } from '../run.mjs';
import { countSample } from '../sheet.mjs';
import { IDEAS, SUPPORTS } from '../gen.mjs';

const here = new URL('.', import.meta.url).pathname;
const R = JSON.parse(readFileSync(here + '../results.json', 'utf8')).groups;
const b = v1Population('b'), old = oldPopulation();
const packV = (m) => ({ s: m.s, g: m.g, W: m.site.W, D: m.site.D, n: m.n, h: m.h, gfa: m.gfa, target: m.target, thin: m.me.thin, fl: m.floors.map((f) => [f.z0, f.z1, f.parts.map((p) => [p.bot, p.top])]), rec: m.rec.map((r) => [r.act, r.at || '', r.size || '', r.reason || '']) });
const skel = [];
for (const m of b.items) { let k = skel.find((x) => x.s === m.s); if (!k) skel.push((k = { s: m.s, idea: m.idea, sups: m.sups, v: [] })); k.v.push(packV(m)); }
const blindV1 = countSample(b.items, true, 24).map((m) => ({ k: 'v', W: m.site.W, D: m.site.D, fl: m.floors.map((f) => [f.z0, f.z1, f.parts.map((p) => [p.bot, p.top])]) }));
const blindOld = old.items.slice(0, 24).map((it) => ({ k: 'c', cells: it.cells }));
const blindH = Math.max(...blindV1.map((x) => Math.max(...x.fl.map((f) => f[1]))), ...blindOld.map((x) => Math.max(...x.cells.map((c) => (+c.split(',')[2] + 1) * 3.6)))) + 1;
const flip = (0x159 * 2654435761 >>> 0) % 2 === 1; // 갑·을 중 어느 쪽이 v1 인지는 고정 씨앗으로
const DATA = {
  ideas: Object.fromEntries(Object.entries(IDEAS).map(([k, v]) => [k, { name: v.name, reason: v.reason }])), sups: SUPPORTS, skel,
  blind: { 갑: flip ? blindV1 : blindOld, 을: flip ? blindOld : blindV1, names: flip ? ['v1 고친 판(윤곽선, 그럴듯한 범위, 까닭 있는 액션)', '#153 의 방식((다) 꼬기 + 치수, 칸 매스)'] : ['#153 의 방식((다) 꼬기 + 치수, 칸 매스)', 'v1 고친 판(윤곽선, 그럴듯한 범위, 까닭 있는 액션)'],
    stat: flip ? [R.b, R.old] : [R.old, R.b], H: blindH },
};
const drawSrc = readFileSync(here + '../draw.mjs', 'utf8').replace(/^\/\/.*$/gm, '').replace(/export /g, '');
const html = `<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>#159 매스 여러 안 v1 — 펼친 화면</title>
<style>
:root{--bg:#F6F7F9;--card:#fff;--line:#D5DBE3;--text:#1C2127;--sub:#5B6673;--acc:#2F5FD0;--T:#F4F6F8;--S:#C3CDD8;--Wf:#DFE5EC;--ink:#3A4450}
@media (prefers-color-scheme:dark){:root{--bg:#14171B;--card:#1C2025;--line:#2E343C;--text:#E6E9ED;--sub:#9AA4B0;--acc:#7FA2F0;--T:#3A414A;--S:#252A31;--Wf:#2F353D;--ink:#AAB4BF}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 Inter,system-ui,-apple-system,"Apple SD Gothic Neo","Noto Sans KR",sans-serif;word-break:keep-all}
header{padding:16px 16px 8px}h1{font-size:18px;margin:0 0 4px}p.sub{margin:0;color:var(--sub);font-size:13px}
nav{display:flex;gap:8px;padding:8px 16px;position:sticky;top:0;background:var(--bg);z-index:2;border-bottom:1px solid var(--line)}
nav button,.btn{border:1px solid var(--line);background:var(--card);color:var(--text);border-radius:8px;padding:8px 12px;font:inherit;font-size:14px;cursor:pointer}
nav button[aria-selected=true]{border-color:var(--acc);color:var(--acc);font-weight:600}
main{padding:12px 16px 40px;max-width:1200px;margin:0 auto}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
.cell{background:var(--card);border:1px solid var(--line);border-radius:8px;padding:4px;position:relative}
.cell svg{width:100%;height:auto;display:block}.cell .no{position:absolute;left:6px;top:4px;font-size:12px;color:var(--sub)}
.two{display:grid;grid-template-columns:1fr;gap:16px}@media(min-width:900px){.two{grid-template-columns:1fr 1fr}}
h2{font-size:16px;margin:16px 0 8px}h3{font-size:15px;margin:20px 0 8px;color:var(--sub)}
.sk{background:var(--card);border:1px solid var(--line);border-radius:10px;padding:8px;cursor:pointer;text-align:left;font:inherit;color:inherit;width:100%}
.sk[aria-expanded=true]{border-color:var(--acc)}.sk .t{font-size:13px;font-weight:600}.sk .r{font-size:12px;color:var(--sub)}
.open{grid-column:1/-1;background:var(--card);border:1px solid var(--acc);border-radius:10px;padding:10px}
.vars{display:grid;grid-template-columns:repeat(auto-fill,minmax(150px,1fr));gap:8px}
details{font-size:12px;color:var(--sub);margin-top:4px}details ol{padding-left:18px;margin:4px 0}details li{margin:2px 0}
.stat{font-size:13px;color:var(--sub);margin:4px 0 8px}.hide{display:none}
</style></head><body>
<header><h1>#159 매스 여러 안 v1</h1><p class="sub">윤곽선 덩어리, 그럴듯한 범위, 까닭 있는 액션. 남서쪽 위에서 본 등각 축측(같은 칸 안에서는 같은 축척, 점선은 대지).</p></header>
<nav role="tablist"><button role="tab" aria-selected="true" data-tab="blind">견주기(이름 가림)</button><button role="tab" aria-selected="false" data-tab="expand">펼친 화면</button></nav>
<main>
<section id="blind">
<p class="stat">두 무리에서 24안씩, 같은 그림체로 그렸다. 어느 쪽이 더 말이 되는지, 말이 안 되는 안이 몇인지 짚어 주세요. 다 본 뒤에 이름을 엽니다.</p>
<div class="two"><div><h2>갑</h2><p class="stat" id="st0"></p><div class="grid" id="g0"></div></div><div><h2>을</h2><p class="stat" id="st1"></p><div class="grid" id="g1"></div></div></div>
<p><button class="btn" id="reveal">이름 보기</button> <span id="names" class="stat"></span></p>
</section>
<section id="expand" class="hide">
<p class="stat">골격(주된 생각 + 돕는 액션)이 50가지다. 골격 하나를 누르면 치수(몸통 깊이, 층 높이, 조작 크기, 층수)를 바꾼 다섯 안과 기록이 펼쳐진다. 고른 것은 1등 하나가 아니라 다섯 모두다.</p>
<div id="groups"></div>
</section>
</main>
<script>
const DATA=${JSON.stringify(DATA)};
${drawSrc}
const FILL={T:'var(--T)',S:'var(--S)',W:'var(--Wf)'};
function svg(fl,W,D,cells,stroke,HM){
  const faces=cells?facesOfCells(cells):facesOfFloors(fl.map(([z0,z1,ps])=>({z0,z1,parts:ps.map(([bot,top])=>({bot,top}))})));
  const Wd=cells?36:W,Dd=cells?30:D,Hm=HM||DATA.blind.H,fr=frame(Wd,Dd,Hm),sc=1,pad=2;
  const w=fr.u1-fr.u0+2*pad,h=fr.v1-fr.v0+2*pad,X=u=>(u-fr.u0+pad).toFixed(2),Y=v=>(h-pad-(v-fr.v0)).toFixed(2);
  const P=(pts,st)=>'<polygon points="'+pts.map(([u,v])=>X(u)+','+Y(v)).join(' ')+'" style="'+st+'"/>';
  const site=siteFace(Wd,Dd);
  return '<svg viewBox="0 0 '+w.toFixed(1)+' '+h.toFixed(1)+'" role="img">'+P(site,'fill:none;stroke:var(--sub);stroke-width:.25;stroke-dasharray:1 .8')+faces.map(f=>P(f.pts,'fill:'+FILL[f.face]+';stroke:'+(stroke?'var(--ink)':FILL[f.face])+';stroke-width:'+(stroke?'.22':'.12')+';stroke-linejoin:round')).join('')+'</svg>';
}
// 견주기: 두 무리 모두 같은 축척(대지 36 × 30 m 둘레)으로, 선 없이 면의 밝기만
function blindCell(it,i){const fl=it.k==='v'?it.fl:null;let s;if(it.k==='v'){s=svgFixed(it)}else s=svg(null,0,0,it.cells,false,DATA.blind.H);return '<div class="cell"><span class="no">'+(i+1)+'</span>'+s+'</div>'}
function svgFixed(it){ // v1 도 36 × 30 m 둘레 안에 그려 #153 과 축척을 맞춘다
  const faces=facesOfFloors(it.fl.map(([z0,z1,ps])=>({z0,z1,parts:ps.map(([bot,top])=>({bot,top}))}))),fr=frame(36,30,DATA.blind.H),pad=2;
  const w=fr.u1-fr.u0+2*pad,h=fr.v1-fr.v0+2*pad,X=u=>(u-fr.u0+pad).toFixed(2),Y=v=>(h-pad-(v-fr.v0)).toFixed(2);
  const P=(pts,st)=>'<polygon points="'+pts.map(([u,v])=>X(u)+','+Y(v)).join(' ')+'" style="'+st+'"/>';
  return '<svg viewBox="0 0 '+w.toFixed(1)+' '+h.toFixed(1)+'" role="img">'+P(siteFace(it.W,it.D),'fill:none;stroke:var(--sub);stroke-width:.25;stroke-dasharray:1 .8')+faces.map(f=>P(f.pts,'fill:'+FILL[f.face]+';stroke:'+FILL[f.face]+';stroke-width:.12')).join('')+'</svg>';
}
['갑','을'].forEach((k,i)=>{document.getElementById('g'+i).innerHTML=DATA.blind[k].map(blindCell).join('');const s=DATA.blind.stat[i];document.getElementById('st'+i).textContent='무리 전체 '+s.n+'안: 얇은 층 조각 '+Math.round(100*s.thinRatio)+'%, 축 두 벌에서 채운 칸 '+s.filledA+' · '+s.filledB+' (25칸 중)'});
document.getElementById('reveal').onclick=()=>{document.getElementById('names').textContent='갑 = '+DATA.blind.names[0]+' / 을 = '+DATA.blind.names[1]};
// 펼친 화면
const hmax=k=>Math.max(...k.v.map(v=>v.fl.at(-1)[1]))+1;
const byIdea={};DATA.skel.forEach(k=>(byIdea[k.idea]=byIdea[k.idea]||[]).push(k));
let html='';
for(const [idea,list] of Object.entries(byIdea)){
  html+='<h3>'+DATA.ideas[idea].name+' — 골격 '+list.length+'</h3><p class="stat">'+DATA.ideas[idea].reason+'</p><div class="grid" data-idea="'+idea+'">';
  html+=list.map(k=>{const v=k.v[0];return '<button class="sk" aria-expanded="false" data-s="'+k.s+'">'+svg(v.fl,v.W,v.D,null,true,hmax(k))+'<div class="t">골격 '+(k.s+1)+'</div><div class="r">'+k.sups.map(x=>DATA.sups[x].act).join(' · ')+'</div></button>'}).join('');
  html+='</div>';
}
document.getElementById('groups').innerHTML=html;
document.getElementById('groups').addEventListener('click',e=>{
  const b=e.target.closest('.sk');if(!b)return;const grid=b.parentElement;const was=b.getAttribute('aria-expanded')==='true';
  document.querySelectorAll('.open').forEach(x=>x.remove());document.querySelectorAll('.sk').forEach(x=>x.setAttribute('aria-expanded','false'));
  if(was)return;b.setAttribute('aria-expanded','true');
  const k=DATA.skel.find(x=>x.s===+b.dataset.s);
  const box=document.createElement('div');box.className='open';
  box.innerHTML='<div class="stat"><b>'+DATA.ideas[k.idea].name+'</b> + '+k.sups.map(x=>DATA.sups[x].act+'('+DATA.sups[x].reason+')').join(', ')+'</div><div class="vars">'+k.v.map((v,i)=>'<div class="cell">'+svg(v.fl,v.W,v.D,null,true,hmax(k))+'<div class="stat">'+String.fromCharCode(97+i)+') '+v.n+'층 · 층 높이 '+v.h+' m · 연면적 '+v.gfa+' / 목표 '+v.target+' m²'+(v.thin?' · 얇은 조각 '+v.thin:'')+'</div><details><summary>기록 '+v.rec.length+'줄</summary><ol>'+v.rec.map(r=>'<li><b>'+r[0]+'</b>'+(r[1]?' · '+r[1]:'')+(r[2]?' — '+r[2]:'')+'<br>까닭: '+r[3]+'</li>').join('')+'</ol></details></div>').join('')+'</div>';
  // 줄 끝에 넣는다: 같은 줄의 마지막 단추 뒤
  const items=[...grid.children].filter(x=>x.classList.contains('sk'));const top=b.offsetTop;let last=b;for(const x of items)if(x.offsetTop===top)last=x;last.after(box);
});
document.querySelectorAll('nav button').forEach(t=>t.onclick=()=>{document.querySelectorAll('nav button').forEach(x=>x.setAttribute('aria-selected',x===t));['blind','expand'].forEach(id=>document.getElementById(id).classList.toggle('hide',id!==t.dataset.tab))});
</script></body></html>`;
writeFileSync(here + 'index.html', html);
console.log('variants/index.html', (html.length / 1024).toFixed(0), 'KB', '갑 =', DATA.blind.names[0]);
