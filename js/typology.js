/* ================================================================
   ТИПОЛОГІЯ ПОЛНАЯ + конституціональный типъ (Кречмеръ)

   Типологія Ломброзо (реальные категории «Преступнаго человѣка»):
     nato        — прирождённый преступникъ
     pazzo       — помѣшанный преступникъ
     passione    — преступникъ по страсти
     occasio     — случайный (псевдо-) преступникъ
     criminaloid — привычный / криминалоидъ
     saint       — добропорядочный обыватель

   Веса сигналов задокументированы здесь же: театръ должен быть
   честным театромъ — читатель видит, из чего сложилась роза.
================================================================ */
import { ramp } from "./utils.js";

const SOFTMAX_T = 0.16;   // температура для НОРМИРОВАННЫХ активаций (∈[0,1])

// теоретические максимумы активаций — для нормировки розы
const AMAX = { nato: 5.00, pazzo: 3.95, passione: 2.20, occasio: 1.22, criminaloid: 1.65, saint: 1.45 };

export function buildTypology(report) {
  const r = report.raw;
  const idxN = report.index / 100;

  /* Линзы типологии — свои пороги поверх сырых значений,
     не зависят от калибровки протокольных скобок. */
  const jawH    = ramp(r.jaw, 79, 89);            // тяжёлая нижняя челюсть
  const cheekH  = ramp(r.cheek, 85, 96);          // широкіе скулы
  const asymMd  = ramp(r.asym, 3.5, 8);           // умеренная асимметрія
  const asymHi  = ramp(r.asym, 6, 11);            // выраженная асимметрія
  const fiHi    = ramp(r.fi, 129, 140);           // вытянутое лицо
  const browSyn = ramp((0.75 - r.browIdx), 0, 0.35); // сходящіеся брови
  const chinPr  = ramp(r.chinIdx, 2.5, 6);        // выступающій подбородокъ
  const devHi   = (r.yawProxy ?? 0) > 2.0 ? 0     // при рысканьи ось нечитаема
                    : ramp(r.noseDevDeg, 4, 9);   // кривая носовая ось
  const ridgeHi = ramp(r.ridgeIdx, 2.5, 5.5);     // тяжёлые надбровныя дуги
  const foreLo  = ramp((0.385 - r.fr), 0, 0.05);  // низкій лобъ
  const eyeAnom = Math.max(
    ramp(r.eyeR, 1.14, 1.32),                     // широко посажены
    ramp((0.88 - r.eyeR), 0, 0.12)                // близко посажены
  );
  const lipsFull = ramp(r.lipH, 8.4, 11.0);       // полныя губы
  const tiltUp   = ramp(r.tilt, 6, 16);           // приподнятыя щели

  // активации категорий (все сигналы ∈ [0,1])
  const A = {
    nato:
      1.15 * jawH + 0.90 * cheekH + 0.95 * asymMd +
      0.55 * browSyn + 0.65 * chinPr + 0.45 * devHi + 0.35 * fiHi,
    pazzo:
      1.35 * asymHi + 0.85 * foreLo + 0.70 * devHi +
      0.55 * ridgeHi + 0.50 * eyeAnom,
    passione:
      1.05 * lipsFull + 0.85 * tiltUp + 0.30 * ramp(r.cheek, 80, 90),
    occasio:
      1.20 * Math.pow(Math.max(0, 0.38 - idxN), 0.7) / 0.7 +
      0.35 * (1 - asymMd),
    criminaloid:
      0.75 * mean(Object.values(report.scores).map(v => v / 100)) +
      0.90 * (Object.values(report.scores).filter(v => v > 25 && v < 60).length / Object.keys(report.scores).length),
    saint:
      1.45 * Math.max(0, ramp(report.index, 34, 16)),
  };

  // нормировка активаций в [0,1] и софтмакс
  const keys = Object.keys(A);
  const ex = {};
  let sum = 0;
  for (const k of keys) { ex[k] = Math.exp((A[k] / AMAX[k]) / SOFTMAX_T); sum += ex[k]; }
  const shares = {};
  for (const k of keys) shares[k] = ex[k] / sum * 100;

  const order = keys.sort((a, b) => shares[b] - shares[a]);
  const key = order[0];

  // основаніе вердикта: топ-вклады сигналов победившей категории
  const W = {
    nato:       { jawH: 1.15, cheekH: 0.90, asymMd: 0.95, browSyn: 0.55, chinPr: 0.65, devHi: 0.45, fiHi: 0.35 },
    pazzo:      { asymHi: 1.35, foreLo: 0.85, devHi: 0.70, ridgeHi: 0.55, eyeAnom: 0.50 },
    passione:   { lipsFull: 1.05, tiltUp: 0.85, cheekSoft: 0.30 },
    occasio:    { lowAtav: 1.20, calmBuild: 0.35 },
    criminaloid:{ mildMany: 0.90, mildMean: 0.75 },
    saint:      { lowAtav: 1.45 },
  };
  const SIG = { jawH, cheekH, asymMd, asymHi, browSyn, chinPr, devHi, fiHi,
                ridgeHi, foreLo, eyeAnom, lipsFull, tiltUp,
                cheekSoft: ramp(r.cheek, 80, 90),
                lowAtav: Math.pow(Math.max(0, 0.38 - idxN), 0.7) / 0.7,
                mildMany: Object.values(report.scores).filter(v => v > 25 && v < 60).length / Object.keys(report.scores).length,
                mildMean: mean(Object.values(report.scores).map(v => v / 100)),
                calmBuild: 1 - asymMd };
  const drivers = Object.entries(W[key])
    .map(([sig, w]) => ({ sig, w: +(w * (SIG[sig] ?? 0)).toFixed(3) }))
    .sort((a, b) => b.w - a.w)
    .slice(0, 3);

  return { shares, order, key, drivers };
}

function mean(a) { return a.reduce((x, y) => x + y, 0) / a.length; }

/* ---------------- Кречмеръ ---------------- */
// fi — лицевой указатель, jaw — массивность челюсти, cheek — скулы,
// lipH — полнота губ (%), asym — асимметрия (%).
export function buildConstitution(report) {
  const r = report.raw;
  const asth =
    0.95 * ramp(r.fi, 126, 140) +
    0.80 * ramp((9.4 - r.lipH), 0, 2.4) +
    0.35 * ramp((74 - r.noseIdx), 0, 10);
  const athl =
    0.95 * ramp(r.jaw, 76, 89) +
    0.70 * ramp(r.cheek, 86, 97) +
    0.30 * ramp(r.fi, 118, 128);
  const pykn =
    0.95 * ramp((130 - r.fi), 0, 12) +
    0.80 * ramp(r.lipH, 8.4, 10.6) +
    0.35 * ramp(r.noseIdx, 72, 84);
  const dyspl =
    0.90 * ramp(r.asym, 4, 7.5) +
    0.55 * spread(Object.values(report.metrics.map(m => m.score)));
  const A = { asth, athl, pykn, dyspl };
  const key = Object.entries(A).sort((a, b) => b[1] - a[1])[0][0];
  return { key };
}

function spread(a) {
  const mx = Math.max(...a), mn = Math.min(...a);
  return (mx - mn) / 100;
}
