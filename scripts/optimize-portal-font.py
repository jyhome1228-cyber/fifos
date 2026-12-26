#!/usr/bin/env python3
"""Build the portal's common-glyph variable font from the checked-in OFL original.
Run with Python, fonttools and brotli from the repository root.
Original font remains unchanged for glyphs outside the curated range.
"""
from pathlib import Path
import re
from hashlib import sha256
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parent.parent
FONT_DIR = ROOT / "public/assets/fonts"
source = FONT_DIR / "PretendardVariable.woff2"
output = FONT_DIR / "ForzaPortalSans-core.woff2"
font = TTFont(source, recalcTimestamp=False)
original = set(font.getBestCmap())
paths = [p for p in ROOT.glob("*") if p.is_file() and p.suffix in {".js", ".css", ".html"}]
for section in ("database", "guide", "events", "notices", "updates", "support", "magazine"):
    paths.extend(p for p in (ROOT / section).rglob("*") if p.suffix in {".html", ".js", ".css"})
# The current ten playable leagues supply every visible player and club name.
for country in ("england", "germany", "france", "italy"):
    paths.extend((ROOT / "data").glob(country + "-division-*.json"))
paths.extend(p for p in (ROOT / "data").glob("player-profiles.js"))
chars = set()
for p in paths:
    # Ignore unicode-range values from a previous generation.
    text = re.sub(r"/\* portal-font:start \*/.*?/\* portal-font:end \*/", "", p.read_text(encoding="utf-8"), flags=re.S)
    chars.update(map(ord, text))
chars.update(range(0x20, 0x250)) # Latin and Latin Extended
chars.update(range(0x2000, 0x2070)) # typographic punctuation
chars.update(range(0x20A0, 0x20D0)) # currency signs
chars.update(range(0x2190, 0x2200)) # arrows
chars.update(range(0x3000, 0x3040)) # CJK punctuation
core = chars & original
options = subset.Options()
options.name_IDs = ["*"]
options.name_legacy = True
options.name_languages = ["*"]
options.layout_features = ["*"]
opts = subset.Subsetter(options=options)
opts.populate(unicodes=core)
opts.subset(font)
# OFL reserves the original family name. Rename modified family and PostScript names;
# copyright, attribution and license metadata are deliberately retained.
for n in font["name"].names:
    val = n.toUnicode()
    if n.nameID in {1,3,4,6,16,21,25} or (n.nameID >= 256 and val.startswith("PretendardVariable")):
        val = val.replace("Pretendard Variable", "Forza Portal Sans").replace("PretendardVariable", "ForzaPortalSans")
        n.string = val.encode(n.getEncoding())
font.flavor = "woff2"
font.save(output)
revision = sha256(output.read_bytes()).hexdigest()[:12]
actual = set(TTFont(output).getBestCmap())
assert actual == core, (len(actual), len(core))

def ranges(cps):
    vals = sorted(cps)
    result = []
    start = last = vals[0]
    for cp in vals[1:]:
        if cp == last + 1:
            last = cp
            continue
        result.append(f"U+{start:X}" + (f"-{last:X}" if last != start else ""))
        start = last = cp
    result.append(f"U+{start:X}" + (f"-{last:X}" if last != start else ""))
    return ",".join(result)

def face(path, cps):
    if path == output.name:
        path += '?v=' + revision
    return ('@font-face{font-family:"Forza Portal Sans";src:url("./public/assets/fonts/' + path
            + '") format("woff2");font-weight:45 930;font-style:normal;font-display:swap;unicode-range:'
            + ranges(cps) + ';}\n')

css = ROOT / "portal-design.css"
s = css.read_text(encoding="utf-8")
block = ("/* portal-font:start */\n"
         + face(source.name, original - actual)
         + face(output.name, actual)
         + "/* portal-font:end */")
if "/* portal-font:start */" in s:
    s = re.sub(r"/\* portal-font:start \*/.*?/\* portal-font:end \*/", lambda _: block, s, count=1, flags=re.S)
else:
    s = re.sub(r"@font-face\{.*?\}", lambda _: block, s, count=1, flags=re.S)
s = s.replace('--portal-font:"Pretendard Variable",Pretendard,', '--portal-font:"Forza Portal Sans",Pretendard,')
css.write_text(s, encoding="utf-8")
# Match each public preload URL to the exact current subset for coherent caching.
for p in paths:
    if p.suffix == ".html":
        text = p.read_text(encoding="utf-8")
        updated = re.sub(r"ForzaPortalSans-core\.woff2(?:\?v=[a-zA-Z0-9_-]+)?", output.name + "?v=" + revision, text)
        if updated != text:
            p.write_text(updated, encoding="utf-8")
print(f"{len(actual)} / {len(original)} glyph mappings; core={output.stat().st_size:,}B original={source.stat().st_size:,}B")
