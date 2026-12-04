// Input: keyboard flight and rover driving, mouse course plotting, and
// the on-screen action buttons. Keys are tracked as a held set; one-shot
// actions (scan, pause, help, mute) fire through callbacks.

export function createInput(canvas, handlers) {
  const keys = new Set();
  let mouseDown = false;

  window.addEventListener("keydown", (event) => {
    const key = event.key.toLowerCase();
    if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
    if (!event.repeat) {
      if (key === "e" || key === "enter") handlers.onAction();
      if (key === "p" || key === "escape") handlers.onPause();
      if (key === "h" || key === "?") handlers.onHelp();
      if (key === "m") handlers.onMute();
    }
    keys.add(key);
  });
  window.addEventListener("keyup", (event) => keys.delete(event.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());

  canvas.addEventListener("pointerdown", (event) => {
    mouseDown = true;
    handlers.onCanvasClick(event.offsetX, event.offsetY);
  });
  window.addEventListener("pointerup", () => {
    mouseDown = false;
  });

  return {
    keys,
    get mouseDown() {
      return mouseDown;
    },
    thrustVector() {
      let x = 0;
      let y = 0;
      if (keys.has("a") || keys.has("arrowleft")) x -= 1;
      if (keys.has("d") || keys.has("arrowright")) x += 1;
      if (keys.has("w") || keys.has("arrowup")) y -= 1;
      if (keys.has("s") || keys.has("arrowdown")) y += 1;
      return { x, y, active: x !== 0 || y !== 0 };
    },
    boosting() {
      return keys.has("shift");
    },
  };
}
