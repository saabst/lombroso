/* ================================================================
   ДѢЛО ДНЯ — знаменитости изъ общаго достоянія (Wikimedia Commons)
================================================================ */
import { t, bi } from "./i18n.js";
import { $ } from "./utils.js";
import { analyzeBitmap } from "./analyze.js";
import { state } from "./state.js";

const GALLERY = [
  { name: { old: "Левъ Николаевичъ Толстой",       ru: "Лев Николаевич Толстой" },       file: "Ilya Efimovich Repin (1844-1930) - Portrait of Leo Tolstoy (1887).jpg" },
  { name: { old: "Федоръ Михайловичъ Достоевскій", ru: "Фёдор Михайлович Достоевский" }, file: "Dostoevsky 1872.jpg" },
  { name: { old: "Антонъ Павловичъ Чеховъ",        ru: "Антон Павлович Чехов" },         file: "Anton Chekhov 1889.jpg" },
  { name: { old: "Фридрихъ Ницше",                 ru: "Фридрих Ницше" },                file: "Nietzsche187a.jpg" },
  { name: { old: "Альбертъ Эйнштейнъ",             ru: "Альберт Эйнштейн" },             file: "Albert_Einstein_Head.jpg" },
  { name: { old: "проф. Чезаре Ломброзо (самъ)",   ru: "проф. Чезаре Ломброзо (сам)" },  file: "Cesare Lombroso. Photogravure. Wellcome V0026740 (cropped).jpg" },
];

$("btn-gallery").addEventListener("click", () => {
  const pool = [...GALLERY];
  loadGalleryFace(pool[Math.floor(Math.random() * pool.length)], pool);
});

function loadGalleryFace(pick, pool) {
  const url = "https://commons.wikimedia.org/wiki/Special:FilePath/" +
    encodeURIComponent(pick.file) + "?width=800";
  const img = new Image();
  img.crossOrigin = "anonymous";   // чтобы canvas не испачкался
  img.onload = () => {
    state.subjectName = bi(pick.name);
    $("upload-err").style.display = "none";
    analyzeBitmap(img);
  };
  img.onerror = () => {
    const rest = pool.filter(x => x.file !== pick.file);
    if (!rest.length) return showGalleryError(t("err_gallery"));
    loadGalleryFace(rest[Math.floor(Math.random() * rest.length)], rest);
  };
  img.src = url;
}

function showGalleryError(msg) {
  const el = $("upload-err");
  el.textContent = msg;
  el.style.display = "block";
}
