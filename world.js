// Everything you see: the blocky characters, the fireworks and the camera. The town is in town.js.
import * as T from './lib/three.module.min.js';
import { RoundedBoxGeometry } from './lib/RoundedBoxGeometry.js';
import { canvasTex, glowTex, faceTex } from './paint.js';
import { buildTown, MEET } from './town.js';
import { bouquet, Blimp } from './props.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const mats = {};
const mat = (c, o) => o ? new T.MeshLambertMaterial({ color: c, ...o }) : (mats[c] ??= new T.MeshLambertMaterial({ color: c }));
function soft(parent, w, h, d, r, c, x = 0, y = 0, z = 0) {
  const m = new T.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), mat(c));
  m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m;
}
/* ---------- characters ---------- */
// lipstick prints for the middle of his T-shirt
function kissTex() {
  return canvasTex(256, 256, g => {
    for (const [x, y, s, a, c] of [[128, 118, 1.25, -.2, '#e0244f'], [58, 62, .8, .35, '#f0507a'], [200, 60, .75, -.5, '#c81e46'], [66, 196, .75, -.35, '#d92e58'], [196, 192, .85, .4, '#f0507a']]) {
      g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = c;
      g.beginPath(); g.moveTo(-44, 0); g.bezierCurveTo(-28, -14, -20, -28, -10, -27); g.quadraticCurveTo(-3, -26, 0, -19); g.quadraticCurveTo(3, -26, 10, -27); g.bezierCurveTo(20, -28, 28, -14, 44, 0); g.quadraticCurveTo(20, -7, 0, -4); g.quadraticCurveTo(-20, -7, -44, 0); g.fill();
      g.beginPath(); g.moveTo(-38, 5); g.quadraticCurveTo(0, 2, 38, 5); g.bezierCurveTo(22, 32, -22, 32, -38, 5); g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.globalAlpha = .75; for (const i of [-22, -11, 0, 11, 22]) { g.beginPath(); g.moveTo(i, -20 + Math.abs(i) * .3); g.lineTo(i * .9, -9); g.moveTo(i, 10); g.lineTo(i * .8, 21 - Math.abs(i) * .2); g.stroke(); }
      g.restore();
    }
  });
}
const reachTo = (x, y, z) => new T.Quaternion().setFromUnitVectors(new T.Vector3(0, -1, 0), new T.Vector3(x, y, z).normalize());
const HIDE_L = reachTo(.4, .5, .62), HIDE_R = reachTo(-.4, .5, .62);
export class Person {
  constructor(girl) {
    this.girl = girl; this.g = new T.Group(); this.body = new T.Group(); this.g.add(this.body);
    const skin = girl ? 0xe8b48c : 0xd89c70, top = girl ? 0xff86b0 : 0xffffff, legs = girl ? skin : 0x34507a, shoe = girl ? 0xffffff : 0xd93654, hair = girl ? 0x3a2020 : 0x221a1e;
    const b = this.body;
    const limb = (x, y, w, h, c, end, ec) => {
      const p = new T.Group(); p.position.set(x, y, 0); b.add(p);
      soft(p, w, h, w + .04, .06, c, 0, -h / 2, 0); soft(p, w + .03, end, w + .1, .05, ec, 0, -h + end / 2 - .02, .02); return p;
    };
    this.legL = limb(-.23, .8, .4, .8, legs, .2, shoe); this.legR = limb(.23, .8, .4, .8, legs, .2, shoe);
    soft(b, .92, .85, .5, .08, top, 0, 1.2, 0);
    if (girl) { soft(b, 1.02, .2, .62, .07, 0xff86b0, 0, .92, 0); soft(b, 1.2, .2, .8, .07, 0xff9cc0, 0, .76, 0); soft(b, 1.38, .16, .96, .06, 0xffb8d2, 0, .61, 0); soft(b, .96, .1, .54, .04, 0xffffff, 0, 1.05, 0); soft(b, .2, .16, .1, .04, 0xffffff, 0, 1.05, .27); }
    else { const k = new T.Mesh(new T.PlaneGeometry(.74, .74), new T.MeshLambertMaterial({ map: kissTex(), transparent: true })); k.position.set(0, 1.24, .256); b.add(k); }
    this.armL = limb(-.64, 1.58, .31, .82, skin, .2, skin); this.armR = limb(.64, 1.58, .31, .82, skin, .2, skin);
    for (const a of [this.armL, this.armR]) soft(a, .38, girl ? .28 : .4, .42, .07, top, 0, girl ? -.12 : -.18, 0);
    const h = this.head = new T.Group(); h.position.y = 1.66; b.add(h);
    soft(h, .92, .86, .82, .2, skin, 0, .45, 0);
    this.faces = Object.fromEntries(['smile', 'blink', 'happy', 'kiss', 'sad', 'cry', 'shy'].map(k => [k, faceTex(k, girl)]));
    this.face = new T.Mesh(new T.PlaneGeometry(.8, .8), new T.MeshBasicMaterial({ map: this.faces.smile, transparent: true }));
    this.face.position.set(0, .42, .416); h.add(this.face);
    soft(h, 1.0, .34, .92, .13, hair, 0, .84, -.02);
    if (girl) {
      soft(h, 1.02, 1.2, .3, .12, hair, 0, .3, -.38);
      soft(h, .17, .95, .5, .07, hair, -.47, .4, -.12); soft(h, .17, .95, .5, .07, hair, .47, .4, -.12);
      soft(h, .42, .16, .12, .05, hair, -.24, .76, .42);
      const bow = new T.Group(); bow.position.set(.34, 1.02, .2); bow.rotation.z = -.3; h.add(bow);
      soft(bow, .24, .24, .14, .06, 0xff6f8b, -.15, 0, 0).rotation.z = .3; soft(bow, .24, .24, .14, .06, 0xff6f8b, .15, 0, 0).rotation.z = -.3; soft(bow, .12, .12, .18, .04, 0xffffff);
    } else {
      soft(h, .98, .5, .3, .1, hair, 0, .62, -.34);
      for (const [x, w, r] of [[-.3, .34, .25], [0, .36, -.1], [.3, .34, -.3]]) soft(h, w, .26, .2, .07, hair, x, .84, .4).rotation.z = r;
      soft(h, .5, .2, .6, .08, hair, .06, 1.03, .04).rotation.z = .12;
    }
    this.mood = 'smile'; this.phase = 0; this.swing = 0; this.lean = 0; this.hug = 0; this.hop = 0; this.next = 2; this.pose = ''; this.low = 0; this.shy = this.shyTo = 0; this.carry = 0; this.offer = 0; this.reach = 0; this.hold = 0;
  }
  update(dt, t, walking) {
    this.swing += ((walking ? 1 : 0) - this.swing) * Math.min(1, dt * 10);
    this.phase += dt * 9;
    const s = Math.sin(this.phase) * .75 * this.swing;
    this.legL.rotation.x = s; this.legR.rotation.x = -s; this.armL.rotation.y = this.armR.rotation.y = 0;
    this.armL.rotation.x = -s - this.hug * 1.25; this.armR.rotation.x = s - this.hug * 1.25;
    const idle = Math.sin(t * 2.2 + (this.girl ? 1 : 0)) * .04;
    this.armL.rotation.z = -.05 - idle; this.armR.rotation.z = .05 + idle;
    this.hop = Math.max(0, this.hop - dt);
    this.body.position.y = Math.abs(Math.sin(this.phase)) * .07 * this.swing + Math.abs(Math.sin(this.hop * 9)) * .28 * Math.min(1, this.hop * 2);
    this.body.rotation.x = this.lean; this.head.rotation.z = idle * .8;
    const mix = (a, to, k) => { a.rotation.x += (to - a.rotation.x) * k; };
    mix(this.armR, -1 + s * .12, this.carry); mix(this.armR, -1.5, this.offer); mix(this.armL, -.55, this.hold); mix(this.armL, -1.25, this.reach); mix(this.armR, -1.25, this.reach);
    // begging on his knees, kicking on the floor, or stomping like a kid
    const down = this.pose === 'kneel' || this.pose === 'kick'; this.low += ((down ? 1 : 0) - this.low) * Math.min(1, dt * 9);
    this.body.position.y -= this.low * .6;
    if (this.pose === 'kneel') {
      const q = Math.sin(t * 13) * .1; this.legL.rotation.x = this.legR.rotation.x = 1.5 * this.low;
      this.armL.rotation.x = this.armR.rotation.x = -1.75 + q; this.armL.rotation.z = .48; this.armR.rotation.z = -.48; this.body.rotation.x += .1 + q * .5; this.head.rotation.z = Math.sin(t * 5) * .1;
    } else if (this.pose === 'kick') {
      this.legL.rotation.x = -1.45 + Math.sin(t * 17) * .4; this.legR.rotation.x = -1.45 - Math.sin(t * 17) * .4;
      this.armL.rotation.x = -2.2 + Math.sin(t * 15) * .8; this.armR.rotation.x = -2.2 - Math.sin(t * 15) * .8; this.head.rotation.z = Math.sin(t * 11) * .22; this.body.rotation.x -= .12;
    } else if (this.pose === 'stomp') {
      const q = Math.sin(t * 14); this.legL.rotation.x = -Math.max(0, q) * 1.1; this.legR.rotation.x = -Math.max(0, -q) * 1.1; this.body.position.y += Math.abs(q) * .1;
      this.armL.rotation.set(q * .5, 0, -.35); this.armR.rotation.set(-q * .5, 0, .35); this.head.rotation.z = Math.sin(t * 9) * .2;
    }
    // blushing: both hands up over her cheeks, swaying a little
    this.shy += (this.shyTo - this.shy) * Math.min(1, dt * 7);
    if (this.shy > .01) {
      this.armL.quaternion.slerp(HIDE_L, this.shy); this.armR.quaternion.slerp(HIDE_R, this.shy);
      this.body.rotation.z = Math.sin(t * 4.5) * .07 * this.shy; this.head.rotation.x = .16 * this.shy; this.head.rotation.z += Math.sin(t * 4.5 + .6) * .08 * this.shy;
    } else this.body.rotation.z = this.head.rotation.x = 0;
    if (t > this.next) this.next = t + 2.5 + Math.random() * 3;
    const k = this.mood === 'smile' && this.next - t < .13 ? 'blink' : this.mood;
    if (this.face.material.map !== this.faces[k]) this.face.material.map = this.faces[k];
  }
}

/* ---------- sparks: fireworks and hearts ---------- */
class Fireworks {
  constructor(parent, n = 2600) {
    this.n = n; this.i = 0; this.p = new Float32Array(n * 3).fill(-999); this.c = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.life = new Float32Array(n); this.base = new Float32Array(n * 3);
    const g = this.geo = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(this.p, 3)); g.setAttribute('color', new T.BufferAttribute(this.c, 3));
    const m = new T.PointsMaterial({ size: 1.15, map: glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
    const a = new T.Points(g, m), b = new T.Points(g, m.clone()); a.frustumCulled = b.frustumCulled = false;
    b.scale.y = -1; b.position.y = -1.6; b.material.opacity = .4; b.renderOrder = 2; parent.add(a, b);
    this.rockets = []; this.wait = 0; this.on = false; this.C = new T.Color();
  }
  add(x, y, z, vx, vy, vz, life, c) {
    const i = this.i = (this.i + 1) % this.n, j = i * 3;
    this.p.set([x, y, z], j); this.v.set([vx, vy, vz], j); this.base.set([c.r, c.g, c.b], j); this.life[i] = life;
  }
  burst(x, y, z) {
    const c = new T.Color(pickAny([0xff5d7d, 0xffcf5a, 0x7fe3ff, 0xc99bff, 0xffffff, 0x8dff9f])), c2 = new T.Color(pickAny([0xffe9b0, 0xff9fb4]));
    const heart = Math.random() < .3, N = calm ? 70 : 130, R = 6 + Math.random() * 4;
    for (let k = 0; k < N; k++) {
      if (heart) { const a = k / N * 6.283, s = R / 15; this.add(x, y, z, 16 * Math.sin(a) ** 3 * s, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * s, 0, 1.9, c); }
      else { const u = Math.random() * 2 - 1, a = Math.random() * 6.283, q = Math.sqrt(1 - u * u), r = R * (k % 3 ? 1 : .55); this.add(x, y, z, q * Math.cos(a) * r, u * r, q * Math.sin(a) * r, 1.3 + Math.random() * .8, k % 3 ? c : c2); }
    }
    this.onburst?.(this.far);
  }
  update(dt, span) {
    if (this.on && (this.wait -= dt) < 0) { this.wait = (calm ? 1.5 : .32) + Math.random() * .6; this.rockets.push({ x: (Math.random() - .5) * span, y: 8, z: -40, top: 21 + Math.random() * 15 }); }
    this.rockets = this.rockets.filter(r => { r.y += dt * 26; this.add(r.x, r.y, r.z, 0, -1, 0, .45, this.C.set(0xffd59a)); if (r.y < r.top) return true; this.burst(r.x, r.y, r.z); return false; });
    const { p, v, c, base, life } = this, drag = Math.exp(-dt * 1.3);
    for (let i = 0; i < this.n; i++) {
      const j = i * 3; if (life[i] <= 0) { if (p[j] > -900) p[j] = -999; continue; }
      life[i] -= dt; const f = Math.min(1, Math.max(0, life[i]) * 1.4);
      for (let k = 0; k < 3; k++) { v[j + k] *= drag; p[j + k] += v[j + k] * dt; c[j + k] = base[j + k] * f; }
      v[j + 1] -= dt * 1.6;
    }
    this.geo.attributes.position.needsUpdate = this.geo.attributes.color.needsUpdate = true;
  }
}
const pickAny = a => a[Math.floor(Math.random() * a.length)];
const heartTex = canvasTex(64, 64, g => { g.fillStyle = '#ff5272'; g.beginPath(); g.moveTo(32, 56); g.bezierCurveTo(-8, 28, 10, 2, 32, 20); g.bezierCurveTo(54, 2, 72, 28, 32, 56); g.fill(); });

const tearTex = canvasTex(64, 64, g => { g.fillStyle = '#6cc6ff'; g.beginPath(); g.moveTo(32, 4); g.bezierCurveTo(40, 22, 52, 30, 52, 42); g.arc(32, 42, 20, 0, Math.PI); g.bezierCurveTo(12, 30, 24, 22, 32, 4); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(25, 44, 5, 0, 7); g.fill(); });

/* ---------- the stage ---------- */
const sky = stops => canvasTex(4, 512, (g, w, h) => { const l = g.createLinearGradient(0, 0, 0, h); stops.forEach(([o, c]) => l.addColorStop(o, c)); g.fillStyle = l; g.fillRect(0, 0, w, h); });

export class World {
  constructor(canvas) {
    const r = this.r = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(50, 1, .3, 260);
    this.hemi = new T.HemisphereLight(0xffe6d8, 0x7a6a98, 1.95); this.sun = new T.DirectionalLight(0xffcaa0, 2.2);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024); Object.assign(this.sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, far: 60 }); this.sun.shadow.bias = -.002; this.sun.shadow.normalBias = .03;
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.boy = new Person(false); this.girl = new Person(true); this.scene.add(this.boy.g, this.girl.g);
    this.town = buildTown(); this.scene.add(this.town.g); this.fw = new Fireworks(this.scene); this.flowers = bouquet(); this.blimp = new Blimp(); this.scene.add(this.flowers, this.blimp.g);
    this.scene.background = sky([[0, '#1a1246'], [.35, '#4a2a74'], [.62, '#b04f80'], [.8, '#ff9f86'], [1, '#ffd0a0']]); this.scene.fog = new T.Fog(0xc26f8c, 45, 110);
    this.hearts = []; this.look = new T.Vector3(); this.pos = new T.Vector3(); this.kiss = 0; this.meet = 0; this.yaw = Math.PI; this.t = 0; this.snap = true; this.size();
  }
  size() { const w = innerWidth, h = innerHeight; this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }
  heart(p, n = 1) {
    for (let i = 0; i < n; i++) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: heartTex, transparent: true, depthWrite: false }));
      s.position.copy(p).add(new T.Vector3((Math.random() - .5) * .8, Math.random() * .3, .5)); s.userData = { l: 0, x: (Math.random() - .5) * .8, s: .22 + Math.random() * .22 }; this.scene.add(s); this.hearts.push(s);
    }
  }
  tears(who) {
    for (const side of [-1, 1]) {
      const s = new T.Sprite(new T.SpriteMaterial({ map: tearTex, transparent: true, depthWrite: false }));
      s.position.copy(who.head.localToWorld(new T.Vector3(side * .24, .42, .5))); const a = who.g.rotation.y + side * (.6 + Math.random() * .8);
      s.userData = { l: 0, tear: 1, vx: Math.sin(a) * 1.3, vz: Math.cos(a) * 1.3, vy: 1.6 + Math.random(), s: .15 + Math.random() * .1 }; this.scene.add(s); this.hearts.push(s);
    }
  }
  headOf(who, dy = 1.35) { return who.head.getWorldPosition(new T.Vector3()).add(new T.Vector3(0, dy, 0)); }
  toScreen(v) { v.project(this.cam); return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight, v.z < 1]; }
  // he carries the bouquet, holds it out when they meet, and then it is hers
  gift(dt, v, met) {
    const { boy, girl, flowers: f } = this, s = met ? v.gift ?? 99 : -1, near = (o, k, to) => { o[k] += (to - o[k]) * Math.min(1, dt * 7); };
    near(boy, 'carry', s < 1.7 ? 1 : 0); near(boy, 'offer', s > .3 && s < 2.4 ? 1 : 0); near(girl, 'reach', s > 1.2 && s < 2.9 ? 1 : 0); near(girl, 'hold', s >= 2.2 ? 1 : 0);
    const his = boy.armR.localToWorld(new T.Vector3(0, -.86, .1)), hers = girl.body.localToWorld(new T.Vector3(-.62, .9, .5)), k = Math.max(0, Math.min(1, (s - 1.7) / .9)), q = k * k * (3 - 2 * k);
    f.position.lerpVectors(his, hers, q); f.position.y += Math.sin(q * Math.PI) * .35 + .12; f.rotation.set(.18, boy.g.rotation.y * (1 - q) + girl.g.rotation.y * q, .12 * q); f.visible = k >= 1 ? girl.g.visible : boy.g.visible;
  }
  // v: { me, a:{x,z,h,w}, b:{x,z,h,w}, stage, kissed, cheer }  h = heading in radians, w = walking
  frame(dt, v) {
    this.t += dt; const { boy, girl, cam } = this, t = this.t, ease = k => this.snap ? 1 : 1 - Math.exp(-dt * k);
    const turn = (p, a) => { let d = (a - p.g.rotation.y) % 6.2832; if (d > Math.PI) d -= 6.2832; if (d < -Math.PI) d += 6.2832; p.g.rotation.y += d * ease(11); };
    const want = new T.Vector3(), at = new T.Vector3(), fit = half => half / (Math.tan(50 * Math.PI / 360) * Math.min(1, cam.aspect));
    const met = v.stage !== 'walk', mine = v.me === 'a' ? v.a : v.b;
    this.kiss += ((v.kissed ? 1 : 0) - this.kiss) * ease(1.6); if (!met) this.kiss = 0;
    const k = this.kiss, wide = cam.aspect > 1; // computers and sideways phones need more room above
    if (met) {
      const gap = .98 - k * .37; this.meet = Math.min(1, this.meet + dt * 1.4); const m = this.snap ? 1 : 1 - Math.exp(-dt * 7);
      for (const [p, s] of [[boy, 1], [girl, -1]]) { p.g.position.x += (s * gap - p.g.position.x) * m; p.g.position.z += (MEET.z - p.g.position.z) * m; p.g.position.y = .06; turn(p, -s * ((v.stage === 'talk' ? .75 : .55) + k * (Math.PI / 2 - .55))); p.lean = k * .1; p.hug = k * .75; }
      if (v.stage === 'talk') { want.set(0, 2.6, MEET.z + fit(2.15) * (wide ? 1.35 : 1)); at.set(0, wide ? 2.1 : 2.3, MEET.z); }
      else { want.set(Math.sin(t * .25) * .25, 2.7 + k * .5, MEET.z + fit((2.05 + k * 1.15) * (wide ? 1.7 : 1))); at.set(0, wide ? 2.4 + k * 1.2 : 3.3 + k * 1.5, MEET.z); }
      if (v.kissed && Math.random() < dt * 5) this.heart(new T.Vector3(0, 2.4, MEET.z + .3));
    } else {
      this.meet = 0;
      for (const [p, s] of [[boy, v.a], [girl, v.b]]) { p.g.position.set(s.x, .06, s.z); turn(p, s.h); p.lean = p.hug = 0; }
      // chase camera: high up behind you, always looking where you are heading
      const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), back = wide ? 9 : 8.6, bob = Math.sin(t * 1.3) * .05;
      want.set(mine.x - fx * back, 7.4 + bob, mine.z - fz * back); at.set(mine.x + fx * 4, 1.7, mine.z + fz * 4);
    }
    girl.g.visible = met || v.showB; boy.g.visible = met || v.showA;
    const c = met ? { x: 0, z: MEET.z } : mine; this.sun.position.set(c.x + 6, 15, c.z + 10); this.sun.target.position.set(c.x, 0, c.z);
    this.fw.on = v.kissed; this.fw.far = !met; // now and then a firework pops over the city while you explore
    if (!met && (this.pop = (this.pop ?? 3) - dt) < 0) { this.pop = 2.5 + Math.random() * 4; this.fw.burst(mine.x + (Math.random() - .5) * 34, 24 + Math.random() * 12, -40); }
    this.fw.update(dt, 34 * Math.min(1.5, Math.max(.8, cam.aspect * 1.7)));
    boy.update(dt, t, !met && !!v.a.w); girl.update(dt, t + .7, !met && !!v.b.w);
    boy.g.updateMatrixWorld(); girl.g.updateMatrixWorld(); this.gift(dt, v, met);
    this.speaker = this.town.talk(dt, t, met || !v.showB ? null : v.b);
    this.town.update(dt, t, c, this.pos, v.kissed ? 2 : v.cheer, met, this.speaker?.n);
    if (boy.mood === 'cry' && (this.drip = (this.drip || 0) - dt) < 0) { this.drip = .11; this.tears(boy); }
    const lens = met ? 50 : 60; if (Math.abs(cam.fov - lens) > .05) { cam.fov += (lens - cam.fov) * ease(3); cam.updateProjectionMatrix(); }
    const e = ease(met ? 2.6 : 12); this.pos.lerp(want, e); this.look.lerp(at, e); this.snap = false;
    cam.position.copy(this.pos); cam.lookAt(this.look);
    this.blimp.update(dt, v.kissed && this.kiss > .55, cam, this.pos, this.look);
    this.hearts = this.hearts.filter(s => { const u = s.userData; u.l += dt; if (u.tear) { u.vy -= dt * 7; s.position.x += u.vx * dt; s.position.y += u.vy * dt; s.position.z += u.vz * dt; if (s.position.y < .1) u.l = 9; } else { s.position.y += dt * .9; s.position.x += Math.sin(u.l * 3) * u.x * dt; } s.scale.setScalar(u.s * Math.min(1, u.l * 5)); s.material.opacity = Math.max(0, 1 - u.l / 2.2); if (u.l < 2.2) return true; this.scene.remove(s); s.material.dispose(); return false; });
    this.r.render(this.scene, cam);
  }
}
