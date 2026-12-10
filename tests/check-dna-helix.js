// DNA 모형 '입체 모형' 탭(이중 나선): 실제 B형 DNA 비율, 오른손 나선, 큰 홈·작은 홈, 역평행 5′·3′,
// 상보 염기와 맞물림 모양(A 각지게 튀어나옴·T 각지게 들어감·G 둥글게 튀어나옴·C 둥글게 들어감),
// 퓨린이 피리미딘보다 긴 막대, 수소 결합 A–T 2개·G–C 3개, 앞·뒤 골격 조각, 설정 저장을 검사한다
const fs = require("fs");
const path = require("path");
const assert = require("assert");

const root = path.resolve(__dirname, "..");
const file = fs.readFileSync(path.join(root, "스크립트", "03_생명과학", "DNA 모형.jsx"), "utf8");
const source = file.slice(file.indexOf("function makeHelixEngine("));
assert.ok(source.length > 0 && file.indexOf("function makeHelixEngine(") > 0, "makeHelixEngine not found");

function extract(name) {
  const start = source.indexOf(`function ${name}(`);
  assert.ok(start >= 0, `missing ${name}`);
  let depth = 0;
  for (let i = source.indexOf("{", start); i < source.length; i++) {
    if (source[i] === "{") depth++;
    if (source[i] === "}" && --depth === 0) return source.slice(start, i + 1);
  }
  throw new Error(`unbalanced ${name}`);
}
const names = ["helixDefaults", "helixSpecs", "helixFieldOrder", "serializeHelixSettings", "parseHelixSettings",
  "helixHeight", "helixSequence", "complementBase", "isPurineBase", "helixProblem", "helixLayout", "addStrandPieces",
  "helixPoint", "helixSegments", "splitHelix", "bezierAt", "stripOutline", "shiftedPoint", "pairLayout", "edgeProfile",
  "baseOutline", "localPoint", "localX", "mapLocal", "pushEndPair", "alignedDash"];
const g = new Function(`${names.map(extract).join("\n")}\nreturn {${names.join(",")}};`)();
const near = (a, b, msg, tol = 1e-6) => assert.ok(Math.abs(a - b) < tol, `${msg}: ${a} vs ${b}`);
const opts = (over) => Object.assign(g.helixDefaults(), over || {});

// 저장 키: 평면 모형·탭 기억 키는 그대로, 입체 모형은 새 키
assert.ok(file.includes('var PREF_KEY = "ObjectDnaFlat/settings";'), "평면 모형 저장 키를 바꾸지 않는다");
assert.ok(file.includes('var TAB_PREF_KEY = "DnaModel/tab";'), "탭 기억 키를 바꾸지 않는다");
assert.ok(source.includes('var PREF_KEY = "DnaHelix/settings";'));
assert.ok(file.includes("var engines = [makeFlatEngine(), makeHelixEngine()];"), "평면 모형이 첫 탭(번호 0)으로 남는다");
assert.ok(source.includes('label: "입체 모형"'));
assert.ok(/if \(typeof bindTabOrder === "function"\) bindTabOrder\(win\);/.test(file));
new Function(file);   // 파일 전체가 문법 오류 없이 읽힌다(X12)

// 숫자 줄 라벨: 단위·콜론 없이 6자 이하(공백 0.5자), 툴팁 있음
{
  const rows = [...source.matchAll(/addNumberRow\(\w+, "(\w+)", "([^"]+)",\s*"/g)];
  assert.strictEqual(rows.length, 17, "숫자 줄 17개");
  const specs = g.helixSpecs();
  for (const [, key, label] of rows) {
    const len = [...label].reduce((sum, ch) => sum + (/\s/.test(ch) ? 0.5 : 1), 0);
    assert.ok(len <= 6, `${label}: 6자 이하`);
    assert.ok(!/[():：]|mm|pt/.test(label), `${label}: 단위·콜론 없음`);
    assert.ok(specs[key], `${key}: 범위 있음`);
    const d = g.helixDefaults()[key];
    assert.ok(d >= specs[key][0] && d <= specs[key][1], `${key}: 기본값이 범위 안`);
  }
}

// 기본값은 B형 DNA 실제 비율: 지름 20mm ↔ 2 nm, 염기쌍 사이 3.4mm ↔ 0.34 nm, 한 바퀴 10쌍(34mm ↔ 3.4 nm)
{
  const lay = g.helixLayout(opts());
  near(lay.height, 68, "높이 = 20 × 20 × 0.17");
  near(lay.rise, 3.4, "염기쌍 사이");
  near(lay.pitch, 34, "한 바퀴 높이");
  near(lay.pitch / (2 * lay.radius), 1.7, "한 바퀴 높이 ÷ 지름 = 3.4 nm ÷ 2 nm");
  near(lay.chord, 20 * Math.sin(70 * Math.PI / 180), "작은 홈 140°의 염기쌍 길이");
  assert.strictEqual(lay.pairs.length, 20);
  // 비율을 끄면 높이 칸 값을 쓴다
  near(g.helixLayout(opts({lockRatio: false, heightMm: 50})).height, 50, "자유 높이");
  near(g.helixHeight(opts({basePairs: 10, widthMm: 30})), 51, "높이 자동");
}

// 리본 조각: 가닥마다 반 바퀴씩, 앞(깊이 +)과 뒤가 번갈아 온다. 조각은 x = ±R 안에 있다
{
  const o = opts();
  const lay = g.helixLayout(o);
  const R = lay.radius;
  for (const strand of [0, 1]) {
    const pieces = lay.pieces.filter((p) => p.strand === strand);
    assert.ok(pieces.length >= 4, "2바퀴면 조각이 4개 이상");
    for (let i = 1; i < pieces.length; i++) assert.notStrictEqual(pieces[i].front, pieces[i - 1].front, "앞·뒤가 번갈아 온다");
    for (const p of pieces) for (const q of p.outline) {
      assert.ok(Math.abs(q.x) <= R + 1e-9 && Math.abs(q.lx) <= R + 0.02 && Math.abs(q.rx) <= R + 0.02, "x는 ±R 안");
    }
    // 끝을 뺀 가운데 조각은 x = -R에서 R까지 걸친다
    const mid = pieces[1].outline;
    near(Math.min(...mid.map((q) => q.x)), -R, "조각 왼쪽 끝", 1e-6);
    near(Math.max(...mid.map((q) => q.x)), R, "조각 오른쪽 끝", 1e-6);
  }
  // 오른손 나선: 앞면 조각은 왼쪽 아래에서 오른쪽 위로 올라간다("/")
  for (const p of lay.pieces.filter((piece) => piece.front)) {
    const n = (p.outline.length / 2) - 1;   // 위 가장자리 마지막 점
    const first = p.outline[0], last = p.outline[n];
    assert.ok(last.x > first.x && last.y > first.y, "앞면은 / 방향");
  }
  for (const p of lay.pieces.filter((piece) => !piece.front)) {
    const n = (p.outline.length / 2) - 1;
    const first = p.outline[0], last = p.outline[n];
    assert.ok(last.x < first.x && last.y > first.y, "뒷면은 \\ 방향");
  }
  // 리본 폭: 위 가장자리와 아래 가장자리는 같은 x에서 2.4mm 차이
  const outline = lay.pieces[1].outline;
  const half = outline.length / 2;
  for (let i = 0; i < half; i++) {
    const top = outline[i], bottom = outline[outline.length - 1 - i];
    near(top.x, bottom.x, "같은 x");
    near(top.y - bottom.y, 2.4, "리본 폭");
  }
}

// 베지어는 실제 나선 곡선(사인)과 0.02mm 안에서 맞고, 앵커는 적다
{
  const R = 10, c = 34 / (2 * Math.PI), phase = 0.3;
  const segs = g.helixSegments(R, c, phase, -Math.PI / 2, Math.PI / 2);
  assert.ok(segs.length <= 8, `반 바퀴 앵커 수 ${segs.length + 1}`);
  for (const seg of segs) {
    for (let k = 0; k <= 20; k++) {
      const q = g.bezierAt(seg, k / 20);
      // 같은 y에서 x 차이(곡선 위 가장 가까운 점까지 거리의 상한)
      const t = q[1] / c + phase;
      assert.ok(Math.abs(q[0] - R * Math.sin(t)) < 0.03, "베지어 오차");
    }
  }
}

// 큰 홈·작은 홈: 같은 x(나선 옆 가장자리)에서 두 가닥의 높이 차가 작은 홈 = 140/360 한 바퀴, 큰 홈 = 220/360
{
  const lay = g.helixLayout(opts({basePairs: 40, lockRatio: true}));
  // 오른쪽 끝(x = R)에 닿는 조각 끝점들의 높이를 모은다
  const ys = [];
  for (const p of lay.pieces) for (const q of p.outline) {
    if (Math.abs(q.x - lay.radius) < 1e-9 && q.y === Math.max(...p.outline.filter((r) => Math.abs(r.x - lay.radius) < 1e-9).map((r) => r.y))) ys.push(q.y - 1.2);
  }
  const sorted = [...new Set(ys.map((y) => Math.round(y * 1e6) / 1e6))].sort((a, b) => a - b);
  const gaps = [];
  for (let i = 1; i < sorted.length; i++) gaps.push(sorted[i] - sorted[i - 1]);
  const minor = lay.pitch * 140 / 360, major = lay.pitch * 220 / 360;
  assert.ok(gaps.some((x) => Math.abs(x - minor) < 1e-6), `작은 홈 ${minor}`);
  assert.ok(gaps.some((x) => Math.abs(x - major) < 1e-6), `큰 홈 ${major}`);
  // 180°면 두 홈이 같다
  near(g.helixLayout(opts({grooveDeg: 180})).chord, 20, "180°면 염기쌍이 축을 지난다");
}

// 염기쌍: 상보 염기, 맨 위는 1번 가닥이 왼쪽, 퓨린이 더 길다, 맞물림 모양, 간격 일정
{
  const o = opts({sequence: "AGTC", basePairs: 8, showLetters: true});
  const lay = g.helixLayout(o);
  const seq = lay.pairs.map((p) => p.bases[0]).join("");
  assert.strictEqual(seq, "AGTCAGTC", "서열을 되풀이한다");
  assert.deepStrictEqual(lay.pairs.map((p) => p.bases[1]).join(""), "TCAGTCAG", "짝 가닥은 상보 염기");
  assert.ok(lay.pairs[0].x1 < lay.pairs[0].x2, "맨 위 염기쌍은 1번 가닥이 왼쪽");
  near(lay.pairs[0].x1, -lay.pairs[0].x2, "맨 위 염기쌍은 가운데가 앞을 향해 좌우 대칭");
  assert.ok(lay.pairs.every((p) => p.rounded === (p.bases[0] === "G" || p.bases[0] === "C")), "G·C 둥글게, A·T 각지게");

  // 지역 외곽: 퓨린은 튀어나오고 피리미딘은 들어간다. 둥근 모양만 손잡이가 있다
  const h = 1, d = 1, gap = 1.2;
  const shape = (kappa, rounded) => g.baseOutline(10, gap, d, h, kappa, rounded);
  for (const rounded of [false, true]) {
    const P = shape(1, rounded), Y = shape(-1, rounded);
    const tipP = P.find((p) => p.v === 0 && p.s > 5), tipY = Y.find((p) => p.v === 0 && p.s > 5);
    const cornerP = P.find((p) => p.v === -h && p.s > 5), cornerY = Y.find((p) => p.v === -h && p.s > 5);
    assert.ok(tipP.s > cornerP.s, "퓨린 끝은 튀어나온다");
    assert.ok(tipY.s < cornerY.s, "피리미딘 끝은 들어간다");
    near(tipP.s - cornerP.s, d, "튀어나온 깊이");
    near(cornerY.s - tipY.s, d, "들어간 깊이");
    const handled = (pts) => pts.some((p) => p.v === 0 && p.s > 5 && (p.lv !== p.v || p.rv !== p.v));
    assert.strictEqual(handled(P), rounded, "둥근 끝만 손잡이");
    // 가닥 쪽 끝은 반원(s = 0에서 손잡이)
    assert.ok(P.some((p) => p.s === 0 && p.v === 0 && p.lv !== 0), "가닥 쪽 끝은 둥글다");
  }

  for (const pair of lay.pairs) {
    const k = Math.abs(pair.x2 - pair.x1) / lay.chord;
    const xs = (pts) => pts.map((p) => p.x);
    const span = (pts) => Math.max(...xs(pts)) - Math.min(...xs(pts));
    const purineIndex = g.isPurineBase(pair.bases[0]) ? 0 : 1;
    assert.ok(span(pair.outlines[purineIndex]) > span(pair.outlines[1 - purineIndex]), "퓨린 막대가 더 길다");
    // 두 염기의 가장자리 사이 가로 간격은 어디서나 gap × 배율
    const P = pair.outlines[purineIndex], Y = pair.outlines[1 - purineIndex];
    const tipP = P.find((p) => p.y === pair.y && Math.abs(p.x - (purineIndex === 0 ? pair.x1 : pair.x2)) > 0.01);
    const tipY = Y.find((p) => p.y === pair.y && Math.abs(p.x - (purineIndex === 0 ? pair.x2 : pair.x1)) > 0.01);
    near(Math.abs(tipY.x - tipP.x), 1.2 * k, "맞물린 끝 사이 간격");
    // 수소 결합: A–T 2개, G–C 3개. 길이는 간격 × 배율, 가로선
    assert.strictEqual(pair.bonds.length, pair.rounded ? 3 : 2, `${pair.bases.join("-")} 수소 결합 수`);
    for (const b of pair.bonds) {
      near(Math.abs(b[2] - b[0]), 1.2 * k, "결합 길이");
      near(b[1], b[3], "가로선");
      assert.ok(Math.abs(b[1] - pair.y) < 1, "막대 두께 안");
    }
  }
  // 퓨린 쪽 비율 50%면 두 막대 길이가 같다
  const even = g.helixLayout(opts({sequence: "A", basePairs: 4, gapPosPct: 50})).pairs[0];
  const len = (pts) => Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
  near(len(even.outlines[0]), len(even.outlines[1]), "50%면 같은 길이", 1e-6);
  // 결합 수 반영을 끄면 1줄, 수소 결합을 끄면 0줄
  assert.ok(g.helixLayout(opts({countHBonds: false})).pairs.every((p) => p.bonds.length === 1));
  assert.ok(g.helixLayout(opts({showHBonds: false})).pairs.every((p) => p.bonds.length === 0));
  // 간격 0이면 결합 길이 0, 수소 결합 점선은 짧아서 그리지 않는 길이
  assert.ok(g.helixLayout(opts({gapMm: 0})).pairs.every((p) => p.bonds.every((b) => Math.abs(b[2] - b[0]) < 1e-9)));
}

// 말단: 1번 가닥 위 5′·아래 3′, 2번 가닥 위 3′·아래 5′(역평행). 글자 가운데는 3mm 이상 떨어진다
{
  for (const n of [20, 15, 7, 33]) {
    const lay = g.helixLayout(opts({basePairs: n}));
    const top = lay.ends.filter((e) => e.above), bottom = lay.ends.filter((e) => !e.above);
    assert.deepStrictEqual(top.map((e) => e.strand + e.text), ["05'", "13'"]);
    assert.deepStrictEqual(bottom.map((e) => e.strand + e.text), ["03'", "15'"]);
    near(top[0].y, lay.height / 2 + 1.2, "위 끝 = 리본 위 가장자리");
    near(bottom[0].y, -lay.height / 2 - 1.2, "아래 끝");
    assert.ok(Math.abs(top[0].x - top[1].x) >= 3 - 1e-9 && Math.abs(bottom[0].x - bottom[1].x) >= 3 - 1e-9, `${n}쌍 끝 글자 간격`);
  }
}

// 무작위 서열: 같은 시드는 같은 서열, A·T·G·C만, 시드마다 다르다
{
  const a = g.helixSequence(opts({seed: 5})).join("");
  assert.strictEqual(a, g.helixSequence(opts({seed: 5})).join(""));
  assert.ok(/^[ATGC]{20}$/.test(a));
  const all = new Set();
  for (let s = 1; s <= 99; s++) all.add(g.helixSequence(opts({seed: s})).join(""));
  assert.strictEqual(all.size, 99, "시드마다 다른 서열");
  const firsts = new Set([...Array(20)].map((_, i) => g.helixSequence(opts({seed: i + 1}))[0]));
  assert.strictEqual(firsts.size, 4, "작은 시드들의 첫 염기도 네 종류가 다 나온다");
  assert.strictEqual(g.helixSequence(opts({sequence: "GC", basePairs: 5})).join(""), "GCGCG");
}

// 들어갈 자리가 없으면 그리지 않는다
{
  assert.strictEqual(g.helixProblem(opts()), null);
  assert.ok(g.helixProblem(opts({widthMm: 5, gapMm: 3})));
}

// 파선 정렬(1-1): 양 끝이 대시, 짧으면 실선
{
  const dash = g.alignedDash(5, 1, 1);
  near(3 * dash[0] + 2 * dash[1], 5, "3개 대시");
  assert.strictEqual(g.alignedDash(1, 1, 1), null);
}

// 설정 저장: 왕복, 빈 서열 유지, 태그·필드 수가 다르면 무시, 범위 밖 칸만 기본값
{
  const specs = g.helixSpecs();
  const o = opts({basePairs: 33, perTurn: 10.5, sequence: "", seed: 42, lockRatio: false, heightMm: 120.5, showPrimes: false, edgeK: 60});
  const raw = g.serializeHelixSettings(o);
  assert.ok(raw.startsWith("v1|"));
  assert.strictEqual(raw.split("|").length, g.helixFieldOrder().length + 1);
  assert.deepStrictEqual(g.parseHelixSettings(raw, g.helixDefaults(), specs), o);
  const withSeq = opts({sequence: "ATGCCA"});
  assert.strictEqual(g.parseHelixSettings(g.serializeHelixSettings(withSeq), g.helixDefaults(), specs).sequence, "ATGCCA");
  assert.strictEqual(g.parseHelixSettings(raw.replace("v1|", "v0|"), g.helixDefaults(), specs), null);
  assert.strictEqual(g.parseHelixSettings(raw + "|1", g.helixDefaults(), specs), null);
  assert.strictEqual(g.parseHelixSettings("", g.helixDefaults(), specs), null);
  const bad = raw.split("|");
  bad[1] = "999";
  assert.strictEqual(g.parseHelixSettings(bad.join("|"), g.helixDefaults(), specs).basePairs, 20, "범위 밖은 기본값");
  assert.ok(g.helixFieldOrder().every((k) => k in g.helixDefaults()), "저장 칸은 모두 기본값이 있다");
  assert.strictEqual(Object.keys(g.helixDefaults()).length, g.helixFieldOrder().length, "기본값은 모두 저장한다");
}

console.log("check-dna-helix ok");
