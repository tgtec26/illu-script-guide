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
    var files = ["헤모글로빈.ai", "인공 위성.svg", "비커.svg", "콜라겐.svg", "꼬마 전구.svg", "전지.svg", "악어 집게.svg"];
    // 저장된 그림 번호는 전구 1~4가 7~10, 스위치 1~12가 11~22다.
    var bulbs = numberedArt("전구", ["1 · 꺼짐", "2 · 꺼짐", "3 · 켜짐", "4 · 켜짐"]);
    var switchLabels = [];
    for (var n = 0; n < 12; n++) {
        var kind = n < 6 ? "간이 나이프 스위치" : "간이 스위치";
        var state = n % 6 < 3 ? "열림" : "닫힘";
        switchLabels.push([n + 1, kind, state, (n % 3 + 1) * 15 + "°"].join(" · "));
    }
    var switches = numberedArt("스위치", switchLabels);

    function numberedArt(name, labels) {
        var first = files.length;
        for (var i = 1; i <= labels.length; i++) files.push(name + " " + i + ".svg");
        return {name: name, first: first, labels: labels, selected: 0};
    }

    // 저장된 그림 번호를 유지하도록 files 끝에 추가하고 해당 과목에 번호를 등록한다.
    var subjects = [
        {name: "물리학", items: [1, 4, 5, 6], series: [bulbs, switches]},
        {name: "화학", items: [2]},
        {name: "생명과학", items: [0, 3]},
        {name: "지구과학", items: []},
        {name: "기타", items: []}
    ];
    var PREF_KEY = "InsertFinishedArt/settings";
    var DEFAULT_SIZE = 20, MIN = 1, MAX = 300;
    var MM = 72 / 25.4, LIMIT = 300, offset = [0, 0];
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
    // 다른 그림을 확인한 뒤에도 두 목록에서 마지막으로 고른 번호를 유지한다.
    try {
        var numbers = app.preferences.getStringPreference(PREF_KEY + "/numbers").split("|");
        if (numbers.length === 3 && numbers[0] === "v1") {
            restoreNumber(bulbs, numbers[1]);
            restoreNumber(switches, numbers[2]);
        }
    } catch (e) {}
    function restoreNumber(series, value) {
        if (/^\d+$/.test(value) && Number(value) < series.labels.length) series.selected = Number(value);
    }
    // 기존 v2 그림·크기 설정과 독립적으로 저장한다. 선택이 없으면 화면 가운데에서 시작한다.
    if (doc.selection && doc.selection.length) {
        try {
            var pos = app.preferences.getStringPreference(PREF_KEY + "/position").split("|");
            if (pos.length === 3 && pos[0] === "v1") {
                for (var axis = 0; axis < 2; axis++) {
                    var value = Number(pos[axis + 1]);
                    if (Math.abs(value) <= LIMIT && value * 2 === Math.round(value * 2)) offset[axis] = value;
                }
            }
        } catch (e) {}
    }

    var win = new Window("dialog", "완성 그림 삽입");
    win.alignChildren = "fill";
    var tabs = win.add("tabbedpanel");
    tabs.minimumSize.width = 360; // 가장 짧은 페이지에서도 다섯 과목 이름이 한 줄에 들어가도록 한다.
    tabs.alignChildren = ["fill", "top"];
    var initialTab;
    for (var i = 0; i < subjects.length; i++) {
        var subject = subjects[i];
        var page = tabs.add("tab", undefined, subject.name);
        page.orientation = subject.series ? "column" : "row";
        page.alignChildren = subject.series ? ["fill", "center"] : ["left", "center"];
        page.choices = [];
        page.artIndex = subject.items.length ? subject.items[0] : -1;
        var singles = subject.series ? page.add("group") : page;
        for (var j = 0; j < subject.items.length; j++) {
            var id = subject.items[j];
            addChoice(page, singles, files[id].split(".")[0], id);
        }
        if (subject.series) {
            for (j = 0; j < subject.series.length; j++) addNumberChoice(page, subject.series[j]);
        }
        if (!page.choices.length) page.add("statictext", undefined, "등록된 그림이 없습니다.");
    }
    tabs.selection = initialTab;
    var width = numberRow(win, "크기", "가로 길이(mm) · 비율 유지", size, MIN, MAX, 0.1, DEFAULT_SIZE, function (v) {
        size = v;
        if (preview.value) draw();
    });
    var lineCheck = win.add("checkbox", undefined, "선과 효과 크기 조절");
    lineCheck.value = scaleLines;
    var position = win.add("panel", undefined, "위치");
    position.alignChildren = "fill";
    var horizontal = positionRow(0, "가로", "가로 이동(mm) · 오른쪽 +");
    var vertical = positionRow(1, "세로", "세로 이동(mm) · 위쪽 +");
    var footer = win.add("group");
    var preview = footer.add("checkbox", undefined, "미리보기");
    preview.value = true;
    footer.add("group").alignment = ["fill", "center"];
    var ok = footer.add("button", undefined, "확인");
    footer.add("button", undefined, "취소", {name: "cancel"});
    win.defaultElement = null;

    function numberRow(parent, title, tip, value, min, max, step, first, change) {
        var row = parent.add("group");
        var label = row.add("statictext", undefined, title);
        var input = row.add("edittext", undefined, String(value));
        input.preferredSize.width = min < 0 ? 60 : 54;
        var bar = row.add("scrollbar", undefined, value, min, max);
        bar.preferredSize.width = 118;
        bar.stepdelta = step;
        bar.jumpdelta = step * 10;
        label.helpTip = input.helpTip = bar.helpTip = tip;
        var reset = row.add("button", undefined, "R");
        reset.preferredSize.width = 34;
        reset.helpTip = "처음 값으로 되돌리기";
        function commit(v) {
            var before = value;
            if (isFinite(v)) {
                var rounded = Math.round(v * (1 / bar.stepdelta)) * bar.stepdelta;
                value = Math.max(bar.minvalue, Math.min(bar.maxvalue, Number(rounded.toFixed(6))));
            }
            input.text = String(value);
            bar.value = value;
            if (before !== value) change(value);
        }
        input.onChange = function () { commit(/\S/.test(input.text) ? Number(input.text) : value); };
        bar.onChanging = bar.onChange = function () { commit(bar.value); };
        reset.onClick = function () { commit(first); };
        return {row: row, input: input};
    }

    function positionRow(axis, title, tip) {
        return numberRow(position, title, tip, offset[axis], -LIMIT, LIMIT, 0.5, 0, function (v) {
            var delta = (v - offset[axis]) * MM;
            offset[axis] = v;
            if (art) {
                art.translate(axis === 0 ? delta : 0, axis === 1 ? delta : 0);
                app.redraw();
            }
        });
    }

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
            var scale = size * MM / art.width * 100;
            if (Math.abs(scale - 100) > 0.001) {
                art.resize(scale, scale, true, true, true, true, lineCheck.value ? scale : 100, Transformation.CENTER);
            }
            art.position = [center[0] + offset[0] * MM - art.width / 2, center[1] + offset[1] * MM + art.height / 2];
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
    function addChoice(page, row, name, id) {
        var choice = row.add("radiobutton", undefined, name);
        choice.artIndex = id;
        choice.onClick = function () {
            page.artIndex = choice.artIndex;
            showSubject();
        };
        page.choices.push(choice);
        if (index === id) {
            initialTab = page;
            page.artIndex = id;
        }
        return choice;
    }
    function addNumberChoice(page, series) {
        // 기존 v2 설정만 있을 때에도 실제로 선택한 그림 번호가 우선한다.
        var selected = index - series.first;
        if (selected >= 0 && selected < series.labels.length) series.selected = selected;
        var row = page.add("group");
        var choice = addChoice(page, row, series.name, series.first + series.selected);
        choice.preferredSize.width = 72;
        var list = row.add("dropdownlist", undefined, series.labels);
        list.alignment = ["fill", "center"];
        list.selection = list.items[series.selected];
        choice.list = list;
        list.onChange = function () {
            if (!list.selection) return;
            series.selected = list.selection.index;
            choice.artIndex = series.first + series.selected;
            if (choice.value) choice.onClick();
        };
    }
    function showSubject() {
        var active = tabs.selection;
        if (!active) return;
        index = active.artIndex;
        // ScriptUI가 같은 행의 라디오 버튼만 묶으므로 탭 전체에서 하나만 선택한다.
        for (var k = 0; k < active.choices.length; k++) {
            var choice = active.choices[k];
            choice.value = choice.artIndex === index;
            if (choice.list) choice.list.enabled = choice.value;
        }
        width.row.enabled = position.enabled = lineCheck.enabled = ok.enabled = index >= 0;
        refresh();
    }
    tabs.onChange = showSubject;
    lineCheck.onClick = function () {
        // 이미 배율이 적용된 선도 원본 두께를 기준으로 다시 계산한다.
        clearArt();
        refresh();
    };
    preview.onClick = refresh;
    ok.onClick = function () {
        width.input.onChange();
        horizontal.input.onChange();
        vertical.input.onChange();
        if (art || draw()) win.close(1);
    };
    win.onShow = showSubject;
    if (typeof bindTabOrder === "function") bindTabOrder(win);
    var confirmed = false;
    try {
        confirmed = win.show() === 1;
        if (confirmed) {
            doc.selection = null;
            art.selected = true;
            try { app.preferences.setStringPreference(PREF_KEY, ["v2", index, size, lineCheck.value ? 1 : 0].join("|")); } catch (e) {}
            try { app.preferences.setStringPreference(PREF_KEY + "/numbers", ["v1", bulbs.selected, switches.selected].join("|")); } catch (e) {}
            try { app.preferences.setStringPreference(PREF_KEY + "/position", ["v1", offset[0], offset[1]].join("|")); } catch (e) {}
        }
    } finally {
        if (!confirmed && art) { clearArt(); app.redraw(); }
    }
})();
