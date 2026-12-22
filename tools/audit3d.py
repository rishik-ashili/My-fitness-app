import json,re,collections,sys
P=json.load(open('/tmp/poses.json'))
def apost(k):
    v=P.get(k)
    if not v: return None
    if k in('pullup','hang','hangraise'):return'hang'
    if k=='dip':return'support'
    if k in('hipthrust','bridge','st_glute','deadbug','legraise','crunch','situp','twist'):return'lie'
    if k in('pushup','plank','climber','legcurl'):return'prone'
    if k=='sideplank':return'side'
    if k in('st_hipflex','st_child','cablecrunch','rollout','world'):return'kneel'
    if k in('cat','birddog'):return'quad'
    if k in('bike','rower','row_seated','legpress'):return'seat'
    if k in('st_ham','st_groin'):return'floor'
    pel=v.get('pel');y=pel[1] if pel and pel[1] is not None else 1.0;rx=v.get('rx',0)
    if y>=0.75:return'stand' if abs(rx)<0.75 else'bent'
    if y>=0.45:return'lie' if rx<=-0.9 else'seat'
    return'floor'
RX=[('hang',r'hang(ing)? (from|on(to)?) (a|the)|dead hang|hanging (leg|knee)|^hanging'),
    ('quad',r'all fours|hands and knees|quadruped|tabletop'),
    ('lie',r'\b(lie|lying|lay)\b|supine|\bprone\b|on your (back|stomach|side)|face ?down|face up'),
    ('kneel',r'\bkneel(ing)?\b|on your knees|half[- ]kneeling'),
    ('floor',r'sit(ting)? on the (floor|ground|mat)|seated on the (floor|mat)|\blong sit'),
    ('seat',r'\bseated\b|\bsit\b|\bsitting\b|sit down|sit on'),
    ('stand',r'\bstand(ing)?\b')]
OK={'stand':{'stand','bent'},'lie':{'lie','prone','side','floor'},'quad':{'quad','prone','kneel'},'kneel':{'kneel','quad','prone','floor','seat'},
    'floor':{'floor','lie','seat','kneel'},'seat':{'seat','floor','stand','bent'},'hang':{'hang'}}
def tpost(name,steps):
    t=(name+'. '+' '.join(steps[:2])).lower()
    for p,r in RX:
        if re.search(r,t):return p
    return None
c=json.load(open(sys.argv[1]));rows=c['rows'];bad=[];cnt=collections.Counter()
for r in rows:
    a=r[10]
    if not a:continue
    ap=apost(a);tp=tpost(r[1],r[8] or [])
    if not tp or not ap:continue
    EXC={'pushup':{'stand'},'hipthrust':{'seat','floor'},'situp':{'seat','floor'},'crunch':{'floor'},'burpee':{'stand'},'dip':{'stand','seat'},'twist':{'seat','floor'},'legraise':{'seat','floor'}}
    if ap not in OK[tp] and tp not in EXC.get(a,()):
        # stand vs seat is only a problem for stretches and core
        bad.append((r[0],r[1],a,ap,tp,r[11],r[6]));cnt[(a,tp)]+=1
print(len(bad));print(cnt.most_common(40))
json.dump([b[0] for b in bad],open('/home/claude/build/audit/bad3d.json','w'))
import itertools
for b in bad:print(b[1],'|',b[2],b[3],'<-',b[4],b[5])
