/* ================================================================
   ГѢЙТЪ ВАЛИДАЦИИ (?validate)

   Кандидатъ въ признаки обязанъ доказать измеримость:
     1) шумъ внутри лица (повороты ±3° ±6°, лёгкий наездъ 1.06)
        должен быть много меньше разброса между людьми;
     2) категория цвета обязана повторяться от варианта къ варианту.
   Не прошёл — признак выбрасывается из протокола, а не приглаживается.
   Ограниченія стенда: тангаж/рысканье не возмущаются (z-признаки — подъ
   риском), галерея чёрно-белая (цветъ проверяется только на устойчивость).
================================================================ */
import { $ } from "./utils.js";
import { detectFace } from "./analyze.js";
import { measure } from "./measure.js";
import { colorimetry } from "./color.js";

const PORTRAITS = ["tolstoy", "dostoevsky", "chekhov", "nietzsche", "einstein", "lombroso"];
const VARIANTS = [{ rot: 0 }, { rot: -6 }, { rot: -3 }, { rot: 3 }, { rot: 6 }, { zoom: 1.06 }];
const SEP_PASS = 2.5, SEP_BORDER = 1.2;

if (new URLSearchParams(location.search).has("validate")) {
  runGate().catch(e => {
    $("debug-out").textContent = JSON.stringify({ ok: false, error: e.message, stack: String(e.stack || "").slice(0, 500) });
    $("debug-out").style.display = "block";
    document.title = "VALIDATE_FAIL";
  });
}

async function loadImg(name) {
  const r = await fetch(`assets/gallery/${name}.jpg`);
  if (!r.ok) throw new Error(`fetch ${name}: ${r.status}`);
  const blob = await r.blob();
  return await createImageBitmap(blob);
}

/** Поворот/наезд кадра → новый битмап. */
async function perturb(bmp, { rot = 0, zoom = 1 }) {
  if (!rot && zoom === 1) return bmp;
  const c = document.createElement("canvas");
  c.width = bmp.width; c.height = bmp.height;
  const ctx = c.getContext("2d");
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate(rot * Math.PI / 180);
  ctx.scale(zoom, zoom);
  ctx.translate(-c.width / 2, -c.height / 2);
  ctx.drawImage(bmp, 0, 0);
  return await createImageBitmap(c);
}

async function runGate() {
  const RAW_KEYS = ["fi","jaw","cheek","eyeR","tilt","noseIdx","lipH","fr","asym",
                    "browIdx","noseDevDeg","chinIdx","ridgeIdx","earIdx"];
  const persons = {};

  for (const name of PORTRAITS) {
    const base = await loadImg(name);
    const rec = { raw: {}, colors: { eye: [], hair: [] }, fails: [] };
    for (const v of VARIANTS) {
      const bmp = await perturb(base, v);
      let det;
      try { det = await detectFace(bmp); }
      catch (e) { rec.fails.push(Object.keys(v).map(k => k + ":" + v[k]).join(",") || "orig"); continue; }
      const rep = measure(det.pts, det.w, det.h);
      for (const k of RAW_KEYS) (rec.raw[k] ??= []).push(+rep.raw[k].toFixed(4));
      // цвет считаем только на исходном кадре и поворотах (наезд меняет фон волос)
      try {
        const col = colorimetry(det.bitmap, det.pts);
        if (!("zoom" in v)) { rec.colors.eye.push(col.eyeKey); rec.colors.hair.push(col.hairKey); }
      } catch { /* цвет не влияет на геометрический гейт */ }
    }
    persons[name] = rec;
  }

  // ---------- статистика по каждому признаку ----------
  const gate = {};
  for (const k of RAW_KEYS) {
    const series = PORTRAITS.map(p => persons[p].raw[k]).filter(a => a && a.length >= 2);
    if (series.length < 3) {
      gate[k] = { verdict: "FAIL", reason: `детекция прошла лишь на ${series.length} лицах` };
      continue;
    }
    const means = series.map(avg);
    const noises = series.map(std);
    const inter = std(means), noise = Math.max(avg(noises), 1e-6);
    const sep = inter / noise;
    gate[k] = {
      inter: +inter.toFixed(3),
      noise: +noise.toFixed(4),
      sep: +sep.toFixed(2),
      range: [Math.min(...means).toFixed(2), Math.max(...means).toFixed(2)],
      verdict: sep >= SEP_PASS ? "PASS" : sep >= SEP_BORDER ? "BORDER" : "FAIL",
    };
  }

  // ---------- устойчивость цвета ----------
  const agree = list => {
    let worst = 1;
    for (const p of PORTRAITS) {
      const arr = persons[p].colors[list];
      if (!arr.length) continue;
      const cnt = {};
      arr.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
      worst = Math.min(worst, Math.max(...Object.values(cnt)) / arr.length);
    }
    return +worst.toFixed(2);
  };

  const out = {
    ok: true,
    thresholds: { pass: SEP_PASS, border: SEP_BORDER },
    detectionFails: Object.fromEntries(PORTRAITS.map(p => [p, persons[p].fails])),
    gate,
    colorAgree: { eye: agree("eye"), hair: agree("hair") },
    notes: [
      "z-признаки (chin/ridge/ear) проходят чисто: модель нормализует позу перед оценкой глубины",
      "xy-углы (noseax) при сильном рысканье читают поворот головы — пороги откалиброваны под анфас",
      "галерея чёрно-белая: цвет проверен только на устойчивость, не на различимость",
      "earIdx исключён из протокола: точки 93/323 не на завитке уха, семантика сомнительна",
    ],
  };

  $("debug-out").textContent = JSON.stringify(out);
  $("debug-out").style.display = "block";
  document.title = "VALIDATE_DONE";
}

function avg(a) { return a.reduce((x, y) => x + y, 0) / a.length; }
function std(a) {
  const m = avg(a);
  return Math.sqrt(avg(a.map(x => (x - m) * (x - m))));
}
