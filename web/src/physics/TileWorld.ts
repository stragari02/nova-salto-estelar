// Mundo de tiles + colisión AABB propia (sin motor de física externo).
// El mismo algoritmo se portará a C# en la versión nativa.
import { TILE, LOOP } from '../config';

export enum T {
  Empty = 0,
  Ground = 1,
  Brick = 2,
  BoxCoin = 3,
  BoxPower = 4,
  BoxLife = 5,
  BoxMulti = 6,
  Used = 7,
  Solid = 8,
  Platform = 9,   // atravesable desde abajo
  SiloTop = 10, SiloBody = 11,   // silo de 1 tile de ancho (boca y cuerpo)
  Lava = 12,      // no sólida: tocarla es mortal (fortalezas, Núcleo Gremlin)
  Quicksand = 13, // arena movediza (Marte): no sólida, se hunde despacio; cubrirse entero es mortal
  // 14 está reservado en el tileset para el suelo de relleno (solo visual)
  Bounce = 15,    // Cristal de rebote: sólido; al caer encima lanza muy alto
  Water = 16,     // agua (Europa): no sólida; se nada (ver Mechanics.ts)
  Geyser = 17,    // géiser (Titán): sólido; cada pocos segundos lanza hacia arriba a quien esté encima
  Cloud = 18,     // nube (Saturno): atravesable desde abajo; se desvanece al pisarla y vuelve después
  Crumble = 19,   // bloque que se derrumba (Jungla): sólido; cae poco después de pisarlo y vuelve después
  ConvL = 20, ConvR = 21,   // cintas transportadoras (Núcleo): sólidas; arrastran a la izquierda / derecha
  Hidden = 22,    // bloque oculto (secreto): invisible y no sólido; al golpearlo desde abajo aparece una caja de vida
}

/** Número de tiles distintos (tamaño del tileset; el bloque oculto no se dibuja). */
export const TILE_KINDS = 22;

export function isSolid(t: number): boolean {
  return t !== T.Empty && t !== T.Platform && t !== T.Lava && t !== T.Water && t !== T.Quicksand && t !== T.Cloud && t !== T.Hidden;
}
/** Atravesable desde abajo; se apoya encima (plataformas y nubes). */
export function isOneWay(t: number): boolean { return t === T.Platform || t === T.Cloud; }
export function isBumpable(t: number): boolean {
  return t === T.Brick || t === T.BoxCoin || t === T.BoxPower || t === T.BoxLife || t === T.BoxMulti;
}

/** Cuerpo físico simple. (x, y) = esquina superior izquierda. */
export interface Body {
  x: number; y: number; w: number; h: number;
  vx: number; vy: number;
  onGround: boolean;
  hitLeft: boolean; hitRight: boolean; hitCeil: boolean;
  /** true = las plataformas atravesables no lo sostienen (p.ej. muertos). */
  noCollide?: boolean;
  /** Descubre bloques ocultos al golpearlos con la cabeza (solo Nova). */
  revealsHidden?: boolean;
  /**
   * Cara superior (y) de una entidad sólida sobre la que se apoya (la Prensa Meteoro no es un tile).
   * La pone la entidad en cada paso en que lo sostiene; move() la usa para no perder onGround entre pasos.
   */
  supportY?: number;
}

/** Margen (px) entre los pies y la cara superior de una entidad para seguir apoyado en ella. */
const SUPPORT_TOL = 2;

export function makeBody(x: number, y: number, w: number, h: number): Body {
  return { x, y, w, h, vx: 0, vy: 0, onGround: false, hitLeft: false, hitRight: false, hitCeil: false };
}

export interface CeilHit { tx: number; ty: number }

export class TileWorld {
  readonly cols: number;
  readonly rows: number;
  readonly data: Uint8Array;

  constructor(cols: number, rows: number) {
    this.cols = cols;
    this.rows = rows;
    this.data = new Uint8Array(cols * rows);
  }

  get pixelW() { return this.cols * TILE; }
  get pixelH() { return this.rows * TILE; }

  get(tx: number, ty: number): number {
    if (tx < 0 || tx >= this.cols) return T.Solid; // paredes invisibles a los lados
    if (ty < 0 || ty >= this.rows) return T.Empty; // arriba y abajo abierto (caídas)
    return this.data[ty * this.cols + tx];
  }
  set(tx: number, ty: number, t: number) {
    if (tx < 0 || tx >= this.cols || ty < 0 || ty >= this.rows) return;
    this.data[ty * this.cols + tx] = t;
  }

  /**
   * Mueve el cuerpo integrando la velocidad durante dt, resolviendo colisiones eje por eje.
   * Usa sub-pasos para que nada atraviese tiles aunque dt sea grande.
   * Devuelve el tile golpeado con la cabeza (si hubo), para hacer "bump" en bloques.
   */
  move(b: Body, dt: number, cornerCorrection = 0): CeilHit | null {
    b.onGround = false; b.hitLeft = false; b.hitRight = false; b.hitCeil = false;
    const dx = b.vx * dt, dy = b.vy * dt;
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / (TILE * LOOP.subpasoMaxTiles)));
    let hit: CeilHit | null = null;
    for (let i = 0; i < steps; i++) {
      this.moveX(b, dx / steps);
      // Tras chocar con un techo ya no se sube más en este paso (vy = 0), pero el avance horizontal
      // sigue: rozar un bloque con la cabeza no frena en seco la inercia en el aire.
      if (b.hitCeil) continue;
      const h = this.moveY(b, dy / steps, cornerCorrection);
      if (h) hit = h;
    }
    // Comprobación de suelo aunque vy sea 0 (para saber si seguimos apoyados).
    if (!b.onGround && b.vy >= 0 && this.groundBelow(b)) b.onGround = true;
    // Apoyo sobre una entidad sólida (Prensa Meteoro): sigue en el suelo mientras los pies estén en su cara superior
    if (!b.onGround && b.vy >= 0 && b.supportY !== undefined && Math.abs(b.y + b.h - b.supportY) <= SUPPORT_TOL) b.onGround = true;
    return hit;
  }

  private moveX(b: Body, dx: number) {
    if (dx === 0) return;
    b.x += dx;
    const top = Math.floor(b.y / TILE);
    const bottom = Math.floor((b.y + b.h - 0.01) / TILE);
    if (dx > 0) {
      const tx = Math.floor((b.x + b.w) / TILE);
      for (let ty = top; ty <= bottom; ty++) {
        if (isSolid(this.get(tx, ty))) { b.x = tx * TILE - b.w; b.vx = 0; b.hitRight = true; return; }
      }
    } else {
      const tx = Math.floor(b.x / TILE);
      for (let ty = top; ty <= bottom; ty++) {
        if (isSolid(this.get(tx, ty))) { b.x = (tx + 1) * TILE; b.vx = 0; b.hitLeft = true; return; }
      }
    }
  }

  private moveY(b: Body, dy: number, corner: number): CeilHit | null {
    if (dy === 0) return null;
    // move() llama a moveY una vez por sub-paso, así que prevBottom es siempre el de justo antes de ESTE
    // desplazamiento; y cada sub-paso avanza ≤ LOOP.subpasoMaxTiles (< 1 tile), de modo que los pies no
    // pueden saltarse la fila de una plataforma de un solo sentido aunque se caiga a velocidad máxima.
    const prevBottom = b.y + b.h;
    b.y += dy;
    const left = Math.floor(b.x / TILE);
    const right = Math.floor((b.x + b.w - 0.01) / TILE);
    if (dy > 0) {
      const ty = Math.floor((b.y + b.h) / TILE);
      for (let tx = left; tx <= right; tx++) {
        const t = this.get(tx, ty);
        const top = ty * TILE;
        if (isSolid(t) || (isOneWay(t) && !b.noCollide && prevBottom <= top + 0.5)) {
          b.y = top - b.h; b.vy = 0; b.onGround = true; return null;
        }
      }
    } else {
      const ty = Math.floor(b.y / TILE);
      let solidL = -1, count = 0;
      for (let tx = left; tx <= right; tx++) {
        if (isSolid(this.get(tx, ty))) { if (solidL < 0) solidL = tx; count++; }
      }
      // Bloque oculto: solo se golpea subiendo desde debajo, con el centro de la cabeza
      if (count === 0 && b.revealsHidden && b.y - dy >= (ty + 1) * TILE - 0.5) {
        const cx = Math.floor((b.x + b.w / 2) / TILE);
        if (this.get(cx, ty) === T.Hidden) { b.y = (ty + 1) * TILE; b.vy = 0; b.hitCeil = true; return { tx: cx, ty }; }
      }
      if (count === 0) return null;
      // Corrección de esquinas: si solo rozamos el borde de un tile, nos deslizamos.
      if (corner > 0 && count === 1) {
        const tileL = solidL * TILE, tileR = tileL + TILE;
        const overlapL = b.x + b.w - tileL; // solapamiento entrando por la izquierda del tile
        const overlapR = tileR - b.x;       // solapamiento entrando por la derecha
        if (solidL === left && overlapR <= corner && !isSolid(this.get(solidL + 1, ty)) && !this.overlapsSolid(tileR, b.y, b.w, b.h)) {
          b.x = tileR; return null;
        }
        if (solidL === right && overlapL <= corner && !isSolid(this.get(solidL - 1, ty)) && !this.overlapsSolid(tileL - b.w, b.y, b.w, b.h)) {
          b.x = tileL - b.w; return null;
        }
      }
      b.y = (ty + 1) * TILE; b.vy = 0; b.hitCeil = true;
      // Golpeamos el tile más cercano al centro de la cabeza.
      const cx = Math.floor((b.x + b.w / 2) / TILE);
      const tx = isSolid(this.get(cx, ty)) ? cx : solidL;
      return { tx, ty };
    }
    return null;
  }

  groundBelow(b: Body): boolean {
    const ty = Math.floor((b.y + b.h + 1) / TILE);
    const left = Math.floor(b.x / TILE);
    const right = Math.floor((b.x + b.w - 0.01) / TILE);
    const feet = b.y + b.h;
    for (let tx = left; tx <= right; tx++) {
      const t = this.get(tx, ty);
      if (isSolid(t)) return true;
      if (isOneWay(t) && !b.noCollide && Math.abs(feet - ty * TILE) < 1) return true;
    }
    return false;
  }

  /** Empuje horizontal con colisión (cintas transportadoras). */
  push(b: Body, dx: number) { this.moveX(b, dx); }

  /** Tile (de los tipos dados) justo debajo de los pies, o null. */
  tileUnder(b: Body, kinds: readonly number[]): { tx: number; ty: number; t: number } | null {
    const ty = Math.floor((b.y + b.h + 1) / TILE);
    const left = Math.floor(b.x / TILE), right = Math.floor((b.x + b.w - 0.01) / TILE);
    for (let tx = left; tx <= right; tx++) { const t = this.get(tx, ty); if (kinds.includes(t)) return { tx, ty, t }; }
    return null;
  }

  /** ¿Hay un tile del tipo dado justo debajo de los pies del cuerpo? */
  tileUnderFeet(b: Body, t: number): boolean {
    const ty = Math.floor((b.y + b.h + 1) / TILE);
    const left = Math.floor(b.x / TILE), right = Math.floor((b.x + b.w - 0.01) / TILE);
    for (let tx = left; tx <= right; tx++) if (this.get(tx, ty) === t) return true;
    return false;
  }

  overlapsSolid(x: number, y: number, w: number, h: number): boolean {
    const l = Math.floor(x / TILE), r = Math.floor((x + w - 0.01) / TILE);
    const t = Math.floor(y / TILE), bt = Math.floor((y + h - 0.01) / TILE);
    for (let ty = t; ty <= bt; ty++) for (let tx = l; tx <= r; tx++) if (isSolid(this.get(tx, ty))) return true;
    return false;
  }

  /** ¿Hay suelo justo delante de los pies? (para enemigos que no caen por los bordes) */
  hasGroundAhead(b: Body, dir: number): boolean {
    const x = dir > 0 ? b.x + b.w + 1 : b.x - 1;
    const t = this.get(Math.floor(x / TILE), Math.floor((b.y + b.h + 2) / TILE));
    return isSolid(t) || isOneWay(t);
  }
}

export function overlap(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
