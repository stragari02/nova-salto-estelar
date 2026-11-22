// Genera shared/levels/1-2.json — "Colinas de Cristal"
// Uso: node tools/gen-level-1-2.mjs
// Idea del nivel: terreno de colinas + Cristal de rebote (J). Después de generarlo, el JSON es la fuente de verdad.
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const W = 206, H = 17;
const g = Array.from({ length: H }, () => Array(W).fill(' '));
const set = (x, y, c) => { if (x >= 0 && x < W && y >= 0 && y < H) g[y][x] = c; };
const fill = (x0, x1, y0, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
/** Suelo de altura h (en tiles desde abajo) entre x0 y x1. Superficie en la fila 17-h; se está de pie en la fila 16-h. */
const hill = (x0, x1, h) => fill(x0, x1, H - h, H - 1, 'G');
const stand = (h) => H - 1 - h; // fila donde se apoya algo sobre una colina de altura h
// Silo de 1 tile de ancho: '[' boca y '{' cuerpo
const pipe = (x, h) => { const top = 15 - h; set(x, top, '['); for (let y = top + 1; y <= 14; y++) set(x, y, '{'); };
const coins = (x0, x1, y) => { for (let x = x0; x <= x1; x++) set(x, y, 'o'); };

// A · inicio
hill(0, 12, 2);
set(3, stand(2), 'P');
coins(7, 9, 11); set(10, 11, '?');

// B · primeras colinas
hill(13, 16, 3); hill(17, 21, 4); hill(22, 25, 3);
coins(18, 20, stand(4) - 1); set(19, 8, '?');

// C · valle con Chatarrín
hill(26, 36, 2);
set(28, stand(2), 'e');

// D · primer Cristal de rebote: sube al muro (hay que mantener el salto).
// Está a 3 tiles del muro para que el arco del rebote lo supere aunque se mantenga la dirección.
set(33, stand(2), 'J');
hill(37, 44, 9);
coins(38, 42, stand(9) - 1);
set(41, stand(9), 'g');
// cristal sobre el muro → fragmento 1 muy alto
set(44, stand(9), 'J');
set(44, 2, '*');

// E · bajada en escalones
hill(45, 46, 7); hill(47, 48, 5); hill(49, 50, 3);

// F · silo con Garfio
hill(51, 58, 2);
pipe(54, 3); set(54, 15 - 3 - 1, 'p');

// G · hueco
// (59-61 vacío)

// H · colina con Chatarrín
hill(62, 70, 4);
set(66, stand(4), 'e');
coins(63, 65, stand(4) - 2);

// I · precipicio con pilares de cristal (saltar de pilar en pilar)
// pilares de 2 tiles de ancho: espacio justo para caer caminando o corriendo
// (huecos de 2 tiles: se cruza caminando, corriendo o manteniendo el salto)
for (const x of [74, 78, 82]) { fill(x, x + 1, 14, 16, 'S'); set(x, 13, 'J'); set(x + 1, 13, 'J'); }
coins(76, 77, 9); coins(80, 81, 9);
set(78, 3, '*'); // fragmento 2: rebote alto sobre el pilar central

// J · zona llana con baliza intermedia y bloques
hill(85, 100, 2);
set(90, stand(2), 'R');
set(92, 11, '?'); set(93, 11, 'M'); set(94, 11, '?'); set(95, 11, 'B');
set(99, stand(2), 'w');

// K · colinas onduladas
hill(101, 102, 3); hill(103, 104, 4); hill(105, 107, 5); hill(108, 109, 4); hill(110, 111, 3);
set(106, stand(5), 'g');
set(110, stand(3), 'e');
coins(104, 108, stand(5) - 2);

// L · segundo silo
hill(112, 125, 2);
pipe(114, 2); set(114, 15 - 2 - 1, 'p');

// M · plataformas de cristal atravesables
fill(119, 121, 11, 11, '='); fill(123, 125, 8, 8, '=');
coins(119, 121, 10); coins(123, 125, 7);

// N · colina con túnel: el fragmento 3 está dentro
hill(126, 134, 8);
fill(126, 134, 12, 13, ' ');    // túnel de 2 tiles de alto que atraviesa la colina
coins(127, 129, 13);
set(131, 13, '*');            // a la altura de Nova al caminar por el túnel
set(130, stand(8), 'e');        // Chatarrín vigilando arriba

// O · ladrillos y vida extra
hill(135, 145, 2);
set(138, 11, 'B'); set(139, 11, 'K'); set(140, 11, 'B'); set(141, 11, 'U');
set(144, stand(2), 'e');

// P · hueco (146-149)

// Q · gran colina final (escalón o cristal de rebote para las monedas altas)
hill(150, 156, 2);
set(155, stand(2), 'J');
coins(154, 156, 4); coins(154, 156, 5);
hill(157, 157, 4);
hill(158, 168, 7);
set(163, stand(7), 'g');
coins(160, 166, stand(7) - 1);

// R · bajada y meta
hill(169, 170, 5); hill(171, 172, 3);
hill(173, 205, 2);
pipe(177, 3); set(177, 15 - 3 - 1, 'p');
set(183, stand(2), 'e');
coins(188, 192, 11);
set(198, stand(2), 'F');

const rows = g.map(r => r.join(''));
const out = { id: '1-2', name: 'Colinas de Cristal', world: 1, theme: 'pradera', time: 300, parTime: 110, music: 'pradera', rows };
writeFileSync(join(root, 'shared/levels/1-2.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log('escrito shared/levels/1-2.json');
console.log(rows.map((r, i) => String(i).padStart(2) + '|' + r).join('\n'));
