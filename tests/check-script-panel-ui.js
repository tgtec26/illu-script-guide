const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const source = fs.readFileSync(path.join(__dirname, '../tools/script-panel/main.js'), 'utf8');
const settle = () => new Promise(resolve => setImmediate(resolve));
// The panel keeps its settings under the home folder; the tests give it a disposable one.
const home = fs.mkdtempSync(path.join(require('os').tmpdir(), 'panel-ui-'));
const settingsFile = path.join(home, '.illu-script-updater', 'panel-settings.json');
// A Windows file URL needs a drive letter, or the panel cannot find its own folder.
const href = process.platform === 'win32' ? 'file:///C:/panel/index.html' : 'file:///panel/index.html';

async function panel(check, schedule, job, storage, listing) {
    const elements = {};
    const timers = [];
    const calls = [];
    const stored = storage || {'sp.root':'"/scripts"'};
    const document = require('./script-panel-dom')(elements);
    const updater = {check, schedule, readJob(){ return job || null; }};
    vm.runInNewContext(source, {
        setTimeout(fn) { timers.push(fn); return timers.length; }, clearTimeout(id) { timers[id - 1] = null; },
        document, localStorage:{getItem(key){ return key in stored ? stored[key] : null; }, setItem(key, value){ stored[key] = value; }},
        window:{location:{href},
            __adobe_cep__:{evalScript(call, done){ calls.push(call); done(call.startsWith('spPickFolder') ? '/other' : call.startsWith('spListScripts') && listing || ''); }},
            cep_node:{require(name){ return name.endsWith('updater.js') ? {createUpdater(){ return updater; }} : name === 'os' ? {homedir(){ return home; }} : require(name); }}}
    });
    await settle();
    elements.calls = calls;
    elements.runTimers = () => timers.splice(0).forEach(fn => { if (fn) fn(); });
    return elements;
}

(async function () {
    const current = {kind:'current', behind:0, dirty:false, canUpdate:false};
    let offline = true;
    const ui = await panel(async () => {
        if (offline) throw new Error('fetch: connection refused');
        return current;
    }, () => { throw new Error('Must not install after a failed check'); });
    assert(ui.updateNow.className.includes('attention'));
    assert.equal(ui.updateNow.disabled, false, 'Error icon must remain clickable');
    ui.updateNow.onclick(); await settle();
    assert.equal(ui.updates.hidden, false);
    assert(ui.updateText.textContent.includes('fetch: connection refused'));
    offline = false;
    ui.updateNow.onclick(); await settle();
    assert(ui.updateNow.className.includes('current'), 'Retry must recover from transient errors');

    const completed = await panel(async () => current, async () => {}, {state:'done', message:'업데이트 완료'});
    completed.updateNow.onclick(); await settle();
    assert.equal(completed.updates.hidden, false);
    completed.runTimers();
    assert.equal(completed.updates.hidden, true, 'Successful message must disappear');
    assert(completed.updateNow.title.includes('업데이트 완료'), 'Details remain in tooltip');

    const blocked = await panel(async () => ({kind:'dirty', behind:1, dirty:true, canUpdate:false}),
        () => { throw new Error('Must not install over local changes'); });
    assert.equal(blocked.updateNow.disabled, false);
    blocked.updateNow.onclick(); await settle();
    assert.equal(blocked.updates.hidden, false);
    assert(blocked.updateText.textContent.includes('로컬 수정'));
    blocked.runTimers(); assert.equal(blocked.updates.hidden, false, 'Errors remain visible');

    // A finished update is old news once the remote has moved on; next to a new problem it reads as "blocked, update done".
    for (const kind of ['dirty', 'diverged', 'behind']) {
        const state = {kind, behind:1, dirty:kind === 'dirty', canUpdate:false};
        const stale = await panel(async () => state, async () => {}, {state:'done', message:'업데이트 완료', log:'old.log'});
        stale.updateNow.onclick(); await settle();
        assert(!stale.updateText.textContent.includes('업데이트 완료'), kind + ': earlier success must not be shown');
        assert(!stale.updateNow.title.includes('old.log'), kind + ': earlier log must not be shown');
        const broken = await panel(async () => state, async () => {}, {state:'failed', message:'Git 갱신에 실패했습니다', log:'old.log'});
        assert(broken.updateNow.title.includes('Git 갱신에 실패했습니다'), kind + ': earlier failure stays visible');
    }

    const ready = await panel(async () => ({kind:'behind', behind:1, dirty:false, canUpdate:true}),
        async () => ({state:'waiting', message:'작업을 저장하고 Illustrator를 종료하면 업데이트합니다.'}));
    ready.updateNow.onclick();
    assert.equal(ready.updateNow.disabled, true, 'Ignore duplicate clicks while scheduling');
    await settle();
    assert.equal(ready.updates.hidden, false);
    assert(ready.updateText.textContent.includes('Illustrator를 종료'));

    const retryAhead = await panel(async () => ({kind: 'ahead', behind:0, dirty:false, canUpdate:false}), async () => ({state: 'waiting', message: 'job'}), {state: 'failed', message: 'job'});
    assert(retryAhead.updateNow.title.includes('설치 재시도'), '설치 재시도');

    const failed = await panel(async () => ({kind:'behind', behind:1, dirty:false, canUpdate:true}),
        async () => { throw new Error('Terminal launch failed'); });
    failed.updateNow.onclick(); await settle();
    assert.equal(failed.updates.hidden, false, 'Launch errors must be visible after clicking');
    assert(failed.updateText.textContent.includes('Terminal launch failed'));

    // Settings must survive losing localStorage (temp cleanup, a new Illustrator version): they live in a file.
    const old = await panel(async () => current, async () => {}, null, {'sp.root':'"/scripts"', 'sp.favs':'["/scripts/a.jsx"]'});
    assert.deepEqual(JSON.parse(fs.readFileSync(settingsFile, 'utf8')).favs, ['/scripts/a.jsx'], 'Values only in the old storage must move into the file');
    old.theme.onclick();
    const wiped = await panel(async () => current, async () => {}, null, {});
    assert(wiped.calls.includes('spListScripts("/scripts")'), 'Folder must come back from the file');
    const kept = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
    assert.deepEqual(kept.favs, ['/scripts/a.jsx']); assert.equal(kept.root, '/scripts'); assert.equal(kept.theme, 'light');

    // 볼륨을 옮겨 파일 이름이 NFC에서 NFD로 바뀌어도 즐겨찾기와 펼친 폴더가 남아야 한다.
    const a = '/scripts/06_도형/파선.jsx', b = '/scripts/06_도형/화살표.jsx', c = '/scripts/06_도형/표.jsx';
    const nfd = text => text.normalize('NFD');
    const listing = [a, b, c].map(p => nfd(['F', p, '06_도형', p.split('/').pop()].join('\t'))).join('\n');
    fs.writeFileSync(settingsFile, JSON.stringify({root:'/scripts', favs:[a, b, nfd(a)], open:{'06_도형':false, [nfd('06_도형')]:true}}));
    const favNames = ui => ui.favs.querySelectorAll('.name').map(n => n.textContent);
    const first = await panel(async () => current, async () => {}, null, {}, listing);
    const second = await panel(async () => current, async () => {}, null, {}, listing);
    assert.deepEqual(favNames(first), ['파선', '화살표'], 'NFC로 저장한 즐겨찾기를 NFD 목록에서 찾고, 겹친 항목은 하나만');
    assert.equal(first.list.querySelector('.folderRow')['aria-expanded'], 'true');
    // 정식판과 Beta의 패널이 함께 열려 있어도 서로의 즐겨찾기를 지우지 않는다.
    first.list.querySelectorAll('.star')[2].onclick();
    second.list.querySelectorAll('.star')[0].onclick();
    assert.deepEqual(JSON.parse(fs.readFileSync(settingsFile, 'utf8')).favs, [b, c]);
    assert.deepEqual(favNames(second), ['화살표', '표']);
    assert.equal(second.list.querySelectorAll('.star')[2]['aria-pressed'], 'true');
    first.favs.querySelectorAll('.gripButton')[0].onkeydown({key:'ArrowDown', preventDefault(){}});
    assert.deepEqual(favNames(first), ['화살표', '표'], '다른 창에서 바뀐 목록은 옮기기 전에 새로 보여 준다');

    let finishCheck;
    const pending = await panel(() => new Promise(resolve => { finishCheck = resolve; }),
        () => { throw new Error('이전 폴더의 확인 결과로 설치하면 안 됨'); });
    pending.pick.onclick(); await settle();
    finishCheck({kind:'behind', behind:1, canUpdate:true}); await settle();
    assert(!pending.updateNow.className.includes('attention'));
    assert.equal(pending.updateNow.disabled, false);
    assert(pending.updateNow.title.includes('폴더를 변경'));

    console.log('PASS: error click/retry, recovery, local edits blocked, scheduling notice, launch error, settings file');
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(() => fs.rmSync(home, {recursive:true, force:true}));
