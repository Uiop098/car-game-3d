const speedEl = document.getElementById("hud-speed");
const gearEl = document.getElementById("hud-gear");
const rpmEl = document.getElementById("hud-rpm");
const gaugeEl = document.querySelector(".drive-gauge");
const routePath = document.querySelector(".map-route");
const routeMarker = document.querySelector(".map-player");
const progressEl = document.getElementById("hud-progress-pct");

// Keep the cockpit readout synced to the game HUD without touching the handling model.
const shiftPoints = [0, 38, 82, 142, 220, 330, 480, 680, 1001];
let lastSpeed = -1;
let driftHeld = false;
let steerHeld = false;
let driftCharge = 0;
let driftVisibleUntil = 0;
let previousFrame = performance.now();
let routeLength = 0;
if (routePath && routeMarker) {
  try { routeLength = routePath.getTotalLength(); } catch { routeLength = 0; }
}

const hud = document.getElementById("hud");
let driftMeter = document.getElementById("drift-meter");
if (hud && !driftMeter) {
  driftMeter = document.createElement("div");
  driftMeter.id = "drift-meter";
  driftMeter.className = "drift-meter";
  driftMeter.setAttribute("aria-label", "Drift charge");
  driftMeter.innerHTML = '<span>DRIFT CHARGE</span><div class="drift-meter-track"><i></i></div><b>RELEASE</b>';
  hud.appendChild(driftMeter);
}

function setInput(code, pressed) {
  if (code === "Space") driftHeld = pressed;
  if (["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(code)) steerHeld = pressed;
}
window.addEventListener("keydown", (event) => setInput(event.code, true));
window.addEventListener("keyup", (event) => setInput(event.code, false));
window.addEventListener("blur", () => { driftHeld = false; steerHeld = false; });
for (const id of ["touch-drift", "touch-left", "touch-right"]) {
  const button = document.getElementById(id);
  if (!button) continue;
  const update = (pressed) => {
    if (id === "touch-drift") driftHeld = pressed;
    else steerHeld = pressed || document.querySelector("#touch-left.is-pressed, #touch-right.is-pressed") !== null;
    button.classList.toggle("is-pressed", pressed);
  };
  button.addEventListener("pointerdown", () => update(true));
  for (const name of ["pointerup", "pointercancel", "pointerleave"]) button.addEventListener(name, () => update(false));
}

function updateInstrument(now) {
  requestAnimationFrame(updateInstrument);
  const dt = Math.min(0.05, Math.max(0, (now - previousFrame) / 1000));
  previousFrame = now;
  if (!hud || hud.classList.contains("hidden")) {
    if (driftMeter) driftMeter.classList.remove("visible", "charged");
    return;
  }

  const speed = Number.parseInt(speedEl?.textContent || "0", 10) || 0;
  if (speed !== lastSpeed && gearEl && rpmEl && gaugeEl) {
    lastSpeed = speed;
    let gear = 1;
    while (gear < shiftPoints.length - 1 && speed >= shiftPoints[gear]) gear += 1;
    const low = shiftPoints[gear - 1];
    const high = shiftPoints[gear];
    const rpm = Math.max(8, Math.min(100, ((speed - low) / Math.max(1, high - low)) * 100));
    gearEl.textContent = String(Math.min(7, gear));
    rpmEl.style.setProperty("--rpm", `${rpm}%`);
    const redline = rpm >= 91 && speed > 0;
    gaugeEl.classList.toggle("redline", redline);
    speedEl?.classList.toggle("redline", redline);
  }

  if (routeLength > 0 && routeMarker && progressEl) {
    const progress = Math.max(0, Math.min(1, (Number.parseInt(progressEl.textContent, 10) || 0) / 100));
    const point = routePath.getPointAtLength(routeLength * progress);
    routeMarker.setAttribute("cx", point.x.toFixed(2));
    routeMarker.setAttribute("cy", point.y.toFixed(2));
  }

  if (driftHeld && steerHeld && speed > 20) {
    driftCharge = Math.min(1, driftCharge + dt * 0.72);
    driftVisibleUntil = now + 250;
  } else {
    if (driftCharge >= 0.45 && !driftHeld) {
      driftMeter?.classList.add("charged");
      driftCharge = 0;
    } else if (!driftHeld) {
      driftCharge = 0;
    }
  }
  if (driftMeter) {
    driftMeter.style.setProperty("--charge", `${Math.round(driftCharge * 100)}%`);
    const visible = (driftHeld && steerHeld) || now < driftVisibleUntil || driftMeter.classList.contains("charged");
    driftMeter.classList.toggle("visible", visible);
    if (now > driftVisibleUntil && !driftHeld && driftCharge === 0) driftMeter.classList.remove("charged");
  }
}

requestAnimationFrame(updateInstrument);
