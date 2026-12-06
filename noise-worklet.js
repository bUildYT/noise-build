// noise bUild - live worklet wrapper (load noise-core.js into the worklet scope first)
class NoiseGen extends AudioWorkletProcessor {
  constructor(o) {
    super();
    this.g = new globalThis.NoiseCore((o.processorOptions && o.processorOptions.type) || 'white', sampleRate);
    this.on = true;
    this.port.onmessage = (e) => { const d = e.data; if ('width' in d) this.g.width = d.width; if ('drift' in d) this.g.drift = d.drift; if (d.stop) this.on = false; };
  }
  process(_in, outputs) {
    const out = outputs[0]; if (!out || !out[0]) return this.on;
    this.g.fill(out[0], out[1] || out[0], out[0].length);
    return this.on;
  }
}
registerProcessor('noise-gen', NoiseGen);
