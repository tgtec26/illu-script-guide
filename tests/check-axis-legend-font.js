// 그래프·표.jsx 축 탭: 범례 서체 검사 (그림 원칙 5.1·5.2)
// 한글은 Spoqa, 영문·숫자·기호는 GSMediumB1, 온도 단위 ℃와 ASCII 밖의 기호(² Ω · ±)는 HancomEQN
const assert = require('node:assert/strict');
const { openAxisTab } = require('./axis-tab-harness');

function legends(text) {
    const tab = openAxisTab(['v12', 2, 1, 1, 1, 0, 1, 1, 1, 1, text, text, 1, 1, 0, 0, 0, 0, 0, 0, 0, 100, 3, 0, 0, 1.13,
        1, 0, 1, 1, 1, 0, text, 0, 0].join('|'));
    assert.equal(tab.engine.commit(), true);
    const all = tab.last().texts, [left, right] = all.filter((t) => t.orientation === 'vertical');
    const x = all.find((t) => t.orientation === null && !/^[0-9]$/.test(t.contents));
    return { tab, x, left, right, numbers: all.filter((t) => /^[0-9]$/.test(t.contents)) };
}
// 글자마다 서체 표시: K = Spoqa(글상자 서체 그대로), G = GSMediumB1, E = HancomEQN. 기준선을 0.5pt 올린 글자는 뒤에 +
const MARK = { GSMediumB1: 'G', HancomEQN: 'E' };
function fonts(t) {
    assert.equal(t.textRange.characterAttributes.textFont, 'SpoqaHanSansNeo-Regular');
    return [...t.contents].map((c, i) => (t.fonts[i] ? MARK[t.fonts[i]] : 'K') + (t.shifts[i] ? (assert.equal(t.shifts[i], 0.5), '+') : '')).join(' ');
}

for (const [text, xText, xFonts, yText, yFonts] of [
    ['온도(℃)', '온도(℃)', 'K K G+ E G+', '온도(℃)', 'K K G+ E G+'],
    ['온도(°C)', '온도(℃)', 'K K G+ E G+', '온도(℃)', 'K K G+ E G+'], // 두 글자로 쳐도 같은 온도 단위
    ['온도(˘C)', '온도(℃)', 'K K G+ E G+', '온도(℃)', 'K K G+ E G+'],
    ['속력(m/s)', '속력(m/s)', 'K K G+ G+ G+ G+ G+', '속력(m/s)', 'K K G+ G+ G+ G+ G+'],
    ['가속도(m/s²)', '가속도(m/s²)', 'K K K G+ G+ G+ G+ E G+', '가속도(m/s²)', 'K K K G+ G+ G+ G+ E G+'],
    // HancomEQN의 Ω(U+03A9)·μ(U+03BC)는 기울어진 변수 모양이다. 단위는 곧은 옴 기호 U+2126, 마이크로 기호 U+00B5로 넣는다
    ['저항(kΩ)', '저항(k\u2126)', 'K K G+ G+ E G+', '저항(k\u2126)', 'K K G+ G+ E G+'],
    ['파장(μm)', '파장(\u00B5m)', 'K K G+ E G+ G+', '파장(\u00B5m)', 'K K G+ E G+ G+'],
    ['계수 μ', '계수 μ', 'K K K E', '계수 μ', 'K K K E'], // 변수는 기울어진 모양 그대로
    // GSMediumB1의 · ± 자리에는 위 첨자 9, +가 들어 있다
    ['힘(N·m)', '힘(N·m)', 'K G+ G+ E G+ G+', '힘(N·m)', 'K G+ G+ E G+ G+'],
    ['오차(±%)', '오차(±%)', 'K K G+ E G+ G+', '오차(±%)', 'K K G+ E G+ G+'],
    ['각도(°)', '각도(˘)', 'K K G+ G+ G+', '각도(˘)', 'K K G+ G+ G+'], // 각도의 도는 GSMediumB1의 ˘ 글리프
    ['온도T(K)', '온도T(K)', 'K K G+ G+ G+ G+', '온도T(K)', 'K K G G+ G+ G+'], // 세로로 선 글자는 기준선을 올리면 옆으로 밀린다
    ['농도(상댓값)', '농도(상댓값)', 'K K G+ K K K G+', '농도︵상댓값︶', 'K K K K K K K'], // 세로쓰기 괄호는 한글 서체에만 있다
    ['길이(㎝)', '길이(㎝)', 'K K G+ K G+', '길이(㎝)', 'K K G+ K G+'], // 두 서체에 없는 글자는 그대로
    ['속력;(m/s)', '속력;(m/s)', 'K K G+ G+ G+ G+ G+ G+', '속력\r(m/s)', 'K K K G+ G+ G+ G+ G+'],
]) {
    const d = legends(text);
    assert.equal(d.x.contents, xText); assert.equal(fonts(d.x), xFonts, `X ${text}`);
    for (const t of [d.left, d.right]) { assert.equal(t.contents, yText); assert.equal(fonts(t), yFonts, `Y ${text}`); }
    assert.ok(d.tab.saved().includes(`|${text}|${text}|`), '저장값은 입력한 글자 그대로');
    assert.equal(d.numbers.length, 3); // 눈금 숫자와 원점 0은 전처럼 글상자 서체로만 정한다
    d.numbers.forEach((t) => { assert.equal(t.textRange.characterAttributes.textFont, 'GSMediumB1'); assert.equal(t.fonts.length, 0); });
}
console.log('PASS: axis legend fonts (Korean, Latin and symbols, temperature unit, baseline)');
