// Música chiptune generada en tiempo real con WebAudio (sin archivos de audio).
//
// Cada pista se define por su tonalidad, escala, progresión de acordes, tempo e instrumentos.
// La melodía se compone una sola vez a partir de una semilla (siempre suena igual):
// tres motivos de 2 compases (A, B y C) que siguen los acordes, con cadencia al final de cada frase.
// Forma: 16 compases en bucle (≈ 25-30 s):  A A' B B'  ·  A* A*' C C'
//   la segunda mitad varía para que el bucle no canse: A* es A con adornos (notas de paso en
//   semicorcheas), C es un motivo nuevo, el bajo se mueve más, la batería se anima y, en el último
//   tramo, entra un arpegio aunque la pista no lo tenga.
// Un planificador mira ~150 ms hacia delante y programa las notas en el reloj del AudioContext.
import { ac, musicOut } from './Sfx';

type Drums = 0 | 1 | 2 | 3;   // 0 sin batería · 1 suave · 2 normal · 3 intensa
interface TrackDef {
  bpm: number;
  /** Tónica (MIDI) */
  root: number;
  scale: number[];
  /** Grados (0 = tónica) de los 4 acordes, uno por compás */
  prog: number[];
  lead: OscillatorType;
  bass: OscillatorType;
  drums: Drums;
  seed: number;
  /** Arpegio de semicorcheas suave */
  arp?: boolean;
  /** Colchón de acordes largo (temas tranquilos) */
  pad?: boolean;
  /** Probabilidad de nota en cada corchea de la melodía */
  density?: number;
}

const MAJOR = [0, 2, 4, 5, 7, 9, 11], MINOR = [0, 2, 3, 5, 7, 8, 10], DORIAN = [0, 2, 3, 5, 7, 9, 10];
const MIXO = [0, 2, 4, 5, 7, 9, 10], LYDIAN = [0, 2, 4, 6, 7, 9, 11];
const PHRYG_DOM = [0, 1, 4, 5, 7, 8, 10], HARM_MINOR = [0, 2, 3, 5, 7, 8, 11];

/** Pistas: título, mapa, una por temática de mundo / tipo de reto, y jefe. */
// Tempos revisados 2026-11-29 (≈ +15 %): las pistas de nivel sonaban lentas para el ritmo del juego.
export const TRACKS: Record<string, TrackDef> = {
  title:     { bpm: 128, root: 60, scale: MAJOR,      prog: [0, 5, 3, 4], lead: 'square',   bass: 'triangle', drums: 2, seed: 11, arp: true },
  map:       { bpm: 106, root: 53, scale: MAJOR,      prog: [0, 3, 5, 4], lead: 'triangle', bass: 'triangle', drums: 1, seed: 21, arp: true, density: 0.6 },
  pradera:   { bpm: 146, root: 62, scale: MAJOR,      prog: [0, 4, 5, 3], lead: 'square',   bass: 'triangle', drums: 2, seed: 31, density: 0.75 },
  desierto:  { bpm: 126, root: 52, scale: PHRYG_DOM,  prog: [0, 1, 0, 6], lead: 'square',   bass: 'triangle', drums: 2, seed: 41, density: 0.75 },
  oceano:    { bpm: 104, root: 51, scale: LYDIAN,     prog: [0, 1, 0, 4], lead: 'triangle', bass: 'sine',     drums: 1, seed: 51, arp: true, pad: true, density: 0.55 },
  gigante:   { bpm: 130, root: 57, scale: MINOR,      prog: [0, 5, 6, 4], lead: 'square',   bass: 'square',   drums: 2, seed: 61, density: 0.75 },
  cielo:     { bpm: 150, root: 55, scale: MAJOR,      prog: [0, 3, 4, 5], lead: 'square',   bass: 'triangle', drums: 2, seed: 71, arp: true },
  hielo:     { bpm: 112, root: 52, scale: MINOR,      prog: [0, 5, 2, 6], lead: 'triangle', bass: 'triangle', drums: 1, seed: 81, pad: true, arp: true, density: 0.55 },
  jungla:    { bpm: 142, root: 48, scale: MIXO,       prog: [0, 6, 3, 0], lead: 'square',   bass: 'triangle', drums: 3, seed: 91 },
  nucleo:    { bpm: 156, root: 54, scale: HARM_MINOR, prog: [0, 5, 3, 4], lead: 'square',   bass: 'square',   drums: 3, seed: 101 },
  fortaleza: { bpm: 150, root: 50, scale: HARM_MINOR, prog: [0, 0, 5, 4], lead: 'sawtooth', bass: 'square',   drums: 3, seed: 111 },
  castillo:  { bpm: 160, root: 49, scale: HARM_MINOR, prog: [0, 5, 1, 4], lead: 'sawtooth', bass: 'square',   drums: 3, seed: 121, arp: true },
  nave:      { bpm: 156, root: 58, scale: DORIAN,     prog: [0, 6, 3, 4], lead: 'square',   bass: 'square',   drums: 3, seed: 131, arp: true },
  ending:    { bpm: 92,  root: 55, scale: LYDIAN,     prog: [0, 3, 5, 4], lead: 'triangle', bass: 'triangle', drums: 1, seed: 151, arp: true, pad: true, density: 0.6 },
  boss:      { bpm: 168, root: 52, scale: HARM_MINOR, prog: [0, 0, 5, 4], lead: 'square',   bass: 'sawtooth', drums: 3, seed: 141, arp: true, density: 0.8 },
};

/** Pista para un nivel: la de su temática (fortalezas, castillos y naves tienen la suya). */
export function trackForTheme(theme: string | undefined) { return theme && TRACKS[theme] ? theme : 'pradera'; }

// ------------------------------------------------------------------ composición
interface Step { lead?: [number, number]; bass?: [number, number]; arp?: number; pad?: number[]; kick?: boolean; snare?: boolean; hat?: number }
const STEPS = 16, BARS = 16;

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) / 4294967296; };
}

/** Motivo de 2 compases: [paso, duración, grado relativo al acorde] */
function motif(r: () => number, density: number): [number, number, number][] {
  const out: [number, number, number][] = [];
  let deg = [0, 2, 4][Math.floor(r() * 3)];
  for (let s = 0; s < 32; s += 2) {
    if (s > 0 && r() > density) continue;
    if (s % 8 === 0) deg = [0, 2, 4, 7, 2][Math.floor(r() * 5)];
    else deg = Math.max(-3, Math.min(9, deg + [-2, -1, -1, 1, 1, 2, 3][Math.floor(r() * 7)]));
    out.push([s, 2, deg]);
  }
  // cada nota dura hasta la siguiente (máx. una negra con puntillo), así no suena entrecortado
  for (let i = 0; i < out.length; i++) {
    const next = i + 1 < out.length ? out[i + 1][0] : 32;
    out[i][1] = Math.min(6, next - out[i][0]);
  }
  return out;
}

/**
 * Variación de un motivo: algunas notas largas se parten en dos semicorcheas, la segunda un paso hacia la
 * nota siguiente (nota de paso). La melodía es la misma, pero suena más viva.
 */
function ornament(m: [number, number, number][], r: () => number): [number, number, number][] {
  const out: [number, number, number][] = [];
  m.forEach(([s, len, deg], i) => {
    const next = m[i + 1]?.[2] ?? deg;
    if (len >= 2 && next !== deg && r() < 0.5) {
      out.push([s, 1, deg], [s + 1, len - 1, deg + Math.sign(next - deg)]);
    } else out.push([s, len, deg]);
  });
  return out;
}

function compose(d: TrackDef): Step[] {
  const r = rng(d.seed);
  const steps: Step[] = Array.from({ length: STEPS * BARS }, () => ({}));
  let lead = d.root; while (lead < 62) lead += 12;
  const bass = lead - 24, arpBase = lead - 12;
  const note = (base: number, deg: number) => base + d.scale[((deg % 7) + 7) % 7] + 12 * Math.floor(deg / 7);
  const density = d.density ?? 0.7;
  const A = motif(r, density), B = motif(r, density);
  // segunda mitad del bucle: A con adornos y un tercer motivo, algo más denso
  const A2 = ornament(A, r), C = motif(r, Math.min(0.9, density + 0.1));
  const sections = [A, B, A2, C];

  for (let bar = 0; bar < BARS; bar++) {
    const chord = d.prog[bar % 4];
    const m = sections[bar >> 2];
    const second = bar >= BARS / 2;   // segunda mitad: variación
    const half = bar % 2;             // primer o segundo compás del motivo
    const cadence = bar % 4 === 3;    // fin de frase
    const o = bar * STEPS;
    // melodía
    for (const [s, len, deg] of m) {
      if (Math.floor(s / 16) !== half) continue;
      const local = s % 16;
      if (cadence && local >= 8) continue;
      steps[o + local].lead = [note(lead, chord + deg), len];
    }
    if (cadence) steps[o + 8].lead = [note(lead, chord + (bar === BARS - 1 ? 0 : 4)), 8];
    // bajo (en la segunda mitad, más movido)
    const root = note(bass, chord), fifth = note(bass, chord + 4);
    if (d.drums >= 3) for (let s = 0; s < 16; s += 2) steps[o + s].bass = [s % 4 === 0 ? root : root + 12, 2];
    else if (d.drums === 2 && second) for (let s = 0; s < 16; s += 2) steps[o + s].bass = [[root, root + 12, fifth, root + 12][(s / 2) % 4], 2];
    else if (d.drums === 2) { steps[o].bass = [root, 4]; steps[o + 6].bass = [root, 2]; steps[o + 8].bass = [fifth, 4]; steps[o + 12].bass = [root + 12, 2]; steps[o + 14].bass = [fifth, 2]; }
    else if (second) { steps[o].bass = [root, 4]; steps[o + 4].bass = [fifth, 4]; steps[o + 8].bass = [root, 4]; steps[o + 12].bass = [fifth, 4]; }
    else { steps[o].bass = [root, 8]; steps[o + 8].bass = [fifth, 8]; }
    // arpegio (también en el último tramo de las pistas con batería que no lo llevan) y colchón
    const triad = [note(arpBase, chord), note(arpBase, chord + 2), note(arpBase, chord + 4), note(arpBase, chord + 7)];
    const arpHere = d.arp || (d.drums >= 2 && bar >= BARS - 4);
    if (arpHere) for (let s = 0; s < 16; s++) steps[o + s].arp = triad[[0, 1, 2, 3, 2, 1][s % 6]];
    if (d.pad) steps[o].pad = triad.slice(0, 3);
    // batería (en la segunda mitad, con más charles y algún golpe extra)
    for (let s = 0; s < 16; s++) {
      const st = steps[o + s];
      if (d.drums === 1) { if (s === 0) st.kick = true; if (s % 4 === 2) st.hat = 0.5; if (second && s % 4 === 0 && s) st.hat = 0.35; }
      if (d.drums === 2) {
        if (s === 0 || s === 8 || s === 10) st.kick = true;
        if (s === 4 || s === 12) st.snare = true;
        if (s % 2 === 0) st.hat = s % 4 === 2 ? 1 : 0.6;
        else if (second) st.hat = 0.35;
        if (second && s === 14) st.kick = true;
      }
      if (d.drums === 3) { if (s % 4 === 0 || s === 14) st.kick = true; if (s === 4 || s === 12) st.snare = true; st.hat = s % 2 === 0 ? 1 : 0.5; }
    }
    // redobles al final de cada mitad
    if ((bar === BARS / 2 - 1 || bar === BARS - 1) && d.drums >= 2) { steps[o + 14].snare = true; steps[o + 15].snare = true; }
  }
  return steps;
}

// ------------------------------------------------------------------ síntesis
const midiHz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
let noiseBuf: AudioBuffer | null = null;
function noiseBuffer(a: AudioContext) {
  if (!noiseBuf) {
    noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  return noiseBuf;
}

function voice(a: AudioContext, dest: AudioNode, type: OscillatorType, midi: number, t: number, dur: number, vol: number, attack = 0.006, release = 0.06) {
  const o = a.createOscillator(), g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(midiHz(midi), t);
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(vol, t + attack);
  g.gain.linearRampToValueAtTime(vol * 0.6, t + Math.max(attack + 0.01, dur));
  g.gain.linearRampToValueAtTime(0, t + dur + release);
  o.connect(g); g.connect(dest);
  o.start(t); o.stop(t + dur + release + 0.02);
}

function drum(a: AudioContext, dest: AudioNode, kind: 'kick' | 'snare' | 'hat', t: number, vol = 1) {
  if (kind === 'kick') {
    const o = a.createOscillator(), g = a.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(0.9 * vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
    o.connect(g); g.connect(dest); o.start(t); o.stop(t + 0.18);
    return;
  }
  const src = a.createBufferSource(); src.buffer = noiseBuffer(a);
  const f = a.createBiquadFilter(), g = a.createGain();
  const dur = kind === 'snare' ? 0.13 : 0.035;
  f.type = kind === 'snare' ? 'bandpass' : 'highpass';
  f.frequency.value = kind === 'snare' ? 1800 : 7000;
  g.gain.setValueAtTime((kind === 'snare' ? 0.45 : 0.13) * vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f); f.connect(g); g.connect(dest);
  src.start(t, Math.random() * 0.5); src.stop(t + dur + 0.01);
}

// ------------------------------------------------------------------ reproducción
interface Playing { name: string; def: TrackDef; steps: Step[]; gain: GainNode; leadBus: BiquadFilterNode; step: number; nextT: number }
let cur: Playing | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let duckNode: GainNode | null = null;
const composed = new Map<string, Step[]>();

function chain(a: AudioContext): AudioNode | null {
  const bus = musicOut();
  if (!bus) return null;
  if (!duckNode) { duckNode = a.createGain(); duckNode.connect(bus); }
  return duckNode;
}

function tick() {
  const a = ac();
  if (!a || !cur) return;
  const spb = 60 / cur.def.bpm / 4;
  // si la pestaña estuvo en segundo plano, no intentar "recuperar" las notas perdidas
  if (cur.nextT < a.currentTime - 0.1) cur.nextT = a.currentTime + 0.05;
  while (cur.nextT < a.currentTime + 0.15) {
    const st = cur.steps[cur.step], t = cur.nextT, d = cur.def, g = cur.gain;
    if (st.lead) voice(a, cur.leadBus, d.lead, st.lead[0], t, st.lead[1] * spb * 0.92, d.lead === 'triangle' ? 0.5 : 0.22);
    if (st.bass) voice(a, g, d.bass, st.bass[0], t, st.bass[1] * spb * 0.85, d.bass === 'square' || d.bass === 'sawtooth' ? 0.2 : 0.55);
    if (st.arp !== undefined) voice(a, g, 'square', st.arp, t, spb * 0.5, 0.05, 0.003, 0.02);
    if (st.pad) for (const m of st.pad) voice(a, g, 'triangle', m, t, spb * 15, 0.12, 0.25, 0.4);
    if (st.kick) drum(a, g, 'kick', t);
    if (st.snare) drum(a, g, 'snare', t);
    if (st.hat) drum(a, g, 'hat', t, st.hat);
    cur.step = (cur.step + 1) % cur.steps.length;
    cur.nextT += spb;
  }
}

function fadeOut(p: Playing, sec: number) {
  const a = ac(); if (!a) return;
  const g = p.gain.gain;
  g.cancelScheduledValues(a.currentTime);
  g.setValueAtTime(g.value, a.currentTime);
  g.linearRampToValueAtTime(0, a.currentTime + sec);
  setTimeout(() => { p.gain.disconnect(); }, sec * 1000 + 300);
}

export const Music = {
  /** Empieza una pista (si ya suena, no hace nada). */
  play(name: string) {
    if (cur?.name === name) return;
    const a = ac();
    const def = TRACKS[name];
    if (!a || !def) return;
    const dest = chain(a);
    if (!dest) return;
    if (cur) fadeOut(cur, 0.5);
    if (!composed.has(name)) composed.set(name, compose(def));
    const gain = a.createGain();
    gain.gain.setValueAtTime(0, a.currentTime);
    gain.gain.linearRampToValueAtTime(1, a.currentTime + 0.4);
    gain.connect(dest);
    const leadBus = a.createBiquadFilter();
    leadBus.type = 'lowpass'; leadBus.frequency.value = def.lead === 'sawtooth' ? 2400 : 3400;
    leadBus.connect(gain);
    cur = { name, def, steps: composed.get(name)!, gain, leadBus, step: 0, nextT: a.currentTime + 0.08 };
    if (!timer) timer = setInterval(tick, 25);
    tick();
  },
  /** Detiene la música con un fundido (en segundos). */
  stop(fade = 0.6) {
    if (!cur) return;
    fadeOut(cur, fade);
    cur = null;
    if (timer) { clearInterval(timer); timer = null; }
  },
  /** Baja la música mientras el juego está en pausa o en un menú encima. */
  duck(on: boolean) {
    const a = ac(); if (!a || !duckNode) return;
    duckNode.gain.setTargetAtTime(on ? 0.3 : 1, a.currentTime, 0.08);
  },
  get current() { return cur?.name ?? null; },
};
