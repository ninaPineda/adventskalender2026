#!/usr/bin/env python3
"""Tag 18: Isometrische Explosionszeichnung der Holzlok „Blitz“.

Erzeugt assets/day-18/holzlok.svg. Koordinaten in mm:
x = Länge (vorne +x), y = Breite (zum Betrachter +y), z = Höhe.
Gezeichnet wird mit Rückseitenentfernung je Körper und Maler-Algorithmus
zwischen den Körpern (Körper liegen in der Explosion weit genug auseinander).
Aufruf: python3 scripts/build_holzlok.py
"""
import math
from pathlib import Path

S = 4.2           # px je mm
C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))
OX, OY = 640, 820  # Lage des Ursprungs im Bild
INK = "#1f2a3a"
WOOD = {"top": "#fbf6e6", "right": "#efe5c8", "left": "#e2d5ad"}


SEEN = []


def P(x, y, z):
    SEEN.append(((x - y) * C30, (x + y) * S30 - z))
    return (OX + (x - y) * C30 * S, OY + ((x + y) * S30 - z) * S)


def fmt(points):
    return " ".join(f"{a:.1f},{b:.1f}" for a, b in points)


def shade(n):
    nx, ny, nz = n
    if nz > 0.7:
        return WOOD["top"]
    return WOOD["right"] if nx >= ny else WOOD["left"]


def visible(n):
    return n[0] + n[1] + n[2] > 1e-6


class Body:
    def __init__(self):
        self.out = []
        self.depth = 0

    def svg(self):
        return "\n".join(self.out)


def box(x0, x1, y0, y1, z0, z1, extra=None):
    b = Body()
    b.depth = (x0 + x1 + y0 + y1 + z0 + z1) / 2
    faces = [
        ((0, 0, 1), [(x0, y0, z1), (x1, y0, z1), (x1, y1, z1), (x0, y1, z1)]),
        ((1, 0, 0), [(x1, y0, z0), (x1, y1, z0), (x1, y1, z1), (x1, y0, z1)]),
        ((0, 1, 0), [(x0, y1, z0), (x1, y1, z0), (x1, y1, z1), (x0, y1, z1)]),
    ]
    for n, pts in faces:
        b.out.append(f'<polygon points="{fmt([P(*p) for p in pts])}" fill="{shade(n)}" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>')
    if extra:
        b.out.extend(extra)
    return b


def cylinder(axis, c, r, a0, a1, n=72):
    """Zylinder entlang 'x', 'y' oder 'z'; c = Mittelpunkt in den anderen zwei Achsen."""
    b = Body()

    def pt(t, a):
        u, v = math.cos(t) * r, math.sin(t) * r
        if axis == "x":
            return (a, c[0] + u, c[1] + v)
        if axis == "y":
            return (c[0] + u, a, c[1] + v)
        return (c[0] + u, c[1] + v, a)

    def normal(t):
        u, v = math.cos(t), math.sin(t)
        return {"x": (0, u, v), "y": (u, 0, v), "z": (u, v, 0)}[axis]

    mid = (a0 + a1) / 2
    cen = {"x": (mid, *c), "y": (c[0], mid, c[1]), "z": (*c, mid)}[axis]
    b.depth = sum(cen)
    ts = [2 * math.pi * i / n for i in range(n)]
    vis = [visible(normal(t + math.pi / n)) for t in ts]
    # Mantel
    for i, t in enumerate(ts):
        if not vis[i]:
            continue
        t2 = ts[(i + 1) % n]
        quad = [P(*pt(t, a0)), P(*pt(t2, a0)), P(*pt(t2, a1)), P(*pt(t, a1))]
        nn = normal(t + math.pi / n)
        col = WOOD["top"] if nn[2] > 0.6 else (WOOD["right"] if nn[0] >= nn[1] else WOOD["left"])
        b.out.append(f'<polygon points="{fmt(quad)}" fill="{col}" stroke="{col}" stroke-width="1"/>')
    # Umrisslinien: sichtbare Bogenhälften und Mantelkanten
    for a in (a0, a1):
        seg = []
        for i, t in enumerate(ts):
            if vis[i]:
                seg.append(f'M{fmt([P(*pt(t, a))])} L{fmt([P(*pt(ts[(i + 1) % n], a))])}')
        b.out.append(f'<path d="{" ".join(seg)}" fill="none" stroke="{INK}" stroke-width="2.4" stroke-linecap="round"/>')
    for i in range(n):
        if vis[i] != vis[i - 1]:
            t = ts[i]
            b.out.append(f'<path d="M{fmt([P(*pt(t, a0))])} L{fmt([P(*pt(t, a1))])}" stroke="{INK}" stroke-width="2.4"/>')
    # sichtbarer Deckel (der Seite, die zum Betrachter zeigt)
    a_cap = a1
    cap = [P(*pt(t, a_cap)) for t in ts]
    b.out.append(f'<polygon points="{fmt(cap)}" fill="{WOOD["top"] if axis == "z" else WOOD["right"] if axis == "x" else WOOD["left"]}" stroke="{INK}" stroke-width="2.4"/>')
    return b


def ring(axis, c, r, a):
    """Kreislinie auf dem Deckel (Radnabe, Fenster usw.)."""
    pts = []
    for i in range(73):
        t = 2 * math.pi * i / 72
        u, v = math.cos(t) * r, math.sin(t) * r
        p = {"x": (a, c[0] + u, c[1] + v), "y": (c[0] + u, a, c[1] + v), "z": (c[0] + u, c[1] + v, a)}[axis]
        pts.append(P(*p))
    return f'<polyline points="{fmt(pts)}" fill="none" stroke="{INK}" stroke-width="1.8"/>'


def group(*bodies):
    g = Body()
    g.depth = sum(b.depth for b in bodies) / len(bodies)
    for b in bodies:
        g.out.extend(b.out)
    return g


def centre_line(a, b):
    return f'<path d="M{fmt([P(*a)])} L{fmt([P(*b)])}" stroke="#6b7a90" stroke-width="1.5" stroke-dasharray="22 5 4 5" fill="none"/>'


def build():
    global bodies, lines, anchors, balloons
    # ---------------------------------------------------------------- Bauteile
    UP_CAB = 40      # Führerhaus und Kessel nach oben gezogen
    UP_TOP = 85      # Dach, Schornstein und Dom noch weiter oben
    OUT_WHEEL = 45   # vordere Räder zum Betrachter gezogen
    OUT_PIN = 95     # Achsstifte noch weiter

    AXLES = [25, 80, 135]
    WHEEL_R, WHEEL_W, AXLE_Z = 15, 8, 11

    bodies = []
    lines = []
    anchors = {}

    # 9 Räder hinten (eingebaut, teilweise verdeckt) – hintere Seite y = -8..0
    for x in AXLES:
        far = cylinder("y", (x, AXLE_Z), WHEEL_R, -WHEEL_W, 0)
        far.depth = -1000  # liegt hinter der Grundplatte
        bodies.append(far)

    # 1 Grundplatte
    bodies.append(box(0, 165, 0, 50, 12, 32))
    anchors[1] = P(20, 50, 24)

    # 11 Holzdübel: zwei unter dem Führerhaus, zwei unter dem Kessel
    for (x, y) in [(15, 25), (38, 25), (80, 25), (130, 25)]:
        bodies.append(cylinder("z", (x, y), 3, 32 + 10, 32 + 24))
        lines.append(centre_line((x, y, 32), (x, y, 32 + UP_CAB + 2)))
    anchors[11] = P(130, 25 + 3, 52)

    # 2 Führerhaus mit Fenstern
    zc0, zc1 = 32 + UP_CAB, 32 + UP_CAB + 62
    win_side = [P(10, 48, zc0 + 30), P(40, 48, zc0 + 30), P(40, 48, zc0 + 52), P(10, 48, zc0 + 52)]
    win_front = [P(52, 10, zc0 + 34), P(52, 40, zc0 + 34), P(52, 40, zc0 + 54), P(52, 10, zc0 + 54)]
    cab = box(0, 52, 2, 48, zc0, zc1, extra=[
        f'<polygon points="{fmt(win_side)}" fill="#3a4658" stroke="{INK}" stroke-width="2"/>',
        f'<polygon points="{fmt(win_front)}" fill="#3a4658" stroke="{INK}" stroke-width="2"/>',
    ])
    bodies.append(cab)
    anchors[2] = P(0, 48, zc0 + 15)

    # 3 Dach
    zd = zc1 + 40
    bodies.append(box(-6, 58, -4, 54, zd, zd + 7))
    lines.append(centre_line((26, 25, zc1), (26, 25, zd)))
    anchors[3] = P(-6, 54, zd + 4)

    # 4 Kessel (liegt auf der Grundplatte, vorne bündig)
    KR = 22
    kz = 32 + KR + UP_CAB
    bodies.append(group(cylinder("x", (25, kz), KR, 52, 162)))
    anchors[4] = P(110, 25 + KR * 0.7, kz - KR * 0.7)

    # 6 Dampfdom und 5 Schornstein (stecken oben im Kessel)
    top = kz + KR
    dom = group(cylinder("z", (95, 25), 10, top + UP_TOP - 40, top + UP_TOP - 28),
                cylinder("z", (95, 25), 7, top + UP_TOP - 28, top + UP_TOP - 23))
    bodies.append(dom)
    lines.append(centre_line((95, 25, top - 3), (95, 25, top + UP_TOP - 40)))
    anchors[6] = P(85, 25, top + UP_TOP - 34)
    sz = top + UP_TOP - 25
    chim = group(cylinder("z", (140, 25), 7, sz, sz + 28), cylinder("z", (140, 25), 10.5, sz + 28, sz + 36))
    bodies.append(chim)
    lines.append(centre_line((140, 25, top - 3), (140, 25, sz)))
    anchors[5] = P(150.5, 25, sz + 32)

    # 7 Puffer (vorne, nach vorne gezogen)
    for y in (10, 40):
        bodies.append(group(cylinder("x", (y, 22), 3.5, 190, 202), cylinder("x", (y, 22), 6.5, 202, 206)))
        lines.append(centre_line((165, y, 22), (210, y, 22)))
    anchors[7] = P(204, 46.5, 22)

    # 8 Kupplung (hinten, nach hinten gezogen)
    bodies.append(group(box(-38, -22, 21, 29, 18, 26), cylinder("z", (-38, 25), 6, 18, 26)))
    lines.append(centre_line((-50, 25, 22), (0, 25, 22)))
    anchors[8] = P(-30, 29, 22)

    # 9 Räder vorne und 10 Achsstifte, zum Betrachter gezogen
    for x in AXLES:
        yw = 50 + OUT_WHEEL
        w = cylinder("y", (x, AXLE_Z), WHEEL_R, yw, yw + WHEEL_W)
        w.out.append(ring("y", (x, AXLE_Z), WHEEL_R - 5, yw + WHEEL_W))
        w.out.append(ring("y", (x, AXLE_Z), 3.2, yw + WHEEL_W))
        bodies.append(w)
        yp = 50 + OUT_PIN
        bodies.append(group(cylinder("y", (x, AXLE_Z), 3, yp, yp + 24), cylinder("y", (x, AXLE_Z), 5.5, yp + 24, yp + 28)))
        lines.append(centre_line((x, 20, AXLE_Z), (x, yp + 40, AXLE_Z)))
    anchors[9] = P(135, 50 + OUT_WHEEL + WHEEL_W, AXLE_Z - WHEEL_R + 2)
    anchors[10] = P(135, 50 + OUT_PIN + 14, AXLE_Z - 3)

    bodies.sort(key=lambda b: b.depth)

    # ---------------------------------------------------------------- Positionsnummern
    BALLOON = {   # Lage der Kreise relativ zum Ankerpunkt
        1: (-165, 10), 2: (-150, -20), 3: (-130, -60), 4: (150, -150), 5: (130, -60), 6: (-120, -90),
        7: (150, -40), 8: (-110, 40), 9: (130, 90), 10: (110, 70), 11: (210, -40),
    }
    balloons = []
    for num, (ax, ay) in anchors.items():
        dx, dy = BALLOON[num]
        bx, by = ax + dx, ay + dy
        ln = math.hypot(dx, dy)
        ex, ey = bx - dx / ln * 28, by - dy / ln * 28
        balloons.append(
            f'<path d="M{ax:.1f},{ay:.1f} L{ex:.1f},{ey:.1f}" stroke="{INK}" stroke-width="1.6"/>'
            f'<circle cx="{ax:.1f}" cy="{ay:.1f}" r="4" fill="{INK}"/>'
            f'<circle cx="{bx:.1f}" cy="{by:.1f}" r="28" fill="#fff" stroke="{INK}" stroke-width="2.5"/>'
            f'<text x="{bx:.1f}" y="{by + 1:.1f}" font-size="28" font-weight="700" text-anchor="middle" dominant-baseline="central" fill="{INK}">{num}</text>'
        )


# Erst ohne Maßstab bauen, dann so skalieren, dass alles in den Zeichenbereich passt.
S, OX, OY = 1, 0, 0
build()
xs = [p[0] for p in SEEN]; ys = [p[1] for p in SEEN]
BOX = (70, 60, 1530, 1040)   # links, oben, rechts, unten
S = min((BOX[2] - BOX[0]) / (max(xs) - min(xs)), (BOX[3] - BOX[1]) / (max(ys) - min(ys)))
OX = BOX[0] - min(xs) * S + ((BOX[2] - BOX[0]) - (max(xs) - min(xs)) * S) / 2
OY = BOX[1] - min(ys) * S
build()
W, H = 1600, 1150
title = f'''
  <g>
    <rect x="1110" y="950" width="456" height="166" fill="#fff" stroke="{INK}" stroke-width="2.5"/>
    <path d="M1110 1000 H 1566 M1110 1060 H 1566 M1338 1060 V 1116" stroke="{INK}" stroke-width="1.5"/>
    <text class="ts" x="1124" y="968">Benennung</text>
    <text class="tb" x="1124" y="995">Holzlok „Blitz“</text>
    <text class="ts" x="1124" y="1022">Darstellung</text>
    <text class="t" x="1124" y="1048">Explosionszeichnung, isometrisch</text>
    <text class="ts" x="1124" y="1082">Gezeichnet</text>
    <text class="t" x="1124" y="1104">Freddi, 18.12.</text>
    <text class="ts" x="1352" y="1082">Werkstatt</text>
    <text class="t" x="1352" y="1104">Korvatunturi</text>
  </g>
  <text class="ts" x="56" y="1104">Gleiche Teile tragen nur einmal eine Positionsnummer. Stückzahlen siehe Stückliste.</text>'''

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" font-family="Helvetica, Arial, sans-serif">
  <style>.t{{fill:{INK};font-size:18px}} .tb{{fill:{INK};font-size:26px;font-weight:700}} .ts{{fill:#5d6b80;font-size:15px}}</style>
  <rect width="{W}" height="{H}" fill="#f7f5ec"/>
  <rect x="20" y="20" width="{W - 40}" height="{H - 40}" fill="none" stroke="{INK}" stroke-width="4"/>
  <rect x="34" y="34" width="{W - 68}" height="{H - 68}" fill="none" stroke="{INK}" stroke-width="1.2"/>
  {"".join(lines)}
  {"".join(b.svg() for b in bodies)}
  {"".join(balloons)}
  {title}
</svg>
'''
out = Path(__file__).resolve().parent.parent / "assets" / "day-18" / "holzlok.svg"
out.write_text(svg, encoding="utf-8")
print("geschrieben:", out)
