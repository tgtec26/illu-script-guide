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

// DNA 모형: 당·인산·염기 도형으로 1가닥·2가닥 DNA 평면 모형을 그리는 '평면 모형' 탭과,
// B형 DNA 이중 나선(리본 골격·염기쌍·수소 결합)을 실제 비율로 그리는 '입체 모형' 탭.
// (아미노산 서열에서 DNA·RNA·단백질 그림을 그리는 '유전자 발현' 탭은 유전 정보 흐름.jsx로 옮겼다.)
(function() {
    if (app.documents.length === 0) { alert("문서를 열어주세요."); return; }

    var doc = app.activeDocument;
    var TAB_PREF_KEY = "DnaModel/tab";   // 마지막에 쓴 탭. 각 탭의 옵션은 원래 스크립트의 키에 그대로 남는다

    var selectedItems = [];
    var sel = doc.selection;
    for (var selIndex = 0; sel && selIndex < sel.length; selIndex++) selectedItems.push(sel[selIndex]);

    // 엔진 인터페이스: label / addRows(page)→오류문 또는 null (탭의 컨트롤을 만들고 미리보기 훅을 api에 단다) /
    // setPreview(on) / updatePreview() / clearPreview() / commit()→확정했으면 true
    var engines = [makeFlatEngine(), makeHelixEngine()];

    var win = new Window("dialog", "DNA 모형");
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
    if (engines.length === 1 && tabBar) tabBar.maximumSize = [1, 1];   // 탭이 하나뿐이면 선택 줄을 숨긴다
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

    // 저장된 탭이 선택에 맞지 않으면 선택을 쓰는 탭부터(뒤에서부터) 가능한 탭을 연다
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
        try { app.preferences.setStringPreference(TAB_PREF_KEY, String(tabIndex)); } catch (saveError) {}
        win.close(1);
    };
    cancelButton.onClick = function() { win.close(0); };

    // 초기 미리보기는 표시 시점(onShow)에 그려야 화면에 보인다
    win.onShow = function() { hideInactivePages(); engine.setPreview(previewCheck.value); };
    if (typeof bindTabOrder === "function") bindTabOrder(win);
    var result = win.show();
    if (result !== 1) engine.clearPreview();
    try { app.redraw(); } catch (redrawError) {}

    // ==== 평면 모형 ====
    function makeFlatEngine() {
        var api = {label: "평면 모형", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectDnaFlat/settings";
            var MM_TO_PT = 2.834645669;
            var POSITION_LIMIT_MM = 100;
            var STROKE_PT = 0.3;
            var MAX_BASES = 60;
            var KAPPA = 0.5522847;
            var KOR_FONT_NAME = "SpoqaHanSansNeo-Regular";
            var ENG_FONT_NAME = "GSMediumB1";

            var doc = app.activeDocument;
            var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
            var centerX = viewCenter[0];
            var centerY = viewCenter[1];
            var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
            var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);

            // 옵션 (설정 저장 대상)
            var doubleStrand = true;
            var vertical = true;
            var sequence = "AGCTTCA";
            var showSugarO = true;
            var showLetters = true;
            var atSharp = true;           // A·T 뾰족 / G·C 둥글게. 끄면 반대
            var showOH = true;
            var showPrime = false;
            var showLegend = false;
            var purineLenMm = 6;
            var pyrimidineLenMm = 4;
            var baseThickMm = 2.4;        // 염기 네 종류 모두 같은 두께
            var sugarMm = 4;
            var phosphateMm = 3;
            var spacingMm = 4;            // 당 중심 ↔ 인산 중심
            var linkMm = 1.5;             // 당 C1′ 꼭짓점 ↔ 염기 시작
            var strandGapMm = 0.6;        // 짝지은 염기 끝 사이 빈틈
            var phosphateK = 0;
            var sugarK = 0;
            var purineK = 0;
            var pyrimidineK = 20;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            var previewGroup = null;

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var DEFAULTS = {purineLenMm: purineLenMm, pyrimidineLenMm: pyrimidineLenMm, baseThickMm: baseThickMm,
                sugarMm: sugarMm, phosphateMm: phosphateMm, spacingMm: spacingMm, linkMm: linkMm, strandGapMm: strandGapMm,
                phosphateK: phosphateK, sugarK: sugarK, purineK: purineK, pyrimidineK: pyrimidineK,
                offsetXmm: offsetXmm, offsetYmm: offsetYmm};
            applySavedSettings();

            var LABEL_WIDTH = 82;       // "당·인산 간격"이 잘리지 않는 너비
            // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
            var SLIDER_WIDTH = 196;
            var RESET_BUTTON_WIDTH = 34;

            var dlg = page;

            var structurePanel = addPanel(dlg, "구조");
            var structureRow = structurePanel.add("group");
            structureRow.spacing = 16;
            var strandRow = structureRow.add("group");
            var singleRadio = strandRow.add("radiobutton", undefined, "1가닥");
            var doubleRadio = strandRow.add("radiobutton", undefined, "2가닥");
            singleRadio.value = !doubleStrand;
            doubleRadio.value = doubleStrand;
            var directionRow = structureRow.add("group");
            var horizontalRadio = directionRow.add("radiobutton", undefined, "가로");
            var verticalRadio = directionRow.add("radiobutton", undefined, "세로");
            horizontalRadio.value = !vertical;
            verticalRadio.value = vertical;

            var sequencePanel = addPanel(dlg, "염기서열 (5′ → 3′)");
            var sequenceRow = sequencePanel.add("group");
            var sequenceInput = sequenceRow.add("edittext", undefined, sequence);
            sequenceInput.characters = 22;
            var sequenceNote = sequenceRow.add("statictext", undefined, "A·T·G·C만, 최대 " + MAX_BASES + "개");

            var showPanel = addPanel(dlg, "표시");
            var showRow1 = showPanel.add("group");
            var sugarOCheck = showRow1.add("checkbox", undefined, "당의 산소(O)");
            sugarOCheck.value = showSugarO;
            var lettersCheck = showRow1.add("checkbox", undefined, "염기 글자");
            lettersCheck.value = showLetters;
            var jointRow = showPanel.add("group");
            jointRow.add("statictext", undefined, "접합부");
            var atSharpRadio = jointRow.add("radiobutton", undefined, "A·T 뾰족 / G·C 둥글게");
            var atRoundRadio = jointRow.add("radiobutton", undefined, "A·T 둥글게 / G·C 뾰족");
            atSharpRadio.value = atSharp;
            atRoundRadio.value = !atSharp;
            var showRow2 = showPanel.add("group");
            var ohCheck = showRow2.add("checkbox", undefined, "말단 OH");
            ohCheck.value = showOH;
            var primeCheck = showRow2.add("checkbox", undefined, "5′ · 3′ 표시");
            primeCheck.value = showPrime;
            var legendCheck = showRow2.add("checkbox", undefined, "범례 (그림 오른쪽)");
            legendCheck.value = showLegend;

            var shadePanel = addPanel(dlg, "음영");
            var phosphateKField = addNumberField(shadePanel, "인산", "K", phosphateK, 10, 0, 100, DEFAULTS.phosphateK);
            var sugarKField = addNumberField(shadePanel, "당", "K", sugarK, 10, 0, 100, DEFAULTS.sugarK);
            var purineKField = addNumberField(shadePanel, "A·G", "K", purineK, 10, 0, 100, DEFAULTS.purineK);
            var pyrimidineKField = addNumberField(shadePanel, "T·C", "K", pyrimidineK, 10, 0, 100, DEFAULTS.pyrimidineK);

            var sizePanel = addPanel(dlg, "크기");
            var purineLenField = addNumberField(sizePanel, "A·G 길이", "mm", purineLenMm, 0.1, 1, 30, DEFAULTS.purineLenMm);
            var pyrimidineLenField = addNumberField(sizePanel, "T·C 길이", "mm", pyrimidineLenMm, 0.1, 1, 30, DEFAULTS.pyrimidineLenMm);
            var baseThickField = addNumberField(sizePanel, "염기 두께", "mm", baseThickMm, 0.1, 0.5, 15, DEFAULTS.baseThickMm);
            var sugarField = addNumberField(sizePanel, "당 크기", "mm", sugarMm, 0.1, 1, 20, DEFAULTS.sugarMm);
            var phosphateField = addNumberField(sizePanel, "인산 크기", "mm", phosphateMm, 0.1, 1, 20, DEFAULTS.phosphateMm);
            var spacingField = addNumberField(sizePanel, "당·인산 간격", "mm", spacingMm, 0.1, 1, 30, DEFAULTS.spacingMm);
            var linkField = addNumberField(sizePanel, "당·염기 간격", "mm", linkMm, 0.1, 0, 15, DEFAULTS.linkMm);
            var strandGapField = addNumberField(sizePanel, "두 가닥 간격", "mm", strandGapMm, 0.1, -5, 20, DEFAULTS.strandGapMm);

            var positionPanel = addPanel(dlg, "위치");
            var offsetXField = addNumberField(positionPanel, "가로", "mm", offsetXmm, 0.1,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetXmm);
            var offsetYField = addNumberField(positionPanel, "세로", "mm", offsetYmm, 0.1,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetYmm);
            // 위치는 모형을 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindOffsetField(offsetXField, true);
            bindOffsetField(offsetYField, false);

            singleRadio.onClick = updatePreview;
            doubleRadio.onClick = updatePreview;
            horizontalRadio.onClick = updatePreview;
            verticalRadio.onClick = updatePreview;
            sequenceInput.onChanging = updatePreview;
            sugarOCheck.onClick = updatePreview;
            lettersCheck.onClick = updatePreview;
            atSharpRadio.onClick = updatePreview;
            atRoundRadio.onClick = updatePreview;
            ohCheck.onClick = updatePreview;
            primeCheck.onClick = updatePreview;
            legendCheck.onClick = updatePreview;
            // 탭 호스트가 부르는 훅. 미리보기 체크는 호스트 것을 쓴다
            api.setPreview = function(on) { previewEnabled = on; updatePreview(); };
            api.updatePreview = updatePreview;
            api.clearPreview = clearPreview;
            api.commit = function() {
                if (!readFields(true)) return false;
                clearPreview();
                readFields(false);
                var finalGroup = drawModel();
                moveItem(finalGroup, offsetXmm * MM_TO_PT, offsetYmm * MM_TO_PT);
                finalGroup.name = "DNA Flat";
                saveSettings();
                doc.selection = null;
                finalGroup.selected = true;
                return true;
            };

            // -------------------------------------------------------
            // 좌표계
            // -------------------------------------------------------
            // 모형은 (a, b)로 그린다. a = 가닥 방향(1번 가닥의 5′→3′), b = 가닥과 직각(1번→2번 가닥).
            // 세로: a는 아래로, b는 오른쪽으로. 가로: a는 오른쪽으로, b는 아래로. 단위 mm.
            function makeMapper(originX, originY, isVertical) {
                return function(a, b) {
                    if (isVertical) return [originX + b * MM_TO_PT, originY - a * MM_TO_PT];
                    return [originX + a * MM_TO_PT, originY - b * MM_TO_PT];
                };
            }

            // -------------------------------------------------------
            // 그리기
            // -------------------------------------------------------
            function drawModel() {
                var group = doc.activeLayer.groupItems.add();
                var map = makeMapper(centerX, centerY, vertical);
                var bases = sequence.split("");
                var n = bases.length;

                var sugarR = sugarMm / 2;
                var lateral = spacingMm / 2;                       // 인산이 바깥으로 벗어나는 거리
                var halfPitch = Math.sqrt(Math.max(0.01, spacingMm * spacingMm - lateral * lateral));
                var pitch = halfPitch * 2;                          // 뉴클레오타이드 간격
                var notch = baseThickMm / 2;                        // 피리미딘 홈 깊이 = 퓨린 끝 길이
                var baseStart = 0.951 * sugarR + linkMm;            // 당 중심에서 염기 시작까지
                var strand2 = 2 * baseStart + purineLenMm + pyrimidineLenMm - notch + strandGapMm;

                var i, a, s1, s2;

                // 1. 골격 선 (도형에 가려지도록 먼저)
                // 인산 → C5′(11시 꼭짓점에서 나온 선이 꺾이는 점) → 11시 꼭짓점, 7시 꼭짓점(C3′) → 다음 인산
                for (i = 0; i < n; i++) {
                    a = i * pitch;
                    s1 = sugarPoints(a, 0, -1);
                    drawLine(group, map, a - halfPitch, -lateral, s1.c5[0], s1.c5[1]);
                    drawLine(group, map, s1.c5[0], s1.c5[1], s1.v11[0], s1.v11[1]);
                    if (i < n - 1) drawLine(group, map, s1.v7[0], s1.v7[1], a + halfPitch, -lateral);
                    else if (showOH) drawLineTo(group, map, s1.v7, [a + halfPitch, -lateral], 0.55);
                    drawLine(group, map, s1.c1[0], s1.c1[1], a, baseStart);
                    if (doubleStrand) {
                        s2 = sugarPoints(a, strand2, 1);
                        drawLine(group, map, s2.c1[0], s2.c1[1], a, strand2 - baseStart);
                        drawLine(group, map, a + halfPitch, strand2 + lateral, s2.c5[0], s2.c5[1]);
                        drawLine(group, map, s2.c5[0], s2.c5[1], s2.v11[0], s2.v11[1]);
                        if (i > 0) drawLine(group, map, s2.v7[0], s2.v7[1], a - halfPitch, strand2 + lateral);
                        else if (showOH) drawLineTo(group, map, s2.v7, [a - halfPitch, strand2 + lateral], 0.55);
                    }
                }

                // 2. 염기 → 당 → 인산 (뒤에 그린 것이 위)
                for (i = 0; i < n; i++) {
                    a = i * pitch;
                    drawBase(group, map, bases[i], a, baseStart, 1);
                    if (doubleStrand) drawBase(group, map, complement(bases[i]), a, strand2 - baseStart, -1);
                }
                for (i = 0; i < n; i++) {
                    a = i * pitch;
                    drawSugar(group, map, a, 0, -1);
                    drawPhosphate(group, map, a - halfPitch, -lateral);
                    if (doubleStrand) {
                        drawSugar(group, map, a, strand2, 1);
                        drawPhosphate(group, map, a + halfPitch, strand2 + lateral);
                    }
                }

                // 3. 말단 글자
                var endPt = Math.max(5, phosphateMm * MM_TO_PT * 0.55);
                if (showOH) {
                    placeText(group, map, "OH", (n - 1) * pitch + halfPitch, -lateral, endPt);
                    if (doubleStrand) placeText(group, map, "OH", -halfPitch, strand2 + lateral, endPt);
                }
                if (showPrime) {
                    var reach = phosphateMm / 2 + 1.5;
                    placeText(group, map, "5'", -halfPitch - reach, -lateral, endPt);
                    placeText(group, map, "3'", (n - 1) * pitch + halfPitch + reach, -lateral, endPt);
                    if (doubleStrand) {
                        placeText(group, map, "3'", -halfPitch - reach, strand2 + lateral, endPt);
                        placeText(group, map, "5'", (n - 1) * pitch + halfPitch + reach, strand2 + lateral, endPt);
                    }
                }

                var gb = group.geometricBounds;
                moveItem(group, centerX - (gb[0] + gb[2]) / 2, centerY - (gb[1] + gb[3]) / 2);
                if (showLegend) drawLegend(group);
                return group;
            }

            function complement(base) {
                if (base === "A") return "T";
                if (base === "T") return "A";
                if (base === "G") return "C";
                return "G";
            }

            function isPurine(base) {
                return base === "A" || base === "G";
            }

            // 뾰족한 끝을 갖는 짝: A·T(기본) 또는 G·C
            function isSharp(base) {
                var atPair = (base === "A" || base === "T");
                return atSharp ? atPair : !atPair;
            }

            // 염기 막대. a = 가닥 위 위치, b0 = 당 가장자리, dir = 짝을 향한 방향(+1/-1)
            function drawBase(group, map, base, a, b0, dir) {
                var purine = isPurine(base);
                var length = purine ? purineLenMm : pyrimidineLenMm;
                var half = baseThickMm / 2;
                var tip = baseThickMm / 2;            // 퓨린 돌기와 피리미딘 홈은 같은 깊이
                var sharp = isSharp(base);
                var bEnd = b0 + dir * length;
                var bInner = bEnd - dir * tip;
                var ka = KAPPA * half;   // 가닥 방향 핸들
                var kb = KAPPA * tip;    // 짝 방향 핸들
                var pts;

                if (purine) {
                    // 튀어나온 끝
                    if (sharp) {
                        pts = [pt(a - half, b0), pt(a - half, bInner), pt(a, bEnd), pt(a + half, bInner), pt(a + half, b0)];
                    } else {
                        pts = [pt(a - half, b0),
                            pt(a - half, bInner, null, [a - half, bInner + dir * kb]),
                            pt(a, bEnd, [a - ka, bEnd], [a + ka, bEnd]),
                            pt(a + half, bInner, [a + half, bInner + dir * kb], null),
                            pt(a + half, b0)];
                    }
                } else {
                    // 파인 끝
                    if (sharp) {
                        pts = [pt(a - half, b0), pt(a - half, bEnd), pt(a, bInner), pt(a + half, bEnd), pt(a + half, b0)];
                    } else {
                        pts = [pt(a - half, b0),
                            pt(a - half, bEnd, null, [a - half, bEnd - dir * kb]),
                            pt(a, bInner, [a - ka, bInner], [a + ka, bInner]),
                            pt(a + half, bEnd, [a + half, bEnd - dir * kb], null),
                            pt(a + half, b0)];
                    }
                }
                var path = buildPath(group, map, pts, true);
                stylePath(path, purine ? purineK : pyrimidineK);

                if (showLetters) {
                    var textPt = Math.max(4, Math.min(baseThickMm, length) * MM_TO_PT * 0.7);
                    placeText(group, map, base, a, b0 + dir * (length - tip) / 2, textPt);
                }
            }

            // 당 오각형의 기준점. apexDir = 꼭짓점(O)이 향하는 가닥 방향(-1 = 5′ 쪽).
            // 1번 가닥(왼쪽, apexDir -1) 기준으로 12시 꼭짓점 = O, 11시 = C4′ 쪽, 7시 = C3′.
            // 2번 가닥은 180도 돌린 것이라 부호만 뒤집힌다.
            function sugarPoints(a, b, apexDir) {
                var r = sugarMm / 2;
                var s = apexDir;
                return {
                    apex: [a + s * r, b],
                    v11: [a + s * 0.309 * r, b + s * 0.951 * r],
                    v7: [a - s * 0.809 * r, b + s * 0.588 * r],
                    c1: [a + s * 0.309 * r, b - s * 0.951 * r],   // 2시 꼭짓점, 염기가 붙는 C1′
                    c5: [a + s * 0.66 * r, b + s * 1.30 * r]   // 11시 꼭짓점에서 바깥으로 꺾이는 C5′
                };
            }

            // 당: 정오각형. O는 12시 꼭짓점 중심에 놓고 뒤에 흰 사각형을 깔아 결합선을 끊는다.
            function drawSugar(group, map, a, b, apexDir) {
                var r = sugarMm / 2;
                var pts = [];
                for (var i = 0; i < 5; i++) {
                    var angle = i * 2 * Math.PI / 5;
                    // 꼭짓점 하나가 가닥 방향으로 향하도록 회전
                    pts.push(pt(a + apexDir * r * Math.cos(angle), b + r * Math.sin(angle)));
                }
                stylePath(buildPath(group, map, pts, true), sugarK);
                if (showSugarO) {
                    var textPt = Math.max(4, sugarMm * MM_TO_PT * 0.42);
                    // 꼭짓점 중심보다 조금 안쪽(반지름의 15%)에 둔다
                    var text = placeText(group, map, "O", a + apexDir * r * 0.85, b, textPt);
                    var gb = text.geometricBounds;
                    var pad = textPt * 0.12;
                    var mask = group.pathItems.rectangle(gb[1] + pad, gb[0] - pad,
                        (gb[2] - gb[0]) + pad * 2, (gb[1] - gb[3]) + pad * 2);
                    mask.filled = true;
                    mask.fillColor = makeGray(0);
                    mask.stroked = false;
                    mask.move(text, ElementPlacement.PLACEAFTER);   // 글자 바로 아래
                }
            }

            function drawPhosphate(group, map, a, b) {
                var center = map(a, b);
                var dia = phosphateMm * MM_TO_PT;
                var circle = group.pathItems.ellipse(center[1] + dia / 2, center[0] - dia / 2, dia, dia);
                stylePath(circle, phosphateK);
                placeText(group, map, "P", a, b, Math.max(4, dia * 0.7));
            }

            // from에서 to 쪽으로 ratio만큼만 긋는다 (말단 OH 글자 앞에서 멈추는 선)
            function drawLineTo(group, map, from, to, ratio) {
                return drawLine(group, map, from[0], from[1],
                    from[0] + (to[0] - from[0]) * ratio, from[1] + (to[1] - from[1]) * ratio);
            }

            function drawLine(group, map, a1, b1, a2, b2) {
                var path = group.pathItems.add();
                path.setEntirePath([map(a1, b1), map(a2, b2)]);
                path.closed = false;
                path.filled = false;
                path.stroked = true;
                path.strokeWidth = STROKE_PT;
                path.strokeColor = makeGray(100);
                return path;
            }

            // -------------------------------------------------------
            // 범례: 그림 오른쪽에 인산·당·T·C·A·G
            // -------------------------------------------------------
            function drawLegend(group) {
                var bounds = group.geometricBounds; // [left, top, right, bottom]
                var marginMm = 5;
                var gapMm = 1;                                   // 항목 위아래 간격
                var symbolMm = Math.max(sugarMm, phosphateMm, purineLenMm, pyrimidineLenMm);
                var textPt = 8;
                var padMm = 2;                                   // 테두리와 내용 사이 여백
                var sugarHeightMm = sugarMm * 0.905;             // 꼭짓점이 위인 정오각형의 높이

                var legend = group.groupItems.add();
                legend.name = "Legend";
                // 범례는 항상 세로 좌표계(b → 오른쪽)로 그려 염기가 오른쪽을 향하게 한다
                var originX = bounds[2] + (marginMm + padMm) * MM_TO_PT;
                var originY = bounds[1] - padMm * MM_TO_PT;
                var map = makeMapper(originX, originY, true);

                // 항목마다 실제 높이를 써서 위아래 여백이 똑같이 1mm가 되게 한다
                var items = [
                    {label: "인산", height: phosphateMm,
                        draw: function(a) { drawPhosphate(legend, map, a, symbolMm / 2); }},
                    {label: "당", height: sugarHeightMm,
                        draw: function(a) { drawSugar(legend, map, a + (sugarMm / 2 - sugarHeightMm / 2), symbolMm / 2, -1); }},
                    {label: "타이민(T)", height: baseThickMm,
                        draw: function(a) { drawBase(legend, map, "T", a, symbolMm / 2 - pyrimidineLenMm / 2, 1); }},
                    {label: "사이토신(C)", height: baseThickMm,
                        draw: function(a) { drawBase(legend, map, "C", a, symbolMm / 2 - pyrimidineLenMm / 2, 1); }},
                    {label: "아데닌(A)", height: baseThickMm,
                        draw: function(a) { drawBase(legend, map, "A", a, symbolMm / 2 - purineLenMm / 2, 1); }},
                    {label: "구아닌(G)", height: baseThickMm,
                        draw: function(a) { drawBase(legend, map, "G", a, symbolMm / 2 - purineLenMm / 2, 1); }}
                ];
                var labelB = symbolMm + 3;
                var cursor = 0;                                  // 다음 항목의 위 끝
                for (var i = 0; i < items.length; i++) {
                    var a = cursor + items[i].height / 2;
                    items[i].draw(a);
                    placeText(legend, map, items[i].label, a, labelB, textPt, true);
                    cursor += items[i].height + gapMm;
                }

                // 테두리: 그려진 내용의 경계에 사방 2mm
                var content = legend.geometricBounds; // [left, top, right, bottom]
                var pad = padMm * MM_TO_PT;
                var box = legend.pathItems.rectangle(content[1] + pad, content[0] - pad,
                    (content[2] - content[0]) + pad * 2, (content[1] - content[3]) + pad * 2);
                box.filled = false;
                box.stroked = true;
                box.strokeWidth = STROKE_PT;
                box.strokeColor = makeGray(100);
                box.zOrder(ZOrderMethod.SENDTOBACK);
            }

            // -------------------------------------------------------
            // 패스 · 글자 · 색
            // -------------------------------------------------------
            function pt(a, b, leftHandle, rightHandle) {
                return {a: a, b: b, left: leftHandle, right: rightHandle};
            }

            function buildPath(container, map, pts, closed) {
                var path = container.pathItems.add();
                for (var i = 0; i < pts.length; i++) {
                    var p = path.pathPoints.add();
                    var anchor = map(pts[i].a, pts[i].b);
                    p.anchor = anchor;
                    p.leftDirection = pts[i].left ? map(pts[i].left[0], pts[i].left[1]) : anchor;
                    p.rightDirection = pts[i].right ? map(pts[i].right[0], pts[i].right[1]) : anchor;
                    p.pointType = (pts[i].left && pts[i].right) ? PointType.SMOOTH : PointType.CORNER;
                }
                path.closed = closed;
                return path;
            }

            function stylePath(path, k) {
                path.filled = true;
                path.fillColor = makeGray(k);
                path.stroked = true;
                path.strokeWidth = STROKE_PT;
                path.strokeColor = makeGray(100);
                return path;
            }

            // 글자를 (a, b) 중심에 놓는다. alignLeft면 왼쪽 끝을 그 자리에 맞춘다.
            function placeText(container, map, text, a, b, sizePt, alignLeft) {
                var frame = container.textFrames.add();
                frame.contents = text;
                var attrs = frame.textRange.characterAttributes;
                attrs.size = sizePt;
                attrs.fillColor = makeGray(100);
                applyFontRule(frame);
                var target = map(a, b);
                var gb = frame.geometricBounds;
                var dx = alignLeft ? (target[0] - gb[0]) : (target[0] - (gb[0] + gb[2]) / 2);
                var dy = target[1] - (gb[1] + gb[3]) / 2;
                frame.translate(dx, dy);
                return frame;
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

            // 서체 규칙(07_문자/한글·영문 서체 적용.jsx와 동일): 한글·공백은 Spoqa, 영문·숫자·기호는 GSMediumB1(기준선 +0.5pt)
            function applyFontRule(frame) {
                var chars = frame.characters;
                for (var i = 0; i < chars.length; i++) {
                    var code = chars[i].contents.charCodeAt(0);
                    var korean = (code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E);
                    var space = (code === 32 || code === 160);
                    var attrs = chars[i].characterAttributes;
                    try {
                        attrs.textFont = (korean || space) ? korFont : engFont;
                        attrs.baselineShift = (korean || space) ? 0 : 0.5;
                    } catch (e) {}
                }
            }

            function findTextFont(names) {
                for (var i = 0; i < names.length; i++) {
                    try { return app.textFonts.getByName(names[i]); } catch (e) {}
                }
                return app.textFonts[0];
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
                previewGroup = drawModel();
                moveItem(previewGroup, offsetXmm * MM_TO_PT, offsetYmm * MM_TO_PT);
                previewGroup.name = "DNA Flat Preview";
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch (e) {}
                previewGroup = null;
            }

            function readFields(showAlert) {
                var cleaned = String(sequenceInput.text).toUpperCase().replace(/[^ATGC]/g, "");
                if (cleaned.length < 1 || cleaned.length > MAX_BASES) {
                    if (showAlert) alert("염기서열은 A·T·G·C로 1개 이상 " + MAX_BASES + "개 이하로 입력해주세요.");
                    return false;
                }

                var fields = [
                    [purineLenField, "A·G 길이"], [pyrimidineLenField, "T·C 길이"],
                    [baseThickField, "염기 두께"],
                    [sugarField, "당 크기"], [phosphateField, "인산 크기"],
                    [spacingField, "당·인산 간격"], [linkField, "당·염기 간격"],
                    [strandGapField, "두 가닥 간격"],
                    [phosphateKField, "인산 음영"], [sugarKField, "당 음영"],
                    [purineKField, "A·G 음영"], [pyrimidineKField, "T·C 음영"],
                    [offsetXField, "가로"], [offsetYField, "세로"]
                ];
                var values = [];
                for (var i = 0; i < fields.length; i++) {
                    var value = parseNumber(fields[i][0].input.text);
                    if (value === null || value < fields[i][0].minimum || value > fields[i][0].maximum) {
                        if (showAlert) alert(fields[i][1] + "은(는) " + fields[i][0].minimum + "부터 " +
                            fields[i][0].maximum + " 사이로 입력해주세요.");
                        return false;
                    }
                    values.push(value);
                }

                sequence = cleaned;
                doubleStrand = doubleRadio.value;
                vertical = verticalRadio.value;
                showSugarO = sugarOCheck.value;
                showLetters = lettersCheck.value;
                atSharp = atSharpRadio.value;
                showOH = ohCheck.value;
                showPrime = primeCheck.value;
                showLegend = legendCheck.value;
                purineLenMm = values[0];
                pyrimidineLenMm = values[1];
                baseThickMm = values[2];
                sugarMm = values[3];
                phosphateMm = values[4];
                spacingMm = values[5];
                linkMm = values[6];
                strandGapMm = values[7];
                phosphateK = values[8];
                sugarK = values[9];
                purineK = values[10];
                pyrimidineK = values[11];
                offsetXmm = values[12];
                offsetYmm = values[13];
                return true;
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
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";

                var field = {row: row, input: input, slider: slider, step: step,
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
                // 입력창에 처음 값을 친 것과 같은 경로로 되돌린다
                reset.onClick = function() {
                    input.text = formatValue(initial);
                    input.onChange();
                };
                return field;
            }

            // 값이 바뀌었을 때 할 일은 필드마다 다르다. 지정이 없으면 미리보기만 다시 그린다.
            function commitField(field) {
                if (field.onCommit) field.onCommit();
                else updatePreview();
            }

            // 위치 필드는 모형을 다시 만들지 않고 미리보기만 옮긴다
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
            // 설정 기억
            // -------------------------------------------------------
            function saveSettings() {
                var parts = ["v3", doubleStrand ? 1 : 0, vertical ? 1 : 0, sequence,
                    showSugarO ? 1 : 0, showLetters ? 1 : 0, atSharp ? 1 : 0,
                    showOH ? 1 : 0, showPrime ? 1 : 0, showLegend ? 1 : 0,
                    purineLenMm, pyrimidineLenMm, baseThickMm,
                    sugarMm, phosphateMm, spacingMm, linkMm, strandGapMm,
                    phosphateK, sugarK, purineK, pyrimidineK,
                    offsetXmm, offsetYmm];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySavedSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if (p[0] !== "v3" || p.length < 24) return;

                doubleStrand = (p[1] === "1");
                vertical = (p[2] === "1");
                var seq = String(p[3]).toUpperCase().replace(/[^ATGC]/g, "");
                if (seq.length >= 1 && seq.length <= MAX_BASES) sequence = seq;
                showSugarO = (p[4] === "1");
                showLetters = (p[5] === "1");
                atSharp = (p[6] === "1");
                showOH = (p[7] === "1");
                showPrime = (p[8] === "1");
                showLegend = (p[9] === "1");
                purineLenMm = restoreNumber(p[10], purineLenMm, 1, 30);
                pyrimidineLenMm = restoreNumber(p[11], pyrimidineLenMm, 1, 30);
                baseThickMm = restoreNumber(p[12], baseThickMm, 0.5, 15);
                sugarMm = restoreNumber(p[13], sugarMm, 1, 20);
                phosphateMm = restoreNumber(p[14], phosphateMm, 1, 20);
                spacingMm = restoreNumber(p[15], spacingMm, 1, 30);
                linkMm = restoreNumber(p[16], linkMm, 0, 15);
                strandGapMm = restoreNumber(p[17], strandGapMm, -5, 20);
                phosphateK = restoreNumber(p[18], phosphateK, 0, 100);
                sugarK = restoreNumber(p[19], sugarK, 0, 100);
                purineK = restoreNumber(p[20], purineK, 0, 100);
                pyrimidineK = restoreNumber(p[21], pyrimidineK, 0, 100);
                offsetXmm = restoreNumber(p[22], offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                offsetYmm = restoreNumber(p[23], offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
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

    // ==== 입체 모형 ====
    // B형 DNA 이중 나선을 옆에서 본 그림. 기본값은 실제 비율이다: 지름 2 nm, 염기쌍 사이 0.34 nm(높이 = 염기쌍 수 × 폭 × 0.17),
    // 한 바퀴 10쌍(교과서 값, 용액 속 실측은 약 10.5), 오른손 나선, 작은 홈 쪽 두 가닥 사이 약 140°(큰 홈·작은 홈).
    // 두 가닥은 역평행이다: 입력 서열(위 끝이 왼쪽인 1번 가닥)은 위가 5′, 짝 가닥은 위가 3′.
    // 염기 막대는 퓨린(A·G, 고리 2개)이 피리미딘(T·C, 고리 1개)보다 길고, 맞물림은 A 각지게 튀어나옴·T 각지게 들어감·
    // G 둥글게 튀어나옴·C 둥글게 들어감, 수소 결합은 A–T 2개·G–C 3개다.
    // 가림: 뒤로 돌아간 골격(안쪽 면) → 염기쌍 → 앞쪽 골격 순서로 칠한다. 염기쌍은 원통 안쪽이라 언제나 앞 골격 뒤, 뒤 골격 앞에 있다.
    // 좌표: 나선 축 가운데가 (0, 0), x 오른쪽, y 위쪽, 단위 mm. 가닥 각도 θ에서 x = R·sin θ, 앞쪽 깊이 = R·cos θ.
    function makeHelixEngine() {
        var api = {label: "입체 모형", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "DnaHelix/settings";
            var MM_TO_PT = 2.834645669;
            var STROKE_PT = 0.3;
            var MAX_SEQUENCE = 60;
            var KOR_FONT_NAME = "SpoqaHanSansNeo-Regular";
            var ENG_FONT_NAME = "GSMediumB1";

            var doc = app.activeDocument;
            var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
            var centerX = viewCenter[0];
            var centerY = viewCenter[1];
            var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
            var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);

            var specs = helixSpecs();
            // R 버튼의 처음 값은 저장값을 덮기 전의 값이다
            var INITIAL = helixDefaults();
            var opt = helixDefaults();
            var saved = null;
            try { saved = parseHelixSettings(app.preferences.getStringPreference(PREF_KEY), opt, specs); } catch (readError) { saved = null; }
            if (saved !== null) opt = saved;

            var previewEnabled = true;
            var previewGroup = null;
            var createdGradients = [];   // 이번 실행에서 만든 그라디언트 견본 {name, gradient}. 쓰지 않게 되면 지운다
            var fields = {};

            var structurePanel = addPanel(page, "구조");
            addNumberRow(structurePanel, "basePairs", "염기쌍", "염기쌍 수");
            addNumberRow(structurePanel, "perTurn", "한 바퀴",
                "한 바퀴(360°)에 드는 염기쌍 수. 교과서의 B형 DNA 값은 10, 용액 속 실측은 약 10.5");
            addNumberRow(structurePanel, "grooveDeg", "작은 홈",
                "작은 홈 쪽에서 잰 두 가닥 사이 각도(°). 180이면 큰 홈과 작은 홈의 폭이 같고, 작을수록 작은 홈이 좁고 큰 홈이 넓어진다. B형 DNA는 약 140°");
            addNumberRow(structurePanel, "widthMm", "폭", "나선 지름(mm). 골격 리본 가운데까지 잰다");
            addNumberRow(structurePanel, "heightMm", "높이", "나선 높이(mm) = 염기쌍 수 × 염기쌍 사이 간격");
            var lockRow = structurePanel.add("group");
            var lockCheck = lockRow.add("checkbox", undefined, "B형 DNA 비율 (높이 자동)");
            lockCheck.helpTip = "지름 2 nm, 염기쌍 사이 0.34 nm의 비율로 높이를 정한다. 높이 = 염기쌍 수 × 폭 × 0.17";
            lockCheck.value = opt.lockRatio;

            var sequencePanel = addPanel(page, "염기서열 (5′ → 3′)");
            var sequenceRow = sequencePanel.add("group");
            var sequenceInput = sequenceRow.add("edittext", undefined, opt.sequence);
            sequenceInput.characters = 20;
            sequenceInput.helpTip = "위 끝이 왼쪽에 있는 가닥의 염기를 위에서 아래로(5′ → 3′) A·T·G·C로 적는다. " +
                "염기쌍 수보다 짧으면 되풀이하고, 비우면 시드 번호로 무작위 서열을 만든다. 짝 가닥은 상보 염기로 채운다";
            addNumberRow(sequencePanel, "seed", "시드", "서열을 비웠을 때 쓰는 무작위 번호. 같은 번호는 같은 서열이 된다");

            var basePanel = addPanel(page, "염기");
            addNumberRow(basePanel, "baseThickMm", "두께", "염기 막대 두께(mm)");
            addNumberRow(basePanel, "gapMm", "간격", "짝지은 두 염기 사이 간격(mm). 수소 결합 점선이 이 간격에 놓인다");
            addNumberRow(basePanel, "gapPosPct", "간격 위치",
                "염기쌍 길이 중 퓨린(A·G)이 차지하는 비율(%). 50이면 간격이 가운데, 클수록 피리미딘(T·C) 쪽으로 간다. " +
                "퓨린(고리 2개)이 피리미딘(고리 1개)보다 크다");
            // 라벨에 한글이 없어 툴팁을 다음 줄에 둔다(tools/audit-input-labels.py가 줄의 첫 한글 글을 라벨로 읽는다)
            addNumberRow(basePanel, "atK", "A·T",
                "A·T 염기 채움(K)");
            addNumberRow(basePanel, "gcK", "G·C",
                "G·C 염기 채움(K)");
            var baseShowRow = basePanel.add("group");
            var lettersCheck = baseShowRow.add("checkbox", undefined, "염기 글자");
            lettersCheck.value = opt.showLetters;
            var hbondCheck = baseShowRow.add("checkbox", undefined, "수소 결합");
            hbondCheck.value = opt.showHBonds;
            var countCheck = baseShowRow.add("checkbox", undefined, "결합 수 (A–T 2, G–C 3)");
            countCheck.value = opt.countHBonds;
            countCheck.helpTip = "끄면 수소 결합을 염기쌍마다 점선 하나로 그린다";

            var ribbonPanel = addPanel(page, "골격 (당-인산)");
            addNumberRow(ribbonPanel, "ribbonMm", "폭", "골격 리본 폭(mm)");
            addNumberRow(ribbonPanel, "frontK", "앞면",
                "앞으로 보이는 골격 면의 가장 밝은 곳(K). 양옆으로 갈수록 '가장자리' 값으로 어두워진다(그라디언트)");
            addNumberRow(ribbonPanel, "edgeK", "가장자리", "앞면 양 가장자리(K)");
            addNumberRow(ribbonPanel, "backK", "뒷면", "뒤로 돌아간 골격의 안쪽 면(K)");
            var primeRow = ribbonPanel.add("group");
            var primeCheck = primeRow.add("checkbox", undefined, "5′ · 3′ 표시");
            primeCheck.value = opt.showPrimes;

            var positionPanel = addPanel(page, "위치");
            addNumberRow(positionPanel, "offsetXmm", "가로", "미리보기를 옮기는 가로 거리(mm)");
            addNumberRow(positionPanel, "offsetYmm", "세로", "미리보기를 옮기는 세로 거리(mm)");
            // 위치는 모형을 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindOffsetField(fields.offsetXmm, true);
            bindOffsetField(fields.offsetYmm, false);
            syncDependentControls();

            lockCheck.onClick = updatePreview;
            sequenceInput.onChanging = updatePreview;
            lettersCheck.onClick = updatePreview;
            hbondCheck.onClick = updatePreview;
            countCheck.onClick = updatePreview;
            primeCheck.onClick = updatePreview;

            // 탭 호스트가 부르는 훅. 미리보기 체크는 호스트 것을 쓴다
            api.setPreview = function(on) { previewEnabled = on; updatePreview(); };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                removePreviewGroup();
                pruneGradients(null);
            };
            api.commit = function() {
                if (!readFields(true)) return false;
                removePreviewGroup();
                var finalGroup = drawHelix();
                moveItem(finalGroup, opt.offsetXmm * MM_TO_PT, opt.offsetYmm * MM_TO_PT);
                finalGroup.name = "DNA Helix";
                pruneGradients(frontGradientName());
                try { app.preferences.setStringPreference(PREF_KEY, serializeHelixSettings(opt)); } catch (saveError) {}
                doc.selection = null;
                finalGroup.selected = true;
                return true;
            };

            // -------------------------------------------------------
            // 기본값 · 범위 · 저장
            // -------------------------------------------------------
            function helixDefaults() {
                return {basePairs: 20, perTurn: 10, grooveDeg: 140, widthMm: 20, heightMm: 68, lockRatio: true,
                    sequence: "", seed: 1, baseThickMm: 2, gapMm: 1.2, gapPosPct: 60,
                    showLetters: true, showHBonds: true, countHBonds: true, showPrimes: true,
                    ribbonMm: 2.4, atK: 0, gcK: 30, frontK: 0, edgeK: 40, backK: 50, offsetXmm: 0, offsetYmm: 0};
            }

            // 숫자 옵션: [최소, 최대, 단계]
            function helixSpecs() {
                return {basePairs: [4, 60, 1], perTurn: [6, 16, 0.5], grooveDeg: [90, 180, 1], widthMm: [5, 100, 0.1],
                    heightMm: [5, 1100, 0.1], seed: [1, 99, 1], baseThickMm: [0.3, 10, 0.1], gapMm: [0, 10, 0.1],
                    gapPosPct: [30, 70, 1], ribbonMm: [0.3, 10, 0.1], atK: [0, 100, 10], gcK: [0, 100, 10],
                    frontK: [0, 100, 10], edgeK: [0, 100, 10], backK: [0, 100, 10],
                    offsetXmm: [-100, 100, 0.1], offsetYmm: [-100, 100, 0.1]};
            }

            // 저장 순서. 순서나 개수를 바꾸면 태그(v1)를 올린다
            function helixFieldOrder() {
                return ["basePairs", "perTurn", "grooveDeg", "widthMm", "heightMm", "lockRatio", "sequence", "seed",
                    "baseThickMm", "gapMm", "gapPosPct", "showLetters", "showHBonds", "countHBonds", "showPrimes",
                    "ribbonMm", "atK", "gcK", "frontK", "edgeK", "backK", "offsetXmm", "offsetYmm"];
            }

            function serializeHelixSettings(o) {
                var keys = helixFieldOrder();
                var parts = ["v1"];
                for (var i = 0; i < keys.length; i++) {
                    var value = o[keys[i]];
                    if (typeof value === "boolean") parts.push(value ? 1 : 0);
                    else parts.push(value);
                }
                return parts.join("|");
            }

            // 태그·필드 수가 다르면 통째로 무시한다(null). 범위를 벗어난 값은 그 칸만 기본값으로 둔다
            function parseHelixSettings(raw, fallback, ranges) {
                if (!raw) return null;
                var parts = String(raw).split("|");
                var keys = helixFieldOrder();
                if (parts[0] !== "v1" || parts.length !== keys.length + 1) return null;
                var o = {};
                for (var i = 0; i < keys.length; i++) {
                    var key = keys[i];
                    var text = parts[i + 1];
                    if (typeof fallback[key] === "boolean") {
                        o[key] = (text === "1");
                    } else if (key === "sequence") {
                        var cleaned = String(text).toUpperCase().replace(/[^ATGC]/g, "");
                        o[key] = cleaned.length <= 60 ? cleaned : fallback[key];
                    } else {
                        var value = parseFloat(text);
                        o[key] = (isNaN(value) || value < ranges[key][0] || value > ranges[key][1]) ? fallback[key] : value;
                    }
                }
                return o;
            }

            // -------------------------------------------------------
            // 기하 (mm, 축 가운데 원점, y 위쪽)
            // -------------------------------------------------------
            // B형 DNA: 염기쌍 사이 0.34 nm ÷ 지름 2 nm = 0.17
            function helixHeight(o) {
                if (o.lockRatio) return Math.round(o.basePairs) * o.widthMm * 0.17;
                return o.heightMm;
            }

            // 1번 가닥의 염기(위 → 아래). 입력이 있으면 되풀이하고, 비었으면 시드로 무작위(파크–밀러 난수, 일러와 Node가 같은 값)
            function helixSequence(o) {
                var out = [];
                var n = Math.round(o.basePairs);
                var i;
                if (o.sequence.length > 0) {
                    for (i = 0; i < n; i++) out.push(o.sequence.charAt(i % o.sequence.length));
                    return out;
                }
                var state = (Math.round(o.seed) * 7919) % 2147483647;
                for (i = 0; i < 3; i++) state = (state * 16807) % 2147483647;   // 작은 시드끼리 첫 값이 비슷하지 않게 몇 번 돌린다
                for (i = 0; i < n; i++) {
                    state = (state * 16807) % 2147483647;
                    out.push("ATGC".charAt(Math.floor(state / 2147483647 * 4)));
                }
                return out;
            }

            function complementBase(base) {
                if (base === "A") return "T";
                if (base === "T") return "A";
                if (base === "G") return "C";
                return "G";
            }

            function isPurineBase(base) {
                return base === "A" || base === "G";
            }

            // 염기쌍이 그림 안에 들어갈 수 없으면 이유를 돌려준다
            function helixProblem(o) {
                var chord = o.widthMm * Math.sin(o.grooveDeg * Math.PI / 360);
                var shorter = chord * Math.min(o.gapPosPct, 100 - o.gapPosPct) / 100;
                if (shorter - o.gapMm / 2 - o.baseThickMm / 4 < 0.1) {
                    return "염기 간격이나 두께에 비해 폭이 좁습니다. 폭을 늘리거나 간격·두께를 줄여 주세요.";
                }
                return null;
            }

            function helixLayout(o) {
                var R = o.widthMm / 2;
                var n = Math.round(o.basePairs);
                var height = helixHeight(o);
                var rise = height / n;
                var c = rise * o.perTurn / (2 * Math.PI);    // 각도 1 rad당 높이. 오른손 나선이라 위로 갈수록 각도가 커진다
                var phi = o.grooveDeg * Math.PI / 180;       // 작은 홈 쪽 두 가닥 사이 각도
                var top = height / 2;
                var hw = o.ribbonMm / 2;
                var firstY = top - rise / 2;
                // 맨 위 염기쌍은 가운데가 앞을 향하고 1번 가닥이 왼쪽에 온다. 1번 가닥 각도 = phase + y / c
                var phase = -phi / 2 - firstY / c;
                var chord = 2 * R * Math.sin(phi / 2);
                var lay = {radius: R, rise: rise, height: height, pitch: rise * o.perTurn, chord: chord,
                    pieces: [], pairs: [], ends: []};
                for (var strand = 0; strand < 2; strand++) addStrandPieces(lay.pieces, strand, R, c, phase + strand * phi, top, hw);

                var seq = helixSequence(o);
                for (var i = 0; i < n; i++) {
                    var y = firstY - i * rise;
                    var angle = phase + y / c;
                    lay.pairs.push(pairLayout(seq[i], R * Math.sin(angle), R * Math.sin(angle + phi), y, chord, o));
                }

                // 말단: 1번 가닥은 위 5′·아래 3′, 2번 가닥은 반대다(역평행)
                var topAngle = phase + top / c;
                var bottomAngle = phase - top / c;
                pushEndPair(lay.ends, R * Math.sin(topAngle), R * Math.sin(topAngle + phi), top + hw, true, "5'", "3'");
                pushEndPair(lay.ends, R * Math.sin(bottomAngle), R * Math.sin(bottomAngle + phi), -top - hw, false, "3'", "5'");
                return lay;
            }

            // 한 가닥을 반 바퀴마다(앞면 ↔ 뒷면이 바뀌는 x = ±R에서) 끊은 리본 조각
            function addStrandPieces(list, strand, R, c, phase, top, hw) {
                var tLo = phase - top / c;
                var tHi = phase + top / c;
                var cuts = [tLo];
                var t = Math.PI / 2 + Math.ceil((tLo - Math.PI / 2) / Math.PI) * Math.PI;
                while (t < tHi - 1e-9) {
                    if (t > tLo + 1e-9) cuts.push(t);
                    t += Math.PI;
                }
                cuts.push(tHi);
                for (var i = 0; i < cuts.length - 1; i++) {
                    var segs = helixSegments(R, c, phase, cuts[i], cuts[i + 1]);
                    list.push({strand: strand, front: Math.cos((cuts[i] + cuts[i + 1]) / 2) > 0,
                        outline: stripOutline(segs, hw)});
                }
            }

            function helixPoint(R, c, phase, t) {
                return [R * Math.sin(t), (t - phase) * c];
            }

            // 가닥 중심선(사인 곡선)을 에르미트 베지어로 잇는다. 1/4바퀴씩 나눈 뒤 중간 4점 오차가 0.02mm를 넘으면 반으로 나눈다
            function helixSegments(R, c, phase, a, b) {
                var out = [];
                var steps = Math.max(1, Math.ceil((b - a) / (Math.PI / 2) - 1e-9));
                for (var i = 0; i < steps; i++) {
                    splitHelix(R, c, phase, a + (b - a) * i / steps, a + (b - a) * (i + 1) / steps, 0, out);
                }
                return out;
            }

            function splitHelix(R, c, phase, a, b, depth, out) {
                var third = (b - a) / 3;
                var p0 = helixPoint(R, c, phase, a);
                var p1 = helixPoint(R, c, phase, b);
                var seg = {p0: p0, c0: [p0[0] + R * Math.cos(a) * third, p0[1] + c * third],
                    c1: [p1[0] - R * Math.cos(b) * third, p1[1] - c * third], p1: p1};
                if (depth < 8) {
                    for (var k = 1; k < 5; k++) {
                        var q = bezierAt(seg, k / 5);
                        var r = helixPoint(R, c, phase, a + (b - a) * k / 5);
                        if (Math.sqrt((q[0] - r[0]) * (q[0] - r[0]) + (q[1] - r[1]) * (q[1] - r[1])) > 0.02) {
                            splitHelix(R, c, phase, a, (a + b) / 2, depth + 1, out);
                            splitHelix(R, c, phase, (a + b) / 2, b, depth + 1, out);
                            return;
                        }
                    }
                }
                out.push(seg);
            }

            function bezierAt(seg, u) {
                var v = 1 - u;
                var w0 = v * v * v, w1 = 3 * v * v * u, w2 = 3 * v * u * u, w3 = u * u * u;
                return [w0 * seg.p0[0] + w1 * seg.c0[0] + w2 * seg.c1[0] + w3 * seg.p1[0],
                    w0 * seg.p0[1] + w1 * seg.c0[1] + w2 * seg.c1[1] + w3 * seg.p1[1]];
            }

            // 리본 = 중심선을 위아래로 hw만큼 옮긴 두 가장자리. 위 가장자리를 처음→끝, 아래 가장자리를 끝→처음으로 돈다
            function stripOutline(segs, hw) {
                var pts = [];
                var n = segs.length;
                var i, anchor, left, right;
                for (i = 0; i <= n; i++) {
                    anchor = i < n ? segs[i].p0 : segs[n - 1].p1;
                    left = i > 0 ? segs[i - 1].c1 : anchor;
                    right = i < n ? segs[i].c0 : anchor;
                    pts.push(shiftedPoint(anchor, left, right, hw));
                }
                for (i = n; i >= 0; i--) {
                    anchor = i < n ? segs[i].p0 : segs[n - 1].p1;
                    left = i < n ? segs[i].c0 : anchor;
                    right = i > 0 ? segs[i - 1].c1 : anchor;
                    pts.push(shiftedPoint(anchor, left, right, -hw));
                }
                return pts;
            }

            function shiftedPoint(anchor, left, right, dy) {
                return {x: anchor[0], y: anchor[1] + dy, lx: left[0], ly: left[1] + dy, rx: right[0], ry: right[1] + dy};
            }

            // 염기쌍 하나. 막대는 두 가닥 중심(x1, x2) 사이에 놓이고, 막대 방향 길이는 보는 각도만큼 짧아진다(배율 k)
            function pairLayout(b1, x1, x2, y, L, o) {
                var b2 = complementBase(b1);
                var rounded = (b1 === "G" || b1 === "C");
                var purineStrand = isPurineBase(b1) ? 0 : 1;
                var h = o.baseThickMm / 2;
                var d = h;                                   // 맞물림 깊이 = 염기 두께의 절반 (평면 모형과 같다)
                var g = o.gapMm;
                var share = o.gapPosPct / 100;               // 퓨린이 차지하는 비율
                var k = (x2 - x1) / L;
                var pair = {y: y, x1: x1, x2: x2, bases: [b1, b2], rounded: rounded,
                    edgeOn: Math.abs(x2 - x1) < 0.1, outlines: [], letters: [], bonds: []};
                for (var s = 0; s < 2; s++) {
                    var purine = (s === purineStrand);
                    var length = (purine ? share : 1 - share) * L;
                    var local = baseOutline(length, g, d, h, purine ? 1 : -1, rounded);
                    pair.outlines.push(mapLocal(local, s, L, x1, k, y));
                    var body = length - g / 2 - d / 2;
                    pair.letters.push({text: pair.bases[s], x: localX(body / 2, s, L, x1, k), y: y, room: Math.abs(k) * body});
                }
                var count = 0;
                if (o.showHBonds) {
                    if (!o.countHBonds) count = 1;
                    else if (rounded) count = 3;
                    else count = 2;
                }
                for (var j = 0; j < count; j++) {
                    var v = h * (2 * (j + 1) / (count + 1) - 1);
                    // 퓨린 가장자리(퓨린 가닥 끝에서 잰 거리)에서 피리미딘 가장자리까지 막대 방향으로 정확히 간격 g
                    var edge = share * L - g / 2 + edgeProfile(v, h, d, rounded);
                    pair.bonds.push([localX(edge, purineStrand, L, x1, k), y + v, localX(edge + g, purineStrand, L, x1, k), y + v]);
                }
                return pair;
            }

            // 맞물림 가장자리의 모양: 가운데(v = 0)에서 +d/2, 위아래 끝에서 -d/2
            function edgeProfile(v, h, d, rounded) {
                if (rounded) return -d / 2 + d * Math.sqrt(Math.max(0, 1 - v * v / (h * h)));
                return d / 2 - d * Math.abs(v) / h;
            }

            // 염기 하나의 외곽(막대 방향 s = 자기 가닥 끝에서 잰 거리, v = 두께 방향).
            // kappa +1 = 튀어나온 끝(퓨린 A·G), -1 = 파인 끝(피리미딘 T·C). rounded = G·C(둥글게), 아니면 A·T(각지게).
            // 가닥 쪽 끝은 반원(일러 화면에서는 보는 각도만큼 눌린 반타원)
            function baseOutline(length, g, d, h, kappa, rounded) {
                var K = 0.5522847498;
                var corner = length - g / 2 - kappa * d / 2;   // 맞물림 가장자리의 위아래 모서리
                var tip = corner + kappa * d;                  // 맞물림 가운데(튀어나온 끝 또는 파인 바닥)
                var rc = Math.max(0, Math.min(h, Math.min(corner, tip)));
                var pts = [];
                if (rc > 0) pts.push(localPoint(rc, -h, rc - K * rc, -h, rc, -h));
                else pts.push(localPoint(0, -h, 0, -h, 0, -h));
                if (rounded) {
                    pts.push(localPoint(corner, -h, corner, -h, corner + kappa * K * d, -h));
                    pts.push(localPoint(tip, 0, tip, -K * h, tip, K * h));
                    pts.push(localPoint(corner, h, corner + kappa * K * d, h, corner, h));
                } else {
                    pts.push(localPoint(corner, -h, corner, -h, corner, -h));
                    pts.push(localPoint(tip, 0, tip, 0, tip, 0));
                    pts.push(localPoint(corner, h, corner, h, corner, h));
                }
                if (rc > 0) {
                    pts.push(localPoint(rc, h, rc, h, rc - K * rc, h));
                    pts.push(localPoint(0, 0, 0, K * h, 0, -K * h));
                } else {
                    pts.push(localPoint(0, h, 0, h, 0, h));
                }
                return pts;
            }

            function localPoint(s, v, ls, lv, rs, rv) {
                return {s: s, v: v, ls: ls, lv: lv, rs: rs, rv: rv};
            }

            function localX(s, strand, L, x1, k) {
                return x1 + (strand === 0 ? s : L - s) * k;
            }

            function mapLocal(pts, strand, L, x1, k, y) {
                var out = [];
                for (var i = 0; i < pts.length; i++) {
                    var p = pts[i];
                    out.push({x: localX(p.s, strand, L, x1, k), y: y + p.v,
                        lx: localX(p.ls, strand, L, x1, k), ly: y + p.lv,
                        rx: localX(p.rs, strand, L, x1, k), ry: y + p.rv});
                }
                return out;
            }

            // 두 가닥 끝 글자. 끝이 가까우면 글자 가운데 사이를 3mm로 벌린다
            function pushEndPair(list, xa, xb, y, above, textA, textB) {
                var minGap = 3;
                if (Math.abs(xa - xb) < minGap) {
                    var mid = (xa + xb) / 2;
                    var sign = xa <= xb ? 1 : -1;
                    xa = mid - sign * minGap / 2;
                    xb = mid + sign * minGap / 2;
                }
                list.push({text: textA, strand: 0, x: xa, y: y, above: above});
                list.push({text: textB, strand: 1, x: xb, y: y, above: above});
            }

            // 파선 정렬: 선 양 끝이 온전한 대시로 끝나게 대시·틈을 늘이거나 줄인다. 대시가 하나뿐이면 실선(null)
            function alignedDash(lengthPt, dash, gap) {
                var count = Math.round((lengthPt + gap) / (dash + gap));
                if (count < 2) return null;
                var scale = lengthPt / (count * dash + (count - 1) * gap);
                return [dash * scale, gap * scale];
            }

            // -------------------------------------------------------
            // 그리기
            // -------------------------------------------------------
            function drawHelix() {
                var lay = helixLayout(opt);
                var group = doc.activeLayer.groupItems.add();
                // 뒤에 만든 그룹이 위에 놓인다: 뒤 골격 → 염기쌍 → 앞 골격 → 끝 글자
                var backGroup = group.groupItems.add();
                backGroup.name = "Back strands";
                var pairGroup = group.groupItems.add();
                pairGroup.name = "Base pairs";
                var frontGroup = group.groupItems.add();
                frontGroup.name = "Front strands";
                var i, j, path;

                for (i = 0; i < lay.pieces.length; i++) {
                    var piece = lay.pieces[i];
                    path = buildHelixPath(piece.front ? frontGroup : backGroup, piece.outline);
                    strokeBlack(path);
                    path.filled = true;
                    if (piece.front) fillFront(path, lay.radius);
                    else path.fillColor = makeGray(opt.backK);
                }

                var letterPt = Math.max(4, Math.min(8, opt.baseThickMm * MM_TO_PT * 0.8));
                for (i = 0; i < lay.pairs.length; i++) {
                    var pair = lay.pairs[i];
                    if (pair.edgeOn) continue;   // 보는 방향과 나란해 선처럼 보이는 염기쌍은 앞 골격에 가려진다
                    var k = pair.rounded ? opt.gcK : opt.atK;
                    for (j = 0; j < 2; j++) {
                        path = buildHelixPath(pairGroup, pair.outlines[j]);
                        strokeBlack(path);
                        path.filled = true;
                        path.fillColor = makeGray(k);
                    }
                    for (j = 0; j < pair.bonds.length; j++) drawBond(pairGroup, pair.bonds[j]);
                    if (!opt.showLetters) continue;
                    for (j = 0; j < 2; j++) {
                        var letter = pair.letters[j];
                        if (letter.room * MM_TO_PT < letterPt * 0.9) continue;
                        placeText(pairGroup, letter.text, letter.x, letter.y, letterPt, k >= 60 ? 0 : 100, 0);
                    }
                }

                if (opt.showPrimes) {
                    var endGroup = group.groupItems.add();
                    endGroup.name = "Ends";
                    for (i = 0; i < lay.ends.length; i++) {
                        var end = lay.ends[i];
                        placeText(endGroup, end.text, end.x, end.y, 8, 100, end.above ? 1 : -1);
                    }
                }

                var gb = group.geometricBounds;
                moveItem(group, centerX - (gb[0] + gb[2]) / 2, centerY - (gb[1] + gb[3]) / 2);
                return group;
            }

            function toPage(x, y) {
                return [centerX + x * MM_TO_PT, centerY + y * MM_TO_PT];
            }

            function buildHelixPath(container, pts) {
                var path = container.pathItems.add();
                for (var i = 0; i < pts.length; i++) {
                    var q = pts[i];
                    var p = path.pathPoints.add();
                    p.anchor = toPage(q.x, q.y);
                    p.leftDirection = toPage(q.lx, q.ly);
                    p.rightDirection = toPage(q.rx, q.ry);
                    var smooth = (q.lx !== q.x || q.ly !== q.y) && (q.rx !== q.x || q.ry !== q.y);
                    p.pointType = smooth ? PointType.SMOOTH : PointType.CORNER;
                }
                path.closed = true;
                return path;
            }

            function strokeBlack(path) {
                path.stroked = true;
                path.strokeWidth = STROKE_PT;
                path.strokeColor = makeGray(100);
            }

            function drawBond(container, bond) {
                var path = container.pathItems.add();
                path.setEntirePath([toPage(bond[0], bond[1]), toPage(bond[2], bond[3])]);
                path.closed = false;
                path.filled = false;
                strokeBlack(path);
                // 1-1 파선을 결합 길이에 맞춘다
                var dash = alignedDash(Math.abs(bond[2] - bond[0]) * MM_TO_PT, 1, 1);
                if (dash !== null) path.strokeDashes = dash;
                return path;
            }

            // 앞면: 가로 그라디언트를 원통 폭(-R ~ R) 전체에 맞춘다. 반 바퀴가 안 되는 끝 조각도 같은 자리의 밝기가 된다.
            // 일러는 그라디언트의 각도·원점 대입을 무시하므로 읽어 온 값과의 차이만큼 채움만 돌리고·늘이고·옮긴다(AGENTS.md "Gradient Angle")
            function fillFront(path, R) {
                try {
                    var color = new GradientColor();
                    color.gradient = frontGradient();
                    path.fillColor = color;
                    path.rotate(0 - path.fillColor.angle, false, false, true, false, Transformation.CENTER);
                    var current = path.fillColor.length;
                    var want = 2 * R * MM_TO_PT;
                    if (current > 1e-6) {
                        path.resize(want / current * 100, want / current * 100, false, false, true, false, 100, Transformation.CENTER);
                    }
                    var origin = path.fillColor.origin;
                    path.translate(toPage(-R, 0)[0] - origin[0], 0, false, false, true, false);
                } catch (gradientError) {
                    path.fillColor = makeGray(opt.frontK);
                }
            }

            function frontGradientName() {
                return "DNA 나선 앞면 " + opt.frontK + "-" + opt.edgeK;
            }

            // 같은 이름(같은 K) 견본이 문서에 있으면 다시 쓴다
            function frontGradient() {
                var name = frontGradientName();
                var gradient = null;
                try { gradient = doc.gradients.getByName(name); } catch (findError) { gradient = null; }
                if (gradient !== null) return gradient;
                var stops = [[0, opt.edgeK], [40, opt.frontK], [100, opt.edgeK]];
                gradient = doc.gradients.add();
                gradient.name = name;
                gradient = doc.gradients.getByName(name);
                gradient.type = GradientType.LINEAR;
                while (gradient.gradientStops.length < stops.length) gradient.gradientStops.add();
                // 새 견본의 정지점은 0·100에 있다. 뒤에서부터 써야 앞 점이 뒤 점을 넘어가며 순서가 바뀌지 않는다
                var i;
                for (i = stops.length - 1; i >= 0; i--) gradient.gradientStops[i].rampPoint = stops[i][0];
                for (i = 0; i < stops.length; i++) gradient.gradientStops[i].color = makeGray(stops[i][1]);
                createdGradients.push({name: name, gradient: gradient});
                return gradient;
            }

            // 이번 실행에서 만든 견본 중 keep이 아닌 것을 지운다(미리보기에서 K를 바꿀 때 견본이 쌓이지 않게)
            function pruneGradients(keep) {
                var rest = [];
                for (var i = 0; i < createdGradients.length; i++) {
                    if (keep !== null && createdGradients[i].name === keep) {
                        rest.push(createdGradients[i]);
                        continue;
                    }
                    try { createdGradients[i].gradient.remove(); } catch (removeError) {}
                }
                createdGradients = rest;
            }

            // 글자 가운데를 (x, y)에 놓는다. side 1 = 글자 아래 끝을 y + 1mm에, -1 = 글자 위 끝을 y - 1mm에
            function placeText(container, text, x, y, sizePt, k, side) {
                var frame = container.textFrames.add();
                frame.contents = text;
                var attrs = frame.textRange.characterAttributes;
                attrs.size = sizePt;
                attrs.fillColor = makeGray(k);
                applyFontRule(frame);
                var target = toPage(x, y);
                var gb = frame.geometricBounds;
                var dy = target[1] - (gb[1] + gb[3]) / 2;
                if (side > 0) dy = target[1] + MM_TO_PT - gb[3];
                if (side < 0) dy = target[1] - MM_TO_PT - gb[1];
                frame.translate(target[0] - (gb[0] + gb[2]) / 2, dy);
                return frame;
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

            // 서체 규칙(07_문자/한글·영문 서체 적용.jsx와 동일): 한글·공백은 Spoqa, 영문·숫자·기호는 GSMediumB1(기준선 +0.5pt)
            function applyFontRule(frame) {
                var chars = frame.characters;
                for (var i = 0; i < chars.length; i++) {
                    var code = chars[i].contents.charCodeAt(0);
                    var korean = (code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E);
                    var space = (code === 32 || code === 160);
                    var attrs = chars[i].characterAttributes;
                    try {
                        attrs.textFont = (korean || space) ? korFont : engFont;
                        attrs.baselineShift = (korean || space) ? 0 : 0.5;
                    } catch (e) {}
                }
            }

            function findTextFont(names) {
                for (var i = 0; i < names.length; i++) {
                    try { return app.textFonts.getByName(names[i]); } catch (e) {}
                }
                return app.textFonts[0];
            }

            function moveItem(item, deltaX, deltaY) {
                if (item === null || (deltaX === 0 && deltaY === 0)) return;
                try { item.translate(deltaX, deltaY); } catch (e) {}
            }

            // -------------------------------------------------------
            // 미리보기 · 입력
            // -------------------------------------------------------
            function updatePreview() {
                removePreviewGroup();
                if (!previewEnabled || !readFields(false)) {
                    pruneGradients(null);
                    app.redraw();
                    return;
                }
                previewGroup = drawHelix();
                moveItem(previewGroup, opt.offsetXmm * MM_TO_PT, opt.offsetYmm * MM_TO_PT);
                previewGroup.name = "DNA Helix Preview";
                pruneGradients(frontGradientName());
                app.redraw();
            }

            function removePreviewGroup() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch (e) {}
                previewGroup = null;
            }

            function readFields(showAlert) {
                var cleaned = String(sequenceInput.text).toUpperCase().replace(/[^ATGC]/g, "");
                if (cleaned.length > MAX_SEQUENCE) {
                    if (showAlert) alert("염기서열은 A·T·G·C로 " + MAX_SEQUENCE + "개 이하로 입력해주세요.");
                    return false;
                }
                var next = {};
                for (var key in fields) {
                    if (!fields.hasOwnProperty(key)) continue;
                    var field = fields[key];
                    if (key === "heightMm" && lockCheck.value) continue;
                    var value = parseNumber(field.input.text);
                    if (value === null || value < field.minimum || value > field.maximum) {
                        if (showAlert) alert(field.name + "은(는) " + field.minimum + "부터 " + field.maximum + " 사이로 입력해주세요.");
                        return false;
                    }
                    next[key] = value;
                }
                next.basePairs = Math.round(next.basePairs);
                next.seed = Math.round(next.seed);
                next.sequence = cleaned;
                next.lockRatio = lockCheck.value;
                next.showLetters = lettersCheck.value;
                next.showHBonds = hbondCheck.value;
                next.countHBonds = countCheck.value;
                next.showPrimes = primeCheck.value;
                next.heightMm = next.lockRatio ? helixHeight(next) : next.heightMm;
                var problem = helixProblem(next);
                if (problem !== null) {
                    if (showAlert) alert(problem);
                    return false;
                }
                opt = next;
                syncDependentControls();
                return true;
            }

            // 높이 자동이면 높이 칸에 계산값을 보이고 잠근다. 시드는 서열이 비었을 때만, 결합 수는 수소 결합을 그릴 때만 쓴다
            function syncDependentControls() {
                var heightField = fields.heightMm;
                if (lockCheck.value) {
                    var height = Math.round(helixHeight(opt) * 100) / 100;
                    heightField.input.text = formatValue(height);
                    heightField.syncing = true;
                    heightField.slider.value = clampField(heightField, height);
                    heightField.syncing = false;
                }
                heightField.row.enabled = !lockCheck.value;
                fields.seed.row.enabled = (opt.sequence === "");
                countCheck.enabled = hbondCheck.value;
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

            // 라벨 | 입력창 | 스크롤바 | R. 단위·설명은 툴팁
            function addNumberRow(parent, key, labelText, tip) {
                var spec = specs[key];
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                var label = row.add("statictext", undefined, labelText);
                label.preferredSize.width = 64;
                label.helpTip = tip;
                var input = row.add("edittext", undefined, formatValue(opt[key]));
                input.characters = 4;
                input.preferredSize.width = 46;
                input.justify = "center";
                input.helpTip = tip;
                var slider = row.add("scrollbar", undefined, Math.max(spec[0], Math.min(spec[1], opt[key])), spec[0], spec[1]);
                slider.stepdelta = spec[2];
                slider.jumpdelta = spec[2] * 10;
                slider.preferredSize.width = 118;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";

                var field = {name: labelText, row: row, input: input, slider: slider, step: spec[2],
                    minimum: spec[0], maximum: spec[1], syncing: false};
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
                // 입력창에 처음 값을 친 것과 같은 경로로 되돌린다
                reset.onClick = function() {
                    input.text = formatValue(INITIAL[key]);
                    input.onChange();
                };
                fields[key] = field;
                return field;
            }

            // 값이 바뀌었을 때 할 일은 필드마다 다르다. 지정이 없으면 미리보기만 다시 그린다.
            function commitField(field) {
                if (field.onCommit) field.onCommit();
                else updatePreview();
            }

            // 위치 필드는 모형을 다시 만들지 않고 미리보기만 옮긴다
            function bindOffsetField(field, isX) {
                field.onCommit = function() {
                    var value = parseNumber(field.input.text);
                    if (value === null) return;
                    value = clampField(field, value);
                    var delta = (value - (isX ? opt.offsetXmm : opt.offsetYmm)) * MM_TO_PT;
                    if (isX) opt.offsetXmm = value;
                    else opt.offsetYmm = value;
                    if (delta === 0 || previewGroup === null) return;
                    moveItem(previewGroup, isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                };
            }

            function clampField(field, value) {
                if (value < field.minimum) value = field.minimum;
                if (value > field.maximum) value = field.maximum;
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
            return null;
        }
        return api;
    }
})();
