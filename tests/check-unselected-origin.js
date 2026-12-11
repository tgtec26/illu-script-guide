const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('스크립트/00_세팅/ui_tab_helper.jsxinc', 'utf8');
function fixture(selection) {
  const boards = [{ artboardRect: [200, 700, 800, 300] }];
  boards.getActiveArtboardIndex = () => 0;
  const doc = { selection, artboards: boards, activeView: { centerPoint: [999, -999] } };
  const ctx = { $: { global: {} }, app: { documents: [doc], activeDocument: doc } };
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  return { ctx, doc };
}
// 2026-12-11 사용자 결정: 선택 없이 그리는 그림은 활성 대지가 아니라 지금 보고 있는 화면 가운데에서 시작한다
let { ctx, doc } = fixture([]);
assert.deepEqual(Array.from(ctx.getScriptStartCenter(doc)), [999, -999], '선택이 없으면 보고 있는 화면 가운데(대지 가운데 [500, 500]가 아님)');
doc.selection = [{}];
assert.deepEqual(Array.from(ctx.getScriptStartCenter(doc)), [999, -999], '미리보기 선택도 화면 가운데');
const input = { type: 'edittext', text: '25', onChange() { this.applied = this.text; } };
const bar = { type: 'scrollbar', minvalue: -100, maxvalue: 100 };
const row = { children: [{ type: 'statictext', text: '가로' }, input, bar] };
const panel = { type: 'panel', text: '위치', children: [row] };
ctx.resetUnselectedPositionRows({ children: [panel] });
assert.equal(input.text, '0');
assert.equal(input.applied, '0');
({ ctx, doc } = fixture([{}]));
assert.deepEqual(Array.from(ctx.getScriptStartCenter(doc)), [999, -999], '선택이 있어도 화면 가운데');
input.text = '25';
ctx.resetUnselectedPositionRows({ children: [panel] });
assert.equal(input.text, '25', '선택이 있으면 저장 위치 유지');
// 활성 대지를 읽는 스크립트는 위치 범위만 대지 크기로 잡는 곳(세계지도·해안선 지구본)과 대지 자체를 다루는 도구뿐이다.
// 나머지가 대지 가운데에 그리면 화면을 옮겨 둔 사용자에게 미리보기가 보이지 않는다
const path = require('node:path');
const ALLOWED = ['세계지도.jsx', '해안선 지구본.jsx', '2mm 맞춤.jsx', '그룹 해제.jsx', '대지별 내보내기.jsx'];
(function walk(dir) {
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) { walk(full); continue; }
    if (!/\.jsx(inc)?$/.test(name) || ALLOWED.includes(name.normalize('NFC'))) continue;
    assert.ok(!fs.readFileSync(full, 'utf8').includes('getActiveArtboardIndex'), `${name}: 선택 없는 그림을 대지 가운데가 아니라 화면 가운데에`);
  }
})('스크립트');
console.log('check-unselected-origin ok');
