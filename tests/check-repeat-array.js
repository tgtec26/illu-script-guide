// 반복 배열.jsx (옛 인지질 2중층.jsx + 옛 원형 배열.jsx를 탭으로 묶음): 배치 계산 함수를 잘라 가짜 값으로 좌표를 검사한다.
// 옛 check-script-safety.js의 인지질 2중층 검사를 옮기고 새 옵션(둘째 줄 반전·정렬·개수·등비) 검사를 더했다.
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const file = "스크립트/06_도형/반복 배열.jsx";
const source = fs.readFileSync(path.join(root, file), "utf8");

function extractFunction(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `missing helper: ${name}`);
  let depth = 0;
  let quote = null;
  let escaped = false;
  for (let index = source.indexOf("{", start); index < source.length; index++) {
    const character = source[index];
    if (quote !== null) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === quote) quote = null;
      continue;
    }
    if (character === "'" || character === '"') {
      quote = character;
      continue;
    }
    if (character === "{") depth++;
    if (character === "}" && --depth === 0) return source.slice(start, index + 1);
  }
  throw new Error(`unbalanced helper: ${name}`);
}

const MM = 2.834645669;
const names = [
  "getCubicSegments", "pointFromArray", "cubicPoint", "cubicDerivative", "sampleDirection", "distanceBetween",
  "clampValue", "buildPathMetrics", "getFrameAtLength", "unitAngleDegrees", "offsetPolylineLengths",
  "centerDistanceAt", "unitTangentAt", "sampleDistances", "scaleSeries", "sumWidths", "chainLength",
  "stackPositions", "layoutBySpacing", "layoutByCount", "isRingLike", "getUpSideSign", "getRows",
  "withMiddle", "getMeasureLine", "getBendDeadzone", "offsetSample", "stepBend", "endGapOf",
];
// 대화상자 상태(옵션 변수)를 cfg로 넣어 함수들을 만든다
function load(cfg = {}) {
  const state = Object.assign({
    rowsMode: "single", flipH: false, flipV: true, alignMode: "center", offsetMm: 0, rowGapMm: 0.4,
    unitHeight: 10, curvatureFixPercent: 100, startRadiusMm: 15,
  }, cfg);
  const prefix = `var MM = ${MM};\n` + Object.keys(state).map((key) => `var ${key} = ${JSON.stringify(state[key])};`).join("\n");
  return new Function(`${prefix}\n${names.map(extractFunction).join("\n")}\nreturn {${names.join(",")}};`)();
}

const near = (actual, expected, label, tolerance = 0.000001) =>
  assert.ok(Math.abs(actual - expected) < tolerance, `${label}: expected ${expected}, got ${actual}`);

// --- 정적 검사 -------------------------------------------------------
for (const token of [
  'var PREF_KEY = "ObjectPhospholipidBilayer/settings"',  // 옛 이름의 키를 그대로 둔다(저장 옵션 보존 규칙)
  'new Window("dialog", "반복 배열")',
  // 탭 묶음: 선 따라(옛 인지질 2중층) · 원형(옛 원형 배열). 마지막 탭만 새 키에, 탭별 옵션은 원래 키에 둔다
  'var TAB_PREF_KEY = "RepeatArray/tab"',
  "var engines = [makeLineEngine(), makeCircleEngine()];",
  'var api = {label: "선 따라"',
  'var api = {label: "원형"',
  'var PREF_KEY = "ObjectCircularAlignment/settings"',
  'if (p[0] !== "v1" || p.length < 5) return settings;',
  "if (selectedItems.length !== 2) {",
  "var picked = pickLineAndUnit(selectedItems);",
  "if (!engine.commit()) return;",
  "smallItem.remove();",
  'footer.add("checkbox", undefined, "미리보기")',
  'addRadioRow(arrangePanel, "배열", ["단일", "이중"]',
  // 이중 배열의 둘째 줄 반전: 마주보게/단순 라디오 대신 좌우·상하 반전 체크
  'flipRow.add("statictext", undefined, "이중")',
  'flipRow.add("checkbox", undefined, "좌우 반전")',
  'flipRow.add("checkbox", undefined, "상하 반전")',
  "setRadioEnabled(flipControls, isDouble);",
  'addRadioRow(arrangePanel, "정렬", ["중심", "위", "아래"]',
  'addRadioRow(arrangePanel, "기준선", ["유지", "삭제"]',
  'addRadioRow(placePanel, "방식", ["간격", "개수"]',
  'addRadioRow(sizePanel, "변화", ["없음", "등비"]',
  'if (flipH || flipV) copy.resize(flipH ? -100 : 100, flipV ? -100 : 100);',
  'copy.rotate(angle, true, true, true, true, Transformation.CENTER)',
  // 양 끝이 맞닿은 열린 선은 닫힌 선처럼 한 바퀴로 놓는다
  "var endsMeet = !linePath.closed && endGapOf(linePath) < unitWidth;",
  "var loop = linePath.closed || endsMeet;",
  "var pathMetrics = buildPathMetrics(linePath, SAMPLES_PER_SEGMENT, endsMeet);",
  "var ringLike = isRingLike(loop, pathMetrics.samples);",
  "layout = layoutBySpacing(total, unitWidth, spacingMm * MM, loop, ratio, MAX_PER_ROW);",
  "layout = layoutByCount(total, unitWidth, countValue, loop, ratio);",
  "if (keepLine) linePath.hidden = lineWasHidden;",
  "else linePath.remove();",
  "unitItem.remove()",
  'if (p[0] !== "v7" || p.length !== 17) return;',
  'var parts = ["v7",',
  // 일러가 가끔 쓸 수 없는 복사본을 돌려준다(31.1). 임시 그룹에 복제해 쓸 수 있는 것만 옮기고 다시 복제한다
  "var copy = unitItem.duplicate(scratch, ElementPlacement.PLACEATEND);",
  "copy.move(group, ElementPlacement.PLACEATEND);",
  "for (var attempt = 0; attempt < 3; attempt++) {",
  "try { scratch.remove(); } catch (scratchError) {}",
]) {
  assert.ok(source.includes(token), `${file}: missing ${token}`);
}
assert.ok(/if\s*\(path\.closed\s*&&\s*points\.length\s*>\s*2\)/.test(source), "closed paths must include the segment back to the first anchor");
{
  const lines = source.split(/\r?\n/);
  const lineOf = (pattern) => lines.findIndex((line) => pattern.test(line)) + 1;
  const guard = lineOf(/app\.documents\.length\s*={2,3}\s*0/);
  const activeDoc = lineOf(/app\.activeDocument/);
  assert.ok(guard > 0 && guard < activeDoc, "app.documents.length guard must run before app.activeDocument");
  // 저장은 확인(commit) 안에서만 한다: 탭마다 saveSettings를 부르는 곳은 하나이고, 그 줄을 감싼 함수가 api.commit이다
  const saves = lines.map((line, index) => (/^\s*saveSettings\((settings)?\);/.test(line) ? index : -1)).filter((index) => index >= 0);
  assert.strictEqual(saves.length, 2, "each tab must save its options in exactly one place");
  for (const index of saves) {
    let owner = index;
    while (owner >= 0 && !/function\s*\w*\s*\(/.test(lines[owner])) owner--;
    assert.ok(/api\.commit = function\(\)/.test(lines[owner]), "preferences must be saved on confirm only");
  }
  const commit = lineOf(/if \(!engine\.commit\(\)\) return;/);
  assert.ok(/setStringPreference\(TAB_PREF_KEY/.test(lines[commit]), "the last tab must be saved right after a successful commit");
  // 저장 필드 수(17)와 읽기 검사가 맞아야 복원된다
  const parts = source.slice(source.indexOf('var parts = ["v7",'), source.indexOf("];", source.indexOf('var parts = ["v7",')));
  assert.strictEqual(parts.split(",").length, 17, "saved field count must match the v7 reader");
}

const g = load();

// --- 경로 계산 (옛 인지질 2중층 검사) -------------------------------------
const straightPath = {
  closed: false,
  pathPoints: [
    {anchor: [0, 0], rightDirection: [10 / 3, 0]},
    {anchor: [10, 0], leftDirection: [20 / 3, 0]},
  ],
};
const metrics = g.buildPathMetrics(straightPath, 60);
const frame = g.getFrameAtLength(metrics, 5);
near(metrics.totalLength, 10, "straight path length");
near(frame.nx, 0, "left normal x");
near(frame.ny, 1, "left normal y");
near(g.unitAngleDegrees(frame.nx, frame.ny), 0, "upward normal keeps the original heading");
near(g.unitAngleDegrees(-frame.nx, -frame.ny), 180, "downward normal flips the original heading");
near(g.unitAngleDegrees(1, 0), -90, "rightward normal turns the unit clockwise");
near(g.unitAngleDegrees(-1, 0), 90, "leftward normal turns the unit counterclockwise");

const straightOuter = g.offsetPolylineLengths(metrics, 0, 3, 0);
const straightInner = g.offsetPolylineLengths(metrics, 0, -3, 0);
near(straightOuter[straightOuter.length - 1], 10, "a straight offset curve keeps the centerline length");
near(straightInner[straightInner.length - 1], 10, "a straight offset curve keeps the centerline length");

// 반지름 10의 사분원(왼쪽 법선이 원 중심을 향한다)
const KAPPA = 0.5522847498;
const arcPath = {
  closed: false,
  pathPoints: [
    {anchor: [10, 0], rightDirection: [10, 10 * KAPPA]},
    {anchor: [0, 10], leftDirection: [10 * KAPPA, 10]},
  ],
};
const arcMetrics = g.buildPathMetrics(arcPath, 200);
const towardCenter = g.offsetPolylineLengths(arcMetrics, 0, 3, 0);
const awayFromCenter = g.offsetPolylineLengths(arcMetrics, 0, -3, 0);
const innerLength = towardCenter[towardCenter.length - 1];
const outerLength = awayFromCenter[awayFromCenter.length - 1];
near(arcMetrics.totalLength, Math.PI * 10 / 2, "quarter arc centerline length", 0.01);
near(innerLength, Math.PI * 7 / 2, "inner row must follow the radius 7 arc", 0.05);
near(outerLength, Math.PI * 13 / 2, "outer row must follow the radius 13 arc", 0.05);
assert.ok(
  g.layoutBySpacing(outerLength, 2, 0, false, 1, 300).positions.length >
    g.layoutBySpacing(innerLength, 2, 0, false, 1, 300).positions.length,
  "the outer row must take more units than the inner one around a bend"
);
const folded = g.offsetPolylineLengths(arcMetrics, 0, 12, 0)[arcMetrics.samples.length - 1];
assert.ok(folded > arcMetrics.totalLength * 0.14 && folded < arcMetrics.totalLength * 0.2,
  `an offset deeper than the radius must fall back to the minimum step factor, got ${folded}`);
const damped = g.offsetPolylineLengths(arcMetrics, 0, 3, 0.3);
const dampedOuter = g.offsetPolylineLengths(arcMetrics, 0, -3, 0.3);
near(damped[damped.length - 1], arcMetrics.totalLength, "a bend inside the deadzone must measure like a straight run", 0.05);
near(dampedOuter[dampedOuter.length - 1], arcMetrics.totalLength, "a bend inside the deadzone must measure like a straight run", 0.05);
const partial = g.offsetPolylineLengths(arcMetrics, 0, 3, 0.1);
assert.ok(partial[partial.length - 1] > innerLength && partial[partial.length - 1] < arcMetrics.totalLength,
  "past the deadzone only the excess bend may be corrected");
near(g.centerDistanceAt(arcMetrics, awayFromCenter, 0), 0, "offset start maps back to the path start");
near(g.centerDistanceAt(arcMetrics, awayFromCenter, outerLength), arcMetrics.totalLength, "offset end maps back to the path end");
near(g.centerDistanceAt(arcMetrics, awayFromCenter, outerLength / 2), arcMetrics.totalLength / 2,
  "a constant-radius arc must map the halfway point back to the halfway point", 0.02);
// 가운데 선(base)까지는 그대로 따르고, 그 너머 보정 몫에만 데드존이 걸린다
{
  const atBase = g.offsetPolylineLengths(arcMetrics, 3, 3, 0);
  near(atBase[atBase.length - 1], Math.PI * 7 / 2, "measuring on the base curve follows the radius 7 arc", 0.05);
  const deeperDamped = g.offsetPolylineLengths(arcMetrics, 3, 5, 10);
  near(deeperDamped[deeperDamped.length - 1], Math.PI * 7 / 2, "a damped correction falls back to the base curve, not the line", 0.05);
  const deeper = g.offsetPolylineLengths(arcMetrics, 3, 5, 0);
  near(deeper[deeper.length - 1], Math.PI * 5 / 2, "an undamped correction follows the measuring curve", 0.05);
}
// 기준선 그대로 잴 때는 샘플 거리표가 곧 중심선 길이다
const centerLengths = g.sampleDistances(arcMetrics);
near(g.centerDistanceAt(arcMetrics, centerLengths, 7.5), 7.5, "the centerline table maps lengths to themselves");

// --- 간격 배치: 크기 변화 없음은 옛 인지질 2중층과 같다 ---------------------
// 폭 2, 빈틈 0 = 옛 중심 간 거리 2
assert.deepStrictEqual(g.layoutBySpacing(10, 2, 0, false, 1, 300).positions, [0, 2, 4, 6, 8, 10],
  "an exact fit must reach both ends of an open path");
{
  const leftover = g.layoutBySpacing(10, 2, 1, false, 1, 300).positions;
  assert.strictEqual(leftover.length, 4, "an open path must hold every whole spacing step");
  near(leftover[0], 0.5, "leftover length must be split evenly between both ends");
  near(leftover[3], 9.5, "leftover length must be split evenly between both ends");
  const ring = g.layoutBySpacing(10, 2, 1, true, 1, 300).positions;
  assert.strictEqual(ring.length, 3, "a closed path must divide its perimeter into whole steps");
  near(ring[1], 10 / 3, "closed spacing must stretch to close the seam");
  near(ring[2], 20 / 3, "closed spacing must stretch to close the seam");
  assert.strictEqual(g.layoutBySpacing(1000, 0.05, 0.05, false, 1, 300).positions.length, 300,
    "a too-small spacing must stop at the per-row cap");
}

// --- 개수 배치(등간격) -------------------------------------------------
{
  const open = g.layoutByCount(12, 2, 4, false, 1);
  assert.deepStrictEqual(open.positions, [0, 4, 8, 12], "count mode puts the first and last unit on the ends of an open path");
  const one = g.layoutByCount(12, 2, 1, false, 1);
  assert.deepStrictEqual(one.positions, [6], "a single unit sits in the middle of an open path");
  const ring = g.layoutByCount(12, 2, 4, true, 1);
  assert.deepStrictEqual(ring.positions, [0, 3, 6, 9], "count mode divides a closed path evenly");
}

// --- 등비 크기 ---------------------------------------------------------
{
  const scales = g.scaleSeries(5, 0.4);
  near(scales[0], 1, "the first unit keeps the original size");
  near(scales[4], 0.4, "the last unit reaches the end size");
  near(scales[1] / scales[0], scales[3] / scales[2], "sizes change by a constant ratio");
  assert.deepStrictEqual(g.scaleSeries(3, 1), [1, 1, 1], "no size change keeps every unit at 100%");
  assert.deepStrictEqual(g.scaleSeries(1, 0.4), [1], "a single unit keeps the original size");

  // 개수 배치: 가장자리 빈틈이 모두 같다
  const layout = g.layoutByCount(30, 4, 4, false, 0.5);
  near(layout.positions[0], 0, "geometric count starts on the path start");
  near(layout.positions[3], 30, "geometric count ends on the path end");
  const gaps = [];
  for (let index = 1; index < 4; index++) {
    gaps.push(layout.positions[index] - layout.positions[index - 1] -
      (layout.scales[index - 1] + layout.scales[index]) * 4 / 2);
  }
  near(gaps[0], gaps[1], "geometric count keeps edge gaps equal");
  near(gaps[1], gaps[2], "geometric count keeps edge gaps equal");

  // 간격 배치: 줄어드는 단위체는 더 많이 들어가고, 빈틈은 입력값 그대로다
  const shrinking = g.layoutBySpacing(40, 4, 1, false, 0.5, 300);
  const constant = g.layoutBySpacing(40, 4, 1, false, 1, 300);
  assert.ok(shrinking.positions.length > constant.positions.length, "shrinking units must fit more units on the same line");
  const n = shrinking.positions.length;
  near(shrinking.scales[n - 1], 0.5, "the last placed unit reaches the end size");
  near(shrinking.positions[1] - shrinking.positions[0] - (shrinking.scales[0] + shrinking.scales[1]) * 2, 1,
    "spacing mode keeps the requested edge gap");
  const span = shrinking.positions[n - 1] - shrinking.positions[0];
  assert.ok(span <= 40 + 1e-9, "spacing mode must stay on the line");
  near(shrinking.positions[0], 40 - shrinking.positions[n - 1], "leftover length is split between both ends");

  // 닫힌 선: 한 바퀴가 둘레와 같아진다
  const ring = g.layoutBySpacing(50, 4, 1, true, 0.5, 300);
  const count = ring.positions.length;
  const seam = ring.positions[count - 1] + (ring.scales[count - 1] + ring.scales[0]) * 4 / 2;
  const firstGap = ring.positions[1] - (ring.scales[0] + ring.scales[1]) * 4 / 2;
  near(seam + firstGap, 50, "a closed geometric ring must close its seam");
}

// --- 위·바깥 방향 --------------------------------------------------------
{
  const reversed = g.buildPathMetrics({
    closed: false,
    pathPoints: [
      {anchor: [10, 0], rightDirection: [20 / 3, 0]},
      {anchor: [0, 0], leftDirection: [10 / 3, 0]},
    ],
  }, 60);
  assert.strictEqual(g.getUpSideSign(false, metrics.samples), 1, "a left-to-right line points up with its left normal");
  assert.strictEqual(g.getUpSideSign(false, reversed.samples), -1, "a right-to-left line points up with its right normal");

  const circlePoints = (clockwise) => {
    const points = [[10, 0], [0, 10], [-10, 0], [0, -10]];
    if (clockwise) points.reverse();
    return points.map((anchor, index) => {
      const next = points[(index + 1) % 4];
      const previous = points[(index + 3) % 4];
      // 원에 접하는 손잡이: 이웃 앵커 방향으로 KAPPA × 반지름
      const tangent = [(next[0] - previous[0]) / 20, (next[1] - previous[1]) / 20];
      return {
        anchor,
        rightDirection: [anchor[0] + tangent[0] * 10 * KAPPA, anchor[1] + tangent[1] * 10 * KAPPA],
        leftDirection: [anchor[0] - tangent[0] * 10 * KAPPA, anchor[1] - tangent[1] * 10 * KAPPA],
      };
    });
  };
  const circle = (clockwise) => g.buildPathMetrics({closed: true, pathPoints: circlePoints(clockwise)}, 60);
  const ccw = circle(false);
  const cw = circle(true);
  near(ccw.totalLength, Math.PI * 20, "circle perimeter", 0.05);
  for (const [name, ring] of [["counterclockwise", ccw], ["clockwise", cw]]) {
    const sign = g.getUpSideSign(true, ring.samples);
    const at = g.getFrameAtLength(ring, ring.totalLength / 8);
    const outward = (at.x * sign * at.nx + at.y * sign * at.ny) > 0;
    assert.ok(outward, `${name} circle: 위 must point outward`);
  }
  // 닫힌 선은 이음매에서도 평행 곡선이 끊기지 않는다: 첫 걸음과 마지막 걸음이 이웃 걸음과 같은 비율로 늘고 준다.
  // (시작 샘플의 방향을 한쪽 이웃만으로 잡으면 굽이가 반만 잡혀, 거리를 준 배열의 첫 단위체가 이음매에서 밀린다)
  for (const [name, ring] of [["counterclockwise", ccw], ["clockwise", cw]]) {
    for (const base of [2, -2]) {
      const lengths = g.offsetPolylineLengths(ring, base, base, 0);
      const last = lengths.length - 1;
      const factor = (index) => (lengths[index] - lengths[index - 1]) /
        (ring.samples[index].distance - ring.samples[index - 1].distance);
      near(factor(1), factor(2), `${name} circle, offset ${base}: the first step past the seam`, 0.005);
      near(factor(last), factor(last - 1), `${name} circle, offset ${base}: the last step before the seam`, 0.005);
      // 등간격으로 놓은 단위체의 중심선 거리도 이음매를 넘는 간격까지 같다
      const layout = g.layoutBySpacing(lengths[last], 2, 0.5, true, 1, 300);
      const distances = layout.positions.map((position) => g.centerDistanceAt(ring, lengths, position));
      const step = ring.totalLength / distances.length;
      near(distances[1] - distances[0], step, `${name} circle, offset ${base}: first gap`, 0.01);
      near(ring.totalLength - distances[distances.length - 1] + distances[0], step,
        `${name} circle, offset ${base}: gap across the seam`, 0.01);
    }
  }
  // 양 끝이 맞닿은 열린 선(가위로 자른 원: 마지막 앵커가 첫 앵커와 같은 점)은 닫힌 선과 똑같이 놓인다
  for (const clockwise of [false, true]) {
    const points = circlePoints(clockwise);
    const cut = {closed: false, pathPoints: points.concat([points[0]])};
    near(g.endGapOf(cut), 0, "a cut circle: its two ends are the same point");
    const closedRing = clockwise ? cw : ccw;
    const openRing = g.buildPathMetrics(cut, 60, true);
    assert.strictEqual(openRing.closed, true, "a cut circle: the seam direction is taken as on a closed line");
    near(openRing.totalLength, closedRing.totalLength, "a cut circle: same length as the closed circle");
    for (const base of [0, 2, -2]) {
      const openLengths = g.offsetPolylineLengths(openRing, base, base, 0);
      const closedLengths = g.offsetPolylineLengths(closedRing, base, base, 0);
      const total = openLengths[openLengths.length - 1];
      near(total, closedLengths[closedLengths.length - 1], `a cut circle, offset ${base}: same parallel length`);
      const layout = g.layoutBySpacing(total, 2, 0.5, true, 1, 300);
      const distances = layout.positions.map((position) => g.centerDistanceAt(openRing, openLengths, position));
      const step = openRing.totalLength / distances.length;
      near(distances[1] - distances[0], step, `a cut circle, offset ${base}: first gap`, 0.01);
      near(openRing.totalLength - distances[distances.length - 1] + distances[0], step,
        `a cut circle, offset ${base}: gap across the seam`, 0.01);
    }
    // 열린 선으로 놓던 때에는 양 끝(같은 점)에 첫째와 마지막이 겹쳤다
    const asOpen = g.layoutByCount(openRing.totalLength, 2, 12, false, 1);
    near(asOpen.positions[11] - asOpen.positions[0], openRing.totalLength, "as an open line the first and last unit share one point");
    const asLoop = g.layoutByCount(openRing.totalLength, 2, 12, true, 1);
    near(openRing.totalLength - asLoop.positions[11] + asLoop.positions[0], openRing.totalLength / 12,
      "as a loop the last unit keeps one step from the first");
  }
  // 양 끝이 조금 벌어진 열린 고리: 그 틈이 이음매의 방향에 섞이지 않는다(틈이 옆으로 나 있어도 접선은 원의 접선)
  {
    const points = circlePoints(false);
    const gapped = {closed: false, pathPoints: points.concat([{
      anchor: [10.5, 0], leftDirection: [10.5, -10 * KAPPA], rightDirection: [10.5, 10 * KAPPA],
    }])};
    near(g.endGapOf(gapped), 0.5, "a gapped ring: end gap");
    const ring = g.buildPathMetrics(gapped, 60, true);
    const lastIndex = ring.samples.length - 1;
    for (const index of [0, lastIndex]) {
      const tangent = g.unitTangentAt(ring.samples, index, true);
      near(tangent.x, 0, `a gapped ring: seam tangent x at sample ${index}`, 0.02);
      near(tangent.y, 1, `a gapped ring: seam tangent y at sample ${index}`, 0.02);
    }
    // 틈을 건너는 차로 방향을 잡으면 접선이 틈 쪽으로 크게 기운다
    const across = {x: ring.samples[1].x - ring.samples[lastIndex - 1].x, y: ring.samples[1].y - ring.samples[lastIndex - 1].y};
    assert.ok(Math.abs(across.x) / Math.hypot(across.x, across.y) > 0.5, "the gap would tilt a tangent taken across it");
  }
  // 자른 원을 다시 '연결'한 선: 일러는 양 끝이 조금이라도 떨어져 있으면 합치지 않고 그 사이를 짧은 곧은 구간으로 잇는다
  // (일러 Beta 31.1에서 확인). 원을 가로지르는 그 구간에 샘플 60개가 몰려 이음매의 방향이 원의 법선 쪽으로 꺾이자,
  // 이음매 간격이 좁아지고 거리를 준 배열은 단위체 여럿이 이음매에서 법선이 아닌 쪽으로 밀려 한자리에 쌓였다.
  for (const piece of [0.01, 0.3]) {
    const points = circlePoints(false);
    points[0] = Object.assign({}, points[0], {leftDirection: points[0].anchor.slice()});
    const joined = {closed: true, pathPoints: points.concat([{
      anchor: [10 + piece, 0], leftDirection: [10 + piece, -10 * KAPPA], rightDirection: [10 + piece, 0],
    }])};
    const ring = g.buildPathMetrics(joined, 60);
    const sign = g.getUpSideSign(true, ring.samples);
    for (const base of [0, 2, -6]) {
      const lengths = g.offsetPolylineLengths(ring, sign * base, sign * base, 0);
      const clean = g.offsetPolylineLengths(ccw, sign * base, sign * base, 0);
      const total = lengths[lengths.length - 1];
      near(total, clean[clean.length - 1], `joined circle (${piece} pt), offset ${base}: same parallel length as the circle`, 0.5);
      const layout = g.layoutBySpacing(total, 2, 0.5, true, 1, 300);
      const centers = layout.positions.map((position) => {
        const frame = g.getFrameAtLength(ring, g.centerDistanceAt(ring, lengths, position));
        return {x: frame.x + sign * frame.nx * base, y: frame.y + sign * frame.ny * base};
      });
      for (const center of centers) {
        near(Math.hypot(center.x, center.y), 10 + base, `joined circle (${piece} pt), offset ${base}: every unit on the parallel circle`,
          0.05 + piece);
      }
      const gaps = centers.map((center, index) => {
        const next = centers[(index + 1) % centers.length];
        return Math.hypot(next.x - center.x, next.y - center.y);
      });
      assert.ok(Math.max(...gaps) - Math.min(...gaps) < 0.05 + piece,
        `joined circle (${piece} pt), offset ${base}: even gaps, seam included (${Math.min(...gaps)}..${Math.max(...gaps)})`);
    }
  }
  // 양 끝이 거의 맞닿은 열린 선은 고리로 본다
  assert.strictEqual(g.isRingLike(false, metrics.samples), false, "a straight line is not a ring");
  assert.strictEqual(g.isRingLike(true, metrics.samples), true, "a closed path is a ring");
}

// --- 줄 구성(정렬·둘째 줄 반전·거리) ---------------------------------------
{
  const h = 10;
  const centerOf = (row, scale = 1) => row.k * h * scale + row.base;
  // 인지질 2중층 = 이중 · 상하 반전 · 중심 · 줄 간격 0.4 · 거리 0: 옛 스크립트와 같은 자리·같은 보정선
  const bilayer = load({rowsMode: "double", flipH: false, flipV: true, alignMode: "center", rowGapMm: 0.4, offsetMm: 0, unitHeight: h});
  const rows = bilayer.getRows();
  assert.strictEqual(rows.length, 2);
  assert.ok(!rows[0].flipH && !rows[0].flipV, "the outer leaflet keeps the original heading");
  assert.ok(!rows[1].flipH && rows[1].flipV, "the inner leaflet is mirrored top to bottom");
  near(centerOf(rows[0]), 0.2 * MM + h / 2, "old bilayer center offset (gap + half height)");
  near(centerOf(rows[1]), -(0.2 * MM + h / 2), "old bilayer center offset (gap + half height)");
  for (const [index, sign] of [[0, 1], [1, -1]]) {
    const line = bilayer.getMeasureLine(rows[index], 1);
    near(line.base, 0, "old bilayer: both rows share the line as their middle");
    near(line.measure, sign * (0.2 * MM + h), "old bilayer measured at the head tip");
  }

  // 둘째 줄만 체크대로 뒤집고, 첫 줄과 단일 줄은 늘 그대로다. 줄 자리는 반전과 상관없다
  for (const alignMode of ["center", "above", "below"]) {
    for (const flipH of [false, true]) {
      for (const flipV of [false, true]) {
        const both = load({rowsMode: "double", flipH, flipV, alignMode, unitHeight: h}).getRows();
        assert.deepStrictEqual([both[0].flipH, both[0].flipV, both[1].flipH, both[1].flipV], [false, false, flipH, flipV], `${alignMode} H${flipH} V${flipV}`);
        const ref = load({rowsMode: "double", alignMode, unitHeight: h}).getRows();
        near(centerOf(both[1]), centerOf(ref[1]), "flipping does not move the second row");
        const one = load({rowsMode: "single", flipH, flipV, alignMode, unitHeight: h}).getRows()[0];
        assert.ok(!one.flipH && !one.flipV, "a single row is never flipped");
      }
    }
  }

  // 단일: 중심 / 위 / 아래, 거리는 부호대로 민다
  const single = (alignMode, offsetMm = 0) => load({alignMode, offsetMm, unitHeight: h}).getRows()[0];
  near(centerOf(single("center")), 0, "single center sits on the line");
  near(centerOf(single("above")), h / 2, "single above touches the line with its bottom edge");
  near(centerOf(single("below")), -h / 2, "single below touches the line with its top edge");
  near(centerOf(single("center", -2)), -2 * MM, "negative distance moves the row down/inward");
  near(centerOf(single("above", 1), 0.5), h / 4 + MM, "a scaled unit still touches the line, then the distance applies");

  // 이중 위: 아래 줄이 선에 닿고 위 줄은 줄 간격만큼 떨어진다
  const above = load({rowsMode: "double", alignMode: "above", rowGapMm: 1, unitHeight: h}).getRows();
  near(centerOf(above[1]), h / 2, "double above: inner row touches the line");
  near(centerOf(above[0]) - centerOf(above[1]), h + MM, "double above: rows are one height + row gap apart");
  const below = load({rowsMode: "double", alignMode: "below", rowGapMm: 1, unitHeight: h}).getRows();
  near(centerOf(below[0]), -h / 2, "double below: outer row touches the line");
  near(centerOf(below[0]) - centerOf(below[1]), h + MM, "double below: rows are one height + row gap apart");

  // 단일 배열의 가운데 선은 단위체 중심이 지나는 선이다. 보정은 단위체 위쪽 끝으로 옮겨간다
  {
    const inside = single("below", -0.5);
    const zero = load({alignMode: "below", offsetMm: -0.5, unitHeight: h, curvatureFixPercent: 0}).getMeasureLine(inside, 1);
    near(zero.base, -h / 2 - 0.5 * MM, "a single row measures at its own centers");
    near(zero.measure, zero.base, "0% correction measures on the middle line");
    const full = load({alignMode: "below", offsetMm: -0.5, unitHeight: h}).getMeasureLine(inside, 1);
    near(full.measure, -0.5 * MM, "100% correction measures at the unit top for a single row");
    // 이중 위: 가운데 선은 두 줄 사이, 보정 100%는 줄마다 가운데에서 먼 끝
    const twoRows = load({rowsMode: "double", alignMode: "above", rowGapMm: 1, unitHeight: h});
    const pair = twoRows.getRows();
    const outer = twoRows.getMeasureLine(pair[0], 1);
    const innerRow = twoRows.getMeasureLine(pair[1], 1);
    near(outer.base, h + 0.5 * MM, "double above: the middle line runs between the rows");
    near(innerRow.base, outer.base, "both rows share one middle line");
    near(outer.measure, 2 * h + MM, "double above: the outer row is measured at its far edge");
    near(innerRow.measure, 0, "double above: the inner row is measured at its edge on the line");
  }
}

// --- 원형 탭(옛 원형 배열.jsx): 큰 개체의 외곽 타원 위에 같은 각도로 놓는다 --------------------
{
  const make = (radiusX, radiusY) => {
    const moves = [];
    const smallItem = {
      duplicate() {
        const copy = {geometricBounds: [100, 52, 104, 48], rotated: null};  // 중심 (102, 50)
        copy.translate = (dx, dy) => { copy.center = [102 + dx, 50 + dy]; };
        copy.rotate = (degrees) => { copy.rotated = degrees; };
        moves.push(copy);
        return copy;
      },
    };
    const doc = {suspendRedraw() {}, resumeRedraw() {}};
    const arrange = new Function("smallItem", "doc", "lRadiusX", "lRadiusY", "largeCenterX", "largeCenterY", "Transformation",
      `${extractFunction("arrangeCopies")}\nreturn arrangeCopies;`)(smallItem, doc, radiusX, radiusY, 10, 20, {CENTER: 0});
    return {arrange, moves};
  };
  let circle = make(30, 30);
  let created = circle.arrange(4, 0, 0);
  assert.strictEqual(created.length, 4, "원형: 개수만큼 복제한다");
  [[40, 20], [10, 50], [-20, 20], [10, -10]].forEach((expected, index) => {
    near(created[index].center[0], expected[0], `원형 4개: ${index}번째 x`);
    near(created[index].center[1], expected[1], `원형 4개: ${index}번째 y`);
    assert.strictEqual(created[index].rotated, null, "원형: 회전 0이면 복제본을 돌리지 않는다");
  });
  // 지름 조절: 중심에서의 거리에 더한다(+ 바깥쪽)
  created = make(30, 30).arrange(2, 5, 0);
  near(created[0].center[0], 45, "원형: 지름 조절 +5 → 반지름 35");
  near(created[1].center[0], -25, "원형: 2개는 180도 간격");
  // 회전: 배치 각도와 복제본을 같은 각도로 돌린다
  created = make(30, 30).arrange(4, 0, 90);
  near(created[0].center[0], 10, "원형: 회전 90도 → 첫째가 위로");
  near(created[0].center[1], 50, "원형: 회전 90도 → 첫째가 위로");
  assert.strictEqual(created[0].rotated, 90, "원형: 회전을 주면 복제본도 같은 각도로 돈다");
  // 타원: 같은 각도의 타원 위 점
  created = make(40, 20).arrange(4, 0, 0);
  near(created[0].center[0], 50, "타원: 0도는 긴 반지름");
  near(created[1].center[1], 40, "타원: 90도는 짧은 반지름");
}

// --- 둘째 줄 반전: 돌리기 전에 원본 기준으로 뒤집는다 ------------------------------
{
  const placeUnit = new Function("duplicateUnit", "unitAngleDegrees", "unitCenterX", "unitCenterY", "Transformation",
    `${extractFunction("placeUnit")}\nreturn placeUnit;`);
  for (const [flipH, flipV, want] of [[false, false, []], [false, true, [[100, -100]]], [true, false, [[-100, 100]]], [true, true, [[-100, -100]]]]) {
    const calls = [];
    const copy = { resize: (x, y) => calls.push([x, y]), rotate() {}, translate() {} };
    placeUnit(() => copy, () => 0, 0, 0, { CENTER: "c" })(null, null, 0, 0, 0, 1, 0, 1, flipH, flipV);
    assert.deepStrictEqual(calls, want, `H${flipH} V${flipV} resize`);
  }
}

// --- 저장·복원: v7은 반전 두 칸, v6의 마주보게/단순은 상하 반전 켬/끔으로 읽는다 -----------------
{
  const vars = ["rowsMode", "flipH", "flipV", "alignMode", "keepLine", "placeMode", "spacingMm", "countValue", "offsetMm",
    "rowGapMm", "curvatureFixPercent", "startRadiusMm", "scaleMode", "endScalePercent", "offsetXmm", "offsetYmm"];
  const run = (raw, start = {}) => {
    const prefs = { value: raw };
    const app = { preferences: { getStringPreference: () => prefs.value, setStringPreference: (k, v) => { prefs.value = v; } } };
    const init = Object.assign({ rowsMode: "single", flipH: false, flipV: true, alignMode: "center", keepLine: true, placeMode: "spacing",
      spacingMm: 0, countValue: 12, offsetMm: 0, rowGapMm: 0.4, curvatureFixPercent: 100, startRadiusMm: 15, scaleMode: "none",
      endScalePercent: 50, offsetXmm: 0, offsetYmm: 0 }, start);
    const body = `${vars.map((v) => `var ${v} = ${JSON.stringify(init[v])};`).join("\n")}
      var PREF_KEY = "k", MAX_PER_ROW = 300, POSITION_LIMIT_MM = 100;
      ${["applySavedSettings", "saveSettings", "isOneOf", "inRange"].map(extractFunction).join("\n")}
      applySavedSettings();
      return {state: {${vars.map((v) => `${v}: ${v}`).join(", ")}}, save: function() { saveSettings(); }};`;
    const out = new Function("app", body)(app);
    return { state: out.state, saved: () => { out.save(); return prefs.value; } };
  };
  const v6 = (style) => ["v6", "double", style, "above", 0, "count", 1.5, 20, 2, 0.8, 50, 30, "geometric", 80, 3, -4].join("|");
  const facing = run(v6("facing")).state;
  assert.deepStrictEqual([facing.rowsMode, facing.flipH, facing.flipV, facing.alignMode, facing.keepLine, facing.placeMode, facing.countValue, facing.offsetYmm],
    ["double", false, true, "above", false, "count", 20, -4], "v6 facing → 상하 반전만, 나머지 칸은 한 칸씩 밀려 그대로");
  const plain = run(v6("plain")).state;
  assert.deepStrictEqual([plain.flipH, plain.flipV, plain.scaleMode, plain.endScalePercent], [false, false, "geometric", 80], "v6 plain → 반전 없음");
  assert.strictEqual(run(v6("mirror"), { flipV: true, rowsMode: "single" }).state.rowsMode, "single", "a bad v6 style keeps the defaults");
  // v7 저장 후 다시 읽으면 같은 값이다
  const first = run(v6("facing"));
  const savedText = first.saved();
  assert.ok(savedText.startsWith("v7|double|0|1|above|0|count|"), savedText);
  for (const [h, v] of [[true, false], [true, true], [false, false]]) {
    const raw = savedText.split("|"); raw[2] = h ? "1" : "0"; raw[3] = v ? "1" : "0";
    const back = run(raw.join("|")).state;
    assert.deepStrictEqual([back.flipH, back.flipV, back.rowGapMm, back.offsetXmm], [h, v, 0.8, 3], `v7 H${h} V${v} round trip`);
  }
  const badFlip = savedText.split("|"); badFlip[2] = "2";
  assert.strictEqual(run(badFlip.join("|")).state.rowsMode, "single", "an out-of-range flip value keeps the defaults");
}

console.log("check-repeat-array: ok");
