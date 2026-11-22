// Generador de las hojas de diseño del Portal Estelar.
// Uso:  node arte/portal/generar.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { f, rect, circ, g, text, defs as defsNova, side as novaSide, PROPORCIONES, ALTURA_JUEGO as ALT_NOVA } from '../personajePrincipal/nova-arte.mjs';
import { portal, defsPortal, PALETA_PORTAL, ALTURA_JUEGO, GEO } from './portal-arte.mjs';

const DIR = dirname(fileURLToPath(import.meta.url));
const BG = '#f4f2fb', NIGHT = '#120d33';

function doc(W, H, title, subtitle, body) {
  let grid = '';
  for (let x = 0; x <= W; x += 40) grid += `<line x1="${x}" y1="0" x2="${x}" y2="${H}" stroke="#e4e0f4" stroke-width="1"/>`;
  for (let y = 0; y <= H; y += 40) grid += `<line x1="0" y1="${y}" x2="${W}" y2="${y}" stroke="#e4e0f4" stroke-width="1"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" font-family="Segoe UI, Trebuchet MS, sans-serif">
${defsNova()}${defsPortal()}
<rect width="${W}" height="${H}" fill="${BG}"/>${grid}
${text(40, 58, title, 34, '#1c2350', 'font-weight="800"')}
${text(40, 88, subtitle, 17, '#5a5f8f')}
<rect x="40" y="100" width="120" height="4" rx="2" fill="${PALETA_PORTAL.luz}"/>
${body}
${text(W - 40, H - 18, 'NOVA · Salto Estelar — Portal Estelar, diseño original', 13, '#9a9cc0', 'text-anchor="end"')}
</svg>`;
}
const place = (fig, x, ground, sc) => g(`translate(${f(x)} ${f(ground)}) scale(${f(sc)})`, fig.svg);
const label = (x, y, s, size = 18, fill = '#1c2350') => text(x, y, s, size, fill, 'text-anchor="middle" font-weight="700"');
const night = (x, y, w, h) => {
  let o = rect(x, y, w, h, 18, NIGHT, '#3a2f7a', 2);
  for (let i = 0; i < 40; i++) o += circ(x + 12 + ((i * 131) % (w - 24)), y + 12 + ((i * 71) % (h - 70)), i % 6 ? 1 : 1.8, '#ffffff', null, 0, 'opacity="0.55"');
  return o;
};
const notes = (x, y, list, size = 14, col = '#3a3f70') => list.map((t, k) => circ(x + 6, y + k * 26 - 5, 4, PALETA_PORTAL.luz) + text(x + 18, y + k * 26, t, size, col)).join('');

// ------------------------------------------------------------------ 01 diseño
function hojaDiseno() {
  let body = night(40, 130, 640, 600);
  body += place(portal({ estado: 'activo', frame: 1 }), 360, 700, 2.0);
  body += rect(700, 130, 760, 600, 18, '#ffffff', '#d8d4ee', 2);
  body += text(730, 172, 'Partes del portal', 24, '#1c2350', 'font-weight="800"');
  const parts = [
    ['Anillo exterior (fijo)', 'Piedra-metal oscura en 24 segmentos con borde claro. Sostiene las 8 luces.'],
    ['Anillo interior (gira)', 'Separado por una ranura, con constelaciones grabadas que brillan en cian. Gira mientras se encienden las luces.'],
    ['Luces horarias', '8 luces en forma de trapecio simétrico (lado largo hacia el centro), ámbar con borde fucsia.'],
    ['Superficie', 'Como agua: ondas concéntricas deformadas, red de cáusticas y un resplandor blanco central.'],
    ['Pedestal', 'Dos escalones de piedra y dos soportes que sostienen el anillo.'],
  ];
  parts.forEach(([n, d], i) => {
    const y = 214 + i * 92;
    body += circ(744, y - 6, 14, PALETA_PORTAL.luz, '#1c2350', 2) + text(744, y - 1, String(i + 1), 14, '#1c2350', 'text-anchor="middle" font-weight="800"');
    body += text(770, y, n, 19, '#1c2350', 'font-weight="800"');
    // texto en dos líneas
    const words = d.split(' '); let line = '', lines = [];
    for (const w of words) { if ((line + ' ' + w).length > 62) { lines.push(line); line = w; } else line = line ? line + ' ' + w : w; }
    lines.push(line);
    lines.forEach((l, k) => { body += text(770, y + 24 + k * 20, l, 14.5, '#3a3f70'); });
  });
  // paleta
  const sw = [['Piedra', PALETA_PORTAL.piedra], ['Piedra clara', PALETA_PORTAL.piedraHi], ['Sombra', PALETA_PORTAL.piedraSombra], ['Luz ámbar', PALETA_PORTAL.luz], ['Borde fucsia', PALETA_PORTAL.bordeLuz], ['Grabado activo', PALETA_PORTAL.grabadoLuz], ['Agua', PALETA_PORTAL.agua[2]], ['Agua profunda', PALETA_PORTAL.agua[4]]];
  sw.forEach(([n, c], i) => {
    const x = 730 + (i % 4) * 180, y = 690 - (i < 4 ? 40 : 0);
    body += circ(x + 12, y - 5, 11, c, '#1c2350', 2) + text(x + 30, y, `${n} ${c.toUpperCase()}`, 12.5, '#3a3f70');
  });
  return doc(1500, 770, 'Portal Estelar', 'La meta de cada nivel · anillo interior que gira, 8 luces horarias y superficie de agua luminosa', body);
}

// ------------------------------------------------------------------ 02 estados
function hojaEstados() {
  const W = 276, H = 380;
  const estados = [
    [portal({ estado: 'apagado' }), 'Apagado', 'Al empezar el nivel'],
    [portal({ estado: 'activando', luces: 3, giro: 70, frame: 1 }), 'Activando 3/8', 'Nova se acerca: luces y giro'],
    [portal({ estado: 'activando', luces: 6, giro: 150, frame: 2 }), 'Activando 6/8', 'el anillo interior sigue girando'],
    [portal({ estado: 'activo', frame: 0 }), 'Activo', 'Se abre la superficie de agua'],
    [portal({ estado: 'entrando', frame: 2 }), 'Nova entra', 'Destello y fin del nivel'],
  ];
  let body = '';
  estados.forEach(([fig, n, d], i) => {
    const x = 40 + i * (W + 10);
    body += night(x, 130, W, H);
    body += place(fig, x + W / 2, 130 + H - 70, 0.92);
    body += label(x + W / 2, 130 + H - 40, n, 18, '#ffffff');
    body += text(x + W / 2, 130 + H - 18, d, 13, '#b8b0e0', 'text-anchor="middle"');
  });
  body += rect(40, 530, 1420, 120, 18, '#ffffff', '#d8d4ee', 2);
  body += text(64, 566, 'Propuesta de uso en el juego', 20, '#1c2350', 'font-weight="800"');
  body += notes(70, 600, ['Empieza apagado. Al acercarse Nova el anillo interior empieza a girar y se enciende una luz cada pocos tiles.', 'Con las 8 luces encendidas el anillo se detiene y se abre la superficie de agua (con sonido).'], 14);
  body += notes(800, 600, ['Al cruzarlo: destello blanco, Nova desaparece en el agua y empieza el resumen del nivel.', 'La superficie se anima en bucle (4 frames) mientras está activo.'], 14);
  return doc(1500, 690, 'Portal Estelar — Estados', 'Del portal apagado a la entrada de Nova', body);
}

// ------------------------------------------------------------------ 03 animación
function hojaAnimacion() {
  const W = 340, H = 380;
  let body = '';
  for (let fr = 0; fr < 4; fr++) {
    const x = 40 + fr * (W + 12);
    body += night(x, 130, W, H);
    body += place(portal({ estado: 'activo', frame: fr, sinBase: true }), x + W / 2, 130 + H - 50 + 40, 1.25);
    body += label(x + W / 2, 130 + H - 22, `Frame ${fr + 1}`, 18, '#ffffff');
  }
  body += text(40, 545, 'Las ondas se desplazan hacia fuera, el ruido del agua cambia de semilla y los rayos de luz giran despacio. A ~8 fps da sensación de agua viva.', 15, '#3a3f70');
  // giro del anillo interior mientras se encienden las luces
  body += text(40, 600, 'Giro del anillo interior', 24, '#1c2350', 'font-weight="800"');
  body += text(40, 628, 'Mientras Nova se acerca, el anillo interior gira (la marca cian de arriba permite verlo) y cada luz se enciende al pasar.', 15, '#5a5f8f');
  [0, 2, 4, 6, 8].forEach((l, i) => {
    const W2 = 268, x = 40 + i * (W2 + 10), y = 650;
    body += night(x, y, W2, 320);
    body += place(portal({ estado: l === 8 ? 'activo' : l ? 'activando' : 'apagado', luces: l, giro: l * 22.5, frame: i % 4, sinBase: true }), x + W2 / 2, y + 320 - 70 + 38, 0.98);
    body += label(x + W2 / 2, y + 300, `${l}/8 luces · ${l * 22.5}°`, 16, '#ffffff');
  });
  return doc(1440, 1010, 'Portal Estelar — Animación', 'Superficie en bucle (4 frames) y giro del anillo interior al activarse', body);
}

// ------------------------------------------------------------------ 04 tamaño en el juego
function hojaTamano() {
  const T = 96; // 1 tile = 32 px dibujado ×3
  const gx0 = 80, ground = 640, cols = 11, rows = 6;
  let body = night(40, 120, cols * T + 80, rows * T + 60);
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) body += rect(gx0 + i * T, ground - (j + 1) * T, T, T, 0, 'none', '#3a3170', 1.2);
  body += `<rect x="${gx0}" y="${ground}" width="${cols * T}" height="14" fill="#3ee6a8"/>`;
  const P = portal({ estado: 'activo', frame: 1 });
  const sc = (ALTURA_JUEGO * 3) / -P.top;
  body += place(P, gx0 + T * 7.5, ground, sc);
  const nb = novaSide('estandar', PROPORCIONES.potenciada, 'reposo');
  body += place(nb, gx0 + T * 3, ground, (ALT_NOVA.potenciada * 3) / -nb.top);
  const ns = novaSide('estandar', PROPORCIONES.pequena, 'reposo');
  body += place(ns, gx0 + T * 1.5, ground, (ALT_NOVA.pequena * 3) / -ns.top);
  const dHorizon = Math.round(GEO.rHorizon * 2 * ALTURA_JUEGO / -P.top);
  const x0 = gx0 + cols * T + 70;
  body += text(x0, 160, 'Escala ×3', 20, '#1c2350', 'font-weight="800"');
  body += text(x0, 190, '1 cuadro = 1 tile (32 px)', 15, '#5a5f8f');
  body += text(x0, 240, `Portal: ${ALTURA_JUEGO} px de alto`, 15, '#1c2350', 'font-weight="700"');
  body += text(x0, 264, `(≈ ${(ALTURA_JUEGO / 32).toFixed(1)} tiles)`, 15, '#5a5f8f');
  body += text(x0, 300, `Superficie: ${dHorizon} px`, 15, '#1c2350', 'font-weight="700"');
  body += text(x0, 324, 'Nova potenciada (64 px)', 15, '#5a5f8f');
  body += text(x0, 348, 'cabe de pie dentro', 15, '#5a5f8f');
  return doc(1500, 720, 'Portal Estelar — Tamaño en el juego', 'Comparado con Nova pequeña y potenciada sobre la cuadrícula', body);
}

const files = {
  '01-diseno.svg': hojaDiseno(),
  '02-estados.svg': hojaEstados(),
  '03-animacion.svg': hojaAnimacion(),
  '04-tamano.svg': hojaTamano(),
};
for (const [n, c] of Object.entries(files)) { writeFileSync(join(DIR, n), c, 'utf8'); console.log('escrito', n); }
