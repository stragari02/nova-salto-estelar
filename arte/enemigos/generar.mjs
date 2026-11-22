// Generador de las hojas de diseño de los enemigos robot.
// Uso:  node arte/enemigos/generar.mjs
// El dibujo está en enemigos-arte.mjs (compartido con el juego cuando se apruebe).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { f, rect, circ, g, text, defs as defsNova, side as novaSide, PROPORCIONES, ALTURA_JUEGO as ALT_NOVA } from '../personajePrincipal/nova-arte.mjs';
import { PALETA, VARIANTES_BLINDO, ALTURA_JUEGO, HITBOX, defsEnemigos, chatarrin, blindo, capsula, blindoJet, bolido, garfio, tubo } from './enemigos-arte.mjs';
const DIR = dirname(fileURLToPath(import.meta.url));
const BG = '#f4f2fb';

function doc(W, H, title, subtitle, body) {
  let grid = '';
  for (let x = 0; x <= W; x += 40) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#e4e0f4" stroke-width="1"/>`;
  for (let y = 0; y <= H; y += 40) grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#e4e0f4" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Trebuchet MS, sans-serif">
${defsNova()}${defsEnemigos()}
<rect width="${W}" height="${H}" fill="${BG}"/>${grid}
${text(40, 58, title, 34, '#1c2350', 'font-weight="800"')}
${text(40, 88, subtitle, 17, '#5a5f8f')}
<rect x="40" y="100" width="120" height="4" rx="2" fill="${PALETA.accent}"/>
${body}
${text(W - 40, H - 18, 'NOVA · Salto Estelar — enemigos robot, diseño original', 13, '#9a9cc0', 'text-anchor="end"')}
</svg>`;
}
const place = (fig, x, ground, sc) => g(`translate(${f(x)} ${f(ground)}) scale(${f(sc)})`, fig.svg);
const label = (x, y, s, size = 18, fill = '#1c2350') => text(x, y, s, size, fill, 'text-anchor="middle" font-weight="700"');
const card = (x, y, w, h) => rect(x, y, w, h, 18, '#ffffff', '#d8d4ee', 2);
const notes = (x, y, list, size = 14) => list.map((t, k) => circ(x + 6, y + k * 26 - 5, 4, PALETA.accent) + text(x + 18, y + k * 26, t, size, '#3a3f70')).join('');

/** Celda con un frame centrado y su etiqueta. */
function cell(x, y, w, h, fig, sc, name) {
  const ground = y + h - 50;
  return card(x, y, w, h) +
    `<line x1="${x + 20}" y1="${ground}" x2="${x + w - 20}" y2="${ground}" stroke="#d0cce8" stroke-width="2"/>` +
    place(fig, x + w / 2, ground, sc) + label(x + w / 2, y + h - 18, name, 16);
}

// ------------------------------------------------------------------ 01 elenco
function hojaElenco() {
  const items = [
    [chatarrin(), 'Chatarrín', 'Reemplaza a: Espora (hongo)', ['Flota; al ver a Nova oscila', 'y carga contra ella al azar']],
    [blindo(), 'Blindo', 'Reemplaza a: Gremlin (tortuga)', ['Robot araña: repliega sus 8 patas', 'Al pisarlo se destrozan sus patas']],
    [capsula(), 'Cápsula', 'El caparazón de Blindo', ['Solo queda el caparazón: se patea', 'Pateada derriba enemigos y rebota']],
    [blindoJet({ frame: 0 }), 'Blindo Jet', 'Reemplaza a: Gremlin alado', ['Avanza a saltos con propulsores', 'Pisarlo le quita los propulsores']],
    [bolido(), 'Bólido', 'Dron bala (nuevo)', ['Sale del cañón y persigue a Nova', 'Escuadrones de 3 en niveles altos']],
    [garfio({ conTubo: true }), 'Garfio', 'Reemplaza a: Planta voraz', ['Sale del tubo y atrapa a Nova', 'Se vence: plasma o Cápsula']],
  ];
  const cw = 248, ch = 470, ox = 40, oy = 130;
  let body = '';
  items.forEach(([fig, name, repl, nts], i) => {
    const x = ox + i * (cw + 8);
    body += card(x, oy, cw, ch);
    const ground = oy + 270;
    body += `<line x1="${x + 24}" y1="${ground}" x2="${x + cw - 24}" y2="${ground}" stroke="#d0cce8" stroke-width="2"/>`;
    const isPipe = name === 'Garfio';
    const cid = `ec${i}`;
    body += `<clipPath id="${cid}"><rect x="${x}" y="${oy}" width="${cw}" height="284" rx="18"/></clipPath>`;
    body += `<g clip-path="url(#${cid})">${place(fig, x + cw / 2, isPipe ? ground - 40 : ground, Math.min(1.3, (isPipe ? 160 : 200) / -fig.top))}</g>`;
    body += label(x + cw / 2, oy + 310, name, 24);
    body += text(x + cw / 2, oy + 336, repl, 14, PALETA.accent, 'text-anchor="middle" font-weight="700"');
    body += notes(x + 16, oy + 378, nts, 12.5);
  });
  // Prueba de lectura sobre el fondo oscuro del juego
  const by = 620, bh = 230;
  body += rect(40, by, 1520, bh, 18, '#120d33', '#3a2f7a', 2);
  body += `<rect x="40" y="${by + bh - 60}" width="1520" height="60" rx="0" fill="#2a1c4c"/><rect x="40" y="${by + bh - 60}" width="1520" height="10" fill="#3ee6a8"/>`;
  for (let i = 0; i < 60; i++) body += circ(60 + ((i * 197) % 1480), by + 14 + ((i * 89) % 140), i % 7 ? 1.2 : 2, '#ffffff', null, 0, 'opacity="0.6"');
  body += text(64, by + 32, 'Sobre el fondo del juego', 18, '#f4f2fb', 'font-weight="800"');
  const gy = by + bh - 60;
  const darkRow = [
    [novaSide('estandar', PROPORCIONES.pequena, 'reposo'), ALT_NOVA.pequena, 140, gy],
    [chatarrin({ frame: 0 }), ALTURA_JUEGO.chatarrin, 340, gy], [blindo(), ALTURA_JUEGO.blindo, 560, gy],
    [capsula(), ALTURA_JUEGO.capsula, 760, gy], [blindoJet({ frame: 0 }), ALTURA_JUEGO.blindoJet, 960, gy],
    [bolido(), ALTURA_JUEGO.bolido, 1170, gy - 70], [garfio({ conTubo: true }), ALTURA_JUEGO.garfio, 1400, gy - 26],
  ];
  for (const [fig, h, x, y] of darkRow) body += place(fig, x, y, (h * 2.4) / -fig.top);
  return doc(1600, 900, 'Enemigos robot — Elenco', 'Cuerpos de metal oscuro y violeta metálico · luces y ojos rojo-magenta (Chatarrín y Bólido: rojo-ámbar)', body);
}

// ------------------------------------------------------------------ 02 Chatarrín
function hojaChatarrin() {
  let body = '';
  const sc = 1.6, W = 218, H = 300, y = 130;
  const frames = [
    [chatarrin(), 'Perfil · flotar 1'], [chatarrin({ frame: 1 }), 'Flotar 2'], [chatarrin({ vista: 'frente' }), 'Frente'],
    [chatarrin({ alerta: true, frame: 0 }), 'Ve a Nova: oscila ↓'], [chatarrin({ alerta: true, frame: 1 }), 'Ve a Nova: oscila ↑'],
    [chatarrin({ carga: true }), 'Carga'], [chatarrin({ destruido: true }), 'Destruido'],
  ];
  frames.forEach(([fig, n], i) => { body += cell(40 + i * (W + 8), y, W, H, fig, sc, n); });
  body += card(40, 450, 1570, 150);
  body += text(64, 486, 'Notas de diseño', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 520, ['Esfera de metal oscuro con anillo violeta metálico', 'Sin rueda ni antena: flota a ras del suelo con un propulsor', 'Lente grande rojo-ámbar con párpado enfadado'], 14);
  body += notes(600, 520, ['Al ver a Nova oscila arriba y abajo (más que al flotar)', 'Luego, de forma aleatoria, carga contra ella', 'Al cargar se inclina y enciende el propulsor trasero'], 14);
  body += notes(1130, 520, ['Destruido: esfera con una fisura grande', 'y la lente caída en el piso', `Hitbox ${HITBOX.chatarrin.join('×')} px · sprite ${ALTURA_JUEGO.chatarrin} px`], 14);
  return doc(1650, 640, 'Chatarrín', 'Esfera flotante de un ojo · reemplaza a la Espora (hongo)', body);
}

// ------------------------------------------------------------------ 03 Blindo y cápsula
function hojaBlindo() {
  let body = '';
  const W = 228, H = 300;
  const row1 = [
    [blindo(), 'Perfil', 1.25], [blindo({ vista: 'frente' }), 'Frente', 1.15],
    [blindo({ frame: 0, noShadow: true }), 'Caminar 1', 1.25], [blindo({ frame: 1, noShadow: true }), 'Caminar 2', 1.25],
    [blindo({ replegado: true }), 'Patas replegadas', 1.25], [blindo({ variante: 'ambar' }), 'Variante ámbar', 1.25],
  ];
  row1.forEach(([fig, n, sc], i) => { body += cell(40 + i * (W + 8), 130, W, H, fig, sc, n); });
  const row2 = [
    [blindo({ destrozado: true }), 'Pisotón: patas destrozadas', 1.15], [capsula(), 'Cápsula quieta', 1.5],
    [capsula({ giro: 1 }), 'Girando 1', 1.5], [capsula({ giro: 2 }), 'Girando 2', 1.5],
    [capsula({ giro: 3 }), 'Girando 3', 1.5], [capsula({ variante: 'ambar' }), 'Cápsula ámbar', 1.5],
  ];
  row2.forEach(([fig, n, sc], i) => { body += cell(40 + i * (W + 8), 450, W, 230, fig, sc, n); });
  body += card(40, 700, 1418, 130);
  body += text(64, 736, 'Notas de diseño', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 770, ['Robot araña de 8 patas con caparazón de placas hexagonales', 'Cabeza sensora con 4 ojos rojos y pinzas pequeñas'], 14);
  body += notes(620, 770, ['Repliega las patas bajo el cuerpo (pose "Patas replegadas")', 'Al pisarlo las patas salen despedidas → solo queda la Cápsula'], 14);
  body += notes(1120, 770, ['La Cápsula ya no despierta: se patea', `Ámbar: ${VARIANTES_BLINDO.ambar.nota}`], 13);
  return doc(1500, 870, 'Blindo (araña) y Cápsula', `Robot araña · reemplaza al Gremlin (tortuga) · hitbox ${HITBOX.blindo.join('×')} px, sprite ${ALTURA_JUEGO.blindo} px`, body);
}

// ------------------------------------------------------------------ 04 Blindo Jet
function hojaJet() {
  let body = '';
  const W = 280, H = 330;
  const frames = [
    [blindoJet({ frame: 0 }), 'Perfil · volar 1'], [blindoJet({ frame: 1 }), 'Volar 2'],
    [blindoJet({ vista: 'frente', frame: 0 }), 'Frente'], [blindo(), 'Tras pisarlo → Blindo'],
  ];
  frames.forEach(([fig, n], i) => { body += cell(40 + i * (W + 10), 130, W, H, fig, i === 3 ? 1.6 : 1.25, n); });
  body += `<path d="M ${40 + 3 * (W + 10) - 30} 300 l 22 0" stroke="${PALETA.accent}" stroke-width="6" stroke-linecap="round"/>`;
  body += card(40, 480, 1150, 120);
  body += text(64, 516, 'Notas de diseño', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 550, ['Propulsor en la espalda con llama que late (2 frames)', 'Aletas metálicas con franja de facción: suben y bajan'], 14);
  body += notes(640, 550, ['Avanza a saltos: impulso al tocar el suelo', 'Diseño bípedo provisional: se rediseñará como araña más adelante'], 14);
  return doc(1240, 640, 'Blindo Jet', 'Blindo con propulsores · reemplaza al Gremlin alado · sprite 48 px · diseño provisional', body);
}

// ------------------------------------------------------------------ 05 Bólido
function hojaBolido() {
  let body = '';
  const W = 270, H = 300;
  const frames = [
    [bolido({ frame: 0 }), 'Perfil · volar 1'], [bolido({ frame: 1 }), 'Volar 2'], [bolido({ derrotado: true }), 'Derrotado'],
  ];
  frames.forEach(([fig, n], i) => { body += cell(40 + i * (W + 10), 130, W, H, fig, 1.5, n); });
  // escuadrón de 3 en formación (niveles altos)
  const sx = 40 + 3 * (W + 10), sw = 380;
  body += card(sx, 130, sw, H);
  for (const [dx, dy] of [[0, 0], [-90, -64], [-90, 64]]) body += place(bolido({ frame: 0, noShadow: true }), sx + sw / 2 + 50 + dx, 130 + 170 + dy, 0.72);
  body += label(sx + sw / 2, 130 + H - 18, 'Escuadrón de 3 (niveles altos)', 16);
  body += card(40, 450, 1220, 140);
  body += text(64, 486, 'Notas de diseño', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 520, ['Alas gruesas redondeadas, violeta metálico con panel oscuro', 'Morro de cristal oscuro con ojo rojo-ámbar', 'Motor lateral y antena con luces rojo-ámbar'], 14);
  body += notes(660, 520, ['Sale del cañón y corrige el rumbo poco a poco hacia Nova', 'En niveles altos sale en escuadrones de 3 en formación', `Se puede pisar · hitbox ${HITBOX.bolido.join('×')} px`], 14);
  return doc(1300, 630, 'Bólido', 'Dron bala que persigue a Nova · lo disparan cañones', body);
}

// ------------------------------------------------------------------ 06 Garfio
function hojaGarfio() {
  let body = '';
  const W = 228, H = 390, sc = 1.1;
  const nova = novaSide('estandar', PROPORCIONES.pequena, 'dano', { noShadow: true, noBob: true });
  const frames = [
    [garfio({ conTubo: true, salida: 0.45, abierta: 0.3 }), 'Saliendo'],
    [garfio({ conTubo: true, abierta: 1, frame: 0 }), 'Abierta 1'],
    [garfio({ conTubo: true, abierta: 1, frame: 1 }), 'Abierta 2'],
    [garfio({ conTubo: true, abierta: 0 }), 'Cerrada'],
    [garfio({ conTubo: true, atrapando: true, nova }), '¡Atrapa a Nova!'],
    [garfio({ conTubo: true, destruido: true }), 'Destruido'],
  ];
  frames.forEach(([fig, n], i) => {
    const x = 40 + i * (W + 8), y = 130, ground = y + 222;
    // el tubo se recorta dentro de la tarjeta
    const cid = `gc${i}`;
    body += card(x, y, W, H) +
      `<clipPath id="${cid}"><rect x="${x}" y="${y}" width="${W}" height="${H - 46}" rx="18"/></clipPath>` +
      `<g clip-path="url(#${cid})">${place(fig, x + W / 2, ground, sc)}</g>` +
      label(x + W / 2, y + H - 18, n, 16);
  });
  body += card(40, 540, 1418, 130);
  body += text(64, 576, 'Notas de diseño', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 610, ['Brazo de dos segmentos, pinza violeta metálico', 'Sale de un silo alienígena con escotilla de iris'], 14);
  body += notes(560, 610, ['Sale del tubo, abre y cierra la pinza, y vuelve a bajar', 'No sale si Nova está junto al tubo (como la Planta voraz)'], 14);
  body += notes(1060, 610, ['Si alcanza a Nova la atrapa: la levanta y la suelta herida', 'Se vence con plasma o una Cápsula'], 14);
  return doc(1500, 710, 'Garfio', `Brazo mecánico con pinza · reemplaza a la Planta voraz · hitbox ${HITBOX.garfio.join('×')} px, sprite ${ALTURA_JUEGO.garfio} px`, body);
}

// ------------------------------------------------------------------ 07 tamaños
function hojaTamanos() {
  const T = 128, gx0 = 80, ground = 560;
  let body = '';
  const cols = 11;
  for (let i = 0; i < cols; i++) for (let j = 0; j < 3; j++) body += rect(gx0 + i * T, ground - (j + 1) * T, T, T, 0, 'none', '#cfcae8', 1.5);
  body += `<line x1="${gx0}" y1="${ground}" x2="${gx0 + cols * T}" y2="${ground}" stroke="#3ee6a8" stroke-width="6"/>`;
  const put = (fig, h, x, hb, lbl, y0 = ground) => {
    let o = place(fig, x, y0, (h * 4) / -fig.top);
    if (hb) o += rect(x - (hb[0] * 4) / 2, y0 - hb[1] * 4, hb[0] * 4, hb[1] * 4, 2, 'none', PALETA.accent, 2.5, 'stroke-dasharray="7 5"');
    return o + label(x, ground + 36, lbl, 16);
  };
  body += put(novaSide('estandar', PROPORCIONES.pequena, 'reposo'), ALT_NOVA.pequena, gx0 + T * 0.55, [20, 28], 'Nova pequeña');
  body += put(chatarrin(), ALTURA_JUEGO.chatarrin, gx0 + T * 1.6, HITBOX.chatarrin, 'Chatarrín');
  body += put(blindo(), ALTURA_JUEGO.blindo, gx0 + T * 2.75, HITBOX.blindo, 'Blindo');
  body += put(capsula(), ALTURA_JUEGO.capsula, gx0 + T * 3.85, HITBOX.capsula, 'Cápsula');
  body += put(blindoJet({ frame: 0 }), ALTURA_JUEGO.blindoJet, gx0 + T * 5, HITBOX.blindoJet, 'Blindo Jet');
  body += put(bolido(), ALTURA_JUEGO.bolido, gx0 + T * 6.6, HITBOX.bolido, 'Bólido', ground - T);
  // Garfio sobre un tubo de 2 tiles de ancho y 2 de alto
  const px = gx0 + T * 9, pTop = ground - 2 * T;
  body += put(garfio(), ALTURA_JUEGO.garfio, px, HITBOX.garfio, 'Garfio (en tubo)', pTop);
  body += g(`translate(${px} ${pTop}) scale(${f((2 * T) / 80)})`, tubo(80, 58));
  body += text(gx0 + cols * T + 24, 160, 'Escala ×4', 20, '#1c2350', 'font-weight="800"');
  body += text(gx0 + cols * T + 24, 190, '1 cuadro = 1 tile', 15, '#5a5f8f');
  body += text(gx0 + cols * T + 24, 210, '(32 px)', 15, '#5a5f8f');
  body += rect(gx0 + cols * T + 24, 232, 26, 18, 2, 'none', PALETA.accent, 2.5, 'stroke-dasharray="7 5"');
  body += text(gx0 + cols * T + 24, 274, 'Caja de', 15, '#5a5f8f') + text(gx0 + cols * T + 24, 294, 'colisión', 15, '#5a5f8f');
  return doc(1660, 640, 'Enemigos — Tamaños en el juego', 'Comparados con Nova pequeña sobre la cuadrícula de tiles', body);
}

const files = {
  '01-elenco.svg': hojaElenco(),
  '02-chatarrin.svg': hojaChatarrin(),
  '03-blindo.svg': hojaBlindo(),
  '04-blindo-jet.svg': hojaJet(),
  '05-bolido.svg': hojaBolido(),
  '06-garfio.svg': hojaGarfio(),
  '07-tamanos.svg': hojaTamanos(),
};
for (const [n, c] of Object.entries(files)) { writeFileSync(join(DIR, n), c, 'utf8'); console.log('escrito', n); }
