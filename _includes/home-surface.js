const illustration = document.querySelector(".home-illustration");
const button = illustration.querySelector(".surface-toggle");
const hint = button.querySelector(".surface-hint");
const canvas = illustration.querySelector(".ink-model");
const painting = illustration.querySelector("img");
let draw, loading, dragging, frame;
let active = false;
let suppressClick = false;
let yaw = 0.18;
let pitch = -0.04;

function render() {
  frame = 0;
  if (active && draw) draw(yaw, pitch);
}

function rotate(azimuth, elevation) {
  yaw = azimuth;
  pitch = Math.max(-1.45, Math.min(1.45, elevation));
  if (!frame) frame = requestAnimationFrame(render);
}

function setActive(show) {
  active = show;
  illustration.classList.toggle("show-model", show);
  painting.setAttribute("aria-hidden", String(show));
  button.setAttribute("aria-pressed", String(show));
  const activate = window.matchMedia("(pointer: fine)").matches ? "Click" : "Tap";
  hint.textContent = show ? `Drag to rotate · ${activate} to exit` : "View in 3D";
}

button.addEventListener("click", async (event) => {
  if (event.detail && suppressClick) return;
  if (loading) return;
  if (active) {
    setActive(false);
    return;
  }
  if (!draw) {
    loading = true;
    button.setAttribute("aria-busy", "true");
    hint.textContent = "Loading 3D…";
    try {
      const { loadRock } = await import("{{ '/assets/ink-rock-viewer.js' | relative_url }}");
      draw = await loadRock(canvas, "{{ '/images/ink-rock.glb' | relative_url }}");
    } catch {
      hint.textContent = "Retry 3D";
      return;
    } finally {
      loading = false;
      button.removeAttribute("aria-busy");
    }
  }
  draw(yaw, pitch);
  setActive(true);
});

new ResizeObserver(() => {
  if (active && !frame) frame = requestAnimationFrame(render);
}).observe(illustration);

button.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  if (!active) return;
  dragging = { id: event.pointerId, x: event.clientX, y: event.clientY, yaw, pitch };
  button.setPointerCapture(event.pointerId);
});

button.addEventListener("pointermove", (event) => {
  if (dragging?.id !== event.pointerId) return;
  const dx = event.clientX - dragging.x;
  const dy = event.clientY - dragging.y;
  if (!suppressClick && Math.hypot(dx, dy) < 5) return;
  suppressClick = true;
  const scale = Math.PI / button.clientWidth;
  rotate(dragging.yaw + dx * scale, dragging.pitch + dy * scale);
});

button.addEventListener("lostpointercapture", (event) => {
  if (dragging?.id === event.pointerId) dragging = null;
});
button.addEventListener("keydown", (event) => {
  if (!active) return;
  switch (event.key) {
    case "ArrowLeft": rotate(yaw - 0.15, pitch); break;
    case "ArrowRight": rotate(yaw + 0.15, pitch); break;
    case "ArrowUp": rotate(yaw, pitch - 0.15); break;
    case "ArrowDown": rotate(yaw, pitch + 0.15); break;
    case "Escape": setActive(false); break;
    default: return;
  }
  event.preventDefault();
});

button.hidden = false;
