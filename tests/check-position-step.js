// 위치 패널의 가로·세로 행은 한 단계 0.5로 통일한다 (ui_tab_helper.jsxinc의 unifyPositionStep).
// 0.5보다 잘게 만든 행만 올리고, 더 큰 단계와 위치 패널 밖의 행은 그대로 둔다.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('스크립트/00_세팅/ui_tab_helper.jsxinc', 'utf8');
const ctx = { $: { global: {} }, app: { documents: [] } };
vm.createContext(ctx);
vm.runInContext(source, ctx);

function row(label, step) {
  const bar = { type: 'scrollbar', minvalue: -100, maxvalue: 100, stepdelta: step, jumpdelta: step * 10 };
  return { bar, children: [{ type: 'statictext', text: label }, { type: 'edittext', text: '0' }, bar] };
}
const fine = row('가로', 0.1), same = row('세로', 0.5), coarse = row('가로 이동', 1);
const outside = row('가로', 0.1), other = row('간격', 0.1);
const win = { children: [
  { type: 'panel', text: '위치', children: [fine, same, coarse, other] },
  { type: 'panel', text: '크기', children: [outside] },
] };
ctx.unifyPositionStep(win);
assert.deepEqual([fine.bar.stepdelta, fine.bar.jumpdelta], [0.5, 5], '0.1 단계는 0.5로');
assert.deepEqual([same.bar.stepdelta, same.bar.jumpdelta], [0.5, 5], '0.5 단계는 그대로');
assert.deepEqual([coarse.bar.stepdelta, coarse.bar.jumpdelta], [1, 10], '더 큰 단계는 그대로');
assert.equal(other.bar.stepdelta, 0.1, '위치 패널 안이라도 가로·세로 행이 아니면 그대로');
assert.equal(outside.bar.stepdelta, 0.1, '위치 패널 밖은 그대로');
console.log('check-position-step ok');
