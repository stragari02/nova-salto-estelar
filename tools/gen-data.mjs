// Genera shared/worlds.json y shared/levels/1-1.json
// Uso: node tools/gen-data.mjs
// Después de generarlos, los JSON son la fuente de verdad (se pueden editar a mano).
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = (p, data) => {
  const f = join(root, p);
  mkdirSync(dirname(f), { recursive: true });
  writeFileSync(f, JSON.stringify(data, null, 2) + '\n', 'utf8');
  console.log('escrito', p);
};

// ---------------------------------------------------------------- mundos
const L = 'nivel', F = 'fortaleza', N = 'nave', C = 'castillo';
const worlds = [
  { name: 'Pradera Lunar', theme: 'pradera', color: '#3ee6a8',
    nodes: [[L,'Despegue'],[L,'Colinas de Cristal'],[L,'Puentes de Luz'],[F,'Fortaleza Lunar'],[L,'Cráteres Saltarines'],[L,'Bosque de Esporas'],[L,'Cielo Nocturno'],[N,'Nave Gremlin I']] },
  { name: 'Dunas de Marte', theme: 'desierto', color: '#ff8a4c',
    nodes: [[L,'Arena Roja'],[L,'Torbellinos'],[L,'Cañón Oxidado'],[F,'Fortaleza de Óxido'],[L,'Oasis Perdido'],[L,'Tormenta de Polvo'],[L,'Pirámide Solar'],[N,'Nave Gremlin II']] },
  { name: 'Océano de Europa', theme: 'oceano', color: '#4cc3ff', levels: 9, forts: 2 },
  { name: 'Planeta Titán', theme: 'gigante', color: '#b4ff4c', levels: 6, forts: 2 },
  { name: 'Anillos de Saturno', theme: 'cielo', color: '#ffd84c', levels: 9, forts: 2 },
  { name: 'Glaciar de Plutón', theme: 'hielo', color: '#b8f0ff', levels: 10, forts: 3 },
  { name: 'Jungla de Tubos', theme: 'jungla', color: '#4cff7a', levels: 9, forts: 2 },
  { name: 'Núcleo Gremlin', theme: 'nucleo', color: '#ff4c6d',
    nodes: [[N,'Tanques Gremlin I'],[N,'Flota Gremlin I'],[L,'Tierra Oscura'],[L,'Lluvia de Meteoros'],[F,'Fortaleza Abismal'],[L,'Ríos de Magma'],[L,'Puente Final'],[N,'Tanques Gremlin II'],[F,'Fortaleza Sombría'],[L,'Laberinto de Tubos'],[L,'Cielo Rojo'],[N,'Flota Gremlin II'],[F,'Último Bastión'],[L,'Puertas del Núcleo'],[C,'Castillo del Rey Gremlin']] },
];

const romans = ['I','II','III','IV','V','VI','VII','VIII'];
const worldData = worlds.map((w, i) => {
  const wn = i + 1;
  let nodes = w.nodes;
  if (!nodes) {
    // Distribuye fortalezas entre los niveles y termina con la nave.
    nodes = [];
    const every = Math.floor(w.levels / (w.forts + 1));
    let f = 0;
    for (let l = 1; l <= w.levels; l++) {
      nodes.push([L, `${w.name.split(' ').pop()} ${l}`]);
      if (f < w.forts && l % every === 0 && l < w.levels) { f++; nodes.push([F, `Fortaleza ${f}`]); }
    }
    while (f < w.forts) { f++; nodes.push([F, `Fortaleza ${f}`]); }
    nodes.push([N, `Nave Gremlin ${romans[i]}`]);
  }
  let lc = 0, fc = 0, nc = 0;
  return {
    id: wn, name: w.name, theme: w.theme, color: w.color,
    nodes: nodes.map(([type, name]) => {
      const id = type === L ? `${wn}-${++lc}` : type === F ? `${wn}-F${++fc}` : type === C ? `${wn}-C` : `${wn}-N${++nc}`;
      return { id, type, name, level: id === '1-1' ? '1-1' : null };
    }),
  };
});
out('shared/worlds.json', { worlds: worldData });
console.log('total nodos:', worldData.reduce((s, w) => s + w.nodes.length, 0));

// ---------------------------------------------------------------- nivel 1-1
const W = 214, H = 17;
const g = Array.from({ length: H }, () => Array(W).fill(' '));
const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c; };
const fill = (x0, x1, y0, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
const ground = (x0, x1) => fill(x0, x1, 15, 16, 'G');
// Silo de 1 tile de ancho: '[' boca y '{' cuerpo
const pipe = (x, h) => { const top = 15 - h; set(x, top, '['); for (let y = top + 1; y <= 14; y++) set(x, y, '{'); };
const coins = (x0, x1, y) => { for (let x = x0; x <= x1; x++) set(x, y, 'o'); };
const stairsUp = (x, n, c = 'S') => { for (let i = 0; i < n; i++) fill(x + i, x + i, 14 - i, 14, c); };
const stairsDown = (x, n, c = 'S') => { for (let i = 0; i < n; i++) fill(x + i, x + i, 14 - (n - 1 - i), 14, c); };

// Tramo 1: introducción
ground(0, 68);
set(3, 14, 'P');
set(10, 11, '?');
set(14, 11, 'B'); set(15, 11, 'M'); set(16, 11, 'B'); set(17, 11, '?'); set(18, 11, 'B');
set(16, 7, '?');
set(21, 14, 'e');
pipe(25, 2);
coins(28, 30, 10);
pipe(33, 3); set(33, 11, 'p');
set(38, 14, 'e'); set(40, 14, 'e');
pipe(44, 4);
// plataformas con el fragmento 1
fill(49, 53, 11, 11, '=');
fill(54, 58, 8, 8, '=');
coins(55, 57, 7);
set(56, 5, '*');
set(52, 14, 'g');
set(62, 11, 'B'); set(63, 11, 'K'); set(64, 11, 'B');

// hueco 69-71
ground(72, 113);
set(76, 11, 'B'); set(77, 11, 'M'); set(78, 11, 'B');
fill(81, 88, 7, 7, 'B');
coins(82, 87, 6);
set(84, 6, 'e');
set(92, 14, 'w');
set(96, 11, '?'); set(97, 11, '?'); set(98, 11, 'U'); set(99, 11, '?');
set(98, 7, 'K');
set(103, 14, 'e'); set(105, 14, 'e');
set(106, 14, 'R'); // baliza intermedia
stairsUp(110, 4);
// hueco 114-116 con el fragmento 2 sobre el vacío
set(115, 7, '*');
coins(114, 116, 9);
ground(117, 160);
stairsDown(117, 4);
pipe(124, 2);
set(130, 14, 'g'); set(133, 14, 'g');
fill(137, 139, 10, 10, '=');
fill(142, 144, 7, 7, '=');
fill(147, 149, 10, 10, '=');
coins(137, 139, 9); coins(142, 144, 6); coins(147, 149, 9);
pipe(153, 3); set(153, 11, 'p');
set(158, 14, 'e');

// hueco 161-164
ground(165, 213);
set(168, 14, 'w'); set(172, 14, 'e'); set(174, 14, 'e');
// fragmento 3 encerrado en chatarra (hay que romper desde abajo en forma potenciada)
fill(181, 185, 10, 10, 'B');
set(181, 11, 'B'); set(185, 11, 'B');
set(183, 11, '*');
fill(181, 185, 12, 12, 'B');
set(178, 11, '?');
// escalera final
stairsUp(189, 8);
fill(197, 197, 7, 14, 'S');
coins(193, 196, 4);
set(205, 14, 'F');

const rows = g.map(r => r.join(''));
out('shared/levels/1-1.json', {
  id: '1-1',
  name: 'Despegue',
  world: 1,
  theme: 'pradera',
  time: 300,
  parTime: 90,
  music: 'pradera',
  rows,
});
