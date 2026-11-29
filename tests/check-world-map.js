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
assert.doesNotThrow(() => new vm.Script(fs.readFileSync(path.join(root, '세계지도.jsx'), 'utf8')));
console.log('세계지도 크롭 범위와 JSX 구문 확인');
