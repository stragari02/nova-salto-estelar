// Efectos de sonido sintetizados con WebAudio (no requieren archivos).
// Dos canales: efectos (master) y música (musicBus, ver Music.ts), cada uno con su volumen en Opciones.
import { settings, onSettings } from '../data/settings';

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let musicBus: GainNode | null = null;
let out: GainNode | null = null;
export let muted = false;

const SFX_MAX = 0.25, MUSIC_MAX = 0.16;

function applyVolumes() {
  const s = settings();
  if (master) master.gain.value = SFX_MAX * s.sfx / 10;
  if (musicBus) musicBus.gain.value = MUSIC_MAX * s.music / 10;
  if (out) out.gain.value = muted ? 0 : 1;
}
onSettings(applyVolumes);

export function ac(): AudioContext | null {
  if (!ctx) {
    try {
      ctx = new AudioContext();
      out = ctx.createGain();
      out.connect(ctx.destination);
      master = ctx.createGain();
      master.connect(out);
      musicBus = ctx.createGain();
      musicBus.connect(out);
      applyVolumes();
    } catch { return null; }
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** Salida de la música (la crea Music.ts al sonar la primera nota). */
export function musicOut(): GainNode | null { ac(); return musicBus; }

export function toggleMute() { muted = !muted; applyVolumes(); return muted; }

function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol = 0.5, delay = 0) {
  const a = ac(); if (!a || !master) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g); g.connect(master);
  // al terminar se sueltan del grafo de audio (si no, los nodos se acumulan en partidas largas)
  o.onended = () => { o.disconnect(); g.disconnect(); };
  o.start(t); o.stop(t + dur + 0.02);
}

/** Ruido blanco de 1 s, creado una vez: cada efecto reproduce un trozo al azar (sin generar buffers nuevos). */
let noiseBuf: AudioBuffer | null = null;
function noiseBuffer(a: AudioContext): AudioBuffer {
  if (noiseBuf && noiseBuf.sampleRate === a.sampleRate) return noiseBuf;
  noiseBuf = a.createBuffer(1, a.sampleRate, a.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return noiseBuf;
}

function noise(dur: number, vol = 0.4, hp = 800) {
  const a = ac(); if (!a || !master) return;
  const buf = noiseBuffer(a);
  const len = Math.min(dur, buf.duration);
  const t = a.currentTime;
  const src = a.createBufferSource(); src.buffer = buf;
  const f = a.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = hp;
  // el desvanecimiento lineal que antes se escribía en las muestras ahora lo hace la ganancia
  const g = a.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.linearRampToValueAtTime(0, t + len);
  src.connect(f); f.connect(g); g.connect(master);
  src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
  src.start(t, Math.random() * (buf.duration - len), len);
}

/** Los efectos, tal cual. Se usan a través de Sfx (abajo), que agrupa repeticiones. */
const RAW = {
  unlock() { ac(); },
  jump() { tone('square', 280, 620, 0.16, 0.22); },
  /** Se enciende una luz del portal (n = 1..8, cada una un poco más aguda). */
  portalLight(n: number) { const f = 330 * Math.pow(2, n / 8); tone('triangle', f, f * 1.01, 0.12, 0.25); },
  /** Se abre la superficie de agua del portal. */
  portalOpen() { noise(0.5, 0.35, 300); tone('sine', 120, 520, 0.5, 0.35); tone('triangle', 520, 1040, 0.35, 0.2, 0.15); },
  bounce() { tone('triangle', 300, 1400, 0.22, 0.4); tone('sine', 900, 1800, 0.18, 0.2, 0.04); },
  coin() { tone('square', 988, 988, 0.06, 0.2); tone('square', 1319, 1319, 0.22, 0.2, 0.06); },
  stomp() { tone('triangle', 420, 90, 0.14, 0.6); },
  bump() { tone('triangle', 160, 90, 0.09, 0.6); },
  breakBrick() { noise(0.25, 0.5, 400); tone('triangle', 200, 60, 0.2, 0.4); },
  appear() { for (let i = 0; i < 6; i++) tone('square', 300 + i * 90, 300 + i * 90, 0.05, 0.15, i * 0.05); },
  powerup() { [523, 659, 784, 1047, 1319].forEach((f, i) => tone('square', f, f, 0.08, 0.18, i * 0.06)); },
  shrink() { [784, 587, 440, 330].forEach((f, i) => tone('square', f, f, 0.07, 0.18, i * 0.07)); },
  /** Golpe recibido (suena junto al instante congelado). */
  hit() { noise(0.12, 0.45, 1200); tone('square', 300, 120, 0.12, 0.3); },
  /** Se rompe el Traje de combate: chasquido metálico y piezas que caen. */
  loseSuit() { noise(0.3, 0.4, 2500); [880, 659, 523, 392, 294].forEach((f, i) => tone('triangle', f, f * 0.94, 0.08, 0.22, 0.05 + i * 0.07)); },
  /** ECO se apaga: pitido de robot que baja. */
  loseEco() { tone('sine', 1400, 300, 0.45, 0.25); tone('square', 700, 160, 0.4, 0.1, 0.05); },
  oneup() { [659, 784, 1319, 1047, 1175, 1568].forEach((f, i) => tone('square', f, f, 0.08, 0.18, i * 0.08)); },
  kick() { tone('square', 600, 300, 0.08, 0.3); },
  plasma() { tone('sawtooth', 900, 300, 0.12, 0.18); },
  fragment() { [880, 1109, 1319, 1760].forEach((f, i) => tone('triangle', f, f, 0.15, 0.3, i * 0.07)); },
  checkpoint() { [523, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.12, 0.3, i * 0.08)); },
  die() { [494, 466, 440, 392, 330, 262].forEach((f, i) => tone('square', f, f, 0.12, 0.2, 0.3 + i * 0.12)); },
  clear() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone('square', f, f, 0.14, 0.2, i * 0.12)); },
  select() { tone('square', 660, 880, 0.06, 0.15); },
  move() { tone('triangle', 440, 520, 0.05, 0.2); },
  pause() { tone('square', 880, 440, 0.1, 0.15); },
  skid() { noise(0.08, 0.12, 2000); },
  /** Traje de combate: piezas metálicas que se acoplan ("clac, clac") y zumbido del núcleo. */
  armor() { [0, 0.07, 0.14, 0.21, 0.3].forEach((d, i) => { noise(0.05, 0.35, 2500); tone('square', 900 - i * 80, 300, 0.05, 0.18, d); }); tone('sine', 220, 880, 0.35, 0.25, 0.4); },
  /** Campo de fuerza: zumbido eléctrico que sube. */
  shield() { tone('sawtooth', 160, 640, 0.3, 0.18); tone('sine', 640, 1280, 0.25, 0.2, 0.08); },
  bossHit() { tone('square', 220, 80, 0.25, 0.4); noise(0.18, 0.4, 900); },
  bossShot() { tone('sawtooth', 300, 700, 0.12, 0.15); },
  bossDown() { noise(0.9, 0.5, 300); [392, 330, 262, 196].forEach((f, i) => tone('square', f, f * 0.7, 0.18, 0.25, i * 0.15)); },
  bossWake() { tone('sawtooth', 110, 220, 0.5, 0.25); tone('square', 165, 330, 0.5, 0.15, 0.1); },
};

/**
 * Cola de sonido: el mismo efecto (con los mismos argumentos) pedido varias veces en menos de
 * SAME_SOUND_GAP_MS suena una sola vez. Varias monedas o golpes en el mismo instante no apilan osciladores
 * (menos trabajo de audio y sin picos de volumen); efectos distintos sí suenan a la vez.
 */
const SAME_SOUND_GAP_MS = 35;
const lastPlayed = new Map<string, number>();

type SfxApi = typeof RAW;
export const Sfx = {} as SfxApi;
for (const name of Object.keys(RAW) as (keyof SfxApi)[]) {
  const play = RAW[name] as (...args: number[]) => void;
  (Sfx as Record<string, (...args: number[]) => void>)[name] = name === 'unlock' ? play : (...args: number[]) => {
    const key = args.length ? `${name}:${args.join(',')}` : name;
    const now = performance.now();
    if (now - (lastPlayed.get(key) ?? -Infinity) < SAME_SOUND_GAP_MS) return;
    lastPlayed.set(key, now);
    play(...args);
  };
}
