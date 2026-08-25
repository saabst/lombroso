/* ================================================================
   КОЛОРИМЕТРІЯ — цветъ очей и волосъ по пикселямъ
   Очи: диск внутри радужки вокруг центровъ 468/473, медианные HSV
   съ отсевом зрачка и бликовъ. Ключевой приёмъ — кожный эталонъ:
   насыщенность и яркость радужки сравниваются съ пробой щеки,
   иначе тёплая тень века читается как «каріе».
   Волосы: сканирующие полосы надъ лбомъ; выбирается наименее яркая
   полностью вошедшая въ кадр (волосы темнѣе стены/неба за головой).
   Категории квантованы; сомнительно — честное «не определено».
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
function sampleDisk(data, W, H, cx, cy, r, cutDark = 0.24, cutLight = 0.07) {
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

/** Проба кожи: медианная HSV малого круга. Возвращает null вне кадра. */
function skinPatch(data, W, H, cx, cy, r) {
  if (cx < r || cy < r || cx > W - r || cy > H - r) return null;
  return sampleDisk(data, W, H, cx, cy, r, 0.15, 0.15);
}

export function classifyEye(hsv, ctxInfo = {}) {
  if (!hsv || hsv.n < 40) return "unknown";
  const { h, s, v } = hsv;
  const skinS = ctxInfo.skinS ?? 0;
  const skinV = ctxInfo.skinV ?? 0;

  // чёрно-белый снимок: кожа сама ахроматична — цветных выводов не делаем
  if (skinS < 0.14) return v >= 0.42 ? "gray" : "dark";

  // эффективная насыщенность: убираем кожно-теневую добавку
  const effS = s - 0.55 * Math.min(skinS, 0.60);
  // относительная яркость коже
  const relV = v - skinV;

  // решающий тон важнее порога темноты: синій/зелёный виден и въ тени
  if (h >= 190 && h <= 260 && effS >= 0.07) return "blue";
  if (h > 70 && h < 175 && effS >= 0.07) return "green";
  // ахроматичное семейство
  if (effS < 0.06) {
    if (h >= 185 && h <= 265 && s >= Math.min(skinS, 0.25)) return "blue";
    return "gray";
  }
  // тёмная радужка безъ дѣйствительнаго доказательства оттенка — честное «тёмные»
  if (v < 0.26) return "dark";
  if (v < 0.34 && effS < 0.16) return "dark";
  if (effS < 0.13 && relV >= -0.10) return "gray";        // слабая хрома безъ потемненія
  if (relV < -0.10 && (h < 60 || h >= 330)) return "brown"; // тёмный тёплый пигментъ
  if (h < 55 || h >= 330) return "brown";
  return "mixed";
}

export function classifyHair(hsv) {
  if (!hsv || hsv.n < 20) return "unknown";
  const { h, s, v } = hsv;
  if (v > 0.90 && s < 0.10) return "unknown";   // пересветъ — скорее фонъ
  if (s < 0.09) return v >= 0.52 ? "gray" : "darkbw";  // чёрно-белый снимокъ
  if (v < 0.26) return "black";
  if (s >= 0.45 && (h < 26 || h >= 335) && v >= 0.32) return "red";
  if (v >= 0.60 && h < 66 && s < 0.60) return "blond";
  if (h >= 14 && h <= 48 && s >= 0.15 && v >= 0.44 && v < 0.60) return "chestnut";
  if (v < 0.44) return "darkbrown";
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

  /* ---------- эталонъ кожи: щеки (50, 280), складка носа (219, 439) ---------- */
  const bizyg = Math.hypot(pts[454].x - pts[234].x, pts[454].y - pts[234].y);
  const pr = Math.max(4, bizyg * 0.025);
  const skinSamples = [50, 280, 219, 439]
    .map(i => skinPatch(data, c.width, c.height, pts[i].x, pts[i].y, pr))
    .filter(Boolean);
  const skinS = skinSamples.length ? median(skinSamples.map(p => p.s)) : 0.25;
  const skinV = skinSamples.length ? median(skinSamples.map(p => p.v)) : 0.55;

  /* ---------- очі: центр радужки 468/473, диск строго внутри радужки ---------- */
  const iris = [];
  for (const [cIdx, ring] of [[468, [469, 470, 471, 472]], [473, [474, 475, 476, 477]]]) {
    const cx = pts[cIdx].x, cy = pts[cIdx].y;
    const r = Math.max(2.5, Math.hypot(pts[ring[0]].x - cx, pts[ring[0]].y - cy));
    const s = sampleDisk(data, c.width, c.height, cx, cy, r * 0.72, 0.28, 0.07);
    if (s) iris.push(s);
  }
  const eyeHsv = iris.length
    ? { h: median(iris.map(i => i.h)), s: median(iris.map(i => i.s)), v: median(iris.map(i => i.v)), n: Math.min(...iris.map(i => i.n)) }
    : null;
  const eyeKey = classifyEye(eyeHsv, { skinS, skinV });

  // --- диагностика в дамп (?autotest) — цифры на стол ---
  const eyeDebug = eyeHsv
    ? { h: +eyeHsv.h.toFixed(1), s: +eyeHsv.s.toFixed(3), v: +eyeHsv.v.toFixed(3),
        effS: +(eyeHsv.s - 0.55 * Math.min(skinS, 0.60)).toFixed(3),
        relV: +(eyeHsv.v - skinV).toFixed(3),
        skinS: +skinS.toFixed(3), skinV: +skinV.toFixed(3), n: eyeHsv.n }
    : null;

  /* ---------- волосы: сканирующіе полосы надъ лбомъ ----------
     Полосу выбираем по ТЕКСТУРѢ (std яркости): пряди дают рельефъ,
     кожа и стена гладки. Цвет потом читаем у победившей полосы. */
  const fx = pts[10].x, fy = pts[10].y;
  const hw = bizyg * 0.38, hh = bizyg * 0.42;
  let best = null;   // { hsv, stdV, yTop }
  for (const [d0, d1] of [[0.34, 0.10], [0.62, 0.34], [0.92, 0.62]]) {
    const yTop = Math.round(fy - hh * d0), yBot = Math.round(fy - hh * d1);
    if (yTop < 2) break;                       // полоса вышла за кадр — глубже не идём
    const px = [];
    const x0 = Math.max(0, Math.floor(fx - hw)), x1 = Math.min(c.width - 1, Math.ceil(fx + hw));
    for (let y = yTop; y <= yBot; y++)
      for (let x = x0; x <= x1; x++) {
        const i = (y * c.width + x) * 4;
        const p = rgb2hsv(data[i], data[i + 1], data[i + 2]);
        if (p.v > 0.93 && p.s < 0.08) continue;          // блик/окно
        px.push(p);
      }
    if (px.length < 300) continue;
    const vs = px.map(p => p.v);
    const mv = vs.reduce((a, b) => a + b, 0) / vs.length;
    const stdV = Math.sqrt(vs.reduce((a, b) => a + (b - mv) * (b - mv), 0) / vs.length);
    const hsv = { h: median(px.map(p => p.h)), s: median(px.map(p => p.s)), v: median(vs), n: px.length };
    if (!best || stdV > best.stdV) best = { hsv, stdV, yTop };
  }
  const hairHsv = best && best.stdV >= 0.08 ? best.hsv : null;   // ниже порога — гладь, не волосы
  const hairKey = hairHsv ? classifyHair(hairHsv) : "unknown";
  const hairDebug = best
    ? { h: +(best.hsv?.h ?? 0).toFixed(1), s: +(best.hsv?.s ?? 0).toFixed(3), v: +(best.hsv?.v ?? 0).toFixed(3),
        stdV: +best.stdV.toFixed(3), n: best.hsv?.n ?? 0, stripY: best.yTop }
    : null;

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
  const hairCy = best ? Math.round((best.yTop + (fy - hh * 0.10)) / 2) : Math.round(fy - hh * 0.3);
  const hairSw = swatch(Math.round(fx), hairCy, Math.round(bizyg * 0.05) + 4);

  return { eyeKey, hairKey, eyeSwatch: eyeSw, hairSwatch: hairSw, debug: { eyeHsv: eyeDebug, hairHsv: hairDebug } };
}
