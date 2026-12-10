// 입력창 사이 탭 이동 (00_세팅/ui_tab_helper.jsxinc). 파일이 없어도 스크립트는 동작한다
try { $.evalFile(new File(new File($.fileName).parent.parent.fsName + "/00_세팅/ui_tab_helper.jsxinc")); } catch (e) {}
// 미리보기 라벨 겹침 풀기 (05_수학/math_label_helper.jsxinc). 파일이 없어도 스크립트는 동작한다
try { $.evalFile(new File(new File($.fileName).parent.fsName + "/math_label_helper.jsxinc")); } catch (e) {}
// 마지막 실행 스크립트 기록 → 12_기타/마지막 실행 반복.jsx(F4)가 다시 실행
try {
    var __memo = new File(Folder.temp + "/illu_last_script.txt");
    __memo.encoding = "UTF-8";
    __memo.open("w");
    __memo.write($.fileName);
    __memo.close();
} catch (e) {}
var SCRIPT_KEY = "HighGeometry";

// 고등학교 기하: 평면 도형(삼각형·원·각 그림), 3D 입체(기둥·뿔·원기둥·원뿔·구), 이차곡선(포물선·타원·쌍곡선)과 그 접선, 평면벡터, 공간도형(정사영·삼수선·두 평면이 이루는 각) 그림을 한 창의 탭으로 묶는다 (중학교 수학 묶음과 같은 구조).
// 고등학교 수학은 과목별 스크립트 다섯 개(공통수학·수학Ⅰ·수학Ⅱ·확률과 통계·기하)로 나뉘어 있고, 탭마다 저장 키는 예전 그대로다.
// 탭마다 필요한 선택이 다르고, 선택에 맞지 않는 탭은 흐리게 두고 툴팁에 이유를 적는다.
// 선 두께는 평가원 수능 그림 측정값에 맞춘 과학 기준(축 0.4pt, 메인 0.8pt, 보조 0.3pt)이다.
// 글자는 한글 Spoqa, 영문·숫자 GSMediumB1(변수는 GSMediItaC1), GSMediumB1에 없는 π·θ·√ 같은 기호는 HancomEQN.
(function() {
    if (app.documents.length === 0) { alert("문서를 열어주세요."); return; }

    var TAB_PREF_KEY = "HighGeometry/tab";   // 마지막에 쓴 탭. 각 탭의 옵션은 탭마다 따로 저장한다

    // 선택지가 적고 짧으면 드롭다운 대신 한 줄 라디오 (클릭 1번). 드롭다운의 selection.index 대신 .index, selection = n 대신 setRadioChoice
    function addRadioChoice(parent, items) {
        var g = parent.add("group");
        g.alignChildren = ["left", "center"];
        g.spacing = 12;
        g.radios = [];
        g.index = 0;
        for (var i = 0; i < items.length; i++) {
            var r = g.add("radiobutton", undefined, items[i]);
            r.onClick = (function(k) { return function() { g.index = k; if (g.onChange) g.onChange(); }; })(i);
            g.radios.push(r);
        }
        return g;
    }
    function setRadioChoice(g, n) {
        g.index = n;
        for (var i = 0; i < g.radios.length; i++) g.radios[i].value = (i === n);
    }

    // ==== 화살촉 (모든 탭 공통: 창 아래의 화살촉 모양·크기) ====
    // 작살형(평가원식)가 기본이다. 규격(길이·반폭·오목)은 registerHead로 등록하고, 모양·크기가 바뀌면 applyHeadStyle()이 등록된 규격을 다시 쓴다.
    // 규격의 length는 작살형(평가원식) 머리 길이로 보고, 모양은 아래 카탈로그를 같은 배율로 그린다. 선이 머리와 만나는 거리가 길이 − 오목이라
    // 오목을 고른 모양의 lineEnd에 맞춘다(삼각형 7.7, 꺾쇠 0.8, 제비꼬리 7, 작살형 9 — 작살형 길이 12.1 기준).
    var HEAD_EXAM = 3;
    var HEAD_SHAPES = ["삼각형", "꺾쇠 (열린 V)", "제비꼬리", "작살형 (평가원식)"];
    // 화살촉 4종류: 일러스트레이터 화살촉을 선 두께 1pt·100%로 확장해 잰 외곽(사용자가 준 SVG). 끝이 원점, 뒤쪽이 +y, 가로는 방향의 직각. 단위 pt.
    // 순서는 모양 목록(삼각형, 꺾쇠, 제비꼬리, 작살형)과 같다. length는 끝에서 가장 먼 점, lineEnd는 선이 머리 속에서 끝나는 끝에서의 거리다
    var HEAD_CATALOG = [
        {length: 8.6, lineEnd: 7.7, poly: [[0, 0], [4.95, 8.6], [-4.95, 8.6]]},
        {length: 8, lineEnd: 0.8, poly: [[0, 0], [4.8, 7.3], [4.84, 7.6], [4.8, 8], [4.45, 8], [4.1, 7.8], [0, 1.3], [-4.1, 7.8], [-4.45, 8], [-4.8, 8], [-4.84, 7.6], [-4.8, 7.3]]},
        {length: 9.9, lineEnd: 7, poly: [[0, 0], [4.1, 9.9], [0, 7.6], [-4.1, 9.9]]},
        {length: 12.1, lineEnd: 9, poly: [[0, 0], [1.4, 6.1], [3.7, 12], [0, 9.9], [-3.7, 12], [-1.4, 6.1]]}
    ];

    // 끝 tip, 방향 단위 벡터 d, 배율 k(카탈로그 1pt가 k)로 shape 모양의 점들
    function catalogPoints(shape, tip, d, k) {
        var n = [-d[1], d[0]];
        var poly = HEAD_CATALOG[shape].poly;
        var out = [];
        for (var i = 0; i < poly.length; i++) {
            out.push([tip[0] - d[0] * poly[i][1] * k + n[0] * poly[i][0] * k, tip[1] - d[1] * poly[i][1] * k + n[1] * poly[i][0] * k]);
        }
        return out;
    }
    var HEAD_PREF_KEY = "HighGeometry/head";
    var HEAD_SIZE_RANGE = [30, 300];
    var headStyle = {shape: HEAD_EXAM, size: 100};
    var headSpecs = [];
    loadHeadStyle();

    function registerHead(spec) {
        spec.base = {length: spec.length, halfWidth: spec.halfWidth, notch: spec.notch};
        headSpecs.push(spec);
        applyHeadSpec(spec);
        return spec;
    }

    function applyHeadSpec(spec) {
        var s = headStyle.size / 100;
        var b = spec.base;
        spec.length = b.length * s;
        spec.halfWidth = b.halfWidth * s;
        spec.notch = spec.length - HEAD_CATALOG[headStyle.shape].lineEnd * spec.length / HEAD_CATALOG[HEAD_EXAM].length;
    }

    function applyHeadStyle() {
        for (var i = 0; i < headSpecs.length; i++) applyHeadSpec(headSpecs[i]);
    }

    // 화살촉 점들 {points, closed}. 끝 tip, 방향 d, 규격 spec, 규격에 곱하는 배율 scale(없으면 1). 등록 안 한 규격은 늘 작살형(평가원식)다
    function headShapeFor(tip, d, spec, scale) {
        var k = spec.length * (scale === undefined ? 1 : scale) / HEAD_CATALOG[HEAD_EXAM].length;
        return {points: catalogPoints(spec.base ? headStyle.shape : HEAD_EXAM, tip, d, k), closed: true};
    }

    // 화살촉은 채운 닫힌 패스다
    function paintHead(path, closed, color) {
        path.stroked = false;
        path.filled = true;
        path.fillColor = color;
    }

    function loadHeadStyle() {
        var raw = "";
        try { raw = app.preferences.getStringPreference(HEAD_PREF_KEY); } catch (e) { return; }
        if (!raw) return;
        var p = String(raw).split("|");
        if (p[0] !== "v1" || p.length !== 3) return;
        var shape = parseInt(p[1], 10);
        var size = parseFloat(p[2]);
        if (shape >= 0 && shape < HEAD_SHAPES.length) headStyle.shape = shape;
        if (!isNaN(size) && size >= HEAD_SIZE_RANGE[0] && size <= HEAD_SIZE_RANGE[1]) headStyle.size = Math.round(size / 5) * 5;
    }

    function saveHeadStyle() {
        try { app.preferences.setStringPreference(HEAD_PREF_KEY, ["v1", headStyle.shape, headStyle.size].join("|")); } catch (e) {}
    }

    // 엔진 인터페이스: label / addRows(page)→오류문 또는 null (탭의 컨트롤을 만들고 미리보기 훅을 api에 단다) /
    // setPreview(on) / updatePreview() / clearPreview() / commit()→확정했으면 true
    // PDF에서 추출한 설치 서체는 BEDFGG+GSMediumB1처럼 접두사가 붙기도 한다.
    // 정식 이름을 우선하고 같은 서체의 접두사 버전을 찾은 뒤에만 대체한다.
    var textFontCache = {};
    function findRuleFont(names) {
        for (var i = 0; i < names.length; i++) {
            var name = names[i];
            if (textFontCache.hasOwnProperty(name)) {
                if (textFontCache[name] !== null) return textFontCache[name];
                continue;
            }
            try { textFontCache[name] = app.textFonts.getByName(name); return textFontCache[name]; } catch (e) {}
            var found = null;
            for (var j = 0; j < app.textFonts.length; j++) {
                var font = app.textFonts[j];
                if (font.name.replace(/^[A-Z]{6}\+/, "") === name) { found = font; break; }
            }
            textFontCache[name] = found;
            if (found !== null) return found;
        }
        return app.textFonts[0];
    }

    var engines = [makeGeometryEngine(), makeSolid3DEngine(), makeConicEngine(), makeConicTangentEngine(), makeVectorEngine(), makeSpaceEngine()];

    var win = new Window("dialog", "기하");
    win.orientation = "column";
    win.alignChildren = "fill";
    win.spacing = 4;
    win.margins = 12;

    // 탭 줄(tabbedpanel)은 탭 수만큼 폭을 차지해 창이 넓어진다. 선택 줄과 겹쳐 쌓은 페이지로 대신한다
    var holder;
    var pages = [];
    var tabBar;
    var radios = [];
    var tabList = null;
    tabBar = win.add("group");
    tabBar.alignChildren = ["left", "center"];
    tabBar.spacing = 12;
    holder = win.add("group");
    holder.orientation = "stack";
    holder.alignChildren = ["fill", "top"];
    for (var engineIndex = 0; engineIndex < engines.length; engineIndex++) {
        var page = holder.add("group");
        page.orientation = "column";
        page.alignChildren = "fill";
        page.spacing = 4;
        pages.push(page);
        if (tabList === null) radios.push(tabBar.add("radiobutton", undefined, engines[engineIndex].label));
        engines[engineIndex].error = engines[engineIndex].addRows(page);
        if (engines[engineIndex].error) {
            page.enabled = false;
            if (tabList === null) radios[engineIndex].helpTip = engines[engineIndex].error;
        }
    }

    // 화살촉 크기 (모든 탭 공통): 라벨 (단위): | 입력창 | 스크롤바 | R
    var headSizeGroup = win.add("group");
    headSizeGroup.alignChildren = ["left", "center"];
    headSizeGroup.add("statictext", undefined, "화살촉 크기 (%):").preferredSize.width = 100;
    var headSizeInput = headSizeGroup.add("edittext", undefined, String(headStyle.size));
    headSizeInput.characters = 6;
    headSizeInput.justify = "center";
    var headSizeBar = headSizeGroup.add("scrollbar", undefined, headStyle.size, HEAD_SIZE_RANGE[0], HEAD_SIZE_RANGE[1]);
    headSizeBar.stepdelta = 5;
    headSizeBar.jumpdelta = 50;
    headSizeBar.preferredSize.width = 196;
    var headSizeReset = headSizeGroup.add("button", undefined, "R");
    headSizeReset.preferredSize.width = 34;
    headSizeReset.helpTip = "처음 값으로 되돌리기";

    var footer = win.add("group");
    var previewCheck = footer.add("checkbox", undefined, "미리보기");
    previewCheck.value = true;
    var headShapeList = footer.add("dropdownlist", undefined, [HEAD_SHAPES[3], HEAD_SHAPES[2], HEAD_SHAPES[0], HEAD_SHAPES[1]]);
    headShapeList.selection = [2, 3, 1, 0][headStyle.shape];
    headShapeList.helpTip = "모든 탭의 화살촉 모양. 작살형이 평가원식(기본). 모두 일러스트레이터 화살촉을 측정한 모양";
    var footerSpacer = footer.add("group");
    footerSpacer.alignment = ["fill", "center"];
    // 입력창에서 엔터를 쳐도 실행되지 않도록 기본 버튼을 두지 않는다
    var okButton = footer.add("button", undefined, "확인");
    try { win.defaultElement = null; } catch (defaultError) {}
    var cancelButton = footer.add("button", undefined, "취소", {name: "cancel"});

    // 저장된 탭이 선택에 맞지 않으면 앞에서부터 가능한 탭을 연다
    var tabIndex = 0;
    try {
        var savedTab = parseInt(app.preferences.getStringPreference(TAB_PREF_KEY), 10);
        if (isFinite(savedTab) && savedTab >= 0 && savedTab < engines.length) tabIndex = savedTab;
    } catch (tabError) {}
    if (engines[tabIndex].error) {
        for (engineIndex = 0; engineIndex < engines.length; engineIndex++) {
            if (!engines[engineIndex].error) { tabIndex = engineIndex; break; }
        }
    }
    // 어느 탭도 선택에 맞지 않으면 여기서 끝낸다 — 꺼진 탭을 tabs.selection에 넣으면 ScriptUI가 유형 오류를 던진다
    if (engines[tabIndex].error) {
        var problems = [];
        for (engineIndex = 0; engineIndex < engines.length; engineIndex++) problems.push("[" + engines[engineIndex].label + "] " + engines[engineIndex].error);
        alert("선택이 어느 탭에도 맞지 않습니다.\n\n" + problems.join("\n"));
        return;
    }
    var engine = engines[tabIndex];
    if (tabList === null) radios[tabIndex].value = true;
    else tabList.selection = tabIndex;

    function selectTab(next) {
        if (next === tabIndex) return;
        if (engines[next].error) {
            if (tabList === null) { radios[next].value = false; radios[tabIndex].value = true; }
            else tabList.selection = tabIndex;
            alert(engines[next].error);
            return;
        }
        engine.clearPreview();
        pages[tabIndex].visible = false;
        tabIndex = next;
        pages[tabIndex].visible = true;
        engine = engines[tabIndex];
        engine.setPreview(previewCheck.value);
    }
    function radioHandler(index) { return function() { selectTab(index); }; }
    if (tabList === null) {
        for (engineIndex = 0; engineIndex < engines.length; engineIndex++) radios[engineIndex].onClick = radioHandler(engineIndex);
    } else {
        tabList.onChange = function() { if (tabList.selection !== null) selectTab(tabList.selection.index); };
    }
    // 페이지는 겹쳐 쌓여 가장 큰 페이지 크기로 잡힌다. 선택되지 않은 페이지는 창이 뜬 뒤(onShow)에 숨긴다.
    // 레이아웃 전에 layout()을 부르면 늘어난 크기가 굳어 창이 줄지 않는다
    function hideInactivePages() {
        for (var pageIndex = 0; pageIndex < pages.length; pageIndex++) pages[pageIndex].visible = pageIndex === tabIndex;
    }
    previewCheck.onClick = function() { engine.setPreview(previewCheck.value); };
    okButton.onClick = function() {
        if (!engine.commit()) return;
        saveHeadStyle();
        try { app.preferences.setStringPreference(TAB_PREF_KEY, String(tabIndex)); } catch (saveError) {}
        win.close(1);
    };
    cancelButton.onClick = function() { win.close(0); };

    // 화살촉 모양·크기: 등록된 규격을 다시 쓰고 지금 탭의 미리보기를 다시 그린다
    headShapeList.onChange = function() {
        if (!headShapeList.selection) return;
        headStyle.shape = [3, 2, 0, 1][headShapeList.selection.index];
        applyHeadStyle();
        engine.updatePreview();
    };
    function commitHeadSize(value) {
        // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
        var headStep = barStep(headSizeBar, 5);
        value = Math.min(HEAD_SIZE_RANGE[1], Math.max(HEAD_SIZE_RANGE[0], Math.round(Math.round(value / headStep) * headStep * 1000) / 1000));
        headSizeInput.text = String(value);
        try { headSizeBar.value = value; } catch (barError) {}
        if (value === headStyle.size) return;
        headStyle.size = value;
        applyHeadStyle();
        engine.updatePreview();
    }

    // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계를, 아니면 스크립트의 단계를 돌려준다
    function barStep(bar, step) {
        var s = bar ? Number(bar.stepdelta) : 0;
        return s > 0 ? s : step;
    }

    headSizeBar.onChanging = function() { commitHeadSize(headSizeBar.value); };
    headSizeBar.onChange = function() { commitHeadSize(headSizeBar.value); };
    headSizeReset.onClick = function() { commitHeadSize(100); };
    headSizeInput.onChange = function() {
        var value = parseFloat(String(headSizeInput.text).replace(",", "."));
        commitHeadSize(isNaN(value) ? headStyle.size : value);
    };

    // 초기 미리보기는 표시 시점(onShow)에 그려야 화면에 보인다
    win.onShow = function() { hideInactivePages(); engine.setPreview(previewCheck.value); };
    if (typeof bindTabOrder === "function") bindTabOrder(win);
    var result = win.show();
    if (result !== 1) engine.clearPreview();
    try { app.redraw(); } catch (redrawError) {}

    // 글자 자리를 잡을 때 쓰는 글상자 범위. HancomEQN 글상자는 기준선 아래로 글자 크기의 1.4배나 내려와(Spoqa 0.3배), 그대로 가운데를 맞추면
    // 글자가 위로 밀린다. 기호가 든 글자는 사본을 한글 서체로 바꿔 아래쪽을 잰다
    function textBounds(frame) {
        var b = frame.geometricBounds;
        if (!/[^\x00-\x7E˘ㄱ-ㆎ가-힣]/.test(frame.contents)) return b;
        var probe = frame.duplicate(), bottom = b[3];
        try {
            probe.textRange.characterAttributes.textFont = app.textFonts.getByName("SpoqaHanSansNeo-Regular");
            bottom = probe.geometricBounds[3];
        } catch (e) {}
        probe.remove();
        return [b[0], b[1], b[2], Math.max(b[3], bottom)];
    }

    // 음수 숫자(-2, -1/2, -π)를 점 위·아래에 둘 때는 빼기 기호를 빼고 숫자 가운데를 점에 맞춘다(평가원 그림).
    // 글자를 이만큼 가로로 옮기면 된다. 빼기를 지운 사본으로 숫자 너비를 재므로 서체·크기가 달라도 맞다
    function negativeNumberShift(frame, dir) {
        if (dir[0] !== 0 || dir[1] === 0) return 0;
        if (!/^[-−][0-9.π]/.test(frame.contents)) return 0;
        try {
            var full = frame.geometricBounds;
            var probe = frame.duplicate();
            probe.textRange.characters[0].remove();
            var rest = probe.geometricBounds;
            probe.remove();
            return -((full[2] - full[0]) - (rest[2] - rest[0])) / 2;
        } catch (e) { return 0; }
    }

    // ==== 이차곡선 ====
    // 이차곡선: 포물선 y²=4px(x²=4py), 타원 x²/a²+y²/b²=1, 쌍곡선 x²/a²-y²/b²=±1을 좌표평면에 그린다. 중심(꼭짓점)을 (m, n)으로 옮길 수 있다.
    // 초점 F·F′, 꼭짓점, 준선(포물선)·점근선(쌍곡선), 곡선 위의 점 P와 초점까지 선분(포물선은 준선까지 수선 PH), P에서의 접선을 고른다.
    // 계산은 주축이 가로인 표준형에서 하고 세로면 x·y를 바꾼다. 타원은 4점 베지어, 포물선은 정확한 이차 베지어, 쌍곡선은 에르미트 베지어.
    // 선 두께: 축·눈금 0.4pt, 곡선·접선 0.8pt, 초점까지 선분 0.4pt, 준선·점근선·수선 점선 0.3pt, 격자 0.3pt. 선택은 필요 없다.
    function makeConicEngine() {
        var api = {label: "이차곡선", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "HighMathConic/settings";
            var MM_TO_PT = 2.834645669;
            var POSITION_LIMIT_MM = 100;
            var LABEL_WIDTH = 100;
            var INPUT_WIDTH = 50;
            var SLIDER_WIDTH = 196;
            var RESET_BUTTON_WIDTH = 34;
            var KOR_FONT_NAME = "SpoqaHanSansNeo-Regular";
            var ENG_FONT_NAME = "GSMediumB1";
            var ITALIC_FONT_NAME = "GSMediItaC1";
            var EQN_FONT_NAME = "HancomEQN";   // GSMediumB1에 없는 기호(′, √ …)
            var ENG_BASELINE_PT = 0.5;
            var AXIS_PT = 0.4;
            var TICK_PT = 0.4;
            var MAIN_PT = 0.8;
            var THIN_PT = 0.4;
            var GUIDE_PT = 0.3;
            var GRID_PT = 0.3;
            var GRID_K = 30;
            var GUIDE_DASH = [2, 1.5];
            var TICK_MM = 1.2;
            var DOT_RADIUS_MM = 0.6;
            var LABEL_GAP_MM = 0.8;
            var ARROW = { length: 4.84, halfWidth: 1.573, notch: 1.24 };
            registerHead(ARROW);
            var KAPPA = 0.5522847498;   // 타원을 베지어 4개로
            var KINDS = ["포물선", "타원", "쌍곡선"];
            var DIRECTIONS = ["가로 (y²=4px, =1)", "세로 (x²=4py, =-1)"];
            // 저장 순서. applySettings()가 위에서 불리므로 여기서 선언한다
            var FLAG_KEYS = ["foci", "vertices", "equation", "guides", "coords", "point", "focalLines", "tangent", "grid", "numbers"];

            var doc = app.activeDocument;
            var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
            var layer = findEditableLayer();
            var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
            var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);
            var italicFont = findTextFont([ITALIC_FONT_NAME, ENG_FONT_NAME]);
            var eqnFont = findTextFont([EQN_FONT_NAME, ENG_FONT_NAME]);

            // 옵션
            var kind = 1;
            var direction = 0;
            var pValue = 1;
            var aValue = 3, bValue = 2;
            var mValue = 0, nValue = 0;
            var angle = 60;
            var opt = { foci: true, vertices: true, equation: true, guides: true, coords: false, point: false, focalLines: true, tangent: false,
                grid: false, numbers: true };
            var unitMm = 6;
            var fontPt = 8;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = {pValue: pValue, aValue: aValue, bValue: bValue, mValue: mValue, nValue: nValue, angle: angle,
                unitMm: unitMm, fontPt: fontPt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySettings();
            var LINE_DEFAULTS = {axis: AXIS_PT, tick: TICK_PT, graph: MAIN_PT, guide: GUIDE_PT, grid: GRID_PT, thin: THIN_PT};
            var LINE_KEYS = ["axis", "graph", "guide", "tick", "grid", "mark", "thin", "table", "edge"];
            loadLineWidths();

            var previewGroup = null;

            var win = page;   // 탭 페이지에 그대로 쌓는다

            var curvePanel = addPanel(win, "곡선");
            var kindRow = curvePanel.add("group");
            var kindList = addRadioChoice(kindRow, KINDS);
            setRadioChoice(kindList, kind);
            var directionList = kindRow.add("dropdownlist", undefined, DIRECTIONS);
            directionList.selection = direction;
            directionList.helpTip = "포물선: 가로 y²=4px, 세로 x²=4py. 쌍곡선: 가로 …=1, 세로 …=-1. 타원은 a, b 중 큰 쪽이 장축";
            var pControls = addValueRow(curvePanel, "p", "", pValue, -5, 5, 0.5, 1);
            var aControls = addValueRow(curvePanel, "a", "", aValue, 0.5, 10, 0.5, 1);
            var bControls = addValueRow(curvePanel, "b", "", bValue, 0.5, 10, 0.5, 1);
            var mControls = addValueRow(curvePanel, "중심 이동 m", "", mValue, -10, 10, 0.5, 1);
            var nControls = addValueRow(curvePanel, "중심 이동 n", "", nValue, -10, 10, 0.5, 1);

            var markPanel = addPanel(win, "표시");
            addCheckRow(markPanel, [["foci", "초점 F, F′"], ["vertices", "꼭짓점"], ["equation", "식 글자"]]);
            addCheckRow(markPanel, [["guides", "준선·점근선"], ["coords", "좌표 함께"], ["point", "곡선 위의 점 P"]]);
            addCheckRow(markPanel, [["focalLines", "P에서 초점까지"], ["tangent", "P에서의 접선"]]);
            var angleControls = addValueRow(markPanel, "P 위치", "°", angle, -180, 180, 5, 0);
            angleControls.input.helpTip = "타원 (a cos θ, b sin θ), 쌍곡선 (a/cos θ, b tan θ), 포물선은 θ/2의 tan으로 곡선 전체를 돈다";

            var planePanel = addPanel(win, "좌표평면");
            var unitControls = addValueRow(planePanel, "단위 길이", "mm", unitMm, 2, 20, 0.5, 1);
            var fontControls = addValueRow(planePanel, "글자 크기", "pt", fontPt, 5, 14, 0.5, 1);
            addCheckRow(planePanel, [["grid", "격자"], ["numbers", "눈금 숫자"]]);

            var messageText = win.add("statictext", undefined, " ", {multiline: true});
            messageText.preferredSize = [380, 46];

            var lineWidthPanel = addPanel(win, "선 두께", "lineWidths");
            var axisWidthControls = addValueRow(lineWidthPanel, "축", "pt", currentLineWidth("axis"), 0.1, 2, 0.1, 1);
            var tickWidthControls = addValueRow(lineWidthPanel, "눈금", "pt", currentLineWidth("tick"), 0.1, 2, 0.1, 1);
            var graphWidthControls = addValueRow(lineWidthPanel, "그래프", "pt", currentLineWidth("graph"), 0.1, 2, 0.1, 1);
            var guideWidthControls = addValueRow(lineWidthPanel, "보조선", "pt", currentLineWidth("guide"), 0.1, 2, 0.1, 1);
            var gridWidthControls = addValueRow(lineWidthPanel, "모눈", "pt", currentLineWidth("grid"), 0.1, 2, 0.1, 1);
            var thinWidthControls = addValueRow(lineWidthPanel, "초점 선분", "pt", currentLineWidth("thin"), 0.1, 2, 0.1, 1);
            guideWidthControls.input.helpTip = "준선·점근선 점선, 포물선의 수선 PH";
            gridWidthControls.input.helpTip = "격자를 켰을 때의 회색 모눈";
            thinWidthControls.input.helpTip = "곡선 위의 점 P에서 초점 F, F′까지 잇는 실선";
            bindValueRow(axisWidthControls, function(value) { setLineWidth("axis", value); }, LINE_DEFAULTS.axis);
            bindValueRow(tickWidthControls, function(value) { setLineWidth("tick", value); }, LINE_DEFAULTS.tick);
            bindValueRow(graphWidthControls, function(value) { setLineWidth("graph", value); }, LINE_DEFAULTS.graph);
            bindValueRow(guideWidthControls, function(value) { setLineWidth("guide", value); }, LINE_DEFAULTS.guide);
            bindValueRow(gridWidthControls, function(value) { setLineWidth("grid", value); }, LINE_DEFAULTS.grid);
            bindValueRow(thinWidthControls, function(value) { setLineWidth("thin", value); }, LINE_DEFAULTS.thin);

            var positionPanel = addPanel(win, "위치");
            var offsetXControls = addValueRow(positionPanel, "가로", "mm", offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);
            var offsetYControls = addValueRow(positionPanel, "세로", "mm", offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);

            refreshEnabled();
            kindList.onChange = function() {
                kind = kindList.index;
                refreshEnabled();
                updatePreview();
            };
            directionList.onChange = function() { direction = directionList.selection ? directionList.selection.index : 0; updatePreview(); };
            bindValueRow(pControls, function(value) { pValue = value; }, DEFAULTS.pValue);
            bindValueRow(aControls, function(value) { aValue = value; }, DEFAULTS.aValue);
            bindValueRow(bControls, function(value) { bValue = value; }, DEFAULTS.bValue);
            bindValueRow(mControls, function(value) { mValue = value; }, DEFAULTS.mValue);
            bindValueRow(nControls, function(value) { nValue = value; }, DEFAULTS.nValue);
            bindValueRow(angleControls, function(value) { angle = value; }, DEFAULTS.angle);
            bindValueRow(unitControls, function(value) { unitMm = value; }, DEFAULTS.unitMm);
            bindValueRow(fontControls, function(value) { fontPt = value; }, DEFAULTS.fontPt);
            // 위치는 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindPositionRow(offsetXControls, function() { return offsetXmm; }, function(value) { offsetXmm = value; }, true, DEFAULTS.offsetXmm);
            bindPositionRow(offsetYControls, function() { return offsetYmm; }, function(value) { offsetYmm = value; }, false, DEFAULTS.offsetYmm);

            // 탭 호스트가 부르는 훅. 확인: 저장하고 미리보기를 결과로 남긴다. p = 0이면 확정하지 않는다
            api.commit = function() {
                if (previewGroup === null) buildPreview();
                if (previewGroup === null) {
                    alert(messageText.text);
                    return false;
                }
                saveSettings();
                doc.selection = null;
                previewGroup.selected = true;
                return true;
            };
            api.setPreview = function(on) {
                previewEnabled = on;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                app.redraw();
            };
            return null;

            function refreshEnabled() {
                pControls.input.parent.enabled = kind === 0;
                aControls.input.parent.enabled = kind !== 0;
                bControls.input.parent.enabled = kind !== 0;
                directionList.enabled = kind !== 1;
            }

            function addCheckRow(parent, items) {
                var row = parent.add("group");
                for (var i = 0; i < items.length; i++) {
                    var check = row.add("checkbox", undefined, items[i][1]);
                    check.preferredSize.width = 120;
                    bindOption(check, items[i][0]);
                }
            }

            function bindOption(check, key) {
                check.value = opt[key];
                check.onClick = function() {
                    opt[key] = check.value;
                    updatePreview();
                };
            }

            // -------------------------------------------------------
            // 미리보기
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                if (previewEnabled) buildPreview();
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup !== null) {
                    try { previewGroup.remove(); } catch (e) {}
                }
                previewGroup = null;
            }

            function buildPreview() {
                if (kind === 0 && Math.abs(pValue) < 1e-9) {
                    messageText.text = "포물선은 p가 0이 아니어야 함";
                    return;
                }
                var drawing = buildConic({
                    kind: kind, vertical: direction === 1, p: pValue, a: aValue, b: bValue, m: mValue, n: nValue, angle: angle,
                    unit: unitMm * MM_TO_PT, tick: TICK_MM * MM_TO_PT, foci: opt.foci, vertices: opt.vertices, equation: opt.equation,
                    guides: opt.guides, coords: opt.coords, point: opt.point, focalLines: opt.focalLines, tangent: opt.tangent,
                    grid: opt.grid, numbers: opt.numbers
                });
                messageText.text = drawing.notes.length > 0 ? drawing.notes.join("\n") : " ";

                previewGroup = layer.groupItems.add();
                previewGroup.name = "이차곡선";
                for (var i = 0; i < drawing.lines.length; i++) addPath(drawing.lines[i]);
                for (var a = 0; a < drawing.arrows.length; a++) addArrow(drawing.arrows[a]);
                for (var d = 0; d < drawing.dots.length; d++) addDot(drawing.dots[d]);
                for (var t = 0; t < drawing.texts.length; t++) addLabel(drawing.texts[t]);
                if (typeof untangleLabels === "function") untangleLabels(previewGroup, drawing);
                previewGroup.translate(viewCenter[0] + offsetXmm * MM_TO_PT, viewCenter[1] + offsetYmm * MM_TO_PT);
            }

            // line: {points:[{anchor,left,right}], closed, kind:"axis"|"tick"|"main"|"thin"|"guide"|"grid"}
            function addPath(line) {
                var path = previewGroup.pathItems.add();
                var anchors = [], curved = false;
                for (var i = 0; i < line.points.length; i++) {
                    anchors.push(line.points[i].anchor);
                    if (line.points[i].left !== line.points[i].anchor || line.points[i].right !== line.points[i].anchor) curved = true;
                }
                path.setEntirePath(anchors);
                if (curved) {
                    for (var j = 0; j < line.points.length; j++) {
                        var point = path.pathPoints[j];
                        point.leftDirection = line.points[j].left;
                        point.rightDirection = line.points[j].right;
                    }
                }
                path.closed = !!line.closed;
                path.filled = false;
                path.stroked = true;
                path.strokeColor = makeGray(line.kind === "grid" ? GRID_K : 100);
                path.strokeWidth = line.kind === "main" ? MAIN_PT : (line.kind === "thin" ? THIN_PT : (line.kind === "axis" ? AXIS_PT : (line.kind === "tick" ? TICK_PT : (line.kind === "grid" ? GRID_PT : GUIDE_PT))));
                path.strokeCap = StrokeCap.BUTTENDCAP;
                path.strokeJoin = StrokeJoin.ROUNDENDJOIN;
                if (line.kind === "guide") path.strokeDashes = GUIDE_DASH;
                if (line.kind === "grid") path.zOrder(ZOrderMethod.SENDTOBACK);
            }

            // 끝이 tip, 방향 dir인 채운 화살촉 (뒤가 notch만큼 파인 모양)
            function addArrow(arrow) {
                var shape = ARROW;
                var head = headShapeFor(arrow.tip, arrow.dir, shape);
                var path = previewGroup.pathItems.add();
                path.setEntirePath(head.points);
                path.closed = head.closed;
                paintHead(path, head.closed, makeGray(100));
            }

            function addDot(at) {
                var r = DOT_RADIUS_MM * MM_TO_PT;
                var circle = previewGroup.pathItems.ellipse(at[1] + r, at[0] - r, r * 2, r * 2);
                circle.stroked = false;
                circle.filled = true;
                circle.fillColor = makeGray(100);
            }

            // at에서 dir 쪽으로 간격(+clear)을 두고 글자의 가까운 가장자리가 오게 둔다. sup: 위첨자 글자 위치
            // 쌓은 분수 라벨(\frac{1}{2}, frac(1,2))의 글상자와 막대 (05_수학/math_label_helper.jsxinc의 buildStackedLabel이 부른다)
            function stackFrame(group, str, size, upright) {
                var frame = group.textFrames.add();
                frame.contents = str.replace(/\u00B0/g, "\u02D8");
                var attributes = frame.textRange.characterAttributes;
                attributes.size = size;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, upright);
                return frame;
            }

            function stackBar(group, x0, x1, y) {
                var bar = group.pathItems.add();
                bar.setEntirePath([[x0, y], [x1, y]]);
                bar.filled = false;
                bar.stroked = true;
                bar.strokeColor = makeGray(100);
                bar.strokeWidth = 0.4;
                return bar;
            }

            function addLabel(label) {
                if (typeof buildStackedLabel === "function" && hasFractionText(label.text)) {
                    buildStackedLabel(previewGroup, label, fontPt, LABEL_GAP_MM * MM_TO_PT, stackFrame, stackBar);
                    return;
                }
                var frame = previewGroup.textFrames.add();
                frame.contents = label.text;
                var range = frame.textRange;
                var attributes = range.characterAttributes;
                attributes.size = fontPt;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, label.upright);
                if (label.sup) {
                    for (var s = 0; s < label.sup.length; s++) {
                        var supAttributes = frame.textRange.characters[label.sup[s]].characterAttributes;
                        supAttributes.baselinePosition = FontBaselineOption.SUPERSCRIPT;
                    }
                }
                var b = textBounds(frame);
                var halfW = (b[2] - b[0]) / 2, halfH = (b[1] - b[3]) / 2;
                var dir = label.dir;
                var reach = (label.clear || 0) + LABEL_GAP_MM * MM_TO_PT + halfW * Math.abs(dir[0]) + halfH * Math.abs(dir[1]);
                var x = label.at[0] + dir[0] * reach, y = label.at[1] + dir[1] * reach;
                frame.translate(x + negativeNumberShift(frame, dir) - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2);
            }

            // 글자 서체 (07_문자/한글·영문 서체 적용.jsx 규칙): 한글·공백 Spoqa, 영문·숫자 GSMediumB1(기준선 +0.5pt), 소문자 변수 GSMediItaC1,
            // GSMediumB1에 없는 기호(′, √)는 HancomEQN. 점 이름·숫자(upright)는 똑바로
            function applyTextFonts(frame, upright) {
                var text = frame.contents;
                for (var i = 0; i < text.length; i++) {
                    var code = text.charCodeAt(i);
                    var character = frame.textRange.characters[i];
                    var attributes = character.characterAttributes;
                    if ((code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E) || code === 32 || code === 160) {
                        attributes.textFont = korFont;
                        attributes.baselineShift = 0;
                    } else if (code > 126 && code !== 0x02D8) {
                        attributes.textFont = eqnFont;
                        attributes.baselineShift = 0;
                    } else if (!upright && code >= 97 && code <= 122) {
                        attributes.textFont = italicFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    } else {
                        attributes.textFont = engFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    }
                }
            }

            function findTextFont(names) {
                return findRuleFont(names);
            }

            // 잠기거나 숨긴 레이어에 넣으면 MRAP 오류가 난다. 편집할 수 있는 레이어를 고른다
            function findEditableLayer() {
                var active = doc.activeLayer;
                if (!active.locked && active.visible) return active;
                for (var i = 0; i < doc.layers.length; i++) {
                    if (!doc.layers[i].locked && doc.layers[i].visible) return doc.layers[i];
                }
                return doc.layers.add();
            }

            // K값(0~100)만 있는 회색. RGB 문서면 같은 밝기의 회색으로
            function makeGray(k) {
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    var cmyk = new CMYKColor();
                    cmyk.cyan = 0;
                    cmyk.magenta = 0;
                    cmyk.yellow = 0;
                    cmyk.black = k;
                    return cmyk;
                }
                var value = Math.round(255 * (1 - k / 100));
                var rgb = new RGBColor();
                rgb.red = value;
                rgb.green = value;
                rgb.blue = value;
                return rgb;
            }

            // -------------------------------------------------------
            // 계산 (일러 DOM을 쓰지 않는다 → tests/check-conic.js). 원점 (0,0), 1 = unit pt
            // -------------------------------------------------------
            // 표준형(주축 가로, 중심 원점)의 모양: A(주축 쪽), B, c(초점), R(그리는 반폭), 세로인지
            function conicShape(o) {
                var shape = { kind: o.kind, vertical: o.vertical, A: 0, B: 0, c: 0, p: o.p };
                if (o.kind === 0) {
                    shape.c = o.p;
                    shape.R = Math.ceil(Math.abs(o.p) * 3) + 1;
                } else if (o.kind === 1) {
                    shape.vertical = o.b > o.a;
                    shape.A = Math.max(o.a, o.b);
                    shape.B = Math.min(o.a, o.b);
                    shape.c = Math.sqrt(shape.A * shape.A - shape.B * shape.B);
                    shape.R = Math.ceil(shape.A) + 1;
                } else {
                    shape.A = o.vertical ? o.b : o.a;
                    shape.B = o.vertical ? o.a : o.b;
                    shape.c = Math.sqrt(o.a * o.a + o.b * o.b);
                    shape.R = Math.ceil(Math.max(shape.c, shape.B) * 1.5) + 1;
                }
                return shape;
            }

            function buildConic(o) {
                var u = o.unit;
                var out = { lines: [], arrows: [], dots: [], texts: [], notes: [] };
                var shape = conicShape(o), R = shape.R, A = shape.A, B = shape.B, c = shape.c, p = o.p;
                var center = [o.m, o.n];
                // 표준형 좌표 → 그림 좌표(pt)
                function W(q) { var v = shape.vertical ? [q[1], q[0]] : q; return [(center[0] + v[0]) * u, (center[1] + v[1]) * u]; }
                function real(q) { var v = shape.vertical ? [q[1], q[0]] : q; return [center[0] + v[0], center[1] + v[1]]; }
                function outward(q) { var v = shape.vertical ? [q[1], q[0]] : q; return unit(v); }
                function pathOf(points) {
                    var list = [];
                    for (var i = 0; i < points.length; i++) list.push({ anchor: W(points[i].anchor), left: W(points[i].left), right: W(points[i].right) });
                    return list;
                }

                // 축: 원점과 그리는 범위가 들어가게
                var xMin = Math.floor(Math.min(0, center[0] - R)), xMax = Math.ceil(Math.max(0, center[0] + R));
                var yMin = Math.floor(Math.min(0, center[1] - R)), yMax = Math.ceil(Math.max(0, center[1] + R));
                var right = xMax + 0.6, top = yMax + 0.6;
                if (o.grid) {
                    for (var gx = xMin; gx <= xMax; gx++) if (gx !== 0) out.lines.push(straight([[gx * u, yMin * u], [gx * u, yMax * u]], "grid"));
                    for (var gy = yMin; gy <= yMax; gy++) if (gy !== 0) out.lines.push(straight([[xMin * u, gy * u], [xMax * u, gy * u]], "grid"));
                }
                out.lines.push(straight([[xMin * u, 0], [right * u - ARROW.length + ARROW.notch, 0]], "axis"));
                out.lines.push(straight([[0, yMin * u], [0, top * u - ARROW.length + ARROW.notch]], "axis"));
                out.arrows.push({ tip: [right * u, 0], dir: [1, 0] });
                out.arrows.push({ tip: [0, top * u], dir: [0, 1] });
                out.texts.push({ text: "x", at: [right * u, 0], dir: [0, -1] });
                out.texts.push({ text: "y", at: [0, top * u], dir: [-1, 0] });
                out.texts.push({ text: "O", at: [0, 0], dir: [-0.7071, -0.7071], upright: true });
                if (o.numbers) {
                    for (var tx = xMin; tx <= xMax; tx++) {
                        if (tx === 0) continue;
                        out.lines.push(straight([[tx * u, -o.tick / 2], [tx * u, o.tick / 2]], "tick"));
                        out.texts.push({ text: String(tx), at: [tx * u, 0], dir: [0, -1], clear: o.tick / 2, upright: true });
                    }
                    for (var ty = yMin; ty <= yMax; ty++) {
                        if (ty === 0) continue;
                        out.lines.push(straight([[-o.tick / 2, ty * u], [o.tick / 2, ty * u]], "tick"));
                        out.texts.push({ text: String(ty), at: [0, ty * u], dir: [-1, 0], clear: o.tick / 2, upright: true });
                    }
                }

                // 곡선
                var curves = conicCurves(shape);
                for (var k = 0; k < curves.length; k++) out.lines.push({ points: pathOf(curves[k].points), closed: curves[k].closed, kind: "main" });

                // 준선(포물선)·점근선(쌍곡선)
                if (o.guides && o.kind === 0) out.lines.push(straight([W([-p, -R]), W([-p, R])], "guide"));
                if (o.guides && o.kind === 2) {
                    var s = R / Math.max(A, B);
                    out.lines.push(straight([W([-A * s, -B * s]), W([A * s, B * s])], "guide"));
                    out.lines.push(straight([W([-A * s, B * s]), W([A * s, -B * s])], "guide"));
                }

                // 초점
                var foci = o.kind === 0 ? [[p, 0]] : (c > 1e-9 ? [[c, 0], [-c, 0]] : []);
                if (o.foci) {
                    var focusNames = ["F", "F′"];
                    for (var f = 0; f < foci.length; f++) {
                        out.dots.push(W(foci[f]));
                        var name = focusNames[f] + (o.coords ? pointText(real(foci[f])) : "");
                        out.texts.push({ text: name, at: W(foci[f]), dir: outward([0, -1]), upright: true });
                    }
                }
                // 꼭짓점: 포물선 V(원점이면 O라 생략), 타원 A A′ B B′, 쌍곡선 A A′
                if (o.vertices) {
                    var tips = o.kind === 0 ? [[[0, 0], "V"]] : [[[A, 0], "A"], [[-A, 0], "A′"]];
                    if (o.kind === 1) tips.push([[0, B], "B"], [[0, -B], "B′"]);
                    for (var v = 0; v < tips.length; v++) {
                        var tipReal = real(tips[v][0]);
                        if (Math.abs(tipReal[0]) < 1e-9 && Math.abs(tipReal[1]) < 1e-9) continue;
                        // 타원은 바깥쪽, 포물선은 열린 반대쪽, 쌍곡선은 두 가지 사이 쪽 (축 선을 피해 아래로 비스듬히)
                        var side = o.kind === 0 ? (p > 0 ? -1 : 1) : (tips[v][0][0] > 0 ? -1 : 1);
                        var dir = o.kind === 1 ? outward(tips[v][0]) : outward([side, -1]);
                        var label = tips[v][1] + (o.coords ? pointText(tipReal) : "");
                        out.texts.push({ text: label, at: W(tips[v][0]), dir: dir, upright: true });
                    }
                }

                // 식 글자 (그리는 범위 오른쪽 위)
                var equation = conicEquation(o);
                if (o.equation) out.texts.push({ text: equation.text, sup: equation.sup, at: [(center[0] + R) * u, (center[1] + R) * u], dir: [-0.7071, -0.7071] });
                out.notes.push(equationNote(o, shape));

                // 곡선 위의 점 P
                if (o.point) {
                    var P = pointOnConic(shape, o.angle);
                    if (P === null) out.notes.push("P가 무한히 멀어 그릴 수 없음 (θ를 바꾼다)");
                    else {
                        out.dots.push(W(P));
                        out.texts.push({ text: "P", at: W(P), dir: outward(o.kind === 0 ? [P[0] - p, P[1]] : P), upright: true });
                        if (o.focalLines) {
                            for (var fl = 0; fl < foci.length; fl++) out.lines.push(straight([W(P), W(foci[fl])], "thin"));
                            if (o.kind === 0) {
                                out.lines.push(straight([W(P), W([-p, P[1]])], "guide"));
                                out.texts.push({ text: "H", at: W([-p, P[1]]), dir: outward([p > 0 ? -1 : 1, 0]), upright: true });
                                out.notes.push("PF = PH = " + formatValue(dist(P, foci[0])));
                            } else if (o.kind === 1) {
                                var sum = foci.length === 2 ? dist(P, foci[0]) + dist(P, foci[1]) : 2 * dist(P, [0, 0]);
                                out.notes.push("PF + PF′ = " + formatValue(sum) + " (장축의 길이)");
                            } else {
                                out.notes.push("|PF - PF′| = " + formatValue(Math.abs(dist(P, foci[0]) - dist(P, foci[1]))) + " (주축의 길이)");
                            }
                        }
                        if (o.tangent) {
                            var normal = o.kind === 0 ? [-4 * p, 2 * P[1]] : (o.kind === 1 ? [P[0] / (A * A), P[1] / (B * B)] : [P[0] / (A * A), -P[1] / (B * B)]);
                            var nReal = shape.vertical ? [normal[1], normal[0]] : normal, PR = real(P);
                            var len = Math.sqrt(nReal[0] * nReal[0] + nReal[1] * nReal[1]);
                            var L = { a: nReal[0] / len, b: nReal[1] / len, c: -(nReal[0] * PR[0] + nReal[1] * PR[1]) / len };
                            var seg = clipLine(L, [center[0] - R, center[0] + R, center[1] - R, center[1] + R]);
                            if (seg !== null) out.lines.push(straight([[seg[0][0] * u, seg[0][1] * u], [seg[1][0] * u, seg[1][1] * u]], "main"));
                            out.notes.push("P" + "(" + formatValue(PR[0]) + ", " + formatValue(PR[1]) + ")에서의 접선 " + lineEquation(L));
                        }
                    }
                }
                return out;
            }

            // 표준형 곡선을 베지어로 (각 점 {anchor, left, right}, 표준형 좌표)
            function conicCurves(shape) {
                var R = shape.R, A = shape.A, B = shape.B;
                if (shape.kind === 1) {
                    var list = [], dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
                    for (var i = 0; i < 4; i++) {
                        var d = dirs[i], anchor = [d[0] * A, d[1] * B], t = [-d[1] * A * KAPPA, d[0] * B * KAPPA];
                        list.push({ anchor: anchor, left: [anchor[0] - t[0], anchor[1] - t[1]], right: [anchor[0] + t[0], anchor[1] + t[1]] });
                    }
                    return [{ points: list, closed: true }];
                }
                if (shape.kind === 0) {
                    // y² = 4px, |y| ≤ h (|x| ≤ R): 이차 베지어는 3차로 정확히 옮겨진다. 제어점은 두 끝 접선이 만나는 (-x끝, 0)
                    var p = shape.p, h = Math.min(R, Math.sqrt(4 * Math.abs(p) * R));
                    var x = h * h / (4 * p), Q = [-x, 0], P0 = [x, -h], P2 = [x, h];
                    var c1 = [P0[0] + (Q[0] - P0[0]) * 2 / 3, P0[1] + (Q[1] - P0[1]) * 2 / 3];
                    var c2 = [P2[0] + (Q[0] - P2[0]) * 2 / 3, P2[1] + (Q[1] - P2[1]) * 2 / 3];
                    return [{ points: [{ anchor: P0, left: P0, right: c1 }, { anchor: P2, left: c2, right: P2 }], closed: false }];
                }
                // 쌍곡선 (A cosh s, B sinh s): |x|, |y| ≤ R까지, 16칸 에르미트
                var S = Math.min(asinh(R / B), acosh(Math.max(1, R / A)));
                var curves = [];
                for (var side = 1; side >= -1; side -= 2) {
                    var points = [], N = 16;
                    for (var k = 0; k <= N; k++) {
                        var s = -S + 2 * S * k / N, h2 = 2 * S / N / 3;
                        var pt = [side * A * cosh(s), B * sinh(s)], dv = [side * A * sinh(s), B * cosh(s)];
                        points.push({ anchor: pt, left: k > 0 ? [pt[0] - dv[0] * h2, pt[1] - dv[1] * h2] : pt, right: k < N ? [pt[0] + dv[0] * h2, pt[1] + dv[1] * h2] : pt });
                    }
                    curves.push({ points: points, closed: false });
                }
                return curves;
            }

            // 표준형에서 θ에 해당하는 곡선 위의 점. 쌍곡선에서 cos θ ≈ 0이면 null
            function pointOnConic(shape, degrees) {
                var t = degrees * Math.PI / 180;
                if (shape.kind === 1) return [shape.A * Math.cos(t), shape.B * Math.sin(t)];
                if (shape.kind === 0) {
                    if (Math.abs(Math.cos(t / 2)) < 1e-3) return null;
                    var s = Math.tan(t / 2);
                    return [shape.p * s * s, 2 * shape.p * s];
                }
                if (Math.abs(Math.cos(t)) < 0.05) return null;
                return [shape.A / Math.cos(t), shape.B * Math.tan(t)];
            }

            // 식 글자와 위첨자 위치: x2/9+y2/4=1, (x-1)2/9-(y+2)2/4=-1, y2=8x, (y-1)2=-4(x+2)
            function conicEquation(o) {
                var text = "", sup = [];
                function square(name, shift) {
                    if (Math.abs(shift) < 1e-12) text += name;
                    else text += "(" + name + (shift > 0 ? "-" : "+") + formatValue(Math.abs(shift)) + ")";
                    sup.push(text.length);
                    text += "2";
                }
                function linear(name, shift) {
                    return Math.abs(shift) < 1e-12 ? name : "(" + name + (shift > 0 ? "-" : "+") + formatValue(Math.abs(shift)) + ")";
                }
                if (o.kind === 0) {
                    var coef = formatValue(4 * o.p);
                    if (o.vertical) { square("x", o.m); text += "=" + (coef === "1" ? "" : (coef === "-1" ? "-" : coef)) + linear("y", o.n); }
                    else { square("y", o.n); text += "=" + (coef === "1" ? "" : (coef === "-1" ? "-" : coef)) + linear("x", o.m); }
                    return { text: text, sup: sup };
                }
                square("x", o.m);
                text += "/" + formatValue(o.a * o.a) + (o.kind === 1 ? "+" : "-");
                square("y", o.n);
                text += "/" + formatValue(o.b * o.b) + "=" + (o.kind === 2 && o.vertical ? "-1" : "1");
                return { text: text, sup: sup };
            }

            // 창에 보이는 첫 줄: 식과 초점·준선·점근선
            function equationNote(o, shape) {
                var eq = conicEquation(o), shown = "";
                for (var i = 0; i < eq.text.length; i++) {
                    var isSup = false;
                    for (var j = 0; j < eq.sup.length; j++) if (eq.sup[j] === i) isSup = true;
                    shown += isSup ? "²" : eq.text.charAt(i);
                }
                var c = shape.c, focusText;
                if (o.kind === 0) {
                    var f = shape.vertical ? [o.m, o.n + o.p] : [o.m + o.p, o.n];
                    focusText = "초점 (" + formatValue(f[0]) + ", " + formatValue(f[1]) + "), 준선 " + (shape.vertical ? "y=" + formatValue(o.n - o.p) : "x=" + formatValue(o.m - o.p));
                } else {
                    var cText = radicalText(shape.kind === 1 ? shape.A * shape.A - shape.B * shape.B : o.a * o.a + o.b * o.b);
                    focusText = "초점 " + (shape.vertical ? "(" + formatValue(o.m) + ", " + shiftText(o.n, cText) + ")" : "(" + shiftText(o.m, cText) + ", " + formatValue(o.n) + ")");
                    if (o.kind === 2) focusText += ", 점근선 기울기 ±" + formatValue(o.b / o.a);
                }
                return shown + " · " + focusText;
            }

            function pointText(realPoint) {
                return "(" + formatValue(realPoint[0]) + ", " + formatValue(realPoint[1]) + ")";
            }

            function shiftText(shift, radical) {
                return Math.abs(shift) < 1e-12 ? "±" + radical : formatValue(shift) + "±" + radical;
            }

            // √(value): 정수면 k√m으로 줄이고, 제곱수면 정수, 아니면 소수 둘째 자리
            function radicalText(value) {
                if (Math.abs(value - Math.round(value)) > 1e-9) return formatValue(Math.sqrt(value));
                var n = Math.round(value);
                if (n === 0) return "0";
                var outside = 1, inside = n;
                for (var k = 2; k * k <= inside; k++) {
                    while (inside % (k * k) === 0) { inside /= k * k; outside *= k; }
                }
                if (inside === 1) return String(outside);
                return (outside === 1 ? "" : String(outside)) + "√" + inside;
            }

            function cosh(x) { return (Math.exp(x) + Math.exp(-x)) / 2; }
            function sinh(x) { return (Math.exp(x) - Math.exp(-x)) / 2; }
            function asinh(x) { return Math.log(x + Math.sqrt(x * x + 1)); }
            function acosh(x) { return Math.log(x + Math.sqrt(x * x - 1)); }
            function dist(a, b) { return Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])); }

            // 직선이 [x0,x1]×[y0,y1] 안에 드는 선분 (Liang–Barsky). 안 지나면 null
            function clipLine(L, box) {
                var p0 = [-L.a * L.c, -L.b * L.c], d = [-L.b, L.a];
                var t0 = -1e6, t1 = 1e6;
                var checks = [[-d[0], p0[0] - box[0]], [d[0], box[1] - p0[0]], [-d[1], p0[1] - box[2]], [d[1], box[3] - p0[1]]];
                for (var i = 0; i < checks.length; i++) {
                    var pk = checks[i][0], qk = checks[i][1];
                    if (Math.abs(pk) < 1e-12) {
                        if (qk < 0) return null;
                        continue;
                    }
                    var t = qk / pk;
                    if (pk < 0) t0 = Math.max(t0, t);
                    else t1 = Math.min(t1, t);
                }
                if (t1 - t0 < 1e-9) return null;
                var a = [p0[0] + d[0] * t0, p0[1] + d[1] * t0], b = [p0[0] + d[0] * t1, p0[1] + d[1] * t1];
                return a[0] < b[0] || (Math.abs(a[0] - b[0]) < 1e-12 && a[1] < b[1]) ? [a, b] : [b, a];
            }

            // y = 2x + 1, y = -x/2 … 대신 소수 둘째 자리 (y = -0.5x + 3), 세로선은 x = 3
            function lineEquation(L) {
                if (Math.abs(L.b) < 1e-12) return "x=" + formatValue(-L.c / L.a);
                var m = -L.a / L.b, k = -L.c / L.b;
                var mText = formatValue(m), kText = formatValue(Math.abs(k));
                if (mText === "0") return "y=" + formatValue(k);
                var text = "y=" + (mText === "1" ? "" : (mText === "-1" ? "-" : mText)) + "x";
                if (kText !== "0") text += (k < 0 ? "-" : "+") + kText;
                return text;
            }

            function formatValue(v) {
                var r = Math.round(v * 100) / 100;
                return String(r === 0 ? 0 : r);
            }

            function unit(v) {
                var length = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
                return length > 0 ? [v[0] / length, v[1] / length] : [0.7071, 0.7071];
            }

            function straight(anchors, kind) {
                var points = [];
                for (var i = 0; i < anchors.length; i++) points.push({ anchor: anchors[i], left: anchors[i], right: anchors[i] });
                return { points: points, kind: kind };
            }

            // -------------------------------------------------------
            // 다이얼로그 부품
            // -------------------------------------------------------
            // 선 두께(축·눈금·그래프·보조선·모눈·초점 선분): 기본값은 위 상수. 바꾼 값은 PREF_KEY + "/lines"에 따로 저장하고 다음에 불러온다
            function setLineWidth(group, value) {
                if (group === "axis") { AXIS_PT = value; }
                if (group === "tick") { TICK_PT = value; }
                if (group === "graph") { MAIN_PT = value; }
                if (group === "guide") { GUIDE_PT = value; }
                if (group === "grid") { GRID_PT = value; }
                if (group === "thin") { THIN_PT = value; }
            }

            function currentLineWidth(group) {
                if (group === "axis") return AXIS_PT;
                if (group === "tick") return TICK_PT;
                if (group === "graph") return MAIN_PT;
                if (group === "guide") return GUIDE_PT;
                if (group === "grid") return GRID_PT;
                if (group === "thin") return THIN_PT;
                return 0;
            }

            // v2는 LINE_KEYS 순서 9칸, v1(축·그래프·보조선)도 읽는다
            function loadLineWidths() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY + "/lines"); } catch (e) { return; }
                var p = raw ? raw.split("|") : [];
                var groups;
                if (p.length === 4 && p[0] === "v1") groups = ["axis", "graph", "guide"];
                else if (p.length === 10 && p[0] === "v2") groups = LINE_KEYS;
                else return;
                for (var i = 0; i < groups.length; i++) {
                    var value = parseFloat(p[i + 1]);
                    if (!isNaN(value) && LINE_DEFAULTS.hasOwnProperty(groups[i])) setLineWidth(groups[i], Math.min(2, Math.max(0.1, value)));
                }
            }

            function saveLineWidths() {
                var parts = ["v2"];
                for (var i = 0; i < LINE_KEYS.length; i++) parts.push(LINE_DEFAULTS.hasOwnProperty(LINE_KEYS[i]) ? String(currentLineWidth(LINE_KEYS[i])) : "");
                try { app.preferences.setStringPreference(PREF_KEY + "/lines", parts.join("|")); } catch (e) {}
            }

            function addPanel(parent, title, foldKey) {
                // foldKey를 주면 접는 패널(기본 접힘)이다. body에 행을 넣는다 (헬퍼가 없으면 일반 패널)
                if (foldKey && typeof makeCollapsiblePanel === "function") {
                    var body = makeCollapsiblePanel(parent, title, true, SCRIPT_KEY + "/" + foldKey);
                    body.alignChildren = ["left", "top"];
                    body.spacing = 6;
                    return body;
                }
                var panel = parent.add("panel", undefined, title);
                panel.alignChildren = ["left", "top"];
                panel.margins = [12, 16, 12, 12];
                panel.spacing = 6;
                return panel;
            }

            function addValueRow(parent, label, unitText, value, minimum, maximum, step, decimals) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label + (unitText ? " (" + unitText + "):" : ":")).preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatNumber(value, decimals));
                input.preferredSize.width = INPUT_WIDTH;
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";
                return { input: input, slider: slider, reset: reset, min: minimum, max: maximum, step: step, decimals: decimals };
            }

            function setRowValue(controls, value) {
                controls.input.text = formatNumber(value, controls.decimals);
                try { controls.slider.value = value; } catch (e) {}
            }

            function bindValueRow(controls, setter, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    setRowValue(controls, value);
                    setter(value);
                    updatePreview();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? controls.slider.value : value);
                };
            }

            function bindPositionRow(controls, getter, setter, isX, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    var delta = (value - getter()) * MM_TO_PT;
                    setter(value);
                    setRowValue(controls, value);
                    if (delta === 0 || previewGroup === null) return;
                    previewGroup.translate(isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? getter() : value);
                };
            }

            function parseNumber(text) {
                var value = parseFloat(String(text).replace(",", ".").replace(/[^0-9.\-]/g, ""));
                return isNaN(value) ? null : value;
            }

            function clamp(value, minimum, maximum) {
                if (value < minimum) return minimum;
                if (value > maximum) return maximum;
                return value;
            }

            function roundTo(value, step) {
                return Math.round(value / step) * step;
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계와 그 단계가 보이는 소수 자리로 줄 기록을 맞춘다
            function rowStep(controls) {
                var step = Number(controls.slider.stepdelta), decimals = 0;
                if (!(step > 0) || step === controls.step) return controls.step;
                while (decimals < 6 && Math.abs(step * Math.pow(10, decimals) - Math.round(step * Math.pow(10, decimals))) > 1e-9) decimals++;
                controls.step = step;
                if (decimals > controls.decimals) controls.decimals = decimals;
                return step;
            }

            function formatNumber(value, decimals) {
                return (Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals)).toFixed(decimals);
            }


            // -------------------------------------------------------
            // 설정 저장 · 복원
            // -------------------------------------------------------
            function saveSettings() {
                saveLineWidths();
                var flags = "";
                for (var i = 0; i < FLAG_KEYS.length; i++) flags += opt[FLAG_KEYS[i]] ? "1" : "0";
                var parts = ["v1", kind, direction, pValue, aValue, bValue, mValue, nValue, angle, flags, unitMm, fontPt, offsetXmm, offsetYmm, previewEnabled ? "1" : "0"];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if (p[0] !== "v1" || p.length !== 15 || p[9].length !== FLAG_KEYS.length) return;
                try {
                    kind = Math.round(restoreNumber(p[1], kind, 0, KINDS.length - 1));
                    direction = Math.round(restoreNumber(p[2], direction, 0, DIRECTIONS.length - 1));
                    pValue = restoreNumber(p[3], pValue, -5, 5);
                    aValue = restoreNumber(p[4], aValue, 0.5, 10);
                    bValue = restoreNumber(p[5], bValue, 0.5, 10);
                    mValue = restoreNumber(p[6], mValue, -10, 10);
                    nValue = restoreNumber(p[7], nValue, -10, 10);
                    angle = restoreNumber(p[8], angle, -180, 180);
                    for (var i = 0; i < FLAG_KEYS.length; i++) opt[FLAG_KEYS[i]] = p[9].charAt(i) === "1";
                    unitMm = restoreNumber(p[10], unitMm, 2, 20);
                    fontPt = restoreNumber(p[11], fontPt, 5, 14);
                    offsetXmm = restoreNumber(p[12], offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    offsetYmm = restoreNumber(p[13], offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    previewEnabled = p[14] === "1";
                } catch (restoreError) {}
            }

            function restoreNumber(text, fallback, minimum, maximum) {
                var value = parseNumber(text);
                return value === null ? fallback : clamp(value, minimum, maximum);
            }
        }
        return api;
    }
    // ==== 이차곡선 접선 ====
    // 이차곡선의 접선 세 가지: 곡선 위의 점 P에서의 접선, 기울기가 m인 접선, 곡선 밖의 점 A에서 그은 접선.
    // 곡선은 중심(꼭짓점)이 원점인 표준형이다: 포물선 y²=4px(x²=4py), 타원 x²/a²+y²/b²=1, 쌍곡선 x²/a²-y²/b²=±1.
    // 곡선을 αx²+βy²+γx+δy+ε=0으로 두고, 점 (x₁, y₁)에서의 접선(극선) αx₁x+βy₁y+γ(x+x₁)/2+δ(y+y₁)/2+ε=0으로 세 경우를 한 식으로 푼다.
    // 기울기 m: y=mx+k를 넣은 이차방정식의 판별식이 0인 k. 밖의 점 A: A의 극선과 곡선이 만나는 두 점이 접점이다(접점을 잇는 선을 고를 수 있다).
    // 접선의 식은 y=2x±√13처럼 근호·분수로 쓰고 창에도 보여 준다. 선 두께: 축·눈금 0.4pt, 곡선·접선 0.8pt, 접점을 잇는 선 0.3pt 점선, 격자 0.3pt. 선택은 필요 없다.
    function makeConicTangentEngine() {
        var api = {label: "이차곡선 접선", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "HighMathConicTangent/settings";
            var MM_TO_PT = 2.834645669;
            var POSITION_LIMIT_MM = 100;
            var LABEL_WIDTH = 100;
            var INPUT_WIDTH = 50;
            var SLIDER_WIDTH = 196;
            var RESET_BUTTON_WIDTH = 34;
            var KOR_FONT_NAME = "SpoqaHanSansNeo-Regular";
            var ENG_FONT_NAME = "GSMediumB1";
            var ITALIC_FONT_NAME = "GSMediItaC1";
            var EQN_FONT_NAME = "HancomEQN";   // GSMediumB1에 없는 기호(′, √ …)
            var ENG_BASELINE_PT = 0.5;
            var AXIS_PT = 0.4;
            var TICK_PT = 0.4;
            var MAIN_PT = 0.8;
            var GUIDE_PT = 0.3;
            var GRID_PT = 0.3;
            var GRID_K = 30;
            var GUIDE_DASH = [2, 1.5];
            var TICK_MM = 1.2;
            var DOT_RADIUS_MM = 0.6;
            var LABEL_GAP_MM = 0.8;
            var ARROW = { length: 4.84, halfWidth: 1.573, notch: 1.24 };
            registerHead(ARROW);
            var KAPPA = 0.5522847498;   // 타원을 베지어 4개로
            var KINDS = ["포물선", "타원", "쌍곡선"];
            var DIRECTIONS = ["가로 (y²=4px, =1)", "세로 (x²=4py, =-1)"];
            var MODES = ["곡선 위의 점 P에서", "기울기가 m인 접선", "곡선 밖의 점 A에서"];
            var TOUCH_NAMES = ["P", "Q"];
            // 저장 순서. applySettings()가 위에서 불리므로 여기서 선언한다
            var FLAG_KEYS = ["equation", "lineText", "names", "coords", "chord", "grid", "numbers"];

            var doc = app.activeDocument;
            var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
            var layer = findEditableLayer();
            var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
            var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);
            var italicFont = findTextFont([ITALIC_FONT_NAME, ENG_FONT_NAME]);
            var eqnFont = findTextFont([EQN_FONT_NAME, ENG_FONT_NAME]);

            // 옵션
            var kind = 1;
            var direction = 0;
            var pValue = 1;
            var aValue = 3, bValue = 2;
            var mode = 2;
            var angle = 60;
            var slope = 1;
            var x0Value = 4, y0Value = 3;
            var opt = { equation: true, lineText: true, names: true, coords: false, chord: false, grid: false, numbers: true };
            var unitMm = 6;
            var fontPt = 8;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = {pValue: pValue, aValue: aValue, bValue: bValue, angle: angle, slope: slope, x0Value: x0Value,
                y0Value: y0Value, unitMm: unitMm, fontPt: fontPt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySettings();
            var LINE_DEFAULTS = {axis: AXIS_PT, tick: TICK_PT, graph: MAIN_PT, guide: GUIDE_PT, grid: GRID_PT};
            var LINE_KEYS = ["axis", "graph", "guide", "tick", "grid", "mark", "thin", "table", "edge"];
            loadLineWidths();

            var previewGroup = null;

            var win = page;   // 탭 페이지에 그대로 쌓는다

            var curvePanel = addPanel(win, "곡선 (중심·꼭짓점은 원점)");
            var kindRow = curvePanel.add("group");
            var kindList = addRadioChoice(kindRow, KINDS);
            setRadioChoice(kindList, kind);
            var directionList = kindRow.add("dropdownlist", undefined, DIRECTIONS);
            directionList.selection = direction;
            directionList.helpTip = "포물선: 가로 y²=4px, 세로 x²=4py. 쌍곡선: 가로 …=1, 세로 …=-1. 타원은 a, b 중 큰 쪽이 장축";
            var pControls = addValueRow(curvePanel, "p", "", pValue, -5, 5, 0.5, 1);
            var aControls = addValueRow(curvePanel, "a", "", aValue, 0.5, 10, 0.5, 1);
            var bControls = addValueRow(curvePanel, "b", "", bValue, 0.5, 10, 0.5, 1);

            var tangentPanel = addPanel(win, "접선");
            var modeRow = tangentPanel.add("group");
            modeRow.add("statictext", undefined, "종류:");
            var modeList = modeRow.add("dropdownlist", undefined, MODES);
            modeList.selection = mode;
            var angleControls = addValueRow(tangentPanel, "P 위치", "°", angle, -180, 180, 5, 0);
            angleControls.input.helpTip = "타원 (a cos θ, b sin θ), 쌍곡선 (a/cos θ, b tan θ), 포물선은 θ/2의 tan으로 곡선 전체를 돈다";
            var slopeControls = addValueRow(tangentPanel, "기울기 m", "", slope, -5, 5, 0.25, 2);
            var x0Controls = addValueRow(tangentPanel, "A의 x좌표", "", x0Value, -10, 10, 0.5, 1);
            var y0Controls = addValueRow(tangentPanel, "A의 y좌표", "", y0Value, -10, 10, 0.5, 1);

            var checkBoxes = {};
            var markPanel = addPanel(win, "표시");
            addCheckRow(markPanel, [["equation", "곡선의 식"], ["lineText", "접선의 식"], ["names", "접점 P, Q"]]);
            addCheckRow(markPanel, [["coords", "좌표 함께"], ["chord", "접점을 잇는 선"]]);
            checkBoxes.chord.helpTip = "밖의 점 A에서 그은 두 접선의 접점을 점선으로 잇는다 (A의 극선)";

            var planePanel = addPanel(win, "좌표평면");
            var unitControls = addValueRow(planePanel, "단위 길이", "mm", unitMm, 2, 20, 0.5, 1);
            var fontControls = addValueRow(planePanel, "글자 크기", "pt", fontPt, 5, 14, 0.5, 1);
            addCheckRow(planePanel, [["grid", "격자"], ["numbers", "눈금 숫자"]]);

            var messageText = win.add("statictext", undefined, " ", {multiline: true});
            messageText.preferredSize = [380, 46];

            var lineWidthPanel = addPanel(win, "선 두께", "lineWidths");
            var axisWidthControls = addValueRow(lineWidthPanel, "축", "pt", currentLineWidth("axis"), 0.1, 2, 0.1, 1);
            var tickWidthControls = addValueRow(lineWidthPanel, "눈금", "pt", currentLineWidth("tick"), 0.1, 2, 0.1, 1);
            var graphWidthControls = addValueRow(lineWidthPanel, "그래프", "pt", currentLineWidth("graph"), 0.1, 2, 0.1, 1);
            var guideWidthControls = addValueRow(lineWidthPanel, "보조선", "pt", currentLineWidth("guide"), 0.1, 2, 0.1, 1);
            var gridWidthControls = addValueRow(lineWidthPanel, "모눈", "pt", currentLineWidth("grid"), 0.1, 2, 0.1, 1);
            guideWidthControls.input.helpTip = "접점을 잇는 점선 (밖의 점 A의 극선)";
            gridWidthControls.input.helpTip = "격자를 켰을 때의 회색 모눈";
            bindValueRow(axisWidthControls, function(value) { setLineWidth("axis", value); }, LINE_DEFAULTS.axis);
            bindValueRow(tickWidthControls, function(value) { setLineWidth("tick", value); }, LINE_DEFAULTS.tick);
            bindValueRow(graphWidthControls, function(value) { setLineWidth("graph", value); }, LINE_DEFAULTS.graph);
            bindValueRow(guideWidthControls, function(value) { setLineWidth("guide", value); }, LINE_DEFAULTS.guide);
            bindValueRow(gridWidthControls, function(value) { setLineWidth("grid", value); }, LINE_DEFAULTS.grid);

            var positionPanel = addPanel(win, "위치");
            var offsetXControls = addValueRow(positionPanel, "가로", "mm", offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);
            var offsetYControls = addValueRow(positionPanel, "세로", "mm", offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);

            refreshEnabled();
            kindList.onChange = function() {
                kind = kindList.index;
                refreshEnabled();
                updatePreview();
            };
            directionList.onChange = function() { direction = directionList.selection ? directionList.selection.index : 0; updatePreview(); };
            modeList.onChange = function() {
                mode = modeList.selection ? modeList.selection.index : 0;
                refreshEnabled();
                updatePreview();
            };
            bindValueRow(pControls, function(value) { pValue = value; }, DEFAULTS.pValue);
            bindValueRow(aControls, function(value) { aValue = value; }, DEFAULTS.aValue);
            bindValueRow(bControls, function(value) { bValue = value; }, DEFAULTS.bValue);
            bindValueRow(angleControls, function(value) { angle = value; }, DEFAULTS.angle);
            bindValueRow(slopeControls, function(value) { slope = value; }, DEFAULTS.slope);
            bindValueRow(x0Controls, function(value) { x0Value = value; }, DEFAULTS.x0Value);
            bindValueRow(y0Controls, function(value) { y0Value = value; }, DEFAULTS.y0Value);
            bindValueRow(unitControls, function(value) { unitMm = value; }, DEFAULTS.unitMm);
            bindValueRow(fontControls, function(value) { fontPt = value; }, DEFAULTS.fontPt);
            // 위치는 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindPositionRow(offsetXControls, function() { return offsetXmm; }, function(value) { offsetXmm = value; }, true, DEFAULTS.offsetXmm);
            bindPositionRow(offsetYControls, function() { return offsetYmm; }, function(value) { offsetYmm = value; }, false, DEFAULTS.offsetYmm);

            // 탭 호스트가 부르는 훅. 확인: 저장하고 미리보기를 결과로 남긴다. p = 0이면 확정하지 않는다
            api.commit = function() {
                if (previewGroup === null) buildPreview();
                if (previewGroup === null) {
                    alert(messageText.text);
                    return false;
                }
                saveSettings();
                doc.selection = null;
                previewGroup.selected = true;
                return true;
            };
            api.setPreview = function(on) {
                previewEnabled = on;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                app.redraw();
            };
            return null;

            function refreshEnabled() {
                pControls.input.parent.enabled = kind === 0;
                aControls.input.parent.enabled = kind !== 0;
                bControls.input.parent.enabled = kind !== 0;
                directionList.enabled = kind !== 1;
                angleControls.input.parent.enabled = mode === 0;
                slopeControls.input.parent.enabled = mode === 1;
                x0Controls.input.parent.enabled = mode === 2;
                y0Controls.input.parent.enabled = mode === 2;
                checkBoxes.chord.enabled = mode === 2;
            }

            function addCheckRow(parent, items) {
                var row = parent.add("group");
                for (var i = 0; i < items.length; i++) {
                    var check = row.add("checkbox", undefined, items[i][1]);
                    check.preferredSize.width = 120;
                    bindOption(check, items[i][0]);
                    checkBoxes[items[i][0]] = check;
                }
            }

            function bindOption(check, key) {
                check.value = opt[key];
                check.onClick = function() {
                    opt[key] = check.value;
                    updatePreview();
                };
            }

            // -------------------------------------------------------
            // 미리보기
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                if (previewEnabled) buildPreview();
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup !== null) {
                    try { previewGroup.remove(); } catch (e) {}
                }
                previewGroup = null;
            }

            function buildPreview() {
                if (kind === 0 && Math.abs(pValue) < 1e-9) {
                    messageText.text = "포물선은 p가 0이 아니어야 함";
                    return;
                }
                var drawing = buildTangent({
                    kind: kind, vertical: direction === 1, p: pValue, a: aValue, b: bValue, mode: mode, angle: angle, slope: slope,
                    x0: x0Value, y0: y0Value, unit: unitMm * MM_TO_PT, tick: TICK_MM * MM_TO_PT, equation: opt.equation,
                    lineText: opt.lineText, names: opt.names, coords: opt.coords, chord: opt.chord, grid: opt.grid, numbers: opt.numbers
                });
                messageText.text = drawing.notes.length > 0 ? drawing.notes.join("\n") : " ";

                previewGroup = layer.groupItems.add();
                previewGroup.name = "이차곡선 접선";
                for (var i = 0; i < drawing.lines.length; i++) addPath(drawing.lines[i]);
                for (var a = 0; a < drawing.arrows.length; a++) addArrow(drawing.arrows[a]);
                for (var d = 0; d < drawing.dots.length; d++) addDot(drawing.dots[d]);
                for (var t = 0; t < drawing.texts.length; t++) addLabel(drawing.texts[t]);
                if (typeof untangleLabels === "function") untangleLabels(previewGroup, drawing);
                previewGroup.translate(viewCenter[0] + offsetXmm * MM_TO_PT, viewCenter[1] + offsetYmm * MM_TO_PT);
            }

            // line: {points:[{anchor,left,right}], closed, kind:"axis"|"tick"|"main"|"guide"|"grid"}
            function addPath(line) {
                var path = previewGroup.pathItems.add();
                var anchors = [], curved = false;
                for (var i = 0; i < line.points.length; i++) {
                    anchors.push(line.points[i].anchor);
                    if (line.points[i].left !== line.points[i].anchor || line.points[i].right !== line.points[i].anchor) curved = true;
                }
                path.setEntirePath(anchors);
                if (curved) {
                    for (var j = 0; j < line.points.length; j++) {
                        var point = path.pathPoints[j];
                        point.leftDirection = line.points[j].left;
                        point.rightDirection = line.points[j].right;
                    }
                }
                path.closed = !!line.closed;
                path.filled = false;
                path.stroked = true;
                path.strokeColor = makeGray(line.kind === "grid" ? GRID_K : 100);
                path.strokeWidth = line.kind === "main" ? MAIN_PT : (line.kind === "axis" ? AXIS_PT : (line.kind === "tick" ? TICK_PT : (line.kind === "grid" ? GRID_PT : GUIDE_PT)));
                path.strokeCap = StrokeCap.BUTTENDCAP;
                path.strokeJoin = StrokeJoin.ROUNDENDJOIN;
                if (line.kind === "guide") path.strokeDashes = GUIDE_DASH;
                if (line.kind === "grid") path.zOrder(ZOrderMethod.SENDTOBACK);
            }

            // 끝이 tip, 방향 dir인 채운 화살촉 (뒤가 notch만큼 파인 모양)
            function addArrow(arrow) {
                var shape = ARROW;
                var head = headShapeFor(arrow.tip, arrow.dir, shape);
                var path = previewGroup.pathItems.add();
                path.setEntirePath(head.points);
                path.closed = head.closed;
                paintHead(path, head.closed, makeGray(100));
            }

            function addDot(at) {
                var r = DOT_RADIUS_MM * MM_TO_PT;
                var circle = previewGroup.pathItems.ellipse(at[1] + r, at[0] - r, r * 2, r * 2);
                circle.stroked = false;
                circle.filled = true;
                circle.fillColor = makeGray(100);
            }

            // at에서 dir 쪽으로 간격(+clear)을 두고 글자의 가까운 가장자리가 오게 둔다. sup: 위첨자 글자 위치
            // 쌓은 분수 라벨(\frac{1}{2}, frac(1,2))의 글상자와 막대 (05_수학/math_label_helper.jsxinc의 buildStackedLabel이 부른다)
            function stackFrame(group, str, size, upright) {
                var frame = group.textFrames.add();
                frame.contents = str.replace(/\u00B0/g, "\u02D8");
                var attributes = frame.textRange.characterAttributes;
                attributes.size = size;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, upright);
                return frame;
            }

            function stackBar(group, x0, x1, y) {
                var bar = group.pathItems.add();
                bar.setEntirePath([[x0, y], [x1, y]]);
                bar.filled = false;
                bar.stroked = true;
                bar.strokeColor = makeGray(100);
                bar.strokeWidth = 0.4;
                return bar;
            }

            function addLabel(label) {
                if (typeof buildStackedLabel === "function" && hasFractionText(label.text)) {
                    buildStackedLabel(previewGroup, label, fontPt, LABEL_GAP_MM * MM_TO_PT, stackFrame, stackBar);
                    return;
                }
                var frame = previewGroup.textFrames.add();
                frame.contents = label.text;
                var range = frame.textRange;
                var attributes = range.characterAttributes;
                attributes.size = fontPt;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, label.upright);
                if (label.sup) {
                    for (var s = 0; s < label.sup.length; s++) {
                        var supAttributes = frame.textRange.characters[label.sup[s]].characterAttributes;
                        supAttributes.baselinePosition = FontBaselineOption.SUPERSCRIPT;
                    }
                }
                var b = textBounds(frame);
                var halfW = (b[2] - b[0]) / 2, halfH = (b[1] - b[3]) / 2;
                var dir = label.dir;
                var reach = (label.clear || 0) + LABEL_GAP_MM * MM_TO_PT + halfW * Math.abs(dir[0]) + halfH * Math.abs(dir[1]);
                var x = label.at[0] + dir[0] * reach, y = label.at[1] + dir[1] * reach;
                frame.translate(x + negativeNumberShift(frame, dir) - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2);
            }

            // 글자 서체 (07_문자/한글·영문 서체 적용.jsx 규칙): 한글·공백 Spoqa, 영문·숫자 GSMediumB1(기준선 +0.5pt), 소문자 변수 GSMediItaC1,
            // GSMediumB1에 없는 기호(′, √)는 HancomEQN. 점 이름·숫자(upright)는 똑바로
            function applyTextFonts(frame, upright) {
                var text = frame.contents;
                for (var i = 0; i < text.length; i++) {
                    var code = text.charCodeAt(i);
                    var character = frame.textRange.characters[i];
                    var attributes = character.characterAttributes;
                    if ((code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E) || code === 32 || code === 160) {
                        attributes.textFont = korFont;
                        attributes.baselineShift = 0;
                    } else if (code > 126 && code !== 0x02D8) {
                        attributes.textFont = eqnFont;
                        attributes.baselineShift = 0;
                    } else if (!upright && code >= 97 && code <= 122) {
                        attributes.textFont = italicFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    } else {
                        attributes.textFont = engFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    }
                }
            }

            function findTextFont(names) {
                return findRuleFont(names);
            }

            // 잠기거나 숨긴 레이어에 넣으면 MRAP 오류가 난다. 편집할 수 있는 레이어를 고른다
            function findEditableLayer() {
                var active = doc.activeLayer;
                if (!active.locked && active.visible) return active;
                for (var i = 0; i < doc.layers.length; i++) {
                    if (!doc.layers[i].locked && doc.layers[i].visible) return doc.layers[i];
                }
                return doc.layers.add();
            }

            // K값(0~100)만 있는 회색. RGB 문서면 같은 밝기의 회색으로
            function makeGray(k) {
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    var cmyk = new CMYKColor();
                    cmyk.cyan = 0;
                    cmyk.magenta = 0;
                    cmyk.yellow = 0;
                    cmyk.black = k;
                    return cmyk;
                }
                var value = Math.round(255 * (1 - k / 100));
                var rgb = new RGBColor();
                rgb.red = value;
                rgb.green = value;
                rgb.blue = value;
                return rgb;
            }

            // -------------------------------------------------------
            // 계산 (일러 DOM을 쓰지 않는다 → tests/check-conic-tangent.js). 원점 (0,0), 1 = unit pt
            // -------------------------------------------------------
            // 곡선 αx²+βy²+γx+δy+ε=0의 계수 (실제 좌표, 세로 방향 반영)
            function conicQuadratic(o) {
                if (o.kind === 0) return o.vertical ? { al: 1, be: 0, ga: 0, de: -4 * o.p, ep: 0 } : { al: 0, be: 1, ga: -4 * o.p, de: 0, ep: 0 };
                if (o.kind === 1) return { al: 1 / (o.a * o.a), be: 1 / (o.b * o.b), ga: 0, de: 0, ep: -1 };
                return { al: 1 / (o.a * o.a), be: -1 / (o.b * o.b), ga: 0, de: 0, ep: o.vertical ? 1 : -1 };
            }

            function conicValue(Q, x, y) {
                return Q.al * x * x + Q.be * y * y + Q.ga * x + Q.de * y + Q.ep;
            }

            // 점 X의 극선 (X가 곡선 위면 X에서의 접선). {a, b, c}는 ax+by+c=0, (a, b)가 단위 벡터. 선이 없으면 null
            function polarLine(Q, X) {
                return normalLine(Q.al * X[0] + Q.ga / 2, Q.be * X[1] + Q.de / 2, Q.ga * X[0] / 2 + Q.de * X[1] / 2 + Q.ep);
            }

            function normalLine(a, b, c) {
                var length = Math.sqrt(a * a + b * b);
                if (length < 1e-12) return null;
                return { a: a / length, b: b / length, c: c / length };
            }

            // 직선 L과 곡선의 교점 (0~2개, x가 작은 것부터)
            function meetLine(Q, L) {
                var p0 = [-L.a * L.c, -L.b * L.c], d = [-L.b, L.a];
                var A2 = Q.al * d[0] * d[0] + Q.be * d[1] * d[1];
                var B2 = 2 * Q.al * p0[0] * d[0] + 2 * Q.be * p0[1] * d[1] + Q.ga * d[0] + Q.de * d[1];
                var C2 = conicValue(Q, p0[0], p0[1]);
                var ts = [];
                if (Math.abs(A2) < 1e-12) {
                    if (Math.abs(B2) > 1e-12) ts.push(-C2 / B2);
                } else {
                    var D = B2 * B2 - 4 * A2 * C2;
                    if (D > 1e-12) ts.push((-B2 - Math.sqrt(D)) / (2 * A2), (-B2 + Math.sqrt(D)) / (2 * A2));
                    else if (D > -1e-12) ts.push(-B2 / (2 * A2));
                }
                var points = [];
                for (var i = 0; i < ts.length; i++) points.push([p0[0] + d[0] * ts[i], p0[1] + d[1] * ts[i]]);
                points.sort(function(u, v) { return u[0] - v[0] || u[1] - v[1]; });
                return points;
            }

            // 기울기 m인 접선 y=mx+k의 k와 접점. y=mx+k를 넣은 x의 이차식의 판별식이 0인 k를 푼다
            function slopeTangents(Q, m) {
                var A2 = Q.al + Q.be * m * m;
                if (Math.abs(A2) < 1e-12) return [];   // 포물선의 축·쌍곡선의 점근선과 나란한 직선은 한 점에서 만나기만 한다
                var qa = -4 * Q.al * Q.be, qb = 4 * Q.be * m * Q.ga - 4 * Q.al * Q.de;
                var qc = (Q.ga + Q.de * m) * (Q.ga + Q.de * m) - 4 * A2 * Q.ep;
                var ks = [];
                if (Math.abs(qa) < 1e-12) {
                    if (Math.abs(qb) > 1e-12) ks.push(-qc / qb);
                } else {
                    var D = qb * qb - 4 * qa * qc;
                    if (D > 1e-12) ks.push((-qb + Math.sqrt(D)) / (2 * qa), (-qb - Math.sqrt(D)) / (2 * qa));
                    else if (D > -1e-12) ks.push(-qb / (2 * qa));
                }
                ks.sort(function(u, v) { return v - u; });
                var list = [];
                for (var i = 0; i < ks.length; i++) {
                    var x = -(2 * Q.be * m * ks[i] + Q.ga + Q.de * m) / (2 * A2);
                    list.push({ k: ks[i], touch: [x, m * x + ks[i]] });
                }
                return list;
            }

            function buildTangent(o) {
                var u = o.unit;
                var out = { lines: [], arrows: [], dots: [], texts: [], notes: [], tangents: [] };
                var shape = conicShape(o), R = shape.R, Q = conicQuadratic(o);
                function W(q) { var v = shape.vertical ? [q[1], q[0]] : q; return [v[0] * u, v[1] * u]; }
                function S(q) { return [q[0] * u, q[1] * u]; }
                function real(q) { return shape.vertical ? [q[1], q[0]] : q; }
                function pathOf(points) {
                    var list = [];
                    for (var i = 0; i < points.length; i++) list.push({ anchor: W(points[i].anchor), left: W(points[i].left), right: W(points[i].right) });
                    return list;
                }

                // 축: 곡선과 점 A가 들어가게
                var A = [o.x0, o.y0];
                var xMin = -R, xMax = R, yMin = -R, yMax = R;
                if (o.mode === 2) {
                    xMin = Math.min(xMin, A[0] - 1); xMax = Math.max(xMax, A[0] + 1);
                    yMin = Math.min(yMin, A[1] - 1); yMax = Math.max(yMax, A[1] + 1);
                }
                xMin = Math.floor(xMin); xMax = Math.ceil(xMax); yMin = Math.floor(yMin); yMax = Math.ceil(yMax);
                var right = xMax + 0.6, top = yMax + 0.6;
                if (o.grid) {
                    for (var gx = xMin; gx <= xMax; gx++) if (gx !== 0) out.lines.push(straight([[gx * u, yMin * u], [gx * u, yMax * u]], "grid"));
                    for (var gy = yMin; gy <= yMax; gy++) if (gy !== 0) out.lines.push(straight([[xMin * u, gy * u], [xMax * u, gy * u]], "grid"));
                }
                out.lines.push(straight([[xMin * u, 0], [right * u - ARROW.length + ARROW.notch, 0]], "axis"));
                out.lines.push(straight([[0, yMin * u], [0, top * u - ARROW.length + ARROW.notch]], "axis"));
                out.arrows.push({ tip: [right * u, 0], dir: [1, 0] });
                out.arrows.push({ tip: [0, top * u], dir: [0, 1] });
                out.texts.push({ text: "x", at: [right * u, 0], dir: [0, -1] });
                out.texts.push({ text: "y", at: [0, top * u], dir: [-1, 0] });
                out.texts.push({ text: "O", at: [0, 0], dir: [-0.7071, -0.7071], upright: true });
                if (o.numbers) {
                    for (var tx = xMin; tx <= xMax; tx++) {
                        if (tx === 0) continue;
                        out.lines.push(straight([[tx * u, -o.tick / 2], [tx * u, o.tick / 2]], "tick"));
                        out.texts.push({ text: String(tx), at: [tx * u, 0], dir: [0, -1], clear: o.tick / 2, upright: true });
                    }
                    for (var ty = yMin; ty <= yMax; ty++) {
                        if (ty === 0) continue;
                        out.lines.push(straight([[-o.tick / 2, ty * u], [o.tick / 2, ty * u]], "tick"));
                        out.texts.push({ text: String(ty), at: [0, ty * u], dir: [-1, 0], clear: o.tick / 2, upright: true });
                    }
                }

                // 곡선과 식
                var curves = conicCurves(shape);
                for (var k = 0; k < curves.length; k++) out.lines.push({ points: pathOf(curves[k].points), closed: curves[k].closed, kind: "main" });
                var origin = { kind: o.kind, vertical: o.vertical, p: o.p, a: o.a, b: o.b, m: 0, n: 0 };
                var equation = conicEquation(origin);
                if (o.equation) out.texts.push({ text: equation.text, sup: equation.sup, at: [R * u, R * u], dir: [-0.7071, -0.7071] });
                out.notes.push(equationNote(origin, shape));

                // 접선 목록 {line, touch}
                var tangents = [], summary = "";
                if (o.mode === 0) {
                    var P = pointOnConic(shape, o.angle);
                    if (P === null) out.notes.push("P가 무한히 멀어 그릴 수 없음 (θ를 바꾼다)");
                    else {
                        var PR = real(P);
                        tangents.push({ line: polarLine(Q, PR), touch: PR });
                        summary = "P" + pointText(PR) + "에서의 접선: ";
                    }
                } else if (o.mode === 1) {
                    var list = slopeTangents(Q, o.slope);
                    for (var s = 0; s < list.length; s++) tangents.push({ line: normalLine(o.slope, -1, list[s].k), touch: list[s].touch });
                    summary = "기울기 " + numText(o.slope) + "인 접선: ";
                    if (list.length === 0) out.notes.push("기울기가 " + numText(o.slope) + "인 접선은 없음");
                } else {
                    out.dots.push(S(A));
                    out.texts.push({ text: "A" + (o.coords ? pointText(A) : ""), at: S(A), dir: unit(A), upright: true });
                    var g = conicValue(Q, A[0], A[1]);
                    if (Math.abs(g) < 1e-9) {
                        tangents.push({ line: polarLine(Q, A), touch: A });
                        out.notes.push("A가 곡선 위에 있어 A에서의 접선 하나");
                    } else {
                        var polar = polarLine(Q, A), touches = polar === null ? [] : meetLine(Q, polar);
                        for (var m = 0; m < touches.length; m++) tangents.push({ line: normalLine(touches[m][1] - A[1], A[0] - touches[m][0], touches[m][0] * A[1] - A[0] * touches[m][1]), touch: touches[m] });
                        if (touches.length === 0) out.notes.push("A에서 그은 접선은 없음 (A가 곡선 안쪽)");
                        if (o.chord && touches.length === 2) out.lines.push(straight([S(touches[0]), S(touches[1])], "guide"));
                    }
                    summary = "A" + pointText(A) + "에서 그은 접선: ";
                }

                // 접선: 그림 범위 끝까지, 식 글자는 오른쪽 끝에. 접점은 점과 P, Q
                var box = [xMin, xMax, yMin, yMax], texts = [], touchNotes = [];
                for (var t = 0; t < tangents.length; t++) {
                    var L = tangents[t].line, T = tangents[t].touch;
                    if (L === null) continue;
                    var seg = clipLine(L, box), eq = lineText(L);
                    texts.push(eq);
                    out.tangents.push({ line: L, touch: T, text: eq });
                    if (seg !== null) {
                        out.lines.push(straight([S(seg[0]), S(seg[1])], "main"));
                        if (o.lineText) out.texts.push({ text: eq, at: S(seg[1]), dir: unit([seg[1][0] - seg[0][0], seg[1][1] - seg[0][1]]) });
                    }
                    if (o.mode === 2 && Math.abs(T[0] - A[0]) < 1e-9 && Math.abs(T[1] - A[1]) < 1e-9) continue;
                    out.dots.push(S(T));
                    var name = tangents.length === 1 ? "P" : TOUCH_NAMES[t];
                    touchNotes.push(name + pointText(T));
                    if (o.names) {
                        var grad = [2 * Q.al * T[0] + Q.ga, 2 * Q.be * T[1] + Q.de];
                        out.texts.push({ text: name + (o.coords ? pointText(T) : ""), at: S(T), dir: unit(grad), upright: true });
                    }
                }
                if (texts.length > 0) out.notes.push(summary + texts.join(", "));
                if (touchNotes.length > 0 && o.mode !== 0) out.notes.push("접점 " + touchNotes.join(", "));
                return out;
            }

            // ax+by+c=0 → y=2x+√13, y=-x/2… 대신 y=-(1/2)x+3, x=3. 계수는 정수·분수·근호로 쓸 수 있으면 그렇게
            function lineText(L) {
                if (Math.abs(L.b) < 1e-12) return "x=" + signedText(-L.c / L.a);
                var m = -L.a / L.b, k = -L.c / L.b, text = "y=";
                if (Math.abs(m) > 1e-9) {
                    var mText = numText(Math.abs(m));
                    text += (m < 0 ? "-" : "") + (mText === "1" ? "" : (mText.indexOf("/") >= 0 ? "(" + mText + ")" : mText)) + "x";
                    if (Math.abs(k) > 1e-9) text += (k < 0 ? "-" : "+") + numText(Math.abs(k));
                    return text;
                }
                return text + signedText(k);
            }

            function signedText(v) {
                return (v < -1e-9 ? "-" : "") + numText(Math.abs(v));
            }

            // 0 이상의 수: 정수, 분수(분모 6까지), 근호(√13, 2√10, √13/2), 아니면 소수 둘째 자리
            function numText(v) {
                if (v < 0) return "-" + numText(-v);
                for (var q = 1; q <= 6; q++) {
                    var p = Math.round(v * q);
                    if (Math.abs(p / q - v) < 1e-9) return q === 1 ? String(p) : p + "/" + q;
                }
                for (var d = 1; d <= 6; d++) {
                    var n = Math.round(v * v * d * d);
                    if (n > 0 && Math.abs(n - v * v * d * d) < 1e-6) return radicalText(n) + (d === 1 ? "" : "/" + d);
                }
                return formatValue(v);
            }

            // -------------------------------------------------------
            // 계산 (일러 DOM을 쓰지 않는다 → tests/check-conic.js). 원점 (0,0), 1 = unit pt
            // -------------------------------------------------------
            // 표준형(주축 가로, 중심 원점)의 모양: A(주축 쪽), B, c(초점), R(그리는 반폭), 세로인지
            function conicShape(o) {
                var shape = { kind: o.kind, vertical: o.vertical, A: 0, B: 0, c: 0, p: o.p };
                if (o.kind === 0) {
                    shape.c = o.p;
                    shape.R = Math.ceil(Math.abs(o.p) * 3) + 1;
                } else if (o.kind === 1) {
                    shape.vertical = o.b > o.a;
                    shape.A = Math.max(o.a, o.b);
                    shape.B = Math.min(o.a, o.b);
                    shape.c = Math.sqrt(shape.A * shape.A - shape.B * shape.B);
                    shape.R = Math.ceil(shape.A) + 1;
                } else {
                    shape.A = o.vertical ? o.b : o.a;
                    shape.B = o.vertical ? o.a : o.b;
                    shape.c = Math.sqrt(o.a * o.a + o.b * o.b);
                    shape.R = Math.ceil(Math.max(shape.c, shape.B) * 1.5) + 1;
                }
                return shape;
            }

            // 표준형 곡선을 베지어로 (각 점 {anchor, left, right}, 표준형 좌표)
            function conicCurves(shape) {
                var R = shape.R, A = shape.A, B = shape.B;
                if (shape.kind === 1) {
                    var list = [], dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
                    for (var i = 0; i < 4; i++) {
                        var d = dirs[i], anchor = [d[0] * A, d[1] * B], t = [-d[1] * A * KAPPA, d[0] * B * KAPPA];
                        list.push({ anchor: anchor, left: [anchor[0] - t[0], anchor[1] - t[1]], right: [anchor[0] + t[0], anchor[1] + t[1]] });
                    }
                    return [{ points: list, closed: true }];
                }
                if (shape.kind === 0) {
                    // y² = 4px, |y| ≤ h (|x| ≤ R): 이차 베지어는 3차로 정확히 옮겨진다. 제어점은 두 끝 접선이 만나는 (-x끝, 0)
                    var p = shape.p, h = Math.min(R, Math.sqrt(4 * Math.abs(p) * R));
                    var x = h * h / (4 * p), Q = [-x, 0], P0 = [x, -h], P2 = [x, h];
                    var c1 = [P0[0] + (Q[0] - P0[0]) * 2 / 3, P0[1] + (Q[1] - P0[1]) * 2 / 3];
                    var c2 = [P2[0] + (Q[0] - P2[0]) * 2 / 3, P2[1] + (Q[1] - P2[1]) * 2 / 3];
                    return [{ points: [{ anchor: P0, left: P0, right: c1 }, { anchor: P2, left: c2, right: P2 }], closed: false }];
                }
                // 쌍곡선 (A cosh s, B sinh s): |x|, |y| ≤ R까지, 16칸 에르미트
                var S = Math.min(asinh(R / B), acosh(Math.max(1, R / A)));
                var curves = [];
                for (var side = 1; side >= -1; side -= 2) {
                    var points = [], N = 16;
                    for (var k = 0; k <= N; k++) {
                        var s = -S + 2 * S * k / N, h2 = 2 * S / N / 3;
                        var pt = [side * A * cosh(s), B * sinh(s)], dv = [side * A * sinh(s), B * cosh(s)];
                        points.push({ anchor: pt, left: k > 0 ? [pt[0] - dv[0] * h2, pt[1] - dv[1] * h2] : pt, right: k < N ? [pt[0] + dv[0] * h2, pt[1] + dv[1] * h2] : pt });
                    }
                    curves.push({ points: points, closed: false });
                }
                return curves;
            }

            // 표준형에서 θ에 해당하는 곡선 위의 점. 쌍곡선에서 cos θ ≈ 0이면 null
            function pointOnConic(shape, degrees) {
                var t = degrees * Math.PI / 180;
                if (shape.kind === 1) return [shape.A * Math.cos(t), shape.B * Math.sin(t)];
                if (shape.kind === 0) {
                    if (Math.abs(Math.cos(t / 2)) < 1e-3) return null;
                    var s = Math.tan(t / 2);
                    return [shape.p * s * s, 2 * shape.p * s];
                }
                if (Math.abs(Math.cos(t)) < 0.05) return null;
                return [shape.A / Math.cos(t), shape.B * Math.tan(t)];
            }

            // 식 글자와 위첨자 위치: x2/9+y2/4=1, (x-1)2/9-(y+2)2/4=-1, y2=8x, (y-1)2=-4(x+2)
            function conicEquation(o) {
                var text = "", sup = [];
                function square(name, shift) {
                    if (Math.abs(shift) < 1e-12) text += name;
                    else text += "(" + name + (shift > 0 ? "-" : "+") + formatValue(Math.abs(shift)) + ")";
                    sup.push(text.length);
                    text += "2";
                }
                function linear(name, shift) {
                    return Math.abs(shift) < 1e-12 ? name : "(" + name + (shift > 0 ? "-" : "+") + formatValue(Math.abs(shift)) + ")";
                }
                if (o.kind === 0) {
                    var coef = formatValue(4 * o.p);
                    if (o.vertical) { square("x", o.m); text += "=" + (coef === "1" ? "" : (coef === "-1" ? "-" : coef)) + linear("y", o.n); }
                    else { square("y", o.n); text += "=" + (coef === "1" ? "" : (coef === "-1" ? "-" : coef)) + linear("x", o.m); }
                    return { text: text, sup: sup };
                }
                square("x", o.m);
                text += "/" + formatValue(o.a * o.a) + (o.kind === 1 ? "+" : "-");
                square("y", o.n);
                text += "/" + formatValue(o.b * o.b) + "=" + (o.kind === 2 && o.vertical ? "-1" : "1");
                return { text: text, sup: sup };
            }

            // 창에 보이는 첫 줄: 식과 초점·준선·점근선
            function equationNote(o, shape) {
                var eq = conicEquation(o), shown = "";
                for (var i = 0; i < eq.text.length; i++) {
                    var isSup = false;
                    for (var j = 0; j < eq.sup.length; j++) if (eq.sup[j] === i) isSup = true;
                    shown += isSup ? "²" : eq.text.charAt(i);
                }
                var c = shape.c, focusText;
                if (o.kind === 0) {
                    var f = shape.vertical ? [o.m, o.n + o.p] : [o.m + o.p, o.n];
                    focusText = "초점 (" + formatValue(f[0]) + ", " + formatValue(f[1]) + "), 준선 " + (shape.vertical ? "y=" + formatValue(o.n - o.p) : "x=" + formatValue(o.m - o.p));
                } else {
                    var cText = radicalText(shape.kind === 1 ? shape.A * shape.A - shape.B * shape.B : o.a * o.a + o.b * o.b);
                    focusText = "초점 " + (shape.vertical ? "(" + formatValue(o.m) + ", " + shiftText(o.n, cText) + ")" : "(" + shiftText(o.m, cText) + ", " + formatValue(o.n) + ")");
                    if (o.kind === 2) focusText += ", 점근선 기울기 ±" + formatValue(o.b / o.a);
                }
                return shown + " · " + focusText;
            }

            function pointText(realPoint) {
                return "(" + formatValue(realPoint[0]) + ", " + formatValue(realPoint[1]) + ")";
            }

            function shiftText(shift, radical) {
                return Math.abs(shift) < 1e-12 ? "±" + radical : formatValue(shift) + "±" + radical;
            }

            // √(value): 정수면 k√m으로 줄이고, 제곱수면 정수, 아니면 소수 둘째 자리
            function radicalText(value) {
                if (Math.abs(value - Math.round(value)) > 1e-9) return formatValue(Math.sqrt(value));
                var n = Math.round(value);
                if (n === 0) return "0";
                var outside = 1, inside = n;
                for (var k = 2; k * k <= inside; k++) {
                    while (inside % (k * k) === 0) { inside /= k * k; outside *= k; }
                }
                if (inside === 1) return String(outside);
                return (outside === 1 ? "" : String(outside)) + "√" + inside;
            }

            function cosh(x) { return (Math.exp(x) + Math.exp(-x)) / 2; }
            function sinh(x) { return (Math.exp(x) - Math.exp(-x)) / 2; }
            function asinh(x) { return Math.log(x + Math.sqrt(x * x + 1)); }
            function acosh(x) { return Math.log(x + Math.sqrt(x * x - 1)); }

            // 직선이 [x0,x1]×[y0,y1] 안에 드는 선분 (Liang–Barsky). 안 지나면 null
            function clipLine(L, box) {
                var p0 = [-L.a * L.c, -L.b * L.c], d = [-L.b, L.a];
                var t0 = -1e6, t1 = 1e6;
                var checks = [[-d[0], p0[0] - box[0]], [d[0], box[1] - p0[0]], [-d[1], p0[1] - box[2]], [d[1], box[3] - p0[1]]];
                for (var i = 0; i < checks.length; i++) {
                    var pk = checks[i][0], qk = checks[i][1];
                    if (Math.abs(pk) < 1e-12) {
                        if (qk < 0) return null;
                        continue;
                    }
                    var t = qk / pk;
                    if (pk < 0) t0 = Math.max(t0, t);
                    else t1 = Math.min(t1, t);
                }
                if (t1 - t0 < 1e-9) return null;
                var a = [p0[0] + d[0] * t0, p0[1] + d[1] * t0], b = [p0[0] + d[0] * t1, p0[1] + d[1] * t1];
                return a[0] < b[0] || (Math.abs(a[0] - b[0]) < 1e-12 && a[1] < b[1]) ? [a, b] : [b, a];
            }

            function formatValue(v) {
                var r = Math.round(v * 100) / 100;
                return String(r === 0 ? 0 : r);
            }

            function unit(v) {
                var length = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
                return length > 0 ? [v[0] / length, v[1] / length] : [0.7071, 0.7071];
            }

            function straight(anchors, kind) {
                var points = [];
                for (var i = 0; i < anchors.length; i++) points.push({ anchor: anchors[i], left: anchors[i], right: anchors[i] });
                return { points: points, kind: kind };
            }

            // -------------------------------------------------------
            // 다이얼로그 부품
            // -------------------------------------------------------
            // -------------------------------------------------------
            // 다이얼로그 부품
            // -------------------------------------------------------
            // 선 두께(축·눈금·그래프·보조선·모눈): 기본값은 위 상수. 바꾼 값은 PREF_KEY + "/lines"에 따로 저장하고 다음에 불러온다
            function setLineWidth(group, value) {
                if (group === "axis") { AXIS_PT = value; }
                if (group === "tick") { TICK_PT = value; }
                if (group === "graph") { MAIN_PT = value; }
                if (group === "guide") { GUIDE_PT = value; }
                if (group === "grid") { GRID_PT = value; }
            }

            function currentLineWidth(group) {
                if (group === "axis") return AXIS_PT;
                if (group === "tick") return TICK_PT;
                if (group === "graph") return MAIN_PT;
                if (group === "guide") return GUIDE_PT;
                if (group === "grid") return GRID_PT;
                return 0;
            }

            // v2는 LINE_KEYS 순서 9칸, v1(축·그래프·보조선)도 읽는다
            function loadLineWidths() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY + "/lines"); } catch (e) { return; }
                var p = raw ? raw.split("|") : [];
                var groups;
                if (p.length === 4 && p[0] === "v1") groups = ["axis", "graph", "guide"];
                else if (p.length === 10 && p[0] === "v2") groups = LINE_KEYS;
                else return;
                for (var i = 0; i < groups.length; i++) {
                    var value = parseFloat(p[i + 1]);
                    if (!isNaN(value) && LINE_DEFAULTS.hasOwnProperty(groups[i])) setLineWidth(groups[i], Math.min(2, Math.max(0.1, value)));
                }
            }

            function saveLineWidths() {
                var parts = ["v2"];
                for (var i = 0; i < LINE_KEYS.length; i++) parts.push(LINE_DEFAULTS.hasOwnProperty(LINE_KEYS[i]) ? String(currentLineWidth(LINE_KEYS[i])) : "");
                try { app.preferences.setStringPreference(PREF_KEY + "/lines", parts.join("|")); } catch (e) {}
            }

            function addPanel(parent, title, foldKey) {
                // foldKey를 주면 접는 패널(기본 접힘)이다. body에 행을 넣는다 (헬퍼가 없으면 일반 패널)
                if (foldKey && typeof makeCollapsiblePanel === "function") {
                    var body = makeCollapsiblePanel(parent, title, true, SCRIPT_KEY + "/" + foldKey);
                    body.alignChildren = ["left", "top"];
                    body.spacing = 6;
                    return body;
                }
                var panel = parent.add("panel", undefined, title);
                panel.alignChildren = ["left", "top"];
                panel.margins = [12, 16, 12, 12];
                panel.spacing = 6;
                return panel;
            }

            function addValueRow(parent, label, unitText, value, minimum, maximum, step, decimals) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label + (unitText ? " (" + unitText + "):" : ":")).preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatNumber(value, decimals));
                input.preferredSize.width = INPUT_WIDTH;
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";
                return { input: input, slider: slider, reset: reset, min: minimum, max: maximum, step: step, decimals: decimals };
            }

            function setRowValue(controls, value) {
                controls.input.text = formatNumber(value, controls.decimals);
                try { controls.slider.value = value; } catch (e) {}
            }

            function bindValueRow(controls, setter, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    setRowValue(controls, value);
                    setter(value);
                    updatePreview();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? controls.slider.value : value);
                };
            }

            function bindPositionRow(controls, getter, setter, isX, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    var delta = (value - getter()) * MM_TO_PT;
                    setter(value);
                    setRowValue(controls, value);
                    if (delta === 0 || previewGroup === null) return;
                    previewGroup.translate(isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? getter() : value);
                };
            }

            function parseNumber(text) {
                var value = parseFloat(String(text).replace(",", ".").replace(/[^0-9.\-]/g, ""));
                return isNaN(value) ? null : value;
            }

            function clamp(value, minimum, maximum) {
                if (value < minimum) return minimum;
                if (value > maximum) return maximum;
                return value;
            }

            function roundTo(value, step) {
                return Math.round(value / step) * step;
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계와 그 단계가 보이는 소수 자리로 줄 기록을 맞춘다
            function rowStep(controls) {
                var step = Number(controls.slider.stepdelta), decimals = 0;
                if (!(step > 0) || step === controls.step) return controls.step;
                while (decimals < 6 && Math.abs(step * Math.pow(10, decimals) - Math.round(step * Math.pow(10, decimals))) > 1e-9) decimals++;
                controls.step = step;
                if (decimals > controls.decimals) controls.decimals = decimals;
                return step;
            }

            function formatNumber(value, decimals) {
                return (Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals)).toFixed(decimals);
            }


            // -------------------------------------------------------
            // 설정 저장 · 복원
            // -------------------------------------------------------
            function saveSettings() {
                saveLineWidths();
                var flags = "";
                for (var i = 0; i < FLAG_KEYS.length; i++) flags += opt[FLAG_KEYS[i]] ? "1" : "0";
                var parts = ["v1", kind, direction, pValue, aValue, bValue, mode, angle, slope, x0Value, y0Value, flags, unitMm, fontPt,
                    offsetXmm, offsetYmm, previewEnabled ? "1" : "0"];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if (p[0] !== "v1" || p.length !== 17 || p[11].length !== FLAG_KEYS.length) return;
                try {
                    kind = Math.round(restoreNumber(p[1], kind, 0, KINDS.length - 1));
                    direction = Math.round(restoreNumber(p[2], direction, 0, DIRECTIONS.length - 1));
                    pValue = restoreNumber(p[3], pValue, -5, 5);
                    aValue = restoreNumber(p[4], aValue, 0.5, 10);
                    bValue = restoreNumber(p[5], bValue, 0.5, 10);
                    mode = Math.round(restoreNumber(p[6], mode, 0, MODES.length - 1));
                    angle = restoreNumber(p[7], angle, -180, 180);
                    slope = restoreNumber(p[8], slope, -5, 5);
                    x0Value = restoreNumber(p[9], x0Value, -10, 10);
                    y0Value = restoreNumber(p[10], y0Value, -10, 10);
                    for (var i = 0; i < FLAG_KEYS.length; i++) opt[FLAG_KEYS[i]] = p[11].charAt(i) === "1";
                    unitMm = restoreNumber(p[12], unitMm, 2, 20);
                    fontPt = restoreNumber(p[13], fontPt, 5, 14);
                    offsetXmm = restoreNumber(p[14], offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    offsetYmm = restoreNumber(p[15], offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    previewEnabled = p[16] === "1";
                } catch (restoreError) {}
            }

            function restoreNumber(text, fallback, minimum, maximum) {
                var value = parseNumber(text);
                return value === null ? fallback : clamp(value, minimum, maximum);
            }

        }
        return api;
    }
    // ==== 벡터 ====
    // ==== 도형 ====
    // 평면기하 그림(삼각형·사각형·원·각·같은 길이 눈금)을 점 좌표로 그린다. 웹 도구 "기하 도형"과 같은 글 형식이다.
    // 점 이름(A(0,3) B(0,0))을 먼저 정하고 그 이름으로 선분(A-B-C-A)·점선·원(ABC 세 점, AB 지름, O:3 중심과 반지름, O~A 중심과 지나는 점)
    // ·각 표시(BAC:60° 꼭짓점 A, ABC:R 직각, BAC::2 호 2겹)·같은 길이 눈금(AB:1)·변 길이 글자(AB:5)·점 찍기를 적는다.
    // 다른 점에서 정해지는 점(중점·내분점·수선의 발·교점·회전·대칭·삼각형의 중심)은 작도 칸에 M=mid(B,C)처럼 적어 계산한다.
    // 좌표는 같은 길이 단위로 쓰고(길이가 3, 4, √13이면 그 수 그대로) 그림 크기는 가장 긴 쪽을 mm로 맞춘다. 숫자는 √·분수·π도 된다.
    // 점 이름 O_1은 O₁처럼 아래첨자가 된다. 점 이름 글자 방향은 u d l r ul ur dl dr로 고칠 수 있다.
    // 선 두께: 도형 0.8pt, 점선·치수선 0.3pt(보조선), 각 호·직각·같은 길이 눈금 0.3pt(표시), 좌표축 0.4pt. 모두 "선 두께" 패널에서 조절한다. 선택은 필요 없다.
    function makeGeometryEngine() {
        var api = {label: "도형", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "HighMathGeometry/settings";
            var MM_TO_PT = 2.834645669;
            var POSITION_LIMIT_MM = 100;
            var LABEL_WIDTH = 100;
            var INPUT_WIDTH = 50;
            var SLIDER_WIDTH = 196;
            var RESET_BUTTON_WIDTH = 34;
            var TEXT_WIDTH = 300;
            var KOR_FONT_NAME = "SpoqaHanSansNeo-Regular";
            var ENG_FONT_NAME = "GSMediumB1";
            var ITALIC_FONT_NAME = "GSMediItaC1";
            var EQN_FONT_NAME = "HancomEQN";   // GSMediumB1에 없는 기호(′, √, π, θ …)
            var GS_SYMBOLS = "˘";   // GSMediumB1에 두는 기호: 각도(° 는 ˘ 로 바꿔 쓴다)만. · ± ∞ 자리에는 첨자가 들어 있다
            var ENG_BASELINE_PT = 0.5;
            var AXIS_PT = 0.4;
            var ARROW = {length: 4.84, halfWidth: 1.573, notch: 1.24};
            registerHead(ARROW);
            var GUIDE_PT = 0.3;
            var GRID_K = 30;   // 모눈 선 색(K값)
            var MARK_PT = 0.3;
            var MARK_GAP_MM = 0.7;
            var STEP_FIELDS = ["segmentText", "dashedText", "arrowText", "circleText", "ellipseText", "parabolaText", "hyperbolaText", "arcText", "fillText", "angleText", "tickText", "lengthText", "vectorText", "dotText", "labelDirText", "areaText"];
            var TRACE_MM = 3;      // 작도 흔적 호가 지나는 점 양쪽으로 뻗는 길이
            var SYMBOL_MM = 0.6;   // 같은 각 기호(•·∘·×)의 반지름·반 너비 (• 지름 약 1 mm)
            var DOT_RADIUS_MM = 0.6;
            var GUIDE_DASH = [2, 1.5];
            var DIMENSION_LABEL_GAP_MM = 0.7;
            var KAPPA = 0.5522847498;
            var DIRS = {u: [0, 1], d: [0, -1], l: [-1, 0], r: [1, 0], ul: [-1, 1], ur: [1, 1], dl: [-1, -1], dr: [1, -1]};
            var OVER_ARROW = { length: 1.4, halfWidth: 0.55, notch: 0.3 };   // 글자 위 화살표 (9pt 기준, 벡터 이름)
            var TEXT_KEYS = ["pointsText", "segmentText", "dashedText", "circleText", "ellipseText", "angleText", "tickText", "lengthText", "dotText", "labelDirText", "arrowText", "arcText", "fillText", "constructText", "areaText", "locusText", "parabolaText", "hyperbolaText", "vectorText"];

            var doc = app.activeDocument;
            var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
            var layer = findEditableLayer();
            var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
            var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);
            var italicFont = findTextFont([ITALIC_FONT_NAME, ENG_FONT_NAME]);
            var eqnFont = findTextFont([EQN_FONT_NAME, ENG_FONT_NAME]);

            // 옵션
            var text = {pointsText: "A(0,3) B(0,0) C(4,0)", segmentText: "A-B-C-A", dashedText: "", circleText: "", ellipseText: "", arrowText: "", arcText: "", fillText: "",
                angleText: "ABC:R", tickText: "", lengthText: "AB:3, BC:4", dotText: "", labelDirText: "", constructText: "", areaText: "", locusText: "", parabolaText: "", hyperbolaText: "", vectorText: ""};
            var showNames = true;
            var stepCount = 0;   // 작도 단계: 0이면 모두, k면 작도 칸의 앞 k개만 (보기용이라 저장하지 않는다)
            var showAxes = false;
            var showGrid = false;   // 모눈(격자): gridStep 배수마다 가는 선
            var axisNumbers = false;   // 좌표축 눈금 숫자
            var gridStep = 1;
            var showAsymptotes = false;   // 쌍곡선 점근선 (점선)
            var sizeMm = 50;
            var fontPt = 8;
            var labelGapMm = 1.2;
            var arcRadiusMm = 3;
            var tickMm = 1.6;
            var strokePt = 0.8;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            var showDimensions = true;
            var dimensionRiseMm = 3;
            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = {gridStep: gridStep, sizeMm: sizeMm, fontPt: fontPt, labelGapMm: labelGapMm, arcRadiusMm: arcRadiusMm, tickMm: tickMm, strokePt: strokePt,
                offsetXmm: offsetXmm, offsetYmm: offsetYmm, dimensionRiseMm: dimensionRiseMm};
            applySettings();
            loadDimensionSettings();
            var LINE_DEFAULTS = {axis: AXIS_PT, guide: GUIDE_PT, mark: MARK_PT};
            var LINE_KEYS = ["axis", "graph", "guide", "tick", "grid", "mark", "thin", "table", "edge"];
            loadLineWidths();

            var previewGroup = null;

            var win = page;   // 탭 페이지에 그대로 쌓는다

            var pointPanel = addPanel(win, "점");
            var inputs = {};
            addTextRow(pointPanel, "점", "pointsText", "점 이름과 좌표: A(0,3) B(0,0) C(4,0). 같은 길이 단위로 쓴다 (√13, 1/2, π도 된다). 이름은 O_1처럼 아래첨자도 된다");
            addTextRow(pointPanel, "작도", "constructText", "이름=명령(…)으로 점을 계산해 만든다(앞에서부터 차례로, 만든 점은 다른 칸에서 쓴다). mid(A,B) 중점, div(A,B,2:1) 내분점(2:-1은 외분점), along(A,B,3) A에서 B 쪽으로 3, foot(P,A,B) 수선의 발, cross(AB,CD) 교점(직선 AB, P//AB 평행선, P⊥AB 수선, 원 ABC·O:3·O~A; 둘째 교점은 cross(…,2), 안 쓰면 이미 있는 점이 아닌 쪽), rot(P,O,60) 반시계 60° 회전, ref(P,A,B)·ref(P,O) 대칭점, centroid·circum·incenter·ortho(A,B,C) 무게중심·외심·내심·수심, bisect(A,B,C) ∠B의 이등분선과 AC의 교점(bisect(A,B,C,out)은 바깥각), excenter(A,B,C) A의 맞은편 방심, tan(P,O~A) P에서 원에 그은 접선의 접점(tan(P,O~A,2)는 다른 접점)");
            addTextRow(pointPanel, "자취", "locusText", "작도 칸에 t를 쓰고(P=rot(A,O,t), P=along(A,B,t)) 여기에 P:0~360처럼 쓰면 t를 0부터 360까지 바꿔 가며 점 P가 지나는 길을 그린다. P:0~360:90은 그림 속 점 P를 t=90 자리에 둔다(없으면 시작값)");
            var stepControls = addValueRow(pointPanel, "작도 단계", "", stepCount, 0, 20, 1, 0);
            stepControls.input.helpTip = "0이면 모두. k로 두면 작도 칸의 앞 k개만 계산하고 아직 안 만든 점을 쓰는 선·표시는 빼서 작도 순서 그림(①, ②, …)을 만든다. 단계마다 크기·자리는 전체 그림과 같다";
            addTextRow(pointPanel, "선분", "segmentText", "이어 그릴 점 이름: A-B-C-A, A-D (쉼표로 나눈다)");
            addTextRow(pointPanel, "점선", "dashedText", "점선으로 이을 점 이름: A-D");
            addTextRow(pointPanel, "화살표", "arrowText", "끝에 화살촉이 있는 선분(벡터). O-A는 O에서 A로, O-A-B는 O→A, A→B (쉼표로 여러 개)");
            addTextRow(pointPanel, "원", "circleText", "ABC 세 점을 지나는 원, AB 지름이 AB인 원, O:3 중심 O·반지름 3, (1,2):3 좌표 중심, O~A 중심 O에 A를 지나는 원, in(ABC) 내접원, ex(ABC,A) A의 맞은편 방접원");
            addTextRow(pointPanel, "타원", "ellipseText", "O:6x4 중심 O·가로 반지름 6·세로 반지름 4, (1,2):6x4 좌표 중심, 6x4 중심 원점 (쉼표로 여러 개, x 대신 ×도 된다)");
            addTextRow(pointPanel, "포물선", "parabolaText", "V:2:r 꼭짓점 V, 초점까지 2, 오른쪽으로 열림(y²=8x 꼴). 방향은 r 오른쪽·l 왼쪽·u 위·d 아래, 뒤에 :6은 축을 따라 6까지(안 쓰면 4p). (1,0):1:u 좌표 꼭짓점, 1:r 꼭짓점 원점 (쉼표로 여러 개)");
            addTextRow(pointPanel, "쌍곡선", "hyperbolaText", "O:3x2 중심 O, x²/3²-y²/2²=1(꼭짓점이 가로), O:3x2:y는 =-1(꼭짓점이 세로), 뒤에 :5는 가지가 |y|≤5(:y면 |x|≤5)까지(안 쓰면 1.5·큰 반지름). 3x2 중심 원점 (쉼표로 여러 개)");
            addTextRow(pointPanel, "호", "arcText", "O:A>B 중심 O, 점 A에서 B 쪽으로 반시계로 도는 호(O:A<B는 시계), AC:u AC를 지름으로 하는 반원(바깥쪽 u 위·d 아래·l 왼쪽·r 오른쪽), O:~A O를 중심으로 A를 지나는 짧은 작도 흔적 호(가는 선). 뒤에 :4π는 호 가운데 바깥 글자, :| :|| :|||는 같은 호 눈금(O:A>B:|:4π처럼 함께). 쉼표로 여러 개");
            addTextRow(pointPanel, "색칠", "fillText", "경로를 >로 이어 칠한다(저절로 닫힘). 점 이름은 직선, arc+(O,B)·arc-(O,B)는 지금 점에서 B 방향까지 O를 중심으로 반시계·시계로 도는 호, circle(O,3)·circle(O,A)는 원판. 뒤의 :30은 농도(K, 안 쓰면 20)");
            addTextRow(pointPanel, "각", "angleText", "BAC:60° (꼭짓점 A에서 AB와 AC 사이의 각), ABC:R 직각 표시, BAC 글자 없이 호, BAC:60°:2 호 2겹, ABD:• 같은 각 기호(• ∘ ×), ABD:•:0 호 없이 기호만, BAC:? 좌표로 잰 각도(60°)");

            var markPanel = addPanel(win, "표시");
            addTextRow(markPanel, "같은 길이", "tickText", "AB:1, CD:2 — 변 가운데에 눈금 1~3개, AB:> · AB:>> 평행 표시");
            addTextRow(markPanel, "변 길이", "lengthText", "AB:5, BC:2√3 — 변 가운데에서 바깥쪽에 글자. AB:?는 좌표로 잰 길이(√13, 2√2, 2.5)");
            addTextRow(markPanel, "벡터 이름", "vectorText", "OA:a 변(화살표) OA 가운데 바깥쪽에 a⃗. 소문자마다 글자 위 화살표를 얹는다(AB:2a-b → 2a⃗-b⃗). 쉼표로 여러 개");
            addTextRow(markPanel, "넓이", "areaText", "ABC — 다각형 꼭짓점들의 가운데에 좌표로 잰 넓이(6, 7.5), ABCD:S는 글자 S. 꼭짓점 셋 이상, 쉼표로 여러 개");
            addTextRow(markPanel, "점 찍기", "dotText", "점으로 찍을 점 이름: P Q");
            addTextRow(markPanel, "글자 방향", "labelDirText", "점 이름 글자 방향: A:ul, P:r (u 위, d 아래, l 왼쪽, r 오른쪽, ul·ur·dl·dr 대각선). 안 쓰면 그림 가운데에서 바깥쪽. I:x는 그 점의 이름을 쓰지 않는다(작도용 보조점)");
            var nameCheck = markPanel.add("checkbox", undefined, "점 이름 쓰기");
            nameCheck.value = showNames;
            var axesCheck = markPanel.add("checkbox", undefined, "좌표축 (원점 O)");
            axesCheck.value = showAxes;
            axesCheck.helpTip = "원점을 지나는 x축·y축과 화살촉, 글자 x·y·O. 점 좌표의 원점이 기준";
            var gridCheck = markPanel.add("checkbox", undefined, "모눈 (격자)");
            gridCheck.value = showGrid;
            gridCheck.helpTip = "점 좌표의 간격(아래 모눈·눈금 간격)마다 가는 회색 선. 좌표축이 있으면 축 자리는 건너뛴다";
            var axisNumbersCheck = markPanel.add("checkbox", undefined, "축 눈금 숫자 (좌표축 필요)");
            axisNumbersCheck.value = axisNumbers;
            axisNumbersCheck.helpTip = "좌표축 위에 모눈·눈금 간격마다 눈금선과 숫자";
            var asymptoteCheck = markPanel.add("checkbox", undefined, "쌍곡선 점근선 (점선)");
            asymptoteCheck.value = showAsymptotes;

            var sizePanel = addPanel(win, "크기");
            var sizeControls = addValueRow(sizePanel, "그림 크기", "mm", sizeMm, 20, 140, 1, 0);
            sizeControls.input.helpTip = "그림에서 가장 긴 쪽의 길이";
            var gridControls = addValueRow(sizePanel, "모눈·눈금 간격", "좌표", gridStep, 0.1, 100, 0.1, 1);
            gridControls.input.helpTip = "모눈 선과 축 눈금 숫자의 간격 (점 좌표 단위)";
            var fontControls = addValueRow(sizePanel, "글자 크기", "pt", fontPt, 5, 14, 0.5, 1);
            var gapControls = addValueRow(sizePanel, "글자 간격", "mm", labelGapMm, 0, 5, 0.1, 1);
            var arcControls = addValueRow(sizePanel, "각 호 반지름", "mm", arcRadiusMm, 1, 10, 0.5, 1);
            var tickControls = addValueRow(sizePanel, "눈금 길이", "mm", tickMm, 0.5, 5, 0.1, 1);

            var messageText = win.add("statictext", undefined, " ", {multiline: true});
            messageText.preferredSize = [380, 32];

            var lineWidthPanel = addPanel(win, "선 두께", "lineWidths");
            var axisWidthControls = addValueRow(lineWidthPanel, "축", "pt", currentLineWidth("axis"), 0.1, 2, 0.1, 1);
            var strokeControls = addValueRow(lineWidthPanel, "도형·변", "pt", strokePt, 0.1, 1.5, 0.1, 1);
            var guideWidthControls = addValueRow(lineWidthPanel, "보조선", "pt", currentLineWidth("guide"), 0.1, 2, 0.1, 1);
            var markWidthControls = addValueRow(lineWidthPanel, "표시", "pt", currentLineWidth("mark"), 0.1, 2, 0.1, 1);
            guideWidthControls.input.helpTip = "점선 선분, 변 길이의 점선 치수선";
            markWidthControls.input.helpTip = "각 호, 직각 표시, 같은 길이 눈금";
            bindValueRow(axisWidthControls, function(value) { setLineWidth("axis", value); }, LINE_DEFAULTS.axis);
            bindValueRow(guideWidthControls, function(value) { setLineWidth("guide", value); }, LINE_DEFAULTS.guide);
            bindValueRow(markWidthControls, function(value) { setLineWidth("mark", value); }, LINE_DEFAULTS.mark);

            var positionPanel = addPanel(win, "위치");
            var offsetXControls = addValueRow(positionPanel, "가로", "mm", offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);
            var offsetYControls = addValueRow(positionPanel, "세로", "mm", offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);

            nameCheck.onClick = function() { showNames = nameCheck.value; updatePreview(); };
            axesCheck.onClick = function() { showAxes = axesCheck.value; updatePreview(); };
            gridCheck.onClick = function() { showGrid = gridCheck.value; updatePreview(); };
            axisNumbersCheck.onClick = function() { axisNumbers = axisNumbersCheck.value; updatePreview(); };
            bindValueRow(gridControls, function(value) { gridStep = value; }, DEFAULTS.gridStep);
            asymptoteCheck.onClick = function() { showAsymptotes = asymptoteCheck.value; updatePreview(); };
            bindValueRow(sizeControls, function(value) { sizeMm = value; }, DEFAULTS.sizeMm);
            bindValueRow(stepControls, function(value) { stepCount = Math.round(value); }, 0);
            bindValueRow(fontControls, function(value) { fontPt = value; }, DEFAULTS.fontPt);
            bindValueRow(strokeControls, function(value) { strokePt = value; }, DEFAULTS.strokePt);
            bindValueRow(gapControls, function(value) { labelGapMm = value; }, DEFAULTS.labelGapMm);
            bindValueRow(arcControls, function(value) { arcRadiusMm = value; }, DEFAULTS.arcRadiusMm);
            bindValueRow(tickControls, function(value) { tickMm = value; }, DEFAULTS.tickMm);
            // 위치는 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindPositionRow(offsetXControls, function() { return offsetXmm; }, function(value) { offsetXmm = value; }, true, DEFAULTS.offsetXmm);
            bindPositionRow(offsetYControls, function() { return offsetYmm; }, function(value) { offsetYmm = value; }, false, DEFAULTS.offsetYmm);

            var dimensionPanel = addPanel(win, "치수선", "dimensions");
            var dimensionCheck = dimensionPanel.add("checkbox", undefined, "점선 치수선");
            dimensionCheck.value = showDimensions;
            dimensionCheck.helpTip = "변 길이 글자를 바깥쪽 곡선의 가운데에 두고, 글자 양쪽으로 점선 치수선을 그립니다";
            var dimensionControls = addValueRow(dimensionPanel, "높이", "mm", dimensionRiseMm, 0.5, 10, 0.5, 1);
            function enableDimensionControls() {
                dimensionControls.input.enabled = dimensionControls.slider.enabled = dimensionControls.reset.enabled = showDimensions;
            }
            dimensionCheck.onClick = function() { showDimensions = dimensionCheck.value; enableDimensionControls(); updatePreview(); };
            bindValueRow(dimensionControls, function(value) { dimensionRiseMm = value; }, DEFAULTS.dimensionRiseMm);
            enableDimensionControls();

            // 탭 호스트가 부르는 훅. 확인: 저장하고 미리보기를 결과로 남긴다. 그릴 것이 없으면 확정하지 않는다
            api.commit = function() {
                if (previewGroup === null) buildPreview();
                if (previewGroup === null) {
                    alert(messageText.text);
                    return false;
                }
                saveSettings();
                saveDimensionSettings();
                doc.selection = null;
                previewGroup.selected = true;
                return true;
            };
            api.setPreview = function(on) {
                previewEnabled = on;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                app.redraw();
            };
            return null;

            function addTextRow(parent, label, key, tip) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label + ":").preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, text[key]);
                input.preferredSize.width = TEXT_WIDTH;
                input.helpTip = tip;
                input.onChange = function() { text[key] = input.text; updatePreview(); };
                inputs[key] = input;
            }

            // -------------------------------------------------------
            // 미리보기
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                if (previewEnabled) buildPreview();
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup !== null) {
                    try { previewGroup.remove(); } catch (e) {}
                }
                previewGroup = null;
            }

            function buildPreview() {
                var drawing = buildGeometry();
                messageText.text = drawing.notes.length > 0 ? drawing.notes.join("\n") : " ";
                if (drawing.lines.length === 0 && drawing.dots.length === 0 && drawing.texts.length === 0) return;
                previewGroup = layer.groupItems.add();
                previewGroup.name = "도형";
                for (var i = 0; i < drawing.lines.length; i++) addPath(drawing.lines[i]);
                for (var ar = 0; ar < drawing.arrows.length; ar++) addArrow(drawing.arrows[ar]);
                for (var d = 0; d < drawing.dots.length; d++) addDot(drawing.dots[d]);
                for (var t = 0; t < drawing.texts.length; t++) addLabel(drawing.texts[t]);
                if (typeof untangleLabels === "function") untangleLabels(previewGroup, drawing);
                for (var dm = 0; dm < drawing.texts.length; dm++) addDimension(drawing.texts[dm]);
                previewGroup.translate(viewCenter[0] + offsetXmm * MM_TO_PT, viewCenter[1] + offsetYmm * MM_TO_PT);
            }

            // line: {points:[{anchor,left,right}], closed, kind:"main"|"dashed"|"mark"}
            function addPath(line) {
                var path = previewGroup.pathItems.add();
                var anchors = [], curved = false;
                for (var i = 0; i < line.points.length; i++) {
                    anchors.push(line.points[i].anchor);
                    if (line.points[i].left !== line.points[i].anchor || line.points[i].right !== line.points[i].anchor) curved = true;
                }
                path.setEntirePath(anchors);
                if (curved) {
                    for (var j = 0; j < line.points.length; j++) {
                        var point = path.pathPoints[j];
                        point.leftDirection = line.points[j].left;
                        point.rightDirection = line.points[j].right;
                    }
                }
                path.closed = !!line.closed;
                if (line.kind === "fill") {
                    path.filled = true;
                    path.fillColor = makeGray(line.fillK);
                    path.stroked = false;
                    return;
                }
                path.filled = false;
                path.stroked = true;
                path.strokeColor = makeGray(line.kind === "grid" ? GRID_K : 100);
                path.strokeWidth = line.kind === "grid" ? GUIDE_PT : (line.kind === "mark" ? MARK_PT : ((line.kind === "dimension" || line.kind === "dashed") ? GUIDE_PT : (line.kind === "axis" ? AXIS_PT : strokePt)));
                path.strokeCap = StrokeCap.BUTTENDCAP;
                path.strokeJoin = StrokeJoin.BEVELENDJOIN;
                if (line.kind === "dashed" || line.kind === "dimension") path.strokeDashes = GUIDE_DASH;
                return path;
            }

            // 끝이 tip, 방향 dir인 채운 화살촉 (뒤가 notch만큼 파인 모양)
            function addArrow(arrow) {
                var head = headShapeFor(arrow.tip, arrow.dir, ARROW);
                var path = previewGroup.pathItems.add();
                path.setEntirePath(head.points);
                path.closed = head.closed;
                paintHead(path, head.closed, makeGray(100));
            }

            function addDot(at) {
                var r = DOT_RADIUS_MM * MM_TO_PT;
                var circle = previewGroup.pathItems.ellipse(at[1] + r, at[0] - r, r * 2, r * 2);
                circle.stroked = false;
                circle.filled = true;
                circle.fillColor = makeGray(100);
            }

            // at에서 dir 쪽으로 간격(+clear)을 두고 글자의 가까운 가장자리가 오게 둔다. sup·sub: 첨자 글자 위치
            // 쌓은 분수 라벨(\frac{1}{2}, frac(1,2))의 글상자와 막대 (05_수학/math_label_helper.jsxinc의 buildStackedLabel이 부른다)
            function stackFrame(group, str, size, upright) {
                var frame = group.textFrames.add();
                frame.contents = str.replace(/\u00B0/g, "\u02D8");
                var attributes = frame.textRange.characterAttributes;
                attributes.size = size;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, upright);
                return frame;
            }

            function stackBar(group, x0, x1, y) {
                var bar = group.pathItems.add();
                bar.setEntirePath([[x0, y], [x1, y]]);
                bar.filled = false;
                bar.stroked = true;
                bar.strokeColor = makeGray(100);
                bar.strokeWidth = 0.4;
                return bar;
            }

            // 글자 위 화살표가 있는 라벨(벡터 a⃗): over 자리의 글자를 따로 놓고 그 글자 윗변 위에 작은 화살표를 긋는다 (웹 overArrowPaths와 같은 뜻)
            function addOverLabel(label) {
                var itemsBefore = previewGroup.pageItems.length, overAt = {}, parts = [], run = "", k;
                for (k = 0; k < label.over.length; k++) overAt[label.over[k]] = true;
                for (k = 0; k < label.text.length; k++) {
                    if (overAt[k]) {
                        if (run !== "") parts.push({text: run, vector: false});
                        run = "";
                        parts.push({text: label.text.charAt(k), vector: true});
                    } else run += label.text.charAt(k);
                }
                if (run !== "") parts.push({text: run, vector: false});
                var frames = [], x = 0;
                for (k = 0; k < parts.length; k++) {
                    var piece = previewGroup.textFrames.add();
                    piece.contents = parts[k].text;
                    var pieceAttributes = piece.textRange.characterAttributes;
                    pieceAttributes.size = fontPt;
                    pieceAttributes.fillColor = makeGray(100);
                    applyTextFonts(piece, label.upright);
                    var pb = piece.geometricBounds;
                    piece.translate(x - pb[0], 0);
                    x += pb[2] - pb[0] + fontPt * 0.05;
                    frames.push(piece);
                }
                var left = Infinity, top = -Infinity, right = -Infinity, bottom = Infinity;
                for (k = 0; k < frames.length; k++) {
                    var fb = frames[k].geometricBounds;
                    left = Math.min(left, fb[0]); top = Math.max(top, fb[1]); right = Math.max(right, fb[2]); bottom = Math.min(bottom, fb[3]);
                }
                var rise = fontPt * 0.28, halfW = (right - left) / 2, halfH = (top + rise - bottom) / 2, dir = label.dir;
                var reach = (label.clear || 0) + labelGapMm * MM_TO_PT + halfW * Math.abs(dir[0]) + halfH * Math.abs(dir[1]);
                var dx = label.at[0] + dir[0] * reach - (left + right) / 2, dy = label.at[1] + dir[1] * reach - (bottom + top + rise) / 2;
                var scale = fontPt / 9;
                for (k = 0; k < frames.length; k++) {
                    frames[k].translate(dx, dy);
                    if (!parts[k].vector) continue;
                    var ob = frames[k].geometricBounds, w = ob[2] - ob[0];
                    var y = ob[1] + fontPt * 0.12, x0 = ob[0] + w * 0.1, x1 = ob[2] - w * 0.02 + fontPt * 0.1;
                    var overStart = [x0, y], overEnd = [x1 - OVER_ARROW.length * scale + OVER_ARROW.notch * scale, y];
                    addPath({points: [{anchor: overStart, left: overStart, right: overStart}, {anchor: overEnd, left: overEnd, right: overEnd}], kind: "mark"});
                    var overHead = headShapeFor([x1, y], [1, 0], OVER_ARROW, scale);
                    var overPath = previewGroup.pathItems.add();
                    overPath.setEntirePath(overHead.points);
                    overPath.closed = overHead.closed;
                    paintHead(overPath, overHead.closed, makeGray(100));
                }
                // 글자 여러 개·화살표로 된 라벨은 한 그룹으로 묶어 겹침 풀기가 한 덩어리로 옮기게 한다
                var made = previewGroup.pageItems.length - itemsBefore;
                if (made > 1) {
                    var holder = previewGroup.groupItems.add();
                    for (k = made; k >= 1; k--) previewGroup.pageItems[k].move(holder, ElementPlacement.PLACEATEND);
                    label.item = holder;
                }
            }

            function addLabel(label) {
                if (label.over && label.over.length > 0) { addOverLabel(label); return; }
                if (typeof buildStackedLabel === "function" && hasFractionText(label.text)) {
                    label.item = buildStackedLabel(previewGroup, label, fontPt, labelGapMm * MM_TO_PT, stackFrame, stackBar);
                    return;
                }
                var frame = previewGroup.textFrames.add();
                label.item = frame;
                frame.contents = label.text.replace(/°/g, "˘");
                var range = frame.textRange;
                var attributes = range.characterAttributes;
                attributes.size = fontPt;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, label.upright);
                var s;
                for (s = 0; label.sup && s < label.sup.length; s++) frame.textRange.characters[label.sup[s]].characterAttributes.baselinePosition = FontBaselineOption.SUPERSCRIPT;
                for (s = 0; label.sub && s < label.sub.length; s++) frame.textRange.characters[label.sub[s]].characterAttributes.baselinePosition = FontBaselineOption.SUBSCRIPT;
                var b = textBounds(frame);
                var halfW = (b[2] - b[0]) / 2, halfH = (b[1] - b[3]) / 2;
                var dir = label.dir;
                var gap = labelGapMm * MM_TO_PT;
                if (label.halfAngle > 0 && label.halfAngle < Math.PI / 2) {
                    // 좁은 각의 글자가 두 변에 닿지 않게 꼭짓점에서 더 멀리
                    var near = gap + halfW * Math.abs(dir[0]) + halfH * Math.abs(dir[1]);
                    var cx = label.at[0] + dir[0] * near, cy = label.at[1] + dir[1] * near;
                    var fit = Math.sqrt(halfW * halfW + halfH * halfH) / Math.sin(label.halfAngle);
                    var current = Math.sqrt((cx - label.vertex[0]) * (cx - label.vertex[0]) + (cy - label.vertex[1]) * (cy - label.vertex[1]));
                    if (fit > current) label.clear = fit - current;
                }
                var reach = (label.clear || 0) + gap + halfW * Math.abs(dir[0]) + halfH * Math.abs(dir[1]);
                var x = label.at[0] + dir[0] * reach, y = label.at[1] + dir[1] * reach;
                frame.translate(x + negativeNumberShift(frame, dir) - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2);
            }

            // 글자 서체: 한글·공백 Spoqa, 영문·숫자 GSMediumB1(기준선 +0.5pt), 소문자 변수 GSMediItaC1, 그 밖의 기호 HancomEQN. 점 이름·숫자(upright)는 똑바로
            function applyTextFonts(frame, upright) {
                var contents = frame.contents;
                for (var i = 0; i < contents.length; i++) {
                    var code = contents.charCodeAt(i);
                    var attributes = frame.textRange.characters[i].characterAttributes;
                    if ((code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E) || code === 32 || code === 160) {
                        attributes.textFont = korFont;
                        attributes.baselineShift = 0;
                    } else if (code > 126 && GS_SYMBOLS.indexOf(contents.charAt(i)) < 0) {
                        attributes.textFont = eqnFont;
                        attributes.baselineShift = 0;
                    } else if (!upright && /[a-z]/.test(contents.charAt(i)) && !/[A-Za-z]/.test(contents.charAt(i - 1)) && !/[A-Za-z]/.test(contents.charAt(i + 1))) {
                        attributes.textFont = italicFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    } else {
                        attributes.textFont = engFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    }
                }
            }

            function findTextFont(names) {
                return findRuleFont(names);
            }

            // 잠기거나 숨긴 레이어에 넣으면 MRAP 오류가 난다. 편집할 수 있는 레이어를 고른다
            function findEditableLayer() {
                var active = doc.activeLayer;
                if (!active.locked && active.visible) return active;
                for (var i = 0; i < doc.layers.length; i++) {
                    if (!doc.layers[i].locked && doc.layers[i].visible) return doc.layers[i];
                }
                return doc.layers.add();
            }

            // K값(0~100)만 있는 회색. RGB 문서면 같은 밝기의 회색으로
            function makeGray(k) {
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    var cmyk = new CMYKColor();
                    cmyk.cyan = 0;
                    cmyk.magenta = 0;
                    cmyk.yellow = 0;
                    cmyk.black = k;
                    return cmyk;
                }
                var value = Math.round(255 * (1 - k / 100));
                var rgb = new RGBColor();
                rgb.red = value;
                rgb.green = value;
                rgb.blue = value;
                return rgb;
            }

            // -------------------------------------------------------
            // 글 읽기 (일러 DOM을 쓰지 않는다)
            // -------------------------------------------------------
            // 숫자·분수·√·π 식 (2√3/3, √13, 1/2, π/3). 못 읽으면 null
            function evalNumber(source) {
                var s = String(source).split("−").join("-").split("×").join("*").split("÷").join("/").split("π").join("pi").replace(/\s/g, "");
                if (s === "") return null;
                var pos = 0;
                function peek() { return s.charAt(pos); }
                function isDigit(ch) { return ch >= "0" && ch <= "9"; }
                function startsFactor() {
                    var ch = peek();
                    return ch === "√" || ch === "(" || isDigit(ch) || ch === "." || s.substr(pos, 2) === "pi";
                }
                function expression() {
                    var value = term();
                    while (peek() === "+" || peek() === "-") {
                        var op = s.charAt(pos++);
                        var right = term();
                        value = op === "+" ? value + right : value - right;
                    }
                    return value;
                }
                function term() {
                    var value = unary();
                    while (peek() === "*" || peek() === "/" || startsFactor()) {
                        if (peek() === "*") { pos++; value = value * unary(); }
                        else if (peek() === "/") { pos++; value = value / unary(); }
                        else value = value * unary();
                    }
                    return value;
                }
                function unary() {
                    if (peek() === "-") { pos++; return -unary(); }
                    if (peek() === "+") { pos++; return unary(); }
                    var base = atom();
                    if (peek() === "^") { pos++; return Math.pow(base, unary()); }
                    return base;
                }
                function atom() {
                    var ch = peek();
                    if (ch === "(") {
                        pos++;
                        var inner = expression();
                        if (peek() !== ")") throw new Error("paren");
                        pos++;
                        return inner;
                    }
                    if (ch === "√") {
                        pos++;
                        var arg = peek() === "(" ? atom() : number();
                        if (arg < 0) throw new Error("sqrt");
                        return Math.sqrt(arg);
                    }
                    if (s.substr(pos, 2) === "pi") { pos += 2; return Math.PI; }
                    return number();
                }
                function number() {
                    var begin = pos, dots = 0;
                    while (isDigit(peek()) || peek() === ".") {
                        if (peek() === ".") dots++;
                        pos++;
                    }
                    var value = parseFloat(s.substring(begin, pos));
                    if (pos === begin || dots > 1 || isNaN(value)) throw new Error("number");
                    return value;
                }
                try {
                    var result = expression();
                    if (pos !== s.length || !isFinite(result)) return null;
                    return result;
                } catch (e) {
                    return null;
                }
            }

            // 괄호 밖의 쉼표·세미콜론·줄바꿈으로 나눈다 ("(1,2):3" 안의 쉼표는 지킨다)
            function splitItems(source) {
                var out = [], depth = 0, current = "";
                var s = String(source);
                for (var i = 0; i < s.length; i++) {
                    var ch = s.charAt(i);
                    if (ch === "(") depth++;
                    else if (ch === ")") depth = Math.max(0, depth - 1);
                    if (depth === 0 && (ch === "," || ch === ";" || ch === "\n" || ch === "\r")) { out.push(current); current = ""; } else current += ch;
                }
                out.push(current);
                var trimmed = [];
                for (var j = 0; j < out.length; j++) {
                    var item = out[j].replace(/^\s+|\s+$/g, "");
                    if (item !== "") trimmed.push(item);
                }
                return trimmed;
            }

            // "ABC", "A-B-C", "A B" → [A, B, C]. 점 이름은 긴 것부터 맞춘다 (P1, A′ 같은 이름). 모르는 글자가 있으면 null
            function tokenizeNames(source, names) {
                var s = String(source).replace(/[\s\-–−]/g, "");
                var sorted = names.slice().sort(function(a, b) { return b.length - a.length; });
                var out = [];
                var i = 0;
                while (i < s.length) {
                    var hit = null;
                    for (var k = 0; k < sorted.length; k++) {
                        if (s.substr(i, sorted[k].length) === sorted[k]) { hit = sorted[k]; break; }
                    }
                    if (hit === null) return null;
                    out.push(hit);
                    i += hit.length;
                }
                return out;
            }

            // "A(2,3) B(-1,-2)" → 이름 → [x, y]. 괄호 밖의 공백·쉼표·세미콜론은 구분자
            function readPoints(source, notes) {
                var s = String(source);
                var names = [], table = {};
                var i = 0;
                while (i < s.length) {
                    var ch = s.charAt(i);
                    if (ch === " " || ch === "," || ch === ";" || ch === "\t" || ch === "\n" || ch === "\r") { i++; continue; }
                    var open = s.indexOf("(", i);
                    var close = open >= 0 ? s.indexOf(")", open) : -1;
                    if (open < 0 || close < 0) {
                        notes.push("점 " + s.substring(i).replace(/\s+$/, ""));
                        break;
                    }
                    var name = s.substring(i, open).replace(/\s/g, "");
                    var inside = s.substring(open + 1, close);
                    var comma = inside.indexOf(",");
                    var x = comma >= 0 ? evalNumber(inside.substring(0, comma)) : null;
                    var y = comma >= 0 ? evalNumber(inside.substring(comma + 1)) : null;
                    if (x === null || y === null) notes.push("점 " + s.substring(i, close + 1));
                    else if (name === "") notes.push("점 이름 없음: (" + inside + ")");
                    else if (table.hasOwnProperty(name)) notes.push("점 이름 겹침: " + name);
                    else { table[name] = [x, y]; names.push(name); }
                    i = close + 1;
                }
                return {names: names, table: table};
            }

            // 이어 쓴 경로를 분리하지 않아 꼭짓점에서 stroke join이 적용된다.
            function readChainPaths(source, names, label, notes) {
                var paths = [], items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var chain = tokenizeNames(items[i], names);
                    if (chain === null || chain.length < 2) { notes.push(label + " " + items[i]); continue; }
                    paths.push(chain);
                }
                return paths;
            }

            // "A-B-C-A, A-D" → [[A,B],[B,C],[C,A],[A,D]]
            function readChains(source, names, label, notes) {
                var pairs = [];
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var t = tokenizeNames(items[i], names);
                    if (t === null || t.length < 2) { notes.push(label + " " + items[i]); continue; }
                    for (var k = 0; k + 1 < t.length; k++) pairs.push([t[k], t[k + 1]]);
                }
                return pairs;
            }

            // "AB:5" → {names:[A,B], text:"5"}
            function readPairTexts(source, names, label, notes) {
                var out = [];
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var colon = items[i].indexOf(":");
                    var t = tokenizeNames(colon >= 0 ? items[i].substring(0, colon) : items[i], names);
                    if (t === null || t.length !== 2) { notes.push(label + " " + items[i]); continue; }
                    out.push({names: t, text: colon >= 0 ? items[i].substring(colon + 1).replace(/^\s+|\s+$/g, "") : ""});
                }
                return out;
            }

            // 넓이: "ABC"(잰 넓이), "ABCD:S"(글자 S). 꼭짓점 셋 이상 (웹 math-geometry.js와 같다)
            function readAreas(source, names, notes) {
                var out = [];
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var colon = items[i].indexOf(":");
                    var t = tokenizeNames(colon >= 0 ? items[i].substring(0, colon) : items[i], names);
                    if (t === null || t.length < 3) { notes.push("넓이 " + items[i]); continue; }
                    var label = colon >= 0 ? items[i].substring(colon + 1).replace(/^\s+|\s+$/g, "") : "";
                    out.push({names: t, text: label === "" ? "?" : label});
                }
                return out;
            }

            // 잰 길이 글자: 제곱이 정수에 가까우면 근호로(5, √13, 2√2), 아니면 소수 둘째 자리까지
            function measureLength(d) {
                var square = d * d, n = Math.round(square), k = 1;
                if (n > 0 && Math.abs(square - n) < 1e-6 * Math.max(1, square)) {
                    for (var f = 2; f * f <= n; f++) {
                        while (n % (f * f) === 0) {
                            n /= f * f;
                            k *= f;
                        }
                    }
                    return n === 1 ? String(k) : (k === 1 ? "" : String(k)) + "√" + n;
                }
                return String(Math.round(d * 100) / 100);
            }

            // 잰 각 글자(라디안 → 도): 정수에 가까우면 60°, 아니면 소수 첫째 자리까지 36.9°
            function measureAngle(radians) {
                var degrees = radians * 180 / Math.PI, whole = Math.round(degrees);
                return (Math.abs(degrees - whole) < 1e-6 ? String(whole) : String(Math.round(degrees * 10) / 10)) + "°";
            }

            // 잰 넓이 글자: 소수 둘째 자리까지 (6, 7.5, 1.73)
            function measureArea(area) {
                return String(Math.round(area * 100) / 100);
            }

            // 자취: "P:0~360"(t를 0부터 360까지), "P:0~360:90"(그림 속 t는 90). 점 이름은 작도한 뒤에 확인한다 (웹 math-geometry.js와 같다)
            function readLoci(source, notes) {
                var out = [];
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var parts = items[i].split(":");
                    for (var q = 0; q < parts.length; q++) parts[q] = trimText(parts[q]);
                    var range = (parts[1] || "").split("~");
                    var t0 = range.length === 2 ? evalNumber(range[0]) : null, t1 = range.length === 2 ? evalNumber(range[1]) : null;
                    var t = parts.length > 2 ? evalNumber(parts[2]) : t0;
                    if (!parts[0] || parts.length > 3 || t0 === null || t1 === null || !(t1 > t0) || t === null) { notes.push("자취 " + items[i]); continue; }
                    out.push({name: parts[0].replace(/\s/g, ""), t0: t0, t1: t1, t: t, item: items[i]});
                }
                return out;
            }

            // 작도 단계: 이 항목이 아직 만들지 않은 점(later)을 쓰는지. 대문자로 시작하는 이름 덩어리마다 지금 있는 이름(known)으로는
            // 못 읽고 나중 이름까지 넣으면 읽히면 나중 점을 쓰는 것이다 (A-X처럼 원래 틀린 항목은 그대로 두어 알린다)
            function usesLater(item, known, later) {
                var runs = item.match(/[A-Z][A-Za-z0-9_']*/g) || [];
                for (var i = 0; i < runs.length; i++) {
                    if (tokenizeNames(runs[i], known) === null && tokenizeNames(runs[i], known.concat(later)) !== null) return true;
                }
                return false;
            }

            // 자취 하나: 처음 점들(baseTable)에서 작도 글의 t만 바꿔 다시 계산한 점이 지나는 곡선 조각들. 한 번도 못 구하면 null
            function traceLocus(locus, baseTable, baseNames, constructText) {
                var lastT = NaN, lastP = null;
                function at(t) {
                    if (t !== lastT) {
                        var copy = {}, copyNames = baseNames.slice();
                        for (var i = 0; i < baseNames.length; i++) copy[baseNames[i]] = baseTable[baseNames[i]];
                        readConstructions(withT(constructText, t), copy, copyNames, []);
                        lastT = t;
                        lastP = copy.hasOwnProperty(locus.name) ? copy[locus.name] : null;
                    }
                    return lastP;
                }
                function fx(t) { var p = at(t); return p ? p[0] : NaN; }
                function fy(t) { var p = at(t); return p ? p[1] : NaN; }
                // 그릴 상자: 64번 거칠게 재어 잡고 10% 넓힌다 (plotParametric의 허용 오차가 상자 크기에 맞춰진다)
                var bx0 = Infinity, bx1 = -Infinity, by0 = Infinity, by1 = -Infinity;
                for (var s = 0; s <= 64; s++) {
                    var tt = locus.t0 + (locus.t1 - locus.t0) * s / 64, x = fx(tt), y = fy(tt);
                    if (!isFinite(x) || !isFinite(y)) continue;
                    bx0 = Math.min(bx0, x); bx1 = Math.max(bx1, x); by0 = Math.min(by0, y); by1 = Math.max(by1, y);
                }
                if (!isFinite(bx0)) return null;
                var pad = 0.1 * Math.max(bx1 - bx0, by1 - by0, 1e-9);
                return plotParametric(fx, fy, locus.t0, locus.t1, bx0 - pad, bx1 + pad, by0 - pad, by1 + pad);
            }

            // 작도 글의 t(따로 떨어진 소문자 t, 2t도 된다)를 수로 바꾼다. tan(…)처럼 낱말 안의 t는 그대로
            function withT(text, value) {
                return String(text).replace(/(^|[^A-Za-z_'])t(?![A-Za-z0-9_'])/g, "$1(" + value.toFixed(12) + ")");
            }

            // 매개변수곡선 (x(t), y(t)), t0 ≤ t ≤ t1을 [x0,x1]×[y0,y1] 안에서 그린다. plotFunction과 같은 방식이다(적응 분할 →
            // 에르미트로 빼도 되는 점 지우기, 그림 제작 규칙 3.10). 점마다 접선 (dx/dt, dy/dt)을 두고, 상자 밖·정의되지 않는 곳·
            // 상자 안에서 건너뛰는 곳(불연속)에서 끊는다. 점: {t, x, y, dx, dy}
            function plotParametric(fx, fy, t0, t1, x0, x1, y0, y1) {
                var TOLERANCE = 0.004, MAX_DEPTH = 12, PIECES = 64, LIMIT = 4000;
                var mx = (x1 - x0) * 1e-9, my = (y1 - y0) * 1e-9;
                var jump = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)) / 50;
                var segments = [], current = null, count = 0;

                function value(t) {
                    var x, y;
                    try { x = fx(t); y = fy(t); } catch (e) { return null; }
                    return (typeof x === "number" && isFinite(x) && typeof y === "number" && isFinite(y)) ? [x, y] : null;
                }
                function inside(t) {
                    var p = value(t);
                    return p !== null && p[0] >= x0 - mx && p[0] <= x1 + mx && p[1] >= y0 - my && p[1] <= y1 + my;
                }
                function slope(t) {
                    var h = 1e-5 * (1 + Math.abs(t)), a = value(t - h), b = value(t + h), c = value(t);
                    if (a !== null && b !== null) return [(b[0] - a[0]) / (2 * h), (b[1] - a[1]) / (2 * h)];
                    if (b !== null && c !== null) return [(b[0] - c[0]) / h, (b[1] - c[1]) / h];
                    if (a !== null && c !== null) return [(c[0] - a[0]) / h, (c[1] - a[1]) / h];
                    return [0, 0];
                }
                function emit(t) {
                    if (current === null) {
                        current = [];
                        segments.push(current);
                    }
                    if (count++ > LIMIT) return;
                    var p = value(t), d = slope(t);
                    current.push({ t: t, x: Math.min(x1, Math.max(x0, p[0])), y: Math.min(y1, Math.max(y0, p[1])), dx: d[0], dy: d[1] });
                }
                function finish() { current = null; }
                function edge(inT, outT) {
                    for (var i = 0; i < 40; i++) {
                        var mid = (inT + outT) / 2;
                        if (inside(mid)) inT = mid;
                        else outT = mid;
                    }
                    return inT;
                }
                function refine(a, b, depth) {
                    var mid = (a + b) / 2;
                    if (!inside(mid)) {
                        var cut = edge(a, mid);
                        if (cut > a) refine(a, cut, depth + 1);
                        finish();
                        var resume = edge(b, mid);
                        emit(resume);
                        if (b > resume) refine(resume, b, depth + 1);
                        return;
                    }
                    var h = b - a, pa = value(a), pb = value(b), pm = value(mid), da = slope(a), db = slope(b);
                    var gx = (pa[0] + pb[0]) / 2 + h * (da[0] - db[0]) / 8 - pm[0], gy = (pa[1] + pb[1]) / 2 + h * (da[1] - db[1]) / 8 - pm[1];
                    if (depth < MAX_DEPTH && Math.sqrt(gx * gx + gy * gy) > TOLERANCE) {
                        refine(a, mid, depth + 1);
                        refine(mid, b, depth + 1);
                    } else if (depth >= MAX_DEPTH && Math.sqrt((pb[0] - pa[0]) * (pb[0] - pa[0]) + (pb[1] - pa[1]) * (pb[1] - pa[1])) > jump) {
                        finish();   // 아주 짧은 t 사이에서 크게 건너뛴다: 상자 안의 불연속
                        emit(b);
                    } else {
                        emit(b);
                    }
                }

                for (var i = 0; i < PIECES; i++) {
                    var a = t0 + (t1 - t0) * i / PIECES, b = t0 + (t1 - t0) * (i + 1) / PIECES;
                    var inA = inside(a), inB = inside(b);
                    if (inA && current === null) emit(a);
                    if (inA && inB) {
                        refine(a, b, 0);
                    } else if (inA) {
                        var last = edge(a, b);
                        if (last > a) refine(a, last, 0);
                        finish();
                    } else if (inB) {
                        var first = edge(b, a);
                        emit(first);
                        refine(first, b, 0);
                    } else {
                        finish();
                    }
                }
                var out = [];
                for (var k = 0; k < segments.length; k++) if (segments[k].length > 1) out.push(simplify(segments[k]));
                return out;

                // 빼도 앞뒤 점의 에르미트 곡선이 곡선에서 벗어나지 않는 점은 지운다 (직선은 두 점만 남는다)
                function simplify(points) {
                    if (points.length < 3) return points;
                    var kept = [points[0]];
                    for (var i = 1; i < points.length - 1; i++) {
                        if (!fits(kept[kept.length - 1], points[i + 1])) kept.push(points[i]);
                    }
                    kept.push(points[points.length - 1]);
                    return kept;
                }
                function fits(p, q) {
                    var h = q.t - p.t;
                    for (var j = 1; j < 8; j++) {
                        var s = j / 8, actual = value(p.t + h * s);
                        if (actual === null || !inside(p.t + h * s)) return false;
                        var s2 = s * s, s3 = s2 * s;
                        var h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
                        var ex = h00 * p.x + h10 * h * p.dx + h01 * q.x + h11 * h * q.dx - actual[0];
                        var ey = h00 * p.y + h10 * h * p.dy + h01 * q.y + h11 * h * q.dy - actual[1];
                        if (Math.sqrt(ex * ex + ey * ey) > TOLERANCE) return false;
                    }
                    return true;
                }
            }

            // 매개변수곡선 점 → 베지어: 핸들 = 이웃까지 t 간격의 1/3만큼 접선 (dx/dt, dy/dt) 방향
            function toBezierCurve(points, unit) {
                var out = [];
                for (var i = 0; i < points.length; i++) {
                    var p = points[i];
                    var anchor = [p.x * unit, p.y * unit];
                    var left = anchor, right = anchor;
                    if (i > 0) {
                        var hl = (p.t - points[i - 1].t) / 3;
                        left = [(p.x - p.dx * hl) * unit, (p.y - p.dy * hl) * unit];
                    }
                    if (i < points.length - 1) {
                        var hr = (points[i + 1].t - p.t) / 3;
                        right = [(p.x + p.dx * hr) * unit, (p.y + p.dy * hr) * unit];
                    }
                    out.push({ anchor: anchor, left: left, right: right });
                }
                return out;
            }

            // 세 점을 지나는 원. 한 직선 위의 점이면 null
            function circumcircle(a, b, c) {
                var d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
                if (Math.abs(d) < 1e-12) return null;
                var a2 = a[0] * a[0] + a[1] * a[1], b2 = b[0] * b[0] + b[1] * b[1], c2 = c[0] * c[0] + c[1] * c[1];
                var ux = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d;
                var uy = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d;
                return {c: [ux, uy], r: Math.sqrt((a[0] - ux) * (a[0] - ux) + (a[1] - uy) * (a[1] - uy))};
            }

            // 작도: 다른 점에서 계산해 점을 만든다. "M=mid(B,C), H=foot(A,B,C), P=cross(AM,O~A)". 웹 math-geometry.js의 readConstructions와 같은 규칙이다.
            //   mid(A,B) 중점 · div(A,B,m:n) 내분(m:-n은 외분) · along(A,B,d) A에서 B 쪽으로 거리 d · foot(P,A,B) 직선 AB에 내린 수선의 발
            //   cross(X,Y[,k]) 교점. X·Y는 직선 AB, 평행선 P//AB, 수선 P⊥AB(P_|_AB), 원 ABC·O:r·O~A. 교점이 둘이면 직선은 방향(A→B,
            //     수선은 AB를 반시계로 90° 돌린 쪽)을 따라 먼저 나오는 점, 두 원은 첫 원 중심에서 둘째 원 중심을 볼 때 왼쪽이 1번.
            //     k가 없으면 이미 있는 점과 겹치지 않는 쪽("다른 교점"), 그 밖에는 1번
            //   rot(P,O,θ) 반시계 θ(π가 있으면 라디안, 없으면 도) · ref(P,A,B) 직선 AB 대칭 · ref(P,O) 점 O 대칭
            //   centroid·circum·incenter·ortho(A,B,C) 무게중심·외심·내심·수심
            //   bisect(A,B,C) ∠ABC의 이등분선과 AC의 교점(AD:DC = BA:BC), bisect(A,B,C,out) 바깥각의 이등분선과 직선 AC의 교점
            //   excenter(A,B,C) A의 맞은편 방심 · tan(P,원[,k]) P에서 원(O~A·O:r·ABC)에 그은 접선의 접점. 원 중심에서 P를 볼 때
            //     왼쪽이 1번, k가 없으면 cross와 같이 이미 있는 점이 아닌 쪽. P가 원 위면 P, 원 안이면 실패
            // 앞에서부터 차례로 계산해 table·names에 더한다. 실패하면 "작도 <항목> (이유)"를 notes에 남기고 그 점은 만들지 않는다
            function ConstructFail(why) { this.why = why || ""; }

            function readConstructions(source, table, names, notes) {
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var m = items[i].match(/^([^=()]+)=\s*([A-Za-z]+)\s*\((.*)\)\s*$/);
                    var name = m ? m[1].replace(/\s/g, "") : "";
                    try {
                        if (!m || name === "") throw new ConstructFail("");
                        if (table.hasOwnProperty(name)) throw new ConstructFail("이름 겹침");
                        table[name] = constructPoint(m[2].toLowerCase(), splitItems(m[3]), table, names);
                        names.push(name);
                    } catch (e) {
                        if (!(e instanceof ConstructFail)) throw e;
                        notes.push("작도 " + items[i] + (e.why ? " (" + e.why + ")" : ""));
                    }
                }
            }

            function constructPoint(fn, args, table, names) {
                var EPS = 1e-9, scale = 1, i;
                for (i = 0; i < names.length; i++) scale = Math.max(scale, 1 + Math.abs(table[names[i]][0]), 1 + Math.abs(table[names[i]][1]));
                function fail(why) { throw new ConstructFail(why); }
                function dist(a, b) { return Math.sqrt((b[0] - a[0]) * (b[0] - a[0]) + (b[1] - a[1]) * (b[1] - a[1])); }
                function need(n) { if (args.length !== n) fail(""); }
                function num(source) { var v = evalNumber(source); if (v === null) fail(""); return v; }
                function point(source) { var t = tokenizeNames(source, names); if (t === null || t.length !== 1) fail("모르는 점"); return table[t[0]]; }
                function apart(a, b) { if (dist(a, b) < EPS * scale) fail("같은 두 점"); return [a, b]; }
                function pair(source) {
                    var t = tokenizeNames(source, names);
                    if (t === null) fail("모르는 점");
                    if (t.length !== 2) fail("");
                    return apart(table[t[0]], table[t[1]]);
                }
                function three() { need(3); return [point(args[0]), point(args[1]), point(args[2])]; }
                function footOn(p, a, b) {
                    var dx = b[0] - a[0], dy = b[1] - a[1], t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy);
                    return [a[0] + t * dx, a[1] + t * dy];
                }
                function circumcenter(a, b, c) { var o = circumcircle(a, b, c); if (o === null) fail("한 직선 위의 세 점"); return o.c; }
                function existing(p) {
                    for (var k = 0; k < names.length; k++) if (dist(p, table[names[k]]) < EPS * scale) return true;
                    return false;
                }
                // 교점이 둘이면 k번(1·2), k가 없으면 이미 있는 점과 겹치지 않는 쪽, 그 밖에는 1번
                function choose(found, raw) {
                    var pick = raw === undefined ? "" : raw.replace(/^\s+|\s+$/g, "");
                    if (pick !== "" && pick !== "1" && pick !== "2") fail("");
                    if (found.length === 1) return found[0];
                    if (pick !== "") return found[parseInt(pick, 10) - 1];
                    return existing(found[0]) && !existing(found[1]) ? found[1] : found[0];
                }
                // 직선 {p, d} 또는 원 {c, r}
                function shape(raw) {
                    var s = raw.replace(/\s/g, ""), t, q, colon, r;
                    var through = s.match(/^(.+?)(\/\/|⊥|_\|_)(.+)$/);
                    if (through) {
                        var at = point(through[1]), ends = pair(through[3]);
                        var dx = ends[1][0] - ends[0][0], dy = ends[1][1] - ends[0][1];
                        return through[2] === "//" ? {p: at, d: [dx, dy]} : {p: at, d: [-dy, dx]};
                    }
                    if (s.indexOf("~") >= 0) {
                        var parts = s.split("~");
                        if (parts.length !== 2) fail("");
                        q = apart(point(parts[0]), point(parts[1]));
                        return {c: q[0], r: dist(q[0], q[1])};
                    }
                    if (s.indexOf(":") >= 0) {
                        colon = s.lastIndexOf(":");
                        r = num(s.substring(colon + 1));
                        if (!(r > 0)) fail("");
                        return {c: point(s.substring(0, colon)), r: r};
                    }
                    t = tokenizeNames(s, names);
                    if (t === null) fail("모르는 점");
                    if (t.length === 2) { q = pair(s); return {p: q[0], d: [q[1][0] - q[0][0], q[1][1] - q[0][1]]}; }
                    if (t.length === 3) {
                        var o = circumcircle(table[t[0]], table[t[1]], table[t[2]]);
                        if (o === null) fail("한 직선 위의 세 점");
                        return {c: o.c, r: o.r};
                    }
                    return fail("");
                }
                // 교점 목록 (차례는 readConstructions 위 주석). 없으면 실패
                function intersect(x, y) {
                    var den, t, line, circle, fx, fy, a, b, c, disc, tol, out, ts, dx, dy, d, along, h2, ux, uy, bx, by, h;
                    if (x.d && y.d) {
                        den = x.d[0] * y.d[1] - x.d[1] * y.d[0];
                        if (Math.abs(den) < EPS * Math.sqrt(x.d[0] * x.d[0] + x.d[1] * x.d[1]) * Math.sqrt(y.d[0] * y.d[0] + y.d[1] * y.d[1])) fail("평행해 만나지 않음");
                        t = ((y.p[0] - x.p[0]) * y.d[1] - (y.p[1] - x.p[1]) * y.d[0]) / den;
                        return [[x.p[0] + t * x.d[0], x.p[1] + t * x.d[1]]];
                    }
                    if (x.d || y.d) {
                        line = x.d ? x : y;
                        circle = x.d ? y : x;
                        fx = line.p[0] - circle.c[0]; fy = line.p[1] - circle.c[1];
                        a = line.d[0] * line.d[0] + line.d[1] * line.d[1];
                        b = 2 * (fx * line.d[0] + fy * line.d[1]);
                        c = fx * fx + fy * fy - circle.r * circle.r;
                        disc = b * b - 4 * a * c;
                        tol = EPS * (b * b + 4 * a * (fx * fx + fy * fy + circle.r * circle.r));
                        if (disc < -tol) fail("만나지 않음");
                        ts = disc <= tol ? [-b / (2 * a)] : [(-b - Math.sqrt(disc)) / (2 * a), (-b + Math.sqrt(disc)) / (2 * a)];
                        out = [];
                        for (var k = 0; k < ts.length; k++) out.push([line.p[0] + ts[k] * line.d[0], line.p[1] + ts[k] * line.d[1]]);
                        return out;
                    }
                    dx = y.c[0] - x.c[0]; dy = y.c[1] - x.c[1];
                    d = Math.sqrt(dx * dx + dy * dy);
                    if (d < EPS * scale) fail("만나지 않음");
                    along = (x.r * x.r - y.r * y.r + d * d) / (2 * d);
                    h2 = x.r * x.r - along * along;
                    tol = EPS * x.r * x.r;
                    if (h2 < -tol) fail("만나지 않음");
                    ux = dx / d; uy = dy / d;
                    bx = x.c[0] + along * ux; by = x.c[1] + along * uy;
                    if (h2 <= tol) return [[bx, by]];
                    h = Math.sqrt(h2);
                    return [[bx - h * uy, by + h * ux], [bx + h * uy, by - h * ux]];
                }

                var a, b, c, p, o, f, list;
                if (fn === "mid") { need(2); a = point(args[0]); b = point(args[1]); return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; }
                if (fn === "div") {
                    need(3);
                    a = point(args[0]); b = point(args[1]);
                    var ratio = args[2].split(":");
                    if (ratio.length !== 2) fail("");
                    var m = num(ratio[0]), n = num(ratio[1]);
                    if (Math.abs(m + n) < EPS) fail("");
                    return [(n * a[0] + m * b[0]) / (m + n), (n * a[1] + m * b[1]) / (m + n)];
                }
                if (fn === "along") {
                    need(3);
                    list = apart(point(args[0]), point(args[1]));
                    a = list[0]; b = list[1];
                    var length = num(args[2]), ab = dist(a, b);
                    return [a[0] + length * (b[0] - a[0]) / ab, a[1] + length * (b[1] - a[1]) / ab];
                }
                if (fn === "foot") { need(3); p = point(args[0]); list = apart(point(args[1]), point(args[2])); return footOn(p, list[0], list[1]); }
                if (fn === "rot") {
                    need(3);
                    p = point(args[0]); o = point(args[1]);
                    var s = args[2].replace(/\s/g, "");
                    var angle = /π|pi/.test(s) ? num(s) : num(s.replace(/°$/, "")) * Math.PI / 180;
                    var cs = Math.cos(angle), sn = Math.sin(angle), x = p[0] - o[0], y = p[1] - o[1];
                    return [o[0] + cs * x - sn * y, o[1] + sn * x + cs * y];
                }
                if (fn === "ref") {
                    p = point(args[0]);
                    if (args.length === 2) { o = point(args[1]); return [2 * o[0] - p[0], 2 * o[1] - p[1]]; }
                    need(3);
                    list = apart(point(args[1]), point(args[2]));
                    f = footOn(p, list[0], list[1]);
                    return [2 * f[0] - p[0], 2 * f[1] - p[1]];
                }
                if (fn === "centroid") { list = three(); return [(list[0][0] + list[1][0] + list[2][0]) / 3, (list[0][1] + list[1][1] + list[2][1]) / 3]; }
                if (fn === "circum") { list = three(); return circumcenter(list[0], list[1], list[2]); }
                if (fn === "incenter") {
                    list = three(); a = list[0]; b = list[1]; c = list[2];
                    var la = dist(b, c), lb = dist(c, a), lc = dist(a, b), sum = la + lb + lc;
                    if (sum < EPS * scale) fail("같은 두 점");
                    return [(la * a[0] + lb * b[0] + lc * c[0]) / sum, (la * a[1] + lb * b[1] + lc * c[1]) / sum];
                }
                if (fn === "ortho") {
                    list = three(); o = circumcenter(list[0], list[1], list[2]);
                    return [list[0][0] + list[1][0] + list[2][0] - 2 * o[0], list[0][1] + list[1][1] + list[2][1] - 2 * o[1]];
                }
                if (fn === "cross") {
                    if (args.length !== 2 && args.length !== 3) fail("");
                    return choose(intersect(shape(args[0]), shape(args[1])), args[2]);
                }
                if (fn === "bisect") {
                    if (args.length !== 3 && args.length !== 4) fail("");
                    var outer = args.length === 4 ? args[3].replace(/\s/g, "").toLowerCase() : "";
                    if (outer !== "" && outer !== "out") fail("");
                    a = point(args[0]); b = point(args[1]); c = point(args[2]);
                    var ba = dist(b, a), bc = dist(b, c);
                    if (ba < EPS * scale || bc < EPS * scale) fail("같은 두 점");
                    // AD:DC = BA:BC. 안쪽은 내분, 바깥각은 외분(BA = BC면 바깥각의 이등분선이 AC와 평행)
                    var weight = outer ? bc - ba : bc + ba, side = outer ? -ba : ba;
                    if (Math.abs(weight) < EPS * scale) fail("평행해 만나지 않음");
                    return [(bc * a[0] + side * c[0]) / weight, (bc * a[1] + side * c[1]) / weight];
                }
                if (fn === "excenter") {
                    list = three(); a = list[0]; b = list[1]; c = list[2];
                    var ea = dist(b, c), eb = dist(c, a), ec = dist(a, b), ew = eb + ec - ea;
                    if (ew < EPS * scale) fail("한 직선 위의 세 점");
                    return [(-ea * a[0] + eb * b[0] + ec * c[0]) / ew, (-ea * a[1] + eb * b[1] + ec * c[1]) / ew];
                }
                if (fn === "tan") {
                    if (args.length !== 2 && args.length !== 3) fail("");
                    p = point(args[0]);
                    var round = shape(args[1]);
                    if (!(round.r > 0)) fail("");
                    var far = dist(p, round.c);
                    if (Math.abs(far - round.r) <= EPS * scale) return p;
                    if (far < round.r) fail("원 안의 점");
                    // 접점은 원과 지름 PO인 원의 교점이다(탈레스). 원 중심 → 지름 원 중심(P 쪽)을 볼 때 왼쪽이 1번
                    return choose(intersect(round, {c: [(p[0] + round.c[0]) / 2, (p[1] + round.c[1]) / 2], r: far / 2}), args[2]);
                }
                return fail("");
            }

            // 원: "ABC"(세 점), "AB"(지름), "O:3", "(1,2):3", "O~A", "in(ABC)"(내접원), "ex(ABC,A)"(A의 맞은편 방접원)
            function readCircles(source, table, names, notes) {
                var out = [];
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var item = items[i], circle = null, t, u;
                    var touching = item.replace(/\s/g, "").match(/^(in|ex)\((.*)\)$/i);
                    if (touching) circle = touchingCircle(touching[1].toLowerCase(), splitItems(touching[2]), table, names);
                    else if (item.indexOf("~") >= 0) {
                        var halves = item.split("~");
                        t = tokenizeNames(halves[0], names);
                        u = tokenizeNames(halves[1] || "", names);
                        if (t && u && t.length === 1 && u.length === 1) {
                            var p = table[t[0]], q = table[u[0]];
                            circle = {c: p, r: Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]))};
                        }
                    } else if (item.indexOf(":") >= 0) {
                        var colon = item.lastIndexOf(":");
                        var head = item.substring(0, colon).replace(/^\s+|\s+$/g, "");
                        var radius = evalNumber(item.substring(colon + 1));
                        var center = null;
                        if (head.charAt(0) === "(" && head.charAt(head.length - 1) === ")") {
                            var inside = head.substring(1, head.length - 1), comma = inside.indexOf(",");
                            var cx = comma >= 0 ? evalNumber(inside.substring(0, comma)) : null;
                            var cy = comma >= 0 ? evalNumber(inside.substring(comma + 1)) : null;
                            if (cx !== null && cy !== null) center = [cx, cy];
                        } else {
                            t = tokenizeNames(head, names);
                            if (t && t.length === 1) center = table[t[0]];
                        }
                        if (center && radius !== null && radius > 0) circle = {c: center, r: radius};
                    } else {
                        t = tokenizeNames(item, names);
                        if (t && t.length === 2) {
                            var a = table[t[0]], b = table[t[1]];
                            circle = {c: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
                                r: Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1])) / 2};
                        } else if (t && t.length === 3) circle = circumcircle(table[t[0]], table[t[1]], table[t[2]]);
                    }
                    if (circle) out.push(circle); else notes.push("원 " + item);
                }
                return out;
            }

            // 내접원(in, 인자 "ABC")·방접원(ex, 인자 "ABC"와 맞은편 꼭짓점). 세 점이 한 직선 위거나 못 읽으면 null
            function touchingCircle(kind, args, table, names) {
                if (args.length !== (kind === "in" ? 1 : 2)) return null;
                var t = tokenizeNames(args[0], names);
                if (t === null || t.length !== 3) return null;
                var order = t;
                if (kind === "ex") {
                    var v = tokenizeNames(args[1], names);
                    if (v === null || v.length !== 1) return null;
                    order = null;
                    for (var i = 0; i < 3; i++) if (t[i] === v[0]) order = [t[i], t[(i + 1) % 3], t[(i + 2) % 3]];
                    if (order === null) return null;
                }
                var a = table[order[0]], b = table[order[1]], c = table[order[2]];
                var la = Math.sqrt((b[0] - c[0]) * (b[0] - c[0]) + (b[1] - c[1]) * (b[1] - c[1]));
                var lb = Math.sqrt((c[0] - a[0]) * (c[0] - a[0]) + (c[1] - a[1]) * (c[1] - a[1]));
                var lc = Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]));
                var area = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) / 2, s = (la + lb + lc) / 2;
                if (area < 1e-12 * s * s) return null;
                var wa = kind === "in" ? la : -la, w = wa + lb + lc;
                return {c: [(wa * a[0] + lb * b[0] + lc * c[0]) / w, (wa * a[1] + lb * b[1] + lc * c[1]) / w], r: kind === "in" ? area / s : area / (s - la)};
            }

            // 타원: "O:6x4"(중심 O, 가로 반지름 6·세로 반지름 4), "(1,2):6x4", "6x4"(중심 원점). x 대신 ×도 된다
            function readEllipses(source, table, names, notes) {
                var out = [];
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var item = items[i];
                    var colon = item.lastIndexOf(":");
                    var head = colon >= 0 ? item.substring(0, colon).replace(/^\s+|\s+$/g, "") : "";
                    var radii = (colon >= 0 ? item.substring(colon + 1) : item).replace(/\s/g, "").split(/[x\u00D7]/);
                    var rx = radii.length === 2 ? evalNumber(radii[0]) : null, ry = radii.length === 2 ? evalNumber(radii[1]) : null;
                    var center = colon < 0 ? [0, 0] : null;
                    if (head.charAt(0) === "(" && head.charAt(head.length - 1) === ")") {
                        var inside = head.substring(1, head.length - 1), comma = inside.indexOf(",");
                        var cx = comma >= 0 ? evalNumber(inside.substring(0, comma)) : null;
                        var cy = comma >= 0 ? evalNumber(inside.substring(comma + 1)) : null;
                        if (cx !== null && cy !== null) center = [cx, cy];
                    } else if (head !== "") {
                        var t = tokenizeNames(head, names);
                        if (t && t.length === 1) center = table[t[0]];
                    }
                    if (center && rx !== null && ry !== null && rx > 0 && ry > 0) out.push({c: center, rx: rx, ry: ry});
                    else notes.push("타원 " + item);
                }
                return out;
            }

            // 점 이름·(x,y) 좌표 → 점. 못 읽으면 null
            function readPlace(head, table, names) {
                head = trimText(head);
                if (head.charAt(0) === "(" && head.charAt(head.length - 1) === ")") {
                    var inside = head.substring(1, head.length - 1), comma = inside.indexOf(",");
                    var x = comma >= 0 ? evalNumber(inside.substring(0, comma)) : null, y = comma >= 0 ? evalNumber(inside.substring(comma + 1)) : null;
                    return x !== null && y !== null ? [x, y] : null;
                }
                var t = tokenizeNames(head, names);
                return t && t.length === 1 ? table[t[0]] : null;
            }

            // 포물선 목록: "V:2:r"(꼭짓점 V, 초점까지 2, 오른쪽으로 열림), "(1,0):1:u:6"(축을 따라 6까지), "2:r"(꼭짓점 원점). 웹 math-geometry.js와 같은 뜻
            function readParabolas(source, table, names, notes) {
                var out = [], items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var parts = items[i].split(":");
                    for (var k = 0; k < parts.length; k++) parts[k] = trimText(parts[k]);
                    var origin = parts.length >= 2 && /^[rlud]$/.test(parts[1]);
                    var v = origin ? [0, 0] : readPlace(parts.shift(), table, names);
                    var p = evalNumber(parts[0] || ""), dir = parts[1];
                    var reach = parts.length > 2 ? evalNumber(parts[2]) : (p === null ? null : 4 * p);
                    if (v && p !== null && p > 0 && /^[rlud]$/.test(dir || "") && reach !== null && reach > 0 && parts.length <= 3) out.push({v: v, p: p, dir: dir, reach: reach});
                    else notes.push("포물선 " + items[i]);
                }
                return out;
            }

            // 쌍곡선 목록: "O:3x2"(x²/a²-y²/b²=1), "O:3x2:y"(=-1), "(1,0):3x2:x:5"(가지가 |y|≤5까지), "3x2"(중심 원점). 뻗는 거리를 안 쓰면 1.5·max(a, b)
            function readHyperbolas(source, table, names, notes) {
                var out = [], items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var parts = items[i].split(":");
                    for (var k = 0; k < parts.length; k++) parts[k] = trimText(parts[k]);
                    var first = parts[0].split(/[x\u00D7]/);
                    var origin = parts[0].charAt(0) !== "(" && first.length === 2 && evalNumber(first[0]) !== null;
                    var c = origin ? [0, 0] : readPlace(parts.shift(), table, names);
                    var radii = (parts[0] || "").replace(/\s/g, "").split(/[x\u00D7]/);
                    var a = radii.length === 2 ? evalNumber(radii[0]) : null, b = radii.length === 2 ? evalNumber(radii[1]) : null;
                    var axis = parts[1] || "x";
                    var reach = parts.length > 2 ? evalNumber(parts[2]) : (a !== null && b !== null ? 1.5 * Math.max(a, b) : null);
                    if (c && a !== null && b !== null && a > 0 && b > 0 && (axis === "x" || axis === "y") && reach !== null && reach > 0 && parts.length <= 3) out.push({c: c, a: a, b: b, axis: axis, reach: reach});
                    else notes.push("쌍곡선 " + items[i]);
                }
                return out;
            }

            // 포물선 (축 방향 dir: r·l·u·d): 꼭짓점 v, 초점까지 p, 꼭짓점에서 축을 따라 reach까지. 2차 곡선이라 3차 베지어 하나로 정확하다
            // 이어지는 삼항식은 괄호로 묶는다: 일러(ExtendScript)는 a ? b : c ? d : e를 (a ? b : c) ? d : e로 읽는다 (웹 math-geometry.js와 글자 그대로 같다)
            function parabolaCurve(v, p, dir, reach) {
                var u = dir === "r" ? [1, 0] : (dir === "l" ? [-1, 0] : (dir === "u" ? [0, 1] : [0, -1])), n = [-u[1], u[0]], w = 2 * Math.sqrt(p * reach);
                var p0 = [v[0] + u[0] * reach - n[0] * w, v[1] + u[1] * reach - n[1] * w], p3 = [v[0] + u[0] * reach + n[0] * w, v[1] + u[1] * reach + n[1] * w];
                var q = [2 * v[0] - (p0[0] + p3[0]) / 2, 2 * v[1] - (p0[1] + p3[1]) / 2];   // 2차 베지어의 조절점 (가운데 매개변수 점이 꼭짓점)
                return [{ anchor: p0, left: p0, right: [p0[0] + (q[0] - p0[0]) * 2 / 3, p0[1] + (q[1] - p0[1]) * 2 / 3] },
                    { anchor: p3, left: [p3[0] + (q[0] - p3[0]) * 2 / 3, p3[1] + (q[1] - p3[1]) * 2 / 3], right: p3 }];
            }

            // 쌍곡선 x²/a²-y²/b²=1 (axis "x") 또는 =-1 (axis "y")을 중심 c로 옮긴 두 가지. 가지마다 매개변수(cosh·sinh)를 8조각으로 나눈 에르미트 베지어.
            // reach: 가지가 뻗는 거리 (axis x면 |y|, y면 |x|까지)
            function hyperbolaCurves(c, a, b, axis, reach) {
                var out = [], N = 8, r = axis === "x" ? reach / b : reach / a, T = Math.log(r + Math.sqrt(r * r + 1)), h = 2 * T / N / 3;
                for (var s = -1; s <= 1; s += 2) {
                    var pts = [];
                    for (var i = 0; i <= N; i++) {
                        var t = -T + 2 * T * i / N, ch = (Math.exp(t) + Math.exp(-t)) / 2, sh = (Math.exp(t) - Math.exp(-t)) / 2;
                        var x = axis === "x" ? s * a * ch : a * sh, y = axis === "x" ? b * sh : s * b * ch;
                        var dx = axis === "x" ? s * a * sh : a * ch, dy = axis === "x" ? b * ch : s * b * sh;
                        var at = [c[0] + x, c[1] + y];
                        pts.push({ anchor: at, left: i === 0 ? at : [at[0] - dx * h, at[1] - dy * h], right: i === N ? at : [at[0] + dx * h, at[1] + dy * h] });
                    }
                    out.push(pts);
                }
                return out;
            }

            // 점근선 두 개: 중심을 지나는 기울기 ±b/a, 가지가 뻗은 곳보다 조금 더
            function asymptoteSegments(c, a, b, axis, reach) {
                var X = (axis === "x" ? reach * a / b : reach) * 1.1, Y = X * b / a;
                return [[[c[0] - X, c[1] - Y], [c[0] + X, c[1] + Y]], [[c[0] - X, c[1] + Y], [c[0] + X, c[1] - Y]]];
            }

            function trimText(s) { return String(s).replace(/^\s+|\s+$/g, ""); }

            // 호 위의 점들. 중심 c, 반지름 r, 시작 각 a0(라디안), 돌 각 sweep(반시계가 +)
            function curvePoints(c, r, a0, sweep) {
                var n = Math.max(8, Math.ceil(Math.abs(sweep) / (Math.PI / 36)));
                var out = [];
                for (var i = 0; i <= n; i++) out.push([c[0] + r * Math.cos(a0 + sweep * i / n), c[1] + r * Math.sin(a0 + sweep * i / n)]);
                return out;
            }

            function ccwSweep(a0, a1) {
                var d = (a1 - a0) % (Math.PI * 2);
                return d < 0 ? d + Math.PI * 2 : d;
            }

            // 호: "O:A>B"(중심 O, A에서 B 쪽으로 반시계), "O:A<B"(시계), "AC:u"(AC를 지름으로 하는 반원, 바깥쪽 u 위·d 아래·l 왼쪽·r 오른쪽),
            //   "O:~A"(O를 중심으로 A를 지나는 짧은 작도 흔적 호). 뒤에 ":4π"는 호 가운데 바깥의 글자, ":|"·":||"·":|||"는 같은 호 눈금
            function readArcs(source, table, names, notes) {
                var out = [];
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var item = items[i], parts = item.split(":");
                    for (var q = 0; q < parts.length; q++) parts[q] = trimText(parts[q]);
                    var head = parts.length > 1 ? parts[0] : "";
                    var rest = parts.length > 1 ? parts[1] : "";
                    var arc = null;
                    var turn = rest.indexOf(">") >= 0 ? ">" : (rest.indexOf("<") >= 0 ? "<" : null);
                    if (rest.charAt(0) === "~") {
                        var tc = tokenizeNames(head, names), tp = tokenizeNames(rest.substring(1), names);
                        if (tc && tc.length === 1 && tp && tp.length === 1) {
                            var tcen = table[tc[0]], tthr = table[tp[0]];
                            arc = {c: tcen, r: Math.sqrt((tthr[0] - tcen[0]) * (tthr[0] - tcen[0]) + (tthr[1] - tcen[1]) * (tthr[1] - tcen[1])),
                                a0: Math.atan2(tthr[1] - tcen[1], tthr[0] - tcen[0]), sweep: 0, trace: true};
                        }
                    } else if (turn) {
                        var c = tokenizeNames(head, names), ends = rest.split(turn);
                        var e0 = ends.length === 2 ? tokenizeNames(ends[0], names) : null, e1 = ends.length === 2 ? tokenizeNames(ends[1], names) : null;
                        if (c && c.length === 1 && e0 && e0.length === 1 && e1 && e1.length === 1) {
                            var center = table[c[0]], from = table[e0[0]], to = table[e1[0]];
                            var a0 = Math.atan2(from[1] - center[1], from[0] - center[0]), a1 = Math.atan2(to[1] - center[1], to[0] - center[0]);
                            arc = {c: center, r: Math.sqrt((from[0] - center[0]) * (from[0] - center[0]) + (from[1] - center[1]) * (from[1] - center[1])), a0: a0,
                                sweep: turn === ">" ? ccwSweep(a0, a1) : -ccwSweep(a1, a0)};
                        }
                    } else if (DIRS.hasOwnProperty(rest)) {
                        var t = tokenizeNames(head, names);
                        if (t && t.length === 2) {
                            var pa = table[t[0]], pb = table[t[1]];
                            var mid = [(pa[0] + pb[0]) / 2, (pa[1] + pb[1]) / 2];
                            var rr = Math.sqrt((pa[0] - pb[0]) * (pa[0] - pb[0]) + (pa[1] - pb[1]) * (pa[1] - pb[1])) / 2;
                            var s0 = Math.atan2(pa[1] - mid[1], pa[0] - mid[0]);
                            var bulge = [Math.cos(s0 + Math.PI / 2), Math.sin(s0 + Math.PI / 2)];
                            arc = {c: mid, r: rr, a0: s0, sweep: bulge[0] * DIRS[rest][0] + bulge[1] * DIRS[rest][1] >= 0 ? Math.PI : -Math.PI};
                        }
                    }
                    if (arc && arc.r > 0) {
                        for (q = 2; q < parts.length; q++) {
                            if (/^\|{1,3}$/.test(parts[q])) arc.ticks = parts[q].length; else if (parts[q]) arc.text = parts[q];
                        }
                        out.push(arc);
                    } else notes.push("호 " + item);
                }
                return out;
            }

            // 색칠: "경로:농도"(K 0~100, 안 쓰면 20). 경로는 > 로 잇는다: 점 이름(직선), arc+(O,B)·arc-(O,B)(지금 점에서 B 방향까지 반시계·시계 호), circle(O,3)·circle(O,A)(원판)
            function readFills(source, table, names, notes) {
                var out = [];
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var item = items[i], colon = item.lastIndexOf(":");
                    var tail = colon >= 0 ? trimText(item.substring(colon + 1)) : "";
                    var hasK = /^\d+(\.\d+)?$/.test(tail);
                    var pathText = trimText(hasK ? item.substring(0, colon) : item);
                    var fillK = hasK ? Math.min(100, Math.max(0, parseFloat(tail))) : 20;
                    var tokens = pathText.split(">"), pts = [], bad = false;
                    for (var k = 0; k < tokens.length && !bad; k++) {
                        var token = trimText(tokens[k]);
                        if (token === "") continue;
                        var arcM = /^arc([+-])\(([^,]+),([^)]+)\)$/.exec(token), circM = /^circle\(([^,]+),([^)]+)\)$/.exec(token);
                        if (arcM) {
                            var ac = tokenizeNames(arcM[2], names), ae = tokenizeNames(arcM[3], names);
                            if (!ac || !ae || ac.length !== 1 || ae.length !== 1 || pts.length === 0) { bad = true; break; }
                            var center2 = table[ac[0]], end = table[ae[0]], cur = pts[pts.length - 1];
                            var b0 = Math.atan2(cur[1] - center2[1], cur[0] - center2[0]), b1 = Math.atan2(end[1] - center2[1], end[0] - center2[0]);
                            var sweep2 = arcM[1] === "+" ? ccwSweep(b0, b1) : -ccwSweep(b1, b0);
                            var arcPts2 = curvePoints(center2, Math.sqrt((cur[0] - center2[0]) * (cur[0] - center2[0]) + (cur[1] - center2[1]) * (cur[1] - center2[1])), b0, sweep2);
                            for (var q = 1; q < arcPts2.length; q++) pts.push(arcPts2[q]);
                        } else if (circM) {
                            var cc = tokenizeNames(circM[1], names);
                            if (!cc || cc.length !== 1 || pts.length > 0) { bad = true; break; }
                            var center3 = table[cc[0]], second = tokenizeNames(circM[2], names), r3;
                            if (second && second.length === 1) {
                                var sp = table[second[0]];
                                r3 = Math.sqrt((sp[0] - center3[0]) * (sp[0] - center3[0]) + (sp[1] - center3[1]) * (sp[1] - center3[1]));
                            } else r3 = evalNumber(circM[2]);
                            if (r3 === null || !(r3 > 0)) { bad = true; break; }
                            var disk = curvePoints(center3, r3, 0, Math.PI * 2);
                            for (var w = 0; w < disk.length - 1; w++) pts.push(disk[w]);
                        } else {
                            var nm = tokenizeNames(token, names);
                            if (!nm) { bad = true; break; }
                            for (var z = 0; z < nm.length; z++) pts.push(table[nm[z]]);
                        }
                    }
                    if (bad || pts.length < 3) notes.push("색칠 " + item); else out.push({pts: pts, fillK: fillK});
                }
                return out;
            }

            // 각: "BAC:60°"(꼭짓점 A, 변 AB·AC), "ABC:R"(직각), "BAC"(글자 없이 호), "BAC:60°:2"(호 2겹)
            function readAngles(source, names, notes) {
                var out = [];
                var items = splitItems(source);
                for (var i = 0; i < items.length; i++) {
                    var parts = items[i].split(":");
                    var t = tokenizeNames(parts[0], names);
                    if (t === null || t.length !== 3) { notes.push("각 " + items[i]); continue; }
                    var label = (parts[1] || "").replace(/^\s+|\s+$/g, "");
                    var right = /^(r|R|직각|90°?|π\/2)$/.test(label);
                    // 같은 각 기호 •·∘·×: 각 안쪽에 도형으로 그린다. "ABD:•:0"은 호 없이 기호만
                    var symbol = right ? null : ({"\u2022": "dot", "\u25CF": "dot", "\u2218": "ring", "\u25CB": "ring", "\u00D7": "cross"})[label] || null;
                    var count = parseInt(parts[2], 10);
                    var arcs = symbol && count === 0 ? 0 : Math.min(3, Math.max(1, count || 1));
                    out.push({names: t, text: right || symbol ? "" : label, right: right, arcs: arcs, symbol: symbol});
                }
                return out;
            }

            // 글자에 ^(위첨자)·_(아래첨자)가 있으면 첨자로 나눈다 (O_1 → O₁). 없으면 글자 그대로
            function display(source) {
                if (source.indexOf("^") < 0 && source.indexOf("_") < 0) return {text: source};
                var out = "", sup = [], sub = [];
                for (var i = 0; i < source.length; i++) {
                    var ch = source.charAt(i);
                    if (ch === "*") continue;
                    if (ch === "^" || ch === "_") {
                        var marks = ch === "^" ? sup : sub;
                        var next = source.charAt(i + 1);
                        if (next === "(") {
                            var close = source.indexOf(")", i + 2);
                            if (close < 0) close = source.length;
                            for (var j = i + 2; j < close; j++) { marks.push(out.length); out += source.charAt(j); }
                            i = close;
                        } else if (next >= "0" && next <= "9") {
                            while (i + 1 < source.length && source.charAt(i + 1) >= "0" && source.charAt(i + 1) <= "9") { marks.push(out.length); out += source.charAt(++i); }
                        } else if (next !== "") {
                            marks.push(out.length);
                            out += source.charAt(++i);
                        }
                        continue;
                    }
                    out += ch;
                }
                return {text: out, sup: sup, sub: sub};
            }

            // -------------------------------------------------------
            // 그림 계산 (원점 가운데, pt)
            // -------------------------------------------------------
            function straight(anchors, kind, closed) {
                var points = [];
                for (var i = 0; i < anchors.length; i++) points.push({anchor: anchors[i], left: anchors[i], right: anchors[i]});
                return {points: points, kind: kind, closed: closed};
            }

            function circleLine(cx, cy, r) {
                var k = r * KAPPA;
                return {kind: "main", closed: true, points: [
                    {anchor: [cx + r, cy], left: [cx + r, cy - k], right: [cx + r, cy + k]},
                    {anchor: [cx, cy + r], left: [cx + k, cy + r], right: [cx - k, cy + r]},
                    {anchor: [cx - r, cy], left: [cx - r, cy + k], right: [cx - r, cy - k]},
                    {anchor: [cx, cy - r], left: [cx - k, cy - r], right: [cx + k, cy - r]}]};
            }

            function unitVector(v) {
                var length = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
                return length < 1e-9 ? [0, 0] : [v[0] / length, v[1] / length];
            }

            function offsetPoint(p, d, length) { return [p[0] + d[0] * length, p[1] + d[1] * length]; }

            function arcPoints(center, radius, start, sweep) {
                var steps = Math.max(6, Math.ceil(sweep / (Math.PI / 24)));
                var out = [];
                for (var i = 0; i <= steps; i++) {
                    var a = start + sweep * i / steps;
                    out.push([center[0] + radius * Math.cos(a), center[1] + radius * Math.sin(a)]);
                }
                return out;
            }

            // 꼭짓점 v에서 start 방향 변과 그 +90° 변 사이의 직각 표시 (ㄴ 모양 세 점)
            function rightAnglePoints(v, start, size) {
                var u = [Math.cos(start), Math.sin(start)], w = [-u[1], u[0]];
                var a = offsetPoint(v, u, size), c = offsetPoint(v, w, size);
                return [a, [a[0] + w[0] * size, a[1] + w[1] * size], c];
            }

            function buildGeometry(frame) {
                // 작도 단계 그림은 전체 그림의 틀(크기·가운데)을 쓴다: 단계마다 같은 자리에 겹쳐 맞는다
                if (stepCount > 0 && !frame) {
                    var keepStep = stepCount;
                    stepCount = 0;
                    frame = buildGeometry().frame;
                    stepCount = keepStep;
                }
                var out = {lines: [], arrows: [], dots: [], texts: [], notes: []};
                var notes = out.notes;
                var read = readPoints(text.pointsText, notes);
                var names = read.names, table = read.table;
                if (names.length === 0) {
                    if (notes.length === 0) notes.push("점을 적어 주세요 (예: A(0,3) B(0,0) C(4,0))");
                    return out;
                }
                // 자취: 작도 칸의 t를 바꿔 가며 다시 계산한다. 그림 속 t는 첫 자취의 셋째 값(없으면 시작값), 자취 칸을 못 읽으면 t = 0 (웹 math-geometry.js와 같다)
                var loci = readLoci(text.locusText, notes), baseNames = names.slice(), baseTable = {};
                for (var bn = 0; bn < names.length; bn++) baseTable[names[bn]] = table[names[bn]];
                // 작도 단계 k: 작도 칸의 앞 k개만 계산한다
                var constructItems = splitItems(text.constructText), constructText = stepCount > 0 ? constructItems.slice(0, stepCount).join(", ") : text.constructText;
                var tNow = loci.length ? loci[0].t : (text.locusText.replace(/\s/g, "") !== "" ? 0 : null);
                readConstructions(tNow === null ? constructText : withT(constructText, tNow), table, names, notes);
                // 아직 만들지 않은 점을 쓰는 항목은 알리지 않고 뺀다 (웹 math-geometry.js와 같다)
                var later = [], src = {}, sf, si;
                for (si = stepCount > 0 ? stepCount : constructItems.length; si < constructItems.length; si++) {
                    var laterName = constructItems[si].split("=")[0].replace(/\s/g, "");
                    if (laterName !== "" && !table.hasOwnProperty(laterName)) later.push(laterName);
                }
                for (sf in text) if (text.hasOwnProperty(sf)) src[sf] = text[sf];
                for (sf = 0; later.length > 0 && sf < STEP_FIELDS.length; sf++) {
                    var stepItems = splitItems(text[STEP_FIELDS[sf]]), kept = [];
                    for (si = 0; si < stepItems.length; si++) if (!usesLater(stepItems[si], names, later)) kept.push(stepItems[si]);
                    src[STEP_FIELDS[sf]] = kept.join(", ");
                }
                var locusCurves = [];
                for (var li = 0; li < loci.length; li++) {
                    var isLater = false;
                    for (si = 0; si < later.length; si++) if (later[si] === loci[li].name) isLater = true;
                    if (isLater) continue;
                    var traced = table.hasOwnProperty(loci[li].name) ? traceLocus(loci[li], baseTable, baseNames, constructText) : null;
                    if (traced === null) { notes.push("자취 " + loci[li].item); continue; }
                    for (var lc = 0; lc < traced.length; lc++) if (traced[lc].length >= 2) locusCurves.push(traced[lc]);
                }
                var segments = readChainPaths(src.segmentText, names, "선분", notes);
                var dashed = readChainPaths(src.dashedText, names, "점선", notes);
                var circles = readCircles(src.circleText, table, names, notes);
                var ellipses = readEllipses(src.ellipseText, table, names, notes);
                var conics = [], parabolas = readParabolas(src.parabolaText || "", table, names, notes), hyperbolas = readHyperbolas(src.hyperbolaText || "", table, names, notes);
                for (var pi = 0; pi < parabolas.length; pi++) conics.push({curve: parabolaCurve(parabolas[pi].v, parabolas[pi].p, parabolas[pi].dir, parabolas[pi].reach)});
                for (var hi = 0; hi < hyperbolas.length; hi++) {
                    var hb = hyperbolas[hi], branches = hyperbolaCurves(hb.c, hb.a, hb.b, hb.axis, hb.reach);
                    conics.push({curve: branches[0]}, {curve: branches[1]});
                    if (showAsymptotes) {
                        var asym = asymptoteSegments(hb.c, hb.a, hb.b, hb.axis, hb.reach);
                        conics.push({dashed: asym[0]}, {dashed: asym[1]});
                    }
                }
                var arrows = readChains(src.arrowText, names, "화살표", notes);
                var arcs = readArcs(src.arcText, table, names, notes);
                var fills = readFills(src.fillText, table, names, notes);
                var angles = readAngles(src.angleText, names, notes);
                var ticks = readPairTexts(src.tickText, names, "눈금", notes);
                var lengths = readPairTexts(src.lengthText, names, "길이", notes);
                var vectorItems = readPairTexts(src.vectorText || "", names, "벡터", notes);
                var areas = readAreas(src.areaText, names, notes);
                var dotNames = [], i, k, t;
                // 측정: 길이·각 글자에 ?를 쓰면 좌표로 잰 값을 쓴다 (AB:? → √13, BAC:? → 60°. 웹 math-geometry.js와 같다)
                for (i = 0; i < lengths.length; i++) {
                    if (lengths[i].text !== "?") continue;
                    var ma = table[lengths[i].names[0]], mb = table[lengths[i].names[1]];
                    lengths[i].text = measureLength(Math.sqrt((ma[0] - mb[0]) * (ma[0] - mb[0]) + (ma[1] - mb[1]) * (ma[1] - mb[1])));
                }
                for (i = 0; i < angles.length; i++) {
                    if (angles[i].text !== "?") continue;
                    var mv = table[angles[i].names[1]], mp = table[angles[i].names[0]], mq = table[angles[i].names[2]];
                    var w1 = [mp[0] - mv[0], mp[1] - mv[1]], w2 = [mq[0] - mv[0], mq[1] - mv[1]];
                    angles[i].text = measureAngle(Math.abs(Math.atan2(w1[0] * w2[1] - w1[1] * w2[0], w1[0] * w2[0] + w1[1] * w2[1])));
                }
                var dotItems = splitItems(src.dotText);
                for (i = 0; i < dotItems.length; i++) {
                    t = tokenizeNames(dotItems[i], names);
                    if (t === null) notes.push("점 찍기 " + dotItems[i]); else for (k = 0; k < t.length; k++) dotNames.push(t[k]);
                }
                var dirOverride = {}, hiddenNames = {};
                var dirItems = splitItems(src.labelDirText);
                for (i = 0; i < dirItems.length; i++) {
                    var m = dirItems[i].split(":");
                    t = tokenizeNames(m[0], names);
                    var code = (m[1] || "").replace(/\s/g, "");
                    if (t !== null && t.length === 1 && (code === "x" || code === "숨김")) { hiddenNames[t[0]] = true; continue; }   // 이름 숨기기
                    if (t === null || t.length !== 1 || !DIRS.hasOwnProperty(code)) { notes.push("글자 방향 " + dirItems[i]); continue; }
                    dirOverride[t[0]] = code;
                }

                // 그림 전체를 sizeMm로 맞추고 가운데를 원점에
                var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
                for (i = 0; i < names.length; i++) {
                    var q = table[names[i]];
                    x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]);
                }
                for (i = 0; i < circles.length; i++) {
                    x0 = Math.min(x0, circles[i].c[0] - circles[i].r); x1 = Math.max(x1, circles[i].c[0] + circles[i].r);
                    y0 = Math.min(y0, circles[i].c[1] - circles[i].r); y1 = Math.max(y1, circles[i].c[1] + circles[i].r);
                }
                for (i = 0; i < ellipses.length; i++) {
                    x0 = Math.min(x0, ellipses[i].c[0] - ellipses[i].rx); x1 = Math.max(x1, ellipses[i].c[0] + ellipses[i].rx);
                    y0 = Math.min(y0, ellipses[i].c[1] - ellipses[i].ry); y1 = Math.max(y1, ellipses[i].c[1] + ellipses[i].ry);
                }
                for (i = 0; i < conics.length; i++) {
                    var conicPts = conics[i].curve || conics[i].dashed;
                    for (k = 0; k < conicPts.length; k++) {
                        var cq = conicPts[k].anchor || conicPts[k];
                        x0 = Math.min(x0, cq[0]); x1 = Math.max(x1, cq[0]); y0 = Math.min(y0, cq[1]); y1 = Math.max(y1, cq[1]);
                    }
                }
                for (i = 0; i < arcs.length; i++) {
                    var growPts = curvePoints(arcs[i].c, arcs[i].r, arcs[i].a0, arcs[i].sweep);
                    for (k = 0; k < growPts.length; k++) { x0 = Math.min(x0, growPts[k][0]); x1 = Math.max(x1, growPts[k][0]); y0 = Math.min(y0, growPts[k][1]); y1 = Math.max(y1, growPts[k][1]); }
                }
                for (i = 0; i < fills.length; i++) for (k = 0; k < fills[i].pts.length; k++) {
                    x0 = Math.min(x0, fills[i].pts[k][0]); x1 = Math.max(x1, fills[i].pts[k][0]); y0 = Math.min(y0, fills[i].pts[k][1]); y1 = Math.max(y1, fills[i].pts[k][1]);
                }
                for (i = 0; i < locusCurves.length; i++) for (k = 0; k < locusCurves[i].length; k++) {
                    x0 = Math.min(x0, locusCurves[i][k].x); x1 = Math.max(x1, locusCurves[i][k].x); y0 = Math.min(y0, locusCurves[i][k].y); y1 = Math.max(y1, locusCurves[i][k].y);
                }
                // 좌표축: 원점과 화살촉·글자 자리까지 그림 범위에 넣는다
                var axes = null;
                if (showAxes) {
                    var span0 = Math.max(x1 - x0, y1 - y0, 1e-9);
                    axes = {l: Math.min(x0, 0) - 0.1 * span0, r: x1 + 0.12 * span0, b: Math.min(y0, 0) - 0.1 * span0, t: y1 + 0.12 * span0};
                    x0 = Math.min(x0, axes.l); x1 = Math.max(x1, axes.r); y0 = Math.min(y0, axes.b); y1 = Math.max(y1, axes.t);
                }
                var extent = Math.max(x1 - x0, y1 - y0) || 1;
                var scale = sizeMm * MM_TO_PT / extent, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
                if (frame) { scale = frame.scale; mx = frame.mx; my = frame.my; }
                out.frame = {scale: scale, mx: mx, my: my};
                function T(p) { return [(p[0] - mx) * scale, (p[1] - my) * scale]; }
                function P(name) { return T(table[name]); }

                // 색칠은 맨 아래, 그 가장자리는 도형 선으로
                function mapped(list) { var m = []; for (var u = 0; u < list.length; u++) m.push(T(list[u])); return m; }
                // 모눈: 그림 범위 안의 gridStep 배수마다 가는 선(K30, 맨 뒤). 좌표축이 있으면 축 자리(0)는 건너뛴다
                var gridUnit = gridStep > 0 ? gridStep : 1;
                function multiples(lo, hi) {
                    var list = [];
                    for (var gk = Math.ceil(lo / gridUnit - 1e-9); gk * gridUnit <= hi + 1e-9; gk++) list.push(Number((gk * gridUnit).toFixed(10)));
                    return list;
                }
                if (showGrid) {
                    var gridXs = multiples(x0, x1), gridYs = multiples(y0, y1);
                    for (i = 0; i < gridXs.length; i++) if (!(axes && gridXs[i] === 0)) out.lines.push(straight([T([gridXs[i], y0]), T([gridXs[i], y1])], "grid", false));
                    for (i = 0; i < gridYs.length; i++) if (!(axes && gridYs[i] === 0)) out.lines.push(straight([T([x0, gridYs[i]]), T([x1, gridYs[i]])], "grid", false));
                }
                for (i = 0; i < fills.length; i++) {
                    var fillLine = straight(mapped(fills[i].pts), "fill", true);
                    fillLine.fillK = fills[i].fillK;
                    out.lines.push(fillLine);
                }
                for (i = 0; i < fills.length; i++) out.lines.push(straight(mapped(fills[i].pts), "main", true));
                // 자취: 도형 선 굵기의 매끈한 베지어 (매개변수곡선과 같은 적응 분할)
                for (i = 0; i < locusCurves.length; i++) {
                    var shifted = [];
                    for (k = 0; k < locusCurves[i].length; k++) {
                        var lp = locusCurves[i][k];
                        shifted.push({t: lp.t, x: lp.x - mx, y: lp.y - my, dx: lp.dx, dy: lp.dy});
                    }
                    out.lines.push({kind: "main", closed: false, points: toBezierCurve(shifted, scale), locus: true});
                }
                for (i = 0; i < arcs.length; i++) {
                    if (arcs[i].trace) {
                        // 작도 흔적 호: 지나는 점 양쪽으로 TRACE_MM씩, 표시 선 두께
                        var half = Math.min(Math.PI / 3, TRACE_MM * MM_TO_PT / (arcs[i].r * scale));
                        out.lines.push(straight(mapped(curvePoints(arcs[i].c, arcs[i].r, arcs[i].a0 - half, 2 * half)), "mark", false));
                    } else out.lines.push(straight(mapped(curvePoints(arcs[i].c, arcs[i].r, arcs[i].a0, arcs[i].sweep)), "main", false));
                }
                for (i = 0; i < circles.length; i++) {
                    var cc = T(circles[i].c);
                    out.lines.push(circleLine(cc[0], cc[1], circles[i].r * scale));
                }
                for (i = 0; i < ellipses.length; i++) {
                    var ec = T(ellipses[i].c), er = ellipses[i];
                    var ek = KAPPA, rxp = er.rx * scale, ryp = er.ry * scale;
                    out.lines.push({kind: "main", closed: true, points: [
                        {anchor: [ec[0] + rxp, ec[1]], left: [ec[0] + rxp, ec[1] - ek * ryp], right: [ec[0] + rxp, ec[1] + ek * ryp]},
                        {anchor: [ec[0], ec[1] + ryp], left: [ec[0] + ek * rxp, ec[1] + ryp], right: [ec[0] - ek * rxp, ec[1] + ryp]},
                        {anchor: [ec[0] - rxp, ec[1]], left: [ec[0] - rxp, ec[1] + ek * ryp], right: [ec[0] - rxp, ec[1] - ek * ryp]},
                        {anchor: [ec[0], ec[1] - ryp], left: [ec[0] - ek * rxp, ec[1] - ryp], right: [ec[0] + ek * rxp, ec[1] - ryp]}]});
                }
                // 포물선·쌍곡선: 도형 선 굵기 베지어, 점근선은 점선
                for (i = 0; i < conics.length; i++) {
                    if (conics[i].dashed) { out.lines.push(straight(mapped(conics[i].dashed), "dashed", false)); continue; }
                    var bez = [];
                    for (k = 0; k < conics[i].curve.length; k++) bez.push({anchor: T(conics[i].curve[k].anchor), left: T(conics[i].curve[k].left), right: T(conics[i].curve[k].right)});
                    out.lines.push({kind: "main", closed: false, points: bez});
                }
                if (axes) {
                    var cut = ARROW.length - ARROW.notch;
                    var axO = T([0, 0]), axR = T([axes.r, 0]), axL = T([axes.l, 0]), axT = T([0, axes.t]), axB = T([0, axes.b]);
                    out.lines.push(straight([axL, [axR[0] - cut, axR[1]]], "axis", false));
                    out.lines.push(straight([axB, [axT[0], axT[1] - cut]], "axis", false));
                    out.arrows.push({tip: axR, dir: [1, 0]}, {tip: axT, dir: [0, 1]});
                    out.texts.push({text: "x", at: axR, dir: [0, -1], clear: 0}, {text: "y", at: axT, dir: [-1, 0], clear: 0});
                    if (!table.hasOwnProperty("O")) out.texts.push({text: "O", at: axO, dir: [-0.7071, -0.7071], clear: 0, upright: true});
                    // 축 눈금 숫자: gridStep마다 눈금선과 숫자 (x축은 아래, y축은 왼쪽)
                    if (axisNumbers) {
                        var numHalf = 1.2 * MM_TO_PT / 2, numXs = multiples(axes.l, axes.r), numYs = multiples(axes.b, axes.t);
                        for (i = 0; i < numXs.length; i++) {
                            if (numXs[i] === 0) continue;
                            var numAtX = T([numXs[i], 0]);
                            out.lines.push(straight([[numAtX[0], numAtX[1] - numHalf], [numAtX[0], numAtX[1] + numHalf]], "axis", false));
                            out.texts.push({text: String(numXs[i]), at: numAtX, dir: [0, -1], clear: numHalf});
                        }
                        for (i = 0; i < numYs.length; i++) {
                            if (numYs[i] === 0) continue;
                            var numAtY = T([0, numYs[i]]);
                            out.lines.push(straight([[numAtY[0] - numHalf, numAtY[1]], [numAtY[0] + numHalf, numAtY[1]]], "axis", false));
                            out.texts.push({text: String(numYs[i]), at: numAtY, dir: [-1, 0], clear: numHalf});
                        }
                    }
                }
                for (i = 0; i < segments.length; i++) addChain(segments[i], "main");
                for (i = 0; i < dashed.length; i++) addChain(dashed[i], "dashed");
                function addChain(chain, kind) {
                    var closed = chain.length > 3 && chain[0] === chain[chain.length - 1];
                    var points = [], count = chain.length - (closed ? 1 : 0);
                    for (var n = 0; n < count; n++) points.push(P(chain[n]));
                    out.lines.push(straight(points, kind, closed));
                }
                // 화살표 선분: 끝(B)에 화살촉, 선은 화살촉 속에서 끝난다
                for (i = 0; i < arrows.length; i++) {
                    var af = P(arrows[i][0]), atip = P(arrows[i][1]), ad = unitVector([atip[0] - af[0], atip[1] - af[1]]), acut = ARROW.length - ARROW.notch;
                    out.lines.push(straight([af, [atip[0] - ad[0] * acut, atip[1] - ad[1] * acut]], "main", false));
                    out.arrows.push({tip: atip, dir: ad});
                }

                var arcR = arcRadiusMm * MM_TO_PT, gap = MARK_GAP_MM * MM_TO_PT, tick = tickMm * MM_TO_PT;

                // 점 이름: 그림 가운데에서 바깥쪽으로 (글자 방향으로 고칠 수 있다)
                var cx0 = 0, cy0 = 0;
                for (i = 0; i < names.length; i++) { var pp = P(names[i]); cx0 += pp[0]; cy0 += pp[1]; }
                var centroid = [cx0 / names.length, cy0 / names.length];
                if (showNames) {
                    for (i = 0; i < names.length; i++) {
                        if (hiddenNames.hasOwnProperty(names[i])) continue;
                        var at = P(names[i]);
                        var dir;
                        if (dirOverride.hasOwnProperty(names[i])) dir = unitVector(DIRS[dirOverride[names[i]]]);
                        else {
                            dir = unitVector([at[0] - centroid[0], at[1] - centroid[1]]);
                            if (dir[0] === 0 && dir[1] === 0) dir = [0, 1];
                        }
                        var nameLabel = display(names[i]);
                        nameLabel.at = at; nameLabel.dir = dir; nameLabel.upright = true;
                        out.texts.push(nameLabel);
                    }
                }

                // 각: 호(겹 수만큼) 또는 직각 표시, 글자는 각 안쪽에
                for (i = 0; i < angles.length; i++) {
                    var angle = angles[i];
                    var pb = P(angle.names[0]), v = P(angle.names[1]), pc = P(angle.names[2]);
                    var toB = Math.atan2(pb[1] - v[1], pb[0] - v[0]), toC = Math.atan2(pc[1] - v[1], pc[0] - v[0]);
                    var d = toC - toB;
                    while (d > Math.PI) d -= Math.PI * 2;
                    while (d <= -Math.PI) d += Math.PI * 2;
                    var start = d >= 0 ? toB : toC, sweep = Math.abs(d);
                    var reach = arcR;
                    if (angle.right) {
                        out.lines.push(straight(rightAnglePoints(v, start, arcR * 0.7), "mark", false));
                        reach = arcR * 0.7 * Math.SQRT2;
                    } else {
                        for (k = 0; k < angle.arcs; k++) out.lines.push(straight(arcPoints(v, arcR + k * gap, start, sweep), "mark", false));
                        reach = arcR + (angle.arcs - 1) * gap;
                    }
                    if (angle.symbol) {
                        // 같은 각 기호: 각의 이등분선 위, 첫 호 안쪽(호 반지름의 0.55배). 좁은 각은 기호가 두 변에 닿지 않을 만큼 멀리
                        var smid = start + sweep / 2, sdir = [Math.cos(smid), Math.sin(smid)], size = SYMBOL_MM * MM_TO_PT;
                        var shalf = Math.min(Math.max(sweep / 2, 1e-3), Math.PI / 2);
                        var sc = offsetPoint(v, sdir, Math.max(arcR * 0.55, (size + 0.3 * MM_TO_PT) / Math.sin(shalf)));
                        if (angle.symbol === "dot") {
                            var dot = circleLine(sc[0], sc[1], size * 0.8);
                            dot.kind = "fill"; dot.fillK = 100;
                            out.lines.push(dot);
                        } else if (angle.symbol === "ring") {
                            var ring = circleLine(sc[0], sc[1], size * 0.8);
                            ring.kind = "mark";
                            out.lines.push(ring);
                        } else {
                            out.lines.push(straight([[sc[0] - size, sc[1] - size], [sc[0] + size, sc[1] + size]], "mark", false));
                            out.lines.push(straight([[sc[0] - size, sc[1] + size], [sc[0] + size, sc[1] - size]], "mark", false));
                        }
                    }
                    if (angle.text) {
                        var mid = start + sweep / 2, inward = [Math.cos(mid), Math.sin(mid)];
                        var angleLabel = display(angle.text);
                        angleLabel.at = offsetPoint(v, inward, reach); angleLabel.dir = inward;
                        angleLabel.vertex = v; angleLabel.halfAngle = sweep / 2;
                        angleLabel.clear = 0.01;   // 각 안쪽 글자는 옮기지 않는 라벨로 둔다 (addLabel이 좁은 각이면 늘린다)
                        out.texts.push(angleLabel);
                    }
                }

                // 같은 길이 눈금: 변 가운데에 수직으로. 평행 표시(AB:>, AB:>>)는 도형 표기 탭과 같은 꺾쇠로, 어느 변이든 오른쪽(세로 변은 위쪽)을 가리킨다
                var tickKeys = {};   // 변 → 표시가 변 바깥으로 나온 길이 (길이 글자를 그만큼 뗀다)
                for (i = 0; i < ticks.length; i++) {
                    var parallel = /^>{1,3}$/.test(ticks[i].text);
                    var count = parallel ? ticks[i].text.length : Math.min(3, Math.max(1, parseInt(ticks[i].text, 10) || 1));
                    var ta = P(ticks[i].names[0]), tb = P(ticks[i].names[1]);
                    var along = unitVector([tb[0] - ta[0], tb[1] - ta[1]]), normal = [-along[1], along[0]];
                    var middle = [(ta[0] + tb[0]) / 2, (ta[1] + tb[1]) / 2];
                    var pointing = (along[0] < -1e-6 || (Math.abs(along[0]) <= 1e-6 && along[1] < 0)) ? [-along[0], -along[1]] : along;
                    for (k = 0; k < count; k++) {
                        var tc = offsetPoint(middle, along, (k - (count - 1) / 2) * gap);
                        if (parallel) {
                            var tip = offsetPoint(tc, pointing, tick * 0.3), back = offsetPoint(tip, pointing, -tick * 0.6);
                            out.lines.push(straight([offsetPoint(back, normal, tick * 0.45), tip, offsetPoint(back, normal, -tick * 0.45)], "mark", false));
                        } else out.lines.push(straight([offsetPoint(tc, normal, -tick / 2), offsetPoint(tc, normal, tick / 2)], "mark", false));
                    }
                    tickKeys[ticks[i].names[0] + "|" + ticks[i].names[1]] = parallel ? tick * 0.45 : tick / 2;
                    tickKeys[ticks[i].names[1] + "|" + ticks[i].names[0]] = parallel ? tick * 0.45 : tick / 2;
                }

                // 변 길이 글자: 변 가운데에서 그림 바깥쪽으로
                for (i = 0; i < lengths.length; i++) {
                    if (!lengths[i].text) continue;
                    var la = P(lengths[i].names[0]), lb = P(lengths[i].names[1]);
                    var lalong = unitVector([lb[0] - la[0], lb[1] - la[1]]);
                    var lnormal = [-lalong[1], lalong[0]];
                    var lmid = [(la[0] + lb[0]) / 2, (la[1] + lb[1]) / 2];
                    if (lnormal[0] * (lmid[0] - centroid[0]) + lnormal[1] * (lmid[1] - centroid[1]) < 0) lnormal = [-lnormal[0], -lnormal[1]];
                    var lengthLabel = display(lengths[i].text);
                    lengthLabel.at = lmid; lengthLabel.dir = lnormal;
                    lengthLabel.clear = tickKeys[lengths[i].names[0] + "|" + lengths[i].names[1]] || 0;
                    if (showDimensions) {
                        var rise = dimensionRiseMm * MM_TO_PT;
                        lengthLabel.dimension = {a: la, b: lb, normal: lnormal, rise: rise, clear: lengthLabel.clear};
                        lengthLabel.at = offsetPoint(lmid, lnormal, rise);
                        lengthLabel.dir = [0, 0];
                        lengthLabel.clear = 0;
                    }
                    out.texts.push(lengthLabel);
                }

                // 벡터 이름: 변 가운데에서 그림 바깥쪽으로, 소문자(a, b)마다 글자 위 화살표 (2a-b → a⃗, b⃗. 웹 math-geometry.js와 같다)
                for (i = 0; i < vectorItems.length; i++) {
                    if (!vectorItems[i].text) continue;
                    var va = P(vectorItems[i].names[0]), vb = P(vectorItems[i].names[1]);
                    var valong = unitVector([vb[0] - va[0], vb[1] - va[1]]);
                    var vnormal = [-valong[1], valong[0]];
                    var vmid = [(va[0] + vb[0]) / 2, (va[1] + vb[1]) / 2];
                    if (vnormal[0] * (vmid[0] - centroid[0]) + vnormal[1] * (vmid[1] - centroid[1]) < 0) vnormal = [-vnormal[0], -vnormal[1]];
                    var vectorLabel = display(vectorItems[i].text);
                    vectorLabel.over = [];
                    for (k = 0; k < vectorLabel.text.length; k++) if (/[a-z]/.test(vectorLabel.text.charAt(k))) vectorLabel.over.push(k);
                    vectorLabel.at = vmid; vectorLabel.dir = vnormal; vectorLabel.clear = 0;
                    out.texts.push(vectorLabel);
                }

                // 호 눈금(같은 호)·호 글자: 호 가운데에서 중심 바깥쪽으로
                for (i = 0; i < arcs.length; i++) {
                    if (!arcs[i].ticks && !arcs[i].text) continue;
                    var ac = T(arcs[i].c), ar = arcs[i].r * scale, amid = arcs[i].a0 + arcs[i].sweep / 2;
                    for (k = 0; k < (arcs[i].ticks || 0); k++) {
                        var at2 = amid + (k - (arcs[i].ticks - 1) / 2) * gap / ar, aout = [Math.cos(at2), Math.sin(at2)];
                        out.lines.push(straight([offsetPoint(ac, aout, ar - tick / 2), offsetPoint(ac, aout, ar + tick / 2)], "mark", false));
                    }
                    if (arcs[i].text) {
                        var adir = [Math.cos(amid), Math.sin(amid)], arcLabel = display(arcs[i].text);
                        arcLabel.at = offsetPoint(ac, adir, ar); arcLabel.dir = adir;
                        arcLabel.clear = arcs[i].ticks ? tick / 2 : 0;
                        out.texts.push(arcLabel);
                    }
                }

                // 넓이: 다각형 꼭짓점들의 가운데에 잰 넓이(신발끈 공식) 또는 직접 쓴 글자
                for (i = 0; i < areas.length; i++) {
                    var twice = 0, sx = 0, sy = 0, poly = areas[i].names;
                    for (k = 0; k < poly.length; k++) {
                        var pa = table[poly[k]], pn = table[poly[(k + 1) % poly.length]];
                        twice += pa[0] * pn[1] - pn[0] * pa[1];
                        sx += pa[0];
                        sy += pa[1];
                    }
                    var areaLabel = display(areas[i].text === "?" ? measureArea(Math.abs(twice) / 2) : areas[i].text);
                    areaLabel.at = T([sx / poly.length, sy / poly.length]); areaLabel.dir = [0, 0]; areaLabel.clear = 0;
                    out.texts.push(areaLabel);
                }

                for (i = 0; i < dotNames.length; i++) out.dots.push(P(dotNames[i]));
                return out;
            }

            // 치수선은 하나의 3차 베지어다. 글자 부분도 자르지 않는다.
            function dimensionCurve(a, b, normal, rise, retreat) {
                var dx = b[0] - a[0], dy = b[1] - a[1], length = Math.sqrt(dx * dx + dy * dy);
                if (length < 1e-6) return [];
                function Q(t) { return [a[0] + dx * t + normal[0] * 4 * rise * t * (1 - t), a[1] + dy * t + normal[1] * 4 * rise * t * (1 - t)]; }
                function D(t) { return [dx + normal[0] * 4 * rise * (1 - 2 * t), dy + normal[1] * 4 * rise * (1 - 2 * t)]; }
                function piece(t0, t1) {
                    var p = Q(t0), q = Q(t1), dp = D(t0), dq = D(t1), scale = (t1 - t0) / 3;
                    return {kind: "dimension", closed: false, points: [
                        {anchor: p, left: p, right: [p[0] + dp[0] * scale, p[1] + dp[1] * scale]},
                        {anchor: q, left: [q[0] - dq[0] * scale, q[1] - dq[1] * scale], right: q}]};
                }
                // 꼭짓점 중심에서 변의 바깥 경계까지: 변 두께의 절반만큼 물러난다.
                retreat = Math.max(0, retreat || 0);
                var low = 0, high = 0.5;
                var end = Q(high), ex = end[0] - a[0], ey = end[1] - a[1];
                if (retreat >= Math.sqrt(ex * ex + ey * ey)) return [];
                if (retreat > 0) {
                    for (var step = 0; step < 24; step++) {
                        var mid = (low + high) / 2, at = Q(mid);
                        var ox = at[0] - a[0], oy = at[1] - a[1];
                        if (ox * ox + oy * oy < retreat * retreat) low = mid; else high = mid;
                    }
                }
                var inset = retreat > 0 ? (low + high) / 2 : 0;
                return [piece(inset, 1 - inset)];
            }

            // 실제 글자 윤곽을 재어 숫자·영문·분수 모두 동일한 여백을 준다.
            function dimensionLabelBounds(item) {
                var copy = null;
                try {
                    copy = item.duplicate();
                    if (copy.typename === "TextFrame") copy = copy.createOutline();
                    else outlineChildren(copy);
                    var bounds = copy.visibleBounds;
                    return [bounds[0], bounds[1], bounds[2], bounds[3]];
                } catch (e) {
                    var fallback = item.visibleBounds;
                    return [fallback[0], fallback[1], fallback[2], fallback[3]];
                } finally {
                    if (copy !== null) try { copy.remove(); } catch (removeError) {}
                }
                function outlineChildren(group) {
                    for (var i = group.pageItems.length - 1; i >= 0; i--) {
                        var child = group.pageItems[i];
                        if (child.typename === "TextFrame") child.createOutline();
                        else if (child.typename === "GroupItem") outlineChildren(child);
                    }
                }
            }

            function dimensionMaskRect(bounds, gap) {
                return [bounds[0] - gap, bounds[1] + gap, bounds[2] + gap, bounds[3] - gap];
            }

            // 기울어진 변은 글상자 모서리가 변 쪽으로 내려와 흰 배경이 도형 변·눈금을 덮으므로,
            // 흰 배경이 변에서 clear(눈금 끝, 적어도 변 두께 절반)만큼 떨어질 때까지 그 변의 곡선만 높이고 글자도 옮긴다 (중학교 수학.jsx 표기 탭과 같다)
            function addDimension(label) {
                if (!label.dimension || !label.item) return;
                var spec = label.dimension;
                var bounds = dimensionLabelBounds(label.item);
                var rect = dimensionMaskRect(bounds, DIMENSION_LABEL_GAP_MM * MM_TO_PT);
                var middle = [(spec.a[0] + spec.b[0]) / 2, (spec.a[1] + spec.b[1]) / 2];
                var corners = [[rect[0], rect[1]], [rect[2], rect[1]], [rect[0], rect[3]], [rect[2], rect[3]]];
                var low = Infinity;
                for (var k = 0; k < corners.length; k++) low = Math.min(low, (corners[k][0] - middle[0]) * spec.normal[0] + (corners[k][1] - middle[1]) * spec.normal[1]);
                var clear = Math.max(spec.clear || 0, strokePt / 2), rise = spec.rise;
                if (low < clear) {
                    var lift = clear - low, dx = spec.normal[0] * lift, dy = spec.normal[1] * lift;
                    rise += lift;
                    label.item.translate(dx, dy);
                    rect = [rect[0] + dx, rect[1] + dy, rect[2] + dx, rect[3] + dy];
                }
                var paths = dimensionCurve(spec.a, spec.b, spec.normal, rise, strokePt / 2);
                if (paths.length === 0) return;
                var group = previewGroup.groupItems.add();
                group.name = "치수선 " + label.text;
                var curve = addPath(paths[0]);
                curve.name = "점선 베지어";
                curve.move(group, ElementPlacement.PLACEATEND);
                var mask = group.pathItems.rectangle(rect[1], rect[0], rect[2] - rect[0], rect[1] - rect[3]);
                mask.name = "글자 배경";
                mask.stroked = false;
                mask.filled = true;
                mask.fillColor = makeGray(0);
                mask.fillOverprint = false;
                label.item.move(group, ElementPlacement.PLACEATBEGINNING);
                mask.zOrder(ZOrderMethod.BRINGTOFRONT);
                label.item.zOrder(ZOrderMethod.BRINGTOFRONT);
            }

            // 새 옵션은 별도 키로 저장해 기존 v3 도형 입력·크기를 유지한다.
            function loadDimensionSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY + "/dimensions"); } catch (e) { return; }
                var parts = raw ? raw.split("|") : [];
                if (parts.length !== 3 || parts[0] !== "v1" || (parts[1] !== "0" && parts[1] !== "1")) return;
                var height = parseFloat(parts[2]);
                if (!isFinite(height) || height < 0.5 || height > 10) return;
                showDimensions = parts[1] === "1";
                dimensionRiseMm = height;
            }

            function saveDimensionSettings() {
                try { app.preferences.setStringPreference(PREF_KEY + "/dimensions", ["v1", showDimensions ? "1" : "0", dimensionRiseMm].join("|")); } catch (e) {}
            }

            // -------------------------------------------------------
            // 다이얼로그 부품
            // -------------------------------------------------------
            // 선 두께(축·보조선·표시, 도형·변은 strokePt로 따로): 기본값은 위 상수. 바꾼 값은 PREF_KEY + "/lines"에 따로 저장하고 다음에 불러온다
            function setLineWidth(group, value) {
                if (group === "axis") { AXIS_PT = value; }
                if (group === "guide") { GUIDE_PT = value; }
                if (group === "mark") { MARK_PT = value; }
            }

            function currentLineWidth(group) {
                if (group === "axis") return AXIS_PT;
                if (group === "guide") return GUIDE_PT;
                if (group === "mark") return MARK_PT;
                return 0;
            }

            // v2는 LINE_KEYS 순서 9칸, v1(축·그래프·보조선)도 읽는다
            function loadLineWidths() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY + "/lines"); } catch (e) { return; }
                var p = raw ? raw.split("|") : [];
                var groups;
                if (p.length === 4 && p[0] === "v1") groups = ["axis", "graph", "guide"];
                else if (p.length === 10 && p[0] === "v2") groups = LINE_KEYS;
                else return;
                for (var i = 0; i < groups.length; i++) {
                    var value = parseFloat(p[i + 1]);
                    if (!isNaN(value) && LINE_DEFAULTS.hasOwnProperty(groups[i])) setLineWidth(groups[i], Math.min(2, Math.max(0.1, value)));
                }
            }

            function saveLineWidths() {
                var parts = ["v2"];
                for (var i = 0; i < LINE_KEYS.length; i++) parts.push(LINE_DEFAULTS.hasOwnProperty(LINE_KEYS[i]) ? String(currentLineWidth(LINE_KEYS[i])) : "");
                try { app.preferences.setStringPreference(PREF_KEY + "/lines", parts.join("|")); } catch (e) {}
            }

            function addPanel(parent, title, foldKey) {
                // foldKey를 주면 접는 패널(기본 접힘)이다. body에 행을 넣는다 (헬퍼가 없으면 일반 패널)
                if (foldKey && typeof makeCollapsiblePanel === "function") {
                    var body = makeCollapsiblePanel(parent, title, true, SCRIPT_KEY + "/" + foldKey);
                    body.alignChildren = ["left", "top"];
                    body.spacing = 6;
                    return body;
                }
                var panel = parent.add("panel", undefined, title);
                panel.alignChildren = ["left", "top"];
                panel.margins = [12, 16, 12, 12];
                panel.spacing = 6;
                return panel;
            }

            function addValueRow(parent, label, unitText, value, minimum, maximum, step, decimals) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label + (unitText ? " (" + unitText + "):" : ":")).preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatNumber(value, decimals));
                input.preferredSize.width = INPUT_WIDTH;
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";
                return {input: input, slider: slider, reset: reset, min: minimum, max: maximum, step: step, decimals: decimals};
            }

            function setRowValue(controls, value) {
                controls.input.text = formatNumber(value, controls.decimals);
                try { controls.slider.value = value; } catch (e) {}
            }

            function bindValueRow(controls, setter, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    setRowValue(controls, value);
                    setter(value);
                    updatePreview();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? controls.slider.value : value);
                };
            }

            function bindPositionRow(controls, getter, setter, isX, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    var delta = (value - getter()) * MM_TO_PT;
                    setter(value);
                    setRowValue(controls, value);
                    if (delta === 0 || previewGroup === null) return;
                    previewGroup.translate(isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? getter() : value);
                };
            }

            function parseNumber(source) {
                var value = parseFloat(String(source).replace(",", ".").replace(/[^0-9.\-]/g, ""));
                return isNaN(value) ? null : value;
            }

            function clamp(value, minimum, maximum) {
                if (value < minimum) return minimum;
                if (value > maximum) return maximum;
                return value;
            }

            function roundTo(value, step) {
                return Math.round(value / step) * step;
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계와 그 단계가 보이는 소수 자리로 줄 기록을 맞춘다
            function rowStep(controls) {
                var step = Number(controls.slider.stepdelta), decimals = 0;
                if (!(step > 0) || step === controls.step) return controls.step;
                while (decimals < 6 && Math.abs(step * Math.pow(10, decimals) - Math.round(step * Math.pow(10, decimals))) > 1e-9) decimals++;
                controls.step = step;
                if (decimals > controls.decimals) controls.decimals = decimals;
                return step;
            }

            function formatNumber(value, decimals) {
                return (Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals)).toFixed(decimals);
            }

            // -------------------------------------------------------
            // 설정 저장 · 복원 (글은 encodeURIComponent로 | 가 섞이지 않게)
            // -------------------------------------------------------
            function saveSettings() {
                saveLineWidths();
                var parts = ["v9"];
                for (var i = 0; i < TEXT_KEYS.length; i++) parts.push(encodeURIComponent(text[TEXT_KEYS[i]]));
                parts.push(showNames ? "1" : "0", showAxes ? "1" : "0", sizeMm, fontPt, labelGapMm, arcRadiusMm, tickMm, strokePt, offsetXmm, offsetYmm, previewEnabled ? "1" : "0", showAsymptotes ? "1" : "0", showGrid ? "1" : "0", axisNumbers ? "1" : "0", gridStep);
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                // v8은 글 19칸(벡터 이름까지)과 끝에 점근선, v7은 글 18칸(포물선·쌍곡선까지), v6는 글 16칸(자취 글 locusText까지), v5는 자취 글이 없는 15칸, v4는 넓이 글도 없는 14칸, 옛 v3는 작도 글도 없는 13칸이다
                var textCount = p[0] === "v9" || p[0] === "v8" ? TEXT_KEYS.length : (p[0] === "v7" ? TEXT_KEYS.length - 1 : (p[0] === "v6" ? TEXT_KEYS.length - 3 : (p[0] === "v5" ? TEXT_KEYS.length - 4 : (p[0] === "v4" ? TEXT_KEYS.length - 5 : (p[0] === "v3" ? TEXT_KEYS.length - 6 : -1)))));
                if (textCount < 0 || p.length !== textCount + (p[0] === "v9" ? 16 : (p[0] === "v8" || p[0] === "v7" ? 13 : 12))) return;
                try {
                    var restored = {};
                    for (var i = 0; i < textCount; i++) restored[TEXT_KEYS[i]] = decodeURIComponent(p[1 + i]);
                    for (i = 0; i < textCount; i++) text[TEXT_KEYS[i]] = restored[TEXT_KEYS[i]];
                    var n = 1 + textCount;
                    showNames = p[n] === "1";
                    showAxes = p[n + 1] === "1";
                    sizeMm = restoreNumber(p[n + 2], sizeMm, 20, 140);
                    fontPt = restoreNumber(p[n + 3], fontPt, 5, 14);
                    labelGapMm = restoreNumber(p[n + 4], labelGapMm, 0, 5);
                    arcRadiusMm = restoreNumber(p[n + 5], arcRadiusMm, 1, 10);
                    tickMm = restoreNumber(p[n + 6], tickMm, 0.5, 5);
                    strokePt = restoreNumber(p[n + 7], strokePt, 0.1, 1.5);
                    offsetXmm = restoreNumber(p[n + 8], offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    offsetYmm = restoreNumber(p[n + 9], offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    previewEnabled = p[n + 10] === "1";
                    if (p[0] === "v9" || p[0] === "v8" || p[0] === "v7") showAsymptotes = p[n + 11] === "1";
                    if (p[0] === "v9") {
                        showGrid = p[n + 12] === "1";
                        axisNumbers = p[n + 13] === "1";
                        gridStep = restoreNumber(p[n + 14], gridStep, 0.1, 100);
                    }
                } catch (restoreError) {}
            }

            function restoreNumber(source, fallback, minimum, maximum) {
                var value = parseNumber(source);
                return value === null ? fallback : clamp(value, minimum, maximum);
            }
        }
        return api;
    }
    // ==== 3D 입체 ====
    // 수능·모의평가의 기둥·뿔·원기둥·원뿔·구 그림을 정사영 시점(방위각·고도)으로 그리고, 보이지 않는 모서리는 점선으로 그린다. 웹 도구 "3D 입체도형"과 같은 그림이다.
    // 기본 도형의 꼭짓점 이름: n각기둥 위 A1..An·아래 B1..Bn, n각뿔 꼭짓점 P·밑면 A1..An, 원기둥 위 중심 O1·아래 중심 O2, 원뿔 꼭짓점 V·밑면 중심 O, 구 중심 O.
    // 좌표계는 밑면이 z=0, 앞이 -y, 위가 +z. "직접 좌표"는 프리셋 없이 점 이름(x,y,z)과 선분 목록만으로 그린다. 프리셋에도 점·선분·점선을 덧붙일 수 있다.
    // 선 두께: 모서리(실선) 0.8pt, 보조선(점선: 가려진 모서리·덧붙인 점선) 0.8pt. 둘 다 "선 두께" 패널에서 따로 조절한다. 선택은 필요 없다.
    function makeSolid3DEngine() {
        var api = {label: "3D 입체", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "HighMathSolid3D/settings";
            var MM_TO_PT = 2.834645669;
            var POSITION_LIMIT_MM = 100;
            var LABEL_WIDTH = 100;
            var INPUT_WIDTH = 50;
            var SLIDER_WIDTH = 196;
            var RESET_BUTTON_WIDTH = 34;
            var TEXT_WIDTH = 300;
            var KOR_FONT_NAME = "SpoqaHanSansNeo-Regular";
            var ENG_FONT_NAME = "GSMediumB1";
            var ITALIC_FONT_NAME = "GSMediItaC1";
            var EQN_FONT_NAME = "HancomEQN";   // GSMediumB1에 없는 기호(√, π …)
            var GS_SYMBOLS = "˘";
            var ENG_BASELINE_PT = 0.5;
            var GUIDE_PT = 0.8;   // 점선 기본값은 모서리 기본값(strokePt)과 같다
            var DOT_RADIUS_MM = 0.6;
            var GUIDE_DASH = [2, 1.5];
            var CURVE_STEPS = 96;
            var PRESETS = ["직접 좌표", "n각기둥", "n각뿔", "원기둥", "원뿔", "구"];
            var DIRS = {u: [0, 1], d: [0, -1], l: [-1, 0], r: [1, 0], ul: [-1, 1], ur: [1, 1], dl: [-1, -1], dr: [1, -1]};
            var TEXT_KEYS = ["radiusText", "heightText", "pointsText", "segmentText", "dashedText", "dotText", "labelDirText", "lengthText", "angleText", "fillText", "boxText", "planeText"];
            var AXIS_PT = 0.4;   // 좌표축 두께
            var BOX_PT = 0.3;    // 점 상자 점선 두께
            var ARROW = { length: 4.84, halfWidth: 1.573, notch: 1.24 };   // 좌표축 화살촉 (좌표평면 탭과 같은 모양)
            registerHead(ARROW);
            var MARK_MM = 1.8;   // 직각 표시 한 변 (화면에서)
            var ARC_MM = 3;      // 각 호 반지름 (화면에서)

            var doc = app.activeDocument;
            var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
            var layer = findEditableLayer();
            var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
            var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);
            var italicFont = findTextFont([ITALIC_FONT_NAME, ENG_FONT_NAME]);
            var eqnFont = findTextFont([EQN_FONT_NAME, ENG_FONT_NAME]);

            // 옵션
            var text = {radiusText: "2", heightText: "3", pointsText: "", segmentText: "", dashedText: "", dotText: "", labelDirText: "", lengthText: "", angleText: "", fillText: "", boxText: "", planeText: ""};
            var preset = 1;
            var sides = 4;
            var showNames = true;
            var showHidden = true;
            var showAxes = false;   // 좌표공간: x·y·z축
            var azimuthDeg = 20;
            var elevationDeg = 25;
            var sizeMm = 50;
            var fontPt = 8;
            var labelGapMm = 1.2;
            var strokePt = 0.8;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = {sides: sides, azimuthDeg: azimuthDeg, elevationDeg: elevationDeg, sizeMm: sizeMm, fontPt: fontPt,
                labelGapMm: labelGapMm, strokePt: strokePt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySettings();
            var LINE_DEFAULTS = {guide: GUIDE_PT};
            var LINE_KEYS = ["axis", "graph", "guide", "tick", "grid", "mark", "thin", "table", "edge"];
            // 보조선을 저장한 적이 없으면(예전 저장값) 가려진 모서리 점선은 지금까지처럼 모서리 두께로 시작한다
            GUIDE_PT = strokePt;
            loadLineWidths();

            var previewGroup = null;

            var win = page;   // 탭 페이지에 그대로 쌓는다

            var solidPanel = addPanel(win, "입체");
            var inputs = {};
            var presetRow = solidPanel.add("group");
            presetRow.add("statictext", undefined, "도형:").preferredSize.width = LABEL_WIDTH;
            var presetList = presetRow.add("dropdownlist", undefined, PRESETS);
            presetList.selection = preset;
            presetList.helpTip = "직접 좌표는 아래 덧붙이기의 점·선분만 그린다";
            var sidesControls = addValueRow(solidPanel, "밑면 변 수", "", sides, 3, 8, 1, 0);
            addTextRow(solidPanel, "밑면 반지름", "radiusText", "밑면의 외접원 반지름(원기둥·원뿔·구는 반지름). 수·√·분수·π 가능. 정사각형 한 변이 a이면 a/√2");
            addTextRow(solidPanel, "높이", "heightText", "밑면에서 위까지 (구는 쓰지 않는다)");
            var checkRow = solidPanel.add("group");
            var nameCheck = checkRow.add("checkbox", undefined, "점 이름 쓰기");
            nameCheck.value = showNames;
            var hiddenCheck = checkRow.add("checkbox", undefined, "가려진 모서리 점선");
            hiddenCheck.value = showHidden;

            var extraPanel = addPanel(win, "덧붙이기");
            addTextRow(extraPanel, "점", "pointsText", "이름(x,y,z): P(2,0,1.5). 밑면이 z=0, 위가 +z, 앞이 -y. 직접 좌표 도형은 이 점들만 쓴다");
            addTextRow(extraPanel, "선분", "segmentText", "점 이름으로 잇는 실선: P-A3, A1-A3 (쉼표로 여러 개)");
            addTextRow(extraPanel, "점선", "dashedText", "점선 선분(높이·가려진 선): O-V");
            addTextRow(extraPanel, "점 찍기", "dotText", "점을 작은 원으로 찍는다. 원기둥·원뿔·구의 중심은 여기에 적을 때만 이름이 붙는다");
            addTextRow(extraPanel, "길이 글자", "lengthText", "모서리 옆에 길이 글자(그림 바깥쪽): A1B1:3, PA1:√13 (쉼표로 여러 개)");
            addTextRow(extraPanel, "각 표시", "angleText", "꼭짓점이 가운데인 점 이름 셋: PHA1:R 직각 표시, PA1H:60° 호와 글자(글자 없으면 호만). 두 선분이 이루는 평면 위에 그린다");
            addTextRow(extraPanel, "단면 칠하기", "fillText", "점 이름(셋 이상)을 이은 다각형을 칠한다(단면·삼각형): PA1A3:30 (뒤의 수는 농도 K, 안 쓰면 20)");
            var axesCheck = extraPanel.add("checkbox", undefined, "좌표축 (x·y·z, 원점 O)");
            axesCheck.value = showAxes;
            addTextRow(extraPanel, "점 상자", "boxText", "점 이름. 그 점에서 좌표평면과 축까지 점선 아홉 개(P(a,b,c)의 직육면체)를 긋는다. 좌표축을 켜고 쓴다");
            addTextRow(extraPanel, "좌표평면 칠하기", "planeText", "xy, yz, zx를 쉼표로. 축 길이만큼의 평행사변형을 연하게(K15) 칠한다");
            addTextRow(extraPanel, "이름 방향", "labelDirText", "A1:ul, P:r (u 위, d 아래, l 왼쪽, r 오른쪽, ul·ur·dl·dr 대각선). 안 쓰면 그림 가운데에서 바깥쪽");

            var viewPanel = addPanel(win, "시점 · 크기");
            var azimuthControls = addValueRow(viewPanel, "방위각", "°", azimuthDeg, -80, 80, 1, 0);
            var elevationControls = addValueRow(viewPanel, "고도", "°", elevationDeg, 5, 80, 1, 0);
            var sizeControls = addValueRow(viewPanel, "그림 크기", "mm", sizeMm, 20, 140, 1, 0);
            var fontControls = addValueRow(viewPanel, "글자 크기", "pt", fontPt, 5, 14, 0.5, 1);
            var gapControls = addValueRow(viewPanel, "글자 간격", "mm", labelGapMm, 0, 5, 0.1, 1);

            var messageText = win.add("statictext", undefined, " ", {multiline: true});
            messageText.preferredSize = [380, 32];

            var lineWidthPanel = addPanel(win, "선 두께", "lineWidths");
            var strokeControls = addValueRow(lineWidthPanel, "모서리", "pt", strokePt, 0.1, 1.5, 0.1, 1);
            var guideWidthControls = addValueRow(lineWidthPanel, "보조선", "pt", currentLineWidth("guide"), 0.1, 2, 0.1, 1);
            strokeControls.input.helpTip = "보이는 모서리, 원기둥·원뿔·구의 윤곽, 덧붙인 실선 선분";
            guideWidthControls.input.helpTip = "가려진 모서리 점선, 덧붙인 점선 선분";
            bindValueRow(guideWidthControls, function(value) { setLineWidth("guide", value); }, LINE_DEFAULTS.guide);

            var positionPanel = addPanel(win, "위치");
            var offsetXControls = addValueRow(positionPanel, "가로", "mm", offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);
            var offsetYControls = addValueRow(positionPanel, "세로", "mm", offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);

            refreshEnabled();
            presetList.onChange = function() { preset = presetList.selection ? presetList.selection.index : 0; refreshEnabled(); updatePreview(); };
            nameCheck.onClick = function() { showNames = nameCheck.value; updatePreview(); };
            hiddenCheck.onClick = function() { showHidden = hiddenCheck.value; updatePreview(); };
            axesCheck.onClick = function() { showAxes = axesCheck.value; updatePreview(); };
            bindValueRow(sidesControls, function(value) { sides = value; }, DEFAULTS.sides);
            bindValueRow(azimuthControls, function(value) { azimuthDeg = value; }, DEFAULTS.azimuthDeg);
            bindValueRow(elevationControls, function(value) { elevationDeg = value; }, DEFAULTS.elevationDeg);
            bindValueRow(sizeControls, function(value) { sizeMm = value; }, DEFAULTS.sizeMm);
            bindValueRow(fontControls, function(value) { fontPt = value; }, DEFAULTS.fontPt);
            bindValueRow(gapControls, function(value) { labelGapMm = value; }, DEFAULTS.labelGapMm);
            bindValueRow(strokeControls, function(value) { strokePt = value; }, DEFAULTS.strokePt);
            // 위치는 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindPositionRow(offsetXControls, function() { return offsetXmm; }, function(value) { offsetXmm = value; }, true, DEFAULTS.offsetXmm);
            bindPositionRow(offsetYControls, function() { return offsetYmm; }, function(value) { offsetYmm = value; }, false, DEFAULTS.offsetYmm);

            // 탭 호스트가 부르는 훅. 확인: 저장하고 미리보기를 결과로 남긴다. 그릴 것이 없으면 확정하지 않는다
            api.commit = function() {
                if (previewGroup === null) buildPreview();
                if (previewGroup === null) {
                    alert(messageText.text);
                    return false;
                }
                saveSettings();
                doc.selection = null;
                previewGroup.selected = true;
                return true;
            };
            api.setPreview = function(on) {
                previewEnabled = on;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                app.redraw();
            };
            return null;

            function refreshEnabled() {
                sidesControls.input.parent.enabled = preset === 1 || preset === 2;
            }

            function addTextRow(parent, label, key, tip) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label + ":").preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, text[key]);
                input.preferredSize.width = TEXT_WIDTH;
                input.helpTip = tip;
                input.onChange = function() { text[key] = input.text; updatePreview(); };
                inputs[key] = input;
            }
            function updatePreview() {
                clearPreview();
                if (previewEnabled) buildPreview();
                app.redraw();
            }
            function clearPreview() {
                if (previewGroup !== null) {
                    try { previewGroup.remove(); } catch (e) {}
                }
                previewGroup = null;
            }

            function buildPreview() {
                var drawing = buildSolid3D();
                messageText.text = drawing.notes.length > 0 ? drawing.notes.join("\n") : " ";
                if (drawing.lines.length === 0 && drawing.dots.length === 0) return;
                previewGroup = layer.groupItems.add();
                previewGroup.name = "3D 입체";
                for (var i = 0; i < drawing.lines.length; i++) addPath(drawing.lines[i]);
                for (var ar = 0; ar < drawing.arrows.length; ar++) addArrow(drawing.arrows[ar]);
                for (var d = 0; d < drawing.dots.length; d++) addDot(drawing.dots[d]);
                for (var t = 0; t < drawing.texts.length; t++) addLabel(drawing.texts[t]);
                if (typeof untangleLabels === "function") untangleLabels(previewGroup, drawing);
                previewGroup.translate(viewCenter[0] + offsetXmm * MM_TO_PT, viewCenter[1] + offsetYmm * MM_TO_PT);
            }

            // 끝이 tip, 방향 dir인 채운 화살촉 (좌표축 끝)
            function addArrow(arrow) {
                var head = headShapeFor(arrow.tip, arrow.dir, ARROW);
                var path = previewGroup.pathItems.add();
                path.setEntirePath(head.points);
                path.closed = head.closed;
                paintHead(path, head.closed, makeGray(100));
            }

            function addPath(line) {
                var path = previewGroup.pathItems.add();
                var anchors = [], curved = false;
                for (var i = 0; i < line.points.length; i++) {
                    anchors.push(line.points[i].anchor);
                    if (line.points[i].left !== line.points[i].anchor || line.points[i].right !== line.points[i].anchor) curved = true;
                }
                path.setEntirePath(anchors);
                if (curved) {
                    for (var j = 0; j < line.points.length; j++) {
                        var point = path.pathPoints[j];
                        point.leftDirection = line.points[j].left;
                        point.rightDirection = line.points[j].right;
                    }
                }
                path.closed = !!line.closed;
                if (line.kind === "fill") {
                    // 단면 칠하기: 선 없이 회색
                    path.filled = true;
                    path.fillColor = makeGray(line.fillK);
                    path.stroked = false;
                    return;
                }
                path.filled = false;
                path.stroked = true;
                path.strokeColor = makeGray(100);
                path.strokeWidth = line.kind === "axis" ? AXIS_PT : (line.kind === "boxdash" ? BOX_PT : (line.kind === "dashed" || line.kind === "mark" ? GUIDE_PT : strokePt));
                path.strokeCap = StrokeCap.BUTTENDCAP;
                path.strokeJoin = StrokeJoin.ROUNDENDJOIN;
                if (line.kind === "dashed" || line.kind === "boxdash") path.strokeDashes = GUIDE_DASH;
            }
            function addDot(at) {
                var r = DOT_RADIUS_MM * MM_TO_PT;
                var circle = previewGroup.pathItems.ellipse(at[1] + r, at[0] - r, r * 2, r * 2);
                circle.stroked = false;
                circle.filled = true;
                circle.fillColor = makeGray(100);
            }
            // 쌓은 분수 라벨(\frac{1}{2}, frac(1,2))의 글상자와 막대 (05_수학/math_label_helper.jsxinc의 buildStackedLabel이 부른다)
            function stackFrame(group, str, size, upright) {
                var frame = group.textFrames.add();
                frame.contents = str.replace(/\u00B0/g, "\u02D8");
                var attributes = frame.textRange.characterAttributes;
                attributes.size = size;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, upright);
                return frame;
            }

            function stackBar(group, x0, x1, y) {
                var bar = group.pathItems.add();
                bar.setEntirePath([[x0, y], [x1, y]]);
                bar.filled = false;
                bar.stroked = true;
                bar.strokeColor = makeGray(100);
                bar.strokeWidth = 0.4;
                return bar;
            }

            function addLabel(label) {
                if (typeof buildStackedLabel === "function" && hasFractionText(label.text)) {
                    buildStackedLabel(previewGroup, label, fontPt, labelGapMm * MM_TO_PT, stackFrame, stackBar);
                    return;
                }
                var frame = previewGroup.textFrames.add();
                frame.contents = label.text.replace(/°/g, "˘");
                var range = frame.textRange;
                var attributes = range.characterAttributes;
                attributes.size = fontPt;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, label.upright);
                var s;
                for (s = 0; label.sup && s < label.sup.length; s++) frame.textRange.characters[label.sup[s]].characterAttributes.baselinePosition = FontBaselineOption.SUPERSCRIPT;
                for (s = 0; label.sub && s < label.sub.length; s++) frame.textRange.characters[label.sub[s]].characterAttributes.baselinePosition = FontBaselineOption.SUBSCRIPT;
                var b = textBounds(frame);
                var halfW = (b[2] - b[0]) / 2, halfH = (b[1] - b[3]) / 2;
                var dir = label.dir;
                var gap = labelGapMm * MM_TO_PT;
                if (label.halfAngle > 0 && label.halfAngle < Math.PI / 2) {
                    // 좁은 각의 글자가 두 변에 닿지 않게 꼭짓점에서 더 멀리
                    var near = gap + halfW * Math.abs(dir[0]) + halfH * Math.abs(dir[1]);
                    var cx = label.at[0] + dir[0] * near, cy = label.at[1] + dir[1] * near;
                    var fit = Math.sqrt(halfW * halfW + halfH * halfH) / Math.sin(label.halfAngle);
                    var current = Math.sqrt((cx - label.vertex[0]) * (cx - label.vertex[0]) + (cy - label.vertex[1]) * (cy - label.vertex[1]));
                    if (fit > current) label.clear = fit - current;
                }
                var reach = (label.clear || 0) + gap + halfW * Math.abs(dir[0]) + halfH * Math.abs(dir[1]);
                var x = label.at[0] + dir[0] * reach, y = label.at[1] + dir[1] * reach;
                frame.translate(x + negativeNumberShift(frame, dir) - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2);
            }
            function applyTextFonts(frame, upright) {
                var contents = frame.contents;
                for (var i = 0; i < contents.length; i++) {
                    var code = contents.charCodeAt(i);
                    var attributes = frame.textRange.characters[i].characterAttributes;
                    if ((code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E) || code === 32 || code === 160) {
                        attributes.textFont = korFont;
                        attributes.baselineShift = 0;
                    } else if (code > 126 && GS_SYMBOLS.indexOf(contents.charAt(i)) < 0) {
                        attributes.textFont = eqnFont;
                        attributes.baselineShift = 0;
                    } else if (!upright && /[a-z]/.test(contents.charAt(i)) && !/[A-Za-z]/.test(contents.charAt(i - 1)) && !/[A-Za-z]/.test(contents.charAt(i + 1))) {
                        attributes.textFont = italicFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    } else {
                        attributes.textFont = engFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    }
                }
            }
            function findTextFont(names) {
                return findRuleFont(names);
            }
            function findEditableLayer() {
                var active = doc.activeLayer;
                if (!active.locked && active.visible) return active;
                for (var i = 0; i < doc.layers.length; i++) {
                    if (!doc.layers[i].locked && doc.layers[i].visible) return doc.layers[i];
                }
                return doc.layers.add();
            }
            function makeGray(k) {
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    var cmyk = new CMYKColor();
                    cmyk.cyan = 0;
                    cmyk.magenta = 0;
                    cmyk.yellow = 0;
                    cmyk.black = k;
                    return cmyk;
                }
                var value = Math.round(255 * (1 - k / 100));
                var rgb = new RGBColor();
                rgb.red = value;
                rgb.green = value;
                rgb.blue = value;
                return rgb;
            }
            function evalNumber(source) {
                var s = String(source).split("−").join("-").split("×").join("*").split("÷").join("/").split("π").join("pi").replace(/\s/g, "");
                if (s === "") return null;
                var pos = 0;
                function peek() { return s.charAt(pos); }
                function isDigit(ch) { return ch >= "0" && ch <= "9"; }
                function startsFactor() {
                    var ch = peek();
                    return ch === "√" || ch === "(" || isDigit(ch) || ch === "." || s.substr(pos, 2) === "pi";
                }
                function expression() {
                    var value = term();
                    while (peek() === "+" || peek() === "-") {
                        var op = s.charAt(pos++);
                        var right = term();
                        value = op === "+" ? value + right : value - right;
                    }
                    return value;
                }
                function term() {
                    var value = unary();
                    while (peek() === "*" || peek() === "/" || startsFactor()) {
                        if (peek() === "*") { pos++; value = value * unary(); }
                        else if (peek() === "/") { pos++; value = value / unary(); }
                        else value = value * unary();
                    }
                    return value;
                }
                function unary() {
                    if (peek() === "-") { pos++; return -unary(); }
                    if (peek() === "+") { pos++; return unary(); }
                    var base = atom();
                    if (peek() === "^") { pos++; return Math.pow(base, unary()); }
                    return base;
                }
                function atom() {
                    var ch = peek();
                    if (ch === "(") {
                        pos++;
                        var inner = expression();
                        if (peek() !== ")") throw new Error("paren");
                        pos++;
                        return inner;
                    }
                    if (ch === "√") {
                        pos++;
                        var arg = peek() === "(" ? atom() : number();
                        if (arg < 0) throw new Error("sqrt");
                        return Math.sqrt(arg);
                    }
                    if (s.substr(pos, 2) === "pi") { pos += 2; return Math.PI; }
                    return number();
                }
                function number() {
                    var begin = pos, dots = 0;
                    while (isDigit(peek()) || peek() === ".") {
                        if (peek() === ".") dots++;
                        pos++;
                    }
                    var value = parseFloat(s.substring(begin, pos));
                    if (pos === begin || dots > 1 || isNaN(value)) throw new Error("number");
                    return value;
                }
                try {
                    var result = expression();
                    if (pos !== s.length || !isFinite(result)) return null;
                    return result;
                } catch (e) {
                    return null;
                }
            }
            function splitItems(source) {
                var out = [], depth = 0, current = "";
                var s = String(source);
                for (var i = 0; i < s.length; i++) {
                    var ch = s.charAt(i);
                    if (ch === "(") depth++;
                    else if (ch === ")") depth = Math.max(0, depth - 1);
                    if (depth === 0 && (ch === "," || ch === ";" || ch === "\n" || ch === "\r")) { out.push(current); current = ""; } else current += ch;
                }
                out.push(current);
                var trimmed = [];
                for (var j = 0; j < out.length; j++) {
                    var item = out[j].replace(/^\s+|\s+$/g, "");
                    if (item !== "") trimmed.push(item);
                }
                return trimmed;
            }
            function tokenizeNames(source, names) {
                var s = String(source).replace(/[\s\-–−]/g, "");
                var sorted = names.slice().sort(function(a, b) { return b.length - a.length; });
                var out = [];
                var i = 0;
                while (i < s.length) {
                    var hit = null;
                    for (var k = 0; k < sorted.length; k++) {
                        if (s.substr(i, sorted[k].length) === sorted[k]) { hit = sorted[k]; break; }
                    }
                    if (hit === null) return null;
                    out.push(hit);
                    i += hit.length;
                }
                return out;
            }
            function display(source) {
                if (source.indexOf("^") < 0 && source.indexOf("_") < 0) return {text: source};
                var out = "", sup = [], sub = [];
                for (var i = 0; i < source.length; i++) {
                    var ch = source.charAt(i);
                    if (ch === "*") continue;
                    if (ch === "^" || ch === "_") {
                        var marks = ch === "^" ? sup : sub;
                        var next = source.charAt(i + 1);
                        if (next === "(") {
                            var close = source.indexOf(")", i + 2);
                            if (close < 0) close = source.length;
                            for (var j = i + 2; j < close; j++) { marks.push(out.length); out += source.charAt(j); }
                            i = close;
                        } else if (next >= "0" && next <= "9") {
                            while (i + 1 < source.length && source.charAt(i + 1) >= "0" && source.charAt(i + 1) <= "9") { marks.push(out.length); out += source.charAt(++i); }
                        } else if (next !== "") {
                            marks.push(out.length);
                            out += source.charAt(++i);
                        }
                        continue;
                    }
                    out += ch;
                }
                return {text: out, sup: sup, sub: sub};
            }
            function straight(anchors, kind, closed) {
                var points = [];
                for (var i = 0; i < anchors.length; i++) points.push({anchor: anchors[i], left: anchors[i], right: anchors[i]});
                return {points: points, kind: kind, closed: closed};
            }
            function unitVector(v) {
                var length = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
                return length < 1e-9 ? [0, 0] : [v[0] / length, v[1] / length];
            }

            // -------------------------------------------------------
            // 계산 (일러 DOM을 쓰지 않는다 → tests/check-solid3d.js)
            // -------------------------------------------------------
            function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
            function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
            function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

            // 시점: 보는 쪽 d(대상에서 보는 사람 쪽), 화면 오른쪽 r, 화면 위 up
            function makeView(az, el) {
                var a = az * Math.PI / 180, e = el * Math.PI / 180;
                var d = [-Math.sin(a) * Math.cos(e), -Math.cos(a) * Math.cos(e), Math.sin(e)];
                var r = [Math.cos(a), -Math.sin(a), 0];
                return {d: d, r: r, up: cross3(d, r)};
            }

            // 3D 점 목록 "A(0,0,0) B(1,2,3)". 숫자는 √·분수·π도 된다
            function parsePoints3D(source) {
                var s = String(source);
                var list = [], bad = [];
                var i = 0;
                while (i < s.length) {
                    var ch = s.charAt(i);
                    if (ch === " " || ch === "," || ch === ";" || ch === "\t" || ch === "\n" || ch === "\r") { i++; continue; }
                    var open = s.indexOf("(", i);
                    var close = open >= 0 ? s.indexOf(")", open) : -1;
                    if (open < 0 || close < 0) { bad.push(s.substring(i).replace(/\s+$/, "")); break; }
                    var name = s.substring(i, open).replace(/\s/g, "");
                    var parts = s.substring(open + 1, close).split(",");
                    var values = [];
                    for (var k = 0; k < parts.length; k++) values.push(evalNumber(parts[k]));
                    var ok = parts.length === 3 && values[0] !== null && values[1] !== null && values[2] !== null;
                    if (!ok) bad.push(s.substring(i, close + 1));
                    else if (name === "") bad.push("이름 없음: " + s.substring(open, close + 1));
                    else list.push({name: name, p: values});
                    i = close + 1;
                }
                return {list: list, bad: bad};
            }

            // 밑면 꼭짓점: 위에서 보아 반시계, 첫 점이 앞쪽 왼쪽 (n=4 → 225°)
            function ringPoint(R, n, i, z) {
                var ang = (270 - 180 / n + 360 * i / n) * Math.PI / 180;
                return [R * Math.cos(ang), R * Math.sin(ang), z];
            }

            // 다면체: faces는 꼭짓점 이름 목록(각 면). 모서리는 이웃한 이름 쌍, 면의 바깥 법선
            function polyhedron(table, faces) {
                var edges = [], keyIndex = {}, i, k, a, b;
                for (i = 0; i < faces.length; i++) {
                    for (k = 0; k < faces[i].length; k++) {
                        a = faces[i][k]; b = faces[i][(k + 1) % faces[i].length];
                        var key = a < b ? a + "|" + b : b + "|" + a;
                        if (!keyIndex.hasOwnProperty(key)) { keyIndex[key] = edges.length; edges.push({a: a, b: b, faces: []}); }
                        edges[keyIndex[key]].faces.push(i);
                    }
                }
                var center = [0, 0, 0], count = 0;
                for (var name in table) if (table.hasOwnProperty(name)) {
                    for (k = 0; k < 3; k++) center[k] += table[name][k];
                    count++;
                }
                for (k = 0; k < 3; k++) center[k] /= count;
                var normals = [];
                for (i = 0; i < faces.length; i++) {
                    var p0 = table[faces[i][0]], p1 = table[faces[i][1]], p2 = table[faces[i][2]];
                    var n3 = cross3(sub3(p1, p0), sub3(p2, p0));
                    var fc = [0, 0, 0];
                    for (k = 0; k < faces[i].length; k++) for (var c = 0; c < 3; c++) fc[c] += table[faces[i][k]][c] / faces[i].length;
                    if (dot3(n3, sub3(fc, center)) < 0) n3 = [-n3[0], -n3[1], -n3[2]];
                    normals.push(n3);
                }
                return {edges: edges, normals: normals};
            }

            // 프리셋: {names, table, labelled(이름을 쓸 점), poly(다면체), curves}
            function buildPreset(R, h) {
                var names = [], table = {}, labelled = {};
                var n = Math.min(8, Math.max(3, Math.round(sides)));
                function put(name, p, label) { names.push(name); table[name] = p; if (label) labelled[name] = true; }
                var i;
                if (preset === 1 || preset === 2) {
                    var ring = [], top = [];
                    for (i = 0; i < n; i++) {
                        // 기둥은 아래가 B, 위가 A. 뿔은 밑면이 A
                        var baseName = (preset === 1 ? "B" : "A") + (i + 1);
                        put(baseName, ringPoint(R, n, i, 0), true); ring.push(baseName);
                        if (preset === 1) { put("A" + (i + 1), ringPoint(R, n, i, h), true); top.push("A" + (i + 1)); }
                    }
                    var faces = [];
                    if (preset === 1) {
                        faces.push(top, ring);
                        for (i = 0; i < n; i++) faces.push([top[i], top[(i + 1) % n], ring[(i + 1) % n], ring[i]]);
                    } else {
                        put("P", [0, 0, h], true);
                        faces.push(ring);
                        for (i = 0; i < n; i++) faces.push([ring[i], ring[(i + 1) % n], "P"]);
                    }
                    return {names: names, table: table, labelled: labelled, poly: polyhedron(table, faces), curves: null};
                }
                if (preset === 3) { put("O1", [0, 0, h], false); put("O2", [0, 0, 0], false); return {names: names, table: table, labelled: labelled, poly: null, curves: "cylinder"}; }
                if (preset === 4) { put("V", [0, 0, h], true); put("O", [0, 0, 0], false); return {names: names, table: table, labelled: labelled, poly: null, curves: "cone"}; }
                if (preset === 5) { put("O", [0, 0, 0], false); return {names: names, table: table, labelled: labelled, poly: null, curves: "sphere"}; }
                return {names: names, table: table, labelled: labelled, poly: null, curves: null};
            }

            // 닫힌 곡선(원) 위의 점 목록 → 보이는/가려진 조각. flags[i]가 같은 점끼리 잇는다
            function ringRuns(ring, flags) {
                var n = ring.length, i, allSame = true;
                for (i = 1; i < n; i++) if (flags[i] !== flags[0]) allSame = false;
                if (allSame) return [{pts: ring.concat([ring[0]]), hidden: !flags[0]}];
                var start = 0;
                while (flags[start] === flags[(start - 1 + n) % n]) start++;
                var runs = [], cur = {pts: [], hidden: !flags[start]};
                for (var k = 0; k <= n; k++) {
                    i = (start + k) % n;
                    if (k < n && flags[i] === !cur.hidden) cur.pts.push(ring[i]);
                    else { cur.pts.push(ring[i]); runs.push(cur); cur = {pts: [ring[i]], hidden: !flags[i]}; }
                }
                var kept = [];
                for (k = 0; k < runs.length; k++) if (runs[k].pts.length > 1) kept.push(runs[k]);
                return kept;
            }

            function buildSolid3D() {
                var out = {lines: [], arrows: [], dots: [], texts: [], notes: []};
                var notes = out.notes;
                var R = evalNumber(text.radiusText), h = evalNumber(text.heightText);
                if (preset !== 0 && (R === null || !(R > 0))) notes.push("반지름(밑면의 외접원)을 확인하세요");
                if (preset !== 0 && preset !== 5 && (h === null || !(h > 0))) notes.push("높이를 확인하세요");
                if (notes.length > 0) return out;

                var pre = buildPreset(R === null ? 1 : R, h === null ? 1 : h);
                var user = parsePoints3D(text.pointsText);
                var i, k;
                for (i = 0; i < user.bad.length; i++) notes.push("점 " + user.bad[i]);
                var table = {}, names = [], userNames = {};
                for (i = 0; i < pre.names.length; i++) { table[pre.names[i]] = pre.table[pre.names[i]]; names.push(pre.names[i]); }
                for (i = 0; i < user.list.length; i++) {
                    if (table.hasOwnProperty(user.list[i].name)) notes.push("점 이름 겹침: " + user.list[i].name);
                    else { table[user.list[i].name] = user.list[i].p; names.push(user.list[i].name); userNames[user.list[i].name] = true; }
                }
                if (names.length === 0) { if (notes.length === 0) notes.push("점을 적어 주세요 (예: A(0,0,0) B(1,0,0))"); return out; }

                var view = makeView(azimuthDeg, Math.max(5, Math.min(80, elevationDeg)));
                function S(p) { return [dot3(p, view.r), dot3(p, view.up)]; }
                function readChains(source, label) {
                    var pairs = [];
                    var items = splitItems(source);
                    for (var a = 0; a < items.length; a++) {
                        var t = tokenizeNames(items[a], names);
                        if (t === null || t.length < 2) { notes.push(label + " " + items[a]); continue; }
                        for (var b = 0; b + 1 < t.length; b++) pairs.push([t[b], t[b + 1]]);
                    }
                    return pairs;
                }
                var solid = readChains(text.segmentText, "선분"), dashed = readChains(text.dashedText, "점선");
                var dotNames = [], dotItems = splitItems(text.dotText);
                for (i = 0; i < dotItems.length; i++) {
                    var dt = tokenizeNames(dotItems[i], names);
                    if (dt === null) notes.push("점 찍기 " + dotItems[i]); else for (k = 0; k < dt.length; k++) dotNames.push(dt[k]);
                }
                var dirOverride = {}, dirItems = splitItems(text.labelDirText);
                for (i = 0; i < dirItems.length; i++) {
                    var m = dirItems[i].split(":");
                    var nt = tokenizeNames(m[0], names);
                    var code = (m[1] || "").replace(/\s/g, "");
                    if (nt === null || nt.length !== 1 || !DIRS.hasOwnProperty(code)) { notes.push("글자 방향 " + dirItems[i]); continue; }
                    dirOverride[nt[0]] = code;
                }

                // 길이 글자·각·칠하기: 점 이름으로 읽는다 (웹 math-solid3d.js와 같다). count 0은 셋 이상
                function pairTexts(source, label, count) {
                    var list = [], items = splitItems(source);
                    for (var a = 0; a < items.length; a++) {
                        var colon = items[a].indexOf(":");
                        var t = tokenizeNames(colon >= 0 ? items[a].substring(0, colon) : items[a], names);
                        if (t === null || (count === 0 ? t.length < 3 : t.length !== count)) { notes.push(label + " " + items[a]); continue; }
                        list.push({names: t, text: colon >= 0 ? items[a].substring(colon + 1).replace(/^\s+|\s+$/g, "") : ""});
                    }
                    return list;
                }
                var lengths = pairTexts(text.lengthText, "길이", 2), angleMarks = pairTexts(text.angleText, "각", 3), fillItems = pairTexts(text.fillText, "칠하기", 0);

                // 좌표공간: 축 길이는 점 좌표에 맞춘다(양쪽 모두 좌표의 1.25배, 음의 쪽은 점이 없으면 양의 쪽의 절반). 점 상자·평면 읽기 (웹 math-solid3d.js와 같은 뜻)
                var axisSpan = [];
                for (k = 0; k < 3; k++) {
                    var kmin = 0, kmax = 1;
                    for (i = 0; i < names.length; i++) { kmin = Math.min(kmin, table[names[i]][k]); kmax = Math.max(kmax, table[names[i]][k]); }
                    axisSpan.push([kmin < 0 ? kmin * 1.25 : -kmax * 1.25 * 0.5, kmax * 1.25]);
                }
                var boxes = [], boxItems = splitItems(text.boxText);
                for (i = 0; i < boxItems.length; i++) {
                    var boxTokens = tokenizeNames(boxItems[i], names);
                    if (boxTokens === null) notes.push("점 상자 " + boxItems[i]); else for (k = 0; k < boxTokens.length; k++) boxes.push(boxTokens[k]);
                }
                var planeIndex = {xy: [0, 1], yz: [1, 2], zx: [2, 0], yx: [0, 1], zy: [1, 2], xz: [2, 0]}, planes = [];
                var planeWords = String(text.planeText || "").split(/[,\s]+/);
                for (i = 0; i < planeWords.length; i++) {
                    if (planeWords[i] === "") continue;
                    if (planeIndex.hasOwnProperty(planeWords[i])) planes.push(planeIndex[planeWords[i]]); else notes.push("평면 " + planeWords[i]);
                }

                // 그릴 선들을 화면 좌표로 모은다: {pts, hidden, user}
                var lines = [];
                function nearSide(p, c) { return dot3(sub3(p, c), view.d) > 1e-9; }
                if (pre.poly) {
                    for (i = 0; i < pre.poly.edges.length; i++) {
                        var e = pre.poly.edges[i], visible = false;
                        for (k = 0; k < e.faces.length; k++) if (dot3(pre.poly.normals[e.faces[k]], view.d) > 1e-9) visible = true;
                        lines.push({pts: [S(table[e.a]), S(table[e.b])], hidden: !visible, user: false});
                    }
                }
                function circle3(z, r) {
                    var ring = [];
                    for (var s = 0; s < CURVE_STEPS; s++) {
                        var t = 2 * Math.PI * s / CURVE_STEPS;
                        ring.push([r * Math.cos(t), r * Math.sin(t), z]);
                    }
                    return ring;
                }
                function ringLines(ring3, centerZ, whole) {
                    var flags = [], pts = [];
                    for (var s = 0; s < ring3.length; s++) { pts.push(S(ring3[s])); flags.push(whole || nearSide(ring3[s], [0, 0, centerZ])); }
                    var runs = ringRuns(pts, flags);
                    for (var q = 0; q < runs.length; q++) lines.push({pts: runs[q].pts, hidden: runs[q].hidden, user: false});
                }
                var sphereRadius = 0;
                var bottom, xs, lo, hi;
                if (pre.curves === "cylinder" || pre.curves === "cone") {
                    bottom = circle3(0, R);
                    ringLines(bottom, 0, false);
                    if (pre.curves === "cylinder") {
                        ringLines(circle3(h, R), h, true);
                        // 옆면의 윤곽: 화면 가로로 가장 바깥인 두 점
                        xs = [];
                        for (i = 0; i < bottom.length; i++) xs.push(S(bottom[i])[0]);
                        lo = 0; hi = 0;
                        for (i = 1; i < xs.length; i++) { if (xs[i] < xs[lo]) lo = i; if (xs[i] > xs[hi]) hi = i; }
                        var sides2 = [lo, hi];
                        for (k = 0; k < 2; k++) lines.push({pts: [S(bottom[sides2[k]]), S([bottom[sides2[k]][0], bottom[sides2[k]][1], h])], hidden: false, user: false});
                    } else {
                        // 원뿔의 윤곽: 꼭짓점에서 밑면 타원에 그은 두 접선 (꼭짓점에서 본 각이 가장 큰·작은 점)
                        var apex = S([0, 0, h]), base0 = S([0, 0, 0]), axis = [base0[0] - apex[0], base0[1] - apex[1]];
                        var angs = [];
                        for (i = 0; i < bottom.length; i++) {
                            var q = S(bottom[i]), w = [q[0] - apex[0], q[1] - apex[1]];
                            angs.push(Math.atan2(axis[0] * w[1] - axis[1] * w[0], axis[0] * w[0] + axis[1] * w[1]));
                        }
                        lo = 0; hi = 0;
                        for (i = 1; i < angs.length; i++) { if (angs[i] < angs[lo]) lo = i; if (angs[i] > angs[hi]) hi = i; }
                        var tangents = [lo, hi];
                        for (k = 0; k < 2; k++) lines.push({pts: [apex, S(bottom[tangents[k]])], hidden: false, user: false});
                    }
                }
                if (pre.curves === "sphere") {
                    sphereRadius = R;
                    ringLines(circle3(0, R), 0, false);
                }
                for (i = 0; i < solid.length; i++) lines.push({pts: [S(table[solid[i][0]]), S(table[solid[i][1]])], hidden: false, user: true});
                for (i = 0; i < dashed.length; i++) lines.push({pts: [S(table[dashed[i][0]]), S(table[dashed[i][1]])], hidden: true, user: true});
                // 좌표축: 음의 끝에서 양의 끝까지. 화살촉은 양의 끝
                var axisNames = ["x", "y", "z"];
                if (showAxes) {
                    for (k = 0; k < 3; k++) {
                        var negEnd = [0, 0, 0], posEnd = [0, 0, 0];
                        negEnd[k] = axisSpan[k][0]; posEnd[k] = axisSpan[k][1];
                        lines.push({pts: [S(negEnd), S(posEnd)], hidden: false, axis: true});
                    }
                }
                // 점 상자: 점 P(a,b,c)에서 좌표평면 위의 세 점과 축 위의 세 점으로 가는 점선 아홉 개
                for (i = 0; i < boxes.length; i++) {
                    var bp = table[boxes[i]], ba = bp[0], bb = bp[1], bc = bp[2];
                    var corners = {ab: [ba, bb, 0], ac: [ba, 0, bc], bc: [0, bb, bc], a: [ba, 0, 0], b: [0, bb, 0], c: [0, 0, bc]};
                    var edges9 = [[bp, "ab"], [bp, "ac"], [bp, "bc"], [corners.ab, "a"], [corners.ab, "b"], [corners.ac, "a"], [corners.ac, "c"], [corners.bc, "b"], [corners.bc, "c"]];
                    for (k = 0; k < edges9.length; k++) lines.push({pts: [S(edges9[k][0]), S(corners[edges9[k][1]])], hidden: true, guide: true});
                }

                // 화면 크기에 맞추기
                var x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
                function grow(p) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); }
                for (i = 0; i < lines.length; i++) for (k = 0; k < lines[i].pts.length; k++) grow(lines[i].pts[k]);
                for (i = 0; i < names.length; i++) grow(S(table[names[i]]));
                var planeRings = [];
                for (i = 0; i < planes.length; i++) {
                    var ring4 = [], signs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
                    for (k = 0; k < 4; k++) {
                        var corner3 = [0, 0, 0];
                        corner3[planes[i][0]] = signs[k][0] > 0 ? axisSpan[planes[i][0]][1] : axisSpan[planes[i][0]][0];
                        corner3[planes[i][1]] = signs[k][1] > 0 ? axisSpan[planes[i][1]][1] : axisSpan[planes[i][1]][0];
                        ring4.push(S(corner3));
                        grow(ring4[k]);
                    }
                    planeRings.push(ring4);
                }
                if (sphereRadius > 0) { var sc = S([0, 0, 0]); grow([sc[0] - sphereRadius, sc[1] - sphereRadius]); grow([sc[0] + sphereRadius, sc[1] + sphereRadius]); }
                var extent = Math.max(x1 - x0, y1 - y0) || 1;
                var scale = sizeMm * MM_TO_PT / extent, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
                function T(p) { return [(p[0] - mx) * scale, (p[1] - my) * scale]; }

                // 좌표평면 칠하기: 가장 아래 (K15)
                for (i = 0; i < planeRings.length; i++) {
                    var planePts = [];
                    for (k = 0; k < planeRings[i].length; k++) planePts.push(T(planeRings[i][k]));
                    var planeLine = straight(planePts, "fill", true);
                    planeLine.fillK = 15;
                    out.lines.push(planeLine);
                }
                // 단면 칠하기는 맨 아래 (농도 K, 안 쓰면 20)
                for (i = 0; i < fillItems.length; i++) {
                    var fillPts = [];
                    for (k = 0; k < fillItems[i].names.length; k++) fillPts.push(T(S(table[fillItems[i].names[k]])));
                    var fillLine = straight(fillPts, "fill", true);
                    fillLine.fillK = /^\d+(\.\d+)?$/.test(fillItems[i].text) ? parseFloat(fillItems[i].text) : 20;
                    out.lines.push(fillLine);
                }
                if (sphereRadius > 0) {
                    var c = T(S([0, 0, 0])), rr = sphereRadius * scale, outline = [];
                    for (i = 0; i < CURVE_STEPS; i++) outline.push([c[0] + rr * Math.cos(2 * Math.PI * i / CURVE_STEPS), c[1] + rr * Math.sin(2 * Math.PI * i / CURVE_STEPS)]);
                    out.lines.push(straight(outline, "main", true));
                }
                var cut = ARROW.length - ARROW.notch, axisTips = [];
                for (i = 0; i < lines.length; i++) {
                    if (lines[i].hidden && !showHidden && !lines[i].user) continue;
                    var pts = [];
                    for (k = 0; k < lines[i].pts.length; k++) pts.push(T(lines[i].pts[k]));
                    if (lines[i].axis) {
                        // 선은 양의 끝 화살촉 속에서 끝난다
                        var ad = unitVector([pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]]);
                        out.lines.push(straight([pts[0], [pts[1][0] - ad[0] * cut, pts[1][1] - ad[1] * cut]], "axis", false));
                        out.arrows.push({tip: pts[1], dir: ad});
                        axisTips.push({tip: pts[1], dir: ad});
                    } else out.lines.push(straight(pts, lines[i].guide ? "boxdash" : (lines[i].hidden ? "dashed" : "main"), false));
                }

                // 점 이름: 그림 가운데에서 바깥쪽으로. 프리셋의 중심 점은 이름을 쓰지 않는다(점 찍기에 적으면 쓴다)
                var cx = 0, cy = 0, inDots = {};
                for (i = 0; i < names.length; i++) { var cp = T(S(table[names[i]])); cx += cp[0]; cy += cp[1]; }
                var centroid = [cx / names.length, cy / names.length];
                for (i = 0; i < dotNames.length; i++) inDots[dotNames[i]] = true;
                if (showNames) {
                    for (i = 0; i < names.length; i++) {
                        var name = names[i];
                        if (!(pre.labelled.hasOwnProperty(name) || userNames.hasOwnProperty(name) || inDots.hasOwnProperty(name))) continue;
                        var at = T(S(table[name]));
                        var dir;
                        if (dirOverride.hasOwnProperty(name)) dir = unitVector(DIRS[dirOverride[name]]);
                        else {
                            dir = unitVector([at[0] - centroid[0], at[1] - centroid[1]]);
                            if (Math.abs(at[0] - centroid[0]) + Math.abs(at[1] - centroid[1]) < 1e-6) dir = [0, 1];
                        }
                        var label = display(name.replace(/^([A-Za-z])(\d+)$/, "$1_$2"));
                        label.at = at; label.dir = dir; label.upright = true;
                        out.texts.push(label);
                    }
                }
                // 축 글자 x·y·z는 양의 끝 밖에, 원점 O는 입체에 O가 없을 때만 왼쪽 아래에
                for (i = 0; i < axisTips.length; i++) out.texts.push({text: axisNames[i], at: axisTips[i].tip, dir: axisTips[i].dir});
                if (showAxes && !table.hasOwnProperty("O")) out.texts.push({text: "O", at: T(S([0, 0, 0])), dir: [-0.7071, -0.7071], upright: true});
                // 길이 글자: 선분 가운데에서 그림 가운데의 반대쪽 법선 방향으로
                for (i = 0; i < lengths.length; i++) {
                    if (!lengths[i].text) continue;
                    var la = T(S(table[lengths[i].names[0]])), lb = T(S(table[lengths[i].names[1]]));
                    var ldir = unitVector([-(lb[1] - la[1]), lb[0] - la[0]]), lmid = [(la[0] + lb[0]) / 2, (la[1] + lb[1]) / 2];
                    if (ldir[0] * (lmid[0] - centroid[0]) + ldir[1] * (lmid[1] - centroid[1]) < 0) ldir = [-ldir[0], -ldir[1]];
                    var lengthLabel = display(lengths[i].text);
                    lengthLabel.at = lmid; lengthLabel.dir = ldir;
                    out.texts.push(lengthLabel);
                }
                // 각: 꼭짓점 V에서 두 선분이 이루는 평면 위에. R(직각)은 꺾은선, 그 밖은 호와 글자. 크기는 화면 mm로 맞춘다
                for (i = 0; i < angleMarks.length; i++) {
                    var pa = table[angleMarks[i].names[0]], vv = table[angleMarks[i].names[1]], pb = table[angleMarks[i].names[2]];
                    var u3 = sub3(pa, vv), w3 = sub3(pb, vv), lu = Math.sqrt(dot3(u3, u3)), lw = Math.sqrt(dot3(w3, w3));
                    if (lu < 1e-12 || lw < 1e-12) { notes.push("각 " + angleMarks[i].names.join("")); continue; }
                    var u = [u3[0] / lu, u3[1] / lu, u3[2] / lu], w0 = [w3[0] / lw, w3[1] / lw, w3[2] / lw];
                    if (/^(r|R|직각|90°?)$/.test(angleMarks[i].text)) {
                        var size = MARK_MM * MM_TO_PT / scale;
                        var ma = [vv[0] + u[0] * size, vv[1] + u[1] * size, vv[2] + u[2] * size];
                        var mb = [vv[0] + w0[0] * size, vv[1] + w0[1] * size, vv[2] + w0[2] * size];
                        var corner = [ma[0] + w0[0] * size, ma[1] + w0[1] * size, ma[2] + w0[2] * size];
                        out.lines.push(straight([T(S(ma)), T(S(corner)), T(S(mb))], "mark", false));
                        continue;
                    }
                    // 두 방향 사이의 호: u에서 w 쪽으로 (평면의 직교 방향 n = w − (w·u)u)
                    var theta = Math.acos(Math.max(-1, Math.min(1, dot3(u, w0))));
                    var cu = dot3(w0, u), nRaw = [w0[0] - cu * u[0], w0[1] - cu * u[1], w0[2] - cu * u[2]];
                    var nl = Math.sqrt(dot3(nRaw, nRaw)) || 1, nv = [nRaw[0] / nl, nRaw[1] / nl, nRaw[2] / nl];
                    var r3 = ARC_MM * MM_TO_PT / scale, arcPts = [];
                    for (k = 0; k <= 24; k++) {
                        var tk = theta * k / 24, ct = Math.cos(tk), st = Math.sin(tk);
                        arcPts.push(T(S([vv[0] + r3 * (ct * u[0] + st * nv[0]), vv[1] + r3 * (ct * u[1] + st * nv[1]), vv[2] + r3 * (ct * u[2] + st * nv[2])])));
                    }
                    out.lines.push(straight(arcPts, "mark", false));
                    if (angleMarks[i].text) {
                        var hc = Math.cos(theta / 2), hs = Math.sin(theta / 2);
                        var atA = T(S([vv[0] + r3 * (hc * u[0] + hs * nv[0]), vv[1] + r3 * (hc * u[1] + hs * nv[1]), vv[2] + r3 * (hc * u[2] + hs * nv[2])]));
                        var vt = T(S(vv)), angleLabel = display(angleMarks[i].text);
                        angleLabel.at = atA; angleLabel.dir = unitVector([atA[0] - vt[0], atA[1] - vt[1]]);
                        out.texts.push(angleLabel);
                    }
                }
                for (i = 0; i < dotNames.length; i++) out.dots.push(T(S(table[dotNames[i]])));
                return out;
            }

            // 선 두께(보조선, 모서리는 strokePt로 기본 설정에 저장): 기본값은 위 상수. 바꾼 값은 PREF_KEY + "/lines"에 따로 저장하고 다음에 불러온다
            function setLineWidth(group, value) {
                if (group === "guide") { GUIDE_PT = value; }
            }

            function currentLineWidth(group) {
                if (group === "guide") return GUIDE_PT;
                return 0;
            }

            // v2는 LINE_KEYS 순서 9칸. v1의 축·보조선 칸은 그림에 쓰이지 않던 값이라(읽으면 가려진 모서리가 0.3pt로 바뀐다) 읽지 않는다
            function loadLineWidths() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY + "/lines"); } catch (e) { return; }
                var p = raw ? raw.split("|") : [];
                if (p.length !== 10 || p[0] !== "v2") return;
                for (var i = 0; i < LINE_KEYS.length; i++) {
                    var value = parseFloat(p[i + 1]);
                    if (!isNaN(value) && LINE_DEFAULTS.hasOwnProperty(LINE_KEYS[i])) setLineWidth(LINE_KEYS[i], Math.min(2, Math.max(0.1, value)));
                }
            }

            function saveLineWidths() {
                var parts = ["v2"];
                for (var i = 0; i < LINE_KEYS.length; i++) parts.push(LINE_DEFAULTS.hasOwnProperty(LINE_KEYS[i]) ? String(currentLineWidth(LINE_KEYS[i])) : "");
                try { app.preferences.setStringPreference(PREF_KEY + "/lines", parts.join("|")); } catch (e) {}
            }

            function addPanel(parent, title, foldKey) {
                // foldKey를 주면 접는 패널(기본 접힘)이다. body에 행을 넣는다 (헬퍼가 없으면 일반 패널)
                if (foldKey && typeof makeCollapsiblePanel === "function") {
                    var body = makeCollapsiblePanel(parent, title, true, SCRIPT_KEY + "/" + foldKey);
                    body.alignChildren = ["left", "top"];
                    body.spacing = 6;
                    return body;
                }
                var panel = parent.add("panel", undefined, title);
                panel.alignChildren = ["left", "top"];
                panel.margins = [12, 16, 12, 12];
                panel.spacing = 6;
                return panel;
            }
            function addValueRow(parent, label, unitText, value, minimum, maximum, step, decimals) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label + (unitText ? " (" + unitText + "):" : ":")).preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatNumber(value, decimals));
                input.preferredSize.width = INPUT_WIDTH;
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";
                return {input: input, slider: slider, reset: reset, min: minimum, max: maximum, step: step, decimals: decimals};
            }
            function setRowValue(controls, value) {
                controls.input.text = formatNumber(value, controls.decimals);
                try { controls.slider.value = value; } catch (e) {}
            }
            function bindValueRow(controls, setter, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    setRowValue(controls, value);
                    setter(value);
                    updatePreview();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? controls.slider.value : value);
                };
            }
            function bindPositionRow(controls, getter, setter, isX, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    var delta = (value - getter()) * MM_TO_PT;
                    setter(value);
                    setRowValue(controls, value);
                    if (delta === 0 || previewGroup === null) return;
                    previewGroup.translate(isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? getter() : value);
                };
            }
            function parseNumber(source) {
                var value = parseFloat(String(source).replace(",", ".").replace(/[^0-9.\-]/g, ""));
                return isNaN(value) ? null : value;
            }
            function clamp(value, minimum, maximum) {
                if (value < minimum) return minimum;
                if (value > maximum) return maximum;
                return value;
            }
            function roundTo(value, step) {
                return Math.round(value / step) * step;
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계와 그 단계가 보이는 소수 자리로 줄 기록을 맞춘다
            function rowStep(controls) {
                var step = Number(controls.slider.stepdelta), decimals = 0;
                if (!(step > 0) || step === controls.step) return controls.step;
                while (decimals < 6 && Math.abs(step * Math.pow(10, decimals) - Math.round(step * Math.pow(10, decimals))) > 1e-9) decimals++;
                controls.step = step;
                if (decimals > controls.decimals) controls.decimals = decimals;
                return step;
            }

            function formatNumber(value, decimals) {
                return (Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals)).toFixed(decimals);
            }

            // -------------------------------------------------------
            // 설정 저장 · 복원 (글은 encodeURIComponent로 | 가 섞이지 않게)
            // -------------------------------------------------------
            function saveSettings() {
                saveLineWidths();
                var parts = ["v3"];
                for (var i = 0; i < TEXT_KEYS.length; i++) parts.push(encodeURIComponent(text[TEXT_KEYS[i]]));
                parts.push(preset, sides, showNames ? "1" : "0", showHidden ? "1" : "0", azimuthDeg, elevationDeg, sizeMm, fontPt, labelGapMm, strokePt,
                    offsetXmm, offsetYmm, previewEnabled ? "1" : "0", showAxes ? "1" : "0");
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                // v3는 글 12칸(점 상자·좌표평면까지)과 끝에 좌표축, v2는 글 10칸(길이 글자·각 표시·단면 칠하기까지), v1은 앞의 7칸이다. 숫자 항목은 글 뒤에 이어진다
                if (!((p[0] === "v3" && p.length === 27) || (p[0] === "v2" && p.length === 24) || (p[0] === "v1" && p.length === 21))) return;
                var textCount = p[0] === "v3" ? TEXT_KEYS.length : (p[0] === "v2" ? TEXT_KEYS.length - 2 : 7), o = textCount - 7;
                try {
                    var restored = {};
                    for (var i = 0; i < textCount; i++) restored[TEXT_KEYS[i]] = decodeURIComponent(p[1 + i]);
                    for (i = 0; i < textCount; i++) text[TEXT_KEYS[i]] = restored[TEXT_KEYS[i]];
                    preset = Math.round(restoreNumber(p[8 + o], preset, 0, PRESETS.length - 1));
                    sides = Math.round(restoreNumber(p[9 + o], sides, 3, 8));
                    showNames = p[10 + o] === "1";
                    showHidden = p[11 + o] === "1";
                    azimuthDeg = restoreNumber(p[12 + o], azimuthDeg, -80, 80);
                    elevationDeg = restoreNumber(p[13 + o], elevationDeg, 5, 80);
                    sizeMm = restoreNumber(p[14 + o], sizeMm, 20, 140);
                    fontPt = restoreNumber(p[15 + o], fontPt, 5, 14);
                    labelGapMm = restoreNumber(p[16 + o], labelGapMm, 0, 5);
                    strokePt = restoreNumber(p[17 + o], strokePt, 0.1, 1.5);
                    offsetXmm = restoreNumber(p[18 + o], offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    offsetYmm = restoreNumber(p[19 + o], offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    previewEnabled = p[20 + o] === "1";
                    if (p[0] === "v3") showAxes = p[21 + o] === "1";
                } catch (restoreError) {}
            }

            function restoreNumber(source, fallback, minimum, maximum) {
                var value = parseNumber(source);
                return value === null ? fallback : clamp(value, minimum, maximum);
            }
        }
        return api;
    }
    // 평면벡터: a⃗=(a₁, a₂), b⃗=(b₁, b₂)를 원점에서 그리고, a⃗+b⃗(평행사변형·꼬리에 머리), a⃗-b⃗, ka⃗+lb⃗ 중 하나를 더한다.
    // 사잇각 θ(호), a⃗의 b⃗ 위로의 정사영(수선과 직각 표시), 성분(축까지 점선), 점 이름 O·A·B·C, 좌표축·격자를 고른다.
    // 벡터 글자는 글자 위에 작은 화살표를 직접 그린다(글꼴에 결합 화살표가 없어도 된다). 크기·내적·사잇각은 창에 보여 준다.
    // 선 두께: 벡터 0.8pt, 보조 벡터(ka⃗, lb⃗, 정사영) 0.4pt, 축·눈금 0.4pt, 점선 0.3pt, 격자 0.3pt, 호·직각 표시 0.3pt. 선택은 필요 없다.
    function makeVectorEngine() {
        var api = {label: "벡터", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "HighMathVector/settings";
            var MM_TO_PT = 2.834645669;
            var POSITION_LIMIT_MM = 100;
            var LABEL_WIDTH = 100;
            var INPUT_WIDTH = 50;
            var SLIDER_WIDTH = 196;
            var RESET_BUTTON_WIDTH = 34;
            var KOR_FONT_NAME = "SpoqaHanSansNeo-Regular";
            var ENG_FONT_NAME = "GSMediumB1";
            var ITALIC_FONT_NAME = "GSMediItaC1";
            var EQN_FONT_NAME = "HancomEQN";   // GSMediumB1에 없는 기호(θ)
            var ENG_BASELINE_PT = 0.5;
            var AXIS_PT = 0.4;
            var TICK_PT = 0.4;
            var MAIN_PT = 0.8;
            var THIN_PT = 0.4;
            var GUIDE_PT = 0.3;
            var GRID_PT = 0.3;
            var MARK_PT = 0.3;
            var GRID_K = 30;
            var GUIDE_DASH = [2, 1.5];
            var TICK_MM = 1.2;
            var DOT_RADIUS_MM = 0.5;
            var RIGHT_MARK_MM = 1.5;
            var LABEL_GAP_MM = 0.8;
            var ARROW = { length: 4.84, halfWidth: 1.573, notch: 1.24 };
            registerHead(ARROW);
            var VECTOR_ARROW = { length: 3.2, halfWidth: 1.2, notch: 0.8 };
            registerHead(VECTOR_ARROW);
            var OVER_ARROW = { length: 1.4, halfWidth: 0.55, notch: 0.3 };   // 글자 위 화살표
            var OPERATIONS = ["a, b만", "a+b (평행사변형)", "a+b (꼬리에 머리)", "a-b", "ka+lb"];
            // 저장 순서. applySettings()가 위에서 불리므로 여기서 선언한다
            var FLAG_KEYS = ["angle", "projection", "components", "points", "axes", "grid", "numbers"];

            var doc = app.activeDocument;
            var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
            var layer = findEditableLayer();
            var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
            var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);
            var italicFont = findTextFont([ITALIC_FONT_NAME, ENG_FONT_NAME]);
            var eqnFont = findTextFont([EQN_FONT_NAME, ENG_FONT_NAME]);

            // 옵션
            var a1 = 3, a2 = 1, b1 = 1, b2 = 2;
            var operation = 1;
            var kValue = 2, lValue = -1;
            var opt = { angle: true, projection: false, components: false, points: false, axes: true, grid: false, numbers: true };
            var unitMm = 8;
            var fontPt = 9;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = {a1: a1, a2: a2, b1: b1, b2: b2, kValue: kValue, lValue: lValue, unitMm: unitMm, fontPt: fontPt,
                offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySettings();
            var LINE_DEFAULTS = {axis: AXIS_PT, tick: TICK_PT, graph: MAIN_PT, guide: GUIDE_PT, grid: GRID_PT, mark: MARK_PT, thin: THIN_PT};
            var LINE_KEYS = ["axis", "graph", "guide", "tick", "grid", "mark", "thin", "table", "edge"];
            loadLineWidths();

            var previewGroup = null;

            var win = page;   // 탭 페이지에 그대로 쌓는다

            var vectorPanel = addPanel(win, "벡터");
            var a1Controls = addValueRow(vectorPanel, "a 성분 x", "", a1, -10, 10, 0.5, 1);
            var a2Controls = addValueRow(vectorPanel, "a 성분 y", "", a2, -10, 10, 0.5, 1);
            var b1Controls = addValueRow(vectorPanel, "b 성분 x", "", b1, -10, 10, 0.5, 1);
            var b2Controls = addValueRow(vectorPanel, "b 성분 y", "", b2, -10, 10, 0.5, 1);
            var operationRow = vectorPanel.add("group");
            operationRow.add("statictext", undefined, "연산:");
            var operationList = operationRow.add("dropdownlist", undefined, OPERATIONS);
            operationList.selection = operation;
            var kControls = addValueRow(vectorPanel, "k", "", kValue, -5, 5, 0.5, 1);
            var lControls = addValueRow(vectorPanel, "l", "", lValue, -5, 5, 0.5, 1);

            var markPanel = addPanel(win, "표시");
            addCheckRow(markPanel, [["angle", "사잇각 θ"], ["projection", "a의 b 위 정사영"], ["components", "성분 점선"]]);
            addCheckRow(markPanel, [["points", "점 O, A, B, C"], ["axes", "좌표축"], ["grid", "격자"]]);
            addCheckRow(markPanel, [["numbers", "눈금 숫자"]]);
            var unitControls = addValueRow(markPanel, "단위 길이", "mm", unitMm, 2, 20, 0.5, 1);
            var fontControls = addValueRow(markPanel, "글자 크기", "pt", fontPt, 5, 14, 0.5, 1);

            var messageText = win.add("statictext", undefined, " ", {multiline: true});
            messageText.preferredSize = [380, 46];

            var lineWidthPanel = addPanel(win, "선 두께", "lineWidths");
            var axisWidthControls = addValueRow(lineWidthPanel, "축", "pt", currentLineWidth("axis"), 0.1, 2, 0.1, 1);
            var tickWidthControls = addValueRow(lineWidthPanel, "눈금", "pt", currentLineWidth("tick"), 0.1, 2, 0.1, 1);
            var graphWidthControls = addValueRow(lineWidthPanel, "그래프", "pt", currentLineWidth("graph"), 0.1, 2, 0.1, 1);
            var guideWidthControls = addValueRow(lineWidthPanel, "보조선", "pt", currentLineWidth("guide"), 0.1, 2, 0.1, 1);
            var gridWidthControls = addValueRow(lineWidthPanel, "모눈", "pt", currentLineWidth("grid"), 0.1, 2, 0.1, 1);
            var markWidthControls = addValueRow(lineWidthPanel, "표시", "pt", currentLineWidth("mark"), 0.1, 2, 0.1, 1);
            var thinWidthControls = addValueRow(lineWidthPanel, "보조 벡터", "pt", currentLineWidth("thin"), 0.1, 2, 0.1, 1);
            guideWidthControls.input.helpTip = "평행사변형·성분·정사영 수선 점선, 벡터 글자 위 작은 화살표";
            gridWidthControls.input.helpTip = "격자를 켰을 때의 회색 모눈";
            markWidthControls.input.helpTip = "사잇각 θ의 호, 정사영의 직각 표시";
            thinWidthControls.input.helpTip = "ka, lb 보조 벡터와 정사영 벡터 OH";
            bindValueRow(axisWidthControls, function(value) { setLineWidth("axis", value); }, LINE_DEFAULTS.axis);
            bindValueRow(tickWidthControls, function(value) { setLineWidth("tick", value); }, LINE_DEFAULTS.tick);
            bindValueRow(graphWidthControls, function(value) { setLineWidth("graph", value); }, LINE_DEFAULTS.graph);
            bindValueRow(guideWidthControls, function(value) { setLineWidth("guide", value); }, LINE_DEFAULTS.guide);
            bindValueRow(gridWidthControls, function(value) { setLineWidth("grid", value); }, LINE_DEFAULTS.grid);
            bindValueRow(markWidthControls, function(value) { setLineWidth("mark", value); }, LINE_DEFAULTS.mark);
            bindValueRow(thinWidthControls, function(value) { setLineWidth("thin", value); }, LINE_DEFAULTS.thin);

            var positionPanel = addPanel(win, "위치");
            var offsetXControls = addValueRow(positionPanel, "가로", "mm", offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);
            var offsetYControls = addValueRow(positionPanel, "세로", "mm", offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);

            refreshEnabled();
            bindValueRow(a1Controls, function(value) { a1 = value; }, DEFAULTS.a1);
            bindValueRow(a2Controls, function(value) { a2 = value; }, DEFAULTS.a2);
            bindValueRow(b1Controls, function(value) { b1 = value; }, DEFAULTS.b1);
            bindValueRow(b2Controls, function(value) { b2 = value; }, DEFAULTS.b2);
            operationList.onChange = function() {
                operation = operationList.selection ? operationList.selection.index : 0;
                refreshEnabled();
                updatePreview();
            };
            bindValueRow(kControls, function(value) { kValue = value; }, DEFAULTS.kValue);
            bindValueRow(lControls, function(value) { lValue = value; }, DEFAULTS.lValue);
            bindValueRow(unitControls, function(value) { unitMm = value; }, DEFAULTS.unitMm);
            bindValueRow(fontControls, function(value) { fontPt = value; }, DEFAULTS.fontPt);
            // 위치는 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindPositionRow(offsetXControls, function() { return offsetXmm; }, function(value) { offsetXmm = value; }, true, DEFAULTS.offsetXmm);
            bindPositionRow(offsetYControls, function() { return offsetYmm; }, function(value) { offsetYmm = value; }, false, DEFAULTS.offsetYmm);

            // 탭 호스트가 부르는 훅. 확인: 저장하고 미리보기를 결과로 남긴다. 영벡터면 확정하지 않는다
            api.commit = function() {
                if (previewGroup === null) buildPreview();
                if (previewGroup === null) {
                    alert(messageText.text);
                    return false;
                }
                saveSettings();
                doc.selection = null;
                previewGroup.selected = true;
                return true;
            };
            api.setPreview = function(on) {
                previewEnabled = on;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                app.redraw();
            };
            return null;

            function refreshEnabled() {
                kControls.input.parent.enabled = operation === 4;
                lControls.input.parent.enabled = operation === 4;
            }

            function addCheckRow(parent, items) {
                var row = parent.add("group");
                for (var i = 0; i < items.length; i++) {
                    var check = row.add("checkbox", undefined, items[i][1]);
                    check.preferredSize.width = 120;
                    bindOption(check, items[i][0]);
                }
            }

            function bindOption(check, key) {
                check.value = opt[key];
                check.onClick = function() {
                    opt[key] = check.value;
                    updatePreview();
                };
            }

            // -------------------------------------------------------
            // 미리보기
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                if (previewEnabled) buildPreview();
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup !== null) {
                    try { previewGroup.remove(); } catch (e) {}
                }
                previewGroup = null;
            }

            function buildPreview() {
                if ((a1 === 0 && a2 === 0) || (b1 === 0 && b2 === 0)) {
                    messageText.text = "a, b는 영벡터가 아니어야 함";
                    return;
                }
                var drawing = buildVectors({
                    a: [a1, a2], b: [b1, b2], operation: operation, k: kValue, l: lValue, unit: unitMm * MM_TO_PT, tick: TICK_MM * MM_TO_PT,
                    mark: RIGHT_MARK_MM * MM_TO_PT, angle: opt.angle, projection: opt.projection, components: opt.components, points: opt.points,
                    axes: opt.axes, grid: opt.grid, numbers: opt.numbers
                });
                messageText.text = drawing.notes.length > 0 ? drawing.notes.join("\n") : " ";

                previewGroup = layer.groupItems.add();
                previewGroup.name = "벡터";
                for (var i = 0; i < drawing.lines.length; i++) addPath(drawing.lines[i]);
                for (var a = 0; a < drawing.arrows.length; a++) addArrow(drawing.arrows[a]);
                for (var d = 0; d < drawing.dots.length; d++) addDot(drawing.dots[d]);
                for (var t = 0; t < drawing.texts.length; t++) addLabel(drawing.texts[t]);
                if (typeof untangleLabels === "function") untangleLabels(previewGroup, drawing);
                previewGroup.translate(viewCenter[0] + offsetXmm * MM_TO_PT, viewCenter[1] + offsetYmm * MM_TO_PT);
            }

            // line: {points:[{anchor,left,right}], kind:"axis"|"main"|"thin"|"guide"|"mark"|"grid"}
            function addPath(line) {
                var path = previewGroup.pathItems.add();
                var anchors = [], curved = false;
                for (var i = 0; i < line.points.length; i++) {
                    anchors.push(line.points[i].anchor);
                    if (line.points[i].left !== line.points[i].anchor || line.points[i].right !== line.points[i].anchor) curved = true;
                }
                path.setEntirePath(anchors);
                if (curved) {
                    for (var j = 0; j < line.points.length; j++) {
                        var point = path.pathPoints[j];
                        point.leftDirection = line.points[j].left;
                        point.rightDirection = line.points[j].right;
                    }
                }
                path.closed = false;
                path.filled = false;
                path.stroked = true;
                path.strokeColor = makeGray(line.kind === "grid" ? GRID_K : 100);
                path.strokeWidth = line.kind === "main" ? MAIN_PT : (line.kind === "thin" ? THIN_PT : (line.kind === "axis" ? AXIS_PT : (line.kind === "tick" ? TICK_PT : (line.kind === "grid" ? GRID_PT : (line.kind === "mark" ? MARK_PT : GUIDE_PT)))));
                path.strokeCap = StrokeCap.BUTTENDCAP;
                path.strokeJoin = StrokeJoin.MITERENDJOIN;
                if (line.kind === "guide") path.strokeDashes = GUIDE_DASH;
                if (line.kind === "grid") path.zOrder(ZOrderMethod.SENDTOBACK);
            }

            // 끝이 tip, 방향 dir인 채운 화살촉 (뒤가 notch만큼 파인 모양). shape: 축·벡터·글자 위 화살표
            function addArrow(arrow) {
                var shape = arrow.shape === "vector" ? VECTOR_ARROW : (arrow.shape === "over" ? OVER_ARROW : ARROW);
                var head = headShapeFor(arrow.tip, arrow.dir, shape, arrow.scale || 1);
                var path = previewGroup.pathItems.add();
                path.setEntirePath(head.points);
                path.closed = head.closed;
                paintHead(path, head.closed, makeGray(100));
            }

            function addDot(at) {
                var r = DOT_RADIUS_MM * MM_TO_PT;
                var circle = previewGroup.pathItems.ellipse(at[1] + r, at[0] - r, r * 2, r * 2);
                circle.stroked = false;
                circle.filled = true;
                circle.fillColor = makeGray(100);
            }

            // 글자: {text 또는 parts:[{text, vector}], at, dir, clear, upright}. parts면 조각마다 글상자를 만들어 한 줄로 잇고,
            // vector인 조각(a, b) 위에 작은 화살표를 그린다. at에서 dir 쪽으로 간격을 두고 전체의 가까운 가장자리가 오게 둔다
            // 쌓은 분수 라벨(\frac{1}{2}, frac(1,2))의 글상자와 막대 (05_수학/math_label_helper.jsxinc의 buildStackedLabel이 부른다)
            function stackFrame(group, str, size, upright) {
                var frame = group.textFrames.add();
                frame.contents = str.replace(/\u00B0/g, "\u02D8");
                var attributes = frame.textRange.characterAttributes;
                attributes.size = size;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, upright);
                return frame;
            }

            function stackBar(group, x0, x1, y) {
                var bar = group.pathItems.add();
                bar.setEntirePath([[x0, y], [x1, y]]);
                bar.filled = false;
                bar.stroked = true;
                bar.strokeColor = makeGray(100);
                bar.strokeWidth = 0.4;
                return bar;
            }

            function addLabel(label) {
                var parts = label.parts || [{ text: label.text, vector: false }];
                var itemsBefore = previewGroup.pageItems.length;
                var frames = [], x = 0;
                var baseY = null;
                for (var i = 0; i < parts.length; i++) {
                    var frame;
                    if (typeof buildStackedLabel === "function" && hasFractionText(parts[i].text)) {
                        // 쌓은 분수 계수(1/2 a⃗): 막대가 이웃 글자의 기준선 위 0.3em에 오게 놓는다
                        if (baseY === null) {
                            var probe = previewGroup.textFrames.add();
                            probe.contents = "x";
                            baseY = probe.anchor[1];
                            probe.remove();
                        }
                        frame = buildStackedLabel(previewGroup, {text: parts[i].text, upright: label.upright, at: [0, baseY + fontPt * 0.3], dir: [0, 0]}, fontPt, 0, stackFrame, stackBar);
                    } else {
                        frame = previewGroup.textFrames.add();
                        frame.contents = parts[i].text;
                        var attributes = frame.textRange.characterAttributes;
                        attributes.size = fontPt;
                        attributes.fillColor = makeGray(100);
                        applyTextFonts(frame, label.upright);
                    }
                    var fb = frame.geometricBounds;
                    frame.translate(x - fb[0], 0);
                    x += fb[2] - fb[0] + fontPt * 0.05;
                    frames.push(frame);
                }
                var left = Infinity, top = -Infinity, right = -Infinity, bottom = Infinity;
                for (var f = 0; f < frames.length; f++) {
                    var b = frames[f].geometricBounds;
                    left = Math.min(left, b[0]); top = Math.max(top, b[1]); right = Math.max(right, b[2]); bottom = Math.min(bottom, b[3]);
                }
                var hasArrow = false;
                for (var v = 0; v < parts.length; v++) if (parts[v].vector) hasArrow = true;
                var arrowRise = hasArrow ? fontPt * 0.28 : 0;
                var halfW = (right - left) / 2, halfH = (top + arrowRise - bottom) / 2;
                var dir = label.dir;
                var reach = (label.clear || 0) + LABEL_GAP_MM * MM_TO_PT + halfW * Math.abs(dir[0]) + halfH * Math.abs(dir[1]);
                var cx = label.at[0] + dir[0] * reach, cy = label.at[1] + dir[1] * reach;
                var dx = cx + (frames.length === 1 ? negativeNumberShift(frames[0], dir) : 0) - (left + right) / 2, dy = cy - (bottom + top + arrowRise) / 2;
                for (var m = 0; m < frames.length; m++) {
                    frames[m].translate(dx, dy);
                    if (!parts[m].vector) continue;
                    // 글자 위 화살표: 글자 폭의 가운데 80%, 윗변에서 조금 위
                    var fb2 = frames[m].geometricBounds, w = fb2[2] - fb2[0];
                    var y = fb2[1] + fontPt * 0.12, x0 = fb2[0] + w * 0.1, x1 = fb2[2] - w * 0.02 + fontPt * 0.1;
                    var scale = fontPt / 9;
                    addPath({ points: [plain([x0, y]), plain([x1 - OVER_ARROW.length * scale + OVER_ARROW.notch * scale, y])], kind: "over" });   // 보조선 두께(GUIDE_PT)
                    addArrow({ tip: [x1, y], dir: [1, 0], shape: "over", scale: scale });
                }
                // 글자 여러 개·화살표로 된 라벨은 한 그룹으로 묶어 겹침 풀기(untangleLabels)가 한 덩어리로 옮기게 한다
                var made = previewGroup.pageItems.length - itemsBefore;
                if (made > 1) {
                    var holder = previewGroup.groupItems.add();
                    for (var k = made; k >= 1; k--) previewGroup.pageItems[k].move(holder, ElementPlacement.PLACEATEND);
                    label.item = holder;
                } else if (made === 1 && frames.length === 1 && frames[0].typename === "GroupItem") {
                    label.item = frames[0];
                }
            }

            function plain(p) { return { anchor: p, left: p, right: p }; }

            // 글자 서체 (07_문자/한글·영문 서체 적용.jsx 규칙): 한글·공백 Spoqa, 영문·숫자 GSMediumB1(기준선 +0.5pt), 소문자 변수 GSMediItaC1,
            // GSMediumB1에 없는 기호(θ)는 HancomEQN. 점 이름·숫자(upright)는 똑바로
            function applyTextFonts(frame, upright) {
                var text = frame.contents;
                for (var i = 0; i < text.length; i++) {
                    var code = text.charCodeAt(i);
                    var character = frame.textRange.characters[i];
                    var attributes = character.characterAttributes;
                    if ((code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E) || code === 32 || code === 160) {
                        attributes.textFont = korFont;
                        attributes.baselineShift = 0;
                    } else if (code > 126 && code !== 0x02D8) {
                        attributes.textFont = eqnFont;
                        attributes.baselineShift = 0;
                    } else if (!upright && code >= 97 && code <= 122) {
                        attributes.textFont = italicFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    } else {
                        attributes.textFont = engFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    }
                }
            }

            function findTextFont(names) {
                return findRuleFont(names);
            }

            // 잠기거나 숨긴 레이어에 넣으면 MRAP 오류가 난다. 편집할 수 있는 레이어를 고른다
            function findEditableLayer() {
                var active = doc.activeLayer;
                if (!active.locked && active.visible) return active;
                for (var i = 0; i < doc.layers.length; i++) {
                    if (!doc.layers[i].locked && doc.layers[i].visible) return doc.layers[i];
                }
                return doc.layers.add();
            }

            // K값(0~100)만 있는 회색. RGB 문서면 같은 밝기의 회색으로
            function makeGray(k) {
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    var cmyk = new CMYKColor();
                    cmyk.cyan = 0;
                    cmyk.magenta = 0;
                    cmyk.yellow = 0;
                    cmyk.black = k;
                    return cmyk;
                }
                var value = Math.round(255 * (1 - k / 100));
                var rgb = new RGBColor();
                rgb.red = value;
                rgb.green = value;
                rgb.blue = value;
                return rgb;
            }

            // -------------------------------------------------------
            // 계산 (일러 DOM을 쓰지 않는다 → tests/check-vector.js). 원점 (0,0), 1 = unit pt
            // -------------------------------------------------------
            function buildVectors(o) {
                var u = o.unit;
                var out = { lines: [], arrows: [], dots: [], texts: [], notes: [] };
                var A = o.a, B = o.b, O = [0, 0];
                function S(p) { return [p[0] * u, p[1] * u]; }
                var drawn = [];   // [from, to, kind, parts]
                var vA = [{ text: "a", vector: true }], vB = [{ text: "b", vector: true }];

                if (o.operation === 0) {
                    drawn.push([O, A, "main", vA], [O, B, "main", vB]);
                } else if (o.operation === 1) {
                    var C = add(A, B);
                    drawn.push([O, A, "main", vA], [O, B, "main", vB], [O, C, "main", vA.concat([{ text: "+" }], vB)]);
                    out.lines.push(straight([S(A), S(C)], "guide"), straight([S(B), S(C)], "guide"));
                } else if (o.operation === 2) {
                    var C2 = add(A, B);
                    drawn.push([O, A, "main", vA], [A, C2, "main", vB], [O, C2, "main", vA.concat([{ text: "+" }], vB)]);
                } else if (o.operation === 3) {
                    drawn.push([O, A, "main", vA], [O, B, "main", vB], [B, A, "main", vA.concat([{ text: "-" }], vB)]);
                } else {
                    var kA = scale(A, o.k), lB = scale(B, o.l), R = add(kA, lB);
                    drawn.push([O, A, "main", vA], [O, B, "main", vB]);
                    if (o.k !== 0 && o.k !== 1) drawn.push([O, kA, "thin", [{ text: coefLabel(o.k) }].concat(vA)]);
                    if (o.l !== 0 && o.l !== 1) drawn.push([O, lB, "thin", [{ text: coefLabel(o.l) }].concat(vB)]);
                    if (o.k !== 0 && o.l !== 0) out.lines.push(straight([S(kA), S(R)], "guide"), straight([S(lB), S(R)], "guide"));
                    if (Math.abs(R[0]) + Math.abs(R[1]) > 1e-9) drawn.push([O, R, "main", combinationParts(o.k, o.l)]);
                }

                // 좌표축: 모든 끝점과 원점이 들어가게
                var xs = [0], ys = [0];
                for (var i = 0; i < drawn.length; i++) { xs.push(drawn[i][0][0], drawn[i][1][0]); ys.push(drawn[i][0][1], drawn[i][1][1]); }
                var xMin = Math.floor(Math.min.apply(null, xs)) - 1, xMax = Math.ceil(Math.max.apply(null, xs)) + 1;
                var yMin = Math.floor(Math.min.apply(null, ys)) - 1, yMax = Math.ceil(Math.max.apply(null, ys)) + 1;
                if (o.axes) {
                    var right = xMax + 0.6, top = yMax + 0.6;
                    if (o.grid) {
                        for (var gx = xMin; gx <= xMax; gx++) if (gx !== 0) out.lines.push(straight([[gx * u, yMin * u], [gx * u, yMax * u]], "grid"));
                        for (var gy = yMin; gy <= yMax; gy++) if (gy !== 0) out.lines.push(straight([[xMin * u, gy * u], [xMax * u, gy * u]], "grid"));
                    }
                    out.lines.push(straight([[xMin * u, 0], [right * u - ARROW.length + ARROW.notch, 0]], "axis"));
                    out.lines.push(straight([[0, yMin * u], [0, top * u - ARROW.length + ARROW.notch]], "axis"));
                    out.arrows.push({ tip: [right * u, 0], dir: [1, 0] });
                    out.arrows.push({ tip: [0, top * u], dir: [0, 1] });
                    out.texts.push({ text: "x", at: [right * u, 0], dir: [0, -1] });
                    out.texts.push({ text: "y", at: [0, top * u], dir: [-1, 0] });
                    if (o.numbers) {
                        for (var tx = xMin; tx <= xMax; tx++) {
                            if (tx === 0) continue;
                            out.lines.push(straight([[tx * u, -o.tick / 2], [tx * u, o.tick / 2]], "tick"));
                            out.texts.push({ text: String(tx), at: [tx * u, 0], dir: [0, -1], clear: o.tick / 2, upright: true });
                        }
                        for (var ty = yMin; ty <= yMax; ty++) {
                            if (ty === 0) continue;
                            out.lines.push(straight([[-o.tick / 2, ty * u], [o.tick / 2, ty * u]], "tick"));
                            out.texts.push({ text: String(ty), at: [0, ty * u], dir: [-1, 0], clear: o.tick / 2, upright: true });
                        }
                    }
                }

                // 성분 점선 (원점에서 그린 a, b)
                if (o.components) {
                    var tips = [A, B];
                    for (var c = 0; c < tips.length; c++) {
                        if (tips[c][1] !== 0) out.lines.push(straight([S(tips[c]), S([tips[c][0], 0])], "guide"));
                        if (tips[c][0] !== 0) out.lines.push(straight([S(tips[c]), S([0, tips[c][1]])], "guide"));
                    }
                }

                // 사잇각 θ: 원점에서 a, b 사이 작은 호
                var theta = Math.acos(clampValue(dot(A, B) / (len(A) * len(B)), -1, 1));
                if (o.angle && theta > 1e-6) {
                    var r = Math.min(len(A), len(B), 2) * 0.3 * u, start = Math.atan2(A[1], A[0]), end = Math.atan2(B[1], B[0]);
                    var sweep = end - start;
                    while (sweep > Math.PI) sweep -= 2 * Math.PI;
                    while (sweep < -Math.PI) sweep += 2 * Math.PI;
                    out.lines.push({ points: arcPoints([0, 0], r, start, sweep), kind: "mark" });
                    var mid = start + sweep / 2;
                    out.texts.push({ text: "θ", at: [r * Math.cos(mid), r * Math.sin(mid)], dir: [Math.cos(mid), Math.sin(mid)] });
                }

                // 정사영: a의 b 위로의 정사영. 발 H, 수선(점선), 직각 표시, 정사영 벡터(0.4pt)
                if (o.projection) {
                    var H = scale(B, dot(A, B) / dot(B, B));
                    if (len(sub(A, H)) > 1e-9) {
                        out.lines.push(straight([S(A), S(H)], "guide"));
                        var along = unit(B), up = unit(sub(A, H)), s = o.mark;
                        var h = S(H);
                        out.lines.push(straight([[h[0] + along[0] * s, h[1] + along[1] * s], [h[0] + (along[0] + up[0]) * s, h[1] + (along[1] + up[1]) * s], [h[0] + up[0] * s, h[1] + up[1] * s]], "mark"));
                    }
                    if (len(H) > 1e-9) drawn.push([O, H, "thin", null]);
                    out.notes.push("정사영의 길이 |a|cos θ = " + formatValue(dot(A, B) / len(B)));
                }

                // 벡터: 선은 화살촉 뒤에서 끝낸다. 이름은 가운데에서 수직으로, 모든 끝점의 무게중심에서 먼 쪽
                var G = [0, 0];
                for (var gi = 0; gi < drawn.length; gi++) G = add(G, scale(S(drawn[gi][1]), 1 / drawn.length));
                for (var v = 0; v < drawn.length; v++) {
                    var from = S(drawn[v][0]), to = S(drawn[v][1]), d = unit(sub(to, from));
                    var cut = VECTOR_ARROW.length - VECTOR_ARROW.notch;
                    out.lines.push(straight([from, [to[0] - d[0] * cut, to[1] - d[1] * cut]], drawn[v][2]));
                    out.arrows.push({ tip: to, dir: d, shape: "vector" });
                    if (drawn[v][3]) {
                        var midpoint = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2];
                        var normal = [-d[1], d[0]];
                        if (dot(normal, sub(midpoint, G)) < 0) normal = [d[1], -d[0]];
                        out.texts.push({ parts: drawn[v][3], at: midpoint, dir: normal });
                    }
                }

                // 점 이름 O, A, B, C
                if (o.points) {
                    out.texts.push({ text: "O", at: [0, 0], dir: [-0.7071, -0.7071], upright: true });
                    out.texts.push({ text: "A", at: S(A), dir: unit(A), upright: true });
                    out.texts.push({ text: "B", at: S(B), dir: unit(B), upright: true });
                    if (o.operation === 1 || o.operation === 2) out.texts.push({ text: "C", at: S(add(A, B)), dir: unit(add(A, B)), upright: true });
                } else if (o.axes) {
                    out.texts.push({ text: "O", at: [0, 0], dir: [-0.7071, -0.7071], upright: true });
                }

                out.notes.unshift("|a| = " + formatValue(len(A)) + ", |b| = " + formatValue(len(B)) + ", a·b = " + formatValue(dot(A, B)) +
                    ", θ = " + formatValue(theta * 180 / Math.PI) + "°");
                if (o.operation === 1 || o.operation === 2) out.notes.splice(1, 0, "a+b = " + pairText(add(A, B)) + ", |a+b| = " + formatValue(len(add(A, B))));
                if (o.operation === 3) out.notes.splice(1, 0, "a-b = " + pairText(sub(A, B)) + ", |a-b| = " + formatValue(len(sub(A, B))));
                if (o.operation === 4) {
                    var result = add(scale(A, o.k), scale(B, o.l));
                    out.notes.splice(1, 0, coefText(o.k) + "a" + (o.l < 0 ? "-" : "+") + coefText(Math.abs(o.l)) + "b = " + pairText(result) + ", 크기 " + formatValue(len(result)));
                }
                return out;
            }

            // 2a-b, -a+3b … 글자 조각
            function combinationParts(k, l) {
                var parts = [];
                if (k !== 0) parts.push({ text: coefLabel(k) }, { text: "a", vector: true });
                if (l !== 0) parts.push({ text: (l < 0 ? "-" : (k !== 0 ? "+" : "")) + coefLabel(Math.abs(l)) }, { text: "b", vector: true });
                var cleaned = [];
                for (var i = 0; i < parts.length; i++) if (parts[i].text !== "") cleaned.push(parts[i]);
                return cleaned;
            }

            // 계수 글자: 1은 비우고 -1은 -
            // 라벨에 쓰는 계수: 분수(1/2, 3/2)는 쌓은 분수로, 나머지는 coefText 그대로
            function coefLabel(k) {
                var sign = k < 0 ? "-" : "";
                var abs = Math.abs(k);
                if (Math.abs(abs - Math.round(abs)) > 1e-9) {
                    for (var d = 2; d <= 12; d++) {
                        var n = abs * d;
                        if (Math.abs(n - Math.round(n)) < 1e-9) return sign + "frac(" + Math.round(n) + "," + d + ")";
                    }
                }
                return coefText(k);
            }

            function coefText(k) {
                var text = formatValue(k);
                return text === "1" ? "" : (text === "-1" ? "-" : text);
            }

            // 원 위 호 (반시계 sweep, 90°마다 나눈 베지어)
            function arcPoints(c, r, start, sweep) {
                var pieces = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2))), step = sweep / pieces;
                var k = 4 / 3 * Math.tan(step / 4), out = [];
                for (var i = 0; i <= pieces; i++) {
                    var t = start + step * i, p = [c[0] + r * Math.cos(t), c[1] + r * Math.sin(t)], d = [-Math.sin(t) * r * k, Math.cos(t) * r * k];
                    out.push({ anchor: p, left: i > 0 ? [p[0] - d[0], p[1] - d[1]] : p, right: i < pieces ? [p[0] + d[0], p[1] + d[1]] : p });
                }
                return out;
            }

            function pairText(p) { return "(" + formatValue(p[0]) + ", " + formatValue(p[1]) + ")"; }
            function add(a, b) { return [a[0] + b[0], a[1] + b[1]]; }
            function sub(a, b) { return [a[0] - b[0], a[1] - b[1]]; }
            function scale(a, k) { return [a[0] * k, a[1] * k]; }
            function dot(a, b) { return a[0] * b[0] + a[1] * b[1]; }
            function len(a) { return Math.sqrt(dot(a, a)); }
            function unit(v) {
                var length = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
                return length > 0 ? [v[0] / length, v[1] / length] : [0.7071, 0.7071];
            }
            function clampValue(value, minimum, maximum) {
                return value < minimum ? minimum : (value > maximum ? maximum : value);
            }

            function formatValue(v) {
                var r = Math.round(v * 100) / 100;
                return String(r === 0 ? 0 : r);
            }

            function straight(anchors, kind) {
                var points = [];
                for (var i = 0; i < anchors.length; i++) points.push({ anchor: anchors[i], left: anchors[i], right: anchors[i] });
                return { points: points, kind: kind };
            }

            // -------------------------------------------------------
            // 다이얼로그 부품
            // -------------------------------------------------------
            // 선 두께(축·눈금·그래프·보조선·모눈·표시·보조 벡터): 기본값은 위 상수. 바꾼 값은 PREF_KEY + "/lines"에 따로 저장하고 다음에 불러온다
            function setLineWidth(group, value) {
                if (group === "axis") { AXIS_PT = value; }
                if (group === "tick") { TICK_PT = value; }
                if (group === "graph") { MAIN_PT = value; }
                if (group === "guide") { GUIDE_PT = value; }
                if (group === "grid") { GRID_PT = value; }
                if (group === "mark") { MARK_PT = value; }
                if (group === "thin") { THIN_PT = value; }
            }

            function currentLineWidth(group) {
                if (group === "axis") return AXIS_PT;
                if (group === "tick") return TICK_PT;
                if (group === "graph") return MAIN_PT;
                if (group === "guide") return GUIDE_PT;
                if (group === "grid") return GRID_PT;
                if (group === "mark") return MARK_PT;
                if (group === "thin") return THIN_PT;
                return 0;
            }

            // v2는 LINE_KEYS 순서 9칸, v1(축·그래프·보조선)도 읽는다
            function loadLineWidths() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY + "/lines"); } catch (e) { return; }
                var p = raw ? raw.split("|") : [];
                var groups;
                if (p.length === 4 && p[0] === "v1") groups = ["axis", "graph", "guide"];
                else if (p.length === 10 && p[0] === "v2") groups = LINE_KEYS;
                else return;
                for (var i = 0; i < groups.length; i++) {
                    var value = parseFloat(p[i + 1]);
                    if (!isNaN(value) && LINE_DEFAULTS.hasOwnProperty(groups[i])) setLineWidth(groups[i], Math.min(2, Math.max(0.1, value)));
                }
            }

            function saveLineWidths() {
                var parts = ["v2"];
                for (var i = 0; i < LINE_KEYS.length; i++) parts.push(LINE_DEFAULTS.hasOwnProperty(LINE_KEYS[i]) ? String(currentLineWidth(LINE_KEYS[i])) : "");
                try { app.preferences.setStringPreference(PREF_KEY + "/lines", parts.join("|")); } catch (e) {}
            }

            function addPanel(parent, title, foldKey) {
                // foldKey를 주면 접는 패널(기본 접힘)이다. body에 행을 넣는다 (헬퍼가 없으면 일반 패널)
                if (foldKey && typeof makeCollapsiblePanel === "function") {
                    var body = makeCollapsiblePanel(parent, title, true, SCRIPT_KEY + "/" + foldKey);
                    body.alignChildren = ["left", "top"];
                    body.spacing = 6;
                    return body;
                }
                var panel = parent.add("panel", undefined, title);
                panel.alignChildren = ["left", "top"];
                panel.margins = [12, 16, 12, 12];
                panel.spacing = 6;
                return panel;
            }

            function addValueRow(parent, label, unitText, value, minimum, maximum, step, decimals) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label + (unitText ? " (" + unitText + "):" : ":")).preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatNumber(value, decimals));
                input.preferredSize.width = INPUT_WIDTH;
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";
                return { input: input, slider: slider, reset: reset, min: minimum, max: maximum, step: step, decimals: decimals };
            }

            function setRowValue(controls, value) {
                controls.input.text = formatNumber(value, controls.decimals);
                try { controls.slider.value = value; } catch (e) {}
            }

            function bindValueRow(controls, setter, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    setRowValue(controls, value);
                    setter(value);
                    updatePreview();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? controls.slider.value : value);
                };
            }

            function bindPositionRow(controls, getter, setter, isX, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    var delta = (value - getter()) * MM_TO_PT;
                    setter(value);
                    setRowValue(controls, value);
                    if (delta === 0 || previewGroup === null) return;
                    previewGroup.translate(isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? getter() : value);
                };
            }

            function parseNumber(text) {
                var value = parseFloat(String(text).replace(",", ".").replace(/[^0-9.\-]/g, ""));
                return isNaN(value) ? null : value;
            }

            function clamp(value, minimum, maximum) {
                if (value < minimum) return minimum;
                if (value > maximum) return maximum;
                return value;
            }

            function roundTo(value, step) {
                return Math.round(value / step) * step;
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계와 그 단계가 보이는 소수 자리로 줄 기록을 맞춘다
            function rowStep(controls) {
                var step = Number(controls.slider.stepdelta), decimals = 0;
                if (!(step > 0) || step === controls.step) return controls.step;
                while (decimals < 6 && Math.abs(step * Math.pow(10, decimals) - Math.round(step * Math.pow(10, decimals))) > 1e-9) decimals++;
                controls.step = step;
                if (decimals > controls.decimals) controls.decimals = decimals;
                return step;
            }

            function formatNumber(value, decimals) {
                return (Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals)).toFixed(decimals);
            }


            // -------------------------------------------------------
            // 설정 저장 · 복원
            // -------------------------------------------------------
            function saveSettings() {
                saveLineWidths();
                var flags = "";
                for (var i = 0; i < FLAG_KEYS.length; i++) flags += opt[FLAG_KEYS[i]] ? "1" : "0";
                var parts = ["v1", a1, a2, b1, b2, operation, kValue, lValue, flags, unitMm, fontPt, offsetXmm, offsetYmm, previewEnabled ? "1" : "0"];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if (p[0] !== "v1" || p.length !== 14 || p[8].length !== FLAG_KEYS.length) return;
                try {
                    a1 = restoreNumber(p[1], a1, -10, 10);
                    a2 = restoreNumber(p[2], a2, -10, 10);
                    b1 = restoreNumber(p[3], b1, -10, 10);
                    b2 = restoreNumber(p[4], b2, -10, 10);
                    operation = Math.round(restoreNumber(p[5], operation, 0, OPERATIONS.length - 1));
                    kValue = restoreNumber(p[6], kValue, -5, 5);
                    lValue = restoreNumber(p[7], lValue, -5, 5);
                    for (var i = 0; i < FLAG_KEYS.length; i++) opt[FLAG_KEYS[i]] = p[8].charAt(i) === "1";
                    unitMm = restoreNumber(p[9], unitMm, 2, 20);
                    fontPt = restoreNumber(p[10], fontPt, 5, 14);
                    offsetXmm = restoreNumber(p[11], offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    offsetYmm = restoreNumber(p[12], offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    previewEnabled = p[13] === "1";
                } catch (restoreError) {}
            }

            function restoreNumber(text, fallback, minimum, maximum) {
                var value = parseNumber(text);
                return value === null ? fallback : clamp(value, minimum, maximum);
            }
        }
        return api;
    }

    // ==== 공간도형 ====
    // 공간도형(기하): 평면을 평행사변형으로 보는 사투상(깊이 방향 0.5배, 30°)으로 세 가지 그림을 그린다.
    // - 정사영: 평면 α 위의 선분 AB와 정사영 A′B′, 수선 AA′·BB′(점선), A에서 A′B′에 평행한 보조선과 각 θ. A′B′ = AB cos θ
    // - 삼수선 정리: 평면 밖의 점 P, 수선의 발 H, 평면 위의 직선 l, H에서 l에 내린 수선의 발 M, 직각 표시 (PH⊥α, HM⊥l → PM⊥l)
    // - 두 평면이 이루는 각: 교선 l에서 만나는 평면 α, β, l에 수직인 두 선분과 각 θ, β 위의 점을 α로 내린 정사영(선택)
    // 직각 표시는 3차원에서 만든 작은 정사각형을 투상해 기울기가 맞다. 길이는 mm, 계산은 창에 보여 준다.
    // 선 두께: 평면 0.4pt, 도형 0.8pt, 수선·보조선 점선 0.3pt, 직각 표시·각 호 0.3pt. 선택은 필요 없다.
    function makeSpaceEngine() {
        var api = {label: "공간도형", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "HighGeometrySpace/settings";
            var MM_TO_PT = 2.834645669;
            var POSITION_LIMIT_MM = 100;
            var LABEL_WIDTH = 100;
            var INPUT_WIDTH = 50;
            var SLIDER_WIDTH = 196;
            var RESET_BUTTON_WIDTH = 34;
            var KOR_FONT_NAME = "SpoqaHanSansNeo-Regular";
            var ENG_FONT_NAME = "GSMediumB1";
            var ITALIC_FONT_NAME = "GSMediItaC1";
            var EQN_FONT_NAME = "HancomEQN";   // GSMediumB1에 없는 기호(α, β, θ, ′)
            var ENG_BASELINE_PT = 0.5;
            var PLANE_PT = 0.4;
            var MAIN_PT = 0.8;
            var GUIDE_PT = 0.3;
            var MARK_PT = 0.3;
            var GUIDE_DASH = [2, 1.5];
            var DOT_RADIUS_MM = 0.5;
            var MARK_MM = 2;
            var LABEL_GAP_MM = 0.8;
            var DEPTH = { scale: 0.5, angle: 30 };   // 사투상: 깊이(y)를 0.5배, 30° 방향으로
            var HIDE_EPS = 0.01;   // 평면이 선보다 이만큼(mm) 앞이어야 가려진 것으로 본다
            var MODES = ["정사영", "삼수선 정리", "두 평면이 이루는 각", "자유 배치"];
            // 저장 순서. applySettings()가 위에서 불리므로 여기서 선언한다
            var FLAG_KEYS = ["marks", "names", "projection"];

            var doc = app.activeDocument;
            var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
            var layer = findEditableLayer();
            var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
            var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);
            var italicFont = findTextFont([ITALIC_FONT_NAME, ENG_FONT_NAME]);
            var eqnFont = findTextFont([EQN_FONT_NAME, ENG_FONT_NAME]);

            // 옵션
            var mode = 0;
            var planeMm = 60;
            var thetaDeg = 35;
            var lengthMm = 40;
            var heightMm = 10;
            var distanceMm = 15;
            var directionDeg = 15;
            var fontPt = 9;
            // 자유 배치: 평면 α(수평)와 그 앞 모서리 l 위에 세운 평면 β. 좌표 한 칸은 unitMm
            var unitMm = 10;
            var pointsText = "_A(0,0,0) _B(8,0,0) _C(8,6,0) _D(0,6,0) _F(8,0,5) _G(0,0,5)";
            var planesText = "α: A B C D; β: A B F G";
            var linesText = "l: A B";
            var guidesText = "";
            var rightsText = "";
            var anglesText = "";
            var opt = { marks: true, names: true, projection: true };
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = {planeMm: planeMm, thetaDeg: thetaDeg, lengthMm: lengthMm, heightMm: heightMm, distanceMm: distanceMm,
                directionDeg: directionDeg, fontPt: fontPt, unitMm: unitMm, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySettings();
            var LINE_DEFAULTS = {axis: PLANE_PT, graph: MAIN_PT, guide: GUIDE_PT, mark: MARK_PT};
            var LINE_KEYS = ["axis", "graph", "guide", "tick", "grid", "mark", "thin", "table", "edge"];
            loadLineWidths();

            var previewGroup = null;

            var win = page;   // 탭 페이지에 그대로 쌓는다

            var shapePanel = addPanel(win, "그림");
            var modeRow = shapePanel.add("group");
            modeRow.add("statictext", undefined, "종류:");
            var modeList = modeRow.add("dropdownlist", undefined, MODES);
            modeList.selection = mode;
            var planeControls = addValueRow(shapePanel, "평면 너비", "mm", planeMm, 30, 120, 1, 0);
            var thetaControls = addValueRow(shapePanel, "각 θ", "°", thetaDeg, 5, 85, 1, 0);
            var lengthControls = addValueRow(shapePanel, "선분 AB", "mm", lengthMm, 10, 100, 1, 0);
            var heightControls = addValueRow(shapePanel, "높이", "mm", heightMm, 0, 60, 0.5, 1);
            heightControls.input.helpTip = "정사영: A의 높이 AA′, 삼수선: PH";
            var distanceControls = addValueRow(shapePanel, "HM 거리", "mm", distanceMm, 3, 60, 0.5, 1);
            var directionControls = addValueRow(shapePanel, "평면 위 방향", "°", directionDeg, -80, 80, 1, 0);
            directionControls.input.helpTip = "정사영의 A′B′, 삼수선의 직선 l이 가로와 이루는 각 (평면 위에서)";
            var checkRow = shapePanel.add("group");
            var marksCheck = checkRow.add("checkbox", undefined, "직각 표시");
            bindOption(marksCheck, "marks");
            var namesCheck = checkRow.add("checkbox", undefined, "점·평면 이름");
            bindOption(namesCheck, "names");
            var projectionCheck = checkRow.add("checkbox", undefined, "β 위 점의 정사영");
            bindOption(projectionCheck, "projection");
            var fontControls = addValueRow(shapePanel, "글자 크기", "pt", fontPt, 5, 14, 0.5, 1);

            var scenePanel = addPanel(win, "점 · 평면 · 선 (자유 배치)");
            var pointsInput = addTextRow(scenePanel, "점:", pointsText, "이름(x,y,z)를 빈칸·쉼표로 이어 쓴다. x는 오른쪽, y는 안쪽(깊이), z는 위. 한 칸은 아래 '한 칸' mm. 이름 앞에 _를 붙이면 점·이름을 그리지 않는 숨은 점(평면 꼭짓점용)");
            var planesInput = addTextRow(scenePanel, "평면:", planesText, "이름: 꼭짓점들 (3~8개, 차례로). 점이 3개면 이어진 세 꼭짓점으로 보고 평행사변형을 채운다. 여러 평면은 ;로 나눈다. 다른 평면에 가린 모서리는 점선이 된다");
            var linesInput = addTextRow(scenePanel, "선:", linesText, "점 두 개를 이은 선분 (AB, A′B′). 앞에 이름: 을 붙이면 오른쪽 끝에 이름 (l: AB). 평면 뒤로 가려진 구간은 점선");
            var guidesInput = addTextRow(scenePanel, "점선:", guidesText, "가려지는 것과 상관없이 늘 점선인 보조선 (수선 AA′)");
            var rightsInput = addTextRow(scenePanel, "직각:", rightsText, "직각 표시: 가운데 점이 꼭짓점 (PHB는 H에서 직각). 위의 '직각 표시'를 끄면 그리지 않는다");
            var anglesInput = addTextRow(scenePanel, "각:", anglesText, "각의 호와 글자: 이름: 점 세 개 (가운데가 꼭짓점). 이름을 비우면 θ");
            var unitControls = addValueRow(scenePanel, "한 칸", "mm", unitMm, 2, 30, 1, 0);

            var messageText = win.add("statictext", undefined, " ", {multiline: true});
            messageText.preferredSize = [380, 32];

            var lineWidthPanel = addPanel(win, "선 두께", "lineWidths");
            var axisWidthControls = addValueRow(lineWidthPanel, "축", "pt", currentLineWidth("axis"), 0.1, 2, 0.1, 1);
            var graphWidthControls = addValueRow(lineWidthPanel, "그래프", "pt", currentLineWidth("graph"), 0.1, 2, 0.1, 1);
            var guideWidthControls = addValueRow(lineWidthPanel, "보조선", "pt", currentLineWidth("guide"), 0.1, 2, 0.1, 1);
            var markWidthControls = addValueRow(lineWidthPanel, "표시", "pt", currentLineWidth("mark"), 0.1, 2, 0.1, 1);
            guideWidthControls.input.helpTip = "수선·보조선 점선";
            markWidthControls.input.helpTip = "직각 표시, 각 θ의 호";
            bindValueRow(axisWidthControls, function(value) { setLineWidth("axis", value); }, LINE_DEFAULTS.axis);
            bindValueRow(graphWidthControls, function(value) { setLineWidth("graph", value); }, LINE_DEFAULTS.graph);
            bindValueRow(guideWidthControls, function(value) { setLineWidth("guide", value); }, LINE_DEFAULTS.guide);
            bindValueRow(markWidthControls, function(value) { setLineWidth("mark", value); }, LINE_DEFAULTS.mark);

            var positionPanel = addPanel(win, "위치");
            var offsetXControls = addValueRow(positionPanel, "가로", "mm", offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);
            var offsetYControls = addValueRow(positionPanel, "세로", "mm", offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.5, 1);

            refreshEnabled();
            modeList.onChange = function() {
                mode = modeList.selection ? modeList.selection.index : 0;
                refreshEnabled();
                updatePreview();
            };
            bindValueRow(planeControls, function(value) { planeMm = value; }, DEFAULTS.planeMm);
            bindValueRow(thetaControls, function(value) { thetaDeg = value; }, DEFAULTS.thetaDeg);
            bindValueRow(lengthControls, function(value) { lengthMm = value; }, DEFAULTS.lengthMm);
            bindValueRow(heightControls, function(value) { heightMm = value; }, DEFAULTS.heightMm);
            bindValueRow(distanceControls, function(value) { distanceMm = value; }, DEFAULTS.distanceMm);
            bindValueRow(directionControls, function(value) { directionDeg = value; }, DEFAULTS.directionDeg);
            bindValueRow(fontControls, function(value) { fontPt = value; }, DEFAULTS.fontPt);
            bindValueRow(unitControls, function(value) { unitMm = value; }, DEFAULTS.unitMm);
            pointsInput.onChanging = function() { pointsText = pointsInput.text; updatePreview(); };
            planesInput.onChanging = function() { planesText = planesInput.text; updatePreview(); };
            linesInput.onChanging = function() { linesText = linesInput.text; updatePreview(); };
            guidesInput.onChanging = function() { guidesText = guidesInput.text; updatePreview(); };
            rightsInput.onChanging = function() { rightsText = rightsInput.text; updatePreview(); };
            anglesInput.onChanging = function() { anglesText = anglesInput.text; updatePreview(); };
            // 위치는 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindPositionRow(offsetXControls, function() { return offsetXmm; }, function(value) { offsetXmm = value; }, true, DEFAULTS.offsetXmm);
            bindPositionRow(offsetYControls, function() { return offsetYmm; }, function(value) { offsetYmm = value; }, false, DEFAULTS.offsetYmm);

            // 탭 호스트가 부르는 훅. 확인: 저장하고 미리보기를 결과로 남긴다
            api.commit = function() {
                if (previewGroup === null) buildPreview();
                saveSettings();
                doc.selection = null;
                previewGroup.selected = true;
                return true;
            };
            api.setPreview = function(on) {
                previewEnabled = on;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                app.redraw();
            };
            return null;

            function refreshEnabled() {
                planeControls.input.parent.enabled = mode !== 3;
                thetaControls.input.parent.enabled = mode !== 1 && mode !== 3;
                lengthControls.input.parent.enabled = mode === 0;
                heightControls.input.parent.enabled = mode !== 2 && mode !== 3;
                distanceControls.input.parent.enabled = mode === 1;
                directionControls.input.parent.enabled = mode !== 2 && mode !== 3;
                projectionCheck.enabled = mode === 2;
                scenePanel.enabled = mode === 3;
            }

            function bindOption(check, key) {
                check.value = opt[key];
                check.onClick = function() {
                    opt[key] = check.value;
                    updatePreview();
                };
            }

            // -------------------------------------------------------
            // 미리보기
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                if (previewEnabled) buildPreview();
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup !== null) {
                    try { previewGroup.remove(); } catch (e) {}
                }
                previewGroup = null;
            }

            function buildPreview() {
                var drawing = buildSpace({
                    mode: mode, plane: planeMm, theta: thetaDeg, length: lengthMm, height: heightMm, distance: distanceMm,
                    direction: directionDeg, marks: opt.marks, names: opt.names, projection: opt.projection, mark: MARK_MM,
                    points: pointsText, planes: planesText, lines: linesText, guides: guidesText, rights: rightsText, angles: anglesText, unit: unitMm
                });
                var message = [];
                if (drawing.problems.length > 0) message.push("읽지 못함: " + drawing.problems.join(", "));
                for (var n = 0; n < drawing.notes.length; n++) message.push(drawing.notes[n]);
                messageText.text = message.length > 0 ? message.join("\n") : " ";

                previewGroup = layer.groupItems.add();
                previewGroup.name = "공간도형";
                for (var i = 0; i < drawing.lines.length; i++) addPath(drawing.lines[i]);
                for (var d = 0; d < drawing.dots.length; d++) addDot(drawing.dots[d]);
                for (var t = 0; t < drawing.texts.length; t++) addLabel(drawing.texts[t]);
                if (typeof untangleLabels === "function") untangleLabels(previewGroup, drawingInPoints(drawing));
                var b = previewGroup.geometricBounds;
                previewGroup.translate(viewCenter[0] - (b[0] + b[2]) / 2 + offsetXmm * MM_TO_PT, viewCenter[1] - (b[1] + b[3]) / 2 + offsetYmm * MM_TO_PT);
            }

            // line: {points:[[x,y]…] (mm), closed, kind:"plane"|"main"|"guide"|"mark"}
            function addPath(line) {
                var path = previewGroup.pathItems.add();
                var anchors = [];
                for (var i = 0; i < line.points.length; i++) anchors.push([line.points[i][0] * MM_TO_PT, line.points[i][1] * MM_TO_PT]);
                path.setEntirePath(anchors);
                path.closed = !!line.closed;
                path.filled = false;
                path.stroked = true;
                path.strokeColor = makeGray(100);
                path.strokeWidth = line.kind === "main" ? MAIN_PT : (line.kind === "plane" ? PLANE_PT : (line.kind === "mark" ? MARK_PT : GUIDE_PT));
                path.strokeCap = StrokeCap.BUTTENDCAP;
                path.strokeJoin = line.closed ? StrokeJoin.BEVELENDJOIN : StrokeJoin.MITERENDJOIN;
                if (line.kind === "guide") path.strokeDashes = GUIDE_DASH;
            }

            function addDot(at) {
                var r = DOT_RADIUS_MM * MM_TO_PT;
                var circle = previewGroup.pathItems.ellipse(at[1] * MM_TO_PT + r, at[0] * MM_TO_PT - r, r * 2, r * 2);
                circle.stroked = false;
                circle.filled = true;
                circle.fillColor = makeGray(100);
            }

            // 겹침 풀기(untangleLabels)는 글상자와 같은 pt로 계산한다. mm로 된 라벨 자리와 선을 pt로 바꿔 넘긴다
            function drawingInPoints(drawing) {
                var texts = [], lines = [];
                for (var i = 0; i < drawing.texts.length; i++) {
                    var label = {};
                    for (var key in drawing.texts[i]) if (drawing.texts[i].hasOwnProperty(key)) label[key] = drawing.texts[i][key];
                    label.at = [drawing.texts[i].at[0] * MM_TO_PT, drawing.texts[i].at[1] * MM_TO_PT];
                    texts.push(label);
                }
                for (var j = 0; j < drawing.lines.length; j++) {
                    var points = [];
                    for (var k = 0; k < drawing.lines[j].points.length; k++) points.push([drawing.lines[j].points[k][0] * MM_TO_PT, drawing.lines[j].points[k][1] * MM_TO_PT]);
                    lines.push({points: points, closed: drawing.lines[j].closed, kind: drawing.lines[j].kind});
                }
                return {texts: texts, lines: lines};
            }

            // at(mm)에서 dir 쪽으로 간격을 두고 글자의 가까운 가장자리가 오게 둔다
            // 쌓은 분수 라벨(\frac{1}{2}, frac(1,2))의 글상자와 막대 (05_수학/math_label_helper.jsxinc의 buildStackedLabel이 부른다)
            function stackFrame(group, str, size, upright) {
                var frame = group.textFrames.add();
                frame.contents = str.replace(/\u00B0/g, "\u02D8");
                var attributes = frame.textRange.characterAttributes;
                attributes.size = size;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, upright);
                return frame;
            }

            function stackBar(group, x0, x1, y) {
                var bar = group.pathItems.add();
                bar.setEntirePath([[x0, y], [x1, y]]);
                bar.filled = false;
                bar.stroked = true;
                bar.strokeColor = makeGray(100);
                bar.strokeWidth = 0.4;
                return bar;
            }

            function addLabel(label) {
                if (typeof buildStackedLabel === "function" && hasFractionText(label.text)) {
                    buildStackedLabel(previewGroup, label, fontPt, LABEL_GAP_MM * MM_TO_PT, stackFrame, stackBar);
                    return;
                }
                var frame = previewGroup.textFrames.add();
                frame.contents = label.text;
                var range = frame.textRange;
                var attributes = range.characterAttributes;
                attributes.size = fontPt;
                attributes.fillColor = makeGray(100);
                applyTextFonts(frame, label.upright);
                var b = textBounds(frame);
                var halfW = (b[2] - b[0]) / 2, halfH = (b[1] - b[3]) / 2;
                var dir = label.dir;
                var reach = LABEL_GAP_MM * MM_TO_PT + halfW * Math.abs(dir[0]) + halfH * Math.abs(dir[1]);
                var x = label.at[0] * MM_TO_PT + dir[0] * reach, y = label.at[1] * MM_TO_PT + dir[1] * reach;
                frame.translate(x + negativeNumberShift(frame, dir) - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2);
            }

            // 글자 서체 (07_문자/한글·영문 서체 적용.jsx 규칙): 한글·공백 Spoqa, 영문·숫자 GSMediumB1(기준선 +0.5pt), 소문자 변수 GSMediItaC1,
            // GSMediumB1에 없는 기호(α, β, θ, ′)는 HancomEQN. 점 이름(upright)은 똑바로
            function applyTextFonts(frame, upright) {
                var text = frame.contents;
                for (var i = 0; i < text.length; i++) {
                    var code = text.charCodeAt(i);
                    var character = frame.textRange.characters[i];
                    var attributes = character.characterAttributes;
                    if ((code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E) || code === 32 || code === 160) {
                        attributes.textFont = korFont;
                        attributes.baselineShift = 0;
                    } else if (code > 126 && code !== 0x02D8) {
                        attributes.textFont = eqnFont;
                        attributes.baselineShift = 0;
                    } else if (!upright && code >= 97 && code <= 122) {
                        attributes.textFont = italicFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    } else {
                        attributes.textFont = engFont;
                        attributes.baselineShift = ENG_BASELINE_PT;
                    }
                }
            }

            function findTextFont(names) {
                return findRuleFont(names);
            }

            // 잠기거나 숨긴 레이어에 넣으면 MRAP 오류가 난다. 편집할 수 있는 레이어를 고른다
            function findEditableLayer() {
                var active = doc.activeLayer;
                if (!active.locked && active.visible) return active;
                for (var i = 0; i < doc.layers.length; i++) {
                    if (!doc.layers[i].locked && doc.layers[i].visible) return doc.layers[i];
                }
                return doc.layers.add();
            }

            // K값(0~100)만 있는 회색. RGB 문서면 같은 밝기의 회색으로
            function makeGray(k) {
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    var cmyk = new CMYKColor();
                    cmyk.cyan = 0;
                    cmyk.magenta = 0;
                    cmyk.yellow = 0;
                    cmyk.black = k;
                    return cmyk;
                }
                var value = Math.round(255 * (1 - k / 100));
                var rgb = new RGBColor();
                rgb.red = value;
                rgb.green = value;
                rgb.blue = value;
                return rgb;
            }

            // -------------------------------------------------------
            // 계산 (일러 DOM을 쓰지 않는다 → tests/check-space.js). 공간 좌표 (x 가로, y 깊이, z 위), mm
            // -------------------------------------------------------
            // 사투상: 깊이 y는 0.5배로 줄여 30° 방향으로 민다
            function project(p) {
                var a = DEPTH.angle * Math.PI / 180;
                return [p[0] + p[1] * DEPTH.scale * Math.cos(a), p[2] + p[1] * DEPTH.scale * Math.sin(a)];
            }

            function buildSpace(o) {
                var out = { lines: [], dots: [], texts: [], notes: [], problems: [] };
                var W = o.plane, D = o.plane * 0.75, rad = Math.PI / 180;
                function line(points, kind, closed) {
                    var list = [];
                    for (var i = 0; i < points.length; i++) list.push(project(points[i]));
                    out.lines.push({ points: list, kind: kind, closed: !!closed });
                }
                function name(text, p, dir, upright) {
                    if (o.names) out.texts.push({ text: text, at: project(p), dir: dir, upright: upright !== false });
                }
                function dot(p) { out.dots.push(project(p)); }
                function mark(at, u, v) {
                    if (!o.marks) return;
                    var s = o.mark, a = unit3(u), b = unit3(v);
                    line([add3(at, scale3(a, s)), add3(add3(at, scale3(a, s)), scale3(b, s)), add3(at, scale3(b, s))], "mark");
                }
                function arc(at, u, v, r, label) {
                    var a = unit3(u), b = unit3(v), angle = Math.acos(Math.max(-1, Math.min(1, dot3(a, b)))), points = [];
                    for (var i = 0; i <= 16; i++) {
                        var t = angle * i / 16, p = add3(scale3(a, Math.sin(angle - t) / Math.sin(angle)), scale3(b, Math.sin(t) / Math.sin(angle)));
                        points.push(add3(at, scale3(p, r)));
                    }
                    line(points, "mark");
                    var mid = unit3(add3(a, b)), tip = project(add3(at, scale3(mid, r))), base = project(at);
                    out.texts.push({ text: label, at: tip, dir: unit2([tip[0] - base[0], tip[1] - base[1]]) });
                }
                var planeCorners = [[0, 0, 0], [W, 0, 0], [W, D, 0], [0, D, 0]];

                if (o.mode === 0) {
                    // 정사영: A′에서 방향 φ로 A′B′ = AB cos θ, A는 높이 h, B는 h + AB sin θ
                    line(planeCorners, "plane", true);
                    name("α", [W, D, 0], [0.7071, 0.7071], false);
                    var phi = o.direction * rad, dir = [Math.cos(phi), Math.sin(phi), 0];
                    var theta = o.theta * rad, projLength = o.length * Math.cos(theta);
                    var A1 = [W * 0.2, D * 0.3, 0], B1 = add3(A1, scale3(dir, projLength));
                    var A = [A1[0], A1[1], o.height], B = [B1[0], B1[1], o.height + o.length * Math.sin(theta)];
                    line([A, B], "main");
                    line([A1, B1], "main");
                    if (o.height > 0) line([A, A1], "guide");
                    line([B, B1], "guide");
                    // A에서 A′B′에 평행한 보조선 AC와 각 θ
                    var C = add3(A, scale3(dir, projLength));
                    line([A, C], "guide");
                    arc(A, sub3(C, A), sub3(B, A), Math.min(8, o.length * 0.3), "θ");
                    mark(A1, [0, 0, 1], dir);
                    mark(B1, [0, 0, 1], scale3(dir, -1));
                    var back = [-dir[0], -dir[1]];
                    name("A", A, unit2([back[0], 0.4]));
                    name("B", B, [0, 1]);
                    name("A′", A1, [0, -1]);
                    name("B′", B1, [0.7071, -0.7071]);
                    for (var pd = 0; pd < 4; pd++) dot([A, B, A1, B1][pd]);
                    out.notes.push("A′B′ = AB cos θ = " + fmt(o.length) + " × cos " + fmt(o.theta) + "° = " + fmt(projLength) + " (mm)");
                } else if (o.mode === 1) {
                    // 삼수선: PH ⊥ α, HM ⊥ l → PM ⊥ l
                    line(planeCorners, "plane", true);
                    name("α", [W, D, 0], [0.7071, 0.7071], false);
                    var ph = o.direction * rad, along = [Math.cos(ph), Math.sin(ph), 0], normal = [-Math.sin(ph), Math.cos(ph), 0];
                    if (normal[1] > 0) normal = scale3(normal, -1);   // M은 H보다 앞(아래)쪽
                    var H = [W * 0.45, D * 0.6, 0], P = [H[0], H[1], o.height], M = add3(H, scale3(normal, o.distance));
                    var ends = clipToPlane(M, along, W, D);
                    if (ends !== null) {
                        line(ends, "main");
                        name("l", ends[1], [0.7071, 0.7071], false);
                    }
                    line([P, H, M], "main", true);
                    mark(H, [0, 0, 1], sub3(M, H));
                    mark(M, along, sub3(H, M));
                    mark(M, scale3(along, -1), sub3(P, M));
                    name("P", P, [0, 1]);
                    name("H", H, [0.7071, 0.7071]);
                    name("M", M, [0, -1]);
                    for (var qd = 0; qd < 3; qd++) dot([P, H, M][qd]);
                    var pm = Math.sqrt(o.height * o.height + o.distance * o.distance);
                    out.notes.push("PH ⊥ α, HM ⊥ l 이면 PM ⊥ l (삼수선 정리)");
                    out.notes.push("PM = √(PH² + HM²) = " + fmt(pm) + " (mm)");
                } else if (o.mode === 3) {
                    drawScene(o, out, line, name, dot, mark, arc);
                } else {
                    // 두 평면: 교선 l은 앞쪽 가로선. α는 수평, β는 l을 축으로 θ만큼 세운 면
                    var theta2 = o.theta * rad, up = [0, Math.cos(theta2), Math.sin(theta2)];
                    line(planeCorners, "plane", true);
                    line([[0, 0, 0], [W, 0, 0], add3([W, 0, 0], scale3(up, D)), scale3(up, D)], "plane", true);
                    name("α", [W, D, 0], [0.7071, -0.7071], false);
                    name("β", add3([W, 0, 0], scale3(up, D)), [0.7071, 0.7071], false);
                    name("l", [W, 0, 0], [1, 0], false);
                    var O = [W * 0.4, 0, 0], Qa = [O[0], D * 0.6, 0], Qb = add3(O, scale3(up, D * 0.6));
                    line([O, Qa], "main");
                    line([O, Qb], "main");
                    mark(O, [1, 0, 0], [0, 1, 0]);
                    mark(O, [1, 0, 0], up);
                    arc(O, [0, 1, 0], up, D * 0.18, "θ");
                    name("O", O, [0, -1]);
                    dot(O);
                    if (o.projection) {
                        var foot = [Qb[0], Qb[1], 0];
                        line([Qb, foot], "guide");
                        mark(foot, [0, 0, 1], [0, -1, 0]);
                        name("Q", Qb, [-0.7071, 0.7071]);
                        name("Q′", foot, [0.7071, -0.7071]);
                        dot(Qb);
                        dot(foot);
                        out.notes.push("OQ′ = OQ cos θ, 정사영의 넓이 S′ = S cos θ (cos " + fmt(o.theta) + "° = " + fmt(Math.cos(theta2)) + ")");
                    } else {
                        out.notes.push("두 평면이 이루는 각 θ = " + fmt(o.theta) + "° (교선 l에 수직인 두 직선이 이루는 각)");
                    }
                }
                return out;
            }

            function drawScene(o, out, line, name, dot, mark, arc) {
                var sc = parseScene(o), pts = sc.points, infos = [], i, j, q;
                out.problems = sc.problems;
                var all = [], cx = 0, cy = 0;
                for (i = 0; i < pts.length; i++) {
                    all.push(project(pts[i].p));
                    cx += all[i][0];
                    cy += all[i][1];
                }
                if (pts.length > 0) { cx /= pts.length; cy /= pts.length; }
                for (i = 0; i < sc.planes.length; i++) {
                    var corners = [];
                    for (j = 0; j < sc.planes[i].idx.length; j++) corners.push(pts[sc.planes[i].idx[j]].p);
                    infos.push(planeInfo(corners));
                }
                // 평면 테두리: 다른 평면에 가려진 모서리가 있으면 모서리마다 나눠 가려진 구간만 점선
                for (i = 0; i < sc.planes.length; i++) {
                    if (infos[i] === null) continue;
                    var poly = infos[i].poly, edges = [], edgeHidden = false;
                    for (j = 0; j < poly.length; j++) {
                        var pieces = splitHidden(poly[j], poly[(j + 1) % poly.length], infos, i);
                        edges.push(pieces);
                        for (q = 0; q < pieces.length; q++) if (pieces[q].hidden) edgeHidden = true;
                    }
                    if (!edgeHidden) line(poly, "plane", true);
                    else for (j = 0; j < edges.length; j++) for (q = 0; q < edges[j].length; q++) line(edges[j][q].p, edges[j][q].hidden ? "guide" : "plane", false);
                    if (o.names && sc.planes[i].name !== "") {
                        // 이름은 화면에서 가장 오른쪽(같으면 위쪽) 꼭짓점 바깥에
                        var p2 = [], mx = 0, my = 0, best = 0;
                        for (j = 0; j < poly.length; j++) {
                            p2.push(project(poly[j]));
                            mx += p2[j][0];
                            my += p2[j][1];
                        }
                        mx /= poly.length;
                        my /= poly.length;
                        for (j = 1; j < poly.length; j++) if (p2[j][0] > p2[best][0] + 1e-9 || (Math.abs(p2[j][0] - p2[best][0]) < 1e-9 && p2[j][1] > p2[best][1])) best = j;
                        name(sc.planes[i].name, poly[best], unit2([p2[best][0] - mx, p2[best][1] - my]), false);
                    }
                }
                for (i = 0; i < sc.lines.length; i++) {
                    var a = pts[sc.lines[i].a].p, b = pts[sc.lines[i].b].p, parts = splitHidden(a, b, infos, -1);
                    for (j = 0; j < parts.length; j++) line(parts[j].p, parts[j].hidden ? "guide" : "main", false);
                    if (o.names && sc.lines[i].name !== "") {
                        var a2 = project(a), b2 = project(b), right = a2[0] >= b2[0];
                        name(sc.lines[i].name, right ? a : b, unit2(right ? [a2[0] - b2[0], a2[1] - b2[1]] : [b2[0] - a2[0], b2[1] - a2[1]]), false);
                    }
                }
                for (i = 0; i < sc.guides.length; i++) line([pts[sc.guides[i].a].p, pts[sc.guides[i].b].p], "guide", false);
                for (i = 0; i < sc.rights.length; i++) {
                    var rb = pts[sc.rights[i].b].p, ru = sub3(pts[sc.rights[i].a].p, rb), rv = sub3(pts[sc.rights[i].c].p, rb);
                    if (dot3(ru, ru) > 1e-12 && dot3(rv, rv) > 1e-12) mark(rb, ru, rv);
                }
                for (i = 0; i < sc.angles.length; i++) {
                    var ab = pts[sc.angles[i].b].p, au = sub3(pts[sc.angles[i].a].p, ab), av = sub3(pts[sc.angles[i].c].p, ab);
                    var lu = Math.sqrt(dot3(au, au)), lv = Math.sqrt(dot3(av, av));
                    if (lu < 1e-9 || lv < 1e-9) continue;
                    var cosine = dot3(au, av) / (lu * lv);
                    if (Math.abs(cosine) < 1 - 1e-9) arc(ab, au, av, Math.min(8, 0.3 * Math.min(lu, lv)), sc.angles[i].label);
                }
                for (i = 0; i < pts.length; i++) {
                    if (pts[i].hidden) continue;
                    dot(pts[i].p);
                    var first = pts[i].name.charCodeAt(0);
                    if (o.names) name(pts[i].name, pts[i].p, unit2([all[i][0] - cx, all[i][1] - cy]), !((first >= 97 && first <= 122) || (first >= 945 && first <= 969)));
                }
            }

            // 글 → {points, planes, lines, guides, rights, angles, problems}. 점은 {name, p(mm), hidden}, 나머지는 점 번호.
            // 항목은 ; 또는 , 로 나누고, 평면·선·각은 "이름: 점들" 꼴로 이름표를 앞에 붙일 수 있다. 점 이름은 붙여 써도 된다(AB, A′B′)
            function parseScene(o) {
                var out = { points: [], planes: [], lines: [], guides: [], rights: [], angles: [], problems: [] };
                var text = String(o.points), unit = o.unit, pos = 0, bad = false, i, j;
                while (pos < text.length && !bad) {
                    var ch = text.charAt(pos);
                    if (ch === " " || ch === "," || ch === ";" || ch === "\n" || ch === "\t") { pos++; continue; }
                    var open = text.indexOf("(", pos), close = text.indexOf(")", pos);
                    if (open < 0 || close < open) { bad = true; break; }
                    var label = trimText(text.substring(pos, open)), hidden = label.charAt(0) === "_";
                    if (hidden) label = label.substring(1);
                    var nums = text.substring(open + 1, close).split(","), p = [];
                    if (label === "" || nums.length !== 3 || /[\s:;()]/.test(label)) bad = true;
                    for (i = 0; i < nums.length && !bad; i++) {
                        var piece = trimText(nums[i]);
                        if (piece === "" || isNaN(Number(piece))) bad = true; else p.push(Number(piece) * unit);
                    }
                    for (j = 0; j < out.points.length && !bad; j++) if (out.points[j].name === label) bad = true;
                    if (!bad) out.points.push({ name: label, p: p, hidden: hidden });
                    pos = close + 1;
                }
                if (bad) { out.problems.push("점"); out.points = []; }
                var names = [];
                for (i = 0; i < out.points.length; i++) names.push(out.points[i].name);

                var items = splitItems(o.planes);
                for (i = 0; i < items.length; i++) {
                    var plane = splitLabel(items[i]), idx = nameList(plane.rest, names);
                    if (idx === null || idx.length < 3 || idx.length > 8) { addProblem(out.problems, "평면"); continue; }
                    var corners = [];
                    for (j = 0; j < idx.length; j++) corners.push(out.points[idx[j]].p);
                    if (planeInfo(corners) === null) { addProblem(out.problems, "평면"); continue; }
                    out.planes.push({ name: plane.label, idx: idx });
                }
                items = splitItems(o.lines);
                for (i = 0; i < items.length; i++) {
                    var ln = splitLabel(items[i]), two = nameList(ln.rest, names);
                    if (two === null || two.length !== 2 || two[0] === two[1]) addProblem(out.problems, "선"); else out.lines.push({ a: two[0], b: two[1], name: ln.label });
                }
                items = splitItems(o.guides);
                for (i = 0; i < items.length; i++) {
                    var gd = nameList(items[i], names);
                    if (gd === null || gd.length !== 2 || gd[0] === gd[1]) addProblem(out.problems, "점선"); else out.guides.push({ a: gd[0], b: gd[1] });
                }
                items = splitItems(o.rights);
                for (i = 0; i < items.length; i++) {
                    var rt = nameList(items[i], names);
                    if (rt === null || rt.length !== 3) addProblem(out.problems, "직각"); else out.rights.push({ a: rt[0], b: rt[1], c: rt[2] });
                }
                items = splitItems(o.angles);
                for (i = 0; i < items.length; i++) {
                    var an = splitLabel(items[i]), three = nameList(an.rest, names);
                    if (three === null || three.length !== 3) addProblem(out.problems, "각"); else out.angles.push({ a: three[0], b: three[1], c: three[2], label: an.label === "" ? "θ" : an.label });
                }
                return out;
            }

            function addProblem(list, name) {
                for (var i = 0; i < list.length; i++) if (list[i] === name) return;
                list.push(name);
            }

            function trimText(text) {
                return String(text).replace(/^\s+|\s+$/g, "");
            }

            // ; 또는 , 로 나눈 빈 칸 없는 항목들
            function splitItems(text) {
                var parts = String(text).split(/[;,，]/), out = [];
                for (var i = 0; i < parts.length; i++) if (trimText(parts[i]) !== "") out.push(trimText(parts[i]));
                return out;
            }

            // "α: A B C" → {label: "α", rest: "A B C"}. 콜론이 없으면 이름표가 없다
            function splitLabel(item) {
                var colon = item.indexOf(":");
                if (colon < 0) colon = item.indexOf("：");
                if (colon < 0) return { label: "", rest: item };
                return { label: trimText(item.substring(0, colon)), rest: trimText(item.substring(colon + 1)) };
            }

            // "A B C" 또는 "ABC"·"A′B′" → 점 번호 목록. 모르는 이름이 있으면 null. 이름이 긴 것부터 맞춘다
            function nameList(text, names) {
                var tokens = trimText(text).split(/\s+/), out = [], i, k;
                if (trimText(text) === "") return null;
                for (i = 0; i < tokens.length; i++) {
                    var token = tokens[i], at = 0;
                    while (at < token.length) {
                        var found = -1;
                        for (k = 0; k < names.length; k++) {
                            if (token.substr(at, names[k].length) === names[k] && (found < 0 || names[k].length > names[found].length)) found = k;
                        }
                        if (found < 0) return null;
                        out.push(found);
                        at += names[found].length;
                    }
                }
                return out;
            }

            // 평면 꼭짓점(점 3개면 이어진 세 꼭짓점이라 넷째를 채운다) → {poly, poly2, n(단위 법선), c(n·점)}. 한 직선 위면 null
            function planeInfo(points) {
                var poly = points.slice(), n = null, k;
                if (poly.length === 3) poly.push(add3(poly[0], sub3(poly[2], poly[1])));
                for (k = 2; k < poly.length && n === null; k++) {
                    var c = cross3(sub3(poly[1], poly[0]), sub3(poly[k], poly[0]));
                    if (dot3(c, c) > 1e-9) n = unit3(c);
                }
                if (n === null) return null;
                var poly2 = [];
                for (k = 0; k < poly.length; k++) poly2.push(project(poly[k]));
                return { poly: poly, poly2: poly2, n: n, c: dot3(n, poly[0]) };
            }

            // 화면에서 같은 자리에 겹치는 점은 깊이(y)만 다르다. 시선 방향: 이 방향으로 옮겨도 투상이 같다 (y가 커질수록 멀다)
            function viewDirection() {
                var a = DEPTH.angle * Math.PI / 180;
                return [-DEPTH.scale * Math.cos(a), 1, -DEPTH.scale * Math.sin(a)];
            }

            // 선분 ab를 평면들에 가려진 구간과 보이는 구간으로 나눈다 → [{p: [끝, 끝], hidden}]. skip은 건너뛸 평면 번호(자기 자신)
            function splitHidden(a, b, planes, skip) {
                var d = viewDirection(), cuts = [], i;
                var a2 = project(a), b2 = project(b);
                for (i = 0; i < planes.length; i++) {
                    var plane = planes[i];
                    if (plane === null || i === skip) continue;
                    var clip = clipConvex(a2, b2, plane.poly2);
                    var nd = dot3(plane.n, d);
                    if (clip === null || Math.abs(nd) < 1e-9) continue;
                    // 같은 화면 자리의 평면 점은 선의 점에서 k·d만큼 떨어져 있다. k < 0이면 평면이 더 앞(가림)
                    var k0 = (plane.c - dot3(plane.n, a)) / nd, k1 = (plane.c - dot3(plane.n, b)) / nd;
                    var lo = clip[0], hi = clip[1];
                    if (k0 >= -HIDE_EPS && k1 >= -HIDE_EPS) continue;
                    if (k0 < -HIDE_EPS && k1 >= -HIDE_EPS) hi = Math.min(hi, (-HIDE_EPS - k0) / (k1 - k0));
                    else if (k1 < -HIDE_EPS && k0 >= -HIDE_EPS) lo = Math.max(lo, (-HIDE_EPS - k0) / (k1 - k0));
                    if (hi - lo > 1e-9) cuts.push([lo, hi]);
                }
                cuts.sort(function(x, y) { return x[0] - y[0]; });
                var merged = [];
                for (i = 0; i < cuts.length; i++) {
                    if (merged.length > 0 && cuts[i][0] <= merged[merged.length - 1][1] + 1e-9) merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], cuts[i][1]);
                    else merged.push([cuts[i][0], cuts[i][1]]);
                }
                var out = [], t = 0;
                function at(u) { return add3(a, scale3(sub3(b, a), u)); }
                for (i = 0; i < merged.length; i++) {
                    if (merged[i][0] - t > 1e-9) out.push({ p: [at(t), at(merged[i][0])], hidden: false });
                    out.push({ p: [at(merged[i][0]), at(merged[i][1])], hidden: true });
                    t = merged[i][1];
                }
                if (1 - t > 1e-9) out.push({ p: [at(t), at(1)], hidden: false });
                return out;
            }

            // 볼록다각형(꼭짓점 poly) 안에 드는 선분 ab의 구간 [t0, t1] (Cyrus–Beck). 안 지나면 null
            function clipConvex(a, b, poly) {
                var area = 0, t0 = 0, t1 = 1, i;
                for (i = 0; i < poly.length; i++) {
                    var next = poly[(i + 1) % poly.length];
                    area += poly[i][0] * next[1] - next[0] * poly[i][1];
                }
                var sign = area >= 0 ? 1 : -1;
                for (i = 0; i < poly.length; i++) {
                    var v = poly[i], w = poly[(i + 1) % poly.length], e = [(w[0] - v[0]) * sign, (w[1] - v[1]) * sign];
                    var f0 = e[0] * (a[1] - v[1]) - e[1] * (a[0] - v[0]), df = e[0] * (b[1] - a[1]) - e[1] * (b[0] - a[0]);
                    if (Math.abs(df) < 1e-12) {
                        if (f0 < 0) return null;
                        continue;
                    }
                    var t = -f0 / df;
                    if (df > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
                }
                return t1 - t0 > 1e-9 ? [t0, t1] : null;
            }

            function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

            // 점 p를 지나고 방향 d인 직선을 평면 사각형 [0,W]×[0,D] (z=0) 안으로 자른 두 끝. 안 지나면 null
            function clipToPlane(p, d, W, D) {
                var t0 = -1e9, t1 = 1e9;
                var bounds = [[0, 0, W], [1, 0, D]];
                for (var i = 0; i < bounds.length; i++) {
                    var axis = bounds[i][0], lo = bounds[i][1], hi = bounds[i][2];
                    if (Math.abs(d[axis]) < 1e-12) {
                        if (p[axis] < lo || p[axis] > hi) return null;
                        continue;
                    }
                    var a = (lo - p[axis]) / d[axis], b = (hi - p[axis]) / d[axis];
                    t0 = Math.max(t0, Math.min(a, b));
                    t1 = Math.min(t1, Math.max(a, b));
                }
                if (t1 - t0 < 1e-9) return null;
                return [add3(p, scale3(d, t0)), add3(p, scale3(d, t1))];
            }

            function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
            function sub3(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
            function scale3(a, k) { return [a[0] * k, a[1] * k, a[2] * k]; }
            function dot3(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
            function unit3(a) {
                var length = Math.sqrt(dot3(a, a));
                return length > 0 ? scale3(a, 1 / length) : [1, 0, 0];
            }
            function unit2(v) {
                var length = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
                return length > 0 ? [v[0] / length, v[1] / length] : [0.7071, 0.7071];
            }

            function fmt(v) {
                var r = Math.round(v * 100) / 100;
                return String(r === 0 ? 0 : r);
            }

            // -------------------------------------------------------
            // 다이얼로그 부품
            // -------------------------------------------------------
            // 선 두께(축(평면)·그래프·보조선·표시): 기본값은 위 상수. 바꾼 값은 PREF_KEY + "/lines"에 따로 저장하고 다음에 불러온다
            function setLineWidth(group, value) {
                if (group === "axis") { PLANE_PT = value; }
                if (group === "graph") { MAIN_PT = value; }
                if (group === "guide") { GUIDE_PT = value; }
                if (group === "mark") { MARK_PT = value; }
            }

            function currentLineWidth(group) {
                if (group === "axis") return PLANE_PT;
                if (group === "graph") return MAIN_PT;
                if (group === "guide") return GUIDE_PT;
                if (group === "mark") return MARK_PT;
                return 0;
            }

            // v2는 LINE_KEYS 순서 9칸, v1(축·그래프·보조선)도 읽는다
            function loadLineWidths() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY + "/lines"); } catch (e) { return; }
                var p = raw ? raw.split("|") : [];
                var groups;
                if (p.length === 4 && p[0] === "v1") groups = ["axis", "graph", "guide"];
                else if (p.length === 10 && p[0] === "v2") groups = LINE_KEYS;
                else return;
                for (var i = 0; i < groups.length; i++) {
                    var value = parseFloat(p[i + 1]);
                    if (!isNaN(value) && LINE_DEFAULTS.hasOwnProperty(groups[i])) setLineWidth(groups[i], Math.min(2, Math.max(0.1, value)));
                }
            }

            function saveLineWidths() {
                var parts = ["v2"];
                for (var i = 0; i < LINE_KEYS.length; i++) parts.push(LINE_DEFAULTS.hasOwnProperty(LINE_KEYS[i]) ? String(currentLineWidth(LINE_KEYS[i])) : "");
                try { app.preferences.setStringPreference(PREF_KEY + "/lines", parts.join("|")); } catch (e) {}
            }

            function addTextRow(parent, label, value, tip) {
                var row = parent.add("group");
                row.add("statictext", undefined, label).preferredSize.width = 60;
                var input = row.add("edittext", undefined, value);
                input.preferredSize.width = 300;
                input.helpTip = tip;
                return input;
            }

            function addPanel(parent, title, foldKey) {
                // foldKey를 주면 접는 패널(기본 접힘)이다. body에 행을 넣는다 (헬퍼가 없으면 일반 패널)
                if (foldKey && typeof makeCollapsiblePanel === "function") {
                    var body = makeCollapsiblePanel(parent, title, true, SCRIPT_KEY + "/" + foldKey);
                    body.alignChildren = ["left", "top"];
                    body.spacing = 6;
                    return body;
                }
                var panel = parent.add("panel", undefined, title);
                panel.alignChildren = ["left", "top"];
                panel.margins = [12, 16, 12, 12];
                panel.spacing = 6;
                return panel;
            }

            function addValueRow(parent, label, unitText, value, minimum, maximum, step, decimals) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label + (unitText ? " (" + unitText + "):" : ":")).preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatNumber(value, decimals));
                input.preferredSize.width = INPUT_WIDTH;
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";
                return { input: input, slider: slider, reset: reset, min: minimum, max: maximum, step: step, decimals: decimals };
            }

            function setRowValue(controls, value) {
                controls.input.text = formatNumber(value, controls.decimals);
                try { controls.slider.value = value; } catch (e) {}
            }

            function bindValueRow(controls, setter, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    setRowValue(controls, value);
                    setter(value);
                    updatePreview();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? controls.slider.value : value);
                };
            }

            function bindPositionRow(controls, getter, setter, isX, initial) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    var delta = (value - getter()) * MM_TO_PT;
                    setter(value);
                    setRowValue(controls, value);
                    if (delta === 0 || previewGroup === null) return;
                    previewGroup.translate(isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? getter() : value);
                };
            }

            function parseNumber(text) {
                var value = parseFloat(String(text).replace(",", ".").replace(/[^0-9.\-]/g, ""));
                return isNaN(value) ? null : value;
            }

            function clamp(value, minimum, maximum) {
                if (value < minimum) return minimum;
                if (value > maximum) return maximum;
                return value;
            }

            function roundTo(value, step) {
                return Math.round(value / step) * step;
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계와 그 단계가 보이는 소수 자리로 줄 기록을 맞춘다
            function rowStep(controls) {
                var step = Number(controls.slider.stepdelta), decimals = 0;
                if (!(step > 0) || step === controls.step) return controls.step;
                while (decimals < 6 && Math.abs(step * Math.pow(10, decimals) - Math.round(step * Math.pow(10, decimals))) > 1e-9) decimals++;
                controls.step = step;
                if (decimals > controls.decimals) controls.decimals = decimals;
                return step;
            }

            function formatNumber(value, decimals) {
                return (Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals)).toFixed(decimals);
            }


            // -------------------------------------------------------
            // 설정 저장 · 복원
            // -------------------------------------------------------
            function saveSettings() {
                saveLineWidths();
                var flags = "";
                for (var i = 0; i < FLAG_KEYS.length; i++) flags += opt[FLAG_KEYS[i]] ? "1" : "0";
                var parts = ["v2", mode, planeMm, thetaDeg, lengthMm, heightMm, distanceMm, directionDeg, fontPt, flags, unitMm,
                    encodeURIComponent(pointsText), encodeURIComponent(planesText), encodeURIComponent(linesText), encodeURIComponent(guidesText),
                    encodeURIComponent(rightsText), encodeURIComponent(anglesText), offsetXmm, offsetYmm, previewEnabled ? "1" : "0"];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if (p[0] !== "v2" || p.length !== 20 || p[9].length !== FLAG_KEYS.length) return;
                try {
                    mode = Math.round(restoreNumber(p[1], mode, 0, MODES.length - 1));
                    planeMm = restoreNumber(p[2], planeMm, 30, 120);
                    thetaDeg = restoreNumber(p[3], thetaDeg, 5, 85);
                    lengthMm = restoreNumber(p[4], lengthMm, 10, 100);
                    heightMm = restoreNumber(p[5], heightMm, 0, 60);
                    distanceMm = restoreNumber(p[6], distanceMm, 3, 60);
                    directionDeg = restoreNumber(p[7], directionDeg, -80, 80);
                    fontPt = restoreNumber(p[8], fontPt, 5, 14);
                    for (var i = 0; i < FLAG_KEYS.length; i++) opt[FLAG_KEYS[i]] = p[9].charAt(i) === "1";
                    unitMm = restoreNumber(p[10], unitMm, 2, 30);
                    pointsText = decodeURIComponent(p[11]);
                    planesText = decodeURIComponent(p[12]);
                    linesText = decodeURIComponent(p[13]);
                    guidesText = decodeURIComponent(p[14]);
                    rightsText = decodeURIComponent(p[15]);
                    anglesText = decodeURIComponent(p[16]);
                    offsetXmm = restoreNumber(p[17], offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    offsetYmm = restoreNumber(p[18], offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    previewEnabled = p[19] === "1";
                } catch (restoreError) {}
            }

            function restoreNumber(text, fallback, minimum, maximum) {
                var value = parseNumber(text);
                return value === null ? fallback : clamp(value, minimum, maximum);
            }
        }
        return api;
    }
})();
