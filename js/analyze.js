/* ================================================================
   АНАЛИЗ: модель MediaPipe + конвейер
================================================================ */
import { FaceLandmarker, FilesetResolver } from
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14";

import { t, bi, NAMES, TYPES } from "./i18n.js";
import { $, showStage, showUploadError } from "./utils.js";
import { measure } from "./measure.js";
import { renderResults } from "./results.js";
import { state } from "./state.js";

let landmarker = null;
let anaTimer = null;

async function initModel() {
  if (landmarker) return;
  const fileset = await FilesetResolver.forVisionTasks(
    "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm");
  // Делегат CPU: на GPU часть лиц стабильно теряется (численные расхождения),
  // а для одиночного снимка скорость роли не играет.
  landmarker = await FaceLandmarker.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath: "https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task",
      delegate: "CPU"
    },
    runningMode: "IMAGE",
    numFaces: 1
  });
}

export async function analyzeBitmap(src) {
  showStage("stage-analyze");
  // превью на столе у профессора
  $("ana-photo").src = (src instanceof HTMLCanvasElement)
    ? src.toDataURL("image/jpeg", .9) : src.src;

  const ANA_KEYS = ["step_1","step_2","step_3","step_4","step_5"];
  let step = 0;
  $("ana-status").textContent = t(ANA_KEYS[0]);
  anaTimer = setInterval(() => {
    step = Math.min(step + 1, ANA_KEYS.length - 1);
    $("ana-status").textContent = t(ANA_KEYS[step]);
  }, 900);

  try {
    let bitmap = await createImageBitmap(src, { imageOrientation: "from-image" });
    // уменьшаем большие фото — модели хватает
    const MAX = 1024;
    let w = bitmap.width, h = bitmap.height;
    if (Math.max(w, h) > MAX) {
      const k = MAX / Math.max(w, h);
      const c = document.createElement("canvas");
      c.width = Math.round(w * k); c.height = Math.round(h * k);
      c.getContext("2d").drawImage(bitmap, 0, 0, c.width, c.height);
      bitmap.close?.();
      bitmap = await createImageBitmap(c);
      w = c.width; h = c.height;
    }

    await initModel();
    const res = landmarker.detect(bitmap);
    if (!res.faceLandmarks || !res.faceLandmarks.length) {
      const e = new Error(t("err_no_face"));
      e.noFace = true;
      throw e;
    }

    const pts = res.faceLandmarks[0].map(l => ({ x: l.x * w, y: l.y * h }));
    const report = measure(pts, w, h);
    report.type = TYPES[report.typeKey];

    state.lastBitmap = bitmap;
    renderResults(report, bitmap);
    if (new URLSearchParams(location.search).has("autotest")) dumpDebug(report);
  } catch (e) {
    clearInterval(anaTimer);
    if (e.noFace) {
      showUploadError(e.message.replace(/^⚠\s*/, ""));
      showStage("stage-upload");
    } else {
      showUploadError(t("err_broken") + e.message);
      showStage("stage-upload");
      const params = new URLSearchParams(location.search);
      if (params.has("autotest")) {
        $("debug-out").textContent = JSON.stringify({ ok: false, error: e.message, stack: String(e.stack || "").slice(0, 800) });
        $("debug-out").style.display = "block";
      }
    }
    return;
  }
  clearInterval(anaTimer);
}

function dumpDebug(report) {
  const out = {
    ok: true,
    index: Math.round(report.index),
    type: bi(report.type.name),
    raw: {
      lipH: parseFloat(report.metrics.find(m => m.id === "lips").valueStr),
      fi:   parseFloat(report.metrics.find(m => m.id === "fi").valueStr),
      jaw:  parseFloat(report.metrics.find(m => m.id === "jaw").valueStr),
      tilt: report.metrics.find(m => m.id === "tilt").valueStr,
    },
    metrics: report.metrics.map(m => ({ roman: m.roman, name: bi(NAMES[m.id]), value: m.valueStr, score: Math.round(m.score) }))
  };
  const el = $("debug-out");
  el.textContent = JSON.stringify(out);
  el.style.display = "block";
  document.title = "AUTOTEST_DONE";
}
