// noise bUild V0.1.0 - live noise colours, nature, binaural beats, timer, spectrum.
'use strict';
const VERSION = '0.2.0';
const IS_PHONE = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
const store = { get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };

// norm = loudness match (measured RMS in Chrome so every card at the same slider feels equal)
const COLOURS = [
  { id: 'brown', name: 'Brown', c: '#9a6234', ev: 'popular, anecdotal', evc: '', norm: 1.05, tone: 1200,
    line: 'Deep waterfall rumble. Covers chatter without hiss - the ADHD focus favourite.', hz: '1/f² · −6 dB/oct · energy mostly < 500 Hz' },
  { id: 'pink', name: 'Pink', c: '#f08bb0', ev: 'small studies', evc: 's', norm: 0.92, tone: 12000,
    line: 'Steady rain. Small studies: deeper slow-wave sleep, better next-day memory.', hz: '1/f · −3 dB/oct · equal energy per octave' },
  { id: 'white', name: 'White', c: '#e9e6e1', ev: 'some studies', evc: 's', norm: 0.59, tone: 16000,
    line: 'TV static. Masks everything; helps some ADHD brains focus.', hz: 'flat · 0 dB/oct · 20 Hz – 20 kHz equal' },
  { id: 'grey', name: 'Grey', c: '#9ba1a8', ev: 'clinical use', evc: 's', norm: 0.23, tone: 16000,
    line: 'Shaped to your ear so every pitch sounds equally loud. Used in tinnitus therapy.', hz: 'inverse equal-loudness curve · ~ ISO 226' },
  { id: 'green', name: 'Green', c: '#4fb26e', ev: 'anecdotal', evc: '', norm: 1.43, tone: 6000,
    line: 'Soft middle hum like a forest or a far river. Calm, outdoorsy.', hz: 'band around 500 Hz · the centre of nature sounds' },
  { id: 'blue', name: 'Blue', c: '#4a8cff', ev: 'anecdotal', evc: '', norm: 0.69, tone: 18000,
    line: 'Bright spray hiss. Feels alert; masks squeaks and keyboard clicks.', hz: '+3 dB/oct · energy in the highs' },
  { id: 'violet', name: 'Violet', c: '#a66bff', ev: 'tinnitus relief', evc: 's', norm: 0.47, tone: 20000,
    line: 'Very high fizz. Used against tinnitus - keep it quiet.', hz: '+6 dB/oct · mostly > 5 kHz' },
];
const NATURE = [
  { id: 'rain', name: 'Rain', c: '#5fb3c8', ev: 'masking', evc: '', norm: 1.19, tone: 9000,
    line: 'Endless rain on leaves, random drops. Cosy, hides the room.', hz: 'pink bed > 300 Hz + ~260 drops / s' },
  { id: 'ocean', name: 'Ocean', c: '#2378b8', ev: 'calming', evc: '', norm: 1.45, tone: 3000,
    line: 'Waves every 7–14 s. Breathe with them: in on the rise, out on the fall.', hz: 'brown + pink swell · 0.07–0.14 Hz' },
  { id: 'wind', name: 'Wind', c: '#b9c8d6', ev: 'masking', evc: '', norm: 1.9, tone: 5000,
    line: 'Gusts over a hill, a slow moving whistle. Wide and empty.', hz: 'resonant band drifting 260 – 780 Hz' },
  { id: 'fire', name: 'Fire', c: '#ff7a2f', ev: 'calming', evc: '', norm: 1, tone: 7000,
    line: 'Campfire rumble with crackles. Warm, evening, wind-down.', hz: 'brown bed + ~9 big / 50 small crackles per s' },
];
const BEATS = [
  { id: 'delta', name: 'Delta', f: 2, c: '#5b47a8', ev: 'mixed evidence', evc: 'm', line: 'Deep sleep waves. For falling asleep, not for work.', hz: '0.5 – 4 Hz · beat 2 Hz' },
  { id: 'theta', name: 'Theta', f: 6, c: '#8a63e0', ev: 'mixed evidence', evc: 'm', line: 'Dreamy, meditative, the edge of sleep - loose creative ideas.', hz: '4 – 8 Hz · beat 6 Hz' },
  { id: 'alpha', name: 'Alpha', f: 10, c: '#2fbfa0', ev: 'mixed evidence', evc: 'm', line: 'Relaxed awake. Calm focus, eyes-closed ease.', hz: '8 – 12 Hz · beat 10 Hz' },
  { id: 'beta', name: 'Beta', f: 18, c: '#f2c14e', ev: 'mixed evidence', evc: 'm', line: 'Alert thinking, active work, problem solving.', hz: '13 – 30 Hz · beat 18 Hz' },
  { id: 'gamma', name: 'Gamma', f: 40, c: '#ff4f6d', ev: 'active research', evc: 's', line: 'Sharp attention. 40 Hz is studied at MIT (Alzheimer research).', hz: '30 – 100 Hz · beat 40 Hz' },
];
const PRESETS = [
  { name: 'Deep Focus', set: { brown: [0.8, 700] }, beat: ['beta', 0.18] },
  { name: 'Dark Brown', set: { brown: [0.9, 170] } },
  { name: 'Calm Down', set: { brown: [0.45, 400], ocean: [0.7, 2500] }, beat: ['alpha', 0.18] },
  { name: 'Creative Flow', set: { pink: [0.35, 6000], rain: [0.5, 8000] }, beat: ['theta', 0.15] },
  { name: 'Sleep', set: { brown: [0.6, 220], rain: [0.25, 3500] }, beat: ['delta', 0.12], timer: 90 },
  { name: 'Campfire', set: { fire: [0.65, 7000], wind: [0.3, 3000], brown: [0.25, 300] } },
  { name: 'Tinnitus', set: { grey: [0.55, 16000] } },
];
const TIMERS = [0, 25, 50, 90, 180];
const ALL = [...COLOURS, ...NATURE];
const $ = (id) => document.getElementById(id);

// ---------- state ----------
const S = JSON.parse(store.get('noisebuild') || 'null') || {
  layers: { brown: { on: true, vol: 0.8, tone: 1200 } }, beat: null, beatVol: 0.2, carrier: 180, master: 0.6, width: 1, drift: 0.3, timer: 0,
};
if (S.pocket === undefined) S.pocket = IS_PHONE;
for (const n of ALL) S.layers[n.id] = Object.assign({ on: false, vol: 0.6, tone: n.tone }, S.layers[n.id]);
const save = () => store.set('noisebuild', JSON.stringify(S));

// ---------- audio ----------
let ctx, master, fadeG, analyser, playing = false, ready;
const live = {}; // id -> {node, gain, tone}
let beatNodes = null;
let liveOK = true; // false when worklets are blocked -> pocket loop only

// ---------- shared graph pieces (live context AND offline loop renderer) ----------
function bq(ac, type, freq, gain = 0, Q = 0.707) { const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.gain.value = gain; f.Q.value = Q; return f; }
function layerChain(ac, n, src, dest, g0) {
  let head = src; const chain = (f) => { head.connect(f); head = f; };
  if (n.id === 'grey') { chain(bq(ac, 'lowshelf', 220, 13)); chain(bq(ac, 'peaking', 3400, -9, 0.9)); chain(bq(ac, 'highshelf', 11000, 5)); }
  if (n.id === 'green') chain(bq(ac, 'bandpass', 500, 0, 0.55));
  if (n.id === 'rain') chain(bq(ac, 'highpass', 300));
  if (n.id === 'fire') chain(bq(ac, 'lowshelf', 150, 3));
  const tone = bq(ac, 'lowpass', S.layers[n.id].tone, 0, 0.5);
  const gain = ac.createGain(); gain.gain.value = g0;
  chain(tone); chain(gain); gain.connect(dest);
  return { gain, tone };
}
function limiter(ac) { // safety: never clips when many layers stack
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -6; lim.knee.value = 6; lim.ratio.value = 12; lim.attack.value = 0.01; lim.release.value = 0.3;
  return lim;
}

async function boot() {
  if (ready) return ready;
  ready = (async () => {
    ctx = new AudioContext({ latencyHint: 'playback' });
    try {
      await ctx.audioWorklet.addModule('noise-core.js?v=' + VERSION);
      await ctx.audioWorklet.addModule('noise-worklet.js?v=' + VERSION);
    } catch (e) { liveOK = false; S.pocket = true; refresh(); }
    master = ctx.createGain(); master.gain.value = S.master * S.master;
    fadeG = ctx.createGain(); fadeG.gain.value = 0;
    const lim = limiter(ctx);
    analyser = ctx.createAnalyser(); analyser.fftSize = 8192; analyser.smoothingTimeConstant = 0.86;
    master.connect(fadeG); fadeG.connect(lim); lim.connect(analyser); analyser.connect(ctx.destination);
  })();
  return ready;
}

function makeLayer(n) {
  const node = new AudioWorkletNode(ctx, 'noise-gen', { numberOfInputs: 0, outputChannelCount: [2], processorOptions: { type: n.id } });
  node.port.postMessage({ width: S.width, drift: S.drift });
  return Object.assign({ node }, layerChain(ctx, n, node, master, 0));
}

const vol = (n) => { const l = S.layers[n.id]; return l.on ? l.vol * l.vol * (n.norm || 1) * 1.4 : 0; };
const beatGain = () => S.beatVol * S.beatVol * 0.35;

function syncLayer(n) {
  if (S.pocket) return pocketDirty();
  if (!ctx || !liveOK) return;
  const l = S.layers[n.id];
  let x = live[n.id];
  if (l.on && !x) x = live[n.id] = makeLayer(n);
  if (!x) return;
  const t = ctx.currentTime;
  x.gain.gain.cancelScheduledValues(t); x.gain.gain.setTargetAtTime(vol(n), t, 0.25);
  x.tone.frequency.setTargetAtTime(l.tone, t, 0.08);
  if (!l.on) { // free CPU after fade
    clearTimeout(x.kill);
    x.kill = setTimeout(() => { if (!S.layers[n.id].on && live[n.id] === x) killLayer(n.id); }, 1800);
  } else clearTimeout(x.kill);
}
function killLayer(id) { const x = live[id]; if (!x) return; x.node.port.postMessage({ stop: true }); x.gain.disconnect(); delete live[id]; }

function syncBeat() {
  if (S.pocket) return pocketDirty();
  if (!ctx) return;
  const b = BEATS.find((b) => b.id === S.beat);
  const t = ctx.currentTime;
  if (beatNodes && (!b || beatNodes.id !== b.id)) {
    const old = beatNodes; beatNodes = null;
    old.g.gain.setTargetAtTime(0, t, 0.3); setTimeout(() => { old.l.stop(); old.r.stop(); old.g.disconnect(); }, 2000);
  }
  if (!b) return;
  if (!beatNodes) {
    const g = ctx.createGain(); g.gain.value = 0;
    const merge = ctx.createChannelMerger(2);
    const l = ctx.createOscillator(), r = ctx.createOscillator();
    l.connect(merge, 0, 0); r.connect(merge, 0, 1); merge.connect(g); g.connect(master);
    l.start(); r.start(); beatNodes = { id: b.id, g, l, r };
  }
  beatNodes.l.frequency.setTargetAtTime(S.carrier - b.f / 2, t, 0.05);
  beatNodes.r.frequency.setTargetAtTime(S.carrier + b.f / 2, t, 0.05);
  beatNodes.g.gain.setTargetAtTime(beatGain(), t, 0.3);
}

function syncAll() { ALL.forEach(syncLayer); syncBeat(); }

// ---------- POCKET MODE: screen-off playback ----------
// Phones suspend live Web Audio when the screen turns off, but keep playing a normal <audio> file.
// So the mix is rendered offline into a seamless loop (WAV) and played like a song: lock-screen controls, screen off OK.
const LOOP = 75, XF = 4, PSR = 44100;
let curEl = null, renderSeq = 0, dirtyT = 0, rendering = false;
function pocketDirty() { if (!playing || !S.pocket) return; clearTimeout(dirtyT); dirtyT = setTimeout(pocketRender, 700); }

async function renderLoop() {
  const len = (LOOP + XF) * PSR;
  const oc = new OfflineAudioContext(2, len, PSR);
  const lim = limiter(oc), pre = oc.createGain(); pre.gain.value = 0.5; pre.connect(lim); lim.connect(oc.destination); // headroom: compressor adds makeup gain
  for (const n of ALL) {
    if (!S.layers[n.id].on) continue;
    const buf = oc.createBuffer(2, len, PSR), core = new NoiseCore(n.id, PSR);
    core.width = S.width; core.drift = S.drift;
    core.fill(buf.getChannelData(0), buf.getChannelData(1), len);
    const src = oc.createBufferSource(); src.buffer = buf;
    layerChain(oc, n, src, pre, vol(n)); src.start();
  }
  const b = BEATS.find((x) => x.id === S.beat);
  if (b) { // integer Hz on both ears -> exactly in phase again after LOOP s = no click at the seam
    const g = oc.createGain(); g.gain.value = beatGain(); const m = oc.createChannelMerger(2);
    for (const [ch, f] of [[0, S.carrier - b.f / 2], [1, S.carrier + b.f / 2]]) { const o = oc.createOscillator(); o.frequency.value = Math.round(f); o.connect(m, 0, ch); o.start(); }
    m.connect(g); g.connect(pre);
  }
  const out = await oc.startRendering();
  const N = LOOP * PSR, X = XF * PSR, ch = [out.getChannelData(0), out.getChannelData(1)];
  for (const d of ch) for (let i = 0; i < X; i++) { const a = (i / X) * Math.PI / 2; d[i] = d[i] * Math.sin(a) + d[N + i] * Math.cos(a); }
  let pk = 0; for (const d of ch) for (let i = 0; i < N; i++) pk = Math.max(pk, Math.abs(d[i]));
  const k = pk > 0.95 ? 0.95 / pk : 1; // never clip
  // 16-bit stereo WAV
  const ab = new ArrayBuffer(44 + N * 4), v = new DataView(ab);
  const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
  w(0, 'RIFF'); v.setUint32(4, 36 + N * 4, true); w(8, 'WAVEfmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, PSR, true); v.setUint32(28, PSR * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true); w(36, 'data'); v.setUint32(40, N * 4, true);
  const pcm = new Int16Array(ab, 44);
  for (let i = 0; i < N; i++) for (let c = 0; c < 2; c++) { pcm[i * 2 + c] = Math.max(-1, Math.min(1, ch[c][i] * k)) * 32767; }
  return URL.createObjectURL(new Blob([ab], { type: 'audio/wav' }));
}

function fadeEl(el, to, sec, done) {
  const from = el.volume, t0 = performance.now();
  clearInterval(el._f);
  el._f = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / (sec * 1000)); el.volume = Math.max(0, Math.min(1, from + (to - from) * k)); if (k >= 1) { clearInterval(el._f); done && done(); } }, 50);
}
const pocketVol = () => Math.min(1, S.master * S.master * 2);

async function pocketRender() {
  const seq = ++renderSeq; rendering = true; updateHead();
  const anyOn = ALL.some((n) => S.layers[n.id].on) || S.beat;
  const url = anyOn ? await renderLoop() : null;
  if (seq !== renderSeq) { url && URL.revokeObjectURL(url); return; } // a newer change won
  rendering = false;
  const old = curEl; curEl = null;
  if (old) fadeEl(old, 0, 1.5, () => { old.pause(); URL.revokeObjectURL(old.src); });
  if (url && playing) {
    const el = new Audio(url); el.loop = true; el.volume = 0; curEl = el;
    try { await el.play(); } catch (e) { $('nowmix').textContent = 'tap play again'; }
    fadeEl(el, pocketVol(), old ? 1.5 : 2.5);
  }
  setMedia(); updateHead();
}

function setMedia() {
  if (!('mediaSession' in navigator)) return;
  const names = ALL.filter((n) => S.layers[n.id].on).map((n) => n.name);
  const bt = BEATS.find((x) => x.id === S.beat); if (bt) names.push(bt.name);
  try {
    navigator.mediaSession.metadata = new MediaMetadata({ title: names.join(' + ') || 'noise bUild', artist: 'noise bUild' });
    navigator.mediaSession.playbackState = playing ? 'playing' : 'paused';
  } catch (e) {}
}

async function play(on = !playing) {
  playing = on;
  $('ico').innerHTML = on ? '<path d="M6 4h4v16H6zM14 4h4v16h-4z"/>' : '<path d="M7 4l13 8-13 8z"/>';
  if (on) startClock();
  if (S.pocket) {
    if (on) { if (curEl) { curEl.play(); fadeEl(curEl, pocketVol(), 1.5); } else pocketRender(); }
    else if (curEl) { const el = curEl; fadeEl(el, 0, 0.6, () => el.pause()); }
  } else {
    await boot();
    if (ctx.state !== 'running') await ctx.resume();
    if (!liveOK) return play(on); // switched to pocket in boot
    const t = ctx.currentTime;
    fadeG.gain.cancelScheduledValues(t); fadeG.gain.setValueAtTime(fadeG.gain.value, t);
    if (on) { syncAll(); fadeG.gain.linearRampToValueAtTime(1, t + 2.5); }
    else fadeG.gain.linearRampToValueAtTime(0, t + 0.6);
  }
  setMedia(); updateHead();
}

function setPocket(on) {
  if (S.pocket === on) return;
  const was = playing;
  if (was) { // stop the current engine quietly
    if (S.pocket && curEl) { const el = curEl; curEl = null; fadeEl(el, 0, 0.6, () => { el.pause(); URL.revokeObjectURL(el.src); }); }
    if (!S.pocket && ctx) { const t = ctx.currentTime; fadeG.gain.cancelScheduledValues(t); fadeG.gain.setTargetAtTime(0, t, 0.15); setTimeout(() => { Object.keys(live).forEach(killLayer); }, 700); }
  }
  S.pocket = on; save(); refresh(); playing = false;
  if (was) setTimeout(() => play(true), on ? 0 : 750);
}

// ---------- timer + stats ----------
let endAt = 0, sessStart = 0, sessAcc = 0, fadeStarted = false;
function startClock() { sessStart = performance.now(); fadeStarted = false; if (S.timer) endAt = Date.now() + S.timer * 60000; else endAt = 0; }
function todayKey() { return 'nb_today_' + new Date().toISOString().slice(0, 10); }
setInterval(() => {
  if (!playing) return;
  const k = todayKey(); store.set(k, (+store.get(k) || 0) + 1);
  sessAcc++;
  if (endAt) {
    const left = endAt - Date.now();
    if (left <= 60000 && !fadeStarted && S.pocket && curEl) { fadeStarted = true; fadeEl(curEl, 0, Math.max(1, left / 1000)); }
    if (left <= 60000 && !fadeStarted && ctx) { fadeStarted = true; const t = ctx.currentTime; fadeG.gain.cancelScheduledValues(t); fadeG.gain.setValueAtTime(fadeG.gain.value, t); fadeG.gain.linearRampToValueAtTime(0, t + Math.max(1, left / 1000)); }
    if (left <= 0) { play(false); endAt = 0; }
  }
  updateHead();
}, 1000);
const fmt = (s) => { s = Math.max(0, Math.round(s)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(x).padStart(2, '0'); };

function mixColour() {
  let r = 0, g = 0, b = 0, w = 0;
  const add = (hex, k) => { r += parseInt(hex.slice(1, 3), 16) * k; g += parseInt(hex.slice(3, 5), 16) * k; b += parseInt(hex.slice(5, 7), 16) * k; w += k; };
  for (const n of ALL) if (S.layers[n.id].on) add(n.c, S.layers[n.id].vol + 0.05);
  const bt = BEATS.find((x) => x.id === S.beat); if (bt) add(bt.c, S.beatVol * 0.6);
  if (!w) return '#6b6560';
  return '#' + [r, g, b].map((v) => Math.round(v / w).toString(16).padStart(2, '0')).join('');
}
function updateHead() {
  const names = ALL.filter((n) => S.layers[n.id].on).map((n) => n.name);
  const bt = BEATS.find((x) => x.id === S.beat); if (bt) names.push(bt.name + ' ' + bt.f + ' Hz');
  $('nowmix').textContent = (rendering && playing ? 'mixing loop… ' : '') + (names.join(' + ') || 'nothing');
  $('pocket').classList.toggle('sel', !!S.pocket); $('pocket').textContent = S.pocket ? 'screen-off mode: on' : 'screen-off mode: off';
  $('sess').textContent = fmt(sessAcc);
  $('today').textContent = Math.floor((+store.get(todayKey()) || 0) / 60) + ' min';
  $('left').textContent = endAt ? fmt((endAt - Date.now()) / 1000) : (S.timer ? S.timer + ' min' : '∞');
  const c = mixColour(); document.documentElement.style.setProperty('--mix', c);
  document.title = (playing ? '▶ ' : '') + (names[0] ? names.join(' + ') + ' · ' : '') + 'noise bUild';
}

// ---------- UI ----------
function card(n, beat) {
  const el = document.createElement('div');
  el.className = 'card'; el.style.setProperty('--c', n.c); el.dataset.id = n.id;
  el.innerHTML = `<div class="top"><div class="sw"></div><div class="name">${n.name}</div><div class="ev ${n.evc}">${n.ev}</div></div>
    <div class="line">${n.line}</div><div class="hz">${n.hz}</div>
    <div class="ctl"><label>volume<input type="range" class="v" min="0" max="1" step="0.01"></label>${beat ? '' : '<label>tone<input type="range" class="t" min="0" max="1" step="0.001"></label>'}</div>`;
  el.querySelectorAll('input').forEach((i) => { i.addEventListener('click', (e) => e.stopPropagation()); i.addEventListener('pointerdown', (e) => e.stopPropagation()); });
  const v = el.querySelector('.v'), t = el.querySelector('.t');
  const toTone = (x) => 60 * Math.pow(20000 / 60, x), fromTone = (f) => Math.log(f / 60) / Math.log(20000 / 60);
  if (beat) {
    v.value = S.beatVol;
    v.oninput = () => { S.beatVol = +v.value; syncBeat(); save(); updateHead(); };
    el.onclick = () => { S.beat = S.beat === n.id ? null : n.id; refresh(); syncBeat(); save(); if (!playing && S.beat) play(true); };
  } else {
    const l = S.layers[n.id]; v.value = l.vol; t.value = fromTone(l.tone);
    v.oninput = () => { l.vol = +v.value; syncLayer(n); save(); updateHead(); };
    t.oninput = () => { l.tone = toTone(+t.value); syncLayer(n); save(); };
    el.onclick = () => { l.on = !l.on; refresh(); syncLayer(n); save(); if (!playing && l.on) play(true); };
  }
  return el;
}
function refresh() {
  document.querySelectorAll('.card').forEach((el) => {
    const id = el.dataset.id, isBeat = BEATS.some((b) => b.id === id);
    el.classList.toggle('on', isBeat ? S.beat === id : S.layers[id].on);
    if (!isBeat) { const l = S.layers[id]; el.querySelector('.v').value = l.vol; el.querySelector('.t').value = Math.log(l.tone / 60) / Math.log(20000 / 60); }
    else el.querySelector('.v').value = S.beatVol;
  });
  document.querySelectorAll('#timers button').forEach((b) => b.classList.toggle('sel', +b.dataset.m === S.timer));
  updateHead();
}
function applyPreset(p) {
  for (const n of ALL) S.layers[n.id].on = false;
  for (const [id, [v, tone]] of Object.entries(p.set)) Object.assign(S.layers[id], { on: true, vol: v, tone });
  S.beat = p.beat ? p.beat[0] : null; if (p.beat) S.beatVol = p.beat[1] * 2.2;
  if (p.timer) S.timer = p.timer;
  save(); refresh();
  if (playing) { syncAll(); if (p.timer) startClock(); } else play(true);
}

COLOURS.forEach((n) => $('colours').appendChild(card(n)));
NATURE.forEach((n) => $('nature').appendChild(card(n)));
BEATS.forEach((n) => $('beats').appendChild(card(n, true)));
PRESETS.forEach((p, i) => {
  const b = document.createElement('button'); b.className = 'preset'; b.title = 'key ' + (i + 1);
  const cols = Object.keys(p.set).map((id) => ALL.find((n) => n.id === id).c).concat(p.beat ? [BEATS.find((x) => x.id === p.beat[0]).c] : []);
  b.innerHTML = `<span class="dots">${cols.map((c) => `<i style="background:${c}"></i>`).join('')}</span>${p.name}`;
  b.onclick = () => applyPreset(p); $('presets').appendChild(b);
});
TIMERS.forEach((m) => {
  const b = document.createElement('button'); b.dataset.m = m; b.textContent = m ? (m >= 60 ? (m / 60 % 1 ? m + ' min' : m / 60 + ' h') : m + ' min') : '∞ endless';
  b.onclick = () => { S.timer = m; save(); if (playing) startClock(); refresh(); }; $('timers').appendChild(b);
});

const bindRange = (id, fn) => { const i = $(id); i.value = S[id]; i.oninput = () => { S[id] = +i.value; fn(); save(); }; };
bindRange('master', () => { if (curEl) fadeEl(curEl, pocketVol(), 0.1); if (master) master.gain.setTargetAtTime(S.master * S.master, ctx.currentTime, 0.05); });
bindRange('width', () => (pocketDirty(), Object.values(live).forEach((x) => x.node.port.postMessage({ width: S.width }))));
bindRange('drift', () => (pocketDirty(), Object.values(live).forEach((x) => x.node.port.postMessage({ drift: S.drift }))));
bindRange('carrier', () => { $('carrierv').textContent = S.carrier + ' Hz'; syncBeat(); });
$('carrierv').textContent = S.carrier + ' Hz';
$('play').onclick = () => play();
$('pocket').onclick = () => setPocket(!S.pocket);
addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT' && e.key !== ' ') return;
  if (e.key === ' ') { e.preventDefault(); play(); }
  else if (e.key >= '1' && e.key <= String(PRESETS.length)) applyPreset(PRESETS[+e.key - 1]);
  else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); S.master = Math.min(1, Math.max(0, S.master + (e.key === 'ArrowUp' ? 0.05 : -0.05))); $('master').value = S.master; $('master').oninput(); }
});
if ('mediaSession' in navigator) {
  navigator.mediaSession.setActionHandler('play', () => play(true));
  navigator.mediaSession.setActionHandler('pause', () => play(false));
}
refresh();

// ---------- spectrum background ----------
const cv = $('bg'), g2 = cv.getContext('2d');
let buf, smooth;
function draw() {
  requestAnimationFrame(draw);
  const W = cv.width = innerWidth * devicePixelRatio, H = cv.height = innerHeight * devicePixelRatio;
  const col = getComputedStyle(document.documentElement).getPropertyValue('--mix').trim() || '#8b5a2b';
  const t = performance.now() / 1000;
  // slow breathing glow
  const br = 0.5 + 0.5 * Math.sin(t * 2 * Math.PI / 10);
  const grd = g2.createRadialGradient(W * 0.5, H * 1.05, 0, W * 0.5, H * 1.05, H * (0.8 + 0.15 * br));
  grd.addColorStop(0, col + (playing ? '55' : '22')); grd.addColorStop(1, col + '00');
  g2.fillStyle = grd; g2.fillRect(0, 0, W, H);
  if (!analyser || S.pocket) return;
  const N = analyser.frequencyBinCount; if (!buf) { buf = new Float32Array(N); smooth = new Float32Array(240).fill(-120); }
  analyser.getFloatFrequencyData(buf);
  const ny = ctx.sampleRate / 2, P = 240;
  g2.beginPath(); g2.moveTo(0, H);
  for (let i = 0; i < P; i++) {
    const f = 20 * Math.pow(1000, i / (P - 1)), k = Math.min(N - 1, Math.round(f / ny * N));
    let db = buf[k]; if (!isFinite(db)) db = -140;
    smooth[i] += (db - smooth[i]) * 0.12;
    const y = H - Math.max(0, (smooth[i] + 120) / 95) * H * 0.55;
    g2.lineTo(i / (P - 1) * W, y);
  }
  g2.lineTo(W, H); g2.closePath();
  const lg = g2.createLinearGradient(0, H * 0.4, 0, H); lg.addColorStop(0, col + '66'); lg.addColorStop(1, col + '05');
  g2.fillStyle = lg; g2.fill();
  g2.strokeStyle = col + 'aa'; g2.lineWidth = 1.5 * devicePixelRatio; g2.stroke();
  g2.fillStyle = 'rgba(255,255,255,.28)'; g2.font = 10 * devicePixelRatio + 'px ui-monospace,Consolas,monospace';
  for (const f of [50, 100, 500, 1000, 5000, 10000]) { const x = Math.log(f / 20) / Math.log(1000) * W; g2.fillText(f >= 1000 ? f / 1000 + 'k' : f, x + 3, H - 6 * devicePixelRatio); }
}
draw();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
