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
    var bulbLabels = ["1 · 꺼짐", "2 · 꺼짐", "3 · 켜짐", "4 · 켜짐"];
    var switchViews = ["15°", "30°", "45°"];
    var bulbs = numberedArt("전구", bulbLabels.length);
    var switches = numberedArt("스위치", 2 * 2 * switchViews.length);

    function numberedArt(name, count) {
        var first = files.length;
        for (var i = 1; i <= count; i++) files.push(name + " " + i + ".svg");
        return {name: name, first: first, count: count, selected: 0};
    }

    // 저장된 그림 번호를 유지하도록 files 끝에 추가하고 해당 과목에 번호를 등록한다.
    function catalog(name, labels) {
        var series = numberedArt(name, labels.length);
        series.labels = labels;
        return series;
    }
    var subjects = [
        {name: "물리학", items: [1, 4, 5, 6], series: [bulbs, switches]},
        {name: "화학", items: [2]},
        {name: "생명과학", items: [0, 3]},
        {name: "지구과학", items: []},
        {name: "기타", items: []},
        {name: "3D 실험", items: [], series: [
            catalog("전극과 뚜껑", ["막대 정면", "막대 위 15°", "막대 위 30°", "판 정면", "판 위 15°", "판 위 30°"]),
            catalog("낱개 전극", ["막대 정면", "막대 위 15°", "판 정면", "판 위 15°"]),
            catalog("시험관대", ["2구 정면", "2구 위 15°", "2구 사선", "3구 정면", "3구 위 15°", "3구 사선"]),
            catalog("스포이트", ["정면", "위 20°", "위 40°"]),
            catalog("프리즘", ["위 15° 사선", "위 30° 사선", "위 45°", "정면", "윗면", "위 60°"]),
            catalog("분광 장치", ["전체 위 15°", "전체 사선", "전체 위 60°", "방전관 정면", "방전관 사선", "방전관 위 45°"]),
            catalog("규산염", ["단사슬", "단사슬 두 줄", "단사슬 세로", "복사슬 12개", "복사슬 14개", "세로 복사슬 · 면", "판상 세로", "판상 가로", "판상 · 면", "세로 단사슬 · 면", "독립형"])
        ]},
        {name: "3D 기기", items: [], series: [
            catalog("검류계", ["오른쪽 0점", "왼쪽 0점", "정면 0점", "왼쪽 편향", "오른쪽 편향", "정면 오른쪽 편향"]),
            catalog("전원 장치", ["정면", "위 15°", "사선"]),
            catalog("다이오드", ["정면", "위 15°", "위 35°"]),
            catalog("발광 다이오드", ["정면", "위 15°", "위 35°"]),
            catalog("집적 회로", ["위 20°", "위 40°", "윗면", "칩 노출 사선", "칩 노출 정면", "기판 위 30°", "기판 위 65°"]),
            catalog("자동차", ["옆면", "윗면", "사선"]),
            catalog("충돌 수레", ["옆면", "위 15°", "사선"]),
            catalog("시험관", ["표준 위 8°", "중형 위 23°", "확대 위 8°", "중형 위 13°"]),
            catalog("규산염 결합", ["공유 산소 정면", "공유 산소 사선", "공유 산소 위쪽"])
        ]}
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
    // 전구 번호와 스위치 조합은 기존 그림 번호로 각각 유지한다.
    try {
        var numbers = app.preferences.getStringPreference(PREF_KEY + "/numbers").split("|");
        if (numbers.length === 3 && numbers[0] === "v1") {
            restoreNumber(bulbs, numbers[1]);
            restoreNumber(switches, numbers[2]);
        }
    } catch (e) {}
    function restoreNumber(series, value) {
        if (/^\d+$/.test(value) && Number(value) < series.count) series.selected = Number(value);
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
    tabs.minimumSize.width = 476;
    tabs.alignChildren = ["fill", "top"];
    var initialTab;
    for (var i = 0; i < subjects.length; i++) {
        var subject = subjects[i];
        var page = tabs.add("tab", undefined, subject.name);
        page.orientation = subject.series ? "column" : "row";
        page.alignChildren = subject.series ? ["fill", "center"] : ["left", "center"];
        page.choices = [];
        page.artIndex = subject.items.length ? subject.items[0] : (subject.series ? subject.series[0].first : -1);
        var singles = subject.series && subject.items.length ? page.add("group") : page;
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

    // 새 3D SVG의 중성 회색을 인쇄용 문서에서 검정 분판으로 유지한다.
    function blackPlate(group) {
        function convert(color) {
            if (color.typename === "GradientColor") {
                var stops = color.gradient.gradientStops;
                for (var j = 0; j < stops.length; j++) stops[j].color = convert(stops[j].color);
                return color;
            }
            if (color.typename !== "CMYKColor" || !(color.cyan || color.magenta || color.yellow)) return color;
            var rgb = app.convertSampleColor(ImageColorSpace.CMYK,
                [color.cyan, color.magenta, color.yellow, color.black], ImageColorSpace.RGB,
                ColorConvertPurpose.defaultpurpose);
            var k = new CMYKColor();
            k.cyan = k.magenta = k.yellow = 0;
            k.black = Math.max(0, Math.min(100, Math.round(100 - rgb[1] / 2.55)));
            return k;
        }
        var items = group.typename === "CompoundPathItem" ? group.pathItems : group.pageItems;
        for (var i = 0; i < items.length; i++) {
            var item = items[i];
            if (item.typename === "GroupItem" || item.typename === "CompoundPathItem") {
                blackPlate(item);
            } else if (item.typename === "PathItem") {
                if (item.filled) item.fillColor = convert(item.fillColor);
                if (item.stroked) item.strokeColor = convert(item.strokeColor);
            }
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
                if (index >= 23 && doc.documentColorSpace === DocumentColorSpace.CMYK) blackPlate(art);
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
        if (selected >= 0 && selected < series.count) series.selected = selected;
        var row = page.add("group");
        var choice = addChoice(page, row, series.name, series.first + series.selected);
        choice.preferredSize.width = series.labels ? 120 : 72;
        function update(number) {
            series.selected = number;
            choice.artIndex = series.first + series.selected;
            if (choice.value) choice.onClick();
        }
        if (series === switches) {
            choice.alignment = ["left", "top"];
            choice.artControls = addSwitchControls(row, series.selected, update);
        } else {
            var list = row.add("dropdownlist", undefined, series.labels || bulbLabels);
            list.alignment = ["fill", "center"];
            list.selection = list.items[series.selected];
            choice.artControls = list;
            list.onChange = function () { if (list.selection) update(list.selection.index); };
        }
    }
    function addSwitchControls(row, number, update) {
        // SVG 순서: 종류마다 열림·닫힘, 각 상태마다 15°·30°·45°.
        var views = switchViews.length;
        var group = row.add("group");
        group.orientation = "column";
        group.alignment = ["fill", "top"];
        group.alignChildren = ["fill", "center"];
        var models = group.add("group");
        var knife = models.add("radiobutton", undefined, "간이 나이프 스위치");
        var simple = models.add("radiobutton", undefined, "간이 스위치");
        var bottom = group.add("group");
        var states = bottom.add("group");
        var opened = states.add("radiobutton", undefined, "열림");
        var closed = states.add("radiobutton", undefined, "닫힘");
        bottom.add("statictext", undefined, "시점");
        var view = bottom.add("dropdownlist", undefined, switchViews);
        view.alignment = ["fill", "center"];
        simple.value = number >= 2 * views;
        knife.value = !simple.value;
        closed.value = Math.floor(number / views) % 2 === 1;
        opened.value = !closed.value;
        view.selection = view.items[number % views];
        function change() {
            if (!view.selection) return;
            update(((simple.value ? 2 : 0) + (closed.value ? 1 : 0)) * views + view.selection.index);
        }
        knife.onClick = simple.onClick = opened.onClick = closed.onClick = view.onChange = change;
        return group;
    }
    function showSubject() {
        var active = tabs.selection;
        if (!active) return;
        index = active.artIndex;
        // ScriptUI가 같은 행의 라디오 버튼만 묶으므로 탭 전체에서 하나만 선택한다.
        for (var k = 0; k < active.choices.length; k++) {
            var choice = active.choices[k];
            choice.value = choice.artIndex === index;
            if (choice.artControls) choice.artControls.enabled = choice.value;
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
