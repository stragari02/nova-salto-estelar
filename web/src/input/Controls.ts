import Phaser from 'phaser';

// ------------------------------------------------------------------ estado global de la entrada
// Se lleva FUERA de las escenas, con eventos del navegador, por dos motivos:
//  1. Al reiniciar el nivel (morir) Phaser crea teclas nuevas y una tecla que ya estaba
//     mantenida no se registraba hasta soltarla y volver a pulsarla ("los controles no responden").
//  2. Una pulsación muy corta (pulsar y soltar dentro del mismo frame) no debe perderse.
// Los botones táctiles (input/Touch.ts) usan los mismos conjuntos con códigos virtuales ("Touch…").
const held = new Set<string>();        // teclas mantenidas ahora mismo (KeyboardEvent.code)
const pressed = new Set<string>();     // teclas pulsadas desde la última lectura
const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
let installed = false;
/** Se avisa cuando se usa el teclado (los controles táctiles se ocultan). */
let onKeyboard: (() => void) | null = null;
export function onKeyboardUsed(f: () => void) { onKeyboard = f; }

function installKeyboard() {
  if (installed) return;
  installed = true;
  window.addEventListener('keydown', e => {
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
    if (GAME_KEYS.has(e.code)) e.preventDefault(); // que flechas/espacio no desplacen la página
    onKeyboard?.();
  });
  window.addEventListener('keyup', e => { held.delete(e.code); });
  // si la ventana pierde el foco no recibimos los keyup: soltamos todo
  window.addEventListener('blur', () => { held.clear(); pressed.clear(); });
}

/** Botón virtual pulsado / soltado (controles táctiles). */
export function virtualDown(code: string) { if (!held.has(code)) pressed.add(code); held.add(code); }
export function virtualUp(code: string) { held.delete(code); }

// Teclado: A / ← izquierda · D / → derecha · W / ↑ / Espacio saltar · S / ↓ agacharse · C correr · X disparar.
// (↑ / W son también «arriba» en los menús y el mapa.) Táctil: A salta, B corre y dispara.
const KEYS = {
  left: ['ArrowLeft', 'KeyA', 'TouchLeft'],
  right: ['ArrowRight', 'KeyD', 'TouchRight'],
  up: ['ArrowUp', 'KeyW', 'TouchUp'],
  down: ['ArrowDown', 'KeyS', 'TouchDown'],
  jump: ['KeyW', 'ArrowUp', 'Space', 'TouchA'],
  run: ['KeyC', 'TouchB'],
  shoot: ['KeyX', 'TouchB'],
  pause: ['Escape', 'KeyP', 'TouchPause'],
  confirm: ['Enter', 'NumpadEnter', 'KeyZ', 'Space', 'TouchA'],
  back: ['Escape', 'Backspace', 'TouchPause'],
  options: ['KeyO', 'TouchOptions'],
  shop: ['KeyT', 'TouchShop'],
  prevWorld: ['KeyQ', 'PageUp'],
  nextWorld: ['KeyE', 'PageDown'],
};
type Action = keyof typeof KEYS;
const isHeld = (a: Action) => KEYS[a].some(c => held.has(c));
const wasPressed = (a: Action) => KEYS[a].some(c => pressed.has(c));

// Mando estándar (W3C "standard mapping"): 0 A · 1 B · 2 X · 3 Y · 4 LB · 5 RB · 8 Select/Back · 9 Start
const PAD = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, SELECT: 8, START: 9 };
const STICK_DEAD_X = 0.2, STICK_DEAD_Y = 0.3;
/** |y| > |x| × esto para que el stick cuente como arriba/abajo (≈ 37° desde la horizontal). */
const STICK_VERT_RATIO = 0.75;

/**
 * Abstracción de entrada: teclado + mando + táctil. Las escenas solo leen estos booleanos.
 * Mando: A saltar/aceptar · X o B correr (mantener) y disparar (pulsar) · B volver (menús) · Start pausa · Select opciones ·
 *        Y tienda (mapa) · LB/RB cambiar de mundo (mapa) · cruceta o stick para moverse.
 *
 * Acciones de juego (jump, run…) y de menú (confirm, back…) comparten botones (A, B). Para que el botón
 * que cierra un menú no actúe también en el juego, al volver a una escena (resume) o al cerrar un menú
 * dentro de ella se llama a resync(): lo que ya está pulsado deja de contar como pulsación nueva, y
 * saltar/correr quedan bloqueados hasta que se suelten esos botones.
 */
export class Controls {
  left = false; right = false; up = false; down = false;
  jump = false; run = false;
  /** Disparar plasma (con ECO): una pulsación = un disparo. */
  shootPressed = false;
  /**
   * Tecla de disparo mantenida (ráfaga de ECO ×3). Solo la tecla X: en mando y táctil el mismo botón
   * sirve para correr, y mantenerlo para correr no debe disparar sin parar.
   */
  shootHeld = false;
  jumpPressed = false; runPressed = false; pausePressed = false; confirmPressed = false; backPressed = false;
  leftPressed = false; rightPressed = false; upPressed = false; downPressed = false;
  optionsPressed = false; shopPressed = false; prevWorldPressed = false; nextWorldPressed = false;

  private prevPad: boolean[] = [];
  private prevDir = { left: false, right: false, up: false, down: false };
  /** Tras cerrar un menú: saltar y correr no cuentan hasta soltar los botones que estaban pulsados. */
  private gameLock = false;

  constructor(private scene: Phaser.Scene) {
    installKeyboard();
    pressed.clear(); // una pulsación de la escena anterior no cuenta en la nueva
    // el mando también: lo que ya estaba pulsado al entrar no cuenta como pulsación nueva
    const pad = this.pad();
    if (pad) this.prevPad = pad.buttons.map(b => b.pressed);
    // al volver de una escena superpuesta (Opciones, Logros…) que se cerró con B / Esc
    const onResume = () => this.resync();
    scene.events.on(Phaser.Scenes.Events.RESUME, onResume);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => scene.events.off(Phaser.Scenes.Events.RESUME, onResume));
  }

  /** Olvida las pulsaciones pendientes y bloquea saltar/correr hasta soltar lo que esté pulsado. */
  resync() {
    pressed.clear();
    const pad = this.pad();
    this.prevPad = pad ? pad.buttons.map(b => b.pressed) : [];
    this.jumpPressed = this.runPressed = this.shootPressed = this.confirmPressed = this.backPressed = this.pausePressed = false;
    this.gameLock = true;
  }

  private pad(): Phaser.Input.Gamepad.Gamepad | null {
    const gp = this.scene.input.gamepad;
    if (!gp || !gp.total) return null;
    return gp.getAll()[0] ?? null;
  }

  update() {
    const pad = this.pad();
    const btn = (i: number) => !!pad?.buttons[i]?.pressed;
    const now = pad ? pad.buttons.map(b => b.pressed) : [];
    const edge = (i: number) => btn(i) && !this.prevPad[i];
    const ax = pad ? pad.axes[0]?.getValue() ?? 0 : 0;
    const ay = pad ? pad.axes[1]?.getValue() ?? 0 : 0;
    const padA = btn(PAD.A);
    const padRun = btn(PAD.X) || btn(PAD.B);

    // Zonas muertas del stick: 20 % en horizontal y 30 % en vertical (responde con solo rozarlo).
    // Arriba/abajo solo cuentan si el stick apunta sobre todo en vertical: correr en diagonal no agacha a Nova.
    const vertical = Math.abs(ay) > Math.abs(ax) * STICK_VERT_RATIO;
    const padLeft = (pad?.left ?? false) || ax < -STICK_DEAD_X, padRight = (pad?.right ?? false) || ax > STICK_DEAD_X;
    const padUp = (pad?.up ?? false) || (ay < -STICK_DEAD_Y && vertical), padDown = (pad?.down ?? false) || (ay > STICK_DEAD_Y && vertical);

    this.left = isHeld('left') || padLeft;
    this.right = isHeld('right') || padRight;
    this.up = isHeld('up') || padUp;
    this.down = isHeld('down') || padDown;
    this.jump = isHeld('jump') || padA;
    this.run = isHeld('run') || padRun;

    const dirEdge = (now: boolean, before: boolean) => now && !before;
    this.jumpPressed = wasPressed('jump') || edge(PAD.A);
    this.runPressed = wasPressed('run') || edge(PAD.X) || edge(PAD.B);
    this.shootPressed = wasPressed('shoot') || edge(PAD.X) || edge(PAD.B);
    this.shootHeld = held.has('KeyX');
    this.pausePressed = wasPressed('pause') || edge(PAD.START);
    this.confirmPressed = wasPressed('confirm') || edge(PAD.A);
    this.backPressed = wasPressed('back') || edge(PAD.B);
    this.optionsPressed = wasPressed('options') || edge(PAD.SELECT);
    this.shopPressed = wasPressed('shop') || edge(PAD.Y);
    this.prevWorldPressed = wasPressed('prevWorld') || edge(PAD.LB);
    this.nextWorldPressed = wasPressed('nextWorld') || edge(PAD.RB);
    this.leftPressed = wasPressed('left') || dirEdge(padLeft, this.prevDir.left);
    this.rightPressed = wasPressed('right') || dirEdge(padRight, this.prevDir.right);
    this.upPressed = wasPressed('up') || dirEdge(padUp, this.prevDir.up);
    this.downPressed = wasPressed('down') || dirEdge(padDown, this.prevDir.down);
    pressed.clear();

    // Si la tecla se soltó dentro del mismo frame, cuenta como mantenida este frame.
    if (this.jumpPressed) this.jump = true;
    if (this.runPressed) this.run = true;

    // Recién cerrado un menú: hasta soltar saltar/correr, no actúan en el juego (B no dispara, A no salta)
    if (this.gameLock) {
      if (!this.jump && !this.run && !isHeld('shoot')) this.gameLock = false;
      else { this.jump = this.run = this.jumpPressed = this.runPressed = this.shootPressed = this.shootHeld = false; }
    }

    this.prevPad = now;
    this.prevDir = { left: padLeft, right: padRight, up: padUp, down: padDown };
  }
}
