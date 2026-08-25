/* ================================================================
   АНТРОПОМЕТРІЯ — измѣренія I…XIII
   I   fi    лицевой указатель        VII lips  губы
   II  jaw   массивность челюсти      VIII fore лоб
   III cheek скулы                    IX  asym  асимметрия
   IV  eye   посадка глаз             X   brow  синофриз (разрыв бровей)
   V   tilt  наклон глазных щелей     XI  noseax искривление носовой оси
   VI  nose  носовой указатель         XII chin  выступание подбородка (z)
                                  XIII ridge надбровные дуги (z)
   Кандидаты, не вошедшіе въ протокол после гейта валидации,
   остаются въ raw — стендъ ?validate решает их судьбу.
   Все измѣренія возвращаются въ raw (числа) + metrics (со скорингом).
================================================================ */
import { dist, ramp } from "./utils.js";

export function measure(p, W, H) {
  const bizyg = dist(p, 234, 454);            // ширина лица (базовая нормировка)

  // --- I. лицевой указатель ---
  // (10 — верх meshes у линии волос, поэтому норма здесь ~122–130, а не классические 85–95)
  const fi = dist(p, 10, 152) / bizyg * 100;
  const sFi = Math.max(ramp(fi, 128, 142) * 100, ramp(124, 124, 112) * 50);
  const fiBand = fi > 130 ? "fi_high" : fi < 122 ? "fi_low" : "fi_mid";

  // --- II. массивность челюсти ---
  const jaw = dist(p, 172, 397) / bizyg * 100;
  const sJaw = ramp(jaw, 78, 92) * 100;
  const jawBand = jaw > 84 ? "jaw_high" : jaw < 74 ? "jaw_low" : "jaw_mid";

  // --- III. скулы ---
  const cheek = bizyg / dist(p, 10, 152) * 100;
  const sCheek = ramp(cheek, 86, 100) * 100;
  const cheekBand = cheek > 90 ? "cheek_hi" : "cheek_mi";

  // --- IV. посадка глаз ---
  const ic = dist(p, 133, 362);
  const ew = (dist(p, 33, 133) + dist(p, 362, 263)) / 2;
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
  const nw = dist(p, 129, 358), nl = dist(p, 168, 2);
  const noseIdx = nw / nl * 100;
  const sNose = ramp(noseIdx, 74, 92) * 100;
  const noseBand = noseIdx > 78 ? "nose_wd" : noseIdx < 62 ? "nose_th" : "nose_nm";

  // --- VII. губы ---
  const lipH = (dist(p, 0, 17) - dist(p, 13, 14)) / dist(p, 10, 152) * 100;
  // калибровка по замерам реальных портретов: типичный диапазон 7.5–10,
  // у тонкогубого Эйнштейна 7.7, у самого полного из архива (Ломброзо) 9.6
  const sLips = ramp((10 - lipH), 0, 4.0) * 100;   // тонкіе губы — выше баллъ
  const lipsBand = lipH < 8.0 ? "lips_th" : lipH > 10.0 ? "lips_fl" : "lips_nm";
  // полнота губ отдельным сигналом — для «преступника по страсти»
  const lipsFull = ramp(lipH, 8.2, 11.0);

  // --- VIII. лобъ ---
  const fr = dist(p, 10, 168) / dist(p, 168, 152);
  const sFore = ramp(0.40, 0.40, 0.30) * 100;
  const foreBand = fr < 0.36 ? "fore_lo" : fr > 0.46 ? "fore_hi" : "fore_md";

  // --- IX. асимметрія ---
  const mx = (p[168].x + p[152].x) / 2;
  const pairs = [[33, 263], [61, 291], [129, 358], [105, 334], [172, 397]];
  let asym = 0;
  for (const [l, r] of pairs) {
    const dl = Math.abs(mx - p[l].x), dr = Math.abs(p[r].x - mx);
    asym += Math.abs(dl - dr);
  }
  asym = asym / (pairs.length * bizyg) * 100;   // % от ширины лица — устойчиво к повороту
  const sAsym = ramp(asym, 2, 6) * 100;
  const asymBand = asym > 5 ? "asym_hi" : asym < 2 ? "asym_lo" : "asym_md";

  /* ================= НОВЫЕ КАНДИДАТЫ ================= */

  // --- X. синофриз — разрыв между внутренними концами бровей (107↔336),
  //     нормировка на ширину глазной щели. Мало — сросшиеся брови (стигмат). ---
  const browIdx = dist(p, 107, 336) / ew;
  // калибровка по гейту: медиана выборки ~1.0–1.2 ew (разрыв ≈ межглазничному);
  // истинный синофриз — заметно ниже
  const sBrow = Math.max(
    ramp(browIdx, 0.75, 0.40) * 100,          // сходящіеся брови — главный сигналь
    ramp(browIdx, 1.55, 1.85) * 30            // чрезвычайно широкий разрывъ — слабый
  );
  const browBand = browIdx < 0.60 ? "brow_syn" : browIdx > 1.45 ? "brow_wd" : "brow_md";

  // --- XI. искривленіе носовой оси: угол между осью носа (168→4)
  //     и лицевой осью (10→152). «Сломанный носъ» физиогномическихъ таблиц.
  //     Мѣра xy — чувствительна къ рысканью: при поворотѣ головы ставимъ «н/д». ---
  const nax = { x: p[4].x - p[168].x, y: p[4].y - p[168].y };
  const fax = { x: (p[10].x + p[152].x) / 2 - p[168].x, y: (p[10].y + p[152].y) / 2 - p[168].y };
  const noseDevDeg = Math.abs(Math.atan2(
    nax.x * fax.y - nax.y * fax.x,
    nax.x * fax.x + nax.y * fax.y
  )) * 180 / Math.PI;
  // прокси рысканья: разница глубин трагионов (234/454). Анфас ≈ 0.
  const yawProxy = Math.abs(p[234].z - p[454].z) / bizyg * 100;
  const yawed = yawProxy > 2.0;
  const sNoseDev = yawed ? 0 : ramp(noseDevDeg, 3.0, 8.0) * 100;
  const noseDevBand = yawed ? "ndev_na"
    : noseDevDeg > 5.0 ? "ndev_hi" : noseDevDeg < 2.5 ? "ndev_lo" : "ndev_md";

  // --- XII. выступаніе подбородка по z-глубинѣ (z уже переведена в пикселы):
  //     сравниваемъ глубину подбородка (175) съ плоскостью рта (61,291).
  //     Больше 0 — подбородок ближе къ камерѣ (выступаетъ). ---
  const zMouth = (p[61].z + p[291].z) / 2;
  const chinIdx = (zMouth - p[175].z) / bizyg * 100;
  const sChin = ramp(chinIdx, 2.5, 6.0) * 100;
  const chinBand = chinIdx > 4.2 ? "chin_pr" : chinIdx < 0.8 ? "chin_rec" : "chin_nm";

  // --- XIII. надбровныя дуги по z: глабелла (9) ближе лба (10) — дуга выражена ---
  const ridgeIdx = (p[10].z - p[9].z) / bizyg * 100;
  const sRidge = ramp(ridgeIdx, 1.5, 4.5) * 100;
  const ridgeBand = ridgeIdx > 3.0 ? "ridge_hi" : ridgeIdx < 1.2 ? "ridge_lo" : "ridge_md";

  // --- XIV (вне протокола, только для гейта): оттопыренность ушей по z —
  //     ухо (93/323) ближе трагиона (234/454) — торчит. Ожидаемо слабый кандидат. ---
  const earIdx = ((p[234].z + p[454].z) / 2 - (p[93].z + p[323].z) / 2) / bizyg * 100;

  // все скоры отдельно от протокола — типология должна работать
  // даже после того, как гейт вычеркнет кандидата из списка метрик
  const SCORES = {
    fi: sFi, jaw: sJaw, cheek: sCheek, eye: sEye, tilt: sTilt,
    nose: sNose, lips: sLips, fore: sFore, asym: sAsym,
    brow: sBrow, noseax: sNoseDev, chin: sChin, ridge: sRidge,
  };

  const raw = {
    fi, jaw, cheek, eyeR, tilt, noseIdx, lipH, fr, asym,
    browIdx, noseDevDeg, chinIdx, ridgeIdx, earIdx, yawProxy,
  };

  // ================= ПРОТОКОЛЬНЫЙ СПИСОК =================
  // Порядок задаёт римскую нумерацию планшета. Состав утверждается
  // по итогам гейта ?validate (см. validate.js) — сюда входят только
  // признаки, прошедшія порог устойчивости.
  const PROTOCOL = [
    { roman: "I",     id: "fi",      valueStr: fi.toFixed(1),                          score: sFi,     band: fiBand },
    { roman: "II",    id: "jaw",     valueStr: jaw.toFixed(1),                         score: sJaw,    band: jawBand },
    { roman: "III",   id: "cheek",   valueStr: cheek.toFixed(1),                       score: sCheek,  band: cheekBand },
    { roman: "IV",    id: "eye",     valueStr: eyeR.toFixed(2),                        score: sEye,    band: eyeBand },
    { roman: "V",     id: "tilt",    valueStr: (tilt > 0 ? "+" : "") + tilt.toFixed(1) + "°", score: sTilt, band: tiltBand },
    { roman: "VI",    id: "nose",    valueStr: noseIdx.toFixed(1),                     score: sNose,   band: noseBand },
    { roman: "VII",   id: "lips",    valueStr: lipH.toFixed(2) + "%",                  score: sLips,   band: lipsBand },
    { roman: "VIII",  id: "fore",    valueStr: fr.toFixed(2),                          score: sFore,   band: foreBand },
    { roman: "IX",    id: "asym",    valueStr: asym.toFixed(1) + "%",                  score: sAsym,   band: asymBand },
    { roman: "X",     id: "brow",    valueStr: browIdx.toFixed(2),                     score: sBrow,   band: browBand },
    { roman: "XI",    id: "noseax",  valueStr: yawed ? "н/д" : noseDevDeg.toFixed(1) + "°", score: sNoseDev, band: noseDevBand },
    { roman: "XII",   id: "chin",    valueStr: chinIdx.toFixed(1),                     score: sChin,   band: chinBand },
    { roman: "XIII",  id: "ridge",   valueStr: ridgeIdx.toFixed(1),                    score: sRidge,  band: ridgeBand },
  ];

  // --- сводный индекс и веса (вес = вклад метрики въ атавизмъ по значимости) ---
  const w = [1.0, 1.25, 0.6, 0.9, 0.9, 0.8, 0.7, 0.6, 1.1, 0.75, 0.65, 0.7, 0.65];
  const index = PROTOCOL.reduce((s, m, i) => s + m.score * w[i], 0) / w.reduce((a, b) => a + b, 0);

  return { metrics: PROTOCOL, index, raw, scores: SCORES, pts: p, W, H };
}
