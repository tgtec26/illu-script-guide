const fs = require("fs");
const vm = require("vm");
const assert = require("node:assert/strict");
const source = fs.readFileSync("스크립트/09_삽입/완성 그림 삽입.jsx", "utf8");
let saved = "v1|0|301", position, numbers, interact, art;
function control(type, _, text, minvalue, maxvalue) {
    const item = {type, text, preferredSize: {}, minimumSize: {}, children: [], add(...args) {
        const child = control(...args);
        this.children.push(child);
        if (child.type === "tab") child.select = () => {
            item.selection = child;
            item.onChange();
        };
        if (child.type === "radiobutton") child.select = () => {
            for (const button of item.children) if (button.type === "radiobutton") button.value = button === child;
            child.onClick();
        };
        return child;
    }};
    if (type === "scrollbar") Object.assign(item, {value:text, minvalue, maxvalue});
    if (type === "dropdownlist") {
        item.items = Array.from(text, (label, index) => ({text:label, index}));
        item.select = label => {
            item.selection = item.items.find(option=>option.text===label);
            assert.ok(item.selection, label);
            item.onChange();
        };
    }
    return item;
}
function physicsControls(tab) {
    const [singles,bulb,switches] = tab.children;
    const radios = [...singles.children,bulb.children[0],switches.children[0]];
    assert.ok(radios.every(c=>c.type==="radiobutton"));
    const options=switches.children[1];
    const [models,bottom]=options.children;
    const [states,label,view]=bottom.children;
    assert.equal(label.text,"시점");
    assert.equal(view.type,"dropdownlist");
    assert.ok([...models.children,...states.children].every(c=>c.type==="radiobutton"));
    return {radios, bulbs:bulb.children[1], switches:options, models:models.children, states:states.children, view};
}
function checkChoice(tab,kind,number) {
    const controls=physicsControls(tab);
    assert.deepEqual(controls.radios.filter(c=>c.value).map(c=>c.text),[kind]);
    assert.equal(controls.bulbs.enabled,kind==="전구");
    assert.equal(controls.switches.enabled,kind==="스위치");
    if (kind==="전구") assert.equal(controls.bulbs.selection.index,number-1);
    if (kind==="스위치") {
        const selected=buttons=>buttons.filter(c=>c.value).map(c=>c.text);
        assert.deepEqual(selected(controls.models),[number<=6 ? "간이 나이프 스위치" : "간이 스위치"]);
        assert.deepEqual(selected(controls.states),[[1,2,3,7,8,9].includes(number) ? "열림" : "닫힘"]);
        assert.equal(controls.view.selection.text,["15°","30°","45°"][(number-1)%3]);
    }
}
function Window() {
    const win = control("dialog");
    win.close = value => win.result = value;
    win.show = () => {
        win.onShow();
        const [tabs, row, lines, panel, footer] = win.children;
        assert.equal(tabs.type, "tabbedpanel");
        assert.ok(tabs.children.every(t=>t.type === "tab"));
        assert.deepEqual(tabs.children.map(t=>t.text),["물리학","화학","생명과학","지구과학","기타","3D 실험","3D 기기"]);
        assert.equal(panel.text, "위치");
        interact(tabs, row.children, footer.children, lines, panel.children.map(r=>r.children));
        return win.result || 2;
    };
    return win;
}
const doc = {activeLayer:{visible:true}, activeView:{centerPoint:[45,80]}, groupItems:{
    createFromFile(file) {
        assert.equal(art, undefined);
        art = {width:80, height:40, groupItems:[], remove(){art = undefined;},
            translate(x,y){this.position[0] += x; this.position[1] += y;},
            stroke:1, resize(x,y,...args){this.width *= x/100; this.height *= y/100; this.stroke *= args[4]/100;}};
        return art;
    }
}};
function run(callback) {
    interact = callback;
    vm.runInNewContext(source, {Window, alert(m){throw Error(m)}, File:function(path){
        this.parent={fsName:"스크립트/09_삽입"};
        this.exists=!!path && fs.existsSync(path);
    },
        $:{}, DocumentColorSpace:{CMYK:"CMYK"}, Transformation:{}, app:{documents:[doc],activeDocument:doc,redraw(){},preferences:{
            getStringPreference(key){return key.endsWith("/position") ? position : key.endsWith("/numbers") ? numbers : saved;},
            setStringPreference(key,value){
                if (key.endsWith("/position")) position=value;
                else if (key.endsWith("/numbers")) numbers=value;
                else saved=value;
            }
        }}});
}
run((tabs,[,input,bar,reset],[preview,,ok],lines)=>{
    const [physics,,biology,earth,other] = tabs.children;
    assert.equal(tabs.selection,biology);
    assert.equal(lines.value,true);
    assert.equal(input.text,"20");
    assert.equal(art.name,"헤모글로빈");
    for (const empty of [earth,other]) {
        empty.select();
        assert.equal(art,undefined);
        assert.equal(ok.enabled,false);
        assert.equal(lines.enabled,false);
        assert.equal(empty.children[0].text,"등록된 그림이 없습니다.");
        ok.onClick();
    }
    physics.select();
    assert.equal(ok.enabled,true);
    const controls=physicsControls(physics);
    assert.deepEqual(controls.radios.map(c=>c.text),["인공 위성","꼬마 전구","전지","악어 집게","전구","스위치"]);
    assert.equal(controls.bulbs.items.length,4);
    assert.deepEqual(controls.models.map(c=>c.text),["간이 나이프 스위치","간이 스위치"]);
    assert.deepEqual(controls.states.map(c=>c.text),["열림","닫힘"]);
    assert.deepEqual(controls.view.items.map(c=>c.text),["15°","30°","45°"]);
    checkChoice(physics,"인공 위성");
    assert.equal(art.name,"인공 위성");
    const group=art;
    bar.value=30;
    bar.onChanging();
    assert.equal(art,group);
    assert.ok(Math.abs(art.width-30*72/25.4)<1e-6);
    assert.equal(art.width,2*art.height);
    assert.equal(art.position[0]+art.width/2,45);
    const width=art.width;
    for (const enabled of [false,true,false]) {
        lines.value=enabled;
        lines.onClick();
        assert.ok(Math.abs(art.width-width)<1e-6);
        assert.ok(Math.abs(art.stroke-(enabled ? width/80 : 1))<1e-6);
    }
    reset.onClick();
    assert.equal(art.stroke,1);
    assert.equal(input.text,"20");
    preview.value=false;
    preview.onClick();
    assert.equal(art,undefined);
    input.text="17.5";
    ok.onClick();
});
assert.equal(saved,"v2|1|17.5|0");
assert.equal(art.stroke,1);
assert.equal(art.selected,true);
art=undefined;
run((tabs,[,input],footer,lines)=>{
    assert.equal(lines.value,false);
    lines.value=true;
    lines.onClick();
    assert.equal(tabs.selection,tabs.children[0]);
    assert.equal(input.text,"17.5");
    input.text="42";
    input.onChange();
});
assert.equal(art,undefined);
assert.equal(saved,"v2|1|17.5|0");
run((tabs,row,[,,ok])=>{
    const chemistry = tabs.children[1];
    chemistry.select();
    const beaker=chemistry.children[0];
    assert.equal(beaker.text,"비커");
    beaker.select();
    assert.equal(art.name,"비커");
    assert.equal(art.stroke,1);
    ok.onClick();
});
assert.equal(saved,"v2|2|17.5|0");
art=undefined;
run(tabs=>{
    assert.equal(tabs.selection,tabs.children[1]);
    assert.equal(art.name,"비커");
});
assert.equal(art,undefined);
run((tabs,[,input],[preview,,ok],lines,[x,y])=>{
    const [physics,,biology] = tabs.children;
    biology.select();
    assert.deepEqual(biology.children.map(c=>c.text),["헤모글로빈","콜라겐"]);
    assert.ok(biology.children.every(c=>c.type==="radiobutton"));
    assert.equal(biology.children[0].value,true);
    biology.children[1].select();
    assert.equal(art.name,"콜라겐");
    physics.select();
    biology.select();
    assert.equal(art.name,"콜라겐");
    assert.equal(biology.children[1].value,true);
    const group=art;
    assert.equal(x[2].stepdelta,0.5);
    x[1].text="3.4";
    x[1].onChange();
    y[2].value=-2;
    y[2].onChanging();
    assert.equal(art,group);
    function checkCenter() {
        assert.ok(Math.abs(art.position[0]+art.width/2-45-3.5*72/25.4)<1e-6);
        assert.ok(Math.abs(art.position[1]-art.height/2-80+2*72/25.4)<1e-6);
    }
    checkCenter();
    input.text="55";
    input.onChange();
    checkCenter();
    preview.value=false;
    preview.onClick();
    assert.equal(art,undefined);
    preview.value=true;
    preview.onClick();
    checkCenter();
    ok.onClick();
});
assert.equal(saved,"v2|3|55|0");
assert.equal(position,"v1|3.5|-2");
assert.equal(art.selected,true);
art=undefined;
run((tabs,row,footer,lines,[x,y])=>{
    assert.equal(tabs.selection,tabs.children[2]);
    assert.equal(tabs.selection.children[1].value,true);
    assert.equal(art.name,"콜라겐");
    assert.equal(x[1].text,"0");
    assert.equal(y[1].text,"0");
    tabs.selection.children[0].select();
    assert.equal(art.name,"헤모글로빈");
});
assert.equal(art,undefined);
assert.equal(saved,"v2|3|55|0");
doc.selection=[{}];
run((tabs,row,footer,lines,[x,y])=>{
    assert.equal(x[1].text,"3.5");
    assert.equal(y[1].text,"-2");
    x[3].onClick();
    assert.equal(x[1].text,"0");
});
assert.equal(position,"v1|3.5|-2");
assert.equal(art,undefined);
doc.selection=null;
const cases=[[4,"꼬마 전구"],[5,"전지"],[6,"악어 집게"]];
for (let i=1;i<=4;i++) cases.push([6+i,"전구",i]);
for (let i=1;i<=12;i++) cases.push([10+i,"스위치",i]);
for (const [id,kind,number] of cases) {
    const name=number ? kind+" "+number : kind;
    run((tabs,row,[,,ok])=>{
        const [physics,chemistry]=tabs.children;
        physics.select();
        const controls=physicsControls(physics);
        controls.radios.find(c=>c.text===kind).select();
        if (kind==="전구") {
            controls.bulbs.select(controls.bulbs.items[number-1].text);
        } else if (kind==="스위치") {
            const open=[1,2,3,7,8,9].includes(number);
            const angle=[15,30,45][(number-1)%3];
            controls.models[number<=6 ? 0 : 1].select();
            controls.states[open ? 0 : 1].select();
            controls.view.select(angle+"°");
            const svg=fs.readFileSync("스크립트/09_삽입/완성 그림/"+name+".svg","utf8");
            assert.ok(svg.includes('id="'+(open?"Open":"Closed")+'-'+angle+'"'));
            assert.equal(svg.match(/<path /g).length,number<=6 ? 18 : 19);
        }
        checkChoice(physics,kind,number);
        assert.equal(art.name,name);
        chemistry.select();
        physics.select();
        checkChoice(physics,kind,number);
        assert.equal(art.name,name);
        ok.onClick();
    });
    assert.equal(saved,`v2|${id}|55|0`);
    assert.equal(art.selected,true);
    art=undefined;
    run(tabs=>{
        assert.equal(tabs.selection,tabs.children[0]);
        checkChoice(tabs.selection,kind,number);
        assert.equal(art.name,name);
    });
    assert.equal(art,undefined);
}
assert.equal(numbers,"v1|3|11");
run(tabs=>{
    const physics=tabs.children[0];
    const {radios,bulbs,models,states,view}=physicsControls(physics);
    models[0].select();
    assert.equal(art.name,"스위치 6");
    states[0].select();
    assert.equal(art.name,"스위치 3");
    view.select("30°");
    assert.equal(art.name,"스위치 2");
    radios[4].select();
    checkChoice(physics,"전구",4);
    bulbs.select(bulbs.items[1].text);
    radios[5].select();
    checkChoice(physics,"스위치",2);
    radios[0].select();
    checkChoice(physics,"인공 위성");
});
assert.equal(numbers,"v1|3|11");
assert.equal(saved,"v2|22|55|0");
saved="v2|9|20|1";
for (numbers of [undefined,"v1|0|99","v1|3|-1","v0|3|5","v1|2|6|0"]) {
    run(tabs=>{
        const physics=tabs.children[0];
        checkChoice(physics,"전구",3);
        physicsControls(physics).radios[5].select();
        checkChoice(physics,"스위치",1);
    });
}

art=undefined; saved="v2|0|20|1";
run((tabs,row,[,,ok])=>{
    let count=0;
    for (const tab of tabs.children.slice(5)) {
        tab.select();
        for (const group of tab.children) {
            const [button, list]=group.children;
            button.onClick();
            for (let j=0;j<list.items.length;j++) {
                list.select(list.items[j].text);
                assert.equal(art.name,button.text+" "+(j+1));
                count++;
            }
        }
    }
    assert.equal(count,77);
    ok.onClick();
});
art=undefined;
run((tabs)=>{
    assert.equal(tabs.selection.text,"3D 기기");
    assert.equal(art.name,"규산염 결합 3");
});
