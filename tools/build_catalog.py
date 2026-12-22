"""Merge free-exercise-db (photos + steps, Unlicense) with MoveKit metadata (MET, patterns, aliases; CC BY 4.0)
into one catalogue for the app, and tag each exercise with a 3D animation key, equipment, group,
calorie rate, injury-risk tags and stretch target area."""
import json, re, os
FREE = '/home/claude/ext/free-exercise-db/dist/exercises.json'
MK = '/home/claude/ext2/movekit-dev_exercise-database/data/exercises.json'
CW = '/home/claude/ext2/movekit-dev_exercise-database/data/crosswalk-free-exercise-db.json'
WWW = '/home/claude/my-fitness-app/app/src/main/assets/www'
free = json.load(open(FREE)); mk = json.load(open(MK))['exercises']; cw = json.load(open(CW))['byLegacyId']
mkby = {e['slug']: e for e in mk}
bundled = set(json.load(open(f'{WWW}/exdb.json'))['ex'].keys())

MK_MUSCLE = {'Chest': 'chest', 'Back': 'lats', 'Biceps': 'biceps', 'Triceps': 'triceps', 'Shoulders': 'shoulders', 'Core': 'abdominals', 'Quadriceps': 'quadriceps',
             'Hamstrings': 'hamstrings', 'Glutes': 'glutes', 'Calves': 'calves', 'Forearms': 'forearms', 'Lower Back': 'lower back', 'Adductors': 'adductors', 'Neck': 'neck',
             'Abductors': 'abductors', 'Traps': 'traps', 'Full Body': 'quadriceps', 'Cardio': 'quadriceps'}
def eqnorm(name, eqs):
    """Normalised equipment tags used by Explore filters and the 3D props."""
    n = name.lower(); t = set()
    for e in eqs:
        e = (e or '').lower()
        if 'smith' in n: t.add('smith')
        if e in ('barbell', 'e-z curl bar', 'landmine', 'squat rack') or 'ez bar' in n or 'ez-bar' in n or 'trap bar' in n: t.add('barbell')
        elif e == 'dumbbell': t.add('dumbbell')
        elif e in ('cable', 'cable machine'): t.add('cable')
        elif e == 'machine': t.add('machine')
        elif e in ('kettlebells', 'kettlebell'): t.add('kettlebell')
        elif e in ('bands', 'band'): t.add('band')
        elif e in ('body only', 'bodyweight', 'pull-up bar', 'dip bars', 'wall', 'chair', 'box', 'bench', 'towel', 'pole', 'slider', 'backpack'): t.add('bodyweight')
        elif e in ('suspension straps',): t.add('suspension')
        elif e in ('medicine ball', 'exercise ball', 'stability ball', 'weight plate', 'sled', 'battle ropes', 'foam roll', 'foam roller', 'wrist roller', 'dowel', 'bicycle', 'other', ''):
            t.add({'weight plate': 'plate', 'medicine ball': 'ball', 'exercise ball': 'ball', 'stability ball': 'ball'}.get(e, 'other'))
    if 'smith' in t: t.discard('barbell'); t.add('machine')
    if re.search(r'machine|leg press|hack squat|pec deck|selectorized|lever', n) and not t & {'cable'}: t.add('machine')
    if not t: t.add('other')
    return sorted(t)

def anim(name, eqs, pats, cat, mus):
    n = name.lower(); m = mus[0] if mus else ''
    def has(*w): return any(re.search(x, n) for x in w)
    if cat == 'cardio' or 'Cardio' in pats:
        if has('bike', 'cycl', 'spin', 'ride'): return 'bike'
        if has('row'): return 'rower'
        if has('stair', 'step mill', 'stepmill', 'climb'): return 'stairs'
        if has('run', 'jog', 'sprint', 'tempo', 'high-knee', 'high knee'): return 'run'
        if has('jumping jack', 'star jump'): return 'jack'
        if has('burpee', 'squat thrust'): return 'burpee'
        if has('jump rope', 'rope jump', 'skipping'): return 'jump'
        if has('battle rope'): return 'ropes'
        if has('mountain climber'): return 'climber'
        if has('swim', 'kickboard', 'aqua'): return None
        return 'walk'
    if cat == 'stretching' or pats & {'Stretch', 'Mobility'}:
        if has('arm circle', 'shoulder circle', 'elbow circle'): return 'armcircle'
        if has('leg swing', 'front leg raise', 'leg raises'): return 'legswing'
        if has('cat', 'camel'): return 'cat'
        if has("world", 'spiderman'): return 'world'
        if has('child'): return 'st_child'
        if has('torso rotation', 'thoracic rotation', 'open book', 'twist', 'rotation'): return 'rotate'
        if has('hang'): return 'hang'
        if has('hip flexor', 'kneeling hip', 'half-kneeling', 'lunge'): return 'st_hipflex'
        if has('neck', 'chin'): return 'st_neck'
        if has('calf', 'achilles', 'soleus', 'ankle', 'tibialis', 'peroneal', 'gastrocnemius'): return 'st_calf'
        if has('quad'): return 'st_quad'
        if has('triceps', 'tricep', 'overhead stretch'): return 'st_tri'
        if has('lat', 'side bend', 'lateral', 'mermaid', 'standing lateral'): return 'st_side'
        if has('groin', 'adductor', 'butterfly', 'straddle', 'frog'): return 'st_groin'
        if has('glute', 'piriformis', 'figure', 'ankle on the knee', 'knee across', 'it band', 'iliotibial', 'knee to chest', 'knees to chest'): return 'st_glute'
        if has('chest', 'pec', 'elbows back', 'shoulder opening'): return 'st_chest'
        if has('shoulder', 'deltoid', 'wrist', 'forearm', 'biceps'): return 'st_shoulder'
        if has('hamstring', 'toe touch', 'jefferson', 'seated', 'pyramid', '90/90', 'sit'): return 'st_ham'
        if has('squat'): return 'goblet'
        return {'hamstrings': 'st_ham', 'quadriceps': 'st_quad', 'calves': 'st_calf', 'chest': 'st_chest', 'shoulders': 'st_shoulder', 'triceps': 'st_tri',
                'lats': 'st_side', 'lower back': 'st_child', 'middle back': 'st_child', 'glutes': 'st_glute', 'adductors': 'st_groin', 'abductors': 'st_glute',
                'neck': 'st_neck', 'abdominals': 'st_side', 'biceps': 'st_chest', 'forearms': 'st_shoulder', 'traps': 'st_neck'}.get(m, 'st_side')
    seated = has('seated', 'sitting')
    lying = has('lying', 'supine', 'bench press', 'floor press') and not has('leg curl', 'prone')
    if has('side bridge'): return 'sideplank'
    if has('ab roller', 'rollout'): return 'rollout'
    if has('push-up', 'push up', 'pushup', 'push-ups', 'pushups'): return 'pushup'
    if has('dip') and not has('hip'): return 'dip'
    if has('pullover'): return 'pullover'
    if has('pec deck', 'butterfly', 'machine fly', 'machine flye'): return 'pecdeck'
    if has('crossover', 'cable fly', 'cable flye', 'cable chest fly', 'high-to-low', 'low-to-high', 'cable bench chest fly') or (has('fly', 'flye') and 'cable' in eqs and m == 'chest'): return 'cablefly'
    if has('reverse fly', 'reverse flye', 'rear delt fly', 'rear delt raise', 'bent over lateral', 'rear lateral', 'back fly', 'back flye', 'pull apart', 'pull-apart'): return 'rearfly'
    if has('fly', 'flye') and m == 'chest': return 'fly'
    if has('face pull'): return 'facepull'
    if has('upright row'): return 'uprow'
    if has('shrug'): return 'shrug'
    if has('incline') and has('press') and m in ('chest', 'shoulders', 'triceps'): return 'incline'
    if has('decline') and has('press'): return 'decline'
    if has('bench press', 'floor press', 'close-grip bench', 'close grip bench', 'board press', 'guillotine', 'chest press') and not has('machine', 'seated', 'standing'): return 'bench'
    if has('chest press') or (has('press') and m == 'chest'): return 'chestpress'
    if has('thruster'): return 'thruster'
    if has('overhead press', 'shoulder press', 'military', 'arnold', 'push press', 'z press', 'landmine press', 'behind the neck', 'behind-the-neck', 'clean and press', 'clean & press', 'jerk', 'overhead') and m in ('shoulders', 'triceps', 'chest', 'quadriceps', 'lats', ''):
        if has('extension', 'tricep'): return 'trioh'
        return 'ohp_seated' if seated else 'ohp'
    if has('press') and m == 'shoulders': return 'ohp_seated' if seated else 'ohp'
    if has('pulldown', 'pull-down', 'pull down') and not has('straight arm', 'straight-arm'): return 'pulldown'
    if has('straight arm pulldown', 'straight-arm pulldown'): return 'pushdown'
    if has('pull-up', 'pull up', 'pullup', 'chin-up', 'chin up', 'chinup', 'muscle up', 'muscle-up'): return 'pullup'
    if has('seated row', 'cable row', 'seated cable row', 'machine row', 'low row', r'seated.*\brow', 'rowing, seated') or (has(r'\brows?\b') and seated): return 'row_seated'
    if has(r'\brows?\b') and not has('upright'): return 'row'
    if has('preacher', 'concentration', 'incline curl', 'spider curl', 'seated curl') and m in ('biceps', 'forearms'): return 'curl_seated'
    if has('wrist curl', 'wrist extension', 'reverse wrist', 'wrist roller'): return 'wristcurl'
    if has('leg curl', 'hamstring curl', 'nordic', 'glute ham raise', 'glute-ham'): return 'legcurl'
    if has('curl') and m in ('biceps', 'forearms', 'brachialis', ''): return 'curl_seated' if seated else 'curl'
    if has('kickback') and m == 'triceps': return 'kickback'
    if has('pushdown', 'push-down', 'pressdown', 'press down'): return 'pushdown'
    if has('skull', 'lying triceps', 'lying tricep', 'french press', 'jm press') or (has('extension') and m == 'triceps' and lying): return 'skull'
    if (has('extension') and m == 'triceps') or has('triceps press', 'tricep press'): return 'trioh'
    if has('lateral raise', 'side raise', 'side lateral', 'y-raise', 'lu raise'): return 'latraise'
    if has('front raise', 'front plate raise'): return 'frontraise'
    if has('leg press', 'calf press') and not has('calf'): return 'legpress'
    if has('calf', 'soleus', 'heel raise', 'tibialis', 'toe raise'): return 'calf'
    if has('leg extension'): return 'legext'
    if has('hack squat', 'pendulum', 'belt squat', 'v squat', 'sissy'): return 'hacksquat'
    if has('front squat', 'zercher'): return 'frontsquat'
    if has('goblet', 'sumo squat', 'cossack', 'pistol', 'box squat') and not has('split'): return 'goblet'
    if has('lateral lunge', 'side lunge', 'cossack', 'curtsy'): return 'latlunge'
    if has('step-up', 'step up', 'stepup', 'box step'): return 'stepup'
    if has('lunge', 'split squat', 'bulgarian', 'split jump', 'scissor'): return 'lunge'
    if has(r'jump', r'\bhops?\b', r'\bbound', r'\bleap', 'plyo', 'skater', r'tuck jump'): return 'jump'
    if has('squat'): return 'squat'
    if has('hip thrust', 'hip bridge', 'barbell glute bridge', 'b-stance'): return 'hipthrust'
    if has('glute bridge', 'bridge', 'frog pump', 'pelvic tilt'): return 'bridge'
    if has('good morning'): return 'goodmorning'
    if has('romanian', 'stiff', 'rdl', 'single leg deadlift', 'single-leg deadlift', 'pull through', 'pull-through', 'hinge'): return 'rdl'
    if has('deadlift', 'rack pull', 'clean', 'snatch', 'high pull'): return 'deadlift'
    if has('back extension', 'hyperextension', 'superman', 'reverse hyper'): return 'backext'
    if has('swing'): return 'swing'
    if has('wood ?chop', r'\bchop\b', 'pallof'): return 'woodchop'
    if has('carry', 'farmer', 'suitcase', 'walk'): return 'carry'
    if has('abduction', 'clamshell', 'fire hydrant', 'monster walk', 'side leg raise', 'lateral leg raise', 'hip adduction', 'adductor'): return 'abduction'
    if has('side plank', 'copenhagen', 'side bridge'): return 'sideplank'
    if has('plank', 'hollow', 'l-sit', 'body saw'): return 'plank'
    if has('dead bug'): return 'deadbug'
    if has('bird dog'): return 'birddog'
    if has('mountain climber'): return 'climber'
    if has('rollout', 'ab wheel', 'roll-out', 'barbell ab', 'ab roller'): return 'rollout'
    if has('russian twist', 'bicycle crunch', 'oblique crunch', 'windmill', 'side bend'): return 'twist'
    if has('wood', 'chop', 'pallof', 'rotation', 'rotary'): return 'woodchop'
    if has('hanging', 'captain', 'knee raise', 'toes to bar', 'toes-to-bar'): return 'hangraise'
    if has('leg raise', 'flutter', 'scissor kick', 'reverse crunch'): return 'legraise'
    if has('cable crunch', 'kneeling crunch', 'kneeling cable'): return 'cablecrunch'
    if has('sit-up', 'situp', 'sit up', 'v-up', 'jackknife'): return 'situp'
    if has('crunch', 'ab crunch', 'tuck'): return 'crunch'
    if has('press') and m == 'chest': return 'bench'
    if has('raise') and m == 'shoulders': return 'latraise'
    if has('extension') and m == 'quadriceps': return 'legext'
    if has('extension') and m in ('lower back', 'glutes', 'hamstrings'): return 'backext'
    # by muscle as a last resort
    return {'chest': 'chestpress', 'shoulders': 'ohp', 'triceps': 'pushdown', 'biceps': 'curl', 'forearms': 'wristcurl', 'lats': 'pulldown', 'middle back': 'row',
            'lower back': 'backext', 'traps': 'shrug', 'quadriceps': 'squat', 'hamstrings': 'rdl', 'glutes': 'hipthrust', 'calves': 'calf', 'abdominals': 'crunch',
            'adductors': 'abduction', 'abductors': 'abduction', 'neck': 'st_neck'}.get(m)

RISK = {  # from the gym coach skill's injury adaptation notes
    'back': r'(?<!romanian )deadlift|good morning|bent[- ]over (barbell )?row|barbell row|sit-up|situp|sit up|jefferson|hyperextension|back extension|clean|snatch',
    'knee': r'jump|hop|bound|plyo|leg extension|sissy|pistol|deep squat|lunge(?!.*reverse)|box jump|split jump|burpee',
    'shoulder': r'behind[- ]the[- ]neck|behind the neck|upright row|dip(?!.*hip)|fly|flye|bench press(?!.*close)|military|pullover|kipping|muscle up',
    'wrist': r'front squat|barbell curl|straight[- ]bar curl|push-up|push up|pushup|plank(?!.*elbow)|wrist|clean'}
AREA = {'hamstrings': 'Hamstrings', 'quadriceps': 'Quads and hip flexors', 'calves': 'Calves and ankles', 'chest': 'Chest and shoulders', 'shoulders': 'Chest and shoulders',
        'triceps': 'Arms and wrists', 'biceps': 'Arms and wrists', 'forearms': 'Arms and wrists', 'lats': 'Back', 'middle back': 'Back', 'lower back': 'Lower back',
        'traps': 'Neck', 'neck': 'Neck', 'glutes': 'Hips and glutes', 'abductors': 'Hips and glutes', 'adductors': 'Groin', 'abdominals': 'Core and sides'}
MET = {'cardio': 7.0, 'stretching': 2.3, 'plyometrics': 8.0, 'powerlifting': 6.0, 'olympic weightlifting': 6.0, 'strongman': 6.0, 'strength': 4.0}

CARDIO_MET = [(r'sprint', 12.0), (r'jump rope|rope jump|skipping', 11.0), (r'run|jog', 9.8), (r'stair|step ?mill|stepmill|climb', 9.0), (r'burpee', 8.0), (r'row', 7.0),
              (r'bik|cycl|spin', 6.8), (r'elliptical|arc trainer', 5.0), (r'incline.*walk|walk.*incline|hik', 6.0), (r'walk', 4.3), (r'swim', 7.0), (r'jumping jack', 7.7), (r'box|shadow', 7.8)]
def cardio_met(name, met):
    for rx, v in CARDIO_MET:
        if re.search(rx, name.lower()): return v
    return met
out, seen_mk = [], set()
for e in free:
    x = cw.get(e['id']); mke = mkby.get(x['movekitSlug']) if x else None
    if x and x['confidence'] in ('exact', 'alias'): seen_mk.add(x['movekitSlug'])
    cat = e['category']; mus = e['primaryMuscles'] or []
    pats = set(mke['movementPattern']) if mke else set()
    eqs = eqnorm(e['name'], [e.get('equipment') or 'other'])
    met = (mke or {}).get('met') or (5.0 if e.get('mechanic') == 'compound' and cat == 'strength' else MET.get(cat, 4.0))
    out.append({'id': e['id'], 'n': e['name'], 'eq': e.get('equipment') or 'other', 'e': eqs, 'm': mus, 'm2': e['secondaryMuscles'] or [], 'c': cat, 'l': e.get('level', ''),
                's': e['instructions'], 'met': round(met, 1), 'a': anim(e['name'], eqs, pats, cat, mus), 'ph': 'l' if e['id'] in bundled else 'r',
                'al': (mke or {}).get('aliases', [])[:3] if x and x['confidence'] != 'close' else [], 'mk': x['movekitSlug'] if x and x['confidence'] != 'close' else ''})
    if cat == 'cardio' and not (mke and mke.get('met')): out[-1]['met'] = cardio_met(e['name'], out[-1]['met'])
for e in mk:
    if e['slug'] in seen_mk: continue
    pats = set(e['movementPattern']); mus = [MK_MUSCLE.get(m, m.lower()) for m in e['primaryMuscles']]
    cat = 'cardio' if 'Cardio' in pats else 'stretching' if pats & {'Stretch', 'Mobility'} else 'plyometrics' if 'Plyometric' in pats else 'strength'
    eqs = eqnorm(e['name'], e['equipment'])
    out.append({'id': 'mk_' + e['slug'], 'n': e['name'], 'eq': (e['equipment'] or ['other'])[0].lower(), 'e': eqs, 'm': mus, 'm2': [MK_MUSCLE.get(m, m.lower()) for m in e['secondaryMuscles']],
                'c': cat, 'l': e.get('difficulty', ''), 's': [], 'met': e.get('met') or MET.get(cat, 4.0), 'a': anim(e['name'], eqs, pats, cat, mus), 'ph': '',
                'al': e.get('aliases', [])[:3], 'mk': e['slug']})
for x in out:
    n = x['n'].lower()
    x['r'] = [k for k, rx in RISK.items() if re.search(rx, n)]
    if x['c'] == 'stretching': x['ar'] = AREA.get((x['m'] or [''])[0], 'Full body')
# compact rows: [id,name,eq,eqTags,muscles,secondary,category,level,steps,met,anim,photo,aliases,movekit,risk,area]
rows = [[x['id'], x['n'], x['eq'], x['e'], x['m'], x['m2'], x['c'], x['l'], x['s'], x['met'], x['a'] or '', x['ph'], x['al'], x['mk'], x['r'], x.get('ar', '')] for x in out]
json.dump({'v': 2, 'credit': 'Exercise data: free-exercise-db (Unlicense) and MoveKit (https://movekit.com, CC BY 4.0).', 'rows': rows}, open(f'{WWW}/catalog.json', 'w'), separators=(',', ':'), ensure_ascii=False)
# also tag the bundled exercises (plan, warm-ups) with their animation
db = json.load(open(f'{WWW}/exdb.json')); byid = {x['id']: x for x in out}
for k, v in db['ex'].items():
    x = byid.get(k)
    v['a'] = (x and x['a']) or anim(v['n'], eqnorm(v['n'], [v.get('eq', '')]), set(), 'stretching' if v.get('w') else 'cardio' if v.get('met') else 'strength', v.get('m', []))
    v.pop('r', None)
    if x: v['e'] = x['e']; v['rk'] = x['r']; v['mt'] = x['met']
json.dump(db, open(f'{WWW}/exdb.json', 'w'), separators=(',', ':'), ensure_ascii=False)
import collections
print(len(rows), 'exercises;', sum(1 for x in out if x['a']), 'with 3D;', os.path.getsize(f'{WWW}/catalog.json') // 1024, 'KB')
print(collections.Counter(x['a'] for x in out).most_common(80))
print('no anim:', [x['n'] for x in out if not x['a']][:40])
print('plan anims:', {k: v['a'] for k, v in list(db['ex'].items())[:200]})
