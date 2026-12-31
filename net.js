// Live link between the two phones: a tiny MQTT 3.1.1 client over secure WebSockets.
// Both phones join the same random channel on several free public relays at once,
// so the game keeps going if one relay is down. Only positions and yes/no taps are sent.
const RELAYS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
  'wss://test.mosquitto.org:8081/mqtt',
];
const enc = new TextEncoder(), dec = new TextDecoder();
const str = s => { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; };
const packet = (type, body) => {
  let n = body.length; const len = [];
  do { let d = n % 128; n = n >> 7; if (n) d |= 128; len.push(d); } while (n);
  return new Uint8Array([type, ...len, ...body]);
};

class Relay {
  constructor(url, topic, onText) {
    Object.assign(this, { url, topic, onText, ready: false, buf: new Uint8Array(0), wait: 800 });
    this.open();
  }
  open() {
    clearTimeout(this.retry);
    this.ready = false; this.buf = new Uint8Array(0); this.heard = Date.now();
    let ws;
    try { ws = new WebSocket(this.url, 'mqtt'); } catch { return this.again(); }
    this.ws = ws; ws.binaryType = 'arraybuffer';
    ws.onopen = () => {
      const id = 'c' + Math.random().toString(36).slice(2, 14);
      ws.send(packet(0x10, [...str('MQTT'), 4, 2, 0, 30, ...str(id)]));
    };
    ws.onmessage = e => { if (this.ws === ws) this.feed(new Uint8Array(e.data)); };
    ws.onclose = () => { if (this.ws === ws) this.again(); };
    ws.onerror = () => {};
  }
  again() {
    this.ready = false; this.ws = null;
    clearTimeout(this.retry);
    this.retry = setTimeout(() => this.open(), this.wait);
    this.wait = Math.min(this.wait * 1.7, 8000);
  }
  reset() { // drop a dead socket and dial again now
    const ws = this.ws; this.ws = null; this.wait = 800;
    try { ws && ws.close(); } catch {}
    this.open();
  }
  feed(chunk) {
    this.heard = Date.now();
    const b = new Uint8Array(this.buf.length + chunk.length);
    b.set(this.buf); b.set(chunk, this.buf.length); this.buf = b;
    for (;;) {
      const d = this.buf; if (d.length < 2) return;
      let len = 0, mul = 1, i = 1, byte;
      do { if (i >= d.length) return; byte = d[i++]; len += (byte & 127) * mul; mul *= 128; } while (byte & 128);
      if (d.length < i + len) return;
      const body = d.slice(i, i + len), type = d[0] >> 4;
      this.buf = d.slice(i + len);
      if (type === 2) {
        if (body[1] !== 0) { this.ws.close(); return; }
        this.ws.send(packet(0x82, [0, 1, ...str(this.topic), 0]));
      } else if (type === 9) { this.ready = true; this.wait = 800; }
      else if (type === 3) {
        const tl = body[0] * 256 + body[1];
        this.onText(dec.decode(body.slice(2 + tl)));
      }
    }
  }
  send(text) {
    if (this.ready && this.ws.readyState === 1 && this.ws.bufferedAmount < 8000)
      this.ws.send(packet(0x30, [...str(this.topic), ...enc.encode(text)]));
  }
}

// Inside a Claude preview page outside connections are blocked, so use its own live room instead.
function previewRoom(onState) {
  let live = null;
  window.claude.use('room').then(room => {
    if (!room) return;
    live = room;
    room.onPeers(({ peers }) => { for (const p of peers) if (!p.sameTab && p.presence.s && typeof p.presence.s === 'object') onState(p.presence.s); }, () => { live = null; });
  }).catch(() => {});
  return { send: s => { live?.presence({ s }).catch(() => {}); }, online: () => !!live && live.connected() };
}

export function connect(room, onState) {
  if (window.claude?.use) return previewRoom(onState);
  const topic = 'l-road-27/' + room;
  const handle = text => {
    if (text.length > 1000) return;
    let m; try { m = JSON.parse(text); } catch { return; }
    if (m && typeof m === 'object') onState(m);
  };
  const relays = RELAYS.map(u => new Relay(u, topic, handle));
  // We hear our own messages back, so silence means the socket has died.
  setInterval(() => relays.forEach(r => { if (r.ws && Date.now() - r.heard > 9000) r.reset(); }), 2000);
  const wake = () => { if (!document.hidden) relays.forEach(r => { if (!r.ready || Date.now() - r.heard > 2500) r.reset(); }); };
  document.addEventListener('visibilitychange', wake);
  addEventListener('online', wake);
  return {
    send: s => { const t = JSON.stringify(s); relays.forEach(r => r.send(t)); },
    online: () => relays.some(r => r.ready),
  };
}
