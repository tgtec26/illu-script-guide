#include "Object_setdash_align_helper.jsxinc"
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

// 그래프·표: 축 눈금·그래프 마커·표·점선 분할선·모델 곡선·원그래프·태양 스펙트럼을 한 창의 탭으로 묶었다.
// 탭마다 필요한 선택이 다르다 (축 눈금: 사각형, 마커: 꺾은선 패스, 표·점선 분할선·모델 곡선: 축에 나란한 사각형, 원그래프: 원).
// 선택에 맞지 않는 탭은 흐리게 두고 툴팁에 이유를 적고, 선택이 있는데 어느 탭에도 맞지 않으면 안내만 띄운다. 각 탭의 코드와 저장 키는 원래 스크립트 그대로다.
// 선택이 없으면 축·표·모델·원·복사 탭은 마지막에 쓴 크기(없으면 기본 크기)로 대지 가운데에 그린다 (마커·분할 탭은 고칠 그림이 있어야 한다).
// 탭 라벨은 창이 옆으로 늘어나지 않도록 한두 글자(축·마커·표·분할·모델·원·복사)로 둔다. 안내 홈페이지의 탭 이름도 같다.
(function() {
    if (app.documents.length === 0) { alert("문서를 열어주세요."); return; }

    var doc = app.activeDocument;
    var TAB_PREF_KEY = "GraphTools/tab";   // 마지막에 쓴 탭. 각 탭의 옵션은 원래 스크립트의 키에 그대로 남는다

    var selectedItems = [];
    var sel = doc.selection;
    for (var selIndex = 0; sel && selIndex < sel.length; selIndex++) selectedItems.push(sel[selIndex]);
    var noSelection = selectedItems.length === 0;

    // 엔진 인터페이스: label / addRows(page)→오류문 또는 null (탭의 컨트롤을 만들고 미리보기 훅을 api에 단다) /
    // setPreview(on) / updatePreview() / clearPreview() / commit()→확정했으면 true
    var engines = [makeAxisTicksEngine(), makeGraphMarkersEngine(), makeTableEngine(), makeDashedGridEngine(), makeModelCurvesEngine(), makePieChartEngine(), makeSolarSpectrumEngine()];

    var win = new Window("dialog", "그래프·표");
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
    var tabLabels = [];
    for (engineIndex = 0; engineIndex < engines.length; engineIndex++) tabLabels.push(engines[engineIndex].label);
    // 탭 선택 줄: 라디오 버튼이 기본이고, 너무 넓을 때만 드롭다운 (00_세팅/ui_tab_helper.jsxinc의 tabSelectorNeedsDropdown)
    if (typeof tabSelectorNeedsDropdown !== "function" || tabSelectorNeedsDropdown(tabLabels)) {
        tabList = win.add("dropdownlist", undefined, tabLabels);
        tabList.alignment = ["left", "center"];
        tabList.selection = 0;
    } else {
        tabBar = win.add("group");
        tabBar.alignChildren = ["left", "center"];
        tabBar.spacing = 12;
    }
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

    var footer = win.add("group");
    var previewCheck = footer.add("checkbox", undefined, "미리보기");
    previewCheck.value = true;
    var footerSpacer = footer.add("group");
    footerSpacer.alignment = ["fill", "center"];
    // 입력창에서 엔터를 쳐도 실행되지 않도록 기본 버튼을 두지 않는다
    var okButton = footer.add("button", undefined, "확인");
    try { win.defaultElement = null; } catch (defaultError) {}
    var cancelButton = footer.add("button", undefined, "취소", {name: "cancel"});

    // 저장된 탭이 선택에 맞지 않으면 앞에서부터 선택에 맞는 첫 탭을 연다 (사각형 → 축, 꺾은선 → 마커, 원 → 원)
    var tabIndex = 0;
    try {
        var savedTab = parseInt(app.preferences.getStringPreference(TAB_PREF_KEY), 10);
        if (isFinite(savedTab) && savedTab >= 0 && savedTab < engines.length) tabIndex = savedTab;
    } catch (tabError) {}
    for (engineIndex = 0; engines[tabIndex].error && engineIndex < engines.length; engineIndex++) {
        if (!engines[engineIndex].error) tabIndex = engineIndex;
    }
    // 어느 탭도 선택에 맞지 않으면 여기서 끝낸다 — 꺼진 탭을 tabs.selection에 넣으면 ScriptUI가 유형 오류를 던진다
    if (engines[tabIndex].error) {
        var problems = [];
        for (engineIndex = 0; engineIndex < engines.length; engineIndex++) problems.push("[" + engines[engineIndex].label + "] " + engines[engineIndex].error);
        alert("선택한 개체가 어느 탭에도 맞지 않습니다. 원 → 원그래프, 사각형 → 그 밖의 탭(마커는 꺾은선 패스). 선택을 풀면 마지막에 쓴 크기로 그립니다.\n\n" + problems.join("\n"));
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
        try { app.preferences.setStringPreference(TAB_PREF_KEY, String(tabIndex)); } catch (saveError) {}
        win.close(1);
    };
    cancelButton.onClick = function() { win.close(0); };

    // 초기 미리보기는 표시 시점(onShow)에 그려야 화면에 보인다
    win.onShow = function() { hideInactivePages(); engine.setPreview(previewCheck.value); };
    // 옵션이 창 높이 한계보다 길면 탭 페이지만 스크롤한다 (탭 줄과 확인·취소 줄은 늘 보인다). bindTabOrder보다 먼저 건다
    if (typeof bindPageScroll === "function") bindPageScroll(win, holder);
    if (typeof bindTabOrder === "function") bindTabOrder(win);
    var result = win.show();
    if (result !== 1) engine.clearPreview();
    try { app.redraw(); } catch (redrawError) {}

    // 틀 기억: 선택이 없을 때 마지막에 쓴 크기로 그리려고 확인 때 저장한다. 값은 "v1|너비mm|높이mm" (원은 지름을 둘 다에)
    function loadFrame(frameKey, fallbackW, fallbackH) {
        try {
            var p = app.preferences.getStringPreference(frameKey).split("|");
            if (p.length === 3 && p[0] === "v1") {
                var w = parseFloat(p[1]), h = parseFloat(p[2]);
                if (w > 0.1 && h > 0.1 && w <= 2000 && h <= 2000) return {w: w, h: h};
            }
        } catch (e) {}
        return {w: fallbackW, h: fallbackH};
    }
    function saveFrame(frameKey, w, h) {
        try { app.preferences.setStringPreference(frameKey, ["v1", w.toFixed(2), h.toFixed(2)].join("|")); } catch (e) {}
    }
    // 활성 대지의 가운데 [x, y] (pt)
    function artboardCenter() {
        var r = doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect;
        return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2];
    }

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

    // 온도 단위는 °C로 쳐도 ℃ 한 글자로, 각도의 도(°)는 GSMediumB1의 ˘ 글리프로 넣는다.
    // HancomEQN의 Ω·μ는 기울어진 변수 모양이라 단위(kΩ, μm)는 곧은 옴 기호·마이크로 기호로 바꾼다
    function unitGlyphs(text) {
        return String(text).replace(/[°˘]C/g, "℃").replace(/°/g, "˘").replace(/\u03A9/g, "\u2126").replace(/\u03BC([A-Za-z])/g, "\u00B5$1");
    }

    // ==== 축 눈금 ====
// widthMm은 물결 두 개 사이의 간격. 처음 값 1.13mm가 3.2pt(짧은 축은 길이의 12%)이고, 축 길이의 절반까지 넓어진다
function graphAxisGap(start, end, percent, widthMm) {
    var length = Math.abs(end - start), base = Math.min(3.2, length * 0.12);
    if (!(percent > 0) || length < 4) return null;
    var width = Math.min(length / 2, base * ((widthMm || 1.13) / 1.13));
    var direction = end >= start ? 1 : -1;
    var margin = (width + base) / 2;
    var offset = Math.max(margin, Math.min(length - margin, length * percent / 100));
    return [start + direction * (offset - width / 2), start + direction * (offset + width / 2)];
}

function graphAxisParts(start, end, gap) {
    if (!gap) return [[start, end]];
    var direction = end >= start ? 1 : -1;
    var low = Math.min(gap[0], gap[1]);
    var high = Math.max(gap[0], gap[1]);
    var pieces = [], a = Math.min(start, end), b = Math.max(start, end);
    if (a < Math.min(b, low)) pieces.push([a, Math.min(b, low)]);
    if (Math.max(a, high) < b) pieces.push([Math.max(a, high), b]);
    if (direction < 0) {
        pieces.reverse();
        for (var i = 0; i < pieces.length; i++) pieces[i].reverse();
    }
    return pieces;
}

function graphBreakMark(value, across, alongX) {
    function point(a, b) { return alongX ? [a, b] : [b, a]; }
    var start = point(value - 0.7, across - 3), end = point(value + 0.7, across + 3);
    return [{a:start, l:start, r:point(value + 2.25, across - 1.45)},
            {a:end, l:point(value - 2.25, across + 1.45), r:end}];
}

    function makeAxisTicksEngine() {
        var api = {label: "축", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "AxisTickMarks/settings";
            // 화살촉 모양 4종류(tools/arrowheads.json과 같은 순서). 작살형(평가원식)이 1번이다
            var HEAD_SHAPES = ["삼각형", "꺾쇠 (열린 V)", "제비꼬리", "작살형 (평가원식)"];
            // 화살촉 4종류: 일러스트레이터 화살촉을 선 두께 1pt·100%로 확장해 잰 외곽(tools/arrowheads.json과 같은 데이터). 끝이 원점, 뒤쪽이 +y, 가로는 방향의 직각. 단위 pt.
            // 순서는 모양 목록(삼각형, 꺾쇠, 제비꼬리, 작살형)과 같다. length는 끝에서 가장 먼 점, lineEnd는 선이 머리 속에서 끝나는 끝에서의 거리다
            var HEAD_CATALOG = [
                {length: 8.6, lineEnd: 7.7, poly: [[0, 0], [4.95, 8.6], [-4.95, 8.6]]},
                {length: 8, lineEnd: 0.8, poly: [[0, 0], [4.8, 7.3], [4.84, 7.6], [4.8, 8], [4.45, 8], [4.1, 7.8], [0, 1.3], [-4.1, 7.8], [-4.45, 8], [-4.8, 8], [-4.84, 7.6], [-4.8, 7.3]]},
                {length: 9.9, lineEnd: 7, poly: [[0, 0], [4.1, 9.9], [0, 7.6], [-4.1, 9.9]]},
                {length: 12.1, lineEnd: 9, poly: [[0, 0], [1.4, 6.1], [3.7, 12], [0, 9.9], [-3.7, 12], [-1.4, 6.1]]}
            ];
            var HEAD_SCALE_RANGE = [30, 300];
            var headShape = 3;
            var breaks = [0, 0, 0];   // 가로, 세로(왼쪽), 오른쪽 Y축
            var BREAK_WIDTH_MM = {initial: 1.13, min: 0.5, max: 10};
            var breakWidth = BREAK_WIDTH_MM.initial;
            var headScale = 100;

            var doc = app.activeDocument;
            var sel = doc.selection;

            // 선택이 없으면 마지막에 쓴 틀(없으면 기본 크기)을 대지 가운데에 놓는다
            var FRAME_KEY = PREF_KEY + "/frame";
            var DEFAULT_FRAME_MM = {w: 80, h: 60};
            var rect = null;
            if (!noSelection) {
                rect = sel[0];
                if (rect.typename !== "PathItem") return "PathItem(사각형)을 선택해주세요.";
            }

            // 단위·스타일 상수
            var mmToPt = 2.834645669;
            var tickLength = 1.0 * mmToPt;
            var tickWeight = 0.4;
            var gridWeight = 0.3;
            var gridDashPattern = [2, 1];
            var axisWeight = 0.4;
            var arrowMargin = 3.0 * mmToPt;

            // 사각형 좌표 (원본은 미리보기 동안 숨겼다가 확정 시 삭제)
            var bounds;
            if (rect !== null) {
                bounds = rect.geometricBounds;
            } else {
                var frame = loadFrame(FRAME_KEY, DEFAULT_FRAME_MM.w, DEFAULT_FRAME_MM.h);
                var boardCenter = artboardCenter();
                bounds = [boardCenter[0] - frame.w * mmToPt / 2, boardCenter[1] + frame.h * mmToPt / 2,
                    boardCenter[0] + frame.w * mmToPt / 2, boardCenter[1] - frame.h * mmToPt / 2];
            }
            var leftX = bounds[0];
            var topY = bounds[1];
            var rightX = bounds[2];
            var bottomY = bounds[3];
            var originX = leftX;
            var originY = bottomY;
            var rectWasHidden = rect !== null && rect.hidden;

            var blackColor = new CMYKColor();
            blackColor.cyan = 0;
            blackColor.magenta = 0;
            blackColor.yellow = 0;
            blackColor.black = 100;

            var gridColor = new CMYKColor();
            gridColor.cyan = 0;
            gridColor.magenta = 0;
            gridColor.yellow = 0;
            gridColor.black = 80;

            var tickFont = app.textFonts.getByName("GSMediumB1");
            var legendFont = getFont("SpoqaHanSansNeo-Regular");
            var mathFont = getFont("HancomEQN") || getFont("HancomEQN-Regular");

            // readOptions()가 채우는 옵션 값들
            var xCount = 5, yCount = 5;
            var xStart = 1, xStep = 1, yStart = 1, yStep = 1;
            var xLabelOffset = 0, yLabelOffset = 0;
            var useLegend = true, useZero = true, useArrow = true;
            var useBox = false, useXGrid = false, useYGrid = false;
            var useRight = false, useRightGrid = false, useRightZero = true;
            var rightCount = 5, rightStart = 1, rightStep = 1, rightLabelOffset = 0, rightLegendText = "";
            var legendAtCenter = false;
            var xLegendText = "", yLegendText = "";
            var legendGap = 1 * mmToPt;

            var POSITION_LIMIT_MM = 100;
            var OFFSET_STEP_MM = 0.1;
            var offsetXmm = 0;
            var offsetYmm = 0;

            var previewEnabled = true;
            var previewGroup = null;

            // -------------------------------------------------------
            // ScriptUI 다이얼로그
            // -------------------------------------------------------
            var dlg = page;

            var shapeGroup = dlg.add("group");
            shapeGroup.add("statictext", undefined, "형태:");
            var axisShapeRadio = shapeGroup.add("radiobutton", undefined, "축 2개 (L자 + 화살촉)");
            var boxShapeRadio = shapeGroup.add("radiobutton", undefined, "사각형 유지");
            var rightAxisCheck = shapeGroup.add("checkbox", undefined, "Y축 2개");
            rightAxisCheck.helpTip = "오른쪽 끝에 Y축을 하나 더 세운다(사각형은 오른쪽 변이 Y축이 된다). 옵션은 '오른쪽 Y축' 패널에서 왼쪽과 따로 정한다";
            axisShapeRadio.value = true;

            // 0 = 그 축에 눈금 없음
            var TICK_COUNT_OPTIONS = [0, 2, 3, 4, 5, 6, 7, 8];

            dlg.add("statictext", undefined, "Y축(왼쪽) 눈금 갯수:");
            var yGroup = dlg.add("group");
            var yBtns = [];
            for (var m = 0; m < TICK_COUNT_OPTIONS.length; m++) {
                var btn2 = yGroup.add("radiobutton", undefined, String(TICK_COUNT_OPTIONS[m]));
                if (TICK_COUNT_OPTIONS[m] === 5) btn2.value = true;
                yBtns.push(btn2);
            }

            var yValueGroup = dlg.add("group");
            yValueGroup.add("statictext", undefined, "Y축 시작 숫자:");
            var yStartInput = yValueGroup.add("edittext", undefined, "1");
            yStartInput.characters = 6;
            yValueGroup.add("statictext", undefined, "간격:");
            var yStepInput = yValueGroup.add("edittext", undefined, "1");
            yStepInput.characters = 6;

            var yOffsetGroup = dlg.add("group");
            yOffsetGroup.add("statictext", undefined, "Y축과 숫자 간격:");
            var yOffsetHalfBtn = yOffsetGroup.add("radiobutton", undefined, "0.5mm");
            var yOffsetOneBtn = yOffsetGroup.add("radiobutton", undefined, "1mm");
            yOffsetOneBtn.value = true;

            dlg.add("statictext", undefined, "X축(아래쪽) 눈금 갯수:");
            var xGroup = dlg.add("group");
            var xBtns = [];
            for (var n = 0; n < TICK_COUNT_OPTIONS.length; n++) {
                var btn = xGroup.add("radiobutton", undefined, String(TICK_COUNT_OPTIONS[n]));
                if (TICK_COUNT_OPTIONS[n] === 5) btn.value = true;
                xBtns.push(btn);
            }

            var xValueGroup = dlg.add("group");
            xValueGroup.add("statictext", undefined, "X축 시작 숫자:");
            var xStartInput = xValueGroup.add("edittext", undefined, "1");
            xStartInput.characters = 6;
            xValueGroup.add("statictext", undefined, "간격:");
            var xStepInput = xValueGroup.add("edittext", undefined, "1");
            xStepInput.characters = 6;

            var xOffsetGroup = dlg.add("group");
            xOffsetGroup.add("statictext", undefined, "X축과 숫자 간격:");
            var xOffsetHalfBtn = xOffsetGroup.add("radiobutton", undefined, "0.5mm");
            var xOffsetOneBtn = xOffsetGroup.add("radiobutton", undefined, "1mm");
            xOffsetOneBtn.value = true;

            var gridGroupRow = dlg.add("group");
            gridGroupRow.add("statictext", undefined, "보조선:");
            var xGridCheck = gridGroupRow.add("checkbox", undefined, "X축 보조선");
            var yGridCheck = gridGroupRow.add("checkbox", undefined, "Y축 보조선");

            var legendPanel = dlg.add("panel", undefined, "축 범례");
            legendPanel.orientation = "column";
            legendPanel.alignChildren = "left";
            legendPanel.margins = 10;

            var legendCheck = legendPanel.add("checkbox", undefined, "축 범례 넣기");
            legendCheck.value = true;

            var legendTextGroup = legendPanel.add("group");
            legendTextGroup.add("statictext", undefined, "X축:");
            var xLegendInput = legendTextGroup.add("edittext", undefined, "시간");
            xLegendInput.characters = 8;
            legendTextGroup.add("statictext", undefined, "Y축:");
            var yLegendInput = legendTextGroup.add("edittext", undefined, "거리");
            yLegendInput.characters = 8;

            var legendPosGroup = legendPanel.add("group");
            legendPosGroup.add("statictext", undefined, "범례 위치:");
            var legendEndRadio = legendPosGroup.add("radiobutton", undefined, "끝");
            var legendCenterRadio = legendPosGroup.add("radiobutton", undefined, "중앙");
            legendEndRadio.value = true;

            var legendGapGroup = legendPanel.add("group");
            legendGapGroup.alignChildren = ["left", "center"];
            legendGapGroup.add("statictext", undefined, "숫자와 범례 간격 (mm):");
            var legendGapInput = legendGapGroup.add("edittext", undefined, "1");
            legendGapInput.characters = 6;
            legendGapInput.justify = "center";
            var legendGapSlider = legendGapGroup.add("scrollbar", undefined, 1, 0, 10);
            legendGapSlider.preferredSize.width = 196;
            legendGapSlider.stepdelta = 0.1;
            legendGapSlider.jumpdelta = 1;
            var legendGapReset = legendGapGroup.add("button", undefined, "R");
            legendGapReset.preferredSize.width = 34;
            legendGapReset.helpTip = "처음 값으로 되돌리기";
            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var legendGapInitial = legendGapInput.text;

            var zeroCheck = legendPanel.add("checkbox", undefined, "원점에 0 넣기 (대각선 2mm)");
            zeroCheck.value = true;

            var arrowCheck = legendPanel.add("checkbox", undefined, "축 양 끝에 화살촉 넣기");
            arrowCheck.value = true;
            arrowCheck.helpTip = "축의 두 끝에 화살촉 도형을 넣는다";

            var headShapeGroup = legendPanel.add("group");
            headShapeGroup.alignChildren = ["left", "center"];
            headShapeGroup.add("statictext", undefined, "화살촉 종류:");
            var headShapeList = headShapeGroup.add("dropdownlist", undefined, [HEAD_SHAPES[3], HEAD_SHAPES[2], HEAD_SHAPES[0], HEAD_SHAPES[1]]);
            headShapeList.selection = [2, 3, 1, 0][headShape];
            headShapeList.helpTip = "화살촉 모양. 작살형이 평가원식(기본). 측정한 일러스트레이터 화살촉 모양을 그린다";
            headShapeList.onChange = function() {
                if (!headShapeList.selection) return;
                headShape = [3, 2, 0, 1][headShapeList.selection.index];
            };

            var headScaleGroup = legendPanel.add("group");
            headScaleGroup.alignChildren = ["left", "center"];
            headScaleGroup.add("statictext", undefined, "화살촉 크기 (%):");
            var headScaleInput = headScaleGroup.add("edittext", undefined, String(headScale));
            headScaleInput.characters = 6;
            headScaleInput.justify = "center";
            var headScaleSlider = headScaleGroup.add("scrollbar", undefined, headScale, HEAD_SCALE_RANGE[0], HEAD_SCALE_RANGE[1]);
            headScaleSlider.preferredSize.width = 196;
            headScaleSlider.stepdelta = 5;
            headScaleSlider.jumpdelta = 50;
            var headScaleReset = headScaleGroup.add("button", undefined, "R");
            headScaleReset.preferredSize.width = 34;
            headScaleReset.helpTip = "처음 값으로 되돌리기";
            function commitHeadScale(value) {
                if (value === null || !isFinite(value)) value = headScale;
                // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
                var headStep = barStep(headScaleSlider, 5);
                value = Math.round(Math.round(value / headStep) * headStep * 1000) / 1000;
                if (value < HEAD_SCALE_RANGE[0]) value = HEAD_SCALE_RANGE[0];
                if (value > HEAD_SCALE_RANGE[1]) value = HEAD_SCALE_RANGE[1];
                headScale = value;
                headScaleInput.text = String(value);
                try { headScaleSlider.value = value; } catch (e) {}
            }
            headScaleSlider.onChanging = function() { commitHeadScale(headScaleSlider.value); };
            headScaleSlider.onChange = function() { commitHeadScale(headScaleSlider.value); };
            headScaleInput.onChange = function() { commitHeadScale(parseNumber(headScaleInput.text)); };
            headScaleReset.onClick = function() { commitHeadScale(100); };

            var breakPanel = dlg.add("panel", undefined, "축 생략");
            breakPanel.alignChildren = "left";
            function addBreakInput(parent, label, index) {
                var row = parent.add("group");
                row.add("statictext", undefined, label);
                var input = row.add("edittext", undefined, "0"); input.characters = 4;
                var slider = row.add("scrollbar", undefined, 0, 0, 90); slider.preferredSize.width = 118;
                input.helpTip = slider.helpTip = "원점으로부터의 위치(%). 0이면 생략 안 함.";
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";
                function set(value) {
                    breaks[index] = Math.round(Math.max(0, Math.min(90, value || 0)));
                    input.text = String(breaks[index]); slider.value = breaks[index];
                }
                input.onChange = function() { set(parseNumber(input.text)); updatePreview(); };
                slider.onChanging = slider.onChange = function() { set(slider.value); updatePreview(); };
                reset.onClick = function() { set(0); updatePreview(); };
                return set;
            }
            var setXBreak = addBreakInput(breakPanel, "가로", 0), setYBreak = addBreakInput(breakPanel, "세로", 1);
            // 폭은 모든 축이 같이 쓴다
            var breakWidthRow = breakPanel.add("group");
            breakWidthRow.add("statictext", undefined, "폭");
            var breakWidthInput = breakWidthRow.add("edittext", undefined, String(breakWidth));
            breakWidthInput.characters = 4;
            var breakWidthSlider = breakWidthRow.add("scrollbar", undefined, breakWidth, BREAK_WIDTH_MM.min, BREAK_WIDTH_MM.max);
            breakWidthSlider.preferredSize.width = 118;
            breakWidthSlider.stepdelta = 0.1;
            breakWidthSlider.jumpdelta = 1;
            breakWidthInput.helpTip = breakWidthSlider.helpTip = "생략 표시의 폭(mm): 물결 두 개 사이의 간격. 모든 축에 똑같이 적용하고, 축 길이의 절반까지 넓어진다.";
            var breakWidthReset = breakWidthRow.add("button", undefined, "R");
            breakWidthReset.preferredSize.width = 34;
            breakWidthReset.helpTip = "처음 값으로 되돌리기";
            function setBreakWidth(value) {
                if (value === null || !isFinite(value)) value = breakWidth;
                value = Math.max(BREAK_WIDTH_MM.min, Math.min(BREAK_WIDTH_MM.max, value));
                breakWidth = Math.round(value * 100) / 100;
                breakWidthInput.text = String(breakWidth);
                breakWidthSlider.value = breakWidth;
            }
            breakWidthInput.onChange = function() { setBreakWidth(parseNumber(breakWidthInput.text)); updatePreview(); };
            breakWidthSlider.onChanging = breakWidthSlider.onChange = function() {
                var step = barStep(breakWidthSlider, 0.1);
                setBreakWidth(Math.round(breakWidthSlider.value / step) * step);
                updatePreview();
            };
            breakWidthReset.onClick = function() { setBreakWidth(BREAK_WIDTH_MM.initial); updatePreview(); };

            var rightPanel = dlg.add("panel", undefined, "오른쪽 Y축");
            rightPanel.alignChildren = "left";
            var rightCountGroup = rightPanel.add("group");
            var rightBtns = [];
            for (var r = 0; r < TICK_COUNT_OPTIONS.length; r++) {
                var rightBtn = rightCountGroup.add("radiobutton", undefined, String(TICK_COUNT_OPTIONS[r]));
                rightBtn.helpTip = "오른쪽 Y축의 눈금 갯수. 0이면 눈금 없음";
                rightBtn.value = TICK_COUNT_OPTIONS[r] === 5;
                rightBtns.push(rightBtn);
            }
            var rightValueGroup = rightPanel.add("group");
            rightValueGroup.add("statictext", undefined, "시작 숫자");
            var rightStartInput = rightValueGroup.add("edittext", undefined, "1");
            rightStartInput.characters = 6;
            rightValueGroup.add("statictext", undefined, "간격");
            var rightStepInput = rightValueGroup.add("edittext", undefined, "1");
            rightStepInput.characters = 6;
            var rightOffsetGroup = rightPanel.add("group");
            rightOffsetGroup.add("statictext", undefined, "축과 숫자 간격");
            var rightOffsetHalfBtn = rightOffsetGroup.add("radiobutton", undefined, "0.5mm");
            var rightOffsetOneBtn = rightOffsetGroup.add("radiobutton", undefined, "1mm");
            rightOffsetOneBtn.value = true;
            var rightLegendGroup = rightPanel.add("group");
            rightLegendGroup.add("statictext", undefined, "범례");
            var rightLegendInput = rightLegendGroup.add("edittext", undefined, "속력");
            rightLegendInput.characters = 8;
            var rightGridCheck = rightLegendGroup.add("checkbox", undefined, "보조선");
            var rightZeroCheck = rightLegendGroup.add("checkbox", undefined, "0 넣기");
            rightZeroCheck.value = true;
            rightZeroCheck.helpTip = "오른쪽 Y축 맨 아래(X축 높이)에 0을 넣는다";
            var setRightBreak = addBreakInput(rightPanel, "축 생략", 2);

            var positionPanel = dlg.add("panel", undefined, "위치");
            positionPanel.orientation = "column";
            positionPanel.alignChildren = "left";
            var offsetXControls = addOffsetControls(positionPanel, "가로", offsetXmm);
            var offsetYControls = addOffsetControls(positionPanel, "세로", offsetYmm);


            function updateArrowEnabled() {
                // 사각형 유지 모드에서는 축 끝이 없어 화살표를 붙일 수 없다
                arrowCheck.enabled = !boxShapeRadio.value;
                rightPanel.enabled = rightAxisCheck.value;
                headShapeList.enabled = arrowCheck.enabled;
                headScaleInput.enabled = arrowCheck.enabled;
                headScaleSlider.enabled = arrowCheck.enabled;
                headScaleReset.enabled = arrowCheck.enabled;
            }

            // 모든 컨트롤 변경 시 미리보기 갱신
            function onOptionChanged() {
                updateArrowEnabled();
                updatePreview();
            }

            axisShapeRadio.onClick = onOptionChanged;
            boxShapeRadio.onClick = onOptionChanged;
            rightAxisCheck.onClick = onOptionChanged;
            for (var rb = 0; rb < yBtns.length; rb++) {
                yBtns[rb].onClick = updatePreview;
                xBtns[rb].onClick = updatePreview;
                rightBtns[rb].onClick = updatePreview;
            }
            rightStartInput.onChanging = updatePreview;
            rightStepInput.onChanging = updatePreview;
            rightOffsetHalfBtn.onClick = updatePreview;
            rightOffsetOneBtn.onClick = updatePreview;
            rightLegendInput.onChanging = updatePreview;
            rightGridCheck.onClick = updatePreview;
            rightZeroCheck.onClick = updatePreview;
            yStartInput.onChanging = updatePreview;
            yStepInput.onChanging = updatePreview;
            xStartInput.onChanging = updatePreview;
            xStepInput.onChanging = updatePreview;
            yOffsetHalfBtn.onClick = updatePreview;
            yOffsetOneBtn.onClick = updatePreview;
            xOffsetHalfBtn.onClick = updatePreview;
            xOffsetOneBtn.onClick = updatePreview;
            xGridCheck.onClick = updatePreview;
            yGridCheck.onClick = updatePreview;
            legendCheck.onClick = updatePreview;
            xLegendInput.onChanging = updatePreview;
            yLegendInput.onChanging = updatePreview;
            legendEndRadio.onClick = updatePreview;
            legendCenterRadio.onClick = updatePreview;
            legendGapInput.onChanging = updatePreview;
            // 스크롤바는 0.1 격자에 맞춰 움직이고, 입력창 값은 스크롤바에 되돌려 준다
            legendGapSlider.onChanging = function() {
                legendGapInput.text = String(Math.round(legendGapSlider.value * 10) / 10);
                updatePreview();
            };
            legendGapInput.onChange = function() {
                var value = parseNumber(legendGapInput.text);
                if (value !== null) legendGapSlider.value = Math.max(0, Math.min(10, value));
            };
            legendGapReset.onClick = function() {
                legendGapInput.text = legendGapInitial;
                legendGapInput.onChange();
                updatePreview();
            };
            zeroCheck.onClick = updatePreview;
            arrowCheck.onClick = updatePreview;
            // 위치는 도형을 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindOffsetControls(offsetXControls, true);
            bindOffsetControls(offsetYControls, false);
            // 탭 호스트가 부르는 훅. 이 탭이 켜져 있는 동안만 원본 사각형을 숨긴다
            api.setPreview = function(on) {
                previewEnabled = on;
                if (rect !== null) {
                    rect.hidden = true;
                    rect.selected = false;
                }
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                if (rect !== null) {
                    rect.hidden = rectWasHidden;
                    rect.selected = true;
                }
            };
            api.commit = function() {
                if (!readOptions(true)) return false;
                saveSettings();
                clearPreview();
                var finalGroup = drawAxisTicks(true);
                moveItem(finalGroup, offsetXmm * mmToPt, offsetYmm * mmToPt);
                if (rect !== null) {
                    saveFrame(FRAME_KEY, (rightX - leftX) / mmToPt, (topY - bottomY) / mmToPt);
                    rect.remove();
                }
                doc.selection = null;
                finalGroup.selected = true;
                return true;
            };

            applySettings();
            updateArrowEnabled();

            // -------------------------------------------------------
            // 옵션 읽기
            // -------------------------------------------------------
            function readOptions(showAlert) {
                var values = [
                    parseNumber(xStartInput.text),
                    parseNumber(xStepInput.text),
                    parseNumber(yStartInput.text),
                    parseNumber(yStepInput.text)
                ];
                if (rightAxisCheck.value) values.push(parseNumber(rightStartInput.text), parseNumber(rightStepInput.text));
                for (var v = 0; v < values.length; v++) {
                    if (values[v] === null) {
                        if (showAlert) alert("시작 숫자와 간격을 숫자로 입력해주세요.");
                        return false;
                    }
                }
                var gapValue = parseNumber(legendGapInput.text);
                if (legendCheck.value && gapValue === null) {
                    if (showAlert) alert("숫자와 범례 간격을 숫자로 입력해주세요.");
                    return false;
                }

                xStart = values[0];
                xStep = values[1];
                yStart = values[2];
                yStep = values[3];
                xCount = getSelectedCount(xBtns);
                yCount = getSelectedCount(yBtns);
                yLabelOffset = (yOffsetHalfBtn.value ? 0.5 : 1.0) * mmToPt;
                xLabelOffset = (xOffsetHalfBtn.value ? 0.5 : 1.0) * mmToPt;
                useLegend = legendCheck.value;
                useZero = zeroCheck.value;
                xLegendText = xLegendInput.text;
                yLegendText = yLegendInput.text;
                legendGap = (gapValue === null ? 1 : gapValue) * mmToPt;
                useBox = boxShapeRadio.value;
                useXGrid = xGridCheck.value;
                useYGrid = yGridCheck.value;
                useArrow = arrowCheck.value && !useBox;
                legendAtCenter = legendCenterRadio.value;
                useRight = rightAxisCheck.value;
                if (useRight) {
                    rightStart = values[4];
                    rightStep = values[5];
                }
                rightCount = getSelectedCount(rightBtns);
                rightLabelOffset = (rightOffsetHalfBtn.value ? 0.5 : 1.0) * mmToPt;
                rightLegendText = rightLegendInput.text;
                useRightGrid = rightGridCheck.value;
                useRightZero = rightZeroCheck.value;
                return true;
            }

            // -------------------------------------------------------
            // 미리보기
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                if (!previewEnabled) {
                    app.redraw();
                    return;
                }
                if (!readOptions(false)) {
                    app.redraw();
                    return;
                }
                previewGroup = drawAxisTicks(false);
                moveItem(previewGroup, offsetXmm * mmToPt, offsetYmm * mmToPt);
                previewGroup.name = "AxisTickMarks Preview";
                app.redraw();
            }

            // 위치 행: 라벨 · 입력칸 · 단위 · 화살표 버튼 · 슬라이더
            function addOffsetControls(parent, label, value) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label + " (mm):").preferredSize.width = 70;
                var input = row.add("edittext", undefined, formatOffset(value));
                input.characters = 6;
                input.justify = "center";
                var slider = row.add("scrollbar", undefined, value,
                    -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                slider.stepdelta = OFFSET_STEP_MM;
                slider.jumpdelta = OFFSET_STEP_MM * 10;
                slider.preferredSize.width = 196;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";
                // addOffsetControls는 저장값을 덮기 전에 불리므로 value가 처음 값이다
                return {input: input, slider: slider, reset: reset, initial: value};
            }

            // 값이 바뀌면 도형을 다시 만들지 않고 미리보기 그룹만 옮긴다
            function bindOffsetControls(controls, isX) {
                function current() { return isX ? offsetXmm : offsetYmm; }
                function commit(value) {
                    if (value === null || !isFinite(value)) return;
                    // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
                    var offsetStep = barStep(controls.slider, OFFSET_STEP_MM);
                    value = Math.round(value / offsetStep) * offsetStep;
                    if (value < -POSITION_LIMIT_MM) value = -POSITION_LIMIT_MM;
                    if (value > POSITION_LIMIT_MM) value = POSITION_LIMIT_MM;
                    var delta = (value - current()) * mmToPt;
                    if (isX) offsetXmm = value;
                    else offsetYmm = value;
                    controls.input.text = formatOffset(value, offsetStep);
                    try { controls.slider.value = value; } catch (e) {}
                    if (delta === 0 || previewGroup === null) return;
                    moveItem(previewGroup, isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(controls.initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? current() : value);
                };
            }

            function setOffsetValue(controls, isX, value) {
                if (value === null || !isFinite(value)) return;
                if (Math.abs(value) > POSITION_LIMIT_MM) return;
                if (isX) offsetXmm = value;
                else offsetYmm = value;
                controls.input.text = formatOffset(value);
                try { controls.slider.value = value; } catch (e) {}
            }

            function formatOffset(value, step) {
                var factor = Math.pow(10, stepDecimals(step, 1));
                return String(Math.round(value * factor) / factor);
            }

            function moveItem(item, deltaX, deltaY) {
                if (item === null || (deltaX === 0 && deltaY === 0)) return;
                try { item.translate(deltaX, deltaY); } catch (e) {}
            }

            function clearPreview() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch (e) {}
                previewGroup = null;
            }

            // -------------------------------------------------------
            // 그리기. isFinal이 아니면 느린 액션(파선 정렬, 화살표)은 생략한다.
            // -------------------------------------------------------
            function drawAxisTicks(isFinal) {
                var group = doc.groupItems.add();
                group.name = "AxisTickMarks";

                var xLabelLowest = null;
                var yLabelLeftmost = null;
                var rightLabelRightmost = null;

                // 축: L자(위쪽 끝 → 원점 → 오른쪽 끝) 또는 사각형 상자
                var xGap = useBox ? null : graphAxisGap(originX, rightX, breaks[0], breakWidth);
                var yGap = useBox ? null : graphAxisGap(originY, topY, breaks[1], breakWidth);
                var rightGap = useRight && !useBox ? graphAxisGap(originY, topY, breaks[2], breakWidth) : null;
                var axis = group.pathItems.add();
                if (useBox) {
                    axis.setEntirePath([
                        [originX, topY],
                        [originX, originY],
                        [rightX, originY],
                        [rightX, topY]
                    ]);
                    axis.closed = true;
                } else {
                    axis.setEntirePath([
                        [originX, topY],
                        [originX, originY],
                        [rightX, originY]
                    ]);
                }
                axis.stroked = true;
                axis.strokeColor = blackColor;
                axis.strokeWidth = axisWeight;
                axis.filled = false;

                function line(parent, points, color, width, dashes) {
                    var item = parent.pathItems.add();
                    item.setEntirePath(points); item.stroked = true; item.filled = false;
                    item.strokeColor = color; item.strokeWidth = width;
                    if (dashes) item.strokeDashes = dashes;
                    return item;
                }

                function splitAxis(horizontal, base, tip, cross, gap) {
                    var segments = graphAxisParts(base, tip, gap);
                    function point(a) { return horizontal ? [a, cross] : [cross, a]; }
                    var headRoom = useArrow ? headBack(headShape, axisWeight, headScale) : 0;
                    for (var s = 0; s < segments.length; s++) {
                        var terminal = s === segments.length - 1;
                        var a = segments[s][0], b = segments[s][1];
                        if (terminal) b = Math.max(a, b - headRoom);
                        if (a !== b) line(group, [point(a), point(b)], blackColor, axisWeight);
                    }
                    if (useArrow) addHeadShape(group, headShape, point(tip), horizontal ? [1,0] : [0,1], axisWeight, headScale, blackColor);
                    if (!gap) return;
                    for (var i = 0; i < 2; i++) {
                        var mark = graphBreakMark(gap[i], cross, horizontal);
                        var wave = line(group, [mark[0].a, mark[1].a], blackColor, axisWeight);
                        wave.pathPoints[0].rightDirection = mark[0].r;
                        wave.pathPoints[1].leftDirection = mark[1].l;
                    }
                }
                if (xGap || yGap) {
                    axis.remove();
                    splitAxis(true, originX, rightX, originY, xGap);
                    splitAxis(false, originY, topY, originX, yGap);
                }
                // 오른쪽 Y축: X축 화살촉 끝이 닿는 자리에 세운다. 사각형은 오른쪽 변이 그대로 Y축이다
                if (useRight && !useBox) splitAxis(false, originY, topY, rightX, rightGap);

                // 보조선: 80K 파선. 눈금 위치를 따라 반대쪽 끝까지 긋는다
                var gridLineGroup = group.groupItems.add();
                gridLineGroup.name = "Grid Lines";

                var gridHeights = [];
                function addGridLine(x1, y1, x2, y2) {
                    var horizontal = y1 === y2;
                    var pieces = horizontal ? graphAxisParts(x1, x2, xGap) : graphAxisParts(y1, y2, yGap);
                    if (horizontal) {
                        // 두 Y축의 눈금 높이가 같으면 한 번만 긋는다
                        for (var h = 0; h < gridHeights.length; h++) if (Math.abs(gridHeights[h] - y1) < 0.01) return;
                        gridHeights.push(y1);
                    } else if (rightGap) {
                        var cut = [];
                        for (var c = 0; c < pieces.length; c++) cut = cut.concat(graphAxisParts(pieces[c][0], pieces[c][1], rightGap));
                        pieces = cut;
                    }
                    for (var i = 0; i < pieces.length; i++) {
                        var a = pieces[i][0], b = pieces[i][1];
                        line(gridLineGroup, horizontal ? [[a,y1],[b,y1]] : [[x1,a],[x1,b]], gridColor, gridWeight, gridDashPattern);
                    }
                }

                // 눈금 간격: 상자 모드는 화살표 여백이 필요 없어 모서리까지 편다
                var endMargin = useBox ? 0 : arrowMargin;
                var xSpacing = xCount > 0 ? (rightX - endMargin - originX) / xCount : 0;

                // 텍스트 아웃라인 기준 배치 함수
                function createAlignedLabel(text, anchorX, anchorY, alignMode) {
                    var tf = doc.textFrames.add();
                    tf.contents = text;
                    tf.textRange.characterAttributes.size = 8;
                    tf.textRange.characterAttributes.textFont = tickFont;
                    tf.textRange.characterAttributes.fillColor = blackColor;
                    tf.top = anchorY;
                    tf.left = anchorX;

                    var gb = glyphBounds(tf);
                    var glyphTop = gb[1];
                    var glyphRight = gb[2];
                    var glyphCenterX = (gb[0] + gb[2]) / 2;
                    var glyphCenterY = (gb[1] + gb[3]) / 2;

                    // 음수(-2)는 빼기 기호를 빼고 숫자 가운데를 눈금에 맞춘다(평가원 그림). 숫자는 오른쪽 끝이 같으므로 빼기를 지운 사본의 너비만 잰다
                    if (alignMode === "bottom" && /^[\-\u2212][0-9.]/.test(text)) {
                        var digits = tf.duplicate();
                        digits.textRange.characters[0].remove();
                        var db = glyphBounds(digits);
                        digits.remove();
                        glyphCenterX = glyphRight - (db[2] - db[0]) / 2;
                    }

                    if (alignMode === "bottom") {
                        tf.top = tf.top + (anchorY - xLabelOffset - glyphTop);
                        tf.left = tf.left + (anchorX - glyphCenterX);
                        var placedBottom = anchorY - xLabelOffset - (glyphTop - gb[3]);
                        if (xLabelLowest === null || placedBottom < xLabelLowest) xLabelLowest = placedBottom;
                    } else if (alignMode === "left") {
                        tf.left = tf.left + (anchorX - yLabelOffset - glyphRight);
                        tf.top = tf.top + (anchorY - glyphCenterY);
                        var placedLeft = anchorX - yLabelOffset - (glyphRight - gb[0]);
                        if (yLabelLeftmost === null || placedLeft < yLabelLeftmost) yLabelLeftmost = placedLeft;
                    } else if (alignMode === "right") {
                        // 사각형은 X축 마지막 숫자가 오른쪽 모서리 아래에 온다. 오른쪽 0이 닿지 않게 그 숫자에서 0.5mm 위로 띄운다
                        if (useBox && xCount > 0) {
                            anchorY = Math.max(anchorY, originY - xLabelOffset + 0.5 * mmToPt + (glyphTop - gb[3]) / 2);
                        }
                        tf.left = tf.left + (anchorX + rightLabelOffset - gb[0]);
                        tf.top = tf.top + (anchorY - glyphCenterY);
                        var placedRight = anchorX + rightLabelOffset + (glyphRight - gb[0]);
                        if (rightLabelRightmost === null || placedRight > rightLabelRightmost) rightLabelRightmost = placedRight;
                    }

                    tf.move(group, ElementPlacement.PLACEATEND);
                }

                function createLegendText(text, font, vertical) {
                    var tf = doc.textFrames.add();
                    tf.contents = text;
                    if (vertical) tf.orientation = TextOrientation.VERTICAL;
                    var attr = tf.textRange.characterAttributes;
                    if (font !== null) attr.textFont = font;
                    attr.size = 8;
                    attr.fillColor = blackColor;
                    return tf;
                }

                // 온도 단위는 °C로 쳐도 ℃ 한 글자로, 각도의 도(°)는 GSMediumB1의 ˘ 글리프로 넣는다.
                // HancomEQN의 Ω·μ는 기울어진 변수 모양이라 단위(kΩ, μm)는 곧은 옴 기호·마이크로 기호로 바꾼다
                function legendGlyphs(text) {
                    return text.replace(/[°˘]C/g, "℃").replace(/[°˘]F/g, "℉").replace(/°/g, "˘")
                        .replace(/\u03A9/g, "\u2126").replace(/\u03BC([A-Za-z])/g, "\u00B5$1");
                }

                // 범례의 from~to 글자 서체: 한글은 그대로 두고 영문·숫자·기호는 GSMediumB1, 온도 단위 ℃와 ASCII 밖의 기호(² Ω · ±)는 HancomEQN
                // (GSMediumB1은 ASCII 밖의 자리에 첨자가 들어 있다: ·는 위 첨자 9, µ는 아래 첨자 m).
                // GSMediumB1은 기준선을 0.5pt 올려 옆 글자와 높이를 맞춘다. 세로로 선 글자(flat이 아님)는 옆으로 밀리므로 올리지 않는다
                function setLegendFonts(tf, from, to, flat) {
                    var text = tf.contents;
                    for (var i = from; i < to; i++) {
                        var ch = text.charAt(i);
                        var attrs = tf.textRange.characters[i].characterAttributes;
                        if (/[!-~˘]/.test(ch)) {
                            attrs.textFont = tickFont;
                            attrs.baselineShift = flat ? 0.5 : 0;
                        } else if (mathFont !== null && /[\u00A1-\u03FF\u2010-\u214F\u2190-\u22FF]/.test(ch)) {
                            attrs.textFont = mathFont;
                        }
                    }
                }

                // Y 범례(세로쓰기, ;는 세로줄 나눔)의 괄호: 한글 없는 단위 괄호 (℃)·(m/s)는 좌우 괄호째 가로 한 줄로 눕히고,
                // 한글이 든 괄호 (상댓값)은 세로쓰기 괄호 ︵ ︶로 바꾼다 (다른 스크립트의 legendRows와 같은 규칙)
                function createVerticalLegend(text) {
                    var title = legendGlyphs(text).replace(/;/g, "\r");
                    var unitPattern = /[（(][^（()）\r\u1100-\u11FF\u3130-\u318F\uAC00-\uD7A3]+[）)]/g;
                    var units = [], contents = "", from = 0, match;
                    function turnBrackets(part) { return part.replace(/[（(]/g, "︵").replace(/[）)]/g, "︶"); }
                    while ((match = unitPattern.exec(title)) !== null) {
                        contents += turnBrackets(title.substring(from, match.index)) + match[0];
                        from = match.index + match[0].length;
                        units.push([match.index, from]);
                    }
                    var tf = createLegendText(contents + turnBrackets(title.substring(from)), legendFont, true);
                    setLegendFonts(tf, 0, title.length, false);
                    var widest = 0;
                    for (var u = 0; u < units.length; u++) {
                        setLegendFonts(tf, units[u][0], units[u][1], true);
                        for (var k = units[u][0]; k < units[u][1]; k++) {
                            tf.textRange.characters[k].characterAttributes.baselineDirection = BaselineDirectionType.TateChuYoko;
                        }
                        if (title.indexOf("\r") < 0) continue;
                        var flat = createLegendText(title.substring(units[u][0], units[u][1]), legendFont, false);
                        setLegendFonts(flat, 0, units[u][1] - units[u][0], true);
                        var fb = glyphBounds(flat);
                        flat.remove();
                        widest = Math.max(widest, fb[2] - fb[0]);
                    }
                    // 세로줄이 여럿이면 눕힌 단위가 옆 줄을 덮지 않게 벌린다. 1.6은 글자 크기 8의 자동 행간(9.6)이 두는 틈이다
                    if (widest > 0) {
                        tf.textRange.characterAttributes.autoLeading = false;
                        tf.textRange.characterAttributes.leading = (widest + (units.length > 1 ? widest : 8)) / 2 + 1.6;
                    }
                    return tf;
                }

                // X축 눈금 (갯수 0이면 눈금 없는 축)
                for (var i = 0; xCount > 0 && i <= xCount; i++) {
                    var xPos = originX + xSpacing * i;
                    if (xGap && xPos >= xGap[0] - 3 && xPos <= xGap[1] + 3) continue;

                    var tick = group.pathItems.add();
                    tick.setEntirePath([[xPos, originY], [xPos, originY + tickLength]]);
                    tick.stroked = true;
                    tick.strokeColor = blackColor;
                    tick.strokeWidth = tickWeight;
                    tick.filled = false;

                    if (i > 0) {
                        if (useXGrid && xPos < rightX - 0.01) {
                            addGridLine(xPos, originY, xPos, topY);
                        }
                        createAlignedLabel(formatNumber(xStart + xStep * (i - 1)), xPos, originY, "bottom");
                    }
                }

                // Y축 눈금 (갯수 0이면 눈금 없는 축). 눈금은 그래프 안쪽, 숫자는 side("left"·"right") 쪽 바깥에 놓는다
                function drawYTicks(axisX, side, count, start, step, gap, useGrid) {
                    var spacing = count > 0 ? (topY - endMargin - originY) / count : 0;
                    for (var j = 0; count > 0 && j <= count; j++) {
                        var yPos = originY + spacing * j;
                        if (gap && yPos >= gap[0] - 3 && yPos <= gap[1] + 3) continue;

                        var tick2 = group.pathItems.add();
                        tick2.setEntirePath([[axisX, yPos], [axisX + (side === "left" ? tickLength : -tickLength), yPos]]);
                        tick2.stroked = true;
                        tick2.strokeColor = blackColor;
                        tick2.strokeWidth = tickWeight;
                        tick2.filled = false;

                        if (j > 0) {
                            if (useGrid && yPos < topY - 0.01) {
                                addGridLine(originX, yPos, rightX, yPos);
                            }
                            createAlignedLabel(formatNumber(start + step * (j - 1)), axisX, yPos, side);
                        }
                    }
                }
                drawYTicks(originX, "left", yCount, yStart, yStep, yGap, useYGrid);
                if (useRight) drawYTicks(rightX, "right", rightCount, rightStart, rightStep, rightGap, useRightGrid);

                // 축 범례: 숫자 라벨의 바깥 경계에서 지정한 간격만큼 더 바깥에 배치
                if (useLegend) {
                    var xLegendBase = (xLabelLowest === null) ? (originY - xLabelOffset) : xLabelLowest;
                    var yLegendBase = (yLabelLeftmost === null) ? (originX - yLabelOffset) : yLabelLeftmost;

                    if (xLegendText !== "") {
                        var xLegend = createLegendText(legendGlyphs(xLegendText), legendFont, false);
                        setLegendFonts(xLegend, 0, xLegend.contents.length, true);
                        var xb = glyphBounds(xLegend);
                        // 끝: X축 오른쪽 끝 정렬 / 중앙: 축 가운데 정렬. 숫자줄 아래로 간격만큼
                        var xLegendLeft = legendAtCenter
                            ? (originX + rightX) / 2 - (xb[2] - xb[0]) / 2
                            : rightX - (xb[2] - xb[0]);
                        moveGlyphTo(xLegend, xLegendLeft, xLegendBase - legendGap);
                        xLegend.move(group, ElementPlacement.PLACEATEND);
                    }

                    // side가 "left"면 base 왼쪽으로, "right"면 오른쪽으로 간격만큼 띄운다
                    function addYLegend(text, side, base) {
                        if (text === "") return;
                        var yLegend = createVerticalLegend(text);
                        var yb = glyphBounds(yLegend);
                        // 끝: Y축 위 끝 정렬 / 중앙: 축 가운데 정렬
                        var yLegendTop = legendAtCenter
                            ? (originY + topY) / 2 + (yb[1] - yb[3]) / 2
                            : topY;
                        moveGlyphTo(yLegend, side === "left" ? base - legendGap - (yb[2] - yb[0]) : base + legendGap, yLegendTop);
                        yLegend.move(group, ElementPlacement.PLACEATEND);
                    }
                    addYLegend(yLegendText, "left", yLegendBase);
                    if (useRight) addYLegend(rightLegendText, "right", rightLabelRightmost === null ? rightX + rightLabelOffset : rightLabelRightmost);
                }

                // 원점 0: 원점에서 좌하단 45도 대각선 2mm (글자 중심 기준)
                if (useZero) {
                    var zeroGap = 2 * mmToPt / Math.sqrt(2);
                    var zeroText = createLegendText("0", tickFont, false);
                    var zb = glyphBounds(zeroText);
                    moveGlyphTo(
                        zeroText,
                        originX - zeroGap - (zb[2] - zb[0]) / 2,
                        originY - zeroGap + (zb[1] - zb[3]) / 2
                    );
                    zeroText.move(group, ElementPlacement.PLACEATEND);
                }
                if (useRight && useRightZero) createAlignedLabel("0", rightX, originY, "right");

                if (gridLineGroup.pathItems.length > 0) {
                    // 파선을 모퉁이와 패스 끝에 맞춰 정렬(스트로크 패널의 두 번째 파선 옵션).
                    // 액션을 거치는 느린 작업이라 미리보기에서는 생략한다.
                    if (isFinal) {
                        applyDashPatternToItems([gridLineGroup], gridDashPattern, false);
                    }
                    gridLineGroup.zOrder(ZOrderMethod.SENDTOBACK);
                } else {
                    gridLineGroup.remove();
                }

                // 축 양 끝 화살촉: 측정한 일러스트레이터 화살촉을 직접 그린다 (미리보기에서도 보인다)
                if (useArrow && !xGap && !yGap) {
                    addBothEndHeads(axis, axisWeight, headScale);
                }

                return group;
            }

            // -------------------------------------------------------
            // 공용 헬퍼
            // -------------------------------------------------------
            function getFont(name) {
                try {
                    return app.textFonts.getByName(name);
                } catch (e) {
                    return null;
                }
            }

            // 글리프의 보이는 경계 측정 (복제 → 윤곽선 변환 → 경계 확인 → 삭제)
            function glyphBounds(tf) {
                var dup = tf.duplicate();
                var outline = dup.createOutline();
                var gb = outline.geometricBounds; // [left, top, right, bottom]
                outline.remove();
                return gb;
            }

            // 글리프 경계의 (left, top)이 목표 지점에 오도록 이동
            function moveGlyphTo(tf, targetLeft, targetTop) {
                var gb = glyphBounds(tf);
                tf.translate(targetLeft - gb[0], targetTop - gb[1]);
            }

            function getSelectedCount(btns) {
                for (var i = 0; i < btns.length; i++) {
                    if (btns[i].value) return TICK_COUNT_OPTIONS[i];
                }
                return 5;
            }

            function parseNumber(text) {
                var normalized = String(text).replace(/,/g, ".").replace(/^\s+|\s+$/g, "");
                if (normalized === "") return null;
                var value = Number(normalized);
                return isFinite(value) ? value : null;
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계를, 아니면 스크립트의 단계를 돌려준다
            function barStep(bar, step) {
                var s = bar ? Number(bar.stepdelta) : 0;
                return s > 0 ? s : step;
            }

            // 표시 자릿수도 단계를 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계가 더 잘아지면 그 자릿수까지 보인다
            function stepDecimals(step, decimals) {
                while (step > 0 && decimals < 6 && Math.abs(step * Math.pow(10, decimals) - Math.round(step * Math.pow(10, decimals))) > 1e-9) decimals++;
                return decimals;
            }

            function formatNumber(value) {
                var rounded = Math.round(value * 10000) / 10000;
                return String(rounded);
            }

            // -------------------------------------------------------
            // 설정 저장 · 복원
            // -------------------------------------------------------
            function saveSettings() {
                var parts = [
                    "v12",
                    getSelectedCount(yBtns),
                    yStartInput.text,
                    yStepInput.text,
                    yOffsetHalfBtn.value ? "0.5" : "1",
                    getSelectedCount(xBtns),
                    xStartInput.text,
                    xStepInput.text,
                    xOffsetHalfBtn.value ? "0.5" : "1",
                    legendCheck.value ? "1" : "0",
                    xLegendInput.text,
                    yLegendInput.text,
                    legendGapInput.text,
                    zeroCheck.value ? "1" : "0",
                    arrowCheck.value ? "1" : "0",
                    boxShapeRadio.value ? "1" : "0",
                    legendCenterRadio.value ? "1" : "0",
                    xGridCheck.value ? "1" : "0",
                    yGridCheck.value ? "1" : "0",
                    offsetXmm,
                    offsetYmm,
                    headScale,
                    headShape,
                    breaks[0], breaks[1],
                    breakWidth,
                    rightAxisCheck.value ? "1" : "0",
                    getSelectedCount(rightBtns),
                    rightStartInput.text,
                    rightStepInput.text,
                    rightOffsetHalfBtn.value ? "0.5" : "1",
                    rightGridCheck.value ? "1" : "0",
                    rightLegendInput.text,
                    rightZeroCheck.value ? "1" : "0",
                    breaks[2]
                ];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                var version = p[0];
                if (!((version === "v6" && p.length === 19) || (version === "v7" && p.length === 21) ||
                    (version === "v8" && p.length === 23) || (version === "v9" && p.length === 25) ||
                    (version === "v10" && p.length === 27) || (version === "v11" && p.length === 26) ||
                    (version === "v12" && p.length === 35))) return;
                if (p.length >= 25) {
                    setXBreak(parseNumber(p[23]));
                    setYBreak(parseNumber(p[24]));
                }
                // v10은 폭을 가로·세로 따로 저장했다. 가로 폭을 쓴다
                if (p.length >= 26) setBreakWidth(parseNumber(p[25]));
                try {
                    selectCount(yBtns, parseInt(p[1], 10));
                    yStartInput.text = p[2];
                    yStepInput.text = p[3];
                    yOffsetHalfBtn.value = (p[4] === "0.5");
                    yOffsetOneBtn.value = !yOffsetHalfBtn.value;
                    selectCount(xBtns, parseInt(p[5], 10));
                    xStartInput.text = p[6];
                    xStepInput.text = p[7];
                    xOffsetHalfBtn.value = (p[8] === "0.5");
                    xOffsetOneBtn.value = !xOffsetHalfBtn.value;
                    legendCheck.value = (p[9] === "1");
                    xLegendInput.text = p[10];
                    yLegendInput.text = p[11];
                    if (parseNumber(p[12]) !== null) { legendGapInput.text = p[12]; legendGapInput.onChange(); }
                    zeroCheck.value = (p[13] === "1");
                    arrowCheck.value = (p[14] === "1");
                    boxShapeRadio.value = (p[15] === "1");
                    rightAxisCheck.value = (p[26] === "1" && version === "v12");
                    axisShapeRadio.value = !boxShapeRadio.value;
                    legendCenterRadio.value = (p[16] === "1");
                    legendEndRadio.value = !legendCenterRadio.value;
                    xGridCheck.value = (p[17] === "1");
                    yGridCheck.value = (p[18] === "1");
                    if (p.length >= 21) {
                        setOffsetValue(offsetXControls, true, parseNumber(p[19]));
                        setOffsetValue(offsetYControls, false, parseNumber(p[20]));
                    }
                    if (p.length >= 23) {
                        var savedScale = parseNumber(p[21]);
                        if (savedScale !== null) commitHeadScale(savedScale);
                        var savedShape = parseInt(p[22], 10);
                        if (savedShape >= 0 && savedShape < HEAD_SHAPES.length) {
                            headShape = savedShape;
                            headShapeList.selection = [2, 3, 1, 0][headShape];
                        }
                    }
                    if (p.length >= 35) {
                        selectCount(rightBtns, parseInt(p[27], 10));
                        rightStartInput.text = p[28];
                        rightStepInput.text = p[29];
                        rightOffsetHalfBtn.value = (p[30] === "0.5");
                        rightOffsetOneBtn.value = !rightOffsetHalfBtn.value;
                        rightGridCheck.value = (p[31] === "1");
                        rightLegendInput.text = p[32];
                        rightZeroCheck.value = (p[33] === "1");
                        setRightBreak(parseNumber(p[34]));
                    }
                } catch (e) {}
            }

            function selectCount(btns, count) {
                for (var i = 0; i < btns.length; i++) {
                    if (TICK_COUNT_OPTIONS[i] === count) {
                        for (var j = 0; j < btns.length; j++) {
                            btns[j].value = (j === i);
                        }
                        return;
                    }
                }
            }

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

            // 화살촉 크기: 선 두께(pt) × 크기% (일러스트레이터 화살촉과 같다). 카탈로그 1pt가 이 값이다
            function headUnit(weight, scalePct) {
                return weight * scalePct / 100;
            }

            // 선이 화살촉 속에서 끝나는, 끝에서의 거리(pt)
            function headBack(shape, weight, scalePct) {
                return HEAD_CATALOG[shape].lineEnd * headUnit(weight, scalePct);
            }

            // 화살촉 도형 하나를 group에 채워 그린다. tip은 끝, d는 방향 단위 벡터
            function addHeadShape(group, shape, tip, d, weight, scalePct, color) {
                var head = group.pathItems.add();
                head.setEntirePath(catalogPoints(shape, tip, d, headUnit(weight, scalePct)));
                head.closed = true;
                head.stroked = false;
                head.filled = true;
                head.fillColor = color;
                return head;
            }

            // 양 끝 화살촉: 두 끝이 모서리인 직선·꺾은선 경로의 양 끝을 촉 속(lineEnd)까지 자르고 같은 그룹에 촉 도형을 더한다
            function addBothEndHeads(path, weight, scale) {
                var pp = path.pathPoints, n = pp.length;
                if (n < 2) return;
                var back = headBack(headShape, weight, scale);
                var first = pp[0].anchor, second = pp[1].anchor, last = pp[n - 1].anchor, prev = pp[n - 2].anchor;
                var color = path.strokeColor, container = path.parent;
                var ends = [{tip: first, from: second, index: 0}, {tip: last, from: prev, index: n - 1}];
                for (var i = 0; i < ends.length; i++) {
                    var tip = ends[i].tip, dx = tip[0] - ends[i].from[0], dy = tip[1] - ends[i].from[1], len = Math.sqrt(dx * dx + dy * dy);
                    if (len === 0) continue;
                    var d = [dx / len, dy / len];
                    if (len > back) {
                        var cut = [tip[0] - d[0] * back, tip[1] - d[1] * back];
                        pp[ends[i].index].anchor = cut;
                        pp[ends[i].index].leftDirection = cut;
                        pp[ends[i].index].rightDirection = cut;
                    }
                    addHeadShape(container, headShape, tip, d, weight, scale, color).name = "화살촉";
                }
            }

            return null;
        }
        return api;
    }

    // ==== 그래프 마커 ====
    function makeGraphMarkersEngine() {
        var api = {label: "마커", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectGraphMarkers/settings";
            var PREVIEW_NAME = "GraphMarkers_Preview";
            var PREVIEW_INTERVAL_MS = 80;
            var LABEL_WIDTH = 90;    // 등각 투상도 상자.jsx와 같은 행 구성
            var SLIDER_WIDTH = 196;
            var mmToPt = 72 / 25.4;
            var SHAPES = ["원", "사각형", "삼각형"];
            var SIZE_VALUES = rangeValues(0.5, 2, 0.1);      // mm
            var FILL_VALUES = rangeValues(0, 100, 10);       // K
            var STROKE_VALUES = [0].concat(rangeValues(0.3, 1, 0.1)); // pt, 0이면 선 없음
            var LINE_VALUES = rangeValues(0.5, 2, 0.1);      // pt, 꺾은선 두께

            var doc = app.activeDocument;
            var paths = [];
            var selected = [];
            for (var i0 = 0; i0 < doc.selection.length; i0++) selected.push(doc.selection[i0]);
            collectPaths(selected, paths);
            if (paths.length === 0) return "꺾은선 그래프(패스)를 선택해주세요.";

            var originalWidths = [];
            for (var w = 0; w < paths.length; w++) originalWidths.push(paths[w].strokeWidth);

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = defaultOptions();
            var options = readSettings();
            var previewGroup = null;
            var committed = false;
            var previewPending = false;
            var lastPreviewTime = 0;

            var win = page;

            var shapePanel = win.add("panel", undefined, "모양");
            shapePanel.alignChildren = "left";
            var shapeRow = shapePanel.add("group");
            for (var s = 0; s < SHAPES.length; s++) {
                var radio = shapeRow.add("radiobutton", undefined, SHAPES[s]);
                radio.value = (options.shape === s);
                radio.onClick = makeShapeHandler(s);
            }

            var markerPanel = win.add("panel", undefined, "마커");
            markerPanel.alignChildren = "fill";
            markerPanel.spacing = 2;
            addRow(markerPanel, "크기", "size", SIZE_VALUES, "mm");
            addRow(markerPanel, "채움 (K)", "fillK", FILL_VALUES, "").helpTip = "10 단위";
            addRow(markerPanel, "선 두께", "stroke", STROKE_VALUES, "pt").helpTip = "0이면 선 없음, 선은 100K";

            var linePanel = win.add("panel", undefined, "꺾은선");
            linePanel.alignChildren = "fill";
            linePanel.spacing = 2;
            addRow(linePanel, "선 두께", "lineWidth", LINE_VALUES, "pt");

            var status = win.add("statictext", undefined, " ");
            status.preferredSize.width = 360;

            // 탭 호스트가 부르는 훅. 미리보기 체크는 호스트 것을 쓴다
            api.setPreview = function(on) { options.preview = on; updatePreview(); };
            api.updatePreview = function() { updatePreview(); };
            api.clearPreview = function() {
                if (committed) return;
                clearPreview();
                setLineWidths(null);
            };
            api.commit = function() {
                options.preview = true;
                if (previewGroup === null || previewPending) {
                    if (!buildPreview()) return false;
                }
                setLineWidths(options.lineWidth);
                committed = true;
                previewGroup.name = "GraphMarkers";
                saveSettings();
                var result = groupWithGraph();
                doc.selection = null;
                result.selected = true;
                return true;
            };

            // 선택했던 그래프와 마커 그룹을 한 그룹으로 묶는다. 쌓임 순서는 유지하고 마커가 맨 위
            function groupWithGraph() {
                try {
                    var wrapper = selected[0].parent.groupItems.add();
                    wrapper.name = "Graph";
                    wrapper.move(selected[0], ElementPlacement.PLACEBEFORE);
                    for (var i = selected.length - 1; i >= 0; i--) {
                        selected[i].move(wrapper, ElementPlacement.PLACEATBEGINNING);
                    }
                    previewGroup.move(wrapper, ElementPlacement.PLACEATBEGINNING);
                    return wrapper;
                } catch (e) {
                    status.text = "그룹으로 묶지 못했습니다: " + e;
                    return previewGroup;
                }
            }


            function makeShapeHandler(index) {
                return function() {
                    options.shape = index;
                    updatePreview();
                };
            }

            // 숫자 조절 행: 라벨(단위) | 입력창 | 스크롤바(‹ › 내장). 스크롤바는 values의 인덱스를 움직인다
            function addRow(panel, label, key, values, unit) {
                var row = panel.add("group");
                var caption = row.add("statictext", undefined, label + (unit ? " (" + unit + "):" : ":"));
                caption.preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, String(options[key]));
                input.characters = 6;
                var slider = row.add("scrollbar", undefined, nearestIndex(values, options[key]), 0, values.length - 1);
                slider.preferredSize.width = SLIDER_WIDTH;
                slider.stepdelta = 1;
                slider.jumpdelta = 1;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";
                function apply(index, dragging) {
                    index = Math.max(0, Math.min(values.length - 1, Math.round(index)));
                    var value = values[index];
                    slider.value = index;
                    input.text = String(value);
                    if (value === options[key]) {
                        if (!dragging && previewPending) updatePreview();
                        return;
                    }
                    options[key] = value;
                    if (key === "lineWidth") {
                        // 마커는 그대로 두고 꺾은선 두께만 바꾼다
                        if (options.preview) { setLineWidths(value); app.redraw(); }
                        return;
                    }
                    updatePreview(dragging);
                }
                slider.onChanging = function() { apply(slider.value, true); };
                slider.onChange = function() { apply(slider.value); };
                reset.onClick = function() { apply(nearestIndex(values, DEFAULTS[key])); };
                input.onChange = function() {
                    var number = Number(input.text);
                    if (!/\S/.test(input.text) || !isFinite(number)) { input.text = String(options[key]); return; }
                    apply(nearestIndex(values, number));
                };
                return caption;
            }

            // -------------------------------------------------------
            // 미리보기
            // -------------------------------------------------------
            function updatePreview(dragging) {
                previewPending = true;
                if (dragging === true && new Date().getTime() - lastPreviewTime < PREVIEW_INTERVAL_MS) return;
                try {
                    if (!options.preview) {
                        clearPreview();
                        setLineWidths(null);
                    } else {
                        if (!buildPreview()) return;
                        setLineWidths(options.lineWidth);
                    }
                    previewPending = false;
                    app.redraw();
                    lastPreviewTime = new Date().getTime();
                    status.text = " ";
                } catch (e) {
                    clearPreview();
                    status.text = "미리보기를 갱신하지 못했습니다: " + e + " (" + e.line + "행)";
                }
            }

            // 마커 수가 적어 매번 새로 그린다. 그룹은 맨 위 선 바로 위에 둔다
            function buildPreview() {
                try {
                    clearPreview();
                    previewGroup = paths[0].parent.groupItems.add();
                    previewGroup.name = PREVIEW_NAME;
                    previewGroup.move(paths[0], ElementPlacement.PLACEBEFORE);
                    var size = options.size * mmToPt;
                    var fill = makeGray(options.fillK);
                    var black = makeGray(100);
                    for (var i = 0; i < paths.length; i++) {
                        var points = paths[i].pathPoints;
                        for (var j = 0; j < points.length; j++) {
                            var marker = makeMarker(previewGroup, points[j].anchor, size);
                            marker.closed = true;
                            marker.filled = true;
                            marker.fillColor = fill;
                            marker.stroked = options.stroke > 0;
                            if (marker.stroked) {
                                marker.strokeColor = black;
                                marker.strokeWidth = options.stroke;
                            }
                        }
                    }
                    return true;
                } catch (e) {
                    clearPreview();
                    status.text = "미리보기 오류: " + e + " (" + e.line + "행)";
                    return false;
                }
            }

            function makeMarker(container, anchor, size) {
                var x = anchor[0], y = anchor[1];
                if (options.shape === 0) return container.pathItems.ellipse(y + size / 2, x - size / 2, size, size);
                if (options.shape === 1) return container.pathItems.rectangle(y + size / 2, x - size / 2, size, size);
                var path = container.pathItems.add();
                path.setEntirePath(trianglePoints(x, y, size));
                return path;
            }

            // 한 변이 size인 정삼각형. 외접 사각형의 중심이 (x, y)에 오고 꼭짓점은 위를 향한다
            function trianglePoints(x, y, size) {
                var height = size * Math.sqrt(3) / 2;
                return [[x, y + height / 2], [x + size / 2, y - height / 2], [x - size / 2, y - height / 2]];
            }

            // null이면 스크립트 실행 전 두께로 되돌린다
            function setLineWidths(width) {
                for (var i = 0; i < paths.length; i++) {
                    try {
                        paths[i].stroked = true;
                        paths[i].strokeWidth = (width === null) ? originalWidths[i] : width;
                    } catch (e) {}
                }
            }

            function clearPreview() {
                if (previewGroup !== null) {
                    try { previewGroup.remove(); } catch (e) {
                        try { app.redraw(); previewGroup.remove(); } catch (e2) {}
                    }
                    previewGroup = null;
                }
                // 참조가 죽어 못 지운 미리보기 그룹을 이름으로 찾아 지운다
                try {
                    var groups = paths[0].parent.groupItems;
                    for (var i = groups.length - 1; i >= 0; i--) {
                        if (groups[i].name === PREVIEW_NAME) {
                            try { groups[i].remove(); } catch (e3) {}
                        }
                    }
                } catch (e4) {}
            }

            // -------------------------------------------------------
            // 도우미
            // -------------------------------------------------------
            function collectPaths(items, out) {
                if (!items) return;
                for (var i = 0; i < items.length; i++) {
                    var item = items[i];
                    if (item.typename === "PathItem") {
                        if (!item.guides && !item.clipping && item.pathPoints.length > 0) out.push(item);
                    } else if (item.typename === "GroupItem" || item.typename === "CompoundPathItem") {
                        collectPaths(item.pageItems || item.pathItems, out);
                    }
                }
            }

            function rangeValues(min, max, step) {
                var values = [];
                for (var v = min; v <= max + step / 2; v += step) values.push(Math.round(v * 100) / 100);
                return values;
            }

            function nearestIndex(values, value) {
                var best = 0;
                for (var i = 1; i < values.length; i++) {
                    if (Math.abs(values[i] - value) < Math.abs(values[best] - value)) best = i;
                }
                return best;
            }

            function makeGray(k) {
                var color;
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    color = new CMYKColor();
                    color.cyan = 0; color.magenta = 0; color.yellow = 0; color.black = k;
                } else {
                    color = new RGBColor();
                    var level = Math.round(255 * (1 - k / 100));
                    color.red = level; color.green = level; color.blue = level;
                }
                return color;
            }

            // -------------------------------------------------------
            // 설정 기억
            // -------------------------------------------------------
            function defaultOptions() {
                return { shape: 0, size: 1, fillK: 100, stroke: 0, lineWidth: 1, preview: true };
            }

            function readSettings() {
                var result = defaultOptions();
                try {
                    var p = app.preferences.getStringPreference(PREF_KEY).split("|");
                    if (p[0] !== "v2" || p.length !== 7) return result;
                    var shape = Number(p[1]), size = Number(p[2]), fillK = Number(p[3]), stroke = Number(p[4]);
                    var lineWidth = Number(p[5]);
                    if (shape >= 0 && shape < SHAPES.length && shape === Math.round(shape)) result.shape = shape;
                    if (hasValue(SIZE_VALUES, size)) result.size = size;
                    if (hasValue(FILL_VALUES, fillK)) result.fillK = fillK;
                    if (hasValue(STROKE_VALUES, stroke)) result.stroke = stroke;
                    if (hasValue(LINE_VALUES, lineWidth)) result.lineWidth = lineWidth;
                    result.preview = (p[6] !== "0");
                } catch (e) {}
                return result;
            }

            function hasValue(values, value) {
                return isFinite(value) && values[nearestIndex(values, value)] === value;
            }

            function saveSettings() {
                try {
                    app.preferences.setStringPreference(PREF_KEY,
                        ["v2", options.shape, options.size, options.fillK, options.stroke, options.lineWidth, options.preview ? 1 : 0].join("|"));
                } catch (e) {}
            }
            return null;
        }
        return api;
    }

    // ==== 표 ====

function tableTextRows(value) {
    var lines = String(value || "").replace(/\r\n?/g, "\n").split("\n"), rows = [];
    for (var i = 0; i < lines.length; i++) {
        var cells = lines[i].split("\t");
        for (var j = 0; j < cells.length; j++) cells[j] = cells[j].replace(/\\n/g, "\n").replace(/^\s+|\s+$/g, "");
        rows.push(cells);
    }
    return rows;
}

function tableLegendRows(value) {
    var cells = tableTextRows(value), out = [];
    for (var i = 0; i < cells.length; i++) {
        var key = cells[i][0], text = cells[i][1];
        if (key && text) out.push({ key:key, text:text, tone:/^\d{1,3}$/.test(key) && Number(key) <= 100 ? Number(key) : null });
    }
    return out;
}

function fitLinkedSizes(sizes, flags, required) {
    sizes = sizes.slice(0);
    var start = 0;
    while (start < sizes.length) {
        var end = start + 1, size = Math.max(sizes[start], required[start] || 0);
        while (end < sizes.length && flags[end - 1] && flags[end]) {
            size = Math.max(size, sizes[end], required[end] || 0);
            end++;
        }
        for (var i = start; i < end; i++) sizes[i] = size;
        start = end;
    }
    return sizes;
}

    function makeTableEngine() {
        var api = {label: "표", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectTable/settings";
            var MM_TO_PT = 2.834645669;
            var POSITION_LIMIT_MM = 100;
            var MAX_ROWS = 6;
            var MAX_COLS = 6;
            var SIZE_STEP_MM = 0.5;
            var SIZE_MIN_MM = 1;
            var SIZE_MAX_MM = 120;

            var doc = app.activeDocument;
            // 선택이 없으면 마지막에 쓴 틀(없으면 기본 크기)을 대지 가운데에 놓는다
            var FRAME_KEY = PREF_KEY + "/frame";
            var DEFAULT_FRAME_MM = {w: 80, h: 60};
            var source = null;
            var tableLeft, tableTop, tableWidthMm, tableHeightMm;
            if (!noSelection) {
                source = getSelectedRectangle(doc.selection);
                if (source === null) return "가로·세로 변이 축에 나란한 사각형 하나를 선택해주세요.";

                var bounds = source.geometricBounds; // [left, top, right, bottom]
                tableLeft = bounds[0];
                tableTop = bounds[1];
                tableWidthMm = (bounds[2] - bounds[0]) / MM_TO_PT;
                tableHeightMm = (bounds[1] - bounds[3]) / MM_TO_PT;
                if (tableWidthMm <= 0 || tableHeightMm <= 0) return "가로와 세로 크기가 있는 사각형을 선택해주세요.";
            } else {
                var frame = loadFrame(FRAME_KEY, DEFAULT_FRAME_MM.w, DEFAULT_FRAME_MM.h);
                tableWidthMm = Math.min(Math.max(frame.w, SIZE_MIN_MM), SIZE_MAX_MM * MAX_COLS);
                tableHeightMm = Math.min(Math.max(frame.h, SIZE_MIN_MM), SIZE_MAX_MM * MAX_ROWS);
                var boardCenter = artboardCenter();
                tableLeft = boardCenter[0] - tableWidthMm * MM_TO_PT / 2;
                tableTop = boardCenter[1] + tableHeightMm * MM_TO_PT / 2;
            }

            var rowCount = 3;
            var colCount = 3;
            // 각 줄이 바로 위의 켜진 줄을 따라갈지 여부. 전부 켜면 모든 줄이 첫 줄을 따라간다.
            var rowLinked = filledArray(MAX_ROWS, true);
            var colLinked = filledArray(MAX_COLS, true);
            var strokeWidthPt = 0.3;
            var headerK = 0;            // 1행 내부 음영. 0이면 채우지 않는다.
            var cellText = "", legendText = "";
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            var previewGroup = null;
            var sourceWasHidden = source !== null && source.hidden;

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = {rowCount: rowCount, colCount: colCount, headerK: headerK, strokeWidthPt: strokeWidthPt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySavedSettings();

            // 행 높이·열 너비는 선택한 사각형에서 나오는 값이라 저장하지 않고 매번 다시 나눈다
            var rowHeightsMm = seedSizes(tableHeightMm, rowCount, MAX_ROWS);
            var colWidthsMm = seedSizes(tableWidthMm, colCount, MAX_COLS);

            var LABEL_WIDTH = 52;
            // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
            var SLIDER_WIDTH = 196;

            var dlg = page;

            var countPanel = addPanel(dlg, "표");
            var rowCountField = addNumberField(countPanel, "행 수", "개", rowCount, 1, 1, MAX_ROWS, false, DEFAULTS.rowCount);
            var colCountField = addNumberField(countPanel, "열 수", "개", colCount, 1, 1, MAX_COLS, false, DEFAULTS.colCount);
            var headerKField = addNumberField(countPanel, "1행 음영", "K", headerK, 10, 0, 100, false, DEFAULTS.headerK);

            var rowPanel = addPanel(dlg, "행 높이 (체크한 줄은 위 줄을 따라감)");
            var rowFields = [];
            for (var r = 0; r < MAX_ROWS; r++) {
                rowFields[r] = addNumberField(rowPanel, (r + 1) + "행", "mm", rowHeightsMm[r],
                    SIZE_STEP_MM, SIZE_MIN_MM, SIZE_MAX_MM, true, function() { return clampSize(tableHeightMm / rowCount); });
                rowFields[r].check.value = rowLinked[r];
                bindSizeField(rowFields[r]);
            }

            var colPanel = addPanel(dlg, "열 너비 (체크한 줄은 왼쪽 줄을 따라감)");
            var colFields = [];
            for (var c = 0; c < MAX_COLS; c++) {
                colFields[c] = addNumberField(colPanel, (c + 1) + "열", "mm", colWidthsMm[c],
                    SIZE_STEP_MM, SIZE_MIN_MM, SIZE_MAX_MM, true, function() { return clampSize(tableWidthMm / colCount); });
                colFields[c].check.value = colLinked[c];
                bindSizeField(colFields[c]);
            }

            var textPanel = addPanel(dlg, "셀·범례");
            var cellsInput = textPanel.add("edittext", undefined, cellText, {multiline:true});
            var legendInput = textPanel.add("edittext", undefined, legendText, {multiline:true});
            cellsInput.preferredSize.height = 38;
            legendInput.preferredSize.height = 30;
            cellsInput.helpTip = "표 값을 탭과 줄바꿈으로 구분해 붙여넣습니다.";
            legendInput.helpTip = "범례 한 줄에 회색 농도(0~100) 또는 기호, 탭, 설명을 넣습니다.";
            cellsInput.onChange = legendInput.onChange = updatePreview;

            var linePanel = addPanel(dlg, "선");
            var strokeField = addNumberField(linePanel, "두께", "pt", strokeWidthPt, 0.1, 0.1, 3, false, DEFAULTS.strokeWidthPt);

            var positionPanel = addPanel(dlg, "위치");
            var offsetXField = addNumberField(positionPanel, "가로", "mm", offsetXmm, 0.1,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, false, DEFAULTS.offsetXmm);
            var offsetYField = addNumberField(positionPanel, "세로", "mm", offsetYmm, 0.1,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, false, DEFAULTS.offsetYmm);
            // 위치는 표를 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindOffsetField(offsetXField, true);
            bindOffsetField(offsetYField, false);


            // 행·열 수가 바뀌면 사각형을 다시 균등하게 나눈다
            rowCountField.onCommit = function() {
                var next = readCount(rowCountField, rowCount, MAX_ROWS);
                if (next !== rowCount) {
                    rowCount = next;
                    reseedFields(rowFields, tableHeightMm, rowCount);
                }
                refreshSizeFields();
            };
            colCountField.onCommit = function() {
                var next = readCount(colCountField, colCount, MAX_COLS);
                if (next !== colCount) {
                    colCount = next;
                    reseedFields(colFields, tableWidthMm, colCount);
                }
                refreshSizeFields();
            };

            refreshSizeFields(true);
            // 탭 호스트가 부르는 훅. 이 탭이 켜져 있는 동안만 원본 사각형을 숨긴다
            api.setPreview = function(on) {
                previewEnabled = on;
                if (source !== null) {
                    source.hidden = true;
                    source.selected = false;
                }
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                if (source !== null) {
                    source.hidden = sourceWasHidden;
                    source.selected = true;
                }
            };
            api.commit = function() {
                if (!readFields(true)) return false;
                clearPreview();
                readFields(false);
                var finalGroup = drawTable();
                moveItem(finalGroup, offsetXmm * MM_TO_PT, offsetYmm * MM_TO_PT);
                finalGroup.name = "Table";
                if (source !== null) {
                    try { finalGroup.move(source, ElementPlacement.PLACEBEFORE); } catch (e) {}
                    saveFrame(FRAME_KEY, tableWidthMm, tableHeightMm);
                    source.remove();
                }
                saveSettings();
                doc.selection = null;
                finalGroup.selected = true;
                return true;
            };

            // -------------------------------------------------------
            // 그리기
            // -------------------------------------------------------
            // 셀 하나가 테두리 사각형 하나. 인접한 셀은 변이 같은 자리에 겹치므로 선 굵기는 그대로다.
            function drawTable() {
                var group = doc.activeLayer.groupItems.add();
                var black = makeBlack();
                var labels = [], rowMinimum = [], colMinimum = [];
                var rows = tableTextRows(cellsInput.text);
                var i, j;
                for (i = 0; i < rowCount; i++) {
                    labels[i] = [];
                    for (j = 0; rows[i] && j < colCount; j++) {
                        if (!rows[i][j]) continue;
                        var label = tableLabel(rows[i][j], group, black);
                        labels[i][j] = label;
                        rowMinimum[i] = Math.max(rowMinimum[i] || 0, (label.bounds[1] - label.bounds[3] + 4) / MM_TO_PT);
                        colMinimum[j] = Math.max(colMinimum[j] || 0, (label.bounds[2] - label.bounds[0] + 4) / MM_TO_PT);
                    }
                }
                var heights = fitLinkedSizes(rowHeightsMm.slice(0,rowCount), rowLinked, rowMinimum);
                var widths = fitLinkedSizes(colWidthsMm.slice(0,colCount), colLinked, colMinimum);
                var y = tableTop, right = tableLeft;
                for (var i = 0; i < rowCount; i++) {
                    var height = heights[i] * MM_TO_PT;
                    var x = tableLeft;
                    for (var j = 0; j < colCount; j++) {
                        var width = widths[j] * MM_TO_PT;
                        var cell = group.pathItems.rectangle(y, x, width, height);
                        if (i === 0 && headerK > 0) {
                            cell.filled = true;
                            cell.fillColor = makeGray(headerK);
                        } else {
                            cell.filled = false;
                        }
                        cell.stroked = true;
                        cell.strokeWidth = strokeWidthPt;
                        cell.strokeColor = black;
                        if (labels[i][j]) {
                            labels[i][j].frame.zOrder(ZOrderMethod.BRINGTOFRONT);
                            centerTableLabel(labels[i][j], x + width/2, y - height/2);
                        }
                        x += width;
                        right = x;
                    }
                    y -= height;
                }
                drawTableLegend(group, black, right, y);
                return group;
            }

            function tableLabel(content, group, black) {
                var frame = group.textFrames.add();
                frame.contents = unitGlyphs(content).replace(/\n/g, "\r");
                var kor = app.textFonts.getByName("SpoqaHanSansNeo-Regular");
                var eng = app.textFonts.getByName("GSMediumB1");
                var symbols = app.textFonts.getByName("Batang");
                var math = eng;
                try { math = app.textFonts.getByName("HancomEQN"); } catch (mathError) {}
                frame.textRange.characterAttributes.size = 8;
                var text = frame.contents, range = frame.textRange;
                for (var i = 0; i < text.length; i++) {
                    var ch = text.charAt(i);
                    if (ch === "\r") continue;
                    var attrs = range.characters[i].characterAttributes;
                    if (/[㉠-㉿ⓐ-ⓩ]/.test(ch)) { attrs.textFont = symbols; attrs.size = 9; }
                    else if (/[가-힣ㄱ-ㆎ\s]/.test(ch)) attrs.textFont = kor;
                    else attrs.textFont = ch > "~" && ch !== "˘" ? math : eng;   // ℃ · ± 같은 기호는 HancomEQN
                }
                frame.textRange.characterAttributes.fillColor = black;
                frame.textRange.paragraphAttributes.justification = Justification.CENTER;
                var outline = frame.duplicate().createOutline(), bounds = outline.geometricBounds;
                outline.remove();
                return {frame:frame, bounds:bounds};
            }

            function centerTableLabel(label, x, y) {
                var b = label.bounds;
                var p = label.frame.position;
                label.frame.position = [p[0]+x-(b[0]+b[2])/2, p[1]+y-(b[1]+b[3])/2];
            }

            function drawTableLegend(group, black, right, bottom) {
                var entries = tableLegendRows(legendInput.text), swatch = 6, gap = 4, minWidth = 0, list = [];
                for (var i = 0; i < entries.length; i++) {
                    var entry = entries[i], label = tableLabel(entry.text, group, black);
                    var key = entry.tone === null ? tableLabel(entry.key, group, black) : null;
                    var keyWidth = key ? key.bounds[2]-key.bounds[0] : swatch;
                    var labelWidth = label.bounds[2]-label.bounds[0];
                    var height = Math.max(swatch, label.bounds[1]-label.bounds[3], key ? key.bounds[1]-key.bounds[3] : 0);
                    minWidth = Math.max(minWidth, keyWidth);
                    list.push({entry:entry, key:key, label:label, width:labelWidth, height:height});
                }
                var labelSpace = 0;
                for (var i = 0; i < list.length; i++) labelSpace = Math.max(labelSpace, list[i].width);
                var x = right - labelSpace - gap - minWidth, y = bottom - gap;
                for (var i = 0; i < list.length; i++) {
                    var item = list[i], centerY = y - item.height/2;
                    if (item.key) centerTableLabel(item.key, x+minWidth/2, centerY);
                    else {
                        var box = group.pathItems.rectangle(centerY+swatch/2, x+(minWidth-swatch)/2, swatch, swatch);
                        box.filled = true; box.fillColor = makeGray(item.entry.tone);
                        box.stroked = true; box.strokeWidth = strokeWidthPt; box.strokeColor = black;
                    }
                    centerTableLabel(item.label, x+minWidth+gap+item.width/2, centerY);
                    y -= item.height+3;
                }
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
                var value = Math.round(255 * (100 - k) / 100);
                var rgb = new RGBColor();
                rgb.red = value;
                rgb.green = value;
                rgb.blue = value;
                return rgb;
            }

            function makeBlack() {
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    var cmyk = new CMYKColor();
                    cmyk.cyan = 0;
                    cmyk.magenta = 0;
                    cmyk.yellow = 0;
                    cmyk.black = 100;
                    return cmyk;
                }
                var rgb = new RGBColor();
                rgb.red = 0;
                rgb.green = 0;
                rgb.blue = 0;
                return rgb;
            }

            function moveItem(item, deltaX, deltaY) {
                if (item === null || (deltaX === 0 && deltaY === 0)) return;
                try { item.translate(deltaX, deltaY); } catch (e) {}
            }

            // -------------------------------------------------------
            // 미리보기 · 입력
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                if (!previewEnabled) {
                    app.redraw();
                    return;
                }
                if (!readFields(false)) {
                    app.redraw();
                    return;
                }
                previewGroup = drawTable();
                moveItem(previewGroup, offsetXmm * MM_TO_PT, offsetYmm * MM_TO_PT);
                previewGroup.name = "Table Preview";
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch (e) {}
                previewGroup = null;
            }

            function readFields(showAlert) {
                var rows = parseNumber(rowCountField.input.text);
                var cols = parseNumber(colCountField.input.text);
                var width = parseNumber(strokeField.input.text);
                var header = parseNumber(headerKField.input.text);
                var offX = parseNumber(offsetXField.input.text);
                var offY = parseNumber(offsetYField.input.text);

                if (rows === null || rows < 1 || rows > MAX_ROWS ||
                        cols === null || cols < 1 || cols > MAX_COLS) {
                    if (showAlert) alert("행 수와 열 수는 1부터 " + MAX_ROWS + " 사이의 정수로 입력해주세요.");
                    return false;
                }
                if (width === null || width < 0.1 || width > 3) {
                    if (showAlert) alert("선 두께는 0.1부터 3 사이로 입력해주세요.");
                    return false;
                }
                if (header === null || header < 0 || header > 100) {
                    if (showAlert) alert("1행 음영은 0부터 100 사이로 입력해주세요.");
                    return false;
                }
                if (offX === null || offX < -POSITION_LIMIT_MM || offX > POSITION_LIMIT_MM ||
                        offY === null || offY < -POSITION_LIMIT_MM || offY > POSITION_LIMIT_MM) {
                    if (showAlert) alert("이동은 -" + POSITION_LIMIT_MM + "부터 " +
                        POSITION_LIMIT_MM + "mm 사이로 입력해주세요.");
                    return false;
                }

                var sizes = readSizeFields(rowFields, rowCount, showAlert, "행 높이");
                if (sizes === null) return false;
                rowHeightsMm = sizes;
                sizes = readSizeFields(colFields, colCount, showAlert, "열 너비");
                if (sizes === null) return false;
                colWidthsMm = sizes;

                rowCount = Math.round(rows);
                colCount = Math.round(cols);
                strokeWidthPt = width;
                headerK = header;
                offsetXmm = offX;
                offsetYmm = offY;
                readLinkedFlags();
                return true;
            }

            function readSizeFields(fields, count, showAlert, label) {
                var sizes = [];
                for (var i = 0; i < fields.length; i++) {
                    var value = parseNumber(fields[i].input.text);
                    if (i < count && (value === null || value < SIZE_MIN_MM || value > SIZE_MAX_MM)) {
                        if (showAlert) alert(label + "는 " + SIZE_MIN_MM + "부터 " +
                            SIZE_MAX_MM + "mm 사이로 입력해주세요.");
                        return null;
                    }
                    sizes.push(value === null ? SIZE_MIN_MM : value);
                }
                return sizes;
            }

            function readCount(field, fallback, maximum) {
                var value = parseNumber(field.input.text);
                if (value === null || value < 1 || value > maximum) return fallback;
                return Math.round(value);
            }

            function readLinkedFlags() {
                var i;
                for (i = 0; i < rowFields.length; i++) rowLinked[i] = rowFields[i].check.value;
                for (i = 0; i < colFields.length; i++) colLinked[i] = colFields[i].check.value;
            }

            // -------------------------------------------------------
            // 줄 잇기: 연속으로 켜진 구간에서 맨 앞 줄이 나머지를 이끈다
            // -------------------------------------------------------
            // 켜진 줄이면서 바로 앞 줄도 켜져 있으면 따라가는 줄이다
            function isFollower(linked, index) {
                return index > 0 && linked[index] && linked[index - 1];
            }

            function leaderIndexOf(linked, index) {
                var leader = 0;
                for (var i = 1; i <= index; i++) {
                    if (!isFollower(linked, i)) leader = i;
                }
                return leader;
            }

            function syncLinkedFields(fields, linked, count) {
                for (var i = 1; i < count; i++) {
                    if (!isFollower(linked, i)) continue;
                    var value = parseNumber(fields[leaderIndexOf(linked, i)].input.text);
                    if (value === null) continue;
                    setFieldValue(fields[i], clampSize(value));
                }
            }

            // 크기 필드 하나에 값 변경·체크 변경 동작을 붙인다
            function bindSizeField(field) {
                field.onCommit = function() { refreshSizeFields(); };
                field.check.onClick = function() { refreshSizeFields(); };
            }

            // 체크 상태를 읽어 따라가는 줄을 채우고 잠근 뒤 미리보기를 다시 그린다
            function refreshSizeFields(skipPreview) {
                readLinkedFlags();
                syncLinkedFields(rowFields, rowLinked, rowCount);
                syncLinkedFields(colFields, colLinked, colCount);
                updateSizeFieldState();
                if (skipPreview !== true) updatePreview();
            }

            // 쓰지 않는 줄은 통째로, 따라가는 줄은 입력만 잠근다(체크박스는 계속 누를 수 있어야 한다)
            function updateSizeFieldState() {
                var i;
                for (i = 0; i < rowFields.length; i++) {
                    setFieldState(rowFields[i], i < rowCount, isFollower(rowLinked, i));
                }
                for (i = 0; i < colFields.length; i++) {
                    setFieldState(colFields[i], i < colCount, isFollower(colLinked, i));
                }
            }

            function setFieldState(field, inUse, follower) {
                field.row.enabled = inUse;
                var editable = inUse && !follower;
                field.input.enabled = editable;
                field.slider.enabled = editable;
                field.reset.enabled = editable;
                if (field.check) field.check.enabled = inUse;
            }

            // 선택한 사각형을 균등하게 나눈 값으로 채운다.
            // 0.5mm 격자에 맞추면 합이 사각형과 어긋나므로 나눈 값을 그대로 쓴다.
            function seedSizes(totalMm, count, maximum) {
                var each = clampSize(totalMm / count);
                var sizes = [];
                for (var i = 0; i < maximum; i++) sizes.push(each);
                return sizes;
            }

            function reseedFields(fields, totalMm, count) {
                var each = clampSize(totalMm / count);
                for (var i = 0; i < fields.length; i++) setFieldValue(fields[i], each);
            }

            function clampSize(value) {
                if (value < SIZE_MIN_MM) return SIZE_MIN_MM;
                if (value > SIZE_MAX_MM) return SIZE_MAX_MM;
                return value;
            }

            function filledArray(length, value) {
                var out = [];
                for (var i = 0; i < length; i++) out.push(value);
                return out;
            }

            // 가로·세로 변이 축에 나란한 사각형만 받는다 (기울어진 사각형은 경계 상자와 어긋난다)
            function getSelectedRectangle(selection) {
                if (!selection || selection.length !== 1) return null;
                var item = selection[0];
                if (!item || item.typename !== "PathItem" || item.guides || item.clipping) return null;
                if (!item.closed || !item.pathPoints || item.pathPoints.length !== 4) return null;

                var xs = [];
                var ys = [];
                for (var i = 0; i < 4; i++) {
                    var point = item.pathPoints[i];
                    // 곡선 손잡이가 있으면 사각형이 아니다
                    if (point.leftDirection[0] !== point.anchor[0] ||
                            point.leftDirection[1] !== point.anchor[1] ||
                            point.rightDirection[0] !== point.anchor[0] ||
                            point.rightDirection[1] !== point.anchor[1]) return null;
                    pushDistinct(xs, point.anchor[0]);
                    pushDistinct(ys, point.anchor[1]);
                }
                if (xs.length !== 2 || ys.length !== 2) return null;
                return item;
            }

            function pushDistinct(values, value) {
                for (var i = 0; i < values.length; i++) {
                    if (Math.abs(values[i] - value) < 0.01) return;
                }
                values.push(value);
            }

            // -------------------------------------------------------
            // 다이얼로그 부품
            // -------------------------------------------------------
            function addPanel(parent, title) {
                var panel = parent.add("panel", undefined, title);
                panel.orientation = "column";
                panel.alignChildren = "left";
                panel.spacing = 4;
                panel.margins = [10, 14, 10, 8];
                return panel;
            }

            function addNumberField(parent, labelText, unit, value, step, minimum, maximum, withCheck, initial) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                var check = null;
                if (withCheck) check = row.add("checkbox", undefined, "");
                var label = row.add("statictext", undefined, labelText + (unit ? " (" + unit + "):" : ":"));
                label.preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatValue(value));
                input.characters = 5;
                input.justify = "center";
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";

                var field = {row: row, check: check, input: input, slider: slider, reset: reset, step: step,
                    minimum: minimum, maximum: maximum, syncing: false};

                slider.onChanging = function() {
                    if (field.syncing) return;
                    // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
                    var sliderStep = Number(slider.stepdelta);
                    if (!(sliderStep > 0)) sliderStep = field.step;
                    var stepped = Math.round(slider.value / sliderStep) * sliderStep;
                    input.text = formatValue(clampField(field, stepped));
                    commitField(field);
                };
                input.onChanging = function() { commitField(field); };
                input.onChange = function() {
                    var parsed = parseNumber(input.text);
                    if (parsed === null) parsed = field.minimum;
                    parsed = clampField(field, parsed);
                    input.text = formatValue(parsed);
                    field.syncing = true;
                    slider.value = parsed;
                    field.syncing = false;
                    commitField(field);
                };
                // 입력창에 처음 값을 친 것과 같은 경로. 크기 줄은 지금 행·열 수로 균등하게 나눈 값이다
                reset.onClick = function() {
                    input.text = formatValue(typeof initial === "function" ? initial() : initial);
                    input.onChange();
                };
                return field;
            }

            // 값이 바뀌었을 때 할 일은 필드마다 다르다. 지정이 없으면 미리보기만 다시 그린다.
            function commitField(field) {
                if (field.onCommit) field.onCommit();
                else updatePreview();
            }

            // 위치 필드는 표를 다시 만들지 않고 미리보기만 옮긴다
            function bindOffsetField(field, isX) {
                field.onCommit = function() {
                    var value = parseNumber(field.input.text);
                    if (value === null) return;
                    value = clampField(field, value);
                    var delta = (value - (isX ? offsetXmm : offsetYmm)) * MM_TO_PT;
                    if (isX) offsetXmm = value;
                    else offsetYmm = value;
                    if (delta === 0 || previewGroup === null) return;
                    moveItem(previewGroup, isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                };
            }

            function setFieldValue(field, value) {
                field.input.text = formatValue(value);
                field.syncing = true;
                field.slider.value = value;
                field.syncing = false;
            }

            function clampField(field, value) {
                if (value < field.minimum) value = field.minimum;
                if (field.maximum !== undefined && value > field.maximum) value = field.maximum;
                return value;
            }

            function parseNumber(text) {
                var normalized = String(text).replace(/,/g, ".").replace(/^\s+|\s+$/g, "");
                if (normalized === "") return null;
                var value = Number(normalized);
                return isFinite(value) ? value : null;
            }

            function formatValue(value) {
                return String(Math.round(value * 100) / 100);
            }

            // -------------------------------------------------------
            // 설정 기억 (행 높이·열 너비는 사각형에서 나오므로 저장하지 않는다)
            // -------------------------------------------------------
            function saveSettings() {
                var parts = ["v4", rowCount, colCount,
                    flagsToText(rowLinked), flagsToText(colLinked),
                    strokeWidthPt, offsetXmm, offsetYmm, headerK,
                    encodeURIComponent(cellsInput.text), encodeURIComponent(legendInput.text)];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySavedSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if (!((p[0] === "v3" && p.length === 9) || (p[0] === "v4" && p.length === 11))) return;
                if (p[0] === "v4") {
                    try { cellText = decodeURIComponent(p[9]); legendText = decodeURIComponent(p[10]); } catch (e) {}
                }

                var rows = parseInt(p[1], 10);
                var cols = parseInt(p[2], 10);
                var width = parseFloat(p[5]);
                var offX = parseFloat(p[6]);
                var offY = parseFloat(p[7]);
                if (rows >= 1 && rows <= MAX_ROWS) rowCount = rows;
                if (cols >= 1 && cols <= MAX_COLS) colCount = cols;
                textToFlags(p[3], rowLinked);
                textToFlags(p[4], colLinked);
                if (width >= 0.1 && width <= 3) strokeWidthPt = width;
                if (offX >= -POSITION_LIMIT_MM && offX <= POSITION_LIMIT_MM) offsetXmm = offX;
                if (offY >= -POSITION_LIMIT_MM && offY <= POSITION_LIMIT_MM) offsetYmm = offY;
                var header = parseFloat(p[8]);
                if (header >= 0 && header <= 100) headerK = header;
            }

            function flagsToText(flags) {
                var text = "";
                for (var i = 0; i < flags.length; i++) text += flags[i] ? "1" : "0";
                return text;
            }

            function textToFlags(text, flags) {
                if (!text || text.length !== flags.length) return;
                for (var i = 0; i < flags.length; i++) flags[i] = (text.charAt(i) === "1");
            }
            return null;
        }
        return api;
    }

    // ==== 점선 분할선 ====
    function makeDashedGridEngine() {
        var api = {label: "분할", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectDashedGrid/settings";
            var STROKE_WIDTH = 0.3;
            var DASH_PATTERN = [2, 1];
            var MIN_COUNT = 1;
            var MAX_COUNT = 50;

            var doc = app.activeDocument;
            var source = getSelectedRectangle(doc.selection);
            if (source === null) return "가로·세로 변이 축에 나란한 사각형 하나를 선택해주세요.";
            var bounds = source.geometricBounds; // [left, top, right, bottom]

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = defaultOptions();
            var options = readSettings();
            var win = page;

            var panel = win.add("panel", undefined, "행 · 열");
            panel.alignChildren = "fill";
            panel.spacing = 2;
            addRow(panel, "행 수", "rows", MIN_COUNT, MAX_COUNT, 1, "개");
            addRow(panel, "열 수", "cols", MIN_COUNT, MAX_COUNT, 1, "개");
            addRow(panel, "선 색 (K)", "k", 0, 100, 10, "%");

            // 이 탭은 미리보기가 없다. 확인을 누르면 바로 그린다
            api.commit = function() {
                try {
                    drawDividers();
                    saveSettings();
                    return true;
                } catch (e) {
                    alert("점선을 만들지 못했습니다: " + e + " (" + e.line + "행)");
                    return false;
                }
            };

            // 숫자 조절 행: 라벨(단위) | 입력창 | 스크롤바(‹ › 내장)
            function addRow(parent, label, key, min, max, step, unit) {
                var row = parent.add("group");
                var caption = row.add("statictext", undefined, label + (unit ? " (" + unit + "):" : ":"));
                caption.preferredSize.width = 50;
                var input = row.add("edittext", undefined, String(options[key]));
                input.characters = 4;
                var slider = row.add("scrollbar", undefined, options[key], min, max);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = 196;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";
                function apply(value) {
                    // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
                    var grid = barStep(slider, step);
                    value = Math.round(Math.round(value / grid) * grid * 1000) / 1000;
                    if (!isFinite(value) || value < min || value > max) {
                        input.text = String(options[key]);
                        return;
                    }
                    options[key] = value;
                    slider.value = value;
                    input.text = String(value);
                }
                slider.onChanging = function() { apply(slider.value); };
                slider.onChange = function() { apply(slider.value); };
                reset.onClick = function() { apply(DEFAULTS[key]); };
                input.onChange = function() { apply(Number(input.text)); };
            }

            // 사각형 안에 (행-1)개의 가로 점선, (열-1)개의 세로 점선을 등간격으로 넣고 그룹으로 묶는다
            function drawDividers() {
                var left = bounds[0], top = bounds[1], right = bounds[2], bottom = bounds[3];
                var group = source.parent.groupItems.add();
                group.name = "DashedGrid";
                group.move(source, ElementPlacement.PLACEBEFORE);
                var lines = [];
                for (var r = 1; r < options.rows; r++) {
                    var y = top - (top - bottom) * r / options.rows;
                    lines.push(addLine(group, [[left, y], [right, y]]));
                }
                for (var c = 1; c < options.cols; c++) {
                    var x = left + (right - left) * c / options.cols;
                    lines.push(addLine(group, [[x, top], [x, bottom]]));
                }
                if (lines.length === 0) {
                    group.remove();
                    return;
                }
                applyDashPatternToItems(lines, DASH_PATTERN, false);
                doc.selection = null;
                group.selected = true;
            }

            function addLine(container, points) {
                var line = container.pathItems.add();
                line.setEntirePath(points);
                line.closed = false;
                line.filled = false;
                line.stroked = true;
                line.strokeColor = makeGray(options.k);
                line.strokeWidth = STROKE_WIDTH;
                return line;
            }

            // K값(0~100)만 있는 회색. RGB 문서면 같은 밝기의 회색으로
            function makeGray(k) {
                var color;
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    color = new CMYKColor();
                    color.cyan = 0; color.magenta = 0; color.yellow = 0; color.black = k;
                } else {
                    color = new RGBColor();
                    var level = Math.round(255 * (1 - k / 100));
                    color.red = level; color.green = level; color.blue = level;
                }
                return color;
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계를, 아니면 스크립트의 단계를 돌려준다
            function barStep(bar, step) {
                var s = bar ? Number(bar.stepdelta) : 0;
                return s > 0 ? s : step;
            }

            // Object_Table.jsx와 같은 판정: 곡선 손잡이 없는 닫힌 4점 축 정렬 사각형
            function getSelectedRectangle(selection) {
                if (!selection || selection.length !== 1) return null;
                var item = selection[0];
                if (!item || item.typename !== "PathItem" || item.guides || item.clipping) return null;
                if (!item.closed || !item.pathPoints || item.pathPoints.length !== 4) return null;
                var xs = [];
                var ys = [];
                for (var i = 0; i < 4; i++) {
                    var point = item.pathPoints[i];
                    if (point.leftDirection[0] !== point.anchor[0] ||
                            point.leftDirection[1] !== point.anchor[1] ||
                            point.rightDirection[0] !== point.anchor[0] ||
                            point.rightDirection[1] !== point.anchor[1]) return null;
                    pushDistinct(xs, point.anchor[0]);
                    pushDistinct(ys, point.anchor[1]);
                }
                if (xs.length !== 2 || ys.length !== 2) return null;
                return item;
            }

            function pushDistinct(values, value) {
                for (var i = 0; i < values.length; i++) {
                    if (Math.abs(values[i] - value) < 0.01) return;
                }
                values.push(value);
            }

            // -------------------------------------------------------
            // 설정 기억
            // -------------------------------------------------------
            function defaultOptions() {
                return { rows: 2, cols: 2, k: 100 };
            }

            function readSettings() {
                var result = defaultOptions();
                try {
                    var p = app.preferences.getStringPreference(PREF_KEY).split("|");
                    if (p[0] !== "v2" || p.length !== 4) return result;
                    var rows = Number(p[1]), cols = Number(p[2]), k = Number(p[3]);
                    if (!isFinite(rows) || !isFinite(cols) || !isFinite(k)) return result;
                    if (rows < MIN_COUNT || rows > MAX_COUNT || cols < MIN_COUNT || cols > MAX_COUNT) return result;
                    if (k < 0 || k > 100) return result;
                    result.rows = Math.round(rows);
                    result.cols = Math.round(cols);
                    result.k = Math.round(k / 10) * 10;
                } catch (e) {}
                return result;
            }

            function saveSettings() {
                try {
                    app.preferences.setStringPreference(PREF_KEY, ["v2", options.rows, options.cols, options.k].join("|"));
                } catch (e) {}
            }
            return null;
        }
        return api;
    }
    // ==== 모델 곡선 ====
    // 사각형을 그래프 영역으로 삼아 과학 교과서의 이상적 모델 곡선(정규분포·생장 곡선·하디-바인베르크 등)을 그린다.
    // 사각형 너비가 x 0→1, 높이가 y 0→1이고 종류마다 y를 [0, 1]로 정규화해 봉우리·점근선을 높이 %로 조절한다.
    function makeModelCurvesEngine() {
        var api = {label: "모델", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectModelCurves/settings";
            var MM = 2.834645669;
            var SEGMENTS = 16;      // 곡선 하나를 호길이로 등분하는 조각 수. 극값 고정점은 따로 더한다
            var SAMPLES = 512;      // 호길이 표·극값 탐색 표본 수
            var DASH_PATTERN = [2, 1];
            var WIDTH_STEP = 0.1;
            var WIDTH_SLIDER_MAX = 2;
            var WIDTH_MAX = 100;
            var POSITION_LIMIT_MM = 100;
            var OFFSET_STEP_MM = 0.1;
            var MAX_PARAM_ROWS = 4;
            var MAX_FLAGS = 3;

            // 곡선 종류. params는 숫자 행, flags는 체크박스, build(값들, 체크들)→그릴 곡선 목록.
            // 곡선은 curve(f(x)→y, 시작 x, 끝 x) / hump(...)처럼 고정점을 직접 두는 조각 / dashedLine(점근선).
            var TYPES = [
                { label: "정규분포",
                  params: [param("중심 위치", "%", 0, 100, 1, 50), param("폭 σ", "%", 1, 50, 1, 15), param("높이", "%", 1, 100, 1, 100)],
                  flags: [],
                  build: function(p) {
                      var mean = p[0] / 100, sigma = p[1] / 100, height = p[2] / 100;
                      return [curve(function(x) { var d = (x - mean) / sigma; return height * Math.exp(-d * d / 2); })];
                  } },
                { label: "이론적 생장 곡선 (J형, 지수)",
                  params: [param("가파름", "", 0.5, 10, 0.5, 4), param("높이", "%", 1, 100, 1, 100)],
                  flags: [],
                  build: function(p) {
                      var rate = p[0], height = p[1] / 100, top = Math.exp(rate) - 1;
                      return [curve(function(x) { return height * (Math.exp(rate * x) - 1) / top; })];
                  } },
                { label: "실제 생장 곡선 (S형, 로지스틱)",
                  params: [param("환경 수용력 K", "%", 1, 100, 1, 80), param("가파름", "", 1, 30, 1, 10), param("변곡점 위치", "%", 0, 100, 1, 50)],
                  flags: [flag("K 점선", true)],
                  build: function(p, f) {
                      var capacity = p[0] / 100, rate = p[1], middle = p[2] / 100;
                      var list = [curve(function(x) { return capacity / (1 + Math.exp(-rate * (x - middle))); })];
                      if (f[0]) list.push(dashedLine(0, capacity, 1, capacity));
                      return list;
                  } },
                { label: "하디-바인베르크 (p², 2pq, q²)",
                  params: [],
                  flags: [flag("AA (p²)", true), flag("Aa (2pq)", true), flag("aa (q²)", true)],
                  build: function(p, f) {
                      var list = [];
                      if (f[0]) list.push(curve(function(x) { return x * x; }));
                      if (f[1]) list.push(curve(function(x) { return 2 * x * (1 - x); }));
                      if (f[2]) list.push(curve(function(x) { return (1 - x) * (1 - x); }));
                      return list;
                  } },
                { label: "효소 반응 속도 (미카엘리스-멘텐)",
                  params: [param("Vmax", "%", 1, 100, 1, 90), param("Km 위치", "%", 1, 100, 1, 20)],
                  flags: [flag("Vmax 점선", true)],
                  build: function(p, f) {
                      var vmax = p[0] / 100, km = p[1] / 100;
                      var list = [curve(function(x) { return vmax * x / (km + x); })];
                      if (f[0]) list.push(dashedLine(0, vmax, 1, vmax));
                      return list;
                  } },
                { label: "산소 해리 곡선 (힐 식)",
                  params: [param("P50 위치", "%", 1, 100, 1, 26), param("힐 계수 n", "", 1, 5, 0.1, 2.7), param("높이", "%", 1, 100, 1, 100)],
                  flags: [],
                  build: function(p) {
                      var p50 = p[0] / 100, n = p[1], height = p[2] / 100, kn = Math.pow(p50, n);
                      return [curve(function(x) { var xn = Math.pow(x, n); return height * xn / (kn + xn); })];
                  } },
                { label: "생존 곡선 (Ⅰ·Ⅱ·Ⅲ형)",
                  params: [param("곡률", "", 1.5, 8, 0.5, 4)],
                  flags: [flag("Ⅰ형", true), flag("Ⅱ형", true), flag("Ⅲ형", true)],
                  build: function(p, f) {
                      var k = p[0], list = [];
                      if (f[0]) list.push(curve(function(x) { return 1 - Math.pow(x, k); }));
                      if (f[1]) list.push(curve(function(x) { return 1 - x; }));
                      if (f[2]) list.push(curve(function(x) { return Math.pow(1 - x, k); }));
                      return list;
                  } },
                { label: "활성화 에너지 (반응 좌표)",
                  params: [param("반응물 높이", "%", 0, 100, 1, 40), param("생성물 높이", "%", 0, 100, 1, 20),
                      param("활성화 에너지", "%", 1, 100, 1, 50), param("촉매 Ea", "%", 1, 100, 1, 25)],
                  flags: [flag("촉매 곡선", true)],
                  build: function(p, f) {
                      var list = [hump(p[0] / 100, p[1] / 100, p[2] / 100)];
                      if (f[0]) list.push(hump(p[0] / 100, p[1] / 100, p[3] / 100));
                      return list;
                  } },
                { label: "지수 감소 (반감기)",
                  params: [param("반감기 위치", "%", 1, 100, 1, 25), param("높이", "%", 1, 100, 1, 100)],
                  flags: [],
                  build: function(p) {
                      var rate = Math.LN2 / (p[0] / 100), height = p[1] / 100;
                      return [curve(function(x) { return height * Math.exp(-rate * x); })];
                  } },
                { label: "맥스웰-볼츠만 분포",
                  params: [param("봉우리 위치", "%", 5, 95, 1, 30), param("높이", "%", 1, 100, 1, 100)],
                  flags: [],
                  build: function(p) {
                      var peak = p[0] / 100, height = p[1] / 100;
                      return [curve(function(x) { var u = x / peak; return height * u * u * Math.exp(1 - u * u); })];
                  } },
                { label: "반비례 (보일 법칙)",
                  params: [param("시작 위치", "%", 1, 90, 1, 20), param("높이", "%", 1, 100, 1, 100)],
                  flags: [],
                  build: function(p) {
                      var start = p[0] / 100, height = p[1] / 100;
                      return [curve(function(x) { return height * start / x; }, start, 1)];
                  } },
                { label: "거듭제곱 (y = xⁿ)",
                  params: [param("지수 n", "", 0.2, 6, 0.1, 2), param("높이", "%", 1, 100, 1, 100)],
                  flags: [],
                  build: function(p) {
                      var n = p[0], height = p[1] / 100;
                      return [curve(function(x) { return height * Math.pow(x, n); })];
                  } },
                { label: "가열·냉각 곡선 (상태 변화)",
                  params: [param("녹는점", "%", 5, 90, 1, 30), param("끓는점", "%", 10, 95, 1, 70),
                      param("녹는 시간", "%", 0, 40, 1, 20), param("끓는 시간", "%", 0, 40, 1, 30)],
                  flags: [flag("냉각 곡선", false), flag("온도 점선", true)],
                  build: function(p, f) { return stateChange(p[0] / 100, p[1] / 100, p[2] / 100, p[3] / 100, f[0], f[1]); } },
                { label: "열평형 (두 물체 온도)",
                  params: [param("높은 온도", "%", 1, 100, 1, 85), param("낮은 온도", "%", 0, 99, 1, 15),
                      param("열평형 온도", "%", 0, 100, 1, 50), param("빠르기", "", 1, 20, 0.5, 6)],
                  flags: [flag("열평형 점선", false)],
                  build: function(p, f) {
                      var hot = Math.max(p[0], p[1]) / 100, cold = Math.min(p[0], p[1]) / 100;
                      var eq = Math.min(Math.max(p[2] / 100, cold), hot), k = p[3];
                      var list = [curve(function(x) { return eq + (hot - eq) * Math.exp(-k * x); }),
                          curve(function(x) { return eq + (cold - eq) * Math.exp(-k * x); })];
                      if (f[0]) list.push(dashedLine(0, eq, 1, eq));
                      return list;
                  } },
                { label: "비열 비교 (가열 시간–온도)",
                  params: [param("처음 온도", "%", 0, 90, 1, 10), param("A 오른 온도", "%", 1, 100, 1, 80),
                      param("B 오른 온도", "%", 1, 100, 1, 50), param("C 오른 온도", "%", 1, 100, 1, 30)],
                  flags: [flag("A", true), flag("B", true), flag("C", false)],
                  build: function(p, f) {
                      var start = p[0] / 100, list = [];
                      // 오른 온도: 가열 시간 끝(x = 1)까지 오른 양. 위 끝에 닿으면 거기서 멈춘다
                      for (var i = 0; i < 3; i++) {
                          if (!f[i]) continue;
                          var rise = p[i + 1] / 100, end = Math.min(1, (1 - start) / rise);
                          list.push(polyline([[0, start], [end, start + rise * end]], false));
                      }
                      return list;
                  } },
                { label: "샤를 법칙 (부피–온도)",
                  params: [param("0 ℃ 위치", "%", 5, 95, 1, 50), param("0 ℃ 부피", "%", 5, 95, 1, 50)],
                  flags: [flag("-273 ℃까지 점선", true)],
                  build: function(p, f) {
                      // 사각형 왼쪽 끝이 -273 ℃. 부피는 거기서 0이 되는 직선
                      var zero = p[0] / 100, volume = p[1] / 100, slope = volume / zero;
                      var end = Math.min(1, 1 / slope);
                      var list = [polyline([[zero, volume], [end, slope * end]], false)];
                      if (f[0]) list.push(polyline([[0, 0], [zero, volume]], true));
                      return list;
                  } },
                // 용해도 곡선: 물 100 g에 녹는 최대 g, 0~100 ℃ 10 ℃ 간격 실제 값. 가로·세로축 최대에 맞춰 그리고 위 끝에서 멈춘다
                { label: "용해도 곡선 (질산 칼륨·염화 나트륨·황산 구리)",
                  params: [param("가로축 최대", "℃", 20, 100, 10, 100), param("세로축 최대", "g", 10, 400, 10, 250)],
                  flags: [flag("질산 칼륨", true), flag("염화 나트륨", true), flag("황산 구리", true)],
                  build: function(p, f) {
                      return solubilityCurves([[13.3, 20.9, 31.6, 45.8, 63.9, 85.5, 110, 138, 169, 202, 246],
                          [35.7, 35.8, 36.0, 36.3, 36.6, 37.0, 37.3, 37.8, 38.4, 39.0, 39.8],
                          [14.3, 17.4, 20.7, 25.0, 28.5, 33.3, 40.0, 47.1, 55.0, 64.2, 75.4]], f, p[0], p[1]);
                  } },
                { label: "용해도 곡선 (질산 나트륨·염화 칼륨·붕산)",
                  params: [param("가로축 최대", "℃", 20, 100, 10, 100), param("세로축 최대", "g", 10, 400, 10, 200)],
                  flags: [flag("질산 나트륨", true), flag("염화 칼륨", true), flag("붕산", true)],
                  build: function(p, f) {
                      return solubilityCurves([[73, 80, 88, 96, 104, 114, 124, 136, 148, 161, 180],
                          [28.0, 31.2, 34.2, 37.2, 40.1, 42.6, 45.8, 48.8, 51.3, 53.9, 56.3],
                          [2.7, 3.6, 5.0, 6.6, 8.7, 11.5, 14.8, 18.6, 23.6, 30.4, 40.3]], f, p[0], p[1]);
                  } },
                { label: "기체 용해도 (온도·압력)",
                  params: [param("0 ℃ 높이", "%", 5, 50, 1, 40), param("줄어드는 빠르기", "", 0.5, 5, 0.1, 1.5)],
                  flags: [flag("압력 1배", true), flag("압력 2배", true)],
                  build: function(p, f) {
                      // 헨리 법칙: 압력이 2배면 녹는 양도 2배
                      var height = p[0] / 100, rate = p[1], list = [];
                      for (var i = 0; i < 2; i++) {
                          if (!f[i]) continue;
                          list.push((function(h) { return curve(function(x) { return h * Math.exp(-rate * x); }); })(height * (i + 1)));
                      }
                      return list;
                  } },
                { label: "순물질·혼합물 가열 (물·소금물)",
                  params: [param("끓는점", "%", 20, 85, 1, 60), param("소금물 차이", "%", 1, 10, 0.5, 4), param("오르는 구간", "%", 10, 80, 1, 35)],
                  flags: [flag("물", true), flag("소금물", true), flag("끓는점 점선", true)],
                  build: function(p, f) {
                      // 같은 빠르기로 오르고, 물은 끓는점에서 수평, 소금물은 더 높은 온도에서 끓기 시작해 천천히 계속 오른다
                      var start = 0.1, boil = p[0] / 100, gap = p[1] / 100, rise = p[2] / 100, list = [];
                      var rate = (boil - start) / rise;
                      var saltBoil = boil + gap, saltX = (saltBoil - start) / rate;
                      if (f[0]) list.push(polyline([[0, start], [rise, boil], [1, boil]], false));
                      if (f[1]) list.push(saltX < 1 ? polyline([[0, start], [saltX, saltBoil], [1, Math.min(1, saltBoil + gap * 2)]], false)
                          : polyline([[0, start], [1, start + rate]], false));
                      if (f[2]) list.push(polyline([[0, boil], [rise, boil]], true));
                      return list;
                  } },
                { label: "혼합물 가열 (물 + 에탄올)",
                  params: [param("에탄올 끓는 높이", "%", 20, 70, 1, 50), param("물 끓는 높이", "%", 40, 95, 1, 75), param("완만한 구간", "%", 5, 50, 1, 30)],
                  flags: [flag("온도 점선", true)],
                  build: function(p, f) {
                      // 오름 → 에탄올이 끓어 나가는 완만한 구간(조금씩 오름) → 다시 오름 → 물이 끓는 수평 구간
                      var start = 0.1, low = p[0] / 100, high = Math.max(p[1] / 100, low + 0.1), plateau = p[2] / 100;
                      var x1 = 0.2, x2 = x1 + plateau, lowEnd = low + (high - low) * 0.15, x3 = Math.min(0.95, x2 + 0.15);
                      var list = [polyline([[0, start], [x1, low], [x2, lowEnd], [x3, high], [1, high]], false)];
                      if (f[0]) {
                          list.push(polyline([[0, low], [x1, low]], true));
                          list.push(polyline([[0, high], [x3, high]], true));
                      }
                      return list;
                  } },
                { label: "질량–부피 (밀도 비교)",
                  params: [param("A 기울기", "%", 5, 400, 5, 150), param("B 기울기", "%", 5, 400, 5, 80), param("C 기울기", "%", 5, 400, 5, 40)],
                  flags: [flag("A", true), flag("B", true), flag("C", true)],
                  build: function(p, f) { return originLines(p, f); } },
                { label: "전압–전류 (저항 비교)",
                  params: [param("A 기울기", "%", 5, 400, 5, 150), param("B 기울기", "%", 5, 400, 5, 75), param("C 기울기", "%", 5, 400, 5, 40)],
                  flags: [flag("A", true), flag("B", true), flag("C", false)],
                  build: function(p, f) { return originLines(p, f); } },
                { label: "광합성량–빛의 세기·이산화 탄소 농도",
                  params: [param("최대 높이", "%", 10, 100, 1, 80), param("포화 위치", "%", 5, 100, 1, 45)],
                  flags: [flag("최대 점선", false)],
                  build: function(p, f) {
                      // 포화 위치에서 최대의 95%
                      var top = p[0] / 100, rate = 3 / (p[1] / 100);
                      var list = [curve(function(x) { return top * (1 - Math.exp(-rate * x)); })];
                      if (f[0]) list.push(dashedLine(0, top, 1, top));
                      return list;
                  } },
                { label: "광합성량–온도",
                  params: [param("최적 온도 위치", "%", 10, 90, 1, 60), param("높이", "%", 10, 100, 1, 80),
                      param("왼쪽 폭", "%", 5, 60, 1, 28), param("오른쪽 폭", "%", 5, 60, 1, 14)],
                  flags: [],
                  build: function(p) {
                      // 최적 온도까지 서서히 오르고 그 뒤로 빠르게 떨어진다. 양쪽 가우스를 봉우리에서 이어 붙인다
                      var peak = p[0] / 100, top = p[1] / 100, left = p[2] / 100, right = p[3] / 100;
                      return [curve(function(x) {
                          var d = (x - peak) / (x < peak ? left : right);
                          return top * Math.exp(-d * d);
                      })];
                  } }
            ];

            function param(label, unit, min, max, step, initial) {
                return {label: label, unit: unit, min: min, max: max, step: step, initial: initial};
            }
            function flag(label, initial) { return {label: label, initial: initial}; }
            function curve(fn, from, to) {
                return {fn: fn, from: from === undefined ? 0 : from, to: to === undefined ? 1 : to};
            }
            function dashedLine(x0, y0, x1, y1) {
                return {segments: [[[x0, y0], [x0 + (x1 - x0) / 3, y0 + (y1 - y0) / 3], [x1 - (x1 - x0) / 3, y1 - (y1 - y0) / 3], [x1, y1]]], dashed: true};
            }
            // 꺾은선: 점을 곧은 조각으로 잇고, 꺾이는 점은 모서리로 둔다
            function polyline(points, dashed) {
                var segments = [];
                for (var i = 1; i < points.length; i++) {
                    var a = points[i - 1], b = points[i];
                    segments.push([a, [a[0] + (b[0] - a[0]) / 3, a[1] + (b[1] - a[1]) / 3],
                        [b[0] - (b[0] - a[0]) / 3, b[1] - (b[1] - a[1]) / 3], b]);
                }
                return {segments: segments, dashed: dashed, corners: true};
            }
            // 가열 곡선: 고체 → 녹는 구간(수평) → 액체 → 끓는 구간(수평) → 기체. 오르는 구간은 기울기가 같아
            // 가로 길이가 오른 온도에 비례한다. 냉각이면 좌우를 뒤집는다. 온도 점선은 세로축에서 수평 구간까지
            function stateChange(melt, boil, meltTime, boilTime, cooling, guides) {
                var start = 0.05;
                melt = Math.max(melt, start + 0.02);
                boil = Math.max(boil, melt + 0.02);
                var top = Math.min(1, boil + (1 - boil) * 0.6);
                var flat = meltTime + boilTime;
                if (flat > 0.9) {
                    meltTime *= 0.9 / flat;
                    boilTime *= 0.9 / flat;
                }
                var rising = 1 - meltTime - boilTime;
                var totalRise = top - start;
                var x1 = rising * (melt - start) / totalRise;
                var x2 = x1 + meltTime;
                var x3 = x2 + rising * (boil - melt) / totalRise;
                var x4 = x3 + boilTime;
                var points = [[0, start], [x1, melt], [x2, melt], [x3, boil], [x4, boil], [1, top]];
                if (cooling) {
                    var flipped = [];
                    for (var i = points.length - 1; i >= 0; i--) flipped.push([1 - points[i][0], points[i][1]]);
                    points = flipped;
                }
                var list = [polyline(points, false)];
                if (guides) {
                    list.push(polyline([[0, melt], [cooling ? 1 - x2 : x1, melt]], true));
                    list.push(polyline([[0, boil], [cooling ? 1 - x4 : x3, boil]], true));
                }
                return list;
            }
            // 표(0, 10, … 100 ℃의 값)를 단조 3차 보간(프리치–칼슨)으로 이은 용해도 곡선. 가로 0~1이 0~가로축 최대 ℃,
            // 세로 1이 세로축 최대 g. 세로축 위로 나가면 닿는 온도에서 멈추고, 처음부터 넘으면 그리지 않는다
            function solubilityCurves(tables, flags, maxTemp, maxAmount) {
                var list = [];
                for (var i = 0; i < tables.length; i++) {
                    if (!flags[i]) continue;
                    var fn = (function(values) {
                        var n = values.length, slopes = [], tangents = [];
                        for (var j = 0; j < n - 1; j++) slopes.push((values[j + 1] - values[j]) / 10);
                        tangents.push(slopes[0]);
                        for (j = 1; j < n - 1; j++) tangents.push(slopes[j - 1] * slopes[j] <= 0 ? 0 : (slopes[j - 1] + slopes[j]) / 2);
                        tangents.push(slopes[n - 2]);
                        for (j = 0; j < n - 1; j++) {
                            if (slopes[j] === 0) { tangents[j] = 0; tangents[j + 1] = 0; continue; }
                            var a = tangents[j] / slopes[j], b = tangents[j + 1] / slopes[j], h = a * a + b * b;
                            if (h > 9) { tangents[j] = 3 * a / Math.sqrt(h) * slopes[j]; tangents[j + 1] = 3 * b / Math.sqrt(h) * slopes[j]; }
                        }
                        return function(x) {
                            var t = Math.max(0, Math.min(100, x * maxTemp));
                            var k = Math.min(n - 2, Math.floor(t / 10)), u = (t - 10 * k) / 10;
                            var h00 = (1 + 2 * u) * (1 - u) * (1 - u), h10 = u * (1 - u) * (1 - u), h01 = u * u * (3 - 2 * u), h11 = u * u * (u - 1);
                            return (h00 * values[k] + h10 * 10 * tangents[k] + h01 * values[k + 1] + h11 * 10 * tangents[k + 1]) / maxAmount;
                        };
                    })(tables[i]);
                    if (fn(0) > 1) continue;
                    var end = 1;
                    if (fn(1) > 1) {
                        var lo = 0, hi = 1;
                        for (var step = 0; step < 50; step++) {
                            var mid = (lo + hi) / 2;
                            if (fn(mid) > 1) hi = mid; else lo = mid;
                        }
                        end = lo;
                    }
                    list.push(curve(fn, 0, end));
                }
                return list;
            }
            // 원점을 지나는 직선 세 개: 기울기 % = 가로 끝(x = 1)에서의 높이. 위 끝에 닿으면 거기서 멈춘다
            function originLines(p, f) {
                var list = [];
                for (var i = 0; i < 3; i++) {
                    if (!f[i]) continue;
                    var slope = p[i] / 100, end = Math.min(1, 1 / slope);
                    list.push(polyline([[0, 0], [end, slope * end]], false));
                }
                return list;
            }
            // 반응 좌표 도표: 반응물 평탄 구간 → 봉우리(반응물 + Ea) → 생성물 평탄 구간. 손잡이는 모두 수평이라 매끈하다
            function hump(reactant, product, activation) {
                var flat = 0.12, peakX = 0.5, peakY = reactant + activation;
                function straight(x0, y0, x1, y1) {
                    return [[x0, y0], [x0 + (x1 - x0) / 3, y0], [x1 - (x1 - x0) / 3, y1], [x1, y1]];
                }
                function bend(x0, y0, x1, y1) {
                    return [[x0, y0], [x0 + (x1 - x0) / 2, y0], [x1 - (x1 - x0) / 2, y1], [x1, y1]];
                }
                return {segments: [
                    straight(0, reactant, flat, reactant),
                    bend(flat, reactant, peakX, peakY),
                    bend(peakX, peakY, 1 - flat, product),
                    straight(1 - flat, product, 1, product)
                ]};
            }

            var doc = app.activeDocument;
            // 선택이 없으면 마지막에 쓴 틀(없으면 기본 크기)을 대지 가운데에 놓는다
            var FRAME_KEY = PREF_KEY + "/frame";
            var DEFAULT_FRAME_MM = {w: 80, h: 60};
            var rect = null;
            var boxLeft, boxBottom, boxWidth, boxHeight;
            if (!noSelection) {
                rect = getSelectedRectangle(doc.selection);
                if (rect === null) return "그래프 영역이 될 사각형 하나를 선택해주세요. 가로·세로 변이 축에 나란해야 합니다.";
                var bounds = rect.geometricBounds; // [left, top, right, bottom]
                boxLeft = bounds[0];
                boxBottom = bounds[3];
                boxWidth = bounds[2] - bounds[0];
                boxHeight = bounds[1] - bounds[3];
                if (boxWidth <= 0 || boxHeight <= 0) return "너비와 높이가 0보다 큰 사각형을 선택해주세요.";
            } else {
                var frame = loadFrame(FRAME_KEY, DEFAULT_FRAME_MM.w, DEFAULT_FRAME_MM.h);
                var boardCenter = artboardCenter();
                boxWidth = frame.w * MM;
                boxHeight = frame.h * MM;
                boxLeft = boardCenter[0] - boxWidth / 2;
                boxBottom = boardCenter[1] - boxHeight / 2;
            }
            var rectWasHidden = rect !== null && rect.hidden;

            var typeIndex = 0;
            var values = [], flagValues = [];
            for (var t = 0; t < TYPES.length; t++) {
                values.push([]);
                flagValues.push([]);
                for (var pi = 0; pi < TYPES[t].params.length; pi++) values[t].push(TYPES[t].params[pi].initial);
                for (var fi = 0; fi < TYPES[t].flags.length; fi++) flagValues[t].push(TYPES[t].flags[fi].initial);
            }
            var strokeWidthPt = 0.3;
            var keepRect = true;
            var offsetXmm = 0, offsetYmm = 0;
            var previewEnabled = true;
            var previewGroup = null;

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다 (곡선 종류별 숫자 행의 처음 값은 TYPES의 initial)
            var DEFAULTS = {strokeWidthPt: strokeWidthPt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySavedSettings();

            var LABEL_WIDTH = 112;
            var SLIDER_WIDTH = 196;
            var dlg = page;

            var typeRow = dlg.add("group");
            typeRow.add("statictext", undefined, "곡선 종류:");
            var typeList = typeRow.add("dropdownlist", undefined, []);
            for (t = 0; t < TYPES.length; t++) typeList.add("item", TYPES[t].label);
            typeList.preferredSize.width = 250;
            typeList.selection = typeIndex;

            // 숫자 행·체크박스는 최대 개수만큼 만들어 두고 종류에 따라 라벨·범위만 바꾼다
            var optionPanel = addPanel(dlg, "옵션");
            var paramFields = [];
            for (pi = 0; pi < MAX_PARAM_ROWS; pi++) paramFields.push(addNumberField(optionPanel, "", "", 0, 1, 0, 1));
            var flagRow = optionPanel.add("group");
            flagRow.spacing = 12;
            var flagChecks = [];
            for (fi = 0; fi < MAX_FLAGS; fi++) {
                var check = flagRow.add("checkbox", undefined, "");
                check.preferredSize.width = 100;   // 나중에 바뀌는 글자가 잘리지 않게 폭을 미리 잡는다
                check.onClick = updatePreview;
                flagChecks.push(check);
            }

            var strokePanel = addPanel(dlg, "선");
            var widthField = addNumberField(strokePanel, "두께", "pt", strokeWidthPt, WIDTH_STEP, 0, WIDTH_SLIDER_MAX, DEFAULTS.strokeWidthPt);
            widthField.maximum = WIDTH_MAX;
            var keepCheck = strokePanel.add("checkbox", undefined, "사각형 유지 (끄면 확정할 때 지움)");
            keepCheck.value = keepRect;
            keepCheck.onClick = updatePreview;
            if (rect === null) {
                keepCheck.enabled = false;
                keepCheck.helpTip = "선택한 사각형이 없어 남기거나 지울 것이 없다";
            }

            var positionPanel = addPanel(dlg, "위치");
            var offsetXField = addNumberField(positionPanel, "가로", "mm", offsetXmm, OFFSET_STEP_MM, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetXmm);
            var offsetYField = addNumberField(positionPanel, "세로", "mm", offsetYmm, OFFSET_STEP_MM, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetYmm);
            // 위치는 곡선을 다시 만들지 않고 미리보기만 옮긴다
            bindOffsetField(offsetXField, true);
            bindOffsetField(offsetYField, false);

            applyTypeToRows();
            typeList.onChange = function() {
                if (!typeList.selection || typeList.selection.index === typeIndex) return;
                readFields(false);
                typeIndex = typeList.selection.index;
                applyTypeToRows();
                updatePreview();
            };

            // 탭 호스트가 부르는 훅
            api.setPreview = function(on) {
                previewEnabled = on;
                if (rect !== null) rect.selected = false;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                if (rect !== null) {
                    rect.hidden = rectWasHidden;
                    rect.selected = true;
                }
            };
            api.commit = function() {
                if (!readFields(true)) return false;
                if (currentSpecs().length === 0) {
                    alert("그릴 곡선이 없습니다. 곡선을 하나 이상 켜주세요.");
                    return false;
                }
                clearPreview();
                var group = buildGroup();
                moveItem(group, offsetXmm * MM, offsetYmm * MM);
                group.name = "Model Curve";
                if (rect !== null) {
                    rect.hidden = rectWasHidden;
                    saveFrame(FRAME_KEY, boxWidth / MM, boxHeight / MM);
                    if (!keepRect) rect.remove();
                }
                saveSettings();
                doc.selection = null;
                group.selected = true;
                return true;
            };

            // -------------------------------------------------------
            // 곡선 만들기
            // -------------------------------------------------------
            function currentSpecs() {
                return TYPES[typeIndex].build(values[typeIndex], flagValues[typeIndex]);
            }

            function buildGroup() {
                var specs = currentSpecs();
                var group = (rect !== null ? rect.parent : doc.activeLayer).groupItems.add();
                if (rect !== null) {
                    try { group.move(rect, ElementPlacement.PLACEBEFORE); } catch (e) {}
                }
                for (var i = 0; i < specs.length; i++) {
                    var path = drawSegments(group, specSegments(specs[i], boxWidth, boxHeight), boxLeft, boxBottom, specs[i].corners === true);
                    if (specs[i].dashed) try { path.strokeDashes = DASH_PATTERN; } catch (e2) {}
                }
                return group;
            }

            // 곡선 하나를 베지어 조각 목록 [[P0, P1, P2, P3], ...]으로. 좌표는 사각형 왼쪽 아래 기준 pt
            function specSegments(spec, width, height) {
                if (spec.fn) return fitCurve(spec, width, height);
                var scaled = [];
                for (var i = 0; i < spec.segments.length; i++) {
                    var seg = [];
                    for (var j = 0; j < 4; j++) seg.push([spec.segments[i][j][0] * width, spec.segments[i][j][1] * height]);
                    scaled.push(seg);
                }
                return scaled;
            }

            // y = f(x)를 표본으로 훑어 호길이 표를 만들고, 극값에는 고정점을 꼭 두고 나머지는 호길이로 등분한다.
            // 조각마다 접선 방향은 도함수에서, 손잡이 길이는 조각 중점이 곡선 위에 오도록 푼다.
            function fitCurve(spec, width, height) {
                var fn = spec.fn, from = spec.from, to = spec.to;
                var xs = [], px = [], py = [], cum = [0], i;
                for (i = 0; i <= SAMPLES; i++) {
                    var x = from + (to - from) * i / SAMPLES;
                    xs.push(x);
                    px.push(x * width);
                    py.push(fn(x) * height);
                    if (i > 0) cum.push(cum[i - 1] + Math.sqrt((px[i] - px[i - 1]) * (px[i] - px[i - 1]) + (py[i] - py[i - 1]) * (py[i] - py[i - 1])));
                }
                var total = cum[SAMPLES];

                var critical = [from];
                for (i = 1; i < SAMPLES; i++) {
                    if ((py[i] - py[i - 1]) * (py[i + 1] - py[i]) < 0) critical.push(refineExtremum(fn, xs[i - 1], xs[i + 1]));
                }
                critical.push(to);

                var anchors = [from];
                for (i = 1; i < critical.length; i++) {
                    var s0 = lengthAt(critical[i - 1]), s1 = lengthAt(critical[i]);
                    var pieces = Math.max(1, Math.round(SEGMENTS * (s1 - s0) / total));
                    for (var j = 1; j < pieces; j++) anchors.push(xAtLength(s0 + (s1 - s0) * j / pieces));
                    anchors.push(critical[i]);
                }

                var segments = [];
                for (i = 1; i < anchors.length; i++) {
                    var middle = xAtLength((lengthAt(anchors[i - 1]) + lengthAt(anchors[i])) / 2);
                    segments.push(fitSegment(fn, from, to, anchors[i - 1], anchors[i], middle, width, height));
                }
                return segments;

                function lengthAt(x) {
                    var t = (x - from) / (to - from) * SAMPLES;
                    var k = Math.floor(t);
                    if (k >= SAMPLES) return total;
                    if (k < 0) return 0;
                    return cum[k] + (cum[k + 1] - cum[k]) * (t - k);
                }
                function xAtLength(s) {
                    var lo = 0, hi = SAMPLES;
                    while (hi - lo > 1) {
                        var mid = (lo + hi) >> 1;
                        if (cum[mid] <= s) lo = mid; else hi = mid;
                    }
                    var span = cum[hi] - cum[lo];
                    return xs[lo] + (xs[hi] - xs[lo]) * (span > 0 ? (s - cum[lo]) / span : 0);
                }
            }

            // 기울기 부호가 바뀌는 [a, b] 안에서 극값 위치를 이분법으로 좁힌다
            function refineExtremum(fn, a, b) {
                var h = (b - a) * 0.001;
                var risingAtA = fn(a + h) - fn(a) > 0;
                for (var i = 0; i < 40; i++) {
                    var m = (a + b) / 2;
                    if ((fn(m + h) - fn(m - h) > 0) === risingAtA) a = m; else b = m;
                }
                return (a + b) / 2;
            }

            // 단위 접선. 정의역 끝에서는 한쪽 차분을 쓴다
            function tangentAt(fn, from, to, x, width, height) {
                var h = (to - from) * 0.000001;
                var a = Math.max(from, x - h), b = Math.min(to, x + h);
                var dx = (b - a) * width, dy = (fn(b) - fn(a)) * height;
                var length = Math.sqrt(dx * dx + dy * dy);
                if (length < 0.000000000001) return [1, 0];
                return [dx / length, dy / length];
            }

            // 조각의 베지어 중점 B(0.5)가 곡선의 호길이 중점과 같아지도록 손잡이 길이를 푼다.
            //   B(0.5) = (P0+P3)/2 + (3/8)(a·d0 − b·d1)
            // 접선이 나란하면(직선) 풀리지 않으므로 현 길이의 1/3로 둔다.
            function fitSegment(fn, from, to, x0, x1, xm, width, height) {
                var p0 = [x0 * width, fn(x0) * height], p3 = [x1 * width, fn(x1) * height];
                var d0 = tangentAt(fn, from, to, x0, width, height), d1 = tangentAt(fn, from, to, x1, width, height);
                var chord = Math.sqrt((p3[0] - p0[0]) * (p3[0] - p0[0]) + (p3[1] - p0[1]) * (p3[1] - p0[1]));
                var a = chord / 3, b = chord / 3;
                var wantX = (xm * width - (p0[0] + p3[0]) / 2) * 8 / 3;
                var wantY = (fn(xm) * height - (p0[1] + p3[1]) / 2) * 8 / 3;
                var determinant = d1[0] * d0[1] - d0[0] * d1[1];
                if (Math.abs(determinant) > 0.000001) {
                    var outOf = (d1[0] * wantY - d1[1] * wantX) / determinant;
                    var into = (d0[0] * wantY - d0[1] * wantX) / determinant;
                    if (isFinite(outOf) && isFinite(into) && outOf > 0 && into > 0 && outOf < chord * 2 && into < chord * 2) {
                        a = outOf;
                        b = into;
                    }
                }
                return [p0, [p0[0] + d0[0] * a, p0[1] + d0[1] * a], [p3[0] - d1[0] * b, p3[1] - d1[1] * b], p3];
            }

            function drawSegments(container, segments, originX, originY, corners) {
                var anchors = [], i;
                for (i = 0; i < segments.length; i++) anchors.push([originX + segments[i][0][0], originY + segments[i][0][1]]);
                var lastSegment = segments[segments.length - 1];
                anchors.push([originX + lastSegment[3][0], originY + lastSegment[3][1]]);

                var path = container.pathItems.add();
                path.setEntirePath(anchors);
                path.closed = false;
                for (i = 0; i < anchors.length; i++) {
                    var point = path.pathPoints[i];
                    var left = i > 0 ? segments[i - 1][2] : null;
                    var right = i < segments.length ? segments[i][1] : null;
                    point.leftDirection = left ? [originX + left[0], originY + left[1]] : anchors[i];
                    point.rightDirection = right ? [originX + right[0], originY + right[1]] : anchors[i];
                    point.pointType = (corners || i === 0 || i === segments.length) ? PointType.CORNER : PointType.SMOOTH;
                }
                path.filled = false;
                path.stroked = true;
                path.strokeWidth = strokeWidthPt;
                path.strokeColor = makeBlack();
                return path;
            }

            // K 100 검정. RGB 문서면 검정 RGB
            function makeBlack() {
                var color;
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    color = new CMYKColor();
                    color.cyan = 0; color.magenta = 0; color.yellow = 0; color.black = 100;
                } else {
                    color = new RGBColor();
                    color.red = 0; color.green = 0; color.blue = 0;
                }
                return color;
            }

            // -------------------------------------------------------
            // 미리보기
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                if (!readFields(false)) {
                    app.redraw();
                    return;
                }
                if (rect !== null) rect.hidden = (previewEnabled && !keepRect) ? true : rectWasHidden;
                if (!previewEnabled || currentSpecs().length === 0) {
                    app.redraw();
                    return;
                }
                previewGroup = buildGroup();
                moveItem(previewGroup, offsetXmm * MM, offsetYmm * MM);
                previewGroup.name = "Model Curve Preview";
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch (e) {}
                previewGroup = null;
            }

            // -------------------------------------------------------
            // 입력
            // -------------------------------------------------------
            // 종류에 맞춰 숫자 행·체크박스의 라벨과 범위를 바꾼다. 안 쓰는 행은 숨긴다
            function applyTypeToRows() {
                var type = TYPES[typeIndex];
                for (var i = 0; i < MAX_PARAM_ROWS; i++) {
                    var field = paramFields[i];
                    var used = i < type.params.length;
                    field.row.visible = used;
                    if (!used) continue;
                    var p = type.params[i];
                    field.label.text = p.label + (p.unit ? " (" + p.unit + "):" : ":");
                    field.step = p.step;
                    field.minimum = p.min;
                    field.maximum = p.max;
                    field.slider.minvalue = p.min;
                    field.slider.maxvalue = p.max;
                    field.slider.stepdelta = p.step;
                    field.slider.jumpdelta = p.step * 10;
                    field.initial = p.initial;
                    field.input.text = formatValue(values[typeIndex][i]);
                    syncSlider(field, values[typeIndex][i]);
                }
                for (i = 0; i < MAX_FLAGS; i++) {
                    var usedFlag = i < type.flags.length;
                    flagChecks[i].visible = usedFlag;
                    if (usedFlag) {
                        flagChecks[i].text = type.flags[i].label;
                        flagChecks[i].value = flagValues[typeIndex][i];
                    }
                }
            }

            function readFields(showAlert) {
                var type = TYPES[typeIndex];
                for (var i = 0; i < type.params.length; i++) {
                    var p = type.params[i];
                    var value = parseNumber(paramFields[i].input.text);
                    if (value === null || value < p.min || value > p.max) {
                        if (showAlert) alert(p.label + "은(는) " + p.min + "부터 " + p.max + p.unit + " 사이로 입력해주세요.");
                        return false;
                    }
                    values[typeIndex][i] = value;
                }
                for (i = 0; i < type.flags.length; i++) flagValues[typeIndex][i] = flagChecks[i].value;
                var width = parseNumber(widthField.input.text);
                if (width === null || width < 0 || width > WIDTH_MAX) {
                    if (showAlert) alert("선 두께는 0부터 " + WIDTH_MAX + "pt 사이로 입력해주세요.");
                    return false;
                }
                strokeWidthPt = width;
                keepRect = keepCheck.value;
                return true;
            }

            // -------------------------------------------------------
            // 설정 기억: v3 | 종류 | 두께 | 사각형 유지 | 가로 | 세로 | 종류별 "값,값;체크,체크" × 종류 수
            // -------------------------------------------------------
            function saveSettings() {
                var parts = ["v3", typeIndex, strokeWidthPt, keepRect ? 1 : 0, offsetXmm, offsetYmm];
                for (var t = 0; t < TYPES.length; t++) {
                    var bits = [];
                    for (var i = 0; i < flagValues[t].length; i++) bits.push(flagValues[t][i] ? 1 : 0);
                    parts.push(values[t].join(",") + ";" + bits.join(","));
                }
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySavedSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var parts = String(raw).split("|");
                if (parts[0] !== "v3" || parts.length !== 6 + TYPES.length) return;
                var type = parseInt(parts[1], 10);
                if (isFinite(type) && type >= 0 && type < TYPES.length) typeIndex = type;
                var width = parseNumber(parts[2]);
                if (width !== null && width >= 0 && width <= WIDTH_MAX) strokeWidthPt = width;
                keepRect = parts[3] !== "0";
                var offX = parseNumber(parts[4]), offY = parseNumber(parts[5]);
                if (offX !== null && Math.abs(offX) <= POSITION_LIMIT_MM) offsetXmm = offX;
                if (offY !== null && Math.abs(offY) <= POSITION_LIMIT_MM) offsetYmm = offY;
                // 종류별 값은 개수와 범위가 맞는 것만 살린다
                for (var t = 0; t < TYPES.length; t++) {
                    var halves = parts[6 + t].split(";");
                    var numbers = halves[0] === "" ? [] : halves[0].split(",");
                    var bits = (halves.length < 2 || halves[1] === "") ? [] : halves[1].split(",");
                    if (numbers.length !== TYPES[t].params.length || bits.length !== TYPES[t].flags.length) continue;
                    var restored = [], ok = true;
                    for (var i = 0; i < numbers.length; i++) {
                        var value = parseNumber(numbers[i]);
                        if (value === null || value < TYPES[t].params[i].min || value > TYPES[t].params[i].max) { ok = false; break; }
                        restored.push(value);
                    }
                    if (!ok) continue;
                    values[t] = restored;
                    for (i = 0; i < bits.length; i++) flagValues[t][i] = bits[i] === "1";
                }
            }

            // -------------------------------------------------------
            // 선택
            // -------------------------------------------------------
            function getSelectedRectangle(selection) {
                if (!selection || selection.length !== 1) return null;
                var item = selection[0];
                if (!item || item.typename !== "PathItem" || item.guides || item.clipping) return null;
                if (!item.closed || !item.pathPoints || item.pathPoints.length !== 4) return null;
                var xs = [];
                var ys = [];
                for (var i = 0; i < 4; i++) {
                    var point = item.pathPoints[i];
                    if (point.leftDirection[0] !== point.anchor[0] ||
                            point.leftDirection[1] !== point.anchor[1] ||
                            point.rightDirection[0] !== point.anchor[0] ||
                            point.rightDirection[1] !== point.anchor[1]) return null;
                    pushDistinct(xs, point.anchor[0]);
                    pushDistinct(ys, point.anchor[1]);
                }
                if (xs.length !== 2 || ys.length !== 2) return null;
                return item;
            }

            function pushDistinct(list, value) {
                for (var i = 0; i < list.length; i++) {
                    if (Math.abs(list[i] - value) < 0.01) return;
                }
                list.push(value);
            }

            // -------------------------------------------------------
            // 다이얼로그 부품
            // -------------------------------------------------------
            function addPanel(parent, title) {
                var panel = parent.add("panel", undefined, title);
                panel.orientation = "column";
                panel.alignChildren = "left";
                panel.spacing = 4;
                panel.margins = [10, 14, 10, 8];
                return panel;
            }

            // 숫자 조절 행: 라벨 (단위): | 입력창 | 스크롤바(‹ › 내장)
            function addNumberField(parent, labelText, unit, value, step, minimum, maximum, initial) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.spacing = 6;
                var label = row.add("statictext", undefined, labelText + (unit ? " (" + unit + "):" : ":"));
                label.preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatValue(value));
                input.characters = 6;
                input.justify = "center";
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";

                var field = {row: row, label: label, input: input, slider: slider, reset: reset, step: step,
                    minimum: minimum, maximum: maximum, syncing: false, initial: initial};

                slider.onChanging = function() {
                    if (field.syncing) return;
                    // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
                    var sliderStep = Number(slider.stepdelta);
                    if (!(sliderStep > 0)) sliderStep = field.step;
                    input.text = formatValue(clampValue(roundToStep(slider.value, sliderStep), field.minimum, field.maximum));
                    commitField(field);
                };
                input.onChanging = function() { commitField(field); };
                input.onChange = function() {
                    var parsed = parseNumber(input.text);
                    if (parsed === null) parsed = field.minimum;
                    parsed = clampValue(parsed, field.minimum, field.maximum);
                    input.text = formatValue(parsed);
                    syncSlider(field, parsed);
                    commitField(field);
                };
                // 입력창에 처음 값을 친 것과 같은 경로
                reset.onClick = function() {
                    input.text = formatValue(field.initial);
                    input.onChange();
                };
                return field;
            }

            function commitField(field) {
                if (field.onCommit) field.onCommit();
                else updatePreview();
            }

            function bindOffsetField(field, isX) {
                field.onCommit = function() {
                    var value = parseNumber(field.input.text);
                    if (value === null) return;
                    value = clampValue(value, field.minimum, field.maximum);
                    var delta = (value - (isX ? offsetXmm : offsetYmm)) * MM;
                    if (isX) offsetXmm = value;
                    else offsetYmm = value;
                    if (delta === 0 || previewGroup === null) return;
                    moveItem(previewGroup, isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                };
            }

            function moveItem(item, deltaX, deltaY) {
                if (item === null || (deltaX === 0 && deltaY === 0)) return;
                try { item.translate(deltaX, deltaY); } catch (e) {}
            }

            // 슬라이더 범위를 넘는 값은 입력칸에만 남기고 슬라이더는 끝에 붙여 둔다
            function syncSlider(field, value) {
                field.syncing = true;
                field.slider.value = clampValue(value, field.slider.minvalue, field.slider.maxvalue);
                field.syncing = false;
            }

            function clampValue(value, minimum, maximum) {
                if (value < minimum) return minimum;
                if (value > maximum) return maximum;
                return value;
            }

            function roundToStep(value, step) {
                return Math.round(value / step) * step;
            }

            function parseNumber(text) {
                var normalized = String(text).replace(/,/g, ".").replace(/^\s+|\s+$/g, "");
                if (normalized === "") return null;
                var value = Number(normalized);
                return isFinite(value) ? value : null;
            }

            function formatValue(value) {
                return String(Math.round(value * 100) / 100);
            }
            return null;
        }
        return api;
    }

    // ==== 원그래프 ====
    // 선택한 원을 바깥 지름으로 삼아 파이·도넛 그래프를 그린다. 항목 수(2~7)·이름·비율을 대화상자에서 넣고,
    // 세포 주기 탭과 같은 조절점 슬라이더로 비율을 끈다(합계 항상 100%). 빈 이름은 기호(A·㉠·ⓐ)를 큰 비율부터 채우고,
    // 기준 % 미만 항목은 바깥에 지시선 라벨, 나머지는 안쪽 라벨을 둔다. 채움은 큰 항목부터 K0·K10·K20…이다.
    // 입체를 켜면 돌출 깊이와 기울기로 평행 투영한다. 옆띠(도넛이면 구멍 뒷벽 먼저)를 그린 뒤 윗면으로 덮는
    // 화가 순서라 숨은선 계산이 없다. 베지어 호는 아핀 변환을 그대로 따르므로 3D 핸들을 투영하면 타원 호가 된다.
    function makePieChartEngine() {
        var api = {label: "원", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectPieChart/settings";
            var MM_TO_PT = 2.83464567;
            var LINE_WIDTH = 0.3;
            var LABEL_FONT_SIZE = 8;
            var CIRCLED_FONT_SIZE = 9;          // ㉠ ⓐ (바탕체, 세포 주기 탭과 같다)
            var MIN_COUNT = 2;
            var MAX_COUNT = 7;
            var MIN_SECTOR_PERCENT = 1;
            var FILL_STEP_K = 10;               // 큰 항목부터 K0, K10, K20…
            var WALL_EXTRA_K = 20;              // 입체 옆면은 윗면보다 이만큼 어둡다
            var INSIDE_LABEL_RADIUS = 0.6;      // 파이 안쪽 라벨 자리(반지름 비율). 도넛은 고리 가운데
            var LEADER_ANCHOR_RADIUS = 0.75;    // 지시선이 시작하는 자리(반지름 비율). 도넛은 고리 가운데
            var LEADER_GAP_MM = 2.5;            // 지시선 꺾이는 점이 그래프 윤곽 밖으로 나가는 거리
            var LEADER_TAIL_MM = 3;             // 꺾인 뒤 가로 선의 최소 길이
            var LEADER_REACH = 0.5;             // 줄이 밀렸을 때 꺾이는 점의 x가 반지름 방향으로 더 나갈 수 있는 한계(반지름 비율)
            var LABEL_TEXT_GAP_MM = 1;          // 가로 선 끝과 글자 사이
            var LABEL_ROW_GAP = LABEL_FONT_SIZE * 1.7;  // 지시선 라벨 줄 간격(pt)
            var SILHOUETTE_SAMPLES = 60;        // 윤곽 다각형에 쓰는 원 하나당 표본 수
            var POSITION_LIMIT_MM = 100;
            var PREVIEW_NAME = "Pie Chart Preview";
            var SYMBOL_SETS = [
                {display: "A", first: 0x41},
                {display: String.fromCharCode(0x3260), first: 0x3260},
                {display: String.fromCharCode(0x24D0), first: 0x24D0}
            ];
            var DEFAULT_PERCENTS = [40, 25, 15, 10, 5, 3, 2];

            var doc = app.activeDocument;
            var OUTER_RANGE_MM = [5, 500];
            // 선택이 없으면 마지막에 쓴 지름(없으면 기본 크기)의 원을 대지 가운데에 놓는다
            var FRAME_KEY = PREF_KEY + "/frame";
            var DEFAULT_FRAME_MM = {w: 50, h: 50};
            var source = null;
            var baseCenter, outerMm;
            var selectedDiameterMm = 0;   // 선택한 원의 지름. 확인할 때 틀로 기억한다
            if (!noSelection) {
                source = getSelectedCircle(doc.selection);
                if (source === null) return "원 하나를 선택해주세요 (그 원의 지름이 원그래프의 바깥 지름이 됩니다).";
                var sourceBounds = source.geometricBounds; // [left, top, right, bottom]
                baseCenter = [(sourceBounds[0] + sourceBounds[2]) / 2, (sourceBounds[1] + sourceBounds[3]) / 2];
                // 외경은 선택한 원의 지름에서 시작한다. 바꾸면 원의 가운데를 기준으로 커지거나 작아진다
                outerMm = (sourceBounds[2] - sourceBounds[0]) / MM_TO_PT;   // 손대기 전에는 원 지름 그대로 (반올림 없음)
                selectedDiameterMm = outerMm;
            } else {
                baseCenter = artboardCenter();
                outerMm = Math.min(Math.max(loadFrame(FRAME_KEY, DEFAULT_FRAME_MM.w, DEFAULT_FRAME_MM.h).w, OUTER_RANGE_MM[0]), OUTER_RANGE_MM[1]);
            }
            var outerR = outerMm * MM_TO_PT / 2;
            var sourceWasHidden = source !== null && source.hidden;

            var korFont = getFont("SpoqaHanSansNeo-Regular");
            var engFont = getFont("GSMediumB1");
            var circledFont = getFont("Batang");
            var mathFont = getFont("HancomEQN") || engFont;

            var count = 3;
            var labels = ["", "", "", "", "", "", ""];
            var percents = DEFAULT_PERCENTS.slice();
            var symbolSet = 1;
            var leaderMaxPercent = 10;
            var innerMm = 0;
            var spinDeg = 0;
            var solidOn = false;
            var depthMm = 4;
            var tiltXDeg = 55;
            var tiltYDeg = 0;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            var previewGroup = null;
            var previewSignature = "";        // 마지막으로 그린 미리보기의 설정. 같으면 다시 그리지 않는다

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다 (외경은 선택한 원의 지름)
            var DEFAULTS = {leaderMaxPercent: leaderMaxPercent, outerMm: outerMm, innerMm: innerMm, spinDeg: spinDeg, depthMm: depthMm, tiltXDeg: tiltXDeg, tiltYDeg: tiltYDeg, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySavedSettings();
            percents = normalizeShares(percents, count, MIN_SECTOR_PERCENT);

            var LABEL_WIDTH = 96;
            // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
            var SLIDER_WIDTH = 196;
            // 구간 슬라이더: 경계 조절점(항목 수 - 1개)을 끌어 비율을 정한다 (합계 항상 100%)
            var SECTOR_SLIDER_HEIGHT = 34;
            var SECTOR_SLIDER_WIDTH = 360;     // 숫자 행(라벨·입력창·스크롤바) 폭. customView는 기본 폭이 커서 창을 옆으로 늘린다
            var SECTOR_SLIDER_PAD = 8;         // 조절점이 양 끝에서 잘리지 않도록 비우는 폭(px)
            var THUMB_HALF_WIDTH = 5;
            var THUMB_GRAB_RADIUS = 12;        // 이 거리(px) 안에서 클릭하면 조절점을 잡는다
            var SECTOR_DRAG_STEP = 0.5;

            var dlg = page;

            var itemPanel = addPanel(dlg, "항목");
            var countRow = itemPanel.add("group");
            countRow.alignChildren = ["left", "center"];
            var countCaption = countRow.add("statictext", undefined, "항목 수:");
            countCaption.preferredSize.width = LABEL_WIDTH;
            for (var n = MIN_COUNT; n <= MAX_COUNT; n++) {
                var countRadio = countRow.add("radiobutton", undefined, String(n));
                countRadio.value = (count === n);
                countRadio.onClick = makeCountHandler(n);
            }
            // 항목 행은 최대 수만큼 만들어 두고 항목 수 밖의 행은 끈다
            var itemRows = [];
            for (var s = 0; s < MAX_COUNT; s++) {
                var itemRow = itemPanel.add("group");
                itemRow.alignChildren = ["left", "center"];
                var itemCaption = itemRow.add("statictext", undefined, "항목 " + (s + 1) + ":");
                itemCaption.preferredSize.width = LABEL_WIDTH;
                var nameInput = itemRow.add("edittext", undefined, labels[s]);
                nameInput.characters = 12;
                nameInput.helpTip = "비워 두면 기호(A·㉠·ⓐ)가 큰 비율부터 차례로 들어갑니다";
                var percentInput = itemRow.add("edittext", undefined, formatNumber(percents[s], 1));
                percentInput.characters = 5;
                percentInput.justify = "right";
                itemRow.add("statictext", undefined, "%");
                nameInput.onChange = makeNameHandler(s);
                percentInput.onChange = makePercentHandler(s);
                itemRows.push({row: itemRow, nameInput: nameInput, percentInput: percentInput});
            }
            var symbolRow = itemPanel.add("group");
            symbolRow.alignChildren = ["left", "center"];
            var symbolCaption = symbolRow.add("statictext", undefined, "빈 이름 기호:");
            symbolCaption.preferredSize.width = LABEL_WIDTH;
            for (var c = 0; c < SYMBOL_SETS.length; c++) {
                var symbolRadio = symbolRow.add("radiobutton", undefined, SYMBOL_SETS[c].display);
                symbolRadio.value = (symbolSet === c);
                symbolRadio.onClick = makeSymbolHandler(c);
            }
            var sectorSlider = itemPanel.add("customView");
            sectorSlider.alignment = ["left", "top"];
            sectorSlider.preferredSize = [SECTOR_SLIDER_WIDTH, SECTOR_SLIDER_HEIGHT];
            sectorSlider.onDraw = drawSectorSlider;
            var dragBoundary = -1;
            sectorSlider.addEventListener("mousedown", function(event) {
                dragBoundary = nearestBoundary(event.clientX);
                if (dragBoundary < 0) return;
                moveDraggedBoundary(event.clientX);
            });
            sectorSlider.addEventListener("mousemove", function(event) {
                if (dragBoundary < 0) return;
                moveDraggedBoundary(event.clientX);
            });
            sectorSlider.addEventListener("mouseup", function(event) {
                if (dragBoundary < 0) return;
                moveDraggedBoundary(event.clientX);
                dragBoundary = -1;
            });
            var leaderControls = addValueRow(itemPanel, "지시선 기준", "%", leaderMaxPercent, 0, 50, 1, 0, DEFAULTS.leaderMaxPercent);
            leaderControls.input.helpTip = leaderControls.slider.helpTip = "이 비율 미만인 항목은 바깥에 지시선으로 이름을 답니다";

            var shapePanel = addPanel(dlg, "모양");
            var outerControls = addValueRow(shapePanel, "외경", "mm", outerMm, OUTER_RANGE_MM[0], OUTER_RANGE_MM[1], 0.5, 1, DEFAULTS.outerMm);
            outerControls.input.helpTip = outerControls.slider.helpTip = "선택한 원의 지름(선택이 없으면 마지막에 쓴 지름)에서 시작합니다. 바꾸면 원의 가운데를 기준으로 커지거나 작아집니다";
            var innerControls = addValueRow(shapePanel, "내경", "mm", innerMm, 0, Math.max(0.5, outerMm - 1), 0.5, 1, DEFAULTS.innerMm);
            innerControls.input.helpTip = innerControls.slider.helpTip = "0이면 파이, 크면 도넛";
            var spinControls = addValueRow(shapePanel, "회전", "°", spinDeg, -180, 180, 1, 0, DEFAULTS.spinDeg);
            spinControls.input.helpTip = spinControls.slider.helpTip = "첫 항목이 시작하는 자리. 0이면 12시, +면 시계 방향";
            var solidCheck = shapePanel.add("checkbox", undefined, "입체 (돌출·기울기)");
            solidCheck.value = solidOn;
            var depthControls = addValueRow(shapePanel, "돌출 깊이", "mm", depthMm, 0.5, 50, 0.5, 1, DEFAULTS.depthMm);
            var tiltXControls = addValueRow(shapePanel, "위아래 기울기", "°", tiltXDeg, -85, 85, 1, 0, DEFAULTS.tiltXDeg);
            tiltXControls.input.helpTip = tiltXControls.slider.helpTip = "+면 위쪽 가장자리가 멀어지며 눕는다. 0이면 위에서 본 평면";
            var tiltYControls = addValueRow(shapePanel, "좌우 기울기", "°", tiltYDeg, -85, 85, 1, 0, DEFAULTS.tiltYDeg);
            tiltYControls.input.helpTip = tiltYControls.slider.helpTip = "+면 오른쪽 가장자리가 멀어진다";

            var positionPanel = addPanel(dlg, "위치");
            var offsetXControls = addValueRow(positionPanel, "가로", "mm", offsetXmm,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.1, 1, DEFAULTS.offsetXmm);
            var offsetYControls = addValueRow(positionPanel, "세로", "mm", offsetYmm,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.1, 1, DEFAULTS.offsetYmm);

            bindValueRow(leaderControls, function() { return leaderMaxPercent; }, function(value) { leaderMaxPercent = value; });
            bindValueRow(outerControls, function() { return outerMm; }, function(value) {
                outerMm = value;
                outerR = value * MM_TO_PT / 2;
                limitInnerDiameter();
            });
            bindValueRow(innerControls, function() { return innerMm; }, function(value) { innerMm = value; });
            bindValueRow(spinControls, function() { return spinDeg; }, function(value) { spinDeg = value; });
            bindValueRow(depthControls, function() { return depthMm; }, function(value) { depthMm = value; });
            bindValueRow(tiltXControls, function() { return tiltXDeg; }, function(value) { tiltXDeg = value; });
            bindValueRow(tiltYControls, function() { return tiltYDeg; }, function(value) { tiltYDeg = value; });
            bindPositionRow(offsetXControls, function() { return offsetXmm; }, function(value) { offsetXmm = value; });
            bindPositionRow(offsetYControls, function() { return offsetYmm; }, function(value) { offsetYmm = value; });
            solidCheck.onClick = function() {
                solidOn = solidCheck.value;
                refreshSolidRows();
                updatePreview();
            };

            removeLeftoverPreviews();
            refreshItemRows();
            refreshSolidRows();
            limitInnerDiameter();

            // 탭 호스트가 부르는 훅. 이 탭이 켜져 있는 동안만 원본 원을 숨긴다
            api.setPreview = function(on) {
                previewEnabled = on;
                if (source !== null) {
                    source.hidden = true;
                    source.selected = false;
                }
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                if (source !== null) {
                    source.hidden = sourceWasHidden;
                    source.selected = true;
                }
            };
            api.commit = function() {
                clearPreview();
                var finalGroup;
                try {
                    finalGroup = buildChart();
                } catch (e) {
                    if (source !== null) source.hidden = sourceWasHidden;
                    alert("원그래프를 만들지 못했습니다: " + e + " (" + e.line + "행)");
                    return false;
                }
                finalGroup.name = "Pie Chart";
                if (source !== null) source.remove();
                saveSettings();
                var framedMm = source !== null ? selectedDiameterMm : outerMm;
                saveFrame(FRAME_KEY, framedMm, framedMm);
                doc.selection = null;
                try { finalGroup.selected = true; } catch (selectError) {}
                return true;
            };

            // -------------------------------------------------------
            // 미리보기
            // -------------------------------------------------------
            // Illustrator는 연속 DOM 수정 중 간헐적으로 오류를 던진다. 여기서 잡지 않으면 미리보기가 캔버스에 남는다
            function updatePreview() {
                if (!previewEnabled) {
                    clearPreview();
                    app.redraw();
                    return;
                }
                var signature = settingsKey();
                if (previewGroup !== null && signature === previewSignature) return;
                clearPreview();
                try {
                    previewGroup = buildChart();
                    previewGroup.name = PREVIEW_NAME;
                    previewSignature = signature;
                } catch (e) {
                    previewGroup = null;
                }
                app.redraw();
            }

            function settingsKey() {
                return [count, labels.join(String.fromCharCode(1)), percents.join(","), symbolSet, leaderMaxPercent, outerMm, innerMm, spinDeg,
                    solidOn ? 1 : 0, depthMm, tiltXDeg, tiltYDeg, offsetXmm, offsetYmm].join("|");
            }

            function clearPreview() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch (e) {}
                previewGroup = null;
            }

            // 이전 실행이 오류로 중단되며 남긴 미리보기를 정리한다 (이름이 고유해 안전)
            function removeLeftoverPreviews() {
                for (var i = doc.groupItems.length - 1; i >= 0; i--) {
                    try {
                        if (doc.groupItems[i].name === PREVIEW_NAME) doc.groupItems[i].remove();
                    } catch (e) {}
                }
            }

            // 그리다 실패하면 반쯤 만든 그룹을 지우고 오류를 다시 던진다 (유령 조각 방지)
            function buildChart() {
                var group = (source !== null ? source.parent : doc.activeLayer).groupItems.add();
                try {
                    if (source !== null) group.move(source, ElementPlacement.PLACEBEFORE);
                    drawChart(group);
                } catch (e) {
                    try { group.remove(); } catch (removeError) {}
                    throw e;
                }
                return group;
            }

            // -------------------------------------------------------
            // 도형 생성
            // -------------------------------------------------------
            // 모델 좌표: 원 가운데가 원점, 원판은 XY 평면, 윗면 z = +깊이/2, 아랫면 z = -깊이/2. 기울기 0이면 그린 그대로 보인다
            function drawChart(group) {
                var view = viewMatrixFor(spinDeg, solidOn ? tiltXDeg : 0, solidOn ? tiltYDeg : 0);
                var center = [baseCenter[0] + offsetXmm * MM_TO_PT, baseCenter[1] + offsetYmm * MM_TO_PT];
                var depth = solidOn ? depthMm * MM_TO_PT : 0;
                var innerR = Math.min(innerMm * MM_TO_PT / 2, Math.max(0, outerR - 1));
                var top = depth / 2;
                var bottom = -depth / 2;
                var black = makeGray(100);
                var bounds = sectorBounds(percents, count);
                var ranks = rankBySize(percents, count);
                var names = assignNames(labels, percents, count, SYMBOL_SETS[symbolSet].first);
                var i;

                function project(p) {
                    var v = applyMatrix(view, p);
                    return [center[0] + v[0], center[1] + v[1]];
                }

                // 옆면: 바깥벽은 시선 쪽 반원이, 구멍 안벽은 그 반대쪽 반원이 보인다. 똑바로 내려다보면(기울기 0) 옆면이 없다
                var wallTilt = Math.sqrt(view[2][0] * view[2][0] + view[2][1] * view[2][1]);
                if (depth > 0 && wallTilt > 1e-6) {
                    var phi = Math.atan2(view[2][1], view[2][0]);
                    if (innerR > 0) drawWalls(innerR, false);   // 구멍 뒷벽을 먼저 그려 윗면이 덮게 한다
                    drawWalls(outerR, true);
                }

                for (i = 0; i < count; i++) {
                    var sectorPoints = innerR > 0
                        ? arc3D(outerR, top, bounds[i], bounds[i + 1] - bounds[i]).concat(arc3D(innerR, top, bounds[i + 1], bounds[i] - bounds[i + 1]))
                        : [cornerPoint([0, 0, top])].concat(arc3D(outerR, top, bounds[i], bounds[i + 1] - bounds[i]));
                    var sector = buildPath(group, projectPoints(sectorPoints, project), true);
                    fillAndStroke(sector, makeGray(ranks[i] * FILL_STEP_K), black);
                }

                // 라벨: 기준 이상은 안쪽, 미만은 바깥 지시선. 지시선은 투영된 반지름 방향으로 윤곽 밖까지 나간 뒤 가로로 꺾인다
                var hull = silhouetteHull(project, outerR, top, bottom);
                var leaders = [];
                for (i = 0; i < count; i++) {
                    var mid = (bounds[i] + bounds[i + 1]) / 2;
                    var text = names[i] + " " + formatNumber(percents[i], 1) + " %";
                    var ringR = innerR > 0 ? (innerR + outerR) / 2 : 0;
                    if (percents[i] >= leaderMaxPercent) {
                        var labelR = innerR > 0 ? ringR : outerR * INSIDE_LABEL_RADIUS;
                        addLabel(group, text, project([labelR * Math.cos(mid), labelR * Math.sin(mid), top]), 0, black);
                        continue;
                    }
                    var anchorR = innerR > 0 ? ringR : outerR * LEADER_ANCHOR_RADIUS;
                    var anchor = project([anchorR * Math.cos(mid), anchorR * Math.sin(mid), top]);
                    var dir = unitVector(applyMatrix(view, [Math.cos(mid), Math.sin(mid), 0]));
                    if (dir === null) dir = [Math.cos(mid), Math.sin(mid)];
                    var exitT = rayExitDistance(hull, anchor, dir) + LEADER_GAP_MM * MM_TO_PT;
                    leaders.push({text: text, anchor: anchor, dir: dir, exitT: exitT,
                        side: dir[0] >= 0 ? 1 : -1, y: anchor[1] + dir[1] * exitT});
                }
                drawLeaders(1);
                drawLeaders(-1);

                function drawWalls(radius, outward) {
                    for (var w = 0; w < count; w++) {
                        var spans = visibleWallSpans(bounds[w], bounds[w + 1], phi, outward);
                        for (var q = 0; q < spans.length; q++) {
                            var from = spans[q][1], to = spans[q][0];
                            var points = arc3D(radius, top, from, to - from).concat(arc3D(radius, bottom, to, from - to));
                            var piece = buildPath(group, projectPoints(points, project), true);
                            fillAndStroke(piece, makeGray(Math.min(100, ranks[w] * FILL_STEP_K + WALL_EXTRA_K)), black);
                        }
                    }
                }

                // 한쪽(오른쪽 +1, 왼쪽 -1)의 지시선 라벨을 위에서 아래로 줄 세운다. 글자 왼끝(왼쪽은 오른끝)은 한 세로선에 맞춘다
                function drawLeaders(side) {
                    var items = [];
                    for (var a = 0; a < leaders.length; a++) if (leaders[a].side === side) items.push(leaders[a]);
                    if (items.length === 0) return;
                    items.sort(function(p, q) { return q.y - p.y; });
                    var ys = [];
                    for (a = 0; a < items.length; a++) ys.push(items[a].y);
                    ys = spreadRows(ys, LABEL_ROW_GAP);
                    var gap = LEADER_GAP_MM * MM_TO_PT;
                    var column = null;
                    for (a = 0; a < items.length; a++) {
                        var item = items[a];
                        // 꺾이는 점은 반드시 줄 높이에 둔다(둘째 선이 항상 가로). 반지름 방향으로 줄에 닿는 자리를 쓰되,
                        // 줄이 밀려 닿지 않으면 한계 안의 반지름 방향 x만 따오고, 그 높이에서 윤곽에 걸리면 윤곽 밖으로 민다
                        var tRow = Math.abs(item.dir[1]) > 1e-6 ? (ys[a] - item.anchor[1]) / item.dir[1] : item.exitT;
                        var elbowX = item.anchor[0] + item.dir[0] * clamp(tRow, item.exitT, item.exitT + outerR * LEADER_REACH);
                        var edge = hullExtremeXAt(hull, ys[a], side);
                        if (edge !== null) elbowX = side > 0 ? Math.max(elbowX, edge + gap) : Math.min(elbowX, edge - gap);
                        item.elbow = [elbowX, ys[a]];
                        item.rowY = ys[a];
                        if (column === null || (side > 0 ? elbowX > column : elbowX < column)) column = elbowX;
                    }
                    column += side * LEADER_TAIL_MM * MM_TO_PT;
                    for (a = 0; a < items.length; a++) {
                        var line = group.pathItems.add();
                        line.setEntirePath([items[a].anchor, items[a].elbow, [column, items[a].rowY]]);
                        line.closed = false;
                        line.filled = false;
                        line.stroked = true;
                        line.strokeColor = black;
                        line.strokeWidth = LINE_WIDTH;
                        line.strokeCap = StrokeCap.BUTTENDCAP;
                        line.strokeJoin = StrokeJoin.BEVELENDJOIN;
                        line.strokeDashes = [];
                        addLabel(group, items[a].text, [column + side * LABEL_TEXT_GAP_MM * MM_TO_PT, items[a].rowY], side, black);
                    }
                }
            }

            // 12시에서 시계 방향으로 도는 항목 경계 각도(라디안, 감소). 길이는 항목 수 + 1
            function sectorBounds(values, n) {
                var total = 0;
                for (var i = 0; i < n; i++) total += values[i];
                var out = [Math.PI / 2];
                var cumulative = 0;
                for (i = 0; i < n; i++) {
                    cumulative += values[i];
                    out.push(Math.PI / 2 - cumulative / total * Math.PI * 2);
                }
                return out;
            }

            // ranks[i] = 비율 순위 (0이 가장 큼, 같으면 앞 항목이 먼저)
            function rankBySize(values, n) {
                var order = [];
                for (var i = 0; i < n; i++) order.push(i);
                order.sort(function(a, b) { return values[b] - values[a] || a - b; });
                var ranks = [];
                for (i = 0; i < n; i++) ranks[order[i]] = i;
                return ranks;
            }

            // 빈 이름(공백만 있는 것도)은 큰 비율부터 firstCode, firstCode+1… 기호를 넣는다
            function assignNames(texts, values, n, firstCode) {
                var names = [];
                var empty = [];
                for (var i = 0; i < n; i++) {
                    names.push(String(texts[i] || "").replace(/^\s+|\s+$/g, ""));
                    if (names[i] === "") empty.push(i);
                }
                empty.sort(function(a, b) { return values[b] - values[a] || a - b; });
                for (var k = 0; k < empty.length; k++) names[empty[k]] = String.fromCharCode(firstCode + k);
                return names;
            }

            // 앞 n개를 합계 100%로 맞춘다. 최소보다 작은 항목은 최소로 올리고 그만큼 가장 큰 항목에서 뺀다
            function normalizeShares(values, n, minimum) {
                var out = values.slice();
                var total = 0;
                for (var i = 0; i < n; i++) total += Math.max(0, out[i]);
                for (i = 0; i < n; i++) out[i] = total > 0 ? Math.max(0, out[i]) * 100 / total : 100 / n;
                for (i = 0; i < n; i++) {
                    if (out[i] >= minimum) continue;
                    var largest = 0;
                    for (var j = 1; j < n; j++) if (out[j] > out[largest]) largest = j;
                    out[largest] -= minimum - out[i];
                    out[i] = minimum;
                }
                return out;
            }

            // 보이는 옆면 각도 구간. 항목은 from에서 to로 시계 방향(from > to). 바깥벽은 phi 중심 반원, 안벽은 반대쪽 반원이 보인다.
            // 항목이 반원보다 크면 두 구간으로 갈라질 수 있다. 각 구간은 [작은 각, 큰 각]
            function visibleWallSpans(from, to, phi, outward) {
                var middle = outward ? phi : phi + Math.PI;
                var lo = middle - Math.PI / 2;
                var hi = middle + Math.PI / 2;
                var start = to;
                var end = from;
                var shift = Math.floor((start - lo) / (Math.PI * 2)) * Math.PI * 2;
                start -= shift;
                end -= shift;
                var spans = [];
                for (var k = 0; k < 2; k++) {
                    var s = Math.max(start, lo + k * Math.PI * 2);
                    var e = Math.min(end, hi + k * Math.PI * 2);
                    if (e - s > 1e-9) spans.push([s, e]);
                }
                return spans;
            }

            // 시점 행렬. 회전(원판 축 둘레, +는 시계 방향) → 위아래 기울기(+면 위쪽 가장자리가 멀어짐) → 좌우 기울기(+면 오른쪽이 멀어짐).
            // 행 2가 깊이 방향이라 (행 2 · 법선) > 0이면 그 면이 보인다
            function viewMatrixFor(spin, tiltX, tiltY) {
                var z = spin * Math.PI / 180;
                var t = tiltX * Math.PI / 180;
                var s = tiltY * Math.PI / 180;
                var matZ = [[Math.cos(z), Math.sin(z), 0], [-Math.sin(z), Math.cos(z), 0], [0, 0, 1]];
                var matX = [[1, 0, 0], [0, Math.cos(t), Math.sin(t)], [0, -Math.sin(t), Math.cos(t)]];
                var matY = [[Math.cos(s), 0, Math.sin(s)], [0, 1, 0], [-Math.sin(s), 0, Math.cos(s)]];
                return multiplyMatrix(matY, multiplyMatrix(matX, matZ));
            }

            function multiplyMatrix(a, b) {
                var out = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
                for (var r = 0; r < 3; r++) {
                    for (var c = 0; c < 3; c++) out[r][c] = a[r][0] * b[0][c] + a[r][1] * b[1][c] + a[r][2] * b[2][c];
                }
                return out;
            }

            function applyMatrix(m, p) {
                return [
                    m[0][0] * p[0] + m[0][1] * p[1] + m[0][2] * p[2],
                    m[1][0] * p[0] + m[1][1] * p[1] + m[1][2] * p[2],
                    m[2][0] * p[0] + m[2][1] * p[1] + m[2][2] * p[2]
                ];
            }

            // 화면 방향 단위 벡터. 정면에서 벗어나 길이가 0에 가까우면 null
            function unitVector(v) {
                var length = Math.sqrt(v[0] * v[0] + v[1] * v[1]);
                if (length < 1e-6) return null;
                return [v[0] / length, v[1] / length];
            }

            // 90°씩 나눈 베지어 호(3D). 양 끝은 모서리(한쪽 핸들만)라 직선과 이어진다. 부호 있는 sweep이 방향을 정한다(음수 = 시계 방향)
            function arc3D(radius, z, startAngle, sweep) {
                var segments = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 0.000001));
                var step = sweep / segments;
                var handle = 4 / 3 * Math.tan(step / 4) * radius;
                var points = [];
                for (var i = 0; i <= segments; i++) {
                    var angle = startAngle + step * i;
                    var anchor = [radius * Math.cos(angle), radius * Math.sin(angle), z];
                    var tangent = [-Math.sin(angle) * handle, Math.cos(angle) * handle];
                    points.push({
                        anchor: anchor,
                        left: i === 0 ? anchor : [anchor[0] - tangent[0], anchor[1] - tangent[1], z],
                        right: i === segments ? anchor : [anchor[0] + tangent[0], anchor[1] + tangent[1], z],
                        corner: (i === 0 || i === segments)
                    });
                }
                return points;
            }

            function cornerPoint(p) {
                return {anchor: p, left: p, right: p, corner: true};
            }

            function projectPoints(points, project) {
                var out = [];
                for (var i = 0; i < points.length; i++) {
                    out.push({anchor: project(points[i].anchor), left: project(points[i].left),
                        right: project(points[i].right), corner: points[i].corner});
                }
                return out;
            }

            function buildPath(group, points, closed) {
                var anchors = [];
                for (var i = 0; i < points.length; i++) anchors.push(points[i].anchor);
                var path = group.pathItems.add();
                path.setEntirePath(anchors);
                path.closed = closed;
                for (var j = 0; j < points.length; j++) {
                    var point = path.pathPoints[j];
                    point.anchor = points[j].anchor;
                    point.leftDirection = points[j].left;
                    point.rightDirection = points[j].right;
                    point.pointType = points[j].corner ? PointType.CORNER : PointType.SMOOTH;
                }
                return path;
            }

            function fillAndStroke(path, fill, stroke) {
                path.filled = true;
                path.fillColor = fill;
                path.stroked = true;
                path.strokeColor = stroke;
                path.strokeWidth = LINE_WIDTH;
                path.strokeCap = StrokeCap.BUTTENDCAP;
                path.strokeJoin = StrokeJoin.BEVELENDJOIN;   // 각진 연결은 가는 조각의 꼭짓점이 뾰족하게 튀어나온다
                path.strokeDashes = [];
            }

            // -------------------------------------------------------
            // 윤곽 (지시선 자리 찾기)
            // -------------------------------------------------------
            // 투영된 윗면·아랫면 원 표본의 볼록 껍질. 평행 투영이라 원기둥 윤곽은 두 타원의 볼록 껍질과 같다
            function silhouetteHull(project, radius, top, bottom) {
                var points = [];
                for (var i = 0; i < SILHOUETTE_SAMPLES; i++) {
                    var angle = Math.PI * 2 * i / SILHOUETTE_SAMPLES;
                    points.push(project([radius * Math.cos(angle), radius * Math.sin(angle), top]));
                    if (bottom !== top) points.push(project([radius * Math.cos(angle), radius * Math.sin(angle), bottom]));
                }
                return convexHull(points);
            }

            // Andrew 단조 사슬. 반시계 방향 꼭짓점 목록
            function convexHull(points) {
                var sorted = points.slice();
                sorted.sort(function(a, b) { return a[0] - b[0] || a[1] - b[1]; });
                if (sorted.length < 3) return sorted;
                var lower = [];
                for (var i = 0; i < sorted.length; i++) {
                    while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], sorted[i]) <= 0) lower.pop();
                    lower.push(sorted[i]);
                }
                var upper = [];
                for (i = sorted.length - 1; i >= 0; i--) {
                    while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], sorted[i]) <= 0) upper.pop();
                    upper.push(sorted[i]);
                }
                lower.pop();
                upper.pop();
                return lower.concat(upper);
            }

            function cross(o, a, b) {
                return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
            }

            // origin에서 dir 방향으로 나가 볼록 다각형 밖으로 나오는 거리. origin이 밖이면 0
            function rayExitDistance(hull, origin, dir) {
                var best = 0;
                for (var i = 0; i < hull.length; i++) {
                    var a = hull[i];
                    var b = hull[(i + 1) % hull.length];
                    var ex = b[0] - a[0], ey = b[1] - a[1];
                    var denominator = dir[0] * ey - dir[1] * ex;
                    if (Math.abs(denominator) < 1e-12) continue;
                    var wx = a[0] - origin[0], wy = a[1] - origin[1];
                    var t = (wx * ey - wy * ex) / denominator;
                    var u = (wx * dir[1] - wy * dir[0]) / denominator;
                    if (t > 0 && u >= -1e-9 && u <= 1 + 1e-9 && t > best) best = t;
                }
                return best;
            }

            // 높이 y에서 다각형이 닿는 가장 오른쪽(side +1) 또는 왼쪽(side -1) x. y가 다각형 밖이면 null
            function hullExtremeXAt(hull, y, side) {
                var best = null;
                for (var i = 0; i < hull.length; i++) {
                    var a = hull[i];
                    var b = hull[(i + 1) % hull.length];
                    if ((a[1] - y) * (b[1] - y) > 0) continue;
                    var xs = Math.abs(b[1] - a[1]) < 1e-9 ? [a[0], b[0]] : [a[0] + (y - a[1]) * (b[0] - a[0]) / (b[1] - a[1])];
                    for (var k = 0; k < xs.length; k++) {
                        if (best === null || (side > 0 ? xs[k] > best : xs[k] < best)) best = xs[k];
                    }
                }
                return best;
            }

            // 위에서 아래로 정렬된 줄 높이를 간격 이상 벌린다. 겹친 이웃을 반씩 밀어 원래 자리에서 조금만 움직인다
            function spreadRows(values, gap) {
                var out = values.slice();
                for (var pass = 0; pass < 200; pass++) {
                    var moved = false;
                    for (var i = 1; i < out.length; i++) {
                        var overlap = gap - (out[i - 1] - out[i]);
                        if (overlap <= 1e-6) continue;
                        out[i - 1] += overlap / 2;
                        out[i] -= overlap / 2;
                        moved = true;
                    }
                    if (!moved) break;
                }
                return out;
            }

            // -------------------------------------------------------
            // 문자
            // -------------------------------------------------------
            // at = [x, 세로 가운데 y]. align 0: 가운데, 1: at이 왼끝, -1: at이 오른끝
            function addLabel(group, text, at, align, color) {
                var frame = group.textFrames.add();
                frame.contents = unitGlyphs(text);
                var attr = frame.textRange.characterAttributes;
                attr.size = LABEL_FONT_SIZE;
                attr.fillColor = color;
                applyLabelFonts(frame);
                var x = align === 0 ? at[0] - frame.width / 2 : (align > 0 ? at[0] : at[0] - frame.width);
                var b = textBounds(frame);
                try { frame.position = [x, at[1] + (b[1] - b[3]) / 2]; } catch (e) {}
                return frame;
            }

            // 한글·영문 서체 적용과 같은 규칙: 한글·공백은 스포카한산스, 원문자는 바탕체, ASCII 밖의 기호는 HancomEQN, 나머지는 GSMedium + 기준선 0.5pt
            function applyLabelFonts(frame) {
                for (var i = 0; i < frame.characters.length; i++) {
                    var character = frame.characters[i];
                    var code = character.contents.charCodeAt(0);
                    var isCircled = (code >= 0x3260 && code <= 0x327F) || (code >= 0x2460 && code <= 0x24FF);
                    var isKorean = (code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E);
                    var isSpace = (code === 32 || code === 160);
                    if (isCircled) applyFontToRange(character, circledFont, CIRCLED_FONT_SIZE, 0);
                    else if (isKorean || isSpace) applyFontToRange(character, korFont, LABEL_FONT_SIZE, 0);
                    else if (code > 126 && code !== 0x02D8) applyFontToRange(character, mathFont, LABEL_FONT_SIZE, 0);
                    else applyFontToRange(character, engFont, LABEL_FONT_SIZE, 0.5);
                }
            }

            function applyFontToRange(range, font, size, baselineShift) {
                try { range.characterAttributes.size = size; } catch (e) {}
                if (font !== null) { try { range.characterAttributes.textFont = font; } catch (e2) {} }
                try { range.characterAttributes.baselineShift = baselineShift; } catch (e3) {}
            }

            function getFont(name) {
                try {
                    return app.textFonts.getByName(name);
                } catch (e) {
                    return null;
                }
            }

            // K값(0~100)만 있는 회색. RGB 문서면 같은 밝기의 회색으로
            function makeGray(k) {
                var color;
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    color = new CMYKColor();
                    color.cyan = 0; color.magenta = 0; color.yellow = 0; color.black = k;
                } else {
                    color = new RGBColor();
                    var level = Math.round(255 * (1 - k / 100));
                    color.red = level; color.green = level; color.blue = level;
                }
                return color;
            }

            // 닫힌 4점 패스이고 폭과 높이가 같으며 고정점이 모두 그 원 위에 있으면 원으로 본다 (돌린 원도 된다)
            function getSelectedCircle(selection) {
                if (!selection || selection.length !== 1) return null;
                var item = selection[0];
                if (!item || item.typename !== "PathItem" || item.guides || item.clipping) return null;
                if (!item.closed || !item.pathPoints || item.pathPoints.length !== 4) return null;
                var b = item.geometricBounds;
                var width = b[2] - b[0];
                var height = b[1] - b[3];
                if (width < 2 || Math.abs(width - height) > Math.max(0.5, width * 0.01)) return null;
                var cx = (b[0] + b[2]) / 2;
                var cy = (b[1] + b[3]) / 2;
                for (var i = 0; i < 4; i++) {
                    var a = item.pathPoints[i].anchor;
                    var distance = Math.sqrt((a[0] - cx) * (a[0] - cx) + (a[1] - cy) * (a[1] - cy));
                    if (Math.abs(distance - width / 2) > Math.max(0.5, width * 0.01)) return null;
                }
                return item;
            }

            // -------------------------------------------------------
            // 다이얼로그 도우미
            // -------------------------------------------------------
            function makeCountHandler(n) {
                return function() {
                    if (count === n) return;
                    count = n;
                    percents = normalizeShares(percents, count, MIN_SECTOR_PERCENT);
                    refreshItemRows();
                    updatePreview();
                };
            }

            function makeNameHandler(index) {
                return function() {
                    labels[index] = itemRows[index].nameInput.text;
                    updatePreview();
                };
            }

            function makeSymbolHandler(index) {
                return function() {
                    symbolSet = index;
                    updatePreview();
                };
            }

            // 입력칸 수정은 그 항목의 오른쪽 경계를 옮기는 것과 같다 (다음 항목에서 빼거나 더한다).
            // 마지막 항목은 오른쪽 경계가 100%로 고정이라 왼쪽 경계를 옮긴다.
            function makePercentHandler(index) {
                return function() {
                    var value = parseNumber(itemRows[index].percentInput.text);
                    if (value !== null && index < count) {
                        var boundaries = getBoundaries();
                        if (index < count - 1) {
                            var left = index === 0 ? 0 : boundaries[index - 1];
                            setBoundary(index, left + value);
                        } else {
                            setBoundary(index - 1, 100 - value);
                        }
                    }
                    refreshItemRows();
                    updatePreview();
                };
            }

            function refreshItemRows() {
                for (var i = 0; i < MAX_COUNT; i++) {
                    itemRows[i].row.enabled = (i < count);
                    itemRows[i].percentInput.text = formatNumber(percents[i], 1);
                }
                try { sectorSlider.notify("onDraw"); } catch (e) {}
            }

            function refreshSolidRows() {
                var rows = [depthControls, tiltXControls, tiltYControls];
                for (var i = 0; i < rows.length; i++) rows[i].row.enabled = solidOn;
            }

            // 내경은 외경보다 항상 1mm 이상 작게 유지한다 (세포 주기 탭과 같다)
            function limitInnerDiameter() {
                var maxInner = Math.max(0.5, outerMm - 1);
                innerControls.max = maxInner;
                try { innerControls.slider.maxvalue = maxInner; } catch (e) {}
                if (innerMm > maxInner) {
                    innerMm = maxInner;
                    innerControls.input.text = formatNumber(innerMm, 1);
                    try { innerControls.slider.value = innerMm; } catch (e2) {}
                }
            }

            // -------------------------------------------------------
            // 구간 슬라이더 (조절점 항목 수 - 1개)
            // -------------------------------------------------------
            // 경계 = 누적 비율(%). 조절점의 위치이다.
            function getBoundaries() {
                var boundaries = [];
                var cumulative = 0;
                for (var i = 0; i < count - 1; i++) {
                    cumulative += percents[i];
                    boundaries.push(cumulative);
                }
                return boundaries;
            }

            // 경계 하나를 옮긴다. 양옆 항목은 MIN_SECTOR_PERCENT 이상 남긴다.
            function setBoundary(index, value) {
                var boundaries = getBoundaries();
                var lower = (index === 0 ? 0 : boundaries[index - 1]) + MIN_SECTOR_PERCENT;
                var upper = (index === boundaries.length - 1 ? 100 : boundaries[index + 1]) - MIN_SECTOR_PERCENT;
                if (lower > upper) return;
                boundaries[index] = clamp(value, lower, upper);
                var previous = 0;
                for (var i = 0; i < count; i++) {
                    var next = i < boundaries.length ? boundaries[i] : 100;
                    percents[i] = next - previous;
                    previous = next;
                }
            }

            function sliderTrackRange() {
                return [SECTOR_SLIDER_PAD, sectorSlider.size.width - SECTOR_SLIDER_PAD];
            }

            function percentToX(percent) {
                var range = sliderTrackRange();
                return range[0] + (range[1] - range[0]) * percent / 100;
            }

            function xToPercent(x) {
                var range = sliderTrackRange();
                return (x - range[0]) / (range[1] - range[0]) * 100;
            }

            function nearestBoundary(x) {
                var boundaries = getBoundaries();
                var best = -1;
                var bestDistance = THUMB_GRAB_RADIUS;
                for (var i = 0; i < boundaries.length; i++) {
                    var distance = Math.abs(percentToX(boundaries[i]) - x);
                    if (distance <= bestDistance) {
                        best = i;
                        bestDistance = distance;
                    }
                }
                return best;
            }

            function moveDraggedBoundary(x) {
                setBoundary(dragBoundary, roundTo(xToPercent(x), SECTOR_DRAG_STEP));
                refreshItemRows();
                updatePreview();
            }

            function drawSectorSlider() {
                var g = this.graphics;
                var width = this.size.width;
                var height = this.size.height;
                var range = [SECTOR_SLIDER_PAD, width - SECTOR_SLIDER_PAD];
                var trackTop = 6;
                var trackHeight = height - 12;
                var sectorColors = [[0.62, 0.62, 0.62, 1], [0.42, 0.42, 0.42, 1]];
                var textPen = g.newPen(g.PenType.SOLID_COLOR, [1, 1, 1, 1], 1);
                var font = g.font;
                var boundaries = getBoundaries();

                var previousX = range[0];
                for (var i = 0; i < count; i++) {
                    var nextX = i < boundaries.length
                        ? range[0] + (range[1] - range[0]) * boundaries[i] / 100
                        : range[1];
                    g.newPath();
                    g.rectPath(previousX, trackTop, nextX - previousX, trackHeight);
                    g.fillPath(g.newBrush(g.BrushType.SOLID_COLOR, sectorColors[i % 2]));
                    var label = formatNumber(percents[i], 1);
                    var labelSize = g.measureString(label, font);
                    if (labelSize[0] + 4 < nextX - previousX) {
                        g.drawString(label, textPen,
                            previousX + (nextX - previousX - labelSize[0]) / 2,
                            trackTop + (trackHeight - labelSize[1]) / 2, font);
                    }
                    previousX = nextX;
                }

                var thumbBrush = g.newBrush(g.BrushType.SOLID_COLOR, [1, 1, 1, 1]);
                var thumbPen = g.newPen(g.PenType.SOLID_COLOR, [0.15, 0.15, 0.15, 1], 1);
                for (var k = 0; k < boundaries.length; k++) {
                    var x = range[0] + (range[1] - range[0]) * boundaries[k] / 100;
                    g.newPath();
                    g.rectPath(x - THUMB_HALF_WIDTH, 1, THUMB_HALF_WIDTH * 2, height - 2);
                    g.fillPath(thumbBrush);
                    g.strokePath(thumbPen);
                }
            }

            function addPanel(parent, title) {
                var panel = parent.add("panel", undefined, title);
                panel.orientation = "column";
                panel.alignChildren = "left";
                panel.spacing = 4;
                panel.margins = [10, 14, 10, 8];
                return panel;
            }

            // 라벨(단위 병기) · 입력칸 · 스크롤바 를 한 줄에 배치
            function addValueRow(parent, label, unit, value, minimum, maximum, step, decimals, initial) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                var labelText = row.add("statictext", undefined, label + (unit ? " (" + unit + "):" : ":"));
                labelText.preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatNumber(value, decimals));
                input.characters = 6;
                input.justify = "right";
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";
                return {
                    row: row, input: input, slider: slider, reset: reset,
                    min: minimum, max: maximum, step: step, decimals: decimals, initial: initial
                };
            }

            function bindValueRow(controls, getter, setter) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    setter(value);
                    controls.input.text = formatNumber(value, controls.decimals);
                    try { controls.slider.value = value; } catch (e) {}
                    updatePreview();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(controls.initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? getter() : value);
                };
            }

            // 위치 변경은 도형을 다시 만들지 않고 현재 미리보기 그룹만 이동한다.
            function bindPositionRow(controls, getter, setter) {
                function commit(value) {
                    value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
                    var previousX = offsetXmm;
                    var previousY = offsetYmm;
                    setter(value);
                    controls.input.text = formatNumber(value, controls.decimals);
                    try { controls.slider.value = value; } catch (e) {}
                    if (!movePreviewGroup(previousX, previousY)) {
                        updatePreview();
                        return;
                    }
                    previewSignature = settingsKey();
                    if (previewGroup !== null) app.redraw();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(controls.initial); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? getter() : value);
                };
            }

            function movePreviewGroup(previousXmm, previousYmm) {
                if (previewGroup === null) return true;
                var deltaX = (offsetXmm - previousXmm) * MM_TO_PT;
                var deltaY = (offsetYmm - previousYmm) * MM_TO_PT;
                if (deltaX === 0 && deltaY === 0) return true;
                try {
                    previewGroup.translate(deltaX, deltaY);
                    return true;
                } catch (e) {
                    return false;
                }
            }

            function parseNumber(text) {
                var value = parseFloat(String(text).replace(/[^0-9.\-]/g, ""));
                return isNaN(value) ? null : value;
            }

            function clamp(value, minimum, maximum) {
                if (value < minimum) return minimum;
                if (value > maximum) return maximum;
                return value;
            }

            function roundTo(value, step) {
                if (step <= 0) return value;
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
                var factor = Math.pow(10, decimals);
                var rounded = Math.round(value * factor) / factor;
                var text = String(rounded);
                if (decimals <= 0) return text;
                var dot = text.indexOf(".");
                if (dot === -1) {
                    text += ".";
                    dot = text.length - 1;
                }
                while (text.length - dot - 1 < decimals) text += "0";
                return text;
            }

            // -------------------------------------------------------
            // 옵션 저장
            // -------------------------------------------------------
            // v2: 항목 수·기호·지시선 기준·내경·회전·입체·깊이·기울기 2개·이동 2개 + 비율 7개 + 이름 7개(URI 인코딩) = 26칸
            // (v1은 지시선 기준 기본값이 8이던 판. 필드는 같지만 기본값을 바꿔 태그를 올렸다)
            function saveSettings() {
                var parts = ["v2", count, symbolSet, leaderMaxPercent, innerMm, spinDeg, solidOn ? 1 : 0,
                    depthMm, tiltXDeg, tiltYDeg, offsetXmm, offsetYmm];
                for (var i = 0; i < MAX_COUNT; i++) parts.push(Math.round(percents[i] * 10) / 10);
                for (var j = 0; j < MAX_COUNT; j++) parts.push(encodeURIComponent(labels[j]));
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySavedSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if (p[0] !== "v2" || p.length !== 12 + MAX_COUNT * 2) return;
                count = Math.round(restoreNumber(p[1], count, MIN_COUNT, MAX_COUNT));
                symbolSet = Math.round(restoreNumber(p[2], symbolSet, 0, SYMBOL_SETS.length - 1));
                leaderMaxPercent = restoreNumber(p[3], leaderMaxPercent, 0, 50);
                innerMm = Math.min(restoreNumber(p[4], innerMm, 0, 1000), Math.max(0.5, outerMm - 1));
                spinDeg = restoreNumber(p[5], spinDeg, -180, 180);
                solidOn = (p[6] === "1");
                depthMm = restoreNumber(p[7], depthMm, 0.5, 50);
                tiltXDeg = restoreNumber(p[8], tiltXDeg, -85, 85);
                tiltYDeg = restoreNumber(p[9], tiltYDeg, -85, 85);
                offsetXmm = restoreNumber(p[10], offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                offsetYmm = restoreNumber(p[11], offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                for (var i = 0; i < MAX_COUNT; i++) percents[i] = restoreNumber(p[12 + i], percents[i], 0, 100);
                for (var j = 0; j < MAX_COUNT; j++) {
                    try { labels[j] = decodeURIComponent(p[12 + MAX_COUNT + j]); } catch (decodeError) {}
                }
            }

            function restoreNumber(text, fallback, minimum, maximum) {
                var value = parseFloat(text);
                if (isNaN(value) || value < minimum || value > maximum) return fallback;
                return value;
            }
            return null;
        }
        return api;
    }

    // ==== 태양 스펙트럼 ====
    // 대기 밖과 지표면에서의 태양 복사 에너지 스펙트럼 그래프.
    //   - 데이터: ASTM G173-03 표준 스펙트럼(NREL). 대기 밖 = extraterrestrial, 지표면 = global tilt(AM1.5), 5 nm 간격.
    //     200~275 nm의 대기 밖 값은 ASTM E490 값으로 보강해 곡선이 0 근처에서 시작한다.
    //   - 단순화: 가우시안 평활(σ, nm). 고정점은 Douglas-Peucker로 줄이고 핸들은 Catmull-Rom으로 잇는다.
    //   - 흡수 영역: 지표면 곡선의 어깨(투과율 극대) 사이 골짜기를 닫힌 면으로 만든다.
    //     자외선(오존)과 적외선(수증기·CO₂)은 색이 다르고, 위쪽 경계는 대기 밖 곡선 또는 포락선 중 고른다.
    // 사각형 하나를 선택해야 한다. 그 사각형이 그래프 영역이 되고 확인할 때 지워진다.
    function makeSolarSpectrumEngine() {
        var api = {label: "복사", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectSolarSpectrum/settings";
            var MM = 2.834645669;
            // 화살촉 모양 4종류(tools/arrowheads.json과 같은 순서). 작살형(평가원식)이 1번이다
            var HEAD_SHAPES = ["삼각형", "꺾쇠 (열린 V)", "제비꼬리", "작살형 (평가원식)"];
            // 화살촉 4종류: 일러스트레이터 화살촉을 선 두께 1pt·100%로 확장해 잰 외곽(tools/arrowheads.json과 같은 데이터). 끝이 원점, 뒤쪽이 +y, 가로는 방향의 직각. 단위 pt.
            // 순서는 모양 목록(삼각형, 꺾쇠, 제비꼬리, 작살형)과 같다. length는 끝에서 가장 먼 점, lineEnd는 선이 머리 속에서 끝나는 끝에서의 거리다
            var HEAD_CATALOG = [
                {length: 8.6, lineEnd: 7.7, poly: [[0, 0], [4.95, 8.6], [-4.95, 8.6]]},
                {length: 8, lineEnd: 0.8, poly: [[0, 0], [4.8, 7.3], [4.84, 7.6], [4.8, 8], [4.45, 8], [4.1, 7.8], [0, 1.3], [-4.1, 7.8], [-4.45, 8], [-4.8, 8], [-4.84, 7.6], [-4.8, 7.3]]},
                {length: 9.9, lineEnd: 7, poly: [[0, 0], [4.1, 9.9], [0, 7.6], [-4.1, 9.9]]},
                {length: 12.1, lineEnd: 9, poly: [[0, 0], [1.4, 6.1], [3.7, 12], [0, 9.9], [-3.7, 12], [-1.4, 6.1]]}
            ];
            var HEAD_SCALE_RANGE = [30, 300];

            // ASTM G173-03 (NREL) 스펙트럼. 200~4000 nm, 5 nm 간격, 단위 mW/m²/nm
            var LAMBDA_MIN = 200;
            var LAMBDA_STEP = 5;
            var ET_DATA = [
                11, 17, 23, 40, 58, 62, 67, 65, 63, 67, 70, 100, 130, 181, 232, 157, 82, 176, 563, 527, 458, 642,
                533, 685, 775, 829, 1110, 1010, 1054, 916, 1012, 1141, 1089, 1097, 1293, 985, 1152, 1080, 1252,
                1245, 1689, 1715, 1537, 1769, 1599, 1755, 1212, 1709, 1830, 1965, 2069, 2001, 1997, 1984, 1939,
                2080, 2068, 1979, 2032, 2051, 1916, 1947, 1910, 1875, 1860, 1928, 1892, 1895, 1800, 1874, 1863,
                1889, 1786, 1849, 1828, 1834, 1834, 1836, 1722, 1778, 1770, 1773, 1724, 1712, 1711, 1644, 1665,
                1652, 1613, 1627, 1526, 1523, 1558, 1567, 1534, 1499, 1494, 1465, 1479, 1435, 1422, 1433, 1404,
                1350, 1349, 1347, 1336, 1327, 1283, 1292, 1274, 1277, 1259, 1245, 1215, 1208, 1193, 1187, 1170,
                1128, 1125, 1100, 1110, 1109, 1074, 1070, 1056, 1048, 1050, 1036, 910, 927, 1000, 974, 977, 936,
                949, 955, 942, 926, 914, 918, 895, 888, 885, 876, 869, 856, 840, 824, 829, 769, 806, 796, 791, 773,
                775, 771, 757, 754, 743, 684, 731, 711, 701, 699, 692, 684, 674, 668, 661, 658, 648, 645, 622, 618,
                623, 612, 604, 583, 600, 591, 587, 582, 569, 570, 564, 563, 556, 550, 546, 547, 529, 535, 529, 519,
                522, 516, 506, 506, 500, 502, 492, 490, 484, 479, 475, 466, 460, 456, 459, 453, 450, 443, 442, 441,
                435, 429, 419, 419, 415, 410, 407, 392, 399, 394, 385, 386, 374, 380, 371, 368, 365, 366, 359, 357,
                357, 352, 347, 348, 339, 340, 340, 337, 333, 333, 323, 327, 313, 319, 318, 312, 314, 312, 310, 303,
                306, 306, 301, 301, 301, 271, 294, 288, 288, 278, 267, 278, 269, 278, 270, 267, 265, 267, 261, 247,
                264, 262, 242, 258, 253, 247, 233, 244, 234, 237, 237, 237, 226, 225, 228, 224, 224, 221, 222, 216,
                206, 213, 208, 211, 205, 204, 199, 202, 198, 197, 193, 182, 190, 186, 185, 185, 182, 181, 180, 176,
                176, 174, 174, 171, 168, 169, 169, 155, 160, 163, 159, 158, 156, 153, 153, 151, 149, 147, 146, 132,
                147, 146, 140, 138, 140, 139, 137, 136, 135, 134, 131, 132, 130, 120, 126, 128, 126, 123, 124, 122,
                120, 119, 120, 117, 117, 115, 115, 114, 112, 112, 110, 109, 107, 108, 106, 105, 103, 102, 101, 101,
                99, 98, 98, 96, 96, 96, 95, 94, 93, 92, 92, 91, 91, 90, 90, 89, 88, 82, 85, 86, 85, 85, 83, 83, 83,
                81, 81, 80, 80, 79, 78, 78, 77, 76, 75, 74, 74, 73, 73, 73, 71, 71, 71, 69, 70, 69, 69, 68, 68, 66,
                66, 66, 65, 65, 64, 63, 63, 63, 62, 61, 62, 59, 60, 60, 60, 59, 59, 57, 58, 57, 57, 56, 56, 56, 55,
                54, 55, 54, 53, 53, 52, 52, 52, 49, 51, 51, 50, 49, 48, 48, 48, 47, 47, 47, 46, 46, 45, 45, 45, 44,
                44, 43, 43, 43, 43, 43, 43, 42, 42, 41, 41, 41, 40, 40, 40, 40, 39, 39, 39, 39, 38, 38, 38, 37, 37,
                37, 37, 37, 36, 36, 36, 36, 36, 35, 35, 35, 35, 34, 34, 34, 34, 33, 33, 33, 33, 33, 32, 32, 32, 32,
                32, 31, 31, 31, 31, 30, 30, 30, 30, 29, 29, 29, 29, 29, 29, 29, 29, 28, 28, 28, 28, 27, 27, 27, 27,
                27, 26, 26, 26, 26, 26, 26, 26, 25, 25, 25, 25, 25, 25, 25, 24, 24, 24, 24, 24, 24, 24, 24, 23, 23,
                23, 23, 23, 23, 22, 22, 22, 22, 22, 22, 21, 21, 21, 21, 21, 21, 21, 21, 21, 20, 20, 20, 20, 20, 20,
                20, 20, 20, 20, 19, 19, 19, 19, 19, 19, 19, 19, 19, 19, 18, 18, 18, 18, 18, 18, 18, 18, 18, 17, 17,
                17, 17, 17, 17, 17, 17, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 16, 15, 15, 15, 15, 15, 15, 15, 15,
                15, 15, 15, 15, 15, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 14, 13, 13, 13, 13, 13,
                13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 13, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12, 12,
                12, 12, 12, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 11, 10, 10, 10, 10,
                10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 9, 9, 9, 9, 9, 9, 9, 9, 9,
                9, 9, 9, 9, 9, 9, 9, 9
            ];
            var GROUND_DATA = [
                0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 16, 51, 136, 205, 279, 471, 464,
                502, 459, 528, 611, 598, 624, 755, 589, 701, 674, 797, 808, 1114, 1151, 1049, 1226, 1123, 1249,
                875, 1245, 1350, 1462, 1560, 1522, 1529, 1535, 1508, 1619, 1618, 1568, 1622, 1649, 1545, 1564,
                1548, 1531, 1524, 1578, 1545, 1554, 1483, 1544, 1540, 1563, 1474, 1520, 1482, 1478, 1502, 1532,
                1371, 1431, 1475, 1490, 1469, 1470, 1474, 1403, 1392, 1446, 1434, 1457, 1359, 1350, 1399, 1421,
                1420, 1396, 1397, 1375, 1182, 1271, 1282, 1321, 1318, 1259, 986, 1038, 1129, 1218, 1220, 1250,
                1234, 1238, 266, 686, 1161, 1177, 1164, 1159, 1091, 1093, 1073, 1055, 1056, 895, 862, 969, 916,
                1003, 1016, 1017, 894, 913, 988, 963, 968, 927, 940, 944, 924, 814, 743, 817, 625, 678, 744, 711,
                432, 251, 472, 368, 147, 341, 421, 504, 635, 590, 605, 688, 732, 752, 735, 682, 719, 708, 699, 698,
                691, 682, 672, 665, 655, 648, 636, 629, 605, 593, 597, 593, 556, 521, 486, 506, 479, 250, 142, 144,
                71, 15, 256, 146, 122, 313, 286, 389, 459, 452, 441, 407, 462, 447, 448, 437, 453, 428, 458, 462,
                460, 465, 461, 457, 457, 451, 431, 396, 387, 412, 422, 424, 413, 405, 353, 384, 301, 286, 259, 322,
                229, 231, 168, 109, 16, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 8, 26, 62, 21, 40, 50, 27, 66, 85,
                93, 50, 185, 61, 125, 175, 183, 251, 184, 271, 266, 265, 259, 255, 267, 265, 277, 270, 268, 266,
                267, 242, 240, 245, 259, 242, 258, 238, 237, 218, 241, 234, 238, 237, 234, 215, 218, 225, 222, 223,
                212, 222, 214, 206, 213, 205, 210, 200, 198, 188, 190, 187, 178, 174, 162, 168, 155, 166, 153, 160,
                133, 142, 115, 101, 77, 89, 47, 32, 15, 10, 3, 1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                0, 0, 0, 0, 1, 1, 4, 3, 11, 17, 10, 22, 29, 49, 68, 76, 83, 86, 81, 38, 15, 40, 27, 45, 74, 85, 96,
                90, 91, 68, 55, 69, 62, 66, 77, 87, 85, 89, 90, 86, 93, 90, 92, 88, 89, 90, 90, 91, 89, 85, 85, 84,
                76, 82, 80, 82, 75, 79, 79, 71, 74, 79, 76, 78, 75, 76, 74, 73, 71, 72, 68, 67, 68, 65, 64, 66, 63,
                63, 61, 59, 59, 64, 58, 52, 56, 57, 58, 46, 51, 42, 47, 50, 49, 31, 44, 43, 31, 37, 41, 44, 34, 34,
                27, 27, 33, 45, 15, 43, 21, 14, 25, 33, 24, 17, 16, 8, 6, 4, 3, 7, 2, 2, 1, 0, 0, 0, 0, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
                0, 3, 1, 0, 3, 1, 3, 1, 6, 6, 2, 1, 5, 2, 5, 7, 0, 1, 1, 7, 10, 4, 8, 3, 7, 6, 1, 8, 6, 2, 2, 4, 1,
                0, 6, 3, 2, 6, 4, 2, 2, 1, 4, 1, 1, 2, 10, 3, 6, 11, 3, 3, 7, 6, 9, 14, 13, 9, 11, 8, 4, 3, 0, 0,
                0, 0, 2, 0, 0, 7, 4, 1, 3, 10, 1, 2, 1, 6, 3, 11, 9, 1, 2, 4, 4, 0, 0, 4, 5, 9, 3, 4, 8, 4, 5, 7,
                4, 8, 5, 7, 10, 10, 13, 4, 7, 7, 13, 10, 9, 12, 8, 11, 11, 8, 13, 10, 12, 11, 11, 12, 10, 12, 12,
                12, 12, 11, 12, 11, 11, 9, 9, 10, 11, 9, 11, 11, 8, 9, 10, 9, 9, 10, 10, 10, 9, 9, 12, 10, 10, 10,
                11, 11, 10, 11, 11, 10, 8, 5, 8, 9, 10, 10, 11, 11, 9, 9, 10, 11, 9, 9, 9, 10, 9, 9, 9, 9, 9, 9,
                10, 9, 8, 9, 10, 9, 8, 8, 10, 10, 10, 8, 9, 9, 9, 9, 8, 8, 7, 7, 7, 7, 7, 7, 8, 8, 7, 7, 7, 7, 7,
                7, 7, 8, 8, 8, 8, 8, 8, 8, 7, 7, 7, 7, 7
            ];

            // 흡수띠 후보 구간(nm). 양끝은 ±40 nm 안에서 투과율(지표면/대기 밖)이 가장 큰 어깨로 옮긴다.
            // 산소·수증기 0.72/0.76, 수증기 0.82, 0.94, 1.13, 1.38, 1.87, 수증기·CO₂ 2.5~2.9 µm
            var NOMINAL_BANDS = [[680, 780], [790, 860], [860, 1010], [1060, 1200], [1280, 1560], [1700, 2100], [2300, 3300]];
            var SHOULDER_SEARCH_NM = 40;
            var MIN_BAND_DEPTH = 0.03;      // 포락선 대비 골 깊이가 이보다 얕으면(평활로 사라지면) 면을 만들지 않는다
            var UV_END_NM = 400;            // 자외선·가시광선 경계
            var VISIBLE_END_NM = 700;       // 가시광선·적외선 경계
            var SIMPLIFY_TOLERANCE_MM = 0.1;
            var PEAK_HEIGHT_RATIO = 0.92;   // 대기 밖 곡선 봉우리가 차지하는 그래프 높이 비율
            var AXIS_MARGIN_MM = 3;         // 축이 그래프 영역보다 더 나가는 길이(화살촉 자리)
            var TICK_LENGTH_MM = 1;
            var TEXT_GAP_MM = 1;
            var RANGE_GAP_MM = 2;           // 파장 영역 화살표와 위쪽 글자 사이

            var doc = app.activeDocument;
            // 선택한 사각형이 그래프 영역이다. 선택이 없으면 rect === null이고 마지막에 쓴 크기(없으면 기본 크기)로 대지 가운데에 그린다
            var FRAME_KEY = PREF_KEY + "/frame";
            var DEFAULT_FRAME_MM = {w: 80, h: 50};
            var rect = null;
            if (!noSelection) {
                rect = getSelectedRectangle(doc.selection);
                if (rect === null) return "가로·세로 변이 축에 나란한 사각형 하나를 선택해주세요 (그 사각형이 그래프 영역이 됩니다).";
            }
            var rectWasHidden = rect !== null && rect.hidden;
            var boardCenter = artboardCenter();
            var centerX = boardCenter[0];
            var centerY = boardCenter[1];

            // 옵션 (설정 저장 대상)
            var widthMm = DEFAULT_FRAME_MM.w;
            var heightMm = DEFAULT_FRAME_MM.h;
            var maxUm = 3;
            var sigmaNm = 15;
            var strokePt = 0.4;
            var headShape = 3;
            var headScale = 100;
            var showGround = true;
            var showUV = true;
            var showBands = true;
            var fillToET = true;
            var showTicks = true;
            var showLegend = true;
            var showRanges = true;
            var POSITION_LIMIT_MM = 100;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            var previewGroup = null;

            var WIDTH_RANGE = [30, 200];
            var HEIGHT_RANGE = [20, 150];
            var MAX_UM_RANGE = [1.5, 4];
            var SIGMA_RANGE = [0, 60];
            var STROKE_RANGE = [0.2, 1.5];

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다 (폭·높이는 사각형이 있으면 꺼져 있고 그 크기를, 없으면 열 때 정한 틀 크기를 쓴다)
            var DEFAULTS = {headScale: headScale, maxUm: maxUm, sigmaNm: sigmaNm, strokePt: strokePt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySavedSettings();
            // 사각형이 크기를 정할 때도 저장되는 기본 크기는 그대로 둔다
            var defaultWidthMm = widthMm;
            var defaultHeightMm = heightMm;
            if (rect !== null) {
                var rectBounds = rect.geometricBounds; // [left, top, right, bottom]
                widthMm = Math.round((rectBounds[2] - rectBounds[0]) / MM * 100) / 100;
                heightMm = Math.round((rectBounds[1] - rectBounds[3]) / MM * 100) / 100;
            } else {
                // 선택이 없으면 마지막에 쓴 크기. 크기 칸이 켜져 있어 고칠 수 있다
                var frame = loadFrame(FRAME_KEY, widthMm, heightMm);
                widthMm = Math.min(Math.max(frame.w, WIDTH_RANGE[0]), WIDTH_RANGE[1]);
                heightMm = Math.min(Math.max(frame.h, HEIGHT_RANGE[0]), HEIGHT_RANGE[1]);
            }

            var black = makeColor(0, 0, 0, 100);
            var etColor = makeColor(0, 100, 100, 0);
            var uvColor = makeColor(70, 40, 0, 0);
            var bandColor = makeColor(60, 0, 90, 0);
            var tickFont = getFont("GSMediumB1");
            var korFont = getFont("SpoqaHanSansNeo-Regular");

            var LABEL_WIDTH = 84;
            // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
            var SLIDER_WIDTH = 196;

            var dlg = page;

            var sizePanel = addPanel(dlg, "크기");
            // 사각형이 있으면 크기는 사각형이 정한다. 값이 범위 밖이면 확인에서 걸린다
            var widthField = addNumberField(sizePanel, "너비", "mm", widthMm, 1, WIDTH_RANGE[0], WIDTH_RANGE[1], widthMm);
            var heightField = addNumberField(sizePanel, "높이", "mm", heightMm, 1, HEIGHT_RANGE[0], HEIGHT_RANGE[1], heightMm);
            if (rect !== null) {
                widthField.row.enabled = false;
                heightField.row.enabled = false;
                widthField.input.helpTip = "선택한 사각형의 크기";
                heightField.input.helpTip = "선택한 사각형의 크기";
            } else {
                widthField.input.helpTip = "선택이 없으면 마지막에 쓴 크기로 그린다";
                heightField.input.helpTip = "선택이 없으면 마지막에 쓴 크기로 그린다";
            }
            var maxUmField = addNumberField(sizePanel, "최대 파장", "µm", maxUm, 0.5, MAX_UM_RANGE[0], MAX_UM_RANGE[1], DEFAULTS.maxUm);

            var curvePanel = addPanel(dlg, "곡선");
            var sigmaField = addNumberField(curvePanel, "단순화", "nm", sigmaNm, 1, SIGMA_RANGE[0], SIGMA_RANGE[1], DEFAULTS.sigmaNm);
            sigmaField.input.helpTip = "가우시안 평활 폭. 0이면 데이터 그대로, 클수록 잔 요철과 얕은 흡수 골이 사라진다";
            var strokeField = addNumberField(curvePanel, "선 두께", "pt", strokePt, 0.1, STROKE_RANGE[0], STROKE_RANGE[1], DEFAULTS.strokePt);
            var headScaleField = addNumberField(curvePanel, "화살촉 크기", "%", headScale, 5, HEAD_SCALE_RANGE[0], HEAD_SCALE_RANGE[1], DEFAULTS.headScale);
            headScaleField.input.helpTip = "파장 영역 화살표의 화살촉";
            var headShapeRow = curvePanel.add("group");
            headShapeRow.alignChildren = ["left", "center"];
            headShapeRow.add("statictext", undefined, "화살촉 종류:").preferredSize.width = LABEL_WIDTH;
            var headShapeList = headShapeRow.add("dropdownlist", undefined, [HEAD_SHAPES[3], HEAD_SHAPES[2], HEAD_SHAPES[0], HEAD_SHAPES[1]]);
            headShapeList.selection = [2, 3, 1, 0][headShape];
            headShapeList.helpTip = "화살촉 모양. 작살형이 평가원식(기본). 측정한 일러스트레이터 화살촉 모양을 그린다";
            headShapeList.onChange = function() {
                if (!headShapeList.selection) return;
                headShape = [3, 2, 0, 1][headShapeList.selection.index];
            };

            var showPanel = addPanel(dlg, "표시");
            var showRow1 = showPanel.add("group");
            var groundCheck = showRow1.add("checkbox", undefined, "지표면 곡선");
            var uvCheck = showRow1.add("checkbox", undefined, "오존 흡수 영역");
            var bandCheck = showRow1.add("checkbox", undefined, "수증기·CO₂ 흡수 영역");
            groundCheck.value = showGround;
            uvCheck.value = showUV;
            bandCheck.value = showBands;
            uvCheck.enabled = showGround;
            bandCheck.enabled = showGround;
            var showRow2 = showPanel.add("group");
            var tickCheck = showRow2.add("checkbox", undefined, "눈금 숫자");
            var legendCheck = showRow2.add("checkbox", undefined, "축 범례");
            var rangeCheck = showRow2.add("checkbox", undefined, "파장 영역 화살표");
            tickCheck.value = showTicks;
            legendCheck.value = showLegend;
            rangeCheck.value = showRanges;
            rangeCheck.helpTip = "자외선·가시광선·적외선 구간을 축 아래에 양쪽 화살표로 표시한다";
            var fillRow = showPanel.add("group");
            fillRow.add("statictext", undefined, "흡수 영역 위쪽:");
            var fillToETRadio = fillRow.add("radiobutton", undefined, "대기 밖 곡선까지");
            var fillToEnvelopeRadio = fillRow.add("radiobutton", undefined, "포락선까지");
            fillToETRadio.value = fillToET;
            fillToEnvelopeRadio.value = !fillToET;
            fillToETRadio.helpTip = "교과서 그림처럼 흡수 영역이 대기 밖 곡선에 닿는다";
            fillToEnvelopeRadio.helpTip = "지표면 곡선의 어깨끼리 이은 포락선까지만 채운다. 두 곡선 사이 흰 틈은 산란 손실";

            var positionPanel = addPanel(dlg, "위치");
            var offsetXField = addNumberField(positionPanel, "가로", "mm", offsetXmm, 0.1, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetXmm);
            var offsetYField = addNumberField(positionPanel, "세로", "mm", offsetYmm, 0.1, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetYmm);
            // 위치는 도형을 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindOffsetField(offsetXField, true);
            bindOffsetField(offsetYField, false);

            groundCheck.onClick = function() {
                showGround = groundCheck.value;
                uvCheck.enabled = showGround;
                bandCheck.enabled = showGround;
                updatePreview();
            };
            uvCheck.onClick = function() { showUV = uvCheck.value; updatePreview(); };
            bandCheck.onClick = function() { showBands = bandCheck.value; updatePreview(); };
            tickCheck.onClick = function() { showTicks = tickCheck.value; updatePreview(); };
            legendCheck.onClick = function() { showLegend = legendCheck.value; updatePreview(); };
            rangeCheck.onClick = function() { showRanges = rangeCheck.value; updatePreview(); };
            fillToETRadio.onClick = function() { fillToET = true; updatePreview(); };
            fillToEnvelopeRadio.onClick = function() { fillToET = false; updatePreview(); };

            // 탭 호스트가 부르는 훅. 이 탭이 켜져 있는 동안만 원본 사각형을 숨긴다
            api.setPreview = function(on) {
                previewEnabled = on;
                if (rect !== null) {
                    rect.hidden = true;
                    rect.selected = false;
                }
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                if (rect !== null) {
                    rect.hidden = rectWasHidden;
                    rect.selected = true;
                }
            };
            api.commit = function() {
                if (!readFields(true)) return false;
                clearPreview();
                var finalGroup = drawSpectrum(true);
                moveItem(finalGroup, offsetXmm * MM, offsetYmm * MM);
                finalGroup.name = "Solar Spectrum";
                if (rect !== null) rect.remove();
                saveSettings();
                saveFrame(FRAME_KEY, widthMm, heightMm);
                doc.selection = null;
                finalGroup.selected = true;
                return true;
            };

            // -------------------------------------------------------
            // 그리기
            // -------------------------------------------------------
            function drawSpectrum(isFinal) {
                var group = doc.activeLayer.groupItems.add();
                var plotW = widthMm * MM;
                var plotH = heightMm * MM;
                var originX, originY;
                if (rect !== null) {
                    var bounds = rect.geometricBounds;
                    originX = bounds[0];
                    originY = bounds[3];
                    plotW = bounds[2] - bounds[0];
                    plotH = bounds[1] - bounds[3];
                } else {
                    originX = centerX - plotW / 2;
                    originY = centerY - plotH / 2;
                }
                var maxNm = maxUm * 1000;
                var axisMargin = AXIS_MARGIN_MM * MM;
                var tolerance = SIMPLIFY_TOLERANCE_MM * MM;
                var count = Math.min(ET_DATA.length, Math.floor((maxNm - LAMBDA_MIN) / LAMBDA_STEP) + 1);

                var etSmooth = gaussianSmooth(ET_DATA, sigmaNm);
                var groundSmooth = gaussianSmooth(GROUND_DATA, sigmaNm);
                var peak = 0;
                for (var p = 0; p < count; p++) if (etSmooth[p] > peak) peak = etSmooth[p];

                function xAt(index) { return originX + (LAMBDA_MIN + index * LAMBDA_STEP) / maxNm * plotW; }
                function xOfNm(nm) { return originX + nm / maxNm * plotW; }
                function yAt(value) { return originY + value / peak * plotH * PEAK_HEIGHT_RATIO; }
                function toPoints(values) {
                    var pts = [];
                    for (var i = 0; i < count; i++) pts.push([xAt(i), yAt(values[i])]);
                    return pts;
                }

                // 흡수 영역의 양끝은 두 곡선 모두의 고정점이어야 면의 아래·위 변이 곡선과 정확히 겹친다
                var bands = (showGround && showBands) ? findBands(groundSmooth, etSmooth, count) : [];
                var uv = (showGround && showUV) ? uvBand(groundSmooth, etSmooth, count, fillToET ? indexOfNm(UV_END_NM, count) : -1) : null;
                var forced = [];
                if (uv !== null) forced.push(uv.ib);
                for (var b = 0; b < bands.length; b++) forced.push(bands[b].ia, bands[b].ib);

                var etPoints = toPoints(etSmooth);
                var etAnchors = smoothAnchors(etPoints, simplifyIndices(etPoints, tolerance, fillToET ? forced : []));
                var groundAnchors = null;
                if (showGround) {
                    var groundPoints = toPoints(groundSmooth);
                    groundAnchors = smoothAnchors(groundPoints, simplifyIndices(groundPoints, tolerance, forced));
                }

                var fillGroup = group.groupItems.add();
                fillGroup.name = "Absorption";
                var axisGroup = group.groupItems.add();
                axisGroup.name = "Axes";
                var curveGroup = group.groupItems.add();
                curveGroup.name = "Curves";
                var labelGroup = group.groupItems.add();
                labelGroup.name = "Labels";

                // ---- 흡수 영역: 아래 변은 지표면 곡선 그대로, 위 변은 대기 밖 곡선(뒤집음) 또는 포락선 ----
                function addFill(band, color) {
                    var bottom = subPath(groundAnchors, band.ia, band.ib);
                    var top;
                    if (fillToET) {
                        top = reversePath(subPath(etAnchors, band.ia, band.ib));
                    } else {
                        var envPoints = [];
                        for (var k = band.ia; k <= band.ib; k++) envPoints.push([xAt(k), yAt(band.env[k - band.ia])]);
                        top = reversePath(smoothAnchors(envPoints, simplifyIndices(envPoints, tolerance, [])));
                    }
                    var path = addPath(fillGroup, joinParts([bottom, top]), true);
                    path.stroked = false;
                    path.filled = true;
                    path.fillColor = color;
                }
                if (uv !== null) addFill(uv, uvColor);
                for (var f = 0; f < bands.length; f++) addFill(bands[f], bandColor);

                // ---- 축: L자 (위 → 원점 → 오른쪽), 눈금은 0.5 µm마다 ----
                var axis = axisGroup.pathItems.add();
                axis.setEntirePath([
                    [originX, originY + plotH + axisMargin],
                    [originX, originY],
                    [originX + plotW + axisMargin, originY]
                ]);
                strokeOnly(axis, black, strokePt);

                var textBottom = originY - TEXT_GAP_MM * MM;  // 글자를 쌓아 내려갈 기준선
                for (var um = 0; um <= maxUm + 1e-9; um += 0.5) {
                    var tickX = xOfNm(um * 1000);
                    if (um > 0) {
                        var tick = axisGroup.pathItems.add();
                        tick.setEntirePath([[tickX, originY], [tickX, originY + TICK_LENGTH_MM * MM]]);
                        strokeOnly(tick, black, strokePt);
                    }
                    if (showTicks) {
                        var label = addText(labelGroup, um === 0 ? "0" : um.toFixed(1), tickFont, false);
                        var placed = placeGlyph(label, tickX, originY - TEXT_GAP_MM * MM, "center");
                        if (placed[3] < textBottom) textBottom = placed[3];
                    }
                }

                if (showLegend) {
                    // 그림 제작 규칙: X 범례는 눈금 숫자 아래(숫자가 없으면 축 아래) 1mm에 화살촉 끝 오른쪽 정렬
                    var xLegend = addText(labelGroup, "파장(µm)", korFont, false);
                    var xLegendBounds = placeGlyph(xLegend, originX + plotW + axisMargin, (showTicks ? textBottom : originY) - TEXT_GAP_MM * MM, "right");
                    textBottom = xLegendBounds[3];
                    // Y 범례: 글자를 세워 한 글자씩 위→아래로 쌓고(줄은 \r, 가운데 맞춤, 줄 간격 1배) 오른끝이 축 왼쪽 1mm, 윗끝이 축 끝(화살촉)
                    var yRows = [], yText = "복사 에너지의 세기(상대값)";
                    for (var yr = 0; yr < yText.length; yr++) yRows.push(yText.charAt(yr));
                    var yLegend = addText(labelGroup, yRows.join("\r"), korFont, false);
                    yLegend.textRange.paragraphAttributes.justification = Justification.CENTER;
                    yLegend.textRange.characterAttributes.autoLeading = false;
                    yLegend.textRange.characterAttributes.leading = 8;   // 줄 간격 = 글자 크기 8pt의 1배(일러스트레이터 세로쓰기와 같은 간격)
                    placeGlyph(yLegend, originX - TEXT_GAP_MM * MM, originY + plotH + axisMargin, "right");
                }

                // ---- 파장 영역: 자외선 | 가시광선 | 적외선 양쪽 화살표 ----
                var rangeLines = [];
                if (showRanges) {
                    var rangeY = textBottom - RANGE_GAP_MM * MM;
                    var ranges = [[0, UV_END_NM, "자외선"], [UV_END_NM, VISIBLE_END_NM, "가시광선"], [VISIBLE_END_NM, maxNm, "적외선"]];
                    for (var r = 0; r < ranges.length; r++) {
                        var fromNm = ranges[r][0];
                        var toNm = Math.min(ranges[r][1], maxNm);
                        if (toNm - fromNm < 1) continue;
                        var line = axisGroup.pathItems.add();
                        line.setEntirePath([[xOfNm(fromNm), rangeY], [xOfNm(toNm), rangeY]]);
                        strokeOnly(line, black, strokePt);
                        rangeLines.push(line);
                        addRangeLabel(ranges[r][2], xOfNm(fromNm), xOfNm(toNm), rangeY - TEXT_GAP_MM * MM);
                    }
                }

                // 영역 글자. 칸보다 넓으면 교과서처럼 두 줄로 나눈다 (가시광선 → 가시/광선)
                function addRangeLabel(text, fromX, toX, top) {
                    var label = addText(labelGroup, text, korFont, false);
                    try { label.textRange.paragraphAttributes.justification = Justification.CENTER; } catch (e) {}
                    var bounds = placeGlyph(label, (fromX + toX) / 2, top, "center");
                    if (bounds[2] - bounds[0] > toX - fromX - 0.5 * MM && text.length >= 4) {
                        var half = Math.floor(text.length / 2);
                        label.contents = text.substring(0, half) + "\r" + text.substring(half);
                        placeGlyph(label, (fromX + toX) / 2, top, "center");
                    }
                }

                // ---- 곡선: 지표면(검정) 위에 대기 밖(빨강) ----
                if (groundAnchors !== null) strokeOnly(addPath(curveGroup, groundAnchors, false), black, strokePt);
                strokeOnly(addPath(curveGroup, etAnchors, false), etColor, strokePt);

                // 축·영역 화살촉: DOM에 노출되지 않는 속성이라 액션으로 적용. 미리보기에서는 생략
                applyArrowheads([axis].concat(rangeLines), strokePt, headScale);

                return group;
            }

            // -------------------------------------------------------
            // 데이터 → 고정점 (순수 계산)
            // -------------------------------------------------------
            function indexOfNm(nm, count) {
                var index = Math.round((nm - LAMBDA_MIN) / LAMBDA_STEP);
                if (index < 0) index = 0;
                if (index > count - 1) index = count - 1;
                return index;
            }

            function gaussianSmooth(values, sigmaNm) {
                if (sigmaNm <= 0) return values.slice(0);
                var s = sigmaNm / LAMBDA_STEP;
                var half = Math.ceil(3 * s);
                var kernel = [];
                for (var k = -half; k <= half; k++) kernel.push(Math.exp(-0.5 * (k / s) * (k / s)));
                var out = [];
                for (var i = 0; i < values.length; i++) {
                    var acc = 0;
                    var weightSum = 0;
                    for (var m = -half; m <= half; m++) {
                        var j = i + m;
                        if (j < 0 || j >= values.length) continue;
                        acc += values[j] * kernel[m + half];
                        weightSum += kernel[m + half];
                    }
                    out.push(acc / weightSum);
                }
                return out;
            }

            // 투과율 = 지표면 / 대기 밖. 대기 밖이 0인 곳은 0
            function transmission(ground, et, count) {
                var ratio = [];
                for (var i = 0; i < count; i++) ratio.push(et[i] > 1e-9 ? ground[i] / et[i] : 0);
                return ratio;
            }

            // 후보 구간마다 양끝을 어깨(투과율 극대)로 옮기고, 어깨 사이 투과율을 직선으로 이어 만든 포락선 아래 골을 흡수 영역으로 본다.
            // 돌려주는 값: {ia, ib, env} — env[k]는 인덱스 ia+k에서 위 변의 값(지표면 값 이상)
            function findBands(ground, et, count) {
                var ratio = transmission(ground, et, count);
                function snap(nm) {
                    var best = indexOfNm(nm, count);
                    for (var i = indexOfNm(nm - SHOULDER_SEARCH_NM, count); i <= indexOfNm(nm + SHOULDER_SEARCH_NM, count); i++) {
                        if (ratio[i] > ratio[best]) best = i;
                    }
                    return best;
                }
                var bands = [];
                for (var n = 0; n < NOMINAL_BANDS.length; n++) {
                    if (NOMINAL_BANDS[n][0] >= LAMBDA_MIN + (count - 1) * LAMBDA_STEP) continue;
                    var ia = snap(NOMINAL_BANDS[n][0]);
                    var ib = snap(NOMINAL_BANDS[n][1]);
                    if (ib - ia < 2) continue;
                    var env = [];
                    var depth = 0;
                    for (var i = ia; i <= ib; i++) {
                        var r = ratio[ia] + (ratio[ib] - ratio[ia]) * (i - ia) / (ib - ia);
                        var top = Math.max(ground[i], et[i] * r);
                        env.push(top);
                        if (top > 1e-9) depth = Math.max(depth, (top - ground[i]) / top);
                    }
                    if (depth >= MIN_BAND_DEPTH) bands.push({ia: ia, ib: ib, env: env});
                }
                return bands;
            }

            // 자외선(오존) 영역: 가시광선 쪽 투과율을 자외선으로 연장한 포락선 아래.
            // endIndex가 0 이상이면 그 인덱스에서 끝내고, 아니면 380~460 nm의 투과율 극대에서 끝낸다
            function uvBand(ground, et, count, endIndex) {
                var ratio = transmission(ground, et, count);
                var ib = indexOfNm(UV_END_NM, count);
                for (var i = indexOfNm(380, count); i <= indexOfNm(460, count); i++) if (ratio[i] > ratio[ib]) ib = i;
                var shoulder = ratio[ib];
                if (endIndex >= 0) ib = endIndex;
                var env = [];
                for (var k = 0; k <= ib; k++) env.push(Math.max(ground[k], et[k] * shoulder));
                return {ia: 0, ib: ib, env: env};
            }

            // Douglas-Peucker. forced 인덱스와 양끝은 반드시 남긴다. 남길 인덱스를 오름차순으로 돌려준다
            function simplifyIndices(points, tolerance, forced) {
                var n = points.length;
                var keep = [];
                for (var i = 0; i < n; i++) keep.push(false);
                keep[0] = true;
                keep[n - 1] = true;
                for (var f = 0; f < forced.length; f++) keep[forced[f]] = true;

                var stack = [];
                var previous = 0;
                for (var s = 1; s < n; s++) {
                    if (!keep[s]) continue;
                    stack.push([previous, s]);
                    previous = s;
                }
                while (stack.length > 0) {
                    var segment = stack.pop();
                    var a = segment[0];
                    var b = segment[1];
                    if (b - a < 2) continue;
                    var ax = points[a][0], ay = points[a][1];
                    var dx = points[b][0] - ax, dy = points[b][1] - ay;
                    var length = Math.sqrt(dx * dx + dy * dy) || 1;
                    var farthest = -1;
                    var farthestDistance = -1;
                    for (var m = a + 1; m < b; m++) {
                        var distance = Math.abs(dy * (points[m][0] - ax) - dx * (points[m][1] - ay)) / length;
                        if (distance > farthestDistance) {
                            farthestDistance = distance;
                            farthest = m;
                        }
                    }
                    if (farthestDistance > tolerance) {
                        keep[farthest] = true;
                        stack.push([a, farthest], [farthest, b]);
                    }
                }
                var indices = [];
                for (var k = 0; k < n; k++) if (keep[k]) indices.push(k);
                return indices;
            }

            // 남긴 점들을 Catmull-Rom(현 길이 매개화)으로 이어 고정점·핸들을 만든다. 양끝 핸들은 고정점에 붙인다
            function smoothAnchors(points, indices) {
                var anchors = [];
                for (var i = 0; i < indices.length; i++) {
                    var current = points[indices[i]];
                    var anchor = {a: current.slice(0), l: current.slice(0), r: current.slice(0), idx: indices[i]};
                    if (i > 0 && i < indices.length - 1) {
                        var before = points[indices[i - 1]];
                        var after = points[indices[i + 1]];
                        var dIn = distance(before, current);
                        var dOut = distance(current, after);
                        var tx = (after[0] - before[0]) / (dIn + dOut);
                        var ty = (after[1] - before[1]) / (dIn + dOut);
                        anchor.l = [current[0] - tx * dIn / 3, current[1] - ty * dIn / 3];
                        anchor.r = [current[0] + tx * dOut / 3, current[1] + ty * dOut / 3];
                    }
                    anchors.push(anchor);
                }
                return anchors;
            }

            function distance(p, q) {
                var dx = q[0] - p[0], dy = q[1] - p[1];
                return Math.sqrt(dx * dx + dy * dy) || 1e-9;
            }

            function copyAnchor(anchor) {
                return {a: anchor.a.slice(0), l: anchor.l.slice(0), r: anchor.r.slice(0), idx: anchor.idx};
            }

            // 데이터 인덱스 i0~i1 사이의 고정점만 (양끝은 forced로 남겨둔 인덱스여야 한다)
            function subPath(anchors, i0, i1) {
                var part = [];
                for (var i = 0; i < anchors.length; i++) {
                    if (anchors[i].idx >= i0 && anchors[i].idx <= i1) part.push(copyAnchor(anchors[i]));
                }
                return part;
            }

            function reversePath(anchors) {
                var reversed = [];
                for (var i = anchors.length - 1; i >= 0; i--) {
                    var anchor = copyAnchor(anchors[i]);
                    var left = anchor.l;
                    anchor.l = anchor.r;
                    anchor.r = left;
                    reversed.push(anchor);
                }
                return reversed;
            }

            // 조각들을 이어 닫힌 윤곽으로. 맞닿는 점은 하나로 합치고(들어오는 핸들·나가는 핸들만 유지), 떨어진 점은 모서리로 잇는다
            function joinParts(parts) {
                var result = [];
                for (var p = 0; p < parts.length; p++) {
                    var part = [];
                    for (var i = 0; i < parts[p].length; i++) part.push(copyAnchor(parts[p][i]));
                    if (result.length > 0 && part.length > 0) {
                        var last = result[result.length - 1];
                        if (distance(last.a, part[0].a) < 0.01) {
                            last.r = part[0].r;
                            part.shift();
                        } else {
                            last.r = last.a.slice(0);
                            part[0].l = part[0].a.slice(0);
                        }
                    }
                    result = result.concat(part);
                }
                if (result.length > 1) {
                    var tail = result[result.length - 1];
                    var head = result[0];
                    if (distance(tail.a, head.a) < 0.01) {
                        head.l = tail.l;
                        result.pop();
                    } else {
                        tail.r = tail.a.slice(0);
                        head.l = head.a.slice(0);
                    }
                }
                return result;
            }

            // -------------------------------------------------------
            // 일러스트레이터 개체
            // -------------------------------------------------------
            function addPath(container, anchors, closed) {
                var path = container.pathItems.add();
                var coords = [];
                for (var i = 0; i < anchors.length; i++) coords.push(anchors[i].a);
                path.setEntirePath(coords);
                for (var j = 0; j < anchors.length; j++) {
                    var point = path.pathPoints[j];
                    var anchor = anchors[j];
                    point.leftDirection = anchor.l;
                    point.rightDirection = anchor.r;
                    var leftOnAnchor = anchor.l[0] === anchor.a[0] && anchor.l[1] === anchor.a[1];
                    var rightOnAnchor = anchor.r[0] === anchor.a[0] && anchor.r[1] === anchor.a[1];
                    point.pointType = (leftOnAnchor || rightOnAnchor) ? PointType.CORNER : PointType.SMOOTH;
                }
                path.closed = closed;
                return path;
            }

            function strokeOnly(path, color, weight) {
                path.stroked = true;
                path.strokeColor = color;
                path.strokeWidth = weight;
                path.filled = false;
                return path;
            }

            function addText(container, text, font, vertical) {
                var tf = container.textFrames.add();
                tf.contents = text;
                if (vertical) tf.orientation = TextOrientation.VERTICAL;
                var attr = tf.textRange.characterAttributes;
                if (font !== null) attr.textFont = font;
                attr.size = 8;
                attr.fillColor = black;
                return tf;
            }

            // 글리프의 보이는 경계 측정 (복제 → 윤곽선 변환 → 경계 확인 → 삭제)
            function glyphBounds(tf) {
                var dup = tf.duplicate();
                var outline = dup.createOutline();
                var gb = outline.geometricBounds; // [left, top, right, bottom]
                outline.remove();
                return gb;
            }

            // 글리프 경계의 위쪽을 top에, 가로는 mode(center: 가운데 = x, right: 오른쪽 = x)에 맞춘다. 놓인 뒤의 경계를 돌려준다
            function placeGlyph(tf, x, top, mode) {
                var gb = glyphBounds(tf);
                var dx = (mode === "right") ? x - gb[2] : x - (gb[0] + gb[2]) / 2;
                var dy = top - gb[1];
                tf.translate(dx, dy);
                return [gb[0] + dx, gb[1] + dy, gb[2] + dx, gb[3] + dy];
            }

            function moveItem(item, deltaX, deltaY) {
                if (item === null || (deltaX === 0 && deltaY === 0)) return;
                try { item.translate(deltaX, deltaY); } catch (e) {}
            }

            function makeColor(c, m, y, k) {
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    var cmyk = new CMYKColor();
                    cmyk.cyan = c;
                    cmyk.magenta = m;
                    cmyk.yellow = y;
                    cmyk.black = k;
                    return cmyk;
                }
                var rgb = new RGBColor();
                rgb.red = Math.round(255 * (1 - c / 100) * (1 - k / 100));
                rgb.green = Math.round(255 * (1 - m / 100) * (1 - k / 100));
                rgb.blue = Math.round(255 * (1 - y / 100) * (1 - k / 100));
                return rgb;
            }

            function getFont(name) {
                try {
                    return app.textFonts.getByName(name);
                } catch (e) {
                    return null;
                }
            }

            function getSelectedRectangle(selection) {
                if (!selection || selection.length !== 1) return null;
                var item = selection[0];
                if (!item || item.typename !== "PathItem" || item.guides || item.clipping) return null;
                if (!item.closed || !item.pathPoints || item.pathPoints.length !== 4) return null;
                var xs = [];
                var ys = [];
                for (var i = 0; i < 4; i++) {
                    var point = item.pathPoints[i];
                    if (point.leftDirection[0] !== point.anchor[0] ||
                            point.leftDirection[1] !== point.anchor[1] ||
                            point.rightDirection[0] !== point.anchor[0] ||
                            point.rightDirection[1] !== point.anchor[1]) return null;
                    pushDistinct(xs, point.anchor[0]);
                    pushDistinct(ys, point.anchor[1]);
                }
                if (xs.length !== 2 || ys.length !== 2) return null;
                return item;
            }

            function pushDistinct(list, value) {
                for (var i = 0; i < list.length; i++) {
                    if (Math.abs(list[i] - value) < 0.01) return;
                }
                list.push(value);
            }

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

            // 화살촉 크기: 선 두께(pt) × 크기% (일러스트레이터 화살촉과 같다). 카탈로그 1pt가 이 값이다
            function headUnit(weight, scalePct) {
                return weight * scalePct / 100;
            }

            // 선이 화살촉 속에서 끝나는, 끝에서의 거리(pt)
            function headBack(shape, weight, scalePct) {
                return HEAD_CATALOG[shape].lineEnd * headUnit(weight, scalePct);
            }

            // 화살촉 도형 하나를 group에 채워 그린다. tip은 끝, d는 방향 단위 벡터
            function addHeadShape(group, shape, tip, d, weight, scalePct, color) {
                var head = group.pathItems.add();
                head.setEntirePath(catalogPoints(shape, tip, d, headUnit(weight, scalePct)));
                head.closed = true;
                head.stroked = false;
                head.filled = true;
                head.fillColor = color;
                return head;
            }

            // 양 끝 화살촉: 두 끝이 모서리인 직선·꺾은선 경로의 양 끝을 촉 속(lineEnd)까지 자르고 같은 그룹에 촉 도형을 더한다
            function addBothEndHeads(path, weight, scale) {
                var pp = path.pathPoints, n = pp.length;
                if (n < 2) return;
                var back = headBack(headShape, weight, scale);
                var first = pp[0].anchor, second = pp[1].anchor, last = pp[n - 1].anchor, prev = pp[n - 2].anchor;
                var color = path.strokeColor, container = path.parent;
                var ends = [{tip: first, from: second, index: 0}, {tip: last, from: prev, index: n - 1}];
                for (var i = 0; i < ends.length; i++) {
                    var tip = ends[i].tip, dx = tip[0] - ends[i].from[0], dy = tip[1] - ends[i].from[1], len = Math.sqrt(dx * dx + dy * dy);
                    if (len === 0) continue;
                    var d = [dx / len, dy / len];
                    if (len > back) {
                        var cut = [tip[0] - d[0] * back, tip[1] - d[1] * back];
                        pp[ends[i].index].anchor = cut;
                        pp[ends[i].index].leftDirection = cut;
                        pp[ends[i].index].rightDirection = cut;
                    }
                    addHeadShape(container, headShape, tip, d, weight, scale, color).name = "화살촉";
                }
            }

            function applyArrowheads(paths, weight, scale) {
                for (var i = 0; i < paths.length; i++) addBothEndHeads(paths[i], weight, scale);
            }

            // -------------------------------------------------------
            // 미리보기 · 입력
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                if (!previewEnabled) {
                    app.redraw();
                    return;
                }
                if (!readFields(false)) {
                    app.redraw();
                    return;
                }
                previewGroup = drawSpectrum(false);
                moveItem(previewGroup, offsetXmm * MM, offsetYmm * MM);
                previewGroup.name = "Solar Spectrum Preview";
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch (e) {}
                previewGroup = null;
            }

            function readFields(showAlert) {
                var width = parseNumber(widthField.input.text);
                var height = parseNumber(heightField.input.text);
                var maximum = parseNumber(maxUmField.input.text);
                var sigma = parseNumber(sigmaField.input.text);
                var stroke = parseNumber(strokeField.input.text);
                var headSize = parseNumber(headScaleField.input.text);
                var offX = parseNumber(offsetXField.input.text);
                var offY = parseNumber(offsetYField.input.text);

                // 사각형이 있으면 크기는 사각형이 정하므로 검사하지 않는다
                if (rect === null && (!inRange(width, WIDTH_RANGE) || !inRange(height, HEIGHT_RANGE))) {
                    if (showAlert) alert("폭은 " + WIDTH_RANGE[0] + "~" + WIDTH_RANGE[1] + "mm, 높이는 " +
                        HEIGHT_RANGE[0] + "~" + HEIGHT_RANGE[1] + "mm 사이로 입력해주세요.");
                    return false;
                }
                if (!inRange(maximum, MAX_UM_RANGE)) {
                    if (showAlert) alert("최대 파장은 " + MAX_UM_RANGE[0] + "~" + MAX_UM_RANGE[1] + "µm 사이로 입력해주세요.");
                    return false;
                }
                if (!inRange(sigma, SIGMA_RANGE)) {
                    if (showAlert) alert("단순화는 " + SIGMA_RANGE[0] + "~" + SIGMA_RANGE[1] + "nm 사이로 입력해주세요.");
                    return false;
                }
                if (!inRange(stroke, STROKE_RANGE)) {
                    if (showAlert) alert("선 두께는 " + STROKE_RANGE[0] + "~" + STROKE_RANGE[1] + "pt 사이로 입력해주세요.");
                    return false;
                }
                if (!inRange(headSize, HEAD_SCALE_RANGE)) {
                    if (showAlert) alert("화살촉 크기는 " + HEAD_SCALE_RANGE[0] + "~" + HEAD_SCALE_RANGE[1] + "% 사이로 입력해주세요.");
                    return false;
                }
                if (!inRange(offX, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM]) || !inRange(offY, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM])) {
                    if (showAlert) alert("이동은 -" + POSITION_LIMIT_MM + "부터 " + POSITION_LIMIT_MM + "mm 사이로 입력해주세요.");
                    return false;
                }

                widthMm = width;
                heightMm = height;
                maxUm = maximum;
                sigmaNm = sigma;
                strokePt = stroke;
                headScale = headSize;
                offsetXmm = offX;
                offsetYmm = offY;
                return true;
            }

            function inRange(value, range) {
                return value !== null && value >= range[0] && value <= range[1];
            }

            // -------------------------------------------------------
            // 다이얼로그 부품
            // -------------------------------------------------------
            function addPanel(parent, title) {
                var panel = parent.add("panel", undefined, title);
                panel.orientation = "column";
                panel.alignChildren = "left";
                panel.spacing = 4;
                panel.margins = [10, 14, 10, 8];
                return panel;
            }

            function addNumberField(parent, labelText, unit, value, step, minimum, maximum, initial) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                var label = row.add("statictext", undefined, labelText + " (" + unit + "):");
                label.preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatValue(value));
                input.characters = 6;
                input.justify = "center";
                var slider = row.add("scrollbar", undefined, clampValue(value, minimum, maximum), minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";

                var field = {row: row, input: input, slider: slider, reset: reset, step: step, minimum: minimum, maximum: maximum, syncing: false};

                slider.onChanging = function() {
                    if (field.syncing) return;
                    // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
                    var sliderStep = Number(slider.stepdelta);
                    if (!(sliderStep > 0)) sliderStep = step;
                    var stepped = Math.round(slider.value / sliderStep) * sliderStep;
                    input.text = formatValue(clampValue(stepped, field.minimum, field.maximum));
                    commitField(field);
                };
                input.onChanging = function() { commitField(field); };
                input.onChange = function() {
                    var parsed = parseNumber(input.text);
                    if (parsed === null) parsed = field.minimum;
                    parsed = clampValue(parsed, field.minimum, field.maximum);
                    input.text = formatValue(parsed);
                    field.syncing = true;
                    slider.value = parsed;
                    field.syncing = false;
                    commitField(field);
                };
                // 입력창에 처음 값을 친 것과 같은 경로
                reset.onClick = function() {
                    input.text = formatValue(initial);
                    input.onChange();
                };
                return field;
            }

            // 위치 필드는 도형을 다시 만들지 않고 미리보기만 옮기도록 갈아끼운다
            function commitField(field) {
                if (field.onCommit) field.onCommit();
                else updatePreview();
            }

            function bindOffsetField(field, isX) {
                field.onCommit = function() {
                    var value = parseNumber(field.input.text);
                    if (value === null) return;
                    value = clampValue(value, field.minimum, field.maximum);
                    var delta = (value - (isX ? offsetXmm : offsetYmm)) * MM;
                    if (isX) offsetXmm = value;
                    else offsetYmm = value;
                    if (delta === 0 || previewGroup === null) return;
                    try { previewGroup.translate(isX ? delta : 0, isX ? 0 : delta); } catch (e) {}
                    app.redraw();
                };
            }

            function clampValue(value, minimum, maximum) {
                if (value < minimum) value = minimum;
                if (value > maximum) value = maximum;
                return value;
            }

            function parseNumber(text) {
                var normalized = String(text).replace(/,/g, ".").replace(/^\s+|\s+$/g, "");
                if (normalized === "") return null;
                var value = Number(normalized);
                return isFinite(value) ? value : null;
            }

            function formatValue(value) {
                return String(Math.round(value * 100) / 100);
            }

            // -------------------------------------------------------
            // 설정 저장 · 복원
            // -------------------------------------------------------
            function saveSettings() {
                var parts = ["v2", rect !== null ? defaultWidthMm : widthMm, rect !== null ? defaultHeightMm : heightMm, maxUm, sigmaNm, strokePt,
                    showGround ? 1 : 0, showUV ? 1 : 0, showBands ? 1 : 0, fillToET ? 1 : 0,
                    showTicks ? 1 : 0, showLegend ? 1 : 0, showRanges ? 1 : 0, offsetXmm, offsetYmm, headScale, headShape];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySavedSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if (p[0] !== "v2" || p.length !== 17) return;

                var width = parseFloat(p[1]);
                var height = parseFloat(p[2]);
                var maximum = parseFloat(p[3]);
                var sigma = parseFloat(p[4]);
                var stroke = parseFloat(p[5]);
                var offX = parseFloat(p[13]);
                var offY = parseFloat(p[14]);
                if (inRange(width, WIDTH_RANGE)) widthMm = width;
                if (inRange(height, HEIGHT_RANGE)) heightMm = height;
                if (inRange(maximum, MAX_UM_RANGE)) maxUm = maximum;
                if (inRange(sigma, SIGMA_RANGE)) sigmaNm = sigma;
                if (inRange(stroke, STROKE_RANGE)) strokePt = stroke;
                showGround = p[6] === "1";
                showUV = p[7] === "1";
                showBands = p[8] === "1";
                fillToET = p[9] === "1";
                showTicks = p[10] === "1";
                showLegend = p[11] === "1";
                showRanges = p[12] === "1";
                if (inRange(offX, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM])) offsetXmm = offX;
                if (inRange(offY, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM])) offsetYmm = offY;
                var savedHead = parseFloat(p[15]);
                if (inRange(savedHead, HEAD_SCALE_RANGE)) headScale = savedHead;
                var savedShape = parseInt(p[16], 10);
                if (savedShape >= 0 && savedShape < HEAD_SHAPES.length) headShape = savedShape;
            }
            return null;
        }
        return api;
    }
})();
