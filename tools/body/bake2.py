"""Stage 2: rename/merge bones, curl the fingers, and retarget the mesh so its joints sit exactly on the pose solver's skeleton."""
import json,pickle,numpy as np
B='/home/claude/ext3/mpfb2/src/mpfb/data/'
d=np.load('raw.npz');V=d['V'].copy();VT=d['VT'];G,J=pickle.load(open('raw.pkl','rb'))
W=json.load(open(B+'rigs/standard/weights.game_engine.json'))['weights']
norm=lambda v:v/np.linalg.norm(v)
S=1.045                                   # overall size, so limb lengths land close to the solver's
V*=S;J={k:v*S for k,v in J.items()}
D=dict(sh=.19,shY=.47,hip=.095,hipY=-.04,ua=.30,fa=.27,th=.45,sn=.44,neck=.60)
nV=len(V)
def mat(R=np.eye(3),t=(0,0,0)):
    M=np.eye(4);M[:3,:3]=R;M[:3,3]=t;return M
def rot(ax,a):
    ax=norm(np.array(ax,float));K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]);return np.eye(3)+np.sin(a)*K+(1-np.cos(a))*K@K
def arc(a,b):
    a,b=norm(a),norm(b);c=np.cross(a,b);s=np.linalg.norm(c)
    return np.eye(3) if s<1e-8 else rot(c,np.arctan2(s,a@b))
def apply(M,P):return P@M[:3,:3].T+M[:3,3]
# ---- finger curl (grip) and flat hand, computed on the source pose
side={}
def hand_pose(curl,thumb,spread=0):
    P=V.copy()
    for s,sx in(('l',1),('r',-1)):
        el,wr=J[s+'-elbow'],J[s+'-hand']
        f=norm(J[s+'-finger-3-1']-wr)               # along the hand
        across=norm(J[s+'-finger-2-1']-J[s+'-finger-5-1']) # pinky -> index
        palm=norm(np.cross(f,across))*(1 if s=='l' else -1)
        side[s]=(f,across,palm)
        nm={2:'index',3:'middle',4:'ring',5:'pinky',1:'thumb'}
        Mw=np.zeros((nV,4,4));tw=np.zeros(nV)
        for k in(2,3,4,5,1):
            M=np.eye(4)
            for j in(1,2,3):
                piv=J[f'{s}-finger-{k}-{j}'];
                if k==1:
                    ax=norm(f*.9+across*.35)*(1 if s=='l' else -1);a=thumb[j-1]
                else:
                    ax=across*(1 if s=='l' else -1);a=curl[j-1]
                p4=apply(M,piv[None])[0];R=M[:3,:3]@rot(ax,a)@np.linalg.inv(M[:3,:3])
                M=mat(R,p4-R@p4)@M
                for i,w in W[f'{nm[k]}_0{j}_{s}']:Mw[i]+=w*M;tw[i]+=w
        Mw+=(1-tw)[:,None,None]*np.eye(4);m=tw>0
        H=np.c_[P,np.ones(nV)];P[m]=np.einsum('nij,nj->ni',Mw[m],H[m])[:,:3]
    return P
r=np.radians
Pgrip=hand_pose([r(62),r(78),r(48)],[r(28),r(22),r(38)])
Pflat=hand_pose([r(-6),r(-10),r(-6)],[r(-4),r(-4),r(0)])
Prelax=hand_pose([r(16),r(20),r(14)],[r(6),r(6),r(6)])
# ---- bones of the app's figure
BN=['pelvis','spine','waist','chest','neck','head','clavL','clavR','uaL','uaR','ubL','ubR','faL','faR','fbL','fbR','handL','handR','thL','thR','tbL','tbR','snL','snR','ftL','ftR','toL','toR']
BI={b:i for i,b in enumerate(BN)};WT=np.zeros((nV,len(BN)))
def put(src,dst,f=None):
    for i,w in W[src]:WT[i,BI[dst]]+=w if f is None else w*f[i]
def along(a,b,lo,hi):
    a,b=J[a],J[b];t=((V-a)@(b-a))/((b-a)@(b-a));t=np.clip((t-lo)/(hi-lo),0,1);return t*t*(3-2*t)
for a,b in(('pelvis','pelvis'),('spine_01','spine'),('spine_02','waist'),('spine_03','chest'),('neck_01','neck'),('head','head')):put(a,b)
for s,X in(('l','L'),('r','R')):
    put('clavicle_'+s,'clav'+X)
    f=along(s+'-shoulder',s+'-elbow',.15,.75);put('upperarm_'+s,'ua'+X,1-f);put('upperarm_'+s,'ub'+X,f)
    f=along(s+'-elbow',s+'-hand',.15,.9);put('lowerarm_'+s,'fa'+X,1-f);put('lowerarm_'+s,'fb'+X,f)
    for k in['hand']+[f'{n}_0{j}' for n in('thumb','index','middle','ring','pinky') for j in(1,2,3)]:put(f'{k}_{s}','hand'+X)
    f=along(s+'-upper-leg',s+'-knee',.1,.7);put('thigh_'+s,'th'+X,1-f);put('thigh_'+s,'tb'+X,f)
    put('calf_'+s,'sn'+X);put('foot_'+s,'ft'+X);put('ball_'+s,'to'+X)
WT/=np.maximum(WT.sum(1,keepdims=True),1e-9)
# ---- source joints, and where they go on the solver's skeleton (pelvis at origin)
hipM=(J['l-upper-leg']+J['r-upper-leg'])/2;shM=(J['l-shoulder']+J['r-shoulder'])/2
tilt=arc(shM-hipM,np.array([0,1.,0]))           # shoulders straight above hips, as the solver assumes
ky=(D['shY']-D['hipY'])/np.linalg.norm(shM-hipM)
print('torso stretch',round(ky,3),'hip half',J['l-upper-leg'][0],'sh half',J['l-shoulder'][0])
Torso=mat(np.diag([1.0,ky,1.0])@tilt);Torso[:3,3]=np.array([0,D['hipY'],0])-Torso[:3,:3]@hipM
Tm=lambda p:apply(Torso,p[None])[0]
M={b:Torso.copy() for b in BN}
RJ={}
for s,X,sx in(('l','L',1),('r','R',-1)):
    def seg(a,b,A,B_,g=1.0):      # map source segment a->b on A->B_: rotate, stretch along the axis only
        u=norm(b-a);k=np.linalg.norm(B_-A)/np.linalg.norm(b-a);R=arc(b-a,B_-A);St=g*np.eye(3)+(k-g)*np.outer(u,u);m=mat(R@St);m[:3,3]=A-m[:3,:3]@a;return m,k
    sh,el,wr=(J[s+'-'+k] for k in('shoulder','elbow','hand'));A0=np.array([sx*D['sh'],D['shY'],0.])
    E0=A0+norm(tilt@(el-sh))*D['ua'];dr=norm(tilt@(wr-el));dr=norm(dr*np.array([1,1,.55]))  # straighter elbow at rest
    W0=E0+dr*D['fa']
    m,k1=seg(sh,el,A0,E0,1.13);M['ua'+X]=M['ub'+X]=m
    m,k2=seg(el,wr,E0,W0,1.1);M['fa'+X]=M['fb'+X]=m
    Rf=arc(wr-el,W0-E0);h=mat(Rf);h[:3,3]=W0-Rf@wr;M['hand'+X]=h
    c=Torso.copy();c[:3,3]+=(A0-Tm(sh))*1.0;M['clav'+X]=c
    hp,kn,an=(J[s+'-'+k] for k in('upper-leg','knee','ankle'));H0=np.array([sx*D['hip'],D['hipY'],0.])
    u=norm(norm(tilt@(kn-hp))*np.array([.45,1,.6]));K0=H0+u*D['th'];v=norm(norm(tilt@(an-kn))*np.array([.45,1,.5]));N0=K0+v*D['sn']
    m,k3=seg(hp,kn,H0,K0,1.05);M['th'+X]=M['tb'+X]=m
    m,k4=seg(kn,an,K0,N0,1.04);M['sn'+X]=m
    f=J[s+'-foot-1']-an;ff=f.copy();Rf=np.eye(3);a=np.arctan2(f[0],f[2]);Rf=rot([0,1,0],-a*.8);h=mat(Rf);h[:3,3]=N0-Rf@an;M['ft'+X]=M['to'+X]=h
    RJ.update({'sh'+X:A0,'el'+X:E0,'wr'+X:W0,'hip'+X:H0,'kn'+X:K0,'an'+X:N0})
    fa,ac,pl=side[s];R=M['hand'+X][:3,:3];RJ['hf'+X]=R@fa;RJ['hx'+X]=R@ac
    ft=M['ft'+X][:3,:3]@(J[s+'-foot-1']-an);RJ['fd'+X]=norm(ft);RJ['ball'+X]=apply(M['ft'+X],J[s+'-foot-1'][None])[0]
    print(X,'stretch',*(round(k,3) for k in(k1,k2,k3,k4)))
nk=Tm(J['neck']);hd=Tm(J['head']);print('neck',nk,'head',hd)
for s,X in(('l','L'),('r','R')):RJ['clav'+X]=Tm(J[s+'-clavicle'])
RJ['neck']=nk;RJ['head']=hd
for k,n in(('spine','spine-4'),('waist','spine-3'),('chest','spine-2')):RJ[k]=Tm(J[n])
Ms=np.stack([M[b] for b in BN]);Mv=np.einsum('nb,bij->nij',WT,Ms)
def lbs(P):return np.einsum('nij,nj->ni',Mv,np.c_[P,np.ones(nV)])[:,:3]
P0=lbs(Prelax);P1=lbs(Pgrip);P2=lbs(Pflat)
body=[f for k in('body',) for f in G[k]];eyes=[f for k in('helper-l-eye','helper-r-eye') for f in G[k]]
ev=sorted({v for f in eyes for v,_ in f});WT[ev]=0;WT[ev,BI['head']]=1
Mh=M['head']
for P in(P0,P1,P2):P[ev]=apply(Mh,V[ev])
bv=sorted({v for f in body for v,_ in f});print('feet y',P0[bv][:,1].min(),'top',P0[bv][:,1].max(),'ankle',RJ['anL'])
pickle.dump(dict(P0=P0,P1=P1,P2=P2,WT=WT,BN=BN,RJ=RJ,body=body,eyes=eyes,VT=VT),open('rest.pkl','wb'))
