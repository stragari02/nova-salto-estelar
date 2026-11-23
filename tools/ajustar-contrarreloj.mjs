// Ajusta el tiempo del contrarreloj (parTime) de cada nivel a partir del recorrido del bot.
//
//   node tools/bot-niveles.mjs           (primero: genera tools/bot-informe.json)
//   node tools/ajustar-contrarreloj.mjs  (después: escribe parTime en shared/levels/*.json)
//
// El bot recorre el nivel de forma perfecta y sin enemigos, así que el objetivo le da margen:
//   parTime = tiempo del bot (Nova pequeña) × 2,3 + 12 s  (+ 20 s si hay jefe), redondeado hacia arriba a 5 s.
//   En las naves la cámara avanza sola: parTime = tiempo del bot + 10 s + 20 s del jefe.
// Si se vuelven a generar los niveles (tools/gen-levels.mjs), hay que repetir los dos pasos.
import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const informe = JSON.parse(readFileSync(join(root, 'tools', 'bot-informe.json'), 'utf8'));
const FACTOR = 2.3, BASE = 12, JEFE = 20;
let n = 0;
for (const [id, r] of Object.entries(informe)) {
  if (!r.pequeña?.ok) { console.log(`!! ${id}: el bot no lo completó; no se cambia`); continue; }
  const file = join(root, 'shared', 'levels', `${id}.json`);
  const raw = readFileSync(file, 'utf8');
  const L = JSON.parse(raw);
  const boss = L.rows.some(row => /[XYZ]/.test(row));
  // naves: la cámara marca el ritmo (no se puede ir más rápido): el objetivo es el recorrido + margen para el jefe
  const par = L.kind === 'nave'
    ? Math.ceil((r.pequeña.time + 10 + JEFE) / 5) * 5
    : Math.ceil((r.pequeña.time * FACTOR + BASE + (boss ? JEFE : 0)) / 5) * 5;
  if (par !== L.parTime) {
    console.log(`${id.padEnd(5)} ${String(L.parTime).padStart(4)} s → ${String(par).padStart(4)} s   (bot ${r.pequeña.time} s${boss ? ', con jefe' : ''})`);
    L.parTime = par;
    writeFileSync(file, JSON.stringify(L, null, 2) + '\n', 'utf8');
    n++;
  }
}
console.log(`\n${n} niveles con el contrarreloj ajustado`);
