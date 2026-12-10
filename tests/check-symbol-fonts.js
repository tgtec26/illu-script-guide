// 글자 서체 규칙: 한글·공백은 Spoqa, ASCII와 도(˘)는 GSMediumB1(변수는 이탤릭), 그 밖의 기호(℃ · ± ² ∞ …)는 HancomEQN.
// GSMediumB1은 · ± ° ∞ ≈ ≠ 자리에 첨자 글리프가 들어 있어 N·m이 N⁹m으로 나온다. 온도 단위는 °C로 넣어도 ℃ 한 글자로 그린다.
// 스크립트마다 글자 서체 함수를 모두 잘라 가짜 글상자로 돌린다
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const es3Lint = require('./es3-lint');

const FORM = [
    '01_물리학/에너지 준위', '01_물리학/역학 장치', '01_물리학/열기관 순환', '01_물리학/자기장 영역과 고리', '01_물리학/축전기 회로',
    '01_물리학/피스톤 실린더', '02_화학/루이스 전자점식', '02_화학/반응 경로 에너지 도표', '02_화학/상평형 그림', '02_화학/오비탈 전자 배치',
    '02_화학/화학 반응 모형', '02_화학/화학 전지', '03_생명과학/유전 정보 흐름', '04_지구과학/H-R도', '04_지구과학/날씨',
    '04_지구과학/반감기 그래프', '04_지구과학/일기 기호', '04_지구과학/천구', '04_지구과학/타원 궤도', '05_수학/쌓기나무',
];
const GRAPH = ['02_화학/용해도 곡선', '04_지구과학/습도 그래프'];
const MATH = ['05_수학/기하', '05_수학/수학1', '05_수학/중학교 수학', '05_수학/확률과 통계'];

const FONTS = {
    korFont: 'KOR', engFont: 'ENG', italicFont: 'ITALIC', eqnFont: 'MATH', mathFont: 'MATH', symbolFont: 'SYMBOL', romanFont: 'ROMAN',
    FORM_KOR_FONT: 'KOR', FORM_ENG_FONT: 'ENG', FORM_ITALIC_FONT: 'ITALIC', FORM_MATH_FONT: 'MATH', FORM_SYMBOL_FONT: 'SYMBOL', FORM_ROMAN_FONT: 'ROMAN',
};
const HELPERS = ['isKoreanOrSpace', 'isVariableLetter', 'isSubscript', 'symbolKind', 'formSymbolKind', 'formSetFont', 'formSubFlags'];

const read = (name) => fs.readFileSync(path.join(__dirname, '..', '스크립트', `${name}.jsx`), 'utf8');
function block(source, start) {
    let depth = 0;
    for (let i = source.indexOf('{', start); i < source.length; i++) {
        if (source[i] === '{') depth++;
        if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
    }
    throw new Error('괄호가 맞지 않음');
}
function fakeFrame() {
    const attributes = [];
    const frame = { contents: '', attributes, geometricBounds: [0, 6, 10, 0], anchor: [0, 0], translate() {} };
    const at = (i) => (attributes[i] = attributes[i] || { size: 8 });
    const characters = new Proxy({}, { get: (_, i) => ({ characterAttributes: at(Number(i)) }) });
    // 전체 속성에 준 서체는 모든 글자에 간다
    const whole = new Proxy({}, { set: (_, key, value) => { [...frame.contents].forEach((c, i) => { at(i)[key] = value; }); return true; } });
    frame.textRange = { characters, characterAttributes: whole, paragraphAttributes: {} };
    return frame;
}
// 함수가 쓰는 이름을 채워 돌린다. 서체 변수는 그 탭(구역)에 정말 선언되어 있을 때만 준다
function compile(label, scope, code, expression) {
    const env = { ENG_BASELINE_PT: 0.5, FONT_PT: 8, SUB_SCALE: 0.7, LEGEND_LINE_HEIGHT: 1, grayK100: 0, formGray: () => 0, makeGray: () => 0, frames: [],
        FontBaselineOption: {}, Justification: {}, options: { fontSize: 8 } };
    for (const name of Object.keys(FONTS)) if (new RegExp(`var ${name} = `).test(scope)) env[name] = FONTS[name];
    const list = /var GS_SYMBOLS = ("[^"]*")/.exec(scope);
    if (list) env.GS_SYMBOLS = JSON.parse(list[1]);
    const helpers = HELPERS.filter((name) => !code.includes(`function ${name}(`) && scope.includes(`function ${name}(`))
        .map((name) => block(scope, scope.indexOf(`function ${name}(`)));
    try {
        return new Function(...Object.keys(env), `${helpers.join('\n')}\n${code}\nreturn ${expression};`)(...Object.values(env));
    } catch (e) { throw new Error(`${label}: ${e.message}`); }
}
function checkFonts(label, frame) {
    [...frame.contents].forEach((ch, i) => {
        const { textFont, baselineShift } = frame.attributes[i];
        const expected = /[가-힣 ]/.test(ch) ? ['KOR'] : /[!-~˘]/.test(ch) ? ['ENG', 'ITALIC'] : ['MATH'];
        assert.ok(expected.includes(textFont), `${label}: '${ch}'는 ${expected[0]} 서체여야 한다 (지금 ${textFont})`);
        assert.equal(baselineShift, textFont === 'ENG' || textFont === 'ITALIC' ? 0.5 : 0, `${label}: '${ch}' 기준선`);
    });
}
const SAMPLE = '온도 T(℃) N·m ±5 30˘ m² 2π ∞≈≠−';

// 글자 서체 함수: 탭마다 하나씩 있다. 구역은 바로 앞 '// ==== ' 표시부터 다음 표시까지
let count = 0;
for (const name of [...FORM, ...MATH]) {
    const source = read(name);
    es3Lint(source, name);
    const marks = [0, ...[...source.matchAll(/\n    \/\/ ==== /g)].map((m) => m.index), source.length];
    for (const found of source.matchAll(/function (formFonts|applyTextFonts|styleText)\(/g)) {
        const label = `${name}.jsx:${source.slice(0, found.index).split('\n').length}`;
        const section = marks.findIndex((mark) => mark > found.index);
        const scope = FORM.includes(name) ? source : source.slice(marks[section - 1], marks[section]);
        const apply = compile(label, scope, block(source, found.index), found[1]);
        const frame = fakeFrame();
        frame.contents = SAMPLE;
        try { apply(frame); } catch (e) { throw new Error(`${label}: ${e.message}`); }
        checkFonts(label, frame);
        count++;
    }
}

// 온도 단위: 글자를 넣는 함수가 °C를 ℃로, 각도의 °는 ˘로 바꾼다
for (const name of FORM) {
    const source = read(name);
    const start = source.indexOf('t.text = function(');
    assert.ok(start >= 0, `${name}: t.text`);
    const frame = fakeFrame();
    const fonts = block(source, source.indexOf('function formFonts('));
    const text = compile(name, source, `var t = {}, g = { textFrames: { add: function() { return frame; } } }, frame = null;\n${fonts}\n${block(source, start)};`,
        'function(f, s) { frame = f; t.text(s, 0, 0, 8); }');
    text(frame, '온도(°C) 30°');
    assert.equal(frame.contents, '온도(℃) 30˘', `${name}: 온도 단위와 각도`);
    checkFonts(`${name} t.text`, frame);
}
for (const name of GRAPH) {
    const source = read(name);
    es3Lint(source, name);
    const addText = compile(name, source, block(source, source.indexOf('function addText(')), 'addText');
    const frame = fakeFrame();
    addText({ textFrames: { add: () => frame } }, SAMPLE.replace('˘', ''));   // 이 둘에는 각도 글자가 없다
    checkFonts(`${name} addText`, frame);
    const title = /var (?:X_TITLE|DEGREE_C) = ("[^"]*\([^"]*\)")/.exec(source);
    assert.ok(JSON.parse(title[1]).endsWith('(℃)'), `${name}: 온도 단위는 ℃ 한 글자 (지금 ${title[1]})`);
}
// 중학교 수학의 축 범례(통계·실생활 그래프): 이름 칸에 °C로 넣어도 ℃로 그린다
{
    const source = read('05_수학/중학교 수학');
    const legends = [...source.matchAll(/function addLegends\(/g)].map((m) => block(source, m.index));
    assert.equal(legends.length, 2);
    for (const code of legends) {
        for (const kind of ['x', 'y']) {
            const frame = fakeFrame();
            const textFrames = [];
            textFrames.add = () => frame;
            const rows = block(source, source.indexOf('function legendRows('));
            new Function('previewGroup', 'legends', `var LEGEND_GAP_MM = 1, MM_TO_PT = 1, fontPt = 8, LEGEND_LINE_HEIGHT = 1, Justification = {};
                function makeGray() {} function applyTextFonts() {} function applyStackedFonts(f, s) { if (/°/.test(s)) throw new Error(s); }
                function legendTop() { return 0; } function legendRight() { return 0; }
                ${rows}\n${code}\naddLegends({ legends: legends });`)({ textFrames }, [{ kind, text: '온도(°C)', at: [0, 0] }]);
            assert.equal(frame.contents, kind === 'x' ? '온도(℃)' : '온\r도\r(℃)');
        }
    }
}
console.log(`ok symbol-fonts (글자 서체 함수 ${count}개)`);
