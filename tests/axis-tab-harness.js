// 그래프·표.jsx 축 탭을 통째로 잘라 가짜 ScriptUI·문서로 돌리는 공용 도구 (check-axis-*.js가 쓴다)
// 좌표는 원점이 (0, 0), 가로축 길이 X_LENGTH, 세로축 길이 Y_LENGTH(pt, 위가 +)다
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const MM = 2.834645669;
const X_LENGTH = 80 * MM, Y_LENGTH = 60 * MM;
const scriptPath = path.join(__dirname, '..', '스크립트', '06_도형', '그래프·표.jsx');
const cutEngine = (source) => source.slice(source.indexOf('// ==== 축 눈금 ===='), source.indexOf('// ==== 그래프 마커 ===='));
const engineSource = cutEngine(fs.readFileSync(scriptPath, 'utf8'));
const near = (actual, expected, message) => assert.ok(Math.abs(actual - expected) < 1e-6, `${message}: ${actual} (기대 ${expected})`);

function control(type, args) {
    const item = { type, children: [], value: undefined, text: '', enabled: true, preferredSize: {} };
    if (type === 'scrollbar') [item.value, item.minvalue, item.maxvalue] = args.slice(1);
    else if (type === 'dropdownlist') {
        // 번호를 넣으면 그 항목(ListItem)이 된다
        item.items = (args[1] || []).map((text, index) => ({ text, index }));
        let selected = null;
        Object.defineProperty(item, 'selection', { get: () => selected, set: (v) => { selected = typeof v === 'number' ? item.items[v] : v; } });
    }
    else item.text = args[1] === undefined ? '' : args[1];
    if (type === 'radiobutton' || type === 'checkbox') item.value = false;
    item.add = (childType, ...childArgs) => {
        const child = control(childType, childArgs);
        item.children.push(child);
        return child;
    };
    return item;
}

function group() {
    const item = { items: [], texts: [], groups: [], translate() {}, remove() {}, zOrder() {} };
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
    item.groupItems = { add() { const child = group(); item.groups.push(child); return child; } };
    return item;
}

// 글자 윤곽: 가로쓰기는 글자마다 폭 4·높이 6. 세로쓰기는 글자마다 폭 8·높이 8이고, 가로로 눕힌 글자(TateChuYoko)는
// 이어진 것끼리 한 칸(높이 8)에 글자마다 폭 4로 놓인다. 세로줄(\r)은 왼쪽으로 행간(자동이면 9.6)만큼씩 간다
function textFrame(contents = '', left = 0, top = 0, orientation = null, attributes = {}, flat = []) {
    const frame = { contents, left, top, orientation, flat, fonts: [], shifts: [] };
    frame.textRange = {
        characterAttributes: attributes,
        get characters() {
            return [...frame.contents].map((c, i) => ({
                characterAttributes: {
                    set baselineDirection(value) { frame.flat[i] = value === 'tate-chu-yoko'; },
                    set textFont(value) { frame.fonts[i] = value; },
                    set baselineShift(value) { frame.shifts[i] = value; },
                },
                remove() { frame.contents = frame.contents.slice(0, i) + frame.contents.slice(i + 1); },
            }));
        },
    };
    // 세로줄마다 [가운데 x(첫 줄이 0), 폭, 칸 수]
    frame.columns = () => {
        const columns = [[0, 8, 0]];
        let run = 0;
        [...frame.contents].forEach((c, i) => {
            const column = columns[columns.length - 1];
            if (c === '\r') { run = 0; columns.push([column[0] - (attributes.autoLeading === false ? attributes.leading : 9.6), 8, 0]); return; }
            run = frame.flat[i] ? run + 1 : 0;
            if (run <= 1) column[2]++;
            column[1] = Math.max(column[1], 4 * run);
        });
        return columns;
    };
    frame.bounds = () => {
        if (frame.orientation !== 'vertical') return [frame.left, frame.top, frame.left + 4 * frame.contents.length, frame.top - 6];
        const columns = frame.columns();
        const width = Math.max(...columns.map(([x, w]) => x + w / 2)) - Math.min(...columns.map(([x, w]) => x - w / 2));
        return [frame.left, frame.top, frame.left + width, frame.top - 8 * Math.max(...columns.map((c) => c[2]))];
    };
    frame.duplicate = () => textFrame(frame.contents, frame.left, frame.top, frame.orientation, { ...attributes }, [...frame.flat]);
    frame.createOutline = () => ({ geometricBounds: frame.bounds(), remove() {} });
    frame.remove = () => {};
    frame.translate = (dx, dy) => { frame.left += dx; frame.top += dy; };
    frame.move = (target) => target.texts.push(frame);
    return frame;
}

// 저장 문자열 하나로 축 탭을 연다
function openAxisTab(settings, source = engineSource) {
    const prefs = { 'AxisTickMarks/settings': settings };
    const drawn = [], alerts = [];
    const doc = {
        selection: [],
        groupItems: { add() { const g = group(); drawn.push(g); return g; } },
        textFrames: { add: () => textFrame() },
    };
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
        alert: (text) => alerts.push(text),
        applyDashPatternToItems() {},
        CMYKColor: function () {},
        ElementPlacement: {}, ZOrderMethod: {}, TextOrientation: { VERTICAL: 'vertical' }, BaselineDirectionType: { TateChuYoko: 'tate-chu-yoko' },
        noSelection: true,
        loadFrame: (key, w, h) => ({ w, h }),
        viewCenterPoint: () => [X_LENGTH / 2, Y_LENGTH / 2],
    });
    const engine = vm.runInContext(source + '\nmakeAxisTicksEngine()', context);
    const page = control('group', []);
    assert.equal(engine.addRows(page), null);
    const panel = (title) => {
        const found = page.children.find((c) => c.type === 'panel' && c.text === title);
        assert.ok(found, `'${title}' 패널이 있어야 한다`);
        return found;
    };
    const row = (title, label) => {
        const found = panel(title).children.find((r) => r.children[0] && r.children[0].text === label);
        assert.ok(found, `${title} 패널에 '${label}' 행이 있어야 한다`);
        const pick = (type) => found.children.find((c) => c.type === type);
        return { group: found, input: pick('edittext'), slider: pick('scrollbar'), reset: pick('button') };
    };
    const last = () => drawn[drawn.length - 1];
    // 마지막으로 그린 그림의 물결: 점 2개짜리 선 중 손잡이가 나온 것. 가운데가 축을 지나는 곳이다
    const waves = () => {
        const out = { x: [], y: [], right: [] };
        for (const line of last().items) {
            if (line.points.length !== 2 || line.pathPoints[0].rightDirection === line.points[0]) continue;
            const [a, b] = line.points;
            const middle = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
            if (Math.abs(middle[1]) < 1e-6) out.x.push(middle[0]);
            else if (Math.abs(middle[0]) < 1e-6) out.y.push(middle[1]);
            else { near(middle[0], X_LENGTH, '오른쪽 축의 물결'); out.right.push(middle[1]); }
        }
        return out;
    };
    return { engine, page, panel, row, last, waves, alerts, saved: () => prefs['AxisTickMarks/settings'] };
}

module.exports = { MM, X_LENGTH, Y_LENGTH, cutEngine, engineSource, near, openAxisTab };
