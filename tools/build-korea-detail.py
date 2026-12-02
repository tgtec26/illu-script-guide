#!/usr/bin/env python3
"""NGII 디지털소축척 '대한민국주변도' GeoPackage -> 한반도 주변 지도의 육지 자료.

사용법 (shapely, pyproj 필요):
  python3 tools/build-korea-detail.py <주변도.gpkg> <korea-detail.jsxinc> <korea-detail.json>

- 입력: 해안선 레이어(LAEA 중심 38N 127.5E, WGS84). 국가_백지도 다각형은 섬과 만을 단순화해 쓰지 않는다.
- 해안선을 위경도로 되돌려 BOX로 자르고 면으로 만든다. 해안선을 건널 때마다 육지와 바다가 바뀌므로
  바다 한 점(SEA_SEED)에서 이웃 면으로 번져 가며 육지를 고른다.
- 저장 형식은 world-land와 같다: [bounds, [ring...]], 점은 [경도, -위도, ...] 평탄 배열.
- 같은 내용을 일러용 .jsxinc와 웹용 .json에 쓴다(웹 src/assets/korea-detail.json).
"""
import json
import sqlite3
import sys

import shapely
from pyproj import Transformer
from shapely import from_wkb
from shapely.geometry import LineString, Point, box
from shapely.ops import polygonize, unary_union
from shapely.strtree import STRtree

LAEA = "+proj=laea +lat_0=38 +lon_0=127.5 +x_0=0 +y_0=0 +datum=WGS84 +units=m +no_defs"
# 육지 자료가 있는 범위(경도 서·동, 위도 남·북). NGII 주변도 틀 안에 들어가는 사각형이다.
BOX = (105.0, 25.0, 155.0, 52.0)
SEA_SEED = (140.0, 30.0)  # 태평양
DECIMALS = 4  # 약 11 m
MIN_AREA = 1e-5  # 제곱도, 약 0.1 km2 미만 조각은 버린다
SEGMENT = 0.25  # 도, 이보다 긴 변은 나눈다(틀 가장자리가 투영에서 경선·위선을 따르도록)


def read_lines(path):
    db = sqlite3.connect("file:%s?mode=ro" % path, uri=True)
    lines = []
    for (blob,) in db.execute('select geom from "해안선"'):
        blob = bytes(blob)
        assert blob[:2] == b"GP"
        envelope = {0: 0, 1: 32, 2: 48, 3: 48, 4: 64}[(blob[3] >> 1) & 7]
        lines += list(from_wkb(blob[8 + envelope:]).geoms)
    return lines


def land_faces(lines):
    frame = box(*BOX)
    to_lonlat = Transformer.from_crs(LAEA, 4326, always_xy=True)
    pieces = []
    for line in lines:
        xs, ys = to_lonlat.transform(*zip(*line.coords))
        coords = list(zip(xs, ys))
        # 거의 닫힌 고리(수 m 틈)는 닫는다.
        if coords[0] != coords[-1] and Point(coords[0]).distance(Point(coords[-1])) < 1e-4:
            coords.append(coords[0])
        cut = frame.intersection(LineString(coords))
        if cut.is_empty:
            continue
        pieces += [g for g in (cut.geoms if hasattr(cut, "geoms") else [cut]) if g.geom_type == "LineString"]
    network = unary_union(pieces + [frame.exterior])
    faces = list(polygonize(network))
    tree = STRtree(faces)
    boundary = frame.exterior.buffer(1e-7)
    neighbours = [set() for _ in faces]
    for i, face in enumerate(faces):
        for j in tree.query(face):
            if j <= i:
                continue
            shared = face.boundary.intersection(faces[j].boundary)
            if shared.is_empty or shared.length == 0:
                continue
            if shared.difference(boundary).length > 1e-6:  # 틀 가장자리가 아니라 해안선을 공유
                neighbours[i].add(j)
                neighbours[j].add(i)
    seed = next(i for i, face in enumerate(faces) if face.contains(Point(SEA_SEED)))
    is_land = {seed: False}
    queue = [seed]
    while queue:
        i = queue.pop()
        for j in neighbours[i]:
            if j not in is_land:
                is_land[j] = not is_land[i]
                queue.append(j)
    assert len(is_land) == len(faces), "해안선 면이 하나로 이어지지 않음: %d/%d" % (len(is_land), len(faces))
    return [face for i, face in enumerate(faces) if is_land[i] and face.area > MIN_AREA]


def main(gpkg, out_jsxinc, out_json):
    entries = []
    for polygon in land_faces(read_lines(gpkg)):
        polygon = shapely.segmentize(polygon, SEGMENT)
        rings = []
        for ring in [polygon.exterior] + list(polygon.interiors):
            flat = []
            for lon, lat in ring.coords[:-1]:
                flat += [round(lon, DECIMALS), round(-lat, DECIMALS)]
            if len(flat) >= 6:
                rings.append(flat)
        if not rings:
            continue
        xs, ys = rings[0][0::2], rings[0][1::2]
        entries.append([[min(xs), min(ys), max(xs), max(ys)], rings])
    bounds = [BOX[0], -BOX[3], BOX[2], -BOX[1]]

    def array(v):
        return "[" + ",".join(array(x) if isinstance(x, list) else json.dumps(x) for x in v) + "]"

    with open(out_jsxinc, "w", encoding="utf-8") as f:
        f.write("/* NGII 디지털소축척 대한민국주변도 2025, 해안선 레이어에서 만든 육지. tools/build-korea-detail.py */\n")
        f.write("var koreaDetailBounds = %s;\n" % array(bounds))
        f.write("var koreaDetailLand = [\n" + ",\n".join(array(e) for e in entries) + "\n];\n")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump({"bounds": bounds, "land": entries}, f, separators=(",", ":"))
    verts = sum(len(r) // 2 for e in entries for r in e[1])
    print("polygons", len(entries), "vertices", verts, "bounds", bounds, "shapely", shapely.__version__)


if __name__ == "__main__":
    if len(sys.argv) != 4:
        sys.exit(__doc__)
    main(*sys.argv[1:])
