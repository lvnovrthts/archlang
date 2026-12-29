import fs from 'fs';
const H=16,W=10,D=12,c=Math.cos(Math.PI/6);
const P=([x,y,z])=>[(x-y)*c,-((x+y)*.5+z)];
const sub=(a,b)=>a.map((v,i)=>v-b[i]),cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
function piece(faces,{skip=()=>false}={}){
  const all=faces.flat(),ct=[0,1,2].map(i=>all.reduce((s,p)=>s+p[i],0)/all.length);let f='',e='';
  for(const q of faces){let n=cr(sub(q[1],q[0]),sub(q[2],q[0]));const l=Math.hypot(...n);n=n.map(v=>v/l);if(dot(n,sub(q[0],ct))<0)n=n.map(v=>-v);
    if(dot(n,[-1,-1,1])<=1e-6)continue;
    const t=Math.max(0,Math.min(1,.42+.5*n[2]-.3*n[0]*1-.02*n[1])),L=74+t*23;const col=`oklch(${L}% 0.012 255)`;
    f+=`<polygon points="${q.map(p=>P(p).join()).join(' ')}" fill="${col}" stroke="${col}" stroke-width=".05"/>`;
    q.forEach((a,i)=>{const b=q[(i+1)%q.length];if(!skip(a,b)){const A=P(a),B=P(b);e+=`<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}"/>`}});}
  return f+`<g stroke="#23272D" stroke-width=".14" stroke-linecap="round">${e}</g>`;}
const prism=(b,t)=>[...b.map((p,i)=>{const j=(i+1)%b.length;return [p,b[j],t[j],t[i]].filter((v,k,a)=>a.findIndex(u=>u.join()===v.join())===k)}),t.filter((v,k,a)=>a.findIndex(u=>u.join()===v.join())===k)];
const z=(ps,h)=>ps.map(([x,y])=>[x,y,h]),R=[[0,0],[W,0],[W,D],[0,D]];
const h=5.2,a=6.5,B=3.2;
const at=(p,q)=>Math.abs(p[2]-h)<1e-6&&Math.abs(q[2]-h)<1e-6;
const M=[
 ['그대로','기준. 대지에 맞춘 네모',piece(prism(z(R,0),z(R,H)))],
 ['파내기','모서리를 비워 들어오는 자리',
   piece([ [[a,0,0],[W,0,0],[W,0,h],[a,0,h]], [[a,0,0],[a,B,0],[a,B,h],[a,0,h]] ].slice(0,1),{skip:at})
   +piece([[[0,B,0],[0,D,0],[0,D,h],[0,B,h]],[[W,5,0],[W,6,0],[W,6,h]]],{skip:at})
   +'NOTCH'+piece(prism(z(R,h),z(R,H)),{skip:(p,q)=>at(p,q)})+'UNDER'],
 ['벽 눕히기','도로 쪽 벽을 눕혀 가로를 튼다',piece(prism(z(R,0),z([[0,4.5],[W,4.5],[W,D],[0,D]],H)))],
 ['지붕 기울이기','남쪽을 낮춰 볕을 뒤까지',piece(prism(z(R,0),R.map(([x,y])=>[x,y,H-3+y*.38])))],
 ['박공 올리기','물 흐름과 다락',piece([[[0,0,0],[W,0,0],[W,0,H-4],[W/2,0,H+.5],[0,0,H-4]],[[0,0,0],[0,D,0],[0,D,H-4],[0,0,H-4]],[[0,0,H-4],[W/2,0,H+.5],[W/2,D,H+.5],[0,D,H-4]],[[W,0,H-4],[W/2,0,H+.5],[W/2,D,H+.5],[W,D,H-4]]])],
 ['모서리 접기','모퉁이에서 사람을 받는다',piece(prism(z([[5,0],[W,0],[W,D],[0,D],[0,5]],0),z([[0,0],[W,0],[W,D],[0,D],[0,0]],H)))],
];
// 파낸 자리의 안쪽 벽 둘(보이는 면: x=a 의 서향, y=a 의 남향)
const poly=(q,L)=>`<polygon points="${q.map(p=>P(p).join()).join(' ')}" fill="oklch(${L}% 0.012 255)" stroke="#23272D" stroke-width=".14" stroke-linejoin="round"/>`;
M[1][2]=M[1][2].replace('NOTCH',poly([[0,B,0],[a,B,0],[a,B,h],[0,B,h]],70)+poly([[a,0,0],[a,B,0],[a,B,h],[a,0,h]],78)).replace('UNDER',(()=>{const l=(p,q)=>{const A=P(p),B=P(q);return `<line x1="${A[0]}" y1="${A[1]}" x2="${B[0]}" y2="${B[1]}" stroke="#23272D" stroke-width=".14"/>`};return l([0,0,h],[a,0,h])+l([0,0,h],[0,B,h])})());
const site=[[-1,-2],[W+1,-2],[W+1,D+1.5],[-1,D+1.5]].map(p=>P([...p,0]).join()).join(' ');
const cells=M.map(([n,r,s])=>`<div><svg viewBox="-14 -31 26 34"><polygon points="${site}" fill="none" stroke="#7B828C" stroke-width=".12" stroke-dasharray=".6 .4"/>${s}</svg><b>${n}</b><span>${r}</span></div>`).join('');
fs.writeFileSync(new URL('./mass-ops.html', import.meta.url),`<meta charset=utf8><style>body{margin:0;background:#F4F6F8;font-family:'Noto Sans KR','Noto Sans CJK KR',sans-serif;color:#14161A;padding:20px;width:680px}main{display:grid;grid-template-columns:1fr 1fr 1fr;gap:12px}div{background:#fff;border-radius:12px;padding:12px;text-align:center}b{display:block;font-size:19px;font-weight:600}span{font-size:14.5px;color:#575D66;word-break:keep-all;display:block}svg{width:100%;height:235px}</style><main>${cells}</main>`);
