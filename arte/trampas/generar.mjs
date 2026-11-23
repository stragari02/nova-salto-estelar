// Hoja de diseño de las trampas de fortaleza.  Uso:  node arte/trampas/generar.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { f, rect, circ, g, text, defs as defsNova, side as novaSide, PROPORCIONES } from '../personajePrincipal/nova-arte.mjs';
import { PALETA, defsEnemigos } from '../enemigos/enemigos-arte.mjs';
import { TILE_U, defsTrampas, prensa, barraPlasma, laser, pinchos } from './trampas-arte.mjs';
const DIR = dirname(fileURLToPath(import.meta.url));

function doc(W, H, title, subtitle, body) {
  let grid = '';
  for (let x = 0; x <= W; x += 40) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#e4e0f4" stroke-width="1"/>`;
  for (let y = 0; y <= H; y += 40) grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#e4e0f4" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Trebuchet MS, sans-serif">
${defsNova()}${defsEnemigos()}${defsTrampas()}
<rect width="${W}" height="${H}" fill="#f4f2fb"/>${grid}
${text(40, 58, title, 34, '#1c2350', 'font-weight="800"')}
${text(40, 88, subtitle, 17, '#5a5f8f')}
<rect x="40" y="100" width="120" height="4" rx="2" fill="${PALETA.accent}"/>
${body}
${text(W - 40, H - 18, 'NOVA · Salto Estelar — trampas de fortaleza, diseño original', 13, '#9a9cc0', 'text-anchor="end"')}
</svg>`;
}
const place = (fig, x, y, sc) => g(`translate(${f(x)} ${f(y)}) scale(${f(sc)})`, fig.svg);
const label = (x, y, s, size = 16) => text(x, y, s, size, '#1c2350', 'text-anchor="middle" font-weight="700"');
const card = (x, y, w, h) => rect(x, y, w, h, 18, '#ffffff', '#d8d4ee', 2);
const sec = (x, y, s) => text(x, y, s, 19, '#1c2350', 'font-weight="800"');
const notes = (x, y, list, size = 14) => list.map((t, k) => circ(x + 6, y + k * 26 - 5, 4, PALETA.accent) + text(x + 18, y + k * 26, t, size, '#3a3f70')).join('');
function cell(x, y, w, h, fig, sc, name, groundOff = 50) {
  const ground = y + h - groundOff;
  return card(x, y, w, h) + `<line x1="${x + 18}" y1="${ground}" x2="${x + w - 18}" y2="${ground}" stroke="#d0cce8" stroke-width="2"/>` + place(fig, x + w / 2, ground, sc) + label(x + w / 2, y + h - 18, name);
}

function hoja() {
  let body = '';
  const W = 230;
  // fila 1: prensa
  let y = 140;
  body += sec(40, y - 12, 'Prensa Meteoro (2×2 tiles) — cae a plomo cuando pasas debajo');
  [['espera', 'Espera (ojos entornados)'], ['aviso', 'Te ve: tiembla'], ['cae', 'Cae a plomo'], ['golpe', 'Golpe contra el suelo']]
    .forEach(([e, n], i) => { body += cell(40 + i * (W + 10), y, W, 300, prensa({ estado: e }), 0.95, n, 70); });
  // fila 2: barra de plasma
  y = 480;
  body += sec(40, y - 12, 'Barra de plasma giratoria — gira alrededor de su bloque');
  [[-20, 'Gira 1'], [-70, 'Gira 2'], [-140, 'Gira 3']].forEach(([a, n], i) => { body += cell(40 + i * (W + 10), y, W, 300, barraPlasma({ ang: a, n: 5 }), 0.62, n, 120); });
  body += cell(40 + 3 * (W + 10), y, W, 300, barraPlasma({ ang: 20, n: 3 }), 0.62, 'Corta (3 bolas)', 120);
  // fila 3: láser y pinchos
  y = 820;
  body += sec(40, y - 12, 'Láser intermitente (techo ↔ suelo)') + sec(40 + 3 * (W + 10), y - 12, 'Pinchos retráctiles');
  [['apagado', 'Apagado'], ['aviso', 'Aviso (parpadea)'], ['encendido', 'Encendido']].forEach(([e, n], i) => { body += cell(40 + i * (W + 10), y, W, 300, laser({ estado: e, alto: 3 }), 0.95, n, 60); });
  [['dentro', 'Dentro'], ['asoman', 'Asoman (aviso)'], ['fuera', 'Fuera']].forEach(([e, n], i) => { body += cell(40 + (3 + i) * (W + 10), y, W, 300, pinchos({ estado: e, ancho: 2 }), 1.2, n, 90); });
  // fila 4: escena de fortaleza con Nova para la escala (1 tile = 32 px de juego = 64 unidades → escala 0.5 = tamaño real ×1)
  y = 1160;
  const sw = 1430, sh = 320, gy = y + sh - 40;
  body += sec(40, y - 12, 'En una fortaleza (escala real ×2, con Nova pequeña)');
  body += rect(40, y, sw, sh, 18, '#120d33', '#3a2f7a', 2);
  const id = 'sc1';
  body += `<clipPath id="${id}"><rect x="40" y="${y}" width="${sw}" height="${sh}" rx="18"/></clipPath><g clip-path="url(#${id})">`;
  body += rect(40, gy, sw, 40, 0, '#3e3e62') + rect(40, gy, sw, 6, 0, '#9aa2cc') + rect(40, y, sw, 40, 0, '#3e3e62') + rect(40, y + 34, sw, 6, 0, '#9aa2cc');
  const sc = 1;   // 64 unidades = 1 tile a escala ×2
  const nova = novaSide('estandar', PROPORCIONES.pequena, 'correr', { noShadow: true });
  body += place(nova, 150, gy, 56 / -nova.top);   // Nova pequeña = 28 px de juego = 56 unidades
  body += place(pinchos({ estado: 'fuera', ancho: 3 }), 330, gy, sc);
  body += place(prensa({ estado: 'aviso' }), 600, y + 40 + 128, sc);
  body += place(laser({ estado: 'encendido', alto: (sh - 80) / 64 }), 840, gy, sc);
  body += place(barraPlasma({ ang: -35, n: 4 }), 1120, gy, sc);
  body += `</g>`;
  // notas
  y = 1510;
  body += card(40, y, 1430, 210);
  body += text(64, y + 34, 'Comportamiento propuesto (fortalezas y castillo; algunas en el Núcleo)', 19, '#1c2350', 'font-weight="800"');
  body += notes(70, y + 70, [
    'Prensa Meteoro (W): cuelga del techo; si Nova pasa por debajo abre los ojos, tiembla 0,25 s y cae a plomo.',
    'Aplasta (daño) al caer; espera 0,8 s abajo y sube despacio. Se puede saltar encima mientras sube.',
    'Barra de plasma (O): 3-5 bolas que giran 90°/s alrededor de un bloque sólido. Tocar una bola hiere; no se destruye.',
    'Láser (I): ciclo de 3 s — apagado 1,6 s · aviso 0,6 s (haz fino que parpadea) · encendido 0,8 s. El haz hiere.',
    'Pinchos (^): ciclo de 2,6 s — dentro 1,4 s · asoman 0,5 s · fuera 0,7 s. Fuera hieren; dentro se pisan sin peligro.',
    'El campo de fuerza protege de todas. Ritmos desfasados entre trampas iguales para que no vayan todas a la vez.',
  ], 14);
  void TILE_U;
  return doc(1510, 1760, 'Trampas de fortaleza — propuesta', 'Prensa Meteoro · Barra de plasma giratoria · Láser intermitente · Pinchos retráctiles', body);
}

writeFileSync(join(DIR, '01-trampas.svg'), hoja(), 'utf8');
console.log('escrito 01-trampas.svg');
