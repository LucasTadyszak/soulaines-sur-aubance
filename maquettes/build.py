#!/usr/bin/env python3
"""Assemble les maquettes en fichiers autonomes :
- maquettes/prototype.html : le site complet ;
- maquettes/prototype-benevoles.html : l'espace bénévoles seul, comme une petite application.

Les polices, le logo et le QR code sont intégrés en base64 : chaque fichier
s'ouvre tel quel sur téléphone, tablette ou ordinateur, sans connexion.
Les commentaires des sources ne sont pas recopiés dans les fichiers livrés.
Usage : python3 maquettes/build.py
"""
import base64
import json
import pathlib
import re

ICI = pathlib.Path(__file__).resolve().parent
SRC = ICI / "src"


def data_uri(chemin: pathlib.Path, mime: str) -> str:
    return f"data:{mime};base64," + base64.b64encode(chemin.read_bytes()).decode()


def sans_commentaires_css(css: str) -> str:
    css = re.sub(r"/\*[\s\S]*?\*/", "", css)
    return re.sub(r"\n\s*\n+", "\n", css)


def sans_commentaires_js(src: str) -> str:
    """Retire les commentaires // et /* */ en respectant chaînes et gabarits `...${...}...`."""
    sortie, i, n = [], 0, len(src)
    pile, profondeurs = ["code"], [0]
    while i < n:
        c = src[i]
        if pile[-1] == "code":
            if src.startswith("//", i):
                fin = src.find("\n", i)
                i = n if fin == -1 else fin
                continue
            if src.startswith("/*", i):
                fin = src.find("*/", i + 2)
                i = n if fin == -1 else fin + 2
                continue
            if c in "'\"":
                j = i + 1
                while j < n and src[j] != c:
                    j += 2 if src[j] == "\\" else 1
                sortie.append(src[i:j + 1])
                i = j + 1
                continue
            if c == "`":
                pile.append("gabarit")
            elif c == "{":
                profondeurs[-1] += 1
            elif c == "}":
                if profondeurs[-1] == 0 and len(pile) > 1:
                    pile.pop()
                    profondeurs.pop()
                else:
                    profondeurs[-1] -= 1
            sortie.append(c)
            i += 1
        else:
            if c == "\\":
                sortie.append(src[i:i + 2])
                i += 2
                continue
            if c == "`":
                pile.pop()
            elif src.startswith("${", i):
                pile.append("code")
                profondeurs.append(0)
                sortie.append("${")
                i += 2
                continue
            sortie.append(c)
            i += 1
    return re.sub(r"\n\s*\n+", "\n", "".join(sortie))


SORTIES = [
    {
        "mode": "site",
        "fichier": "prototype.html",
        "titre": "Comité des Fêtes de Soulaines-sur-Aubance",
        "description": None,
    },
    {
        "mode": "benevoles",
        "fichier": "prototype-benevoles.html",
        "titre": "Espace bénévoles – Comité des Fêtes de Soulaines-sur-Aubance",
        "description": "Espace bénévoles du Comité des Fêtes de Soulaines-sur-Aubance : "
                       "missions, planning partagé des fêtes et inscriptions.",
    },
]


def main() -> None:
    css = (SRC / "styles.css").read_text(encoding="utf-8")
    for police in (SRC / "fonts").glob("*.woff2"):
        css = css.replace(f'url("fonts/{police.name}")', f'url("{data_uri(police, "font/woff2")}")')
    css = sans_commentaires_css(css)

    logo = data_uri(SRC / "assets" / "logo-comite.webp", "image/webp")
    qr = (SRC / "assets" / "qr-comite.svg").read_text(encoding="utf-8").replace(
        "<svg ", '<svg aria-hidden="true" focusable="false" ', 1)

    sources = ""
    for nom in ("data.js", "illus.js", "pages.js", "app.js"):
        sources += (SRC / nom).read_text(encoding="utf-8") + "\n"
    gabarit = (SRC / "index.html").read_text(encoding="utf-8")

    for sortie_def in SORTIES:
        js = (f"const MODE = {json.dumps(sortie_def['mode'])};\n"
              f"const LOGO = {json.dumps(logo)};\nconst QR_SVG = {json.dumps(qr)};\n" + sources)
        js = sans_commentaires_js(js)
        page = gabarit.replace("/*__CSS__*/", css).replace("/*__JS__*/", js.replace("</script", "<\\/script"))
        page = re.sub(r"<title>.*?</title>", lambda _m: f"<title>{sortie_def['titre']}</title>", page, count=1)
        if sortie_def["description"]:
            page = re.sub(r'(<meta name="description" content=")[^"]*(">)',
                          lambda m: m.group(1) + sortie_def["description"] + m.group(2), page, count=1)
        sortie = ICI / sortie_def["fichier"]
        sortie.write_text(page, encoding="utf-8")
        print(f"{sortie} ({sortie.stat().st_size // 1024} Ko)")


if __name__ == "__main__":
    main()
