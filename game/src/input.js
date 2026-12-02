// Keyboard and pointer input: arrows/WASD to drive, Space to drift, P or Escape to pause.
// Pointer drag steers too, so the game plays with a mouse: drag left or right of centre.
// The input object is plain state the loop reads every frame; nothing here touches the world.
export function createInput(canvas) {
  const keys = new Set();
  const input = {
    steer: 0,
    throttle: 0,
    brake: 0,
    drift: false,
    paused: false,
    confirm: false,
    pointerSteer: 0,
    pointerDown: false,
  };

  function onKeyDown(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') input.paused = !input.paused;
    if (event.key === 'Enter' || event.key === ' ') input.confirm = true;
  }
  function onKeyUp(event) {
    keys.delete(event.key.toLowerCase());
  }
  function pointer(event) {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width;
    input.pointerSteer = Math.max(-1, Math.min(1, (x - 0.5) * 2.4));
  }
  function onPointerDown(event) {
    input.pointerDown = true;
    pointer(event);
  }
  function onPointerMove(event) {
    if (input.pointerDown) pointer(event);
  }
  function onPointerUp() {
    input.pointerDown = false;
    input.pointerSteer = 0;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);

  /** Read the current drive state: keyboard wins, pointer drag steers when it is held. */
  input.read = function read() {
    const left = keys.has('arrowleft') || keys.has('a');
    const right = keys.has('arrowright') || keys.has('d');
    const up = keys.has('arrowup') || keys.has('w');
    const down = keys.has('arrowdown') || keys.has('s');
    const keyboardSteer = (right ? 1 : 0) - (left ? 1 : 0);
    input.steer = input.pointerDown ? input.pointerSteer : keyboardSteer;
    input.throttle = up ? 1 : 0;
    input.brake = down ? 1 : 0;
    input.drift = keys.has(' ');
    return input;
  };

  /** The loop consumes a confirm press once (start, restart); holding Enter does not re-fire. */
  input.takeConfirm = function takeConfirm() {
    const was = input.confirm;
    input.confirm = false;
    return was;
  };

  return input;
}

export const ACTION_CONFIRM = 'confirm';
export const ACTION_PAUSE = 'pause';
