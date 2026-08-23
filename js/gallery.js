/* ================================================================
   ДѢЛО ДНЯ — знаменитости изъ общаго достоянія
   Портреты лежат локально (assets/gallery) — мгновенно и офлайн;
   при их отсутствии аппарат обращается к Wikimedia Commons.
================================================================ */
import { t } from "./i18n.js";
import { $ } from "./utils.js";
import { analyzeBitmap } from "./analyze.js";
import { state } from "./state.js";

const GALLERY = [
  { name: { old: "Левъ Николаевичъ Толстой",       ru: "Лев Николаевич Толстой" },
    img: "tolstoy.jpg",    file: "Ilya Efimovich Repin (1844-1930) - Portrait of Leo Tolstoy (1887).jpg" },
  { name: { old: "Федоръ Михайловичъ Достоевскій", ru: "Фёдор Михайлович Достоевский" },
    img: "dostoevsky.jpg", file: "Dostoevsky 1872.jpg" },
  { name: { old: "Антонъ Павловичъ Чеховъ",        ru: "Антон Павлович Чехов" },
    img: "chekhov.jpg",    file: "Anton Chekhov 1889.jpg" },
  { name: { old: "Фридрихъ Ницше",                 ru: "Фридрих Ницше" },
    img: "nietzsche.jpg",  file: "Nietzsche187a.jpg" },
  { name: { old: "Альбертъ Эйнштейнъ",             ru: "Альберт Эйнштейн" },
    img: "einstein.jpg",   file: "Albert_Einstein_Head.jpg" },
  { name: { old: "проф. Чезаре Ломброзо (самъ)",   ru: "проф. Чезаре Ломброзо (сам)" },
    img: "lombroso.jpg",   file: "Cesare Lombroso. Photogravure. Wellcome V0026740 (cropped).jpg" },
];

$("btn-gallery").addEventListener("click", () => {
  const pool = [...GALLERY];
  loadGalleryFace(pool[Math.floor(Math.random() * pool.length)], pool);
});

function showGalleryError(msg) {
  const el = $("upload-err");
  el.textContent = msg;
  el.style.display = "block";
}

/** Пробует список источников по очереди; не удалось — берёт следующую персону. */
function loadGalleryFace(pick, pool, sources = ["local", "remote"]) {
  const [kind, ...rest] = sources;

  const tryNextSource = () => {
    if (!rest.length) return tryNextPortrait();
    loadGalleryFace(pick, pool, rest);
  };
  const tryNextPortrait = () => {
    const others = pool.filter(x => x.img !== pick.img);
    if (!others.length) return showGalleryError(t("err_gallery"));
    loadGalleryFace(others[Math.floor(Math.random() * others.length)], others);
  };

  const url = kind === "local"
    ? new URL("assets/gallery/" + pick.img, document.baseURI).href
    : "https://commons.wikimedia.org/wiki/Special:FilePath/" +
      encodeURIComponent(pick.file) + "?width=800";

  const img = new Image();
  img.crossOrigin = "anonymous";   // чтобы canvas не испачкался
  img.onload = () => {
    state.subjectName = pick.name;   // объект {old, ru} — переводится при рендере
    $("upload-err").style.display = "none";
    analyzeBitmap(img);
  };
  img.onerror = tryNextSource;
  img.src = url;
}
