const fs = require("fs");
const vm = require("vm");
const assert = require("node:assert/strict");
const source = fs.readFileSync("스크립트/09_삽입/완성 그림 삽입.jsx", "utf8");
let saved = "v1|0|301", interact, art;
function control(type, _, text) {
    const item = {type, text, preferredSize: {}, children: [], add(...args) {
        const child = control(...args);
        this.children.push(child);
        return child;
    }};
    return item;
}
function Window() {
    const win = control("dialog");
    win.close = value => win.result = value;
    win.show = () => {
        win.onShow();
        const [tabs, holder, row, lines, footer] = win.children;
        assert.deepEqual(tabs.children.map(t=>t.text),["물리학","화학","생명과학","지구과학","기타"]);
        const pages=holder.children;
        assert.equal(pages.findIndex(p=>p.visible),tabs.children.findIndex(t=>t.value));
        interact(tabs.children, row.children, footer.children, lines, pages);
        return win.result || 2;
    };
    return win;
}
const doc = {activeLayer:{visible:true}, activeView:{centerPoint:[45,80]}, groupItems:{
    createFromFile(file) {
        assert.equal(art, undefined);
        art = {width:80, height:40, groupItems:[], remove(){art = undefined;},
            stroke:1, resize(x,y,...args){this.width *= x/100; this.height *= y/100; this.stroke *= args[4]/100;}};
        return art;
    }
}};
function run(callback) {
    interact = callback;
    vm.runInNewContext(source, {Window, File:function(path){
        this.parent={fsName:"스크립트/09_삽입"};
        this.exists=!!path && fs.existsSync(path);
    },
        $:{}, Transformation:{}, app:{documents:[doc],activeDocument:doc,redraw(){},preferences:{
            getStringPreference(){return saved;}, setStringPreference(key,value){saved=value;}
        }}});
}
run(([physics,,biology,earth,other],[,input,bar,reset],[preview,,ok],lines,pages)=>{
    assert.equal(biology.value,true);
    assert.equal(lines.value,true);
    assert.equal(input.text,"20");
    assert.equal(art.name,"헤모글로빈");
    for (const empty of [earth,other]) {
        empty.onClick();
        assert.equal(art,undefined);
        assert.equal(ok.enabled,false);
        assert.equal(lines.enabled,false);
        assert.equal(pages.filter(p=>p.visible).length,1);
        ok.onClick();
    }
    physics.onClick();
    assert.equal(ok.enabled,true);
    assert.equal(pages[0].children[0].text,"인공 위성");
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
run(([physics],[,input],footer,lines)=>{
    assert.equal(lines.value,false);
    lines.value=true;
    lines.onClick();
    assert.equal(physics.value,true);
    assert.equal(input.text,"17.5");
    input.text="42";
    input.onChange();
});
assert.equal(art,undefined);
assert.equal(saved,"v2|1|17.5|0");
run(([,chemistry],row,[,,ok],lines,pages)=>{
    chemistry.onClick();
    const beaker=pages[1].children[0];
    assert.equal(beaker.text,"비커");
    beaker.onClick();
    assert.equal(art.name,"비커");
    assert.equal(art.stroke,1);
    ok.onClick();
});
assert.equal(saved,"v2|2|17.5|0");
art=undefined;
run(([,chemistry])=>{
    assert.equal(chemistry.value,true);
    assert.equal(art.name,"비커");
});
assert.equal(art,undefined);
