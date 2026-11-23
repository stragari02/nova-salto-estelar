import Phaser from 'phaser';
import { TILE } from '../config';
import { generateAllTextures, TILESET_COUNT, TILE_THEMES } from '../art/TextureFactory';
import { rasterizeNova } from '../art/NovaSprites';
import { rasterizeEnemies } from '../art/EnemySprites';
import { rasterizePortal } from '../art/PortalSprites';
import { rasterizePowerups } from '../art/PowerupSprites';
import { rasterizeTraps } from '../art/TrapSprites';
import { generateMapArt } from '../art/MapArt';
import { generateBossArt } from '../art/BossArt';
import { WORLDS } from '../data/levels';

/** Carga los PNG de reemplazo (si hay) y genera el resto del arte por código. */
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    this.load.json('overrides', 'assets/overrides.json');
  }

  create() {
    const o = this.cache.json.get('overrides') as { images?: { key: string; file: string }[] } | undefined;
    const imgs = o?.images ?? [];
    if (imgs.length) {
      for (const i of imgs) this.load.image(i.key, `assets/${i.file}`);
      this.load.once('complete', () => this.finish());
      this.load.start();
    } else {
      this.finish();
    }
  }

  private async finish() {
    await Promise.all([rasterizeNova(this), rasterizeEnemies(this), rasterizePortal(this), rasterizePowerups(this), rasterizeTraps(this)]);   // diseños aprobados
    generateAllTextures(this);   // el resto del arte (y respaldo de Nova si algo falló)
    generateMapArt(this, WORLDS.map(w => w.theme));   // fondos y retos del Mapa Estelar
    generateBossArt(this);                             // jefes del Imperio Gremlin
    // Frames numerados del tileset (para dibujar un tile suelto, p.ej. al golpear un bloque)
    for (const key of ['tiles', ...TILE_THEMES.map(th => `tiles-${th}`)]) {
      if (!this.textures.exists(key)) continue;
      const t = this.textures.get(key);
      for (let i = 0; i < TILESET_COUNT; i++) if (!t.has(String(i))) t.add(i, 0, i * TILE, 0, TILE, TILE);
    }
    this.scene.start('Title');
  }
}
