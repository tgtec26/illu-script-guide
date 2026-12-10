// 날씨: 글 입력 옵션(text: true)이 스크롤바 행으로 가서 창이 뜨기 전에 멈추던 문제(해수 탭의 A·B 이름)
// 실제 탭 엔진을 가짜 ScriptUI로 열고, 해수 탭의 이름이 그림·저장·복원까지 이어지는지 본다.
const assert = require("assert");
const fs = require("fs");
const path = require("path");
const vm = require("vm");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(require("./script-path")(root, "날씨.jsx"), "utf8");

function grab(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `missing function: ${name}`);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`unbalanced function: ${name}`);
}

// ScriptUI처럼 스크롤바의 범위·단계에 숫자가 아닌 값을 넣으면 오류를 낸다
function control(type, text) {
  const c = { type, text, children: [], preferredSize: {},
    add(kind, bounds, value, min, max) {
      const child = control(kind, value);
      if (kind === "scrollbar") {
        for (const n of [value, min, max]) assert.strictEqual(typeof n, "number", "스크롤바 값·범위는 숫자");
        let step = 1;
        Object.defineProperty(child, "stepdelta", { get: () => step, set(n) {
          if (typeof n !== "number") throw new TypeError("데이터 유형이 일치하지 않습니다: stepdelta");
          step = n;
        } });
      }
      this.children.push(child);
      return child;
    } };
  return c;
}
const find = (c, test, out = []) => {
  if (test(c)) out.push(c);
  c.children.forEach((child) => find(child, test, out));
  return out;
};

const makers = [...source.matchAll(/function (make\w+Engine)\(\) \{/g)].map((m) => m[1]);
assert.deepStrictEqual(makers.slice().sort(), ["makeAtmosphereEngine", "makeBreezeEngine", "makeOceanEngine", "makePressureEngine"]);

function open(maker, preferences = {}) {
  const drawn = [];
  const ctx = {
    drawn, FORM_MM: 2.834645669, HEAD_SHAPES: ["삼각형", "꺾쇠", "제비꼬리", "작살형"],
    app: { redraw() {}, preferences: {
      getStringPreference: (key) => preferences[key] || "",
      setStringPreference: (key, value) => { preferences[key] = value; } } },
    doc: { activeView: { centerPoint: [0, 0] }, activeLayer: { locked: false, visible: true,
      groupItems: { add: () => ({ geometricBounds: [0, 10, 10, 0], translate() {}, remove() {} }) } } },
    makeFormTools: () => ({ mm: 2.834645669, rect() {}, line() {}, path: () => ({}), axisLegendY() {},
      text(text) { drawn.push(text); } }),
    setStrokeArrowheads() {}, headKindOf: (n) => n,
    drawAtmosphere() {}, drawPressure() {}, drawBreeze() {},
    alert(message) { throw new Error(message); }
  };
  vm.createContext(ctx);
  vm.runInContext([maker, "makeFormEngine", "formFormat", "oceanProfile", "oceanSpans", "drawOcean"].map(grab).join("\n"), ctx);
  const engine = ctx[maker]();
  const page = control("group");
  assert.strictEqual(engine.addRows(page), null, `${maker}: 탭 열기`);
  return { engine, page, drawn, preferences };
}

// 1) 탭 넷이 모두 열린다
for (const maker of makers) open(maker);

// 2) 해수 탭: 이름 칸은 라벨 + 입력칸이고, 바꾼 이름이 그림에 나온다
const nameInput = (page, label) => {
  const row = find(page, (c) => c.children.some((child) => child.type === "statictext" && child.text === label))[0];
  assert.ok(row, `행 없음: ${label}`);
  assert.ok(!row.children.some((c) => c.type === "scrollbar"), `${label} 스크롤바 없음`);
  return row.children.find((c) => c.type === "edittext");
};
const KEY = "ObjectOceanLayers/settings";
const first = open("makeOceanEngine");
first.engine.setPreview(true);
assert.ok(first.drawn.includes("A") && first.drawn.includes("B"), "처음 이름 A·B");
first.drawn.length = 0;
const a = nameInput(first.page, "A 이름:"), b = nameInput(first.page, "B 이름:");
assert.strictEqual(a.text, "A");
a.text = "적도|"; a.onChange();   // |는 저장 구분자라 뺀다
b.text = ""; b.onChange();
first.drawn.length = 0;
first.engine.updatePreview();
assert.ok(first.drawn.includes("적도"), "바꾼 A 이름");
assert.ok(!first.drawn.includes("B") && !first.drawn.includes(""), "빈 이름은 쓰지 않는다");

// 3) 확인 때 저장한 이름(빈 이름 포함)과 나머지 값이 다음 실행에 복원된다
assert.strictEqual(first.engine.commit(), true);
assert.ok(first.preferences[KEY].startsWith("v1|"), "저장 형식 유지");
const again = open("makeOceanEngine", first.preferences);
assert.strictEqual(nameInput(again.page, "A 이름:").text, "적도");
assert.strictEqual(nameInput(again.page, "B 이름:").text, "");

// 4) 같은 폼 틀을 쓰는 스크립트는 글 입력 옵션이 있으면 글 입력 행도 있다
const scripts = fs.readdirSync(path.join(root, "스크립트"), { recursive: true }).map(String).filter((f) => f.endsWith(".jsx"));
let checked = 0;
for (const file of scripts) {
  const text = fs.readFileSync(path.join(root, "스크립트", file), "utf8");
  if (!text.includes("function makeFormEngine(") || !/\{key: [^}]*\btext: true/.test(text)) continue;
  checked++;
  assert.ok(/else if \(ctl\.text\) addText\(panel, ctl\);/.test(text), `${file}: 글 입력 행 처리 없음`);
  assert.ok(/\} else if \(ctl\.text\) \{/.test(text), `${file}: 글 값 복원 처리 없음`);
}
assert.ok(checked >= 20, `폼 틀 스크립트 ${checked}개`);
console.log("check-weather-text-rows: ok");
