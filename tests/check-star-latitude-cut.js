// 별 내부 구조의 위도 절단(쐐기를 절단 위도 위쪽만 잘라냄)을 픽셀로 검증한다.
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
assert.equal(saved.split('|')[0], 'v8');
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
function truth(o) {
    const rot = rotator(o.vx, o.vy, o.vz), axis = rot([0, 1, 0]), e0 = rot([0, 0, 1]), e90 = rot([1, 0, 0]);
    const dir = psi => [0, 1, 2].map(i => e0[i] * Math.cos(psi) + e90[i] * Math.sin(psi));
    const p1 = (o.rot - o.cut / 2) * Math.PI / 180, p2 = (o.rot + o.cut / 2) * Math.PI / 180;
    const nA = dir(p1 + Math.PI / 2), nB = dir(p2 - Math.PI / 2), s = Math.sin(o.lat * Math.PI / 180);
    const removed = p => {
        const r = Math.hypot(...p);
        if (dot(p, axis) / r <= s) return false;
        let d = Math.atan2(dot(p, e90), dot(p, e0)) - o.rot * Math.PI / 180;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        return Math.abs(d) < o.cut * Math.PI / 360;
    };
    return (x, y) => {
        const zf = Math.sqrt(R * R - x * x - y * y), zs = [zf, -zf];
        for (const m of [nA, nB]) if (Math.abs(m[2]) > 1e-12) zs.push(-(m[0] * x + m[1] * y) / m[2]);
        const a0 = axis[0] * x + axis[1] * y, a2 = axis[2];       // 원뿔: (p·축)² = s²|p|²
        const qa = a2 * a2 - s * s, qb = 2 * a0 * a2, qc = a0 * a0 - s * s * (x * x + y * y);
        if (Math.abs(s) < 1e-12) {                                  // 위도 0°: 원뿔이 적도 평면이라 중근 대신 평면 교점
            if (Math.abs(a2) > 1e-12) zs.push(-a0 / a2);
        } else if (Math.abs(qa) > 1e-12) {
            const disc = qb * qb - 4 * qa * qc;
            if (disc >= 0) zs.push((-qb + Math.sqrt(disc)) / (2 * qa), (-qb - Math.sqrt(disc)) / (2 * qa));
        } else if (Math.abs(qb) > 1e-12) zs.push(-qc / qb);
        const cuts = zs.filter(z => z <= zf && z >= -zf).sort((u, v) => v - u);
        for (let i = 0; i + 1 < cuts.length; i++) {
            if (cuts[i] - cuts[i + 1] < 1e-9) continue;
            if (!removed([x, y, (cuts[i] + cuts[i + 1]) / 2])) {
                if (i === 0) return 'S';
                const depth = Math.hypot(x, y, cuts[i]) / R;
                return 'F' + Math.min(o.shells, Math.max(1, Math.ceil(depth * o.shells - 1e-9)));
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
    {lat:-30, cut:120, rot:20, vx:-20, vy:-30, vz:10}, // 원뿔이 아래로 열려 경도면 일부를 가림
    {lat:-60, cut:180, rot:0, vx:30, vy:0, vz:0},
];
for (let n = 0; n < 50; n++) {
    cases.push({lat:pick([-75, -45, -20, 0, 15, 45, 70]), cut:pick([30, 60, 90, 135, 170, 180]), rot:pick([-150, -60, 0, 40, 110, 180]),
        vx:pick([-80, -45, -20, 0, 25, 60, 90]), vy:pick([-120, -30, 0, 30, 75, 150]), vz:pick([-40, 0, 0, 20])});
}
let worst = {rate:0};
for (const c of cases) {
    const o = {...c, shells:5};
    run({}, ui => {
        ui.set('껍질 수', o.shells);
        ui.set('절단 각도', o.cut); ui.set('회전', o.rot); ui.set('절단 위도', o.lat);
        ui.set('X축', o.vx); ui.set('Y축', o.vy); ui.set('Z축', o.vz);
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
