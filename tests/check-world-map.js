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
const geometrySource = source.slice(source.indexOf('function koreaMapLandGeometry('), source.indexOf('    var PREF'));
const rendererSource = source.slice(source.indexOf('    function createMap('), source.indexOf('    function clear()'));
const makesMap = new Function('layer', 'paint', 'worldMapLandGeometry', 'worldMapLand', 'worldMapViewport', 'MM', 'isKorea', 'koreaDetailLand', 'koreaDetailBounds',
  geometrySource + rendererSource + '\nreturn {createMap, mapGeometry};'
);
const getMap = (isKorea) => makesMap(group, () => {}, globals.worldMapLandGeometry, globals.worldMapLand,
  globals.worldMapViewport, mm, isKorea, globals.koreaDetailLand, globals.koreaDetailBounds);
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
const koreaView = globals.worldMapViewport({ width: 65, height: 58, zoom: 21, longitude: 127.7, latitude: 37.3 }, 65 * mm, 58 * mm);
const korea = getMap(true).mapGeometry(koreaView);
const standard = getMap(false).mapGeometry(koreaView);
assert.ok(korea.flat(2).length > standard.flat(2).length * 4);
assert.deepEqual(korea, globals.worldMapLandGeometry(globals.koreaDetailLand, koreaView, true));
assert.deepEqual(standard, globals.worldMapLandGeometry(globals.worldMapLand, koreaView, true));
// Preserve the saved zoom even when the crop extends beyond the regional dataset.
const savedView = globals.worldMapViewport({ width: 65, height: 58, zoom: 8.8, longitude: 127.7, latitude: 37.3 }, 65 * mm, 58 * mm);
const wideKorea = getMap(true).mapGeometry(savedView);
assert.ok(wideKorea.flat(2).length > getMap(false).mapGeometry(savedView).flat(2).length * 3);
assert.deepEqual(wideKorea, globals.worldMapLandGeometry(globals.koreaDetailLand, savedView, true));
const broadView = globals.worldMapViewport({ width: 65, height: 58, zoom: 5, longitude: 127.7, latitude: 37.3 }, 65 * mm, 58 * mm);
assert.ok(getMap(true).mapGeometry(broadView).flat(2).length > getMap(false).mapGeometry(broadView).flat(2).length * 2);
for (const [x, y] of wideKorea.flat(2)) {
  assert.ok(x >= -1e-8 && x <= savedView.width + 1e-8 && y >= -1e-8 && y <= savedView.height + 1e-8);
}
const atlanticView = globals.worldMapViewport({ zoom: 4, longitude: -30, latitude: 25 }, 240, 160);
assert.deepEqual(getMap(true).mapGeometry(atlanticView), getMap(false).mapGeometry(atlanticView));
assert.ok(source.includes('if (isKorea) $.evalFile(new File(dir + "/world-map/korea-detail.jsxinc"));'));
console.log('세계지도 및 Magnific 한반도 프리셋의 데이터 선택, 크롭, JSX 구문과 긴 해안선 확인');
