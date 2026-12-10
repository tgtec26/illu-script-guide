// 그래프·표.jsx 축 탭: 축 생략의 폭(물결 두 개 사이의 축 방향 간격) 옵션 검사
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { MM, X_LENGTH, Y_LENGTH, engineSource, near, openAxisTab } = require('./axis-tab-harness');

// 눈금 0개, 범례·원점 0 끔
const common = (tag) => [tag, 0, 1, 1, 1, 0, 1, 1, 1, 0, '', '', 1, 0, 1, 0, 0, 0, 0, 0, 0, 100, 3];
const v9 = (x, y) => [...common('v9'), x, y].join('|');
const v10 = (x, y, xWidth, yWidth) => [...common('v10'), x, y, xWidth, yWidth].join('|'); // 폭이 축마다 따로였던 형식
const v11 = (x, y, breakWidth) => [...common('v11'), x, y, breakWidth].join('|');
const savedBreaks = (tab) => tab.saved().split('|').slice(23, 26);
const width = (pair) => pair[1] - pair[0];
const center = (pair) => (pair[0] + pair[1]) / 2;

const { graphAxisGap } = vm.runInContext(engineSource + '\n({graphAxisGap})', vm.createContext({}));

// 폭을 주지 않거나 처음 값(1.13mm)이면 예전 좌표와 같다. 짧은 축(12%)과 끝에 붙은 위치도 같다
for (const [length, percent, expected] of [[100, 20, [18.4, 21.6]], [20, 50, [8.8, 11.2]], [100, 1, [1.6, 4.8]], [10, 90, [8.2, 9.4]]]) {
    for (const gap of [graphAxisGap(0, length, percent), graphAxisGap(0, length, percent, 1.13)]) {
        near(gap[0], expected[0], `길이 ${length}, ${percent}% 시작`);
        near(gap[1], expected[1], `길이 ${length}, ${percent}% 끝`);
    }
}
assert.equal(graphAxisGap(0, 100, 0, 5), null, '위치 0이면 폭과 상관없이 생략하지 않는다');

// 넓혀도 물결은 축 안에 남고, 끝에서 예전과 같은 여유를 둔다
for (const percent of [1, 50, 90]) {
    for (const length of [10, 30, 226]) {
        const [from, to] = graphAxisGap(0, length, percent, 10);
        const margin = Math.min(3.2, length * 0.12) / 2;
        assert.ok(from >= margin - 1e-9 && to <= length - margin + 1e-9 && to > from, `길이 ${length}, ${percent}%: ${from}~${to}`);
    }
}

// 폭 칸이 없던 저장값(v9): 예전 그림 그대로, 폭은 처음 값
{
    const tab = openAxisTab(v9(30, 40));
    assert.equal(tab.row('축 생략', '폭').input.text, '1.13');
    assert.equal(tab.engine.commit(), true);
    const { x, y } = tab.waves();
    near(width(x), 3.2, '가로축 폭 처음 값'); near(center(x), X_LENGTH * 0.3, '가로 위치');
    near(width(y), 3.2, '세로축 폭 처음 값'); near(center(y), Y_LENGTH * 0.4, '세로 위치');
    assert.deepEqual(savedBreaks(tab), ['30', '40', '1.13']);
}

// 폭 하나가 두 축에 똑같이 반영되고 위치(물결 사이 가운데)는 그대로다. 저장하고 다시 열어도 같다
{
    const tab = openAxisTab(v9(30, 40));
    const check = (waves, mm) => {
        assert.ok(Math.abs(width(waves.x) / MM - mm) < 0.01, `가로축 ${mm}mm: ${width(waves.x) / MM}`);
        near(width(waves.y), width(waves.x), '두 축의 폭');
        near(center(waves.x), X_LENGTH * 0.3, '가로 위치'); near(center(waves.y), Y_LENGTH * 0.4, '세로 위치');
    };
    const row = tab.row('축 생략', '폭');
    row.input.text = '0.5'; row.input.onChange();
    check(tab.waves(), 0.5);
    row.slider.value = 6.04; row.slider.onChanging();
    assert.equal(row.input.text, '6', '스크롤바는 0.1 단계');
    check(tab.waves(), 6);
    assert.equal(tab.engine.commit(), true);
    assert.deepEqual(savedBreaks(tab), ['30', '40', '6']);
    const again = openAxisTab(tab.saved());
    assert.equal(again.engine.commit(), true);
    check(again.waves(), 6);

    // R은 저장값이 아니라 처음 값으로
    again.row('축 생략', '폭').reset.onClick();
    assert.equal(again.row('축 생략', '폭').input.text, '1.13');
    near(width(again.waves().x), 3.2, 'R 뒤 가로축 폭');
    near(width(again.waves().y), 3.2, 'R 뒤 세로축 폭');
}

// 폭이 축마다 따로 저장된 v10은 가로 폭을 두 축에 쓴다
{
    const tab = openAxisTab(v10(30, 40, 2, 5));
    assert.equal(tab.row('축 생략', '폭').input.text, '2');
    assert.equal(tab.engine.commit(), true);
    assert.deepEqual(savedBreaks(tab), ['30', '40', '2']);
}

// 범위 밖·숫자가 아닌 값
{
    assert.equal(openAxisTab(v11(30, 40, 99)).row('축 생략', '폭').input.text, '10');
    const row = openAxisTab(v11(30, 40, 'abc')).row('축 생략', '폭');
    assert.equal(row.input.text, '1.13');
    row.input.text = '0'; row.input.onChange();
    assert.equal(row.input.text, '0.5');
    row.input.text = '넓게'; row.input.onChange();
    assert.equal(row.input.text, '0.5', '숫자가 아니면 쓰던 값을 지킨다');
}
console.log('PASS: axis break width (defaults, old settings, one width for both axes, reset, limits)');
