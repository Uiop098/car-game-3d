const speedEl = document.getElementById("hud-speed");
const gearEl = document.getElementById("hud-gear");
const rpmEl = document.getElementById("hud-rpm");
const gaugeEl = document.querySelector(".drive-gauge");

// A compact visual shift pattern gives the speed readout a legible arcade tachometer.
// This is presentation only; it does not change the vehicle's physics or top speed.
const shiftPoints = [0, 38, 82, 142, 220, 330, 480, 680, 1001];
let lastSpeed = -1;

function updateInstrument() {
  if (!speedEl || !gearEl || !rpmEl || !gaugeEl) return;
  const speed = Number.parseInt(speedEl.textContent, 10) || 0;
  if (speed !== lastSpeed) {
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
    speedEl.classList.toggle("redline", redline);
  }
  requestAnimationFrame(updateInstrument);
}

requestAnimationFrame(updateInstrument);
