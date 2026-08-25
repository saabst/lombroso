/* ================================================================
   РЕНДЕР РЕЗУЛЬТАТОВ И КНОПКИ
================================================================ */
import { $, clamp, showStage } from "./utils.js";
import { t, bi, NAMES, BANDS, EYE_COLORS, HAIR_COLORS, CONSTIT, TYPES } from "./i18n.js";
import { state } from "./state.js";
import { drawPlanche } from "./planche.js";

export function renderResults(report, bitmap) {
  showStage("stage-results");
  state.currentReport = report;

  $("v-type").textContent = bi(report.type.name);
  $("v-quote").textContent = bi(report.type.quote);
  $("gauge-num").textContent = Math.round(report.index) + "%";
  $("gauge-num").style.color = report.index > 60 ? "var(--accent)" : "var(--ink)";

  $("planche-cap").textContent =
    bi({ old: "на планшетѣ: ", ru: "на планшете: " }) +
    (state.subjectName ? bi(state.subjectName) : t("cap_subject")) + " · " + t("cap_done");

  const box = $("metrics");
  box.innerHTML = "";
  report.metrics.forEach((m, i) => {
    const band = bi(BANDS[m.band]);
    const d = document.createElement("div");
    d.className = "metric";
    d.innerHTML = `
      <div class="row1">
        <span class="name"><span class="roman">${m.roman}</span>${bi(NAMES[m.id])}</span>
        <span class="num">${m.valueStr}</span>
      </div>
      <div class="bar"><div class="fill"></div></div>
      <div class="note">${band[0]}. ${band[1]}</div>`;
    box.appendChild(d);
    setTimeout(() => d.querySelector(".fill").style.width = clamp(m.score, 3, 100) + "%", 80 + i * 90);
  });

  /* ---------- признаки внешності ---------- */
  const col = report.colors;
  if (col) {
    $("extras").style.display = "block";
    $("v-eye").textContent = bi(EYE_COLORS[col.eyeKey] || EYE_COLORS.unknown);
    $("v-hair").textContent = bi(HAIR_COLORS[col.hairKey] || HAIR_COLORS.unknown);
    $("sw-eye").style.background = col.eyeSwatch;
    $("sw-hair").style.background = col.hairSwatch;
  } else {
    $("extras").style.display = "none";
  }

  /* ---------- конституція ---------- */
  if (report.constitution) {
    const cn = CONSTIT[report.constitution.key];
    $("constitution").style.display = "block";
    $("v-const-name").textContent = bi(cn.name);
    $("v-const-desc").textContent = bi(cn.desc);
  }

  /* ---------- роза типовъ ---------- */
  drawRose($("rose"), report.typo.shares, Math.round(report.index));
  const list = $("typo-list");
  list.innerHTML = "";
  for (const key of report.typo.order) {
    const pct = Math.round(report.typo.shares[key]);
    const li = document.createElement("li");
    li.innerHTML = `<span class="tl-name">${bi(TYPES[key].name).toLowerCase()}</span>
      <span class="tl-bar"><span style="width:${pct}%"></span></span>
      <span class="tl-pct">${pct}%</span>`;
    list.appendChild(li);
  }
  $("rose-label").textContent = t("rose_label");

  $("v-summary").textContent = bi(report.type.desc) + " " +
    t("summary_tail").replace("{n}", Math.round(report.index)).replace("{m}", report.metrics.length);

  drawPlanche(report, bitmap);
}

/* Роза Найтингейл: площадь сектора пропорциональна доле (радиус ∝ √доли). */
function drawRose(canvas, shares, indexNum) {
  const S = 220, DPR = window.devicePixelRatio || 1;
  canvas.width = S * DPR; canvas.height = S * DPR;
  canvas.style.width = S + "px"; canvas.style.height = S + "px";
  const ctx = canvas.getContext("2d");
  ctx.scale(DPR, DPR);

  const cx = S / 2, cy = S / 2;
  const R = S * 0.40, hole = S * 0.13;
  const entries = Object.entries(shares);
  const maxShare = Math.max(...entries.map(e => e[1]));
  const aStep = Math.PI * 2 / entries.length;

  const ink = "#4a3a28", red = "rgba(122,31,31,0.85)";
  let a = -Math.PI / 2;

  // фон бумаги
  ctx.fillStyle = "rgba(43,33,24,0.04)";
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();

  entries.forEach(([key, v], i) => {
    const r = hole + (R - hole) * Math.sqrt(v / maxShare);
    const main = i === 0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a, a + aStep - 0.015);
    ctx.closePath();
    ctx.fillStyle = main ? "rgba(122,31,31,0.30)" : `rgba(43,33,24,${0.10 + 0.05 * (i % 3)})`;
    ctx.fill();
    ctx.strokeStyle = main ? red : ink;
    ctx.lineWidth = main ? 1.6 : 1;
    ctx.stroke();
    a += aStep;
  });

  // кольца и центр
  ctx.strokeStyle = "rgba(43,33,24,0.5)";
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.stroke();
  ctx.fillStyle = "#efe4cf";
  ctx.beginPath(); ctx.arc(cx, cy, hole, 0, 7); ctx.fill();
  ctx.strokeStyle = ink; ctx.stroke();
  ctx.fillStyle = red;
  ctx.font = "700 20px 'Playfair Display', serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(String(indexNum), cx, cy - 4);
  ctx.fillStyle = ink;
  ctx.font = "700 8px 'Playfair Display', serif";
  ctx.fillText("ИНДЕКСЪ", cx, cy + 12);
}

/* ---------------- тосты и кнопки ---------------- */

export function toast(msg) {
  const tEl = $("toast");
  tEl.textContent = msg;
  tEl.classList.add("show");
  clearTimeout(tEl._h);
  tEl._h = setTimeout(() => tEl.classList.remove("show"), 2600);
}

$("btn-download").addEventListener("click", () => {
  $("planche").toBlob(b => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = "lombroso_planche.png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  });
});

$("btn-share").addEventListener("click", async () => {
  if (!state.currentReport) return;
  toast(t("toast_prepare"));
  const blob = await new Promise(r => $("planche").toBlob(r, "image/png"));
  const rep = state.currentReport;
  const top3 = [...rep.metrics].sort((a, b) => b.score - a.score).slice(0, 3)
    .map(x => `${x.roman}. ${bi(NAMES[x.id])}: ${Math.round(x.score)}%`).join("\n");
  const top2typo = rep.typo.order.slice(0, 2)
    .map(k => `${bi(TYPES[k].name).toLowerCase()} — ${Math.round(rep.typo.shares[k])}%`).join(", ");
  const text = `${t("share_title")}\n` +
    `${t("share_verdict")} ${bi(rep.type.name)}\n` +
    `${t("share_index")} ${Math.round(rep.index)}%\n` +
    `${t("share_typo")} ${top2typo}\n\n${top3}\n\n${t("share_from")}`;
  try {
    const file = new File([blob], "lombroso_planche.png", { type: "image/png" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: t("share_title"), text });
      return;
    }
    throw new Error("no-share");
  } catch (e) {
    if (e && e.name === "AbortError") return;   // пользователь закрыл шторку
    try {
      await navigator.clipboard.writeText(text);
      toast(t("toast_copied"));
    } catch {
      toast(t("toast_fail"));
    }
  }
});

$("btn-restart").addEventListener("click", () => {
  $("file-input").value = "";
  showStage("stage-upload");
});
