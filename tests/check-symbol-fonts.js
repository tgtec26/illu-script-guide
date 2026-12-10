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
const MATH = ['05_수학/공통수학', '05_수학/기하', '05_수학/수학1', '05_수학/수학2', '05_수학/중학교 수학', '05_수학/확률과 통계'];

const FONTS = {
    korFont: 'KOR', engFont: 'ENG', italicFont: 'ITALIC', eqnFont: 'MATH', mathFont: 'MATH', symbolFont: 'SYMBOL', romanFont: 'ROMAN',
    FORM_KOR_FONT: 'KOR', FORM_ENG_FONT: 'ENG', FORM_ITALIC_FONT: 'ITALIC', FORM_MATH_FONT: 'MATH', FORM_SYMBOL_FONT: 'SYMBOL', FORM_ROMAN_FONT: 'ROMAN',
};
const HELPERS = ['isKoreanOrSpace', 'isVariableLetter', 'isSubscript', 'symbolKind', 'formSymbolKind', 'formSetFont', 'formSubFlags', 'textBounds'];

const read = (name) => fs.readFileSync(path.join(__dirname, '..', '스크립트', `${name}.jsx`), 'utf8');
function block(source, start) {
    let depth = 0;
    for (let i = source.indexOf('{', start); i < source.length; i++) {
        if (source[i] === '{') depth++;
        if (source[i] === '}' && --depth === 0) return source.slice(start, i + 1);
    }
    throw new Error('괄호가 맞지 않음');
}
// 글상자 크기는 일러에서 잰 값(글자 크기의 배수). HancomEQN만 기준선 아래로 길게 내려온다
const DESCENT = { KOR: 0.304, ENG: 0.289, ITALIC: 0.274, MATH: 1.38, SYMBOL: 0.154 };
function fakeFrame(copy) {
    const attributes = copy ? copy.attributes.map((a) => ({ ...a })) : [];
    const frame = { contents: copy ? copy.contents : '', attributes, anchor: copy ? [...copy.anchor] : [0, 0], rotate() {}, remove() {}, width: 10 };
    const at = (i) => (attributes[i] = attributes[i] || { size: 8 });
    const characters = new Proxy({}, { get: (_, i) => ({ characterAttributes: at(Number(i)) }) });
    // 전체 속성에 준 서체는 모든 글자에 간다
    const whole = new Proxy({}, { set: (_, key, value) => { [...frame.contents].forEach((c, i) => { at(i)[key] = value; }); return true; } });
    frame.textRange = { characters, characterAttributes: whole, paragraphAttributes: {} };
    const bounds = () => {
        const bottoms = [...frame.contents].map((c, i) => (at(i).baselineShift || 0) - (DESCENT[at(i).textFont] || 0.3) * 8);
        return [frame.anchor[0], frame.anchor[1] + 7, frame.anchor[0] + 10, frame.anchor[1] + Math.min(0, ...bottoms)];
    };
    frame.translate = (dx, dy) => { frame.anchor = [frame.anchor[0] + dx, frame.anchor[1] + dy]; };
    frame.duplicate = () => Object.assign(fakeFrame(frame), { createOutline: () => ({ geometricBounds: [frame.anchor[0], frame.anchor[1] + 6, frame.anchor[0] + 10, frame.anchor[1] - 0.5], remove() {} }) });
    Object.defineProperties(frame, {
        characters: { get: () => [...frame.contents].map((ch, i) => ({ contents: ch, characterAttributes: at(i) })) },
        geometricBounds: { get: bounds },
        height: { get: () => bounds()[1] - bounds()[3] },
        position: { get: () => [bounds()[0], bounds()[1]], set: (p) => { frame.anchor = [p[0], p[1] - 7]; } },
    });
    return frame;
}
const getByName = (name) => ({ 'SpoqaHanSansNeo-Regular': 'KOR', GSMediumB1: 'ENG', GSMediItaC1: 'ITALIC', HancomEQN: 'MATH', Batang: 'SYMBOL' })[name];
// 기호가 든 글자도 기호가 없는 글자와 같은 높이에 놓인다 (글상자 가운데로 맞추면 HancomEQN 때문에 4pt 넘게 위로 밀린다)
function checkPlace(label, place) {
    const plain = place('5. 5'), symbol = place('5· 5');
    assert.ok(Math.abs(plain - symbol) < 0.5, `${label}: 기호가 든 글자가 ${(symbol - plain).toFixed(1)}pt 밀린다`);
}
// 함수가 쓰는 이름을 채워 돌린다. 서체 변수는 그 탭(구역)에 정말 선언되어 있을 때만 준다
function compile(label, scope, code, expression) {
    const env = { ENG_BASELINE_PT: 0.5, FONT_PT: 8, SUB_SCALE: 0.7, LEGEND_LINE_HEIGHT: 1, grayK100: 0, formGray: () => 0, makeGray: () => 0, frames: [],
        FontBaselineOption: {}, Justification: {}, options: { fontSize: 8 }, app: { textFonts: { getByName } } };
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
    checkPlace(`${name} t.text`, (s) => { const f = fakeFrame(); text(f, s); return f.anchor[1]; });
}
// 글상자 아래쪽이나 높이로 자리를 잡는 곳은 모두 textBounds로 잰다
for (const name of [...MATH, '01_물리학/연속 촬영 운동', '02_화학/용해도 곡선', '03_생명과학/분류 계통도', '03_생명과학/유전 정보 흐름', '04_지구과학/수은주', '06_도형/3D']) {
    const source = read(name), lines = source.split('\n');
    lines.forEach((line, i) => {
        // 숫자만 쓰는 눈금 글자(xLabel, yLabel …)와 윤곽선으로 재는 글자는 빼고 본다
        const found = /var (\w+) = (frame|label|dimText|\w+\.frame)\.geometricBounds/.exec(line);
        if (!found || /function (glyphOffsets|formInkBounds|textBounds)\(/.test(lines.slice(Math.max(0, i - 12), i).join('\n')) || /glyphOffsets\(/.test(lines[i + 1])) return;
        assert.ok(!new RegExp(`\\b${found[1]}\\[3\\]`).test(lines.slice(i, i + 9).join('\n')), `${name}.jsx:${i + 1}: textBounds로 재야 한다`);
    });
    const measure = compile(name, source, block(source, source.indexOf('function textBounds(')), 'textBounds');
    const bottom = (s, fonts) => { const f = fakeFrame(); f.contents = s; [...s].forEach((c, i) => { f.attributes[i] = { size: 8, textFont: fonts[i] }; }); return measure(f)[3]; };
    assert.ok(Math.abs(bottom('5·', ['ENG', 'MATH']) + 8 * DESCENT.KOR) < 0.01, `${name}: 기호가 있으면 한글 서체 높이로 잰다`);
    assert.equal(bottom('55', ['ENG', 'ENG']), -8 * DESCENT.ENG, `${name}: 기호가 없으면 그대로`);
    assert.equal(bottom('\u3260', ['SYMBOL']), -8 * DESCENT.SYMBOL, `${name}: 항목 기호는 그대로`);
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
            const rows = ['legendRows', 'textBounds'].map((fn) => block(source, source.indexOf(`function ${fn}(`))).join('\n');
            new Function('app', 'previewGroup', 'legends', `var LEGEND_GAP_MM = 1, MM_TO_PT = 1, fontPt = 8, LEGEND_LINE_HEIGHT = 1, Justification = {};
                function makeGray() {} function applyTextFonts() {} function applyStackedFonts(f, s) { if (/°/.test(s)) throw new Error(s); }
                function legendTop() { return 0; } function legendRight() { return 0; }
                ${rows}\n${code}\naddLegends({ legends: legends });`)({ textFonts: { getByName } }, { textFrames }, [{ kind, text: '온도(°C)', at: [0, 0] }]);
            assert.equal(frame.contents, kind === 'x' ? '온도(℃)' : '온\r도\r(℃)');
        }
    }
}

// 글자를 사용자가 입력하는 스크립트: 글상자를 만드는 함수를 통째로 돌린다.
// HancomEQN의 Ω·μ는 기울어진 변수 모양이라 단위(Ω, μm)는 곧은 옴 기호·마이크로 기호로 바꾼다
{
    const TYPED = '온도(°C) 30° 5\u03A9 3\u03BCm N·m ±5 m²';
    const DRAWN = '온도(℃) 30˘ 5\u2126 3\u00B5m N·m ±5 m²';
    const only = (s) => s.slice(2);   // 한글 서체가 따로 없는 글자(치수, 지도 이름)
    // [스크립트, 구역 표시, 함수 머리, 함께 쓰는 함수, 부르는 법, {shift: 영문 기준선을 올리는가(표·치수·지도 이름은 전부터 올리지 않는다), text: 입력 고르기}]
    const CASES = [
        ['01_물리학/연속 촬영 운동', '', 'makeLabel', ['isKoreanOrSpace', 'isAsciiLetter'], (f, s) => f.run(f.host, { text: s, italicFrom: s.length })],
        ['01_물리학/전기', '에너지 흐름', 'writeText', ['applyFontRule', 'applyFontToRange'], (f, s) => f.run(f.frame, 'k', s, -1, 8, 0, 0)],
        ['02_화학/혼합물 분리 장치', '', 'addText', ['applyTextFonts', 'isKoreanOrSpace', 'isBracketLabel', 'isCircledLabel'], (f, s) => f.run(s, 0, 0, 0)],
        ['03_생명과학/분류 계통도', '', 'makeText', ['applyTextFonts', 'isKoreanOrSpace', 'isBracketLabel', 'isCircledLabel'], (f, s) => f.run(s)],
        ['04_지구과학/수은주', '', 'makeText', ['applyTextFonts', 'isKoreanOrSpace'], (f, s) => f.run(f.host, s)],
        ['04_지구과학/세계지도', '', 'label', [], (f, s) => f.run(f.host, s, [0, 0], 0), { shift: false, text: only }],
        ['06_도형/3D', '입체 도형 엔진', 'drawDimensions', ['setNameFonts'], (f, s) => f.run({ groupItems: { add: () => f.host } }, { dots: [], labels: [{ text: s, at: [0, 0] }] }), { shift: false, text: only }],
        ['06_도형/그래프·표', '표', 'tableLabel', [], (f, s) => f.run(s, f.host, 0), { shift: false }],
        ['06_도형/그래프·표', '원그래프', 'addLabel', ['applyLabelFonts', 'applyFontToRange'], (f, s) => f.run(f.host, s, [0, 0], 0, 0)],
        ['06_도형/단계 흐름도', '', 'fillText', ['applyFontRule'], (f, s) => f.run(f.frame, s)],
        ['07_문자/채팅 말풍선', '', 'makeTextFrame', ['applyFontRule'], (f, s) => f.run(f.host, s)],
        ['07_문자/채팅 말풍선', '', 'refillBubbles', ['applyFontRule'], (f, s) => f.run([{ text: s, side: 0 }])],
    ];
    for (const [name, tab, main, uses, call, { shift = true, text = (s) => s } = {}] of CASES) {
        const source = read(name);
        es3Lint(source, name);
        const from = tab ? source.search(new RegExp(`\\n    // ==== ${tab} =`)) : 0;
        const to = tab ? source.indexOf('\n    // ==== ', from + 1) : -1;
        const scope = source.slice(from, to < 0 ? source.length : to);
        const frame = fakeFrame();
        const host = { textFrames: { add: () => frame } };
        const env = {
            app: { textFonts: { getByName } }, previewGroup: host, frame, fontPt: 8, FONT_PT: 8, LINE_K: 100, LABEL_FONT_SIZE: 8, NAME_SIZE_PT: 8, ENG_BASELINE_PT: 0.5,
            NAME_FONT_NAME: 'GSMediumB1', makeGray: () => 0, tone: () => 0, black: 0, lineColor: 0, strokeColor: 0, left: 0, top: 0, batangFont: null, circledFont: 'SYMBOL',
            Justification: {}, textCache: {}, options: { fontSize: 8 }, bubbles: [{}], bubbleParts: () => ({ frame }), lineCount: () => 1, fitAreaHeight() {},
        };
        for (const font of ['korFont', 'engFont', 'italicFont', 'mathFont']) if (new RegExp(`var ${font} = `).test(scope)) env[font] = FONTS[font];
        // unitGlyphs는 탭 밖에 한 번만 있을 수 있다
        const cut = (fn) => { const at = scope.includes(`function ${fn}(`) ? scope : source; return block(at, at.indexOf(`function ${fn}(`)); };
        const code = [main, ...uses, 'unitGlyphs', 'textBounds'].filter((fn) => source.includes(`function ${fn}(`)).map(cut).join('\n');
        const label = `${name} ${main}`;
        const run = new Function(...Object.keys(env), `${code}\nreturn ${main};`)(...Object.values(env));
        try { call({ run, frame, host }, text(TYPED)); } catch (e) { throw new Error(`${label}: ${e.message}`); }
        assert.equal(frame.contents, text(DRAWN), `${label}: 온도 단위·각도·Ω·µ`);
        [...frame.contents].forEach((ch, i) => {
            const { textFont, baselineShift = 0 } = frame.attributes[i];
            if (ch === ' ' && text === only) return;
            const expected = /[가-힣 ]/.test(ch) ? 'KOR' : /[!-~˘]/.test(ch) ? 'ENG' : 'MATH';
            assert.equal(textFont, expected, `${label}: '${ch}' 서체`);
            assert.equal(baselineShift, shift && expected === 'ENG' ? 0.5 : 0, `${label}: '${ch}' 기준선`);
        });
        // 자리까지 잡는 함수면 높이도 본다. 글상자만 만드는 함수는 자리를 잡는 placeText를 이어 돌린다
        const spot = (s) => {
            const f = fakeFrame();
            const scoped = { ...env, frame: f, previewGroup: { textFrames: { add: () => f } }, bubbleParts: () => ({ frame: f }) };
            const placer = scope.includes('function placeText(') ? `${cut('placeText')}\nreturn { run: ${main}, place: placeText };` : `return { run: ${main} };`;
            const made = new Function(...Object.keys(scoped), `${code}\n${placer}`)(...Object.values(scoped));
            call({ run: made.run, frame: f, host: { textFrames: { add: () => f } } }, s);
            if (made.place) made.place(f, 0, 0, 'c', 'm');
            return f.anchor[1];
        };
        checkPlace(label, spot);
        // HancomEQN이 없는 컴퓨터에서도 멈추지 않는다 (그릴 때 서체를 찾는 함수들)
        env.app = { textFonts: { getByName(font) { if (font === 'HancomEQN') throw new Error('no font'); return getByName(font); } } };
        call({ run: new Function(...Object.keys(env), `${code}\nreturn ${main};`)(...Object.values(env)), frame: fakeFrame(), host }, text(TYPED));
        count++;
    }

    // 채팅 말풍선은 글상자 아래 끝에서 글자 범위를 어림한다
    {
        const source = read('07_문자/채팅 말풍선');
        const number = (key) => Number(new RegExp(`var ${key} = ([0-9.]+);`).exec(source)[1]);
        const glyphBounds = new Function('options', 'isAreaFrame', 'GLYPH_BOTTOM', 'GLYPH_HEIGHT', 'LINE_LEADING', 'GLYPH_SIDE',
            `${block(source, source.indexOf('function glyphBounds('))}\nreturn glyphBounds;`)({ fontSize: 8 }, () => false, number('GLYPH_BOTTOM'), number('GLYPH_HEIGHT'), number('LINE_LEADING'), number('GLYPH_SIDE'));
        checkPlace('채팅 말풍선 glyphBounds', (s) => {
            const f = fakeFrame();
            f.contents = s;
            [...s].forEach((c, i) => { f.attributes[i] = { textFont: { '·': 'MATH', ' ': 'KOR' }[c] || 'ENG', baselineShift: /[· ]/.test(c) ? 0 : 0.5 }; });
            const b = glyphBounds(f, 1);
            return -(b[1] + b[3]) / 2;
        });
    }

    // 3D 꼭짓점 이름 A′의 ′
    const source = read('06_도형/3D');
    const at = source.indexOf('function setNameFonts(');
    assert.ok(at >= 0 && /frame\.contents = vertexName\(i\);[\s\S]{0,200}setNameFonts\(frame, font\)/.test(source), '3D: 꼭짓점 이름도 같은 서체 함수를 쓴다');
}
console.log(`ok symbol-fonts (글자 서체 함수 ${count}개)`);
