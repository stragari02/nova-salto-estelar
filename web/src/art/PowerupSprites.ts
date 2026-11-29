// Sprites de los power-ups a partir del diseño aprobado (arte/powerups/powerups-arte.mjs).
//   pu-crystal-0/1   Traje de combate (objeto)      · pu-flower-0/1  Robot ECO dormido (objeto)
//   pu-shield-0/1    Campo de fuerza (objeto)       · eco-0/1, eco-shoot   ECO flotando / disparando
//   eco2-0/1, eco2-shoot   ECO ×2 (mejorado al tomar un segundo ECO)
//   eco3-0/1, eco3-shoot   ECO ×3 (tercer ECO; diseño basado en la imagen de referencia del robot)
//   campo-0..3, campo-fin   burbuja del campo de fuerza (80 px)
//   pieza-peto/hombro/guante/rodilla/casco   piezas que vuelan al armarse el traje
import Phaser from 'phaser';
import {
  defsPowerups, objetoTraje, objetoEco, objetoCampo, eco, ecoX2, ecoX3, campo,
  piezaPeto, piezaHombro, piezaGuante, piezaRodilla, piezaCasco,
} from '../../../arte/powerups/powerups-arte.mjs';

type Fig = { svg: string; top: number };

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = e => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}
const doc = (W: number, H: number, inner: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defsPowerups()}${inner}</svg>`;

/** Tamaños en el juego (px). */
export const PU_SIZE = { objeto: 36, eco: 28, eco2: 32, eco3: 36, campo: 80 };

export async function rasterizePowerups(scene: Phaser.Scene): Promise<void> {
  const jobs: [string, number, number, string][] = [];
  // Objetos: anclados al suelo (abajo-centro)
  const item = (key: string, fig: Fig) => {
    const s = PU_SIZE.objeto / -fig.top, W = Math.ceil(80 * s) + 4, H = PU_SIZE.objeto + 4;
    jobs.push([key, W, H, doc(W, H, `<g transform="translate(${W / 2} ${H - 1}) scale(${s.toFixed(4)})">${fig.svg}</g>`)]);
  };
  for (const fr of [0, 1]) {
    item(`pu-crystal-${fr}`, objetoTraje(fr));
    item(`pu-flower-${fr}`, objetoEco(fr));
    item(`pu-shield-${fr}`, objetoCampo(fr));
  }
  // ECO: lienzo con el origen del dibujo un poco a la izquierda (el brazo delantero sobresale)
  const es = PU_SIZE.eco / 68, EW = Math.ceil(100 * es) + 4, EH = PU_SIZE.eco + 6;
  const ecoDoc = (fig: Fig) => doc(EW, EH, `<g transform="translate(${(42 * es + 2).toFixed(2)} ${EH - 1}) scale(${es.toFixed(4)})">${fig.svg}</g>`);
  jobs.push(['eco-0', EW, EH, ecoDoc(eco({ frame: 0 }))]);
  jobs.push(['eco-1', EW, EH, ecoDoc(eco({ frame: 1 }))]);
  jobs.push(['eco-shoot', EW, EH, ecoDoc(eco({ estado: 'dispara' }))]);
  // ECO ×2 (mejorado): algo más grande, mismo anclaje (abajo, centro del cuerpo)
  const xs = PU_SIZE.eco2 / 75, XW = Math.ceil(108 * xs) + 4, XH = PU_SIZE.eco2 + 6;
  const eco2Doc = (fig: Fig) => doc(XW, XH, `<g transform="translate(${(44 * xs + 2).toFixed(2)} ${XH - 1}) scale(${xs.toFixed(4)})">${fig.svg}</g>`);
  jobs.push(['eco2-0', XW, XH, eco2Doc(ecoX2({ frame: 0 }))]);
  jobs.push(['eco2-1', XW, XH, eco2Doc(ecoX2({ frame: 1 }))]);
  jobs.push(['eco2-shoot', XW, XH, eco2Doc(ecoX2({ estado: 'dispara' }))]);
  // ECO ×3 (tercer ECO, aprobado 2026-11-29): ≈ 36 px; los cañones sobresalen más, lienzo más ancho
  // (el dibujo va de x ≈ -45, caparazón y brazo trasero, a x ≈ +75, destello del disparo)
  const ts = PU_SIZE.eco3 / 79, TW = Math.ceil(122 * ts) + 4, TH = PU_SIZE.eco3 + 6;
  const eco3Doc = (fig: Fig) => doc(TW, TH, `<g transform="translate(${(46 * ts + 2).toFixed(2)} ${TH - 1}) scale(${ts.toFixed(4)})">${fig.svg}</g>`);
  jobs.push(['eco3-0', TW, TH, eco3Doc(ecoX3({ frame: 0 }))]);
  jobs.push(['eco3-1', TW, TH, eco3Doc(ecoX3({ frame: 1 }))]);
  jobs.push(['eco3-shoot', TW, TH, eco3Doc(ecoX3({ estado: 'dispara' }))]);
  // Campo de fuerza: lienzo cuadrado con el centro de la burbuja en el centro
  const C = PU_SIZE.campo + 6, R = PU_SIZE.campo / 2;
  const campoDoc = (fig: Fig) => doc(C, C, `<g transform="translate(${C / 2} ${C / 2 + R})">${fig.svg}</g>`);
  for (let fr = 0; fr < 4; fr++) jobs.push([`campo-${fr}`, C, C, campoDoc(campo({ R, frame: fr }))]);
  jobs.push(['campo-fin', C, C, campoDoc(campo({ R, frame: 1, fin: true }))]);
  // Piezas de la armadura (centradas)
  const P = 26, ps = 0.4;
  const piece = (key: string, svg: string) => jobs.push([key, P, P, doc(P, P, `<g transform="translate(${P / 2} ${P / 2}) scale(${ps})">${svg}</g>`)]);
  piece('pieza-peto', piezaPeto());
  piece('pieza-hombro', piezaHombro());
  piece('pieza-guante', piezaGuante());
  piece('pieza-rodilla', piezaRodilla());
  piece('pieza-casco', piezaCasco());

  await Promise.allSettled(jobs.map(([key, W, H, svg]) => {
    if (scene.textures.exists(key)) return Promise.resolve();
    return loadSvg(svg).then(img => {
      if (scene.textures.exists(key)) return;
      const t = scene.textures.createCanvas(key, W, H)!;
      t.context.drawImage(img, 0, 0, W, H);
      t.refresh();
    });
  }));
}
