// Genera TODOS los retos que aún no tienen nivel (shared/levels/<id>.json) y los registra en
// shared/worlds.json (campo "level" y nombre definitivo). 1-1 y 1-2 están hechos a mano y no se tocan.
//
//   node tools/gen-levels.mjs            (genera los que faltan)
//   node tools/gen-levels.mjs --force    (vuelve a generar todos los automáticos)
//   Después de generar: node tools/mecanicas-mundo.mjs (mecánica de cada mundo),
//   node tools/bot-niveles.mjs (comprueba que se pueden terminar) y
//   node tools/ajustar-contrarreloj.mjs (pone el contrarreloj a partir del recorrido del bot).
//
// Cómo se construye un nivel:
//  · Se encadenan "tramos" (suelo llano, bloques, escalones, huecos, silos con Garfio, plataformas,
//    cristales de rebote, lava…) elegidos con un generador aleatorio con semilla = id del reto
//    (siempre sale el mismo nivel).
//  · Cada tema (mundo) cambia qué tramos salen más: Europa tiene témpanos (plataformas), Saturno
//    islas de nubes, la Jungla silos con Garfio, el Núcleo lava…
//  · La dificultad (0-1) sube con el mundo y la posición del reto: huecos más anchos, más enemigos,
//    enemigos más duros (Blindo Jet, Bólidos).
//  · FORTALEZAS: interior con techo, fosos de lava, pilares, ~1,6× enemigos y un mini-jefe
//    (Guardián Gremlin) al final. Un grado más de dificultad que los niveles de su mundo.
//  · NAVES: cubiertas de metal flotando sobre el vacío, Bólidos, y el Capitán Gremlin al final.
//  · CASTILLO: fortaleza larga con mucha lava y el Rey Gremlin.
//  · Reglas que garantizan que se puede pasar: huecos ≤ 3 (≤ 4-5 con carrerilla en niveles difíciles),
//    escalones ≤ 3 tiles, plataformas a ≤ 3 tiles de altura; 3 fragmentos alcanzables por nivel.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const FORCE = process.argv.includes('--force');
const HAND_MADE = new Set(['1-1', '1-2']);
const H = 17;

// ------------------------------------------------------------------ nombres definitivos
const NAMES = {
  '1-5': 'Mar de la Tranquilidad',
  '3-1': 'Grietas de Hielo', '3-2': 'Géiseres Helados', '3-3': 'Bahía Congelada', '3-F1': 'Fortaleza Glaciar',
  '3-4': 'Corrientes Profundas', '3-5': 'Témpanos a la Deriva', '3-6': 'Arrecife de Cristal', '3-F2': 'Fortaleza Abisal',
  '3-7': 'Puente de Escarcha', '3-8': 'Faro de Europa', '3-9': 'Costa de Júpiter',
  '4-1': 'Bruma Naranja', '4-2': 'Lagos de Metano', '4-F1': 'Fortaleza de Ámbar', '4-3': 'Colinas Gigantes',
  '4-4': 'Dunas de Hidrocarburo', '4-F2': 'Fortaleza Brumosa', '4-5': 'Cañón del Kraken', '4-6': 'Lluvia de Metano',
  '5-1': 'Mar de Nubes', '5-2': 'Escalera de Anillos', '5-3': 'Viento Dorado', '5-F1': 'Fortaleza Celeste',
  '5-4': 'Islas Flotantes', '5-5': 'Lluvia de Diamantes', '5-6': 'División de Cassini', '5-F2': 'Fortaleza Anular',
  '5-7': 'Puente de Hielo Anular', '5-8': 'Tormenta Hexagonal', '5-9': 'Borde del Anillo',
  '6-1': 'Corazón de Plutón', '6-2': 'Llanura Helada', '6-F1': 'Fortaleza de Escarcha', '6-3': 'Montes de Hielo',
  '6-4': 'Sombra de Caronte', '6-F2': 'Fortaleza Polar', '6-5': 'Glaciar Resbaladizo', '6-6': 'Cuevas de Nitrógeno',
  '6-F3': 'Fortaleza Helada', '6-7': 'Picos Nevados', '6-8': 'Ventisca', '6-9': 'Lago Congelado', '6-10': 'Frontera del Cinturón',
  '7-1': 'Selva de Silos', '7-2': 'Raíces Metálicas', '7-3': 'Lianas de Cobre', '7-F1': 'Fortaleza Enredada',
  '7-4': 'Pantano de Aceite', '7-5': 'Laberinto Verde', '7-6': 'Copa de los Tubos', '7-F2': 'Fortaleza Oxidada',
  '7-7': 'Cascada de Engranajes', '7-8': 'Nido de Bólidos', '7-9': 'Claro Estelar',
};

// ------------------------------------------------------------------ azar con semilla
function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ------------------------------------------------------------------ constructor de niveles
class Builder {
  constructor(id, kind, theme, d, R) {
    this.id = id; this.kind = kind; this.theme = theme; this.d = d; this.R = R;
    this.W = 400; this.g = Array.from({ length: H }, () => Array(this.W).fill(' '));
    this.x = 0; this.h = 2;
    this.lava = kind === 'fortaleza' || kind === 'castillo' || theme === 'nucleo';
    this.indoor = kind === 'fortaleza' || kind === 'castillo';
    this.enemyMul = kind === 'fortaleza' ? 1.6 : kind === 'castillo' ? 1.8 : kind === 'nave' ? 1.3 : 1;
    this.frags = 0;
    this.pits = [];      // [x0, x1] de cada hueco (para validar)
  }
  rnd(a, b) { return a + Math.floor(this.R() * (b - a + 1)); }
  chance(p) { return this.R() < p; }
  pick(arr) { return arr[Math.floor(this.R() * arr.length)]; }
  set(x, y, c) { if (x >= 0 && x < this.W && y >= 0 && y < H) this.g[y][x] = c; }
  get(x, y) { return this.g[y]?.[x] ?? ' '; }
  /** fila donde se apoya algo sobre suelo de altura h */
  stand(h = this.h) { return H - 1 - h; }
  surf(h = this.h) { return H - h; }
  column(x, h, ch = 'G') { for (let y = H - h; y < H; y++) this.set(x, y, ch); }
  ground(len, h = this.h) { for (let i = 0; i < len; i++) this.column(this.x + i, h); this.h = h; this.x += len; }
  pit(len) {
    this.pits.push([this.x, this.x + len - 1]);
    if (this.lava) for (let i = 0; i < len; i++) { this.set(this.x + i, H - 1, 'L'); this.set(this.x + i, H - 2, 'L'); }
    this.x += len;
  }
  coins(x0, x1, y) { for (let x = x0; x <= x1; x++) if (this.get(x, y) === ' ') this.set(x, y, 'o'); }
  arc(x0, len, yTop) { for (let i = 0; i < len; i++) { const t = len === 1 ? 0.5 : i / (len - 1); this.set(x0 + i, yTop + Math.round(4 * (t - 0.5) ** 2 * 2), 'o'); } }

  // ---------------- enemigos según la dificultad
  enemyChar() {
    const d = this.d, pool = ['e', 'e', 'g'];
    if (d > 0.2) pool.push('g');
    if (d > 0.3) pool.push('w');
    if (d > 0.55) pool.push('w', 'g');
    return this.pick(pool);
  }
  enemies(x0, x1, base) {
    const n = Math.round(base * this.enemyMul * (0.6 + this.d * 0.9));
    for (let i = 0; i < n; i++) {
      const x = this.rnd(x0, x1);
      const y = this.standAt(x);
      if (y !== null && this.get(x, y) === ' ') this.set(x, y, this.enemyChar());
    }
    if (this.d > 0.3 && this.chance(0.25 * this.enemyMul)) {
      const x = this.rnd(x0, x1), y = this.standAt(x);
      if (y !== null && y - 3 > 3) this.set(x, y - 3, 'b');
    }
  }
  /**
   * Fila libre encima del suelo en la columna x (o null si es un hueco o lava).
   * Se busca DESDE ABAJO: la columna sólida continua desde el fondo; así los techos y bloques
   * colgantes de las fortalezas no cuentan como suelo.
   */
  standAt(x) {
    if (!'GS'.includes(this.get(x, H - 1))) return null;
    let y = H - 1;
    while (y > 3 && 'GS[{'.includes(this.get(x, y - 1))) y--;
    const free = y - 1;
    return free > 3 && this.get(x, free) === ' ' ? free : null;
  }

  // ---------------- tramos
  flat() {
    const len = this.rnd(6, 10), x0 = this.x;
    this.ground(len);
    if (this.chance(0.5)) this.coins(x0 + 1, x0 + len - 2, this.stand() - 2);
    this.enemies(x0 + 2, x0 + len - 1, 1);
  }
  blocks() {
    const len = this.rnd(8, 11), x0 = this.x;
    this.ground(len);
    const pat = this.pick(['?B?', 'BMB', '?K?', 'B?B?B', '??', 'B?BMB', 'BUB']);
    const y = this.stand() - 3, bx = x0 + Math.floor((len - pat.length) / 2);
    [...pat].forEach((c, i) => this.set(bx + i, y, c));
    if (this.chance(0.35)) this.coins(bx, bx + pat.length - 1, y - 4 >= 3 ? y - 4 : y - 1);
    this.enemies(x0 + 2, x0 + len - 1, 1);
  }
  steps() {
    const up = this.h <= 4 ? true : this.h >= 7 ? false : this.chance(0.5);
    const n = this.rnd(2, 4);
    for (let i = 0; i < n; i++) this.ground(this.rnd(2, 3), Math.max(1, Math.min(9, this.h + (up ? 1 : -1))));
    this.ground(this.rnd(3, 5));
  }
  gap() {
    const maxW = this.d < 0.35 ? 3 : this.d < 0.7 ? 4 : 5;
    const w = this.rnd(2, maxW);
    this.ground(this.rnd(2, 4));
    const x0 = this.x;
    this.pit(w);
    // al otro lado: misma altura o ±1 (nunca más alto si el hueco es ancho)
    const dh = w >= 4 ? this.rnd(-1, 0) : this.rnd(-1, 1);
    this.ground(this.rnd(4, 7), Math.max(1, Math.min(8, this.h + dh)));
    if (this.chance(0.6)) this.arc(x0, w, this.stand() - 4);
  }
  plateau() {
    const x0 = this.x;
    this.ground(2, Math.min(8, this.h + 1));
    const len = this.rnd(6, 9);
    this.ground(len, Math.min(9, this.h + this.rnd(1, 2)));
    this.enemies(x0 + 3, x0 + 2 + len, 1.4);
    this.coins(x0 + 3, x0 + 1 + len, this.stand() - 1);
    this.ground(2, Math.max(2, this.h - 2));
  }
  pipe() {
    const len = this.rnd(7, 10), x0 = this.x;
    this.ground(len);
    const px = x0 + Math.floor(len / 2), ph = this.rnd(2, 3), top = this.stand() - ph + 1;
    this.set(px, top, '[');
    for (let y = top + 1; y <= this.stand(); y++) this.set(px, y, '{');
    if (this.d > 0.1 || this.chance(0.5)) this.set(px, top - 1, 'p');
    if (this.chance(0.4)) this.enemies(x0 + 1, px - 2, 0.8);
  }
  floats() {
    // plataformas atravesables sobre un hueco ancho (témpanos, nubes, islas)
    this.ground(3);
    const n = this.rnd(2, 3);
    let px = this.x + 1;
    const y0 = this.stand() - 2;
    const x0 = this.x;
    for (let i = 0; i < n; i++) {
      const y = y0 - (i % 2) * 2;
      for (let k = 0; k < 3; k++) this.set(px + k, y, '=');
      this.coins(px, px + 2, y - 1);
      px += 3 + this.rnd(2, 3);
    }
    const w = px - x0;
    this.pits.push([x0, x0 + w - 1]);
    if (this.lava) for (let i = 0; i < w; i++) { this.set(x0 + i, H - 1, 'L'); this.set(x0 + i, H - 2, 'L'); }
    this.x += w;
    this.ground(this.rnd(4, 6));
    this.pits[this.pits.length - 1].floats = true;
  }
  crystal() {
    // Cristal de rebote junto a un muro alto con monedas arriba
    const x0 = this.x;
    this.ground(5);
    this.set(x0 + 2, this.stand(), 'J');
    const hi = Math.min(10, this.h + 6);
    const wall = this.rnd(5, 7);
    this.ground(wall, hi);
    this.coins(this.x - wall + 1, this.x - 2, this.stand() - 1);
    this.enemies(this.x - wall + 2, this.x - 1, 0.7);
    // bajada en escalones
    while (this.h > 3) this.ground(2, this.h - 2);
  }
  pyramid() {
    const top = Math.min(this.h + 4, 9);
    while (this.h < top) this.ground(1, this.h + 1);
    this.ground(1);
    this.pit(2);
    this.ground(1);
    while (this.h > 2) this.ground(1, this.h - 1);
    this.ground(3);
  }
  pillars() {
    // fortaleza: pilares sólidos que hay que saltar, con lava entre algunos
    for (let i = 0; i < this.rnd(2, 3); i++) {
      this.ground(this.rnd(3, 4));
      const ph = this.rnd(2, 3);
      for (let y = this.stand() - ph + 1; y <= this.stand(); y++) { this.set(this.x, y, 'S'); this.set(this.x + 1, y, 'S'); }
      this.ground(2);
      if (this.chance(0.5)) this.pit(this.rnd(2, 3));
    }
    this.ground(3);
  }
  lowCeiling() {
    // fortaleza: techo bajo (bloques colgando) — sin huecos debajo
    const len = this.rnd(8, 12), x0 = this.x;
    this.ground(len);
    const ceilBottom = this.stand() - 4;
    for (let x = x0 + 1; x < x0 + len - 1; x++) for (let y = 3; y <= ceilBottom; y++) this.set(x, y, 'S');
    this.coins(x0 + 2, x0 + len - 3, this.stand() - 1);
    this.enemies(x0 + 3, x0 + len - 2, 1.2);
  }
  deck() {
    // nave: cubierta de metal sobre el vacío
    const len = this.rnd(6, 12), x0 = this.x;
    // nunca más de 1 tile por encima de la cubierta anterior (se llega saltando un hueco)
    this.ground(len, Math.min(this.rnd(3, 6), this.h + 1));
    if (this.chance(0.4)) { const px = x0 + this.rnd(2, len - 3), top = this.stand() - 1; this.set(px, top, '['); this.set(px, top + 1, '{'); this.set(px, top - 1, 'p'); }
    this.enemies(x0 + 1, x0 + len - 1, 1);
    if (this.chance(0.2 + this.d * 0.2)) { const y = this.stand() - this.rnd(3, 4); this.set(x0 + this.rnd(1, len - 1), y, 'b'); }
    // hueco hasta la siguiente cubierta (la siguiente nunca está > 2 tiles más alta)
    this.pit(this.rnd(2, this.d > 0.6 ? 4 : 3));
    this.h = Math.min(this.h, 4);
  }

  // ---------------- fragmentos estelares (3 por nivel, cada uno con una forma distinta de llegar)
  fragHigh() {
    const x0 = this.x;
    this.ground(7);
    this.set(x0 + 3, this.stand(), 'J');
    this.set(x0 + 3, Math.max(3, this.stand() - 8), '*');
    this.frags++;
  }
  fragGap() {
    this.ground(3);
    const x0 = this.x;
    this.pit(3);
    this.set(x0 + 1, this.stand() - 3, '*');
    this.ground(5);
    this.frags++;
  }
  fragPlatform() {
    const x0 = this.x;
    this.ground(9);
    const y = this.stand() - 3;
    for (let k = 3; k <= 5; k++) this.set(x0 + k, y, '=');
    this.set(x0 + 4, y - 1, '*');
    this.coins(x0 + 3, x0 + 5, y - 2);
    this.frags++;
  }

  // ---------------- cantidad de enemigos según la dificultad
  /**
   * Ajusta el número de enemigos a un objetivo que crece con la dificultad y la longitud:
   *   objetivo = longitud × (0,035 + 0,045 × d) × tipo   (fortaleza ×1,4 · castillo ×1,5 · nave ×1,1)
   * Añade enemigos en suelo libre (lejos del inicio y separados entre sí) o quita los que sobran.
   * Los Garfio (p) de los silos no cuentan ni se quitan.
   */
  balanceEnemies() {
    const mul = { fortaleza: 1.4, castillo: 1.5, nave: 1.1 }[this.kind] ?? 1;
    const target = Math.round(this.x * (0.035 + 0.045 * this.d) * mul);
    const list = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < this.x; x++) if ('egwb'.includes(this.get(x, y))) list.push([x, y]);
    // sobran: se quitan al azar
    while (list.length > target) { const [x, y] = list.splice(Math.floor(this.R() * list.length), 1)[0]; this.set(x, y, ' '); }
    // faltan: se añaden en suelo libre, a ≥ 3 tiles de otro enemigo y fuera de la zona de inicio
    let tries = 0;
    while (list.length < target && tries++ < 600) {
      const x = this.rnd(16, this.x - 2), y = this.standAt(x);
      if (y === null || list.some(([ex]) => Math.abs(ex - x) < 3)) continue;
      const air = this.d > 0.3 && this.chance(0.15) && y - 3 > 3;
      const yy = air ? y - 3 : y;
      if (this.get(x, yy) !== ' ') continue;
      this.set(x, yy, air ? 'b' : this.enemyChar());
      list.push([x, yy]);
    }
  }

  // ---------------- power-ups garantizados
  // Regla: cada nivel tiene una caja de power-up (M) al empezar y otra justo después de la baliza;
  // los de dificultad ≥ 5 otra más hacia el 75 %; y los niveles con jefe una antes de la arena.
  // (Además de las que salgan al azar en las filas de bloques.) La caja da el siguiente poder:
  // Traje de combate → ECO → Campo de fuerza.
  powerBox() {
    const x0 = this.x;
    this.ground(8);
    const y = this.stand() - 3;
    const pat = this.chance(0.3) ? 'BMU' : this.pick(['?M?', 'BMB', 'M']);
    const bx = x0 + 4 - Math.floor(pat.length / 2);
    [...pat].forEach((c, i) => this.set(bx + i, y, c));
  }
  start() {
    this.ground(10, 2);
    this.set(3, this.stand(), 'P');
    this.set(6, this.stand() - 3, 'M');   // un power-up al empezar (en todos los niveles)
  }
  checkpoint() {
    const x0 = this.x;
    this.ground(10, Math.max(2, Math.min(this.h, 5)));
    this.set(x0 + 3, this.stand(), 'R');
    this.set(x0 + 7, this.stand() - 3, 'M');   // otro power-up al reaparecer en la baliza
  }
  finish(boss) {
    // descenso a la altura 2 y meta (con arena cerrada si hay jefe)
    while (this.h > 2) this.ground(2, this.h - 1);
    while (this.h < 2) this.ground(2, this.h + 1);
    if (boss) this.powerBox();   // prepararse para el jefe
    if (boss) {
      const x0 = this.x;
      this.ground(26, 2);
      this.set(x0 + 17, this.stand(), boss);
      this.set(x0 + 22, this.stand(), 'F');
      for (let y = 3; y <= this.stand(); y++) this.set(x0 + 25, y, 'S');
      this.W = x0 + 26;
    } else {
      const x0 = this.x;
      this.ground(16, 2);
      this.set(x0 + 9, this.stand(), 'F');
      this.W = x0 + 16;
    }
  }

  build() {
    const k = this.kind, th = this.theme;
    const target = k === 'nave' ? 150 + Math.round(this.d * 50) : k === 'castillo' ? 240 : k === 'fortaleza' ? 150 + Math.round(this.d * 60) : 160 + Math.round(this.d * 70);
    // pesos de los tramos según el tipo y el tema
    let W;
    if (k === 'fortaleza' || k === 'castillo') W = { flat: 2, blocks: 1, gap: 4, pillars: 3, lowCeiling: 2, steps: 1, floats: 1 };
    else if (k === 'nave') W = { deck: 6, floats: 1 };
    else {
      W = { flat: 3, blocks: 3, steps: 2, gap: 3, plateau: 2, pipe: 2, floats: 1, crystal: 1, pyramid: 1 };
      if (th === 'pradera') { W.crystal = 2; }
      if (th === 'desierto') { W.pyramid = 3; W.steps = 3; }
      if (th === 'oceano') { W.floats = 4; }
      if (th === 'gigante') { W.plateau = 4; W.steps = 3; }
      if (th === 'cielo') { W.floats = 5; W.gap = 4; }
      if (th === 'hielo') { W.gap = 5; W.crystal = 2; }
      if (th === 'jungla') { W.pipe = 6; }
      if (th === 'nucleo') { W.gap = 5; W.pillars = 1; }
    }
    const bag = Object.entries(W).flatMap(([n, w]) => Array(w).fill(n));
    const fragAt = [0.22, 0.5, 0.78].map(f => Math.round(target * f));
    const fragKinds = this.kind === 'nave' ? ['fragPlatform', 'fragGap', 'fragPlatform'] : [this.pick(['fragHigh', 'fragPlatform']), 'fragGap', this.pick(['fragPlatform', 'fragHigh'])];
    this.start();
    let checkpointDone = false, fi = 0, last = '';
    let extraBox = this.d >= 0.45;   // dificultad ≥ 5: una caja más hacia el 75 %
    while (this.x < target) {
      if (fi < 3 && this.x >= fragAt[fi]) { this[fragKinds[fi]](); fi++; continue; }
      if (!checkpointDone && this.x >= target * 0.5) { this.checkpoint(); checkpointDone = true; continue; }
      if (extraBox && this.x >= target * 0.72) { this.powerBox(); extraBox = false; continue; }
      let seg = this.pick(bag);
      if (seg === last && seg !== 'deck') seg = this.pick(bag);
      last = seg;
      this[seg]();
    }
    while (fi < 3) { this[fragKinds[fi]](); fi++; }
    if (!checkpointDone) this.checkpoint();
    this.balanceEnemies();
    const boss = k === 'fortaleza' ? 'X' : k === 'nave' ? 'Y' : k === 'castillo' ? 'Z' : null;
    this.finish(boss);
    // interiores: techo de metal (filas 0-2) en todo el nivel
    if (this.indoor) for (let x = 0; x < this.W; x++) for (let y = 0; y <= 2; y++) this.set(x, y, 'S');
    return this.g.map(r => r.slice(0, this.W).join(''));
  }
}

// ------------------------------------------------------------------ validación
function validate(id, rows) {
  const errs = [];
  const all = rows.join('\n');
  for (const c of ['P', 'F']) if ((all.match(new RegExp(`\\${c}`, 'g')) ?? []).length !== 1) errs.push(`${c} debe aparecer una vez`);
  if ((all.match(/\*/g) ?? []).length !== 3) errs.push('debe haber 3 fragmentos');
  // anchura de huecos sin plataformas y escalones (el suelo = columna sólida continua desde abajo;
  // techos, bloques colgantes y la pared de la arena no cuentan)
  const W = rows[0].length;
  const top = x => { let h = 0; for (let y = H - 1; y >= 3; y--) { if ('GSJ'.includes(rows[y][x])) h++; else break; } return h; };
  const crystalNear = x => { for (let k = x - 6; k < x; k++) for (let y = 3; y < H; y++) if (rows[y][k] === 'J') return true; return false; };
  const arenaWall = x => x >= W - 1;
  let run = 0, prev = top(0);
  for (let x = 0; x < W; x++) {
    const t = top(x);
    if (t === 0) { run++; continue; }
    const floats = rows.some(r => r.slice(Math.max(0, x - run), x).includes('='));
    if (run > 5 && !floats) errs.push(`hueco de ${run} en x=${x - run}`);
    if (t - prev > 3 && run === 0 && !crystalNear(x) && !arenaWall(x)) errs.push(`escalón de ${t - prev} en x=${x}`);
    if (run > 0 && t - prev > 1 && !floats) errs.push(`hueco ${run} subiendo ${t - prev} en x=${x - run}`);
    run = 0; prev = t;
  }
  return errs;
}

// ------------------------------------------------------------------ todos los retos
const worldsFile = join(root, 'shared/worlds.json');
const data = JSON.parse(readFileSync(worldsFile, 'utf8'));
const KIND_THEME = { fortaleza: 'fortaleza', nave: 'nave', castillo: 'castillo' };
let made = 0, problems = 0;
// Orden global de los retos (1 → 90) para que la dificultad suba poco a poco a lo largo de todo el juego
const ORDER = data.worlds.flatMap(w => w.nodes.map(n => n.id));
data.worlds.forEach((w, wi) => {
  w.nodes.forEach((n) => {
    if (NAMES[n.id]) n.name = NAMES[n.id];
    if (HAND_MADE.has(n.id)) { n.level = n.id; return; }
    const file = join(root, `shared/levels/${n.id}.json`);
    n.level = n.id;
    if (existsSync(file) && !FORCE) return;
    // dificultad: sube de forma continua con la posición del reto en el juego (0 → 1),
    // con una curva suave (p^0,85) y un pequeño extra en fortalezas (+0,07) y naves (+0,04)
    const kind = n.type === 'nivel' ? 'nivel' : n.type;
    const prog = ORDER.indexOf(n.id) / (ORDER.length - 1);
    let d = Math.pow(prog, 0.85);
    if (kind === 'fortaleza') d += 0.07;
    if (kind === 'nave') d += 0.04;
    if (kind === 'castillo') d = 1;
    d = Math.min(1, d);
    const theme = KIND_THEME[kind] ?? w.theme;
    const b = new Builder(n.id, kind, theme, d, rng(hash(n.id)));
    const rows = b.build();
    const errs = validate(n.id, rows);
    if (errs.length) { problems++; console.log(`!! ${n.id}: ${errs.join('; ')}`); }
    const Wd = rows[0].length;
    const parTime = Math.round((Wd * 0.5 + (kind === 'nivel' ? 0 : 25)) / 5) * 5;
    const out = {
      id: n.id, name: n.name, world: w.id, theme, kind, difficulty: Math.max(1, Math.round(1 + d * 9)),
      time: Wd > 220 ? 400 : 300, parTime, music: theme, rows,
    };
    writeFileSync(file, JSON.stringify(out, null, 2) + '\n', 'utf8');
    made++;
    console.log(`${n.id.padEnd(5)} ${theme.padEnd(9)} dif ${String(out.difficulty).padStart(2)}  ${Wd} tiles  ${n.name}`);
  });
});
writeFileSync(worldsFile, JSON.stringify(data, null, 2) + '\n');
console.log(`\n${made} niveles generados · ${problems} con avisos`);
