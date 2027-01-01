import { writeFileSync } from 'node:fs';
const X=x=>(x+3.6)*20, Y=z=>(18.4-z)*20, n=v=>+v.toFixed(1);
const R=(a,b,c,d,k)=>`<rect class="${k}" x="${n(X(a))}" y="${n(Y(d))}" width="${n((b-a)*20)}" height="${n((d-c)*20)}"/>`;
const P=(pts,k,z='Z')=>`<path class="${k}" d="M${pts.map(([x,y])=>n(X(x))+' '+n(Y(y))).join('L')}${z}"/>`;
const L=(pts,k)=>P(pts,k,'');
const man=(x,z)=>`<circle class="p" cx="${X(x)}" cy="${n(Y(z+1.58))}" r="2.6"/>`+R(x-.13,x+.13,z,z+1.4,'p');
const gnd=(a,b)=>L([[-3.5,0],[a,0]],'gr')+L([[b,0],[14.4,0]],'gr');
const fl=(a,b,z)=>R(a,b,z-.3,z,'s'), w=(x,a,b)=>R(x,x+.25,a,b,'s'), g=(x,a,b)=>L([[x,a],[x,b]],'gl');
const arrow=(a,b)=>{const t=Math.atan2(Y(b[1])-Y(a[1]),X(b[0])-X(a[0]));const h=(d)=>`${n(X(b[0])-9*Math.cos(t+d))} ${n(Y(b[1])-9*Math.sin(t+d))}`;return L([a,b],'ar')+`<path class="ar" d="M${h(.45)}L${n(X(b[0]))} ${n(Y(b[1]))}L${h(-.45)}"/>`};
const M=[[0,0],[12,0],[12,7.2],[8.5,7.2],[8.5,14.4],[0,14.4]];
// 기준 단면의 부품
const low=(o={})=>fl(0,12,0)+(o.hole?fl(0,9.4,3.6)+fl(11.7,12,3.6):fl(0,12,3.6))+w(11.75,0,7.2)+g(.05,0,3.3)+g(.05,3.6,6.9);
const r=[];
r.push(['땅에 닿는 바닥','1.5 m 내려 반지하와 앞마당',
 gnd(0,12)+P(M,'m')+L([[0,0],[12,0]],'hi'),
 L([[-3.5,0],[-2.5,0]],'gr')+L([[12.25,0],[14.4,0]],'gr')+R(-2.5,0,-1.5,0,'zf')+R(-2.75,-2.5,-1.8,0,'s')+fl(-2.75,12,-1.5)+[2.1,5.7].map(z=>fl(0,12,z)).join('')+fl(0,12,9.3)+fl(0,8.5,12.9)+w(11.75,-1.5,9.3)+w(8.25,9.3,12.9)+[-1.5,2.1,5.7,9.3].map(z=>g(.05,z,z+3.3)).join('')+man(-1.4,-1.5)+man(3,-1.5)+man(5,5.7)]);
r.push(['물러난 턱의 윗면','천창을 내고 아래 바닥을 비운다',
 gnd(0,12)+P(M,'m')+L([[8.5,7.2],[12,7.2]],'hi'),
 gnd(0,12)+low({hole:1})+fl(0,9.4,7.2)+fl(11.7,12,7.2)+R(9.4,11.7,0,7.2,'zf')+L([[9.4,7.3],[11.7,7.3]],'hi')+fl(0,8.5,10.8)+fl(0,8.5,14.4)+w(8.25,7.2,14.4)+g(.05,7.2,10.5)+g(.05,10.8,14.1)+arrow([10.55,10.4],[10.55,1.2])+man(7.8,0)+man(6,3.6)]);
r.push(['파낸 마당의 바닥과 안쪽 벽','안쪽 방을 마당만큼 두 층 높이로',
 gnd(0,12)+P([[0,0],[12,0],[12,7.2],[8.5,7.2],[8.5,14.4],[3,14.4],[3,7.2],[0,7.2]],'m')+L([[0,7.2],[3,7.2],[3,14.4]],'hi'),
 gnd(0,12)+low()+fl(0,12,7.2)+R(3,5.8,7.2,14.1,'zf')+fl(5.8,8.5,10.8)+fl(3,8.5,14.4)+w(8.25,7.2,14.4)+L([[3.05,7.2],[3.05,14.1]],'hi')+L([[.05,7.2],[.05,8.3]],'gl')+man(1.5,7.2)+man(4.4,7.2)+man(7.2,10.8)]);
r.push(['맨 위의 지붕면','뒤쪽만 1.2 m 들어 볕을 깊이 들인다',
 gnd(0,12)+P(M,'m')+L([[0,14.4],[8.5,14.4]],'hi'),
 gnd(0,12)+low()+fl(0,12,7.2)+fl(0,8.5,10.8)+R(5,8.25,10.8,15.3,'zf')+fl(0,5,14.4)+fl(4.9,8.5,15.6)+w(8.25,7.2,15.6)+L([[5,14.4],[5,15.3]],'hi')+g(.05,7.2,10.5)+g(.05,10.8,14.1)+arrow([.6,17.6],[7.9,13.55])+man(6.6,10.8)+man(3,3.6)]);
const svg=(b,t=68)=>`<svg viewBox="0 ${t} 360 ${405-t}">${b}</svg>`;
writeFileSync('s.html',`<meta charset=utf-8><style>body{margin:0;padding:20px;width:760px;box-sizing:border-box;background:#fff;color:#14161A;font-family:sans-serif}.g{display:grid;grid-template-columns:1fr 1fr;gap:22px 20px}h2{font-weight:500;font-size:24px;margin:0;color:#575D66}.t{font-size:22px;line-height:1.35;word-break:keep-all}svg{display:block;width:100%}
.m{fill:#e3e7ee;stroke:#3a3f47;stroke-width:1.4}.s{fill:#3a3f47}.hi{fill:none;stroke:#2f5bd7;stroke-width:5}.zf{fill:#c9d8ff}.gr{fill:none;stroke:#3a3f47;stroke-width:2.5}.gl{stroke:#7b828c;stroke-width:1.6;fill:none}.ar{fill:none;stroke:#2f5bd7;stroke-width:2}.p{fill:#7b828c}</style><div class=g><h2>매스가 내놓은 자리</h2><h2>단면이 받은 뒤</h2>${r.map((q,i)=>`<div>${svg(q[2],i===3?8:68)}<div class=t>${i+1}. ${q[0]}</div></div><div>${svg(q[3],i===3?8:68)}<div class=t>${q[1]}</div></div>`).join('')}</div>`);
