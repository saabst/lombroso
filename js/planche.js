/* ================================================================
   ПЛАНШЕТЪ — аннотированная картинка
================================================================ */
import { $ } from "./utils.js";
import { t } from "./i18n.js";
import { OVAL, L_EYE, R_EYE, L_BROW, R_BROW, NOSE, MOUTH } from "./landmarks.js";

export function drawPlanche(report, bitmap) {
  const { pts, metrics } = report;
  const canvas = $("planche");
  const ctx = canvas.getContext("2d");

  const MAXW = 1200;
  const k = Math.min(1, bitmap.width / MAXW);
  const W = Math.round(bitmap.width * k), H = Math.round(bitmap.height * k);
  const PLATE = 74;                       // нижняя табличка
  canvas.width = W; canvas.height = H + PLATE;

  // фон + фото (лёгкая сепия)
  ctx.fillStyle = "#efe4cf";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.filter = "grayscale(0.55) sepia(0.30) contrast(1.04) brightness(1.02)";
  ctx.drawImage(bitmap, 0, 0, W, H);
  ctx.restore();
  // виньетка
  const vg = ctx.createRadialGradient(W/2, H/2, Math.min(W,H)*0.35, W/2, H/2, Math.max(W,H)*0.75);
  vg.addColorStop(0, "rgba(0,0,0,0)");
  vg.addColorStop(1, "rgba(43,33,24,0.38)");
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, W, H);

  const ink = "rgba(43,33,24,0.92)";
  const red = "rgba(122,31,31,0.9)";

  // рамка двойная
  ctx.strokeStyle = ink; ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, W - 16, H + PLATE - 16);
  ctx.lineWidth = 1;
  ctx.strokeRect(14, 14, W - 28, H + PLATE - 28);
  // уголки
  ctx.lineWidth = 2;
  [[14,14],[W-14,14],[14,H+PLATE-14],[W-14,H+PLATE-14]].forEach(([x,y],i) => {
    const sx = i%2 ? -1 : 1, sy = i<2 ? 1 : -1;
    ctx.beginPath();
    ctx.moveTo(x + 18*sx, y); ctx.lineTo(x, y); ctx.lineTo(x, y + 18*sy);
    ctx.stroke();
  });

  // контуры
  const path = (ids, close) => {
    ctx.beginPath();
    ids.forEach((id, i) => i ? ctx.lineTo(pts[id].x, pts[id].y) : ctx.moveTo(pts[id].x, pts[id].y));
    if (close) ctx.closePath();
    ctx.stroke();
  };
  ctx.strokeStyle = "rgba(43,33,24,0.85)";
  ctx.lineWidth = 1.8;
  path(OVAL, true);
  path(L_EYE, true); path(R_EYE, true);
  path(L_BROW); path(R_BROW);
  path(NOSE);
  path(MOUTH, true);

  // зрачковые перекрестия
  ctx.setLineDash([4,3]);
  ctx.strokeStyle = red;
  [468, 473].forEach(id => {
    ctx.beginPath(); ctx.arc(pts[id].x, pts[id].y, 9, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pts[id].x - 14, pts[id].y); ctx.lineTo(pts[id].x + 14, pts[id].y);
    ctx.moveTo(pts[id].x, pts[id].y - 14); ctx.lineTo(pts[id].x, pts[id].y + 14);
    ctx.stroke();
  });
  // осевая линия
  ctx.beginPath();
  ctx.moveTo(pts[10].x, pts[10].y - 24);
  ctx.lineTo(pts[152].x, pts[152].y + 24);
  ctx.stroke();
  ctx.setLineDash([]);

  // выноски I…IX
  const anchors = {
    I:  [pts[10].x, pts[10].y],
    II: [pts[397].x, pts[397].y],
    III:[pts[454].x, pts[454].y],
    IV: [pts[133].x, pts[133].y],
    V:  [pts[263].x, pts[263].y],
    VI: [pts[2].x, pts[2].y],
    VII:[pts[17].x, pts[17].y],
    VIII:[pts[10].x, (pts[10].y + pts[168].y)/2],
    IX: [pts[172].x, pts[172].y],
  };
  const offsets = {
    I:  [0.5, 0.06], II: [0.94, 0.72], III: [0.06, 0.42], IV: [0.10, 0.30],
    V:  [0.90, 0.30], VI: [0.5, 0.60], VII: [0.5, 0.78], VIII: [0.06, 0.12], IX: [0.94, 0.88],
  };
  ctx.font = "700 15px 'Playfair Display', serif";
  for (const m of metrics) {
    const [ax, ay] = anchors[m.roman];
    const [lx, ly] = offsets[m.roman];
    let tx = W * lx, ty = H * ly;
    if (tx < 40) tx = 40; if (tx > W - 40) tx = W - 40;
    if (ty < 40) ty = 40; if (ty > H - 40) ty = H - 40;
    // линия-выноска
    ctx.strokeStyle = "rgba(43,33,24,0.6)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(ax, ay); ctx.stroke();
    // кружок с цифрой
    ctx.fillStyle = "#efe4cf";
    ctx.beginPath(); ctx.arc(tx, ty, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = ink; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(m.roman, tx, ty + 1);
  }

  // размерная скоба по скулам
  const yCh = (pts[234].y + pts[454].y) / 2;
  ctx.strokeStyle = red; ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(pts[234].x - 10, yCh); ctx.lineTo(pts[454].x + 10, yCh);
  ctx.moveTo(pts[234].x - 10, yCh - 6); ctx.lineTo(pts[234].x - 10, yCh + 6);
  ctx.moveTo(pts[454].x + 10, yCh - 6); ctx.lineTo(pts[454].x + 10, yCh + 6);
  ctx.stroke();

  // штамп
  ctx.save();
  const sx = W - 92, sy = 92;
  ctx.translate(sx, sy); ctx.rotate(-0.22);
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = "rgba(150,30,30,0.9)"; ctx.fillStyle = "rgba(150,30,30,0.9)";
  ctx.lineWidth = 3.5;
  ctx.beginPath(); ctx.arc(0, 0, 58, 0, 7); ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(0, 0, 46, 0, 7); ctx.stroke();
  // текст по дуге
  const arcText = (text, r, a0, a1, size) => {
    ctx.font = `700 ${size}px 'Playfair Display', serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    const n = text.length;
    [...text].forEach((ch, i) => {
      const a = a0 + (a1 - a0) * (i / (n - 1 || 1));
      ctx.save();
      ctx.translate(Math.cos(a) * r, Math.sin(a) * r);
      ctx.rotate(a + Math.PI / 2);
      ctx.fillText(ch, 0, 0);
      ctx.restore();
    });
  };
  arcText("ПРОФ. ЛОМБРОЗО", 52, Math.PI * 1.15, Math.PI * 1.85, 12.5);
  arcText(t("stamp_ok"), 52, Math.PI * 0.15, Math.PI * 0.85, 10.5);
  ctx.font = "900 30px 'Playfair Display', serif";
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(Math.round(report.index), 0, -2);
  ctx.font = "700 11px 'Playfair Display', serif";
  ctx.fillText(t("stamp_idx"), 0, 22);
  ctx.restore();

  // нижняя табличка
  ctx.fillStyle = "#2b2118";
  ctx.fillRect(15, H + 15, W - 30, PLATE - 30);
  ctx.strokeStyle = "#9c7c3c"; ctx.lineWidth = 1;
  ctx.strokeRect(21, H + 21, W - 42, PLATE - 42);
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "700 13px 'IM Fell English', serif";
  ctx.textAlign = "left"; ctx.textBaseline = "middle";
  ctx.fillText(t("plate_org"), 36, H + 15 + PLATE/2 - 9);
  ctx.font = "italic 11px 'IM Fell English', serif";
  ctx.fillStyle = "#b8a67f";
  ctx.fillText(t("plate_sub"), 36, H + 15 + PLATE/2 + 10);
  ctx.textAlign = "right";
  ctx.fillStyle = "#e8dcc0";
  ctx.font = "700 13px 'IM Fell English', serif";
  const plateNo = String(Math.floor(100 + Math.random() * 900));
  ctx.fillText(t("plate_no") + plateNo, W - 36, H + 15 + PLATE/2 - 9);
  ctx.font = "italic 11px 'IM Fell English', serif";
  ctx.fillStyle = "#b8a67f";
  ctx.fillText(new Date().toLocaleDateString("ru-RU"), W - 36, H + 15 + PLATE/2 + 10);
}
