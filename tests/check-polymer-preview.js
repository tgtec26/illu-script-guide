// 실제 대화상자와 그리기 코드를 두고 ScriptUI와 Illustrator 개체만 대신한다.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const source = fs.readFileSync("스크립트/02_화학/중합체 만들기.jsx", "utf8");
require("./es3-lint")(source, "중합체 만들기");
const body = source.slice(source.indexOf("(function () {"));

function run(test, failDraw = false) {
    const groups = [], settings = {}, messages = [];
    let reads = 0;
    function line(length) {
        const points = [0, length].map(x => ({anchor:[x,0], leftDirection:[x,0], rightDirection:[x,0]}));
        return {typename:"PathItem", hidden:false, selected:true, closed:false,
            get pathPoints() { reads++; return points; }, remove() { this.removed = true; }};
    }
    const long = line(120), short = line(1);
    const doc = {selection:[short, long], activeLayer:{groupItems:{
        add() {
            const g = {circles:[], pathItems:{
                add() { return {setEntirePath(){}, zOrder(){}}; },
                ellipse() {
                    if (failDraw) throw Error("draw failed");
                    const circle = {};
                    g.circles.push(circle);
                    return circle;
                }
            }, remove(){ this.removed = true; }, translate(x,y){ this.offset = [x,y]; }};
            groups.push(g);
            return g;
        }
    }}};
    const state = {long,short,groups,settings,messages,reads:()=>reads};
    function control(type,text) {
        return {type, text, preferredSize:{}, add(kind, bounds, value){ return control(kind,value); },
            set selection(i) { this.index = i; }, get selection(){ return {index:this.index}; }};
    }
    function Window() { return control("dialog"); }
    const preferences = {
        getStringPreference(key) {
            if (key === "PolymerMaker_InnerHex") return "#00f";
            throw Error("missing");
        },
        setStringPreference(key, value) {
            if (key === "PolymerMaker_Width") throw Error("read only");
            settings[key] = value;
        }
    };
    const context = {Window, app:{documents:[doc], activeDocument:doc, preferences, redraw(){}},
        RGBColor:function(){}, DocumentColorSpace:{CMYK:1}, ZOrderMethod:{}, alert(m){messages.push(m);}};
    const hooked = body.replace("win.show()", "exercise(chkPreview, fieldOffsetX, btnOk, win)");
    context.exercise = (check, position, ok, win) => {
        let result = 0;
        win.close = code => { result = code; };
        test({...state, toggle(value){ check.value = value; check.onClick(); },
            move(){ position.input.text = "1"; position.input.onChange(); }, confirm(){ ok.onClick(); }});
        return result;
    };
    new vm.Script(hooked).runInNewContext(context);
    return state;
}

const confirmed = run(({long, short, groups, move, confirm}) => {
    assert.ok(long.hidden && !short.hidden);
    const fill = groups[0].circles[0].fillColor;
    assert.deepEqual([fill.red,fill.green,fill.blue],[0,0,255]);
    move(); assert.deepEqual(groups[0].offset,[2.834645,0]);
    confirm();
});
assert.ok(confirmed.long.removed && !confirmed.short.removed && !confirmed.short.hidden);
assert.equal(confirmed.settings.PolymerMaker_OffsetX,"1", "다른 환경설정 쓰기가 실패해도 저장");
assert.equal(confirmed.groups.length,1,"완료할 때 미리보기를 그대로 사용");
assert.match(confirmed.messages[0],/1개.*원본/);
const cancelled = run(({toggle,long,short,groups}) => {
    toggle(false);
    assert.ok(!long.hidden && long.selected && !short.hidden && groups[0].removed);
    toggle(true); assert.ok(long.hidden);
});
assert.ok(!cancelled.long.hidden && !cancelled.long.removed && !cancelled.short.removed);
assert.ok(cancelled.groups.every(g=>g.removed));
assert.deepEqual(cancelled.settings,{});
assert.equal(cancelled.reads(),2,"패스 좌표는 각 패스에서 한 번만 읽는다");
const off = run(({toggle,confirm}) => { toggle(false); confirm(); });
assert.ok(off.long.removed && !off.short.removed && !off.groups[1].removed);
const failed = run(()=>{},true);
assert.ok(!failed.long.hidden && !failed.short.hidden && failed.groups[0].removed);
assert.match(failed.messages[0],/draw failed/);
console.log("PASS: 중합체 미리보기 전환·취소, 짧은 원본 보존, 색상, 좌표 재사용, 그리기 실패 복구");
