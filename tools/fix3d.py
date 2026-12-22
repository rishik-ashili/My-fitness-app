"""Second pass over the exercise catalogue's 3D matches.
1. Posture check: the setup in the exercise's own name and first steps (lying, kneeling, all fours,
   seated, standing, hanging) must agree with the base pose of its 3D animation. Where it doesn't and
   photos exist, the 3D match is removed so the photos show.
2. Keyword check: an animation is trusted only when the exercise name contains a word of its movement
   family. Others are marked low-confidence ("lo") and open on photos first."""
import json,re,sys,subprocess
sys.path.insert(0,'/home/claude/build/audit')
WWW=sys.argv[1]
exec(open('/home/claude/build/audit/audit3d.py').read().split("c=json.load")[0])  # apost, tpost, OK
EXC={'pushup':{'stand'},'hipthrust':{'seat','floor'},'situp':{'seat','floor'},'crunch':{'floor'},'burpee':{'stand'},'dip':{'stand','seat'},'twist':{'seat','floor'},'legraise':{'seat','floor'}}
KWA={'ohp':r'press|jerk|military','ohp_seated':r'press','row':r'row','row_seated':r'row','deadlift':r'deadlift|clean|snatch|pull|lift','rdl':r'romanian|rdl|stiff|deadlift','curl':r'curl','curl_seated':r'curl',
 'squat':r'squat','frontsquat':r'squat','goblet':r'squat|goblet','hacksquat':r'squat|hack','crunch':r'crunch|sit-?up|tuck|jackknife','situp':r'sit-?up|crunch|v-up','lunge':r'lunge|split|step','latlunge':r'lunge|lateral|side',
 'trioh':r'tricep|extension|french|skull','latraise':r'raise|lateral|fly','frontraise':r'raise','bench':r'bench|press|floor press','incline':r'incline|press','decline':r'decline|press','fly':r'fl(y|ye|yes)','cablefly':r'fl(y|ye|yes)|crossover|cross',
 'chestpress':r'press|chest','pushup':r'push-?up|press-?up','calf':r'calf|calves|heel|toe','wristcurl':r'wrist|forearm|finger|grip|pronation|supination|roller',
 'pulldown':r'pull-?down|pull down|lat','pullup':r'pull-?up|chin','hipthrust':r'thrust|bridge|hip','bridge':r'bridge|hip|glute','pushdown':r'push-?down|press-?down|tricep',
 'woodchop':r'chop|wood|rotation|twist|lift','twist':r'twist|rotation|russian|side bend|oblique','legcurl':r'curl','legext':r'extension','backext':r'hyper|extension|back','shrug':r'shrug',
 'rearfly':r'rear|reverse fl|delt','abduction':r'abduct|hip|band|clam|side','legpress':r'press','dip':r'dip','skull':r'skull|tricep|extension|lying','stepup':r'step','legraise':r'raise|leg lift|knee|scissor|flutter',
 'plank':r'plank|bridge','sideplank':r'side','facepull':r'face pull|pull','uprow':r'upright|row','pullover':r'pullover','goodmorning':r'good ?morning','carry':r'carry|walk|farmer',
 'jump':r'jump|hop|bound|leap|box|skip|tuck','swing':r'swing','thruster':r'thruster','kickback':r'kickback|kick back','pecdeck':r'pec|butterfly|fly','cablecrunch':r'crunch'}
c=json.load(open(WWW+'/catalog.json'));rows=c['rows'];off=[];lo=[]
for r in rows:
    a=r[10]
    if not a:continue
    n=r[1].lower()
    if re.search(r'smr|foam roll|self-myofascial',n) and r[11]:off.append(r[0]);r[10]='';continue
    ap=apost(a);tp=tpost(r[1],r[8] or [])
    if ap and tp and ap not in OK[tp] and tp not in EXC.get(a,()) and r[11]:off.append(r[0]);r[10]='';continue
    kw=KWA.get(a)
    if kw and not re.search(kw,n) and r[11]:lo.append(r[0])
c['lo']=lo
json.dump(c,open(WWW+'/catalog.json','w'),separators=(',',':'))
e=json.load(open(WWW+'/exdb.json'));ex=e['ex'];offs=set(off);los=set(lo);n1=n2=0
for k,v in ex.items():
    if k in offs and v.get('a'):v['a']='';n1+=1
    if k in los:v['lo']=1;n2+=1
json.dump(e,open(WWW+'/exdb.json','w'),separators=(',',':'))
print('3D removed (photos instead):',len(off),' low-confidence:',len(lo),' bundled:',n1,n2)
