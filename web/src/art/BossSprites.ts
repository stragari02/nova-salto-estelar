// Sprites de los jefes a partir del diseño aprobado (arte/jefes/jefes-arte.mjs, backlog P2-15).
// En el diseño 2 unidades = 1 px de juego → escala 0,5. Todos los lienzos tienen el suelo (y = 0) en la
// última fila y el centro en x = 0, así se usan con origen (0.5, 1) y se voltean sin desplazarse.
import Phaser from 'phaser';
import {
  defsJefes, guardian, rodillo, martillo, onda, espectro, orbe, capitan, almirante, bomba, tanque, mortero, rey, escombro,
} from '../../../arte/jefes/jefes-arte.mjs';
import { defsEnemigos } from '../../../arte/enemigos/enemigos-arte.mjs';

type Fig = { svg: string; top: number };
const S = 0.5;

function load(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = e => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

async function raster(scene: Phaser.Scene, key: string, fig: Fig, W: number, H: number, baseY = H - 1) {
  if (scene.textures.exists(key)) return;   // reemplazado por un PNG (overrides.json)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defsEnemigos()}${defsJefes()}` +
    `<g transform="translate(${W / 2} ${baseY}) scale(${S})">${fig.svg}</g></svg>`;
  const img = await load(svg);
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, W, H)!;
  t.context.drawImage(img, 0, 0, W, H);
  t.refresh();
}

/** Lienzo (px) de cada jefe. */
export const BOSS_CANVAS = {
  guardian: [96, 80], rodillo: [150, 78], martillo: [160, 132], espectro: [116, 110],
  capitan: [140, 88], almirante: [136, 118], tanque: [316, 108], rey: [204, 130],
} as const;

export async function rasterizeBosses(scene: Phaser.Scene): Promise<void> {
  const o = { noShadow: true };
  const C = BOSS_CANVAS;
  const frames: [string, Fig, readonly [number, number]][] = [
    ['guardian-0', guardian({ ...o, pose: 'andar0' }), C.guardian], ['guardian-1', guardian({ ...o, pose: 'andar1' }), C.guardian],
    ['guardian-salto', guardian({ ...o, pose: 'salto' }), C.guardian],
    ['rodillo-pie', rodillo({ ...o, pose: 'pie' }), C.rodillo], ['rodillo-bola0', rodillo({ ...o, pose: 'bola' }), C.rodillo],
    ['rodillo-bola1', rodillo({ ...o, pose: 'bola', frame: 1 }), C.rodillo], ['rodillo-mareado', rodillo({ ...o, pose: 'mareado' }), C.rodillo],
    ['martillo-pie', martillo({ ...o, pose: 'pie' }), C.martillo], ['martillo-salto', martillo({ ...o, pose: 'salto' }), C.martillo],
    ['martillo-golpe', martillo({ ...o, pose: 'golpe' }), C.martillo],
    ['espectro-flota', espectro({ ...o, pose: 'flota' }), C.espectro], ['espectro-desvanece', espectro({ ...o, pose: 'desvanece' }), C.espectro],
    ['espectro-conjura', espectro({ ...o, pose: 'conjura' }), C.espectro],
    ['capitan-0', capitan({ ...o, pose: 'andar0' }), C.capitan], ['capitan-1', capitan({ ...o, pose: 'andar1' }), C.capitan],
    ['capitan-disparo', capitan({ ...o, pose: 'disparo' }), C.capitan],
    ['almirante-vuelo', almirante({ ...o, pose: 'vuelo' }), C.almirante], ['almirante-bomba', almirante({ ...o, pose: 'bomba' }), C.almirante],
    ['almirante-agotado', almirante({ ...o, pose: 'agotado' }), C.almirante],
    ['tanque-0', tanque({ ...o, pose: 'avanza0' }), C.tanque], ['tanque-1', tanque({ ...o, pose: 'avanza1' }), C.tanque],
    ['tanque-dispara', tanque({ ...o, pose: 'dispara' }), C.tanque], ['tanque-escotilla', tanque({ ...o, pose: 'escotilla' }), C.tanque],
    ['rey-0', rey({ ...o, fase: 1 }), C.rey], ['rey-1', rey({ ...o, fase: 1, frame: 1 }), C.rey],
    ['rey2-0', rey({ ...o, fase: 2 }), C.rey], ['rey2-1', rey({ ...o, fase: 2, frame: 1 }), C.rey],
  ];
  const jobs = frames.map(([k, fig, [w, h]]) => raster(scene, `boss-${k}`, fig, w, h));
  // proyectiles
  jobs.push(raster(scene, 'boss-onda', onda(), 44, 32), raster(scene, 'boss-orbe', orbe(), 26, 26, 24),
    raster(scene, 'boss-bomba', bomba(), 26, 36), raster(scene, 'boss-mortero', mortero(), 40, 26, 24),
    raster(scene, 'boss-escombro', escombro(), 26, 22, 21));
  await Promise.allSettled(jobs);
  // disparo de energía (Capitán y Rey)
  if (!scene.textures.exists('boss-shot')) {
    const t = scene.textures.createCanvas('boss-shot', 20, 20)!, c = t.context;
    const g = c.createRadialGradient(10, 10, 0, 10, 10, 10);
    g.addColorStop(0, '#ffffff'); g.addColorStop(0.3, '#ff7ab0'); g.addColorStop(0.7, 'rgba(255,43,106,0.6)'); g.addColorStop(1, 'rgba(255,43,106,0)');
    c.fillStyle = g; c.beginPath(); c.arc(10, 10, 10, 0, Math.PI * 2); c.fill();
    t.refresh();
  }
}
