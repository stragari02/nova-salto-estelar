// Opciones del jugador (volúmenes, vibración de cámara…). Se guardan aparte de la partida:
// borrar la partida no las cambia.
import type Phaser from 'phaser';

export interface Settings {
  /** Volumen de la música, 0..10 */
  music: number;
  /** Volumen de los efectos, 0..10 */
  sfx: number;
  /** Sacudidas de cámara (golpes, jefes…) */
  shake: boolean;
  /**
   * Pantalla de baja latencia (lienzo «desynchronized»): cada frame llega antes a la pantalla, hasta un
   * frame menos de retraso entre pulsar y ver. En algunos equipos puede verse un corte horizontal
   * (tearing); por eso se puede desactivar. Se aplica al volver a abrir el juego.
   */
  lowLatency: boolean;
}

const KEY = 'nova-salto-estelar-opciones';
const DEFAULTS: Settings = { music: 6, sfx: 8, shake: true, lowLatency: true };
let cache: Settings | null = null;
const listeners: ((s: Settings) => void)[] = [];

export function settings(): Settings {
  if (cache) return cache;
  cache = { ...DEFAULTS };
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) cache = { ...DEFAULTS, ...JSON.parse(raw) };
  } catch { /* almacenamiento no disponible */ }
  return cache!;
}

export function setSetting<K extends keyof Settings>(k: K, v: Settings[K]) {
  const s = settings();
  s[k] = v;
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* ignorar */ }
  listeners.forEach(f => f(s));
}

export function onSettings(f: (s: Settings) => void) { listeners.push(f); }

/** Sacudida de cámara que respeta la opción "Sacudidas de cámara". */
export function shake(cam: Phaser.Cameras.Scene2D.Camera, duration: number, intensity: number) {
  if (settings().shake) cam.shake(duration, intensity);
}
