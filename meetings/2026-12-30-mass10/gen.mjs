// 300㎡(15×20) 제2종일반주거 · 남쪽 도로 · 근생 열 채. x 동, y 북, z 위. 단위 m
import Module from 'manifold-3d'; import fs from 'fs';
const W=await Module(); W.setup(); const {Manifold:M,CrossSection:C}=W;
const box=(x0,x1,y0,y1,z0,z1)=>M.cube([x1-x0,y1-y0,z1-z0]).translate([x0,y0,z0]);
const ext=(poly,z0,z1)=>M.extrude(new C([poly]),z1-z0).translate([0,0,z0]);
// (y,z) 단면을 x 로 뽑기 / (x,z) 단면을 y 로 뽑기
const alongX=(p,x0,x1)=>M.extrude(new C([p]),x1-x0).transform([0,1,0,0, 0,0,1,0, 1,0,0,0, x0,0,0,1].slice()) ;
const hullYZ=(p,x0,x1)=>M.hull(p.flatMap(([y,z])=>[[x0,y,z],[x1,y,z]]));
const hullXZ=(p,y0,y1)=>M.hull(p.flatMap(([x,z])=>[[x,y0,z],[x,y1,z]]));
const S=[15,20];
const pil=(x0,x1,y0,y1,h)=>{let c=[];const w=.4;for(const y of [y0+.0,(y0+y1)/2-.2])for(const x of [x1-w])c.push(box(x,x+w,y,y+w,0,h));return M.union(c)};
const F5=[0,3.8,7.1,10.4,13.7,17], F4=[0,4.2,7.8,11.4,15], F4b=[0,3.8,7.1,10.4,13.7], F3=[0,3.6,6.8,10];
const car=(x,y)=>({x,y});
const D=[];
const add=o=>D.push(o);
const cars2=(x,y)=>[[x,y],[x+2.5,y],[x,y+5],[x+2.5,y+5]];
{ const b=box(1,14,1,13.5,0,15);
 add({n:'네모 하나',idea:'기준이 되는 보통 건물',why:'땅과 용적률이 정한 크기 그대로',ops:['땅에 맞춘 네모','그대로 둔다','1층 한쪽을 비워 차를 넣는다'],fl:F4,st:[b,b],v:[8.4,14,1,11.5,4.2-.4],cars:cars2(8.6,1.3)});}
{ const b=box(1,14,1,14.8,0,16.9); const r=hullYZ([[1,0],[14.8,0],[14.8,9.6],[1,16.9]],1,14);
 add({n:'외쪽지붕',idea:'지붕 한 장을 뒤로 눕힌다',why:'길에는 높은 얼굴, 뒷집에는 낮은 등',ops:['땅에 맞춘 네모','지붕을 뒤로 한 번 눕힌다','1층 한쪽을 비워 차를 넣는다'],fl:F5.slice(0,5),st:[b,r],v:[8.4,14,1,11.5,3.4],cars:cars2(8.6,1.3)});}
{ const b=box(1,14,1,14.7,0,10.4); const r=hullXZ([[1,0],[14,0],[14,10.4],[7.5,17],[1,10.4]],1,14.7);
 add({n:'큰 박공',idea:'집 모양 하나를 크게',why:'주거지 골목에서 바로 읽히는 모양',ops:['땅에 맞춘 네모','길 쪽으로 박공을 올린다','1층 한쪽을 비워 차를 넣는다'],fl:F5.slice(0,5),st:[b,r],v:[8.4,14,1,11.5,3.4],cars:cars2(8.6,1.3)});}
{ const u=13/3; const b=box(1,14,1,14.8,0,10.4); const r=M.union([0,1,2].map(i=>hullXZ([[1+i*u,0],[1+i*u+u,0],[1+i*u+u,10.4],[1+i*u+u/2,14.2],[1+i*u,10.4]],1,14.8)));
 add({n:'나란한 세 채',idea:'같은 집을 셋 되풀이',why:'넓은 앞면을 골목의 집 폭으로 나눈다',ops:['땅에 맞춘 네모','같은 폭 셋으로 나눠 박공을 올린다','두 칸의 1층을 비워 차와 입구를 넣는다'],fl:F5.slice(0,5),st:[b,r],v:[1+u,14,1,11.5,3.4],cars:[[6.1,1.3],[10.5,1.3],[6.1,6.3],[10.5,6.3]],midcol:1+2*u});}
{ const b=box(1,14,1,12,0,17); const r=b.subtract(box(8.4,15,0,6.5,7.1,13.7));
 add({n:'하늘 마당',idea:'모서리를 두 층 높이로 크게 파낸다',why:'3층 손님에게도 볕 드는 바깥 자리',ops:['땅에 맞춘 네모','남동쪽 모서리를 두 층 파낸다','같은 선에 맞춰 1층도 비운다'],fl:F5,st:[b,r],v:[8.4,14,1,11.5,3.4],cars:cars2(8.6,1.3)});}
{ const s=2.76; const b=box(1,14,1,14.8,0,13.7); const r=M.union([box(1,14,1,14.8,0,7.1),box(1,14,1+s,14.8,7,10.4),box(1,14,1+2*s,14.8,10.3,13.7)]);
 add({n:'볕 계단',idea:'위층을 같은 폭으로 물린다',why:'남쪽 볕 드는 테라스가 층마다 생긴다',ops:['땅에 맞춘 네모','3층부터 2.8m씩 뒤로 물린다','1층 한쪽을 비워 차를 넣는다'],fl:F4b,st:[b,r],v:[8.4,14,1,11.5,3.4],cars:cars2(8.6,1.3)});}
{ const b=box(1,14,1,18.5,0,10); const r=box(1,7,1,18.5,0,10).add(box(6.9,14,11.3,18.5,0,10));
 add({n:'마당집',idea:'ㄱ자로 꺾어 마당을 남긴다',why:'낮게 짓는 대신 가게마다 마당을 마주 본다',ops:['10m 이하로 낮고 깊은 네모','길 쪽 모서리를 비워 ㄱ자로','서쪽 날개 1층을 비워 차를 넣는다'],fl:F3,st:[b,r],v:[1,7,1,11.5,3.2],cars:cars2(1.5,1.3),colx:[1,6.6]});}
{ const b=box(1,14,1,14.8,0,17); const r=M.union([box(1,6.5,1,14.8,0,17),box(8.5,14,1,14.8,0,10.4),box(6.4,8.6,6.5,10.5,3.8,10.4)]);
 add({n:'두 채와 골목',idea:'가운데를 갈라 골목을 낸다',why:'안쪽 가게까지 길이 닿고 볕이 든다',ops:['땅에 맞춘 네모','폭 2m로 가르고 한 채는 낮춘다','낮은 채의 1층을 비워 차를 넣는다'],fl:F5,st:[b,r],v:[8.5,14,1,11.5,3.4],cars:cars2(8.7,1.3)});}
{ const b=box(1,10.6,1,14.8,0,13.7); const r=b.add(box(11.1,14,6,12,0,17)).add(box(10.5,11.2,8,10,0,13.7));
 add({n:'밖으로 낸 계단',idea:'계단과 승강기를 탑으로 세운다',why:'층마다 기둥뿐인 넓은 바닥이 남는다',ops:['쓰는 바닥만 담은 네모','코어를 옆에 따로 세운다','몸통 1층을 비워 차를 넣는다'],fl:F4b,st:[b,r],v:[5,10.6,1,11.5,3.4],cars:cars2(5.2,1.3)});}
{ const b=box(1,14,1,14.8,0,13.7); const R=(6.5**2+9)/6,cx=7.5,cy=4-R; const cyl=M.cylinder(20,R,R,96).translate([cx,cy,-1]); const r=b.subtract(cyl);
 add({n:'오목한 앞면',idea:'앞면을 둥글게 한 번 도려낸다',why:'좁은 골목에 사람이 머무는 앞마당',ops:['땅에 맞춘 네모','길 쪽 면을 원호로 도려낸다','1층 한쪽을 비워 차를 넣는다'],fl:F4b,st:[b,r],v:[8.4,14,0,14.3,3.4],cars:cars2(8.6,4.1),cols:[[13.6,1.35],[13.6,8]]});}

// 일조: 10m 이하 1.5, 10~17m 5, 17m 초과 h/2 (2026-11-12 시행)
const bad=M.union([box(-5,20,18.5,30,-1,10),box(-5,20,15,30,10.001,17),hullYZ([[20-8.5,17.001],[30,17.001],[30,40],[0,40]],-5,20)]);
const sideBad=M.union([box(-5,.5,-5,30,-1,40),box(14.5,20,-5,30,-1,40),box(-5,20,-5,.5,-1,40)]);
const mesh=m=>{const g=m.getMesh();const p=[];for(let i=0;i<g.vertProperties.length;i+=g.numProp)p.push(...[0,1,2].map(k=>+g.vertProperties[i+k].toFixed(3)));return{p,i:[...g.triVerts]}};
const carM=(()=>{const a=M.hull([[-.9,-2.2,.3],[.9,-2.2,.3],[-.9,2.2,.3],[.9,2.2,.3],[-.88,-2.15,.85],[.88,-2.15,.85],[-.88,2.15,.9],[.88,2.15,.9]]);const c=M.hull([[-.85,-1.2,.8],[.85,-1.2,.8],[-.85,1.9,.8],[.85,1.9,.8],[-.7,-.4,1.45],[.7,-.4,1.45],[-.7,1.3,1.45],[.7,1.3,1.45]]);return a.add(c)})();
const man=M.hull([[-.2,-.12,0],[.2,-.12,0],[-.2,.12,0],[.2,.12,0],[-.24,-.12,1.4],[.24,-.12,1.4],[-.24,.12,1.4],[.24,.12,1.4]]).add(M.sphere(.15,10).translate([0,0,1.6]));
const out=[];
for(const[i,d]of D.entries()){
 const[x0,x1,y0,y1,h]=d.v; const void_=box(x0===1?0:x0,x1===14?15:x1,0,y1,-1,h);
 let fin=d.st[1].subtract(void_);
 // 두 채: 골목 쪽으로는 비우지 않음 / 밖으로 낸 계단: 탑은 남김
 if(i===8) fin=d.st[1].subtract(box(5,10.6,0,y1,-1,h));
 if(i===7) fin=d.st[1].subtract(box(8.6,15,0,y1,-1,h));
 const cols=[];const ws=d.colx||[x1-.4]; if(d.midcol)ws.push(d.midcol-.2-.0);
 if(d.cols)for(const[x,y]of d.cols)cols.push(box(x,x+.4,y,y+.4,0,h+.05)); else for(const x of ws)for(const y of[y0,6.05])cols.push(box(x,x+.4,y,y+.4,0,h+.05));
 const full=fin.add(M.union(cols));
 const n=d.fl.length-1; const fa=[];let g=0;
 for(let k=0;k<n;k++){const z=d.fl[k]+(k? 2.1:1.5);const a=fin.slice(z).area();fa.push(+a.toFixed(1));g+=a}
 const b=Math.max(...[.5,3,5,6.9,9,10.6].map(z=>d.st[1].slice(z).area())), H=fin.boundingBox().max[2];
 out.push({n:d.n,idea:d.idea,why:d.why,ops:d.ops,gfa:Math.round(g),bcr:+(b/3).toFixed(1),far:Math.round(g/3),h:+H.toFixed(1),fl:n,fa,cars:d.cars,stages:[mesh(d.st[0]),mesh(d.st[1]),mesh(full)]});
 const nc=Math.max(1,Math.round(g/134));
 console.log(i+1,d.n,'연',Math.round(g),fa.join('/'),'건폐',(b/3).toFixed(1),'용',Math.round(g/3),'H',H.toFixed(1),'일조위반',full.intersect(bad).volume().toFixed(3),'이격위반',full.intersect(sideBad).volume().toFixed(3),'차 필요',nc,'있음',d.cars.length,'덩어리',full.decompose().length,
 '차충돌',d.cars.map(([x,y])=>full.intersect(box(x+.2,x+2.3,y,y+4.9,.05,2)).volume().toFixed(2)).join(','));
}
fs.writeFileSync('site/data.js','window.MASS='+JSON.stringify({car:mesh(carM),man:mesh(man),d:out})+';');
