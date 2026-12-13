// 입력창 사이 탭 이동 (00_세팅/ui_tab_helper.jsxinc). 파일이 없어도 스크립트는 동작한다
try { $.evalFile(new File(new File($.fileName).parent.parent.fsName + "/00_세팅/ui_tab_helper.jsxinc")); } catch (e) {}
// 마지막 실행 스크립트 기록 → 12_기타/마지막 실행 반복.jsx(F4)가 다시 실행
try {
    var __memo = new File(Folder.temp + "/illu_last_script.txt");
    __memo.encoding = "UTF-8";
    __memo.open("w");
    __memo.write($.fileName);
    __memo.close();
} catch (e) {}

(function () {
    if (!app.documents.length) return alert("그림을 넣을 문서를 먼저 열어 주세요.");
    var doc = app.activeDocument, layer = doc.activeLayer;
    if (layer.locked || !layer.visible) return alert("편집할 수 있는 레이어를 선택해 주세요.");
    var center = doc.activeView.centerPoint;
    var folder = new File($.fileName).parent.fsName + "/완성 그림/";
    var files = ["헤모글로빈.ai", "인공 위성.svg", "비커.svg"];
    // 저장된 그림 번호를 유지하도록 files 끝에 추가하고 해당 과목에 번호를 등록한다.
    var subjects = [
        {name: "물리학", items: [1]},
        {name: "화학", items: [2]},
        {name: "생명과학", items: [0]},
        {name: "지구과학", items: []},
        {name: "기타", items: []}
    ];
    var PREF_KEY = "InsertFinishedArt/settings";
    var DEFAULT_SIZE = 20, MIN = 1, MAX = 300;
    var index = 0, size = DEFAULT_SIZE, scaleLines = true, art = null, loaded = -1;
    try {
        var saved = app.preferences.getStringPreference(PREF_KEY).split("|");
        if (saved.length === 4 && saved[0] === "v2" && /^\d+$/.test(saved[1]) &&
                Number(saved[1]) < files.length && /^[01]$/.test(saved[3]) &&
                Number(saved[2]) >= MIN && Number(saved[2]) <= MAX) {
            index = Number(saved[1]);
            size = Math.round(Number(saved[2]) * 10) / 10;
            scaleLines = saved[3] === "1";
        }
    } catch (e) {}

    var win = new Window("dialog", "완성 그림 삽입");
    win.alignChildren = "fill";
    var tabs = win.add("group");
    var holder = win.add("group");
    holder.orientation = "stack";
    holder.alignChildren = ["left", "top"];
    var pages = [], current = 0;
    for (var i = 0; i < subjects.length; i++) {
        var subject = subjects[i];
        var tab = tabs.add("radiobutton", undefined, subject.name);
        tab.subjectIndex = i;
        tab.onClick = selectSubject;
        var page = holder.add("group");
        pages.push(page);
        page.artIndex = subject.items.length ? subject.items[0] : -1;
        if (!subject.items.length) page.add("statictext", undefined, "등록된 그림이 없습니다.");
        for (var j = 0; j < subject.items.length; j++) {
            var id = subject.items[j];
            var choice = page.add("radiobutton", undefined, files[id].split(".")[0]);
            choice.artIndex = id;
            choice.onClick = selectArt;
            if (id === index) {
                current = i;
                page.artIndex = id;
            }
        }
    }
    tabs.children[current].value = true;
    var row = win.add("group");
    var label = row.add("statictext", undefined, "크기");
    var input = row.add("edittext", undefined, String(size));
    input.preferredSize.width = 54;
    var bar = row.add("scrollbar", undefined, size, MIN, MAX);
    bar.preferredSize.width = 118;
    bar.stepdelta = 0.1;
    bar.jumpdelta = 1;
    label.helpTip = input.helpTip = bar.helpTip = "가로 길이(mm) · 비율 유지";
    var reset = row.add("button", undefined, "R");
    reset.preferredSize.width = 34;
    reset.helpTip = "처음 값으로 되돌리기";
    var lineCheck = win.add("checkbox", undefined, "선과 효과 크기 조절");
    lineCheck.value = scaleLines;
    var footer = win.add("group");
    var preview = footer.add("checkbox", undefined, "미리보기");
    preview.value = true;
    footer.add("group").alignment = ["fill", "center"];
    var ok = footer.add("button", undefined, "확인");
    footer.add("button", undefined, "취소", {name: "cancel"});
    win.defaultElement = null;

    function clearArt() {
        if (art) art.remove();
        art = null;
        loaded = -1;
    }

    // 헤모글로빈 AI를 가져오면 빈 여백까지 포함하는 대지 마스크가 중첩된다.
    function removePageMasks(group, width, height) {
        if (group.clipped && group.pathItems.length) {
            var mask = group.pathItems[0];
            if (mask.clipping && mask.pathPoints.length === 4 &&
                    Math.abs(mask.width - width) < 0.01 && Math.abs(mask.height - height) < 0.01) {
                group.clipped = false;
                mask.remove();
            }
        }
        for (var i = 0; i < group.groupItems.length; i++) {
            var child = group.groupItems[i];
            if (child.width >= width - 0.01) removePageMasks(child, width, height);
        }
    }

    function draw() {
        if (index < 0) return false;
        try {
            if (loaded !== index) {
                clearArt();
                var file = new File(folder + files[index]);
                if (!file.exists) throw new Error("그림 파일을 찾을 수 없습니다.\n" + file.fsName);
                art = doc.groupItems.createFromFile(file);
                if (index === 0) removePageMasks(art, art.width, art.height);
                art.name = files[index].split(".")[0];
                loaded = index;
            }
            if (!(art.width > 0)) throw new Error("그림의 너비를 확인할 수 없습니다.");
            var scale = size * 72 / 25.4 / art.width * 100;
            if (Math.abs(scale - 100) > 0.001) {
                art.resize(scale, scale, true, true, true, true, lineCheck.value ? scale : 100, Transformation.CENTER);
            }
            art.position = [center[0] - art.width / 2, center[1] + art.height / 2];
            app.redraw();
            return true;
        } catch (err) {
            clearArt();
            app.redraw();
            alert(files[index] + "\n" + err);
            return false;
        }
    }

    function refresh() {
        if (index >= 0 && preview.value) draw();
        else { clearArt(); app.redraw(); }
    }
    function setSize(value) {
        var previous = size;
        if (isFinite(value)) size = Math.max(MIN, Math.min(MAX, Math.round(value * 10) / 10));
        input.text = String(size);
        bar.value = size;
        if (previous !== size && preview.value) draw();
    }
    function showSubject() {
        for (var n = 0; n < pages.length; n++) pages[n].visible = n === current;
        var active = pages[current];
        index = active.artIndex;
        for (var k = 0; k < subjects[current].items.length; k++) {
            active.children[k].value = active.children[k].artIndex === index;
        }
        row.enabled = lineCheck.enabled = ok.enabled = index >= 0;
        refresh();
    }
    function selectSubject() {
        current = this.subjectIndex;
        showSubject();
    }
    function selectArt() {
        index = this.artIndex;
        pages[current].artIndex = index;
        refresh();
    }
    input.onChange = function () { setSize(/\S/.test(input.text) ? Number(input.text) : size); };
    bar.onChanging = bar.onChange = function () { setSize(bar.value); };
    reset.onClick = function () { setSize(DEFAULT_SIZE); };
    lineCheck.onClick = function () {
        // 이미 배율이 적용된 선도 원본 두께를 기준으로 다시 계산한다.
        clearArt();
        refresh();
    };
    preview.onClick = refresh;
    ok.onClick = function () {
        input.onChange();
        if (art || draw()) win.close(1);
    };
    win.onShow = showSubject;
    if (typeof bindPageScroll === "function") bindPageScroll(win, holder);
    if (typeof bindTabOrder === "function") bindTabOrder(win);
    var confirmed = false;
    try {
        confirmed = win.show() === 1;
        if (confirmed) {
            doc.selection = null;
            art.selected = true;
            try { app.preferences.setStringPreference(PREF_KEY, ["v2", index, size, lineCheck.value ? 1 : 0].join("|")); } catch (e) {}
        }
    } finally {
        if (!confirmed && art) { clearArt(); app.redraw(); }
    }
})();
