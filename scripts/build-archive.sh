#!/usr/bin/env bash
set -euo pipefail

package_dir="$(mktemp -d)"
trap 'rm -rf "$package_dir"' EXIT
curl --fail --show-error --silent --location --retry 2 --max-time 240 \
    --output "$package_dir/pb-publico.zip" \
    "https://github.com/ivansoto1964-svg/ivamar-web/releases/download/pb-archivo-2026-12-19/Planeta-Boricua-Archivo-2026-12-19.zip"
printf '%s  %s\n' '9caff776f39aaa984dc44d4241259a3e66450b069fe83737985611f2248d5751' "$package_dir/pb-publico.zip" | sha256sum --check
unzip -q "$package_dir/pb-publico.zip" -d "$package_dir"
cd "$package_dir/Planeta-Boricua-Archivo"
sha256sum -c --quiet SHA256SUMS
python3 - <<'PYTHON'
from pathlib import Path
import json

site = Path("sitio")
rules = json.loads((site / "archivo-assets/redirects.json").read_text(encoding="utf-8"))
for rule in rules:
    stub = site / rule["source"].lstrip("/") / "index.html"
    if not stub.is_file():
        continue
    # Render serves an existing resource before consulting its redirect rules.
    if '<meta http-equiv="refresh"' not in stub.read_text(encoding="utf-8"):
        raise ValueError(f"Expected a redirect stub: {stub}")
    stub.unlink()
PYTHON

if [[ "${PB_ARCHIVE_INDEXABLE:-false}" == "true" ]]; then
    python3 - <<'PYTHON'
from pathlib import Path

site = Path("sitio")
preview_tag = '<meta name="robots" content="noindex,nofollow">'
for page in site.rglob("*.html"):
    if page == site / "404.html":
        continue
    original = page.read_bytes()
    published = original.replace(preview_tag.encode(), b"")
    if published != original:
        page.write_bytes(published)

(site / "robots.txt").write_text(
    "User-agent: *\nAllow: /\n\n"
    "Sitemap: https://www.masboricuaqueunmofongo.com/sitemap.xml\n",
    encoding="utf-8",
)
PYTHON
fi

cd "$OLDPWD"
mv "$package_dir/Planeta-Boricua-Archivo/sitio" pb-archive-dist
