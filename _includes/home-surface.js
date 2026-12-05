const illustration = document.querySelector(".home-illustration");
const button = illustration.querySelector(".surface-toggle");
const hint = button.querySelector(".surface-hint");
const mesh = illustration.querySelector(".saddle-wireframe");
const curves = [];
let yaw = -0.55;
let pitch = 0.48;
let dragging = null;
let suppressClick = false;
let frame = 0;

// Each grid line on z = 0.8(x² − y²) projects to an exact quadratic Bézier.
function addCurve(fixed, variesAlongX) {
  const point = (t) => {
    const x = variesAlongX ? t : fixed;
    const y = variesAlongX ? fixed : t;
    return [x, y, 0.8 * (x * x - y * y)];
  };
  const start = point(-1), middle = point(0), end = point(1);
  const control = middle.map((value, i) => 2 * value - (start[i] + end[i]) / 2);
  const path = document.createElementNS(mesh.namespaceURI, "path");
  if (Math.abs(fixed) === 1) path.classList.add("mesh-edge");
  if (fixed === 0 && variesAlongX) path.classList.add("mesh-section");
  mesh.append(path);
  curves.push({ path, start, control, end });
}

function draw() {
  frame = 0;
  const cy = Math.cos(yaw), sy = Math.sin(yaw);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  function project([x, y, z]) {
    const u = 120 + 76 * (x * cy - y * sy);
    const v = 145 + 76 * ((x * sy + y * cy) * sp - z * cp);
    return u.toFixed(2) + " " + v.toFixed(2);
  }
  for (const { path, start, control, end } of curves) {
    path.setAttribute("d", "M" + project(start) + " Q" + project(control) + " " + project(end));
  }
}

function rotate(azimuth, elevation) {
  yaw = azimuth;
  pitch = Math.max(-1.35, Math.min(1.35, elevation));
  if (!frame) frame = requestAnimationFrame(draw);
}

function showWireframe(show) {
  if (show && !curves.length) {
    for (let i = -6; i <= 6; i++) {
      addCurve(i / 6, true);
      addCurve(i / 6, false);
    }
    draw();
  }
  illustration.classList.toggle("show-wireframe", show);
  illustration.querySelector("img").setAttribute("aria-hidden", String(show));
  button.setAttribute("aria-pressed", String(show));
  hint.textContent = show ? "Drag to rotate · Tap for ink" : "View in 3D";
}

button.addEventListener("click", (event) => {
  if (event.detail && suppressClick) return;
  showWireframe(!illustration.classList.contains("show-wireframe"));
});

button.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  suppressClick = false;
  if (!illustration.classList.contains("show-wireframe")) return;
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
  if (!illustration.classList.contains("show-wireframe")) return;
  switch (event.key) {
    case "ArrowLeft": rotate(yaw - 0.15, pitch); break;
    case "ArrowRight": rotate(yaw + 0.15, pitch); break;
    case "ArrowUp": rotate(yaw, pitch - 0.15); break;
    case "ArrowDown": rotate(yaw, pitch + 0.15); break;
    case "Escape": showWireframe(false); break;
    default: return;
  }
  event.preventDefault();
});

button.hidden = false;
