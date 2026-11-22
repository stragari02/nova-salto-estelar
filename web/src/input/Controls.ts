import Phaser from 'phaser';

// ------------------------------------------------------------------ estado global del teclado
// Se lleva FUERA de las escenas, con eventos del navegador, por dos motivos:
//  1. Al reiniciar el nivel (morir) Phaser crea teclas nuevas y una tecla que ya estaba
//     mantenida no se registraba hasta soltarla y volver a pulsarla ("los controles no responden").
//  2. Una pulsación muy corta (pulsar y soltar dentro del mismo frame) no debe perderse.
const held = new Set<string>();        // teclas mantenidas ahora mismo (KeyboardEvent.code)
const pressed = new Set<string>();     // teclas pulsadas desde la última lectura
const GAME_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space']);
let installed = false;

function installKeyboard() {
  if (installed) return;
  installed = true;
  window.addEventListener('keydown', e => {
    if (!e.repeat) pressed.add(e.code);
    held.add(e.code);
    if (GAME_KEYS.has(e.code)) e.preventDefault(); // que flechas/espacio no desplacen la página
  });
  window.addEventListener('keyup', e => { held.delete(e.code); });
  // si la ventana pierde el foco no recibimos los keyup: soltamos todo
  window.addEventListener('blur', () => { held.clear(); pressed.clear(); });
}

const KEYS = {
  left: ['ArrowLeft', 'KeyA'], 
  right: ['ArrowRight', 'KeyD'], 
  up: ['ArrowUp', 'KeyW'], 
  down: ['ArrowDown', 'KeyS'],
  jump: ['KeyZ', 'Space', 'ArrowUp', 'KeyW'], 
  run: ['KeyX', 'ShiftLeft', 'ShiftRight'],
  pause: ['Escape', 'KeyP'], 
  confirm: ['Enter', 'NumpadEnter', 'KeyZ', 'Space'], 
  back: ['Escape', 'Backspace'],
};
type Action = keyof typeof KEYS;
const isHeld = (a: Action) => KEYS[a].some(c => held.has(c));
const wasPressed = (a: Action) => KEYS[a].some(c => pressed.has(c));

/** Abstracción de entrada: teclado + mando. Las escenas solo leen estos booleanos. */
export class Controls {
  left = false; right = false; up = false; down = false;
  jump = false; run = false;
  jumpPressed = false; runPressed = false; pausePressed = false; confirmPressed = false; backPressed = false;
  leftPressed = false; rightPressed = false; upPressed = false; downPressed = false;

  private prev = { padA: false, padRun: false, padPause: false, left: false, right: false, up: false, down: false };

  constructor(private scene: Phaser.Scene) {
    installKeyboard();
    pressed.clear(); // una pulsación de la escena anterior no cuenta en la nueva
  }

  update() {
    const pad = this.scene.input.gamepad?.total ? this.scene.input.gamepad.getPad(0) : null;
    const ax = pad ? pad.axes[0]?.getValue() ?? 0 : 0;
    const ay = pad ? pad.axes[1]?.getValue() ?? 0 : 0;
    const padA = pad?.A ?? false;
    const padRun = (pad?.X ?? false) || (pad?.B ?? false);
    const padPause = pad ? pad.buttons[9]?.pressed ?? false : false;

    const padLeft = (pad?.left ?? false) || ax < -0.4, padRight = (pad?.right ?? false) || ax > 0.4;
    const padUp = (pad?.up ?? false) || ay < -0.5, padDown = (pad?.down ?? false) || ay > 0.5;

    this.left = isHeld('left') || padLeft;
    this.right = isHeld('right') || padRight;
    this.up = isHeld('up') || padUp;
    this.down = isHeld('down') || padDown;
    this.jump = isHeld('jump') || padA;
    this.run = isHeld('run') || padRun;

    const edge = (now: boolean, before: boolean) => now && !before;
    this.jumpPressed = wasPressed('jump') || edge(padA, this.prev.padA);
    this.runPressed = wasPressed('run') || edge(padRun, this.prev.padRun);
    this.pausePressed = wasPressed('pause') || edge(padPause, this.prev.padPause);
    this.confirmPressed = wasPressed('confirm') || edge(padA, this.prev.padA);
    this.backPressed = wasPressed('back');
    this.leftPressed = wasPressed('left') || edge(padLeft, this.prev.left);
    this.rightPressed = wasPressed('right') || edge(padRight, this.prev.right);
    this.upPressed = wasPressed('up') || edge(padUp, this.prev.up);
    this.downPressed = wasPressed('down') || edge(padDown, this.prev.down);
    pressed.clear();

    // Si la tecla se soltó dentro del mismo frame, cuenta como mantenida este frame.
    if (this.jumpPressed) this.jump = true;
    if (this.runPressed) this.run = true;

    this.prev = { padA, padRun, padPause, left: padLeft, right: padRight, up: padUp, down: padDown };
  }
}
