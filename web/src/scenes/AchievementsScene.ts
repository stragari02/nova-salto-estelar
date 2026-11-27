import Phaser from 'phaser';
import { VIEW_W, VIEW_H } from '../config';
import { Controls } from '../input/Controls';
import { Sfx } from '../audio/Sfx';
import { load } from '../data/save';
import { ACHIEVEMENTS } from '../data/achievements';
import { txt, panel } from '../ui/ui';

/**
 * Lista de logros globales (backlog P3-21). Se abre encima del menú de Opciones:
 *   this.scene.launch('Achievements', { from: this.scene.key }); this.scene.pause();
 */
export class AchievementsScene extends Phaser.Scene {
  private controls!: Controls;
  private from = '';

  constructor() { super('Achievements'); }

  init(data: { from: string }) { this.from = data.from; }

  create() {
    this.controls = new Controls(this);
    const s = load();
    const have = new Set(s.achievements ?? []);
    const W = 880, H = 500, x0 = VIEW_W / 2 - W / 2, y0 = VIEW_H / 2 - H / 2;
    this.add.rectangle(0, 0, VIEW_W, VIEW_H, 0x07061a, 0.75).setOrigin(0).setInteractive().on('pointerdown', () => this.close());
    panel(this, x0, y0, W, H, 0.96, 0xffc21f);
    txt(this, VIEW_W / 2, y0 + 30, `LOGROS  ${have.size} / ${ACHIEVEMENTS.length}`, 26, '#ffc21f').setOrigin(0.5);
    const colW = (W - 60) / 2, rowH = 49;
    ACHIEVEMENTS.forEach((a, i) => {
      const col = i % 2, row = Math.floor(i / 2);
      const x = x0 + 20 + col * (colW + 20), y = y0 + 62 + row * rowH;
      const got = have.has(a.id);
      const g = this.add.graphics();
      g.fillStyle(got ? 0x2a2050 : 0x15112e, 0.95); g.fillRoundedRect(x, y, colW, rowH - 6, 10);
      g.lineStyle(1.5, got ? 0xffc21f : 0x4a4470, got ? 0.8 : 0.5); g.strokeRoundedRect(x, y, colW, rowH - 6, 10);
      txt(this, x + 24, y + (rowH - 6) / 2, got ? a.icon : '🔒', 20).setOrigin(0.5).setAlpha(got ? 1 : 0.6);
      txt(this, x + 46, y + 5, a.name, 15, got ? '#ffffff' : '#a8a0c8');
      txt(this, x + 46, y + 24, a.desc, 11.5, got ? '#d8d0ff' : '#8a84aa', { strokeThickness: 0 });
      const goal = a.goal ?? 1;
      const v = Math.min(goal, a.value(s));
      const right = got ? '✔' : goal > 1 ? `${v} / ${goal}` : '';
      txt(this, x + colW - 12, y + (rowH - 6) / 2, right, got ? 18 : 12.5, got ? '#4cff7a' : '#b8b0e0').setOrigin(1, 0.5);
    });
    txt(this, VIEW_W / 2, y0 + H - 18, 'Esc / Enter volver', 13, '#b8b0e0', { strokeThickness: 0 }).setOrigin(0.5);
  }

  private close() {
    Sfx.select();
    this.scene.resume(this.from);
    this.scene.stop();
  }

  update() {
    const c = this.controls;
    c.update();
    if (c.backPressed || c.confirmPressed || c.pausePressed) this.close();
  }
}
