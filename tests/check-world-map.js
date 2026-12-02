const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', '스크립트', '04_지구과학');
const core = path.join(root, 'world-map');
const globals = vm.createContext({});
for (const file of ['world-map-core.jsxinc', 'world-land.jsxinc', 'korea-detail.jsxinc']) {
  vm.runInContext(fs.readFileSync(path.join(core, file), 'utf8'), globals);
}
assert.ok(globals.worldMapLand.length > 1000);
const view = globals.worldMapViewport({ zoom: 4, longitude: 128, latitude: 22 }, 240, 160);
const shapes = globals.worldMapLandGeometry(globals.worldMapLand, view, true);
assert.ok(shapes.length > 12);
for (const [x, y] of shapes.flat(2)) assert.ok(x >= 0 && x <= 240 && y >= 0 && y <= 160);
assert.equal(globals.worldMapOptions({ width: 500 }).width, 300);
const source = fs.readFileSync(path.join(root, '세계지도.jsx'), 'utf8');
assert.doesNotThrow(() => new vm.Script(source));

// Illustrator 2027 rejects bulk paths with more than 1000 anchors.
const paths = [];
const group = {
  groupItems: { add: () => group },
  compoundPathItems: { add: () => group },
  pathItems: {
    rectangle: () => ({}),
    add() {
      const anchors = [];
      const item = {
        setEntirePath(points) {
          assert.ok(points.length <= 1000, `setEntirePath received ${points.length} anchors`);
          for (const anchor of points) anchors.push({ anchor, leftDirection: anchor, rightDirection: anchor });
        },
        pathPoints: { add() { const point = {}; anchors.push(point); return point; } },
      };
      paths.push({ item, anchors });
      return item;
    },
  },
  remove() {},
};
const mm = 72 / 25.4;
const geometrySource = source.slice(source.indexOf('function mapOverlayData('), source.indexOf('    var PREF'));
const rendererSource = source.slice(source.indexOf('    function createMap('), source.indexOf('    function clear()'));
const makesMap = new Function('layer', 'paint', 'worldMapLandGeometry', 'worldMapLand', 'worldMapViewport', 'worldMapPan',
  'koreaMapViewport', 'koreaMapPan', 'koreaMapLandGeometry', 'koreaMapPoint', 'MM', 'isKorea', 'koreaDetailLand', 'koreaDetailBounds',
  geometrySource + rendererSource + '\nreturn {createMap, mapGeometry, viewport, panView};'
);
const getMap = (isKorea) => makesMap(group, () => {}, globals.worldMapLandGeometry, globals.worldMapLand,
  globals.worldMapViewport, globals.worldMapPan, globals.koreaMapViewport, globals.koreaMapPan, globals.koreaMapLandGeometry,
  globals.koreaMapPoint, mm, isKorea, globals.koreaDetailLand, globals.koreaDetailBounds);
const { createMap } = getMap(false);
const defaults = globals.worldMapOptions();
const width = defaults.width * mm, height = defaults.height * mm;
const rings = globals.worldMapLandGeometry(globals.worldMapLand, globals.worldMapViewport(defaults, width, height), true).flat();
assert.ok(rings.some(ring => ring.length > 1000));
createMap(defaults, width / 2, -height / 2);
assert.equal(paths.length, rings.length);
for (const [i, {item, anchors}] of paths.entries()) {
  assert.ok(item.closed && item.evenodd);
  assert.deepEqual(anchors, Array.from(rings[i], ([x, y]) => {
    const anchor = [x, 0 - y];
    return { anchor, leftDirection: anchor, rightDirection: anchor };
  }));
}
// 한반도 지도는 국토지리정보원 대한민국주변도와 같은 LAEA 투영(중심 38°N 127.5°E)으로 그린다.
// PROJ(+proj=laea +lat_0=38 +lon_0=127.5 +datum=WGS84)로 구한 기준값. 웹 tests도 같은 표를 쓴다.
const laeaVectors = [[127.5,38,0,0],[126.978,37.566,-46117.0385,-48042.2886],[126.53,33.36,-90343.6315,-514248.4992],
  [131.8667,37.2417,387258.4,-75149.7662],[129.0756,35.1796,143545.1531,-311765.6331],[124.18,40,-283474.9549,227108.7452],
  [130.69,42.3,263179.411,481931.5116],[105,25,-2258599.4144,-1183366.2696],[155,52,1857237.8889,1852545.2851],
  [100,14,-2989006.0912,-2253771.5741],[166,62,1953293.9997,3125331.6982],[120,-30,-870909.1821,-7078710.9804],
  [-100,45,4586043.7137,7457614.8489],[170,10,4629645.5366,-2149381.5789]];
for (const [lon, lat, x, y] of laeaVectors) {
  const p = globals.koreaMapProject(lon, lat);
  assert.ok(Math.abs(p[0] - x) < 0.01 && Math.abs(p[1] - y) < 0.01, `LAEA ${lon},${lat}: ${p} != ${x},${y}`);
  const q = globals.koreaMapUnproject(x, y);
  assert.ok(Math.abs(q[0] - lon) < 1e-7 && Math.abs(q[1] - lat) < 1e-7, `역투영 ${x},${y}: ${q} != ${lon},${lat}`);
}
assert.equal(globals.koreaMapUnproject(1.3e7, 0), null);

const koreaOptions = { width: 65, height: 58, zoom: 21, longitude: 127.7, latitude: 37.3 };
const koreaView = globals.koreaMapViewport(koreaOptions, 65 * mm, 58 * mm);
assert.equal(koreaView.projection, 'laea');
// 크롭 가운데는 중심 경도·위도다. 세로 배율은 세계지도 줌과 같다(위도 1° ≈ 화면 scale).
const centre = globals.koreaMapPoint(koreaView, 127.7, 37.3);
assert.ok(Math.abs(centre[0] - koreaView.width / 2) < 1e-9 && Math.abs(centre[1] - koreaView.height / 2) < 1e-9);
const northStep = globals.koreaMapPoint(koreaView, 127.7, 38.3);
assert.ok(Math.abs((centre[1] - northStep[1]) / koreaView.scale - 0.9973) < 0.01);
// 왜곡 없음: 가로·세로 배율이 같다(위경도 그대로 그리면 가로가 1/cos 37.5° ≈ 1.26배 늘어난다).
function ground(lon, lat, dLon, dLat) {
  const r = Math.PI / 180, s = Math.sin(lat * r), n = 6378137 / Math.sqrt(1 - 0.00669437999014132 * s * s);
  const m = 6378137 * (1 - 0.00669437999014132) / Math.pow(1 - 0.00669437999014132 * s * s, 1.5);
  return [dLon * r * n * Math.cos(lat * r), dLat * r * m];
}
for (const [lon, lat] of [[127.7, 37.3], [125, 34], [130, 42], [124, 39]]) {
  const o = globals.koreaMapPoint(koreaView, lon, lat), e = globals.koreaMapPoint(koreaView, lon + 0.1, lat), n = globals.koreaMapPoint(koreaView, lon, lat + 0.1);
  const g = ground(lon + 0.05, lat + 0.05, 0.1, 0.1);
  const scaleEast = Math.hypot(e[0] - o[0], e[1] - o[1]) / koreaView.perMetre / g[0];
  const scaleNorth = Math.hypot(n[0] - o[0], n[1] - o[1]) / koreaView.perMetre / g[1];
  assert.ok(Math.abs(scaleEast / scaleNorth - 1) < 0.02, `가로세로 배율 ${lon},${lat}: ${scaleEast / scaleNorth}`);
  assert.ok(Math.abs(scaleEast - 1) < 0.03, `길이 배율 ${lon},${lat}: ${scaleEast}`);
}
// 서울-부산, 서울-제주 거리가 실제(대권 거리)와 1% 안에서 맞는다.
function haversine(a, b) {
  const r = Math.PI / 180, h = Math.sin((b[1] - a[1]) * r / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin((b[0] - a[0]) * r / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
}
for (const [a, b] of [[[126.978, 37.566], [129.0756, 35.1796]], [[126.978, 37.566], [126.53, 33.5]], [[124.4, 39.9], [130.7, 42.3]]]) {
  const p = globals.koreaMapPoint(koreaView, ...a), q = globals.koreaMapPoint(koreaView, ...b);
  const projected = Math.hypot(q[0] - p[0], q[1] - p[1]) / koreaView.perMetre;
  assert.ok(Math.abs(projected / haversine(a, b) - 1) < 0.01, `거리 ${a}-${b}: ${projected} vs ${haversine(a, b)}`);
}

const korea = getMap(true).mapGeometry(koreaView);
const standard = getMap(false).mapGeometry(globals.worldMapViewport(koreaOptions, 65 * mm, 58 * mm));
assert.ok(korea.flat(2).length > standard.flat(2).length * 2);
assert.deepEqual(korea, globals.koreaMapLandGeometry(globals.worldMapLand, globals.koreaDetailLand, globals.koreaDetailBounds, koreaView));
assert.deepEqual(korea, globals.koreaMapProjectLand(globals.koreaDetailLand, koreaView, globals.koreaMapViewBounds(koreaView)));
for (const [x, y] of korea.flat(2)) assert.ok(x >= -1e-8 && x <= koreaView.width + 1e-8 && y >= -1e-8 && y <= koreaView.height + 1e-8);
// 실제 위치: 육지(서울·부산·제주·울릉도 부근 바다 제외)와 바다.
function inside(polygons, point) {
  let odd = false;
  for (const polygon of polygons) for (const ring of polygon) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [x1, y1] = ring[i], [x2, y2] = ring[j];
      if ((y1 > point[1]) !== (y2 > point[1]) && point[0] < (x2 - x1) * (point[1] - y1) / (y2 - y1) + x1) odd = !odd;
    }
  }
  return odd;
}
for (const [lon, lat, land] of [[126.978, 37.566, true], [129.0, 35.5, true], [126.55, 33.4, true], [128.2, 36.5, true], [127.5, 40.0, true],
  [124.0, 36.0, false], [131.0, 37.8, false], [126.0, 32.8, false], [129.5, 34.2, false], [123.5, 38.5, false]]) {
  assert.equal(inside(korea, globals.koreaMapPoint(koreaView, lon, lat)), land, `${lon},${lat}`);
}
// 상세 자료 범위를 벗어나는 넓은 크롭은 세계 자료만 쓴다(접합부 없음).
const wideView = globals.koreaMapViewport({ width: 65, height: 58, zoom: 8.8, longitude: 127.7, latitude: 37.3 }, 65 * mm, 58 * mm);
assert.deepEqual(getMap(true).mapGeometry(wideView),
  globals.koreaMapProjectLand(globals.worldMapLand, wideView, globals.koreaMapViewBounds(wideView)));
for (const [x, y] of getMap(true).mapGeometry(wideView).flat(2)) {
  assert.ok(x >= -1e-8 && x <= wideView.width + 1e-8 && y >= -1e-8 && y <= wideView.height + 1e-8);
}
// 지구 전체보다 넓은 크롭도 그려진다.
const globeView = globals.koreaMapViewport({ width: 65, height: 58, zoom: 1, longitude: 127.7, latitude: 37.3 }, 65 * mm, 58 * mm);
assert.equal(globals.koreaMapViewBounds(globeView), null);
assert.ok(getMap(true).mapGeometry(globeView).length > 50);
// 옮기기: 드래그한 만큼 중심이 반대로 움직이고 다시 투영하면 같은 자리다.
const moved = globals.koreaMapPan(koreaView, 10, -6);
const movedView = globals.koreaMapViewport(Object.assign({}, koreaOptions, moved), 65 * mm, 58 * mm);
const shifted = globals.koreaMapPoint(movedView, 127.7, 37.3);
assert.ok(Math.abs(shifted[0] - (koreaView.width / 2 + 10)) < 0.05 && Math.abs(shifted[1] - (koreaView.height / 2 - 6)) < 0.05);
// 지도 자료(점·선·면)는 같은 투영을 쓴다.
const overlayOf = (input, view) => {
  globals.overlayView = view;
  return JSON.parse(vm.runInContext('JSON.stringify(mapOverlayData(' + JSON.stringify(input) + ', overlayView))', globals));
};
vm.runInContext(source.slice(source.indexOf('function mapOverlayData('), source.indexOf('// Split lines at the full rotated ink rectangle')), globals);
const drawn = overlayOf({ anchors: { P: [127.7, 37.3] }, features: [{ type: 'point', coordinates: 'P' }, { type: 'line', coordinates: [[126, 36], 'P'] }] }, koreaView);
assert.ok(Math.abs(drawn[0].point[0] - koreaView.width / 2) < 1e-9 && Math.abs(drawn[0].point[1] - koreaView.height / 2) < 1e-9);
assert.deepEqual(drawn[1].points[0], Array.from(globals.koreaMapPoint(koreaView, 126, 36)));
const worldDrawn = overlayOf({ features: [{ type: 'point', coordinates: [10, 10] }] }, globals.worldMapViewport({ zoom: 4, longitude: 10, latitude: 10 }, 240, 160));
assert.deepEqual(worldDrawn[0].point, [120, 80]);
assert.ok(source.includes('if (isKorea) $.evalFile(new File(dir + "/world-map/korea-detail.jsxinc"));'));
assert.equal(globals.koreaDetailBounds[0], 105);
console.log('세계지도 및 한반도 지도(NGII 주변도 자료, LAEA 투영)의 투영 기준값, 왜곡, 데이터 선택, 크롭, JSX 구문과 긴 해안선 확인');
