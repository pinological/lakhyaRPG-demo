// Jakari's run when you play him: the recorded clips shuffle under his skirt, so his legs are placed by hand instead. Each foot is put where the ground is,
// and travels back exactly as fast as the body goes forward; the knee is solved from that. A lean and a bounce on top, and a little twist of the chest.
import * as THREE from 'three/webgpu';
import { turnAbout } from './orb.js';
import { seat } from './puppet.js';
const v = () => new THREE.Vector3(), UP = v().set(0, 1, 0), q = new THREE.Quaternion(), a = v(), b = v(), c = v(), S = v(), E = v(), H = v(), T = v(), fw = v(), rt = v(), pole = v();
const cl = THREE.MathUtils.clamp, ss = (x) => x * x * (3 - 2 * x);

export function run(st, pup, m, sc, speed, back, w, dt) {
  const id = pup.id; st.all ||= [...Array(pup.nb).keys()];
  const F = 1.35 + speed * .14, d = cl(.95 * F / Math.max(speed, .1), .22, .55), D = Math.min(.9 * sc, speed * d / F); st.ph = ((st.ph || 0) + dt * F * back) % 1; const ph = (st.ph + 1) % 1, fast = cl((speed - 3) / 6, 0, 1);
  fw.set(Math.sin(st.yaw), 0, Math.cos(st.yaw)); rt.set(Math.cos(st.yaw), 0, -Math.sin(st.yaw));
  // the body: down into the step, up in the flight, leaning into it
  const bob = (-.09 + .085 * Math.abs(Math.sin(ph * Math.PI * 2 + .5))) * sc * w; for (const i of st.all) m[i * 12 + 7] += bob;
  pup.joint(m, id.Spine, S); q.setFromAxisAngle(rt, (.09 + fast * .15) * w * back); turnAbout(m, pup.upper, S, q); pup.joint(m, id.Spine, S); q.setFromAxisAngle(UP, Math.sin(ph * Math.PI * 2) * .13 * w); turnAbout(m, pup.upper, S, q);
  for (const [s, k, off] of [['Left', 1, 0], ['Right', -1, .5]]) {
    const up = id[s + 'UpLeg'], lo = id[s + 'Leg'], ft = id[s + 'Foot'], toe = id[s + 'FootEnd']; pup.joint(m, up, S); pup.joint(m, lo, E); pup.joint(m, ft, H); const l1 = S.distanceTo(E), l2 = E.distanceTo(H), u = (ph + off) % 1;
    let z, lift = 0, pitch = 0; if (u < d) z = D * (.5 - u / d); else { const t = (u - d) / (1 - d); z = D * (ss(t) - .5); lift = Math.sin(t * Math.PI) * (.15 + fast * .17) * sc; pitch = Math.sin(t * Math.PI) * .9; }
    const side = a.subVectors(S, pup.joint(m, id.Hips, b)).dot(rt); T.set(S.x, st.ground + lift, S.z).addScaledVector(fw, z + .04).addScaledVector(rt, -side * .15); T.lerpVectors(H, T, w);
    // two bones reach for the foot, knee forward
    const dir = c.subVectors(T, S); let L = dir.length(); dir.normalize(); L = cl(L, Math.abs(l1 - l2) + .02, (l1 + l2) * .997); const x = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = Math.sqrt(Math.max(0, l1 * l1 - x * x)); pole.copy(fw).addScaledVector(dir, -fw.dot(dir)).normalize();
    const K = a.copy(S).addScaledVector(dir, x).addScaledVector(pole, h), end = b.copy(S).addScaledVector(dir, L); q.setFromUnitVectors(E.sub(S).normalize(), c.subVectors(K, S).normalize()); turnAbout(m, [up, lo, ft, toe], S, q);
    pup.joint(m, ft, H); q.setFromUnitVectors(E.subVectors(H, K).normalize(), c.subVectors(end, K).normalize()); turnAbout(m, [lo, ft, toe], K, q);
    pup.joint(m, ft, H); pup.joint(m, toe, E); E.sub(H).normalize(); c.copy(fw).multiplyScalar(Math.cos(pitch)).addScaledVector(UP, -Math.sin(pitch) - .25).normalize(); q.setFromUnitVectors(E, c); const full = q.clone(); q.identity().slerp(full, w); turnAbout(m, [ft, toe], H, q);
  }
}

// One body acting out another's recorded clip. Both skeletons carry the same names, but not the same rest pose: each limb is first
// swung to where the other's rests, then turned as the other's turns. Joints are rebuilt down the chain from the borrower's own bone lengths.
const TREE = [['Hips', null, 'Spine'], ['Spine', 'Hips', 'Spine2'], ['Spine2', 'Spine', 'Neck'], ['Neck', 'Spine2', 'Head'], ['Head', 'Neck', 'HeadEnd'], ['HeadEnd', 'Head'],
  ...['Left', 'Right'].flatMap((s) => [['Shoulder', 'Spine2', 'Arm'], ['Arm', 'Shoulder', 'ForeArm'], ['ForeArm', 'Arm', 'Hand'], ['Hand', 'ForeArm', 'HandEnd'], ['HandEnd', 'Hand'], ['UpLeg', 'Hips', 'Leg'], ['Leg', 'UpLeg', 'Foot'], ['Foot', 'Leg', 'FootEnd'], ['FootEnd', 'Foot']].map(([n, p, c]) => [s + n, /^(Spine2|Hips)$/.test(p) ? p : s + p, c && s + c]))];
const LIMB = /(Shoulder|Arm|ForeArm|Hand|UpLeg|Leg|Foot)$/, m4 = new THREE.Matrix4(), col = [v(), v(), v()], P = {}, Rq = {}, d0 = v(), d1 = v(), qc = new THREE.Quaternion(), hp = v(), off = v();
export function borrow(from, to, clip, t, out) {
  const src = from.scratch; from.sample(src, clip, t, 1, false); const at = (pup, n) => pup.rest[pup.id[n]];
  for (const [n, parent, child] of TREE) {
    if (to.id[n] === undefined) continue; const q = (Rq[n] ||= new THREE.Quaternion()), p = (P[n] ||= v()), i = from.id[n];
    if (i !== undefined && !/End$/.test(n)) { const o = i * 12; for (let c = 0; c < 3; c++) col[c].set(src[o + c], src[o + 4 + c], src[o + 8 + c]).normalize(); q.setFromRotationMatrix(m4.makeBasis(col[0], col[1], col[2]));
      if (child && LIMB.test(n) && from.id[child] !== undefined) { d0.fromArray(at(to, child)).sub(d1.fromArray(at(to, n))).normalize(); d1.fromArray(at(from, child)).sub(off.fromArray(at(from, n))).normalize(); q.multiply(qc.setFromUnitVectors(d0, d1)); } } else q.copy(Rq[parent]);
    if (!parent) { from.joint(src, i, hp).sub(off.fromArray(at(from, n))).multiplyScalar(at(to, n)[1] / at(from, n)[1]); p.fromArray(at(to, n)).add(hp); }
    else p.fromArray(at(to, n)).sub(off.fromArray(at(to, parent))).applyQuaternion(Rq[parent]).add(P[parent]);
    seat(out, to.id[n] * 12, q, p.x, p.y, p.z, 1, at(to, n));
  }
  for (const i of to.core) if (!to.treed?.has(i)) { to.treed ||= new Set(TREE.map(([n]) => to.id[n])); if (!to.treed.has(i)) out.copyWithin(i * 12, to.id.Hips * 12, to.id.Hips * 12 + 12); }
}
