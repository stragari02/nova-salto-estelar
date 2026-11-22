import Phaser from 'phaser';

export const FONT = '"Segoe UI", "Trebuchet MS", system-ui, sans-serif';

export function txt(scene: Phaser.Scene, x: number, y: number, s: string, size = 20, color = '#ffffff', style: Partial<Phaser.Types.GameObjects.Text.TextStyle> = {}) {
  return scene.add.text(x, y, s, {
    fontFamily: FONT, fontSize: `${size}px`, color, fontStyle: 'bold',
    stroke: '#120c34', strokeThickness: Math.max(2, Math.round(size / 7)),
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

/** Fondo espacial con parallax; devuelve una función para actualizarlo con el scroll. */
export function spaceBackground(scene: Phaser.Scene, W: number, H: number, opts: { planet?: boolean } = {}) {
  scene.add.image(0, 0, 'bg-sky').setOrigin(0).setScrollFactor(0).setDepth(-100).setDisplaySize(W, H);
  const stars = scene.add.tileSprite(0, 0, W, H, 'bg-stars').setOrigin(0).setScrollFactor(0).setDepth(-99);
  const planet = opts.planet === false ? null : scene.add.image(W * 0.72, 130, 'bg-planet').setScrollFactor(0).setDepth(-98);
  const far = scene.add.tileSprite(0, H - 300, W, 300, 'bg-far').setOrigin(0).setScrollFactor(0).setDepth(-97);
  const near = scene.add.tileSprite(0, H - 240, W, 240, 'bg-near').setOrigin(0).setScrollFactor(0).setDepth(-96);
  return (scrollX: number, t: number) => {
    stars.tilePositionX = scrollX * 0.04 + t * 0.002;
    if (planet) {
      planet.x = W * 0.72 - scrollX * 0.02;
      planet.y = 130 + Math.sin(t * 0.0004) * 4;
    }
    far.tilePositionX = scrollX * 0.2;
    near.tilePositionX = scrollX * 0.45;
  };
}
