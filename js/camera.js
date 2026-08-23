/* ================================================================
   КАМЕРА
================================================================ */
import { t } from "./i18n.js";
import { $ } from "./utils.js";
import { analyzeBitmap } from "./analyze.js";
import { state } from "./state.js";

let camStream = null;

$("btn-camera").addEventListener("click", openCamera);
$("btn-cam-close").addEventListener("click", closeCamera);
$("btn-shoot").addEventListener("click", shoot);

async function openCamera() {
  $("cam-err").style.display = "none";
  $("cam-modal").classList.add("open");
  try {
    camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: {ideal: 1280} } });
    $("cam-video").srcObject = camStream;
  } catch (e) {
    $("cam-err").textContent = t("err_camera") + e.message + " — " + t("btn_upload").slice(2).toLowerCase();
    $("cam-err").style.display = "block";
    $("btn-shoot").disabled = true;
  }
}

function closeCamera() {
  $("cam-modal").classList.remove("open");
  if (camStream) { camStream.getTracks().forEach(tr => tr.stop()); camStream = null; }
  $("btn-shoot").disabled = false;
}

function shoot() {
  const v = $("cam-video");
  if (!v.videoWidth) return;
  const c = document.createElement("canvas");
  c.width = v.videoWidth; c.height = v.videoHeight;
  const ctx = c.getContext("2d");
  ctx.translate(c.width, 0); ctx.scale(-1, 1);   // зеркалим обратно
  ctx.drawImage(v, 0, 0);
  closeCamera();
  state.subjectName = null;
  analyzeBitmap(c);
}
