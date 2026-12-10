// 그래프·표.jsx 축 탭: 축 생략의 폭(물결 두 개 사이의 축 방향 간격) 옵션 검사
// 축 탭 엔진을 통째로 잘라 가짜 ScriptUI·문서로 돌리고, 그려진 선의 좌표와 저장 문자열을 본다
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '..', '스크립트', '06_도형', '그래프·표.jsx'), 'utf8');
const engineSource = source.slice(source.indexOf('function graphAxisGap('), source.indexOf('// ==== 그래프 마커 ===='));

const MM = 2.834645669;
const X_LENGTH = 80 * MM, Y_LENGTH = 60 * MM;
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-6, `${message}: ${actual} (기대 ${expected})`);

function control(type, args) {
    const item = { type, children: [], value: undefined, text: '', enabled: true, preferredSize: {} };
    if (type === 'scrollbar') [item.value, item.minvalue, item.maxvalue] = args.slice(1);
    else if (type === 'dropdownlist') item.selection = null;
    else item.text = args[1] === undefined ? '' : args[1];
    item.add = (childType, ...childArgs) => {
        const child = control(childType, childArgs);
        item.children.push(child);
        return child;
    };
    return item;
}

function group() {
    const item = { items: [], translate() {}, remove() {}, zOrder() {} };
    item.pathItems = {
        get length() { return item.items.length; },
        add() {
            const line = {
                setEntirePath(points) {
                    line.points = points;
                    line.pathPoints = points.map((anchor) => ({ anchor, leftDirection: anchor, rightDirection: anchor }));
                },
                remove() { item.items.splice(item.items.indexOf(line), 1); },
            };
            line.parent = item;
            item.items.push(line);
            return line;
        },
    };
    item.groupItems = { add: group };
    return item;
}

// 저장 문자열 하나로 축 탭을 연다. 글자는 가짜 문서가 못 그리므로 눈금 0개·범례·원점 0을 끈 설정을 쓴다
function openAxisTab(settings) {
    const prefs = { 'AxisTickMarks/settings': settings };
    const drawn = [];
    const doc = { selection: [], groupItems: { add() { const g = group(); drawn.push(g); return g; } } };
    const context = vm.createContext({
        app: {
            activeDocument: doc,
            redraw() {},
            textFonts: { getByName: (name) => name },
            preferences: {
                getStringPreference: (key) => prefs[key] || '',
                setStringPreference: (key, value) => { prefs[key] = value; },
            },
        },
        CMYKColor: function () {},
        noSelection: true,
        loadFrame: (key, w, h) => ({ w, h }),
        artboardCenter: () => [X_LENGTH / 2, Y_LENGTH / 2],
    });
    const engine = vm.runInContext(engineSource + '\nmakeAxisTicksEngine()', context);
    const page = control('group', []);
    assert.equal(engine.addRows(page), null);
    const panel = page.children.find((c) => c.type === 'panel' && c.text === '축 생략');
    const row = (label) => {
        const found = panel.children.find((r) => r.children[0].text === label);
        assert.ok(found, `축 생략 패널에 '${label}' 행이 있어야 한다`);
        const pick = (type) => found.children.find((c) => c.type === type);
        return { input: pick('edittext'), slider: pick('scrollbar'), reset: pick('button') };
    };
    // 마지막으로 그린 그림의 물결 위치: 점 2개짜리 선 중 손잡이가 나온 것. 물결 가운데가 축을 지나는 곳이다
    const waves = () => {
        const out = { x: [], y: [] };
        for (const line of drawn[drawn.length - 1].items) {
            if (line.points.length !== 2 || line.pathPoints[0].rightDirection === line.points[0]) continue;
            const [a, b] = line.points;
            const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            if (Math.abs(middle[1]) < 1e-6) out.x.push(middle[0]); else out.y.push(middle[1]);
        }
        return out;
    };
    return { engine, row, waves, saved: () => prefs['AxisTickMarks/settings'] };
}

const common = (tag) => [tag, 0, 1, 1, 1, 0, 1, 1, 1, 0, '', '', 1, 0, 1, 0, 0, 0, 0, 0, 0, 100, 3];
const v9 = (x, y) => [...common('v9'), x, y].join('|');
const v10 = (x, y, xWidth, yWidth) => [...common('v10'), x, y, xWidth, yWidth].join('|'); // 폭이 축마다 따로였던 형식
const v11 = (x, y, breakWidth) => [...common('v11'), x, y, breakWidth].join('|');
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
    assert.equal(tab.row('폭').input.text, '1.13');
    assert.equal(tab.engine.commit(), true);
    const { x, y } = tab.waves();
    near(width(x), 3.2, '가로축 폭 처음 값'); near(center(x), X_LENGTH * 0.3, '가로 위치');
    near(width(y), 3.2, '세로축 폭 처음 값'); near(center(y), Y_LENGTH * 0.4, '세로 위치');
    assert.equal(tab.saved(), v11(30, 40, 1.13));
}

// 폭 하나가 두 축에 똑같이 반영되고 위치(물결 사이 가운데)는 그대로다. 저장하고 다시 열어도 같다
{
    const tab = openAxisTab(v9(30, 40));
    const check = (waves, mm) => {
        assert.ok(Math.abs(width(waves.x) / MM - mm) < 0.01, `가로축 ${mm}mm: ${width(waves.x) / MM}`);
        near(width(waves.y), width(waves.x), '두 축의 폭');
        near(center(waves.x), X_LENGTH * 0.3, '가로 위치'); near(center(waves.y), Y_LENGTH * 0.4, '세로 위치');
    };
    const row = tab.row('폭');
    row.input.text = '0.5'; row.input.onChange();
    check(tab.waves(), 0.5);
    row.slider.value = 6.04; row.slider.onChanging();
    assert.equal(row.input.text, '6', '스크롤바는 0.1 단계');
    check(tab.waves(), 6);
    assert.equal(tab.engine.commit(), true);
    assert.equal(tab.saved(), v11(30, 40, 6));
    const again = openAxisTab(tab.saved());
    assert.equal(again.engine.commit(), true);
    check(again.waves(), 6);

    // R은 저장값이 아니라 처음 값으로
    again.row('폭').reset.onClick();
    assert.equal(again.row('폭').input.text, '1.13');
    near(width(again.waves().x), 3.2, 'R 뒤 가로축 폭');
    near(width(again.waves().y), 3.2, 'R 뒤 세로축 폭');
}

// 폭이 축마다 따로 저장된 v10은 가로 폭을 두 축에 쓴다
{
    const tab = openAxisTab(v10(30, 40, 2, 5));
    assert.equal(tab.row('폭').input.text, '2');
    assert.equal(tab.engine.commit(), true);
    assert.equal(tab.saved(), v11(30, 40, 2));
}

// 범위 밖·숫자가 아닌 값
{
    assert.equal(openAxisTab(v11(30, 40, 99)).row('폭').input.text, '10');
    const row = openAxisTab(v11(30, 40, 'abc')).row('폭');
    assert.equal(row.input.text, '1.13');
    row.input.text = '0'; row.input.onChange();
    assert.equal(row.input.text, '0.5');
    row.input.text = '넓게'; row.input.onChange();
    assert.equal(row.input.text, '0.5', '숫자가 아니면 쓰던 값을 지킨다');
}
console.log('PASS: axis break width (defaults, old settings, one width for both axes, reset, limits)');
