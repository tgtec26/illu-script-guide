const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cp = require('child_process');
const {createUpdater} = require('../tools/script-panel/updater');
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'panel-update-'));
function git(cwd, ...args) { return cp.execFileSync('git', args, {cwd, encoding:'utf8', stdio:['ignore','pipe','pipe']}).trim(); }
function commit(dir, name) { fs.writeFileSync(path.join(dir, name), name); git(dir,'add',name); git(dir,'-c','user.name=fixture','-c','user.email=fixture@example.test','commit','-m',name); }
(async function () {
    // Only the main executable keeps the macOS updater waiting, not Adobe helper apps.
    const workerSource = fs.readFileSync(path.join(__dirname, '../tools/script-panel/update-after-close.command'), 'utf8');
    const match = workerSource.match(/grep -qE '([^']+)'/);
    assert(match, 'macOS process filter must exist');
    const processPattern = match[1];
    function matchesProcess(command) {
        return cp.spawnSync('/usr/bin/grep', ['-qE', processPattern], {input: command + '\n'}).status === 0;
    }
    if (process.platform !== 'win32') { // /usr/bin/grep is not there on Windows
    assert(matchesProcess('/Applications/Adobe Illustrator 2026/Adobe Illustrator.app/Contents/MacOS/Adobe Illustrator'));
    assert(!matchesProcess('/Applications/Adobe Illustrator 2026/Adobe Illustrator.app/Contents/MacOS/IllustratorDiagnosys.app/Contents/MacOS/IllustratorDiagnosys'));
    assert(!matchesProcess('/Applications/Adobe Illustrator 2026/Adobe Illustrator.app/Contents/MacOS/CEPHtmlEngine/CEPHtmlEngine.app/Contents/MacOS/CEPHtmlEngine'));
    }
    const panelSource = fs.readFileSync(path.join(__dirname, '../tools/script-panel/main.js'), 'utf8');
    assert(panelSource.includes('host("spQuitForUpdate")'), 'scheduled update must request a normal Illustrator quit');
    const remote = path.join(base,'remote.git'), local = path.join(base,'local with spaces'), peer = path.join(base,'peer');
    git(base,'init','--bare',remote);
    git(base,'clone',remote,local);
    git(local,'checkout','-b','main');
    fs.mkdirSync(path.join(local,'tools','script-panel'),{recursive:true});
    fs.writeFileSync(path.join(local,'setup-windows.ps1'),'# fixture');
    fs.writeFileSync(path.join(local,'setup-mac.command'),'# fixture');
    // The fixture's worker is a harmless probe: it only records, a little later, that it ran and with what.
    fs.writeFileSync(path.join(local,'tools','script-panel','update-after-close.ps1'),'param([string]$RepoDir,[string]$JobFile,[string]$Branch)\nStart-Sleep -Seconds 2\n[IO.File]::WriteAllText("$JobFile.launched","$RepoDir|$Branch")\n');
    git(local,'add','.'); commit(local,'first'); git(local,'push','-u','origin','main');
    git(base,'clone','-b','main',remote,peer);
    const updater = createUpdater(path.join(local,'tools','script-panel'),path.join(base,'state'));
    const link = path.join(base,'panel link');
    fs.symlinkSync(path.join(local,'tools','script-panel'),link,'junction');
    const linkedUpdater = createUpdater(link,path.join(base,'linked-state'));
    assert.equal((await linkedUpdater.check(local)).kind,'current');
    let state = await updater.check(local); assert.equal(state.kind,'current');
    fs.writeFileSync(path.join(local,'temporary.svg'),'keep');
    state = await updater.check(local); assert.equal(state.kind,'current'); assert.equal(state.canUpdate,false);
    fs.unlinkSync(path.join(local,'temporary.svg'));
    commit(peer,'remote'); git(peer,'push');
    state = await updater.check(local); assert.equal(state.kind,'behind'); assert.equal(state.behind,1); assert.equal(state.canUpdate,true);
    if (process.platform === 'win32') {
    // Real launch of the probe worker, from a process that exits at once: the worker must still run
    // (the panel dies with Illustrator) and get its arguments intact. No installed app or real updater is started.
    const launcher = 'require(process.argv[1]).createUpdater(process.argv[2],process.argv[3]).schedule(process.argv[4]).then(function(){process.exit(0);},function(e){console.error(e);process.exit(1);});';
    cp.execFileSync(process.execPath,['-e',launcher,require.resolve('../tools/script-panel/updater'),path.join(local,'tools','script-panel'),path.join(base,'state'),local],{stdio:'pipe'});
    const marker = path.join(base,'state','result.json.launched');
    for (let i = 0; i < 100 && !fs.existsSync(marker); i++) await new Promise(r=>setTimeout(r,200));
    assert.equal(fs.readFileSync(marker,'utf8'),fs.realpathSync(local) + '|main');
    await assert.rejects(updater.schedule(local));
    assert.equal(updater.readJob().state,'waiting');
    }
    // Untracked files do not block a fast-forward; git pull --ff-only refuses on a name clash.
    fs.writeFileSync(path.join(local,'unsaved.txt'),'keep');
    state = await updater.check(local); assert.equal(state.kind,'behind'); assert.equal(state.canUpdate,true);
    fs.unlinkSync(path.join(local,'unsaved.txt'));
    fs.writeFileSync(path.join(local,'first'),'edited');
    state = await updater.check(local); assert.equal(state.kind,'dirty'); assert.equal(state.canUpdate,false);
    git(local,'checkout','--','first');
    commit(local,'local'); state = await updater.check(local); assert.equal(state.kind,'diverged'); assert.equal(state.canUpdate,false);
    git(local,'-c','user.name=fixture','-c','user.email=fixture@example.test','pull','--no-rebase','--no-edit','-s','ours');
    state = await updater.check(local); assert.equal(state.kind,'ahead');
    fs.writeFileSync(path.join(local,'temporary.svg'),'keep');
    state = await updater.check(local); assert.equal(state.kind,'ahead'); assert.equal(state.canUpdate,false);
    fs.unlinkSync(path.join(local,'temporary.svg'));
    await assert.rejects(updater.check(peer),/다른|프로젝트/);
    git(local,'checkout','--detach'); await assert.rejects(updater.check(local));
    git(local,'checkout','main');
    git(local,'remote','set-url','origin',path.join(base,'missing'));
    await assert.rejects(updater.check(local));
    // Execute the real Windows worker against a disposable checkout and fake setup.
    if (process.platform === 'win32') {
        const workerRepo = path.join(base,'worker repo'); fs.mkdirSync(workerRepo);
        git(workerRepo,'init','-b','main');
        const setup = path.join(workerRepo,'setup-windows.ps1');
        fs.writeFileSync(setup,'Write-Output "fixture setup"\nexit 0\n'); commit(workerRepo,'seed'); git(workerRepo,'add','.');
        git(workerRepo,'-c','user.name=fixture','-c','user.email=fixture@example.test','commit','-m','setup');
        const workerRemote = path.join(base,'worker-remote.git'); git(base,'init','--bare',workerRemote);
        git(workerRepo,'remote','add','origin',workerRemote); git(workerRepo,'push','-u','origin','main');
        const worker = path.join(base,'worker.ps1');
        let source = fs.readFileSync(path.join(__dirname,'../tools/script-panel/update-after-close.ps1'),'utf8');
        // Never wait on or interact with a real Illustrator process in automated tests.
        assert(source.includes('CloseMainWindow()'), 'Windows worker must request a normal Illustrator quit');
        source = source.replace(/-Name Illustrator\b/g,'-Name IlluFixtureNotRunning');
        // Outside comments and messages, nothing may still name the real process.
        assert(!/Illustrator/.test(source.replace(/#.*$/gm,'').replace(/'[^']*'/g,'')), 'test worker must not reach a real Illustrator process');
        fs.writeFileSync(worker,source);
        const jobFile = path.join(base,'job.json');
        function runWorker(expected, branch='main') {
            fs.writeFileSync(jobFile,JSON.stringify({state:'waiting',message:'',log:path.join(base,'worker.log')}));
            let failed = false;
            try { cp.execFileSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',worker,'-RepoDir',workerRepo,'-JobFile',jobFile,'-Branch',branch],{timeout:20000,stdio:'pipe'}); } catch(e) { failed=true; if(expected==='done') throw new Error(String(e.stderr || e.stdout || e)); }
            const job = JSON.parse(fs.readFileSync(jobFile,'utf8'));
            assert.equal(job.state,expected); assert.equal(failed,expected==='failed');
        }
        runWorker('done');
        runWorker('failed','wrong-branch');
        fs.writeFileSync(path.join(workerRepo,'untracked.txt'),'keep'); runWorker('done');
        fs.unlinkSync(path.join(workerRepo,'untracked.txt'));
        fs.writeFileSync(path.join(workerRepo,'seed'),'edited'); runWorker('failed');
        git(workerRepo,'checkout','--','seed');
        fs.writeFileSync(setup,'exit 7\n'); git(workerRepo,'add','.'); git(workerRepo,'-c','user.name=fixture','-c','user.email=fixture@example.test','commit','-m','failing setup');
        runWorker('failed');
    }
    console.log('PASS: current, behind, dirty, diverged, ahead, junction path, different repo, detached, offline, Windows worker success/branch change/local edits/setup failure');
})().catch(e=>{console.error(e); process.exitCode=1;}).finally(()=>fs.rmSync(base,{recursive:true,force:true}));
