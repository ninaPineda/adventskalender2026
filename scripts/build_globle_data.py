"""Erzeugt tage/scripts/globle-data.js aus Natural Earth 1:50m (gemeinfrei).

Aufruf (braucht shapely und numpy):
  python3 scripts/build_globle_data.py ne_50m_admin_0_countries.geojson tage/scripts/globle-data.js
Quelle: github.com/nvkelso/natural-earth-vector, geojson/ne_50m_admin_0_countries.geojson
"""
import json, sys, math, unicodedata, re
import numpy as np
from shapely.geometry import shape, mapping, Polygon, MultiPolygon
from shapely.geometry.polygon import orient
from shapely.ops import unary_union

src, out = sys.argv[1], sys.argv[2]
features = json.load(open(src))["features"]

DROP = {"ATC", "IOA", "KAS"}
MERGE = {"SOL": "SOM", "CYN": "CYP"}
TARGETS = ["SWE", "HKG", "ZAF"]

NAMES = {
    "CHN": "China", "TWN": "Taiwan", "CYP": "Zypern", "USA": "USA",
    "MDA": "Moldau", "CYM": "Kaimaninseln", "COD": "Demokratische Republik Kongo",
    "VAT": "Vatikanstadt", "FSM": "Mikronesien",
}
ALIASES = {
    "GBR": ["Großbritannien", "England", "UK", "Schottland", "Wales", "Nordirland", "Britannien"],
    "USA": ["Vereinigte Staaten", "Vereinigte Staaten von Amerika", "Amerika", "US"],
    "CHN": ["Volksrepublik China", "VR China"],
    "TWN": ["Republik China"],
    "CYP": ["Republik Zypern", "Nordzypern"],
    "MDA": ["Moldawien", "Republik Moldau"],
    "COD": ["DR Kongo", "Kongo-Kinshasa", "Kongo Kinshasa", "Zaire"],
    "COG": ["Kongo", "Kongo-Brazzaville", "Kongo Brazzaville"],
    "CIV": ["Côte d'Ivoire", "Cote d'Ivoire"],
    "CZE": ["Tschechische Republik"],
    "MKD": ["Mazedonien"],
    "SWZ": ["Swasiland"],
    "MMR": ["Birma", "Burma"],
    "TLS": ["Timor-Leste", "Ost-Timor"],
    "VAT": ["Vatikan"],
    "NLD": ["Holland"],
    "BLR": ["Weißrussland", "Weissrussland"],
    "KGZ": ["Kirgistan"],
    "HKG": ["Hong Kong", "HK", "Sonderverwaltungszone Hongkong"],
    "MAC": ["Macao", "Macao"],
    "KOR": ["Korea", "Republik Korea"],
    "PRK": ["Demokratische Volksrepublik Korea"],
    "ARE": ["VAE", "Emirate"],
    "SAU": ["Saudi Arabien"],
    "ZAF": ["Republik Südafrika", "RSA"],
    "SWE": ["Sverige"],
    "BIH": ["Bosnien", "Bosnien-Herzegowina"],
    "GRL": ["Groenland"],
    "PNG": ["Papua Neuguinea"],
    "DOM": ["Dom. Republik"],
    "CAF": ["ZAR"],
    "TUR": ["Türkiye"],
    "RUS": ["Russische Föderation"],
    "PSX": ["Palästinensische Gebiete"],
    "LKA": ["Ceylon"],
    "IRN": ["Persien"],
    "BRN": ["Brunei Darussalam"],
}


def key(text):
    text = unicodedata.normalize("NFD", text.lower().replace("ß", "ss"))
    text = "".join(c for c in text if unicodedata.category(c) != "Mn")
    return re.sub(r"[^a-z0-9]", "", text)


countries = {}
for f in features:
    p = f["properties"]
    code = p["ADM0_A3"]
    if code in DROP:
        continue
    code = MERGE.get(code, code)
    geom = shape(f["geometry"])
    if not geom.is_valid:
        geom = geom.buffer(0)
    c = countries.setdefault(code, {"id": code, "geoms": [], "names": set()})
    c["geoms"].append(geom)
    if code == p["ADM0_A3"]:
        c["name"] = NAMES.get(code, p["NAME_DE"])
    for field in ("NAME_DE", "NAME", "NAME_LONG", "NAME_EN", "ADMIN", "FORMAL_EN"):
        if p.get(field):
            c["names"].add(p[field])

for c in countries.values():
    c["geom"] = unary_union(c["geoms"]) if len(c["geoms"]) > 1 else c["geoms"][0]
    c["names"] |= set(ALIASES.get(c["id"], []))
    c["names"].add(c["name"])
    # Umlaute auch ausgeschrieben akzeptieren: Südafrika = Suedafrika.
    for n in list(c["names"]):
        spelled = n.replace("ä", "ae").replace("ö", "oe").replace("ü", "ue").replace("Ä", "Ae").replace("Ö", "Oe").replace("Ü", "Ue")
        c["names"].add(spelled)

# Eindeutige Suchschlüssel: Mehrdeutiges fliegt raus, der Anzeigename gewinnt immer.
owners = {}
for c in countries.values():
    for n in c["names"]:
        owners.setdefault(key(n), set()).add(c["id"])
for c in countries.values():
    keys = {key(n) for n in c["names"] if len(owners[key(n)]) == 1 and key(n)}
    keys.add(key(c["name"]))
    c["keys"] = sorted(keys)
names_seen = {}
for c in countries.values():
    assert key(c["name"]) not in names_seen, (c["name"], names_seen.get(key(c["name"])))
    names_seen[key(c["name"])] = c["id"]


# ---------------------------------------------------------------- Entfernungen
R = 6371.0


def to_xyz(lonlat):
    lon, lat = np.radians(lonlat[:, 0]), np.radians(lonlat[:, 1])
    return np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], axis=1)


def rings(geom):
    polys = geom.geoms if isinstance(geom, MultiPolygon) else [geom]
    for poly in polys:
        yield np.asarray(poly.exterior.coords)
        for hole in poly.interiors:
            yield np.asarray(hole.coords)


def points_and_segments(geom):
    pts, a, b = [], [], []
    for ring in rings(geom):
        xyz = to_xyz(ring)
        pts.append(xyz[:-1])
        a.append(xyz[:-1]); b.append(xyz[1:])
    return np.concatenate(pts), np.concatenate(a), np.concatenate(b)


def point_segment_min(P, A, B):
    """Kleinster Großkreisabstand (Bogenmaß) von Punkten P zu Bögen AB."""
    N = np.cross(A, B)
    norm = np.linalg.norm(N, axis=1)
    ok = norm > 1e-12
    N[ok] /= norm[ok][:, None]
    best = np.inf
    for start in range(0, len(P), 1500):
        p = P[start:start + 1500]
        dots_a = np.clip(p @ A.T, -1, 1)
        dots_b = np.clip(p @ B.T, -1, 1)
        ends = np.minimum(np.arccos(dots_a), np.arccos(dots_b))
        t = p @ N.T
        foot = p[:, None, :] - t[:, :, None] * N[None, :, :]
        inside = (np.einsum("ijk,jk->ij", np.cross(A[None, :, :], foot), N) >= 0) & \
                 (np.einsum("ijk,jk->ij", np.cross(foot, B[None, :, :]), N) >= 0) & ok[None, :]
        arc = np.where(inside, np.abs(np.arcsin(np.clip(t, -1, 1))), np.inf)
        best = min(best, float(np.minimum(ends, arc).min()))
    return best


def border_distance(g1, g2):
    if g1.intersects(g2):
        return 0
    p1, a1, b1 = points_and_segments(g1)
    p2, a2, b2 = points_and_segments(g2)
    return round(R * min(point_segment_min(p1, a2, b2), point_segment_min(p2, a1, b1)))


def lower_bound_ok(g1, g2, limit_deg=2.0):
    return g1.distance(g2) < limit_deg


distances = {}
for t in TARGETS:
    tg = countries[t]["geom"]
    distances[t] = {}
    for c in countries.values():
        distances[t][c["id"]] = 0 if c["id"] == t else border_distance(c["geom"], tg)
    print(t, sorted(distances[t].items(), key=lambda kv: kv[1])[:8], file=sys.stderr)


# ------------------------------------------------------------------- Umrisse
def simplify(geom):
    polys = geom.geoms if isinstance(geom, MultiPolygon) else [geom]
    biggest = max(p.area for p in polys)
    kept = []
    for p in polys:
        if p.area < 0.01 and p.area < biggest:
            continue
        tol = 0.18 if p.area > 4 else 0.02
        s = p.simplify(tol, preserve_topology=True)
        if s.is_empty:
            s = p
        for part in (s.geoms if isinstance(s, MultiPolygon) else [s]):
            kept.append(orient(part, sign=-1.0))  # d3: Außenring im Uhrzeigersinn
    return kept


def enc_ring(coords):
    flat = []
    for x, y in list(coords)[:-1]:
        flat += [round(x, 2), round(y, 2)]
    return flat


data = []
for c in sorted(countries.values(), key=lambda c: key(c["name"])):
    shape_out = []
    for poly in simplify(c["geom"]):
        shape_out.append([enc_ring(poly.exterior.coords)] + [enc_ring(h.coords) for h in poly.interiors])
    data.append({"id": c["id"], "name": c["name"], "keys": c["keys"], "shape": shape_out})

js = (
    "// Ländergrenzen aus Natural Earth 1:50m (gemeinfrei), vereinfacht.\n"
    "// Erzeugt mit scripts/build_globle_data.py. Nicht von Hand bearbeiten.\n"
    "// shape: Polygone als Liste von Ringen [lon, lat, lon, lat, ...].\n"
    "// distances: kürzester Abstand der Grenzen zum Zielland in km.\n"
    f"export const COUNTRIES = {json.dumps(data, ensure_ascii=False, separators=(',', ':'))};\n"
    f"export const DISTANCES = {json.dumps(distances, separators=(',', ':'))};\n"
)
open(out, "w").write(js)
print(len(data), "Länder,", len(js) // 1024, "KB", file=sys.stderr)
