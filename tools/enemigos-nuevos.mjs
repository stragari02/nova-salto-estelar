// Reparte los ENEMIGOS NUEVOS (backlog P2-12; arte/enemigos, hojas 08 y 09) por los niveles ya generados,
// sin rehacer su diseño:
//
//   node tools/enemigos-nuevos.mjs        (los niveles que aún no los tienen)
//
//  · Cambia ~40 % de los enemigos de suelo (Chatarrín, Blindo, Blindo Jet) por los nuevos de su mundo:
//      Marte y Jungla ... reptiloides (Lagartón l, Raptoide r, Camaleón y) y Púa u
//      Europa ........... Púa u, Mecano k  (+ Medusas m en el agua)
//      Titán ............ Zorg z, Gloop j, Cabezón q
//      Saturno .......... Zorg z, Parpadeo t (+ un OVNI piloto v)
//      Plutón ........... Gloop j, Parpadeo t, Cabezón q, Mecano k
//      Núcleo ........... todos (+ Cañones de Bólidos n y un OVNI v)
//      Pradera (1-3+) ... alguna Púa
//      Fortalezas/castillo: Púa, Mecano (+ Blindos colgados h del techo)
//      Naves ............ Mecano (+ Cañones n y un OVNI v)
//  · El número total de enemigos de suelo no cambia (la dificultad sigue la curva del generador).
// Después: node tools/bot-niveles.mjs (los cañones son bloques sólidos) y node tools/ajustar-contrarreloj.mjs.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'shared', 'levels');
const NEW = /[umkvnhzjtqlry]/;
const HAND_MADE = new Set(['1-1', '1-2']);

function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const POOL = {
  pradera: ['u'], desierto: ['l', 'r', 'y', 'u'], oceano: ['u', 'k'], gigante: ['z', 'j', 'q'],
  cielo: ['z', 't'], hielo: ['j', 't', 'q', 'k'], jungla: ['l', 'r', 'y'], nucleo: ['z', 'j', 't', 'q', 'l', 'r', 'y', 'k', 'u'],
  fortaleza: ['u', 'k'], castillo: ['u', 'k', 'l'], nave: ['k'],
};

for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))) {
  const file = join(dir, f);
  const L = JSON.parse(readFileSync(file, 'utf8'));
  if (HAND_MADE.has(L.id) || L.rows.some(r => NEW.test(r))) continue;
  const R = rng(hash(L.id + ':enemigos'));
  const g = L.rows.map(r => [...r]);
  const H = g.length, W = Math.max(...L.rows.map(r => r.length));
  const get = (x, y) => g[y]?.[x] ?? ' ';
  const set = (x, y, c) => { if (y >= 0 && y < H && x >= 0 && x < W) g[y][x] = c; };
  const solid = c => 'GS<>VC'.includes(c);
  const near = (x, chars, d) => { for (let k = x - d; k <= x + d; k++) for (let y = 0; y < H; y++) if (chars.includes(get(k, y))) return true; return false; };
  const pX = (() => { for (let y = 0; y < H; y++) { const x = g[y].indexOf('P'); if (x >= 0) return x; } return 0; })();
  const d = (L.difficulty ?? 1) / 10;
  const added = { cambiados: 0, extra: [] };
  const theme = L.kind === 'nivel' ? L.theme : L.kind;
  const pool = POOL[theme] ?? [];
  const world = L.world;

  // 1) cambiar parte de los enemigos de suelo
  if (pool.length) {
    const share = theme === 'pradera' ? 0.2 : 0.4;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (!'egw'.includes(get(x, y)) || x < pX + 14) continue;
      if (!solid(get(x, y + 1)) && get(x, y) !== 'w') continue;
      if (R() < share) { set(x, y, pool[Math.floor(R() * pool.length)]); added.cambiados++; }
    }
  }

  // tramos llanos (para cañones y OVNIs): columnas con suelo a la misma altura
  const top = x => { for (let y = 3; y < H; y++) if (solid(get(x, y))) return y; return -1; };
  const flatSpot = (minX) => {
    for (let tries = 0; tries < 80; tries++) {
      const x = minX + Math.floor(R() * (W - minX - 30));
      const t = top(x);
      if (t < 5) continue;
      if (![-2, -1, 1, 2].every(k => top(x + k) === t)) continue;
      if (near(x, 'PRFM?BUK*J[{', 3)) continue;
      if (get(x, t - 1) !== ' ' || get(x, t - 2) !== ' ' || get(x, t - 3) !== ' ') continue;
      return { x, t };
    }
    return null;
  };

  // 2) Cañones de Bólidos
  const nCannons = L.kind === 'nave' ? 2 + (d > 0.6 ? 1 : 0) : theme === 'nucleo' ? 1 + (R() < 0.5 ? 1 : 0) : ['cielo', 'hielo', 'jungla'].includes(theme) && R() < 0.5 ? 1 : 0;
  for (let i = 0; i < nCannons; i++) {
    const s = flatSpot(pX + 20);
    if (!s) continue;
    set(s.x, s.t - 1, 'n'); set(s.x, s.t - 2, ' ');
    added.extra.push('cañón');
  }

  // 3) OVNI piloto (4 tiles por encima del suelo)
  if (['cielo', 'nucleo'].includes(theme) || (L.kind === 'nave' && d > 0.5)) {
    const s = flatSpot(Math.floor(W * 0.3));
    if (s && [1, 2, 3, 4].every(k => get(s.x, s.t - k) === ' ')) { set(s.x, s.t - 4, 'v'); added.extra.push('ovni'); }
  }

  // 4) Medusas en el agua (Europa)
  if (theme === 'oceano') {
    let n = 0;
    for (let x = pX + 12; x < W && n < 3; x++) {
      let wet = 0, y0 = -1;
      for (let y = 0; y < H; y++) if (get(x, y) === '~') { wet++; if (y0 < 0) y0 = y; }
      if (wet >= 3 && get(x - 1, y0 + 1) === '~' && get(x + 1, y0 + 1) === '~' && R() < 0.6) { set(x, y0 + 2, 'm'); n++; x += 12; added.extra.push('medusa'); }
    }
  }

  // 5) Blindos colgados del techo (fortalezas y castillo)
  if (L.kind === 'fortaleza' || L.kind === 'castillo') {
    let n = 0, want = L.kind === 'castillo' ? 4 : 2 + (d > 0.5 ? 1 : 0);
    for (let tries = 0; tries < 300 && n < want; tries++) {
      const x = pX + 16 + Math.floor(R() * (W - pX - 50));
      const t = top(x);
      if (t < 7 || get(x, 2) !== 'S' || get(x, 3) !== ' ') continue;
      let clear = true; for (let y = 3; y < t; y++) if (get(x, y) !== ' ' && get(x, y) !== 'o') clear = false;
      if (!clear || near(x, 'h', 6)) continue;
      set(x, 3, 'h'); n++; added.extra.push('colgado');
    }
  }

  if (!added.cambiados && !added.extra.length) { console.log(`${L.id.padEnd(5)} sin cambios`); continue; }
  L.rows = g.map(r => r.join(''));
  writeFileSync(file, JSON.stringify(L, null, 2) + '\n', 'utf8');
  console.log(`${L.id.padEnd(5)} ${theme.padEnd(9)} ${String(added.cambiados).padStart(2)} cambiados ${added.extra.join(' ')}`);
}
