// The open town: streets, places to visit, the riverside and the people in it.
// Scenery is merged into a few big meshes so phones stay smooth.
import * as T from './lib/three.module.min.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { canvasTex, glowTex, faceTex, rnd, pick } from './paint.js';
import { COMPLIMENTS } from './config.js';

export const MEET = { x: 0, z: 1.2, r: 4.2 };           // the heart by the river, under the skyscrapers
export const START = { a: { x: 54, z: 9 }, b: { x: 0, z: 58 } }; // the two ends of the L-shaped road
export const EDGE = { x0: -49, x1: 61, z0: -1.7, z1: 68 };
export const PLACES = [
  { n: 'Fun fair', x: -26, z: 25, r: 13 }, { n: 'Picnic garden', x: -25, z: 48, r: 11 },
  { n: 'Duck pond', x: 28, z: 32, r: 14 }, { n: 'Riverside', x: 0, z: 1, r: 0 }, { n: 'Ice cream corner', x: 26, z: 11, r: 8 },
];
export const solids = []; // [x0, z0, x1, z1] boxes nobody can walk through
const block = (x, z, w, d) => solids.push([x - w / 2, z - d / 2, x + w / 2, z + d / 2]);

/* ---------- merging ---------- */
const cube = new T.BoxGeometry(1, 1, 1).toNonIndexed(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), C = new T.Color();
export const lit = new T.MeshLambertMaterial({ vertexColors: true }), glow = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
const SIZE = new T.Vector3();
export class Bag {
  constructor() { this.m = new Map(); }
  geo(g, c, x, y, z, { s = [1, 1, 1], ry = 0, rz = 0, mat = lit } = {}) {
    if (g.index) g = g.toNonIndexed();
    const k = g.clone().applyMatrix4(M.compose(new T.Vector3(x, y, z), Q.setFromEuler(E.set(0, ry, rz)), new T.Vector3(...s)));
    let b = this.m.get(mat); if (!b) this.m.set(mat, b = { p: [], n: [], u: [], c: [] });
    C.set(c); const n = k.attributes.position.count;
    for (const v of k.attributes.position.array) b.p.push(v); for (const v of k.attributes.normal.array) b.n.push(v); for (const v of k.attributes.uv.array) b.u.push(v);
    for (let i = 0; i < n; i++) b.c.push(C.r, C.g, C.b);
    return this;
  }
  box(w, h, d, c, x, y, z, o = {}) { return this.geo(cube, c, x, y, z, { ...o, s: [w, h, d] }); }
  round(w, h, d, r, c, x, y, z, o) { return this.geo(new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z, o); }
  build(shadow = true) {
    const g = new T.Group();
    for (const [mat, b] of this.m) {
      const e = new T.BufferGeometry();
      for (const [k, a, n] of [['position', b.p, 3], ['normal', b.n, 3], ['uv', b.u, 2], ['color', b.c, 3]]) e.setAttribute(k, new T.Float32BufferAttribute(a, n));
      const m = new T.Mesh(e, mat); m.castShadow = shadow && mat === lit; m.receiveShadow = mat === lit; g.add(m);
    }
    return g;
  }
}

/* ---------- townspeople ---------- */
const FACE = new T.MeshBasicMaterial({ map: faceTex('happy', false), transparent: true });
const facePlane = new T.PlaneGeometry(.8, .8);
export class Neighbour {
  constructor(x, z, path) {
    const skin = pick([0xe8b48c, 0xd89c70, 0xb97a50, 0x8f5a3a, 0xf3c9a5]), top = pick([0x3fa7d6, 0xf2b632, 0x7ac74f, 0xb074d6, 0xff8552, 0xffffff, 0x2bb5a0]), legs = pick([0x34507a, 0x4a3b58, 0x6b4a3a, 0xe9d3bd]), hair = pick([0x221a1e, 0x3a2020, 0x6b3f22, 0x15151d]);
    const b = new Bag();
    b.round(.4, .8, .44, .06, legs, -.23, .4, 0).round(.4, .8, .44, .06, legs, .23, .4, 0).round(.92, .85, .5, .08, top, 0, 1.2, 0).round(.92, .86, .82, .18, skin, 0, 2.11, 0).round(1, .34, .92, .12, hair, 0, 2.5, -.02);
    if (rnd() > .5) b.round(1.02, 1, .3, .1, hair, 0, 2.05, -.38); else b.round(.98, .5, .3, .1, hair, 0, 2.28, -.34);
    if (rnd() > .6) b.geo(new T.ConeGeometry(.38, .8, 12), pick([0xff5272, 0xffd76e, 0x7fe3ff]), 0, 3.02, 0); // party hat
    const g = this.g = b.build(), face = new T.Mesh(facePlane, FACE); face.position.set(0, 2.08, .418); g.add(face);
    const arm = s => { const a = new Bag().round(.31, .82, .33, .07, skin, 0, -.41, 0).round(.37, .4, .41, .07, top, 0, -.18, 0).build(); a.position.set(s * .64, 1.58, 0); g.add(a); return a; };
    this.l = arm(-1); this.r = arm(1); this.x = x; this.z = z; this.path = path; this.o = rnd() * 6; this.clap = 0; g.position.set(x, .05, z);
  }
  // near: distance to the player; cheer: 0 quiet, 1 clapping, 2 clapping and jumping
  update(t, near, cheer, look, dt = 0) {
    const g = this.g, q = t + this.o; let y = .05;
    if (cheer) {
      const c = Math.abs(Math.sin(q * 11)); for (const [a, s] of [[this.l, 1], [this.r, -1]]) a.rotation.set(-1.45, 0, s * (.12 + c * .42));
      if (cheer > 1) y += Math.abs(Math.sin(q * 6)) * .3; g.rotation.y = Math.atan2(look.x - g.position.x, look.z - g.position.z);
    } else if (this.path && near > 2.4) {
      const [ax, len] = this.path, a = ((this.clock = (this.clock ?? this.o * 3) + dt) * 2) / len, u = Math.sin(a), v = Math.cos(a); g.position[ax] = this[ax] + u * len; g.rotation.y = ax === 'x' ? Math.sign(v) * Math.PI / 2 : v > 0 ? 0 : Math.PI;
      this.l.rotation.set(Math.sin(q * 7) * .6, 0, 0); this.r.rotation.set(-Math.sin(q * 7) * .6, 0, 0); y += Math.abs(Math.sin(q * 7)) * .05;
    } else {
      this.l.rotation.set(0, 0, -.06); near < 5 ? this.r.rotation.set(0, 0, 2.6 + Math.sin(q * 9) * .3) : this.r.rotation.set(0, 0, .06); // waves when you come close
      if (near < 5) g.rotation.y = Math.atan2(look.x - g.position.x, look.z - g.position.z);
    }
    g.position.y = y;
  }
}

/* ---------- the town ---------- */
export function buildTown() {
  const g = new T.Group(), b = new Bag(), halos = [], bulbs = [], cols = [], houses = [];
  const stud = canvasTex(64, 64, c => { c.fillStyle = '#5fa04e'; c.fillRect(0, 0, 64, 64); c.fillStyle = '#4d8a40'; c.beginPath(); c.arc(33, 35, 18, 0, 7); c.fill(); c.fillStyle = '#6fb35b'; c.beginPath(); c.arc(32, 32, 17, 0, 7); c.fill(); });
  stud.wrapS = stud.wrapT = T.RepeatWrapping; stud.repeat.set(190, 100); stud.anisotropy = 4;
  const ground = new T.Mesh(new T.PlaneGeometry(190, 100), new T.MeshLambertMaterial({ map: stud })); ground.rotation.x = -Math.PI / 2; ground.position.set(6, -.02, 47); ground.receiveShadow = true; g.add(ground);

  // streets
  const RX = [-52, 64], H = [9, 60], V = [-44, 0, 56];
  for (const z of H) b.box(RX[1] - RX[0], .06, 7.6, 0xe9d3bd, 6, 0, z); for (const x of V) b.box(7.6, .06, 58, 0xe9d3bd, x, 0, 34.5);
  for (const z of H) b.box(RX[1] - RX[0], .1, 5.2, 0x6d6078, 6, 0, z); for (const x of V) b.box(5.2, .1, 51, 0x6d6078, x, 0, 34.5);
  for (const z of H) for (let x = -50; x < 63; x += 2.8) if (V.every(v => Math.abs(v - x) > 3.4)) b.box(1.2, .02, .16, 0xfff1d0, x, .06, z);
  for (const x of V) for (let z = 13; z < 57; z += 2.8) b.box(.16, .02, 1.2, 0xfff1d0, x, .06, z);
  for (const x of V) for (const s of [-3.9, 3.9]) for (let i = -2; i <= 2; i++) if (s > 0 || x === 0) b.box(.5, .02, 1.1, 0xffffff, x + i * .95, .062, 9 + s);

  // houses: solid, and they duck when they would hide you from view
  const house = (x, z, turn = 0) => {
    const h = new Bag(), w = 5, d = 4.4, ht = pick([3.6, 5.6, 7.4]), c = pick([0xf08a78, 0xf4c766, 0x7fb8c9, 0xf3a9b5, 0xf6ead9, 0x9d8bc4]), awn = pick([0xd93654, 0xffffff, 0xf2b632]);
    h.box(w, ht, d, c, 0, ht / 2, 0).box(w + .5, .4, d + .5, pick([0x8c3b4a, 0x4a3b58, 0xffffff]), 0, ht + .2, 0).box(w - 1.4, .9, d - 1.4, c, 0, ht + .8, 0);
    for (const s of [1, -1]) {
      h.box(1.1, 1.9, .12, 0x7a3f35, -1.3 * s, .95, s * (d / 2 + .04)).box(1.7, .22, .9, awn, -1.3 * s, 2.15, s * (d / 2 + .4));
      for (let y = 1.4; y < ht - .6; y += 1.9) for (const wx of [-1.3, .4, 1.6]) { if (y < 2 && wx < 0) continue; h.box(1, 1.1, .1, 0xffffff, wx * s, y + .1, s * (d / 2 + .03)); const on = rnd() > .25; h.box(.8, .9, .1, on ? 0xffdf8e : 0x4a3b58, wx * s, y + .1, s * (d / 2 + .06), { mat: on ? glow : lit }); }
    }
    for (const s of [1, -1]) for (let y = 1.4; y < ht - .6; y += 1.9) for (const wz of [-1, 1]) { const on = rnd() > .4; h.box(.1, 1.1, 1, 0xffffff, s * (w / 2 + .03), y + .1, wz).box(.1, .9, .8, on ? 0xffdf8e : 0x4a3b58, s * (w / 2 + .06), y + .1, wz, { mat: on ? glow : lit }); }
    const o = h.build(); o.position.set(x, 0, z); o.rotation.y = turn; g.add(o); const side = Math.abs(Math.sin(turn)) > .5, W = side ? d : w, D = side ? w : d;
    block(x, z, W + .9, D + .9); houses.push({ o, x, z, w: W / 2, s: 1 });
  };
  for (let x = 8; x < 52; x += 6.6) house(x, 53.6); for (let x = -38; x < -6; x += 6.6) house(x, 53.9 + 0);
  for (const z of [20, 27, 34, 41]) { house(6.6, z, Math.PI / 2); house(-6.6, z, -Math.PI / 2); house(49.4, z, -Math.PI / 2); }
  for (let z = 18; z < 56; z += 7) house(64.5, z, -Math.PI / 2);
  for (let x = -46; x < 62; x += 7.5) house(x, 72.5, Math.PI);

  const duck = (bag, x, z, w) => { const o = bag.build(); o.position.set(x, 0, z); g.add(o); houses.push({ o, x, z, w, s: 1 }); };
  const tree = (x, z, c = pick([0x3f8a4a, 0x57a052, 0xf28fb0]), k = .9 + rnd() * .5) => {
    const h = 1.3 + rnd() * .5; duck(new Bag().box(.4, h, .4, 0x85543c, 0, h / 2, 0).round(2 * k, 1.4 * k, 2 * k, .3, c, 0, h + .6 * k, 0).round(1.3 * k, .9 * k, 1.3 * k, .24, c, .1, h + 1.7 * k, 0), x, z, .4); block(x, z, .9, .9);
  };
  const lamp = (x, z) => { b.box(.16, 3.4, .16, 0x3b3146, x, 1.7, z).box(.5, .5, .5, 0xffe3a0, x, 3.5, z, { mat: glow }).box(.62, .12, .62, 0x3b3146, x, 3.82, z); halos.push(x, 3.5, z); block(x, z, .4, .4); };
  for (const z of [13.1, 56]) for (let x = -40; x < 60; x += 12) if (V.every(v => Math.abs(v - x) > 5)) lamp(x, z);
  for (const x of V) for (let z = 17; z < 55; z += 9) lamp(x + (z % 2 ? 3.6 : -3.6), z);
  const string = (x0, z0, x1, z1, y = 4.8) => { for (let k = 0; k <= 12; k++) { const u = k / 12; bulbs.push(x0 + (x1 - x0) * u, y - Math.sin(u * Math.PI) * .9, z0 + (z1 - z0) * u); C.setHex([0xffd76e, 0xff7d93, 0x8fe0ff, 0xffffff][k % 4]); cols.push(C.r, C.g, C.b); } };
  for (let z = 14; z < 58; z += 5) string(-3.6, z, 3.6, z); for (let x = 5; x < 54; x += 5) string(x, 5.6, x, 12.6); // the L-shaped road is the lit one

  // duck pond
  const disc = (x, z, r, c, y, n = 28) => b.geo(new T.CylinderGeometry(r, r, .1, n), c, x, y, z);
  disc(28, 32, 7.6, 0xf0dcc0, 0); disc(28, 32, 6.6, 0x57b8dc, .03); disc(28, 32, 5, 0x6fc9e8, .045); for (let i = -5; i <= 5; i++) { const w = Math.sqrt(49 - i * i) * 2 - .4; block(28, 32 + i * 1.1, w, 1.2); }
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283 + .2; tree(28 + Math.cos(a) * 12, 32 + Math.sin(a) * 10.5, 0xf28fb0, 1.2); }
  const bench = (x, z, back = -1) => { b.box(2, .14, .6, 0xa86a55, x, .55, z).box(2, .5, .12, 0xa86a55, x, .95, z + back * .28).box(.12, .55, .5, 0x3b3146, x - .8, .27, z).box(.12, .55, .5, 0x3b3146, x + .8, .27, z); block(x, z, 2.2, .8); };
  bench(24, 22.6); bench(32, 22.6); bench(28, 41.4); bench(-20, 44); bench(12, -1.6 + .2);
  const ducks = [0, 1, 2, 3].map(i => { const s = i ? .55 : 1, d = new Bag().round(.7 * s, .45 * s, 1 * s, .12 * s, i ? 0xffd95a : 0xffffff, 0, .2 * s, 0).round(.42 * s, .42 * s, .42 * s, .1 * s, i ? 0xffd95a : 0xffffff, 0, .62 * s, .38 * s).box(.2 * s, .1 * s, .22 * s, 0xff9b3d, 0, .58 * s, .66 * s).build(); g.add(d); return d; });

  // fun fair
  disc(-26, 25, 12, 0xf3d9bd, -.01, 36);
  const wheel = new T.Group(), rim = new Bag(), cabs = []; wheel.position.set(-26, 9.4, 19); g.add(wheel);
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; for (const z of [-.7, .7]) { rim.box(.2, 3.1, .2, 0xff6f8b, Math.cos(a) * 7.6, Math.sin(a) * 7.6, z, { rz: a }); if (i % 2) rim.box(7.6, .12, .12, 0xffffff, Math.cos(a) * 3.8, Math.sin(a) * 3.8, z, { rz: a }); } rim.box(.34, .34, .34, i % 2 ? 0xffe08a : 0x9fe3ff, Math.cos(a) * 7.9, Math.sin(a) * 7.9, .85, { mat: glow }); }
  wheel.add(rim.build());
  for (let i = 0; i < 8; i++) { const c = new Bag().round(1.6, 1.1, 1.3, .15, [0xf2b632, 0x3fa7d6, 0xd93654, 0x7ac74f][i % 4], 0, -1, 0).box(1.7, .14, 1.4, 0xffffff, 0, .25, 0).box(.1, 1, .1, 0xffffff, -.7, -.2, .5).box(.1, 1, .1, 0xffffff, .7, -.2, .5).build(); wheel.add(c); cabs.push(c); }
  for (const s of [-1, 1]) for (const z of [-1.1, 1.1]) b.box(.35, 10.4, .35, 0x7a5fb0, -26 + s * 2.2, 4.8, 19 + z, { rz: s * .42 }); block(-26, 19, 9.6, 3);
  const stall = (x, z, c, sign) => { const b = new Bag(); b.box(3, 1.1, 1.6, c, 0, .55, 0).box(.12, 2.6, .12, 0xffffff, -1.4, 1.3, .7).box(.12, 2.6, .12, 0xffffff, 1.4, 1.3, .7); for (let i = -3; i <= 3; i++) b.box(.5, .16, 2.2, i % 2 ? 0xffffff : c, i * .5, 2.65, 0); b.box(1.2, .8, .1, 0xffdf8e, 0, 3.2, .9, { mat: glow }).geo(new T.SphereGeometry(.3, 10, 8), sign, 0, 3.25, 1); duck(b, x, z, 1.6); halos.push(x, 2.9, z + 1.2); block(x, z, 3.4, 2); };
  stall(-34.5, 25, 0xd93654, 0xff5272); stall(-17.5, 25, 0x3fa7d6, 0x7a5fb0); stall(26, 14.6, 0xff86b0, 0xfff3e0); stall(-12, 14.6, 0xf2b632, 0xc76a2b);
  for (const [x, z] of [[-31, 30], [-21, 30], [-37, 18], [-15, 18]]) { b.box(.05, 2.4, .05, 0xffffff, x, 1.2, z); for (let i = 0; i < 4; i++) b.geo(new T.SphereGeometry(.42, 12, 9), [0xff5272, 0xffd76e, 0x7fe3ff, 0xc99bff][i], x + Math.cos(i * 1.6) * .4, 2.6 + i * .32, z + Math.sin(i * 1.6) * .4); }

  // picnic garden with a heart of flowers
  for (let i = 0; i < 46; i++) { const a = i / 46 * 6.283, x = -25 + 16 * Math.sin(a) ** 3 * .3, z = 46.5 - (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * .3; b.box(.08, .4, .08, 0x3f8a4a, x, .2, z).box(.4, .22, .4, i % 2 ? 0xff5272 : 0xffa6c1, x, .5, z); }
  for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) b.box(.5, .04, .5, (i + j) % 2 ? 0xffffff : 0xd93654, -34.5 + i * .5, .03, 45 + j * .5); b.round(.8, .5, .5, .1, 0xb97a50, -33.4, .3, 45.4).geo(new T.SphereGeometry(.16, 8, 6), 0xd93654, -32.7, .2, 46.2).geo(new T.SphereGeometry(.16, 8, 6), 0xf2b632, -34, .2, 46.3);
  for (const [x, z] of [[-39, 41], [-34, 39], [-17, 40], [-12, 47], [-39, 49], [-15, 36], [-38, 34], [-11, 31], [14, 46], [42, 46], [43, 19], [14, 17.5], [21, 47], [35, 47]]) tree(x, z);
  const balloon = new Bag(); balloon.geo(new T.SphereGeometry(2.4, 16, 12), 0xff6f8b, 0, 4.6, 0, { s: [1, 1.12, 1] }).geo(new T.SphereGeometry(2.43, 16, 12), 0xffd76e, 0, 4.6, 0, { s: [.5, 1.12, 1] }).round(1.2, .9, 1.2, .1, 0xb97a50, 0, .5, 0); for (const [x, z] of [[-.5, -.5], [.5, -.5], [-.5, .5], [.5, .5]]) balloon.box(.05, 2, .05, 0xffffff, x, 1.7, z);
  const air = balloon.build(); g.add(air);

  // riverside promenade
  b.box(118, .2, 8, 0x5b3a42, 6, -.08, 1.4); for (let x = -52; x < 64; x++) b.box(.985, .3, 8, x % 2 ? 0xa86a55 : 0x9a5e4c, x, -.09, 1.4);
  b.box(118, .5, .5, 0x5b3a55, 6, -.2, -2.8); for (let x = -52; x < 64; x += 2) b.box(.16, 1.1, .16, 0xf6ead9, x, .55, -2.6); b.box(118, .14, .22, 0xf6ead9, 6, 1.12, -2.6).box(118, .08, .1, 0xf6ead9, 6, .6, -2.6);
  for (let x = -48; x < 62; x += 7.2) if (Math.abs(x) > 1) lamp(x + (x < 0 ? .8 : -.8), -2.2);
  g.add(b.build());

  // the meeting heart
  const s = new T.Shape(); s.moveTo(0, -.9); s.bezierCurveTo(-1.8, .3, -1.1, 1.5, 0, .7); s.bezierCurveTo(1.1, 1.5, 1.8, .3, 0, -.9);
  const heart = new T.Mesh(new T.ShapeGeometry(s, 16), new T.MeshBasicMaterial({ color: 0xff6f8b })); heart.rotation.x = -Math.PI / 2; heart.position.set(MEET.x, .08, MEET.z); g.add(heart);
  const beam = new T.Sprite(new T.SpriteMaterial({ map: canvasTex(64, 128, (c, w, h) => { const d = c.createImageData(w, h); for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const f = Math.exp(-(((x - 31.5) / 11) ** 2)) * (y / h) ** 1.3, i = (y * w + x) * 4; d.data[i] = 255; d.data[i + 1] = 130; d.data[i + 2] = 165; d.data[i + 3] = f * 255; } c.putImageData(d, 0, 0); }), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })); beam.center.set(.5, 0); beam.scale.set(7, 40, 1); beam.position.set(MEET.x, 0, MEET.z); g.add(beam);

  const pts = (p, size, o) => { const e = new T.BufferGeometry(); e.setAttribute('position', new T.Float32BufferAttribute(p, 3)); if (o.vertexColors) e.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); const m = new T.Points(e, new T.PointsMaterial({ size, map: glowTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, ...o })); g.add(m); return m; };
  pts(halos, 3, { color: 0xffc56b, opacity: .6 }); pts(bulbs, .42, { vertexColors: true });

  /* across the water */
  const city = new Bag(), facade = (base, w1) => new T.MeshBasicMaterial({ fog: false, map: canvasTex(64, 128, (c, w, h) => { c.fillStyle = base; c.fillRect(0, 0, w, h); for (let y = 4; y < h - 4; y += 8) for (let x = 4; x < w - 4; x += 8) { const r = rnd(); if (r < .52) { c.fillStyle = r < .08 ? '#9fe3ff' : w1; c.globalAlpha = .45 + rnd() * .55; c.fillRect(x, y, 5, 4); c.globalAlpha = 1; } } }) });
  const skins = [['#2b2150', '#ffd98a'], ['#3a2457', '#ffc27a'], ['#1f2a58', '#fff0c4'], ['#46244f', '#ffb3a0']].map(a => facade(...a)), sk = () => ({ mat: skins[Math.floor(rnd() * 4)] });
  for (let row = 0; row < 2; row++) for (let x = -92; x <= 104; x += 4.2) {
    const near = 1 - Math.min(1, Math.abs(x) / 44), h = (row ? 10 : 5) + rnd() * 9 + near * (row ? 9 : 2), w = 2.8 + rnd() * 1.6, z = -46 - row * 6; city.box(w, h, 3, 0xffffff, x + rnd(), h / 2, z, sk());
    const cap = rnd() > .5; if (cap) city.box(w * .6, h * .16, 2, 0xffffff, x + .4, h * 1.08, z, sk()); if (rnd() > .6) city.box(.14, 3, .14, 0xff8fa3, x + .4, h * (cap ? 1.16 : 1) + 1.5, z, { mat: glow });
  }
  [[3, 14], [2.2, 9], [1.3, 6], [.4, 5]].reduce((y, [w, h], i) => { city.box(w, h, w, i === 3 ? 0xffa6b8 : 0xffffff, 5.5, y + h / 2, -44, { mat: i === 3 ? glow : skins[i % 2 ? 1 : 2] }); return y + h; }, 0);
  const sky0 = new Bag(); const far = (x, z, a) => sky0.box(4 + rnd() * 3, 7 + rnd() * 13, 4, 0xffffff, x, 5, z, { ...sk(), ry: a });
  for (let x = -86; x < 100; x += 6) far(x, 95 + rnd() * 3, 0); for (let z = 6; z < 96; z += 6) { far(-87 + rnd() * 2, z, Math.PI / 2); far(99 - rnd() * 2, z, Math.PI / 2); } g.add(sky0.build(false));
  const sky = city.build(false); g.add(sky); const mirror = sky.clone(); mirror.scale.y = -1; mirror.position.y = -1.6; g.add(mirror);
  const water = new T.Mesh(new T.PlaneGeometry(260, 60), new T.MeshBasicMaterial({ color: 0x251f5c, transparent: true, opacity: .62, fog: false })); water.rotation.x = -Math.PI / 2; water.position.set(0, -.8, -33); g.add(water);
  const gl = []; for (let i = 0; i < 420; i++) gl.push((rnd() - .5) * 150, -.7, -6 - rnd() * 36); const shimmer = pts(gl, .5, { color: 0xffc9a0, opacity: .5 });
  const boats = [0, 1].map(i => { const o = new Bag().round(4.6, .8, 1.6, .2, 0xffffff, 0, 0, 0).round(2.4, .8, 1.2, .1, 0x9d3a5c, 0, .7, 0); for (let k = -1; k <= 1; k++) o.box(.4, .36, 1.24, 0xffdf8e, k * .7, .75, 0, { mat: glow }); const m = o.build(false); g.add(m); return m; });

  // the sky: stars, a big moon, paper lanterns rising over the river; petals in the air around you
  const st = []; for (let i = 0; i < 420; i++) st.push((rnd() - .5) * 300, 28 + rnd() * 90, -100 - rnd() * 10); pts(st, .9, { color: 0xfff2dd, opacity: .85, fog: false });
  const moon = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: 0xffd9b8, transparent: true, opacity: .4, depthWrite: false, fog: false, blending: T.AdditiveBlending })); moon.position.set(-17, 46, -90); moon.scale.setScalar(34); g.add(moon);
  const disk = new T.Mesh(new T.CircleGeometry(5, 32), new T.MeshBasicMaterial({ color: 0xfff0d6, fog: false })); disk.position.set(-17, 46, -89); g.add(disk);
  const N = 70, lan = Array.from({ length: N }, () => [(rnd() - .5) * 110, rnd() * 46, -8 - rnd() * 30, .5 + rnd() * .7, rnd() * 6]);
  const lanterns = new T.InstancedMesh(new RoundedBoxGeometry(.8, 1.1, .8, 1, .2), new T.MeshBasicMaterial({ color: 0xffb35c, fog: false }), N); lanterns.frustumCulled = false; g.add(lanterns);
  const lanGlow = pts(new Array(N * 3).fill(0), 4, { color: 0xff9a4a, opacity: .4, fog: false }); lanGlow.frustumCulled = false;
  const P = 60, pet = Array.from({ length: P }, () => [rnd() * 24, rnd() * 9, rnd() * 24, rnd() * 6]);
  const petals = new T.InstancedMesh(new T.PlaneGeometry(.17, .13), new T.MeshBasicMaterial({ color: 0xffb3cb, side: T.DoubleSide }), P); petals.frustumCulled = false; g.add(petals);
  const wrap = (v, m) => ((v % m) + m) % m, I = new T.Matrix4(), V3 = new T.Vector3(), ONE = new T.Vector3(1, 1, 1);

  // people
  const people = [], crowd = [], put = (n, list) => { list.push(n); g.add(n.g); };
  for (const s of [-1, 1]) for (const [x, z] of [[2.2, -1.7], [3.2, -1.2], [4.1, -.4], [3.1, .7], [5, .5], [4.4, 1.9], [5.9, 1.6], [5.3, -1.5]]) put(new Neighbour(s * x, z), crowd);
  for (const [x, z, p] of [[-29, 29], [-22.5, 28], [-33, 28.4], [-17, 28], [25, 17], [28, 17.2], [21, 24], [35, 40.5], [-32, 47.5], [-19, 46.8], [20, 4, ['x', 12]], [-24, 3.4, ['x', 14]], [40, 60.8, ['x', 11]], [-1.4, 36, ['z', 14]], [55, 34, ['z', 16]], [-44.8, 34, ['z', 15]], [-20, 8, ['x', 13]], [3.1, 50.5], [-3.2, 43], [3.2, 34.5], [-3.2, 25.5], [3.2, 17.5]]) put(new Neighbour(x, z, p), people);

  const at = new T.Vector3();
  return {
    g, crowd,
    // someone near her pays her a compliment, one person at a time
    talk(dt, t, her) {
      if (!her) return this.now = null;
      const far = n => Math.hypot(n.g.position.x - her.x, n.g.position.z - her.z);
      if (this.now) { if (t < this.now.until && far(this.now.n) < 9) return this.now; this.now = null; this.rest = t + .7; }
      if (t < (this.rest || 0)) return null;
      let best = null, bd = 5.2; for (const n of [...people, ...crowd]) { const d = far(n); if (d < bd && t > (n.quiet || 0)) { best = n; bd = d; } }
      if (best) { best.quiet = t + 16; this.now = { n: best, until: t + 3.8, line: COMPLIMENTS[this.count = ((this.count ?? -1) + 1) % COMPLIMENTS.length], her }; }
      return this.now;
    },
    update(dt, t, me, cam, cheer, meeting, speaker) {
      wheel.rotation.z = t * .16; cabs.forEach((c, i) => { const a = i / 8 * 6.283; c.position.set(Math.cos(a) * 7.6, Math.sin(a) * 7.6, 0); c.rotation.z = -wheel.rotation.z; });
      ducks.forEach((d, i) => { const a = t * .25 - i * .26; d.position.set(28 + Math.cos(a) * 3.6, .08 + Math.sin(t * 3 + i) * .03, 32 + Math.sin(a) * 3.4); d.rotation.y = -a; });
      air.position.set(-12.5 + Math.sin(t * .2) * 1.5, 7 + Math.sin(t * .5) * .8, 39); boats.forEach((o, i) => { o.position.set(((t * (i ? -1.5 : 1.1) + 500 + i * 60) % 150 + 150) % 150 - 75, -.45 + Math.sin(t * 1.4 + i) * .06, i ? -26 : -17); });
      heart.scale.setScalar(1.7 + Math.sin(t * 4) * .1); beam.visible = !meeting; beam.material.opacity = .5 + Math.sin(t * 2.5) * .12; shimmer.material.opacity = .4 + Math.sin(t * 2) * .15;
      at.set(MEET.x, 0, MEET.z); crowd.forEach(n => n.update(t, 9, cheer, at));
      lan.forEach(([x, y, z, v, o], i) => { V3.set(x + Math.sin(t * .3 + o) * 1.5, wrap(y + t * v, 46) - 1, z); lanterns.setMatrixAt(i, I.compose(V3, Q.setFromEuler(E.set(0, o, Math.sin(t + o) * .1)), ONE)); lanGlow.geometry.attributes.position.setXYZ(i, V3.x, V3.y, V3.z); }); lanterns.instanceMatrix.needsUpdate = lanGlow.geometry.attributes.position.needsUpdate = true;
      pet.forEach(([x, y, z, o], i) => { V3.set(me.x - 12 + wrap(x + t * .7 - me.x, 24), wrap(y - t * .8, 9), me.z - 13 + wrap(z + Math.sin(t + o) * .8 - me.z, 24)); petals.setMatrixAt(i, I.compose(V3, Q.setFromEuler(E.set(t * 1.6 + o, t + o, o)), SIZE.setScalar(Math.min(1, Math.max(0, V3.distanceTo(cam) / 3 - .8))))); }); petals.instanceMatrix.needsUpdate = true;
      for (const n of people) { const d = Math.hypot(n.g.position.x - me.x, n.g.position.z - me.z); n.g.visible = d < 45 && !meeting; if (n.g.visible) n === speaker ? n.update(t, 1, 0, this.now.her, dt) : n.update(t, d, 0, me, dt); }
      const vx = cam.x - me.x, vz = cam.z - me.z, vv = vx * vx + vz * vz + .01; // whatever stands between you and the camera ducks
      for (const h of houses) { const u = ((h.x - me.x) * vx + (h.z - me.z) * vz) / vv, k = Math.max(0, Math.min(1, u)), d = Math.hypot(h.x - me.x - vx * k, h.z - me.z - vz * k), hide = !meeting && u > .08 && u < 1.35 && d < h.w + 1.1; h.s += ((hide ? .06 : 1) - h.s) * Math.min(1, dt * 9); h.o.scale.y = h.s; }
    },
  };
}
