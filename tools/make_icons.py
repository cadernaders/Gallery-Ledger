#!/usr/bin/env python3
"""Draws the Gallery Ledger app icon and writes the four PNG files in the repo root.

The icon (2 Dec, owner's choice after many rounds): a portrait picture frame with mitred corners, shaded like a real
frame lit from the top left (top lightest, then left, then the right side a little darker, and the bottom darkest), a thin line inside it, and a
soft shadow on the Venetian red tile. Frame alone: the owner tried a museum label under it and beside it and chose none.
Change the drawing here, not the PNGs. Needs rsvg-convert (librsvg). Run from anywhere: python3 tools/make_icons.py
"""
import os, subprocess, tempfile

RED = "#9C3A22"      # Venetian red, the app's accent
TONE = dict(top="#FCF8F1", left="#F6EFE3", right="#E9DDCA", bottom="#DACBB2")  # owner chose this one ("A"): the right side is lighter than the bottom
LINE = "#F5EEE3"
W, H = 256, 320                      # frame size before scaling
X0, Y0 = 128, 96; X1, Y1 = X0 + W, Y0 + H
T, GAP, LW = 34, 10, 10              # frame width, red gap, thin line
LI = T + GAP + LW / 2

def rect(a, b, c, d): return f"M{a} {b}H{c}V{d}H{a}Z"
def poly(p): return "M" + "L".join(f"{a} {b}" for a, b in p) + "Z"

def icon_svg(scale):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
<defs><filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="7"/></filter></defs>
<rect width="512" height="512" fill="{RED}"/>
<g transform="translate(256 256) scale({scale}) translate(-256 -256)">
<path d="{rect(X0, Y0, X1, Y1)}" transform="translate(0 8)" fill="#000" fill-opacity=".30" filter="url(#sh)"/>
<path d="{rect(X0 + T, Y0 + T, X1 - T, Y1 - T)}" fill="{RED}"/>
<path d="{poly([(X0, Y0), (X1, Y0), (X1 - T, Y0 + T), (X0 + T, Y0 + T)])}" fill="{TONE['top']}"/>
<path d="{poly([(X0, Y0), (X0 + T, Y0 + T), (X0 + T, Y1 - T), (X0, Y1)])}" fill="{TONE['left']}"/>
<path d="{poly([(X1, Y0), (X1, Y1), (X1 - T, Y1 - T), (X1 - T, Y0 + T)])}" fill="{TONE['right']}"/>
<path d="{poly([(X0, Y1), (X0 + T, Y1 - T), (X1 - T, Y1 - T), (X1, Y1)])}" fill="{TONE['bottom']}"/>
<path d="{rect(X0 + LI, Y0 + LI, X1 - LI, Y1 - LI)}" fill="none" stroke="{LINE}" stroke-width="{LW}"/>
</g></svg>'''

def main():
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    # "any" icons fill the tile; the maskable one is drawn smaller so a circle crop never cuts the frame
    jobs = [("icon-512.png", 512, 1.12), ("icon-192.png", 192, 1.12), ("apple-touch-icon.png", 180, 1.12), ("icon-maskable-512.png", 512, 0.95)]
    with tempfile.TemporaryDirectory() as tmp:
        for name, px, scale in jobs:
            svg = os.path.join(tmp, name + ".svg")
            open(svg, "w").write(icon_svg(scale))
            subprocess.run(["rsvg-convert", "-w", str(px), "-h", str(px), svg, "-o", os.path.join(root, name)], check=True)
            print("wrote", name)

if __name__ == "__main__":
    main()
