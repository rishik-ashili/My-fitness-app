// A realistic anatomical figure for the exercise demos. Mesh: MakeHuman base body (CC0), reshaped and painted by tools/body.
// Skinned on the GPU; its bones are placed straight from the pose solver's joints.
import {
  BufferGeometry, BufferAttribute, SkinnedMesh, Skeleton, Bone, Group, MeshStandardMaterial, Texture, Vector3, Quaternion,
  Matrix4, Color, NoColorSpace, LinearFilter, LinearMipmapLinearFilter
} from 'three';
const V3 = (x = 0, y = 0, z = 0) => new Vector3(x, y, z), UP = V3(0, 1, 0), DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), sm = (x, a, b) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// muscle ids painted in the texture, by the muscle names the exercise data uses
const IDS = { chest: [1, 2], shoulders: [3, 4, 5], biceps: [6, 7], triceps: [8, 9], forearms: [10, 11], abdominals: [12, 13, 14], traps: [15], 'middle back': [15, 16, 17], lats: [18, 17], 'lower back': [19], glutes: [20, 21], abductors: [21], quadriceps: [22, 23, 24], adductors: [25], hamstrings: [26], calves: [27, 28], neck: [30, 15],
  Chest: [1, 2], Shoulders: [3, 4, 5], Biceps: [6, 7], Triceps: [8, 9], Forearms: [10, 11], Core: [12, 13, 14], Back: [15, 16, 17, 18, 19], Glutes: [20, 21], Quads: [22, 23, 24], Adductors: [25], Hamstrings: [26], Calves: [27, 28], Neck: [30, 15], 'Full body': [1, 2, 3, 4, 5, 12, 13, 20, 22, 23, 24, 15, 18] };
Object.assign(IDS, { uc: [1], mc: [2], fd: [3], sd: [4], rd: [5], bi: [6], br: [7], tl: [8, 9], ff: [10], fe: [11], ab: [12], ob: [13, 14], se: [14], ut: [15], mt: [16], rc: [17], la: [18], es: [19], gl: [20], gm: [21], qu: [22, 23, 24], hf: [22], ad: [25], hs: [26], ca: [27], so: [28], ti: [29], nk: [30] });
export const muscleIds = names => new Set((names || []).flatMap(n => IDS[n] || []));

let B = null, loading = null;
export const bodyReady = () => !!B;
export function loadBody(base = '') {
  return loading || (loading = (async () => {
    const [buf, blob] = await Promise.all([fetch(base + 'body.bin').then(r => { if (!r.ok && r.status) throw Error('body ' + r.status); return r.arrayBuffer(); }), fetch(base + 'body.webp').then(r => r.blob())]);
    const n = new DataView(buf).getUint32(0, true), meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o = 4 + n;
    const at = (k, T) => new T(buf, o + meta.parts[k][0], meta.parts[k][1]);
    const img = await createImageBitmap(blob, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
    const tex = new Texture(img); tex.colorSpace = NoColorSpace; tex.flipY = false; tex.magFilter = LinearFilter; tex.minFilter = LinearMipmapLinearFilter; tex.anisotropy = 4; tex.needsUpdate = true;
    const J = {}; for (const k in meta.j) J[k] = V3(...meta.j[k]);
    B = { q: meta.q, bones: meta.bones, J, tex, pos: at('pos', Int16Array), nrm: at('nrm', Int8Array), uv: at('uv', Uint16Array), si: at('si', Uint8Array), sw: at('sw', Uint8Array), idx: at('idx', Uint16Array), hv: at('hv', Uint16Array),
      grip: [at('gp', Int16Array), at('gn', Int8Array)], flat: [at('fp', Int16Array), at('fn', Int8Array)], geo: {} };
    rest(B); return true;
  })().catch(e => { console.warn('body', e); loading = null; return false; }));
}
function geometry(kind) { // kind of hands: relaxed, closed round a bar, or flat on the floor
  if (B.geo[kind]) return B.geo[kind];
  let p = B.pos, n = B.nrm;
  if (kind !== 'relaxed') {
    p = p.slice(); n = n.slice(); const [hp, hn] = B[kind];
    B.hv.forEach((v, i) => { for (let k = 0; k < 3; k++) { p[v * 4 + k] = hp[i * 4 + k]; n[v * 4 + k] = hn[i * 4 + k]; } });
  }
  const f = new Float32Array(p.length / 4 * 3); for (let i = 0, j = 0; i < p.length; i += 4) { f[j++] = p[i] * B.q; f[j++] = p[i + 1] * B.q; f[j++] = p[i + 2] * B.q; }
  const g = new BufferGeometry(), sh = B.shared || (B.shared = { uv: new BufferAttribute(B.uv, 2, true), skinIndex: new BufferAttribute(B.si, 4), skinWeight: new BufferAttribute(B.sw, 4, true), index: new BufferAttribute(B.idx, 1) });
  g.setAttribute('position', new BufferAttribute(f, 3)); g.setAttribute('normal', new BufferAttribute(n, 4, true));
  g.setAttribute('uv', sh.uv); g.setAttribute('skinIndex', sh.skinIndex); g.setAttribute('skinWeight', sh.skinWeight); g.setIndex(sh.index);
  return B.geo[kind] = g;
}
// ---- rotations
const mB = new Matrix4();
function basis(u, h) { const y = u.clone().normalize(), x = h.clone().addScaledVector(y, -h.dot(y)).normalize(), z = x.clone().cross(y); return new Quaternion().setFromRotationMatrix(mB.makeBasis(x, y, z)); }
const perp = (v, u) => v.clone().addScaledVector(u, -v.dot(u));
function rest(b) {
  const J = b.J, Z = V3(0, 0, 1); b.R = ['L', 'R'].map((s, i) => {
    const u = J['el' + s].clone().sub(J['sh' + s]).normalize(), f = J['wr' + s].clone().sub(J['el' + s]).normalize(), h = u.clone().cross(perp(f, u)).normalize();
    const t = J['kn' + s].clone().sub(J['hip' + s]).normalize(), v = J['an' + s].clone().sub(J['kn' + s]).normalize(), hk = t.clone().cross(perp(Z, t)).normalize();
    const hf = J['hf' + s], hx = J['hx' + s], palm = hf.clone().cross(hx).normalize().multiplyScalar(i ? -1 : 1);
    return { u, f, h, t, v, hk, hf, hx, palm, ua: basis(u, h).invert(), fa: basis(f, h).invert(), th: basis(t, hk).invert(), sn: basis(v, hk).invert(), ft: basis(J['fd' + s], hk).invert(), hand: basis(hf, palm).invert(), cl: J['sh' + s].clone().sub(J['clav' + s]).normalize() };
  });
}
// ---- material: the painted map drives colour, tone and relief
function material(C, hot, warm) {
  const arr = s => Float32Array.from({ length: 32 }, (_, i) => s.has(i) ? 1 : 0);
  const m = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.58, metalness: 0, bumpMap: B.tex, bumpScale: 9 });
  const u = m.userData.u = { uMap: { value: B.tex }, uHot: { value: arr(hot) }, uWarm: { value: arr(warm) }, uGlow: { value: 1 }, cSkin: { value: C.body }, cHot: { value: C.hot }, cWarm: { value: C.warm }, cShort: { value: C.shorts }, cHair: { value: C.hair } };
  m.defines = { ...m.defines, USE_UV: '' };
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, u);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uMap; uniform float uHot[32]; uniform float uWarm[32]; uniform float uGlow; uniform vec3 cSkin,cHot,cWarm,cShort,cHair;
vec4 look(ivec2 p){ int c=int(texelFetch(uMap,clamp(p,ivec2(0),ivec2(1023)),0).b*255.+.5); int id=c%32,k=c/32; return vec4(uHot[id],uWarm[id],(k==1||k==2)?1.:0.,k==3?1.:0.); }`)
      .replace('#include <color_fragment>', `vec2 tp=vUv*1024.-.5; ivec2 ip=ivec2(floor(tp)); vec2 fr=fract(tp);
vec4 mk=mix(mix(look(ip),look(ip+ivec2(1,0)),fr.x),mix(look(ip+ivec2(0,1)),look(ip+ivec2(1,1)),fr.x),fr.y);
float tone=texture2D(uMap,vUv).g*1.25; vec3 c=mix(cSkin,cHair,mk.w*.92);
float hk=mk.x*uGlow; c=mix(c,cWarm,mk.y*(1.-mk.x)*.9); c=mix(c,cHot,hk); c=mix(c,cShort,mk.z*mix(1.,mix(.80,.34,mk.x),max(mk.x,mk.y)));
diffuseColor.rgb=c*mix(1.,tone,mix(1.,.55,mk.w));`);
  };
  m.customProgramCacheKey = () => 'body1';
  return m;
}
const FLAT = new Set(['pushup', 'climber', 'burpee', 'cat', 'birddog', 'st_child', 'world', 'st_calf', 'plank', 'sideplank', 'bridge', 'legraise', 'gkick']);
const SUPINE_GRIP = new Set(['curl', 'curl_seated', 'wristcurl']);                                   // palms up
const NEUTRAL = new Set(['deadbug', 'twist', 'crunch', 'situp', 'squatbw', 'walk', 'run', 'jack', 'jump', 'idle', 'stairs', 'st_chest', 'st_quad', 'armcircle', 'rotate', 'legswing', 'dip', 'carry', 'hammer', 'sidebend', 'pallof', 'vup', 'seatcalf', 'adductm', 'abductm', 'wallsit', 'benchdip_']);
const PELVIC = { crunch: 1.0, legraise: .35, hangraise: .45, cablecrunch: .9 };

export class BodyFigure {
  constructor(C, primary, secondary, key, held) {
    this.g = new Group(); this.key = key;
    const hands = FLAT.has(key) ? 'flat' : held || /pull|hang|row|cable|push|curl|dip|rope|bike|facepull|chestpress|legext|legpress|pecdeck|twist|hacksquat|goblet|swing|rower|rollout|ropes|run|hammer|sapull|invrow|benchdip|pallof|ckick|adductm|abductm|seatcalf/.test(key) ? 'grip' : 'relaxed';
    this.flat = hands === 'flat'; this.mode = SUPINE_GRIP.has(key) ? 'sup' : NEUTRAL.has(key) || (hands === 'relaxed') ? 'neutral' : 'pro';
    if (held === 'dumbbell' && ['carry', 'lunge', 'stepup', 'shrug', 'kickback', 'run', 'walk'].includes(key)) this.mode = 'neutral';
    const hot = muscleIds(primary), warm = muscleIds(secondary); hot.forEach(i => warm.delete(i));
    this.mat = material(C, hot, warm);
    this.bones = B.bones.map(() => { const b = new Bone(); b.matrixAutoUpdate = false; b.matrixWorldAutoUpdate = false; return b; });
    this.ix = Object.fromEntries(B.bones.map((n, i) => [n, i]));
    const m = this.mesh = new SkinnedMesh(geometry(hands), this.mat);
    m.bindMode = 'detached'; m.frustumCulled = false; m.castShadow = true; m.receiveShadow = true;
    m.bind(new Skeleton(this.bones, B.bones.map(() => new Matrix4())), new Matrix4()); this.g.add(m);
  }
  set(name, q, from, to) { // rotate about the rest point `from`, which lands on `to`
    const b = this.bones[this.ix[name]]; b.matrixWorld.compose(to.clone().sub(from.clone().applyQuaternion(q)), q, V3(1, 1, 1)); return b.matrixWorld;
  }
  pose(J, glow) {
    const R = B.R, RJ = B.J, q = J.q, up = J.up, sl = (a, b, t) => a.clone().slerp(b, t), arc = (a, b) => new Quaternion().setFromUnitVectors(a, b);
    // pelvis rolls under as the thighs come up; the low back shares the bend
    let flex = 0; for (let i = 0; i < 2; i++) { const t = J.kn[i].clone().sub(J.hip[i]).normalize(); flex += Math.atan2(t.dot(J.front), -t.dot(up)) / 2; }
    const roll = clamp((flex / DEG - 40) * .22, -6, 26) * DEG + (PELVIC[this.key] || 0) * (J.curl || 0);
    const hipRest = V3(0, RJ.hipL.y, 0), hipNow = J.hip[0].clone().add(J.hip[1]).multiplyScalar(.5), turn = k => q.clone().multiply(new Quaternion().setFromAxisAngle(V3(1, 0, 0), -roll * k));
    const qp = turn(1), mp = this.set('pelvis', qp, hipRest, hipNow).clone(), ap = (m, p) => p.clone().applyMatrix4(m);
    const ms = this.set('spine', turn(.66), RJ.spine, ap(mp, RJ.spine)).clone(); this.set('waist', turn(.33), RJ.waist, ap(ms, RJ.waist));
    const mc = this.set('chest', q, V3(), J.pel).clone();
    const nk = ap(mc, RJ.neck), mn = this.set('neck', sl(q, J.hq, .5), RJ.neck, nk).clone(); this.set('head', J.hq, RJ.head, ap(mn, RJ.head));
    this.grip = []; this.axis = [];
    for (let i = 0; i < 2; i++) {
      const s = i ? 'R' : 'L', r = R[i], n = k => k + s;
      // arm: swing from the torso, then twist so the elbow folds the way the solver bent it
      const u = J.el[i].clone().sub(J.sh[i]).normalize(), f = J.wr[i].clone().sub(J.el[i]).normalize(), h = u.clone().cross(J.bend[i]).normalize();
      const qub = basis(u, h).multiply(r.ua), qsw = arc(r.u.clone().applyQuaternion(q), u).multiply(q);
      this.set(n('ua'), sl(qsw, qub, .45), RJ['sh' + s], J.sh[i]); this.set(n('ub'), qub, RJ['el' + s], J.el[i]);
      const c0 = ap(mc, RJ['clav' + s]); this.set(n('clav'), arc(r.cl.clone().applyQuaternion(q), J.sh[i].clone().sub(c0).normalize()).multiply(q), RJ['clav' + s], c0);
      const qfa = basis(f, h).multiply(r.fa); let qh = qfa.clone(), th = 0;
      const side = i ? -1 : 1;
      if (J.wall || (this.flat && J.wr[i].y < .35)) {                                 // palm on the wall or the floor
        const F = J.wall ? UP.clone() : perp(Math.abs(up.y) < .8 ? up : J.front, UP).normalize(); qh = basis(F, J.wall ? V3(0, 0, 1) : V3(0, -1, 0)).multiply(r.hand);
        const px = r.hx.clone().applyQuaternion(qfa), tx = r.hx.clone().applyQuaternion(qh), a = perp(px, f).normalize(), b = perp(tx, f).normalize(); th = Math.atan2(a.cross(b).dot(f), perp(px, f).normalize().dot(b));
      } else if (this.mode !== 'neutral') {
        const a = perp(r.hx.clone().applyQuaternion(qfa), f).normalize(); let G = J.gaxis ? J.gaxis[i].clone() : J.right.clone(); G = perp(G, f);
        if (G.lengthSq() > .04) {
          G.normalize(); const ang = b => Math.atan2(a.clone().cross(b).dot(f), a.dot(b)); let t1 = ang(G), t2 = ang(G.clone().negate());
          // palms up or palms away: pick by where the palm would face
          const facing = t => r.palm.clone().applyQuaternion(qfa).applyAxisAngle(f, t); const ref = this.mode === 'sup' ? J.up.clone().addScaledVector(J.front, .6) : null;
          if (ref) th = facing(t1).dot(ref) > facing(t2).dot(ref) ? t1 : t2; else th = Math.abs(t1 * side + .25) < Math.abs(t2 * side + .25) ? t1 : t2;
          if (Math.abs(th) > 2.2) th = Math.sign(th) * 2.2;
        }
        qh = new Quaternion().setFromAxisAngle(f, th).multiply(qfa);
      }
      const tw = k => new Quaternion().setFromAxisAngle(f, th * k).multiply(qfa);
      this.set(n('fa'), tw(.12), RJ['el' + s], J.el[i]); this.set(n('fb'), tw(.6), RJ['wr' + s], J.wr[i]); const mh = this.set(n('hand'), qh, RJ['wr' + s], J.wr[i]);
      this.grip[i] = ap(mh, RJ['wr' + s].clone().addScaledVector(r.hf, .088).addScaledVector(r.palm, .028)); this.axis[i] = r.hx.clone().applyQuaternion(qh).multiplyScalar(side);
      // leg
      const t = J.kn[i].clone().sub(J.hip[i]).normalize(), v = J.an[i].clone().sub(J.kn[i]).normalize(), hk = t.clone().cross(J.kcap[i]).normalize();
      const qtb = basis(t, hk).multiply(r.th), qts = arc(r.t.clone().applyQuaternion(q), t).multiply(q);
      this.set(n('th'), sl(qts, qtb, .55), RJ['hip' + s], J.hip[i]); this.set(n('tb'), qtb, RJ['kn' + s], J.kn[i]); this.set(n('sn'), basis(v, hk).multiply(r.sn), RJ['kn' + s], J.kn[i]);
      const fd = J.ft[i].clone(), toe = J.toes?.[i] || fd, qf = basis(fd, hk).multiply(r.ft), mf = this.set(n('ft'), qf, RJ['an' + s], J.an[i]).clone();
      this.set(n('to'), toe === fd ? qf : basis(toe, hk).multiply(r.ft), RJ['ball' + s], ap(mf, RJ['ball' + s]));
    }
    this.mat.userData.u.uGlow.value = .80 + .20 * glow;
  }
  dispose() { this.mat.dispose(); this.mesh.skeleton.dispose(); }
}
