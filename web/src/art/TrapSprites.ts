// Sprites de las trampas de fortaleza a partir del diseño aprobado (arte/trampas/trampas-arte.mjs).
// En el diseño 1 tile = 64 unidades → escala 0,5 (1 tile = 32 px).
import Phaser from 'phaser';
import { defsTrampas, prensa, pinchos, laserEmisor, barraPivote, barraBola } from '../../../arte/trampas/trampas-arte.mjs';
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

/** (W, H) = tamaño del lienzo en px; baseY = fila del lienzo (px) donde cae la y = 0 del diseño. */
async function raster(scene: Phaser.Scene, key: string, fig: Fig, W: number, H: number, baseY: number) {
  if (scene.textures.exists(key)) return;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defsEnemigos()}${defsTrampas()}` +
    `<g transform="translate(${W / 2} ${baseY}) scale(${S})">${fig.svg}</g></svg>`;
  const img = await load(svg);
  if (scene.textures.exists(key)) return;
  const t = scene.textures.createCanvas(key, W, H)!;
  t.context.drawImage(img, 0, 0, W, H);
  t.refresh();
}

export async function rasterizeTraps(scene: Phaser.Scene): Promise<void> {
  const jobs: Promise<void>[] = [];
  for (const e of ['espera', 'aviso', 'cae', 'golpe']) jobs.push(raster(scene, `prensa-${e}`, prensa({ estado: e }), 104, 112, 100));
  for (const e of ['dentro', 'asoman', 'fuera']) jobs.push(raster(scene, `pinchos-${e}`, pinchos({ estado: e, ancho: 1 }), 34, 32, 31));
  for (const e of ['apagado', 'aviso', 'encendido']) jobs.push(raster(scene, `laser-${e}`, laserEmisor({ estado: e }), 30, 22, 21));
  jobs.push(raster(scene, 'barra-pivote', barraPivote(), 34, 34, 33));
  jobs.push(raster(scene, 'barra-bola', barraBola(), 24, 24, 22));
  await Promise.allSettled(jobs);
}
