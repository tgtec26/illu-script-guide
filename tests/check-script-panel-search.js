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

async function panel(listing) {
    const elements = { calls: [], reads: [] };
    const document = require('./script-panel-dom')(elements);
    const updater = {check: async () => ({kind:'current', behind:0, dirty:false, canUpdate:false}), readJob(){ return null; }};
    vm.runInNewContext(source, {
        setTimeout(){ return 1; }, clearTimeout(){},
        document, localStorage:{getItem(key){ return key === 'sp.root' ? '"/scripts"' : null; }},
        window:{location:{href:'file:///panel/index.html'},
            __adobe_cep__:{evalScript(call, done){ elements.calls.push(call);
                if (call.startsWith('spListScripts(')) {
                    if (elements.delay) elements.reads.push(done);
                    else done(listing);
                } else done('OK'); }},
            cep_node:{require(name){ return name.endsWith('updater.js') ? {createUpdater(){ return updater; }} : name === 'os' ? {homedir(){ return home; }} : require(name); }}}
    });
    await settle();
    return elements;
}

function search(ui, query) {
    ui.q.value = query;
    ui.q.oninput();
    return ui.list.children.map(row => {
        const name = row.querySelector('.name');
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
    assert.deepEqual(search(ui, '전기회로도'), ['전기 회로도']);
    assert.deepEqual(search(ui, '물리학 ㅈㄱㅎㄹㄷ'), ['전기 회로도']);
    assert.deepEqual(search(ui, 'ㅁㅍㅅ'), ['말풍선 만들기']);
    assert.deepEqual(search(ui, 'ㅁㅍㅅ 문자'), ['말풍선 만들기']);
    assert.deepEqual(search(ui, '문자 도형'), ['(검색 결과가 없습니다. 이름이나 폴더의 일부만 입력해 보세요.)']);
    assert.equal(ui.count.textContent, '0개');
    search(ui, '회로');
    ui.q.onkeydown({key:'Escape', isComposing:true});
    assert.equal(ui.q.value, '회로');
    ui.q.onkeydown({key:'ArrowDown', preventDefault(){}});
    const run = ui.list.querySelector('.launch');
    assert.equal(ui.focused, run);
    assert.equal(run.tagName, 'button');
    run.onclick(); run.onclick(); await settle();
    ui.calls.length = 0;
    ui.q.onkeydown({key:'Enter', isComposing:true, preventDefault(){}});
    ui.q.onkeydown({key:'Enter', repeat:true, preventDefault(){}});
    assert.equal(ui.calls.length, 0, '한글 조합을 끝내는 Enter와 누르고 있는 Enter로는 실행하지 않는다');
    ui.q.onkeydown({key:'Enter', preventDefault(){}}); await settle();
    assert.deepEqual(ui.calls.filter(c => c.startsWith('spRun')), ['spRun("/scripts/01_물리학/전기 회로도.jsx")'.normalize('NFD')]);
    const star = ui.list.querySelector('.star');
    star.onclick();
    assert.equal(star['aria-pressed'], 'true');
    assert.equal(ui.list.querySelector('.launch'), run, '별표를 눌러도 검색 결과 행은 유지');
    ui.clear.onclick();
    assert.equal(ui.focused, ui.q);
    assert.equal(ui.favorites.hidden, false);
    ui.fold.onclick();
    assert.equal(ui.favs.hidden, true);
    ui.fold.onclick();
    ui.q.onkeydown({key:'Enter', preventDefault(){}}); await settle();
    assert.equal(ui.calls.length, 1, '검색어가 없으면 Enter로 실행하지 않는다');
    ui.menu.hidden = true; // index.html의 처음 상태
    ui.more.onclick();
    assert.equal(ui.menu.hidden, false); assert.equal(ui.more['aria-expanded'], 'true');
    ui.menu.onkeydown({key:'Escape'});
    assert.equal(ui.menu.hidden, true); assert.equal(ui.more['aria-expanded'], 'false');
    const folder = ui.list.querySelector('.folderRow');
    assert.equal(folder.tagName, 'button');
    assert.equal(folder.querySelector('.name').textContent, '물리학', '폴더 번호는 화면에서 뺀다');
    folder.onclick();
    assert.equal(folder['aria-expanded'], 'true');
    const child = ui.list.querySelector('.launch');
    folder.onclick(); folder.onclick();
    assert.equal(ui.list.querySelector('.launch'), child, '다시 열 때 같은 행 사용');
    assert.equal(ui.list.querySelector('.star')['aria-pressed'], 'true');
    ui.list.querySelectorAll('.folderRow')[1].onclick();
    ui.list.querySelectorAll('.star')[1].onclick();
    ui.favs.querySelector('.gripButton').onkeydown({key:'ArrowDown', preventDefault(){}});
    assert.equal(ui.favs.querySelector('.name').textContent.normalize('NFC'), '화살표');
    assert.equal(ui.focused, ui.favs.querySelectorAll('.gripButton')[1]);
    ui.favs.querySelector('.star').onclick();
    assert.equal(ui.list.querySelectorAll('.star')[1]['aria-pressed'], 'false');
    ui.collapse.onclick();
    assert.equal(ui.list.querySelectorAll('.launch').length, 0);
    assert.equal(ui.collapse.disabled, true);
    ui.delay = true;
    ui.refresh.onclick(); ui.refresh.onclick();
    ui.reads.pop()(line('constructor', '새 파일.jsx')); await settle();
    ui.reads.pop()('ERR:nofolder'); await settle();
    assert.deepEqual(search(ui, '새'), ['새 파일'], '늦게 온 이전 응답은 무시');
    ui.refresh.onclick();
    ui.reads.pop()([line('02_화학', '루이스 전자점식.jsx'), line('07_문자', '루이스 전자점식.jsx')].join('\n'));
    await settle();
    assert.equal(search(ui, '루이스').length, 2);
    ui.list.querySelector('.star').onclick();
    ui.clear.onclick();
    assert.equal(ui.favs.querySelector('.dir').textContent, '화학', '동명 스크립트는 즐겨찾기에서 폴더로 구별');
    console.log('PASS: 한글 조합·초성·복합 검색, 키보드, 행 재사용, 즐겨찾기 순서, 중복 실행·읽기 방지');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => fs.rmSync(home, {recursive:true, force:true}));
