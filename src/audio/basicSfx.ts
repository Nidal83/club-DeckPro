/** The five basic effects are synthesized, so they work offline and need no licensed samples. */
export const basicSfx = [
  { id: "airhorn", label: "Air Horn" },
  { id: "siren", label: "Siren" },
  { id: "cheer", label: "Crowd" },
  { id: "scratch", label: "Scratch" },
  { id: "boom", label: "Boom" }
] as const;
export type BasicSfx = (typeof basicSfx)[number]["id"];

const TAU = Math.PI * 2;
const noise = () => Math.random() * 2 - 1;
const saw = (phase: number) => 2 * (phase - Math.floor(phase + 0.5));

/** Two-pole filter with adjustable cutoff. Returns [low, band]. */
const filter = (rate: number) => {
  let low = 0, band = 0;
  return (input: number, cutoff: number, damping: number) => {
    const f = 2 * Math.sin((Math.PI * Math.min(cutoff, rate / 7)) / rate);
    low += f * band;
    band += f * (input - low - damping * band);
    return [low, band];
  };
};

const seconds: Record<BasicSfx, number> = { airhorn: 1.75, siren: 3, cheer: 4, scratch: 0.95, boom: 2.6 };

const synths: Record<BasicSfx, (out: Float32Array, rate: number) => void> = {
  // Three blasts: two short, one long. Detuned stacked saws with a small pitch droop.
  airhorn(out, rate) {
    const voices = [466, 470, 587, 698, 233].map((hz) => ({ hz, phase: Math.random() }));
    const body = filter(rate);
    for (const [start, length] of [[0, 0.16], [0.24, 0.16], [0.48, 1.2]]) {
      for (let i = 0; i < length * rate; i++) {
        const t = i / rate;
        const env = Math.min(1, t / 0.012) * Math.min(1, (length - t) / 0.06);
        const bend = 1 - 0.07 * Math.exp(-t * 45) - (length > 1 ? 0.05 * Math.max(0, t - 0.85) : 0);
        let mix = 0;
        for (const v of voices) { v.phase += (v.hz * bend) / rate; mix += saw(v.phase); }
        const [low, band] = body(Math.tanh(mix * 0.7), 3200, 0.9);
        out[Math.floor(start * rate) + i] += (low + band * 0.5) * env;
      }
    }
  },
  siren(out, rate) {
    let phase = 0;
    const tone = filter(rate);
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      phase += (900 + 420 * Math.sin(TAU * 1.35 * t - Math.PI / 2)) / rate;
      const [low] = tone(Math.tanh(2.2 * Math.sin(TAU * phase)) + 0.35 * saw(phase), 3800, 1);
      out[i] = low * Math.min(1, t / 0.03) * Math.min(1, (seconds.siren - t) / 0.35);
    }
  },
  // Voices, claps and whistles layered into a crowd.
  cheer(out, rate) {
    const roar = filter(rate), air = filter(rate);
    const level = (t: number) => Math.min(1, t / 0.35) * Math.min(1, (seconds.cheer - t) / 1.6);
    let drift = 0;
    for (let i = 0; i < out.length; i++) {
      const t = i / rate, n = noise();
      drift += (noise() - drift) * 0.0006;
      out[i] = (roar(n, 950 + 250 * Math.sin(t * 2.1), 0.7)[1] * 0.55 + air(n, 2400, 1)[1] * 0.2) * level(t) * (1 + drift * 8);
    }
    for (let v = 0; v < 46; v++) {
      const start = Math.random() * 2.4, length = 0.5 + Math.random() * 1.1, hz = 210 + Math.random() * 420;
      const vowel = filter(rate), formant = 700 + Math.random() * 900, wobble = 4 + Math.random() * 3;
      let phase = Math.random();
      for (let i = 0; i < length * rate; i++) {
        const at = Math.floor(start * rate) + i;
        if (at >= out.length) break;
        const t = i / rate;
        phase += (hz * (1 + 0.25 * Math.sin((Math.PI * t) / length) + 0.02 * Math.sin(TAU * wobble * t))) / rate;
        out[at] += vowel(saw(phase), formant, 0.5)[1] * Math.sin((Math.PI * t) / length) * 0.075;
      }
    }
    for (let c = 0; c < 260; c++) {
      const start = Math.floor((0.2 + Math.random() * 3.3) * rate), clap = filter(rate), hz = 1000 + Math.random() * 1300;
      const gain = 0.35 * level(start / rate) * (0.3 + Math.random() * 0.7);
      for (let i = 0; i < 0.03 * rate && start + i < out.length; i++) out[start + i] += clap(noise(), hz, 0.6)[1] * Math.exp(-i / rate / 0.006) * gain;
    }
    for (const [start, from, to] of [[0.7, 1900, 2900], [1.5, 2100, 3200]]) {
      let phase = 0;
      for (let i = 0; i < 0.5 * rate; i++) {
        const t = i / rate / 0.5;
        phase += (from + (to - from) * Math.sin(Math.PI * t)) / rate;
        out[Math.floor(start * rate) + i] += Math.sin(TAU * phase) * Math.sin(Math.PI * t) * 0.09;
      }
    }
  },
  // A record groove dragged back and forth: pitch and level both follow the hand's speed.
  scratch(out, rate) {
    const strokes = [[0, 0.13, 1], [0.14, 0.12, -1], [0.29, 0.09, 1], [0.39, 0.09, -1], [0.5, 0.09, 1], [0.6, 0.3, -1.25]];
    const needle = filter(rate);
    let groove = 0;
    for (const [start, length, force] of strokes) {
      for (let i = 0; i < length * rate; i++) {
        const speed = Math.sin((Math.PI * i) / (length * rate)) * Math.abs(force);
        groove += (speed * (force > 0 ? 1 : 0.8) * 620) / rate;
        const voice = saw(groove) + 0.6 * saw(groove * 1.51) + 0.4 * Math.sin(TAU * groove * 3.02);
        const [low, band] = needle(voice * 0.7 + noise() * 0.6, 500 + speed * 3000, 0.45);
        out[Math.floor(start * rate) + i] += (band + low * 0.3) * Math.min(1, speed * 1.6);
      }
    }
  },
  // Deep falling sub with a blast of closing noise on top.
  boom(out, rate) {
    let phase = 0;
    const blast = filter(rate);
    for (let i = 0; i < out.length; i++) {
      const t = i / rate;
      phase += (38 + 120 * Math.exp(-t * 9)) / rate;
      const sub = Math.tanh(2.4 * Math.sin(TAU * phase)) * Math.exp(-t * 1.7);
      const debris = blast(noise(), 160 + 4200 * Math.exp(-t * 5), 0.9)[0] * Math.exp(-t * 2.4);
      out[i] = (sub * 0.8 + debris * 1.3) * Math.min(1, t / 0.003) * Math.min(1, (seconds.boom - t) / 0.4);
    }
  }
};

export function renderSfx(id: BasicSfx, rate: number) {
  const out = new Float32Array(Math.ceil(seconds[id] * rate));
  synths[id](out, rate);
  // Match loudness by each sound's strongest 0.3 s, then round off the peaks.
  const span = Math.floor(rate * 0.3);
  let sum = 0, loudest = 0;
  for (let i = 0; i < out.length; i++) {
    sum += out[i] ** 2 - (i >= span ? out[i - span] ** 2 : 0);
    loudest = Math.max(loudest, sum);
  }
  const drive = 0.32 / Math.sqrt(loudest / span || 1);
  for (let i = 0; i < out.length; i++) out[i] = 0.92 * Math.tanh(out[i] * drive);
  return out;
}
