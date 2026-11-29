import Phaser from 'phaser';
import { START_LIVES } from '../config';
import type { Power } from '../entities/Player';

/** Estado de la partida en curso (no se guarda entre sesiones). */
/**
 * ecoDouble: se tomó un segundo ECO; no se queda con Nova, mejora al primero, que dispara dos plasmas a la vez.
 * ecoTriple: un tercer ECO lo mejora otra vez (ECO ×3): dispara más seguido (ráfaga al mantener X) y con más cupo.
 */
export interface RunState { lives: number; score: number; coins: number; power: Power; cards: string[]; ecoDouble?: boolean; ecoTriple?: boolean;
  /** Comprado en la Estación de Kai: el próximo reto empieza con el campo de fuerza. */
  startShield?: boolean }

/** Estado del intento actual de un nivel (se conserva al morir). */
export interface AttemptState { level: string; checkpoint: boolean; fragments: [boolean, boolean, boolean]; elapsed: number }

export function newRun(): RunState {
  return { lives: START_LIVES, score: 0, coins: 0, power: 0, cards: [] };
}

export function getRun(scene: Phaser.Scene): RunState {
  let r = scene.registry.get('run') as RunState | undefined;
  if (!r) { r = newRun(); scene.registry.set('run', r); }
  return r;
}

export function getAttempt(scene: Phaser.Scene, level: string): AttemptState {
  let a = scene.registry.get('attempt') as AttemptState | undefined;
  if (!a || a.level !== level) {
    a = { level, checkpoint: false, fragments: [false, false, false], elapsed: 0 };
    scene.registry.set('attempt', a);
  }
  return a;
}

export function clearAttempt(scene: Phaser.Scene) { scene.registry.remove('attempt'); }
