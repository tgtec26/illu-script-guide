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

/*
  반복 배열.jsx (2026-12-09까지 03_생명과학/인지질 2중층.jsx. 같은 날 06_도형/원형 배열.jsx를 '원형' 탭으로 합쳤습니다)
  기능: 단위체 하나를 되풀이해 늘어놓습니다. 한 창의 두 탭 중에 고릅니다.
        두 탭은 서로 다른 대화상자를 그대로 담은 묶음이라 옵션을 공유하지 않고, 저장 키도 원래 스크립트의 것입니다.
  선택: 두 탭 모두 개체 두 개. 선택이 맞지 않는 탭은 꺼집니다(둘 중 더 긴 쪽이 패스가 아니면 '선 따라'가 꺼집니다).

  [선 따라] 기준선을 따라 단위체를 선 방향으로 돌려 가며 놓습니다.
    - 배열: 단일(한 줄) 또는 이중(두 줄). 이중은 둘째 줄(아래·안쪽 줄)을 "좌우 반전"(선 방향으로 거울)·
      "상하 반전"(선을 축으로 거울) 체크로 뒤집습니다. 상하 반전만 켜면 두 줄의 아래쪽이 서로 마주보고(인지질 2중층),
      둘 다 끄면 두 줄이 같은 방향, 둘 다 켜면 둘째 줄이 180° 돈 모양입니다.
    - 정렬: 중심(선이 배열의 가운데) / 위(배열 전체가 선 위쪽) / 아래(선 아래쪽).
      닫힌 선은 위 = 바깥, 아래 = 안쪽이고 열린 선은 화면 위쪽이 위입니다. 선을 그린 방향과는 상관없습니다.
    - 거리: 배열 전체를 선에서 밀어냅니다. +는 위·바깥, -는 아래·안쪽입니다.
    - 줄 간격: 이중 배열에서 두 줄 사이 빈틈입니다.
    - 배치: 간격(이웃한 단위체 가장자리 사이 빈틈, 0이면 딱 붙음) 또는 개수(등간격.
      열린 선은 양 끝에 첫째와 마지막을 두고, 닫힌 선은 둘레를 같게 나눕니다).
    - 양 끝이 맞닿은 열린 선(가위로 자른 원처럼 양 끝 사이가 단위체 너비보다 좁은 선)은 닫힌 선으로 봅니다.
    - 크기: 없음 또는 등비(첫째는 원본 크기, 마지막은 "끝 크기"%, 사이는 같은 비율로 변함).
    - 단위체는 원본의 위쪽이 선의 위·바깥을 향하도록 돌립니다.
    - 간격은 배열의 가운데 선(단일은 단위체 중심이 지나는 선, 이중은 두 줄 사이) 위에서 잽니다.
    - 곡선 보정(간격 배치일 때): 줄마다 그 줄의 바깥 끝을 지나는 평행 곡선 위에서 간격을 재므로
      굽은 구간에서 바깥 줄에 몇 개 더 들어가고 안쪽 줄이 겹치지 않습니다.
      "시작 반지름"보다 완만한 굽이는 보정하지 않고 가운데 선에서 잽니다.
    - 인지질 2중층 = 이중 · 상하 반전 · 중심 · 줄 간격 0.4 · 거리 0.
    사용법: 기준선 하나와 단위체 하나를 함께 선택한 뒤 실행. 둘 중 더 긴 쪽을 기준선으로 봅니다.

  [원형] 큰 개체의 둘레(외곽 상자에 맞춘 타원)에 작은 개체를 같은 각도로 복제해 놓고, 원본 작은 개체를 지웁니다.
    - 복제본은 둘레를 따라 돌리지 않습니다(회전 각도를 주면 배열 전체가 큰 개체 중심으로 통째로 돕니다).
    - 옵션: 배열 개수(2개 = 180°, 3개 = 120° …), 지름 조절(- 안쪽 / + 바깥쪽), 회전.
    - 큰 개체는 패스가 아니어도 됩니다(그룹·이미지 둘레에도 놓습니다).
*/

(function() {
    if (app.documents.length === 0) {
        alert("문서를 열고 기준이 되는 개체와 단위체를 선택해주세요.");
        return;
    }

    var doc = app.activeDocument;
    var TAB_PREF_KEY = "RepeatArray/tab";   // 마지막에 쓴 탭. 각 탭의 옵션은 원래 스크립트의 키에 그대로 남는다

    var selectedItems = [];
    var sel = doc.selection;
    for (var selIndex = 0; sel && selIndex < sel.length; selIndex++) selectedItems.push(sel[selIndex]);
    if (selectedItems.length !== 2) {
        alert("기준이 되는 개체 하나와 단위체 하나, 모두 두 개를 선택해주세요.\n\n" +
            "선 따라: 둘 중 더 긴 쪽(패스)이 기준선입니다.\n" +
            "원형: 둘 중 더 큰 쪽의 둘레에 작은 쪽을 놓습니다.");
        return;
    }

    // 엔진 인터페이스: label / addRows(page)→오류문 또는 null (탭의 컨트롤을 만들고 미리보기 훅을 api에 단다) /
    // setPreview(on) / updatePreview() / clearPreview() / commit()→확정했으면 true
    var engines = [makeLineEngine(), makeCircleEngine()];

    var win = new Window("dialog", "반복 배열");
    win.orientation = "column";
    win.alignChildren = "fill";
    win.spacing = 6;
    win.margins = 12;

    // 탭 줄(tabbedpanel)은 탭 수만큼 폭을 차지해 창이 넓어진다. 선택 줄과 겹쳐 쌓은 페이지로 대신한다
    var pages = [];
    var radios = [];
    var tabList = null;
    var tabBar;
    var tabLabels = [];
    var engineIndex;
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
    var holder = win.add("group");
    holder.orientation = "stack";
    holder.alignChildren = ["fill", "top"];
    for (engineIndex = 0; engineIndex < engines.length; engineIndex++) {
        var page = holder.add("group");
        page.orientation = "column";
        page.alignChildren = "fill";
        page.spacing = 6;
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
    // 입력칸에서 엔터를 쳐도 실행되지 않도록 기본 버튼을 두지 않는다
    var okButton = footer.add("button", undefined, "확인");
    try { win.defaultElement = null; } catch (defaultError) {}
    var cancelButton = footer.add("button", undefined, "취소", {name: "cancel"});

    // 저장된 탭이 선택에 맞지 않으면 맞는 탭을 연다. '원형'은 개체 두 개면 언제나 맞는다
    var tabIndex = 0;
    try {
        var savedTab = parseInt(app.preferences.getStringPreference(TAB_PREF_KEY), 10);
        if (isFinite(savedTab) && savedTab >= 0 && savedTab < engines.length) tabIndex = savedTab;
    } catch (tabError) {}
    if (engines[tabIndex].error) {
        for (engineIndex = engines.length - 1; engineIndex >= 0; engineIndex--) {
            if (!engines[engineIndex].error) { tabIndex = engineIndex; break; }
        }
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
    if (typeof bindTabOrder === "function") bindTabOrder(win);
    var result = win.show();
    if (result !== 1) {
        // 취소: 미리보기를 지우고 원본과 선택을 되돌린다
        engine.clearPreview();
        for (selIndex = 0; selIndex < selectedItems.length; selIndex++) {
            try { selectedItems[selIndex].selected = true; } catch (selectError) {}
        }
    }
    try { app.redraw(); } catch (redrawError) {}

    // ==== 선 따라 ====
    // 기준선(패스)을 따라 단위체를 선 방향으로 돌려 가며 놓는다 (옛 인지질 2중층.jsx)
    function makeLineEngine() {
        var api = {label: "선 따라", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            // 인지질 2중층 시절의 키. 저장 키는 파일 이름을 따라 바꾸지 않는다(AGENTS.md)
            var PREF_KEY = "ObjectPhospholipidBilayer/settings";
            var MM = 2.834645669;
            var SAMPLES_PER_SEGMENT = 60;
            var MAX_PER_ROW = 300;      // 한 줄의 개수 상한(간격을 너무 좁히면 문서가 멈춘다)
            var POSITION_LIMIT_MM = 100;

            var picked = pickLineAndUnit(selectedItems);
            if (picked === null) {
                return "기준선이 패스가 아닙니다. 둘 중 더 긴 쪽을 기준선으로 보며, 기준선은 패스여야 합니다.";
            }

            var linePath = picked.line;
            var unitItem = picked.unit;
            var unitBounds = unitItem.visibleBounds; // [left, top, right, bottom]
            var unitHeight = unitBounds[1] - unitBounds[3];
            var unitWidth = unitBounds[2] - unitBounds[0];
            var unitCenterX = (unitBounds[0] + unitBounds[2]) / 2;
            var unitCenterY = (unitBounds[1] + unitBounds[3]) / 2;
            if (unitHeight <= 0 || unitWidth <= 0) {
                return "단위체의 크기가 0입니다. 가로·세로 크기가 있는 개체를 선택해주세요.";
            }

            // 양 끝이 맞닿은 열린 선(가위로 자른 원 등)은 닫힌 선처럼 한 바퀴로 놓는다.
            // 양 끝 사이에 단위체 하나가 못 들어가면 맞닿은 것으로 본다(열린 선으로 놓으면 양 끝의 단위체가 겹친다).
            var endsMeet = !linePath.closed && endGapOf(linePath) < unitWidth;
            var loop = linePath.closed || endsMeet;
            var pathMetrics = buildPathMetrics(linePath, SAMPLES_PER_SEGMENT, endsMeet);
            if (pathMetrics.totalLength <= 0) {
                return "기준선의 길이가 0입니다. 길이가 있는 패스를 선택해주세요.";
            }
            var centerLengths = sampleDistances(pathMetrics);
            var ringLike = isRingLike(loop, pathMetrics.samples);
            var upSign = getUpSideSign(ringLike, pathMetrics.samples);

            var rowsMode = "single";        // "single" 한 줄 | "double" 두 줄
            var flipH = false;              // 이중 배열의 둘째 줄 좌우 반전
            var flipV = true;               // 이중 배열의 둘째 줄 상하 반전(켜면 두 줄이 마주봄)
            var alignMode = "center";       // "center" 중심 | "above" 위·바깥 | "below" 아래·안쪽
            var keepLine = true;
            var placeMode = "spacing";      // "spacing" 간격 | "count" 개수
            var spacingMm = 0;              // 이웃한 단위체 가장자리 사이 빈틈(0 = 딱 붙음)
            var countValue = 12;
            var offsetMm = 0;               // 배열 전체를 선에서 미는 거리(+ 위·바깥)
            var rowGapMm = 0.4;             // 이중 배열의 두 줄 사이 빈틈
            var curvatureFixPercent = 100;  // 곡선 보정: 간격을 재는 선을 배열 가운데에서 줄의 바깥 끝까지 옮기는 비율
            var startRadiusMm = 15;         // 굽이 반지름이 이 값보다 작아질 때부터 보정한다
            var scaleMode = "none";         // "none" 없음 | "geometric" 등비
            var endScalePercent = 50;       // 등비일 때 마지막 단위체의 크기
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;     // 호스트의 미리보기 체크를 setPreview가 넣는다
            var previewGroup = null;
            var lineWasHidden = linePath.hidden;
            var unitWasHidden = unitItem.hidden;

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = {
                spacingMm: spacingMm, countValue: countValue, offsetMm: offsetMm, rowGapMm: rowGapMm,
                curvatureFixPercent: curvatureFixPercent, startRadiusMm: startRadiusMm,
                endScalePercent: endScalePercent, offsetXmm: offsetXmm, offsetYmm: offsetYmm
            };
            applySavedSettings();

            var LABEL_WIDTH = 64;
            var INPUT_WIDTH = 46;
            var WIDE_INPUT_WIDTH = 54;      // 부호가 붙는 칸
            var SLIDER_WIDTH = 118;
            var RESET_BUTTON_WIDTH = 34;

            var arrangePanel = addPanel(page, "배열");
            var rowsRadio = addRadioRow(arrangePanel, "배열", ["단일", "이중"], ["single", "double"], rowsMode,
                function(value) { rowsMode = value; });
            var flipRow = arrangePanel.add("group");
            flipRow.alignChildren = ["left", "center"];
            flipRow.spacing = 6;
            var flipLabel = flipRow.add("statictext", undefined, "이중");
            flipLabel.preferredSize.width = LABEL_WIDTH;
            var flipHCheck = flipRow.add("checkbox", undefined, "좌우 반전");
            flipHCheck.value = flipH;
            flipHCheck.onClick = function() { flipH = flipHCheck.value; updatePreview(); };
            var flipVCheck = flipRow.add("checkbox", undefined, "상하 반전");
            flipVCheck.value = flipV;
            flipVCheck.onClick = function() { flipV = flipVCheck.value; updatePreview(); };
            // 라디오 줄과 같은 모양({label, buttons})이라 툴팁·끄고 켜기 함수를 같이 쓴다
            var flipControls = {label: flipLabel, buttons: [flipHCheck, flipVCheck]};
            setRadioTip(flipControls, "둘째 줄(아래·안쪽 줄)을 뒤집습니다. 상하 반전만 켜면 두 줄이 마주봅니다(인지질 2중층). 둘 다 끄면 두 줄이 같은 방향");
            var alignRadio = addRadioRow(arrangePanel, "정렬", ["중심", "위", "아래"], ["center", "above", "below"], alignMode,
                function(value) { alignMode = value; });
            setRadioTip(alignRadio, "선을 기준으로 배열을 놓을 곳. 닫힌 선은 위 = 바깥, 아래 = 안쪽");
            var lineRadio = addRadioRow(arrangePanel, "기준선", ["유지", "삭제"], ["keep", "delete"], keepLine ? "keep" : "delete",
                function(value) { keepLine = value === "keep"; });

            var placePanel = addPanel(page, "배치");
            var placeRadio = addRadioRow(placePanel, "방식", ["간격", "개수"], ["spacing", "count"], placeMode,
                function(value) { placeMode = value; });
            var spacingField = addNumberField(placePanel, "간격", spacingMm, 0.1, 0, 30, INPUT_WIDTH,
                "이웃한 단위체 가장자리 사이 빈틈(mm). 0이면 딱 붙습니다");
            var countField = addNumberField(placePanel, "개수", countValue, 1, 1, MAX_PER_ROW, INPUT_WIDTH,
                "한 줄의 개수. 등간격으로 놓고, 열린 선은 양 끝에 첫째와 마지막을 둡니다");
            var offsetField = addNumberField(placePanel, "거리", offsetMm, 0.1, -50, 50, WIDE_INPUT_WIDTH,
                "선과의 거리(mm). +는 위·바깥, -는 아래·안쪽으로 배열 전체를 밉니다");
            var rowGapField = addNumberField(placePanel, "줄 간격", rowGapMm, 0.1, 0, 20, INPUT_WIDTH,
                "이중 배열의 두 줄 사이 빈틈(mm)");
            var countText = placePanel.add("statictext", undefined, "");
            countText.preferredSize.width = LABEL_WIDTH + WIDE_INPUT_WIDTH + SLIDER_WIDTH + RESET_BUTTON_WIDTH + 18;

            var curvePanel = addPanel(page, "곡선 보정");
            var curvatureField = addNumberField(curvePanel, "보정", curvatureFixPercent, 5, 0, 100, INPUT_WIDTH,
                "곡선 보정(%). 간격을 재는 선을 배열 가운데(0%)에서 줄의 바깥 끝(100%)까지 옮기는 비율. 간격 배치일 때만 씁니다");
            var radiusField = addNumberField(curvePanel, "시작 반지름", startRadiusMm, 1, 1, 200, INPUT_WIDTH,
                "보정 시작 반지름(mm). 굽이 반지름이 이보다 작아질 때부터 보정합니다");

            var sizePanel = addPanel(page, "크기");
            var scaleRadio = addRadioRow(sizePanel, "변화", ["없음", "등비"], ["none", "geometric"], scaleMode,
                function(value) { scaleMode = value; });
            var endScaleField = addNumberField(sizePanel, "끝 크기", endScalePercent, 5, 5, 500, INPUT_WIDTH,
                "마지막 단위체의 크기(%). 첫째는 원본 크기이고 사이는 같은 비율로 변합니다");

            var positionPanel = addPanel(page, "위치");
            var offsetXField = addNumberField(positionPanel, "가로", offsetXmm, 0.1,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, WIDE_INPUT_WIDTH, "가로 이동(mm)");
            var offsetYField = addNumberField(positionPanel, "세로", offsetYmm, 0.1,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, WIDE_INPUT_WIDTH, "세로 이동(mm)");
            // 위치는 도형을 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindOffsetField(offsetXField, true);
            bindOffsetField(offsetYField, false);
            addResetButton(spacingField, DEFAULTS.spacingMm);
            addResetButton(countField, DEFAULTS.countValue);
            addResetButton(offsetField, DEFAULTS.offsetMm);
            addResetButton(rowGapField, DEFAULTS.rowGapMm);
            addResetButton(curvatureField, DEFAULTS.curvatureFixPercent);
            addResetButton(radiusField, DEFAULTS.startRadiusMm);
            addResetButton(endScaleField, DEFAULTS.endScalePercent);
            addResetButton(offsetXField, DEFAULTS.offsetXmm);
            addResetButton(offsetYField, DEFAULTS.offsetYmm);

            updateEnabled();

            // 이 탭이 열려 있는 동안에는 단위체 원본을 숨기고 선택 표시를 끈다(미리보기와 겹쳐 보이지 않게)
            api.setPreview = function(on) {
                previewEnabled = on;
                linePath.selected = false;
                unitItem.selected = false;
                unitItem.hidden = true;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            // 탭을 떠나거나 취소할 때: 미리보기를 지우고 원본을 되돌린다
            api.clearPreview = function() {
                clearPreview();
                linePath.hidden = lineWasHidden;
                unitItem.hidden = unitWasHidden;
            };
            api.commit = function() {
                if (!readFields(true)) return false;
                clearPreview();
                var finalGroup = drawPlans(computePlans());
                moveItem(finalGroup, offsetXmm * MM, offsetYmm * MM);
                finalGroup.name = "Repeat Array";
                try { finalGroup.move(linePath, ElementPlacement.PLACEBEFORE); } catch (e) {}
                if (keepLine) linePath.hidden = lineWasHidden;
                else linePath.remove();
                unitItem.remove();
                saveSettings();
                doc.selection = null;
                finalGroup.selected = true;
                return true;
            };
            return null;

            // -------------------------------------------------------
            // 그리기
            // -------------------------------------------------------
            // 줄마다 배치를 계산한다. 그리기와 개수 안내가 같은 계산을 쓴다.
            function computePlans() {
                var rows = getRows();
                var plans = [];
                for (var index = 0; index < rows.length; index++) {
                    plans.push({row: rows[index], layout: getRowLayout(rows[index])});
                }
                return plans;
            }

            function drawPlans(plans) {
                var group = doc.activeLayer.groupItems.add();
                // 복제는 임시 그룹에서 하고 쓸 수 있는 복사본만 옮긴다. 망가진 복사본(duplicateUnit)은 임시 그룹과 함께 지운다
                var scratch = doc.activeLayer.groupItems.add();
                try {
                    for (var index = 0; index < plans.length; index++) {
                        placeRow(group, scratch, plans[index].row, plans[index].layout);
                    }
                } finally {
                    try { scratch.remove(); } catch (scratchError) {}
                }
                return group;
            }

            // 줄마다 좌우·상하 반전 여부와 중심 위치를 정한다.
            // 선에서 중심까지의 거리(위·바깥이 +) = k × (크기를 반영한 단위체 높이) + base
            // mid는 같은 식으로 나타낸 배열의 가운데 선이다(단일은 그 줄의 중심, 이중은 두 줄 사이).
            // 이중 배열의 첫 줄은 위·바깥 쪽 줄, 둘째 줄은 아래·안쪽 줄이다.
            function getRows() {
                var shift = offsetMm * MM;
                var gap = rowGapMm * MM;
                if (rowsMode !== "double") {
                    var k = 0;
                    if (alignMode === "above") k = 0.5;
                    else if (alignMode === "below") k = -0.5;
                    return [{flipH: false, flipV: false, k: k, base: shift, mid: {k: k, base: shift}}];
                }
                if (alignMode === "above") {
                    return withMiddle([{flipH: false, flipV: false, k: 1.5, base: gap + shift}, {flipH: flipH, flipV: flipV, k: 0.5, base: shift}],
                        {k: 1, base: gap / 2 + shift});
                }
                if (alignMode === "below") {
                    return withMiddle([{flipH: false, flipV: false, k: -0.5, base: shift}, {flipH: flipH, flipV: flipV, k: -1.5, base: -gap + shift}],
                        {k: -1, base: -gap / 2 + shift});
                }
                return withMiddle([{flipH: false, flipV: false, k: 0.5, base: gap / 2 + shift}, {flipH: flipH, flipV: flipV, k: -0.5, base: -gap / 2 + shift}],
                    {k: 0, base: shift});
            }

            function withMiddle(rows, middle) {
                for (var index = 0; index < rows.length; index++) rows[index].mid = middle;
                return rows;
            }

            function getRowLayout(row) {
                var ratio = scaleMode === "geometric" ? endScalePercent / 100 : 1;
                var lengths = centerLengths;
                var line = getMeasureLine(row, ratio);
                // 개수 배치는 보정 없이 가운데 선에서 나눈다
                var measure = placeMode === "spacing" ? line.measure : line.base;
                if (measure !== 0 || line.base !== 0) {
                    // offsetPolylineLengths는 왼쪽 법선 쪽이 +다
                    var signedBase = upSign * line.base;
                    var signed = upSign * measure;
                    lengths = offsetPolylineLengths(pathMetrics, signedBase, signed, getBendDeadzone(signed - signedBase));
                }
                var total = lengths[lengths.length - 1];
                var layout;
                if (placeMode === "spacing") {
                    layout = layoutBySpacing(total, unitWidth, spacingMm * MM, loop, ratio, MAX_PER_ROW);
                } else {
                    layout = layoutByCount(total, unitWidth, countValue, loop, ratio);
                }
                var distances = [];
                for (var index = 0; index < layout.positions.length; index++) {
                    distances.push(centerDistanceAt(pathMetrics, lengths, layout.positions[index]));
                }
                return {distances: distances, scales: layout.scales};
            }

            function placeRow(group, scratch, row, layout) {
                for (var index = 0; index < layout.distances.length; index++) {
                    var frame = getFrameAtLength(pathMetrics, layout.distances[index]);
                    if (frame === null) continue;
                    var scale = layout.scales[index];
                    var centerOffset = row.k * unitHeight * scale + row.base;
                    placeUnit(group, scratch, frame.x, frame.y, upSign * frame.nx, upSign * frame.ny, centerOffset, scale, row.flipH, row.flipV);
                }
            }

            // 간격을 재는 선(선에서의 거리, 위·바깥이 +). base는 배열의 가운데 선이고 보정 0%면 여기서 잰다
            // (단일은 단위체 중심에서 간격이 정확하고, 이중은 두 줄 개수가 같아진다).
            // 곡선에서는 바깥쪽이 벌어지고 안쪽이 겹치므로, 보정 100%면 줄의 바깥 끝(가운데 선에서 먼 쪽 가장자리,
            // 단일은 단위체의 위쪽 끝)을 지나는 평행 곡선 위에서 잰다. 그러면 끝 간격이 고르게 되고 바깥 줄 개수가 늘어난다.
            // 크기가 변하면 가장 큰 단위체를 기준으로 한다.
            function getMeasureLine(row, ratio) {
                var height = unitHeight * (ratio > 1 ? ratio : 1);
                var middle = row.mid.k * height + row.mid.base;
                var center = row.k * height + row.base;
                var away = center - middle;
                var direction;
                if (Math.abs(away) > 0.0001) direction = away > 0 ? 1 : -1;
                else direction = row.flipV ? -1 : 1;
                var edge = center + direction * height / 2;
                return {base: middle, measure: middle + (curvatureFixPercent / 100) * (edge - middle)};
            }

            // 굽이 정도 bend = offset / 곡률반지름. 시작 반지름에서의 bend만큼을 빼주면
            // 그보다 완만한 굽이(= 반지름이 더 큰 굽이)는 보정이 0이 되어 가운데 선에서 잰 것과 같다.
            function getBendDeadzone(extraOffset) {
                var radiusPt = startRadiusMm * MM;
                if (radiusPt <= 0) return 0;
                return Math.abs(extraOffset) / radiusPt;
            }

            // 중심선 샘플을 법선 방향으로 offset한 평행 곡선의 누적 길이표.
            // baseOffset(배열 가운데 선)까지는 그대로 따르고, 거기서 offset까지 더 밀어낸 몫(보정)에만 데드존을 건다.
            // 한 걸음의 길이는 이동량의 크기가 아니라 진행 방향 성분으로 잰다. 곡률 반지름보다
            // 깊게 안쪽으로 밀어내면 평행 곡선이 되접히는데, 크기로 재면 그 되접힘까지 더해져
            // 안쪽이 오히려 길어진다. 되접히는 구간은 MIN_STEP_FACTOR로 눌러 줄이 사라지지 않게 한다.
            function offsetPolylineLengths(metrics, baseOffset, offset, bendDeadzone) {
                var MIN_STEP_FACTOR = 0.15; // 곡률이 너무 커서 안쪽 줄이 접힐 때 남겨두는 최소 진행 비율
                var deadzone = bendDeadzone > 0 ? bendDeadzone : 0;
                var samples = metrics.samples;
                var lengths = [];
                var previousPoint = null;
                var previousBase = null;
                var previousTangent = null;
                for (var index = 0; index < samples.length; index++) {
                    var tangent = unitTangentAt(samples, index, metrics.closed);
                    var point = offsetSample(samples[index], tangent, offset);
                    var basePoint = offsetSample(samples[index], tangent, baseOffset);
                    if (index === 0) {
                        lengths.push(0);
                    } else {
                        var centerStep = samples[index].distance - samples[index - 1].distance;
                        // bend = offset / 곡률반지름. 보정 몫은 데드존만큼 깎여 완만한 구간에서 0이 된다.
                        var bend = stepBend(point, previousPoint, previousTangent, centerStep);
                        var baseBend = baseOffset !== 0 ? stepBend(basePoint, previousBase, previousTangent, centerStep) : 0;
                        var extra = bend - baseBend;
                        if (extra > deadzone) extra -= deadzone;
                        else if (extra < -deadzone) extra += deadzone;
                        else extra = 0;
                        var factor = 1 - baseBend - extra;
                        if (factor < MIN_STEP_FACTOR) factor = MIN_STEP_FACTOR;
                        lengths.push(lengths[index - 1] + centerStep * factor);
                    }
                    previousPoint = point;
                    previousBase = basePoint;
                    previousTangent = tangent;
                }
                return lengths;
            }

            function offsetSample(sample, tangent, offset) {
                return {x: sample.x - tangent.y * offset, y: sample.y + tangent.x * offset};
            }

            // 1 - (평행 곡선 한 걸음의 진행 방향 성분 / 중심선 한 걸음)
            function stepBend(point, previousPoint, previousTangent, centerStep) {
                if (!(centerStep > 0)) return 0;
                var projected = (point.x - previousPoint.x) * previousTangent.x +
                    (point.y - previousPoint.y) * previousTangent.y;
                return 1 - projected / centerStep;
            }

            function unitTangentAt(samples, index, closed) {
                var direction = sampleDirection(samples, index, closed);
                var magnitude = Math.sqrt(direction.x * direction.x + direction.y * direction.y);
                if (magnitude < 0.0001) return {x: 1, y: 0};
                return {x: direction.x / magnitude, y: direction.y / magnitude};
            }

            function sampleDistances(metrics) {
                var lengths = [];
                for (var index = 0; index < metrics.samples.length; index++) lengths.push(metrics.samples[index].distance);
                return lengths;
            }

            // 평행 곡선 위의 길이를 같은 샘플의 중심선 길이로 되돌린다.
            function centerDistanceAt(metrics, lengths, offsetLength) {
                var samples = metrics.samples;
                var target = clampValue(offsetLength, 0, lengths[lengths.length - 1]);
                var low = 0;
                var high = lengths.length - 1;
                while (low < high) {
                    var middle = Math.floor((low + high) / 2);
                    if (lengths[middle] < target) low = middle + 1;
                    else high = middle;
                }
                if (low === 0) return samples[0].distance;
                var span = lengths[low] - lengths[low - 1];
                var ratio = span > 0 ? (target - lengths[low - 1]) / span : 0;
                return samples[low - 1].distance + (samples[low].distance - samples[low - 1].distance) * ratio;
            }

            // 원본의 위쪽(0, 1)이 (dirX, dirY)를 향하도록 돌린 뒤 중심을 선에서 centerOffset만큼 옮긴다.
            // 돌리기 전에 원본 기준으로 뒤집는다: flipH는 좌우(선 방향으로 거울), flipV는 위아래(원본의 위쪽이 -dir을 향함).
            function placeUnit(group, scratch, pointX, pointY, dirX, dirY, centerOffset, scale, flipH, flipV) {
                var copy = duplicateUnit(group, scratch);
                if (copy === null) return null;
                // resize와 rotate는 모두 중심을 축으로 하므로 복제본의 중심은 원본 중심에 머문다.
                if (flipH || flipV) copy.resize(flipH ? -100 : 100, flipV ? -100 : 100);
                if (Math.abs(scale - 1) > 0.000001) copy.resize(scale * 100, scale * 100);
                var angle = unitAngleDegrees(dirX, dirY);
                if (Math.abs(angle) > 0.0001) {
                    copy.rotate(angle, true, true, true, true, Transformation.CENTER);
                }
                copy.translate(
                    pointX + dirX * centerOffset - unitCenterX,
                    pointY + dirY * centerOffset - unitCenterY
                );
                return copy;
            }

            // 복제를 많이 하면 일러가 가끔 쓸 수 없는 복사본을 돌려준다. 그 복사본은 건드리기만 해도
            // "개체가 잘못되었습니다" 오류가 나서 스크립트가 멈추고, 그룹에 숨은 채 남아 그룹 선택까지 막는다
            // (일러 31.1에서 확인, 옛 인지질 2중층도 같았다). 그래서 임시 그룹에 복제해 쓸 수 있는 것만 옮기고,
            // 망가지면 다시 복제한다.
            function duplicateUnit(group, scratch) {
                for (var attempt = 0; attempt < 3; attempt++) {
                    try {
                        var copy = unitItem.duplicate(scratch, ElementPlacement.PLACEATEND);
                        copy.hidden = false;
                        copy.move(group, ElementPlacement.PLACEATEND); // move()는 값을 돌려주지 않는다(31.1)
                        return copy;
                    } catch (staleCopy) {}
                }
                return null;
            }

            // 원본 위쪽 벡터 (0, 1)을 (dirX, dirY)로 보내는 반시계 회전 각도(도)
            function unitAngleDegrees(dirX, dirY) {
                var degrees = Math.atan2(dirY, dirX) * 180 / Math.PI - 90;
                while (degrees <= -180) degrees += 360;
                while (degrees > 180) degrees -= 360;
                return degrees;
            }

            // -------------------------------------------------------
            // 줄 위의 배치 (길이·폭은 pt)
            // -------------------------------------------------------
            // 등비 크기: 첫째 1, 마지막 endRatio, 사이는 같은 비율로 변한다
            function scaleSeries(count, endRatio) {
                var scales = [];
                for (var index = 0; index < count; index++) {
                    scales.push(count > 1 && endRatio !== 1 ? Math.pow(endRatio, index / (count - 1)) : 1);
                }
                return scales;
            }

            function sumWidths(scales, width) {
                var total = 0;
                for (var index = 0; index < scales.length; index++) total += scales[index] * width;
                return total;
            }

            // 열린 선은 첫째와 마지막 중심 사이 길이, 닫힌 선은 한 바퀴 길이
            function chainLength(scales, width, gap, closed) {
                var count = scales.length;
                if (count === 0) return 0;
                if (closed) return sumWidths(scales, width) + count * gap;
                return sumWidths(scales, width) - (scales[0] + scales[count - 1]) * width / 2 + (count - 1) * gap;
            }

            // 중심 위치를 앞에서부터 쌓는다. 이웃한 중심 사이 = 두 단위체 반폭의 합 + 빈틈
            function stackPositions(start, scales, width, gap) {
                var positions = [];
                for (var index = 0; index < scales.length; index++) {
                    if (index === 0) positions.push(start);
                    else positions.push(positions[index - 1] + (scales[index - 1] + scales[index]) * width / 2 + gap);
                }
                return positions;
            }

            // 간격 배치. 열린 선은 들어가는 만큼 넣고 남는 길이를 양 끝에 반씩 나눠 가운데로 모으고,
            // 닫힌 선은 둘레에 가장 가까운 개수를 골라 빈틈을 늘이거나 줄여 이음매를 닫는다.
            function layoutBySpacing(totalLength, width, gap, closed, endRatio, maxCount) {
                if (totalLength <= 0 || width <= 0 || gap < 0) return {positions: [], scales: []};
                var count = 1;
                var n;
                if (endRatio === 1) {
                    var step = width + gap;
                    if (closed) count = Math.round(totalLength / step);
                    else count = Math.floor(totalLength / step + 0.000000001) + 1;
                } else if (closed) {
                    var bestError = -1;
                    for (n = 1; n <= maxCount; n++) {
                        var around = chainLength(scaleSeries(n, endRatio), width, gap, true);
                        var error = Math.abs(around - totalLength);
                        if (bestError < 0 || error <= bestError) {
                            bestError = error;
                            count = n;
                        }
                        if (around >= totalLength) break;
                    }
                } else {
                    for (n = 2; n <= maxCount; n++) {
                        if (chainLength(scaleSeries(n, endRatio), width, gap, false) > totalLength + 0.000000001) break;
                        count = n;
                    }
                }
                if (count < 1) count = 1;
                if (count > maxCount) count = maxCount;
                if (closed) return layoutByCount(totalLength, width, count, true, endRatio);
                var scales = scaleSeries(count, endRatio);
                var start = (totalLength - chainLength(scales, width, gap, false)) / 2;
                return {positions: stackPositions(start, scales, width, gap), scales: scales};
            }

            // 개수 배치(등간격). 이웃한 가장자리 사이 빈틈을 모두 같게 한다.
            // 열린 선은 첫째와 마지막 중심을 양 끝에 두고, 닫힌 선은 둘레를 같게 나눈다.
            function layoutByCount(totalLength, width, count, closed, endRatio) {
                var scales = scaleSeries(count, endRatio);
                var occupied = sumWidths(scales, width);
                if (closed) {
                    return {positions: stackPositions(0, scales, width, (totalLength - occupied) / count), scales: scales};
                }
                if (count === 1) return {positions: [totalLength / 2], scales: scales};
                var inner = occupied - (scales[0] + scales[count - 1]) * width / 2;
                return {positions: stackPositions(0, scales, width, (totalLength - inner) / (count - 1)), scales: scales};
            }

            // -------------------------------------------------------
            // 위·바깥 방향
            // -------------------------------------------------------
            // 닫힌 선, 그리고 양 끝이 거의 맞닿은 열린 선은 고리로 보아 위 = 바깥이다.
            function isRingLike(closed, samples) {
                if (closed) return true;
                var count = samples.length;
                if (count < 2) return false;
                var total = samples[count - 1].distance;
                var chord = distanceBetween(samples[0], samples[count - 1]);
                return total > 0 && chord < total * 0.05;
            }

            // 위·바깥 쪽이 프레임의 왼쪽 법선(nx, ny) 쪽이면 1, 오른쪽이면 -1.
            // 고리: 반시계로 돌면(넓이 +) 왼쪽 법선이 안쪽을 향하므로 -1.
            // 열린 선: 왼쪽 법선의 y 성분을 길이로 더한 값은 (끝점 x - 시작점 x)라, 이것이 +면 왼쪽이 화면 위쪽이다.
            //          양 끝의 x가 같은 세로선은 왼쪽을 위로 본다.
            function getUpSideSign(ring, samples) {
                var count = samples.length;
                if (count < 2) return 1;
                if (ring) {
                    var area = 0;
                    for (var index = 0; index < count; index++) {
                        var current = samples[index];
                        var next = samples[(index + 1) % count];
                        area += current.x * next.y - next.x * current.y;
                    }
                    return area > 0 ? -1 : 1;
                }
                var chordX = samples[count - 1].x - samples[0].x;
                var chordY = samples[count - 1].y - samples[0].y;
                if (Math.abs(chordX) > 0.001) return chordX > 0 ? 1 : -1;
                return chordY >= 0 ? 1 : -1;
            }

            // -------------------------------------------------------
            // 선택 판정
            // -------------------------------------------------------
            // 선이 단위체보다 훨씬 길다는 점을 이용해 둘을 구분한다.
            function pickLineAndUnit(selection) {
                if (!selection || selection.length !== 2) return null;
                var firstLength = spanOf(selection[0]);
                var secondLength = spanOf(selection[1]);
                var lineIndex = firstLength >= secondLength ? 0 : 1;
                var line = selection[lineIndex];
                var unit = selection[1 - lineIndex];
                if (line.typename !== "PathItem" || line.pathPoints.length < 2) return null;
                if (firstLength === secondLength) return null;
                return {line: line, unit: unit};
            }

            // 패스는 앵커를 이은 길이, 그 밖의 개체는 외곽 상자의 대각선 길이로 비교한다.
            function spanOf(item) {
                if (item.typename === "PathItem" && item.pathPoints.length >= 2) {
                    var points = item.pathPoints;
                    var total = 0;
                    for (var index = 0; index < points.length - 1; index++) {
                        total += distanceBetween(pointFromArray(points[index].anchor), pointFromArray(points[index + 1].anchor));
                    }
                    if (item.closed) {
                        total += distanceBetween(
                            pointFromArray(points[points.length - 1].anchor),
                            pointFromArray(points[0].anchor)
                        );
                    }
                    return total;
                }
                var bounds = item.visibleBounds;
                var width = bounds[2] - bounds[0];
                var height = bounds[1] - bounds[3];
                return Math.sqrt(width * width + height * height);
            }

            // -------------------------------------------------------
            // 경로 계산 (오브젝트 전선.jsx와 같은 방식)
            // -------------------------------------------------------
            // endsMeet: 양 끝이 맞닿은 열린 패스. 닫는 구간은 없지만 이음매의 방향은 닫힌 선처럼 잡는다
            function buildPathMetrics(path, samplesPerSegment, endsMeet) {
                var segments = getCubicSegments(path);
                var samples = [];
                var distance = 0;
                // 닫는 구간까지 샘플에 들어갔는지(getCubicSegments와 같은 조건). 이음매의 방향 계산에 쓴다
                var closed = (path.closed && path.pathPoints.length > 2) || endsMeet === true;
                if (segments.length === 0) return {samples: samples, segments: segments, totalLength: distance, closed: closed};

                var firstPoint = cubicPoint(segments[0].p0, segments[0].p1, segments[0].p2, segments[0].p3, 0);
                samples.push({distance: 0, segmentIndex: 0, t: 0, x: firstPoint.x, y: firstPoint.y});
                var previousPoint = firstPoint;
                for (var segmentIndex = 0; segmentIndex < segments.length; segmentIndex++) {
                    var segment = segments[segmentIndex];
                    for (var sampleIndex = 1; sampleIndex <= samplesPerSegment; sampleIndex++) {
                        var t = sampleIndex / samplesPerSegment;
                        var point = cubicPoint(segment.p0, segment.p1, segment.p2, segment.p3, t);
                        distance += distanceBetween(previousPoint, point);
                        samples.push({distance: distance, segmentIndex: segmentIndex, t: t, x: point.x, y: point.y});
                        previousPoint = point;
                    }
                }
                return {samples: samples, segments: segments, totalLength: distance, closed: closed};
            }

            // 닫힌 패스는 마지막 앵커에서 첫 앵커로 돌아오는 구간까지 포함한다.
            // 길이가 거의 없는 구간(겹친 앵커, 자른 원을 다시 연결할 때 양 끝 사이에 생기는 짧은 곧은 구간)은 뺀다.
            // 구간마다 샘플을 같은 수만큼 찍으므로 그런 구간에 샘플이 몰려 그 자리의 방향이 구간을 따라 꺾이고,
            // 거리를 준 배열은 거기서 길이가 늘어나 단위체가 엉뚱한 곳에 겹쳐 쌓였다.
            function getCubicSegments(path) {
                var TINY_SEGMENT = 0.5; // pt(약 0.18 mm). 보이지 않을 만큼 짧아 단위체를 놓을 자리가 못 된다
                var points = path.pathPoints;
                var segments = [];
                for (var index = 0; index < points.length - 1; index++) {
                    segments.push({
                        p0: pointFromArray(points[index].anchor),
                        p1: pointFromArray(points[index].rightDirection),
                        p2: pointFromArray(points[index + 1].leftDirection),
                        p3: pointFromArray(points[index + 1].anchor)
                    });
                }
                if (path.closed && points.length > 2) {
                    var last = points.length - 1;
                    segments.push({
                        p0: pointFromArray(points[last].anchor),
                        p1: pointFromArray(points[last].rightDirection),
                        p2: pointFromArray(points[0].leftDirection),
                        p3: pointFromArray(points[0].anchor)
                    });
                }
                var kept = [];
                for (var segmentIndex = 0; segmentIndex < segments.length; segmentIndex++) {
                    var segment = segments[segmentIndex];
                    // 조절점을 이은 길이는 곡선 길이보다 짧지 않다
                    var span = distanceBetween(segment.p0, segment.p1) + distanceBetween(segment.p1, segment.p2) +
                        distanceBetween(segment.p2, segment.p3);
                    if (span >= TINY_SEGMENT) kept.push(segment);
                }
                return kept;
            }

            // 열린 패스의 첫 앵커와 마지막 앵커 사이 거리
            function endGapOf(path) {
                var points = path.pathPoints;
                return distanceBetween(pointFromArray(points[0].anchor), pointFromArray(points[points.length - 1].anchor));
            }

            function pointFromArray(point) {
                return {x: point[0], y: point[1]};
            }

            function cubicPoint(p0, p1, p2, p3, t) {
                var inverseT = 1 - t;
                var inverseTSquared = inverseT * inverseT;
                var tSquared = t * t;
                return {
                    x: inverseTSquared * inverseT * p0.x + 3 * inverseTSquared * t * p1.x + 3 * inverseT * tSquared * p2.x + tSquared * t * p3.x,
                    y: inverseTSquared * inverseT * p0.y + 3 * inverseTSquared * t * p1.y + 3 * inverseT * tSquared * p2.y + tSquared * t * p3.y
                };
            }

            function cubicDerivative(p0, p1, p2, p3, t) {
                var inverseT = 1 - t;
                return {
                    x: 3 * inverseT * inverseT * (p1.x - p0.x) + 6 * inverseT * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
                    y: 3 * inverseT * inverseT * (p1.y - p0.y) + 6 * inverseT * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y)
                };
            }

            function getFrameAtLength(metrics, distance) {
                var samples = metrics.samples;
                if (samples.length === 0) return null;
                var clampedDistance = clampValue(distance, 0, metrics.totalLength);
                var low = 0;
                var high = samples.length - 1;
                while (low < high) {
                    var middle = Math.floor((low + high) / 2);
                    if (samples[middle].distance < clampedDistance) low = middle + 1;
                    else high = middle;
                }
                var after = samples[low];
                var before = low > 0 ? samples[low - 1] : after;
                var span = after.distance - before.distance;
                var ratio = span > 0 ? (clampedDistance - before.distance) / span : 0;
                var segmentIndex = before.segmentIndex;
                var t = before.t + (after.t - before.t) * ratio;
                if (after.segmentIndex !== before.segmentIndex && ratio > 0) {
                    segmentIndex = after.segmentIndex;
                    t = after.t * ratio;
                }
                var segment = metrics.segments[segmentIndex];
                var point = cubicPoint(segment.p0, segment.p1, segment.p2, segment.p3, t);
                var derivative = cubicDerivative(segment.p0, segment.p1, segment.p2, segment.p3, t);
                var magnitude = Math.sqrt(derivative.x * derivative.x + derivative.y * derivative.y);
                if (magnitude < 0.0001) {
                    derivative = sampleDirection(samples, low);
                    magnitude = Math.sqrt(derivative.x * derivative.x + derivative.y * derivative.y);
                }
                if (magnitude < 0.0001) derivative = {x: 1, y: 0};
                else {
                    derivative.x /= magnitude;
                    derivative.y /= magnitude;
                }
                return {
                    x: point.x, y: point.y,
                    tx: derivative.x, ty: derivative.y,
                    nx: -derivative.y, ny: derivative.x,
                    segmentIndex: segmentIndex, t: t
                };
            }

            // closed: 닫힌 선은 첫 샘플과 마지막 샘플이 같은 점이라, 이음매에서는 건너편 걸음까지 더해 방향을 잡는다.
            // 한쪽 이웃만 쓰면 평행 곡선의 굽이가 반만 잡혀, 거리를 준 배열의 첫 단위체가 이음매에서 밀린다.
            // 두 걸음을 따로 더하므로, 양 끝이 조금 벌어진 열린 선(endsMeet)에서도 그 틈이 방향에 섞이지 않는다.
            function sampleDirection(samples, index, closed) {
                var last = samples.length - 1;
                if (closed && last >= 2 && (index === 0 || index === last)) {
                    return {
                        x: (samples[1].x - samples[0].x) + (samples[last].x - samples[last - 1].x),
                        y: (samples[1].y - samples[0].y) + (samples[last].y - samples[last - 1].y)
                    };
                }
                var before = samples[Math.max(0, index - 1)];
                var after = samples[Math.min(last, index + 1)];
                return {x: after.x - before.x, y: after.y - before.y};
            }

            function distanceBetween(first, second) {
                var x = second.x - first.x;
                var y = second.y - first.y;
                return Math.sqrt(x * x + y * y);
            }

            // -------------------------------------------------------
            // 미리보기 · 입력
            // -------------------------------------------------------
            function updatePreview() {
                clearPreview();
                // 기준선을 남길 때는 미리보기에서도 보여야 단위체와의 관계를 맞춰볼 수 있다
                linePath.hidden = keepLine ? lineWasHidden : true;
                if (!readFields(false)) {
                    app.redraw();
                    return;
                }
                var plans = computePlans();
                updateCountText(plans);
                if (!previewEnabled) {
                    app.redraw();
                    return;
                }
                previewGroup = drawPlans(plans);
                moveItem(previewGroup, offsetXmm * MM, offsetYmm * MM);
                previewGroup.name = "Repeat Array Preview";
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch (e) {}
                previewGroup = null;
            }

            function updateCountText(plans) {
                var total = 0;
                var capped = false;
                var counts = [];
                for (var index = 0; index < plans.length; index++) {
                    var count = plans[index].layout.distances.length;
                    counts.push(count);
                    total += count;
                    if (count >= MAX_PER_ROW) capped = true;
                }
                var text = "모두 " + total + "개";
                if (counts.length === 2) {
                    text = (ringLike ? "바깥 줄 " : "위 줄 ") + counts[0] + "개 · " +
                        (ringLike ? "안쪽 줄 " : "아래 줄 ") + counts[1] + "개 · " + text;
                }
                if (capped && placeMode === "spacing") text += " (상한 " + MAX_PER_ROW + "개, 간격을 넓혀주세요)";
                countText.text = text;
            }

            // 쓰지 않는 옵션은 끈다. 입력칸·스크롤바·R 버튼을 같이 끄고 켠다
            function updateEnabled() {
                var isDouble = rowsMode === "double";
                var bySpacing = placeMode === "spacing";
                setRadioEnabled(flipControls, isDouble);
                setFieldEnabled(rowGapField, isDouble);
                setFieldEnabled(spacingField, bySpacing);
                setFieldEnabled(countField, !bySpacing);
                setFieldEnabled(curvatureField, bySpacing);
                setFieldEnabled(radiusField, bySpacing);
                setFieldEnabled(endScaleField, scaleMode === "geometric");
            }

            function readFields(showAlert) {
                var spacing = parseNumber(spacingField.input.text);
                var count = parseNumber(countField.input.text);
                var offset = parseNumber(offsetField.input.text);
                var rowGap = parseNumber(rowGapField.input.text);
                var curvatureFix = parseNumber(curvatureField.input.text);
                var startRadius = parseNumber(radiusField.input.text);
                var endScale = parseNumber(endScaleField.input.text);

                if (spacing === null || spacing < 0 || spacing > 30) return invalid("간격은 0부터 30 사이로 입력해주세요.", showAlert);
                if (count === null || count < 1 || count > MAX_PER_ROW) {
                    return invalid("개수는 1부터 " + MAX_PER_ROW + " 사이로 입력해주세요.", showAlert);
                }
                if (offset === null || offset < -50 || offset > 50) return invalid("거리는 -50부터 50 사이로 입력해주세요.", showAlert);
                if (rowGap === null || rowGap < 0 || rowGap > 20) return invalid("줄 간격은 0부터 20 사이로 입력해주세요.", showAlert);
                if (curvatureFix === null || curvatureFix < 0 || curvatureFix > 100) {
                    return invalid("곡선 보정은 0부터 100 사이로 입력해주세요.", showAlert);
                }
                if (startRadius === null || startRadius < 1 || startRadius > 200) {
                    return invalid("보정 시작 반지름은 1부터 200 사이로 입력해주세요.", showAlert);
                }
                if (endScale === null || endScale < 5 || endScale > 500) return invalid("끝 크기는 5부터 500 사이로 입력해주세요.", showAlert);

                spacingMm = spacing;
                countValue = Math.round(count);
                offsetMm = offset;
                rowGapMm = rowGap;
                curvatureFixPercent = curvatureFix;
                startRadiusMm = startRadius;
                endScalePercent = endScale;
                return true;
            }

            function invalid(message, showAlert) {
                if (showAlert) alert(message);
                return false;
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

            // 라벨 · 라디오 버튼들을 한 줄에 놓는다. 같은 그룹의 라디오 버튼은 하나만 켜진다
            function addRadioRow(parent, labelText, labels, values, current, onSelect) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.spacing = 6;
                var label = row.add("statictext", undefined, labelText);
                label.preferredSize.width = LABEL_WIDTH;
                var buttons = [];
                for (var index = 0; index < labels.length; index++) {
                    var button = row.add("radiobutton", undefined, labels[index]);
                    button.value = values[index] === current;
                    button.onClick = makeRadioHandler(values[index], onSelect);
                    buttons.push(button);
                }
                return {row: row, label: label, buttons: buttons};
            }

            function makeRadioHandler(value, onSelect) {
                return function() {
                    onSelect(value);
                    updateEnabled();
                    updatePreview();
                };
            }

            function setRadioTip(radio, tip) {
                radio.label.helpTip = tip;
                for (var index = 0; index < radio.buttons.length; index++) radio.buttons[index].helpTip = tip;
            }

            function setRadioEnabled(radio, enabled) {
                radio.label.enabled = enabled;
                for (var index = 0; index < radio.buttons.length; index++) radio.buttons[index].enabled = enabled;
            }

            function setFieldEnabled(field, enabled) {
                field.label.enabled = enabled;
                field.input.enabled = enabled;
                field.slider.enabled = enabled;
                if (field.reset) field.reset.enabled = enabled;
            }

            // 라벨 · 입력칸 · 스크롤바를 한 줄에 놓는다. 단위와 원래 문구는 툴팁에 둔다
            function addNumberField(parent, labelText, value, step, minimum, maximum, inputWidth, tip) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.spacing = 6;
                var label = row.add("statictext", undefined, labelText);
                label.preferredSize.width = LABEL_WIDTH;
                label.helpTip = tip;
                var input = row.add("edittext", undefined, formatValue(value));
                input.preferredSize.width = inputWidth;
                input.justify = "center";
                input.helpTip = tip;
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;

                var field = {row: row, label: label, input: input, slider: slider, step: step, minimum: minimum, maximum: maximum, syncing: false};

                slider.onChanging = function() {
                    if (field.syncing) return;
                    // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
                    var sliderStep = Number(slider.stepdelta);
                    if (!(sliderStep > 0)) sliderStep = field.step;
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
                return field;
            }

            // 행 오른쪽에 R 버튼을 붙인다. 입력칸에 처음 값을 친 것과 같은 경로로 되돌린다
            function addResetButton(field, defaultValue) {
                var reset = field.row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";
                reset.onClick = function() {
                    field.input.text = formatValue(defaultValue);
                    field.input.onChange();
                };
                field.reset = reset;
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
                    moveItem(previewGroup, isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                };
            }

            function moveItem(item, deltaX, deltaY) {
                if (item === null || (deltaX === 0 && deltaY === 0)) return;
                try { item.translate(deltaX, deltaY); } catch (e) {}
            }

            function clampValue(value, minimum, maximum) {
                if (value < minimum) return minimum;
                if (value > maximum) return maximum;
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

            function saveSettings() {
                var parts = ["v7", rowsMode, flipH ? 1 : 0, flipV ? 1 : 0, alignMode, keepLine ? 1 : 0, placeMode,
                    spacingMm, countValue, offsetMm, rowGapMm, curvatureFixPercent, startRadiusMm,
                    scaleMode, endScalePercent, offsetXmm, offsetYmm];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            // 모든 값을 대화상자와 같은 범위로 검사한 뒤 한꺼번에 넣는다. 하나라도 어긋나면 처음 값을 쓴다
            function applySavedSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = String(raw).split("|");
                // v6은 이중 방식 한 칸(마주보게 facing / 단순 plain)을 좌우·상하 반전 두 칸으로 바꿔 읽는다.
                // 마주보게 = 상하 반전만, 단순 = 반전 없음. v5 이하는 인지질 2중층 시절의 형식이라 버리고 처음 값을 쓴다
                if (p[0] === "v6" && p.length === 16) {
                    if (!isOneOf(p[2], ["facing", "plain"])) return;
                    p = ["v7", p[1], "0", p[2] === "facing" ? "1" : "0"].concat(p.slice(3));
                }
                if (p[0] !== "v7" || p.length !== 17) return;

                var spacing = parseFloat(p[7]);
                var count = parseFloat(p[8]);
                var offset = parseFloat(p[9]);
                var rowGap = parseFloat(p[10]);
                var curvatureFix = parseFloat(p[11]);
                var startRadius = parseFloat(p[12]);
                var endScale = parseFloat(p[14]);
                var offX = parseFloat(p[15]);
                var offY = parseFloat(p[16]);
                if (!isOneOf(p[1], ["single", "double"]) || !isOneOf(p[2], ["0", "1"]) || !isOneOf(p[3], ["0", "1"]) ||
                    !isOneOf(p[4], ["center", "above", "below"]) || !isOneOf(p[5], ["0", "1"]) ||
                    !isOneOf(p[6], ["spacing", "count"]) || !isOneOf(p[13], ["none", "geometric"])) return;
                if (!inRange(spacing, 0, 30) || !inRange(count, 1, MAX_PER_ROW) || count !== Math.round(count) ||
                    !inRange(offset, -50, 50) || !inRange(rowGap, 0, 20) || !inRange(curvatureFix, 0, 100) ||
                    !inRange(startRadius, 1, 200) || !inRange(endScale, 5, 500) ||
                    !inRange(offX, -POSITION_LIMIT_MM, POSITION_LIMIT_MM) ||
                    !inRange(offY, -POSITION_LIMIT_MM, POSITION_LIMIT_MM)) return;

                rowsMode = p[1];
                flipH = p[2] === "1";
                flipV = p[3] === "1";
                alignMode = p[4];
                keepLine = p[5] === "1";
                placeMode = p[6];
                spacingMm = spacing;
                countValue = count;
                offsetMm = offset;
                rowGapMm = rowGap;
                curvatureFixPercent = curvatureFix;
                startRadiusMm = startRadius;
                scaleMode = p[13];
                endScalePercent = endScale;
                offsetXmm = offX;
                offsetYmm = offY;
            }

            function isOneOf(value, list) {
                for (var index = 0; index < list.length; index++) {
                    if (list[index] === value) return true;
                }
                return false;
            }

            function inRange(value, minimum, maximum) {
                return !isNaN(value) && value >= minimum && value <= maximum;
            }
        }
        return api;
    }

    // ==== 원형 ====
    // 큰 개체의 둘레(외곽 상자에 맞춘 타원)에 작은 개체를 같은 각도로 복제해 놓는다 (옛 원형 배열.jsx)
    function makeCircleEngine() {
        var api = {label: "원형", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            // 1. 개체 크기 비교
            var itemA = selectedItems[0];
            var itemB = selectedItems[1];

            var areaA = (itemA.geometricBounds[2] - itemA.geometricBounds[0]) * (itemA.geometricBounds[1] - itemA.geometricBounds[3]);
            var areaB = (itemB.geometricBounds[2] - itemB.geometricBounds[0]) * (itemB.geometricBounds[1] - itemB.geometricBounds[3]);

            var largeItem, smallItem;
            if (areaA >= areaB) {
                largeItem = itemA;
                smallItem = itemB;
            } else {
                largeItem = itemB;
                smallItem = itemA;
            }

            // 2. 기준(큰) 개체 정보 계산
            var lBounds = largeItem.geometricBounds;
            var largeCenterX = lBounds[0] + (lBounds[2] - lBounds[0]) / 2;
            var largeCenterY = lBounds[1] + (lBounds[3] - lBounds[1]) / 2;
            var lRadiusX = (lBounds[2] - lBounds[0]) / 2;
            var lRadiusY = (lBounds[1] - lBounds[3]) / 2;

            var PREF_KEY = "ObjectCircularAlignment/settings";
            var mmToPt = 2.83464567;
            // 안쪽으로는 중심까지만 들어가면 충분하므로 짧은 반지름을 슬라이더 한계로 쓴다
            var maxOffsetMm = Math.max(1, Math.round(Math.min(lRadiusX, lRadiusY) / mmToPt));
            var previewItems = [];
            var previewEnabled = true;     // 호스트의 미리보기 체크를 setPreview가 넣는다

            var presetCounts = [2, 3, 4, 6, 8];
            var defaultCount = 8;
            var saved = readSavedSettings();
            var offsetStepMm = 0.05;
            var isSyncingControl = false;

            var countPanel = page.add("panel", undefined, "배열 개수");
            countPanel.orientation = "column";
            countPanel.alignChildren = "left";
            countPanel.margins = 12;

            var countRow = countPanel.add("group");
            var countRadios = [];
            for (var i = 0; i < presetCounts.length; i++) {
                var radio = countRow.add("radiobutton", undefined, presetCounts[i] + "개");
                if (presetCounts[i] === saved.presetCount) {
                    radio.value = true;
                }
                countRadios.push(radio);
            }

            var countCustomRow = countPanel.add("group");
            countCustomRow.add("statictext", undefined, "직접 입력");
            var countInput = countCustomRow.add("edittext", undefined, saved.customCount);
            countInput.characters = 6;
            countCustomRow.add("statictext", undefined, "개");

            var angleLabel = countPanel.add("statictext", undefined, "");
            angleLabel.characters = 20;

            var offsetPanel = page.add("panel", undefined, "지름 조절 (- 안쪽 / + 바깥쪽)");
            offsetPanel.orientation = "column";
            offsetPanel.alignChildren = "fill";
            offsetPanel.margins = 12;

            var offsetRow = offsetPanel.add("group");
            offsetRow.add("statictext", undefined, "중심 이동(mm)");
            var offsetInput = offsetRow.add("edittext", undefined, saved.offsetMm.toFixed(2));
            offsetInput.characters = 8;

            var offsetBarRow = offsetPanel.add("group");
            offsetBarRow.alignChildren = ["left", "center"];
            var offsetControl = offsetBarRow.add(
                "scrollbar",
                undefined,
                Math.max(offsetToStep(-maxOffsetMm), Math.min(offsetToStep(maxOffsetMm), offsetToStep(saved.offsetMm))),
                offsetToStep(-maxOffsetMm),
                offsetToStep(maxOffsetMm)
            );
            offsetControl.preferredSize.width = 252;
            offsetControl.stepdelta = 1;
            offsetControl.jumpdelta = 10;
            var offsetReset = offsetBarRow.add("button", undefined, "R");
            offsetReset.preferredSize.width = 34;
            offsetReset.helpTip = "처음 값으로 되돌리기";

            var rotationPanel = page.add("panel", undefined, "회전 (큰 개체 중심 기준)");
            rotationPanel.orientation = "column";
            rotationPanel.alignChildren = "fill";
            rotationPanel.margins = 12;

            var rotationRow = rotationPanel.add("group");
            rotationRow.add("statictext", undefined, "회전 각도(°)");
            var rotationInput = rotationRow.add("edittext", undefined, String(saved.rotationDeg));
            rotationInput.characters = 8;

            var rotationBarRow = rotationPanel.add("group");
            rotationBarRow.alignChildren = ["left", "center"];
            var rotationControl = rotationBarRow.add("scrollbar", undefined, Math.max(-180, Math.min(180, Math.round(saved.rotationDeg))), -180, 180);
            rotationControl.preferredSize.width = 252;
            rotationControl.stepdelta = 1;
            rotationControl.jumpdelta = 15;
            var rotationReset = rotationBarRow.add("button", undefined, "R");
            rotationReset.preferredSize.width = 34;
            rotationReset.helpTip = "처음 값으로 되돌리기";

            for (var j = 0; j < countRadios.length; j++) {
                countRadios[j].onClick = function() {
                    countInput.text = "";
                    updatePreview();
                };
            }
            countInput.onChanging = updatePreview;
            offsetInput.onChanging = updatePreview;
            offsetInput.onChange = function() {
                syncOffsetControl(readOffset());
            };
            offsetControl.onChanging = function() {
                if (isSyncingControl) {
                    return;
                }

                offsetInput.text = formatOffset(stepToOffset(offsetControl.value));
                updatePreview();
            };
            // 중심 이동의 처음 값은 0이다
            offsetReset.onClick = function() {
                offsetInput.text = formatOffset(0);
                syncOffsetControl(0);
                updatePreview();
            };
            rotationInput.onChanging = updatePreview;
            rotationInput.onChange = function() {
                syncRotationControl(readRotation());
            };
            rotationControl.onChanging = function() {
                if (isSyncingControl) {
                    return;
                }

                rotationInput.text = String(rotationControl.value);
                updatePreview();
            };
            // 회전 각도의 처음 값은 0이다
            rotationReset.onClick = function() {
                rotationInput.text = "0";
                syncRotationControl(0);
                updatePreview();
            };

            api.setPreview = function(on) {
                previewEnabled = on;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = clearPreview;
            api.commit = function() {
                var count = readCount();
                if (count === null) {
                    alert("배열 개수는 1 이상의 정수로 입력해주세요.");
                    return false;
                }

                var offset = readOffset();
                if (offset === null) {
                    alert("지름 조절 값을 숫자로 입력해주세요.");
                    return false;
                }

                var rotation = readRotation();
                if (rotation === null) {
                    alert("회전 각도를 숫자로 입력해주세요.");
                    return false;
                }

                var settings = {
                    count: count,
                    offsetMm: parseFloat(formatOffset(offset)),
                    rotationDeg: rotation
                };
                saveSettings(settings);
                clearPreview();
                arrangeCopies(settings.count, settings.offsetMm * mmToPt, settings.rotationDeg);
                smallItem.remove();
                doc.selection = null;
                return true;
            };
            return null;

            // 3. 복제 및 배치
            function arrangeCopies(count, offsetRadius, rotationDeg) {
                var created = [];
                var rotationRad = rotationDeg * (Math.PI / 180);
                try { doc.suspendRedraw(); } catch (e) {}

                for (var i = 0; i < count; i++) {
                    var rad = ((2 * Math.PI / count) * i) + rotationRad;

                    var duplicatedItem = smallItem.duplicate();

                    // 배치 좌표 계산 (타원 방정식)
                    var denom = Math.sqrt(Math.pow(lRadiusY * Math.cos(rad), 2) + Math.pow(lRadiusX * Math.sin(rad), 2));
                    var ellipseRadius = denom === 0 ? 0 : (lRadiusX * lRadiusY) / denom;
                    var finalDistance = ellipseRadius + offsetRadius;

                    var targetX = largeCenterX + finalDistance * Math.cos(rad);
                    var targetY = largeCenterY + finalDistance * Math.sin(rad);

                    var dBounds = duplicatedItem.geometricBounds;
                    var dCenterX = dBounds[0] + (dBounds[2] - dBounds[0]) / 2;
                    var dCenterY = dBounds[1] + (dBounds[3] - dBounds[1]) / 2;

                    duplicatedItem.translate(targetX - dCenterX, targetY - dCenterY);

                    // 배치 위치와 함께 개체 자체도 같은 각도로 돌려 배열 전체가 통째로 회전하게 한다
                    if (rotationDeg !== 0) {
                        try {
                            duplicatedItem.rotate(rotationDeg, true, true, true, true, Transformation.CENTER);
                        } catch (e) {}
                    }

                    created.push(duplicatedItem);
                }

                try { doc.resumeRedraw(); } catch (e) {}
                return created;
            }

            function clearPreview() {
                for (var i = previewItems.length - 1; i >= 0; i--) {
                    try {
                        previewItems[i].remove();
                    } catch (e) {}
                }
                previewItems = [];
            }

            // 개수는 프리셋 라디오와 직접 입력 중 마지막으로 쓴 쪽을 그대로 되살린다
            function saveSettings(settings) {
                var presetCounts = [2, 3, 4, 6, 8];
                var isPreset = false;
                for (var i = 0; i < presetCounts.length; i++) {
                    if (presetCounts[i] === settings.count) isPreset = true;
                }
                var parts = [
                    "v1",
                    isPreset ? settings.count : 8,
                    isPreset ? "" : settings.count,
                    settings.offsetMm,
                    settings.rotationDeg
                ];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function readSavedSettings() {
                var settings = {presetCount: 8, customCount: "", offsetMm: 0, rotationDeg: 0};
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return settings; }
                if (!raw) return settings;
                var p = raw.split("|");
                if (p[0] !== "v1" || p.length < 5) return settings;

                var preset = parseInt(p[1], 10);
                if (preset >= 1) settings.presetCount = preset;
                if (String(p[2]).replace(/^\s+|\s+$/g, "") !== "") {
                    var custom = Math.round(parseFloat(p[2]));
                    if (!isNaN(custom) && custom >= 1) settings.customCount = String(custom);
                }
                var offset = parseFloat(p[3]);
                if (!isNaN(offset)) settings.offsetMm = offset;
                var rotation = parseFloat(p[4]);
                if (!isNaN(rotation) && rotation >= -180 && rotation <= 180) settings.rotationDeg = rotation;
                return settings;
            }

            function offsetToStep(value) {
                var notch = barStep(offsetControl, 1);
                return Math.round(value / offsetStepMm / notch) * notch;
            }

            function stepToOffset(step) {
                return step * offsetStepMm;
            }

            function formatOffset(value) {
                // 스크롤바는 칸 수로 움직인다: 화면 값 덮어쓰기(ui_overrides.json)로 칸 단계를 바꾸면 그만큼 잘게 맞춘다
                var grid = offsetStepMm * barStep(offsetControl, 1);
                return (Math.round(value / grid) * grid).toFixed(2);
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계를, 아니면 스크립트의 단계를 돌려준다
            function barStep(bar, step) {
                var s = bar ? Number(bar.stepdelta) : 0;
                return s > 0 ? s : step;
            }

            function readCount() {
                var text = String(countInput.text).replace(/^\s+|\s+$/g, "");
                if (text !== "") {
                    var typed = Math.round(parseFloat(text));
                    if (isNaN(typed) || typed < 1) {
                        return null;
                    }
                    return typed;
                }

                for (var i = 0; i < countRadios.length; i++) {
                    if (countRadios[i].value) {
                        return presetCounts[i];
                    }
                }
                return defaultCount;
            }

            function readOffset() {
                var value = parseFloat(String(offsetInput.text).replace(",", "."));
                return isNaN(value) ? null : value;
            }

            function readRotation() {
                var value = parseFloat(String(rotationInput.text).replace(",", "."));
                return isNaN(value) ? null : value;
            }

            function syncRotationControl(value) {
                if (isSyncingControl || value === null) {
                    return;
                }

                isSyncingControl = true;
                rotationControl.value = Math.max(-180, Math.min(180, Math.round(value)));
                isSyncingControl = false;
            }

            function syncOffsetControl(value) {
                if (isSyncingControl || value === null) {
                    return;
                }

                var step = offsetToStep(value);
                step = Math.max(offsetToStep(-maxOffsetMm), Math.min(offsetToStep(maxOffsetMm), step));
                isSyncingControl = true;
                offsetControl.value = step;
                isSyncingControl = false;
            }

            function updateAngleLabel() {
                var count = readCount();
                angleLabel.text = count === null ? "" : count + "개 = " + (Math.round(3600 / count) / 10) + "° 간격";
            }

            function updatePreview() {
                updateAngleLabel();
                clearPreview();
                var count = readCount();
                var offset = readOffset();
                var rotation = readRotation();
                if (previewEnabled && count !== null && offset !== null && rotation !== null) {
                    previewItems = arrangeCopies(count, offset * mmToPt, rotation);
                }
                app.redraw();
            }
        }
        return api;
    }
})();
