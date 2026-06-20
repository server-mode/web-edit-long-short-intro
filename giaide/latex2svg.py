"""Render each LaTeX equation to a standalone transparent SVG (white glyphs as
paths) via the real LaTeX toolchain (latex -> dvi -> dvisvgm). Output ->
remotion-intro/public/giaide/eq/<id>.svg + eq-meta.json {id:{w,h}} (pt).
Run with MiKTeX bin on a sanitized PATH (see comment)."""
import os, re, subprocess, json, sys
sys.stdout.reconfigure(encoding="utf-8")

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, "..", "remotion-intro", "public", "giaide", "eq"))
TMP = os.path.join(HERE, "_eqtmp")
os.makedirs(OUT, exist_ok=True)
os.makedirs(TMP, exist_ok=True)

EQS = {
    "sum":   r"x + y = 8",
    "int":   r"0{,}06\,x + 0{,}05\,y = 0{,}45",
    "subst": r"y = 8 - x",
    "g1":    r"0{,}06\,x + 0{,}05\,(8 - x) = 0{,}45",
    "g2":    r"0{,}06\,x + 0{,}4 - 0{,}05\,x = 0{,}45",
    "g3":    r"0{,}01\,x + 0{,}4 = 0{,}45",
    "g4":    r"0{,}01\,x = 0{,}05",
    "g5":    r"x = 5",
    "yval":  r"y = 8 - 5 = 3",
    "check": r"6\%\cdot 5 + 5\%\cdot 3 = 0{,}3 + 0{,}15 = 0{,}45",
    "laiA":  r"\text{A}:\ 6\%\cdot x = 0{,}06\,x",
    "laiB":  r"\text{B}:\ 5\%\cdot y = 0{,}05\,y",
}

TEX = r"""\documentclass[preview,border=2pt]{standalone}
\usepackage[english]{babel}
\usepackage{amsmath}\usepackage{amssymb}\usepackage{xcolor}
\begin{document}
\color[rgb]{1,1,1}$\displaystyle %s$
\end{document}
"""

meta = {}
for eid, tex in EQS.items():
    base = os.path.join(TMP, eid)
    with open(base + ".tex", "w", encoding="utf-8") as f:
        f.write(TEX % tex)
    r = subprocess.run(["latex", "-interaction=nonstopmode", "-halt-on-error",
                        "-output-directory", TMP, base + ".tex"],
                       capture_output=True, text=True)
    if not os.path.exists(base + ".dvi"):
        print("LATEX FAIL", eid, r.stdout[-400:]); sys.exit(1)
    svg = os.path.join(OUT, eid + ".svg")
    subprocess.run(["dvisvgm", "--no-fonts", "--exact", "-o", svg, base + ".dvi"],
                   capture_output=True, text=True)
    s = open(svg, encoding="utf-8").read()
    mw = re.search(r"width=['\"]([0-9.]+)pt", s)
    mh = re.search(r"height=['\"]([0-9.]+)pt", s)
    meta[eid] = {"w": float(mw.group(1)) if mw else 100.0,
                 "h": float(mh.group(1)) if mh else 20.0}
    print(f"  {eid:7s} {meta[eid]['w']:.1f} x {meta[eid]['h']:.1f} pt")

json.dump(meta, open(os.path.join(OUT, "..", "eq-meta.json"), "w", encoding="utf-8"),
          ensure_ascii=False, indent=1)
print("DONE", len(meta), "eqs ->", OUT)
