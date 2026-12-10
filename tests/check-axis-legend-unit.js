// 그래프·표.jsx 축 탭: Y축 범례의 괄호 검사 (그림 원칙 8.2, 다른 스크립트의 legendRows와 같은 규칙)
// 한글 없는 단위 괄호 (℃)·(m/s)는 좌우 괄호째 가로 한 줄, 한글이 든 괄호 (상댓값)은 세로쓰기 괄호 ︵ ︶로 쌓는다
const assert = require('node:assert/strict');
const { MM, X_LENGTH, Y_LENGTH, near, openAxisTab } = require('./axis-tab-harness');

// 눈금 없음, 축과 숫자 간격 1mm, 범례 간격 1mm → 범례는 축에서 2mm 떨어진다
function legends(left, right = '', center = 0) {
    const tab = openAxisTab(['v12', 0, 1, 1, 1, 0, 1, 1, 1, 1, '속력(m/s)', left, 1, 0, 0, 0, center, 0, 0, 0, 0, 100, 3, 0, 0, 1.13,
        1, 0, 1, 1, 1, 0, right, 0, 0].join('|'));
    assert.equal(tab.engine.commit(), true);
    const vertical = tab.last().texts.filter((t) => t.orientation === 'vertical');
    return { left: vertical[0], right: vertical[1], x: tab.last().texts.find((t) => t.orientation !== 'vertical') };
}
// 가로로 눕힌 부분은 [ ]로 감싸 보인다
const shown = (t) => [...t.contents].map((c, i) => (t.flat[i] && !t.flat[i - 1] ? '[' : '') + c + (t.flat[i] && !t.flat[i + 1] ? ']' : '')).join('');

for (const [text, expected] of [
    ['온도(℃)', '온도[(℃)]'],
    ['속력(m/s)', '속력[(m/s)]'],
    ['농도(상댓값)', '농도︵상댓값︶'],
    ['에너지(kJ/mol)', '에너지[(kJ/mol)]'],
    ['농도(상댓값)(g/L)', '농도︵상댓값︶[(g/L)]'],
    ['농도(g/L)(상댓값)', '농도[(g/L)]︵상댓값︶'],
    ['효모의 수', '효모의 수'],
    ['온도(', '온도︵'], // 입력하는 중
    ['온도()', '온도︵︶'],
]) {
    const both = legends(text, text);
    assert.equal(shown(both.left), expected);
    assert.equal(shown(both.right), expected, '오른쪽 Y축');
}

// 간격은 가로로 넓어진 단위의 끝에서 잰다. 위 끝·가운데 맞춤은 그대로다
{
    const d = legends('온도(℃)', '속력(m/s)');
    near(d.left.bounds()[2], -2 * MM, '왼쪽 범례의 오른쪽 끝');
    near(d.right.bounds()[0], X_LENGTH + 2 * MM, '오른쪽 범례의 왼쪽 끝');
    near(d.right.bounds()[2] - d.right.bounds()[0], 20, '(m/s) 폭');
    near(d.left.top, Y_LENGTH, '위 끝'); near(d.right.top, Y_LENGTH, '위 끝');
    const m = legends('온도(℃)', '', 1).left.bounds();
    near((m[1] + m[3]) / 2, Y_LENGTH / 2, '가운데');
    assert.equal(d.x.contents, '속력(m/s)'); assert.equal(d.x.flat.length, 0); // X축 범례는 원래 가로
}

// ;로 세로줄을 나눈 범례: 가로 단위가 옆 줄을 덮지 않는다. 단위가 없으면 행간을 건드리지 않는다
for (const text of ['속력;(m/s)', '온도(℃);압력(hPa)', '에너지(kJ/mol);변화']) {
    const t = legends(text).left;
    const [a, b] = t.columns();
    const space = a[0] - a[1] / 2 - (b[0] + b[1] / 2);
    assert.ok(space >= 1.6 - 1e-6, `${text} 세로줄 사이: ${space}`);
}
assert.equal(legends('효모의;수').left.textRange.characterAttributes.autoLeading, undefined);
assert.equal(legends('농도;(상댓값)').left.textRange.characterAttributes.autoLeading, undefined);
assert.equal(legends('속력(m/s)').left.textRange.characterAttributes.autoLeading, undefined);
console.log('PASS: Y legend units stay horizontal, Korean parentheses stack, columns do not overlap');
