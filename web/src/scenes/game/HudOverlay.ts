// HUD de un nivel (extraído de GameScene): mundo, vidas, astrocitos, puntos, power-up, fragmentos,
// medidor de impulso y tiempo.
// Los valores discretos se redibujan solo cuando cambian: GameScene emite un evento (HUD_EV) en el
// momento en que modifica la partida. El tiempo y el medidor de impulso varían en cada frame; esos se
// comparan con el último valor dibujado y solo se redibujan al cambiar de segundo o de segmento.
import Phaser from 'phaser';
import { VIEW_W } from '../../config';
import { txt, panel } from '../../ui/ui';
import type { GameScene } from '../GameScene';

/** Eventos de la escena que piden refrescar una parte del HUD. */
export const HUD_EV = {
  score: 'hud:score',
  coins: 'hud:coins',
  lives: 'hud:lives',
  power: 'hud:power',
  frags: 'hud:frags',
} as const;

const D = 100;

export class HudOverlay {
  private readonly score: Phaser.GameObjects.Text;
  private readonly coins: Phaser.GameObjects.Text;
  private readonly lives: Phaser.GameObjects.Text;
  private readonly time: Phaser.GameObjects.Text;
  private readonly frags: Phaser.GameObjects.Image[];
  private readonly pm: Phaser.GameObjects.Graphics;
  private readonly pBadge: Phaser.GameObjects.Text;
  private readonly pwIcon: Phaser.GameObjects.Image;
  private readonly pwX2: Phaser.GameObjects.Text;
  /** Último valor dibujado de lo que se sondea por frame, y del power-up (para animar al mejorar). */
  private shownTime = -1;
  private shownPm = -1;
  private shownPw = -1;

  constructor(private readonly scene: GameScene, levelId: string) {
    const s = scene;
    panel(s, 12, 10, VIEW_W - 24, 50, 0.6).setScrollFactor(0).setDepth(D);
    const w = (x: number, str: string, size = 20, col = '#ffffff') => txt(s, x, 22, str, size, col).setScrollFactor(0).setDepth(D + 1);
    w(28, `MUNDO ${levelId}`, 18, '#7ff6ff');
    s.add.image(176, 35, 'nova-s-idle').setScrollFactor(0).setDepth(D + 1).setScale(0.8);
    this.lives = w(192, '');
    s.add.image(268, 35, 'coin').setScrollFactor(0).setDepth(D + 1).setScale(0.8);
    this.coins = w(282, '');
    this.score = w(360, '');
    // Power-up activo (backlog P3-18): Traje de combate, ECO o ECO ×2
    const pwBox = s.add.graphics().setScrollFactor(0).setDepth(D + 1);
    pwBox.fillStyle(0x07061a, 0.7); pwBox.fillRoundedRect(470, 17, 36, 36, 8);
    pwBox.lineStyle(1.5, 0x7ff6ff, 0.45); pwBox.strokeRoundedRect(470, 17, 36, 36, 8);
    this.pwIcon = s.add.image(488, 50, 'pu-crystal-0').setOrigin(0.5, 1).setScrollFactor(0).setDepth(D + 2).setVisible(false);
    this.pwX2 = txt(s, 505, 46, '×2', 12, '#ffe08a').setOrigin(1, 0.5).setScrollFactor(0).setDepth(D + 3).setVisible(false);
    this.frags = [0, 1, 2].map(i => s.add.image(530 + i * 30, 35, 'fragment-empty').setScrollFactor(0).setDepth(D + 1).setScale(0.7));
    this.pm = s.add.graphics().setScrollFactor(0).setDepth(D + 1);
    this.pBadge = txt(s, 784, 22, 'P', 18, '#5a5480').setScrollFactor(0).setDepth(D + 1);
    w(818, '⏱', 18);
    this.time = w(846, '');

    const on: [string, () => void][] = [
      [HUD_EV.score, () => this.drawScore()],
      [HUD_EV.coins, () => this.drawCoins()],
      [HUD_EV.lives, () => this.drawLives()],
      [HUD_EV.power, () => this.drawPower()],
      [HUD_EV.frags, () => this.drawFrags()],
    ];
    for (const [ev, f] of on) s.events.on(ev, f);
    s.events.once(Phaser.Scenes.Events.SHUTDOWN, () => { for (const [ev, f] of on) s.events.off(ev, f); });

    this.drawScore(); this.drawCoins(); this.drawLives(); this.drawFrags();
    // el power-up inicial se pinta sin animación (Nova empieza ya con él)
    this.shownPw = this.powerKey();
    this.drawPower();
  }

  private drawScore() { this.score.setText(String(this.scene.run.score).padStart(7, '0')); }
  private drawCoins() { this.coins.setText(`×${String(this.scene.run.coins).padStart(2, '0')}`); }
  private drawLives() { this.lives.setText(`×${this.scene.run.lives}`); }
  private drawFrags() {
    const got = this.scene.attempt.fragments;
    this.frags.forEach((img, i) => img.setTexture(got[i] ? 'fragment' : 'fragment-empty'));
  }

  /** 0 nada · 1 Traje · 2 ECO · 3 ECO ×2 · 4 ECO ×3 */
  private powerKey() {
    const s = this.scene, pw = s.player.power;
    return pw === 2 ? s.ecoLevel + 1 : pw;
  }

  private drawPower() {
    const pw = this.powerKey();
    const grow = pw > this.shownPw && this.shownPw >= 0;
    this.shownPw = pw;
    const ic = this.pwIcon;
    ic.setVisible(pw > 0);
    if (pw > 0) {
      ic.setTexture(pw === 1 ? 'pu-crystal-0' : pw === 2 ? 'eco-0' : pw === 3 ? 'eco2-0' : 'eco3-0');
      this.pwX2.setText(pw === 4 ? '×3' : '×2');
      const sc = 28 / Math.max(ic.frame.realWidth, ic.frame.realHeight);
      this.scene.tweens.killTweensOf(ic);
      ic.setScale(sc);
      if (grow) this.scene.tweens.add({ targets: ic, scale: { from: sc * 1.6, to: sc }, duration: 380, ease: 'Back.out' });
    }
    this.pwX2.setVisible(pw >= 3);
  }

  /** Lo que cambia de forma continua: tiempo restante (por segundos) y medidor de impulso (por segmentos). */
  update(timeLeft: number, pMeter: number, now: number) {
    const t = Math.max(0, Math.ceil(timeLeft));
    if (t !== this.shownTime) {
      this.shownTime = t;
      this.time.setText(String(t)).setColor(t <= 60 ? '#ff6a8a' : '#ffffff');
    }
    const segs = Math.floor(pMeter * 6 + 0.001);
    const full = pMeter >= 1;
    const key = full ? 10 + (Math.floor(now / 120) % 2) : segs;
    if (key === this.shownPm) return;
    this.shownPm = key;
    const g = this.pm; g.clear();
    for (let i = 0; i < 6; i++) {
      g.fillStyle(i < segs ? 0xffc21f : 0x3a3470, 1);
      const x = 640 + i * 22;
      g.fillTriangle(x, 26, x + 14, 35, x, 44);
    }
    this.pBadge.setColor(full ? (key === 10 ? '#ffffff' : '#ff8a3d') : '#5a5480');
  }
}
