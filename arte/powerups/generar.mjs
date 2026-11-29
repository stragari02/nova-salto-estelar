// Generador de las hojas de diseño de los power-ups.
// Uso:  node arte/powerups/generar.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { f, rect, circ, g, text, defs as defsNova, side, front, PROPORCIONES, ALTURA_JUEGO, PALETAS } from '../personajePrincipal/nova-arte.mjs';
import { defsPowerups, PALETA_PU, objetoTraje, objetoCampo, objetoEco, eco, ecoX2, ecoX3, campo, piezaPeto, piezaHombro, piezaGuante, piezaRodilla, piezaCasco } from './powerups-arte.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const BG = '#f4f2fb', NIGHT = '#120d33';
const B = PROPORCIONES.potenciada, S = PROPORCIONES.pequena;

function doc(W, H, title, subtitle, body) {
  let grid = '';
  for (let x = 0; x <= W; x += 40) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#e4e0f4" stroke-width="1"/>`;
  for (let y = 0; y <= H; y += 40) grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#e4e0f4" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Trebuchet MS, sans-serif">
${defsNova()}${defsPowerups()}
<rect width="${W}" height="${H}" fill="${BG}"/>${grid}
${text(40, 58, title, 34, '#1c2350', 'font-weight="800"')}
${text(40, 88, subtitle, 17, '#5a5f8f')}
<rect x="40" y="100" width="120" height="4" rx="2" fill="${PALETA_PU.cian}"/>
${body}
${text(W - 40, H - 18, 'NOVA · Salto Estelar — power-ups, diseño original', 13, '#9a9cc0', 'text-anchor="end"')}
</svg>`;
}
const place = (fig, x, ground, sc) => g(`translate(${f(x)} ${f(ground)}) scale(${f(sc)})`, fig.svg);
const label = (x, y, s, size = 18, fill = '#1c2350') => text(x, y, s, size, fill, 'text-anchor="middle" font-weight="700"');
const small = (x, y, s, fill = '#b8b0e0', size = 13) => text(x, y, s, size, fill, 'text-anchor="middle"');
const night = (x, y, w, h) => {
  let o = rect(x, y, w, h, 18, NIGHT, '#3a2f7a', 2);
  for (let i = 0; i < 36; i++) o += circ(x + 12 + ((i * 131) % (w - 24)), y + 12 + ((i * 71) % (h - 70)), i % 6 ? 1 : 1.8, '#ffffff', null, 0, 'opacity="0.55"');
  return o + rect(x, y + h - 46, w, 46, 0, '#2a2650') + rect(x, y + h - 46, w, 4, 0, '#a8a4c6');
};
const notes = (x, y, list, size = 14, col = '#3a3f70') => list.map((t, k) => circ(x + 6, y + k * 26 - 5, 4, PALETA_PU.cian) + text(x + 18, y + k * 26, t, size, col)).join('');
const card = (x, y, w, h) => rect(x, y, w, h, 18, '#ffffff', '#d8d4ee', 2);
const ZOOM = 4.2;   // escala de dibujo de las hojas (× el tamaño en el juego)
const scB = () => (ALTURA_JUEGO.potenciada * ZOOM) / -side('estandar', B, 'reposo', { noShadow: true }).top;
const scS = () => (ALTURA_JUEGO.pequena * ZOOM) / -side('estandar', S, 'reposo', { noShadow: true }).top;

// ------------------------------------------------------------------ 01 objetos
function hojaObjetos() {
  const W = 440, H = 400;
  const items = [
    [objetoTraje(1), 'Traje de combate', 'Sustituye al Cristal Estelar', 'Nova pequeña → Nova grande con armadura blanca'],
    [objetoEco(1), 'Robot compañero ECO', 'Sustituye a la Flor Estelar', 'Dispara él · traje negro metálico'],
    [objetoCampo(1), 'Campo de fuerza', 'Nuevo', 'Burbuja hexagonal 5 s · destruye enemigos'],
  ];
  let body = '';
  items.forEach(([fig, n, a, b], i) => {
    const x = 40 + i * (W + 20);
    body += night(x, 130, W, H);
    body += place(fig, x + W / 2, 130 + H - 46, 3.2);
    body += label(x + W / 2, 130 + H + 34, n, 22);
    body += small(x + W / 2, 130 + H + 58, a, '#5a5f8f', 15);
    body += small(x + W / 2, 130 + H + 80, b, '#3a3f70', 15);
  });
  body += card(40, 640, 1360, 120);
  body += text(64, 676, 'Cómo aparecen', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 710, ['Salen de la caja ? hacia arriba y se QUEDAN QUIETOS en su sitio, flotando sobre una peana con anillo de luz (no caminan como el Cristal).', 'El código del juego mantiene sus nombres internos: Traje = "crystal", ECO = "flower"; el Campo de fuerza es nuevo ("shield").'], 14);
  return doc(1440, 790, 'Power-ups', 'Traje de combate · Robot compañero ECO · Campo de fuerza — como aparecen en el nivel', body);
}

// ------------------------------------------------------------------ 02 traje de combate
function hojaTraje() {
  let body = night(40, 130, 1360, 470);
  const g0 = 130 + 470 - 46, sc = scB();
  const views = [
    [front('combate', B, { noShadow: true }), 'Frente'],
    [front('combate', B, { turn: 0.6, noShadow: true }), '3/4'],
    [front('combate', B, { back: true, noShadow: true }), 'Espalda'],
    [side('combate', B, 'reposo', { noShadow: true }), 'Perfil'],
    [side('combate', B, 'correr1', { noShadow: true }), 'Correr'],
    [side('combate', B, 'salto', { noShadow: true }), 'Salto'],
    [side('estandar', S, 'reposo', { noShadow: true }), 'Nova pequeña', true],
  ];
  views.forEach(([fig, n, isSmall], i) => {
    const x = 130 + i * 186;
    body += place(fig, x, g0, isSmall ? scS() : sc);
    body += label(x, 130 + 470 - 16, n, 16, '#ffffff');
  });
  body += card(40, 620, 1360, 190);
  body += text(64, 656, 'Traje de combate (Nova grande)', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 690, [
    'Armadura blanca por placas sobre el traje de Nova: peto con núcleo de energía cian, hombreras, guanteletes,',
    'placas en los muslos, rodilleras y placa de mandíbula bajo el visor; cresta cian sobre el casco.',
    'Se mantiene la silueta de Nova (visor de banda, comunicadores, antena y mochila) para que siga siendo reconocible.',
    'Sustituye a la versión "Nova grande" actual: mismo tamaño (64 px) y mismas poses y animaciones.',
  ], 14);
  const sw = [['Placas', PALETAS.combate.plate], ['Blanco', PALETAS.combate.suit], ['Sombra', PALETAS.combate.shade], ['Metal', PALETAS.combate.dark], ['Energía', PALETAS.combate.accent], ['Luz', PALETAS.combate.glow]];
  sw.forEach(([n, c], i) => { const x = 980 + (i % 2) * 200, y = 690 + Math.floor(i / 2) * 32; body += circ(x, y - 5, 11, c, '#1c2350', 2) + text(x + 18, y, `${n} ${c.toUpperCase()}`, 13, '#3a3f70'); });
  return doc(1440, 840, 'Traje de combate', 'Armadura blanca tipo traje de combate — la nueva Nova grande', body);
}

// ------------------------------------------------------------------ 03 armado del traje
function hojaArmado() {
  const W = 268, H = 420, sc = scB();
  let body = '';
  const ns = side('estandar', S, 'reposo', { noShadow: true });
  const Hb = ALTURA_JUEGO.potenciada * ZOOM, k0 = Hb / 270;   // las piezas se dibujan a la escala de la Nova grande
  const pieces = (k) => {
    // k = 0 lejos … 1 en su sitio (alrededor de la figura)
    const d = (1 - k) * 110 * k0, s = 1.5 * k0;
    return piezaRodilla(14 + d * 0.6, -62 * k0 + d * 0.15, s) + piezaRodilla(-16 - d * 0.7, -60 * k0, s) +
      piezaPeto(16 + d * 0.9, -150 * k0 - d * 0.4, s) + piezaHombro(-22 - d, -178 * k0 - d * 0.5, s) + piezaCasco(30 + d * 0.5, -205 * k0 - d * 0.8, s * 0.9) +
      piezaGuante(48 + d, -118 * k0 + d * 0.1, s) + piezaGuante(-46 - d * 0.8, -108 * k0, s);
  };
  const spark = (x, y) => circ(x, y, 14 * k0, 'url(#pu-glow)');
  const frames = [
    ['1 · Toma el traje', g(`scale(${f(scS())})`, ns.svg) + circ(0, -80, 60, 'url(#pu-glow)', null, 0, 'opacity="0.5"') + pieces(0), 'Destello; Nova se detiene'],
    ['2 · Las piezas llegan', g(`scale(${f(scS())})`, ns.svg) + pieces(0.5), 'vuelan hacia el cuerpo'],
    ['3 · Se acoplan', g(`scale(${f(sc)})`, side('combate', B, 'reposo', { noShadow: true }).svg) + pieces(0.92) +
      spark(18, -150 * k0) + spark(-24, -178 * k0) + spark(48, -118 * k0) + spark(14, -62 * k0), 'chispas en cada pieza'],
    ['4 · Armadura completa', g(`scale(${f(sc)})`, side('combate', B, 'victoria', { noShadow: true }).svg) + circ(10, -150, 70, 'url(#pu-glow)', null, 0, 'opacity="0.35"'), 'destello del núcleo'],
    ['5 · ¡Lista!', g(`scale(${f(sc)})`, side('combate', B, 'reposo', { noShadow: true }).svg), 'sigue el juego'],
  ];
  frames.forEach(([n, svg, d], i) => {
    const x = 40 + i * (W + 12);
    body += night(x, 130, W, H);
    body += g(`translate(${f(x + W / 2)} ${f(130 + H - 46)})`, svg);
    body += label(x + W / 2, 130 + H + 30, n, 17);
    body += small(x + W / 2, 130 + H + 52, d, '#5a5f8f', 14);
  });
  body += card(40, 640, 1400, 110);
  body += text(64, 676, 'En el juego', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 708, ['Dura ~0,6 s (el juego se pausa un instante, como ahora al crecer). Las piezas son sprites que vuelan desde fuera hasta su sitio y', 'al final se cambia a los sprites de la Nova grande con armadura, con un destello blanco-cian y un sonido metálico de "clac".'], 14);
  return doc(1480, 780, 'Traje de combate — Armado', 'Al tomarlo, las piezas de la armadura se arman sobre el cuerpo de Nova', body);
}

// ------------------------------------------------------------------ 04 ECO
function hojaEco() {
  let body = night(40, 130, 700, 400);
  const base = 130 + 400 - 46;
  [[eco({ frame: 0 }), 'Flota 1'], [eco({ frame: 1 }), 'Flota 2'], [eco({ estado: 'dispara' }), 'Dispara'], [eco({ estado: 'duerme' }), 'Dormido (objeto)']].forEach(([fig, n], i) => {
    const x = 125 + i * 166;
    body += place(fig, x, base, 1.9);
    body += label(x, base + 32, n, 15, '#ffffff');
  });
  // Nova con traje negro y ECO a su lado, disparando
  body += night(760, 130, 640, 400);
  const sc = scB();
  const se = (28 * ZOOM) / 68;   // ECO mide ~28 px en el juego
  body += place(side('combateNegro', B, 'reposo', { noShadow: true }), 930, base, sc);
  body += place(eco({ frame: 1 }), 840, base - 205, se);
  body += place(side('combateNegro', B, 'correr2', { noShadow: true }), 1230, base, sc);
  body += place(eco({ estado: 'dispara' }), 1140, base - 205, se);
  body += circ(1240, base - 245, 11, 'url(#pu-glow)') + circ(1290, base - 245, 9, 'url(#pu-glow)') + circ(1335, base - 245, 7, 'url(#pu-glow)');
  body += label(955, base + 32, 'Traje negro + ECO', 15, '#ffffff') + label(1240, base + 32, 'ECO dispara el plasma', 15, '#ffffff');
  body += card(40, 550, 1360, 200);
  body += text(64, 586, 'Robot compañero ECO', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 620, [
    'Inspirado en la referencia: cuerpo redondo negro brillante, cara oscura con dos ojos-rendija de luz cian,',
    'dos brazos-cápsula con barras de luz, líneas de circuito cian y pequeñas luces rojas.',
    'Flota junto a Nova (detrás y arriba de su hombro), la sigue con un poco de retraso y se gira con ella.',
    'Al pulsar disparar, el plasma sale del brazo de ECO (no de Nova); Nova no hace la pose de disparo.',
    'Con ECO el traje de combate pasa a NEGRO METÁLICO REFLEJANTE (reflejos en diagonal, luces cian).',
  ], 14);
  const sw = [['Negro metálico', PALETAS.combateNegro.suit], ['Sombra', PALETAS.combateNegro.shade], ['Reflejo', PALETAS.combateNegro.shellHi], ['Luz cian', PALETAS.combateNegro.accent], ['Luces rojas', PALETA_PU.rojo]];
  sw.forEach(([n, c], i) => { const x = 1060, y = 600 + i * 28; body += circ(x, y - 5, 10, c, '#1c2350', 2) + text(x + 18, y, `${n} ${c.toUpperCase()}`, 13, '#3a3f70'); });
  return doc(1440, 780, 'Robot compañero ECO', 'Sustituye a la Flor Estelar · dispara él y el traje cambia a negro metálico', body);
}

// ------------------------------------------------------------------ 05 campo de fuerza
function hojaCampo() {
  const W = 344, H = 440;
  let body = '';
  const sc = scB();
  const R = 40 * ZOOM;   // ~80 px de diámetro en el juego
  const panels = [
    [side('combate', B, 'reposo', { noShadow: true }), sc, 0, false, 'Frame 1 · Nova con traje'],
    [side('combate', B, 'correr2', { noShadow: true }), sc, 2, false, 'Frame 3 · corriendo'],
    [side('estandar', S, 'salto', { noShadow: true }), scS(), 1, false, 'Nova pequeña'],
    [side('combate', B, 'reposo', { noShadow: true }), sc, 3, true, 'Último segundo (parpadea)'],
  ];
  panels.forEach(([fig, s, fr, fin, n], i) => {
    const x = 40 + i * (W + 12);
    body += night(x, 130, W, H);
    body += g(`translate(${f(x + W / 2)} ${f(130 + H - 46)})`, g(`scale(${f(s)})`, fig.svg) + g('translate(0 4)', campo({ R, frame: fr, fin }).svg));
    body += label(x + W / 2, 130 + H - 14, n, 15, '#ffffff');
  });
  body += card(40, 600, 1400, 200);
  body += text(64, 636, 'Campo de fuerza', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 670, [
    'Burbuja transparente azul eléctrico hecha de paneles hexagonales; un brillo recorre los paneles (4 frames en bucle).',
    'Al tomarlo se despliega desde el pecho de Nova (crece en 0,2 s). Dura 5 segundos; en el último segundo parpadea.',
    'Mientras está activo Nova no recibe daño y cualquier enemigo que choque con la burbuja queda destruido.',
    'Funciona con Nova pequeña, grande o con ECO (no cambia el traje). Barra de tiempo en el HUD mientras dura.',
  ], 14);
  return doc(1480, 830, 'Campo de fuerza', 'Paneles hexagonales azul eléctrico · 5 segundos · destruye a los enemigos que choquen', body);
}

// ------------------------------------------------------------------ 06 tamaños
function hojaTamanos() {
  const T = 96, gx0 = 80, ground = 640, cols = 12, rows = 5;
  let body = rect(40, 120, cols * T + 80, rows * T + 60, 18, NIGHT, '#3a2f7a', 2);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) body += rect(gx0 + i * T, ground - (j + 1) * T, T, T, 0, 'none', '#3a3170', 1.2);
  body += `<rect x="${gx0}" y="${ground}" width="${cols * T}" height="14" fill="#a8a4c6"/>`;
  const sc = scB() / ZOOM * 3, scs = scS() / ZOOM * 3;
  body += place(side('estandar', S, 'reposo', { noShadow: true }), gx0 + T * 1, ground, scs);
  body += place(side('combate', B, 'reposo', { noShadow: true }), gx0 + T * 2.5, ground, sc);
  body += place(side('combateNegro', B, 'reposo', { noShadow: true }), gx0 + T * 4.2, ground, sc);
  body += place(eco({ frame: 0 }), gx0 + T * 4.95, ground - T * 1.45, (28 * 3) / 68);
  body += g(`translate(${f(gx0 + T * 6.6)} ${f(ground)})`, g(`scale(${f(sc)})`, side('combate', B, 'reposo', { noShadow: true }).svg) + g('translate(0 6)', campo({ R: 40 * 3, frame: 2 }).svg));
  const it = (fig, x) => place(fig, gx0 + T * x, ground, (32 * 3) / -fig.top);
  body += it(objetoTraje(), 8.5) + it(objetoEco(), 9.6) + it(objetoCampo(), 10.7);
  const x0 = gx0 + cols * T + 60;
  body += text(x0, 160, 'Escala ×3', 20, '#1c2350', 'font-weight="800"');
  body += text(x0, 190, '1 cuadro = 1 tile (32 px)', 15, '#5a5f8f');
  [['Nova pequeña: 40 px', 240], ['Nova con traje: 64 px', 270], ['ECO: ~28 px', 300], ['Campo: ~80 px de diámetro', 330], ['Objetos: 1 tile', 360]].forEach(([s, y]) => { body += text(x0, y, s, 15, '#1c2350', 'font-weight="700"'); });
  return doc(1500, 720, 'Power-ups — Tamaño en el juego', 'Sobre la cuadrícula de tiles, junto a Nova', body);
}

// ------------------------------------------------------------------ 07 propuesta: ECO ×2
// (La propuesta v2 del traje se descartó: el traje de combate sigue siendo la versión blanca tipo Iron Man.)
function hojaPropuestaV2() {
  const sc = scB();
  let body = night(40, 130, 1400, 440);
  const g1 = 130 + 440 - 46;
  const se = (28 * ZOOM) / 68, se2 = (32 * ZOOM) / 75;
  body += text(64, 168, 'ECO actual', 16, '#b8b0e0', 'font-weight="700"');
  body += place(eco({ frame: 0 }), 150, g1 - 60, se);
  body += rect(260, 150, 2, 400, 1, '#3a2f7a');
  body += text(290, 168, 'ECO ×2 (propuesta)', 16, '#7ff6ff', 'font-weight="700"');
  body += place(ecoX2({ frame: 0 }), 380, g1 - 60, se2) + label(380, g1 + 30, 'Flota', 15, '#ffffff');
  body += place(ecoX2({ estado: 'dispara' }), 580, g1 - 60, se2) + label(580, g1 + 30, 'Dispara (×2)', 15, '#ffffff');
  body += place(side('combateNegro', B, 'reposo', { noShadow: true }), 900, g1, sc);
  body += place(ecoX2({ frame: 1 }), 805, g1 - 215, se2);
  body += label(880, g1 + 30, 'Traje negro + ECO ×2', 15, '#ffffff');
  body += place(side('combateNegro', B, 'correr2', { noShadow: true }), 1240, g1, sc);
  body += place(ecoX2({ estado: 'dispara' }), 1145, g1 - 215, se2);
  for (const [dx, dy] of [[100, -258], [150, -270], [100, -235], [150, -220]]) body += circ(1145 + dx, g1 + dy, 9, 'url(#pu-glow)');
  body += label(1230, g1 + 30, 'Dos disparos a la vez', 15, '#ffffff');
  body += card(40, 590, 1400, 110);
  body += text(64, 626, 'ECO ×2', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 660, [
    'Caparazón negro brillante por capas con bordes cian, ojos-rendija en ángulo, brazos más grandes con anillos de luz cian en la punta',
    'y luces rojas; algo más grande que ECO (≈ 32 px). Al disparar se encienden los dos brazos, uno por cada plasma.',
  ], 14);
  return doc(1480, 730, 'Propuesta — ECO ×2', 'Más parecido a la referencia del robot · pendiente de aprobación', body);
}

// ------------------------------------------------------------------ 08 propuesta: ECO ×3
function hojaEcoX3() {
  const sc = scB();
  // tamaño en el juego: ECO ≈ 28 px, ECO ×2 ≈ 32 px, ECO ×3 ≈ 36 px
  const sz = (fig, px) => (px * ZOOM) / -fig.top;
  const e1 = eco({ frame: 0 }), e2 = ecoX2({ frame: 0 }), e3 = ecoX3({ frame: 0 });
  let body = night(40, 130, 660, 420);
  const gA = 130 + 420 - 46;
  body += text(64, 168, 'Progresión (tamaño del juego × 4,2)', 16, '#b8b0e0', 'font-weight="700"');
  body += place(e1, 150, gA - 70, sz(e1, 28)) + label(150, gA + 30, 'ECO', 15, '#ffffff');
  body += place(e2, 350, gA - 70, sz(e2, 32)) + label(350, gA + 30, 'ECO ×2', 15, '#ffffff');
  body += place(e3, 565, gA - 70, sz(e3, 36)) + label(565, gA + 30, 'ECO ×3 (propuesta)', 15, '#7ff6ff');
  // poses de ECO ×3, más grande
  body += night(720, 130, 720, 420);
  body += text(744, 168, 'ECO ×3 · poses', 16, '#b8b0e0', 'font-weight="700"');
  [[ecoX3({ frame: 0 }), 'Flota 1'], [ecoX3({ frame: 1 }), 'Flota 2'], [ecoX3({ estado: 'dispara' }), 'Dispara (dos cañones)']].forEach(([fig, n], i) => {
    const x = 830 + i * 215;
    body += place(fig, x - 15, gA - 40, 2.2);
    body += label(x, gA + 30, n, 15, '#ffffff');
  });
  // con Nova, disparando en ráfaga (ECO flota detrás y por encima de su hombro, como en el juego); tamaño real
  const HB = 540;
  body += night(40, 570, 1000, HB);
  const gB = 570 + HB - 46;
  const s3 = sz(e3, 36), novaTop = gB - ALTURA_JUEGO.potenciada * ZOOM, back = 20 * ZOOM;
  body += place(side('combateNegro', B, 'reposo', { noShadow: true }), 260, gB, sc);
  body += place(ecoX3({ frame: 1 }), 260 - back, novaTop - 4 * ZOOM, s3);
  body += label(240, gB + 30, 'Traje negro + ECO ×3', 15, '#ffffff');
  body += place(side('combateNegro', B, 'correr2', { noShadow: true }), 640, gB, sc);
  body += place(ecoX3({ estado: 'dispara' }), 640 - back, novaTop - 4 * ZOOM, s3);
  const my = novaTop - 4 * ZOOM - 20 * s3;   // altura de las bocas
  for (const [dx, dy] of [[150, -12], [200, -24], [150, 12], [200, 22], [270, -16], [320, -28], [270, 14], [320, 26]]) body += circ(640 - back + dx, my + dy, 8, 'url(#pu-glow)');
  body += label(700, gB + 30, 'Ráfaga al mantener X', 15, '#ffffff');
  body += night(1060, 570, 380, HB);
  body += text(1084, 608, 'Tamaño real (1:1 y 2:1)', 16, '#b8b0e0', 'font-weight="700"');
  body += place(e1, 1120, gB - 170, sz(e1, 28) / ZOOM) + place(e2, 1180, gB - 170, sz(e2, 32) / ZOOM) + place(e3, 1250, gB - 170, sz(e3, 36) / ZOOM);
  body += place(e1, 1130, gB - 20, (sz(e1, 28) / ZOOM) * 2) + place(e2, 1235, gB - 20, (sz(e2, 32) / ZOOM) * 2) + place(e3, 1350, gB - 20, (sz(e3, 36) / ZOOM) * 2);
  const cy0 = 570 + HB + 20;
  body += card(40, cy0, 1400, 160);
  body += text(64, cy0 + 36, 'ECO ×3 — basado en la imagen de referencia del robot', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, cy0 + 70, [
    'Cúpula única negra muy brillante (cabeza y cuerpo en una pieza), inclinada hacia delante, con gran reflejo y una luz roja cuadrada arriba.',
    'Visor oscuro abajo-delante con dos ojos-rendija cian inclinados hacia el centro. Caparazón trasero segmentado con filos cian y trazos rojos.',
    'Brazos con articulaciones visibles (hombro y codo) y cañones grandes con 3 barras de luz cian apiladas en la boca. ≈ 36 px en el juego.',
    'Juego: se consigue al tomar ECO por tercera vez; dispara doble, con triple cupo y en ráfaga al mantener X.',
  ], 14);
  return doc(1480, 1330, 'Propuesta — ECO ×3', 'El tercer ECO, más fiel a la referencia del robot · pendiente de aprobación', body);
}

const files = {
  '01-objetos.svg': hojaObjetos(),
  '02-traje-combate.svg': hojaTraje(),
  '03-armado.svg': hojaArmado(),
  '04-eco.svg': hojaEco(),
  '05-campo-fuerza.svg': hojaCampo(),
  '06-tamanos.svg': hojaTamanos(),
  '07-propuesta-v2.svg': hojaPropuestaV2(),
  '08-propuesta-eco-x3.svg': hojaEcoX3(),
};
for (const [n, c] of Object.entries(files)) { writeFileSync(join(DIR, n), c, 'utf8'); console.log('escrito', n); }
