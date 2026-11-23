// Coloca las TRAMPAS DE FORTALEZA (backlog P2-13; arte/trampas) en los niveles ya generados:
//
//   node tools/trampas.mjs        (los niveles que aún no tienen trampas)
//
//   ^  pinchos retráctiles: 2-3 tiles de suelo en un tramo llano
//   I  láser intermitente: del suelo al techo (solo donde hay techo)
//   O  barra de plasma giratoria: bloque pivote 3 tiles por encima del suelo
//   W  prensa Meteoro: bloque de 2×2 que cuelga del techo sobre un tramo llano
//
//   Fortalezas: 4-6 trampas (más con la dificultad) · Castillo: 8 · Núcleo (niveles): 1-2 (pinchos o láser).
// Después: node tools/bot-niveles.mjs (el bot esquiva láser, pinchos y barras) y node tools/ajustar-contrarreloj.mjs.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'shared', 'levels');

function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))) {
  const file = join(dir, f);
  const L = JSON.parse(readFileSync(file, 'utf8'));
  const indoor = L.kind === 'fortaleza' || L.kind === 'castillo';
  if (!indoor && !(L.kind === 'nivel' && L.theme === 'nucleo')) continue;
  if (L.rows.some(r => /[\^IOW]/.test(r))) continue;
  const R = rng(hash(L.id + ':trampas'));
  const g = L.rows.map(r => [...r]);
  const H = g.length, W = Math.max(...L.rows.map(r => r.length));
  const get = (x, y) => g[y]?.[x] ?? ' ';
  const set = (x, y, c) => { if (y >= 0 && y < H && x >= 0 && x < W) g[y][x] = c; };
  const solid = c => 'GS<>'.includes(c);
  /** fila del tile de suelo de arriba (suelo continuo desde abajo) o -1 */
  const top = x => { let y = H - 1; if (!solid(get(x, y))) return -1; while (y > 3 && solid(get(x, y - 1))) y--; return y; };
  const pX = (() => { for (let y = 0; y < H; y++) { const x = g[y].indexOf('P'); if (x >= 0) return x; } return 0; })();
  const arenaX = (() => { for (let y = 0; y < H; y++) for (const c of 'XYZ') { const x = g[y].indexOf(c); if (x >= 0) return x - 12; } return W; })();
  const used = [];
  const free = (x0, x1) => !used.some(([a, b]) => x1 >= a - 5 && x0 <= b + 5);
  const busy = (x0, x1) => { for (let x = x0 - 2; x <= x1 + 2; x++) for (let y = 0; y < H; y++) if ('PRFM?BUK*J[{pXYZnh'.includes(get(x, y))) return true; return false; };
  /** columna despejada (aire, monedas o enemigos de suelo) entre y0 e y1 */
  const clear = (x, y0, y1) => { for (let y = y0; y <= y1; y++) if (!' oegwulrytzjkq'.includes(get(x, y))) return false; return true; };
  const ceilingAt = x => { for (let y = 2; y >= 0; y--) if (get(x, y) === 'S') return y; return -1; };
  /** tramo llano de largo len que empieza en x */
  const flat = (x, len) => { const t = top(x); if (t < 5) return -1; for (let k = 1; k < len; k++) if (top(x + k) !== t) return -1; return t; };

  const d = (L.difficulty ?? 5) / 10;
  const want = L.kind === 'castillo' ? 8 : indoor ? 4 + Math.round(d * 2) : 1 + (R() < 0.5 ? 1 : 0);
  const kinds = indoor ? ['^', 'I', 'O', 'W'] : ['^', 'I'];
  const placed = [];
  for (let tries = 0; tries < 900 && placed.length < want; tries++) {
    const kind = kinds[placed.length % kinds.length === 0 && placed.length ? Math.floor(R() * kinds.length) : placed.length % kinds.length];
    const x = pX + 18 + Math.floor(R() * Math.max(1, arenaX - pX - 30));
    if (kind === '^') {
      const len = 2 + (R() < 0.5 ? 1 : 0), t = flat(x - 2, len + 4);
      if (t < 0 || !free(x, x + len) || busy(x, x + len - 1) || !clear(x, t - 2, t - 1)) continue;
      for (let k = 0; k < len; k++) { set(x + k, t, '^'); for (let y = t - 1; y >= t - 1 && 'egwulrytzjkq'.includes(get(x + k, y)); y--) set(x + k, y, ' '); }
      used.push([x, x + len]); placed.push('pinchos');
    } else if (kind === 'I') {
      const t = flat(x - 2, 5);
      const c = indoor ? ceilingAt(x) : -1;
      if (t < 0 || c < 0 || !free(x, x) || busy(x, x) || !clear(x, c + 1, t - 1)) continue;
      set(x, t - 1, 'I'); used.push([x, x]); placed.push('láser');
    } else if (kind === 'O') {
      const t = flat(x - 3, 7);
      if (t < 0 || t - 4 < 4 || !free(x - 2, x + 2) || busy(x - 3, x + 3)) continue;
      let ok = true; for (let k = -3; k <= 3; k++) if (!clear(x + k, Math.max(3, t - 7), t - 1)) ok = false;
      if (!ok) continue;
      set(x, t - 4, 'O'); used.push([x - 3, x + 3]); placed.push('barra');
    } else {
      const t = flat(x - 1, 4);
      if (t < 0 || ceilingAt(x) < 0 || ceilingAt(x + 1) < 0 || t - 3 < 5) continue;
      if (!free(x, x + 1) || busy(x, x + 1) || !clear(x, 3, t - 1) || !clear(x + 1, 3, t - 1)) continue;
      set(x, 3, 'W'); used.push([x, x + 1]); placed.push('prensa');
    }
  }
  if (!placed.length) { console.log(`${L.id.padEnd(5)} sin sitio`); continue; }
  L.rows = g.map(r => r.join(''));
  writeFileSync(file, JSON.stringify(L, null, 2) + '\n', 'utf8');
  console.log(`${L.id.padEnd(5)} ${placed.join(', ')}`);
}
