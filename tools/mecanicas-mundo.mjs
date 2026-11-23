// Añade a los niveles ya generados la MECÁNICA PROPIA DE SU MUNDO (sin rehacer su diseño):
//
//   node tools/mecanicas-mundo.mjs          (los niveles que aún no la tienen)
//
//   Marte (desierto) ...... A  arena movediza: pozas de 3-4 tiles en tramos llanos
//   Europa (oceano) ....... ~  agua: la mayoría de los huecos se llenan de agua (con fondo) y se cruzan nadando
//   Titán (gigante) ....... V  géiseres en el suelo, con astrocitos muy arriba que solo se alcanzan con ellos
//   Saturno (cielo) ....... c  las plataformas flotantes pasan a ser nubes que se desvanecen al pisarlas
//   Plutón (hielo) ........    (todo el suelo resbala: no cambia el mapa)
//   Jungla ................ C  puentes de bloques que se derrumban sobre algunos huecos
//   Núcleo ................ < > cintas transportadoras en tramos llanos
//
// Solo afecta a los niveles normales (no a fortalezas, naves ni al castillo). Con semilla = id del reto.
// Después: node tools/bot-niveles.mjs (comprobar) y node tools/ajustar-contrarreloj.mjs.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'shared', 'levels');
const MECH_CHARS = /[~AVcC<>]/;

function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

class Grid {
  constructor(rows) { this.g = rows.map(r => [...r]); this.H = rows.length; this.W = Math.max(...rows.map(r => r.length)); }
  get(x, y) { return this.g[y]?.[x] ?? ' '; }
  set(x, y, c) { if (y >= 0 && y < this.H && x >= 0 && x < this.W) this.g[y][x] = c; }
  /** altura del suelo continuo desde abajo (0 = hueco) */
  top(x) { let h = 0; for (let y = this.H - 1; y >= 3; y--) { if ('GS'.includes(this.get(x, y))) h++; else break; } return h; }
  surfRow(x) { return this.H - this.top(x); }       // fila del tile superior del suelo
  /** tramos llanos [x0, x1] (misma altura, suelo G, sin cosas raras encima) */
  flats(minLen) {
    const out = []; let x0 = 0;
    for (let x = 1; x <= this.W; x++) {
      const same = x < this.W && this.top(x) === this.top(x0) && this.top(x) > 0 && this.get(x, this.surfRow(x)) === 'G';
      if (!same) { if (this.top(x0) > 0 && x - x0 >= minLen) out.push([x0, x - 1]); x0 = x; }
    }
    return out;
  }
  pits() {
    const out = []; let x0 = -1;
    for (let x = 0; x < this.W; x++) {
      const pit = this.top(x) === 0;
      if (pit && x0 < 0) x0 = x;
      if (!pit && x0 >= 0) { out.push([x0, x - 1]); x0 = -1; }
    }
    return out;
  }
  /** ¿hay algo importante (inicio, baliza, meta, fragmento, cristal, silo) cerca? */
  busy(x0, x1, margin = 2) {
    for (let x = x0 - margin; x <= x1 + margin; x++) for (let y = 0; y < this.H; y++) if ('PRF*J[{XYZ'.includes(this.get(x, y))) return true;
    return false;
  }
  rows() { return this.g.map(r => r.join('')); }
}

const apply = {
  desierto(G, R, always = false) {
    let n = 0;
    for (const [a, b] of G.flats(7)) {
      if (n >= 4 || (!always && R() < 0.25)) continue;
      const w = b - a + 1 >= 9 && R() < 0.5 ? 4 : 3, x0 = a + Math.floor((b - a + 1 - w) / 2);
      if (G.busy(x0, x0 + w - 1) || G.top(x0) < 3) continue;
      const s = G.surfRow(x0);
      for (let x = x0; x < x0 + w; x++) {
        G.set(x, s, 'A'); G.set(x, s + 1, 'A');
        for (let y = s - 1; y >= 3 && 'egwo'.includes(G.get(x, y)) && G.get(x, y) !== ' '; y--) G.set(x, y, ' ');
      }
      n++;
    }
    return n;
  },
  oceano(G, R) {
    let n = 0;
    for (const [a, b] of G.pits()) {
      if (a === 0 || b >= G.W - 1 || R() < 0.25) continue;
      const edge = Math.min(G.top(a - 1), G.top(b + 1));
      if (edge < 2) continue;
      const surface = G.H - edge + 1;          // un tile por debajo del borde más bajo
      for (let x = a; x <= b; x++) {
        G.set(x, G.H - 1, 'G');                // fondo: el agua no es mortal
        for (let y = surface; y <= G.H - 2; y++) if (' o'.includes(G.get(x, y))) G.set(x, y, '~');
      }
      n++;
    }
    return n;
  },
  gigante(G, R) {
    let n = 0;
    for (const [a, b] of G.flats(7)) {
      if (n >= 4 || R() < 0.4) continue;
      const x = a + 2 + Math.floor(R() * (b - a - 3));
      if (G.busy(x, x, 3)) continue;
      const s = G.surfRow(x);
      // sin techo ni bloques encima en 10 tiles
      let clear = true; for (let y = Math.max(0, s - 11); y < s; y++) if (!' o'.includes(G.get(x, y)) && !' o'.includes(G.get(x + 1, y))) clear = false;
      if (!clear) continue;
      G.set(x, s, 'V');
      if (G.get(x, s - 1) !== ' ') G.set(x, s - 1, ' ');
      // premio: astrocitos muy arriba (solo con el géiser)
      for (let y = Math.max(3, s - 10); y <= Math.max(3, s - 8); y++) if (G.get(x, y) === ' ') G.set(x, y, 'o');
      n++;
    }
    return n;
  },
  cielo(G, R) {
    let n = 0;
    for (let y = 0; y < G.H; y++) {
      let x = 0;
      while (x < G.W) {
        if (G.get(x, y) !== '=') { x++; continue; }
        let x1 = x; while (G.get(x1 + 1, y) === '=') x1++;
        if (R() < 0.75) { for (let k = x; k <= x1; k++) G.set(k, y, 'c'); n++; }
        x = x1 + 1;
      }
    }
    return n;
  },
  jungla(G, R) {
    let n = 0;
    for (const [a, b] of G.pits()) {
      const w = b - a + 1;
      if (a === 0 || w < 2 || w > 5 || R() < 0.4) continue;
      if (G.top(a - 1) !== G.top(b + 1)) continue;
      const s = G.surfRow(a - 1);
      let free = true; for (let x = a; x <= b; x++) if (G.get(x, s) !== ' ' && G.get(x, s) !== 'o') free = false;
      if (!free) continue;
      for (let x = a; x <= b; x++) G.set(x, s, 'C');
      n++;
    }
    // sin huecos adecuados: las plataformas flotantes pasan a ser bloques que se derrumban
    if (!n) for (let y = 0; y < G.H; y++) for (let x = 0; x < G.W; x++) if (G.get(x, y) === '=') { G.set(x, y, 'C'); n = 1; }
    return n;
  },
  nucleo(G, R) {
    let n = 0;
    for (const [a, b] of G.flats(7)) {
      if (n >= 4 || R() < 0.35) continue;
      const w = 4 + Math.floor(R() * 3), x0 = a + Math.floor((b - a + 1 - w) / 2);
      if (G.busy(x0, x0 + w - 1, 1)) continue;
      const s = G.surfRow(x0), ch = R() < 0.5 ? '<' : '>';
      for (let x = x0; x < x0 + w; x++) G.set(x, s, ch);
      n++;
    }
    return n;
  },
};

let changed = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))) {
  const file = join(dir, f);
  const L = JSON.parse(readFileSync(file, 'utf8'));
  if (L.kind !== 'nivel' || !apply[L.theme]) continue;
  if (L.rows.some(r => MECH_CHARS.test(r.replace(/[^~AVcC<>]/g, '')))) { console.log(`${L.id.padEnd(5)} ya tiene su mecánica`); continue; }
  const G = new Grid(L.rows);
  const R = rng(hash(L.id + ':mecanica'));
  let n = apply[L.theme](G, R);
  if (!n && L.theme === 'desierto') n = apply.desierto(G, R, true);   // al menos una poza
  if (!n) { console.log(`${L.id.padEnd(5)} ${L.theme}: sin sitio para la mecánica`); continue; }
  L.rows = G.rows();
  writeFileSync(file, JSON.stringify(L, null, 2) + '\n', 'utf8');
  changed++;
  console.log(`${L.id.padEnd(5)} ${L.theme.padEnd(9)} ${n} zona(s)`);
}
console.log(`\n${changed} niveles con su mecánica`);
