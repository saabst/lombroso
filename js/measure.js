/* ================================================================
   АНТРОПОМЕТРІЯ — 9 измѣреній
================================================================ */
import { dist, ramp } from "./utils.js";

export function measure(p, W, H) {
  // --- I. лицевой указатель ---
  // (10 — верх meshes у линии волос, поэтому норма здесь ~122–130, а не классические 85–95)
  const fi = dist(p,10,152) / dist(p,234,454) * 100;
  const sFi = Math.max(ramp(fi, 128, 142) * 100, ramp(124, 124, 112) * 50);
  const fiBand = fi > 130 ? "fi_high" : fi < 122 ? "fi_low" : "fi_mid";

  // --- II. массивность челюсти ---
  const jaw = dist(p,172,397) / dist(p,234,454) * 100;
  const sJaw = ramp(jaw, 78, 92) * 100;
  const jawBand = jaw > 84 ? "jaw_high" : jaw < 74 ? "jaw_low" : "jaw_mid";

  // --- III. скулы ---
  const cheek = dist(p,234,454) / dist(p,10,152) * 100;
  const sCheek = ramp(cheek, 86, 100) * 100;
  const cheekBand = cheek > 90 ? "cheek_hi" : "cheek_mi";

  // --- IV. посадка глаз ---
  const ic = dist(p,133,362);
  const ew = (dist(p,33,133) + dist(p,362,263)) / 2;
  const eyeR = ic / ew;
  const sEye = Math.max(ramp(eyeR, 1.12, 1.32) * 100, ramp(0.88, 0.78, 0.88) * 45);
  const eyeBand = eyeR > 1.12 ? "eye_wide" : eyeR < 0.88 ? "eye_clse" : "eye_norm";

  // --- V. наклон глазныхъ щелей ---
  const tiltL = Math.atan2(p[133].y - p[33].y, Math.abs(p[33].x - p[133].x)) * 180 / Math.PI;
  const tiltR = Math.atan2(p[362].y - p[263].y, Math.abs(p[263].x - p[362].x)) * 180 / Math.PI;
  const tilt = (tiltL + tiltR) / 2;   // >0 — внешніе углы выше
  const sTilt = Math.max(ramp(-tilt, -1, -8) * 100, ramp(tilt, 10, 20) * 60);
  const tiltBand = tilt < -1 ? "tilt_dn" : tilt > 10 ? "tilt_up" : "tilt_nm";

  // --- VI. нос ---
  const nw = dist(p,129,358), nl = dist(p,168,2);
  const noseIdx = nw / nl * 100;
  const sNose = ramp(noseIdx, 74, 92) * 100;
  const noseBand = noseIdx > 78 ? "nose_wd" : noseIdx < 62 ? "nose_th" : "nose_nm";

  // --- VII. губы ---
  const lipH = (dist(p,0,17) - dist(p,13,14)) / dist(p,10,152) * 100;
  // калибровка по замерам реальных портретов: типичный диапазон 7.5–10,
  // у тонкогубого Эйнштейна 7.7, у самого полного из архива (Ломброзо) 9.6
  const sLips = ramp((10 - lipH), 0, 4.0) * 100;   // тонкіе губы — выше баллъ
  const lipsBand = lipH < 8.0 ? "lips_th" : lipH > 10.0 ? "lips_fl" : "lips_nm";

  // --- VIII. лобъ ---
  const fr = dist(p,10,168) / dist(p,168,152);
  const sFore = ramp(0.40, 0.40, 0.30) * 100;
  const foreBand = fr < 0.36 ? "fore_lo" : fr > 0.46 ? "fore_hi" : "fore_md";

  // --- IX. асимметрія ---
  const mx = (p[168].x + p[152].x) / 2;
  const pairs = [[33,263],[61,291],[129,358],[105,334],[172,397]];
  const bizyg = dist(p,234,454);
  let asym = 0;
  for (const [l, r] of pairs) {
    const dl = Math.abs(mx - p[l].x), dr = Math.abs(p[r].x - mx);
    asym += Math.abs(dl - dr);
  }
  asym = asym / (pairs.length * bizyg) * 100;   // % от ширины лица — устойчиво к повороту
  const sAsym = ramp(asym, 2, 6) * 100;
  const asymBand = asym > 5 ? "asym_hi" : asym < 2 ? "asym_lo" : "asym_md";

  const metrics = [
    { roman:"I",   id:"fi",    valueStr: fi.toFixed(1),                       score:sFi,   band:fiBand },
    { roman:"II",  id:"jaw",   valueStr: jaw.toFixed(1),                      score:sJaw,  band:jawBand },
    { roman:"III", id:"cheek", valueStr: cheek.toFixed(1),                    score:sCheek,band:cheekBand },
    { roman:"IV",  id:"eye",   valueStr: eyeR.toFixed(2),                     score:sEye,  band:eyeBand },
    { roman:"V",   id:"tilt",  valueStr: (tilt>0?"+":"")+tilt.toFixed(1)+"°", score:sTilt, band:tiltBand },
    { roman:"VI",  id:"nose",  valueStr: noseIdx.toFixed(1),                  score:sNose, band:noseBand },
    { roman:"VII", id:"lips",  valueStr: lipH.toFixed(2)+"%",                 score:sLips, band:lipsBand },
    { roman:"VIII",id:"fore",  valueStr: fr.toFixed(2),                       score:sFore, band:foreBand },
    { roman:"IX",  id:"asym",  valueStr: asym.toFixed(1)+"%",                 score:sAsym, band:asymBand },
  ];

  // --- сводный индекс и тип ---
  const w = [1.0, 1.25, 0.6, 0.9, 0.9, 0.8, 0.7, 0.6, 1.1];
  const index = metrics.reduce((s, m, i) => s + m.score * w[i], 0) / w.reduce((a,b)=>a+b,0);

  const tMurder = 0.55*sJaw + 0.25*sAsym + 0.20*sCheek;
  const tThief  = 0.45*sFi  + 0.30*sEye + 0.25*sTilt;
  const tSwind  = 0.40*sNose + 0.35*sLips + 0.25*sTilt;
  const tVagab  = 0.55*sFore + 0.45*sAsym;

  let type;
  if (index < 28) {
    type = "saint";
  } else {
    const scores = { murder:tMurder, thief:tThief, swind:tSwind, vagab:tVagab };
    type = Object.entries(scores).sort((a,b)=>b[1]-a[1])[0][0];
  }

  return { metrics, index, typeKey: type, pts: p, W, H };
}
