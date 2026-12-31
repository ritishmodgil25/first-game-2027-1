import { World } from './world.js';
import { START, MEET, EDGE, PLACES, solids } from './town.js';
import { connect } from './net.js';

const $ = id => document.getElementById(id);
const DEFAULT_Q = [
  'Did you miss me on the way here?',
  'Will you steal my hoodies in 2027 too?',
  'Will you share your fries with me all year?',
  'Will you hold my hand when the fireworks start?',
  'Will you be my first kiss of 2027?',
];
const PLEAS = ['Nooo! Pleeease, I am begging you on my knees!', 'Waaaah! I am not getting up until you say yes!', 'Not fair! Not fair! Say yes, say yes, say yes!'];
const POSES = ['kneel', 'kick', 'stomp'];
const NOTE = 'I wish to be your first kiss of the year, this year and for many more years to come.';
const CHEERS = ['Yay! Best answer ever.', 'I knew it!', 'My heart just did a backflip.', 'Okay now I am blushing.', 'Come with me. I know a place.'];
const SPEED = 6.6; // steps a second

/* The invite link carries everything after the #, which browsers never send to a server. */
const pack = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unpack = s => { try { return JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)))); } catch { return null; } };
const code = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => (b % 36).toString(36)).join('');
const store = (k, v) => { try { return v === undefined ? JSON.parse(localStorage.getItem(k)) : localStorage.setItem(k, JSON.stringify(v)); } catch { return null; } };
const clean = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

const link = unpack(location.hash.slice(1)) || {};
let cfg = null, me = 'a', solo = false, net = null;
// Each phone owns its own state and keeps repeating it; nothing is lost if a message is dropped.
let mine = null, other = null, otherAt = 0, otherStamp = 0, prev = '';
const world = new World($('c'));
const spot = r => ({ ...START[r], h: r === 'a' ? -Math.PI / 2 : Math.PI, w: 0 });
const view = { a: spot('a'), b: spot('b') }; // where each character is drawn
const press = { up: 0, down: 0, left: 0, right: 0 };

const epoch = () => Date.now() % 1e9; // tells one round from the next
const fresh = (r, e = r === 'a' ? epoch() : 1) => r === 'a' ? { r, e, ...spot(r), stage: 'walk', q: 0, n: 0, sent: 0, k: 0 } : { r, e, ...spot(r), ans: null, k: 0 };
const num = (v, lo, hi) => Math.min(hi, Math.max(lo, Number(v) || 0));
function readState(m) { // whatever arrives is untrusted: keep only what fits
  if (m.r !== 'a' && m.r !== 'b') return null;
  const s = { r: m.r, e: num(m.e, 1, 2e9) | 0, x: num(m.x, EDGE.x0, EDGE.x1), z: num(m.z, EDGE.z0, EDGE.z1), h: num(m.h, -7, 7), w: m.w ? 1 : 0, k: m.k ? 1 : 0 };
  if (m.r === 'a') Object.assign(s, { stage: ['walk', 'talk', 'river'].includes(m.stage) ? m.stage : 'walk', q: num(m.q, 0, cfg.q.length - 1) | 0, n: num(m.n, 0, 999) | 0, sent: m.sent ? 1 : 0 });
  else s.ans = Array.isArray(m.ans) ? [num(m.ans[0], 0, 99) | 0, num(m.ans[1], 0, 999) | 0, m.ans[2] ? 1 : 0] : null;
  return s;
}
function hear(m) {
  if (m.r === me) return;
  const s = readState(m); if (!s) return;
  const stamp = Number(m.t) || 0; if (stamp <= otherStamp && otherStamp - stamp < 60000) return; // late copy from a slower relay
  otherStamp = stamp; otherAt = performance.now();
  if (me === 'b' && s.e !== mine.e) { mine = fresh('b', s.e); view.b = spot('b'); world.snap = true; }
  if (me === 'a' && s.e !== mine.e) return; // she has not restarted yet
  if (!other) { view[s.r] = { x: s.x, z: s.z, h: s.h, w: 0 }; toast(`${cfg[s.r]} is here!`); sound.chime(); }
  other = s;
}
let lastSend = 0, lastText = '';
function tell(now) {
  if (!net) return;
  const text = JSON.stringify(mine), gap = now - lastSend;
  if ((text !== lastText && gap > 90) || gap > 1000) { lastSend = now; lastText = text; net.send({ ...mine, x: +mine.x.toFixed(2), z: +mine.z.toFixed(2), h: +mine.h.toFixed(2), t: Date.now() }); }
}

/* ---------- sound ---------- */
const sound = {
  ctx: null, off: false,
  start() { if (this.off) return; try { this.ctx ??= new (window.AudioContext || window.webkitAudioContext)(); this.ctx.resume(); } catch {} },
  note(f, at = 0, len = .5, vol = .08) { const c = this.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(c.destination); o.start(t); o.stop(t + len); },
  chime() { [659, 784, 988].forEach((f, i) => this.note(f, i * .09)); },
  cry() { const c = this.ctx; if (!c) return; for (let i = 0; i < 4; i++) { const o = c.createOscillator(), v = c.createOscillator(), d = c.createGain(), g = c.createGain(), t = c.currentTime + i * .75; o.type = 'sawtooth'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(330, t + .65); v.frequency.value = 9; d.gain.value = 28; v.connect(d).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .06); g.gain.exponentialRampToValueAtTime(.0001, t + .7); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1000; o.connect(f).connect(g).connect(c.destination); o.start(t); v.start(t); o.stop(t + .72); v.stop(t + .72); } },
  sad() { [440, 370].forEach((f, i) => this.note(f, i * .16)); },
  pop() { this.note(880, 0, .12, .05); },
  song() { [523, 659, 784, 1047, 988, 784, 880, 1047, 1319, 1175, 1047, 1568].forEach((f, i) => this.note(f, i * .3, 1.4, .07)); },
  claps(secs) { const c = this.ctx; if (!c) return; const n = c.sampleRate * .05 | 0; this.snapB ??= (() => { const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; return b; })();
    for (let i = 0; i < secs * 38; i++) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = Math.random() * secs; s.buffer = this.snapB; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1300; f.Q.value = 1.2; g.gain.value = .1 * (1 - t / secs * .7); s.connect(f).connect(g).connect(c.destination); s.start(c.currentTime + t); } },
  // a soft music box for the walk, plus the river and footsteps
  bed() { const c = this.ctx; if (!c || this.bedOn) return; this.bedOn = true;
    const n = c.sampleRate * 4 | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * .985 + (Math.random() * 2 - 1) * .03; d[i] = v * Math.min(1, i / 9000, (n - i) / 9000); }
    const s = c.createBufferSource(); this.river = c.createGain(); this.river.gain.value = 0; s.buffer = b; s.loop = true; s.connect(this.river).connect(c.destination); s.start(); },
  tune(now, near, quiet) { const c = this.ctx; if (!c) return; this.bed(); this.river.gain.setTargetAtTime(quiet ? .05 : .06 + near * .4, c.currentTime, .6);
    if (quiet || now < (this.nextNote || 0)) return; const i = this.beat = ((this.beat ?? -1) + 1) % 32; this.nextNote = now + 330;
    const chord = [[262, 330, 392, 494], [220, 262, 330, 392], [175, 220, 262, 330], [196, 247, 294, 392]][i >> 3], k = [0, 2, 3, 2, 1, 2, 3, 1][i % 8]; this.note(chord[k] * 2, 0, 1.3, .028); if (i % 8 === 0) this.note(chord[0] / 2, 0, 2.6, .05); },
  step() { const c = this.ctx; if (!c || !this.snapB) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.snapB; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = .22; s.connect(f).connect(g).connect(c.destination); s.start(); },
  boom(vol = .16) {
    const c = this.ctx; if (!c) return; const n = c.sampleRate * .7 | 0; this.noise ??= (() => { const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; return b; })();
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 350 + Math.random() * 500; g.gain.value = vol; s.connect(f).connect(g).connect(c.destination); s.start();
  },
};
world.fw.onburst = far => sound.boom(far ? .035 : .16);

/* ---------- panels ---------- */
let panel = '';
function show(name, html, wire) { if (panel === name) return; panel = name; $('ui').innerHTML = html; wire?.($('ui')); } // html is fixed text only; names go in through textContent
const put = (id, text) => { const e = $(id); if (e && e.textContent !== text) e.textContent = text; };
let toastT = 0;
function toast(s, ms = 2600) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, ms); }

function setup() {
  const old = store('river-setup') || {}, v = { a: link.a ?? old.a ?? '', b: link.b ?? old.b ?? '', q: link.q ?? old.q ?? DEFAULT_Q, m: link.m ?? old.m ?? NOTE };
  show('setup', `<form class="card"><h2>Meet me by the river</h2><p>Two phones, one little town. Set it up, then send your girl the link.</p>
    <div class="two"><label>Boy<input id="fa" maxlength="16" autocomplete="off" required></label><label>Girl<input id="fb" maxlength="16" autocomplete="off" required></label></div>
    <label>Your questions, one per line<textarea id="fq" maxlength="1200"></textarea></label>
    <label>Love note at the very end<textarea id="fm" maxlength="220"></textarea></label>
    <button id="go">Make our link</button><p id="pv">Try it alone first, from either side</p><div class="two" id="tr"><button type="button" class="alt" id="ta">Play as boy</button><button type="button" class="alt" id="tb">Play as girl</button></div></form>`, ui => {
    $('fa').value = clean(v.a, 16); $('fb').value = clean(v.b, 16); $('fq').value = [].concat(v.q).join('\n'); $('fm').value = clean(v.m, 220);
    const read = () => { const q = $('fq').value.split('\n').map(s => clean(s, 110)).filter(Boolean).slice(0, 12); const c = { a: clean($('fa').value, 16) || 'Boy', b: clean($('fb').value, 16) || 'Girl', q: q.length ? q : DEFAULT_Q, m: clean($('fm').value, 220) }; store('river-setup', c); return c; };
    ui.querySelector('form').onsubmit = e => { e.preventDefault(); sound.start(); begin({ ...read(), r: code() }, 'a'); };
    const names = () => { put('ta', 'Play as ' + (clean($('fa').value, 16) || 'boy')); put('tb', 'Play as ' + (clean($('fb').value, 16) || 'girl')); }; names(); ui.oninput = names;
    for (const s of ['a', 'b']) $('t' + s).onclick = () => { sound.start(); solo = true; begin(read(), s); };
    if (PREVIEW) { $('go').hidden = true; put('pv', 'This is the preview. The other person is played by the computer.'); }
  });
}
const PREVIEW = !!window.claude || /claude/.test(location.hostname); // Claude's own page viewer blocks live links

function begin(c, role) {
  cfg = c; me = role; mine = fresh(role); other = null; otherStamp = 0; view.a = spot('a'); view.b = spot('b'); world.snap = true;
  $('na').textContent = cfg.a; $('nb').textContent = cfg.b;
  if (solo) { other = fresh(role === 'a' ? 'b' : 'a'); if (role === 'b') mine.e = other.e; bot = {}; return; }
  // if the phone reloads the page mid-game, pick up where we were
  try { const s = JSON.parse(sessionStorage.getItem('river-live')); if (s && s.room === cfg.r + role) { mine = { ...mine, ...s.mine, w: 0 }; view[role] = { x: mine.x, z: mine.z, h: mine.h, w: 0 }; if (role === 'a') roaming = true; } } catch {}
  setInterval(() => { try { sessionStorage.setItem('river-live', JSON.stringify({ room: cfg.r + me, mine })); } catch {} }, 700);
  navigator.wakeLock?.request('screen').catch(() => {});
  net = connect(cfg.r, hear);
  if (role === 'a') {
    // keep our own link in the address bar, so a refresh comes back to the same room
    history.replaceState(null, '', '#' + pack({ ...cfg, host: 1 }));
  }
}
const inviteURL = () => location.href.split('#')[0] + '#' + pack({ r: cfg.r, a: cfg.a, b: cfg.b, q: cfg.q, m: cfg.m });
function lobby() {
  show('lobby', `<div class="card"><h2 id="lh"></h2><p id="lp"></p><button id="share">Send the link</button><div class="two" id="lb"><button class="alt" id="copy">Copy the link</button><button class="alt" id="roam">Start walking</button></div><button class="link" id="edit">Change names or questions</button></div>`, () => {
    put('lh', `Now invite ${cfg.b}`); put('lp', `${cfg.b} opens it on another phone and walks around freely, with separate controls. You can look around the town while you wait.`); $('roam').onclick = () => { sound.start(); roaming = true; };
    const copy = async () => { try { await navigator.clipboard.writeText(inviteURL()); toast('Link copied'); } catch { prompt('Copy this link', inviteURL()); } };
    $('copy').onclick = copy; $('edit').onclick = () => { location.hash = pack({ a: cfg.a, b: cfg.b, q: cfg.q, m: cfg.m }); location.reload(); };
    $('share').onclick = async () => { sound.start(); if (!navigator.share) return copy(); try { await navigator.share({ text: `${cfg.b}, I am waiting for you by the river.`, url: inviteURL() }); } catch (e) { if (e.name !== 'AbortError') copy(); } };
  });
}
function welcome() {
  show('welcome', `<div class="card"><h2 id="wh"></h2><p id="wp"></p><button id="walk">Start walking</button></div>`, () => {
    put('wh', `Hi ${link.b}!`); put('wp', `${link.a} is somewhere in this town. Explore as much as you like, then follow the pink light to the river. That is where you two meet.`);
    $('walk').onclick = () => { sound.start(); begin(link, 'b'); };
  });
}
const arrow = a => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="rotate:${a}deg"><path d="M12 19V5M5 12l7-7 7 7"/></svg>`;
function pad() {
  show('pad', `<div class="walk"><p class="hint" id="ph"></p><div class="keys" id="keys"><button class="alt" data-k="up" aria-label="Forward">${arrow(0)}</button><button class="alt" data-k="left" aria-label="Left">${arrow(-90)}</button><button class="alt" data-k="down" aria-label="Back">${arrow(180)}</button><button class="alt" data-k="right" aria-label="Right">${arrow(90)}</button></div></div>`, () => {
    // one thumb can slide between arrows, two thumbs can hold two at once
    const held = new Map(), keys = $('keys'), sync = () => { for (const b of keys.children) { const on = [...held.values()].includes(b.dataset.k); press[b.dataset.k] = on ? 1 : 0; b.classList.toggle('down', on); } };
    const under = e => { const b = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-k]'); if (b) held.set(e.pointerId, b.dataset.k); sync(); };
    keys.onpointerdown = e => { e.preventDefault(); try { keys.setPointerCapture(e.pointerId); } catch {} sound.start(); under(e); };
    keys.onpointermove = e => { if (held.has(e.pointerId)) under(e); };
    keys.onpointerup = keys.onpointercancel = keys.onlostpointercapture = e => { held.delete(e.pointerId); sync(); }; keys.oncontextmenu = e => e.preventDefault();
  });
}
const halt = () => { for (const k in press) press[k] = 0; };
const KEYS = { ArrowUp: 'up', w: 'up', ArrowDown: 'down', s: 'down', ArrowLeft: 'left', a: 'left', ArrowRight: 'right', d: 'right' };
addEventListener('keydown', e => { if (KEYS[e.key] && panel === 'pad') { press[KEYS[e.key]] = 1; e.preventDefault(); } });
addEventListener('keyup', e => { if (KEYS[e.key]) press[KEYS[e.key]] = 0; });
addEventListener('blur', halt);
function walk(dt) { // free movement, sliding along anything solid
  let dx = press.right - press.left, dz = press.down - press.up; mine.w = dx || dz ? 1 : 0; if (!mine.w) return;
  const l = Math.hypot(dx, dz), d = dt * SPEED; dx /= l; dz /= l; mine.h = Math.atan2(dx, dz);
  const free = (x, z) => !solids.some(([a, b, c, e]) => x > a - .4 && x < c + .4 && z > b - .4 && z < e + .4);
  const x = num(mine.x + dx * d, EDGE.x0, EDGE.x1), z = num(mine.z + dz * d, EDGE.z0, EDGE.z1);
  if (free(x, mine.z)) mine.x = x; if (free(mine.x, z)) mine.z = z;
}
const arrived = s => Math.hypot(s.x - MEET.x, s.z - MEET.z) < MEET.r;
const note = s => { show('note', `<p class="hint" id="nt"></p>`); put('nt', s); };

/* ---------- the story ---------- */
const boy = () => me === 'a' ? mine : other, girl = () => me === 'b' ? mine : other;
const bubble = { a: '', b: '' };
let answeredAt = 0, answeredKey = '', kissedAt = 0;
let bot = {}, roaming = false;
function playBot(dt) { // stands in for the other person when you preview alone
  const h = other, A = boy(), B = girl(); h.e = mine.e; otherAt = performance.now(); bot.t = (bot.t || 0) + dt; h.w = 0;
  if (A.stage === 'walk') {
    const dx = MEET.x + (h.r === 'a' ? 1.5 : -1.5) - h.x, dz = MEET.z - h.z, far = h.r === 'a' ? Math.abs(dx) > .2 : Math.abs(dz) > .2;
    const [mx, mz] = h.r === 'a' ? (far ? [dx, 0] : [0, dz]) : (far ? [0, dz] : [dx, 0]), l = Math.hypot(mx, mz);
    if (bot.t > 2 && l > .15) { h.x += mx / l * SPEED * .8 * dt; h.z += mz / l * SPEED * .8 * dt; h.h = Math.atan2(mx, mz); h.w = 1; }
    return;
  }
  const answered = B.ans && B.ans[0] === A.q && B.ans[1] === A.n, turn = h.r === 'b' ? A.stage === 'talk' && A.sent && !answered : A.stage === 'talk' && !A.sent, kiss = A.stage === 'river' && mine.k && !h.k;
  if (turn || kiss) { bot.w = (bot.w || 0) + dt; if (bot.w > 1.7) { bot.w = 0; if (kiss) h.k = 1; else if (h.r === 'a') h.sent = 1; else h.ans = [A.q, A.n, A.q === 1 && A.n === 0 ? 0 : 1]; } }
}

function step(dt, now) {
  if (!mine) return;
  if (solo) playBot(dt);
  if (!other || boy().stage === 'walk') walk(dt); else mine.w = 0;
  view[me] = { x: mine.x, z: mine.z, h: mine.h, w: mine.w };
  townMap();
  sound.snapB || sound.claps(0); sound.tune(now, Math.max(0, 1 - mine.z / 22), !!other && boy().stage !== 'walk'); if (mine.w && now > (sound.foot || 0)) { sound.foot = now + 340; sound.step(); }
  if (!other) { // free to roam before the other phone joins
    if (me === 'a' && !roaming) { halt(); lobby(); } else { pad(); put('ph', net && !net.online() ? 'Connecting…' : `${cfg[me === 'a' ? 'b' : 'a']} can join any time. Have a look around!`); }
    return;
  }
  const A = boy(), B = girl(), Q = cfg.q[A.q], replied = B.ans && B.ans[0] === A.q && B.ans[1] === A.n && A.sent;
  if (now - otherAt > 6000) toast(`Waiting for ${cfg[other.r]} to come back…`, 1200);

  // his phone runs the story
  if (me === 'a' || solo) {
    if (A.stage === 'walk' && arrived(A) && arrived(B)) { A.stage = 'talk'; A.w = 0; sound.claps(2.5); }
    if (A.stage === 'talk' && replied) {
      const key = A.q + '.' + A.n; if (answeredKey !== key) { answeredKey = key; answeredAt = now; }
      if (now - answeredAt > (B.ans[2] ? 2600 : 4600)) {
        A.sent = 0;
        if (B.ans[2]) { if (A.q === cfg.q.length - 1) A.stage = 'river'; else { A.q++; A.n = 0; } } else A.n++;
      }
    }
  }
  const kissed = A.stage === 'river' && !!A.k && !!B.k;

  // panels and speech
  let sayA = '', sayB = '', moodA = 'smile', moodB = 'smile', pose = '';
  if (A.stage === 'walk') {
    pad(); put('ph', arrived(mine) ? `You are at the meeting spot! ${cfg[other.r]} can come any time.` : arrived(other) ? `${cfg[other.r]} is waiting by the river` : 'Explore, then follow the pink light');
  } else if (A.stage === 'talk') {
    halt();
    if (replied) {
      const yes = B.ans[2]; sayB = yes ? 'Yes!' : 'No!'; moodA = yes ? 'happy' : 'cry'; if (!yes) pose = POSES[A.n % 3]; moodB = 'happy';
      sayA = yes ? (A.q === cfg.q.length - 1 ? CHEERS[4] : CHEERS[A.q % 4]) : PLEAS[A.n % PLEAS.length];
      note(yes ? '' : me === 'a' ? 'Look what she did to you!' : 'Oh no, look what you did!');
    } else if (A.sent) {
      if (A.n) { moodA = 'sad'; pose = 'kneel'; }
      sayA = Q;
      if (me === 'a') note(`${cfg.b} is thinking…`);
      else show('yn' + A.q + '.' + A.n, `<div class="two pad"><button class="alt" id="no">No</button><button id="yes">Yes</button></div>`, () => {
        const reply = v => () => { sound.start(); mine.ans = [A.q, A.n, v]; };
        $('yes').onclick = reply(1); $('no').onclick = reply(0);
      });
    } else if (me === 'a') {
      show('ask' + A.q + '.' + A.n, `<div class="card"><p id="aq"></p><button id="ask">Ask her</button></div>`, () => { put('aq', Q); $('ask').onclick = () => { sound.start(); mine.sent = 1; }; });
      $('aq').style.cssText = 'font-size:20px;font-weight:700;text-align:center';
    } else note(`${cfg.a} is about to say something…`);
    if (!replied && !A.sent && A.n) { moodA = 'sad'; pose = 'kneel'; }
  } else if (!kissed) {
    if (!mine.k) show('kiss', `<div><p class="hint" id="kh"></p><button id="kb">Kiss</button></div>`, () => { put('kh', `Both of you have to tap`); $('kb').onclick = () => { sound.start(); mine.k = 1; }; });
    else note(`Waiting for ${cfg[other.r]} to kiss you back…`);
    if (A.k) { moodA = 'kiss'; } if (B.k) { moodB = 'kiss'; }
  } else {
    if (!kissedAt) { kissedAt = now; sound.song(); sound.claps(7); }
    moodA = moodB = 'kiss';
    if (now - kissedAt > 7000 && me === 'a') show('again', `<button class="alt" id="ag">Play again</button>`, () => { $('ag').onclick = () => { mine = fresh('a', epoch()); other = fresh('b', mine.e); view.a = spot('a'); view.b = spot('b'); world.snap = true; kissedAt = 0; answeredKey = ''; bot = {}; }; });
    else if (panel !== 'again') note('');
  }
  if (!kissed && me === 'b') kissedAt = 0;
  const showLove = kissedAt && now - kissedAt > 1700;
  if ($('end').hidden === !!showLove) { $('end').hidden = !showLove; $('nm').textContent = cfg.b; $('nt2').textContent = cfg.m || ''; }

  // little reactions, once per change
  const beat = [A.stage, A.q, A.n, A.sent, replied ? B.ans[2] : '-'].join();
  if (beat !== prev) {
    prev = beat;
    if (replied) { if (B.ans[2]) { sound.chime(); sound.claps(2.2); world.boy.hop = 1.1; world.girl.hop = .7; world.heart(world.headOf(world.boy, .6), 5); world.heart(world.headOf(world.girl, .6), 5); } else { sound.sad(); sound.cry(); } }
    else if (A.sent) sound.pop();
  }
  world.boy.mood = moodA; world.girl.mood = moodB; world.boy.pose = pose; cheer = replied && B.ans[2] ? 1 : 0; bubble.a = sayA; bubble.b = sayB;

  // smooth the other player between messages
  const o = view[other.r], q = 1 - Math.exp(-dt * 9), lead = other.w ? Math.min(.35, (now - otherAt) / 1000) * SPEED : 0, tx = other.x + Math.sin(other.h) * lead, tz = other.z + Math.cos(other.h) * lead;
  const jump = Math.hypot(tx - o.x, tz - o.z) > 9; o.x += (tx - o.x) * (jump ? 1 : q); o.z += (tz - o.z) * (jump ? 1 : q); o.h = other.h; o.w = other.w;
}
let cheer = 0, place = '';
function townMap() {
  const walking = !other || boy().stage === 'walk'; $('map').hidden = !walking || (me === 'a' && !other && !roaming); if (!walking) return;
  for (const k of ['a', 'b']) { const c = $('m' + k); c.setAttribute('cx', view[k].x + 52); c.setAttribute('cy', view[k].z + 8); c.style.display = k === me || other ? '' : 'none'; }
  const here = PLACES.find(p => Math.hypot(p.x - mine.x, p.z - mine.z) < p.r)?.n || (mine.z < 5.5 ? 'Riverside' : 'The town');
  if (here !== place) put('far', place = here);
}

const sizes = { a: '', b: '' };
function overlay() {
  for (const k of ['a', 'b']) {
    const who = k === 'a' ? world.boy : world.girl, tag = $('n' + k), b = $('b' + k), river = boy()?.stage === 'river';
    const [x, y, ok] = world.toScreen(world.headOf(who, 1.12));
    const on = ok && !!other && !river && !bubble.a && !bubble.b && x > 0 && x < innerWidth; tag.hidden = !on;
    if (on) tag.style.transform = `translate(${x}px,${y}px) translate(-50%,-100%)`;
    b.hidden = !bubble[k];
    if (bubble[k]) {
      if (sizes[k] !== bubble[k]) b.textContent = sizes[k] = bubble[k];
      const w = b.offsetWidth, h = b.offsetHeight, left = Math.max(10, Math.min(innerWidth - w - 10, x - w / 2));
      // speech stays above both heads, and stacks when both talk
      const top = Math.min(y, world.toScreen(world.headOf(world.girl, 1.12))[1]) - h - 6 - (k === 'a' && bubble.b ? $('bb').offsetHeight + 16 : 0);
      b.style.transform = `translate(${left}px,${Math.max(10, top)}px)`; b.style.setProperty('--tail', Math.max(26, Math.min(w - 26, x - left)) + 'px');
    }
  }
}

$('mute').onclick = () => { sound.off = !sound.off; $('mute').textContent = sound.off ? 'Sound off' : 'Sound on'; $('mute').setAttribute('aria-pressed', !sound.off); sound.off ? sound.ctx?.suspend() : sound.start(); };

let last = performance.now();
function tick(now) {
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  step(dt, now); tell(now);
  // before the game starts, show both of them by the river as the title picture
  if (!mine) world.frame(dt, { me: 'a', ...view, stage: 'talk', cheer: 0 });
  else world.frame(dt, { me, ...view, stage: other ? boy().stage : 'walk', kissed: !!kissedAt, cheer, showA: me === 'a' || !!other, showB: me === 'b' || !!other });
  overlay(); requestAnimationFrame(tick);
}
addEventListener('resize', () => world.size());
document.addEventListener('gesturestart', e => e.preventDefault());

const valid = link.r && /^[a-z0-9]{8,20}$/.test(link.r) && Array.isArray(link.q) && link.q.length;
if (valid) { link.a = clean(link.a, 16) || 'Boy'; link.b = clean(link.b, 16) || 'Girl'; link.m = clean(link.m, 220); link.q = link.q.slice(0, 12).map(s => clean(s, 110)); }
if (valid && link.host) begin({ r: link.r, a: link.a, b: link.b, q: link.q, m: link.m }, 'a'); else if (valid) { me = 'b'; welcome(); } else { link.r = null; setup(); }
requestAnimationFrame(tick);
