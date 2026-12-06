// noise bUild - generator core (plain JS: used by the live worklet AND by the phone loop renderer). Endless, never loops (no seams like a 3 h YouTube file).
// One processor per layer, 2 independent channels (stereo = decorrelated = wider, calmer).
const TAU = Math.PI * 2;

function chan() {
  return { b0: 0, b1: 0, b2: 0, b3: 0, b4: 0, b5: 0, b6: 0, br: 0, br2: 0, lastW: 0, lastP: 0,
    low: 0, band: 0, dropEnv: 0, dropLp: 0, dropHp: 0, crk: 0, crkLp: 0 };
}

class NoiseCore {
  constructor(type, sr) {
    this.type = type || 'white'; this.sr = sr;
    this.c = [chan(), chan()];
    this.width = 1; this.drift = 0; this.on = true;
    // slow shared motions (ocean swell, wind gusts, "alive" drift)
    this.ph = Math.random() * TAU; this.per = 9; this.walk = 0; this.walkV = 0;
    this.fc = 450; this.gust = 0.6; this.dr = 0; this.drT = 0;
  }

  pink(s, w) { // Paul Kellet's refined filter, 1/f, -3 dB/oct
    s.b0 = 0.99886 * s.b0 + w * 0.0555179; s.b1 = 0.99332 * s.b1 + w * 0.0750759;
    s.b2 = 0.96900 * s.b2 + w * 0.1538520; s.b3 = 0.86650 * s.b3 + w * 0.3104856;
    s.b4 = 0.55000 * s.b4 + w * 0.5329522; s.b5 = -0.7616 * s.b5 - w * 0.0168980;
    const p = s.b0 + s.b1 + s.b2 + s.b3 + s.b4 + s.b5 + s.b6 + w * 0.5362; s.b6 = w * 0.115926;
    return p * 0.11;
  }
  brown(s, w) { // leaky integrator, 1/f^2, -6 dB/oct
    s.br = (s.br + 0.02 * w) / 1.02; return s.br * 3.5;
  }

  fill(L, Rt, n) { // write n stereo samples
    const out = [L, Rt], t = this.type, R = this.sr;
    for (let i = 0; i < n; i++) {
      // shared slow motions (once per sample, both ears)
      this.ph += TAU / (this.per * R);
      if (this.ph > TAU) { this.ph -= TAU; this.per = 7 + Math.random() * 7; }
      this.walkV += (Math.random() - 0.5) * 2e-6; this.walkV *= 0.9995; this.walk += this.walkV;
      if (this.walk > 1) { this.walk = 1; this.walkV = -Math.abs(this.walkV); } if (this.walk < -1) { this.walk = -1; this.walkV = Math.abs(this.walkV); }
      if (--this.drT <= 0) { this.drT = R * (3 + Math.random() * 5); this.drTarget = Math.random() * 2 - 1; }
      this.dr += ((this.drTarget || 0) - this.dr) * (1 / (R * 2.5));
      const alive = 1 + this.drift * 0.35 * this.dr;
      const swell = Math.pow(0.5 - 0.5 * Math.cos(this.ph), 1.6); // ocean
      const vals = [0, 0];
      for (let ch = 0; ch < 2; ch++) {
        const s = this.c[ch], w = Math.random() * 2 - 1; let v = 0;
        switch (t) {
          case 'white': v = w * 0.32; break;
          case 'pink': v = this.pink(s, w); break;
          case 'brown': v = this.brown(s, w); break;
          case 'grey': v = this.pink(s, w); break; // ear-curve EQ done in graph
          case 'green': v = w * 0.9; break;        // 500 Hz band done in graph
          case 'blue': { const p = this.pink(s, w); v = (p - s.lastP) * 1.3; s.lastP = p; break; }
          case 'violet': v = (w - s.lastW) * 0.22; s.lastW = w; break;
          case 'rain': {
            v = this.pink(s, w) * 0.33;
            if (Math.random() < 260 / R) { s.dropEnv = 0.25 + Math.random() * 0.9; s.dropK = 0.9975 - Math.random() * 0.006; }
            s.dropEnv *= s.dropK || 0.998; s.dropHp = w - s.dropLp; s.dropLp += 0.35 * (w - s.dropLp);
            v += s.dropHp * s.dropEnv * 0.55; break;
          }
          case 'ocean': {
            const b = this.brown(s, w), p = this.pink(s, w);
            v = b * (0.35 + 0.65 * swell) + p * swell * swell * 0.55; break;
          }
          case 'wind': {
            const fc = 260 + 520 * (0.5 + 0.5 * this.walk), f = 2 * Math.sin(Math.PI * fc / R), q = 0.35;
            s.low += f * s.band; const hi = w - s.low - q * s.band; s.band += f * hi;
            const g = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * this.walk, 1.5);
            v = s.band * g * 0.5 + this.brown(s, w) * 0.35; break;
          }
          case 'fire': {
            v = this.brown(s, w) * 0.7;
            if (Math.random() < 9 / R) s.crk = 0.4 + Math.random() * 1.1;
            if (Math.random() < 50 / R) s.crk = Math.max(s.crk, 0.1 + Math.random() * 0.25);
            s.crk *= 0.993; const hp = w - s.crkLp; s.crkLp += 0.5 * (w - s.crkLp);
            v += hp * s.crk * 0.8; break;
          }
        }
        vals[ch] = v * alive;
      }
      const m = (vals[0] + vals[1]) * 0.5, wd = this.width;
      out[0][i] = m + (vals[0] - m) * wd;
      if (out[1]) out[1][i] = m + (vals[1] - m) * wd;
    }
  }
}
globalThis.NoiseCore = NoiseCore;
