// Small drawing helpers shared by the characters and the town.
import * as T from './lib/three.module.min.js';
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const pick = a => a[Math.floor(rnd() * a.length)];
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t;
}
export const glowTex = canvasTex(64, 64, g => {
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
});

export function faceTex(kind, girl) {
  return canvasTex(256, 256, g => {
    g.lineCap = 'round'; g.strokeStyle = g.fillStyle = '#2a1a1c'; g.lineWidth = 11;
    const eye = (x, s) => {
      g.beginPath();
      if (kind === 'kiss' || kind === 'blink' || kind === 'shy') { g.arc(x, 100, 20, .15 * Math.PI, .85 * Math.PI); g.stroke(); }
      else if (kind === 'cry') { g.beginPath(); g.moveTo(x + 24 * s, 92); g.lineTo(x - 14 * s, 108); g.lineTo(x + 24 * s, 122); g.stroke(); g.fillStyle = '#79c8ff'; g.fillRect(x - 9, 124, 20, 64); g.fillStyle = '#2a1a1c'; }
      else if (kind === 'happy') { g.arc(x, 122, 21, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke(); }
      else {
        g.ellipse(x, 110, 15, 24, 0, 0, 7); g.fill();
        g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 5, 101, 6, 0, 7); g.fill(); g.fillStyle = '#2a1a1c';
      }
      if (girl) { g.lineWidth = 7; for (const k of [0, 1]) { g.beginPath(); g.moveTo(x + s * (15 + k * 3), 97 + k * 11 + (kind === 'kiss' ? 10 : 0)); g.lineTo(x + s * (30 + k * 3), 88 + k * 14 + (kind === 'kiss' ? 14 : 0)); g.stroke(); } g.lineWidth = 11; }
    };
    eye(78, -1); eye(178, 1);
    const shy = kind === 'shy'; if (shy) { const w = g.createRadialGradient(128, 150, 10, 128, 150, 125); w.addColorStop(0, 'rgba(255,60,100,.62)'); w.addColorStop(.6, 'rgba(255,60,100,.45)'); w.addColorStop(1, 'rgba(255,60,100,0)'); g.fillStyle = w; g.fillRect(0, 0, 256, 256); } g.fillStyle = shy ? 'rgba(240,60,90,.85)' : 'rgba(240,90,105,.5)'; for (const x of shy ? [58, 198] : [46, 210]) { g.beginPath(); g.ellipse(x, 152, shy ? 36 : 22, shy ? 24 : 13, 0, 0, 7); g.fill(); }
    g.strokeStyle = girl ? '#b3263c' : '#2a1a1c'; g.beginPath();
    if (kind === 'sad') g.arc(128, 196, 24, 1.2 * Math.PI, 1.8 * Math.PI);
    else if (kind === 'kiss') g.ellipse(128, 172, 9, 11, 0, 0, 7);
    else if (kind === 'cry') { g.ellipse(128, 184, 34, 28, 0, 0, 7); g.fillStyle = '#7c1f34'; g.fill(); g.stroke(); g.beginPath(); g.ellipse(128, 200, 18, 9, 0, 0, 7); g.fillStyle = '#ff7d93'; g.fill(); g.beginPath(); }
    else g.arc(128, 146, kind === 'happy' ? 34 : 28, .15 * Math.PI, .85 * Math.PI);
    if (kind === 'happy') { g.closePath(); g.fillStyle = '#fff'; g.fill(); }
    g.stroke();
  });
}
