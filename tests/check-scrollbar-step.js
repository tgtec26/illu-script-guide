// 화면 값 덮어쓰기(tools/ui-admin.js → 00_세팅/ui_overrides.json)는 스크롤바의 stepdelta·jumpdelta만 바꾼다.
// 스크립트가 스크롤바 값을 자기 상수(spec.step, OFFSET_STEP_MM …)로 다시 반올림하면, 단계를 더 잘게 덮어써도
// 값이 제자리로 돌아간다(2026-12-09 확장 화살표: 0.5 → 0.1로 덮어썼는데 8 → 7.9가 다시 8이 됨, KNOWHOW J21).
// 그래서 스크롤바 값이 지나가는 길에서 단계로 반올림할 때는 그 단계를 스크롤바에서 읽는다:
//   rowStep(줄 기록)  — {slider, step, decimals} 기록이 있는 줄. 덮어쓴 단계와 그 단계가 보이는 소수 자리로 기록을 맞춘다
//   barStep(bar, step) — 기록이 없는 줄. 스크롤바의 단계, 못 읽으면 스크립트의 단계
//   stepDecimals(step, decimals) — 기록이 없는 줄의 표시 자릿수. 단계가 보이는 소수 자리, 적어도 decimals
// 덮어쓰기가 없으면 stepdelta가 스크립트의 단계와 같아 예전과 똑같이 움직인다.
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..", "스크립트");

// 스크롤바 길이 아닌데 걸리는 곳 (파일 → 줄 글자 그대로). 새로 생기면 스크롤바의 단계를 읽게 고치거나, 이유와 함께 여기에 적는다
const NOT_A_SCROLLBAR_VALUE = {
  // 눈금 칸 수는 짝수여야 한다 (가운데에 긴 눈금이 온다). 단계가 아니라 모양의 조건이다
  "01_물리학/계기 눈금.jsx": ['if (key === "divisions" && settings.kind === 0) n = Math.min(20, Math.round(n / 2) * 2);']
};

// 정의 자체는 검사하지 않는다 (단계는 부르는 쪽이 넘긴다)
const ROUNDERS = /^(roundTo|roundToStep|snap)$/;
// 저장값 복원은 대화상자를 만들기 전이라 스크롤바가 아직 없다
const RESTORE = /^(apply(Saved)?Settings|restore\w*|load\w*|read\w*)$/;
// 스크롤바 값을 받아 가더라도 그림을 그리는 함수는 따라 들어가지 않는다 (그리기 계산의 반올림은 대상이 아니다)
const DRAWING = /^(update\w*Preview\w*|redraw\w*|draw\w*|build\w*|render\w*|apply(All|MediumMode)|move\w*|refresh\w*|repaint\w*|sync\w*Controls|alert|saveSettings)$/;

function walk(dir, out) {
  for (const name of fs.readdirSync(dir).sort()) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) walk(full, out);
    else if (/\.(jsx|jsxinc)$/.test(name)) out.push(full);
  }
  return out;
}

// 주석·글자·정규식을 빈칸으로 바꾼다 (자리와 줄 번호는 지킨다)
function strip(src) {
  let out = "", i = 0, last = "";
  while (i < src.length) {
    const c = src[i], n = src[i + 1];
    if (c === "/" && n === "/") { let j = src.indexOf("\n", i); if (j < 0) j = src.length; out += " ".repeat(j - i); i = j; continue; }
    if (c === "/" && n === "*") { let e = src.indexOf("*/", i + 2); e = e < 0 ? src.length : e + 2; out += src.slice(i, e).replace(/[^\n]/g, " "); i = e; continue; }
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < src.length && src[j] !== c && src[j] !== "\n") { if (src[j] === "\\") j++; j++; }
      out += c + " ".repeat(Math.max(0, j - i - 1)) + c; i = j + 1; last = c; continue;
    }
    if (c === "/" && (last === "" || /[(,=:\[!&|?{};+\-*%<>~^]/.test(last) || /\breturn\s*$/.test(out.slice(-12)))) {
      let j = i + 1, cls = false;
      while (j < src.length && src[j] !== "\n") { if (src[j] === "\\") { j += 2; continue; } if (src[j] === "[") cls = true; else if (src[j] === "]") cls = false; else if (src[j] === "/" && !cls) break; j++; }
      if (src[j] === "/") { out += "/" + " ".repeat(j - i - 1) + "/"; i = j + 1; last = "/"; continue; }
    }
    out += c; if (!/\s/.test(c)) last = c; i++;
  }
  return out;
}

// 모든 함수의 범위와 이름, 가장 가까운 바깥 함수
function functionsOf(code) {
  const list = [], re = /\bfunction\s*([A-Za-z0-9_$]*)\s*\(/g;
  let m;
  while ((m = re.exec(code))) {
    const open = code.indexOf("{", code.indexOf(")", m.index));
    if (open < 0) continue;
    let depth = 0, j = open;
    for (; j < code.length; j++) { if (code[j] === "{") depth++; else if (code[j] === "}" && --depth === 0) break; }
    list.push({name: m[1], start: m.index, end: j + 1, parent: null});
  }
  for (const f of list) for (const g of list) {
    if (g !== f && g.start < f.start && f.end <= g.end && (f.parent === null || g.start > f.parent.start)) f.parent = g;
  }
  return list;
}

function innermost(fns, at) {
  let best = null;
  for (const f of fns) if (f.start <= at && at < f.end && (best === null || f.start > best.start)) best = f;
  return best;
}

// 여는 괄호 자리에서 짝이 맞는 닫는 괄호 자리
function closeOf(code, open) {
  let depth = 0;
  for (let j = open; j < code.length; j++) { if (code[j] === "(") depth++; else if (code[j] === ")" && --depth === 0) return j; }
  return -1;
}

// 괄호 밖의 글자 ch로 나눈다
function splitTop(text, ch) {
  const parts = [];
  let depth = 0, from = 0;
  for (let i = 0; i < text.length; i++) {
    if ("([{".includes(text[i])) depth++; else if (")]}".includes(text[i])) depth--;
    else if (text[i] === ch && depth === 0) { parts.push(text.slice(from, i)); from = i + 1; }
  }
  parts.push(text.slice(from));
  return parts;
}

// 단계로 반올림하는 식: Math.round(A / S) * S, roundTo(A, S), roundToStep(A, S), snap(A, S)
function steppedRoundings(code) {
  const found = [];
  let m;
  const round = /Math\.round\(/g;
  while ((m = round.exec(code))) {
    const open = m.index + m[0].length - 1, close = closeOf(code, open);
    if (close < 0) continue;
    const parts = splitTop(code.slice(open + 1, close), "/");
    if (parts.length < 2) continue;
    const step = parts[parts.length - 1].trim();
    const after = code.slice(close + 1).match(/^\s*\*\s*/);
    if (step === "" || !after || code.substr(close + 1 + after[0].length, step.length) !== step) continue;
    found.push({at: m.index, step: step, value: parts.slice(0, -1).join("/").trim()});
  }
  const call = /\b(roundTo|roundToStep|snap)\(/g;
  while ((m = call.exec(code))) {
    if (/function\s+$/.test(code.slice(Math.max(0, m.index - 12), m.index))) continue;
    const open = m.index + m[0].length - 1, close = closeOf(code, open);
    if (close < 0) continue;
    const args = splitTop(code.slice(open + 1, close), ",");
    if (args.length === 2) found.push({at: m.index, step: args[1].trim(), value: args[0].trim()});
  }
  return found;
}

// 이 파일에서 스크롤바 값을 읽거나 쓰는 글자 자리
function scrollbarValueUses(src, code) {
  const names = ["[\\w$]*[sS]lider", "[\\w$]*[sS]crollbar", "bar", "[\\w$]*Bar"];
  const made = /([A-Za-z_$][\w$.]*)\s*=\s*[A-Za-z_$][\w$.]*\.add\(\s*"scrollbar"/g;
  let m;
  while ((m = made.exec(src))) names.push(m[1].split(".").pop().replace(/\$/g, "\\$"));
  const use = new RegExp("(?:^|[^\\w$])(?:[\\w$\\]\\[]+\\.)*(?:" + names.join("|") + ")\\.value\\b", "g");
  const at = [];
  while ((m = use.exec(code))) at.push(m.index + m[0].length - 1);
  return at;
}

// 스크롤바 값을 만지는 함수와, 그 함수가 값을 넘기며 부르는 함수(두 단계까지)
function scrollbarPath(src, code, fns) {
  const reached = new Set();
  for (const at of scrollbarValueUses(src, code)) { const f = innermost(fns, at); if (f) reached.add(f); }
  let frontier = Array.from(reached);
  for (let depth = 0; depth < 2; depth++) {
    const next = [];
    for (const caller of frontier) {
      const body = code.slice(caller.start, caller.end), call = /(?:^|[^\w$.])([A-Za-z_$][\w$]*)\(\s*[^)\s]/g;
      let m;
      while ((m = call.exec(body))) {
        const name = m[1];
        if (ROUNDERS.test(name) || DRAWING.test(name) || RESTORE.test(name)) continue;
        // 부르는 곳에서 보이는 가장 가까운 정의
        let best = null;
        for (const f of fns) {
          if (f.name !== name) continue;
          let scope = caller, visible = f.parent === null;
          while (scope && !visible) { if (f.parent === scope) visible = true; scope = scope.parent; }
          if (visible && (best === null || (f.parent && (!best.parent || f.parent.start > best.parent.start)))) best = f;
        }
        if (best && !reached.has(best)) { reached.add(best); next.push(best); }
      }
    }
    frontier = next;
  }
  return reached;
}

// 단계가 스크롤바에서 온 것인가: rowStep(…)·barStep(…)을 바로 쓰거나, 그 함수 안에서 stepdelta·rowStep·barStep으로 정한 변수
function fromScrollbar(step, body) {
  if (/^(rowStep|barStep)\(/.test(step)) return true;
  if (!/^[A-Za-z_$][\w$]*$/.test(step)) return false;
  return new RegExp("\\b" + step.replace(/\$/g, "\\$") + "\\s*=[^=;][^;]*(\\.stepdelta\\b|\\browStep\\(|\\bbarStep\\()").test(body);
}

function lineOf(src, at) { return src.slice(0, at).split("\n").length; }

const offenders = [];
let scanned = 0, followed = 0;
for (const file of walk(root, [])) {
  const src = fs.readFileSync(file, "utf8");
  if (!/"scrollbar"/.test(src)) continue;
  scanned++;
  const rel = path.relative(root, file), code = strip(src), fns = functionsOf(code), onPath = scrollbarPath(src, code, fns);
  const known = NOT_A_SCROLLBAR_VALUE[rel.normalize("NFC")] || [];   // 맥은 파일 이름을 풀어 쓴 한글(NFD)로 준다
  for (const r of steppedRoundings(code)) {
    const f = innermost(fns, r.at);
    if (!f || ROUNDERS.test(f.name)) continue;
    const body = code.slice(f.start, f.end);
    if (fromScrollbar(r.step, body)) { followed++; continue; }
    // 줄 기록의 단계(controls.step, ctl.step, field.step …)로 맞추는 곳은 어디서든, 그 밖의 상수는 스크롤바 길에서만 본다
    const recordStep = /\.step$/.test(r.step) && !RESTORE.test(f.name);
    if (!recordStep && !onPath.has(f)) continue;
    const line = lineOf(src, r.at), text = src.split("\n")[line - 1].trim();
    if (known.indexOf(text) >= 0) continue;
    offenders.push(rel + ":" + line + "  " + (f.name || "(이름 없는 함수)") + "  " + text);
  }
}

assert.ok(scanned > 90, "스크롤바가 있는 스크립트를 찾지 못했다: " + scanned);
assert.strictEqual(offenders.length, 0,
  "스크롤바 값을 자기 상수로만 반올림하는 곳 " + offenders.length + "개 (단계는 rowStep·barStep으로 스크롤바에서 읽는다):\n" + offenders.join("\n"));
assert.ok(followed > 200, "스크롤바의 단계를 따르는 곳이 너무 적다: " + followed);

// 단계는 스크롤바에서 읽어 놓고 입력칸에는 소수 한 자리로만 적으면, 0.05로 덮어썼을 때 값은 0.75인데 0.8로 보인다.
// barStep을 부르는 함수 안에서 입력칸에 적는 글자는 표시 자릿수도 단계에서 얻는다 (stepDecimals)
const fixedDisplay = [];
for (const file of walk(root, [])) {
  const src = fs.readFileSync(file, "utf8");
  if (!/\bbarStep\(/.test(src)) continue;
  const rel = path.relative(root, file), code = strip(src), fns = functionsOf(code), seen = new Set();
  const call = /\bbarStep\(/g;
  let m;
  while ((m = call.exec(code))) {
    const f = innermost(fns, m.index);
    if (!f || f.name === "barStep" || seen.has(f)) continue;
    seen.add(f);
    const body = code.slice(f.start, f.end), shown = /\.text\s*=\s*([^;\n]*)/g;
    let t;
    while ((t = shown.exec(body))) {
      if (!/\bformatOffset\(\s*[\w$.]+\s*\)|\bformat(Number|Value)\([^,]+,\s*1\s*\)|\.toFixed\(\s*1\s*\)/.test(t[1])) continue;
      const line = lineOf(src, f.start + t.index);
      fixedDisplay.push(rel + ":" + line + "  " + src.split("\n")[line - 1].trim());
    }
  }
}
assert.strictEqual(fixedDisplay.length, 0,
  "단계는 스크롤바에서 읽는데 입력칸은 소수 한 자리로 굳은 곳 " + fixedDisplay.length + "개 (표시 자릿수는 stepDecimals로 단계에서 얻는다):\n" + fixedDisplay.join("\n"));


// ---- 도우미 사본은 모두 같은 글자다 (스크립트마다 사본을 둔다: 도우미 파일을 못 읽어도 스크립트는 돌아야 한다) ----
const ROW_STEP = [
  "function rowStep(controls) {",
  "    var step = Number(controls.slider.stepdelta), decimals = 0;",
  "    if (!(step > 0) || step === controls.step) return controls.step;",
  "    while (decimals < 6 && Math.abs(step * Math.pow(10, decimals) - Math.round(step * Math.pow(10, decimals))) > 1e-9) decimals++;",
  "    controls.step = step;",
  "    if (decimals > controls.decimals) controls.decimals = decimals;",
  "    return step;",
  "}"
].join("\n");
const BAR_STEP = [
  "function barStep(bar, step) {",
  "    var s = bar ? Number(bar.stepdelta) : 0;",
  "    return s > 0 ? s : step;",
  "}"
].join("\n");

const STEP_DECIMALS = [
  "function stepDecimals(step, decimals) {",
  "    while (step > 0 && decimals < 6 && Math.abs(step * Math.pow(10, decimals) - Math.round(step * Math.pow(10, decimals))) > 1e-9) decimals++;",
  "    return decimals;",
  "}"
].join("\n");

function extractFunction(src, name, from) {
  const code = strip(src), start = code.indexOf("function " + name + "(", from || 0);
  assert.ok(start >= 0, "missing function: " + name);
  let depth = 0, j = code.indexOf("{", start);
  for (; j < code.length; j++) { if (code[j] === "{") depth++; else if (code[j] === "}" && --depth === 0) break; }
  return src.slice(start, j + 1);
}

function dedent(text) {
  const lines = text.split("\n"), last = lines[lines.length - 1].match(/^\s*/)[0].length;
  return lines.map(function(line, i) { return i === 0 ? line : line.slice(Math.min(last, line.match(/^\s*/)[0].length)); }).join("\n");
}

let rowCopies = 0, barCopies = 0, decimalCopies = 0;
for (const file of walk(root, [])) {
  const src = fs.readFileSync(file, "utf8"), rel = path.relative(root, file);
  for (const pair of [["rowStep", ROW_STEP], ["barStep", BAR_STEP], ["stepDecimals", STEP_DECIMALS]]) {
    let at = src.indexOf("function " + pair[0] + "(");
    while (at >= 0) {
      assert.strictEqual(dedent(extractFunction(src, pair[0], at)), pair[1], rel + ": " + pair[0] + " 사본이 기준과 다르다");
      if (pair[0] === "rowStep") rowCopies++; else if (pair[0] === "barStep") barCopies++; else decimalCopies++;
      at = src.indexOf("function " + pair[0] + "(", at + 1);
    }
  }
}
// 부르는 곳에서 사본이 보여야 한다 (한 파일에 대화상자가 여럿이면 사본도 범위마다 따로 있다. 안 보이면 일러에서 ReferenceError로 멈춘다)
const unseen = [];
for (const file of walk(root, [])) {
  const src = fs.readFileSync(file, "utf8");
  if (!/\b(rowStep|barStep|stepDecimals)\(/.test(src)) continue;
  const code = strip(src), fns = functionsOf(code), call = /\b(rowStep|barStep|stepDecimals)\(/g;
  let m;
  while ((m = call.exec(code))) {
    if (/function\s+$/.test(code.slice(Math.max(0, m.index - 12), m.index))) continue;
    let visible = false;
    for (let scope = innermost(fns, m.index); !visible; scope = scope.parent) {
      visible = fns.some(function(f) { return f.name === m[1] && f.parent === scope; });
      if (!scope) break;
    }
    if (!visible) unseen.push(path.relative(root, file) + ":" + lineOf(src, m.index) + "  " + m[1]);
  }
}
assert.strictEqual(unseen.length, 0, "도우미 사본이 안 보이는 곳:\n" + unseen.join("\n"));
assert.ok(rowCopies >= 46, "rowStep 사본이 너무 적다: " + rowCopies);
assert.ok(barCopies >= 1, "barStep 사본이 없다");
assert.ok(decimalCopies >= 1, "stepDecimals 사본이 없다");

// 줄 기록: 덮어쓴 단계와 그 단계가 보이는 소수 자리로 맞춘다. 덮어쓰지 않았으면 기록을 건드리지 않는다
{
  const rowStep = new Function(ROW_STEP + " return rowStep;")();
  const row = function(stepdelta, step, decimals) { return {slider: {stepdelta: stepdelta}, step: step, decimals: decimals}; };
  let r = row(0.5, 0.5, 1);
  assert.strictEqual(rowStep(r), 0.5);
  assert.deepStrictEqual([r.step, r.decimals], [0.5, 1], "덮어쓰지 않으면 그대로");
  r = row(0.1, 1, 0);
  assert.strictEqual(rowStep(r), 0.1);
  assert.deepStrictEqual([r.step, r.decimals], [0.1, 1], "1 → 0.1: 소수 한 자리를 보인다");
  r = row(0.05, 0.5, 1);
  assert.strictEqual(rowStep(r), 0.05);
  assert.strictEqual(r.decimals, 2, "0.5 → 0.05: 소수 두 자리");
  r = row(5, 0.5, 1);
  assert.strictEqual(rowStep(r), 5);
  assert.strictEqual(r.decimals, 1, "더 굵게 덮어쓰면 소수 자리는 줄이지 않는다");
  r = row(undefined, 0.5, 1);
  assert.strictEqual(rowStep(r), 0.5, "스크롤바 단계를 못 읽으면 스크립트의 단계");
  r = row(0, 2, 0);
  assert.strictEqual(rowStep(r), 2);
  r = {slider: {stepdelta: 0.1}, step: 0.5};
  assert.strictEqual(rowStep(r), 0.1);
  assert.strictEqual(r.decimals, undefined, "소수 자리가 없는 기록에는 만들지 않는다");

  const barStep = new Function(BAR_STEP + " return barStep;")();
  assert.strictEqual(barStep({stepdelta: 0.1}, 0.5), 0.1);
  assert.strictEqual(barStep({stepdelta: 0.5}, 0.5), 0.5);
  assert.strictEqual(barStep({}, 0.5), 0.5);
  assert.strictEqual(barStep(null, 0.5), 0.5);
  assert.strictEqual(barStep({stepdelta: 0}, 0.5), 0.5);

  // 표시 자릿수: 단계가 보이는 소수 자리. 스크립트가 원래 보이던 자릿수보다 줄이지는 않는다
  const stepDecimals = new Function(STEP_DECIMALS + " return stepDecimals;")();
  assert.strictEqual(stepDecimals(0.1, 1), 1, "덮어쓰지 않은 0.1 단계는 예전처럼 한 자리");
  assert.strictEqual(stepDecimals(0.2, 1), 1);
  assert.strictEqual(stepDecimals(0.05, 1), 2, "0.05로 덮어쓰면 두 자리");
  assert.strictEqual(stepDecimals(0.25, 1), 2);
  assert.strictEqual(stepDecimals(0.01, 1), 2);
  assert.strictEqual(stepDecimals(1, 1), 1, "더 굵게 덮어써도 자릿수는 줄이지 않는다");
  assert.strictEqual(stepDecimals(0.2 * 0.25, 1), 2, "칸 스크롤바: 0.2mm × 0.25칸 = 0.05mm");
  assert.strictEqual(stepDecimals(undefined, 1), 1, "단계를 모르면 원래 자릿수");
}

// ---- 큰 갈래마다 하나씩 실제 함수를 돌려 본다: 화살표 키 한 번 = 스크롤바가 값을 stepdelta만큼 옮기고 onChanging을 부른다 ----
function fakeRow() {
  const made = [];
  const row = {made: made, add: function(type) {
    const c = {type: type, preferredSize: {}, maximumSize: {}, text: arguments[2], value: arguments[2]};
    made.push(c);
    return c;
  }};
  return row;
}
function near(actual, expected, message) { assert.ok(Math.abs(actual - expected) < 1e-9, message + ": " + actual + " ≠ " + expected); }

// 1) 폼 틀의 숫자 줄 (addValueRow + bindValueRow, 46개 파일): 렌즈·거울
{
  const src = fs.readFileSync(path.join(root, "01_물리학", "렌즈·거울.jsx"), "utf8");
  const at = src.indexOf("function bindValueRow(controls, getter, setter, initial)");
  const names = ["bindValueRow", "clamp", "roundTo", "rowStep", "formatNumber", "parseNumber"];
  const body = names.map(function(n) { return extractFunction(src, n, n === "bindValueRow" ? at : src.indexOf("function " + n + "(", at)); }).join("\n");
  const make = function(stepdelta) {
    let state = 2, draws = 0;
    const controls = {input: {text: "2"}, slider: {value: 2, stepdelta: stepdelta}, reset: {}, min: 0, max: 10, step: 0.5, decimals: 0};
    new Function("updatePreview", body + " return bindValueRow;")(function() { draws++; })(controls, function() { return state; }, function(v) { state = v; }, 2);
    return {controls: controls, value: function() { return state; }};
  };
  let r = make(0.1);
  r.controls.slider.value = 2.1; r.controls.slider.onChanging();
  near(r.value(), 2.1, "폼 틀: 덮어쓴 단계 0.1로 2 → 2.1");
  assert.strictEqual(r.controls.input.text, "2.1", "폼 틀: 입력칸도 2.1");
  near(r.controls.slider.value, 2.1, "폼 틀: 스크롤바가 제자리로 돌아가지 않는다");
  r.controls.input.text = "2.34"; r.controls.input.onChange();
  near(r.value(), 2.3, "폼 틀: 친 값도 덮어쓴 단계로");
  r.controls.input.text = "99"; r.controls.input.onChange();
  assert.strictEqual(r.value(), 10, "폼 틀: 입력 한계는 스크립트의 최댓값 그대로");
  r = make(0.5);
  r.controls.slider.value = 2.1; r.controls.slider.onChanging();
  assert.strictEqual(r.value(), 2, "폼 틀: 덮어쓰지 않으면 예전처럼 0.5 단계");
  assert.strictEqual(r.controls.input.text, "2", "폼 틀: 덮어쓰지 않으면 소수 자리도 그대로");
}

// 2) 폼 호스트의 숫자 줄 (addNumber, 22개 파일): 에너지 준위
{
  const src = fs.readFileSync(path.join(root, "01_물리학", "에너지 준위.jsx"), "utf8");
  const body = extractFunction(src, "addNumber") + "\n" + extractFunction(src, "formFormat");
  const make = function(stepdelta, step) {
    const o = {size: 2}, ctl = {key: "size", label: "크기", unit: "mm", min: 0, max: 10, step: step, value: 2};
    const row = fakeRow(), panel = {add: function() { return row; }};
    let draws = 0;
    new Function("o", "redraw", "group", "FORM_MM", "app", body + " return addNumber;")(o, function() { draws++; }, null, 2.83, {redraw: function() {}})(panel, ctl);
    const bar = row.made.filter(function(c) { return c.type === "scrollbar"; })[0];
    const input = row.made.filter(function(c) { return c.type === "edittext"; })[0];
    assert.strictEqual(bar.stepdelta, step, "폼 호스트: 스크롤바 단계는 스크립트의 단계로 만든다");
    bar.stepdelta = stepdelta;
    return {o: o, bar: bar, input: input};
  };
  let r = make(0.1, 1);
  r.bar.value = 2.1; r.bar.onChanging();
  near(r.o.size, 2.1, "폼 호스트: 덮어쓴 단계 0.1로 2 → 2.1");
  assert.strictEqual(r.input.text, "2.1", "폼 호스트: 입력칸도 2.1 (소수 자리는 단계를 따른다)");
  near(r.bar.value, 2.1, "폼 호스트: 스크롤바가 제자리로 돌아가지 않는다");
  r.input.text = "99"; r.input.onChange();
  assert.strictEqual(r.o.size, 10, "폼 호스트: 입력 한계는 스크립트의 최댓값 그대로");
  r = make(1, 1);
  r.bar.value = 2.4; r.bar.onChanging();
  assert.strictEqual(r.o.size, 2, "폼 호스트: 덮어쓰지 않으면 예전처럼 1 단계");
  assert.strictEqual(r.input.text, "2");
}

// 3) 필드 줄 (addNumberField, 10개 파일): 반도체 모형
{
  const src = fs.readFileSync(path.join(root, "01_물리학", "반도체 모형.jsx"), "utf8");
  const body = ["addNumberField", "commitField", "clampField", "parseNumber", "formatValue"].map(function(n) { return extractFunction(src, n); }).join("\n");
  const make = function(stepdelta) {
    const row = fakeRow(), parent = {add: function() { return row; }};
    const field = new Function("LABEL_WIDTH", "SLIDER_WIDTH", "RESET_BUTTON_WIDTH", "updatePreview", body + " return addNumberField;")(80, 196, 34, function() {})(parent, "간격", "mm", 2, 0.5, 0, 10, 2);
    field.slider.stepdelta = stepdelta;
    return field;
  };
  let f = make(0.1);
  f.slider.value = 2.1; f.slider.onChanging();
  assert.strictEqual(f.input.text, "2.1", "필드 줄: 덮어쓴 단계 0.1로 2 → 2.1");
  f = make(0.5);
  f.slider.value = 2.1; f.slider.onChanging();
  assert.strictEqual(f.input.text, "2", "필드 줄: 덮어쓰지 않으면 예전처럼 0.5 단계");
}

// 4) 줄 기록 없이 상수 단계를 쓰는 줄 (위치·간격·크기 …): 방형구의 위치
{
  const src = fs.readFileSync(path.join(root, "03_생명과학", "방형구.jsx"), "utf8");
  const body = ["bindOffsetControls", "formatOffset", "barStep", "stepDecimals"].map(function(n) { return extractFunction(src, n); }).join("\n");
  const make = function(stepdelta) {
    const controls = {input: {text: "0"}, slider: {value: 0, stepdelta: stepdelta}, reset: {}};
    const read = new Function("OFFSET_STEP_MM", "POSITION_LIMIT_MM", "MM", "DEFAULTS", "moveItem", "app",
      "var offsetXmm = 0, offsetYmm = 0, previewGroup = null;\n" + body + "\nreturn function(controls) { bindOffsetControls(controls, true); return function() { return offsetXmm; }; };"
    )(0.1, 100, 2.83, {offsetXmm: 0, offsetYmm: 0}, function() {}, {redraw: function() {}})(controls);
    return {controls: controls, value: read};
  };
  let r = make(0.05);
  r.controls.slider.value = 0.25; r.controls.slider.onChanging();
  near(r.value(), 0.25, "상수 단계 줄: 덮어쓴 단계 0.05로 0.2 → 0.25");
  near(r.controls.slider.value, 0.25, "상수 단계 줄: 스크롤바가 제자리로 돌아가지 않는다");
  assert.strictEqual(r.controls.input.text, "0.25", "상수 단계 줄: 입력칸도 0.25 (표시 자릿수는 단계를 따른다)");
  r.controls.input.text = "999"; r.controls.input.onChange();
  assert.strictEqual(r.value(), 100, "상수 단계 줄: 입력 한계는 스크립트의 것 그대로");
  r = make(0.1);
  r.controls.slider.value = 0.24; r.controls.slider.onChanging();
  near(r.value(), 0.2, "상수 단계 줄: 덮어쓰지 않으면 예전처럼 0.1 단계");
  assert.strictEqual(r.controls.input.text, "0.2");
}

// 5) 칸 수로 움직이는 스크롤바 (값 = 칸 × 단위): 반복 배열 '원형' 탭(옛 원형 배열)의 중심 이동. 칸 단계 1 → 0.2면 0.05mm 단위가 0.01mm가 된다
{
  const src = fs.readFileSync(path.join(root, "06_도형", "반복 배열.jsx"), "utf8");
  const body = ["offsetToStep", "stepToOffset", "formatOffset", "barStep"].map(function(n) { return extractFunction(src, n); }).join("\n");
  const make = function(bar) {
    return new Function("offsetStepMm", "offsetControl", body + " return {toStep: offsetToStep, text: function(step) { return formatOffset(stepToOffset(step)); }, format: formatOffset};")(0.05, bar);
  };
  let f = make({stepdelta: 0.2});
  assert.strictEqual(f.text(1.4), "0.07", "칸 스크롤바: 덮어쓴 칸 단계 0.2로 1.2칸 → 1.4칸 = 0.07mm");
  near(f.toStep(0.07), 1.4, "칸 스크롤바: 0.07mm를 치면 스크롤바는 1.4칸 (제자리로 돌아가지 않는다)");
  f = make({stepdelta: 1});
  assert.strictEqual(f.text(1.4), "0.05", "칸 스크롤바: 덮어쓰지 않으면 예전처럼 0.05mm 단위");
  assert.strictEqual(f.toStep(0.07), 1, "칸 스크롤바: 덮어쓰지 않으면 정수 칸");
  f = make(undefined);
  assert.strictEqual(f.toStep(0.07), 1, "칸 스크롤바: 스크롤바를 만들기 전(처음 값 계산)에도 정수 칸");
}

// 6) 스크롤바 값을 그대로 쓰고 표시만 맞추는 줄: 결정 구조. 표시 소수 자리와 친 값의 반올림이 덮어쓴 단계를 따른다
{
  const src = fs.readFileSync(path.join(root, "02_화학", "결정 구조.jsx"), "utf8");
  const body = extractFunction(src, "addSliderRow") + "\n" + extractFunction(src, "barStep");
  const make = function(stepdelta, step) {
    const row = fakeRow(), parent = {add: function() { return row; }};
    const slider = new Function("updatePreview", "sliderSyncers", body + " return addSliderRow;")(function() {}, [])(parent, "셀 한 변", 135, 5, 80, 20, "mm", step);
    slider.stepdelta = stepdelta;
    return {slider: slider, input: row.made.filter(function(c) { return c.type === "edittext"; })[0]};
  };
  let r = make(0.1, 1);
  r.slider.value = 20.1; r.slider.onChanging();
  assert.strictEqual(r.input.text, "20.1", "표시만 맞추는 줄: 덮어쓴 단계 0.1이 입력칸에 보인다");
  r.input.text = "20.34"; r.input.onChange();
  near(r.slider.value, 20.3, "표시만 맞추는 줄: 친 값도 덮어쓴 단계로");
  r = make(1, 1);
  r.input.text = "20.4"; r.input.onChange();
  assert.strictEqual(r.slider.value, 20, "표시만 맞추는 줄: 덮어쓰지 않으면 예전처럼 1 단계");
  assert.strictEqual(r.input.text, "20");
}

console.log("check-scrollbar-step: ok (" + scanned + " files, " + followed + " sites)");
