const fs = require("fs");
const path = require("path");
const assert = require("assert");
const es3Lint = require("./es3-lint.js");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "스크립트", "07_문자", "한글·영문 서체 적용.jsx"), "utf8");
es3Lint(source, "한글·영문 서체 적용.jsx");

const start = source.indexOf("function symbolKind(");
let depth = 0, end = -1;
for (let i = source.indexOf("{", start); i < source.length; i++) {
  if (source[i] === "{") depth++;
  if (source[i] === "}" && --depth === 0) { end = i + 1; break; }
}
const symbolKind = new Function(`${source.slice(start, end)}\nreturn symbolKind;`)();
const kind = (ch) => symbolKind(ch.charCodeAt(0));

for (const ch of "㉠㉡㉥㉮ⓐⓑⓩⒶⒷ①②⑩⑳⓪") assert.strictEqual(kind(ch), "circle", ch);
for (const ch of "ⅠⅡⅢⅩⅰⅱ") assert.strictEqual(kind(ch), "roman", ch);
for (const ch of "가ㄱA1( )·°") assert.strictEqual(kind(ch), null, ch);

// 텍스트 삽입.jsx와 같은 크기·서체 규칙
assert.ok(/var circleFontSize = 9;/.test(source) && /var romanFontSize = 8;/.test(source));
assert.ok(source.includes('"KoPubWorld바탕체_Pro"'), "roman numerals use KoPubWorld Batang Pro like 텍스트 삽입");
const insert = fs.readFileSync(path.join(root, "스크립트", "07_문자", "텍스트 삽입.jsx"), "utf8");
assert.ok(/\{contents: \["㉠"[^\]]*\], fontSize: 9, fontNames: \["Batang"\]\}/.test(insert), "텍스트 삽입 still uses Batang 9pt for ㉠");
assert.ok(/\{contents: \["Ⅰ"[^\]]*\], fontSize: 8, fontNames: romanFontCandidates\}/.test(insert), "텍스트 삽입 still uses KoPub 8pt for Ⅰ");
assert.ok(/\{contents: \["①"[^\]]*\], fontSize: 9, fontNames: \["Batang"\]\}/.test(insert), "텍스트 삽입 uses Batang 9pt for ① like the other circled letters");
// 원문자·로마 숫자 판별은 한글 판별보다 먼저(㉠은 한글 범위가 아니라 영문 서체로 가던 것을 막는다)
assert.ok(source.indexOf('if (kind === "circle")') < source.indexOf("var isKorean"), "symbol rules come before the Korean/English split");

// 그룹으로 묶인 텍스트(도형과 묶인 것, 그룹 안의 그룹 포함)에도 적용한다
const mkFrame = (text) => ({ typename: "TextFrame", characters: text.split("").map((c) => ({ contents: c, characterAttributes: {} })) });
const run = (selection) => {
  const alerts = [];
  const fonts = { length: 0, getByName: (name) => ({ name }) };
  new Function("app", "textFonts", "alert", "$", source)({ selection }, fonts, (m) => alerts.push(m), { fileName: "" });
  return alerts;
};
const fontOf = (frame, i) => (frame.characters[i].characterAttributes.textFont || {}).name;

const inGroup = mkFrame("가A"), inNested = mkFrame("나"), loose = mkFrame("다");
const group = { typename: "GroupItem", pageItems: [{ typename: "PathItem" }, inGroup, { typename: "GroupItem", pageItems: [inNested, { typename: "PathItem" }] }] };
assert.deepStrictEqual(run([group, loose]), [], "a group holding text is not rejected");
assert.strictEqual(fontOf(inGroup, 0), "SpoqaHanSansNeo-Regular", "text grouped with a shape gets the Korean font");
assert.strictEqual(fontOf(inGroup, 1), "GSMediumB1", "text grouped with a shape gets the Latin font");
assert.strictEqual(fontOf(inNested, 0), "SpoqaHanSansNeo-Regular", "text in a nested group is reached");
assert.strictEqual(fontOf(loose, 0), "SpoqaHanSansNeo-Regular", "plain text frames still work next to a group");
assert.strictEqual(run([{ typename: "GroupItem", pageItems: [{ typename: "PathItem" }] }]).length, 1, "a group without text still warns");

// 항목 기호는 괄호 안이 (가)~(하)일 때만: 연도(년)의 년은 단위라 Spoqa, (가)와 실험(나)는 괄호까지 바탕체
{
  const text = "연도(년) (가) 실험(나)";
  const frame = mkFrame(text);
  assert.deepStrictEqual(run([frame]), []);
  const want = { "연": "S", "도": "S", "년": "S", " ": "S", "실": "S", "험": "S", "(": "G", ")": "G" };
  const label = new Set([6, 7, 8, 12, 13, 14]);
  const short = { "SpoqaHanSansNeo-Regular": "S", GSMediumB1: "G", Batang: "B" };
  Array.from(text).forEach((ch, i) => assert.strictEqual(short[fontOf(frame, i)], label.has(i) ? "B" : want[ch], `'${text}' ${i}번째 '${ch}'`));
}

// 기호: GSMediumB1은 ASCII 밖의 자리가 첨자라(· → 위 첨자 9) · ± ² 같은 기호는 HancomEQN(기준선 0)으로 보낸다.
// 온도 단위 °C는 ℃ 한 글자로, 각도 °는 GSMediumB1의 ˘로, 단위의 Ω·μ는 곧은 기호로 바꾼다(HancomEQN의 Ω·μ는 기울어진 변수 모양)
const live = (text) => {
  const list = [];
  const make = (c) => ({ contents: c, characterAttributes: {}, remove() { list.splice(list.indexOf(this), 1); } });
  for (const c of text) list.push(make(c));
  return list;
};
const check = (list) => {
  assert.strictEqual(list.map((c) => c.contents).join(""), "온도 25℃ 30˘ N·m ±5 m² 5\u2126 3\u00B5m \u03BC");
  for (const c of list) {
    const want = /[가-힣 ]/.test(c.contents) ? "SpoqaHanSansNeo-Regular" : /[!-~˘]/.test(c.contents) ? "GSMediumB1" : "HancomEQN";
    assert.strictEqual(c.characterAttributes.textFont.name, want, `'${c.contents}' font`);
    assert.strictEqual(c.characterAttributes.baselineShift, want === "GSMediumB1" ? 0.5 : 0, `'${c.contents}' baseline`);
    assert.strictEqual(c.characterAttributes.size, 8);
  }
};
const typed = "온도 25°C 30° N·m ±5 m² 5\u03A9 3\u03BCm \u03BC";
const symbolFrame = { typename: "TextFrame", characters: live(typed) };
assert.deepStrictEqual(run([symbolFrame]), []);
check(symbolFrame.characters);
const symbolRange = { typename: "TextRange", characters: live(typed) };
assert.deepStrictEqual(run(symbolRange), []);
check(symbolRange.characters);

// HancomEQN이 없으면 멈추지 않고 전처럼 GSMediumB1로 둔다
const lone = { typename: "TextFrame", characters: live("N·m") };
new Function("app", "textFonts", "alert", "$", source)({ selection: [lone] },
  { length: 0, getByName: (name) => { if (name === "HancomEQN") throw new Error("no font"); return { name }; } }, (m) => { throw new Error(m); }, { fileName: "" });
assert.strictEqual(lone.characters[1].characterAttributes.textFont.name, "GSMediumB1");

// 화학식 서식: 전체를 GSMediumB1로 넣은 뒤 ·(CuSO4·5H2O)와 −(U+2212)만 HancomEQN
{
  const chem = fs.readFileSync(path.join(root, "스크립트", "07_문자", "화학식 서식.jsx"), "utf8");
  es3Lint(chem, "화학식 서식.jsx");
  const format = (contents, before) => {
    const chars = [];
    const tf = { typename: "TextFrame", contents };
    for (const c of contents) chars.push({ contents: c, characterAttributes: {}, baselinePosition: before || "normal" });
    tf.textRange = { characters: chars, characterAttributes: new Proxy({}, { set: (_, k, v) => { chars.forEach((c) => { c.characterAttributes[k] = v; }); return true; } }) };
    const document = { selection: [tf] };
    new Function("app", "alert", "FontBaselineOption", "$", "Folder", "File", chem)(
      { documents: [document], activeDocument: document, textFonts: { getByName: (name) => ({ name }) }, redraw() {} },
      (m) => { throw new Error(m); }, { SUPERSCRIPT: "sup", SUBSCRIPT: "sub", NORMALBASELINE: "normal" }, { fileName: "" }, {}, function() {});
    return chars;
  };
  const chars = format("CuSO4·5H2O Cl\u2212");
  for (const c of chars) assert.strictEqual(c.characterAttributes.textFont.name, /[·\u2212]/.test(c.contents) ? "HancomEQN" : "GSMediumB1", `화학식 '${c.contents}'`);
  assert.strictEqual(chars[4].baselinePosition, "sub", "SO4의 4는 아래 첨자 그대로");
  assert.strictEqual(chars[chars.length - 1].baselinePosition, "sup", "−는 위 첨자 그대로");
  // 첨자 자리: _ 아래, ^ 위, . 보통. 화학식 앞과 점 뒤의 수는 계수라 보통 크기다
  const marks = (text, before) => format(text, before).map((c) => ({ sub: "_", sup: "^", normal: "." })[c.baselinePosition]).join("");
  for (const [text, want] of [
    ["CuSO4·5H2O", "...._..._."], ["Na2CO3·10H2O", ".._.._...._."], ["CuSO4 · 5H2O", "...._....._."],
    ["CaSO4·0.5H2O", "...._....._."], ["CaSO4·1/2H2O", "...._....._."], ["CuSO4ㆍ5H2O", "...._..._."],
    ["H2O", "._."], ["Ca2+", "..^^"], ["SO42-", ".._^^"], ["NH4+", ".._^"],
    ["2H2O", ".._."], ["10H2O", "..._."], ["2 H2O", "..._."], ["CO2 → 2H2O", ".._....._."], ["CO2→2H2O", ".._..._."], ["H2O\r2CO2", "._....._"], ["0.5O2", "...._"], ["1/2O2", "...._"], ["2(NH4)2SO4", "...._._.._"], ["2Ca2+", "...^^"], ["2e-", "..^"], ["2㉠", ".."], ["Ca(OH)2", "......_"], ["2", "_"],
    ["2H2 + O2 → 2H2O", ".._...._....._."], ["Na+ + Cl\u2212", "..^.....^"], ["Na \u2212 e\u2212 → Na+", "......^.....^"], ["SO4 2-", ".._.^^"], ["+", "^"]
  ]) assert.strictEqual(marks(text), want, text);
  // 전에 아래 첨자가 된 계수도 다시 실행하면 보통 크기로 돌아온다
  assert.strictEqual(format("CuSO4·5H2O", "sub")[6].baselinePosition, "normal");
  assert.strictEqual(format("H2 + O2", "sup")[3].baselinePosition, "normal");
}
console.log("font apply checks passed");
