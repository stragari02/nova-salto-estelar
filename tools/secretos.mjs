// Coloca los SECRETOS (backlog P2-16) en los niveles normales ya generados:
//
//   node tools/secretos.mjs        (los niveles que aún no tienen secretos)
//
//   H  bloque oculto: invisible; al golpearlo desde abajo aparece una caja con vida extra (~45 % de los niveles)
//   bonus  sala bonus: agachándose sobre un silo se entra en una sala de una pantalla llena de astrocitos; su silo
//          de salida devuelve a Nova más adelante, sobre otro silo (~50 % de los niveles; si no hay silos libres se
//          añaden silos de 2 tiles en tramos llanos)
//   warp   atajo entre mundos: en 1-3, 3-6 y 5-6 la sala bonus tiene además un Portal de salto (&) que abre el
//          primer reto de dos mundos más allá
//
// Después: node tools/bot-niveles.mjs (los silos nuevos cambian el recorrido) y node tools/ajustar-contrarreloj.mjs.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'shared', 'levels');
const ROOM_W = 25;
const WARPS = { '1-3': '3-1', '3-6': '5-1', '5-6': '7-1' };

function hash(s) { let h = 2166136261; for (const ch of s) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Sala bonus: H filas × 25 columnas; techo en la fila H-14 (la primera visible), suelo en las dos últimas. */
function room(H, R, warp) {
  const g = Array.from({ length: H }, (_, y) => {
    if (y <= H - 14) return [...'S'.repeat(ROOM_W)];
    if (y >= H - 2) return [...'G'.repeat(ROOM_W)];
    return [...('S' + ' '.repeat(ROOM_W - 2) + 'S')];
  });
  const set = (x, y, c) => { g[y][x] = c; };
  const x1 = warp ? 11 : 19;   // con portal, los astrocitos quedan a la izquierda
  const v = Math.floor(R() * 3);
  if (v === 0) {
    // tres filas de astrocitos
    for (const y of [H - 9, H - 7, H - 5]) for (let x = 5; x <= x1; x++) if ((x + y) % 2 === 0 || y === H - 5) set(x, y, 'o');
  } else if (v === 1) {
    // cajas con astrocitos encima y una multimoneda
    for (let x = 6; x <= x1; x += 2) set(x, H - 7, '?');
    set(warp ? 9 : 12, H - 7, 'K');
    for (let x = 5; x <= x1; x++) { set(x, H - 9, 'o'); set(x, H - 4, 'o'); }
  } else {
    // escalera de bloques con astrocitos
    for (let k = 0; k < 4; k++) { const x = 6 + k * 2; for (let y = H - 3 - k; y <= H - 3; y++) set(x, y, 'B'); set(x, H - 5 - k, 'o'); set(x + 1, H - 5 - k, 'o'); }
    for (let x = 14; x <= x1; x++) set(x, H - 8, 'o');
  }
  if (!warp && R() < 0.35) set(12, H - 11, 'U');   // a veces, una caja de vida extra
  // silo de salida (2 tiles)
  set(21, H - 4, '['); set(21, H - 3, '{');
  if (warp) set(16, H - 3, '&');
  return g.map(r => r.join(''));
}

for (const f of readdirSync(dir).filter(f => f.endsWith('.json')).sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))) {
  const file = join(dir, f);
  const L = JSON.parse(readFileSync(file, 'utf8'));
  if (L.kind !== 'nivel' || L.id === '1-1' || L.id === '1-2') continue;
  if (L.bonus || L.rows.some(r => r.includes('H'))) continue;
  const R = rng(hash(L.id + ':secretos'));
  const g = L.rows.map(r => [...r]);
  const H = g.length, W = Math.max(...L.rows.map(r => r.length));
  const get = (x, y) => g[y]?.[x] ?? ' ';
  const set = (x, y, c) => { if (y >= 0 && y < H && x >= 0 && x < W) g[y][x] = c; };
  const solid = c => 'GSB?MUKJ[{=<>VC'.includes(c);
  const top = x => { let y = H - 1; if (!'GS'.includes(get(x, y))) return -1; while (y > 3 && 'GS'.includes(get(x, y - 1))) y--; return y; };
  const flat = (x, len) => { const t = top(x); if (t < 5) return -1; for (let k = 1; k < len; k++) if (top(x + k) !== t) return -1; return t; };
  const clear = (x, y0, y1) => { for (let y = y0; y <= y1; y++) if (!' o'.includes(get(x, y))) return false; return true; };
  const busy = (x0, x1) => { for (let x = x0; x <= x1; x++) for (let y = 0; y < H; y++) if ('PRF*J[{pXYZ^IOW~AVcC<>'.includes(get(x, y))) return true; return false; };
  const pX = (() => { for (let y = 0; y < H; y++) { const x = g[y].indexOf('P'); if (x >= 0) return x; } return 0; })();
  const fX = (() => { for (let y = 0; y < H; y++) { const x = g[y].indexOf('F'); if (x >= 0) return x; } return W; })();
  const done = [];

  // ---- bloque oculto
  if (R() < 0.45 || WARPS[L.id]) {
    for (let k = 0; k < 400; k++) {
      const x = pX + 15 + Math.floor(R() * Math.max(1, fX - pX - 35));
      const t = flat(x - 1, 3);
      if (t < 0 || busy(x - 2, x + 2)) continue;
      if (![x - 1, x, x + 1].every(c => clear(c, Math.max(0, t - 7), t - 1))) continue;
      set(x, t - 4, 'H'); done.push(`bloque oculto (x ${x})`);
      break;
    }
  }

  // ---- sala bonus (y atajo)
  const warp = WARPS[L.id];
  if (warp || R() < 0.5) {
    /** silo libre (boca '[' sin Garfio encima) en [a, b] o -1 */
    const silos = [];
    for (let x = 0; x < W; x++) for (let y = 1; y < H; y++) if (get(x, y) === '[' && get(x, y - 1) !== 'p' && clear(x, Math.max(0, y - 3), y - 1)) silos.push([x, y]);
    const findSilo = (a, b) => silos.find(([x]) => x >= a && x <= b);
    const makeSilo = (a, b) => {
      for (let k = 0; k < 300; k++) {
        const x = a + Math.floor(R() * Math.max(1, b - a));
        const t = flat(x - 2, 5);
        if (t < 0 || busy(x - 3, x + 3) || !clear(x, Math.max(0, t - 6), t - 1) || !clear(x - 1, t - 3, t - 1) || !clear(x + 1, t - 3, t - 1)) continue;
        set(x, t - 1, '{'); set(x, t - 2, '['); silos.push([x, t - 2]);
        return [x, t - 2];
      }
      return null;
    };
    const span = fX - pX;
    const entry = findSilo(pX + 12, pX + Math.floor(span * 0.55)) ?? makeSilo(pX + 14, pX + Math.floor(span * 0.5));
    if (entry) {
      const exit = findSilo(entry[0] + 22, Math.min(fX - 14, entry[0] + 60)) ?? makeSilo(entry[0] + 24, Math.min(fX - 16, entry[0] + 55)) ?? entry;
      L.bonus = { entry, exit, rows: room(H, R, !!warp) };
      if (warp) L.bonus.warp = warp;
      done.push(`sala bonus (silo ${entry[0]} → ${exit[0]})${warp ? ` + atajo a ${warp}` : ''}`);
    }
  }

  if (!done.length) continue;
  L.rows = g.map(r => r.join(''));
  writeFileSync(file, JSON.stringify(L, null, 2) + '\n', 'utf8');
  console.log(`${L.id.padEnd(5)} ${done.join(', ')}`);
}
