import { World } from './world.js';
import { START, MEET, EDGE, PLACES, solids } from './town.js';
import { connect } from './net.js';
import { BOY, GIRL, QUESTIONS, FLOWERS, LOVE_NOTE, ROOM } from './config.js';

const $ = id => document.getElementById(id);
const POSES = ['kneel', 'kick', 'stomp'];
const SPEED = 6.6; // steps a second

let me = null; // chosen on the start screen: a is the boy, b is the girl
const cfg = { a: BOY, b: GIRL, q: QUESTIONS, m: LOVE_NOTE };
const myId = Math.random().toString(36).slice(2, 10);
let net = null;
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
  if (!me) { if (m.r === 'a' || m.r === 'b') seen[m.r] = performance.now(); return; }
  if (m.r === me) { if (m.c && m.c !== myId) toast(`${cfg[me]} is also open on another phone or tab. Close one of them.`); return; }
  const s = readState(m); if (!s) return;
  const stamp = Number(m.t) || 0; if (stamp <= otherStamp && otherStamp - stamp < 60000) return; // late copy from a slower relay
  otherStamp = stamp; otherAt = performance.now();
  if (me === 'b' && s.e !== mine.e) { mine = fresh('b', s.e); view.b = spot('b'); world.yaw = mine.h; world.snap = true; }
  if (me === 'a' && s.e !== mine.e) return; // she has not restarted yet
  if (!other) { view[s.r] = { x: s.x, z: s.z, h: s.h, w: 0 }; toast(`${cfg[s.r]} is here!`); sound.chime(); }
  other = s;
}
let lastSend = 0, lastText = '';
function tell(now) {
  if (!net || !mine) return;
  const text = JSON.stringify(mine), gap = now - lastSend;
  if ((text !== lastText && gap > 90) || gap > 1000) { lastSend = now; lastText = text; net.send({ ...mine, c: myId, x: +mine.x.toFixed(2), z: +mine.z.toFixed(2), h: +mine.h.toFixed(2), t: Date.now() }); }
}

/* ---------- sound ---------- */
const sound = {
  ctx: null, off: false,
  start() {
    if (this.off) return;
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {} // on iPhone, play even when the silent switch is on
    try {
      if (!this.ctx) {
        const c = this.ctx = new (window.AudioContext || window.webkitAudioContext)(), lim = c.createDynamicsCompressor(); // louder, without crackling
        this.out = c.createGain(); this.out.gain.value = 3.2; lim.threshold.value = -12; lim.ratio.value = 8; this.out.connect(lim).connect(c.destination);
      }
      if (this.ctx.state !== 'running') this.ctx.resume();
    } catch {}
  },
  note(f, at = 0, len = .5, vol = .08) { const c = this.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at; o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(this.out); o.start(t); o.stop(t + len); },
  chime() { [659, 784, 988].forEach((f, i) => this.note(f, i * .09)); },
  cry() { const c = this.ctx; if (!c) return; for (let i = 0; i < 4; i++) { const o = c.createOscillator(), v = c.createOscillator(), d = c.createGain(), g = c.createGain(), t = c.currentTime + i * .75; o.type = 'sawtooth'; o.frequency.setValueAtTime(620, t); o.frequency.exponentialRampToValueAtTime(330, t + .65); v.frequency.value = 9; d.gain.value = 28; v.connect(d).connect(o.frequency); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .06); g.gain.exponentialRampToValueAtTime(.0001, t + .7); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1000; o.connect(f).connect(g).connect(this.out); o.start(t); v.start(t); o.stop(t + .72); v.stop(t + .72); } },
  sad() { [440, 370].forEach((f, i) => this.note(f, i * .16)); },
  pop() { this.note(880, 0, .12, .05); },
  song() { [523, 659, 784, 1047, 988, 784, 880, 1047, 1319, 1175, 1047, 1568].forEach((f, i) => this.note(f, i * .3, 1.4, .07)); },
  claps(secs) { const c = this.ctx; if (!c) return; const n = c.sampleRate * .05 | 0; this.snapB ??= (() => { const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 4; return b; })();
    for (let i = 0; i < secs * 38; i++) { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = Math.random() * secs; s.buffer = this.snapB; f.type = 'bandpass'; f.frequency.value = 900 + Math.random() * 1300; f.Q.value = 1.2; g.gain.value = .1 * (1 - t / secs * .7); s.connect(f).connect(g).connect(this.out); s.start(c.currentTime + t); } },
  // a soft music box for the walk, plus the river and footsteps
  bed() { const c = this.ctx; if (!c || this.bedOn) return; this.bedOn = true;
    const n = c.sampleRate * 4 | 0, b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); let v = 0; for (let i = 0; i < n; i++) { v = v * .985 + (Math.random() * 2 - 1) * .03; d[i] = v * Math.min(1, i / 9000, (n - i) / 9000); }
    const s = c.createBufferSource(); this.river = c.createGain(); this.river.gain.value = 0; s.buffer = b; s.loop = true; s.connect(this.river).connect(this.out); s.start(); },
  tune(now, near, quiet) { const c = this.ctx; if (!c) return; this.bed(); this.river.gain.setTargetAtTime(quiet ? .03 : .03 + near * .16, c.currentTime, .6);
    if (quiet || now < (this.nextNote || 0)) return; const i = this.beat = ((this.beat ?? -1) + 1) % 32; this.nextNote = now + 330;
    const chord = [[262, 330, 392, 494], [220, 262, 330, 392], [175, 220, 262, 330], [196, 247, 294, 392]][i >> 3], k = [0, 2, 3, 2, 1, 2, 3, 1][i % 8]; this.note(chord[k] * 2, 0, 1.3, .028); if (i % 8 === 0) this.note(chord[0] / 2, 0, 2.6, .05);
    const song = [659, 0, 784, 0, 988, 0, 880, 784, 659, 0, 0, 523, 659, 0, 0, 0, 698, 0, 659, 0, 523, 0, 587, 659, 587, 0, 0, 494, 587, 0, 0, 0][i]; if (song) this.note(song, 0, .9, .055); },
  step() { const c = this.ctx; if (!c || !this.snapB) return; const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.snapB; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = .22; s.connect(f).connect(g).connect(this.out); s.start(); },
  boom(vol = .16) {
    const c = this.ctx; if (!c) return; const n = c.sampleRate * .7 | 0; this.noise ??= (() => { const b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; return b; })();
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 350 + Math.random() * 500; g.gain.value = vol; s.connect(f).connect(g).connect(this.out); s.start();
  },
};
world.fw.onburst = far => sound.boom(far ? .035 : .16);

/* ---------- panels ---------- */
let panel = '';
function show(name, html, wire) { if (panel === name) return; panel = name; $('ui').innerHTML = html; wire?.($('ui')); } // html is fixed text only; names go in through textContent
const put = (id, text) => { const e = $(id); if (e && e.textContent !== text) e.textContent = text; };
let toastT = 0;
function toast(s, ms = 2600) { $('toast').textContent = s; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => $('toast').hidden = true, ms); }

const seen = { a: -1e9, b: -1e9 }; // who is already playing, for the start screen
function choose() {
  net = connect(ROOM, hear);
  show('choose', `<div class="card"><h2>Who are you?</h2><p id="who"></p><div class="two pad" id="pick"><button data-r="b"></button><button data-r="a"></button></div></div>`, ui => {
    for (const b of ui.querySelectorAll('[data-r]')) { b.textContent = `Play as ${cfg[b.dataset.r]}`; b.onclick = () => { me = b.dataset.r; sound.start(); join(); }; }
    const say = () => { if (me) return clearInterval(timer); const on = ['a', 'b'].filter(k => performance.now() - seen[k] < 4000).map(k => cfg[k]); put('who', on.length > 1 ? `${on.join(' and ')} are already playing.` : on.length ? `${on[0]} is already in the town, waiting.` : 'Pick your character to walk into the town.'); };
    const timer = setInterval(say, 400); say();
  });
}
function join() {
  mine = fresh(me);
  $('na').textContent = cfg.a; $('nb').textContent = cfg.b;
  // if the phone reloads the page mid-game, pick up where we were
  try { const s = JSON.parse(sessionStorage.getItem('river-live')); if (s && s.r === me) { mine = { ...mine, ...s, w: 0 }; view[me] = { x: mine.x, z: mine.z, h: mine.h, w: 0 }; } } catch {}
  world.yaw = mine.h;
  setInterval(() => { try { sessionStorage.setItem('river-live', JSON.stringify(mine)); } catch {} }, 700);
  navigator.wakeLock?.request('screen').catch(() => {});
  world.snap = true;
}
async function invite() { // only he sees this button
  const url = location.href.split('#')[0];
  try { if (navigator.share) return await navigator.share({ text: `${GIRL}, I am waiting for you by the river.`, url }); await navigator.clipboard.writeText(url); toast('Link copied'); } catch (e) { if (e.name !== 'AbortError') toast(url, 9000); }
}
const arrow = a => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="rotate:${a}deg"><path d="M12 19V5M5 12l7-7 7 7"/></svg>`;
function pad() {
  show('pad', `<div class="walk"><button id="inv" hidden></button><p class="hint" id="ph"></p><div class="keys" id="keys"><button class="alt" data-k="up" aria-label="Forward">${arrow(0)}</button><button class="alt" data-k="left" aria-label="Left">${arrow(-90)}</button><button class="alt" data-k="down" aria-label="Back">${arrow(180)}</button><button class="alt" data-k="right" aria-label="Right">${arrow(90)}</button></div></div>`, () => {
    put('inv', `Send ${GIRL} the link`); $('inv').onclick = invite;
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
// Like a third-person game: arrows are relative to the camera, and the camera swings round behind you.
let backing = false;
const spin = a => Math.atan2(Math.sin(a), Math.cos(a));
function walk(dt) {
  const f = press.up - press.down, s = press.right - press.left; mine.w = f || s ? 1 : 0;
  if (mine.w) { backing = f < 0; mine.h = spin(world.yaw + Math.atan2(-s, f)); }
  if (!backing) { const d = spin(mine.h - world.yaw), rate = (mine.w ? 1.5 : 2.6) * dt; world.yaw += Math.max(-rate, Math.min(rate, d * Math.min(1, dt * 5))); }
  if (!mine.w) return;
  const d = dt * SPEED, dx = Math.sin(mine.h), dz = Math.cos(mine.h);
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
function step(dt, now) {
  if (!mine) return;
  if (!other || boy().stage === 'walk') walk(dt); else mine.w = 0;
  view[me] = { x: mine.x, z: mine.z, h: mine.h, w: mine.w };
  townMap();
  sound.snapB || sound.claps(0); sound.tune(now, Math.max(0, 1 - mine.z / 22), !!other && boy().stage !== 'walk'); if (mine.w && now > (sound.foot || 0)) { sound.foot = now + 340; sound.step(); }
  if (!other) { // free to roam before the other phone joins
    pad(); $('inv').hidden = me !== 'a'; put('ph', !net.online() ? 'Connecting…' : me === 'a' ? `${cfg.b} has not joined yet. Have a look around!` : `${cfg.a} is on the way. Have a look around!`);
    return;
  }
  const A = boy(), B = girl(), Q = cfg.q[A.q].ask, replied = B.ans && B.ans[0] === A.q && B.ans[1] === A.n && A.sent;
  if (now - otherAt > 6000) toast(`Waiting for ${cfg[other.r]} to come back…`, 1200);

  // his phone runs the story
  if (me === 'a') {
    if (A.stage === 'walk' && arrived(A) && arrived(B)) { A.stage = 'talk'; A.w = 0; sound.claps(2.5); }
    if (A.stage === 'talk' && replied) {
      const key = A.q + '.' + A.n; if (answeredKey !== key) { answeredKey = key; answeredAt = now; }
      if (now - answeredAt > (B.ans[2] ? 3400 : 4600)) {
        A.sent = 0;
        if (B.ans[2]) { if (A.q === cfg.q.length - 1) A.stage = 'river'; else { A.q++; A.n = 0; } } else A.n++;
      }
    }
  }
  // the flowers come first, once, right after they meet
  if (A.stage !== 'talk') metAt = 0; else metAt ||= A.q || A.n || A.sent ? now - 99e3 : now;
  gift = A.stage === 'walk' ? 0 : A.stage === 'river' ? 99 : (now - metAt) / 1000;
  const kissed = A.stage === 'river' && !!A.k && !!B.k;

  // panels and speech
  let sayA = '', sayB = '', moodA = 'smile', moodB = 'smile', pose = '', shy = 0;
  if (A.stage === 'walk') {
    pad(); $('inv').hidden = true; put('ph', arrived(mine) ? `You are at the meeting spot! ${cfg[other.r]} can come any time.` : arrived(other) ? `${cfg[other.r]} is waiting by the river` : 'Explore, then follow the pink light');
  } else if (A.stage === 'talk') {
    halt();
    if (replied) {
      const yes = B.ans[2]; sayB = yes ? 'Yes!' : 'No!'; moodA = yes ? 'happy' : 'cry'; if (!yes) pose = POSES[A.n % 3]; moodB = 'happy';
      const say = cfg.q[A.q]; sayA = yes ? say.yes : say.no[A.n % say.no.length]; if (yes) { moodB = 'shy'; shy = 1; }
      note(yes ? '' : me === 'a' ? 'Look what she did to you!' : 'Oh no, look what you did!');
    } else if (A.sent) {
      if (A.n) { moodA = 'sad'; pose = 'kneel'; }
      sayA = Q;
      if (me === 'a') note(`${cfg.b} is thinking…`);
      else show('yn' + A.q + '.' + A.n, `<div class="two pad"><button class="alt" id="no">No</button><button id="yes">Yes</button></div>`, () => {
        const reply = v => () => { sound.start(); mine.ans = [A.q, A.n, v]; };
        $('yes').onclick = reply(1); $('no').onclick = reply(0);
      });
    } else if (gift < 4.6) { note(''); if (gift > .4 && gift < 4.2) sayA = FLOWERS; if (gift > 2) moodA = moodB = 'happy';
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
    if (now - kissedAt > 11000 && me === 'a') show('again', `<button class="alt" id="ag">Play again</button>`, () => { $('ag').onclick = () => { mine = fresh('a', epoch()); other = fresh('b', mine.e); view.a = spot('a'); view.b = spot('b'); world.snap = true; kissedAt = 0; answeredKey = ''; world.yaw = mine.h; }; });
    else if (panel !== 'again') note('');
  }
  if (!kissed && me === 'b') kissedAt = 0;
  const showLove = kissedAt && now - kissedAt > 1700;
  if ($('end').hidden === !!showLove) { $('end').hidden = !showLove; $('nm').textContent = cfg.b; $('nt2').textContent = cfg.m; }

  // little reactions, once per change
  const beat = [A.stage, A.q, A.n, A.sent, replied ? B.ans[2] : '-'].join();
  if (beat !== prev) {
    prev = beat;
    if (replied) { if (B.ans[2]) { sound.chime(); sound.claps(2.2); world.boy.hop = 1.1; world.heart(world.headOf(world.boy, .6), 5); world.heart(world.headOf(world.girl, .6), 5); } else { sound.sad(); sound.cry(); } }
    else if (A.sent) sound.pop();
  }
  world.boy.mood = moodA; world.girl.mood = moodB; world.boy.pose = pose; world.girl.shyTo = shy; cheer = replied && B.ans[2] ? 1 : 0; bubble.a = sayA; bubble.b = sayB;

  // smooth the other player between messages
  const o = view[other.r], q = 1 - Math.exp(-dt * 9), lead = other.w ? Math.min(.35, (now - otherAt) / 1000) * SPEED : 0, tx = other.x + Math.sin(other.h) * lead, tz = other.z + Math.cos(other.h) * lead;
  const jump = Math.hypot(tx - o.x, tz - o.z) > 9; o.x += (tx - o.x) * (jump ? 1 : q); o.z += (tz - o.z) * (jump ? 1 : q); o.h = other.h; o.w = other.w;
}
let gift = 0, metAt = 0;
let cheer = 0, place = '';
function townMap() {
  const walking = !other || boy().stage === 'walk'; $('map').hidden = !walking; if (!walking) return;
  for (const k of ['a', 'b']) { const c = $('m' + k), v = view[k]; c.setAttribute('transform', `translate(${(v.x + 52).toFixed(1)} ${(v.z + 8).toFixed(1)}) rotate(${(180 - v.h * 57.296).toFixed(0)})`); c.style.display = k === me || other ? '' : 'none'; }
  const here = PLACES.find(p => Math.hypot(p.x - mine.x, p.z - mine.z) < p.r)?.n || (mine.z < 5.5 ? 'Riverside' : 'The town');
  if (here !== place) put('far', place = here);
}

world.blimp.write(cfg.b, cfg.m);
const sizes = { a: '', b: '' };
function overlay() {
  const s = world.speaker, n = $('bn'), hd = s && s.n.g.position; let on = false; // a passer-by talking to her
  if (s && hd.distanceTo(world.pos) < 26) {
    if (n.textContent !== s.line) { n.textContent = s.line; sound.pop(); }
    const [x, y, ok] = world.toScreen(hd.clone().setY(hd.y + 3.2)); on = ok && x > -30 && x < innerWidth + 30 && y > 0 && y < innerHeight;
    if (on) { n.hidden = false; const w = n.offsetWidth, l = Math.max(10, Math.min(innerWidth - w - 10, x - w / 2)); n.style.transform = `translate(${l}px,${Math.max(112, y - n.offsetHeight - 12)}px)`; n.style.setProperty('--tail', Math.max(24, Math.min(w - 24, x - l)) + 'px'); }
  }
  n.hidden = !on;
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
  // behind the start screen, show both of them by the river
  if (!mine) world.frame(dt, { me: 'a', ...view, stage: 'talk', cheer: 0 });
  else world.frame(dt, { me, ...view, stage: other ? boy().stage : 'walk', kissed: !!kissedAt, cheer, gift, showA: me === 'a' || !!other, showB: me === 'b' || !!other });
  overlay(); requestAnimationFrame(tick);
}
addEventListener('resize', () => world.size());
for (const e of ['touchend', 'click']) addEventListener(e, () => { if (mine) sound.start(); }, { passive: true }); // iPhones pause sound after a call or an app switch
document.addEventListener('gesturestart', e => e.preventDefault());

choose();
requestAnimationFrame(tick);
