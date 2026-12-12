// 별 내부 구조의 위도 절단(쐐기를 중심 지나는 기울어진 바닥 평면 위쪽만 잘라냄)을 픽셀로 검증한다.
// 정답: 시청자 쪽에서 쏜 광선이 처음 만나는 재료(구 표면 / 절단면의 몇 번째 껍질 / 없음)를 해석적으로 구한다.
// 그림: 스크립트가 그린 패스를 그린 순서대로 겹쳐 맨 위 패스가 무엇인지 본다(화가 알고리즘 결과).
// 경계 근처 픽셀은 빼고 비교한다.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '../스크립트/04_지구과학/별 내부 구조.jsx'), 'utf8');
require('./es3-lint')(source, '별 내부 구조');
const KEY = 'ObjectStarInterior/settings';
const MM = 2.834645669;
const R = 25 * MM;

function run(saved, show) {
    const prefs = {...saved}, groups = [], controls = [];
    const original = {typename:'PathItem', guides:false, clipping:false, closed:true, hidden:false,
        geometricBounds:[-R, R, R, -R],
        pathPoints:[0, 1, 2, 3].map(() => ({anchor:[0, 0], leftDirection:[1, 0], rightDirection:[0, 1]})),
        remove(){ this.removed = true; }};
    function control(type, unused, text, min, max) {
        const item = {type, text, value:typeof text === 'number' ? text : false, minvalue:min, maxvalue:max,
            children:[], preferredSize:{}, add(...args){ const child = control(...args); child.parent = this; this.children.push(child); return child; }};
        controls.push(item);
        return item;
    }
    function pathFactory(sink) {
        return {add(){ const p = {points:[], pathPoints:{add(){ const point = {}; p.points.push(point); return point; }}}; sink.push(p); return p; },
            ellipse(top, left, width, height){
                const p = this.add(), cx = left + width / 2, cy = top - height / 2, r = width / 2, h = r * 0.5523;
                p.points.push({anchor:[cx + r, cy], leftDirection:[cx + r, cy - h], rightDirection:[cx + r, cy + h]},
                    {anchor:[cx, cy + r], leftDirection:[cx + h, cy + r], rightDirection:[cx - h, cy + r]},
                    {anchor:[cx - r, cy], leftDirection:[cx - r, cy + h], rightDirection:[cx - r, cy - h]},
                    {anchor:[cx, cy - r], leftDirection:[cx - h, cy - r], rightDirection:[cx + h, cy - r]});
                return p;
            }};
    }
    function group() {
        const items = [];
        const g = {items, remove(){ this.removed = true; }, move(){}, translate(){}};
        g.pathItems = pathFactory(items);
        g.compoundPathItems = {add(){ const subs = []; const c = {compound:true, subs, pathItems:pathFactory(subs)}; items.push(c); return c; }};
        groups.push(g);
        return g;
    }
    const doc = {selection:[original], documentColorSpace:'CMYK', activeLayer:{groupItems:{add:group}}, activeView:{centerPoint:[0, 0]}};
    function row(label) {
        const heading = controls.find(c => c.type === 'statictext' && c.text.split(' (')[0].replace(/:$/, '') === label);
        assert(heading, label + ' row exists');
        return heading.parent.children;
    }
    const api = {prefs, groups, row, controls, latest(){ return groups[groups.length - 1]; },
        set(label, value){ const input = row(label)[1]; input.text = String(value); input.onChange(); }};
    function Window(type, title) {
        const win = control(type, null, title);
        win.show = () => show(api);
        return win;
    }
    function File(){ return {parent:{parent:{fsName:'/fixture'}}, open(){}, write(){}, close(){}}; }
    vm.runInNewContext(source, {app:{documents:[doc], activeDocument:doc, redraw(){}, preferences:{
        getStringPreference(key){ return prefs[key] || ''; }, setStringPreference(key, value){ prefs[key] = value; }}},
        Window, File, Folder:{temp:'/tmp'}, $:{fileName:'/fixture/star.jsx', evalFile(){}},
        CMYKColor:function(){}, RGBColor:function(){}, DocumentColorSpace:{CMYK:'CMYK'},
        PointType:{CORNER:1, SMOOTH:2}, ElementPlacement:{PLACEBEFORE:1}, alert(message){ throw Error(message); }});
    return api;
}

// ---- 대화상자: 칸, 범위, R, 저장·복원 ----
const saved = run({}, ui => {
    const [, input, slider, reset] = ui.row('절단 위도');
    assert.equal(input.text, '-90');
    assert.equal(slider.minvalue, -90); assert.equal(slider.maxvalue, 90);
    ui.set('절단 위도', 20); reset.onClick(); assert.equal(input.text, '-90', 'R restores the full wedge');
    ui.set('절단 위도', 0);
    return 1;
}).prefs[KEY];
assert.equal(saved.split('|')[0], 'v9');
assert.equal(saved.split('|')[12], '0');
run({[KEY]:saved}, ui => { assert.equal(ui.row('절단 위도')[1].text, '0'); return 2; });
run({[KEY]:'v7|6|180|40|0|0|0|1|15|0|0|100'}, ui => { assert.equal(ui.row('절단 위도')[1].text, '-90', 'v7 settings keep the full wedge'); return 2; });
run({[KEY]:'v8|6|180|40|0|0|0|1|15|0|0|100|95'}, ui => { assert.equal(ui.row('절단 위도')[1].text, '-90', 'Out-of-range latitude is ignored'); return 2; });

// ---- 정답: 광선 추적 ----
function rotator(vx, vy, vz) {
    const [a, b, c] = [vx, vy, vz].map(d => d * Math.PI / 180);
    return ([x, y, z]) => {
        [y, z] = [y * Math.cos(a) - z * Math.sin(a), y * Math.sin(a) + z * Math.cos(a)];
        [x, z] = [x * Math.cos(b) + z * Math.sin(b), -x * Math.sin(b) + z * Math.cos(b)];
        [x, y] = [x * Math.cos(c) - y * Math.sin(c), x * Math.sin(c) + y * Math.cos(c)];
        return [x, y, z];
    };
}
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
// 껍질 j의 바깥 반지름 비율: 간격(중심부터)이 있으면 그 비율, 짧으면 마지막 값을 되풀이
function frac(o, j) {
    if (!o.weights) return j / o.shells;
    let sum = 0, inner = 0;
    for (let k = 0; k < o.shells; k++) { const w = o.weights[Math.min(k, o.weights.length - 1)]; sum += w; if (k < j) inner += w; }
    return inner / sum;
}
function truth(o) {
    const rot = rotator(o.vx, o.vy, o.vz), axis = rot([0, 1, 0]), e0 = rot([0, 0, 1]), e90 = rot([1, 0, 0]);
    const dir = psi => [0, 1, 2].map(i => e0[i] * Math.cos(psi) + e90[i] * Math.sin(psi));
    const p1 = (o.rot - o.cut / 2) * Math.PI / 180, p2 = (o.rot + o.cut / 2) * Math.PI / 180;
    const nA = dir(p1 + Math.PI / 2), nB = dir(p2 - Math.PI / 2), L = o.lat * Math.PI / 180, mid = dir(o.rot * Math.PI / 180);
    const nF = [0, 1, 2].map(i => Math.cos(L) * axis[i] - Math.sin(L) * mid[i]);
    const removed = p => {
        if (dot(p, nF) <= 0) return false;                     // 바닥은 중심을 지나 쐐기 가운데 쪽으로 절단 위도만큼 기운 평면
        let d = Math.atan2(dot(p, e90), dot(p, e0)) - o.rot * Math.PI / 180;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        return Math.abs(d) < o.cut * Math.PI / 360;
    };
    return (x, y) => {
        const zf = Math.sqrt(R * R - x * x - y * y), zs = [zf, -zf];
        for (const m of [nA, nB, nF]) if (Math.abs(m[2]) > 1e-12) zs.push(-(m[0] * x + m[1] * y) / m[2]);
        const cuts = zs.filter(z => z <= zf && z >= -zf).sort((u, v) => v - u);
        for (let i = 0; i + 1 < cuts.length; i++) {
            if (cuts[i] - cuts[i + 1] < 1e-9) continue;
            if (!removed([x, y, (cuts[i] + cuts[i + 1]) / 2])) {
                if (i === 0) return 'S';
                const depth = Math.hypot(x, y, cuts[i]) / R;
                let shell = 1;
                while (shell < o.shells && depth > frac(o, shell) + 1e-9) shell++;
                return 'F' + shell;
            }
        }
        return 'B';
    };
}

// ---- 그림: 그린 순서대로 겹친 패스 ----
function flatten(points) {
    const out = [];
    for (let i = 0; i < points.length; i++) {
        const a = points[i], b = points[(i + 1) % points.length];
        for (let k = 0; k < 16; k++) {
            const t = k / 16, u = 1 - t;
            out.push([0, 1].map(j => u * u * u * a.anchor[j] + 3 * u * u * t * a.rightDirection[j] +
                3 * u * t * t * b.leftDirection[j] + t * t * t * b.anchor[j]));
        }
    }
    return out;
}
function inside(polys, x, y) {
    let odd = false;
    for (const poly of polys) {
        for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
            const [xi, yi] = poly[i], [xj, yj] = poly[j];
            if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) odd = !odd;
        }
    }
    return odd;
}
function painter(g, shells) {
    const layers = g.items.filter(it => it.compound || it.filled).map(it => {
        const subs = it.compound ? it.subs : [it];
        const k = subs[0].fillColor.black;
        return {polys:subs.map(p => flatten(p.points)), label:it.name === '별의 표면' ? 'S' :
            'F' + Math.round(shells - (k - 8) * (shells - 1) / 36)};
    }).reverse();
    return (x, y) => { for (const layer of layers) if (inside(layer.polys, x, y)) return layer.label; return 'B'; };
}

// ---- 여러 절단·시점에서 비교 ----
let seed = 7;
const pick = list => list[(seed = (seed * 1103515245 + 12345) % 2147483648) % list.length];
const cases = [
    {lat:0, cut:90, rot:-45, vx:25, vy:0, vz:0},       // 사용자 그림: 적도 위 1/4 절개를 위에서 내려다봄(X축 +면 북극이 앞으로)
    {lat:0, cut:90, rot:-45, vx:-25, vy:0, vz:0},      // 아래에서 올려다봄: 적도면이 안 보임
    {lat:0, cut:180, rot:40, vx:0, vy:0, vz:0},        // 시점 0: 위도면이 옆으로 누워 선으로만 보임
    {lat:30, cut:90, rot:0, vx:-40, vy:20, vz:0},
    {lat:-30, cut:120, rot:20, vx:-20, vy:-30, vz:10},
    {lat:-51, cut:180, rot:40, vx:0, vy:0, vz:0},       // 사용자 그림(2026-12-12): 예전엔 바닥이 원뿔이라 삼각형 줄무늬가 됐다
    {lat:-8, cut:118, rot:40, vx:23, vy:-32, vz:0},     // 사용자 그림(2026-12-12): 수평면 바닥에선 경계선이 중심 아래에서 만났다
    {lat:-51, cut:90, rot:-45, vx:25, vy:0, vz:0},
    {lat:40, cut:90, rot:-45, vx:30, vy:10, vz:0},
    {lat:-85, cut:180, rot:0, vx:20, vy:30, vz:0},      // 거의 세운 바닥: 경도면 아래 반이 바닥에 덮인다
    {lat:-60, cut:180, rot:0, vx:30, vy:0, vz:0},
];
for (let n = 0; n < 50; n++) {
    cases.push({lat:pick([-75, -45, -20, 0, 15, 45, 70]), cut:pick([30, 60, 90, 135, 170, 180]), rot:pick([-150, -60, 0, 40, 110, 180]),
        vx:pick([-80, -45, -20, 0, 25, 60, 90]), vy:pick([-120, -30, 0, 30, 75, 150]), vz:pick([-40, 0, 0, 20])});
}
const checkbox = (ui, text) => ui.controls.find(c => c.type === 'checkbox' && c.text === text);
function setCase(ui, o) {
    ui.set('껍질 수', o.shells);
    ui.set('절단 각도', o.cut); ui.set('회전', o.rot); ui.set('절단 위도', o.lat);
    ui.set('X축', o.vx); ui.set('Y축', o.vy); ui.set('Z축', o.vz);
    if (o.weights) {
        const box = checkbox(ui, '간격'); box.value = true; box.onClick();
        const input = box.parent.children[1]; input.text = o.weights.join(', '); input.onChanging();
    }
    if (o.axisOff) { const box = checkbox(ui, '중심 축 선 표시'); box.value = false; box.onClick(); }
    if (o.stop) { const box = checkbox(ui, '경계선을 가장 안쪽 구까지만'); box.value = true; box.onClick(); }
}
let worst = {rate:0};
cases.push({lat:-8, cut:118, rot:40, vx:23, vy:-32, vz:0, shells:4, weights:[25, 25, 30, 20]},
    {lat:-90, cut:90, rot:-45, vx:25, vy:0, vz:0, shells:4, weights:[5, 5, 6, 4]},
    {lat:-30, cut:150, rot:10, vx:-20, vy:40, vz:0, shells:5, weights:[3, 1]},       // 껍질 수보다 짧으면 마지막 값 되풀이
    {lat:-8, cut:118, rot:40, vx:23, vy:-32, vz:0, stop:true},
    {lat:-90, cut:90, rot:-45, vx:25, vy:0, vz:0, stop:true, weights:[40, 20, 20, 20]});
for (const c of cases) {
    const o = {shells:5, ...c};
    run({}, ui => {
        setCase(ui, o);
        // 닫힌 패스에 같은 자리 점이 이어지면 길이 0 마디의 손잡이가 윤곽 밖으로 돌기를 만든다
        for (const item of ui.latest().items) for (const p of item.compound ? item.subs : [item]) {
            p.points.forEach((pt, i) => {
                const next = p.points[(i + 1) % p.points.length];
                assert(Math.hypot(pt.anchor[0] - next.anchor[0], pt.anchor[1] - next.anchor[1]) > 1e-6, `${JSON.stringify(c)}: repeated anchor`);
            });
        }
        const want = truth(o), got = painter(ui.latest(), o.shells), G = 80, d = R * 0.02;
        let compared = 0, wrong = 0, sample = '';
        for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
            const x = -R + (i + 0.5) * 2 * R / G, y = -R + (j + 0.5) * 2 * R / G;
            if (Math.hypot(x, y) > R * 0.97) continue;
            const w = want(x, y);
            if ([[d, 0], [-d, 0], [0, d], [0, -d]].some(([dx, dy]) => want(x + dx, y + dy) !== w)) continue;
            compared++;
            const g = got(x, y);
            if (g !== w) { wrong++; if (!sample) sample = `(${(x / R).toFixed(2)}, ${(y / R).toFixed(2)}) want ${w} got ${g}`; }
        }
        const rate = wrong / compared;
        if (rate > worst.rate) worst = {rate, c, sample};
        assert(rate < 0.003, `${JSON.stringify(c)}: ${wrong}/${compared} pixels differ, e.g. ${sample}`);
        return 2;
    });
}
console.log(`PASS: latitude cut dialog/save, ${cases.length} cuts and views match ray casting (worst ${(worst.rate * 100).toFixed(2)}%)`);

// ---- 간격: 비율이 같으면 합이 달라도 같은 그림 ----
function anchors(o) {
    let out;
    run({}, ui => { setCase(ui, o); out = JSON.stringify(ui.latest().items.map(it => (it.compound ? it.subs : [it]).map(p => p.points.map(q => q.anchor.map(v => v.toFixed(6)))))); return 2; });
    return out;
}
const base = {lat:-8, cut:118, rot:40, vx:23, vy:-32, vz:0, shells:4};
assert.equal(anchors({...base, weights:[25, 25, 30, 20]}), anchors({...base, weights:[5, 5, 6, 4]}), '25,25,30,20 and 5,5,6,4 draw the same');
assert.equal(anchors({...base, weights:[7, 7, 7, 7]}), anchors(base), 'equal weights match the default spacing');
assert.notEqual(anchors({...base, weights:[25, 25, 30, 20]}), anchors(base), 'unequal weights change the drawing');

// 간격 저장·복원, 잘못된 값
const spacingSaved = run({}, ui => { setCase(ui, {...base, weights:[25, 25, 30, 20], stop:true}); return 1; }).prefs[KEY];
assert.deepEqual(spacingSaved.split('|').slice(13), ['1', '25, 25, 30, 20', '1']);
run({[KEY]:spacingSaved}, ui => {
    assert.equal(checkbox(ui, '간격').value, true);
    assert.equal(checkbox(ui, '간격').parent.children[1].text, '25, 25, 30, 20');
    assert.equal(checkbox(ui, '경계선을 가장 안쪽 구까지만').value, true);
    return 2;
});
run({[KEY]:spacingSaved.replace('25, 25, 30, 20', '25, -1')}, ui => { assert.equal(checkbox(ui, '간격').value, false, 'invalid saved spacing is ignored'); return 2; });
assert.throws(() => run({}, ui => {
    const box = checkbox(ui, '간격'); box.value = true; box.onClick();
    box.parent.children[1].text = '25, abc';
    ui.controls.find(c => c.type === 'button' && c.text === '확인').onClick();
    return 2;
}), /간격은 0보다 큰 숫자/);

// ---- 경계선을 가장 안쪽 구까지만: 가장 안쪽 껍질 안에서 보이는 선이 없어야 한다 ----
function polyline(p) {
    const pts = flatten(p.points);
    return p.closed === false ? pts.slice(0, (p.points.length - 1) * 16 + 1) : pts.concat([pts[0]]);
}
function nearLine(pts, x, y, eps) {
    for (let i = 0; i + 1 < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[i + 1], dx = bx - ax, dy = by - ay, len = dx * dx + dy * dy;
        const t = len ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len)) : 0;
        if (Math.hypot(ax + t * dx - x, ay + t * dy - y) < eps) return true;
    }
    return false;
}
function coreLeaks(o) {
    let leaks = 0, count = 0;
    run({}, ui => {
        setCase(ui, o);
        count = ui.latest().items.length;
        const items = ui.latest().items.map(it => ({it, polys:(it.compound ? it.subs : [it]).map(p => flatten(p.points)),
            lines:it.compound || !it.stroked ? [] : [polyline(it)], covers:!!(it.compound || it.filled)}));
        const want = truth(o), G = 200, d = R * 0.02;
        for (let i = 0; i < G; i++) for (let j = 0; j < G; j++) {
            const x = -R + (i + 0.5) * 2 * R / G, y = -R + (j + 0.5) * 2 * R / G;
            if (want(x, y) !== 'F1' || [[d, 0], [-d, 0], [0, d], [0, -d]].some(([dx, dy]) => want(x + dx, y + dy) !== 'F1')) continue;
            let seen = false;
            for (const item of items) {
                if (item.covers && inside(item.polys, x, y)) seen = false;       // 나중에 칠한 면이 앞선 선을 덮는다
                if (item.lines.length && nearLine(item.lines[0], x, y, R * 0.006)) seen = true;
            }
            if (seen) leaks++;
        }
        return 2;
    });
    return {leaks, count};
}
const stopCases = [
    {lat:-8, cut:118, rot:40, vx:23, vy:-32, vz:0},          // 사용자 그림: 경도면 둘 + 바닥
    {lat:-51, cut:180, rot:40, vx:0, vy:0, vz:0},
    {lat:-90, cut:90, rot:-45, vx:25, vy:0, vz:0},            // 통째 쐐기, 축 선
    {lat:-90, cut:120, rot:100, vx:20, vy:30, vz:0},          // 통째 쐐기, 면 하나
    {lat:20, cut:90, rot:-30, vx:40, vy:10, vz:0},
    {lat:-8, cut:118, rot:40, vx:23, vy:-32, vz:0, axisOff:true},   // 축 선 없음 + 왼쪽 대비
    {lat:-90, cut:90, rot:-45, vx:25, vy:0, vz:0, axisOff:true},
    {lat:-30, cut:150, rot:10, vx:-20, vy:40, vz:0, weights:[40, 20, 20, 20, 20]},
];
let leaksWithout = 0;
for (const c of stopCases) {
    const o = {shells:5, ...c};
    const off = coreLeaks(o), on = coreLeaks({...o, stop:true});
    leaksWithout += off.leaks;
    assert.equal(on.leaks, 0, JSON.stringify(c) + ': no boundary line inside the innermost shell');
    // 덮개는 패스 하나(칠+선). 왼쪽 대비로 두 면 색이 다를 때만 칠 둘 + 윤곽선
    assert(on.count - off.count <= (o.axisOff ? 3 : 1), JSON.stringify(c) + ': cover adds ' + (on.count - off.count) + ' items');
}
assert(leaksWithout > 0, 'without the option the boundary lines reach the centre');
console.log('PASS: shell spacing (ratio, repeat, save, invalid) and edges stopping at the innermost shell');
