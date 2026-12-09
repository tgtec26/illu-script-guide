const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const scriptPath = path.join(root, "스크립트", "06_도형", "확장 화살표.jsx");
const source = fs.readFileSync(scriptPath, "utf8");

// 선형 그라데이션은 중심선 시작점에서 끝점 방향을 따른다.
{
  const direction = new Function(`${extractFunction("gradientDirection")} return gradientDirection;`)();
  assert.strictEqual(direction([0, 0], [10, 0]), 0);
  assert.strictEqual(direction([0, 0], [0, 10]), 90);
  assert.strictEqual(direction([0, 0], [-10, 0]), 180);
  assert.strictEqual(direction([2, 2], [2, 2]), 0);
}

// K 색은 CMY 없이 생성하고, 저장값은 새 형식과 10K 간격만 허용한다.
{
  const makeColor = new Function("CMYKColor", `${extractFunction("makeKColor")} return makeKColor;`)(function() {});
  for (const k of [0, 10, 50, 100]) {
    const color = makeColor(k);
    assert.deepStrictEqual([color.cyan, color.magenta, color.yellow, color.black], [0, 0, 0, k]);
  }
  const values = {strokeK: 0, fillK: 100, gradientMid: 50};
  let raw = "v3|0|8|12|18|1|0.3|0|0|30|70";
  const app = {preferences: {getStringPreference: () => raw}};
  const rows = {strokeK: {min: 0, max: 100}, fillK: {min: 0, max: 100}};
  rows.gradientMid = {min: 13, max: 87};
  for (const key of ["startWidth", "endWidth", "headLength", "headWidth", "whiteWidth", "offsetX", "offsetY"]) rows[key] = {min: -100, max: 200};
  const settings = new Function("app", "values", "ROWS", `var PREF_KEY = "test", addWhiteLine = true, useGradient = false, gradientStart = 0xffffff, gradientEnd = 0;
    ${extractFunction("restoreValue")} ${extractFunction("applySavedSettings")} return {load: applySavedSettings, gradient: function() { return [useGradient, gradientStart, gradientEnd]; }};`)(app, values, rows);
  const load = settings.load;
  load();
  assert.strictEqual(values.strokeK, 30);
  assert.strictEqual(values.fillK, 70);
  raw = "v4|0|8|12|18|1|0.3|0|0|30|70|1|16711680|255|70";
  load();
  assert.deepStrictEqual(settings.gradient(), [true, 16711680, 255]);
  assert.strictEqual(values.gradientMid, 70);
  raw = "v4|0|8|12|18|1|0.3|0|0|30|70|1|-1|16777216|99";
  load();
  assert.deepStrictEqual(settings.gradient(), [true, 16711680, 255]);
  assert.strictEqual(values.gradientMid, 70);
  raw = "v3|0|8|12|18|1|0.3|0|0|35|110";
  load();
  assert.strictEqual(values.strokeK, 30);
  assert.strictEqual(values.fillK, 70);
  raw = "v2|0|8|12|18|1|0.3|0|0";
  load();
  assert.strictEqual(values.strokeK, 30);
  assert.strictEqual(values.fillK, 70);
}

// 값은 스크롤바의 단계로 맞춘다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 0.5 → 0.1로 줄이면 0.1씩 움직여야 한다.
{
  const setRowValue = new Function(`${extractFunction("setRowValue")} ${extractFunction("formatValue")} ${extractFunction("clamp")} return setRowValue;`)();
  const row = stepdelta => ({spec: {min: 0.5, max: 100, step: 0.5}, input: {text: ""}, slider: {value: 2, stepdelta}});
  const overridden = row(0.1);
  assert.strictEqual(setRowValue(overridden, 2.1), 2.1, "덮어쓴 단계 0.1: 화살표 한 번에 2 → 2.1");
  assert.strictEqual(overridden.input.text, "2.1");
  assert.strictEqual(overridden.slider.value, 2.1);
  assert.strictEqual(setRowValue(overridden, 2.34), 2.3, "입력한 값도 덮어쓴 단계로 맞춘다");
  assert.strictEqual(setRowValue(overridden, 0.2), 0.5, "입력 한계는 스크립트의 최솟값 그대로");
  assert.strictEqual(setRowValue(overridden, 150), 100, "입력 한계는 스크립트의 최댓값 그대로");
  assert.strictEqual(setRowValue(row(0.5), 2.1), 2, "덮어쓰지 않으면 예전처럼 0.5 단계");
  assert.strictEqual(setRowValue(row(undefined), 2.3), 2.5, "스크롤바 단계를 못 읽으면 스크립트의 단계");
}

function extractFunction(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `missing helper: ${name}`);
  let depth = 0;
  for (let index = source.indexOf("{", start); index < source.length; index++) {
    if (source[index] === "{") depth++;
    if (source[index] === "}") {
      depth--;
      if (depth === 0) return source.slice(start, index + 1);
    }
  }
  throw new Error(`unbalanced helper: ${name}`);
}

function extractVar(name) {
  const match = source.match(new RegExp(`var ${name} = ([^;]*);`));
  assert.ok(match, `missing constant: ${name}`);
  return `var ${name} = ${match[1]};`;
}

const constants = ["SAMPLE_STEP_PT", "MITER_LIMIT", "FIT_TOLERANCE_PT"];
const names = ["flattenPath", "pushPoint", "taperedArrowOutline", "offsetNormal", "fitSide", "breakTangent", "fitCubic",
  "chordParameters", "generateBezier", "maxFitError", "reparameterize", "bezierPoint", "cornerNode", "unitNormal",
  "unitVector", "samePoint", "distance"];
const lib = new Function(`${constants.map(extractVar).join("\n")}\n${names.map(extractFunction).join("\n")}\n` +
  `return {${names.join(",")}};`)();

const near = (a, b, label) => assert.ok(Math.abs(a - b) <= 1e-6, `${label}: expected ${b}, got ${a}`);
const nearPoint = (p, q, label) => { near(p[0], q[0], `${label} x`); near(p[1], q[1], `${label} y`); };
const corner = (x, y) => ({anchor: [x, y], left: [x, y], right: [x, y]});
const anchors = (nodes) => nodes.map((n) => n.anchor);
const options = {startWidth: 2, endWidth: 8, headLength: 10, headWidth: 20};
const k = 0.5522847498;
const quarter = (r) => [
  {anchor: [0, 0], left: [0, 0], right: [0, k * r]},
  {anchor: [r, r], left: [r - k * r, r], right: [r, r]},
];

// 폭 속성·화살촉 프리셋을 더는 쓰지 않는다. 흰색 선은 바깥쪽 정렬
assert.ok(!/applyExpandArrow|outlineExpandArrow|Width Profile|폭 속성1/.test(source), "no width profile");
assert.ok(/StrokeAlignment\.OUTSIDE/.test(source), "white stroke aligned outside");
assert.ok(/1634494318, STROKE_ACTION_NAMES\.alignOutside, 2\)/.test(source), "action fallback sets outside alignment");

// 직선: 끝점만 남고, 몸통은 시작 폭 → 끝 폭, 화살촉 꼭짓점은 패스 끝
{
  const flat = lib.flattenPath([corner(0, 0), corner(100, 0)], false);
  assert.deepStrictEqual(flat, {points: [[0, 0], [100, 0]], breaks: [0, 1]});
  const o = anchors(lib.taperedArrowOutline(flat, options));
  assert.strictEqual(o.length, 7);
  nearPoint(o[0], [0, 1], "start left");
  nearPoint(o[1], [90, 4], "body end left");
  nearPoint(o[2], [90, 10], "head left");
  nearPoint(o[3], [100, 0], "tip");
  nearPoint(o[4], [90, -10], "head right");
  nearPoint(o[5], [90, -4], "body end right");
  nearPoint(o[6], [0, -1], "start right");
}

// 시작 폭 0: 시작점이 뾰족하게 모인다
{
  const flat = lib.flattenPath([corner(0, 0), corner(100, 0)], false);
  const o = anchors(lib.taperedArrowOutline(flat, {startWidth: 0, endWidth: 8, headLength: 10, headWidth: 20}));
  nearPoint(o[0], [0, 0], "pointed start left");
  nearPoint(o[o.length - 1], [0, 0], "pointed start right");
}

// 직각 모서리: 마이터로 폭이 유지된다
{
  const flat = lib.flattenPath([corner(0, 0), corner(50, 0), corner(50, 60)], false);
  const o = anchors(lib.taperedArrowOutline(flat, {startWidth: 5, endWidth: 5, headLength: 10, headWidth: 12}));
  assert.strictEqual(o.length, 9);
  nearPoint(o[1], [47.5, 2.5], "inner corner");
  nearPoint(o[o.length - 2], [52.5, -2.5], "outer corner");
  nearPoint(o[4], [50, 60], "tip at path end");
}

// 화살촉이 패스보다 길면 몸통 없이 화살촉만 남는다
{
  const o = anchors(lib.taperedArrowOutline(lib.flattenPath([corner(0, 0), corner(5, 0)], false), options));
  assert.strictEqual(o.length, 3);
  nearPoint(o[0], [0, 10], "head-only left");
  nearPoint(o[1], [5, 0], "head-only tip");
}

// 곡선: 앵커는 몇 개로 줄고, 맞춘 곡선은 중심선에서 반폭만큼(±허용 오차) 떨어져 있다
{
  const flat = lib.flattenPath(quarter(50), false);
  assert.ok(flat.points.length >= 30, `curve sampled finely (${flat.points.length})`);
  const nodes = lib.taperedArrowOutline(flat, {startWidth: 6, endWidth: 6, headLength: 10, headWidth: 14});
  assert.ok(nodes.length <= 11, `few anchors on a quarter arc (${nodes.length})`);
  const tipIndex = nodes.findIndex((n) => Math.abs(n.anchor[0] - 50) < 1e-6 && Math.abs(n.anchor[1] - 50) < 1e-6);
  assert.ok(tipIndex > 2, "tip found");
  // 몸통 왼쪽: 0 ~ tipIndex - 2 (tipIndex - 1은 화살촉 왼쪽 모서리)
  for (let i = 0; i < tipIndex - 2; i++) {
    const a = nodes[i], b = nodes[i + 1];
    for (let t = 0; t <= 1; t += 0.05) {
      const p = lib.bezierPoint(a.anchor, a.right, b.left, b.anchor, t);
      const r = Math.hypot(p[0] - 50, p[1]);
      // 중심선 반지름 50 + 3, 샘플 간격(2pt 현)의 오차까지 허용
      assert.ok(Math.abs(r - 53) < 0.15, `fitted left side stays 3pt outside the arc (r=${r})`);
    }
  }
}

// 매끄러운 앵커로 이어진 두 곡선: 이음새 앵커에서 핸들이 한 직선 위에 있다
{
  const flat = lib.flattenPath([
    {anchor: [0, 0], left: [0, 0], right: [0, 27.6]},
    {anchor: [50, 50], left: [22.4, 50], right: [77.6, 50]},
    {anchor: [100, 100], left: [100, 72.4], right: [100, 100]},
  ], false);
  assert.deepStrictEqual(flat.breaks.length, 3);
  const nodes = lib.taperedArrowOutline(flat, {startWidth: 4, endWidth: 4, headLength: 10, headWidth: 12});
  const seam = nodes.find((n) => Math.hypot(n.anchor[0] - 50, n.anchor[1] - 52) < 0.1);
  assert.ok(seam, "seam anchor on the left side");
  const inDir = lib.unitVector(seam.left, seam.anchor);
  const outDir = lib.unitVector(seam.anchor, seam.right);
  assert.ok(inDir[0] * outDir[0] + inDir[1] * outDir[1] > 0.9999, "smooth seam keeps collinear handles");
}

// 곡선 끝: 몸통 끝 두 점과 화살촉 밑변 두 모서리가 한 직선 위에 놓인다
{
  const nodes = lib.taperedArrowOutline(lib.flattenPath(quarter(60), false), {startWidth: 2, endWidth: 10, headLength: 20, headWidth: 26});
  const tip = nodes.findIndex((n) => Math.abs(n.anchor[0] - 60) < 1e-6 && Math.abs(n.anchor[1] - 60) < 1e-6);
  const line = [nodes[tip - 2], nodes[tip - 1], nodes[tip + 1], nodes[tip + 2]].map((n) => n.anchor);
  const dir = lib.unitVector(line[1], line[2]);
  for (const p of line) {
    const cross = (p[0] - line[1][0]) * dir[1] - (p[1] - line[1][1]) * dir[0];
    assert.ok(Math.abs(cross) < 1e-9, `body end lies on the head base line (${cross})`);
  }
}

// 닫힌 패스: 마지막 → 처음 구간까지 따라간다
{
  const flat = lib.flattenPath([corner(0, 0), corner(10, 0), corner(10, 10)], true);
  assert.deepStrictEqual(flat.points[flat.points.length - 1], [0, 0]);
}

// 길이 0인 패스는 건너뛴다
assert.strictEqual(lib.taperedArrowOutline(lib.flattenPath([corner(3, 3)], false), options), null);
assert.strictEqual(lib.taperedArrowOutline(lib.flattenPath([corner(3, 3), corner(3, 3)], false), options), null);

console.log("expand arrow checks passed");
