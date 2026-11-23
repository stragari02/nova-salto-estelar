// TRAMPAS DE FORTALEZA (arte/trampas; tiempos en shared/fisica.json → "trampas").
// Las que van con el reloj (láser, pinchos, barra de plasma) se calculan aquí con funciones puras del tiempo:
// las usan el juego y el bot de pruebas, así el bot sabe cuándo se puede pasar.
// La Prensa Meteoro depende de dónde está Nova: es un objeto del juego (entities/Prensa.ts) y el bot no la simula.
//
// Letras en los niveles:
//   ^  pinchos retráctiles: sustituye al tile de suelo de arriba (es suelo sólido con pinchos que salen)
//   I  láser: emisor en el suelo (casilla sobre el suelo); el haz sube hasta el primer techo sólido
//   O  barra de plasma: bloque pivote sólido; las bolas giran a su alrededor
//   W  prensa Meteoro: esquina superior izquierda de su bloque de 2×2 (cuelga del techo)
import { TILE } from '../config';
import fisica from '../../../shared/fisica.json';
import type { TileWorld } from './TileWorld';

export const TRAP = fisica.trampas;
const SOLID_CHARS = 'GS[{B?MUKJ<>VC^O';

export type Trap =
  | { kind: 'laser'; tx: number; x: number; y0: number; y1: number; off: number }
  | { kind: 'spikes'; tx: number; ty: number; off: number }
  | { kind: 'bar'; cx: number; cy: number; n: number; dir: number; off: number };

/** Fase del láser: 0 apagado · 1 aviso · 2 encendido. */
export function laserPhase(t: Trap & { kind: 'laser' }, time: number): 0 | 1 | 2 {
  const L = TRAP.laser, p = (time + t.off) % L.ciclo;
  return p < L.apagado ? 0 : p < L.apagado + L.aviso ? 1 : 2;
}
/** Fase de los pinchos: 0 dentro · 1 asoman · 2 fuera. */
export function spikesPhase(t: Trap & { kind: 'spikes' }, time: number): 0 | 1 | 2 {
  const P = TRAP.pinchos, p = (time + t.off) % P.ciclo;
  return p < P.dentro ? 0 : p < P.dentro + P.aviso ? 1 : 2;
}
/** Ángulo (rad) de la barra de plasma. */
export function barAngle(t: Trap & { kind: 'bar' }, time: number) {
  return t.off + t.dir * (time / TRAP.barra.vueltaSeg) * Math.PI * 2;
}
/** Centros de las bolas de la barra. */
export function barBalls(t: Trap & { kind: 'bar' }, time: number) {
  const a = barAngle(t, time), out: [number, number][] = [];
  for (let i = 1; i <= t.n; i++) out.push([t.cx + Math.cos(a) * i * TRAP.barra.separacion, t.cy + Math.sin(a) * i * TRAP.barra.separacion]);
  return out;
}

/** Lee las trampas de reloj de las filas del nivel. n = bolas de la barra (sube con la dificultad). */
export function buildTraps(rows: string[], difficulty = 5): Trap[] {
  const out: Trap[] = [];
  const get = (x: number, y: number) => rows[y]?.[x] ?? ' ';
  let k = 0;
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    const ch = rows[y][x];
    if (ch === 'I') {
      let top = y - 1;
      while (top > 0 && !SOLID_CHARS.includes(get(x, top - 1))) top--;
      out.push({ kind: 'laser', tx: x, x: x * TILE + TILE / 2, y0: top * TILE + 8, y1: (y + 1) * TILE - 8, off: (x * 0.37) % TRAP.laser.ciclo });
    } else if (ch === '^') {
      // pinchos contiguos van a la vez (mismo desfase para todo el grupo)
      let x0 = x; while (get(x0 - 1, y) === '^') x0--;
      out.push({ kind: 'spikes', tx: x, ty: y, off: (x0 * 0.53) % TRAP.pinchos.ciclo });
    } else if (ch === 'O') {
      out.push({ kind: 'bar', cx: x * TILE + TILE / 2, cy: y * TILE + TILE / 2, n: difficulty >= 7 ? 5 : difficulty >= 4 ? 4 : 3, dir: k++ % 2 ? -1 : 1, off: x * 0.9 });
    }
  }
  return out;
}

type Box = { x: number; y: number; w: number; h: number };
const hitBox = (a: Box, b: Box) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;

/** ¿La caja (Nova) toca alguna trampa activa en este instante? (se encoge un poco: sin roces injustos) */
export function trapHit(traps: Trap[], time: number, body: Box): boolean {
  const b = { x: body.x + 3, y: body.y + 3, w: body.w - 6, h: body.h - 4 };
  for (const t of traps) {
    if (t.kind === 'laser') {
      if (laserPhase(t, time) === 2 && hitBox(b, { x: t.x - 5, y: t.y0, w: 10, h: t.y1 - t.y0 })) return true;
    } else if (t.kind === 'spikes') {
      if (spikesPhase(t, time) === 2 && hitBox(b, { x: t.tx * TILE + 3, y: t.ty * TILE - TRAP.pinchos.alto, w: TILE - 6, h: TRAP.pinchos.alto })) return true;
    } else {
      if (Math.abs(body.x - t.cx) > 140 || Math.abs(body.y - t.cy) > 140) continue;
      const r = TRAP.barra.radioBola;
      for (const [x, y] of barBalls(t, time)) {
        const nx = Math.max(b.x, Math.min(x, b.x + b.w)), ny = Math.max(b.y, Math.min(y, b.y + b.h));
        if ((nx - x) ** 2 + (ny - y) ** 2 < r * r) return true;
      }
    }
  }
  return false;
}

/** Tiles sólidos de las trampas: los pinchos son suelo; el pivote de la barra, un bloque sólido. */
export function applyTrapTiles(world: TileWorld, rows: string[], ground: number, solid: number) {
  for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
    if (rows[y][x] === '^') world.set(x, y, ground);
    if (rows[y][x] === 'O') world.set(x, y, solid);
  }
}
