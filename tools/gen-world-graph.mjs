// Añade a shared/worlds.json los REQUISITOS de cada reto (campo "requires").
// Un reto se desbloquea cuando TODOS los retos de su lista están completados,
// así el jugador puede elegir el orden de los caminos que se abren.
//
//   node tools/gen-world-graph.mjs
//
// · Mundo 1: diseñado a mano (ver MUNDO1).
// · Resto: se genera a partir del orden de los nodos. Las fortalezas y naves son
//   "puertas" (requieren todo lo anterior); los niveles entre puertas se abren en
//   caminos paralelos y cruzados.
// · El primer reto de cada mundo requiere el último reto del mundo anterior.
import { readFileSync, writeFileSync } from 'node:fs';

const FILE = new URL('../shared/worlds.json', import.meta.url);
const data = JSON.parse(readFileSync(FILE, 'utf8'));

const MUNDO1 = {
  '1-1': [],
  '1-2': ['1-1'],
  '1-3': ['1-1', '1-2'],
  '1-F1': ['1-2'],
  '1-4': ['1-F1'],
  '1-5': ['1-F1'],
  '1-6': ['1-3', '1-4', '1-5'],
  '1-N1': ['1-6'],
};

let prevLast = null;
data.worlds.forEach((w, wi) => {
  if (wi === 0) {
    for (const n of w.nodes) n.requires = MUNDO1[n.id];
  } else {
    let frontier = prevLast ? [prevLast] : [];
    let group = [];
    let gi = 0;
    const flush = () => {
      const g = group; group = [];
      if (!g.length) return;
      const F = frontier;
      const v = gi++ % 2;
      if (g.length === 1) { g[0].requires = F; frontier = [g[0].id]; return; }
      if (g.length === 2) { g[0].requires = F; g[1].requires = F; frontier = [g[0].id, g[1].id]; return; }
      if (g.length === 3 && v === 0) {        // bifurcación: a → (b | c)
        g[0].requires = F; g[1].requires = [g[0].id]; g[2].requires = [g[0].id];
        frontier = [g[1].id, g[2].id]; return;
      }
      if (g.length === 3) {                   // dos caminos y uno cruzado: (a | b) , b → c
        g[0].requires = F; g[1].requires = F; g[2].requires = [g[1].id];
        frontier = [g[0].id, g[2].id]; return;
      }
      // 4 o más: parejas encadenadas en zigzag
      g[0].requires = F; g[1].requires = F;
      for (let i = 2; i < g.length; i++) g[i].requires = i % 2 === 0 ? [g[i - 2].id] : [g[i - 2].id, g[i - 3].id];
      frontier = [g[g.length - 2].id, g[g.length - 1].id];
    };
    for (const n of w.nodes) {
      if (n.type === 'nivel') { group.push(n); continue; }
      flush();
      n.requires = frontier;
      frontier = [n.id];
    }
    flush();
  }
  prevLast = w.nodes[w.nodes.length - 1].id;
});

writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
for (const w of data.worlds) {
  console.log(`Mundo ${w.id}`);
  for (const n of w.nodes) console.log(`  ${n.id.padEnd(5)} ← ${n.requires.join(', ') || '(inicio)'}`);
}
