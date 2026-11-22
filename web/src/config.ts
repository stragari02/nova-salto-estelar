// Constantes globales del juego. Todas las unidades están en píxeles y segundos.
//
// ESTÁNDAR DE MOVIMIENTO: la física, la cámara y la animación de Nova vienen de
// shared/fisica.json (aprobado). La versión nativa lee el mismo archivo.
// No cambiar esos valores aquí: editarlos en el JSON y probar la sensación en ambas versiones.
import fisica from '../../shared/fisica.json';

export const TILE = 32;
export const VIEW_W = 960;
export const VIEW_H = 544; // 17 tiles

/** Bucle: dt máximo por frame y tamaño máximo de sub-paso de colisión (en tiles). */
export const LOOP = fisica.bucle;

/**
 * Movimiento de Nova.
 * gravityRise/Fall: subiendo con salto mantenido / cayendo o tras soltar.
 * apex*: "flotación" en el punto alto del salto. skidDecel: derrape.
 * jumpVel*Bonus: salto más alto corriendo / con el medidor lleno.
 * coyoteTime/jumpBuffer: asistencias de salto. cornerCorrection: px que se desliza la cabeza en esquinas.
 */
export const PHYS = fisica.movimiento;

/** Cristal de rebote: velocidad de salida normal y manteniendo el salto. */
export const REBOTE = fisica.rebote;

/** Cajas de colisión de Nova y parámetros del jugador. */
export const PLAYER = fisica.cuerpo;

/** Cámara: posición horizontal, suavizado de seguimiento y anticipación según la velocidad. */
export const CAMERA = fisica.camara;

/** Animación: squash & stretch, duración de poses breves y velocidad de los ciclos. */
export const ANIM = fisica.animacion;

export const SCORES = {
  coin: 200, stomp: [100, 200, 400, 800, 1000, 2000, 4000, 8000],
  brick: 50, powerup: 1000, fragment: 2000, shellKill: 500, timeBonus: 50,
};

export const START_LIVES = 5;
