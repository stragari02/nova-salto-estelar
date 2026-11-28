// MOVIMIENTO DE NOVA + MECÁNICAS DE CADA MUNDO.
// Código compartido por el juego (Player.update) y el bot de pruebas (tools/bot-niveles.mjs):
// así el bot comprueba los niveles con exactamente la misma física.
//
// Fuera de las mecánicas, es el ESTÁNDAR DE MOVIMIENTO (shared/fisica.json, "movimiento").
// Mecánicas (shared/fisica.json, "mecanicas"):
//  · Hielo (Plutón): en todo el nivel el suelo resbala: acelera y frena mucho menos.
//  · Agua (Europa): se nada; cada pulsación de salto es una brazada; con la cabeza fuera, salto para salir.
//  · Arena movediza (Marte): se hunde despacio y anda lenta; saltar para salir; si la cubre entera, pierde la vida.
//  · Géiser (Titán): cada pocos segundos lanza muy alto a quien esté encima (avisa con vapor antes).
//  · Nube (Saturno) y bloque que se derrumba (Jungla): aguantan un momento al pisarlos, luego caen y vuelven.
//  · Cinta transportadora (Núcleo): arrastra a quien esté encima.
import { TILE, PHYS, REBOTE } from '../config';
import fisica from '../../../shared/fisica.json';
import { TileWorld, T, Body, CeilHit } from './TileWorld';

export const MECH = fisica.mecanicas;

export interface MotorState {
  body: Body;
  pMeter: number; jumpBuf: number; coyote: number; jumpHeld: boolean;
  /**
   * El salto en curso es un salto normal desde el suelo: si se suelta el botón mientras sube, la
   * velocidad se recorta (salto corto). Los lanzamientos de géiser, cristal y pisotón no se recortan.
   */
  jumpCut?: boolean;
  /**
   * Velocidad heredada de una cinta transportadora al saltar desde ella (px/s). Se suma al avance en el
   * aire, aparte de la velocidad propia de Nova (no la limita su máximo), hasta tocar suelo, agua o un muro.
   */
  carryVx?: number;
  /** Tile que se derrumba bajo los pies y cuánto tiempo lleva encima (solo el bot; el juego usa TimedTiles). */
  standKey?: number; standT?: number;
}
export interface MotorInput { dir: number; run: boolean; jumpPressed: boolean; jumpDown: boolean }
export interface MotorEnv {
  /** Suelo resbaladizo (temática hielo). */
  slippery: boolean;
  /** Reloj del nivel (s): sincroniza los géiseres. */
  time: number;
  /** El juego avisa aquí al pisar una nube o un bloque que se derrumba (empieza su temporizador). */
  stepOn?: (tx: number, ty: number) => void;
}
export interface MotorEvents {
  jumped: boolean; skid: boolean; bounced: boolean; geyser: boolean; stroke: boolean;
  ceil: CeilHit | null;
  /** 'arena': la arena la cubrió entera · 'derrumbe': (bot) se quedó demasiado sobre algo que cae */
  died?: 'arena' | 'derrumbe';
  inWater: boolean; inSand: boolean;
}

const TIMED = [T.Cloud, T.Crumble] as const;
const PUSHERS = [T.ConvL, T.ConvR] as const;

/** Fase del géiser de la columna tx: 0 reposo · 1 aviso (vapor) · 2 erupción. */
export function geyserPhase(time: number, tx: number): 0 | 1 | 2 {
  const g = MECH.geiser;
  const p = (time + tx * 0.53) % g.ciclo;
  if (p >= g.ciclo - g.erupcion) return 2;
  if (p >= g.ciclo - g.erupcion - g.aviso) return 1;
  return 0;
}

function tileAt(w: TileWorld, x: number, y: number) { return w.get(Math.floor(x / TILE), Math.floor(y / TILE)); }

/** Un sub-paso de física de Nova (h ≤ LOOP.pasoFisicaMax). */
export function stepMotor(world: TileWorld, s: MotorState, inp: MotorInput, h: number, env: MotorEnv): MotorEvents {
  const b = s.body;
  const ev: MotorEvents = { jumped: false, skid: false, bounced: false, geyser: false, stroke: false, ceil: null, inWater: false, inSand: false };
  const cx = b.x + b.w / 2;
  const inWater = tileAt(world, cx, b.y + b.h * 0.5) === T.Water;
  const inSand = !inWater && tileAt(world, cx, b.y + b.h - 2) === T.Quicksand;
  ev.inWater = inWater; ev.inSand = inSand;
  const ice = env.slippery && b.onGround && !inWater && !inSand;
  const { dir, run } = inp;

  // --- Movimiento horizontal con inercia
  let max = run ? (s.pMeter >= 1 ? PHYS.pSpeedMax : PHYS.runMax) : PHYS.walkMax;
  if (inWater) max = MECH.agua.velMax;
  if (inSand) max = MECH.arena.velMax;
  const accelMul = (ice ? MECH.hielo.accelMul : 1) * (inWater ? MECH.agua.accelMul : 1);
  if (dir !== 0) {
    if (Math.sign(b.vx) === -dir && Math.abs(b.vx) > 30 && b.onGround) {
      b.vx += dir * PHYS.skidDecel * (ice ? MECH.hielo.skidMul : 1) * h;
      ev.skid = true;
    } else {
      const accel = (b.onGround ? (run ? PHYS.accelRun : PHYS.accelGround) : PHYS.accelAir) * accelMul;
      if (Math.sign(b.vx) !== dir || Math.abs(b.vx) < max) {
        b.vx += dir * accel * h;
        if (Math.sign(b.vx) === dir && Math.abs(b.vx) > max) b.vx = dir * max;
      } else {
        // por encima del máximo (p.ej. se soltó correr, o entra en el agua): frena suavemente
        b.vx = dir * Math.max(max, Math.abs(b.vx) - PHYS.decelGround * (inWater || inSand ? 3 : 1) * h);
      }
    }
  } else {
    const decel = (b.onGround ? PHYS.decelGround : PHYS.decelAir) * (ice ? MECH.hielo.decelMul : 1) * (inWater || inSand ? 2 : 1);
    const v = Math.abs(b.vx) - decel * h;
    b.vx = v <= 0 ? 0 : Math.sign(b.vx) * v;
  }

  // --- Medidor de impulso
  if (b.onGround && !inWater && !inSand) {
    if (run && dir !== 0 && Math.abs(b.vx) >= PHYS.runMax * 0.95) s.pMeter = Math.min(1, s.pMeter + h / PHYS.pMeterFill);
    else s.pMeter = Math.max(0, s.pMeter - h / PHYS.pMeterDrain);
  } else if (inWater || inSand) {
    s.pMeter = Math.max(0, s.pMeter - h / PHYS.pMeterDrain);
  } else if (s.pMeter < 1 && Math.abs(b.vx) < PHYS.runMax * PHYS.pMeterAirKeep) {
    // en el aire solo se vacía (despacio) si ya no se va a gran velocidad: un salto en carrera
    // conserva la carga y al aterrizar se sigue llenando donde se quedó (lleno nunca se vacía en el aire)
    s.pMeter = Math.max(0, s.pMeter - h / (PHYS.pMeterDrain * 3));
  }

  if (inWater) {
    // --- Nadar: brazada con cada pulsación; con la cabeza fuera del agua, salto para salir
    if (inp.jumpPressed) {
      const headOut = tileAt(world, cx, b.y + 4) !== T.Water;
      b.vy = headOut ? -MECH.agua.saltoSalida : Math.min(b.vy, 0) - MECH.agua.brazada;
      b.vy = Math.max(b.vy, -MECH.agua.saltoSalida);
      if (headOut) ev.jumped = true; else ev.stroke = true;
      s.jumpHeld = headOut && inp.jumpDown;
    }
    s.jumpBuf = 0; s.coyote = 0; s.jumpCut = false;
    if (!inp.jumpDown) s.jumpHeld = false;
    b.vy = Math.min(b.vy + MECH.agua.gravedad * h, MECH.agua.caidaMax);
  } else {
    // --- Salto: buffer + coyote time + altura variable (en la arena: salto corto en cualquier momento)
    s.jumpBuf = inp.jumpPressed ? PHYS.jumpBuffer : s.jumpBuf - h;
    s.coyote = b.onGround || inSand ? PHYS.coyoteTime : s.coyote - h;
    if (s.jumpBuf > 0 && s.coyote > 0) {
      if (inSand) b.vy = -MECH.arena.salto;
      else {
        const speedRatio = Math.min(1, Math.abs(b.vx) / PHYS.runMax);
        b.vy = -(PHYS.jumpVel + PHYS.jumpVelRunBonus * speedRatio + (s.pMeter >= 1 ? PHYS.jumpVelPBonus : 0));
      }
      s.jumpHeld = true;
      s.jumpCut = !inSand;
      s.jumpBuf = 0; s.coyote = 0;
      ev.jumped = true;
      // saltar desde una cinta transportadora conserva su empuje durante el vuelo
      const belt = b.onGround ? world.tileUnder(b, PUSHERS) : null;
      s.carryVx = belt ? (belt.t === T.ConvR ? 1 : -1) * MECH.cinta.velocidad : 0;
    }
    if (!inp.jumpDown) {
      // Salto corto: al soltar el botón mientras sube se recorta la velocidad (un toque = salto rasante;
      // mantenido = salto completo, sin cambios)
      if (s.jumpHeld && s.jumpCut && b.vy < -PHYS.jumpCutMinVel) b.vy *= PHYS.jumpCutMul;
      s.jumpHeld = false;
    }
    if (b.vy >= 0) s.jumpCut = false;

    // --- Gravedad (en la arena se hunde despacio)
    let g = b.vy < 0 && s.jumpHeld ? PHYS.gravityRise : PHYS.gravityFall;
    if (s.jumpHeld && Math.abs(b.vy) < PHYS.apexThreshold) g *= PHYS.apexGravityMul;
    b.vy = Math.min(b.vy + g * h, inSand ? MECH.arena.hundir : PHYS.maxFall);
  }

  // --- Mover y colisionar
  ev.ceil = world.move(b, h, PHYS.cornerCorrection);

  // Empuje heredado de una cinta: avanza con Nova en el aire; se pierde al aterrizar, nadar o chocar
  if (s.carryVx) {
    if (b.onGround || inWater) s.carryVx = 0;
    else {
      world.push(b, s.carryVx * h);
      if (b.hitLeft || b.hitRight) s.carryVx = 0;
    }
  }

  if (b.onGround) {
    // Cristal de rebote: al apoyarse encima sale lanzada (más alto si mantiene el salto o lo pulsó justo antes)
    if (world.tileUnderFeet(b, T.Bounce)) {
      const high = inp.jumpDown || s.jumpBuf > 0;
      b.vy = -(high ? REBOTE.cristalMantenido : REBOTE.cristal);
      b.onGround = false;
      s.jumpHeld = high; s.jumpCut = false; s.coyote = 0; s.jumpBuf = 0;
      ev.bounced = true;
    } else {
      // Géiser en erupción
      const gz = world.tileUnder(b, [T.Geyser]);
      if (gz && geyserPhase(env.time, gz.tx) === 2) {
        b.vy = -MECH.geiser.impulso; b.onGround = false;
        s.jumpHeld = false; s.jumpCut = false; s.coyote = 0; s.jumpBuf = 0;
        ev.geyser = true;
      }
    }
  }
  if (b.onGround) {
    // Cinta transportadora
    const cv = world.tileUnder(b, PUSHERS);
    if (cv) world.push(b, (cv.t === T.ConvR ? 1 : -1) * MECH.cinta.velocidad * h);
    // Nube / bloque que se derrumba
    const tm = world.tileUnder(b, TIMED);
    if (tm) {
      if (env.stepOn) env.stepOn(tm.tx, tm.ty);
      else {
        const key = tm.ty * world.cols + tm.tx;
        s.standT = s.standKey === key ? (s.standT ?? 0) + h : h;
        s.standKey = key;
        const hold = tm.t === T.Cloud ? MECH.nube.aguante : MECH.derrumbe.aguante;
        if (s.standT > hold + 0.15) ev.died = 'derrumbe';
      }
    } else if (!env.stepOn) s.standKey = -1;
  }

  // Arena movediza: si la cabeza queda dentro, la cubre entera
  if (inSand && tileAt(world, cx, b.y + 2) === T.Quicksand) ev.died = 'arena';
  return ev;
}

/**
 * Nubes y bloques que se derrumban (en el juego): al pisarlos tiemblan "aguante" s, desaparecen
 * y vuelven "vuelve" s después (si no hay nadie dentro).
 */
export class TimedTiles {
  private items = new Map<number, { tx: number; ty: number; t: number; kind: number; state: 'shake' | 'gone' }>();
  constructor(private world: TileWorld, private onChange: (tx: number, ty: number, state: 'shake' | 'gone' | 'back') => void) {}

  stepOn(tx: number, ty: number) {
    const k = ty * this.world.cols + tx;
    if (this.items.has(k)) return;
    const kind = this.world.get(tx, ty);
    this.items.set(k, { tx, ty, t: 0, kind, state: 'shake' });
    this.onChange(tx, ty, 'shake');
  }

  update(dt: number, blocked: (tx: number, ty: number) => boolean) {
    for (const [k, it] of this.items) {
      it.t += dt;
      const m = it.kind === T.Cloud ? MECH.nube : MECH.derrumbe;
      if (it.state === 'shake' && it.t >= m.aguante) {
        it.state = 'gone'; it.t = 0;
        this.world.set(it.tx, it.ty, T.Empty);
        this.onChange(it.tx, it.ty, 'gone');
      } else if (it.state === 'gone' && it.t >= m.vuelve && !blocked(it.tx, it.ty)) {
        this.world.set(it.tx, it.ty, it.kind);
        this.items.delete(k);
        this.onChange(it.tx, it.ty, 'back');
      }
    }
  }
}

// ------------------------------------------------------------------ NAVES: desplazamiento automático
export const NAVES = fisica.naves;
/** Velocidad de la cámara en una nave (px/s) según la dificultad (1-10). */
export function autoScrollSpeed(difficulty: number) { return NAVES.velocidadBase + NAVES.porDificultad * difficulty; }
/** Posición de la cámara t s después de empezar (desde camX0, sin pasar de stop). */
export function autoScrollX(t: number, camX0: number, speed: number, stop: number) {
  return Math.min(stop, camX0 + Math.max(0, t - NAVES.retraso) * speed);
}
/**
 * Mantiene a Nova dentro de la pantalla que avanza. Devuelve true si el borde izquierdo
 * la empuja contra un muro (queda aplastada).
 */
export function scrollBounds(world: TileWorld, b: Body, camX: number, viewW: number): boolean {
  const m = NAVES.margen;
  if (b.x < camX + m) {
    b.x = camX + m;
    if (b.vx < 0) b.vx = 0;
    if (world.overlapsSolid(b.x, b.y, b.w, b.h)) return true;
  }
  if (b.x + b.w > camX + viewW - m) { b.x = camX + viewW - m - b.w; if (b.vx > 0) b.vx = 0; }
  return false;
}