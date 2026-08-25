#!/usr/bin/env python3
"""Сборка автономного файла dist/lombroso.html.

Склеивает ES-модули из js/ в один инлайновый <script type="module">,
вшивает стили и портреты «Дела дня» (base64). Результат открывается
двойным кликом по файлу (file://), без сервера.

Запуск: python3 scripts/build.py
"""
import base64
import re
import pathlib

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "lombroso.html"          # автономная сборка в корне проекта

# порядок склейки = порядок зависимостей
MODULES = [
    "i18n", "utils", "state", "landmarks", "measure", "color",
    "typology", "planche", "results", "analyze", "camera", "gallery",
    "validate", "app",
]


def strip_module_syntax(src: str) -> tuple[str, list[str]]:
    """Убирает локальные импорты и export-, внешние (CDN) импорты возвращает."""
    cdn: list[str] = []

    # внешний импорт (https) — сохранить целиком
    def hoist(m):
        cdn.append(m.group(0))
        return ""
    src = re.sub(r'import\s*\{[^}]*\}\s*from\s*"https://[^"]+"\s*;', hoist, src)

    # локальные импорты — выкинуть (в т.ч. многострочные и сайд-эффектные)
    src = re.sub(r'import\s+[^;]*?\.js"\s*;', "", src, flags=re.S)
    src = re.sub(r'import\s*"[^"]*"\s*;', "", src)

    # экспорты — превратить в обычные объявления
    src = re.sub(r"(?m)^(\s*)export\s+", r"\1", src)

    return src, cdn


def gallery_data_uris() -> dict[str, str]:
    d = {}
    gdir = ROOT / "assets" / "gallery"
    for f in sorted(gdir.glob("*.jpg")):
        b64 = base64.b64encode(f.read_bytes()).decode()
        d[f.name] = f"data:image/jpeg;base64,{b64}"
    return d


def main():
    html = (ROOT / "index.html").read_text(encoding="utf-8")

    # --- стили внутрь ---
    css = (ROOT / "css" / "style.css").read_text(encoding="utf-8")
    html = html.replace(
        '<link rel="stylesheet" href="css/style.css">',
        f"<style>\n{css}\n</style>",
    )
    assert "<style>" in html, "стили не вшились"

    # --- модули ---
    cdn_all: list[str] = []
    parts = []
    for name in MODULES:
        code, cdn = strip_module_syntax(
            (ROOT / "js" / f"{name}.js").read_text(encoding="utf-8"))
        parts.append(f"/* ======== js/{name}.js ======== */\n{code}")
        cdn_all.extend(cdn)

    assert len(cdn_all) == 1, f"ожидался один CDN-импорт, найдено {len(cdn_all)}"

    # --- портреты галереи как data-URI ---
    data = gallery_data_uris()
    items = ",\n".join(f'  "{k}": "{v}"' for k, v in data.items())
    gallery_const = f"const GALLERY_B64 = {{\n{items}\n}};\n"

    bundle = "\n\n".join([cdn_all[0], gallery_const] + parts)
    script = f'<script type="module">\n{bundle}\n</script>'
    html = html.replace('<script type="module" src="js/app.js"></script>', script)
    assert 'src="js/' not in html, "остались несобранные модули"

    # подмена пути к картинке: data-URI если есть, иначе файл рядом
    html = html.replace(
        '? new URL("assets/gallery/" + pick.img, document.baseURI).href',
        '? (GALLERY_B64[pick.img] || new URL("assets/gallery/" + pick.img, document.baseURI).href)',
    )

    OUT.parent.mkdir(exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    size = OUT.stat().st_size
    print(f"OK: {OUT.relative_to(ROOT)} ({size / 1024:.0f} КБ)")


if __name__ == "__main__":
    main()
