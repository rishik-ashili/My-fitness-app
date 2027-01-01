"""Stage 1: CC0 MakeHuman base mesh + young-male muscle shaping -> body posed on our solver's skeleton, with skin weights."""
import gzip,json,numpy as np
from collections import defaultdict
B='/home/claude/ext3/mpfb2/src/mpfb/data/'
V=[];VT=[];G=defaultdict(list);g=None
for l in open(B+'3dobjs/base.obj'):
    p=l.split()
    if not p:continue
    if p[0]=='v':V.append([float(x) for x in p[1:4]])
    elif p[0]=='vt':VT.append([float(x) for x in p[1:3]])
    elif p[0]=='g':g=p[1]
    elif p[0]=='f':G[g].append([tuple(int(x or 0)-1 for x in q.split('/')[:2]) for q in p[1:]])
V=np.array(V);VT=np.array(VT)
def tgt(path,w):
    for l in gzip.open(B+'targets/macrodetails/'+path,'rt'):
        if l.startswith('#') or not l.strip():continue
        i,x,y,z=l.split();V[int(i)]+=w*np.array([float(x),float(y),float(z)])
tgt('caucasian-male-young.target.gz',.5);tgt('asian-male-young.target.gz',.5)
MW,AW=.55,.45  # lean and muscular
for w,n in((MW,'minweight'),(AW,'averageweight')):
    tgt(f'universal-male-young-maxmuscle-{n}.target.gz',w)
    tgt(f'proportions/male-young-maxmuscle-{n}-idealproportions.target.gz',w*.8)
X=.8   # push past MakeHuman's own maximum: add more of (max muscle - average muscle)
for w,n in((MW,'minweight'),(AW,'averageweight')):
    tgt(f'universal-male-young-maxmuscle-{n}.target.gz',w*X);tgt(f'universal-male-young-averagemuscle-{n}.target.gz',-w*X)
V*=.1
J={k[6:]:V[sorted({v for f in fs for v,_ in f})].mean(0) for k,fs in G.items() if k.startswith('joint-')}
print({k:np.round(J[k],3).tolist() for k in ['pelvis','spine-4','spine-3','spine-2','spine-1','neck','head','head-2','l-clavicle','l-shoulder','l-elbow','l-hand','l-upper-leg','l-knee','l-ankle','l-foot-1','l-finger-3-1']})
n=np.linalg.norm
L=lambda a,b:round(float(n(J[a]-J[b])),3)
print('ua',L('l-shoulder','l-elbow'),'fa',L('l-elbow','l-hand'),'th',L('l-upper-leg','l-knee'),'sn',L('l-knee','l-ankle'),'height',V[[v for f in G['body'] for v,_ in f]][:,1].max()-V[[v for f in G['body'] for v,_ in f]][:,1].min())
print([k for k in G if 'eye' in k or 'hair' in k or 'helper' in k])
np.savez('raw.npz',V=V,VT=VT);import pickle;pickle.dump((dict(G),J),open('raw.pkl','wb'))
