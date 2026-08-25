/* ================================================================
   ВХОДНАЯ ТОЧКА: этапы, загрузка файла, язык, автотест
================================================================ */
import { t, getLang, setLang, applyI18nDom } from "./i18n.js";
import { $, showStage, showUploadError } from "./utils.js";
import { state } from "./state.js";
import { analyzeBitmap } from "./analyze.js";
import { renderResults } from "./results.js";
import "./camera.js";
import "./gallery.js";
import "./validate.js";

/* ---------------- загрузка файла ---------------- */
const drop = $("drop"), fileInput = $("file-input");
drop.addEventListener("click", () => fileInput.click());
$("btn-upload").addEventListener("click", () => fileInput.click());
fileInput.addEventListener("change", e => { if (e.target.files[0]) handleFile(e.target.files[0]); });

["dragenter","dragover"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add("drag"); }));
["dragleave","drop"].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove("drag"); }));
drop.addEventListener("drop", e => {
  const f = [...e.dataTransfer.files].find(f => f.type.startsWith("image/"));
  if (f) handleFile(f);
});
window.addEventListener("paste", e => {
  if (!$("stage-upload").classList.contains("active")) return;
  const item = [...(e.clipboardData?.items || [])].find(i => i.type.startsWith("image/"));
  if (item) handleFile(item.getAsFile());
});

function handleFile(file) {
  $("upload-err").style.display = "none";
  const img = new Image();
  img.onload = () => { URL.revokeObjectURL(img.src); state.subjectName = null; analyzeBitmap(img); };
  img.onerror = () => showUploadError(t("err_file"));
  img.src = URL.createObjectURL(file);
}

/* ---------------- переключатель языка ---------------- */
function syncLangButtons() {
  document.querySelectorAll(".lang-switch button").forEach(b =>
    b.classList.toggle("active", b.dataset.lang === getLang()));
}
document.querySelectorAll(".lang-switch button").forEach(b => {
  b.addEventListener("click", () => {
    setLang(b.dataset.lang);
    syncLangButtons();
    applyI18nDom();
    if (state.currentReport && state.lastBitmap) renderResults(state.currentReport, state.lastBitmap);
  });
});

/* ---------------- старт ---------------- */
document.title = t("h1").charAt(0) + t("h1").slice(1).toLowerCase();
syncLangButtons();
applyI18nDom();

/* ================================================================
   АВТОТЕСТ (?autotest=file.jpg)
================================================================ */
{
  const params = new URLSearchParams(location.search);
  const auto = params.get("autotest");
  if (auto) {
    fetch(auto)
      .then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.blob(); })
      .then(b => {
        const img = new Image();
        img.onload = () => analyzeBitmap(img);
        img.onerror = () => { $("debug-out").textContent = JSON.stringify({ok:false, error:"img load"}); $("debug-out").style.display="block"; };
        img.src = URL.createObjectURL(b);
      })
      .catch(e => {
        $("debug-out").textContent = JSON.stringify({ ok: false, error: e.message });
        $("debug-out").style.display = "block";
      });
  }
}
