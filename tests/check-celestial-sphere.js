const fs = require("fs");
const path = require("path");
const assert = require("assert");
const es3Lint = require("./es3-lint");

// 천구.jsx에서 투상·일주 경로·그리기 함수만 잘라 가짜 도구로 돌려 좌표를 검사한다 (sci-illu-web 도구 요청 #8)
const source = fs.readFileSync(path.join(__dirname, "..", "스크립트", "04_지구과학", "천구.jsx"), "utf8");
new Function(source);
es3Lint(source, "천구");
// 화살촉 도구(t.head)가 쓰는 함수가 스크립트 안에 있다(가짜 도구로는 잡히지 않는다)
for (const fn of ["catalogPoints", "headUnit", "makeFormTools", "makeFormEngine", "runFormHost"]) assert.ok(source.includes(`function ${fn}(`), fn);
function extractFunction(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `missing: ${name}`);
  let depth = 0;
  for (let index = source.indexOf("{", start); index < source.length; index++) {
    if (source[index] === "{") depth++;
    if (source[index] === "}" && --depth === 0) return source.slice(start, index + 1);
  }
  throw new Error(`unbalanced: ${name}`);
}
const consts = source.match(/var SKY_EX = [^;]+;/)[0];
const names = ["skyPoint", "skyDiurnal", "skyRiseAngle", "drawCelestial"];
const f = new Function(`${consts}\n${names.map(extractFunction).join("\n")}\nreturn {${names.join(",")}};`)();

const MM = 2.834645669;
const base = { radius: 30, lat: 37.5, dec: 0, showNames: true, showPath: true, showSun: true, showAngles: true, showObserver: true, shade: true,
  textA: "A", textB: "B", font: 8, wBody: 0.6, wRope: 0.4 };
function run(o) {
  const calls = [];
  const t = { mm: MM, headLength: () => 4 };
  for (const k of ["line", "dot", "text", "textAt", "head", "curve", "path", "rect"]) t[k] = (...a) => { calls.push({ k, a }); return {}; };
  f.drawCelestial(t, { ...base, ...o });
  return calls;
}
const near = (a, b, msg, tol = 1e-9) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a} vs ${b}`);
const R = 30 * MM, deg = Math.PI / 180;

// 일주 경로: 남중(시간각 0) 고도 = 90° − 위도 + 적위, 남쪽 자오선 위(e = 0)
let p = f.skyDiurnal(37.5, 10, 0);
near(p[1], 0, "남중은 자오선 위");
near(Math.atan2(p[2], p[0]) / deg, 62.5, "남중 고도");
// 적위 0이면 정동에서 떠서 정서로 진다: 시간각 ±90°
near(f.skyRiseAngle(37.5, 0), Math.PI / 2, "춘분 낮 길이");
p = f.skyDiurnal(37.5, 0, Math.PI / 2); near(p[0], 0, "서점 s", 1e-12); near(p[1], -1, "서점 e"); near(p[2], 0, "서점 z", 1e-12);
// 시간각이 커지면 서쪽(e < 0)으로 간다
assert.ok(f.skyDiurnal(37.5, 0, 0.3)[1] < 0, "서쪽으로 이동");
// 늘 떠 있음 / 뜨지 않음
assert.strictEqual(f.skyRiseAngle(80, 20), Math.PI);
assert.strictEqual(f.skyRiseAngle(80, -20), -1);

// 그리기: 자오면 참모양 — 남점 (R, 0), 북점 (−R, 0), 천정 (0, R). 천구의 북극은 북쪽 지평선에서 위도만큼
let calls = run({});
const dots = calls.filter((c) => c.k === "dot").map((c) => c.a);
const has = (x, y, msg) => assert.ok(dots.some((d) => Math.abs(d[0] - x) < 1e-6 && Math.abs(d[1] - y) < 1e-6), msg);
has(R, 0, "남점"); has(-R, 0, "북점"); has(0, R, "천정");
has(-R * Math.cos(37.5 * deg), R * Math.sin(37.5 * deg), "천구의 북극");
has(f.skyPoint(R, 0, 1, 0)[0], f.skyPoint(R, 0, 1, 0)[1], "동점");
// 동점은 왼쪽 위(뒤), 서점은 오른쪽 아래(앞)
const east = f.skyPoint(R, 0, 1, 0);
assert.ok(east[0] < 0 && east[1] > 0, "동점은 왼쪽 위");
// 태양 경로: 파선(뒤) 하나와 실선(앞) 하나, 둘 다 남중점에서 만난다. 화살촉 하나
const paths = calls.filter((c) => c.k === "path" && c.a[0].length === 37);
assert.strictEqual(paths.length, 2, "뒤·앞 경로");
assert.ok(paths[0].a[5], "뒤는 파선"); assert.ok(!paths[1].a[5], "앞은 실선");
const sun = f.skyPoint(R, ...f.skyDiurnal(37.5, 0, 0));
near(paths[0].a[0].slice(-1)[0][0], sun[0], "뒤 경로 끝 = 남중"); near(paths[1].a[0][0][0], sun[0], "앞 경로 시작 = 남중");
assert.strictEqual(calls.filter((c) => c.k === "head").length, 1);
// 각 A 호: 남쪽 지평선에서 남중 고도(52.5°)까지, 각 B 호: 북쪽 지평선에서 위도(37.5°)까지
const arcs = calls.filter((c) => c.k === "path" && c.a[0].length === 25).map((c) => c.a[0]);
assert.strictEqual(arcs.length, 2);
near(Math.atan2(arcs[0][24][1], arcs[0][24][0]) / deg, 52.5, "A = 남중 고도", 1e-6);
near(Math.atan2(arcs[1][24][1], -arcs[1][24][0]) / deg, 37.5, "B = 위도", 1e-6);
// 글자
const texts = calls.filter((c) => c.k === "text" || c.k === "textAt").map((c) => c.a[0]);
for (const s of ["천정", "천구의", "북극", "북점", "남점", "동점", "서점", "관측자", "A", "B"]) assert.ok(texts.includes(s), s);

// 끄기: 경로·각·이름·관측자·음영을 끄면 그 개체가 없다
calls = run({ showPath: false, showAngles: false, showNames: false, showObserver: false, shade: false, showSun: false });
assert.strictEqual(calls.filter((c) => c.k === "path").length, 0);
assert.strictEqual(calls.filter((c) => c.k === "text" || c.k === "textAt").length, 0);
assert.strictEqual(calls.filter((c) => c.k === "curve").length, 2, "천구·지평선 윤곽만");
// 뜨지 않는 날(위도 80°, 적위 −23.5°): 경로·태양·각 A 없음, 각 B는 남는다
calls = run({ lat: 80, dec: -23.5 });
assert.strictEqual(calls.filter((c) => c.k === "head").length, 0);
assert.strictEqual(calls.filter((c) => c.k === "path" && c.a[0].length === 25).length, 1);
// 끝값에서 NaN 없음
for (const o of [{ lat: 0 }, { lat: 90 }, { lat: 90, dec: 23.5 }, { lat: 0, dec: -23.5 }, { radius: 15, font: 14 }]) {
  for (const c of run(o)) assert.ok(!/NaN|Infinity/.test(JSON.stringify(c.a)), JSON.stringify(o));
}
console.log("check-celestial-sphere: ok");
