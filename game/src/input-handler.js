// Keyboard and pointer input, translated into the canvas logical
// coordinate space (1280x720) no matter how the page is scaled.
export function createInputHandler(canvas, logicalWidth, logicalHeight) {
  const heldKeys = new Set();
  const pressedQueue = new Set();
  const mouse = { x: 0, y: 0, down: false, click: null };

  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * logicalWidth,
      y: ((event.clientY - rect.top) / rect.height) * logicalHeight,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (
      event.code === 'ArrowUp' ||
      event.code === 'ArrowDown' ||
      event.code === 'ArrowLeft' ||
      event.code === 'ArrowRight' ||
      event.code === 'Space'
    ) {
      event.preventDefault();
    }
    if (!event.repeat) {
      pressedQueue.add(event.code);
    }
    heldKeys.add(event.code);
  });

  window.addEventListener('keyup', (event) => {
    heldKeys.delete(event.code);
  });

  window.addEventListener('blur', () => {
    heldKeys.clear();
    mouse.down = false;
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = toLogical(event);
    mouse.x = point.x;
    mouse.y = point.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const point = toLogical(event);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = true;
    mouse.click = { x: point.x, y: point.y };
  });

  window.addEventListener('mouseup', () => {
    mouse.down = false;
  });

  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    const point = toLogical(event.touches[0]);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.down = true;
    mouse.click = { x: point.x, y: point.y };
  }, { passive: false });

  canvas.addEventListener('touchmove', (event) => {
    event.preventDefault();
    const point = toLogical(event.touches[0]);
    mouse.x = point.x;
    mouse.y = point.y;
  }, { passive: false });

  canvas.addEventListener('touchend', (event) => {
    event.preventDefault();
    mouse.down = false;
  }, { passive: false });

  function isDown() {
    for (let i = 0; i < arguments.length; i++) {
      if (heldKeys.has(arguments[i])) return true;
    }
    return false;
  }

  function consumePressed(code) {
    if (!pressedQueue.has(code)) return false;
    pressedQueue.delete(code);
    return true;
  }

  function takeClick() {
    const click = mouse.click;
    mouse.click = null;
    return click;
  }

  return { mouse, isDown, consumePressed, takeClick };
}
