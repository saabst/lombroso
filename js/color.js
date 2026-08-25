/* ================================================================
   КОЛОРИМЕТРІЯ — цветъ очей и волосъ по пикселямъ
   Очи: кольцо радужки вокруг центровъ 468/473 (ирисные ландмарки),
   медианные HSV съ отсевом тёмнаго зрачка и бликовъ.
   Волосы: зона надъ точкой 10 (верхъ лба), съ грубым фильтромъ фона.
   Категории квантованы; серые фото дают «серые/неопределено» — честно.
================================================================ */

function median(a) {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y);
  return s[Math.floor(s.length / 2)];
}

function rgb2hsv(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) {
    if (mx === r) h = ((g - b) / d) % 6;
    else if (mx === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60; if (h < 0) h += 360;
  }
  return { h, s: mx ? d / mx : 0, v: mx };
}

/** Медианный HSV круга радиуса r вокруг (cx,cy). cutDark/cutLight — доли отсекаемых по яркости. */
function sampleDisk(data, W, H, cx, cy, r, cutDark = 0.22, cutLight = 0.06) {
  const px = [];
  const x0 = Math.max(0, Math.floor(cx - r)), x1 = Math.min(W - 1, Math.ceil(cx + r));
  const y0 = Math.max(0, Math.floor(cy - r)), y1 = Math.min(H - 1, Math.ceil(cy + r));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const dx = x - cx, dy = y - cy;
      if (dx * dx + dy * dy > r * r) continue;
      const i = (y * W + x) * 4;
      px.push(rgb2hsv(data[i], data[i + 1], data[i + 2]));
    }
  if (px.length < 12) return null;
  const vs = px.map(p => p.v).sort((a, b) => a - b);
  const lo = vs[Math.floor(vs.length * cutDark)];
  const hi = vs[Math.floor(vs.length * (1 - cutLight))];
  const keep = px.filter(p => p.v >= lo && p.v <= hi);
  return { h: median(keep.map(p => p.h)), s: median(keep.map(p => p.s)), v: median(keep.map(p => p.v)), n: keep.length };
}

export function classifyEye(hsv) {
  if (!hsv || hsv.n < 30) return "unknown";
  const { h, s, v } = hsv;
  if (v < 0.32 && s < 0.45) return "dark";               // тёмная радужка — оттенокъ неразличимъ
  if (s < 0.10) return v >= 0.40 ? "gray" : "blue";      // почти ахроматичные
  if (h >= 190 && h <= 260) return s < 0.28 ? "gray" : "blue";
  if (h > 70 && h < 175) return "green";
  if (h < 55 || h >= 330) return "brown";
  return v < 0.45 ? "brown" : "mixed";                     // тёмный пигмент доминирует
}

export function classifyHair(hsv) {
  if (!hsv || hsv.n < 20) return "unknown";
  const { h, s, v } = hsv;
  // пересвеченная ахроматичная зона — скорее фон/окно, чем волосы: честнее молчать
  if (v > 0.90 && s < 0.10) return "unknown";
  // чёрно-белый снимок: насыщенность около нуля при любой яркости
  if (s < 0.09) return v >= 0.52 ? "gray" : "darkbw";
  if (v < 0.24) return "black";
  if (s >= 0.42 && (h < 26 || h >= 335)) return "red";
  if (h >= 14 && h <= 48 && s >= 0.18 && s < 0.60 && v >= 0.30 && v < 0.62) return "chestnut";
  if (v >= 0.58 && s < 0.42 && h < 62) return "blond";
  if (s < 0.16) return "gray";
  return "darkbrown";
}

/**
 * @param {ImageBitmap} bitmap
 * @param {Array} pts    ландмарки в пикселах ({x,y,z})
 */
export function colorimetry(bitmap, pts) {
  const c = document.createElement("canvas");
  c.width = bitmap.width; c.height = bitmap.height;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(bitmap, 0, 0);
  const img = ctx.getImageData(0, 0, c.width, c.height);
  const data = img.data;

  // --- очі: центр радужки 468 (правый на изображении) и 473, радиус до границы ---
  const iris = [];
  for (const [cIdx, ring] of [[468, [469, 470, 471, 472]], [473, [474, 475, 476, 477]]]) {
    const cx = pts[cIdx].x, cy = pts[cIdx].y;
    const r = Math.max(2.5, Math.hypot(pts[ring[0]].x - cx, pts[ring[0]].y - cy));
    const s = sampleDisk(data, c.width, c.height, cx, cy, r * 1.15);
    if (s) iris.push(s);
  }
  const eyeHsv = iris.length
    ? { h: median(iris.map(i => i.h)), s: median(iris.map(i => i.s)), v: median(iris.map(i => i.v)), n: Math.min(...iris.map(i => i.n)) }
    : null;
  const eyeKey = classifyEye(eyeHsv);

  // --- диагностика: сырые HSV в дамп (?autotest) — цифры на стол ---
  const eyeDebug = eyeHsv ? { h: +eyeHsv.h.toFixed(1), s: +eyeHsv.s.toFixed(3), v: +eyeHsv.v.toFixed(3), n: eyeHsv.n } : null;

  // --- волосы: полоса выше лба (точка 10), с отсевом кожи и светлого фона.
  //     Кожа — тёплый тон при высокой яркости; если после отсева мало
  //     пикселей — честное «не определены», а не догадка. ---
  const bizyg = Math.hypot(pts[454].x - pts[234].x, pts[454].y - pts[234].y);
  const fx = pts[10].x, fy = pts[10].y;
  const hw = bizyg * 0.40, hh = bizyg * 0.38;
  const hairPx = [], hairAll = [];
  const x0 = Math.max(0, Math.floor(fx - hw)), x1 = Math.min(c.width - 1, Math.ceil(fx + hw));
  const y0 = Math.max(0, Math.floor(fy - hh)), y1 = Math.min(c.height - 1, Math.ceil(fy - hh * 0.30));
  for (let y = y0; y <= y1; y++)
    for (let x = x0; x <= x1; x++) {
      const i = (y * c.width + x) * 4;
      const px = rgb2hsv(data[i], data[i + 1], data[i + 2]);
      hairAll.push(px);
      const skinLike = px.h >= 10 && px.h <= 58 && px.s >= 0.15 && px.s <= 0.68 && px.v > 0.52;
      if (!skinLike) hairPx.push(px);
    }
  const usable = hairPx.length / Math.max(1, hairAll.length);
  const hairHsv = hairPx.length > hairAll.length * 0.22
    ? { h: median(hairPx.map(p => p.h)), s: median(hairPx.map(p => p.s)), v: median(hairPx.map(p => p.v)), n: hairPx.length }
    : null;
  const hairKey = usable < 0.22 ? "unknown" : classifyHair(hairHsv);
  const hairDebug = hairHsv ? { h: +hairHsv.h.toFixed(1), s: +hairHsv.s.toFixed(3), v: +hairHsv.v.toFixed(3), n: hairHsv.n } : null;

  // образцы цвета для планшета (медианный RGB зоны)
  const swatch = (cx, cy, r) => {
    let rr = 0, gg = 0, bb = 0, n = 0;
    for (let y = Math.max(0, cy - r); y <= Math.min(c.height - 1, cy + r); y++)
      for (let x = Math.max(0, cx - r); x <= Math.min(c.width - 1, cx + r); x++) {
        const i = (y * c.width + x) * 4;
        rr += data[i]; gg += data[i + 1]; bb += data[i + 2]; n++;
      }
    return n ? `rgb(${Math.round(rr / n)},${Math.round(gg / n)},${Math.round(bb / n)})` : "#888";
  };
  const eyeSw = iris.length ? swatch(Math.round(pts[468].x), Math.round(pts[468].y), Math.round(bizyg * 0.02) + 3) : "#888";
  const hairSw = swatch(Math.round(fx), Math.round(fy - hh * 0.5), Math.round(bizyg * 0.05) + 4);

  return { eyeKey, hairKey, eyeSwatch: eyeSw, hairSwatch: hairSw, debug: { eyeHsv: eyeDebug, hairHsv: hairDebug } };
}
