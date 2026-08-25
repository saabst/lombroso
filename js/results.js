/* ================================================================
   РЕНДЕР РЕЗУЛЬТАТОВ И КНОПКИ
   Бланк «Особенности портрета»: зоны лица, пунктирные выноски,
   глифы выраженности (○ норма · ◐ умеренно · ● стигматъ).
   Вердикт — точный, по максимуму активности; подъ нимъ основаніе:
   три черты, которые привели къ заключенію.
================================================================ */
import { $, clamp, showStage } from "./utils.js";
import { t, bi, NAMES, BANDS, EYE_COLORS, HAIR_COLORS, CONSTIT, TYPES, SIGNS } from "./i18n.js";
import { state } from "./state.js";
import { drawPlanche } from "./planche.js";

// анатомические зоны бланка: заголовок + id метрикъ по порядку
const ZONES = [
  { k: "zone_vault", items: ["fore", "ridge"] },
  { k: "zone_eyes",  items: ["eye", "tilt", "brow"] },
  { k: "zone_nose",  items: ["nose", "noseax"] },
  { k: "zone_lower", items: ["lips", "jaw", "chin"] },
  { k: "zone_build", items: ["fi", "cheek", "asym"] },
];

const glyph = score => score >= 60 ? "●" : score >= 25 ? "◐" : "○";
const markCls = score => score >= 60 ? "hi" : score >= 25 ? "mid" : "lo";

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

  /* ---------- шапка бланка: очи / волосы / конституція ---------- */
  const col = report.colors;
  if (col) {
    $("v-eye").textContent = bi(EYE_COLORS[col.eyeKey] || EYE_COLORS.unknown);
    $("v-hair").textContent = bi(HAIR_COLORS[col.hairKey] || HAIR_COLORS.unknown);
    $("sw-eye").style.background = col.eyeSwatch;
    $("sw-hair").style.background = col.hairSwatch;
    $("g-eye").style.visibility = "visible";
  } else {
    $("v-eye").textContent = "—"; $("v-hair").textContent = "—";
    $("g-eye").style.visibility = "hidden";
  }
  if (report.constitution) {
    $("v-const").textContent = bi(CONSTIT[report.constitution.key].name).toLowerCase();
  }

  /* ---------- бланк зон ---------- */
  const byId = {};
  report.metrics.forEach(m => { byId[m.id] = m; });

  const zonesBox = $("zones");
  zonesBox.innerHTML = "";
  for (const zone of ZONES) {
    const items = zone.items.map(id => byId[id]).filter(Boolean);
    if (!items.length) continue;

    const z = document.createElement("div");
    z.className = "z";
    z.innerHTML = `<div class="z-title">${t(zone.k)}</div>`;

    for (const m of items) {
      const band = bi(BANDS[m.band]);
      const row = document.createElement("div");
      row.className = "z-row";
      row.innerHTML = `
        <div class="r-main">
          <span class="r-name"><span class="roman">${m.roman}</span>${bi(NAMES[m.id])}</span>
          <span class="r-leader"></span>
          <span class="r-val">${m.valueStr}</span>
          <span class="r-mark ${markCls(m.score)}">${glyph(m.score)}</span>
        </div>
        <div class="r-note">${band[0]}. ${band[1]}</div>`;
      z.appendChild(row);
    }
    zonesBox.appendChild(z);
  }

  /* ---------- точное заключеніе: основаніе вердикта ---------- */
  const drivers = (report.typo.drivers || []).filter(d => d.w > 0.05);
  $("v-drivers").textContent = drivers.length
    ? t("basis_label") + " " + drivers.map(d => bi(SIGNS[d.sig]).toLowerCase()).join(" · ")
    : "";

  $("v-summary").textContent = bi(report.type.desc) + " " +
    t("summary_tail").replace("{n}", Math.round(report.index)).replace("{m}", report.metrics.length);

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
  const rep = state.currentReport;
  const top3 = [...rep.metrics].sort((a, b) => b.score - a.score).slice(0, 3)
    .map(x => `${x.roman}. ${bi(NAMES[x.id])}: ${Math.round(x.score)}%`).join("\n");
  const text = `${t("share_title")}\n` +
    `${t("share_verdict")} ${bi(rep.type.name)}\n` +
    `${t("share_index")} ${Math.round(rep.index)}%\n\n${top3}\n\n${t("share_from")}`;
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
