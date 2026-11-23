// Sprites de Nova generados a partir del diseño aprobado (arte/personajePrincipal/nova-arte.mjs).
// Cada frame se dibuja como SVG y se rasteriza a una textura de Phaser al arrancar el juego.
// Si un PNG de reemplazo con la misma clave ya fue cargado (overrides.json), se respeta.
import Phaser from 'phaser';
import { PROPORCIONES, ALTURA_JUEGO, side, front, frameSVG } from '../../../arte/personajePrincipal/nova-arte.mjs';

/** Pose del juego → pose del diseño. */
export const NOVA_POSES: Record<string, string> = {
  idle: 'reposo', idle2: 'reposo2',
  walk0: 'caminar1', walk1: 'caminar2', walk2: 'caminar3', walk3: 'caminar4',
  run0: 'correr1', run1: 'correr2', run2: 'correr3', run3: 'correr4', run4: 'correr5', run5: 'correr6',
  takeoff: 'despegue', jump: 'salto', fall: 'caida', land: 'aterrizaje',
  skid: 'derrape', duck: 'agachada', hurt: 'dano', victory: 'victoria', shoot: 'disparo',
};

/**
 * Formas: s = pequeña, b = con Traje de combate (armadura blanca), f = traje negro metálico (con ECO).
 * Altura objetivo en píxeles del juego.
 */
const FORMS = [
  { tag: 's', prop: 'pequena', palette: 'estandar', targetH: ALTURA_JUEGO.pequena },
  { tag: 'b', prop: 'potenciada', palette: 'combate', targetH: ALTURA_JUEGO.potenciada },
  { tag: 'f', prop: 'potenciada', palette: 'combateNegro', targetH: ALTURA_JUEGO.potenciada },
] as const;

function loadSvg(svg: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = e => { URL.revokeObjectURL(url); reject(e); };
    img.src = url;
  });
}

export async function rasterizeNova(scene: Phaser.Scene): Promise<void> {
  const jobs: Promise<void>[] = [];
  for (const form of FORMS) {
    const s = PROPORCIONES[form.prop];
    const scale = form.targetH / -side(form.palette, s, 'reposo', { noBob: true, noShadow: true }).top;
    const W = Math.ceil(form.targetH * 0.8) + 8;
    const H = form.targetH + 10;
    const frames: [string, { svg: string }][] = Object.entries(NOVA_POSES).map(([key, pose]) =>
      [key, side(form.palette, s, pose, { noBob: true, noShadow: true })]);
    // Muerte: de frente, con los brazos arriba
    frames.push(['dead', front(form.palette, s, { armL: 150, armR: 150, noShadow: true })]);

    for (const [key, fig] of frames) {
      const texKey = `nova-${form.tag}-${key}`;
      if (scene.textures.exists(texKey)) continue;
      jobs.push(loadSvg(frameSVG(fig, W, H, scale)).then(img => {
        if (scene.textures.exists(texKey)) return;
        const t = scene.textures.createCanvas(texKey, W, H)!;
        t.context.drawImage(img, 0, 0, W, H);
        t.refresh();
      }));
    }
  }
  // Nova de la pantalla de inicio: se dibuja ya al tamaño en que se muestra (no se estira → nítida)
  {
    const s = PROPORCIONES.potenciada;
    const targetH = 112;
    const fig = side('combate', s, 'salto', { noBob: true, noShadow: true });   // la heroína con su Traje de combate
    const scale = targetH / -side('estandar', s, 'reposo', { noBob: true, noShadow: true }).top;
    const W = Math.ceil(targetH * 0.95) + 8, H = targetH + 30;
    if (!scene.textures.exists('nova-title')) {
      jobs.push(loadSvg(frameSVG(fig, W, H, scale)).then(img => {
        if (scene.textures.exists('nova-title')) return;
        const t = scene.textures.createCanvas('nova-title', W, H)!;
        t.context.drawImage(img, 0, 0, W, H);
        t.refresh();
      }));
    }
  }
  // Nova del Mapa Estelar: también dibujada al tamaño en que se muestra (sin escalar → nítida)
  {
    const s = PROPORCIONES.pequena;
    const targetH = 46;
    const fig = side('estandar', s, 'reposo', { noBob: true, noShadow: true });
    const scale = targetH / -fig.top;
    const W = Math.ceil(targetH * 0.8) + 8, H = targetH + 10;
    // reposo + 4 pasos para caminar por los senderos (backlog P3-17)
    const mapFrames: [string, { svg: string }][] = [['nova-map', fig],
      ...[0, 1, 2, 3].map(i => [`nova-map-walk${i}`, side('estandar', s, NOVA_POSES[`walk${i}`], { noBob: true, noShadow: true })] as [string, { svg: string }])];
    for (const [key, f] of mapFrames) {
      if (scene.textures.exists(key)) continue;
      jobs.push(loadSvg(frameSVG(f, W, H, scale)).then(img => {
        if (scene.textures.exists(key)) return;
        const t = scene.textures.createCanvas(key, W, H)!;
        t.context.drawImage(img, 0, 0, W, H);
        t.refresh();
      }));
    }
  }
  // Si algún frame falla, el juego sigue con el arte provisional de TextureFactory.
  await Promise.allSettled(jobs);
}
