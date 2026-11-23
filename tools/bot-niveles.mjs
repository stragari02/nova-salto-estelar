// BOT DE PRUEBAS: comprueba que cada nivel se puede terminar.
//
//   node tools/bot-niveles.mjs            (todos los niveles)
//   node tools/bot-niveles.mjs 3-5 8-C    (solo esos)
//
// Usa la MISMA física que el juego: la colisión de web/src/physics/TileWorld.ts (empaquetada con
// esbuild) y los valores de shared/fisica.json, con el movimiento de Nova copiado de Player.update
// (aceleración, carrera, salto variable, coyote time, buffer de salto, cristal de rebote, lava).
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
  stdin: { contents: `export * from './src/physics/TileWorld.ts'; export * from './src/config.ts';`, resolveDir: join(root, 'web'), loader: 'ts' },
  bundle: true, format: 'esm', platform: 'node', write: false,
});
const tmp = join(root, 'tools', '.bot-fisica.mjs');
writeFileSync(tmp, bundle.outputFiles[0].text);
const { TileWorld, T, PHYS, LOOP, REBOTE, PLAYER, TILE } = await import(pathToFileURL(tmp).href);

const CHAR = { G: T.Ground, B: T.Brick, '?': T.BoxCoin, M: T.BoxPower, U: T.BoxLife, K: T.BoxMulti, S: T.Solid, '=': T.Platform, '[': T.SiloTop, '{': T.SiloBody, J: T.Bounce, L: T.Lava };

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
    if (ch === 'P') start = { x: x * TILE + TILE / 2, foot: (y + 1) * TILE };
    if (ch === 'F') goal = x * TILE + TILE / 2;
    if ('XYZ'.includes(ch)) arena = x * TILE - TILE * 9;   // entrar en la arena (donde despierta el jefe)
  }
  return { L, world, start, goal: arena ?? goal - 18, W };
}

function touchesLava(world, x, y, w, h) {
  const l = Math.floor(x / TILE), r = Math.floor((x + w) / TILE), t = Math.floor(y / TILE), b = Math.floor((y + h) / TILE);
  for (let ty = t; ty <= b; ty++) for (let tx = l; tx <= r; tx++) if (world.get(tx, ty) === T.Lava) return true;
  return false;
}

/** Un frame de Nova (copiado de Player.update, sin agacharse ni disparar). Devuelve false si muere. */
function stepFrame(world, s, dir, run, pressed, down) {
  const n = Math.max(1, Math.ceil(DT / LOOP.pasoFisicaMax - 1e-6)), h = DT / n;
  for (let i = 0; i < n; i++) {
    const b = s.b, jumpPressed = pressed && i === 0;
    const max = run ? (s.pMeter >= 1 ? PHYS.pSpeedMax : PHYS.runMax) : PHYS.walkMax;
    if (dir !== 0) {
      if (Math.sign(b.vx) === -dir && Math.abs(b.vx) > 30 && b.onGround) b.vx += dir * PHYS.skidDecel * h;
      else {
        const accel = b.onGround ? (run ? PHYS.accelRun : PHYS.accelGround) : PHYS.accelAir;
        if (Math.sign(b.vx) !== dir || Math.abs(b.vx) < max) {
          b.vx += dir * accel * h;
          if (Math.sign(b.vx) === dir && Math.abs(b.vx) > max) b.vx = dir * max;
        } else b.vx = dir * Math.max(max, Math.abs(b.vx) - PHYS.decelGround * h);
      }
    } else {
      const decel = b.onGround ? PHYS.decelGround : PHYS.decelAir;
      const v = Math.abs(b.vx) - decel * h;
      b.vx = v <= 0 ? 0 : Math.sign(b.vx) * v;
    }
    if (b.onGround) {
      if (run && dir !== 0 && Math.abs(b.vx) >= PHYS.runMax * 0.95) s.pMeter = Math.min(1, s.pMeter + h / PHYS.pMeterFill);
      else s.pMeter = Math.max(0, s.pMeter - h / PHYS.pMeterDrain);
    } else if (s.pMeter < 1) s.pMeter = Math.max(0, s.pMeter - h / (PHYS.pMeterDrain * 3));
    s.jumpBuf = jumpPressed ? PHYS.jumpBuffer : s.jumpBuf - h;
    s.coyote = b.onGround ? PHYS.coyoteTime : s.coyote - h;
    if (s.jumpBuf > 0 && s.coyote > 0) {
      const sr = Math.min(1, Math.abs(b.vx) / PHYS.runMax);
      b.vy = -(PHYS.jumpVel + PHYS.jumpVelRunBonus * sr + (s.pMeter >= 1 ? PHYS.jumpVelPBonus : 0));
      s.jumpHeld = true; s.jumpBuf = 0; s.coyote = 0;
    }
    if (!down) s.jumpHeld = false;
    let g = b.vy < 0 && s.jumpHeld ? PHYS.gravityRise : PHYS.gravityFall;
    if (s.jumpHeld && Math.abs(b.vy) < PHYS.apexThreshold) g *= PHYS.apexGravityMul;
    b.vy = Math.min(b.vy + g * h, PHYS.maxFall);
    world.move(b, h, PHYS.cornerCorrection);
    if (b.onGround && world.tileUnderFeet(b, T.Bounce)) {
      b.vy = -(down ? REBOTE.cristalMantenido : REBOTE.cristal); b.onGround = false;
      s.jumpHeld = down; s.coyote = 0; s.jumpBuf = 0;
    }
    if (b.y > world.pixelH + 40) return false;
    if (touchesLava(world, b.x + 4, b.y + 6, b.w - 8, b.h - 6)) return false;
  }
  return true;
}

const clone = s => ({ b: { ...s.b }, pMeter: s.pMeter, jumpBuf: s.jumpBuf, coyote: s.coyote, jumpHeld: s.jumpHeld, t: s.t });
const keyOf = s => `${Math.round(s.b.x / 6)},${Math.round(s.b.y / 6)},${Math.round(s.b.vx / 50)},${Math.round(s.b.vy / 100)},${s.b.onGround ? 1 : 0},${s.jumpHeld ? 1 : 0},${s.pMeter >= 1 ? 1 : 0}`;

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
  const { world, start, goal } = level;
  const w = big ? PLAYER.bigW : PLAYER.smallW, h = big ? PLAYER.bigH : PLAYER.smallH;
  const s0 = { b: { x: start.x - w / 2, y: start.foot - h, w, h, vx: 0, vy: 0, onGround: false, hitLeft: false, hitRight: false, hitCeil: false }, pMeter: 0, jumpBuf: 0, coyote: 0, jumpHeld: false, t: 0 };
  // prioridad: lo más a la derecha primero; a igualdad, lo más rápido
  const heap = new Heap(s => s.b.x - s.t * 30);
  const seen = new Set();
  heap.push(s0);
  let best = s0, expanded = 0;
  while (heap.size && expanded < budget) {
    const s = heap.pop();
    expanded++;
    if (s.b.x > best.b.x) best = s;
    if (s.b.x + s.b.w / 2 >= goal) return { ok: true, time: +s.t.toFixed(1), expanded };
    for (const [dir, run, press, down] of ACTIONS) {
      if (press && !(s.b.onGround || s.coyote > 0)) continue;   // pulsar en el aire no hace nada útil
      const n = clone(s);
      let alive = true;
      for (let f = 0; f < FRAMES && alive; f++) alive = stepFrame(world, n, dir, !!run, !!press && f === 0, !!down);
      if (!alive) continue;
      n.t = s.t + FRAMES * DT;
      const k = keyOf(n);
      if (seen.has(k)) continue;
      seen.add(k);
      heap.push(n);
    }
  }
  return { ok: false, reachedTile: Math.floor((best.b.x + best.b.w / 2) / TILE), goalTile: Math.floor(goal / TILE), expanded };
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
