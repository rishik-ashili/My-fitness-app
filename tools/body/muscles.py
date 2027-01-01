"""Stage 3: paint the muscle map in UV space. Each muscle is a few strands laid on the surface; every texel belongs to the
nearest strand (distance / strand radius). Output map: R = muscle id * 8, G = height (bulge + fibres), B = line/tone."""
import cv2,sys;from common import *
SZ=1024
R=pickle.load(open('rest.pkl','rb'));P=R['P0'];RJ=R['RJ'];WT=R['WT'];BN=R['BN'];TT=tris(R['body']+R['eyes']);T=TT[:,:,0];N=vnormals(P,T);VT=R['VT']
nr=lambda v:v/np.linalg.norm(v)
# ---- surface look-ups used to lay strands
def viewmap(v,box,ppu=500):
    i,b=ortho(P,T,v,box,ppu);r,f=(np.array(a,float) for a in VIEWS[v]);return i,b,box,ppu,r
VM={v:viewmap(v,(-.8,.8,-1.05,.95)) for v in('front','back')}
def onto(v,x,y):
    i,b,box,ppu,r=VM[v];u=int((x*r[0]-box[0])*ppu);w=int((box[3]-y)*ppu)
    for k in range(0,40):                      # step inward until we hit the body
        uu=u-int(np.sign(x*r[0])*k)
        if i[w,uu]>=0:break
    t=T[i[w,uu]];bb=b[w,uu];return P[t[0]]*bb[0]+P[t[1]]*bb[1]+P[t[2]]*(1-bb.sum())
armW=sum(WT[:,BN.index(b)] for b in('uaL','ubL','faL','fbL','handL'));legW=sum(WT[:,BN.index(b)] for b in('thL','tbL','snL','ftL','toL'))
def limb(a,b,front,wsel):
    u=nr(b-a);f=nr(front-u*(front@u));l=np.cross(u,f);l*=np.sign(l@np.array([1,.6,0]))or 1;ln=np.linalg.norm(b-a);idx=np.where(wsel>.45)[0];Q=P[idx]
    t=(Q-a)@u/ln;rx=Q-a-np.outer((Q-a)@u,u);ph=np.degrees(np.arctan2(rx@l,rx@f));rad=np.linalg.norm(rx,axis=1)
    def at(tt,p):
        dph=np.abs((ph-p+180)%360-180);c=((t-tt)*ln/.022)**2+(dph/17)**2;k=np.argsort(c)[:5];w=np.exp(-c[k]*.5)+1e-9;r_=(rad[k]*w).sum()/w.sum()
        return a+u*ln*tt+(f*np.cos(np.radians(p))+l*np.sin(np.radians(p)))*r_
    return at
sh,el,wr,hp,kn,an=(RJ[k+'L'] for k in('sh','el','wr','hip','kn','an'))
Z=np.array([0,0,1.])
UA=limb(sh,el,Z,armW);FA=limb(el,wr,Z,armW);TH=limb(hp,kn,Z,legW);SN=limb(kn,an,Z,legW)
F=lambda x,y:onto('front',x,y);K=lambda x,y:onto('back',x,y)
M=[];  # (group id, name, [(points, radius)], bulge)
ID=dict(skin=0,chest_u=1,chest=2,delt_f=3,delt_m=4,delt_r=5,biceps=6,brach=7,triceps=8,tri_lat=9,fore_f=10,fore_e=11,abs=12,obl=13,serr=14,trap=15,trap_l=16,teres=17,lats=18,erect=19,glute=20,gmed=21,quad=22,vlat=23,vmed=24,adduct=25,ham=26,calf=27,soleus=28,tib=29,neck=30,bone=31)
def m(k,strands,bulge=1.,fib=1.):M.append((ID[k],k,[([np.asarray(q,float) for q in pts],r) for pts,r in strands],bulge,fib))
E2=lambda pts,r:(pts,r)
m('chest_u',[E2([F(.045,.505),F(.12,.478),F(.19,.443)],.030),E2([F(.10,.515),F(.15,.485),F(.20,.45)],.024)])
m('chest',[E2([F(.014,.462),F(.09,.445),F(.185,.42)],.030),E2([F(.014,.415),F(.085,.405),F(.18,.408)],.030),E2([F(.016,.370),F(.085,.365),F(.172,.398)],.030),E2([F(.035,.338),F(.095,.335),F(.16,.385)],.027)],1.15)
m('delt_f',[E2([F(.155,.525),UA(.22,48),UA(.52,68)],.032)])
m('delt_m',[E2([F(.20,.535),UA(.10,92),UA(.30,92),UA(.56,86)],.036)],1.1)
m('delt_r',[E2([K(.16,.515),UA(.16,138),UA(.50,106)],.033)])
m('biceps',[E2([UA(.30,18),UA(.5,16),UA(.7,10),UA(.97,4)],.027),E2([UA(.28,-22),UA(.5,-24),UA(.7,-18),UA(.95,-8)],.026)],1.35)
m('brach',[E2([UA(.58,70),UA(.8,62),UA(.98,48)],.021),E2([UA(.6,-66),UA(.8,-58),UA(.95,-40)],.017)],.8)
m('triceps',[E2([UA(.16,-150),UA(.4,-140),UA(.62,-142),UA(.78,-155)],.036)],1.2)
m('tri_lat',[E2([UA(.30,122),UA(.52,124),UA(.72,142)],.037)],1.2)
m('bone',[E2([UA(.80,180),UA(1.0,178)],.018)],.0,.4)
m('fore_f',[E2([FA(-.05,-30),FA(.2,-22),FA(.5,-10),FA(.95,0)],.027),E2([FA(-.02,-80),FA(.25,-75),FA(.55,-65),FA(.95,-50)],.027)],.9)
m('fore_e',[E2([UA(.86,62),FA(.08,48),FA(.35,42),FA(.9,45)],.025),E2([FA(.02,105),FA(.25,100),FA(.55,95),FA(.95,95)],.026),E2([FA(.05,160),FA(.3,155),FA(.6,150),FA(.95,150)],.027)],.9)
for y0,y1 in((.300,.268),(.240,.208),(.178,.135),(.095,.0)):
    m('abs',[E2([F(.034,y0),F(.034,y1)],.031)],1.2,.5)
m('obl',[E2([F(.135,.245),F(.085,.205)],.026),E2([F(.14,.195),F(.083,.15)],.028),E2([F(.142,.14),F(.085,.085)],.030),E2([F(.14,.08),F(.09,.02)],.03),E2([K(.13,.17),K(.14,.09)],.022)],.7)
m('serr',[E2([F(.165,.345),F(.128,.312)],.0145)]);m('serr',[E2([F(.157,.313),F(.118,.285)],.0145)]);m('serr',[E2([F(.15,.28),F(.108,.262)],.0135)])
m('trap',[E2([K(.022,.63),K(.06,.575),K(.155,.53)],.030),E2([F(.055,.585),F(.14,.54)],.020),E2([K(.014,.50),K(.08,.505),K(.14,.505)],.032),E2([K(.012,.57),K(.06,.545)],.03)])
m('trap_l',[E2([K(.012,.43),K(.06,.455),K(.095,.47)],.026),E2([K(.011,.36),K(.045,.41),K(.075,.445)],.022),E2([K(.011,.30),K(.03,.345)],.016)],.9)
m('teres',[E2([K(.085,.425),K(.13,.445),K(.18,.47)],.026),E2([K(.105,.385),K(.15,.41),K(.19,.43)],.019)],1.1)
m('lats',[E2([K(.045,.36),K(.09,.375),K(.10,.35)],.02),E2([K(.05,.335),K(.11,.345),K(.172,.385)],.028),E2([K(.055,.275),K(.115,.295),K(.168,.35)],.030),E2([K(.065,.21),K(.115,.24),K(.155,.31)],.029),E2([K(.085,.145),K(.12,.19)],.023),E2([F(.178,.37),F(.165,.31)],.014)],1.05)
m('erect',[E2([K(.026,.29),K(.030,.2),K(.032,.12),K(.03,.06)],.025)],1.15)
m('glute',[E2([K(.035,.055),K(.08,.01),K(.135,-.055)],.038),E2([K(.025,.0),K(.07,-.045),K(.12,-.10)],.04),E2([K(.03,-.055),K(.075,-.095)],.032)],1.,.8)
m('gmed',[E2([K(.095,.075),K(.15,.0)],.033),E2([F(.14,.05),F(.155,-.02)],.026)],.8)
m('quad',[E2([TH(.06,18),TH(.3,8),TH(.55,2),TH(.80,0)],.034)],1.15)
m('vlat',[E2([TH(.14,72),TH(.4,58),TH(.65,50),TH(.88,42)],.040)],1.1)
m('vmed',[E2([TH(.50,-42),TH(.72,-44),TH(.90,-44)],.032)],1.35)
m('adduct',[E2([TH(.02,-40),TH(.25,-75),TH(.5,-92)],.04),E2([TH(.1,-110),TH(.4,-112),TH(.75,-105),TH(.97,-100)],.032)],.8)
m('ham',[E2([TH(.24,140),TH(.5,140),TH(.75,136),TH(1.0,120)],.036)],1.1)
m('ham',[E2([TH(.24,-165),TH(.5,-160),TH(.75,-150),TH(1.0,-130)],.036)],1.1)
m('bone',[E2([TH(.94,0),SN(.06,-4)],.026),E2([TH(.3,92),TH(.9,95)],.012)],.0,.3)
m('calf',[E2([SN(.0,-155),SN(.2,-142),SN(.42,-140)],.037)],1.3)
m('calf',[E2([SN(.0,155),SN(.2,142),SN(.40,142)],.035)],1.3)
m('soleus',[E2([SN(.3,-95),SN(.5,-105),SN(.68,-130)],.022),E2([SN(.25,100),SN(.5,108),SN(.68,135)],.022)],.7)
m('bone',[E2([SN(.62,180),SN(1.0,180)],.016),E2([SN(.1,-38),SN(.5,-38),SN(1.0,-45)],.019)],.0,.3)
m('tib',[E2([SN(.08,22),SN(.3,18),SN(.55,8),SN(.85,-5)],.024),E2([SN(.1,65),SN(.35,62),SN(.7,60)],.021)],.95)
m('neck',[E2([F(.018,.545),F(.04,.60),F(.062,.655)],.016)],1.1)
if __name__=='__main__':
    uv=VT[TT[:,:,1]].copy();Tuv=np.zeros((len(T),3,3));Tuv[:,:,0]=uv[:,:,0]*SZ;Tuv[:,:,1]=(1-uv[:,:,1])*SZ
    i,b=rast(Tuv,SZ,SZ);mk=i>=0;t=T[i[mk]];w=np.c_[b[mk],1-b[mk].sum(1)][...,None]
    p=(P[t]*w).sum(1);n=(N[t]*w).sum(1);n/=np.linalg.norm(n,axis=1,keepdims=True);ww=(WT[t]*w).sum(1);left=p[:,0]>=0
    print('uv coverage',round(mk.mean(),3));q=p.copy();q[:,0]=np.abs(q[:,0]);nq=n.copy();nq[~left,0]*=-1
    def g(*bs):return sum(ww[:,BN.index(x+('L' if 0 else s))] for x in bs for s in(('L','R') if x not in('pelvis','spine','waist','chest','neck','head') else ('',)))
    wl={'arm':g('ua','ub'),'fore':g('fa','fb'),'hand':g('hand'),'leg':g('th','tb'),'shin':g('sn'),'foot':g('ft','to'),'head':g('head'),'neck':g('neck'),'tor':g('pelvis','spine','waist','chest','clav')}
    REG={'biceps':('arm',),'brach':('arm','fore'),'triceps':('arm',),'tri_lat':('arm',),'fore_f':('fore','arm'),'fore_e':('fore','arm'),'delt_f':('arm','tor'),'delt_m':('arm','tor'),'delt_r':('arm','tor'),'quad':('leg','tor'),'vlat':('leg',),'vmed':('leg','shin'),'adduct':('leg',),'ham':('leg','shin'),'calf':('shin','leg'),'soleus':('shin',),'tib':('shin',),'glute':('tor','leg'),'gmed':('tor','leg'),'neck':('neck','tor','head'),'bone':('leg','shin','arm','fore')}
    nT=len(p);best=np.full(nT,9.);sec=np.full(nT,9.);bid=np.zeros(nT,int);bk=np.full(nT,-1);h=np.zeros(nT);ac=np.zeros(nT)
    bul=np.zeros(nT);fibr=np.zeros(nT)
    for k,(gid,name,strands,bl,fb) in enumerate(M):
        s=np.full(nT,9.);a=np.zeros(nT)
        for j,(pts,r) in enumerate(strands):
            L=0
            for A,Bp in zip(pts[:-1],pts[1:]):
                d=Bp-A;l2=d@d;tt=np.clip((q-A)@d/l2,0,1);v=q-A-tt[:,None]*d;ds=np.linalg.norm(v,axis=1)/r
                side=np.einsum('ij,ij->i',np.cross(nq,d/np.sqrt(l2)),v);c=ds<s;s[c]=ds[c];a[c]=side[c]/r+j*2.2
        reg=sum(wl[x] for x in REG.get(name,('tor','arm') if name.startswith('chest') or name in('teres','lats','trap') else ('tor',)));s=s+np.clip(.5-reg,0,1)*6
        c=s<best;cc=~c&(s<sec);sec[c]=best[c];sec[cc]=s[cc];best[c]=s[c];bid[c]=gid;bk[c]=k;ac[c]=a[c];bul[c]=bl;fibr[c]=fb
    none=best>1.32;gap=np.minimum(sec,1.45)-best
    ss=lambda x,a_,b_:(lambda t_:t_*t_*(3-2*t_))(np.clip((x-a_)/(b_-a_),0,1))
    edge=ss(gap,0,.55)*ss(1.34-best,0,.35)
    rng=np.random.default_rng(3);ph=rng.uniform(0,6,200)[bk]
    f1=np.sin(ac*15+ph+np.sin(ac*5.3+ph)*1.3)*.5+np.sin(ac*33+ph*2)*.3
    height=np.where(none,0,(.25+.75*np.sqrt(np.clip(1-np.minimum(best,1)**2*.85,0,1)))*edge*bul*.72)+np.where(none,0,f1*fibr*.035*edge)
    line=np.where(none,0,np.exp(-(gap/.10)**2))*(best<1.3)
    tone=1-.50*line+np.where(none,0,f1*fibr*.055*edge)-np.where(none,.03,0)
    bid=np.where(none,0,bid);bid=np.where(bid==31,0,bid)
    # shorts and hair
    y=q[:,1];legt=(q-hp)@nr(kn-hp)/np.linalg.norm(kn-hp)
    hemy=-.235+.02*np.sin(np.arctan2(q[:,2],q[:,0]-.1)*1)
    shorts=(wl['hand']+wl['fore']+wl['arm']<.3)&(y<.062)&(y>hemy)
    band=shorts&(y>.040)
    hd=p-RJ['head'];hl=.098+np.where(hd[:,2]>.035,.10*(hd[:,2]-.035),(hd[:,2]-.035)*.95)   # hairline: high at the forehead, sloping down past the ears to the nape
    hair=(wl['head']+wl['neck']>.6)&(hd[:,1]>np.maximum(hl,-.005))&~((np.abs(hd[:,0])>.072)&(hd[:,2]>-.055)&(hd[:,1]<.05))
    kind=np.zeros(nT);kind[shorts]=1;kind[band]=2;kind[hair]=3
    height[shorts]=height[shorts]*.35+.25;tone[shorts]=1-.15*line[shorts]
    yh=np.abs(y-hemy);tone[shorts&(yh<.004)]=.7
    im=np.zeros((SZ,SZ,3),np.float32);idm=np.zeros((SZ,SZ),np.uint8)
    idm[mk]=bid+32*kind.astype(int)
    im[mk,0]=np.clip(height/1.25,0,1);im[mk,1]=np.clip(tone,0,1.25)/1.25
    # bleed past the UV seams
    hole=(~mk).astype(np.uint8);dist,lab=cv2.distanceTransformWithLabels(hole,cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL)
    ys,xs=np.where(mk);lut=np.zeros(lab.max()+1,int);lut[lab[mk]]=np.arange(len(ys));src=lut[lab];im=im[ys[src],xs[src]];idm=idm[ys[src],xs[src]]
    im[...,0]=cv2.GaussianBlur(im[...,0],(0,0),1.0)
    np.savez_compressed('maps.npz',h=im[...,0],t=im[...,1],i=idm,mk=mk)
    # preview
    HOT={int(x) for x in(sys.argv[1].split(',') if len(sys.argv)>1 else [])}
    pal=cv2.applyColorMap((np.arange(32)*67%256).astype(np.uint8)[:,None],cv2.COLORMAP_HSV)[:,0]
    out=[]
    for v,box in(('front',(-.62,.62,-1.02,.9)),('back',(-.62,.62,-1.02,.9)),('side',(-.35,.35,-1.02,.9))):
        i,b=ortho(P,T,v,box,620);mm=i>=0;t=T[i[mm]];bb=b[mm];w=np.c_[bb,1-bb.sum(1)];nn=(N[t]*w[...,None]).sum(1);nn/=np.linalg.norm(nn,axis=1,keepdims=True)
        uvp=(VT[TT[i[mm]][:,:,1]]*w[...,None]).sum(1);X=np.clip((uvp[:,0]*SZ).astype(int),0,SZ-1);Y=np.clip(((1-uvp[:,1])*SZ).astype(int),0,SZ-1)
        r,f=(np.array(a,float) for a in VIEWS[v]);l=f*.7+np.array([0,.6,0])+r*.45;l/=np.linalg.norm(l)
        H=np.zeros(i.shape,np.float32);H[mm]=im[Y,X,0];H=cv2.GaussianBlur(H,(0,0),.8);gx=cv2.Sobel(H,cv2.CV_32F,1,0,ksize=3)/8;gy=-cv2.Sobel(H,cv2.CV_32F,0,1,ksize=3)/8
        nb=nn-(gx[mm][:,None]*r+gy[mm][:,None]*np.array([0,1,0]))*7.5;nb/=np.linalg.norm(nb,axis=1,keepdims=True)
        sh_=(.42+.62*np.clip(nb@l,0,1))*im[Y,X,1]*1.25
        code=idm[Y,X];kd=code//32;g_=code%32;col=np.full((len(X),3),(218,212,206),np.float32);hot=np.isin(g_,list(HOT))
        col[kd==1]=(62,54,48);col[kd==2]=(40,34,30);col[kd==3]=(52,46,42);col[hot]=(52,62,226)
        if not HOT:col=col*.45+pal[g_]*.55
        o=np.full(i.shape+(3,),255,np.uint8);o[mm]=np.clip(col*sh_[:,None],0,255);out.append(o)
    cv2.imwrite('muscles.png',np.hstack(out));print(np.hstack(out).shape)
