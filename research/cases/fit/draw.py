import json,time,numpy as np
from fit import *
W,D=3.03,3.25
_,_,ways=solve(W,D,'single')
def score(p):
    ok,re=path(W,D,[x[0] for x in p],[z for x in p for z in x[1]]); return re.sum()*R*R,re
ways=[(ws,p,*score(p)) for ws,p in ways]; ways.sort(key=lambda w:-w[2])
pick=[ways[0]]; 
for w in ways[1:]:
    if len(pick)<3 and all(w[0][0]!=q[0][0] for q in pick): pick.append(w)
print([(w[0],round(w[2],2)) for w in pick], 'min',round(ways[-1][2],2))
z=62
def room(w,ox,oy):
    ws,p,a,re=w; s=f'<g transform="translate({ox},{oy})">'
    X=lambda v:round(v*z,1)
    for iy,ix in np.argwhere(re): s+=f'<rect x="{X(ix*R)}" y="{X(iy*R)}" width="{R*z+.4:.1f}" height="{R*z+.4:.1f}" fill="#d5e6fa"/>'
    for (b,zs,_),n in zip(p,('침대','장','책상')):
        for q in zs: s+=f'<rect x="{X(q[0])}" y="{X(q[1])}" width="{X(q[2]-q[0])}" height="{X(q[3]-q[1])}" fill="none" stroke="#257de0" stroke-width="1.2" stroke-dasharray="4 3"/>'
    for (b,zs,_),n in zip(p,('침대','장','책상')):
        s+=f'<rect x="{X(b[0])}" y="{X(b[1])}" width="{X(b[2]-b[0])}" height="{X(b[3]-b[1])}" fill="#e3e6ea" stroke="#15171a" stroke-width="1.4"/><text x="{X((b[0]+b[2])/2)}" y="{X((b[1]+b[3])/2)+6}" text-anchor="middle" font-size="17">{n}</text>'
    w0,d0,t=X(W),X(D),8
    s+=f'<path d="M{X(W-.9)},{-t/2} H{-t/2} V{d0+t/2} H{X((W-1.8)/2)} M{X((W+1.8)/2)},{d0+t/2} H{w0+t/2} V{-t/2}" fill="none" stroke="#15171a" stroke-width="{t}"/>'
    s+=f'<path d="M{X((W-1.8)/2)},{d0+1} H{X((W+1.8)/2)} M{X((W-1.8)/2)},{d0+7} H{X((W+1.8)/2)}" stroke="#15171a" stroke-width="1.2"/>'
    s+=f'<path d="M{w0},0 V{X(.9)} A{X(.9)},{X(.9)} 0 0 1 {X(W-.9)},0" fill="none" stroke="#15171a" stroke-width="1.2"/>'
    return s+f'<text x="{w0/2}" y="{d0+36}" text-anchor="middle" font-size="18">남는 바닥 {a:.1f}㎡</text></g>'
g=[round(2.1+.1*i,1) for i in range(22)]
t=time.time(); H={s:{(a,b):solve(a,b,s)[0] for a in g for b in g} for s in SETS}; print(time.time()-t)
mx=max(H['single'].values()); print('max',mx,max(H['double'].values()))
print('single min area',min((a*b,a,b) for (a,b),v in H['single'].items() if v>0),'double',min((a*b,a,b) for (a,b),v in H['double'].items() if v>0))
def heat(s,ox,oy,title):
    c=13.5; o=f'<g transform="translate({ox},{oy})"><text x="0" y="-14" font-size="18" font-weight="600">{title}</text>'
    for (a,b),v in H[s].items():
        i,j=g.index(a),g.index(b); y=(len(g)-1-j)*c
        col='#f1f2f4' if v==0 else ['#d5e6fa','#a5caf3','#6aa7ea','#257de0','#134f94'][0 if v<=2 else 1 if v<=8 else 2 if v<=20 else 3 if v<=35 else 4]
        o+=f'<rect x="{i*c:.1f}" y="{y:.1f}" width="{c-1}" height="{c-1}" fill="{col}"/>'
    n=len(g)*c
    for v in (2.1,2.7,3.3,3.9): i=(v-2.1)/.1*c+c/2; o+=f'<text x="{i}" y="{n+20}" text-anchor="middle" font-size="15">{v}</text><text x="-8" y="{n-i+5}" text-anchor="end" font-size="15">{v}</text>'
    o+=f'<text x="{n/2}" y="{n+42}" text-anchor="middle" font-size="16">방의 폭 (m)</text>'
    for a,b,l in ((3.03,3.25,'작은 방'),(3.63,3.36,'안방')):
        x=(a-2.1)/.1*c+c/2; y=n-((b-2.1)/.1*c+c/2); o+=f'<circle cx="{x}" cy="{y}" r="6" fill="#fff" stroke="#15171a" stroke-width="2.5"/><text x="{x}" y="{y-12}" text-anchor="middle" font-size="15" font-weight="600" stroke="#fff" stroke-width="4" paint-order="stroke">{l}</text>'
    return o+'</g>'
s='<meta charset=utf-8><style>body{margin:0;background:#fff}svg{font-family:sans-serif;fill:#15171a}</style><svg width="760" height="800" viewBox="0 0 760 800"><text x="24" y="32" font-size="21" font-weight="600">같은 방(LH 84A1 작은 방)에 놓는 세 가지</text><text x="24" y="58" font-size="16" fill="#4a525c">파란 칸은 문에서 걸어 닿는 바닥, 점선은 쓰는 자리</text>'
for k,w in enumerate(pick): s+=room(w,36+k*242,84)
s+='<text x="24" y="376" font-size="21" font-weight="600">방 크기마다 놓는 방법이 몇 가지인가</text>'+heat('single',62,424,'1인 침대 + 장 + 책상')+heat('double',430,424,'2인 침대 + 장')
x=62
for c,l in (('#f1f2f4','안 됨'),('#d5e6fa','1~2'),('#a5caf3','3~8'),('#6aa7ea','9~20'),('#257de0','21~35'),('#134f94','36 이상')): s+=f'<rect x="{x}" y="774" width="16" height="16" fill="{c}" stroke="#9aa1aa" stroke-width=".6"/><text x="{x+22}" y="788" font-size="16">{l}</text>'; x+=105
open('fit.html','w').write(s+'</svg>')
json.dump({k:{f'{a}x{b}':v for (a,b),v in h.items()} for k,h in H.items()},open('heat.json','w'))
