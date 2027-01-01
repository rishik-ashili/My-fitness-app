"""Write the audited muscles, logging type and demo movement into the app: catalog.json, exdb.json and the small exmeta.json loaded at start."""
import json,re,hashlib,audit as A
W=A.W
AN=A.AN[:]
AN=[x for x in AN if x[1] not in('legpress',)]+[(r'^(?!.*calf).*leg press','legpress')]
AN=[(r'bench dip','benchdip'),(r'(inverted|mid|suspended|suspension( single-arm| inverted)?|body) row|inverted row','invrow'),(r'hammer curl|hammer dumbbell curl|preacher hammer(?!)','hammer'),(r'straight[- ]arm.*pull|prayer','sapull'),(r'thigh adductor|machine hip adduction','adductm'),(r'thigh abductor|machine hip abduction','abductm'),(r'^glute kickback$|quadruped bent-knee hip','gkick'),(r'(cable|one-legged).*kickback(?!.*tri)|glute kickback machine','ckick'),(r'seated.*calf raise|calf raise.*seated','seatcalf'),(r'v-?up\b|jackknife sit','vup'),(r'^(?!.*(ball|chair|bosu|weighted)).*side bend','sidebend'),(r'wall sit','wallsit'),(r'pallof','pallof')]+AN
FORCE={'Standing Military Press':'ohp','Smith Machine Bench Press':'bench','Smith Machine Close-Grip Bench Press':'bench','Close-Grip Dumbbell Press':'bench','Close-Grip EZ-Bar Press':'bench','Neck Press':'bench','Incline Cable Chest Press':'incline','Incline Dumbbell Bench With Palms Facing In':'incline','Flat Bench Cable Flyes':'fly','Hyperextensions (Back Extensions)':'backext','Standing Cable Lift':'woodchop','Rope Crunch':'cablecrunch','Barbell Ab Rollout':'rollout'}
SKIP={'Push Up to Side Plank','Bear Crawl Sled Drags','Machine Lat Pullover','Decline Close-Grip Bench To Skull Crusher','Cable Tricep Kickback','Seated Machine Calf','Lying Close-Grip Barbell Triceps Press To Chin','Straight-Arm Dumbbell Pullover','Middle Back Shrug'}
NO=('stretching',)
c=json.load(open(W+'catalog.json'));R=c['rows'];lo=set(c['lo']);meta={};chg=[]
for r in R:
    v,h=A.decide(r);p,q=A.clean(v,r[5] or []);name=r[1]
    a=r[10]
    if r[6] not in NO and name not in SKIP:
        for rx,k in AN:
            if re.search(rx,name.lower()):
                if k!=a:chg.append((name,a,k))
                a=k;lo.discard(r[0]);break
    if name in FORCE:a=FORCE[name];lo.discard(r[0])
    t=A.track(name,r[2],r[3],r[6],r[9],a)
    if name in('Bodyweight Flyes','Band Hip Abduction','Neck Curl') or (name=='Reverse Hyperextension' and r[2]=='bodyweight'):t='r'
    if r[6]=='stretching':m,m2=r[4],r[5]
    else:
        m=A.simple(p);m2=[x for x in A.simple(q) if x not in m]
    r[4],r[5],r[10]=m,m2,a
    mm=','.join(p)+'|'+','.join(q)
    while len(r)<18:r.append('')
    r[16],r[17]=mm,t
    eq=','.join(r[3]);kind='barbell' if re.search('barbell|ez|smith',eq) else 'dumbbell' if 'dumbbell' in eq else 'kettlebell' if 'kettlebell' in eq else 'cable' if 'cable' in eq else 'band' if 'band' in eq else ''
    ta=a or ('idle' if r[6]!='stretching' else '');kind=kind if a else ''
    th=hashlib.md5(f'{ta}|{kind}|{mm}'.encode()).hexdigest()[:8] if ta else ''
    meta[r[0]]=[a,mm,t,th,1 if r[0] in lo and a else 0];r.append(kind) if False else None
    meta[r[0]].append(kind)
c['lo']=sorted(lo);c['v']=3
json.dump(c,open(W+'catalog.json','w'),separators=(',',':'),ensure_ascii=False)
e=json.load(open(W+'exdb.json'));ex=e['ex'];miss=[]
byid={r[0]:r for r in R}
for k,x in ex.items():
    r=byid.get(k)
    if not r:miss.append((k,x['n'],x['m'],x.get('a')));continue
    x['m']=r[4] or x['m'];x['a']=r[10]
    if k in lo:x['lo']=1
    else:x.pop('lo',None)
json.dump(e,open(W+'exdb.json','w'),separators=(',',':'),ensure_ascii=False)
combos={}
for k,(a,mm,t,th,l,kind) in meta.items():
    if th:combos[th]=[a or 'idle',kind,mm]
json.dump({k:v[:5] for k,v in meta.items()},open(W+'exmeta.json','w'),separators=(',',':'),ensure_ascii=False)
json.dump(combos,open('/home/claude/build/anim/combos.json','w'))
print('changed anims',len(chg),chg);print('not in catalogue',miss);print('thumb combos',len(combos),'no 3D',sum(1 for v in meta.values() if not v[0]))
print('PLAN');
secs=lambda s:bool(re.search(r'\d+\s*(s|sec|min)\b',str(s)))
for L,d in e['days'].items():
    for it in d['items']:
        mt=meta.get(it['id']);print(L,it['name'],'|',it['reps'],'|',it.get('u'),it['kind'],'->',mt and (mt[2],mt[1],mt[0]))
