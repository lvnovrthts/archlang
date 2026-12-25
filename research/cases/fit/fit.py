import numpy as np, itertools, json, time
from scipy import ndimage as nd
S=0.1; EPS=1e-6
def items(W,D,kind):
    """몸체/쓰는 자리/등진 벽. 0위(문 벽) 1오른쪽 2아래(창) 3왼쪽"""
    w,d,front,sides=kind; out=[]
    for wall in range(4):
        L=W if wall in(0,2) else D; P=D if wall in(0,2) else W
        if w>L+EPS or d>P+EPS: continue
        ts=sorted(set(list(np.round(np.arange(0,L-w+EPS,S),3))+[round(L-w,3)]))
        for t in ts:
            zs=[]
            if front: zs.append([(t,d,t+w,d+front)])
            else: 
                if sides[0]==1: zs+=[[(t-sides[1],0,t,d)],[(t+w,0,t+w+sides[1],d)]]
                else: zs.append([(t-sides[1],0,t,d),(t+w,0,t+w+sides[1],d),(t,d,t+w,d+sides[1])])
            for z in zs:
                if any(a<-EPS or c>L+EPS or e>P+EPS for a,b,c,e in z): continue
                def m(r):
                    a,b,c,e=r
                    return {0:(a,b,c,e),2:(a,D-e,c,D-b),1:(W-e,a,W-b,c),3:(b,a,e,c)}[wall]
                out.append((m((t,0,t+w,d)),[m(q) for q in z],wall))
    return out
ov=lambda a,b:a[0]<b[2]-EPS and b[0]<a[2]-EPS and a[1]<b[3]-EPS and b[1]<a[3]-EPS
def OV(A,B): return (A[:,None,0]<B[None,:,2]-EPS)&(B[None,:,0]<A[:,None,2]-EPS)&(A[:,None,1]<B[None,:,3]-EPS)&(B[None,:,1]<A[:,None,3]-EPS)
SETS={'single':[(1.0,2.0,0,(1,.6)),(1.2,.6,.9,None),(1.2,.6,.9,None)],'double':[(1.5,2.0,0,(2,.6)),(1.8,.6,.9,None)]}
R=0.05
yy,xx=np.mgrid[-6:7,-6:7]; DISC=(xx*xx+yy*yy)<=36   # 지름 0.6 m 사람
def path(W,D,bodies,zones):
    nx,ny=int(round(W/R)),int(round(D/R)); f=np.ones((ny+2,nx+2),bool); f[0]=f[-1]=0; f[:,0]=f[:,-1]=0
    X=(np.arange(nx)+.5)*R; Y=(np.arange(ny)+.5)*R
    for a in bodies: f[np.ix_(np.r_[False,(Y>a[1])&(Y<a[3]),False],np.r_[False,(X>a[0])&(X<a[2]),False])]=0
    door=(X>W-.9)&(X<W); f[0,np.r_[False,door,False]]=1
    f=np.pad(f,8); f[:9,8:-8]=np.where(np.r_[False,door,False],1,0)
    c=nd.distance_transform_edt(f)*R>=0.3-0.03
    lab,_=nd.label(c); l=lab[10:10+12, 8+1+int((W-.9)/R):8+1+nx]; ids=set(l[l>0])
    if not ids: return False,None
    reach=nd.distance_transform_edt(~np.isin(lab,list(ids)))*R<=0.33
    reach=reach[9:-9,9:-9]&f[9:-9,9:-9]
    ok=all(reach[np.ix_((Y>z[1])&(Y<z[3]),(X>z[0])&(X<z[2]))].any() for z in zones)
    return ok,reach
def solve(W,D,name,keep=False):
    door=(W-.9,0,W,.9); ww=min(1.8,W-.6); win=((W-ww)/2,D-.3,(W+ww)/2,D)
    I=[]
    for k,kind in enumerate(SETS[name]):
        I.append([x for x in items(W,D,kind) if not ov(x[0],door) and not(k==1 and x[2]==2 and ov(x[0],win))])
    if not all(I): return 0,0,[]
    n=len(I); A=[np.array([x[0] for x in L]) for L in I]
    def comp(i,j):
        c=~OV(A[i],A[j])
        for a in range(len(I[i][0][1])): c&=~OV(np.array([x[1][a] for x in I[i]]),A[j])
        for a in range(len(I[j][0][1])): c&=~OV(A[i],np.array([x[1][a] for x in I[j]]))
        return c
    walls=[np.array([x[2] for x in L]) for L in I]; ways=[];tot=0
    C01=comp(0,1); 
    if n==3: C02=comp(0,2); C12=comp(1,2)
    rng=np.random.default_rng(1)
    for ws in itertools.product(range(4),repeat=n):
        idx=[np.where(walls[k]==ws[k])[0] for k in range(n)]
        if not all(len(i) for i in idx): continue
        M=C01[np.ix_(idx[0],idx[1])]
        if n==3: T=M[:,:,None]&C02[np.ix_(idx[0],idx[2])][:,None,:]&C12[np.ix_(idx[1],idx[2])][None]
        else: T=M
        cand=np.argwhere(T); tot+=len(cand)
        if not len(cand): continue
        for q in cand[rng.permutation(len(cand))[:25]]:
            p=[I[k][idx[k][q[k]]] for k in range(n)]
            ok,re=path(W,D,[x[0] for x in p],[z for x in p for z in x[1]])
            if ok: ways.append((ws,p)); break
    return len(ways),tot,ways
if __name__=='__main__':
    t=time.time()
    for W,D in((3.03,3.25),(3.63,3.36),(2.7,3.5)):
        for s in SETS: a,b,w=solve(W,D,s); print(W,D,s,'ways',a,'placements',b,[x[0] for x in w][:20])
    print(time.time()-t)
