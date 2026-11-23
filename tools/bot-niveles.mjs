// BOT DE PRUEBAS: comprueba que cada nivel se puede terminar.
//
//   node tools/bot-niveles.mjs            (todos los niveles)
//   node tools/bot-niveles.mjs 3-5 8-C    (solo esos)
//
// Usa la MISMA física que el juego: TileWorld.ts y el motor de Nova de web/src/physics/Mechanics.ts
// (stepMotor, el mismo que usa Player.update), empaquetados con esbuild, con los valores de shared/fisica.json.
// Incluye las mecánicas de cada mundo (agua, arena, géiseres, nubes, derrumbes, cintas, hielo); en las nubes
// y bloques que se derrumban el bot no puede quedarse quieto más de lo que aguantan.
//
// Busca un camino hasta el Portal probando acciones cada 0,1 s (correr, caminar, saltos cortos y
// largos, retroceder…) con una búsqueda "primero el más avanzado". Los enemigos y los jefes NO se
// simulan: el bot comprueba que el TERRENO se puede completar (huecos, escalones, lava, techos).
// Para los niveles con jefe, la meta es entrar en la arena.
//
// Resultado: tools/bot-informe.json con, por nivel, si llega, el tiempo de su recorrido (sirve de
// base para el contrarreloj) y, si no llega, el punto más lejano alcanzado.
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(join(root, 'web', 'package.json'));
const esbuild = require('esbuild');

// --- la física del juego, tal cual
const bundle = await esbuild.build({
  stdin: { contents: `export * from './src/physics/TileWorld.ts'; export * from './src/config.ts'; export * from './src/physics/Mechanics.ts'; export * from './src/physics/Traps.ts';`, resolveDir: join(root, 'web'), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', write: false,
});
const tmp = join(root, 'tools', '.bot-fisica.mjs');
writeFileSync(tmp, bundle.outputFiles[0].text);
const { TileWorld, T, LOOP, PLAYER, TILE, VIEW_W, stepMotor, buildTraps, trapHit, applyTrapTiles, autoScrollSpeed, autoScrollX, scrollBounds } = await import(pathToFileURL(tmp).href);

const CHAR = { G: T.Ground, B: T.Brick, '?': T.BoxCoin, M: T.BoxPower, U: T.BoxLife, K: T.BoxMulti, S: T.Solid, '=': T.Platform, '[': T.SiloTop, '{': T.SiloBody, J: T.Bounce, L: T.Lava,
  '~': T.Water, m: T.Water, A: T.Quicksand, V: T.Geyser, c: T.Cloud, C: T.Crumble, '<': T.ConvL, '>': T.ConvR };

// --- acciones: [dirección, correr, pulsar salto, mantener salto]
const ACTIONS = [
  [1, 1, 0, 0], [1, 1, 1, 1], [1, 1, 0, 1], [1, 1, 1, 0], [1, 0, 0, 0], [1, 0, 1, 1],
  [0, 0, 0, 0], [0, 0, 1, 1], [0, 0, 0, 1], [-1, 1, 0, 0], [-1, 1, 1, 1], [-1, 0, 0, 1],
];
const FRAMES = 6;          // frames por decisión (0,1 s a 60 FPS)
const DT = 1 / 60;

function loadLevel(file) {
  const L = JSON.parse(readFileSync(file, 'utf8'));
  const rows = L.rows, H = rows.length, W = Math.max(...rows.map(r => r.length));
  const world = new TileWorld(W, H);
  let start = null, goal = null, arena = null;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const ch = rows[y][x] ?? ' ';
    if (CHAR[ch] !== undefined) world.set(x, y, CHAR[ch]);
    if (ch === 'n') { world.set(x, y, T.Solid); world.set(x, y - 1, T.Solid); }   // Cañón de Bólidos (1×2 sólido)
    if (ch === 'P') start = { x: x * TILE + TILE / 2, foot: (y + 1) * TILE };
    if (ch === 'F') goal = x * TILE + TILE / 2;
    if ('XYZ'.includes(ch)) arena = x * TILE - TILE * 9;   // entrar en la arena (donde despierta el jefe)
  }
  applyTrapTiles(world, rows, T.Ground, T.Solid);   // pinchos = suelo · pivote de la barra = bloque
  const traps = buildTraps(rows, L.difficulty ?? 5);
  // naves: la cámara avanza sola hasta la arena del jefe (igual que en GameScene)
  let scroll = null;
  if (L.kind === 'nave') {
    const maxX = W * TILE - VIEW_W;
    const stop = arena !== null ? Math.max(0, Math.min(maxX, arena + TILE * 9 + TILE / 2 - TILE * 14)) : maxX;
    const camX0 = Math.max(0, Math.min(maxX, start.x - VIEW_W * 0.4));
    if (stop > camX0) scroll = { speed: autoScrollSpeed(L.difficulty ?? 5), stop, camX0 };
  }
  return { L, world, traps, scroll, start, goal: arena ?? goal - 18, W, slippery: L.theme === 'hielo', geyser: rows.some(r => r.includes('V')), swim: rows.some(r => /[~A]/.test(r)) };
}

function touchesLava(world, x, y, w, h) {
  const l = Math.floor(x / TILE), r = Math.floor((x + w) / TILE), t = Math.floor(y / TILE), b = Math.floor((y + h) / TILE);
  for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) if (world.get(tx, ty) === T.Lava) return true;
  return false;
}

/** Un frame de Nova con el motor del juego (physics/Mechanics.ts → stepMotor). Devuelve false si muere. */
function stepFrame(level, s, dir, run, pressed, down) {
  const world = level.world;
  const n = Math.max(1, Math.ceil(DT / LOOP.pasoFisicaMax - 1e-6)), h = DT / n;
  for (let i = 0; i < n; i++) {
    const ev = stepMotor(world, s, { dir, run, jumpPressed: pressed && i === 0, jumpDown: down }, h, { slippery: level.slippery, time: s.t + (s.f ?? 0) * DT + i * h });
    if (ev.died) return false;
    const b = s.body;
    if (b.y > world.pixelH + 40) return false;
    if (touchesLava(world, b.x + 4, b.y + 6, b.w - 8, b.h - 6)) return false;
    // trampas de reloj (láser, pinchos, barra): el bot no se deja tocar (ni siquiera con Nova grande)
    if (level.traps.length && trapHit(level.traps, s.t + (s.f ?? 0) * DT + i * h, b)) return false;
    if (level.scroll) {
      const cx = autoScrollX(s.t + (s.f ?? 0) * DT + i * h, level.scroll.camX0, level.scroll.speed, level.scroll.stop);
      if (cx < level.scroll.stop && scrollBounds(world, b, cx, VIEW_W)) return false;
    }
  }
  return true;
}
const clone = s => ({ body: { ...s.body }, pMeter: s.pMeter, jumpBuf: s.jumpBuf, coyote: s.coyote, jumpHeld: s.jumpHeld, t: s.t, standKey: s.standKey, standT: s.standT });
// con géiseres el momento del ciclo importa (en tramos de 0,2 s); si no, el tiempo no cuenta
const keyOf = (s, level) => `${level.geyser ? Math.floor((s.t % 3.2) / 0.2) : ''}${level.traps.length ? ':' + Math.floor((s.t % 78) / 0.2) : ''}${level.scroll ? ';' + Math.floor(s.t / 0.25) : ''},${Math.round(s.body.x / 6)},${Math.round(s.body.y / 6)},${Math.round(s.body.vx / 50)},${Math.round(s.body.vy / 100)},${s.body.onGround ? 1 : 0},${s.jumpHeld ? 1 : 0},${s.pMeter >= 1 ? 1 : 0}`;

/** Cola de prioridad simple (montículo binario) por avance. */
class Heap {
  constructor(score) { this.a = []; this.score = score; }
  push(v) { const a = this.a; a.push(v); let i = a.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (this.score(a[p]) >= this.score(a[i])) break; [a[p], a[i]] = [a[i], a[p]]; i = p; } }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (a.length) { a[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < a.length && this.score(a[l]) > this.score(a[m])) m = l; if (r < a.length && this.score(a[r]) > this.score(a[m])) m = r; if (m === i) break; [a[m], a[i]] = [a[i], a[m]]; i = m; } }
    return top;
  }
  get size() { return this.a.length; }
}

function solve(level, big = false, budget = 250000) {
  const { start, goal } = level;
  const w = big ? PLAYER.bigW : PLAYER.smallW, h = big ? PLAYER.bigH : PLAYER.smallH;
  const s0 = { body: { x: start.x - w / 2, y: start.foot - h, w, h, vx: 0, vy: 0, onGround: false, hitLeft: false, hitRight: false, hitCeil: false }, pMeter: 0, jumpBuf: 0, coyote: 0, jumpHeld: false, t: 0 };
  // prioridad: lo más a la derecha primero; a igualdad, lo más rápido
  const heap = new Heap(s => s.body.x - s.t * 30);
  const seen = new Set();
  heap.push(s0);
  let best = s0, expanded = 0;
  while (heap.size && expanded < budget) {
    const s = heap.pop();
    expanded++;
    if (s.body.x > best.body.x) best = s;
    if (s.body.x + s.body.w / 2 >= goal) return { ok: true, time: +s.t.toFixed(1), expanded };
    for (const [dir, run, press, down] of ACTIONS) {
      if (press && !(s.body.onGround || s.coyote > 0) && !level.swim) continue;   // pulsar en el aire no sirve (salvo nadando)
      const n = clone(s);
      let alive = true;
      for (let f = 0; f < FRAMES && alive; f++, n.f = f) alive = stepFrame(level, n, dir, !!run, !!press && f === 0, !!down);
      if (!alive) continue;
      n.t = s.t + FRAMES * DT;
      const k = keyOf(n, level);
      if (seen.has(k)) continue;
      seen.add(k);
      heap.push(n);
    }
  }
  return { ok: false, reachedTile: Math.floor((best.body.x + best.body.w / 2) / TILE), goalTile: Math.floor(goal / TILE), expanded };
}

// --- todos los niveles
const only = process.argv.slice(2);
const dir = join(root, 'shared', 'levels');
const files = readdirSync(dir).filter(f => f.endsWith('.json')).filter(f => !only.length || only.includes(f.replace('.json', '')));
const informe = {};
let ok = 0, fail = 0;
for (const f of files.sort((a, b) => a.localeCompare(b, 'es', { numeric: true }))) {
  const level = loadLevel(join(dir, f));
  const id = level.L.id;
  const small = solve(level, false);
  const big = small.ok ? solve(level, true) : { ok: false };
  informe[id] = { pequeña: small, grande: big, parTime: level.L.parTime };
  if (small.ok && big.ok) ok++; else fail++;
  const line = small.ok
    ? `✔ ${id.padEnd(5)} pequeña ${String(small.time).padStart(5)} s  ·  grande ${big.ok ? String(big.time).padStart(5) + ' s' : '✖ atascada'}  ·  contrarreloj actual ${level.L.parTime} s`
    : `✖ ${id.padEnd(5)} se atasca en el tile ${small.reachedTile} de ${small.goalTile}`;
  console.log(line);
}
writeFileSync(join(root, 'tools', 'bot-informe.json'), JSON.stringify(informe, null, 2) + '\n');
console.log(`\n${ok} niveles superables · ${fail} con problemas · informe en tools/bot-informe.json`);
