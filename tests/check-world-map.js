const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..', '스크립트', '04_지구과학');
const core = path.join(root, 'world-map');
const globals = vm.createContext({});
for (const file of ['world-map-core.jsxinc', 'world-land.jsxinc']) {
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
const createMap = new Function('layer', 'paint', 'worldMapLandGeometry', 'worldMapLand', 'worldMapViewport', 'MM', 'isKorea',
  source.slice(source.indexOf('    function createMap('), source.indexOf('    function clear()')) + '\nreturn createMap;'
)(group, () => {}, globals.worldMapLandGeometry, globals.worldMapLand, globals.worldMapViewport, mm, false);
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
console.log('세계지도 크롭 범위, JSX 구문, 긴 해안선의 직선 패스 확인');
