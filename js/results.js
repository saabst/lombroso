/* ================================================================
   РЕНДЕР РЕЗУЛЬТАТОВ И КНОПКИ
================================================================ */
import { $, clamp, showStage } from "./utils.js";
import { t, bi, NAMES, BANDS } from "./i18n.js";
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

  $("v-summary").textContent = bi(report.type.desc) + " " +
    t("summary_tail").replace("{n}", Math.round(report.index));

  drawPlanche(report, bitmap);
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
  const top3 = [...state.currentReport.metrics].sort((a, b) => b.score - a.score).slice(0, 3)
    .map(x => `${x.roman}. ${bi(NAMES[x.id])}: ${Math.round(x.score)}%`).join("\n");
  const text = `${t("share_title")}\n` +
    `${t("share_verdict")} ${bi(state.currentReport.type.name)}\n` +
    `${t("share_index")} ${Math.round(state.currentReport.index)}%\n\n${top3}\n\n${t("share_from")}`;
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
