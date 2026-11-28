import Phaser from 'phaser';
import { RS } from '../render';

export const FONT = '"Segoe UI", "Trebuchet MS", system-ui, sans-serif';

export function txt(scene: Phaser.Scene, x: number, y: number, s: string, size = 20, color = '#ffffff', style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
  return scene.add.text(x, y, s, {
    fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'bold',
    stroke: '#120c34', strokeThickness: Math.max(2, Math.round(size / 7)),
    resolution: RS,
    ...style,
  });
}

export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, alpha = 0.82, border = 0x7ff6ff) {
  const g = scene.add.graphics();
  g.fillStyle(0x100c30, alpha);
  g.fillRoundedRect(x, y, w, h, 18);
  g.lineStyle(2, border, 0.6);
  g.strokeRoundedRect(x, y, w, h, 18);
  return g;
}

/** Aviso de logro conseguido (arriba a la derecha, uno detrás de otro). */
export function achievementToasts(scene: Phaser.Scene, list: { name: string; icon: string; desc: string }[], top = 74) {
  list.forEach((a, i) => scene.time.delayedCall(i * 3200, () => {
    if (!scene.sys.isActive()) return;
    const W = 330, x = scene.scale.width / RS - W - 14, D = 180;
    const g = panel(scene, x, top, W, 58, 0.94, 0xffc21f).setScrollFactor(0).setDepth(D);
    const ic = txt(scene, x + 30, top + 29, a.icon, 24).setOrigin(0.5).setScrollFactor(0).setDepth(D + 1);
    const t1 = txt(scene, x + 56, top + 9, `LOGRO · ${a.name}`, 15, '#ffc21f').setScrollFactor(0).setDepth(D + 1);
    const t2 = txt(scene, x + 56, top + 31, a.desc, 12, '#ffffff', { strokeThickness: 0 }).setScrollFactor(0).setDepth(D + 1);
    const all = [g, ic, t1, t2];
    all.forEach(o => { o.setAlpha(0); (o as unknown as { x: number }).x += 40; });
    scene.tweens.add({ targets: all, alpha: 1, x: '-=40', duration: 260, ease: 'Cubic.out' });
    scene.tweens.add({ targets: all, alpha: 0, delay: 2700, duration: 300, onComplete: () => all.forEach(o => o.destroy()) });
  }));
}

/** Planeta del cielo según el tema (desde la Luna se ve la Tierra, desde Europa Júpiter, desde Titán Saturno…). */
const THEME_PLANET: Record<string, string> = {
  pradera: 'bg-earth', desierto: 'bg-planet-violet', oceano: 'bg-jupiter', gigante: 'bg-planet', cielo: 'bg-planet',
  hielo: 'bg-planet-violet', jungla: 'bg-neptune', nucleo: 'bg-mars', nave: 'bg-mars',
};
/** Tinte del cielo por tema (bruma de Titán, polvo de Marte, resplandor del Núcleo…). */
const THEME_SKY: Record<string, [number, number]> = {
  desierto: [0xff7a3c, 0.2], oceano: [0x4aa0ff, 0.12], gigante: [0xff9a3c, 0.3], cielo: [0xffc870, 0.15],
  hielo: [0x9ad0ff, 0.12], jungla: [0x3cff8a, 0.08], nucleo: [0xff2840, 0.2], nave: [0xff7aa0, 0.15],
};

/**
 * Fondo espacial con parallax; devuelve una función para actualizarlo con el scroll.
 * theme: usa las capas 'bg-far-<theme>' / 'bg-near-<theme>' si existen (p. ej. el valle lunar de la Pradera Lunar).
 */
export function spaceBackground(scene: Phaser.Scene, W: number, H: number, opts: { planet?: boolean; theme?: string } = {}) {
  const themed = (key: string) => (opts.theme && scene.textures.exists(`${key}-${opts.theme}`) ? `${key}-${opts.theme}` : key);
  const planetKey = (opts.theme && THEME_PLANET[opts.theme]) || 'bg-planet';
  scene.add.image(0, 0, 'bg-sky').setOrigin(0).setScrollFactor(0).setDepth(-100).setDisplaySize(W, H);
  const stars = scene.add.tileSprite(0, 0, W, H, 'bg-stars').setOrigin(0).setScrollFactor(0).setDepth(-99);
  const tint = opts.theme ? THEME_SKY[opts.theme] : undefined;
  if (tint) scene.add.rectangle(0, 0, W, H, tint[0], tint[1]).setOrigin(0).setScrollFactor(0).setDepth(-99.5);
  const planet = opts.planet === false ? null : scene.add.image(W * 0.72, 130, planetKey).setScrollFactor(0).setDepth(-98);
  // Capas: su alto sale de la textura (las de interior ocupan toda la pantalla); 'near' puede no existir
  const farKey = themed('bg-far'), farH = scene.textures.get(farKey).getSourceImage().height;
  const far = scene.add.tileSprite(0, H - farH, W, farH, farKey).setOrigin(0).setScrollFactor(0).setDepth(-97);
  const nearKey = opts.theme && !scene.textures.exists(`bg-near-${opts.theme}`) && farH >= H ? null : themed('bg-near');
  const near = nearKey ? scene.add.tileSprite(0, H - 240, W, 240, nearKey).setOrigin(0).setScrollFactor(0).setDepth(-96) : null;
  /** scrollY < 0: la cámara subió por encima del nivel; las capas bajan con parallax (menos cuanto más lejos). */
  return (scrollX: number, t: number, scrollY = 0) => {
    const up = Math.max(0, -scrollY);
    stars.tilePositionX = scrollX * 0.04 + t * 0.002;
    stars.tilePositionY = -up * 0.04;
    if (planet) {
      planet.x = W * 0.72 - scrollX * 0.02;
      planet.y = 130 + Math.sin(t * 0.0004) * 4 + up * 0.15;
    }
    far.tilePositionX = scrollX * 0.2;
    far.y = H - farH + up * 0.6;
    if (near) { near.tilePositionX = scrollX * 0.45; near.y = H - 240 + up * 0.8; }
  };
}

/**
 * Estrellas fugaces (rápidas, cortas) y cometas (lentos, cola larga) cruzando el cielo en sentido aleatorio.
 * gap: segundos de espera entre una y otra [mín, máx]. Devuelve update(dt).
 */
export function skyStreaks(scene: Phaser.Scene, W: number, gap: [number, number], firstIn = gap[0]) {
  let t = firstIn;
  const spawn = () => {
    const comet = Math.random() < 0.3;
    const key = comet ? 'comet' : 'shooting-star';
    // siempre bajando un poco; los cometas van casi horizontales y cruzan toda la pantalla
    const toLeft = Math.random() < 0.5;
    const drop = comet ? 0.08 + Math.random() * 0.12 : 0.3 + Math.random() * 0.35;
    const ang = toLeft ? Math.PI - drop : drop;
    const dist = comet ? W + 400 : 280 + Math.random() * 260;
    const x0 = comet ? (toLeft ? W + 200 : -200) : W * (toLeft ? 0.3 + Math.random() * 0.75 : -0.05 + Math.random() * 0.75);
    const y0 = comet ? 40 + Math.random() * 120 : 20 + Math.random() * 170;
    const img = scene.add.image(x0, y0, key).setOrigin(0, 0.5).setScrollFactor(0).setDepth(-98.5)
      .setRotation(ang - Math.PI).setAlpha(0).setBlendMode(Phaser.BlendModes.ADD)
      .setScale(comet ? 0.8 + Math.random() * 0.4 : 0.7 + Math.random() * 0.6);
    const dur = comet ? 7000 + Math.random() * 4000 : 650 + Math.random() * 450;
    scene.tweens.add({ targets: img, x: x0 + Math.cos(ang) * dist, y: y0 + Math.sin(ang) * dist, duration: dur, ease: comet ? 'Linear' : 'Quad.in', onComplete: () => img.destroy() });
    scene.tweens.add({ targets: img, alpha: comet ? 0.85 : 1, duration: dur * 0.2, yoyo: true, hold: dur * 0.55 });
  };
  return (dt: number) => {
    t -= dt;
    if (t <= 0) { spawn(); t = gap[0] + Math.random() * (gap[1] - gap[0]); }
  };
}
