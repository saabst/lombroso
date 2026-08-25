/* ================================================================
   ПЛАНШЕТЪ — аннотированная картинка
   Аннотация в духе классических антропометрических атласов:
   размерные скобы привязаны к измеряемому отрезку (горизонтальные —
   к ширинам, вертикальные — к высотам), никаких диагональных выносок.
   Скобы ключуются по id метрики; римские номера берутся из протокола.
================================================================ */
import { $ } from "./utils.js";
import { t, bi } from "./i18n.js";
import { OVAL, L_EYE, R_EYE, L_BROW, R_BROW, NOSE, MOUTH } from "./landmarks.js";

export function drawPlanche(report, bitmap) {
  const { pts, metrics } = report;
  const canvas = $("planche");
  const ctx = canvas.getContext("2d");

  const MAXW = 1200;
  const k = Math.min(1, MAXW / bitmap.width);   // уменьшаем только если крупнее лимита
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

  // контуры лица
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

  // зрачковые перекрестия + осевая линия (красный приборный цвет)
  ctx.setLineDash([4,3]);
  ctx.strokeStyle = red;
  [468, 473].forEach(id => {
    ctx.beginPath(); ctx.arc(pts[id].x, pts[id].y, 9, 0, 7); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pts[id].x - 14, pts[id].y); ctx.lineTo(pts[id].x + 14, pts[id].y);
    ctx.moveTo(pts[id].x, pts[id].y - 14); ctx.lineTo(pts[id].x, pts[id].y + 14);
    ctx.stroke();
  });
  ctx.beginPath();
  ctx.moveTo(pts[10].x, pts[10].y - 20);
  ctx.lineTo(pts[152].x, pts[152].y + 20);
  ctx.stroke();
  ctx.setLineDash([]);

  /* ---------------- размерные скобы ---------------- */

  // ориентиры и масштаб
  const bizyg = Math.abs(pts[454].x - pts[234].x);          // ширина лица
  const axisX = (pts[10].x + pts[152].x) / 2;               // ось симметрии
  const mouthW = Math.abs(pts[291].x - pts[61].x);
  const clampX = x => Math.min(W - 26, Math.max(26, x));
  const clampY = y => Math.min(H - 26, Math.max(26, y));

  ctx.strokeStyle = ink;
  ctx.lineWidth = 1.2;

  // горизонтальная скоба: линия на отступе off от точек a,b (off<0 — выше)
  const dimH = (a, b, off) => {
    const y = clampY((off >= 0 ? Math.max(pts[a].y, pts[b].y) : Math.min(pts[a].y, pts[b].y)) + off);
    ctx.beginPath();
    ctx.moveTo(pts[a].x, pts[a].y);
    ctx.lineTo(pts[a].x, y);
    ctx.lineTo(pts[b].x, y);
    ctx.lineTo(pts[b].x, pts[b].y);
    ctx.stroke();
    return { x: (pts[a].x + pts[b].x) / 2, y };
  };

  // вертикальная скоба: линия на отступе off от точек a,b (off<0 — левее)
  const dimV = (a, b, off) => {
    const x = clampX((off >= 0 ? Math.max(pts[a].x, pts[b].x) : Math.min(pts[a].x, pts[b].x)) + off);
    ctx.beginPath();
    ctx.moveTo(pts[a].x, pts[a].y);
    ctx.lineTo(x, pts[a].y);
    ctx.lineTo(x, pts[b].y);
    ctx.lineTo(pts[b].x, pts[b].y);
    ctx.stroke();
    return { x, y: (pts[a].y + pts[b].y) / 2 };
  };

  const has = id => metrics.some(m => m.id === id);
  const spots = {};

  // I — высота лица (10→152), вертикальная скоба слева от овала
  if (has("fi")) spots.fi = dimV(10, 152, -(axisX - Math.min(pts[234].x, pts[127].x)) - bizyg * 0.16);
  // II — ширина челюсти (172↔397), под челюстью
  if (has("jaw")) spots.jaw = dimH(172, 397, bizyg * 0.09);
  // III — скулы (234↔454), красная приборная скоба по их линии
  if (has("cheek")) {
    const yCh = (pts[234].y + pts[454].y) / 2;
    ctx.strokeStyle = red;
    ctx.beginPath();
    ctx.moveTo(pts[234].x - 10, yCh); ctx.lineTo(pts[454].x + 10, yCh);
    ctx.moveTo(pts[234].x - 10, yCh - 6); ctx.lineTo(pts[234].x - 10, yCh + 6);
    ctx.moveTo(pts[454].x + 10, yCh - 6); ctx.lineTo(pts[454].x + 10, yCh + 6);
    ctx.stroke();
    ctx.strokeStyle = ink;
    spots.cheek = { x: clampX(Math.min(pts[234].x, pts[454].x) - bizyg * 0.06), y: yCh };
  }
  // IV — ширина левой глазной щели (33↔133), над глазом
  if (has("eye")) spots.eye = dimH(33, 133, -bizyg * 0.075);
  // V — наклон глазных щелей: красная ось внешних углов (33→263)
  //     + серый пунктир горизонта для сравнения
  if (has("tilt")) {
    const dx = pts[263].x - pts[33].x, dy = pts[263].y - pts[33].y;
    const ext = 0.12;
    ctx.strokeStyle = red; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pts[33].x - dx * ext, pts[33].y - dy * ext);
    ctx.lineTo(pts[263].x + dx * ext, pts[263].y + dy * ext);
    ctx.stroke();
    const midY = (pts[33].y + pts[263].y) / 2;
    ctx.setLineDash([3,4]);
    ctx.strokeStyle = "rgba(43,33,24,0.55)"; ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(pts[33].x - dx * ext, midY);
    ctx.lineTo(pts[263].x + dx * ext, midY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = ink;
    spots.tilt = { x: clampX(pts[263].x + dx * ext + 18), y: clampY(midY) };
  }
  // VI — ширина носа (129↔358), под основанием
  if (has("nose")) spots.nose = dimH(129, 358, bizyg * 0.05);
  // VII — высота губ (0↔17), вертикальная скоба справа от рта
  if (has("lips")) spots.lips = dimV(0, 17, mouthW * 0.30 + 8);
  // VIII — высота лба (10→168), между осью и контуром слева
  if (has("fore")) spots.fore = dimV(10, 168, -bizyg * 0.34);
  // IX — асимметрия: подпись у нижней части осевой линии
  if (has("asym")) spots.asym = { x: clampX(axisX + bizyg * 0.16), y: clampY(pts[152].y - bizyg * 0.08) };
  // X — синофриз (107↔336), скоба над бровями
  if (has("brow")) spots.brow = dimH(107, 336, -bizyg * 0.085);
  // XI — кривизна носовой оси: красная ось носа (168→4, продлённая) против осевой
  if (has("noseax")) {
    const dx = pts[4].x - pts[168].x, dy = pts[4].y - pts[168].y;
    const ext = 0.45;
    ctx.setLineDash([5,3]);
    ctx.strokeStyle = red; ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(pts[168].x - dx * ext, pts[168].y - dy * ext);
    ctx.lineTo(pts[4].x + dx * ext, pts[4].y + dy * ext);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = ink;
    spots.noseax = { x: clampX(pts[4].x + dx * ext + 14), y: clampY(pts[4].y + dy * ext) };
  }
  // XII — подбородок: красный маркер на точке 175, кружок ниже челюсти
  if (has("chin")) {
    ctx.strokeStyle = red; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(pts[175].x, pts[175].y, 7, 0, 7); ctx.stroke();
    ctx.strokeStyle = ink;
    spots.chin = { x: clampX(pts[175].x + bizyg * 0.22), y: clampY(pts[175].y + bizyg * 0.07) };
  }
  // XIII — надбровныя дуги: красный маркер на глабелле (9), кружок слева
  if (has("ridge")) {
    ctx.strokeStyle = red; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(pts[9].x, pts[9].y, 7, 0, 7); ctx.stroke();
    ctx.strokeStyle = ink;
    spots.ridge = { x: clampX(axisX - bizyg * 0.30), y: clampY(pts[105].y - bizyg * 0.02) };
  }

  // кружки с номерами метрик
  ctx.font = "700 15px 'Playfair Display', serif";
  const RED_IDS = new Set(["cheek", "tilt", "noseax", "chin", "ridge"]);
  for (const m of metrics) {
    const s = spots[m.id];
    if (!s) continue;
    ctx.fillStyle = "#efe4cf";
    ctx.beginPath(); ctx.arc(s.x, s.y, 13, 0, 7); ctx.fill();
    ctx.strokeStyle = RED_IDS.has(m.id) ? red : ink;
    ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = ink;
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(m.roman, s.x, s.y + 1);
  }

  /* ---------------- образцы цвета (очи/волосы) ---------------- */
  if (report.colors) {
    const swatches = [
      { c: report.colors.eyeSwatch,  lab: t("col_eyes") },
      { c: report.colors.hairSwatch, lab: t("col_hair") },
    ];
    ctx.font = "700 11px 'Playfair Display', serif";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    swatches.forEach((s, i) => {
      const cx = 46 + i * 52, cy = 48;
      ctx.fillStyle = "#efe4cf";
      ctx.beginPath(); ctx.arc(cx, cy, 17, 0, 7); ctx.fill();
      ctx.fillStyle = s.c;
      ctx.beginPath(); ctx.arc(cx, cy, 13, 0, 7); ctx.fill();
      ctx.strokeStyle = ink; ctx.lineWidth = 1.2; ctx.stroke();
      ctx.fillStyle = ink;
      ctx.fillText(s.lab.toUpperCase(), cx, cy + 27);
    });
  }

  /* ---------------- штамп ---------------- */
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

  /* ---------------- роза типовъ въ углу (мини) ---------------- */
  if (report.typo) drawMiniRose(ctx, report.typo.shares, W - 78, H + PLATE - 96);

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

/* Миниатюрная роза для планшета: контурная, без подписей — детальная живёт в результатах. */
function drawMiniRose(ctx, shares, cx, cy) {
  const R = 34;
  const entries = Object.entries(shares);
  const maxShare = Math.max(...entries.map(e => e[1]));
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = "rgba(122,31,31,0.75)";
  ctx.fillStyle = "rgba(122,31,31,0.16)";
  ctx.lineWidth = 1.1;
  const aStep = Math.PI * 2 / entries.length;
  let a = -Math.PI / 2;
  for (const [, v] of entries) {
    const r = R * Math.sqrt(v / maxShare);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, r, a, a + aStep);
    ctx.closePath();
    ctx.fill(); ctx.stroke();
    a += aStep;
  }
  // внешнее кольцо
  ctx.beginPath(); ctx.arc(0, 0, R, 0, 7); ctx.stroke();
  ctx.restore();
}
