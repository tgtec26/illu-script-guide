// 그래프·표.jsx 축 탭: 'Y축 2개'(오른쪽 끝에 Y축을 하나 더) 검사. L자와 사각형에 모두 켤 수 있고, 오른쪽 Y축의 옵션은 왼쪽과 따로 움직인다
// 모양은 2026학년도 수능 생명과학Ⅱ 16번 그래프와 같다: X축 화살촉 끝이 오른쪽 Y축에 닿고, 오른쪽 0은 X축 높이에 놓인다
const assert = require('node:assert/strict');
const { MM, X_LENGTH, Y_LENGTH, near, openAxisTab } = require('./axis-tab-harness');

const ARROW_MARGIN = 3 * MM;
// 왼쪽 Y: 눈금 5개, 1부터 1씩, 간격 1mm / X: 눈금 4개, 10부터 10씩 / 범례 시간·거리 / 원점 0·화살촉 켬
function settings(changes = {}, right = {}) {
    const o = { yCount: 5, xCount: 4, xGrid: 0, yGrid: 0, box: 0, arrow: 1, legendCenter: 0, xBreak: 0, yBreak: 0, width: 1.13, ...changes };
    const r = { on: 1, count: 4, start: 20, step: 20, offset: '0.5', grid: 0, legend: '속력', zero: 1, breakAt: 0, ...right };
    return ['v12', o.yCount, 1, 1, 1, o.xCount, 10, 10, 1, 1, '시간', '거리', 1, 1, o.arrow, o.box, o.legendCenter, o.xGrid, o.yGrid, 0, 0, 100, 3,
        o.xBreak, o.yBreak, o.width, r.on, r.count, r.start, r.step, r.offset, r.grid, r.legend, r.zero, r.breakAt].join('|');
}
function draw(saved) {
    const tab = openAxisTab(saved);
    assert.equal(tab.engine.commit(), true);
    const g = tab.last();
    const isTick = (a, b) => (line) => line.points.length === 2 && a(line.points) && b(line.points);
    return {
        tab, g,
        heads: g.items.filter((line) => line.points.length === 6).map((line) => line.points[0]),
        leftTicks: g.items.filter(isTick((p) => p[0][0] === 0 && p[0][1] === p[1][1], (p) => Math.abs(p[1][0] - MM) < 1e-6)).map((l) => l.points[0][1]),
        rightTicks: g.items.filter(isTick((p) => Math.abs(p[0][0] - X_LENGTH) < 1e-6 && p[0][1] === p[1][1], (p) => Math.abs(p[1][0] - (X_LENGTH - MM)) < 1e-6)).map((l) => l.points[0][1]),
        xTicks: g.items.filter(isTick((p) => p[0][0] === p[1][0], (p) => p[0][1] === 0 && Math.abs(p[1][1] - MM) < 1e-6)).map((l) => l.points[0][0]),
        grid: g.groups[0].items.map((line) => line.points),
        // 오른쪽 축보다 오른쪽에서 시작하는 글자 = 오른쪽 Y축의 숫자와 범례
        right: g.texts.filter((t) => t.left > X_LENGTH + 0.5),
        left: g.texts.filter((t) => t.bounds()[2] < 0),
    };
}
const texts = (frames) => frames.map((t) => t.contents);
const sorted = (values) => [...values].sort((a, b) => a - b);

// 모양: L자는 그대로(X축 화살촉 포함) 두고 오른쪽 끝에 Y축을 세운다. 화살촉은 세 끝에 하나씩
{
    const d = draw(settings());
    const axis = d.g.items.find((line) => line.points.length === 3);
    [[0, Y_LENGTH], [0, 0], [X_LENGTH, 0]].forEach((p, i) => {
        near(axis.points[i][0], p[0], `L자 점 ${i} x`); near(axis.points[i][1], p[1], `L자 점 ${i} y`);
    });
    const rightAxis = d.g.items.find((line) => line.points.length === 2 && line.points.every((p) => Math.abs(p[0] - X_LENGTH) < 1e-6) && line.points[1][1] > Y_LENGTH / 2);
    assert.ok(rightAxis, '오른쪽 Y축'); near(rightAxis.points[0][1], 0, '오른쪽 Y축 아래 끝');
    const tips = (heads) => heads.map((p) => p.map(Math.round).join()).sort();
    const threeTips = tips([[0, Y_LENGTH], [X_LENGTH, 0], [X_LENGTH, Y_LENGTH]]);
    assert.deepEqual(tips(d.heads), threeTips);
    assert.deepEqual(tips(draw(settings({ xBreak: 40, yBreak: 30 }, { breakAt: 60 })).heads), threeTips);
    assert.equal(draw(settings({ arrow: 0 })).heads.length, 0);

    // 눈금: 두 Y축은 갯수가 따로고, X축은 L자와 같다
    const leftStep = (Y_LENGTH - ARROW_MARGIN) / 5, rightStep = (Y_LENGTH - ARROW_MARGIN) / 4;
    assert.equal(d.leftTicks.length, 6); assert.equal(d.rightTicks.length, 5); assert.equal(d.xTicks.length, 5);
    sorted(d.leftTicks).forEach((y, i) => near(y, leftStep * i, `왼쪽 눈금 ${i}`));
    sorted(d.rightTicks).forEach((y, i) => near(y, rightStep * i, `오른쪽 눈금 ${i}`));
    sorted(d.xTicks).forEach((x, i) => near(x, (X_LENGTH - ARROW_MARGIN) / 4 * i, `X 눈금 ${i}`));

    // 숫자: 시작·간격·축과의 거리가 따로다. 오른쪽 숫자는 축 오른쪽에 왼쪽 끝을 맞춘다. 0은 오른쪽 축 맨 아래 눈금 높이
    assert.deepEqual(texts(d.right), ['20', '40', '60', '80', '속력', '0']);
    d.right.filter((t) => t.contents !== '속력').forEach((t) => near(t.left, X_LENGTH + 0.5 * MM, `오른쪽 숫자 ${t.contents}`));
    ['0', '20', '40', '60', '80'].forEach((label, i) => {
        const b = d.right.find((t) => t.contents === label).bounds();
        near((b[1] + b[3]) / 2, rightStep * i, `오른쪽 숫자 ${label} 높이`);
    });
    assert.deepEqual(texts(d.left), ['1', '2', '3', '4', '5', '거리', '0']);
    near(d.left[0].bounds()[2], -MM, '왼쪽 숫자');

    // 범례: 가장 긴 숫자(두 자리, 폭 8)에서 1mm 오른쪽, 위 끝 맞춤. 중앙이면 두 축 모두 가운데
    const legend = d.right.find((t) => t.contents === '속력');
    assert.equal(legend.orientation, 'vertical');
    near(legend.left, X_LENGTH + 0.5 * MM + 8 + MM, '오른쪽 범례'); near(legend.top, Y_LENGTH, '오른쪽 범례 위');
    const middle = draw(settings({ legendCenter: 1 }));
    for (const t of [middle.right.find((x) => x.contents === '속력'), middle.left.find((x) => x.contents === '거리')]) {
        const b = t.bounds();
        near((b[1] + b[3]) / 2, Y_LENGTH / 2, `${t.contents} 가운데`);
    }
}

// 끌 수 있는 것: 눈금 0개면 숫자도 없고(0은 남는다), 범례를 비우거나 0을 끄면 그것만 빠진다. 왼쪽은 그대로다
{
    const base = texts(draw(settings()).left);
    for (const [right, expected] of [[{ count: 0 }, ['속력', '0']], [{ legend: '' }, ['20', '40', '60', '80', '0']], [{ zero: 0 }, ['20', '40', '60', '80', '속력']]]) {
        const d = draw(settings({}, right));
        assert.deepEqual(texts(d.right), expected);
        assert.deepEqual(texts(d.left), base);
    }
}

// 축 생략: 위치는 두 Y축이 따로, 폭은 같이. 그 축의 눈금만 빠진다
{
    const d = draw(settings({ yBreak: 30, xBreak: 40, width: 3 }, { breakAt: 60 }));
    const waves = d.tab.waves();
    near((waves.x[0] + waves.x[1]) / 2, X_LENGTH * 0.4, 'X 생략 위치');
    near((waves.y[0] + waves.y[1]) / 2, Y_LENGTH * 0.3, '왼쪽 생략 위치');
    near((waves.right[0] + waves.right[1]) / 2, Y_LENGTH * 0.6, '오른쪽 생략 위치');
    near(waves.right[1] - waves.right[0], waves.y[1] - waves.y[0], '두 Y축의 폭');

    const only = draw(settings({}, { breakAt: 50 })); // 오른쪽만 생략: 오른쪽 가운데 눈금(40)만 빠진다
    assert.equal(only.tab.waves().y.length, 0); assert.equal(only.tab.waves().right.length, 2);
    assert.deepEqual(texts(only.right), ['20', '60', '80', '속력', '0']);
    assert.equal(only.leftTicks.length, 6);
    // X 보조선(세로)은 오른쪽 축이 끊긴 높이에서도 끊긴다
    const [from, to] = only.tab.waves().right;
    const vertical = draw(settings({ xGrid: 1 }, { breakAt: 50 })).grid;
    assert.equal(vertical.length, 8, 'X 눈금 4개 × 두 토막');
    vertical.forEach(([a, b]) => assert.ok(Math.max(a[1], b[1]) <= from + 1e-6 || Math.min(a[1], b[1]) >= to - 1e-6));
}

// 보조선: 오른쪽만 켜면 오른쪽 눈금 높이, 둘 다 켜고 높이가 겹치면 한 번만 긋는다
{
    const rightStep = (Y_LENGTH - ARROW_MARGIN) / 4;
    const heights = (d) => sorted(d.grid.map(([a]) => a[1]));
    const right = heights(draw(settings({}, { grid: 1 })));
    assert.equal(right.length, 4);
    right.forEach((y, i) => near(y, rightStep * (i + 1), `오른쪽 보조선 ${i}`));
    assert.equal(draw(settings({ yGrid: 1 })).grid.length, 5);
    assert.equal(draw(settings({ yGrid: 1 }, { grid: 1 })).grid.length, 8, '맨 위 높이만 겹친다');
    assert.equal(draw(settings({ yGrid: 1, yCount: 4 }, { grid: 1 })).grid.length, 4);
}

// 사각형 + Y축 2개: 오른쪽 변이 Y축이다. 선을 겹쳐 긋지 않고, 화살촉·축 생략 없이 눈금을 모서리까지 편다
{
    const box = { box: 1, yBreak: 30 };
    const d = draw(settings(box, { breakAt: 60 }));
    const isEdge = (line) => line.points.length === 2 && line.points.every((p) => Math.abs(p[0] - X_LENGTH) < 1e-6) && Math.abs(line.points[0][1] - line.points[1][1]) > 2 * MM;
    assert.equal(d.g.items.filter((line) => line.closed && line.points.length === 4).length, 1, '사각형 하나');
    assert.equal(d.g.items.filter(isEdge).length, 0, '오른쪽 변에 겹친 선');
    assert.equal(d.heads.length, 0);
    assert.deepEqual(d.tab.waves(), { x: [], y: [], right: [] });
    assert.equal(d.leftTicks.length, 6); assert.equal(d.rightTicks.length, 5);
    sorted(d.leftTicks).forEach((y, i) => near(y, Y_LENGTH / 5 * i, `사각형 왼쪽 눈금 ${i}`));
    sorted(d.rightTicks).forEach((y, i) => near(y, Y_LENGTH / 4 * i, `사각형 오른쪽 눈금 ${i}`));
    assert.deepEqual(texts(d.right), ['20', '40', '60', '80', '속력', '0']);
    assert.deepEqual(texts(d.left), texts(draw(settings(box, { on: 0 })).left));
    assert.equal(draw(settings(box, { grid: 1 })).grid.length, 3, '맨 위는 사각형 변이라 긋지 않는다');

    // X축 마지막 숫자가 오른쪽 모서리 아래에 온다: 오른쪽 0은 그 숫자에서 0.5mm 위로 띄운다. 숫자가 없으면 X축 높이 그대로
    const zero = d.right.find((t) => t.contents === '0').bounds();
    const lastX = d.g.texts.find((t) => t.contents === '40' && t.left < X_LENGTH).bounds();
    near((lastX[0] + lastX[2]) / 2, X_LENGTH, 'X축 마지막 숫자');
    near(zero[3] - lastX[1], 0.5 * MM, '오른쪽 0과 X축 마지막 숫자 사이');
    const noX = draw(settings({ box: 1, xCount: 0 })).right.find((t) => t.contents === '0').bounds();
    near((noX[1] + noX[3]) / 2, 0, 'X 숫자가 없을 때 오른쪽 0');
    const saved = settings(box, { breakAt: 60 });
    assert.equal(d.tab.saved(), saved);
}

// 저장: 다시 열어도 같다. 오른쪽 축이 없던 저장값(v11)은 L자로 열고 오른쪽 칸은 처음 값
{
    const saved = settings({ yBreak: 30 }, { breakAt: 60, grid: 1, zero: 0 });
    assert.equal(draw(saved).tab.saved(), saved);
    const old = ['v11', ...settings({ yBreak: 30 }).split('|').slice(1, 26)].join('|');
    const d = draw(old);
    assert.equal(d.right.length, 0); assert.equal(d.rightTicks.length, 0);
    assert.equal(d.tab.row('눈금', '오른쪽').group.enabled, false);
    assert.deepEqual(d.tab.saved().split('|').slice(0, 26), ['v12', ...old.split('|').slice(1)]);
    assert.deepEqual(d.tab.saved().split('|').slice(26), ['0', '5', '1', '1', '1', '0', '속력', '1', '0']);
    // Y축 2개를 끈 사각형에는 오른쪽 Y축 옵션이 끼어들지 않는다
    assert.equal(draw(settings({ box: 1 }, { on: 0, breakAt: 50, grid: 1 })).right.length, 0);
}

// 창: 'Y축 2개'는 형태(L자·사각형)와 따로 켜고 끈다. 오른쪽 칸의 잘못된 숫자는 Y축 2개일 때만 막는다
// 오른쪽 축의 눈금 칸은 눈금 표의 '오른쪽' 줄(첫 입력칸이 시작값), 축 생략은 축 생략 패널의 '오른쪽' 줄이다
{
    const tab = openAxisTab(settings({}, { on: 0 }));
    const [, lShape, box, double] = tab.page.children[0].children;
    assert.deepEqual([lShape.value, box.value, double.value, double.text, double.type], [true, false, false, 'Y축 2개', 'checkbox']);
    tab.row('눈금', '오른쪽').input.text = '가';
    assert.equal(tab.engine.commit(), true);
    double.value = true; double.onClick();
    assert.equal(tab.row('눈금', '오른쪽').group.enabled, true);
    assert.equal(tab.engine.commit(), false);
    assert.equal(tab.alerts.length, 1);
    const start = tab.row('눈금', '오른쪽').input;
    start.text = '-5'; start.onChanging();
    assert.ok(texts(tab.last().texts).includes('-5'));
    const at = tab.row('축 생략', '오른쪽');
    at.slider.value = 40; at.slider.onChanging();
    assert.equal(at.input.text, '40'); assert.equal(tab.waves().right.length, 2); assert.equal(tab.waves().y.length, 0);
    at.reset.onClick();
    assert.equal(at.input.text, '0'); assert.equal(tab.waves().right.length, 0);
    lShape.value = false; box.value = true; box.onClick();
    assert.equal(double.value, true); assert.equal(tab.row('눈금', '오른쪽').group.enabled, true);
    assert.ok(tab.last().items.some((line) => line.closed)); assert.ok(texts(tab.last().texts).includes('-5'));
    double.value = false; double.onClick();
    assert.equal(box.value, true); assert.equal(tab.row('눈금', '오른쪽').group.enabled, false);
    assert.ok(!texts(tab.last().texts).includes('-5'));
}
console.log('PASS: two Y axes (L and box shape, independent ticks, labels, legend, zero, breaks, grid, settings, dialog)');
