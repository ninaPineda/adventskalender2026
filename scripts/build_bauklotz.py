#!/usr/bin/env python3
"""Tag 18: Freddis Zeichnungen und die gebauten Holzklötze.

Erzeugt assets/day-18/zeichnungen.svg (vier Teile in drei Ansichten) und
assets/day-18/teile.svg (die gebauten Teile A bis D, schräg von oben).
Ein gebautes Teil passt zu keiner Zeichnung: Bei Teil 2 (gebaut als B) sitzt
ein Würfel an der falschen Stelle (nur von oben zu erkennen). Dass das eindeutig ist (auch
auf den Bildern, wo hintere Würfel verdeckt sein könnten), wurde beim Entwurf
per Programm geprüft; teile.json enthält die Würfel für die Tests.

Koordinaten: x nach rechts, y nach vorn, z nach oben, ein Würfel = 1.
Aufruf: python3 scripts/build_bauklotz.py
"""
import json
import math
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NX, NY, NZ = 3, 2, 3

DRAWINGS = {
    1: [(0, 0, 0), (0, 1, 0), (0, 1, 1), (0, 1, 2), (1, 0, 0), (1, 1, 0), (2, 0, 0), (2, 0, 1)],
    2: [(0, 0, 0), (0, 0, 1), (0, 1, 0), (0, 1, 1), (1, 1, 0), (2, 0, 0), (2, 0, 1), (2, 1, 0)],
    3: [(0, 1, 0), (0, 1, 1), (1, 1, 0), (1, 1, 1), (1, 1, 2), (2, 0, 0), (2, 0, 1), (2, 1, 0)],
    4: [(0, 1, 0), (0, 1, 1), (1, 1, 0), (2, 0, 0), (2, 0, 1), (2, 1, 0), (2, 1, 1)],
}
# Teil 2 falsch gebaut: der Würfel hinten links oben (0,0,1) fehlt,
# dafür sitzt einer hinten in der Mitte (1,0,0). Nur die Ansicht von oben weicht ab.
FAULTY = sorted((set(DRAWINGS[2]) - {(0, 0, 1)}) | {(1, 0, 0)})
BUILT = {"A": DRAWINGS[3], "B": FAULTY, "C": DRAWINGS[4], "D": DRAWINGS[1]}

INK = "#1f2a3a"
SOFT = "#5d6b80"
PAPER = "#f7f5ec"
FILL = "#fdfcf7"
WOOD = {"top": "#f6e3b4", "right": "#e2bf7c", "front": "#cfa35c"}


def frame(w, h, inner):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}" font-family="Helvetica, Arial, sans-serif">
  <rect width="{w}" height="{h}" fill="{PAPER}"/>
  <rect x="20" y="20" width="{w - 40}" height="{h - 40}" fill="none" stroke="{INK}" stroke-width="4"/>
  <rect x="34" y="34" width="{w - 68}" height="{h - 68}" fill="none" stroke="{INK}" stroke-width="1.2"/>
{inner}
</svg>
'''


# ------------------------------------------------------------------ Ansichten
def view_grid(cubes, which):
    """Gibt (Breite, Höhe, {(u, v): Tiefe}) zurück; v zählt von oben nach unten."""
    g = {}
    for (x, y, z) in cubes:
        if which == "vorn":      # Blick von vorn: x nach rechts, z nach oben
            key, d = (x, NZ - 1 - z), y
        elif which == "rechts":  # Blick von rechts: vorn ist links
            key, d = (NY - 1 - y, NZ - 1 - z), x
        else:                    # Blick von oben: vorn ist unten
            key, d = (x, y), z
        g[key] = max(g.get(key, -1), d)
    w, h = {"vorn": (NX, NZ), "rechts": (NY, NZ), "oben": (NX, NY)}[which]
    return w, h, g


def draw_view(cubes, which, ox, oy, cell):
    w, h, g = view_grid(cubes, which)
    out = []
    for (u, v) in g:
        out.append(f'<rect x="{ox + u * cell}" y="{oy + v * cell}" width="{cell}" height="{cell}" fill="{FILL}"/>')
    lines = []
    for u in range(w + 1):
        for v in range(h):
            a, b = g.get((u - 1, v)), g.get((u, v))
            if a != b:
                lines.append(f'M{ox + u * cell},{oy + v * cell} V{oy + (v + 1) * cell}')
    for v in range(h + 1):
        for u in range(w):
            a, b = g.get((u, v - 1)), g.get((u, v))
            if a != b:
                lines.append(f'M{ox + u * cell},{oy + v * cell} H{ox + (u + 1) * cell}')
    out.append(f'<path d="{" ".join(lines)}" fill="none" stroke="{INK}" stroke-width="3" stroke-linecap="square"/>')
    # Bodenlinie und Beschriftung
    out.append(f'<text x="{ox + w * cell / 2}" y="{oy + h * cell + 30}" text-anchor="middle" font-size="19" fill="{SOFT}">von {which}</text>')
    return "\n".join(out)


def drawings_svg():
    cell = 64
    W, H = 1600, 1040
    panels = []
    for i, (num, cubes) in enumerate(DRAWINGS.items()):
        px = 60 + (i % 2) * 750
        py = 60 + (i // 2) * 470
        panels.append(f'<rect x="{px}" y="{py}" width="730" height="440" fill="none" stroke="{INK}" stroke-width="1.5"/>')
        panels.append(f'<text x="{px + 24}" y="{py + 44}" font-size="30" font-weight="700" fill="{INK}">Teil {num}</text>')
        top = py + 80
        panels.append(draw_view(cubes, "vorn", px + 60, top, cell))
        panels.append(draw_view(cubes, "rechts", px + 60 + NX * cell + 60, top, cell))
        panels.append(draw_view(cubes, "oben", px + 60 + NX * cell + 60 + NY * cell + 60, top + (NZ - NY) * cell, cell))
    note = f'<text x="60" y="{H - 44}" font-size="17" fill="{SOFT}">Freddi · Werkstatt Korvatunturi · Bauklotz-Kasten „Polarstern“ · Jedes Kästchen ist ein Würfel aus Buche. · Von rechts: vorn ist links. · Von oben: vorn ist unten.</text>'
    return frame(W, H, "\n".join(panels) + note)


# ------------------------------------------------------------------ Schrägbild
C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))


def iso(x, y, z, ox, oy, s):
    # Mit dieser Abbildung zeigen die Seiten +x (rechts), +y (vorn) und +z (oben) zum Betrachter.
    return (ox + (x - y) * C30 * s, oy + ((x + y) * S30 - z) * s)


def pts(seq):
    return " ".join(f"{a:.1f},{b:.1f}" for a, b in seq)


def draw_iso(cubes, ox, oy, s):
    cs = set(cubes)
    out = []
    faces = {
        "top": ((0, 0, 1), lambda x, y, z: [(x, y, z + 1), (x + 1, y, z + 1), (x + 1, y + 1, z + 1), (x, y + 1, z + 1)], [(1, 0, 0), (0, 1, 0)]),
        "right": ((1, 0, 0), lambda x, y, z: [(x + 1, y, z), (x + 1, y + 1, z), (x + 1, y + 1, z + 1), (x + 1, y, z + 1)], [(0, 1, 0), (0, 0, 1)]),
        "front": ((0, 1, 0), lambda x, y, z: [(x, y + 1, z), (x + 1, y + 1, z), (x + 1, y + 1, z + 1), (x, y + 1, z + 1)], [(1, 0, 0), (0, 0, 1)]),
    }
    for (x, y, z) in sorted(cs, key=lambda c: (c[0] + c[1] + c[2], c[2])):
        for name, (n, corners, axes) in faces.items():
            if (x + n[0], y + n[1], z + n[2]) in cs:
                continue
            poly = [iso(*p, ox, oy, s) for p in corners(x, y, z)]
            out.append(f'<polygon points="{pts(poly)}" fill="{WOOD[name]}" stroke="{WOOD[name]}" stroke-width="1"/>')
            # Kanten nur dort, wo die Fläche nicht eben weiterläuft
            corner3 = corners(x, y, z)
            edges = [(corner3[i], corner3[(i + 1) % 4]) for i in range(4)]
            segs = []
            for a, b in edges:
                mid = [(a[k] + b[k]) / 2 for k in range(3)]
                centre = [sum(p[k] for p in corner3) / 4 for k in range(3)]
                t = [round((mid[k] - centre[k]) * 2) for k in range(3)]
                nb = (x + t[0], y + t[1], z + t[2])
                if nb in cs and (nb[0] + n[0], nb[1] + n[1], nb[2] + n[2]) not in cs:
                    continue
                segs.append(f'M{pts([iso(*a, ox, oy, s)])} L{pts([iso(*b, ox, oy, s)])}')
            out.append(f'<path d="{" ".join(segs)}" stroke="{INK}" stroke-width="3" stroke-linecap="round" fill="none"/>')
    return "\n".join(out)


def parts_svg():
    W, H = 1600, 1040
    s = 70
    body = []
    for i, (letter, cubes) in enumerate(BUILT.items()):
        px = 60 + (i % 2) * 750
        py = 60 + (i // 2) * 470
        body.append(f'<rect x="{px}" y="{py}" width="730" height="440" fill="none" stroke="{INK}" stroke-width="1.5"/>')
        body.append(f'<circle cx="{px + 48}" cy="{py + 48}" r="30" fill="#fff" stroke="{INK}" stroke-width="2.5"/>')
        body.append(f'<text x="{px + 48}" y="{py + 49}" font-size="32" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="{INK}">{letter}</text>')
        corners = [iso(x + dx, y + dy, z + dz, 0, 0, s) for (x, y, z) in cubes for dx in (0, 1) for dy in (0, 1) for dz in (0, 1)]
        minx, maxx = min(c[0] for c in corners), max(c[0] for c in corners)
        miny, maxy = min(c[1] for c in corners), max(c[1] for c in corners)
        ox = px + 365 - (minx + maxx) / 2
        oy = py + 205 - (miny + maxy) / 2
        body.append(draw_iso(cubes, ox, oy, s))
        # Richtungen: Vorderseite links unten, rechte Seite rechts unten
        fx, fy = iso(NX / 2, NY, 0, ox, oy, s)
        rx, ry = iso(NX, NY / 2, 0, ox, oy, s)
        body.append(f'<text x="{fx - 30:.0f}" y="{fy + 40:.0f}" font-size="21" fill="{SOFT}" text-anchor="middle">vorn</text>')
        body.append(f'<text x="{rx + 30:.0f}" y="{ry + 40:.0f}" font-size="21" fill="{SOFT}" text-anchor="middle">rechts</text>')
    note = f'<text x="60" y="{H - 44}" font-size="17" fill="{SOFT}">Fotos aus der Wichtelwerkstatt, 18.12. · Alle Teile liegen so da wie in Freddis Zeichnungen.</text>'
    return frame(W, H, "\n".join(body) + note)


out = ROOT / "assets" / "day-18"
out.mkdir(parents=True, exist_ok=True)
(out / "zeichnungen.svg").write_text(drawings_svg(), encoding="utf-8")
(out / "teile.svg").write_text(parts_svg(), encoding="utf-8")
(out / "teile.json").write_text(json.dumps({"drawings": DRAWINGS, "built": BUILT}, indent=1), encoding="utf-8")
print("geschrieben:", out / "zeichnungen.svg", out / "teile.svg")
