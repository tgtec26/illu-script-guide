// 영역 중괄호: 확인하면 미리보기의 그린 갈고리를 일러스트레이터 화살표 7·6(획 패널 화살촉)으로 바꾼다 (사용자 결정 2026-12-11).
// 미리보기는 측정한 갈고리를 그리고(check-drawn-heads.js 5), 대화상자가 닫힌 뒤 액션 하나로 획 화살촉을 붙인다.
// 일러 실측(2026-12-11, 1pt·100%·왼쪽→오른쪽 가로선): 화살표 6은 시작·끝 모두 위(진행 방향 왼쪽), 화살표 7은 아래로 굽는다.
// 그래서 바깥→가운데 조각은 (7, 6), 가운데→바깥 조각은 (6, 7)이어야 한 중괄호가 된다. (6,6|7,7)·(6,7|6,7)은 컵·S자가 됐다.
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(require("./script-path")(root, "영역 중괄호.jsx"), "utf8");

function grabFunction(name) {
  const i = source.indexOf(`function ${name}(`);
  assert.ok(i >= 0, `missing ${name}`);
  let depth = 0;
  for (let k = source.indexOf("{", i); k < source.length; k++) {
    if (source[k] === "{") depth++;
    if (source[k] === "}" && --depth === 0) return source.slice(i, k + 1);
  }
  throw new Error(`unbalanced ${name}`);
}
function grabLine(prefix) {
  const line = source.split("\n").find((l) => l.trim().startsWith(prefix));
  assert.ok(line, `missing ${prefix}`);
  return line.trim();
}

const NAMES_LINE = grabLine("var NATIVE_ARROW_NAMES");
const SET_LINE = grabLine("var BRACE_ACTION_SET");
const hex = (s) => Buffer.from(s, "utf8").toString("hex");

// 1) 화살촉 이름은 한글판 획 패널 이름이고, 파일 인코딩을 타지 않게 \u 이스케이프로 적는다
//    (2026-12-11 실험: 첫 줄에 한글이 없는 .jsx를 $.evalFile로 읽자 "화살표 6"이 다른 인코딩으로 깨져 일러가 멈췄다)
assert.ok(/NATIVE_ARROW_NAMES = \{outer: "\\uD654\\uC0B4\\uD45C 7", inner: "\\uD654\\uC0B4\\uD45C 6"\};/.test(NAMES_LINE), NAMES_LINE);
const NAMES = new Function(`${NAMES_LINE}\nreturn NATIVE_ARROW_NAMES;`)();
assert.deepStrictEqual(NAMES, {outer: "화살표 7", inner: "화살표 6"});

// 2) 액션 글: 획 설정 이벤트에 시작·끝 화살촉 이름(바이트 수 + UTF-8 hex), 크기 %, 정렬 "패스 끝의 팁"(0)
const actionText = new Function(`${grabFunction("utf8Hex")}\n${grabFunction("braceActionText")}\nreturn braceActionText;`)();
{
  const text = actionText("RegionBrace_Arrowheads", [
    {name: "outer_inner", start: NAMES.outer, end: NAMES.inner},
    {name: "inner_outer", start: NAMES.inner, end: NAMES.outer}
  ], 120);
  const lines = text.split("\n").map((l) => l.trim());
  assert.strictEqual(lines[0], "/version 3");
  assert.deepStrictEqual(lines.slice(1, 4), ["/name [ 22", hex("RegionBrace_Arrowheads"), "]"]);
  assert.ok(lines.includes("/actionCount 2"));
  assert.strictEqual(lines.filter((l) => l === "/internalName (ai_plugin_setStroke)").length, 2);
  assert.strictEqual(lines.filter((l) => l === "/parameterCount 5").length, 2);
  const param = (actionIndex, key) => {
    const start = lines.indexOf(`/action-${actionIndex} {`);
    const k = lines.indexOf(`/key ${key}`, start);
    assert.ok(start >= 0 && k > start, `action ${actionIndex} key ${key}`);
    return lines.slice(k, lines.indexOf("}", k));
  };
  // 시작 화살표 7 / 끝 화살표 6 (한글 11바이트)
  assert.deepStrictEqual(param(1, 1634231345), ["/key 1634231345", "/showInPalette -1", "/type (ustring)", "/value [ 11", hex("화살표 7"), "]"]);
  assert.deepStrictEqual(param(1, 1634231346).slice(3, 5), ["/value [ 11", hex("화살표 6")]);
  assert.deepStrictEqual(param(2, 1634231345).slice(3, 5), ["/value [ 11", hex("화살표 6")]);
  assert.deepStrictEqual(param(2, 1634231346).slice(3, 5), ["/value [ 11", hex("화살표 7")]);
  assert.strictEqual(hex("화살표 7"), "ed9994ec82b4ed919c2037", "same bytes as the user's own arrowhead action");
  // 크기 %는 시작·끝 같다
  assert.deepStrictEqual(param(1, 1634951985), ["/key 1634951985", "/showInPalette -1", "/type (real)", "/value 120"]);
  assert.deepStrictEqual(param(1, 1634951986).slice(2), ["/type (real)", "/value 120"]);
  // 촉 정렬: 패스 끝에 팁(0). 그린 갈고리처럼 끝이 원래 선 끝에 온다
  assert.deepStrictEqual(param(1, 1634230636), ["/key 1634230636", "/showInPalette -1", "/type (enumerated)", "/name [ 17", "ed8ca8ec8aa420eb819dec9d9820ed8c81", "]", "/value 0"]);
  assert.strictEqual(Buffer.from("ed8ca8ec8aa420eb819dec9d9820ed8c81", "hex").toString("utf8"), "패스 끝의 팁");
}

// 3) addBraceHeads는 액션이 쓸 조각 정보를 돌려준다: 시작·끝 갈고리 종류, 줄인 길이(뿌리까지), 그린 촉 두 개
const BRACE = source.slice(source.indexOf("var BRACE_HEAD_BACK"), source.indexOf("    };", source.indexOf("var BRACE_HEADS")) + 7);
const addBraceHeads = new Function(`${BRACE}\nvar STROKE_WIDTH = 0.5, headScale = 100;\n${["braceHeadPoints", "addBraceHead", "addBraceHeads"].map(grabFunction).join("\n")}\nreturn addBraceHeads;`)();
const fakeGroup = () => {
  const heads = [];
  return {heads, pathItems: {add() { const h = {removed: false, setEntirePath(p) { this.pathPoints = p.map(() => ({})); }, remove() { this.removed = true; }}; heads.push(h); return h; }}};
};
const fakeSegment = (a, b) => ({selected: false, strokeColor: "K", pathPoints: [a, b].map((p) => ({anchor: p.slice(), leftDirection: p.slice(), rightDirection: p.slice()}))});
const ends = (segment) => segment.pathPoints.map((p) => p.anchor.map((v) => +v.toFixed(6)));
{
  const group = fakeGroup(), segment = fakeSegment([0, 0], [100, 0]);
  const part = addBraceHeads(group, segment, "outer", "inner");
  assert.strictEqual(part.segment, segment);
  assert.strictEqual(part.startKind, "outer");
  assert.strictEqual(part.endKind, "inner");
  assert.strictEqual(part.heads.length, 2);
  assert.ok(part.heads.every((h) => group.heads.includes(h)));
  assert.ok(Math.abs(part.back - 2.1707 * 0.5) < 1e-9, `back ${part.back}`);
  assert.deepStrictEqual(ends(segment), [[1.08535, 0], [98.91465, 0]], "trimmed to the hook roots");
  // 너무 짧아 줄이지 않은 선은 back 0
  const short = addBraceHeads(fakeGroup(), fakeSegment([0, 0], [2, 0]), "inner", "outer");   // 2pt < 뿌리 둘(2.17pt)
  assert.strictEqual(short.back, 0);
}

// 4) applyNativeBraceHeads: 조각을 원래 길이로 늘려 종류별로 한 번씩 액션을 돌리고, 된 조각만 그린 촉을 지운다
const APPLY = [SET_LINE, NAMES_LINE, grabFunction("utf8Hex"), grabFunction("braceActionText"), grabFunction("setSegmentPoint"), grabFunction("extendSegment"), grabFunction("applyNativeBraceHeads")].join("\n");
function run({locale = "ko_KR", failOn = null} = {}) {
  const log = {doScript: [], loaded: [], unloaded: 0, removedFile: false, written: ""};
  const doc = {selection: [1]};
  const segA = fakeSegment([1.08535, 0], [48.91465, 0]), segB = fakeSegment([51.08535, 0], [98.91465, 0]);
  const parts = [
    {segment: segA, heads: [{removed: false, remove() { this.removed = true; }}, {removed: false, remove() { this.removed = true; }}], startKind: "outer", endKind: "inner", back: 1.08535},
    {segment: segB, heads: [{removed: false, remove() { this.removed = true; }}, {removed: false, remove() { this.removed = true; }}], startKind: "inner", endKind: "outer", back: 1.08535}
  ];
  Object.defineProperty(doc, "selection", {get() { return []; }, set(v) { if (v === null) parts.forEach((p) => { p.segment.selected = false; }); }});
  const app = {
    locale,
    loadAction(file) { log.loaded.push(file.text); },
    unloadAction(set, name) { log.unloaded++; if (!log.loaded.length) throw new Error("not loaded"); },
    doScript(name, set) {
      if (name === failOn) throw new Error("action failed");
      log.doScript.push({name, set, selected: parts.filter((p) => p.segment.selected).map((p) => p.segment), ends: parts.map((p) => ends(p.segment))});
    }
  };
  function File(pathName) { this.path = pathName; this.text = ""; }
  File.prototype.open = function () { return true; };
  File.prototype.write = function (t) { this.text += t; log.written = this.text; };
  File.prototype.close = function () {};
  File.prototype.remove = function () { log.removedFile = true; return true; };
  const Folder = {temp: "/tmp"};
  new Function("app", "doc", "File", "Folder", "headScale", "previewParts", `${APPLY}\napplyNativeBraceHeads();`)(app, doc, File, Folder, 150, parts);
  return {log, parts, segA, segB};
}
{
  const {log, parts, segA, segB} = run();
  assert.deepStrictEqual(log.doScript.map((d) => [d.name, d.set]), [["outer_inner", "RegionBrace_Arrowheads"], ["inner_outer", "RegionBrace_Arrowheads"]]);
  assert.deepStrictEqual(log.doScript[0].selected, [segA], "first action: outer→middle piece only");
  assert.deepStrictEqual(log.doScript[1].selected, [segB], "second action: middle→outer piece only");
  // 획 화살촉의 끝이 원래 선 끝에 오도록 액션 전에 뿌리 → 끝까지 늘린다
  assert.deepStrictEqual(log.doScript[0].ends, [[[0, 0], [50, 0]], [[50, 0], [100, 0]]]);
  assert.ok(parts.every((p) => p.heads.every((h) => h.removed)), "drawn hooks removed");
  assert.ok(log.written.includes("/value 150"), "arrowhead size follows the dialog");
  assert.ok(log.written.includes(hex("화살표 7")) && log.written.includes(hex("화살표 6")));
  assert.ok(log.unloaded >= 1 && log.removedFile, "action set unloaded and temp file removed");
}
{
  // 두 번째 액션이 실패하면 그 조각은 그린 갈고리를 그대로 두고 다시 뿌리까지 줄인다
  const {log, parts, segB} = run({failOn: "inner_outer"});
  assert.strictEqual(log.doScript.length, 1);
  assert.ok(parts[0].heads.every((h) => h.removed), "done piece: native heads");
  assert.ok(parts[1].heads.every((h) => !h.removed), "failed piece keeps drawn hooks");
  assert.deepStrictEqual(ends(segB), [[51.08535, 0], [98.91465, 0]], "failed piece trimmed back");
  assert.ok(log.removedFile);
}
{
  // 화살촉 이름이 한글판 이름이라 다른 언어판에서는 액션을 돌리지 않고 그린 갈고리를 둔다
  const {log, parts, segA} = run({locale: "en_US"});
  assert.strictEqual(log.doScript.length, 0);
  assert.strictEqual(log.loaded.length, 0);
  assert.ok(parts.every((p) => p.heads.every((h) => !h.removed)));
  assert.deepStrictEqual(ends(segA), [[1.08535, 0], [48.91465, 0]]);
}

// 5) 흐름: 확인으로 닫힌 뒤에만 바꾸고(미리보기·취소는 그린 갈고리), 미리보기를 새로 그릴 때 조각 목록도 비운다
assert.ok(/if \(dlg\.show\(\) !== 1\) \{[\s\S]*?\} else \{\s*applyNativeBraceHeads\(\);/.test(source), "applied after OK only");
assert.ok(/function clearPreview\(\) \{[\s\S]*?previewParts = \[\];/.test(grabFunction("clearPreview")), "clearPreview resets parts");
assert.ok(/previewParts\.push\(/.test(grabFunction("makeBrace")), "makeBrace records parts");

// 6) 날씨 기권의 층 묶음 기호도 확인 뒤 같은 획 화살촉으로 바꾼다 (사용자 결정 2026-12-11)
{
  const weather = fs.readFileSync(require("./script-path")(root, "날씨.jsx"), "utf8");
  const grabIn = (src, name) => {
    const i = src.indexOf(`function ${name}(`);
    assert.ok(i >= 0, `날씨.jsx: missing ${name}`);
    let depth = 0;
    for (let k = src.indexOf("{", i); k < src.length; k++) {
      if (src[k] === "{") depth++;
      if (src[k] === "}" && --depth === 0) return src.slice(i, k + 1);
    }
    throw new Error(`unbalanced ${name}`);
  };
  const lineIn = (src, prefix) => src.split("\n").find((l) => l.trim().startsWith(prefix)).trim();
  // 이름·액션 글·점 옮기기는 영역 중괄호와 글자 그대로 같다
  assert.strictEqual(lineIn(weather, "var NATIVE_ARROW_NAMES"), NAMES_LINE, "same arrowhead names");
  for (const name of ["utf8Hex", "braceActionText", "setSegmentPoint"]) assert.strictEqual(grabIn(weather, name), grabFunction(name), `날씨.jsx: ${name} same as 영역 중괄호.jsx`);
  // 최상위 var는 runFormHost(...)보다 위에 있어야 창이 떠 있는 동안 쓸 수 있다 (KNOWHOW J1)
  const call = weather.indexOf("\n    runFormHost(");
  for (const v of ["var NATIVE_ARROW_NAMES", "var BRACE_ACTION_SET", "var atmosphereBraceParts"]) {
    const at = weather.indexOf(`\n    ${v}`);
    assert.ok(at >= 0 && at < call, `날씨.jsx: ${v} above runFormHost`);
  }

  // setStrokeArrowheads(…, parts)는 묶음 기호 조각마다 종류·그린 촉·끝마다 줄인 만큼의 바깥 벡터를 남긴다. parts가 없으면(축·바람) 남기지 않는다
  const W_BRACE = weather.slice(weather.indexOf("var BRACE_HEAD_BACK"), weather.indexOf("    };", weather.indexOf("var BRACE_HEADS")) + 7);
  const setHeads = new Function(`var HEAD_CATALOG = [{lineEnd: 7.7, poly: [[0, 0], [1, 1], [-1, 1]]}];\n${W_BRACE}\n${["catalogPoints", "braceHeadPoints", "setStrokeArrowheads"].map((n) => grabIn(weather, n)).join("\n")}\nreturn setStrokeArrowheads;`)();
  const box = () => ({pathItems: {add() { return {removed: false, setEntirePath(p) { this.pathPoints = p.map(() => ({})); }, remove() { this.removed = true; }}; }}});
  const wline = (a, b, parent) => ({parent, strokeColor: "K", selected: false, pathPoints: [a, b].map((p) => ({anchor: p.slice(), leftDirection: p.slice(), rightDirection: p.slice()}))});
  {
    const parent = box(), parts = [];
    const up = wline([0, 100], [0, 50], parent), axis = wline([0, 0], [100, 0], parent);
    setHeads([up], "outer", "inner", 0.5, 100, parts);
    setHeads([axis], 3 - 3, 0, 0.4, 100);
    assert.strictEqual(parts.length, 1, "only brace pieces are recorded");
    assert.strictEqual(parts[0].segment, up);
    assert.deepStrictEqual([parts[0].startKind, parts[0].endKind], ["outer", "inner"]);
    assert.strictEqual(parts[0].heads.length, 2);
    const r5 = (v) => v.map((p) => p.map((x) => +x.toFixed(5) + 0));
    assert.deepStrictEqual(r5(parts[0].moves), [[0, 1.08535], [0, -1.08535]]);
    assert.deepStrictEqual(ends(up), [[0, 98.91465], [0, 51.08535]]);
    // 촉 두 개보다 짧은 선은 두 끝이 서로 지나친다: 그래도 벡터는 원래 바깥 방향이다
    const shortParts = [], short = wline([0, 0], [0, 2], box());
    setHeads([short], "inner", "outer", 0.5, 100, shortParts);
    assert.ok(ends(short)[0][1] > ends(short)[1][1], "short line ends crossed");
    assert.deepStrictEqual(r5(shortParts[0].moves), [[0, -1.08535], [0, 1.08535]]);
  }

  // applyNativeBraceHeads(parts, scale): 영역 중괄호와 같은 순서(늘리기 → 종류별 액션 → 된 조각만 그린 촉 지우기)
  const W_APPLY = [lineIn(weather, "var BRACE_ACTION_SET"), NAMES_LINE, ...["utf8Hex", "braceActionText", "setSegmentPoint", "moveSegmentEnds", "applyNativeBraceHeads"].map((n) => grabIn(weather, n))].join("\n");
  function runWeather({locale = "ko_KR", failOn = null} = {}) {
    const log = {doScript: [], loaded: 0, removedFile: false, written: ""};
    const mk = (cut, moves, kinds) => ({segment: fakeSegment(cut[0], cut[1]), heads: [{removed: false, remove() { this.removed = true; }}, {removed: false, remove() { this.removed = true; }}], startKind: kinds[0], endKind: kinds[1], moves});
    // 두 번째 조각은 그린 뒤 그룹과 함께 x로 10 옮겨졌고, 두 끝이 서로 지나친 짧은 선(원래 [10,50]→[10,48])
    const parts = [mk([[0, 98.91465], [0, 51.08535]], [[0, 1.08535], [0, -1.08535]], ["outer", "inner"]),
      mk([[10, 48.91465], [10, 49.08535]], [[0, 1.08535], [0, -1.08535]], ["inner", "outer"])];
    const doc = {};
    Object.defineProperty(doc, "selection", {get() { return []; }, set(v) { if (v === null) parts.forEach((p) => { p.segment.selected = false; }); }});
    const app = {
      locale,
      loadAction(file) { log.loaded++; log.written = file.text; },
      unloadAction() { if (!log.loaded) throw new Error("not loaded"); },
      doScript(name, set) {
        if (name === failOn) throw new Error("action failed");
        log.doScript.push({name, set, selected: parts.filter((p) => p.segment.selected).length, ends: parts.map((p) => ends(p.segment))});
      }
    };
    function File(pathName) { this.path = pathName; this.text = ""; }
    File.prototype.open = function () { return true; };
    File.prototype.write = function (t) { this.text += t; };
    File.prototype.close = function () {};
    File.prototype.remove = function () { log.removedFile = true; return true; };
    new Function("app", "doc", "File", "Folder", "parts", `${W_APPLY}\napplyNativeBraceHeads(parts, 200);`)(app, doc, File, {temp: "/tmp"}, parts);
    return {log, parts};
  }
  {
    const {log, parts} = runWeather();
    assert.deepStrictEqual(log.doScript.map((d) => d.name), ["outer_inner", "inner_outer"]);
    assert.deepStrictEqual(log.doScript.map((d) => d.selected), [1, 1]);
    assert.deepStrictEqual(log.doScript[0].ends, [[[0, 100], [0, 50]], [[10, 50], [10, 48]]], "extended to the original ends before the action (moved group, crossed short line)");
    assert.ok(parts.every((p) => p.heads.every((h) => h.removed)));
    assert.ok(log.written.includes("/value 200") && log.written.includes(hex("화살표 7")), "size % and names in the action");
    assert.ok(log.removedFile);
  }
  {
    const {log, parts} = runWeather({failOn: "inner_outer"});
    assert.strictEqual(log.doScript.length, 1);
    assert.ok(parts[0].heads.every((h) => h.removed) && parts[1].heads.every((h) => !h.removed));
    assert.deepStrictEqual(ends(parts[1].segment), [[10, 48.91465], [10, 49.08535]], "failed piece trimmed back");
  }
  {
    const {log, parts} = runWeather({locale: "en_US"});
    assert.strictEqual(log.doScript.length + log.loaded, 0);
    assert.ok(parts.every((p) => p.heads.every((h) => !h.removed)));
  }

  // 흐름: 창이 확인으로 닫히면 그 탭의 finish → 기권은 마지막으로 그린 묶음 기호 조각을 바꾼다. 다시 그릴 때마다 조각 목록을 비운다
  assert.ok(/if \(win\.show\(\) !== 1\) engines\[tabIndex\]\.clearPreview\(\);\s*else engines\[tabIndex\]\.finish\(\);/.test(weather), "finish after OK");
  assert.ok(/api\.finish = function\(\) \{\s*if \(!\(committed && group !== null && spec\.finish\)\) return;\s*spec\.finish\(o\);/.test(weather), "engine finish calls spec.finish(o) only after commit");
  assert.ok(/finish: function\(o\) \{ applyNativeBraceHeads\(atmosphereBraceParts, o\.headScale\); \}/.test(weather), "atmosphere finish");
  const drawAtmosphere = grabIn(weather, "drawAtmosphere");
  assert.ok(/atmosphereBraceParts = \[\];/.test(drawAtmosphere), "reset parts on every draw");
  assert.strictEqual((drawAtmosphere.match(/BRACE_PT, o\.headScale, atmosphereBraceParts\)/g) || []).length, 2, "both brace halves recorded");
}

console.log("region brace native arrowheads ok");
