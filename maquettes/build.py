#!/usr/bin/env python3
"""Assemble la maquette en un seul fichier autonome : maquettes/prototype.html.

Les polices, le logo et le QR code sont intégrés en base64 : le fichier
s'ouvre tel quel sur téléphone, tablette ou ordinateur, sans connexion.
Usage : python3 maquettes/build.py
"""
import base64
import json
import pathlib

ICI = pathlib.Path(__file__).resolve().parent
SRC = ICI / "src"


def data_uri(chemin: pathlib.Path, mime: str) -> str:
    return f"data:{mime};base64," + base64.b64encode(chemin.read_bytes()).decode()


def main() -> None:
    css = (SRC / "styles.css").read_text(encoding="utf-8")
    for police in (SRC / "fonts").glob("*.woff2"):
        css = css.replace(f'url("fonts/{police.name}")', f'url("{data_uri(police, "font/woff2")}")')

    logo = data_uri(SRC / "assets" / "logo-comite.webp", "image/webp")
    qr = (SRC / "assets" / "qr-demo.svg").read_text(encoding="utf-8").replace(
        "<svg ", '<svg aria-hidden="true" focusable="false" ', 1)

    js = f"const LOGO = {json.dumps(logo)};\nconst QR_SVG = {json.dumps(qr)};\n"
    for nom in ("data.js", "illus.js", "pages.js", "app.js"):
        js += f"\n/* ---- {nom} ---- */\n" + (SRC / nom).read_text(encoding="utf-8")

    page = (SRC / "index.html").read_text(encoding="utf-8")
    page = page.replace("/*__CSS__*/", css).replace("/*__JS__*/", js.replace("</script", "<\\/script"))
    sortie = ICI / "prototype.html"
    sortie.write_text(page, encoding="utf-8")
    print(f"{sortie} ({sortie.stat().st_size // 1024} Ko)")


if __name__ == "__main__":
    main()
