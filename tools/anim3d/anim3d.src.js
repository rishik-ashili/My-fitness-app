// Lean & Chest Coach: procedural 3D exercise demos.
// A low-poly mannequin posed by two-bone IK from hand/foot targets, with equipment props.
// Every animation is a small pose function; the catalogue maps each exercise to one (its "a" key).
import {
  WebGLRenderer, Scene, PerspectiveCamera, HemisphereLight, DirectionalLight, Mesh, Group,
  MeshStandardMaterial, MeshBasicMaterial, CapsuleGeometry, SphereGeometry, CylinderGeometry, BoxGeometry,
  TorusGeometry, CircleGeometry, Vector3, Quaternion, Euler, Color, CanvasTexture, SRGBColorSpace, ACESFilmicToneMapping
} from 'three';

const V = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);
const A = a => V(a[0], a[1], a[2]);
const UP = V(0, 1, 0);
const D = { sh: 0.19, shY: 0.47, hip: 0.095, hipY: -0.04, ua: 0.30, fa: 0.27, th: 0.45, sn: 0.44, neck: 0.60 };
const PI = Math.PI, deg = d => d * PI / 180;
const lerp = (a, b, t) => a + (b - a) * t;
const L3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const ease = t => 0.5 - 0.5 * Math.cos(PI * Math.min(1, Math.max(0, t)));

// ---------------------------------------------------------------- pose solving
function bodyQuat(p) {
  const q = new Quaternion().setFromEuler(new Euler(p.rx || 0, p.ry || 0, p.rz || 0, 'YXZ'));
  if (p.tw) q.multiply(new Quaternion().setFromAxisAngle(UP, p.tw));
  return q;
}
function twoBone(a, t, l1, l2, pole) {
  const d0 = t.clone().sub(a), d = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-3, d0.length()));
  const dir = d0.lengthSq() < 1e-8 ? V(0, -1, 0) : d0.normalize();
  const end = a.clone().add(dir.clone().multiplyScalar(d));
  const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  let b = pole.clone().sub(dir.clone().multiplyScalar(pole.dot(dir)));
  if (b.lengthSq() < 1e-8) b = Math.abs(dir.y) < 0.9 ? V(0, 1, 0).sub(dir.clone().multiplyScalar(dir.y)) : V(0, 0, 1);
  b.normalize();
  const mid = a.clone().add(dir.multiplyScalar(x)).add(b.multiplyScalar(h));
  return { mid, end };
}
function solve(p) {
  const q = bodyQuat(p), B = v => v.clone().applyQuaternion(q);
  const pel = p.sh ? A(p.sh).sub(B(V(0, D.shY, 0))) : A(p.pel || [0, 1, 0]);
  const shy = p.shy || 0;
  const J = { q, pel };
  J.sh = [1, -1].map(s => pel.clone().add(B(V(s * D.sh, D.shY + shy, 0))));
  J.hip = [1, -1].map(s => pel.clone().add(B(V(s * D.hip, D.hipY, 0))));
  J.neck = pel.clone().add(B(V(0, D.neck, 0)));
  const hq = q.clone().multiply(new Quaternion().setFromEuler(new Euler(p.hp || 0, p.hy || 0, p.hr || 0, 'YXZ')));
  J.head = J.neck.clone().add(V(0, 0.13, 0.015).applyQuaternion(hq));
  J.right = B(V(1, 0, 0)); J.front = B(V(0, 0, 1)); J.up = B(V(0, 1, 0));
  const mir = (a, s) => V(a[0] * s, a[1], a[2]);
  // hands
  J.wr = []; J.el = [];
  [1, -1].forEach((s, i) => {
    const side = i ? 'R' : 'L', sh = J.sh[i];
    let t;
    if (p['h' + side]) t = A(p['h' + side]);
    else if (p['hb' + side]) t = sh.clone().add(B(A(p['hb' + side])));
    else if (p['hw' + side]) t = sh.clone().add(A(p['hw' + side]));
    else if (p.h) t = mir(p.h, s);
    else if (p.hb) t = sh.clone().add(B(mir(p.hb, s)));
    else t = sh.clone().add(mir(p.hw || [0.05, -0.56, 0.03], s));
    const pole = B(mir(p['eP' + side] || p.eP || [0.35, -0.4, -1], s));
    const r = twoBone(sh, t, D.ua, D.fa, pole);
    J.el[i] = r.mid; J.wr[i] = r.end;
  });
  // feet
  J.an = []; J.kn = []; J.ft = [];
  [1, -1].forEach((s, i) => {
    const side = i ? 'R' : 'L', hp = J.hip[i];
    let t;
    if (p['f' + side]) t = A(p['f' + side]);
    else if (p['fb' + side]) t = hp.clone().add(B(A(p['fb' + side])));
    else if (p.f) t = mir(p.f, s);
    else if (p.fb) t = hp.clone().add(B(mir(p.fb, s)));
    else t = mir([0.13, 0.07, 0.02], s);
    const pole = B(mir(p['kP' + side] || p.kP || [0.12, 0, 1], s));
    const r = twoBone(hp, t, D.th, D.sn, pole);
    J.kn[i] = r.mid; J.an[i] = r.end;
    const shin = r.end.clone().sub(r.mid).normalize();
    let fd = shin.clone().cross(J.right.clone().multiplyScalar(s === 1 ? 1 : 1)).normalize();
    if (fd.dot(J.front) < -0.2 && !p.fFlip) fd.negate();
    const toe = p['toe' + side] ?? p.toe ?? 0;
    if (toe) fd.multiplyScalar(Math.cos(toe)).add(shin.clone().multiplyScalar(Math.sin(toe))).normalize();
    J.ft[i] = fd;
  });
  return J;
}

// ---------------------------------------------------------------- animation library
// f(e, c) -> pose. e: eased 0..1..0 (rep), c: raw cycle 0..1 (for alternating moves). T: seconds per loop.
const STAND = { pel: [0, 1.0, 0] };
const benchTop = 0.45;
const SUP = (rx = -90) => ({ rx: deg(rx), pel: [0, benchTop + 0.11, 0.30], f: [0.24, 0.07, 0.78], kP: [0.1, 0, 1] });
const press = (o, lo, hi) => e => ({ ...o, hb: L3(lo, hi, e), eP: o.eP || [0.6, -0.1, -1] });
const curlH = e => L3([0.06, -0.55, 0.08], [0.08, -0.1, 0.22], e);
const hang = (bar) => e => bar;
const CYC = 1;
export const ANIMS = {
  // ---- push
  bench: { T: 3, props: ['bench'], f: press(SUP(), [0.12, -0.07, 0.12], [0.10, 0, 0.56]) },
  incline: { T: 3, props: ['incline'], f: press({ rx: deg(-58), pel: [0, 0.58, 0.32], f: [0.25, 0.07, 0.72] }, [0.12, -0.06, 0.13], [0.10, 0.02, 0.56]) },
  decline: { T: 3, props: ['bench'], f: press({ ...SUP(-100), pel: [0, 0.6, 0.28] }, [0.12, -0.07, 0.12], [0.10, 0, 0.56]) },
  chestpress: { T: 3, props: ['seat'], f: press({ rx: deg(-6), pel: [0, 0.58, -0.05], f: [0.2, 0.07, 0.45] }, [0.16, -0.12, 0.14], [0.13, -0.1, 0.57]) },
  ohp: { T: 3, props: [], f: e => ({ ...STAND, f: [0.15, 0.07, 0.02], hb: L3([0.17, 0.03, 0.08], [0.1, 0.56, 0.02], e), eP: [1, -0.7, 0.45], hp: -0.1 * (1 - e) }) },
  ohp_seated: { T: 3, props: ['uprightseat'], f: e => ({ pel: [0, 0.58, 0], f: [0.22, 0.07, 0.42], hb: L3([0.17, 0.03, 0.08], [0.1, 0.56, 0.02], e), eP: [1, -0.7, 0.45] }) },
  pushup: { T: 2.6, props: ['mat'], f: e => { const th = deg(lerp(5, 21, e)), ank = [0, 0.1, -0.78]; return { rx: PI / 2 - th, pel: [0, ank[1] + 0.93 * Math.sin(th), ank[2] + 0.93 * Math.cos(th)], f: [0.1, 0.1, -0.78], h: [0.27, 0.03, 0.55], eP: [0.7, 0.4, -1], kP: [0, -1, 0.2], toe: 1.3, hp: -0.3 }; } },
  dip: { T: 2.8, props: ['dipbars'], f: e => { const y = lerp(1.02, 1.32, e); return { rx: 0.25 * (1 - e) + 0.08, pel: [0, y, 0.02], h: [0.27, 1.25, 0.05], fb: [0.06, -0.55, -0.42], kP: [0, 0, 1], eP: [0.3, 0, -1] }; } },
  fly: { T: 3.2, props: ['bench'], f: e => { const a = deg(lerp(82, 10, e)); return { ...SUP(), hb: [0.1 + 0.5 * Math.sin(a), -0.03, 0.12 + 0.42 * Math.cos(a)], eP: [0.4, 0, -1] }; } },
  cablefly: { T: 3, props: ['cables2'], anchor: [[0.95, 1.95, -0.25], [-0.95, 1.95, -0.25]], f: e => ({ rx: 0.18, pel: [0, 0.98, 0], fL: [0.14, 0.07, 0.25], fR: [-0.14, 0.07, -0.22], hb: L3([0.66, 0.08, -0.04], [0.1, -0.24, 0.46], e), eP: [0.3, -0.5, -1] }) },
  pecdeck: { T: 3, props: ['uprightseat'], f: e => ({ pel: [0, 0.58, 0], f: [0.22, 0.07, 0.42], hb: L3([0.6, 0.0, 0.03], [0.12, 0.0, 0.42], e), eP: [0.5, -0.6, -1] }) },
  // ---- pull
  row: { T: 2.8, props: [], f: e => ({ rx: 1.0, pel: [0, 0.9, -0.14], f: [0.14, 0.07, 0.05], kP: [0.15, 0, 1], hw: L3([0.03, -0.55, 0.06], [0.07, -0.25, -0.16], e), eP: [0.35, 0, -1] }) },
  row_seated: { T: 3, az: 78, props: ['rowseat'], anchor: [[0, 0.32, 1.25]], f: e => ({ rx: lerp(0.28, -0.08, e), pel: [0, 0.42, -0.1], f: [0.17, 0.25, 0.62], kP: [0.2, 1, 0.3], hb: L3([0.09, -0.12, 0.56], [0.13, -0.2, 0.06], e), eP: [0.35, -0.3, -1] }) },
  pulldown: { T: 3, props: ['pulldown'], anchor: [[0, 2.45, 0.05]], f: e => ({ rx: lerp(-0.05, -0.2, e), pel: [0, 0.58, 0], f: [0.22, 0.07, 0.42], hb: L3([0.42, 0.6, 0.06], [0.3, 0.03, 0.17], e), eP: [1, -1, 0] }) },
  pullup: { T: 3, props: ['pullbar'], f: e => { const sh = lerp(1.68, 2.13, e); return { rx: lerp(0, -0.22, e), sh: [0, sh, 0], h: [0.33, 2.25, 0.0], fb: [0.06, -0.84, -0.14], kP: [0, 0, 1], eP: [1, -0.6, 0] }; } },
  pullover: { T: 3.2, props: ['bench'], f: e => { const a = deg(lerp(12, 86, e)); return { ...SUP(), hb: [0.06, 0.54 * Math.cos(a), 0.54 * Math.sin(a)], eP: [0.3, 1, -0.4] }; } },
  facepull: { T: 3, props: ['cable1'], anchor: [[0, 1.62, 1.35]], f: e => ({ ...STAND, fL: [0.13, 0.07, 0.15], fR: [-0.13, 0.07, -0.12], rx: -0.05, hb: L3([0.12, 0.02, 0.55], [0.24, 0.12, 0.06], e), eP: [1, 0.7, -0.3] }) },
  uprow: { T: 2.8, props: [], f: e => ({ ...STAND, hb: L3([0.1, -0.56, 0.1], [0.11, 0.0, 0.12], e), eP: [1, 0.6, -0.3] }) },
  rearfly: { T: 3, props: [], f: e => ({ rx: 1.15, pel: [0, 0.92, -0.16], f: [0.14, 0.07, 0.05], hw: L3([0.05, -0.55, 0.03], [0.56, -0.12, 0.0], e), eP: [0.2, 1, 0] }) },
  shrug: { T: 2.4, props: [], f: e => ({ ...STAND, shy: 0.07 * e, hw: [0.07, -0.56 + 0.0, 0.03] }) },
  // ---- arms
  curl: { T: 2.8, props: [], f: e => ({ ...STAND, hb: curlH(e), eP: [0.05, -1, -0.6] }) },
  curl_seated: { T: 2.8, props: ['uprightseat'], f: e => ({ pel: [0, 0.58, 0], f: [0.22, 0.07, 0.42], hb: curlH(e), eP: [0.05, -1, -0.6] }) },
  pushdown: { T: 2.6, props: ['cable1'], anchor: [[0, 2.05, 0.45]], f: e => ({ ...STAND, rx: 0.14, hb: L3([0.09, -0.2, 0.24], [0.09, -0.56, 0.1], e), eP: [0.05, -0.3, -1] }) },
  trioh: { T: 3, props: [], f: e => ({ ...STAND, hb: L3([0.05, 0.25, -0.16], [0.06, 0.56, 0.02], e), eP: [0.1, 1, 0.45] }) },
  skull: { T: 3, props: ['bench'], f: e => ({ ...SUP(), hb: L3([0.08, 0.3, 0.2], [0.09, 0.02, 0.56], e), eP: [0.1, -0.3, 1] }) },
  kickback: { T: 2.6, props: [], f: e => ({ rx: 1.2, pel: [0, 0.92, -0.16], f: [0.14, 0.07, 0.05], hw: L3([0.08, -0.32, 0.08], [0.06, -0.1, -0.5], e), eP: [0.1, 1, -0.2] }) },
  latraise: { T: 2.8, props: [], f: e => ({ ...STAND, hw: L3([0.1, -0.55, 0.05], [0.55, -0.02, 0.07], e), eP: [0, -1, -0.4] }) },
  frontraise: { T: 2.8, props: [], f: e => ({ ...STAND, hb: L3([0.1, -0.55, 0.1], [0.12, 0.0, 0.56], e), eP: [0.3, -1, 0] }) },
  wristcurl: { T: 2, props: ['uprightseat'], f: e => ({ pel: [0, 0.58, 0], f: [0.22, 0.07, 0.42], hb: [0.1, -0.33, 0.35 + 0.04 * e], eP: [0, -1, -0.2] }) },
  // ---- legs
  squat: { T: 3.2, props: [], f: e => ({ rx: lerp(0.55, 0.08, e), pel: L3([0, 0.6, -0.27], [0, 1.0, -0.02], e), f: [0.18, 0.07, 0.05], kP: [0.35, 0, 1], hb: [0.3, 0.02, -0.1], eP: [0.2, -1, -0.4] }) },
  frontsquat: { T: 3.2, props: [], f: e => ({ rx: lerp(0.32, 0.03, e), pel: L3([0, 0.58, -0.2], [0, 1.0, -0.02], e), f: [0.18, 0.07, 0.05], kP: [0.35, 0, 1], hb: [0.15, 0.03, 0.12], eP: [0.4, 0.2, 1] }) },
  goblet: { T: 3.2, props: [], f: e => ({ rx: lerp(0.35, 0.04, e), pel: L3([0, 0.56, -0.2], [0, 1.0, -0.02], e), f: [0.2, 0.07, 0.05], kP: [0.45, 0, 1], hb: [0.04, -0.16, 0.24], eP: [0.2, -1, 0] }) },
  legpress: { T: 3, az: 78, props: ['legpress'], f: e => ({ rx: deg(-55), pel: [0, 0.5, -0.1], f: L3([0.16, 0.95, 0.3], [0.16, 1.25, 0.72], e), kP: [0.2, 1, 0.3], toe: 0, hb: [0.22, -0.4, 0.1], fFlip: 1 }) },
  hacksquat: { T: 3.2, props: [], f: e => ({ rx: lerp(0.4, 0.05, e), pel: L3([0, 0.62, -0.28], [0, 1.0, -0.04], e), f: [0.16, 0.07, 0.12], kP: [0.3, 0, 1], hb: [0.25, 0.02, -0.06] }) },
  deadlift: { T: 3.2, props: [], f: e => ({ rx: lerp(0.85, 0.03, e), pel: L3([0, 0.7, -0.24], [0, 1.0, 0], e), f: [0.15, 0.07, 0.06], kP: [0.2, 0, 1], hL: L3([0.22, 0.24, 0.12], [0.22, 0.8, 0.07], e), hR: L3([-0.22, 0.24, 0.12], [-0.22, 0.8, 0.07], e) }) },
  rdl: { T: 3.2, props: [], f: e => ({ rx: lerp(1.15, 0.03, e), pel: L3([0, 0.96, -0.2], [0, 1.0, 0], e), f: [0.14, 0.07, 0.04], kP: [0.1, 0, 1], hw: [0.04, -0.56, 0.03] }) },
  goodmorning: { T: 3.2, props: [], f: e => ({ rx: lerp(1.2, 0.03, e), pel: L3([0, 0.96, -0.2], [0, 1.0, 0], e), f: [0.16, 0.07, 0.04], kP: [0.1, 0, 1], hb: [0.3, 0.02, -0.1] }) },
  hipthrust: { T: 2.8, az: 78, props: ['benchside'], f: e => ({ rx: deg(lerp(-52, -92, e)), sh: [0, 0.47, -0.3], f: [0.21, 0.07, 0.58], kP: [0.15, 0, 1], hL: null, hb: [0.15, -0.4, 0.18], eP: [0.3, 0, -1] }) },
  bridge: { T: 2.6, az: 78, props: ['mat'], f: e => ({ rx: deg(lerp(-78, -112, e)), sh: [0, 0.12, -0.25], f: [0.18, 0.07, 0.5], kP: [0.15, 0, 1], hw: [0.08, -0.08, 0.35], eP: [0.5, 1, 0] }) },
  backext: { T: 3, az: 78, props: ['hyper'], f: e => ({ rx: deg(lerp(150, 98, e)), pel: [0, 0.98, 0.05], fL: [0.12, 0.45, -0.75], fR: [-0.12, 0.45, -0.75], kP: [0, -1, 0], hb: [0.16, 0.05, 0.12], eP: [1, 0, -0.5] }) },
  lunge: { T: 3, props: [], f: e => ({ rx: 0.05, pel: L3([0, 0.55, 0.02], [0, 0.95, 0.0], e), fL: [0.13, 0.07, 0.46], fR: [-0.13, 0.1, -0.44], toeR: 1.0, kP: [0.1, 0, 1], hw: [0.07, -0.56, 0.02] }) },
  stepup: { T: 3, props: ['box'], f: e => ({ rx: lerp(0.3, 0.02, e), pel: L3([0, 0.98, -0.12], [0, 1.4, 0.3], e), fL: [0.13, 0.47, 0.38], fR: L3([-0.13, 0.07, -0.12], [-0.13, 0.62, 0.18], ease(e * 1.4 - 0.4)), hw: [0.07, -0.56, 0.02] }) },
  latlunge: { T: 3, props: [], f: e => ({ rx: lerp(0.45, 0.05, e), pel: L3([0.3, 0.6, -0.1], [0, 0.98, 0], e), fL: [0.55, 0.07, 0.05], fR: [-0.2, 0.07, 0.05], kP: [0.3, 0, 1], hb: [0.05, -0.15, 0.25] }) },
  legcurl: { T: 2.6, az: 78, props: ['benchlow'], f: e => ({ rx: PI / 2, pel: [0, 0.6, -0.05], fb: [0.08, -0.88, -0.02], fbL: L3([0.08, -0.88, -0.02], [0.08, -0.48, -0.55], e), fbR: L3([-0.08, -0.88, -0.02], [-0.08, -0.48, -0.55], e), kP: [0, 0, 1], h: [0.2, 0.48, 0.72], eP: [0.5, -1, 0], hp: -0.4 }) },
  legext: { T: 2.6, props: ['seat'], f: e => ({ rx: -0.12, pel: [0, 0.58, -0.04], f: L3([0.12, 0.12, 0.38], [0.12, 0.55, 0.88], e), kP: [0.05, 1, 0.3], hb: [0.22, -0.42, 0.1], eP: [0.5, -1, 0] }) },
  calf: { T: 2.2, props: ['plate'], f: e => ({ ...STAND, pel: [0, 1.0 + 0.09 * e, 0], f: [0.12, 0.12 + 0.09 * e, -0.02], toe: 0.15 + 0.5 * e, hw: [0.06, -0.56, 0.03] }) },
  abduction: { T: 2.6, props: [], f: e => ({ ...STAND, fL: L3([0.12, 0.07, 0.02], [0.5, 0.32, 0.03], e), kP: [0, 0, 1], hb: [0.15, -0.42, 0.18] }) },
  // ---- core
  crunch: { T: 2.6, props: ['mat'], f: e => ({ rx: deg(lerp(-88, -55, e)), pel: [0, 0.13, 0.05], f: [0.16, 0.07, 0.55], kP: [0.15, 0, 1], hb: [0.13, 0.17, 0.04], eP: [1, 0.3, 0.2], hp: -0.3 * e }) },
  situp: { T: 3, props: ['mat'], f: e => ({ rx: deg(lerp(-88, -25, e)), pel: [0, 0.13, 0.05], f: [0.16, 0.07, 0.55], kP: [0.15, 0.3, 1], hb: [0.13, 0.17, 0.04], eP: [1, 0.3, 0.2] }) },
  cablecrunch: { T: 2.6, props: ['cable1'], anchor: [[0, 2.1, 0.5]], f: e => ({ rx: lerp(0.25, 1.05, e), pel: [0, 0.55, 0], f: [0.12, 0.08, -0.44], kP: [0, -1, 0.15], toe: 1.2, hb: [0.06, 0.18, 0.14], eP: [0.3, -0.3, 1] }) },
  hangraise: { T: 3, props: ['pullbar'], f: e => ({ sh: [0, 1.7, 0], rx: -0.08 * e, h: [0.3, 2.25, 0], fb: L3([0.06, -0.87, 0.05], [0.06, -0.08, 0.86], e), kP: [0, 0, 1], eP: [1, -0.5, 0] }) },
  legraise: { T: 3, props: ['mat'], az: 70, f: e => ({ rx: -PI / 2, pel: [0, 0.12, 0.15], fb: L3([0.06, -0.88, 0.1], [0.06, -0.12, 0.87], e), kP: [0, 0, 1], hw: [0.1, -0.04, 0.4], eP: [0.3, 0, -1] }) },
  plank: { T: 4, props: ['mat'], az: 62, f: e => ({ rx: deg(80), pel: [0, 0.3 + 0.01 * e, -0.2], f: [0.1, 0.1, -1.06], toe: 1.3, h: [0.09, 0.05, 0.52], eP: [0.15, -0.3, 1], kP: [0, -1, 0], hp: -0.5 }) },
  sideplank: { T: 4, props: ['matx'], az: 8, el: 8, f: e => ({ rz: deg(-72), pel: [0, 0.42 + 0.025 * e, 0], hL: [0.53, 0.05, 0.26], eP: [0.2, -1, -0.3], fL: [-0.86, 0.08, 0.05], fR: [-0.86, 0.17, -0.04], kP: [0, 0, 1], hbR: [-0.5, 0.06, 0.08], ePR: [0, 0, -1] }) },
  deadbug: { T: 3, props: ['mat'], f: (e, c) => { const s = Math.sin(c * 2 * PI) * 0.5 + 0.5, t = 1 - s; return { rx: -PI / 2, pel: [0, 0.12, 0.1], hbL: L3([0.12, 0.0, 0.55], [0.1, 0.5, 0.25], s), hbR: L3([-0.12, 0.0, 0.55], [-0.1, 0.5, 0.25], t), fbL: L3([0.08, -0.3, 0.55], [0.08, -0.85, 0.2], t), fbR: L3([-0.08, -0.3, 0.55], [-0.08, -0.85, 0.2], s), kP: [0, -0.3, 1], eP: [0, -1, 0] }; }, cyc: 1 },
  birddog: { T: 3.4, props: ['mat'], f: (e, c) => { const s = Math.sin(c * 2 * PI) * 0.5 + 0.5, t = 1 - s; return { rx: PI / 2, pel: [0, 0.6, -0.25], hL: L3([0.18, 0.04, 0.22], [0.12, 0.6, 0.82], s), hR: L3([-0.18, 0.04, 0.22], [-0.12, 0.6, 0.82], t), fL: L3([0.14, 0.07, -0.55], [0.1, 0.62, -1.08], t), fR: L3([-0.14, 0.07, -0.55], [-0.1, 0.62, -1.08], s), kP: [0, -1, 0], eP: [0, -0.2, -1], toe: 1.3, hp: -0.7 }; }, cyc: 1 },
  twist: { T: 2.4, props: ['mat'], f: (e, c) => { const s = Math.sin(c * 2 * PI); return { rx: deg(-55), pel: [0, 0.14, 0.05], tw: 0.55 * s, f: [0.14, 0.2, 0.52], kP: [0.1, 1, 0.5], hb: [0.03 * 0 + 0.04, -0.1, 0.4], eP: [0.3, -1, 0] }; }, cyc: 1 },
  woodchop: { T: 2.8, props: ['cable1'], anchor: [[0.8, 2.0, 0.3]], f: e => ({ ...STAND, f: [0.22, 0.07, 0.03], tw: lerp(0.55, -0.6, e), rx: 0.12 + 0.1 * e, hL: L3([0.55, 1.75, 0.35], [-0.35, 0.75, 0.42], e), hR: L3([0.47, 1.7, 0.4], [-0.4, 0.78, 0.38], e), eP: [0, -1, 0], kP: [0.3, 0, 1] }) },
  climber: { T: 1, props: ['mat'], cyc: 1, f: (e, c) => { const s = Math.sin(c * 2 * PI) * 0.5 + 0.5, t = 1 - s; return { rx: deg(70), pel: [0, 0.62, -0.25], h: [0.25, 0.03, 0.55], fL: L3([0.1, 0.1, -0.78], [0.1, 0.3, 0.05], s), fR: L3([-0.1, 0.1, -0.78], [-0.1, 0.3, 0.05], t), toe: 1.2, kP: [0, -1, 0.4], eP: [0.3, 0.3, -1], hp: -0.35 }; } },
  rollout: { T: 3.2, props: ['mat', 'wheel'], f: e => ({ rx: lerp(1.35, 0.55, e), pel: L3([0, 0.5, 0.12], [0, 0.56, 0], e), f: [0.12, 0.08, -0.44], kP: [0, -1, 0.1], toe: 1.2, hL: L3([0.08, 0.09, 1.0], [0.08, 0.09, 0.42], e), hR: L3([-0.08, 0.09, 1.0], [-0.08, 0.09, 0.42], e), eP: [0, 0, -1] }) },
  carry: { T: 1.4, props: [], cyc: 1, f: (e, c) => walkPose(c, 0.18, 0.06, true) },
  swing: { T: 1.6, props: [], f: e => ({ rx: lerp(0.95, -0.02, e), pel: L3([0, 0.85, -0.2], [0, 1.0, 0], e), f: [0.22, 0.07, 0.04], kP: [0.25, 0, 1], hL: L3([0.03, 0.42, -0.05], [0.03, 1.32, 0.62], e), hR: L3([-0.03, 0.42, -0.05], [-0.03, 1.32, 0.62], e), eP: [0, -1, 0] }) },
  thruster: { T: 3, props: [], f: e => { const a = ease(e * 2), b = ease(e * 2 - 1); return { rx: lerp(0.32, 0.03, a), pel: L3([0, 0.58, -0.2], [0, 1.0, -0.02], a), f: [0.18, 0.07, 0.05], kP: [0.35, 0, 1], hb: L3([0.17, 0.03, 0.1], [0.1, 0.56, 0.02], b), eP: [1, -0.7, 0.45] }; } },
  // ---- cardio
  walk: { T: 1.2, props: ['treadmill'], cyc: 1, f: (e, c) => walkPose(c, 0.26, 0.08) },
  run: { T: 0.72, props: ['treadmill'], cyc: 1, f: (e, c) => runPose(c) },
  bike: { T: 1.1, az: 78, props: ['bike'], cyc: 1, f: (e, c) => { const a = c * 2 * PI, cr = [0, 0.32, 0.25], r = 0.17; return { rx: 0.62, pel: [0, 0.98, -0.18], fL: [0.12, cr[1] + r * Math.sin(a), cr[2] + r * Math.cos(a)], fR: [-0.12, cr[1] - r * Math.sin(a), cr[2] - r * Math.cos(a)], kP: [0.1, 0.3, 1], h: [0.2, 1.08, 0.62], eP: [0.5, -1, -0.2], hp: -0.5 }; } },
  rower: { T: 2.2, az: 78, props: ['rower'], f: e => { const a = ease(Math.min(1, e * 1.3)), b = ease(e * 1.6 - 0.6); return { rx: lerp(0.45, -0.3, a), pel: [0, 0.3, lerp(-0.05, -0.55, a)], f: [0.12, 0.25, 0.42], kP: [0.15, 1, 0.3], hL: L3([0.18, 0.55, 0.75], [0.2, 0.75, -0.25], b), hR: L3([-0.18, 0.55, 0.75], [-0.2, 0.75, -0.25], b), eP: [0.4, 0, -1] }; } },
  stairs: { T: 1.4, props: ['steps'], cyc: 1, f: (e, c) => { const s = Math.sin(c * 2 * PI) * 0.5 + 0.5; return { rx: 0.18, pel: [0, 1.08 + 0.1 * Math.abs(Math.sin(c * 2 * PI)), 0], fL: L3([0.12, 0.27, 0.12], [0.12, 0.5, 0.3], s), fR: L3([-0.12, 0.27, 0.12], [-0.12, 0.5, 0.3], 1 - s), kP: [0.1, 0, 1], hw: [0.12, -0.5, 0.15] }; } },
  jump: { T: 1.6, props: [], f: e => { const up = ease(e * 2 - 1); return { rx: lerp(0.45, 0.0, e), pel: [0, lerp(0.62, 1.0, e) + 0.25 * up, -0.15 * (1 - e)], f: [0.16, 0.07 + 0.25 * up, 0.03], kP: [0.3, 0, 1], hw: L3([0.06, -0.45, -0.3], [0.1, 0.5, 0.2], e), toe: 0.6 * up }; } },
  jack: { T: 1, props: [], f: e => ({ ...STAND, pel: [0, 1.0 + 0.05 * Math.sin(e * PI), 0], f: L3([0.12, 0.07, 0.02], [0.42, 0.07, 0.02], e), kP: [0, 0, 1], hw: L3([0.12, -0.53, 0.02], [0.18, 0.5, 0.02], e), eP: [0, 0, -1] }) },
  burpee: { T: 3, props: ['mat'], f: e => { if (e < 0.5) { const k = ease(e * 2); return { rx: lerp(1.35, 0.4, k), pel: L3([0, 0.55, -0.6], [0, 0.6, -0.1], k), f: L3([0.12, 0.1, -0.85], [0.15, 0.07, 0.1], k), toe: 1.2 * (1 - k), kP: [0, -1, 0.5], h: [0.25, 0.03, 0.45], eP: [0.3, 0.3, -1] }; } const k = ease(e * 2 - 1); return { rx: lerp(0.4, 0, k), pel: [0, lerp(0.6, 1.2, k), -0.1 * (1 - k)], f: [0.15, 0.07 + 0.2 * k, 0.05], kP: [0.3, 0, 1], hw: L3([0.2, -0.3, 0.5], [0.12, 0.55, 0.1], k) }; } },
  ropes: { T: 0.6, props: [], cyc: 1, f: (e, c) => { const s = Math.sin(c * 2 * PI); return { rx: 0.3, pel: [0, 0.78, -0.08], f: [0.2, 0.07, 0.05], kP: [0.3, 0, 1], hL: [0.18, 0.9 + 0.18 * s, 0.5], hR: [-0.18, 0.9 - 0.18 * s, 0.5], eP: [0.3, -1, -0.4] }; } },
  // ---- stretches and mobility (slow breathing loops)
  st_ham: { T: 5, props: ['mat'], f: e => ({ rx: lerp(0.55, 0.95, e), pel: [0, 0.14, -0.2], fb: [0.09, -0.06, 0.88], fFlip: 1, kP: [0, 1, 0], hb: [0.07, -0.25, 0.5], hp: -0.2 }) },
  st_quad: { T: 5, props: [], f: e => ({ ...STAND, fR: [-0.12, 0.07, 0.02], fL: [0.1, 0.82 + 0.03 * e, -0.3], kP: [0, -1, 0.3], kPR: [0, 0, 1], hL: [0.14, 0.85, -0.32], hbR: [-0.1, -0.1, 0.45], eP: [0, -1, 0] }) },
  st_chest: { T: 5, props: [], f: e => ({ ...STAND, rx: -0.05, hp: -0.15, hb: [0.06, -0.48 + 0.08 * e, -0.3], eP: [0.6, 0, 0.5] }) },
  st_tri: { T: 5, props: [], f: e => ({ ...STAND, hbL: [-0.03, 0.22 + 0.02 * e, -0.15], eP: [0.2, 1, 0.3], hbR: [0.18, 0.42, 0.05], ePR: [-1, 0.4, 0.3], hr: 0.1 }) },
  st_shoulder: { T: 5, props: [], f: e => ({ ...STAND, hbL: [-0.42 - 0.03 * e, -0.06, 0.18], eP: [0, -1, 0], hbR: [0.18, -0.18, 0.18], ePR: [-0.3, -1, 0.3] }) },
  st_child: { T: 5, props: ['mat'], f: e => ({ rx: deg(lerp(108, 116, e)), pel: [0, 0.32, -0.3], f: [0.11, 0.06, -0.62], fFlip: 1, kP: [0, -1, 0.6], toe: -0.2, h: [0.2, 0.04, 0.62], eP: [0.3, 1, 0], hp: -0.1 }) },
  st_hipflex: { T: 5, props: ['mat'], f: e => ({ rx: -0.06, pel: [0, 0.6, lerp(0.02, 0.1, e)], fL: [0.13, 0.07, 0.5], fR: [-0.13, 0.07, -0.62], toeR: 1.25, kPR: [0, -1, 0.2], kP: [0, 0, 1], hb: [0.15, -0.4, 0.18] }) },
  st_calf: { T: 5, props: ['wall'], az: 100, f: e => ({ rx: 0.32 + 0.04 * e, pel: [0, 0.95, -0.2], fL: [0.12, 0.07, 0.22], fR: [-0.12, 0.07, -0.55], kP: [0.1, 0, 1], h: [0.25, 1.38, 0.72], eP: [0.5, -1, 0] }) },
  st_glute: { T: 5, props: ['mat'], f: e => ({ rx: -PI / 2, pel: [0, 0.12, 0.1], fbR: [-0.06, -0.3, 0.62 - 0.04 * e], fbL: [-0.1, -0.08, 0.52], kP: [0.8, 0, 0.6], kPR: [0, -0.3, 1], hb: [0.05, -0.32, 0.48], eP: [1, 0, 0] }) },
  st_side: { T: 5, props: [], f: e => ({ ...STAND, f: [0.18, 0.07, 0.02], rz: lerp(-0.08, -0.32, e), hbL: [-0.05, 0.56, 0.0], eP: [0.3, 1, 0], hbR: [-0.02, -0.5, 0.05] }) },
  st_neck: { T: 5, props: [], f: e => ({ ...STAND, hr: lerp(0.12, 0.45, e), hbL: [-0.05, 0.62, 0.1], hwR: [-0.06, -0.56, 0.03] }) },
  st_lat: { T: 5, props: [], f: e => ({ ...STAND, f: [0.16, 0.07, 0.02], rz: lerp(0.08, 0.3, e), hbL: [0.1, 0.56, 0.06], hbR: [0.05, 0.55, 0.1], eP: [0.2, 1, 0] }) },
  st_groin: { T: 5, props: ['mat'], f: e => ({ rx: lerp(0.05, 0.35, e), pel: [0, 0.14, 0], fL: [0.04, 0.07, 0.42], fR: [-0.04, 0.07, 0.42], kP: [1, 0.2, 0.3], hb: [0.02, -0.32, 0.4] }) },
  cat: { T: 4, props: ['mat'], f: e => ({ rx: PI / 2 + lerp(-0.12, 0.12, e), pel: [0, 0.6, -0.25], h: [0.18, 0.04, 0.24], f: [0.14, 0.07, -0.55], kP: [0, -1, 0], toe: 1.3, hp: lerp(-0.9, 0.4, e) }) },
  armcircle: { T: 1.6, props: [], cyc: 1, f: (e, c) => { const a = c * 2 * PI; return { ...STAND, hw: [0.56, -0.02 + 0.1 * Math.sin(a), 0.1 * Math.cos(a)], eP: [0, -1, -0.3] }; } },
  legswing: { T: 1.8, props: ['wall'], az: 100, f: e => ({ ...STAND, fR: [-0.12, 0.07, 0.02], fL: L3([0.12, 0.3, -0.4], [0.12, 0.48, 0.6], e), kP: [0, 0, 1], hL: [0.45, 1.28, 0.6], hbR: [-0.08, -0.5, 0.06] }) },
  rotate: { T: 3, props: [], cyc: 1, f: (e, c) => ({ ...STAND, f: [0.2, 0.07, 0.02], tw: 0.7 * Math.sin(c * 2 * PI), hw: [0.5, -0.08, 0.15], eP: [0, -1, -0.2] }) },
  world: { T: 5, props: ['mat'], f: e => ({ rx: 0.55, pel: [0, 0.55, -0.1], fL: [0.17, 0.07, 0.48], fR: [-0.13, 0.08, -0.58], toeR: 1.2, kP: [0.3, 0, 1], kPR: [0, -1, 0.3], tw: lerp(0, 0.75, e), hR: [-0.1, 0.05, 0.55], hbL: L3([0.05, -0.4, 0.3], [0.62, 0.05, 0.0], e), eP: [0, -1, 0] }) },
  hang: { T: 4, props: ['pullbar'], f: e => ({ sh: [0, 1.68 + 0.01 * e, 0], h: [0.33, 2.25, 0], fb: [0.06, -0.86, -0.06], kP: [0, 0, 1], eP: [1, -0.6, 0] }) },
  idle: { T: 4, props: [], f: e => ({ ...STAND, pel: [0, 1.0 + 0.005 * e, 0] }) }
};
function walkPose(c, stride, lift, carry) {
  const a = c * 2 * PI, s = Math.sin(a), k = Math.cos(a);
  const foot = (ph, x) => { const z = stride * Math.sin(ph); const up = Math.max(0, Math.cos(ph)) * lift; return [x, 0.07 + up, z]; };
  return { pel: [0, 0.98 + 0.02 * Math.abs(k), 0], rx: 0.04, ry: 0, fL: foot(a, 0.11), fR: foot(a + PI, -0.11), kP: [0.05, 0, 1],
    hw: undefined, hwL: carry ? [0.08, -0.56, 0.02] : [0.06, -0.54, -0.18 * s], hwR: carry ? [-0.08, -0.56, 0.02] : [-0.06, -0.54, 0.18 * s], eP: [0.1, -1, -0.5] };
}
function runPose(c) {
  const a = c * 2 * PI, s = Math.sin(a);
  const foot = (ph, x) => { const z = 0.38 * Math.sin(ph); const up = Math.max(0, Math.cos(ph)) * 0.24 + Math.max(0, -Math.sin(ph)) * 0.08; return [x, 0.07 + up, z]; };
  return { pel: [0, 0.98 + 0.05 * Math.abs(Math.cos(a)), 0], rx: 0.16, fL: foot(a, 0.1), fR: foot(a + PI, -0.1), kP: [0.05, 0, 1],
    hbL: [0.04, -0.3, 0.12 - 0.3 * s], hbR: [-0.04, -0.3, 0.12 + 0.3 * s], eP: [0.1, -1, -0.6] };
}

// ---------------------------------------------------------------- muscle highlight groups
const SEG_OF = { Chest: ['torso', 'shoulders'], Back: ['torso'], Core: ['torso', 'pelvis'], Shoulders: ['shoulders', 'upperarm'], Biceps: ['upperarm'], Triceps: ['upperarm'],
  Forearms: ['forearm'], Quads: ['thigh'], Hamstrings: ['thigh'], Glutes: ['pelvis', 'thigh'], Calves: ['shin'], Adductors: ['thigh'], Neck: ['neck', 'head'], 'Full body': ['torso', 'thigh', 'upperarm'] };

// ---------------------------------------------------------------- scene building
let R = null, posterR = null;
const cache = { geo: {} };
function geo(k, make) { return cache.geo[k] || (cache.geo[k] = make()); }
function resolveColor(css, fallback) {
  try {
    const el = document.createElement('i'); el.style.color = css; el.style.display = 'none'; document.body.append(el);
    const c = getComputedStyle(el).color; el.remove();
    const m = c.match(/[\d.]+/g); if (!m) return new Color(fallback);
    return new Color(+m[0] / 255, +m[1] / 255, +m[2] / 255).convertSRGBToLinear();
  } catch (e) { return new Color(fallback); }
}
function themeColors() {
  const dark = matchMedia('(prefers-color-scheme: dark)').matches;
  return {
    dark,
    skin: new Color(dark ? '#AEB6C2' : '#D9DEE5').convertSRGBToLinear(),
    accent: resolveColor('var(--dm)', '#C42B22'),
    prop: new Color(dark ? '#4A515C' : '#3A3F47').convertSRGBToLinear(),
    pad: new Color(dark ? '#2F343B' : '#565D68').convertSRGBToLinear(),
    plate: new Color('#C42B22').convertSRGBToLinear(),
    mat: new Color(dark ? '#3A4048' : '#8A929D').convertSRGBToLinear(),
    floor: resolveColor('var(--surf2)', dark ? '#262A30' : '#E2E6EB')
  };
}
function capsule(r, len, mat) { return new Mesh(geo('c' + r + '_' + len, () => new CapsuleGeometry(r, len, 6, 12)), mat); }
function sphere(r, mat) { return new Mesh(geo('s' + r, () => new SphereGeometry(r, 18, 12)), mat); }
function box(x, y, z, mat) { return new Mesh(geo('b' + x + '_' + y + '_' + z, () => new BoxGeometry(x, y, z)), mat); }
function cyl(r, h, mat, seg = 18) { return new Mesh(geo('y' + r + '_' + h, () => new CylinderGeometry(r, r, h, seg)), mat); }
function place(m, a, b) { // orient a y-axis mesh from a to b
  const d = b.clone().sub(a), len = d.length();
  m.position.copy(a).add(b).multiplyScalar(0.5);
  if (len > 1e-6) m.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / len));
}

class Figure {
  constructor(colors, muscles) {
    this.g = new Group();
    const base = () => new MeshStandardMaterial({ color: colors.skin, roughness: 0.55, metalness: 0.05 });
    const hot = new Set(); (muscles || []).forEach(m => (SEG_OF[m] || []).forEach(s => hot.add(s)));
    this.hotMats = [];
    const mat = name => { const m = base(); if (hot.has(name)) { m.color = colors.skin.clone().lerp(colors.accent, 0.55); m.emissive = colors.accent.clone(); m.emissiveIntensity = 0.12; this.hotMats.push(m); } return m; };
    this.m = { torso: mat('torso'), pelvis: mat('pelvis'), shoulders: mat('shoulders'), upperarm: mat('upperarm'), forearm: mat('forearm'), thigh: mat('thigh'), shin: mat('shin'), neck: mat('neck'), head: mat('head'), hand: base() };
    const add = o => (this.g.add(o), o);
    this.torso = new Group(); add(this.torso);
    const tb = capsule(0.15, 0.2, this.m.torso); tb.position.y = 0.25; tb.scale.set(1.22, 1, 0.78); this.torso.add(tb);
    const sb = capsule(0.075, 0.3, this.m.shoulders); sb.rotation.z = PI / 2; sb.position.y = D.shY - 0.01; sb.scale.set(1, 1, 0.9); this.torso.add(sb);
    const pb = capsule(0.105, 0.11, this.m.pelvis); pb.rotation.z = PI / 2; pb.position.y = -0.02; pb.scale.set(1, 1, 0.85); this.torso.add(pb);
    this.neckM = add(capsule(0.045, 0.08, this.m.neck));
    this.headM = add(sphere(0.105, this.m.head)); this.headM.scale.set(0.92, 1.05, 1);
    this.seg = {};
    const limb = (k, r, len, m) => (this.seg[k] = [0, 1].map(() => add(capsule(r, len, m))));
    limb('ua', 0.056, D.ua, this.m.upperarm); limb('fa', 0.046, D.fa, this.m.forearm);
    limb('th', 0.078, D.th, this.m.thigh); limb('sn', 0.058, D.sn, this.m.shin);
    limb('ft', 0.042, 0.13, this.m.shin);
    this.hand = [0, 1].map(() => add(sphere(0.047, this.m.hand)));
    this.joint = { sh: [0, 1].map(() => add(sphere(0.07, this.m.shoulders))), el: [0, 1].map(() => add(sphere(0.05, this.m.upperarm))), kn: [0, 1].map(() => add(sphere(0.066, this.m.thigh))), an: [0, 1].map(() => add(sphere(0.05, this.m.shin))) };
  }
  pose(J, glow) {
    this.torso.position.copy(J.pel); this.torso.quaternion.copy(J.q);
    place(this.neckM, J.neck.clone().sub(J.up.clone().multiplyScalar(0.06)), J.head);
    this.headM.position.copy(J.head); this.headM.quaternion.copy(J.q);
    for (let i = 0; i < 2; i++) {
      place(this.seg.ua[i], J.sh[i], J.el[i]); place(this.seg.fa[i], J.el[i], J.wr[i]);
      place(this.seg.th[i], J.hip[i], J.kn[i]); place(this.seg.sn[i], J.kn[i], J.an[i]);
      const toe = J.an[i].clone().add(J.ft[i].clone().multiplyScalar(0.17));
      place(this.seg.ft[i], J.an[i].clone().add(J.ft[i].clone().multiplyScalar(0.03)), toe);
      const hd = J.wr[i].clone().sub(J.el[i]).normalize();
      this.hand[i].position.copy(J.wr[i]).add(hd.multiplyScalar(0.035));
      this.joint.sh[i].position.copy(J.sh[i]); this.joint.el[i].position.copy(J.el[i]);
      this.joint.kn[i].position.copy(J.kn[i]); this.joint.an[i].position.copy(J.an[i]);
    }
    this.hotMats.forEach(m => m.emissiveIntensity = 0.08 + 0.32 * glow);
  }
}

// equipment held in the hands
function heldProps(kind, C) {
  const g = new Group(), dark = new MeshStandardMaterial({ color: C.prop, roughness: 0.4, metalness: 0.55 });
  const plate = new MeshStandardMaterial({ color: C.plate, roughness: 0.6 });
  const out = { g, update() { } };
  if (kind === 'barbell') {
    const bar = cyl(0.014, 1.7, dark); bar.rotation.z = PI / 2; g.add(bar);
    [-1, 1].forEach(s => { const p = cyl(0.2, 0.05, plate, 28); p.rotation.z = PI / 2; p.position.x = s * 0.62; g.add(p); const c = cyl(0.03, 0.05, dark); c.rotation.z = PI / 2; c.position.x = s * 0.57; g.add(c); });
    out.update = J => { const m = J.wr[0].clone().add(J.wr[1]).multiplyScalar(0.5), d = J.wr[0].clone().sub(J.wr[1]); if (d.length() < 0.12) { g.visible = false; return; } g.visible = true; g.position.copy(m).add(J.wr[0].clone().sub(J.el[0]).normalize().multiplyScalar(0.03)); g.quaternion.setFromUnitVectors(V(1, 0, 0), d.normalize()); };
  } else if (kind === 'dumbbell' || kind === 'kettlebell') {
    const one = () => {
      const d = new Group();
      if (kind === 'dumbbell') { const h = cyl(0.016, 0.16, dark); h.rotation.z = PI / 2; d.add(h); [-1, 1].forEach(s => { const w = cyl(0.055, 0.06, dark, 6); w.rotation.z = PI / 2; w.position.x = s * 0.1; d.add(w); }); }
      else { const b = sphere(0.09, dark); b.position.y = -0.11; d.add(b); const t = new Mesh(geo('kt', () => new TorusGeometry(0.05, 0.012, 8, 16)), dark); d.add(t); }
      g.add(d); return d;
    };
    const ds = [one(), one()];
    out.update = J => ds.forEach((d, i) => { const hd = J.wr[i].clone().sub(J.el[i]).normalize(); d.position.copy(J.wr[i]).add(hd.multiplyScalar(0.04)); d.quaternion.setFromUnitVectors(V(1, 0, 0), J.right); });
  }
  return out;
}
// scenery around the figure
function sceneProps(names, anchors, C) {
  const g = new Group(), pad = new MeshStandardMaterial({ color: C.pad, roughness: 0.8 }), metal = new MeshStandardMaterial({ color: C.prop, roughness: 0.45, metalness: 0.5 });
  const lines = [];
  const add = (m, x, y, z, rx = 0) => { m.position.set(x, y, z); m.rotation.x = rx; g.add(m); return m; };
  const legs = (z1, z2, h) => [z1, z2].forEach(z => add(box(0.06, h, 0.06, metal), 0, h / 2, z));
  for (const n of names) {
    if (n === 'bench' || n === 'benchlow') { const h = n === 'bench' ? benchTop : 0.42; add(box(0.3, 0.07, 1.25, pad), 0, h - 0.035, n === 'bench' ? 0.05 : 0.1); legs(-0.45, 0.55, h - 0.07); }
    if (n === 'benchside') { add(box(1.0, 0.07, 0.32, pad), 0, 0.42, -0.32); add(box(0.06, 0.38, 0.06, metal), 0.4, 0.19, -0.32); add(box(0.06, 0.38, 0.06, metal), -0.4, 0.19, -0.32); }
    if (n === 'incline') { add(box(0.3, 0.07, 0.4, pad), 0, 0.47, 0.32); const b = add(box(0.3, 0.07, 0.95, pad), 0, 0.82, -0.12, deg(-58) + PI / 2); b.rotation.x = deg(32); b.position.set(0, 0.73, -0.12); legs(-0.3, 0.45, 0.44); }
    if (n === 'seat' || n === 'uprightseat') { add(box(0.4, 0.08, 0.42, pad), 0, 0.46, 0.04); if (n === 'seat') { const b = add(box(0.4, 0.75, 0.08, pad), 0, 0.88, -0.2); b.rotation.x = -0.08; } else add(box(0.36, 0.7, 0.08, pad), 0, 0.88, -0.2); add(box(0.08, 0.42, 0.08, metal), 0, 0.21, 0); }
    if (n === 'pulldown') { add(box(0.4, 0.08, 0.42, pad), 0, 0.46, 0.04); add(box(0.08, 0.42, 0.08, metal), 0, 0.21, 0); add(box(0.4, 0.09, 0.12, pad), 0, 0.78, 0.3); add(box(0.08, 2.5, 0.08, metal), 0, 1.25, -0.55); add(box(0.9, 0.06, 0.06, metal), 0, 2.5, -0.1); }
    if (n === 'rowseat') { add(box(0.35, 0.06, 1.4, pad), 0, 0.3, 0.2); add(box(0.5, 0.25, 0.06, metal), 0, 0.3, 0.7); }
    if (n === 'pullbar') { const b = cyl(0.02, 1.2, metal); b.rotation.z = PI / 2; add(b, 0, 2.25, 0); [-0.6, 0.6].forEach(x => add(box(0.06, 2.25, 0.06, metal), x, 1.125, 0)); }
    if (n === 'dipbars') { [-0.27, 0.27].forEach(x => { const b = cyl(0.022, 0.8, metal); b.rotation.x = PI / 2; add(b, x, 1.22, 0.1); add(box(0.05, 1.22, 0.05, metal), x, 0.61, 0.45); add(box(0.05, 1.22, 0.05, metal), x, 0.61, -0.25); }); }
    if (n === 'box') add(box(0.55, 0.4, 0.42, pad), 0, 0.2, 0.36);
    if (n === 'plate') add(box(0.6, 0.05, 0.3, metal), 0, 0.025, 0.08);
    if (n === 'wall') add(box(0.9, 2.0, 0.06, pad), 0, 1.0, 0.82);
    if (n === 'mat' || n === 'matx') { const m = add(box(0.7, 0.012, 1.9, new MeshStandardMaterial({ color: C.mat, roughness: 0.95 })), 0, 0.006, 0); if (n === 'matx') m.rotation.y = PI / 2; }
    if (n === 'hyper') { const b = add(box(0.4, 0.08, 0.5, pad), 0, 0.85, 0.05); b.rotation.x = -0.6; add(box(0.3, 0.06, 0.15, pad), 0, 0.42, -0.72); add(box(0.08, 0.9, 0.08, metal), 0, 0.45, -0.2); }
    if (n === 'treadmill') { add(box(0.75, 0.08, 1.6, metal), 0, 0.03, 0.05); [-0.4, 0.4].forEach(x => add(box(0.05, 1.05, 0.05, metal), x, 0.55, 0.78)); add(box(0.86, 0.08, 0.2, pad), 0, 1.1, 0.8); }
    if (n === 'bike') { add(box(0.24, 0.07, 0.3, pad), 0, 0.92, -0.2); add(box(0.06, 0.9, 0.06, metal), 0, 0.45, -0.15); const w = new Mesh(geo('bw', () => new TorusGeometry(0.3, 0.035, 8, 24)), metal); w.rotation.y = PI / 2; add(w, 0, 0.33, 0.5); add(box(0.5, 0.05, 0.05, metal), 0, 1.08, 0.62); add(box(0.05, 0.6, 0.05, metal), 0, 0.78, 0.6); }
    if (n === 'rower') { add(box(0.15, 0.06, 1.9, metal), 0, 0.17, 0.0); add(box(0.32, 0.06, 0.3, pad), 0, 0.26, -0.3); add(box(0.5, 0.3, 0.1, metal), 0, 0.3, 0.55); }
    if (n === 'steps') { [0, 1, 2].forEach(i => add(box(0.9, 0.2, 0.3, metal), 0, 0.1 + i * 0.2, 0.3 - i * 0.26)); }
    if (n === 'legpress') { add(box(0.45, 0.08, 0.5, pad), 0, 0.42, -0.05); const b = add(box(0.45, 0.85, 0.08, pad), 0, 0.68, -0.42); b.rotation.x = deg(-35); }
    if (n === 'wheel') { const w = new Mesh(geo('ww', () => new TorusGeometry(0.08, 0.03, 8, 16)), metal); w.rotation.y = PI / 2; g.add(w); lines.push({ wheel: w }); }
    if (n === 'cable1' || n === 'cables2') { (anchors || []).forEach(a => { const away = V(a[0], 0, a[2]).normalize().multiplyScalar(0.14); add(box(0.09, 2.2, 0.09, metal), a[0] + away.x, 1.1, a[2] + away.z); add(box(0.2, 0.08, 0.2, metal), a[0] + away.x, a[1], a[2] + away.z); }); }
  }
  // cable lines from hands to anchors
  const lineMat = new MeshBasicMaterial({ color: C.dark ? 0xcfd5dd : 0x30353c });
  const cl = (anchors || []).map(() => { const m = cyl(0.006, 1, lineMat, 6); g.add(m); return m; });
  return {
    g, update(J) {
      cl.forEach((m, i) => { const a = A(anchors[i]); const h = anchors.length > 1 ? J.wr[i] : J.wr[0].clone().add(J.wr[1]).multiplyScalar(0.5); place(m, a, h); m.scale.y = h.distanceTo(a); });
      lines.forEach(l => { if (l.wheel) l.wheel.position.copy(J.wr[0].clone().add(J.wr[1]).multiplyScalar(0.5)).setY(0.09); });
      if (names.includes('legpress') && !this.sled) { this.sled = new Mesh(geo('sled', () => new BoxGeometry(0.6, 0.06, 0.5)), metal); g.add(this.sled); }
      if (this.sled) { const m = J.an[0].clone().add(J.an[1]).multiplyScalar(0.5); this.sled.position.copy(m).add(V(0, 0.03, 0.08)); this.sled.rotation.x = deg(-55); }
    }
  };
}
function floorDisc(C) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d');
  const gr = x.createRadialGradient(64, 64, 4, 64, 64, 64); gr.addColorStop(0, 'rgba(0,0,0,0.32)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  x.fillStyle = gr; x.fillRect(0, 0, 128, 128);
  const t = new CanvasTexture(cv); t.colorSpace = SRGBColorSpace;
  const m = new Mesh(new CircleGeometry(1.25, 48), new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -PI / 2; m.position.y = 0.001; return m;
}

// ---------------------------------------------------------------- public API
function phase(a, t) {
  const T = a.T || 3, c = (t / T) % 1;
  if (a.cyc) return { e: 0.5 - 0.5 * Math.cos(2 * PI * c), c };
  // lift in 40%, lower in 50%, short pauses
  const e = c < 0.05 ? 0 : c < 0.45 ? ease((c - 0.05) / 0.4) : c < 0.5 ? 1 : ease(1 - (c - 0.5) / 0.5);
  return { e, c };
}
function build(key, opts) {
  const a = ANIMS[key]; if (!a) return null;
  const C = themeColors();
  const scene = new Scene();
  scene.add(new HemisphereLight(0xffffff, C.dark ? 0x30343a : 0xb8bec8, C.dark ? 1.1 : 1.35));
  const key1 = new DirectionalLight(0xffffff, C.dark ? 1.8 : 2.0); key1.position.set(2.2, 3.5, 3); scene.add(key1);
  const rim = new DirectionalLight(0xffffff, 0.9); rim.position.set(-2.5, 2, -3); scene.add(rim);
  scene.add(floorDisc(C));
  const fig = new Figure(C, opts.muscles); scene.add(fig.g);
  const eq = opts.eq || '';
  const held = heldProps(/barbell|ez|smith/.test(eq) ? 'barbell' : /dumbbell/.test(eq) ? 'dumbbell' : /kettlebell/.test(eq) ? 'kettlebell' : '', C);
  if (!['carry'].includes(key) || /dumbbell|kettlebell/.test(eq)) scene.add(held.g);
  let props = [...(a.props || [])];
  if (/cable/.test(eq) && !props.some(p => p.startsWith('cable')) && a.anchor) props.push('cable1');
  const anchors = (/cable|band/.test(eq) || props.some(p => p.startsWith('cable')) || ['row_seated', 'pulldown'].includes(key)) ? a.anchor : null;
  const sp = sceneProps(props, anchors, C); scene.add(sp.g);
  // frame the camera on the motion
  const pts = [];
  [0, 0.25, 0.5, 0.75, 1].forEach(t => { const J = solve(a.f(t, t)); pts.push(J.head, ...J.wr, ...J.an, ...J.kn, J.pel); });
  const min = V(1e9, 1e9, 1e9), max = V(-1e9, -1e9, -1e9); pts.forEach(p => { min.min(p); max.max(p); });
  min.y = Math.min(min.y, 0); const ctr = min.clone().add(max).multiplyScalar(0.5), size = max.clone().sub(min);
  const cam = new PerspectiveCamera(30, opts.aspect || 1.5, 0.05, 50);
  const rad = Math.max(size.y * 0.62, size.z * 0.5, size.x * 0.5, 0.75);
  const dist = rad / Math.tan(deg(15)) * 1.08;
  return { a, scene, fig, held, sp, cam, ctr, dist, az: deg(a.az ?? 38), el: deg(a.el ?? 12) };
}
function frame(S, t, az) {
  const { e, c } = phase(S.a, t);
  const J = solve(S.a.f(e, c));
  S.fig.pose(J, S.a.cyc ? 0.5 : e); S.held.update(J); S.sp.update.call(S.sp, J);
  const A_ = az ?? S.az;
  S.cam.position.set(S.ctr.x + Math.sin(A_) * Math.cos(S.el) * S.dist, S.ctr.y + Math.sin(S.el) * S.dist + 0.1, S.ctr.z + Math.cos(A_) * Math.cos(S.el) * S.dist);
  S.cam.lookAt(S.ctr);
}
function renderer() {
  if (R) return R;
  try {
    R = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power', preserveDrawingBuffer: false });
    R.toneMapping = ACESFilmicToneMapping; R.toneMappingExposure = 1.0; R.outputColorSpace = SRGBColorSpace;
    R.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
  } catch (e) { R = null; }
  return R;
}
export function supported() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }
export function has(key) { return !!ANIMS[key]; }
let live = null;
export function mount(el, opts) {
  unmount();
  const r = renderer(); if (!r || !ANIMS[opts.key]) return null;
  const w = el.clientWidth || 360, h = el.clientHeight || 240;
  const S = build(opts.key, { ...opts, aspect: w / h }); if (!S) return null;
  r.setSize(w, h, false); r.domElement.style.width = '100%'; r.domElement.style.height = '100%'; r.domElement.style.display = 'block'; r.domElement.style.touchAction = 'pan-y';
  el.append(r.domElement);
  let drag = null, userAz = null, idleT = 0, t0 = performance.now(), paused = false, raf = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dn = ev => { drag = { x: ev.clientX, az: userAz ?? S.az }; }, mv = ev => { if (!drag) return; userAz = drag.az - (ev.clientX - drag.x) * 0.012; idleT = performance.now(); if (paused) draw(lastT); }, up = () => { drag = null; idleT = performance.now(); };
  r.domElement.addEventListener('pointerdown', dn); window.addEventListener('pointermove', mv); window.addEventListener('pointerup', up);
  let lastT = 0;
  const draw = t => { const sway = reduce ? 0 : Math.sin(t / 4.5) * 0.35; let az = S.az + sway; if (userAz != null) { const k = Math.min(1, Math.max(0, (performance.now() - idleT - 2500) / 2500)); az = lerp(userAz, S.az + sway, k); if (k >= 1) userAz = null; } frame(S, t, az); r.render(S.scene, S.cam); };
  const loop = now => { raf = requestAnimationFrame(loop); if (paused) return; lastT = reduce ? 0.6 * (S.a.T || 3) * 0.45 : (now - t0) / 1000 * (opts.speed || 1); draw(lastT); };
  raf = requestAnimationFrame(loop);
  const vis = () => { paused = document.hidden; };
  document.addEventListener('visibilitychange', vis);
  live = { el, stop() { cancelAnimationFrame(raf); r.domElement.removeEventListener('pointerdown', dn); window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', up); document.removeEventListener('visibilitychange', vis); r.domElement.remove(); S.scene.traverse(o => { if (o.material && !o.material._shared) o.material.dispose?.(); }); },
    pause(v) { paused = v; }, speed(s) { opts.speed = s; } };
  return live;
}
export function unmount() { if (live) { live.stop(); live = null; } }
// a still frame, for list thumbnails of exercises that have no photo
const posters = {};
export function poster(key, eq, muscles, w = 160, h = 120) {
  const id = key + '|' + eq + '|' + (muscles || []).join(',') + '|' + matchMedia('(prefers-color-scheme: dark)').matches;
  if (posters[id]) return posters[id];
  if (!ANIMS[key]) return '';
  try {
    if (!posterR) { posterR = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); posterR.toneMapping = ACESFilmicToneMapping; posterR.outputColorSpace = SRGBColorSpace; posterR.setPixelRatio(2); }
    posterR.setSize(w, h, false);
    const S = build(key, { eq, muscles, aspect: w / h });
    const T = S.a.T || 3; frame(S, S.a.cyc ? T * 0.3 : T * 0.47, S.az); posterR.render(S.scene, S.cam);
    return posters[id] = posterR.domElement.toDataURL('image/webp', 0.8);
  } catch (e) { return ''; }
}
