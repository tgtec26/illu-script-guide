const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
// 역학 장치.jsx에서 장면 그리기 함수만 잘라 가짜 도구로 돌려 좌표를 검사한다
const source = fs.readFileSync(path.join(root, "스크립트", "01_물리학", "역학 장치.jsx"), "utf8");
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
const names = ["drawHorizontalPulley", "drawInclinePulley", "drawTwoIncline", "drawBlocks"];
const scenes = new Function(`var GHOST_DASH = [2, 1], HEAD_HARPOON = 1, NAME_GAP_MM = 1, ARROW_GAP_MM = 1, ARROW_HEAD_MM = 1.4, ARROW_HALF_MM = 1.4 * 0.35, TABLE_GAP_MM = 2;\n${names.map(extractFunction).join("\n")}\nreturn {${names.join(",")}};`)();

// 컨트롤 기본값을 소스의 controls 배열에서 읽는다 (+ 엔진이 붙이는 선 두께 기본값)
function defaultsOf(engineName) {
  const start = source.indexOf(`function ${engineName}(`);
  const end = source.indexOf("draw:", start);
  const text = source.slice(start, end);
  const o = { wBody: 0.8, wObj: 0.4, wRope: 0.4, wGuide: 0.3 };
  for (const m of text.matchAll(/\{key: "(\w+)",[^}]*?(?:check: "[^"]*"|text: true|min: [^,]+,[^}]*?)[^}]*?value: ("[^"]*"|true|false|[-\d.]+)\}/g)) o[m[1]] = JSON.parse(m[2]);
  return o;
}
function record(o, fn) {
  const calls = [];
  const t = { mm: 1 };
  for (const k of ["line", "rect", "circle", "arc", "arrow", "text", "path", "curve", "pulley", "dashLine", "dashRect", "headArrow", "textAt"]) t[k] = (...a) => { calls.push({ k, a }); };
  fn(t, o);
  return calls;
}
const near = (a, b, msg, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a} vs ${b}`);

{
  const o = defaultsOf("makeHorizontalPulleyEngine");
  assert.strictEqual(o.blockText, "4 kg"); assert.strictEqual(o.ropeLen, 28); assert.strictEqual(o.dim, true); assert.strictEqual(o.shift, 24);
  const calls = record(o, scenes.drawHorizontalPulley);
  const bw = 13, bh = 15, R = 3.6, attachY = bh / 2, cx = bw + 28, cy = attachY - R, shift = 24, drop = 42, wh = 8;
  const wx = cx + R, wTop = cy - drop;
  // 도르래: 가운데·반지름, 받침대 끝은 바닥(y=0) 위 도르래 왼쪽(볼트는 모서리보다 안쪽)
  const pulley = calls.find((c) => c.k === "pulley");
  near(pulley.a[0], cx, "도르래 x"); near(pulley.a[1], cy, "도르래 y"); near(pulley.a[2], R, "도르래 반지름");
  const mount = pulley.a[3];
  near(mount[1], -2.2, "볼트는 윗면 아래 볼트 깊이"); assert.ok(mount[0] < cx, "받침대는 왼쪽으로");
  // 볼트는 테이블 모서리 기준으로 고정: 모서리에서 안쪽 2.8, 윗면 아래 2.2. 받침대 길이(볼트~도르래 가운데)는 그에 따라 정해진다(기본은 약 9)
  const edgeX = cx - 3.8;
  near(mount[0], edgeX - 2.8, "볼트는 모서리에서 안쪽 boltInset");
  near(Math.hypot(mount[0] - cx, mount[1] - cy), 9, "받침대 길이(볼트~도르래 가운데)", 0.05);
  assert.ok(mount[0] < edgeX - 2, "볼트는 테이블 모서리보다 안쪽(왼쪽)");
  near(pulley.a[4], 0.4, "도르래 겉 두께"); near(pulley.a[5], 0.3, "도르래 안쪽 두께");
  // 실은 물체 옆면 가운데(높이 절반)에서 수평으로 도르래 꼭대기까지
  const rope = calls.find((c) => c.k === "line" && c.a[0][0] === bw && c.a[0][1] === attachY);
  assert.ok(rope, "수평 실"); near(rope.a[1][0], cx, "실 끝 x"); near(rope.a[1][1], cy + R, "실 끝 y");
  near(rope.a[2], 0.4, "실 두께");
  const arc = calls.find((c) => c.k === "arc");
  near(arc.a[0], cx, "호 중심 x"); near(arc.a[3], 0, "호 시작"); near(arc.a[4], Math.PI / 2, "호 끝");
  const vertical = calls.find((c) => c.k === "line" && c.a[0][0] === wx && c.a[1][0] === wx);
  near(vertical.a[0][1], cy, "수직 실 시작"); near(vertical.a[1][1], wTop, "추 위");
  // 테이블: 윗면은 모서리(받침대 끝)까지, 모서리에서 아래로 세로선 (추 아래 4mm까지), 두께 0.8
  const ground = calls.find((c) => c.k === "line" && c.a[0][1] === 0 && c.a[1][1] === 0);
  near(ground.a[0][0], -shift - 8, "바닥 왼쪽"); near(ground.a[1][0], edgeX, "바닥은 모서리에서 끝"); near(ground.a[2], 0.8, "바닥 두께");
  const edge = calls.find((c) => c.k === "line" && Math.abs(c.a[0][0] - edgeX) < 1e-9 && Math.abs(c.a[1][0] - edgeX) < 1e-9);
  assert.ok(edge, "테이블 세로선"); near(edge.a[0][1], 0, "세로선 위"); near(edge.a[1][1], wTop - wh - 4, "세로선 아래"); near(edge.a[2], 0.8, "세로선 두께");
  // 물체·추 테두리 0.4, 물체가 추보다 먼저 흰 칠
  const solid = calls.filter((c) => c.k === "rect" && c.a[4] === 0);
  assert.strictEqual(solid.length, 2);
  for (const r of solid) near(r.a[6], 0.4, "물체·추 두께");
  // 이동 거리: 파선 물체는 shift만큼 왼쪽, 파선 추는 shift만큼 위 → 같다
  const ghosts = calls.filter((c) => c.k === "dashRect");
  assert.strictEqual(ghosts.length, 2);
  const ghostBlock = ghosts[0].a, ghostWeight = ghosts[1].a;
  near(0 - ghostBlock[0], shift, "물체가 간 거리 (왼쪽 끝)"); near(bw - ghostBlock[2], shift, "물체가 간 거리 (오른쪽 끝)");
  near(ghostWeight[1] - wTop, shift, "추가 간 거리"); near(0 - ghostBlock[0], ghostWeight[1] - wTop, "물체와 추가 간 거리가 같다");
  near(ghostBlock[4], 0.3, "파선 상자 두께");
  // 속도 화살표·글자는 이전 위치 물체의 가운데 위에 있다
  const gcx = (ghostBlock[0] + ghostBlock[2]) / 2;
  const half = 1.4 * 0.35;
  const speedArrow = calls.find((c) => c.k === "arrow" && c.a[0][0] < c.a[1][0] && c.a[0][1] === c.a[1][1]);
  near((speedArrow.a[0][0] + speedArrow.a[1][0]) / 2, gcx, "속도 화살표 가운데");
  near(speedArrow.a[0][1], bh + 1 + half, "물체 속도 화살표는 물체 위 1mm (화살촉 가장자리 기준)");
  const speedText = calls.filter((c) => c.k === "textAt" && c.a[0] === "2 m/s");
  near(speedText[0].a[1], gcx, "속도 글자 가운데"); near(speedText[0].a[2], speedArrow.a[0][1] + half + 1, "속도 글자는 화살표 위 1mm");
  // 추 속도 화살표: 점선 추 오른쪽 1mm, 글자는 화살표 오른쪽 1mm
  const downArrow = calls.find((c) => c.k === "arrow" && c.a[0][0] === c.a[1][0]);
  near(downArrow.a[0][0], wx + 9 / 2 + 1 + half, "추 속도 화살표는 추 오른쪽 1mm");
  near(speedText[1].a[1], downArrow.a[0][0] + half + 1, "추 속도 글자는 화살표 오른쪽 1mm");
  // 거리 표시: P(파선 물체 오른쪽 끝)~Q(물체 오른쪽 끝) = 이동 거리, 보조선 파선, 화살촉 평가원 작살형
  const ticks = calls.filter((c) => c.k === "dashLine");
  assert.deepStrictEqual(ticks.map((c) => c.a[0][0]).sort((a, b) => a - b), [bw - shift, bw]);
  const heads = calls.filter((c) => c.k === "headArrow");
  assert.strictEqual(heads.length, 2);
  for (const h of heads) assert.strictEqual(h.a[5], 1, "작살형");
  const ends = heads.map((h) => h.a[1][0]).sort((a, b) => a - b);
  near(ends[1] - ends[0], shift, "표시한 거리 = 이동 거리");
  // 글자
  // 이름 글자는 도형에서 1mm 떨어진 자리에 윤곽 기준으로 놓는다 (나무도막: 물체 위, 추: 오른쪽)
  const nameBlock = calls.find((c) => c.k === "textAt" && c.a[0] === "나무도막"), nameWeight = calls.find((c) => c.k === "textAt" && c.a[0] === "추");
  near(nameBlock.a[1], bw / 2, "물체 이름 가운데"); near(nameBlock.a[2], bh + 1, "물체 이름 아래 간격 1mm"); assert.strictEqual(nameBlock.a[4], "above");
  near(nameWeight.a[1], wx + 9 / 2 + 1, "추 이름 왼쪽 간격 1mm"); near(nameWeight.a[2], wTop - wh / 2, "추 이름 세로 가운데"); assert.strictEqual(nameWeight.a[4], "right");
  const texts = calls.filter((c) => c.k === "text" || c.k === "textAt").map((c) => c.a[0]);
  for (const s of ["4 kg", "나무도막", "1 kg", "추", "1 m", "P", "Q"]) assert.ok(texts.includes(s), s);
  assert.strictEqual(texts.filter((s) => s === "2 m/s").length, 2);
  assert.ok(!/NaN/.test(JSON.stringify(calls)));
}
{
  // 이동 거리를 바꿔도 물체와 추가 간 거리는 같고, 점선·거리·테이블 세로선·받침대를 끄면 사라진다
  const o = Object.assign(defaultsOf("makeHorizontalPulleyEngine"), { shift: 31, ghostBlock: false, ghostWeight: false, dim: false, pulleyArm: false, tableEdge: false });
  const calls = record(o, scenes.drawHorizontalPulley);
  assert.strictEqual(calls.filter((c) => c.k === "dashRect").length, 0);
  assert.strictEqual(calls.filter((c) => c.k === "dashLine").length, 0);
  assert.strictEqual(calls.find((c) => c.k === "pulley").a[3], null);
  assert.ok(!calls.some((c) => c.k === "text" && (c.a[0] === "P" || c.a[0] === "1 m" || c.a[0] === "2 m/s")));
  const on = Object.assign(defaultsOf("makeHorizontalPulleyEngine"), { shift: 31 });
  const c2 = record(on, scenes.drawHorizontalPulley).filter((c) => c.k === "dashRect");
  near(0 - c2[0].a[0], 31, "이동 거리 31 (물체)"); near(c2[1].a[1] - (3.9 - 42), 31, "이동 거리 31 (추)");
}
// 물체 높이가 달라도 나사(볼트)는 테이블 모서리 기준에 고정이고 받침대의 각도와 길이만 달라진다
{
  const base = defaultsOf("makeHorizontalPulleyEngine");
  const armOf = (blockH) => {
    const o = { ...base, blockH };
    const pulley = record(o, scenes.drawHorizontalPulley).find((c) => c.k === "pulley");
    const cx = o.blockW + o.ropeLen, mount = pulley.a[3];
    near(pulley.a[1], blockH / 2 - o.pulleyR, `높이 ${blockH}: 도르래 가운데`);
    near(mount[0], cx - o.cornerDist - 2.8, `높이 ${blockH}: 볼트 x`); near(mount[1], -o.boltDepth, `높이 ${blockH}: 볼트 y`);
    return { len: Math.hypot(pulley.a[0] - mount[0], pulley.a[1] - mount[1]), angle: Math.atan2(pulley.a[1] - mount[1], pulley.a[0] - mount[0]) };
  };
  const low = armOf(8), mid = armOf(15), high = armOf(25);
  assert.ok(low.len < mid.len && mid.len < high.len, "도르래가 높아지면 받침대가 길어진다");
  assert.ok(low.angle < mid.angle && mid.angle < high.angle, "도르래가 높아지면 받침대가 더 세워진다");
  // 볼트~모서리를 바꾸면 볼트만 움직인다
  const moved = record({ ...base, boltInset: 6 }, scenes.drawHorizontalPulley).find((c) => c.k === "pulley");
  near(moved.a[3][0], base.blockW + base.ropeLen - base.cornerDist - 6, "볼트~모서리 6");
}
// 추가 넓어도 추가 테이블 모서리 세로선과 겹치지 않는다: 모서리는 그대로 두고 도르래(와 추)를 오른쪽으로 옮긴다
{
  const base = defaultsOf("makeHorizontalPulleyEngine");
  const baseEdge = base.blockW + base.ropeLen - base.cornerDist;
  for (const weightW of [9, 14, 20, 30]) {
    const calls = record({ ...base, weightW }, scenes.drawHorizontalPulley);
    const pulley = calls.find((c) => c.k === "pulley"), cx = pulley.a[0];
    const weight = calls.filter((c) => c.k === "rect")[1];
    const edge = calls.find((c) => c.k === "line" && c.a[0][1] === 0 && c.a[1][1] < 0 && Math.abs(c.a[0][0] - c.a[1][0]) < 1e-9);
    near(edge.a[0][0], baseEdge, `추 ${weightW}: 테이블 모서리 그대로`);
    assert.ok(weight.a[0] >= baseEdge + 2 - 1e-9, `추 ${weightW}: 추 왼쪽 면이 모서리에서 2mm 이상 (${weight.a[0] - baseEdge})`);
    near(pulley.a[3][0], baseEdge - 2.8, `추 ${weightW}: 볼트는 모서리 기준 그대로`);
    if (weightW === 9) near(cx, base.blockW + base.ropeLen, "기본 추: 도르래 x 그대로");
    if (weightW === 30) assert.ok(cx > base.blockW + base.ropeLen + 1, "넓은 추: 도르래가 오른쪽으로");
  }
}
// 물체·추 색(K): 칠은 blockK·weightK를 따른다 (기본 0 = 흰색)
{
  const base = defaultsOf("makeHorizontalPulleyEngine");
  assert.strictEqual(base.blockK, 0); assert.strictEqual(base.weightK, 0);
  const rects = record({ ...base, blockK: 20, weightK: 60 }, scenes.drawHorizontalPulley).filter((c) => c.k === "rect");
  assert.strictEqual(rects.length, 2);
  assert.strictEqual(rects[0].a[4], 20, "물체 칠"); assert.strictEqual(rects[1].a[4], 60, "추 칠");
}
// 물체·추 색(K): 빗면 도르래·두 빗면·물체 A·B도 옵션을 따르고 기본은 0(흰색)
{
  const incline = defaultsOf("makeInclinePulleyEngine");
  assert.strictEqual(incline.blockK, 0); assert.strictEqual(incline.weightK, 0);
  const calls = record({ ...incline, blockK: 15, weightK: 70 }, scenes.drawInclinePulley);
  const block = calls.filter((c) => c.k === "path" && c.a[1] === true && c.a[0].length === 4)[0];
  assert.strictEqual(block.a[2], 15, "빗면 도르래 물체 칠");
  assert.strictEqual(calls.find((c) => c.k === "rect").a[4], 70, "빗면 도르래 추 칠");
  const two = defaultsOf("makeTwoInclineEngine");
  assert.strictEqual(two.blockAK, 0); assert.strictEqual(two.blockBK, 0);
  const quads = record({ ...two, blockAK: 25, blockBK: 80 }, scenes.drawTwoIncline).filter((c) => c.k === "path" && c.a[1] === true && c.a[0].length === 4);
  assert.deepStrictEqual(quads.map((c) => c.a[2]), [25, 80], "두 빗면 물체 A·B 칠");
  const blocks = defaultsOf("makeBlocksEngine");
  assert.strictEqual(blocks.blockAK, 0); assert.strictEqual(blocks.blockBK, 0);
  const rects = record({ ...blocks, blockAK: 30, blockBK: 90 }, scenes.drawBlocks).filter((c) => c.k === "rect");
  assert.deepStrictEqual(rects.map((c) => c.a[4]), [30, 90], "물체 A·B 칠");
}
// 저장 태그: 수평면 도르래 탭은 항목이 바뀌어 v2, 다른 탭은 그대로 v1
assert.ok(source.includes('prefKey: "MechanicsDevice/horizontalPulley", version: "v3"'), "수평면 도르래 탭 저장 태그");
for (const tab of ["inclinePulley", "blocksAB"]) {
  assert.ok(source.includes(`prefKey: "MechanicsDevice/${tab}", version: "v2"`), `${tab} 탭 저장 태그`);
}
// 두 빗면 탭은 '오른쪽 실'(ropeBLine)이 늘고 '받침대 길이'(armLen)가 빠져 v4
assert.ok(source.includes('prefKey: "MechanicsDevice/twoInclines", version: "v4"'), "twoInclines 탭 저장 태그");
assert.ok(source.includes('spec.version || "v1"'), "탭별 저장 태그");
console.log("mechanics device checks passed");

// 빗면 도르래: 실은 빗면과 나란하고 도르래 꼭대기에 접하며, 추는 수직선에서 떨어져 매달리고, 볼트는 빗면 안쪽
{
  const o = defaultsOf("makeInclinePulleyEngine");
  assert.strictEqual(o.angle, 30); assert.strictEqual(o.angleMark, true);
  const calls = record(o, scenes.drawInclinePulley);
  const th = Math.PI / 6, c = Math.cos(th), s = Math.sin(th), R = 3.6, bh = 15, L = 60;
  const pulley = calls.find((x) => x.k === "pulley");
  const [cx, cy] = pulley.a;
  const rope = calls.find((x) => x.k === "line" && Math.abs(x.a[1][0] - cx + R * s) < 1e-6);
  assert.ok(rope, "빗면과 나란한 실");
  near((rope.a[1][1] - rope.a[0][1]) / (rope.a[1][0] - rope.a[0][0]), Math.tan(th), "실 기울기");
  near(Math.hypot(rope.a[1][0] - cx, rope.a[1][1] - cy), R, "실 끝은 도르래 둘레");
  const mount = pulley.a[3];
  const v = -mount[0] * s + mount[1] * c;
  near(v, -2.2, "볼트는 빗면 아래 볼트 깊이");
  assert.ok(mount[0] < L * c, "볼트는 수직선보다 안쪽");
  const weightRect = calls.filter((x) => x.k === "rect")[0];
  assert.ok(weightRect.a[0] > L * c + 1.4, "추는 꼭대기 수직선에서 떨어짐");
  const arcs = calls.filter((x) => x.k === "arc");
  near(arcs[0].a[4], Math.PI / 2 + th, "실 호 끝");
  near(arcs[1].a[4], th, "각도 호");
}

// 두 빗면: 두 실은 각각 자기 빗면과 나란하고 도르래 둘레에 접하며, 호는 두 접점을 잇는다
{
  const o = defaultsOf("makeTwoInclineEngine");
  assert.strictEqual(o.angleA, 30); assert.strictEqual(o.angleB, 60); assert.strictEqual(o.textAngleA, "θ1");
  const calls = record(o, scenes.drawTwoIncline);
  const tA = Math.PI / 6, tB = Math.PI / 3, R = 3.6;
  const [cx, cy] = calls.find((x) => x.k === "pulley").a;
  const ropes = calls.filter((x) => x.k === "line" && x.a[2] === 0.4);
  assert.strictEqual(ropes.length, 2);
  for (const r of ropes) near(Math.hypot(r.a[1][0] - cx, r.a[1][1] - cy), R, "실 끝은 도르래 둘레");
  const slope = (r) => (r.a[1][1] - r.a[0][1]) / (r.a[1][0] - r.a[0][0]);
  near(slope(ropes[0]), Math.tan(tA), "왼쪽 실은 왼쪽 빗면과 나란함");
  near(slope(ropes[1]), -Math.tan(tB), "오른쪽 실은 오른쪽 빗면과 나란함");
  const arc = calls.filter((x) => x.k === "arc")[0];
  near(arc.a[3], Math.PI / 2 - tB, "호 시작"); near(arc.a[4], Math.PI / 2 + tA, "호 끝");
  // 오른쪽 실을 끄면 왼쪽 실만 남고 도르래 위 호도 없다(웹 이슈 #6·#7)
  assert.strictEqual(o.ropeBLine, true);
  const off = record({ ...o, ropeBLine: false, angleMark: false }, scenes.drawTwoIncline);
  const offRopes = off.filter((x) => x.k === "line" && x.a[2] === 0.4);
  assert.strictEqual(offRopes.length, 1, "오른쪽 실 없음");
  near(slope(offRopes[0]), Math.tan(tA), "남은 실은 왼쪽 실");
  assert.strictEqual(off.filter((x) => x.k === "arc").length, 0, "도르래 위 호 없음");
  // 받침대 볼트는 꼭대기 모서리 안쪽, 두 빗면에서 똑같이 2.2mm 들어간 자리
  const mount = calls.find((x) => x.k === "pulley").a[3];
  const H = 60 * Math.sin(tA), apex = [60 * Math.cos(tA), H];
  const dA = -(mount[0] - apex[0]) * Math.sin(tA) + (mount[1] - apex[1]) * Math.cos(tA);   // 왼쪽 빗면 위쪽 +
  const dBv = (mount[0] - apex[0]) * Math.sin(tB) + (mount[1] - apex[1]) * Math.cos(tB);   // 오른쪽 빗면 위쪽 +
  near(dA, -2.2, "볼트는 왼쪽 빗면 안쪽 2.2"); near(dBv, -2.2, "볼트는 오른쪽 빗면 안쪽 2.2");
  // 받침대를 꺼도 도르래 가운데 → 꼭대기 모서리 막대가 남는다
  const bare = record({ ...o, pulleyArm: false }, scenes.drawTwoIncline);
  const [bx, by] = bare.find((x) => x.k === "pulley").a;
  const rod = bare.find((x) => x.k === "line" && Math.abs(x.a[0][0] - bx) < 1e-9 && Math.abs(x.a[0][1] - by) < 1e-9);
  assert.ok(rod, "고정 막대");
  near(rod.a[1][0], apex[0], "막대 끝 x는 꼭대기"); near(rod.a[1][1], apex[1], "막대 끝 y는 꼭대기");
  assert.strictEqual(bare.find((x) => x.k === "pulley").a[3], null, "받침대 없음");
}

// 물체 A·B: 실은 두 물체 사이 가운데 높이, 힘 화살표는 A의 왼쪽 면 가운데에서 끝나고 간격 0이면 실이 없다
{
  const o = defaultsOf("makeBlocksEngine");
  assert.strictEqual(o.gap, 10); assert.strictEqual(o.rope, true); assert.strictEqual(o.force, true);
  let calls = record(o, scenes.drawBlocks);
  const rect = calls.filter((x) => x.k === "rect");
  assert.strictEqual(rect.length, 2); near(rect[1].a[0] - rect[0].a[2], 10, "물체 사이 간격");
  const rope = calls.find((x) => x.k === "line" && x.a[2] === 0.4);
  near(rope.a[0][1], 5, "실 높이"); near(rope.a[0][0], 13, "실 시작"); near(rope.a[1][0], 23, "실 끝");
  const arrow = calls.find((x) => x.k === "arrow");
  near(arrow.a[1][0], 0, "화살촉은 A 왼쪽 면"); near(arrow.a[1][1], 5, "화살표 높이"); near(arrow.a[0][0], -14, "화살표 길이");
  calls = record({ ...o, gap: 0 }, scenes.drawBlocks);
  assert.ok(!calls.some((x) => x.k === "line" && x.a[2] === 0.4), "맞닿으면 실 없음");
}
