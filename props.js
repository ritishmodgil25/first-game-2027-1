// The bouquet he carries, and the blimp that pulls the love letter.
import * as T from './lib/three.module.min.js';
import { Bag, glow } from './town.js';
import { canvasTex } from './paint.js';

export function bouquet() {
  const b = new Bag(), ball = new T.IcosahedronGeometry(1, 1);
  b.geo(new T.ConeGeometry(.27, .62, 8), 0xfff3e0, 0, .1, 0, { rz: Math.PI }).box(.3, .08, .3, 0xff5272, 0, -.02, 0);
  [[0, .58, 0, 0xe0244f], [.2, .5, .06, 0xff86b0], [-.2, .5, .04, 0xffffff], [.04, .5, .22, 0xff5272], [-.08, .5, -.2, 0xe0244f], [.17, .54, -.14, 0xffd76e], [-.17, .55, .17, 0xff86b0]].forEach(([x, y, z, c]) => b.geo(ball, c, x, y, z, { s: [.15, .13, .15] }).geo(ball, 0xffd76e, x, y + .1, z, { s: [.05, .05, .05] }));
  for (const [x, z] of [[.3, .1], [-.3, -.04], [.02, .32], [0, -.3]]) b.box(.16, .06, .12, 0x3f8a4a, x, .4, z);
  return b.build();
}

const W = 10, H = 7.6;
export class Blimp {
  constructor() {
    const g = this.g = new T.Group(), air = this.air = new T.Group(); g.visible = false; g.add(air);
    const b = new Bag(), ball = new T.SphereGeometry(1, 28, 18);
    b.geo(ball, 0xff6f8b, 0, 0, 0, { s: [3.9, 1.65, 1.65] }).geo(ball, 0xffffff, 0, 0, 0, { s: [3.2, 1.7, 1.1] }).geo(ball, 0xffd76e, 3.35, 0, 0, { s: [.62, .75, .75] });
    b.round(1.9, .7, .9, .15, 0x4a3b58, .3, -1.85, 0); for (const x of [-.25, .3, .85]) b.box(.36, .28, .94, 0xffdf8e, x, -1.8, 0, { mat: glow });
    b.box(1.3, 1.5, .16, 0xd42c50, -3.4, 1.05, 0).box(1.3, 1.3, .16, 0xd42c50, -3.4, -.95, 0).box(1.3, .16, 2.9, 0xd42c50, -3.4, 0, 0);
    const heart = new T.Shape(); heart.moveTo(0, -.8); heart.bezierCurveTo(-1.7, .3, -1, 1.4, 0, .6); heart.bezierCurveTo(1, 1.4, 1.7, .3, 0, -.8);
    const h = new T.Mesh(new T.ShapeGeometry(heart, 14), new T.MeshBasicMaterial({ color: 0xd42c50, fog: false })); h.position.set(.2, 0, 1.68); h.scale.setScalar(.95); air.add(b.build(false), h);
    this.prop = new T.Mesh(new T.BoxGeometry(.08, 1.5, .2), new T.MeshBasicMaterial({ color: 0x3b3146 })); this.prop.position.set(-4.2, 0, 0); air.add(this.prop); air.position.y = H / 2 + 3.9; air.rotation.z = .16;
    this.geo = new T.PlaneGeometry(W, H, 26, 10); this.rest = this.geo.attributes.position.array.slice();
    this.paper = new T.Mesh(this.geo, new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, transparent: true, fog: false })); g.add(this.paper);
    this.rope = new T.LineSegments(new T.BufferGeometry().setFromPoints([[-4.6, H / 2 - .2], [-1.6, H / 2 + 2], [4.6, H / 2 - .2], [1.7, H / 2 + 2.6]].map(([x, y]) => new T.Vector3(x, y, 0))), new T.LineBasicMaterial({ color: 0xfff3e0, fog: false })); g.add(this.rope);
    this.t = 0;
  }
  async write(name, note) {
    try { await Promise.all([document.fonts.load('80px "Titan One"', 'I love you'), document.fonts.load('600 40px Fredoka', 'I wish')]); } catch {}
    this.paper.material.map = canvasTex(1400, 1064, (c, w, h) => {
      // torn paper edge
      c.beginPath(); const edge = (x0, y0, x1, y1) => { for (let i = 0; i <= 40; i++) c.lineTo(x0 + (x1 - x0) * i / 40 + Math.sin(i * 7.3 + x0) * 5, y0 + (y1 - y0) * i / 40 + Math.cos(i * 5.1 + y1) * 5); };
      edge(14, 14, w - 14, 14); edge(w - 14, 14, w - 14, h - 14); edge(w - 14, h - 14, 14, h - 14); edge(14, h - 14, 14, 14); c.closePath(); c.fillStyle = '#fff6ea'; c.fill(); c.save(); c.clip();
      c.strokeStyle = '#ffc9d4'; c.lineWidth = 10; c.strokeRect(46, 46, w - 92, h - 92); c.restore();
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.fillStyle = '#d42c50';
      const fit = (text, y, size, font) => { do { c.font = font(size); size -= 4; } while (c.measureText(text).width > w - 170 && size > 30); c.fillText(text, w / 2, y); };
      fit('I love you', 225, 218, s => `400 ${s}px "Titan One", sans-serif`); fit(name, 440, 218, s => `400 ${s}px "Titan One", sans-serif`);
      c.fillStyle = '#3a1d33'; let size = 78, lines;
      do { c.font = `600 ${size}px Fredoka, sans-serif`; lines = ['']; for (const word of note.split(' ')) { const next = (lines.at(-1) + ' ' + word).trim(); if (c.measureText(next).width > w - 200) lines.push(word); else lines[lines.length - 1] = next; } size -= 4; } while (lines.length * size * 1.3 > 400 && size > 30);
      const lh = size * 1.32; lines.forEach((l, i) => c.fillText(l, w / 2, 785 + (i - (lines.length - 1) / 2) * lh));
    });
    this.paper.material.needsUpdate = true;
  }
  // rises from behind the crowd on the left to the top of the view, then hangs there
  update(dt, on, cam, pos, look) {
    if (!on) { this.t = 0; this.g.visible = false; return; }
    this.t += dt; const t = this.t, g = this.g; g.visible = true; const z = -6.5, d = pos.z - z, half = Math.tan(cam.fov * Math.PI / 360), tilt = Math.atan2(look.y - pos.y, pos.z - look.z);
    const viewW = 2 * d * half * cam.aspect, top = pos.y + d * Math.tan(tilt + Math.atan(half)), s = Math.min(cam.aspect > 1 ? .62 : 1.1, viewW * .92 / W), k = 1 - (1 - Math.min(1, t / 6.5)) ** 3;
    g.scale.setScalar(s); g.position.set((k - 1) * (viewW / 2 + 6 * s) + Math.sin(t * .6) * .12 * k, top - s * (H / 2 + 5.9) - (1 - k) * 9 + Math.sin(t * 1.1) * .16, z);
    this.prop.rotation.x = t * 22; this.air.rotation.z = .1 + (1 - k) * .28 + Math.sin(t * .9) * .025; this.paper.rotation.z = Math.sin(t * .8) * .02 - (1 - k) * .12;
    const p = this.geo.attributes.position, r = this.rest; for (let i = 0; i < p.count; i++) { const x = r[i * 3], y = r[i * 3 + 1], q = (H / 2 - y) / H; p.array[i * 3 + 2] = Math.sin(x * .7 - t * 3) * (.08 + q * .3); p.array[i * 3 + 1] = y + Math.sin(x * .5 + t * 2) * .06 * q; } p.needsUpdate = true;
  }
}
