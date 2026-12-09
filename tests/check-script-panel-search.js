// 스크립트 패널 검색: 파일 이름과 검색어의 한글 정규화 형태(조합형 NFC / 자모 분리형 NFD)가 달라도 찾아야 한다.
// macOS의 HFS+ 볼륨은 파일 이름을 NFD로 돌려주고, 검색창에 입력한 한글은 NFC다.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '../tools/script-panel/main.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
// The panel keeps its settings under the home folder; the test gives it a disposable one.
const home = fs.mkdtempSync(path.join(require('os').tmpdir(), 'panel-search-'));

function element() {
    let text = '';
    const el = {style:{}, children:[], hidden:true, disabled:false,
        appendChild(child){ this.children.push(child); return child; },
        setAttribute(name, value){ this[name] = value; }};
    Object.defineProperty(el, 'textContent', {get(){ return text; }, set(value){ text = value; el.children.length = 0; }});
    Object.defineProperty(el, 'firstChild', {get(){ return element(); }});
    return el;
}

async function panel(listing) {
    const elements = {};
    const document = {documentElement:{}, createElement:element,
        getElementById(id){ return elements[id] || (elements[id] = element()); }};
    const updater = {check: async () => ({kind:'current', behind:0, dirty:false, canUpdate:false}), readJob(){ return null; }};
    vm.runInNewContext(source, {
        setTimeout(){ return 1; }, clearTimeout(){},
        document, localStorage:{getItem(key){ return key === 'sp.root' ? '"/scripts"' : null; }},
        window:{location:{href:'file:///panel/index.html'},
            __adobe_cep__:{evalScript(call, done){ done(call.indexOf('spListScripts(') === 0 ? listing : ''); }},
            cep_node:{require(name){ return name.endsWith('updater.js') ? {createUpdater(){ return updater; }} : name === 'os' ? {homedir(){ return home; }} : require(name); }}}
    });
    await settle();
    return elements;
}

function search(ui, query) {
    ui.q.value = query;
    ui.q.oninput();
    return ui.list.children.map(row => {
        const name = row.children.find(child => child.className === 'name');
        return name ? name.textContent.normalize('NFC') : '(' + row.textContent + ')';
    });
}

(async function () {
    const line = (dir, file) => ['F', '/scripts/' + dir + '/' + file, dir, file].join('\t');
    const ui = await panel([
        line('01_물리학', '전기 회로도.jsx').normalize('NFD'),
        line('06_도형', '화살표.jsx').normalize('NFD'),
        line('07_문자', '말풍선 만들기.jsx').normalize('NFC')
    ].join('\n'));

    assert.deepEqual(search(ui, '회로'), ['전기 회로도'], '입력한 한글(NFC)로 NFD 파일 이름을 찾아야 한다');
    assert.deepEqual(search(ui, '물리학'), ['전기 회로도'], '입력한 한글(NFC)로 NFD 폴더 이름을 찾아야 한다');
    assert.deepEqual(search(ui, '말풍선'.normalize('NFD')), ['말풍선 만들기'], 'NFD 검색어(Finder에서 복사한 이름)로 NFC 파일 이름을 찾아야 한다');
    console.log('PASS: 한글 검색이 NFC/NFD 정규화 형태와 무관하게 동작');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => fs.rmSync(home, {recursive:true, force:true}));
