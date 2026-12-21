#!/usr/bin/env python3
"""Build the static Domigo site for GitHub Pages.

The source keeps the Showit export under domigo/ with root-absolute asset
paths. GitHub Pages project sites live under /<repo>/, so this copies the
pages and their shared assets into a flat _site folder and prefixes those
root-absolute paths with the project base path.
"""

from __future__ import annotations

import os
import re
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "_site"

PAGES = [
    "assets",
    "static.showit.co",
    "fonts",
    "lib.showit.com",
    "ajax.googleapis.com",
    "cdnjs.cloudflare.com",
    "fetchstudiojackson.showitpreview.com",
]

TEXT_SUFFIXES = {".html", ".css", ".js", ".json", ".svg", ".xml", ".txt"}


def copytree(src: Path, dst: Path) -> None:
    if src.exists():
        shutil.copytree(src, dst)


def main() -> None:
    base = os.environ.get("PAGES_BASE_PATH", "/DOmigo/")
    base = "/" + base.strip("/") + "/" if base.strip("/") else "/"

    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()

    # The site's own pages become the root of the published site.
    for item in (ROOT / "domigo").iterdir():
        target = OUT / item.name
        if item.is_dir():
            shutil.copytree(item, target)
        else:
            shutil.copy2(item, target)

    for name in PAGES:
        copytree(ROOT / name, OUT / name)

    (OUT / ".nojekyll").write_text("", encoding="utf-8")

    pattern = re.compile(
        r"(?<![\w.-])/(%s)/" % "|".join(re.escape(name) for name in PAGES)
    )
    for path in OUT.rglob("*"):
        if path.is_file() and path.suffix.lower() in TEXT_SUFFIXES:
            text = path.read_text(encoding="utf-8", errors="replace")
            updated = pattern.sub(lambda m: base + m.group(1) + "/", text)
            if updated != text:
                path.write_text(updated, encoding="utf-8")

    print(f"Built {OUT} for base path {base}")


if __name__ == "__main__":
    main()
