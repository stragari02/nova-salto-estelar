// Generador de las hojas de diseño de NOVA (personaje principal) en SVG.
// Uso:  node arte/personajePrincipal/generar.mjs
// El dibujo del personaje está en nova-arte.mjs (compartido con el juego).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  PALETAS, PROPORCIONES, ALTURA_JUEGO, POSES, POSE_NOMBRES, front, side,
  f, rect, circ, g, text, rad, starPath, defs, NOMBRES_COLOR,
} from './nova-arte.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
// ------------------------------------------------------------------ hojas
const BG = '#f4f2fb';
function doc(W, H, title, subtitle, body) {
  let grid = '';
  for (let x = 0; x <= W; x += 40) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#e4e0f4" stroke-width="1"/>`;
  for (let y = 0; y <= H; y += 40) grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#e4e0f4" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Trebuchet MS, sans-serif">
${defs()}
<rect width="${W}" height="${H}" fill="${BG}"/>${grid}
${text(40, 58, title, 34, '#1c2350', 'font-weight="800"')}
${text(40, 88, subtitle, 17, '#5a5f8f')}
<rect x="40" y="100" width="120" height="4" rx="2" fill="#ff6b5e"/>
${body}
${text(W - 40, H - 18, 'NOVA · Salto Estelar — diseño original', 13, '#9a9cc0', 'text-anchor="end"')}
</svg>`;
}
const place = (fig, x, ground, sc) => g(`translate(${f(x)} ${f(ground)}) scale(${f(sc)})`, fig.svg);
const label = (x, y, s, size = 20, fill = '#1c2350') => text(x, y, s, size, fill, 'text-anchor="middle" font-weight="700"');

function hojaVistas() {
  const s = PROPORCIONES.potenciada, sc = 1.75, ground = 590;
  const views = [
    ['Frente', front('estandar', s)],
    ['Tres cuartos', front('estandar', s, { turn: 0.4 })],
    ['Perfil', side('estandar', s, 'reposo')],
    ['Espalda', front('estandar', s, { back: true })],
  ];
  const ref = views[0][1];
  let body = '';
  const lines = [['Aleta', ref.top], ['Casco', ref.helmetTop], ['Visor', ref.hy + ref.R * 0.08], ['Hombros', ref.tTop + 10], ['Cadera', ref.hipY], ['Suelo', 0]];
  const pct = Math.round((200 * ref.R) / -ref.helmetTop);
  for (const [n, y] of lines) {
    const yy = ground + y * sc;
    body += `<line x1="150" y1="${f(yy)}" x2="1560" y2="${f(yy)}" stroke="#8a8fc0" stroke-width="1.5" stroke-dasharray="8 6"/>`;
    body += text(40, yy + 5, n, 14, '#5a5f8f');
  }
  views.forEach(([n, fig], i) => {
    const x = 290 + i * 370;
    body += place(fig, x, ground, sc);
    body += label(x, ground + 50, n, 22);
  });
  body += text(1560, 140, `Proporción: casco ≈ ${pct} % de la altura (sin aleta)`, 15, '#5a5f8f', 'text-anchor="end"');
  body += text(1560, 162, 'En el juego: 2 tiles de alto (64 px) en forma potenciada', 15, '#5a5f8f', 'text-anchor="end"');
  return doc(1600, 680, 'NOVA — Hoja de modelo', 'Vistas de giro (turnaround) · traje estándar · forma potenciada', body);
}

function hojaPoses() {
  const s = PROPORCIONES.potenciada, sc = 0.95;
  const names = Object.keys(POSES);
  const cols = 6, cw = 253, ch = 290, ox = 41, oy = 130;
  let body = '';
  names.forEach((n, i) => {
    const c = i % cols, r = Math.floor(i / cols);
    const x = ox + c * cw, y = oy + r * ch;
    body += rect(x + 6, y, cw - 12, ch - 16, 18, '#ffffff', '#d8d4ee', 2);
    const ground = y + ch - 66;
    body += `<line x1="${x + 30}" y1="${ground}" x2="${x + cw - 30}" y2="${ground}" stroke="#d0cce8" stroke-width="2"/>`;
    body += place(side('estandar', s, n), x + cw / 2, ground, sc);
    body += label(x + cw / 2, y + ch - 32, POSE_NOMBRES[n], 18);
    body += text(x + 22, y + 26, String(i + 1).padStart(2, '0'), 14, '#9a9cc0', 'font-weight="700"');
  });
  return doc(1600, 130 + Math.ceil(names.length / cols) * ch + 50, 'NOVA — Poses para animación',
    `${names.length} frames de perfil mirando a la derecha (se voltean para la izquierda)`, body);
}

function swatches(id, x, y) {
  const p = PALETAS[id];
  let o = '';
  Object.entries(NOMBRES_COLOR).forEach(([k, n], i) => {
    const xx = x + (i % 4) * 150, yy = y + Math.floor(i / 4) * 58;
    o += circ(xx + 16, yy + 16, 16, p[k], '#1c2350', 2);
    o += text(xx + 40, yy + 13, n, 14, '#1c2350', 'font-weight="700"');
    o += text(xx + 40, yy + 31, p[k].toUpperCase(), 13, '#5a5f8f');
  });
  return o;
}

function hojaPaletas() {
  const s = PROPORCIONES.potenciada, sc = 1.12, ground = 520;
  let body = '';
  const block = (id, x0, titulo, nota) => {
    let o = rect(x0, 130, 700, 570, 24, '#ffffff', '#d8d4ee', 2);
    o += text(x0 + 30, 172, titulo, 24, '#1c2350', 'font-weight="800"');
    o += text(x0 + 30, 196, nota, 14, '#5a5f8f');
    o += place(front(id, s), x0 + 190, ground, sc);
    o += place(side(id, s, id === 'estelar' ? 'disparo' : 'reposo'), x0 + 480, ground, sc);
    o += swatches(id, x0 + 30, 580);
    return o;
  };
  body += block('estandar', 40, PALETAS.estandar.nombre, 'Forma pequeña y potenciada');
  body += block('estelar', 860, PALETAS.estelar.nombre, 'Al tomar la Flor Estelar: dispara plasma');
  body += `<path d="M 760 420 L 830 420" stroke="#ff6b5e" stroke-width="6" stroke-linecap="round"/><path d="M 818 405 L 838 420 L 818 435" fill="none" stroke="#ff6b5e" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`;
  body += `<g transform="translate(800 370)"><path d="${starPath(0, 0, 16, 7, 5)}" fill="#ffd84a" stroke="#1c2350" stroke-width="2"/></g>`;
  return doc(1600, 760, 'NOVA — Paletas de traje', 'Mismo diseño, cambia el color del traje según el power-up (la silueta no cambia)', body);
}

function hojaDetalles() {
  const s = PROPORCIONES.potenciada;
  const F = front('estandar', s), S = side('estandar', s, 'reposo'), B = front('estandar', s, { back: true });
  let body = `<defs><symbol id="nF" overflow="visible">${F.svg}</symbol><symbol id="nS" overflow="visible">${S.svg}</symbol><symbol id="nB" overflow="visible">${B.svg}</symbol></defs>`;
  const R = F.R, tw = F.tw;
  const gx = (tw / 2 - 3) + Math.sin(rad(12)) * (s.arm + 4), gy = F.tTop + 14 + Math.cos(rad(12)) * (s.arm + 4);
  const crops = [
    ['Casco (frente)', 'nF', [-R * 1.4, F.top - 4, R * 2.8, R * 2.8], ['Visera en banda', 'Reflejo de nebulosa', 'Aleta y luces de frente']],
    ['Casco (perfil)', 'nS', [-R * 1.35 + 4, S.top - 4, R * 2.8, R * 2.8], ['Banda envolvente', 'Comunicador con anillo', 'Aleta hacia atrás']],
    ['Panel de pecho', 'nF', [-46, F.tTop - 2, 92, 92], ['Marco de color acento', '4 luces de estado', 'Estrella en el hombro']],
    ['Guante', 'nF', [gx - 42, gy - 50, 84, 84], ['Puño con anillo acento', 'Guante azul marino', 'Anillo en el antebrazo']],
    ['Bota', 'nS', [-38, -66, 92, 92], ['Puntera hacia delante', 'Correa de acento', 'Anillo de rodilla']],
    ['Mochila propulsora', 'nB', [-tw / 2 - 22, F.tTop - 14, tw + 44, tw + 44], ['Marco oscuro y rejillas', 'Luces de estado', 'Toberas (llama al saltar)']],
  ];
  crops.forEach(([n, sym, [vx, vy, vw, vh], notes], i) => {
    const c = i % 3, r = Math.floor(i / 3);
    const x = 40 + c * 515, y = 130 + r * 340;
    body += rect(x, y, 495, 320, 20, '#ffffff', '#d8d4ee', 2);
    body += `<svg x="${x + 20}" y="${y + 30}" width="240" height="240" viewBox="${f(vx)} ${f(vy)} ${f(vw)} ${f(vh)}"><use href="#${sym}" xlink:href="#${sym}"/></svg>`;
    body += rect(x + 20, y + 30, 240, 240, 14, 'none', '#e4e0f4', 2);
    body += text(x + 280, y + 62, n, 19, '#1c2350', 'font-weight="800"');
    notes.forEach((t, k) => { body += circ(x + 286, y + 96 + k * 30, 4, '#ff6b5e') + text(x + 298, y + 101 + k * 30, t, 14, '#3a3f70'); });
  });
  return doc(1600, 830, 'NOVA — Detalles del traje', 'Primeros planos de las piezas clave', body);
}

function hojaTamanos() {
  const T = 128; // 1 tile del juego (32 px) dibujado ×4
  const gx0 = 80, ground = 560;
  let body = '';
  for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) {
    body += rect(gx0 + i * T, ground - (j + 1) * T, T, T, 0, 'none', '#cfcae8', 1.5);
  }
  body += `<line x1="${gx0}" y1="${ground}" x2="${gx0 + 8 * T}" y2="${ground}" stroke="#3ee6a8" stroke-width="6"/>`;
  const fig = (form, kind, tilesTall, hb, x, id = 'estandar') => {
    const s = PROPORCIONES[form];
    const F = kind === 'front' ? front(id, s) : side(id, s, 'reposo');
    const sc = (tilesTall * T) / -F.top;
    let o = place(F, x, ground, sc);
    o += rect(x - (hb[0] * 4) / 2, ground - hb[1] * 4, hb[0] * 4, hb[1] * 4, 2, 'none', '#ff6b5e', 2.5, 'stroke-dasharray="7 5"');
    return o;
  };
  const tP = ALTURA_JUEGO.pequena / 32, tG = ALTURA_JUEGO.potenciada / 32;
  body += fig('pequena', 'front', tP, [20, 28], gx0 + T * 0.5);
  body += fig('pequena', 'side', tP, [20, 28], gx0 + T * 1.5);
  body += fig('potenciada', 'front', tG, [22, 56], gx0 + T * 3.5);
  body += fig('potenciada', 'side', tG, [22, 56], gx0 + T * 4.5);
  body += fig('potenciada', 'front', tG, [22, 56], gx0 + T * 6.5, 'estelar');
  body += label(gx0 + T, ground + 40, `Nova pequeña · ${ALTURA_JUEGO.pequena} px`, 18);
  body += label(gx0 + T * 4, ground + 40, `Nova potenciada · ${ALTURA_JUEGO.potenciada} px`, 18);
  body += label(gx0 + T * 6.5, ground + 40, 'Flor Estelar', 18);
  body += text(gx0 + 8 * T + 30, 160, 'Escala ×4', 20, '#1c2350', 'font-weight="800"');
  body += text(gx0 + 8 * T + 30, 190, '1 cuadro = 1 tile (32 px)', 15, '#5a5f8f');
  body += rect(gx0 + 8 * T + 30, 214, 26, 18, 2, 'none', '#ff6b5e', 2.5, 'stroke-dasharray="7 5"');
  body += text(gx0 + 8 * T + 66, 228, 'Caja de colisión', 15, '#5a5f8f');
  body += text(gx0 + 8 * T + 30, 262, 'pequeña 20×28 px', 14, '#5a5f8f');
  body += text(gx0 + 8 * T + 30, 284, 'potenciada 22×56 px', 14, '#5a5f8f');
  // tamaño real
  body += text(gx0 + 8 * T + 30, 340, 'Tamaño real en juego:', 15, '#1c2350', 'font-weight="700"');
  const sm = front('estandar', PROPORCIONES.pequena), bg = front('estandar', PROPORCIONES.potenciada);
  body += place(sm, gx0 + 8 * T + 60, 440, ALTURA_JUEGO.pequena / -sm.top);
  body += place(bg, gx0 + 8 * T + 110, 440, ALTURA_JUEGO.potenciada / -bg.top);
  return doc(1440, 640, 'NOVA — Tamaños en el juego', 'Forma pequeña vs potenciada sobre la cuadrícula de tiles', body);
}

const files = {
  '01-vistas.svg': hojaVistas(),
  '02-poses.svg': hojaPoses(),
  '03-paletas.svg': hojaPaletas(),
  '04-detalles.svg': hojaDetalles(),
  '05-tamanos.svg': hojaTamanos(),
};
for (const [n, c] of Object.entries(files)) { writeFileSync(join(DIR, n), c, 'utf8'); console.log('escrito', n); }
