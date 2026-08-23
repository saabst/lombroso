/* ================================================================
   УТИЛИТЫ
================================================================ */
export const $ = id => document.getElementById(id);
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const dist = (p, a, b) => Math.hypot(p[a].x - p[b].x, p[a].y - p[b].y);
export const ramp = (v, a, b) => clamp((v - a) / (b - a), 0, 1);   // 0 при v<=a, 1 при v>=b
export const ROMAN = ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX"];

export function showStage(id) {
  document.querySelectorAll(".stage").forEach(s => s.classList.remove("active"));
  $(id).classList.add("active");
}

export function showUploadError(msg) {
  const el = $("upload-err");
  el.textContent = msg.startsWith("⚠") ? msg : "⚠ " + msg;
  el.style.display = "block";
}
