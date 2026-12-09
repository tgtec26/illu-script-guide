// 실험 기구.jsx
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

// 실험 기구: 비커·삼각 플라스크·시험관·눈금실린더·주사기·온도계를 그린다.
//   - 축에 나란한 사각형을 선택하고 실행하면 그 자리·크기에 그리고 확인할 때 사각형을 지운다.
//     선택이 없으면 화면 가운데에 종류별 기본 크기로 그린다. 크기는 다이얼로그에서 고칠 수 있다.
//   - 기구 윤곽은 꼭짓점마다 모서리 반지름을 준 꺾은선을 베지어 원호로 둥글린 것이다 (시험관 바닥은 반원).
//   - 액체: 기구 안쪽을 바닥부터 높이(%)까지 채운 면(선 없음, 이름 '액체')과 수면 선. 온도계는 액주 높이, 주사기는 피스톤 위치.
//     주사기 속 공간은 선·면 없는 닫힌 패스 '기체'로 남긴다. 둘 다 입자 상태 모형(입자 상태 모형)으로 채울 수 있다.
//   - 삼각 플라스크는 주둥이(목) 너비(mm)를 전체 너비와 따로 정한다(기본 전체 너비의 32%). 너비·높이처럼 선택한 사각형 크기에서 오므로 저장하지 않는다.
//   - 눈금: 안쪽 왼쪽 벽을 따라 짧은 선 (5칸마다 길게). 온도계는 관 오른쪽 바깥.
// 유리 선(기구 윤곽, 유리 두께가 있으면 두 겹 선의 테두리)·수면 선·눈금 선은 굵기(pt)를 따로 정한다. 기본 0.3pt 검정. 결과는 그룹 하나.

(function() {
    if (app.documents.length === 0) {
        alert("문서를 열어주세요.");
        return;
    }

    var PREF_KEY = "ObjectLabGlassware/settings";
    var MM = 2.834645669;
    var LINE_WIDTH_PT = 0.3;
    // 유리 양 끝 알: 유리 두께의 몇 배
    var RIM_SCALE = 1.25;
    var FLATTEN_STEPS = 12;
    // 종류: 이름, 기본 크기(mm), 액체 행 이름
    var KINDS = [
        {name: "비커", size: [30, 34], level: "액체 높이"},
        {name: "삼각 플라스크", size: [30, 40], level: "액체 높이"},
        {name: "시험관", size: [10, 50], level: "액체 높이"},
        {name: "눈금실린더", size: [14, 60], level: "액체 높이"},
        {name: "주사기", size: [18, 60], level: "피스톤 위치"},
        {name: "온도계", size: [7, 60], level: "액주 높이"}
    ];
    var LABEL_WIDTH = 100;
    var RESET_BUTTON_WIDTH = 34;
    // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
    var SLIDER_WIDTH = 196;
    var POSITION_LIMIT_MM = 50;
    var SIZE_RANGE = [3, 300];
    var NECK_RANGE = [2, 300];
    var FLASK_NECK_RATIO = 0.32;
    var FLASK_RIM_RATIO = 0.03;
    var LEVEL_RANGE = [0, 100];
    var K_RANGE = [0, 100];
    var TICK_RANGE = [2, 50];
    var GLASS_RANGE = [0, 5];
    var LINE_WEIGHT_RANGE = [0.1, 3];

    var doc = app.activeDocument;
    var rect = getSelectedRectangle(doc.selection);
    var rectWasHidden = rect !== null ? rect.hidden : false;
    var center;
    if (rect !== null) {
        var rb = rect.geometricBounds;
        center = [(rb[0] + rb[2]) / 2, (rb[1] + rb[3]) / 2];
    } else {
        center = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
    }

    // 옵션 (크기는 선택한 사각형이나 종류별 기본값에서 오므로 저장하지 않는다)
    var kind = 0;
    var liquidOn = true;
    var levelPct = 50;
    var liquidK = 20;
    var ticksOn = false;
    var tickCount = 10;
    var glassMm = 0;
    var glassLinePt = LINE_WIDTH_PT;     // 유리(기구 윤곽) 선 굵기
    var surfaceLinePt = LINE_WIDTH_PT;   // 수면 선 굵기
    var tickLinePt = LINE_WIDTH_PT;      // 눈금 선 굵기
    var offsetXmm = 0;
    var offsetYmm = 0;
    var previewEnabled = true;
    // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다 (너비·높이는 선택한 사각형이나 종류별 기본 크기)
    var DEFAULTS = {levelPct: levelPct, liquidK: liquidK, tickCount: tickCount, glassMm: glassMm, glassLinePt: glassLinePt, surfaceLinePt: surfaceLinePt, tickLinePt: tickLinePt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
    readSettings();
    var widthMm, heightMm, neckMm;
    resetSize();
    var RECT_SIZE = rect !== null ? [widthMm, heightMm] : null;
    neckMm = defaultNeckMm();

    var previewGroup = null;

    // -------------------------------------------------------
    // 다이얼로그
    // -------------------------------------------------------
    var dlg = new Window("dialog", "실험 기구");
    dlg.orientation = "column";
    dlg.alignChildren = "fill";
    dlg.spacing = 6;
    dlg.margins = 12;

    var kindPanel = addPanel(dlg, "기구");
    var kindRow = kindPanel.add("group");
    kindRow.alignChildren = ["left", "center"];
    kindRow.add("statictext", undefined, "종류:").preferredSize.width = LABEL_WIDTH;
    var kindList = kindRow.add("dropdownlist", undefined, []);
    for (var k = 0; k < KINDS.length; k++) kindList.add("item", KINDS[k].name);
    kindList.preferredSize.width = 160;
    var widthRow = addValueRow(kindPanel, "너비", "mm", widthMm, SIZE_RANGE[0], SIZE_RANGE[1], 0.5, 1);
    var heightRow = addValueRow(kindPanel, "높이", "mm", heightMm, SIZE_RANGE[0], SIZE_RANGE[1], 0.5, 1);
    var neckRow = addValueRow(kindPanel, "주둥이 너비", "mm", neckMm, NECK_RANGE[0], NECK_RANGE[1], 0.1, 1);
    neckRow.input.helpTip = "삼각 플라스크 주둥이(목) 너비. 전체 너비와 따로 정하며 전체 너비의 94%까지. 다른 기구에서는 쓰지 않는다";
    var glassRow = addValueRow(kindPanel, "유리 두께", "mm", glassMm, GLASS_RANGE[0], GLASS_RANGE[1], 0.1, 1);
    glassRow.input.helpTip = "0이면 한 줄 선, 올리면 흰 안쪽의 두 겹 유리(바깥쪽으로 두꺼워지고 열린 끝은 둥글게 조금 더 두껍다). 받침·날개·피스톤은 그대로";
    var glassLineRow = addValueRow(kindPanel, "유리 선", "pt", glassLinePt, LINE_WEIGHT_RANGE[0], LINE_WEIGHT_RANGE[1], 0.05, 2);
    glassLineRow.input.helpTip = "기구 윤곽 선 굵기. 유리 두께가 있으면 두 겹 선의 검정 테두리 굵기";

    var liquidPanel = addPanel(dlg, "액체");
    var liquidCheck = liquidPanel.add("checkbox", undefined, "액체 넣기");
    var levelRow = addValueRow(liquidPanel, KINDS[kind].level, "%", levelPct, LEVEL_RANGE[0], LEVEL_RANGE[1], 1, 0);
    var kRow = addValueRow(liquidPanel, "액체 색", "K", liquidK, K_RANGE[0], K_RANGE[1], 10, 0);
    var surfaceLineRow = addValueRow(liquidPanel, "수면 선", "pt", surfaceLinePt, LINE_WEIGHT_RANGE[0], LINE_WEIGHT_RANGE[1], 0.05, 2);
    surfaceLineRow.input.helpTip = "액체 윗면 선 굵기";

    var tickPanel = addPanel(dlg, "눈금");
    var tickCheck = tickPanel.add("checkbox", undefined, "눈금 넣기 (5칸마다 길게)");
    var tickRow = addValueRow(tickPanel, "칸 수", "", tickCount, TICK_RANGE[0], TICK_RANGE[1], 1, 0);
    var tickLineRow = addValueRow(tickPanel, "눈금 선", "pt", tickLinePt, LINE_WEIGHT_RANGE[0], LINE_WEIGHT_RANGE[1], 0.05, 2);
    tickLineRow.input.helpTip = "눈금 선 굵기";

    var positionPanel = addPanel(dlg, "위치");
    var offsetXRow = addValueRow(positionPanel, "가로", "mm", offsetXmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.1, 1);
    var offsetYRow = addValueRow(positionPanel, "세로", "mm", offsetYmm, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.1, 1);

    var footer = dlg.add("group");
    var previewCheck = footer.add("checkbox", undefined, "미리보기");
    previewCheck.value = previewEnabled;
    var footerSpacer = footer.add("group");
    footerSpacer.alignment = ["fill", "center"];
    // 입력칸에서 엔터를 쳐도 실행되지 않도록 기본 버튼을 두지 않는다
    var okButton = footer.add("button", undefined, "확인");
    try { dlg.defaultElement = null; } catch (defaultError) {}
    footer.add("button", undefined, "취소", {name: "cancel"});

    kindList.selection = kind;
    liquidCheck.value = liquidOn;
    tickCheck.value = ticksOn;
    syncEnabled();

    // 종류를 바꾸면 선택한 사각형이 없을 때만 기본 크기로 돌린다
    kindList.onChange = function() {
        if (!kindList.selection) return;
        kind = kindList.selection.index;
        if (rect === null) {
            resetSize();
            setRowValue(widthRow, widthMm);
            setRowValue(heightRow, heightMm);
        }
        neckMm = defaultNeckMm();
        setRowValue(neckRow, neckMm);
        levelRow.label.text = KINDS[kind].level + " (%):";
        syncEnabled();
        updatePreview();
    };
    liquidCheck.onClick = function() { liquidOn = liquidCheck.value; syncEnabled(); updatePreview(); };
    tickCheck.onClick = function() { ticksOn = tickCheck.value; syncEnabled(); updatePreview(); };
    bindValueRow(widthRow, function() { return widthMm; }, function(v) { widthMm = v; }, function() { return RECT_SIZE !== null ? RECT_SIZE[0] : KINDS[kind].size[0]; });
    bindValueRow(heightRow, function() { return heightMm; }, function(v) { heightMm = v; }, function() { return RECT_SIZE !== null ? RECT_SIZE[1] : KINDS[kind].size[1]; });
    bindValueRow(neckRow, function() { return neckMm; }, function(v) { neckMm = v; }, defaultNeckMm);
    bindValueRow(glassRow, function() { return glassMm; }, function(v) { glassMm = v; }, function() { return DEFAULTS.glassMm; });
    bindValueRow(glassLineRow, function() { return glassLinePt; }, function(v) { glassLinePt = v; }, function() { return DEFAULTS.glassLinePt; });
    bindValueRow(levelRow, function() { return levelPct; }, function(v) { levelPct = v; }, function() { return DEFAULTS.levelPct; });
    bindValueRow(kRow, function() { return liquidK; }, function(v) { liquidK = v; }, function() { return DEFAULTS.liquidK; });
    bindValueRow(surfaceLineRow, function() { return surfaceLinePt; }, function(v) { surfaceLinePt = v; }, function() { return DEFAULTS.surfaceLinePt; });
    bindValueRow(tickRow, function() { return tickCount; }, function(v) { tickCount = v; }, function() { return DEFAULTS.tickCount; });
    bindValueRow(tickLineRow, function() { return tickLinePt; }, function(v) { tickLinePt = v; }, function() { return DEFAULTS.tickLinePt; });
    bindPositionRow(offsetXRow, function() { return offsetXmm; }, function(v) { offsetXmm = v; }, true, function() { return DEFAULTS.offsetXmm; });
    bindPositionRow(offsetYRow, function() { return offsetYmm; }, function(v) { offsetYmm = v; }, false, function() { return DEFAULTS.offsetYmm; });
    previewCheck.onClick = function() {
        previewEnabled = previewCheck.value;
        updatePreview();
    };
    okButton.onClick = function() {
        if (previewGroup === null) {
            if (rect !== null) rect.hidden = true;
            buildPreview();
        }
        if (rect !== null) {
            try { rect.remove(); } catch (removeError) {}
        }
        saveSettings();
        doc.selection = null;
        try { previewGroup.selected = true; } catch (selectError) {}
        dlg.close(1);
    };

    doc.selection = null;
    updatePreview();

    if (typeof bindTabOrder === "function") bindTabOrder(dlg);
    if (dlg.show() !== 1) {
        clearPreview();
        if (rect !== null) {
            rect.hidden = rectWasHidden;
            rect.selected = true;
        }
    }
    app.redraw();

    // 삼각 플라스크 주둥이 기본 너비: 지금 전체 너비(선택한 사각형 또는 종류별 기본 크기)의 32%
    function defaultNeckMm() {
        var w = RECT_SIZE !== null ? RECT_SIZE[0] : KINDS[kind].size[0];
        return Math.round(w * FLASK_NECK_RATIO * 10) / 10;
    }

    // 그릴 주둥이 너비(pt): 입구 테두리(양쪽 너비 3%)가 상자 밖으로 나가지 않게 전체 너비의 94%까지, 아래로는 2mm까지
    function flaskNeckPt() {
        return Math.min(Math.max(neckMm, NECK_RANGE[0]), widthMm * (1 - 2 * FLASK_RIM_RATIO)) * MM;
    }

    function resetSize() {
        if (rect !== null) {
            var b = rect.geometricBounds;
            widthMm = Math.round((b[2] - b[0]) / MM * 10) / 10;
            heightMm = Math.round((b[1] - b[3]) / MM * 10) / 10;
        } else {
            widthMm = KINDS[kind].size[0];
            heightMm = KINDS[kind].size[1];
        }
    }

    // 액체 색은 온도계(액주)에도 쓴다. 액체를 끄면 높이·색을 잠근다. 칸 수는 눈금을 켰을 때만
    function syncEnabled() {
        setRowEnabled(neckRow, kind === 1);
        setRowEnabled(levelRow, liquidOn || kind === 4);
        setRowEnabled(kRow, liquidOn);
        setRowEnabled(surfaceLineRow, liquidOn && kind !== 4);
        setRowEnabled(tickRow, ticksOn);
        setRowEnabled(tickLineRow, ticksOn);
        liquidCheck.text = kind === 4 ? "액체 넣기 (주사기는 피스톤만 움직임)" : "액체 넣기";
    }

    function setRowEnabled(controls, enabled) {
        controls.input.enabled = enabled;
        controls.slider.enabled = enabled;
        controls.reset.enabled = enabled;
    }

    // -------------------------------------------------------
    // 미리보기
    // -------------------------------------------------------
    function updatePreview() {
        clearPreview();
        if (previewEnabled) {
            if (rect !== null) rect.hidden = true;
            buildPreview();
        } else if (rect !== null) {
            rect.hidden = rectWasHidden;
        }
        app.redraw();
    }

    function buildPreview() {
        var w = widthMm * MM;
        var h = heightMm * MM;
        var box = {left: center[0] - w / 2, top: center[1] + h / 2, width: w, height: h};
        var g = glassware(kind, box, levelPct / 100, glassMm * MM, kind === 1 ? flaskNeckPt() : undefined);
        var black = makeGray(100);
        var container = rect !== null ? rect.parent : findEditableLayer();
        previewGroup = container.groupItems.add();
        previewGroup.name = KINDS[kind].name;
        if (rect !== null) previewGroup.move(rect, ElementPlacement.PLACEBEFORE);

        // 아래부터: 액체(면) → 윤곽 → 부품(면 있는 것) → 수면·눈금
        if (liquidOn && kind !== 4) {
            var liquid = clipBelow(g.interior, g.levelY);
            if (liquid.length >= 3) {
                var liquidPath = previewGroup.pathItems.add();
                liquidPath.setEntirePath(liquid);
                liquidPath.closed = true;
                liquidPath.name = "액체";
                liquidPath.stroked = false;
                liquidPath.filled = true;
                liquidPath.fillColor = makeGray(liquidK);
                var surface = spanAt(g.interior, g.levelY);
                if (surface !== null && g.levelY < g.interiorTop - 0.01) {
                    strokeLine(previewGroup, [[surface[0], g.levelY], [surface[1], g.levelY]], black, surfaceLinePt);
                }
            }
        }
        for (var i = 0; i < g.outlines.length; i++) {
            if (g.outlines[i].glass > 0) {
                drawGlassWall(previewGroup, g.outlines[i].points, g.outlines[i].glass, g.outlines[i].closed, g.outlines[i].noRims, glassLinePt);
                continue;
            }
            var outline = drawBezier(previewGroup, g.outlines[i].points, g.outlines[i].closed);
            outline.stroked = true;
            outline.strokeColor = black;
            outline.strokeWidth = glassLinePt;
            outline.filled = g.outlines[i].fill !== undefined;
            if (outline.filled) outline.fillColor = g.outlines[i].fill === "liquid" ? makeGray(liquidK) : makeGray(g.outlines[i].fill);
        }
        for (var f = 0; f < g.fills.length; f++) {
            // 온도계 액주: 선 없는 면
            var column = drawBezier(previewGroup, g.fills[f], true);
            column.stroked = false;
            column.filled = true;
            column.fillColor = makeGray(liquidOn ? liquidK : 0);
        }
        if (g.gas) {
            var gas = previewGroup.pathItems.add();
            gas.setEntirePath(g.gas);
            gas.closed = true;
            gas.name = "기체";
            gas.stroked = false;
            gas.filled = false;
        }
        if (ticksOn) {
            var ticks = tickLines(g, tickCount);
            for (var t = 0; t < ticks.length; t++) strokeLine(previewGroup, ticks[t], black, tickLinePt);
        }
        if (offsetXmm !== 0 || offsetYmm !== 0) previewGroup.translate(offsetXmm * MM, offsetYmm * MM);
    }

    function clearPreview() {
        if (previewGroup === null) return;
        try { previewGroup.remove(); } catch (e) {}
        previewGroup = null;
    }

    function movePreview(deltaX, deltaY) {
        if (previewGroup === null || (deltaX === 0 && deltaY === 0)) return;
        try { previewGroup.translate(deltaX, deltaY); } catch (e) {}
    }

    // -------------------------------------------------------
    // 기구 모양 (순수 계산)
    // -------------------------------------------------------
    // 돌려주는 것: outlines [{points(베지어 점), closed, fill?, glass?}], fills [베지어 점 목록], interior(안쪽 다각형),
    // interiorBottom/Top, levelY, tickSide("inside" | "outside"), tickX(y)→눈금 시작 x, gas(다각형 또는 null).
    // glass: 0보다 크면 유리 벽(열린 벽, 온도계 관·구부) 윤곽은 안쪽 벽에서 두께 절반 바깥의 유리 가운데 선이고
    // glass에 두께가 들어간다. 받침·날개·피스톤은 그대로 한 줄 선이다. 안쪽(액체·눈금)은 두께와 관계없다
    function glassware(kindIndex, box, level, glass, neckWidth) {
        var L = box.left;
        var T = box.top;
        var W = box.width;
        var H = box.height;
        var R = L + W;
        var B = T - H;
        var cx = L + W / 2;
        var result = {outlines: [], fills: [], gas: null, tickSide: "inside"};
        var wall;

        if (kindIndex === 0) {
            // 비커: 왼쪽 위 부리, 바닥 모서리만 둥글게
            var lip = W * 0.06;
            var r0 = Math.min(W * 0.08, H * 0.2);
            wall = [v(L - lip, T + lip * 0.3, 0), v(L, T - lip, lip * 0.8), v(L, B, r0), v(R, B, r0), v(R, T, 0)];
            result.outlines.push(wallOutline(wall, glass));
            result.interior = flattenBezier(roundPolyline(wall.slice(1), false));
        } else if (kindIndex === 1) {
            // 삼각 플라스크: 목(너비 neckWidth, 없으면 전체 너비의 32%, 높이 28%) + 사다리꼴 몸통
            var neck = neckWidth === undefined ? W * 0.32 : neckWidth;
            var neckH = H * 0.28;
            var rim = W * 0.03;
            var r1 = W * 0.07;
            wall = [v(cx - neck / 2 - rim, T, 0), v(cx - neck / 2, T - rim, 0), v(cx - neck / 2, T - neckH, W * 0.04),
                v(L, B, r1), v(R, B, r1), v(cx + neck / 2, T - neckH, W * 0.04), v(cx + neck / 2, T - rim, 0),
                v(cx + neck / 2 + rim, T, 0)];
            result.outlines.push(wallOutline(wall, glass));
            result.interior = flattenBezier(roundPolyline(wall.slice(1, wall.length - 1), false));
        } else if (kindIndex === 2) {
            // 시험관: 바닥 두 모서리 반지름이 반너비라 반원이 된다
            wall = [v(L, T, 0), v(L, B, W / 2), v(R, B, W / 2), v(R, T, 0)];
            result.outlines.push(wallOutline(wall, glass));
            result.interior = flattenBezier(roundPolyline(wall, false));
        } else if (kindIndex === 3) {
            // 눈금실린더: 받침(너비 전체, 높이 5%) 위에 너비 50% 관, 왼쪽 위 부리
            var footH = H * 0.05;
            var tubeW = W * 0.5;
            var tl = cx - tubeW / 2;
            var tr = cx + tubeW / 2;
            var spout = tubeW * 0.12;
            wall = [v(tl - spout, T + spout * 0.3, 0), v(tl, T - spout, spout * 0.8), v(tl, B + footH, 0),
                v(tr, B + footH, 0), v(tr, T, 0)];
            result.outlines.push(wallOutline(wall, glass));
            var foot = [v(L + W * 0.05, B + footH, 0), v(L, B, 0), v(R, B, 0), v(R - W * 0.05, B + footH, 0)];
            result.outlines.push({points: roundPolyline(foot, true), closed: true, fill: 0});
            result.interior = flattenBezier(roundPolyline(wall.slice(1), false));
        } else if (kindIndex === 4) {
            // 주사기: 끝이 막힌 노즐 + 통(너비 50%, 높이 70%) + 손잡이 날개 + 피스톤·막대·누름판
            var barrelW = W * 0.5;
            var bl = cx - barrelW / 2;
            var br = cx + barrelW / 2;
            var nozzleW = W * 0.12;
            var nozzleH = H * 0.08;
            var barrelBottom = B + nozzleH;
            var barrelTop = barrelBottom + H * 0.7;
            wall = [v(bl, barrelTop, 0), v(bl, barrelBottom, 0), v(cx - nozzleW / 2, barrelBottom, 0),
                v(cx - nozzleW / 2, B, 0), v(cx + nozzleW / 2, B, 0), v(cx + nozzleW / 2, barrelBottom, 0),
                v(br, barrelBottom, 0), v(br, barrelTop, 0)];
            // 통 위 끝은 날개가 덮으므로 끝 알을 달지 않는다
            result.outlines.push(wallOutline(wall, glass, true));
            var flangeW = W * 0.22;
            var flangeH = H * 0.015;
            result.outlines.push({points: roundPolyline(rectVertices(bl - flangeW, barrelTop + flangeH, flangeW, flangeH), true), closed: true, fill: 0});
            result.outlines.push({points: roundPolyline(rectVertices(br, barrelTop + flangeH, flangeW, flangeH), true), closed: true, fill: 0});
            // 피스톤 아래면: 통 바닥 위 5% ~ 통 꼭대기 아래 머리 두께만큼
            var headH = H * 0.05;
            var lowest = barrelBottom + H * 0.02;
            var highest = barrelTop - headH;
            var pistonBottom = lowest + (highest - lowest) * level;
            var rodW = W * 0.12;
            var plateY = T;
            var plateH = H * 0.025;
            result.outlines.push({points: roundPolyline(rectVertices(cx - rodW / 2, plateY - plateH, rodW, plateY - plateH - pistonBottom - headH), true), closed: true, fill: 0});
            result.outlines.push({points: roundPolyline(rectVertices(bl, pistonBottom + headH, barrelW, headH), true), closed: true, fill: 30});
            result.outlines.push({points: roundPolyline(rectVertices(cx - W * 0.35, plateY, W * 0.7, plateH), true), closed: true, fill: 0});
            result.gas = [[bl, barrelBottom], [br, barrelBottom], [br, pistonBottom], [bl, pistonBottom]];
            result.interior = [[bl, barrelBottom], [br, barrelBottom], [br, barrelTop], [bl, barrelTop]];
        } else {
            // 온도계: 위가 둥근 관 + 아래 구부(지름 관의 1.9배). 액주는 구부에서 높이(%)까지
            var tubeWidth = W * 0.55;
            var bulbR = Math.min(W / 2, tubeWidth * 0.95);
            var bulbCy = B + bulbR;
            var half = tubeWidth / 2;
            var joinY = bulbCy + Math.sqrt(bulbR * bulbR - half * half);
            var alpha = Math.asin(half / bulbR);     // 연결점이 세로축에서 벌어진 각
            // 유리가 있으면 관과 구부를 두께 절반만큼 키운 가운데 선을 쓴다 (구부 중심·관 꼭대기 원 중심은 그대로)
            var gh = (glass || 0) / 2;
            var oh = half + gh, oR = bulbR + gh;
            var oJoin = bulbCy + Math.sqrt(oR * oR - oh * oh);
            var oAlpha = Math.asin(oh / oR);
            var tubeTop = T - half + oh;
            var tube = roundPolyline([v(cx + oh, oJoin, 0), v(cx + oh, tubeTop, oh), v(cx - oh, tubeTop, oh), v(cx - oh, oJoin, 0)], false);
            // 왼쪽 연결점에서 구부 둘레를 돌아 오른쪽 연결점으로 (반시계, 아래를 지난다)
            var arc = arcPoints(cx, bulbCy, oR, Math.PI / 2 + oAlpha, Math.PI * 2.5 - oAlpha);
            var bulbOutline = {points: closeLoop(joinBezier(tube, arc)), closed: true, fill: 0};
            if (gh > 0) bulbOutline.glass = glass;
            result.outlines.push(bulbOutline);
            var colW = tubeWidth * 0.36;
            var bottomY = joinY;
            var topY = T - half - tubeWidth * 0.1;
            var colTop = bottomY + (topY - bottomY) * level;
            result.fills.push(arcPoints(cx, bulbCy, bulbR * 0.72, 0, Math.PI * 2));
            result.fills.push(roundPolyline(rectVertices(cx - colW / 2, colTop, colW, colTop - (bulbCy)), true));
            result.interior = [[cx - half, joinY], [cx + half, joinY], [cx + half, T - half], [cx - half, T - half]];
            result.tickSide = "outside";
            result.tickX = cx + half + (glass || 0);
        }

        var ys = [];
        for (var i = 0; i < result.interior.length; i++) ys.push(result.interior[i][1]);
        result.interiorBottom = Math.min.apply(null, ys);
        result.interiorTop = Math.max.apply(null, ys);
        result.levelY = result.interiorBottom + (result.interiorTop - result.interiorBottom) * level;
        return result;
    }

    // 열린 벽 윤곽. 유리가 있으면 벽을 바깥쪽(진행 방향 오른쪽)으로 두께 절반만큼 옮긴 가운데 선. noRims면 양 끝 알 없음
    function wallOutline(wall, glass, noRims) {
        if (!(glass > 0)) return {points: roundPolyline(wall, false), closed: false};
        var outline = {points: roundPolyline(offsetWall(wall, glass / 2), false), closed: false, glass: glass};
        if (noRims) outline.noRims = true;
        return outline;
    }

    // 꺾은선 꼭짓점을 진행 방향 오른쪽으로 d만큼 평행 이동 (가운데 꼭짓점은 두 변 법선의 이등분선 방향으로 d / cos).
    // 왼쪽으로 꺾이는 꼭짓점(바깥으로 볼록)은 둥글기 반지름을 d만큼 키우고, 오른쪽으로 꺾이면 줄인다
    function offsetWall(vertices, d) {
        var n = vertices.length;
        var out = [];
        function normal(a, b) {
            var dx = b.x - a.x, dy = b.y - a.y, length = Math.sqrt(dx * dx + dy * dy);
            return {x: dy / length, y: -dx / length, ex: dx / length, ey: dy / length};
        }
        for (var i = 0; i < n; i++) {
            var cur = vertices[i];
            var n1 = i > 0 ? normal(vertices[i - 1], cur) : null;
            var n2 = i < n - 1 ? normal(cur, vertices[i + 1]) : null;
            var mx, my, r = cur.r;
            if (n1 === null || n2 === null) {
                var only = n1 || n2;
                mx = only.x * d;
                my = only.y * d;
            } else {
                var bx = n1.x + n2.x, by = n1.y + n2.y;
                var bl = Math.sqrt(bx * bx + by * by);
                var cos = bl > 1e-9 ? (bx / bl * n1.x + by / bl * n1.y) : 1;
                mx = bl > 1e-9 ? bx / bl * d / cos : n1.x * d;
                my = bl > 1e-9 ? by / bl * d / cos : n1.y * d;
                var turn = n1.ex * n2.ey - n1.ey * n2.ex;
                if (r > 0) r = turn > 0 ? r + d : Math.max(0, r - d);
            }
            out.push(v(cur.x + mx, cur.y + my, r));
        }
        return out;
    }

    function v(x, y, r) {
        return {x: x, y: y, r: r};
    }

    // 왼쪽 위 (x, top)에서 너비 w·높이 h인 사각형 꼭짓점 (모서리 없음)
    function rectVertices(x, top, w, h) {
        return [v(x, top, 0), v(x, top - h, 0), v(x + w, top - h, 0), v(x + w, top, 0)];
    }

    // 꼭짓점마다 반지름 r만큼 원호로 둥글린 꺾은선 → 베지어 점 [{anchor, left, right}].
    // r은 꼭짓점에서 원호가 시작하는 거리(접선 길이)로, 이웃 변 길이의 절반을 넘지 않게 줄인다
    function roundPolyline(vertices, closed) {
        var points = [];
        var n = vertices.length;
        for (var i = 0; i < n; i++) {
            var cur = vertices[i];
            var hasPrev = closed || i > 0;
            var hasNext = closed || i < n - 1;
            if (cur.r <= 0 || !hasPrev || !hasNext) {
                points.push(bezierCorner(cur.x, cur.y));
                continue;
            }
            var prev = vertices[(i - 1 + n) % n];
            var next = vertices[(i + 1) % n];
            var d1 = unit(prev.x - cur.x, prev.y - cur.y);
            var d2 = unit(next.x - cur.x, next.y - cur.y);
            var t = Math.min(cur.r, d1.length / 2, d2.length / 2);
            // 꺾이는 각 φ: 접선 길이 t인 원호의 반지름 t / tan(φ/2), 손잡이 길이 4/3·tan(φ/4)·반지름
            var cosInner = d1.x * d2.x + d1.y * d2.y;
            var turn = Math.PI - Math.acos(Math.max(-1, Math.min(1, cosInner)));
            if (turn < 1e-6) {
                points.push(bezierCorner(cur.x, cur.y));
                continue;
            }
            var radius = t / Math.tan(turn / 2);
            var handle = 4 / 3 * Math.tan(turn / 4) * radius;
            var a = [cur.x + d1.x * t, cur.y + d1.y * t];
            var b = [cur.x + d2.x * t, cur.y + d2.y * t];
            points.push({anchor: a, left: a, right: [a[0] - d1.x * handle, a[1] - d1.y * handle]});
            points.push({anchor: b, left: [b[0] - d2.x * handle, b[1] - d2.y * handle], right: b});
        }
        return points;
    }

    function bezierCorner(x, y) {
        return {anchor: [x, y], left: [x, y], right: [x, y]};
    }

    function unit(x, y) {
        var length = Math.sqrt(x * x + y * y);
        return length > 0 ? {x: x / length, y: y / length, length: length} : {x: 0, y: 0, length: 0};
    }

    // 중심 (cx, cy), 반지름 r인 원호를 from → to(라디안, 반시계)로 90° 이하 조각마다 베지어 하나
    function arcPoints(cx, cy, r, from, to) {
        var sweep = to - from;
        var pieces = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2) - 1e-9));
        var step = sweep / pieces;
        var handle = 4 / 3 * Math.tan(step / 4) * r;
        var points = [];
        for (var i = 0; i <= pieces; i++) {
            var angle = from + step * i;
            var p = [cx + r * Math.cos(angle), cy + r * Math.sin(angle)];
            var tangent = [-Math.sin(angle) * handle, Math.cos(angle) * handle];
            points.push({
                anchor: p,
                left: i === 0 ? p : [p[0] - tangent[0], p[1] - tangent[1]],
                right: i === pieces ? p : [p[0] + tangent[0], p[1] + tangent[1]]
            });
        }
        return points;
    }

    // 앞 목록의 끝점과 뒤 목록의 첫 점이 같으면 하나로 합친다 (앞 점의 왼쪽 손잡이, 뒤 점의 오른쪽 손잡이)
    function joinBezier(first, second) {
        var a = first[first.length - 1];
        var b = second[0];
        var result = first.slice(0, first.length - 1);
        if (Math.abs(a.anchor[0] - b.anchor[0]) < 1e-6 && Math.abs(a.anchor[1] - b.anchor[1]) < 1e-6) {
            result.push({anchor: a.anchor, left: a.left, right: b.right});
            return result.concat(second.slice(1));
        }
        return first.concat(second);
    }

    // 마지막 점이 첫 점과 같으면 하나로 합친다 (마지막 점의 왼쪽 손잡이를 첫 점에)
    function closeLoop(points) {
        var first = points[0];
        var last = points[points.length - 1];
        if (Math.abs(first.anchor[0] - last.anchor[0]) > 1e-6 || Math.abs(first.anchor[1] - last.anchor[1]) > 1e-6) return points;
        var result = points.slice(1, points.length - 1);
        result.unshift({anchor: first.anchor, left: last.left, right: first.right});
        return result;
    }

    // 베지어 점 목록을 다각형으로 (조각마다 FLATTEN_STEPS등분). 다각형은 끝에서 처음으로 곧게 닫힌다고 본다
    function flattenBezier(points) {
        var poly = [points[0].anchor];
        for (var i = 1; i < points.length; i++) {
            var p0 = points[i - 1].anchor, p1 = points[i - 1].right, p2 = points[i].left, p3 = points[i].anchor;
            for (var s = 1; s <= FLATTEN_STEPS; s++) {
                var t = s / FLATTEN_STEPS;
                var u = 1 - t;
                poly.push([
                    u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
                    u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
                ]);
            }
        }
        return poly;
    }

    // 다각형에서 y ≤ level인 부분 (서덜랜드-호지먼, 반평면 하나)
    function clipBelow(poly, level) {
        var out = [];
        for (var i = 0; i < poly.length; i++) {
            var a = poly[i];
            var b = poly[(i + 1) % poly.length];
            var aIn = a[1] <= level;
            var bIn = b[1] <= level;
            if (aIn) out.push(a);
            if (aIn !== bIn) {
                var t = (level - a[1]) / (b[1] - a[1]);
                out.push([a[0] + (b[0] - a[0]) * t, level]);
            }
        }
        return out;
    }

    // 높이 y에서 다각형 안쪽의 왼쪽·오른쪽 끝 x [왼, 오]. 없으면 null
    function spanAt(poly, y) {
        var xs = [];
        for (var i = 0; i < poly.length; i++) {
            var a = poly[i];
            var b = poly[(i + 1) % poly.length];
            if ((a[1] <= y && b[1] >= y) || (a[1] >= y && b[1] <= y)) {
                if (Math.abs(b[1] - a[1]) < 1e-9) {
                    xs.push(a[0], b[0]);
                } else {
                    xs.push(a[0] + (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]));
                }
            }
        }
        if (xs.length < 2) return null;
        return [Math.min.apply(null, xs), Math.max.apply(null, xs)];
    }

    // 안쪽 높이의 10%~90%를 칸 수로 나눈 눈금. 5칸마다 긴 눈금.
    // inside: 그 높이의 안쪽 왼쪽 벽에서 오른쪽으로, outside: tickX에서 오른쪽으로
    function tickLines(g, count) {
        var lines = [];
        var bottom = g.interiorBottom + (g.interiorTop - g.interiorBottom) * 0.1;
        var top = g.interiorBottom + (g.interiorTop - g.interiorBottom) * 0.9;
        var span = spanAt(g.interior, (bottom + top) / 2);
        var width = span === null ? 0 : span[1] - span[0];
        var shortLength = Math.max(width * 0.12, 1);
        for (var i = 0; i <= count; i++) {
            var y = bottom + (top - bottom) * i / count;
            var length = i % 5 === 0 ? shortLength * 2 : shortLength;
            var x;
            if (g.tickSide === "outside") {
                x = g.tickX;
            } else {
                var at = spanAt(g.interior, y);
                if (at === null) continue;
                x = at[0];
            }
            lines.push([[x, y], [x + length, y]]);
        }
        return lines;
    }

    // -------------------------------------------------------
    // 일러스트레이터 개체
    // -------------------------------------------------------
    function drawBezier(container, points, closed) {
        var path = container.pathItems.add();
        var anchors = [];
        for (var i = 0; i < points.length; i++) anchors.push(points[i].anchor);
        path.setEntirePath(anchors);
        for (var j = 0; j < points.length; j++) {
            var point = path.pathPoints[j];
            point.leftDirection = points[j].left;
            point.rightDirection = points[j].right;
            point.pointType = PointType.CORNER;
        }
        path.closed = closed;
        return path;
    }

    // 두꺼운 유리: 검정(두께 + 테두리 두 줄) → 흰색(두께) 순서로 겹쳐 흰 안쪽의 두 겹 선을 만든다.
    // 열린 벽은 끝이 둥글고, 양 끝에는 두께의 RIM_SCALE배인 둥근 알을 같은 순서로 겹쳐 조금 더 두껍게 한다.
    // 닫힌 모양(온도계)과 noRims(주사기 통)는 알이 없다. 닫힌 모양은 검정 층을 흰색으로 채워 안쪽을 가린다.
    // linePt는 검정 테두리 한 줄의 굵기(유리 선)
    function drawGlassWall(container, points, glass, closed, noRims, linePt) {
        var group = container.groupItems.add();
        group.name = "유리";
        var layers = [[100, glass + linePt * 2], [0, glass]];
        var ends = closed || noRims ? [] : [points[0].anchor, points[points.length - 1].anchor];
        for (var i = 0; i < layers.length; i++) {
            var wall = drawBezier(group, points, closed);
            wall.filled = closed && i === 0;
            if (wall.filled) wall.fillColor = makeGray(0);
            wall.stroked = true;
            wall.strokeColor = makeGray(layers[i][0]);
            wall.strokeWidth = layers[i][1];
            wall.strokeCap = StrokeCap.ROUNDENDCAP;
            wall.strokeJoin = StrokeJoin.ROUNDENDJOIN;
            for (var e = 0; e < ends.length; e++) {
                var d = glass * RIM_SCALE + (layers[i][1] - glass);
                var rim = group.pathItems.ellipse(ends[e][1] + d / 2, ends[e][0] - d / 2, d, d);
                rim.stroked = false;
                rim.filled = true;
                rim.fillColor = makeGray(layers[i][0]);
            }
        }
        return group;
    }

    function strokeLine(container, points, color, widthPt) {
        var line = container.pathItems.add();
        line.setEntirePath(points);
        line.filled = false;
        line.stroked = true;
        line.strokeColor = color;
        line.strokeWidth = widthPt;
        return line;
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

    function getSelectedRectangle(selection) {
        if (!selection || selection.length !== 1) return null;
        var item = selection[0];
        if (!item || item.typename !== "PathItem" || item.guides || item.clipping) return null;
        if (!item.closed || !item.pathPoints || item.pathPoints.length !== 4) return null;
        var xs = [];
        var ys = [];
        for (var i = 0; i < 4; i++) {
            var point = item.pathPoints[i];
            if (point.leftDirection[0] !== point.anchor[0] || point.leftDirection[1] !== point.anchor[1] ||
                    point.rightDirection[0] !== point.anchor[0] || point.rightDirection[1] !== point.anchor[1]) return null;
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
    // 다이얼로그 부품
    // -------------------------------------------------------
    function addPanel(parent, title) {
        var panel = parent.add("panel", undefined, title);
        panel.alignChildren = ["left", "top"];
        panel.margins = [12, 16, 12, 12];
        panel.spacing = 6;
        return panel;
    }

    function addValueRow(parent, label, unit, value, minimum, maximum, step, decimals) {
        var row = parent.add("group");
        row.alignChildren = ["left", "center"];
        var text = row.add("statictext", undefined, label + (unit ? " (" + unit + "):" : ":"));
        text.preferredSize.width = LABEL_WIDTH;
        var input = row.add("edittext", undefined, formatNumber(value, decimals));
        input.characters = 6;
        input.justify = "center";
        var slider = row.add("scrollbar", undefined, value, minimum, maximum);
        slider.stepdelta = step;
        slider.jumpdelta = step * 10;
        slider.preferredSize.width = SLIDER_WIDTH;
        var reset = row.add("button", undefined, "R");
        reset.preferredSize.width = RESET_BUTTON_WIDTH;
        reset.helpTip = "처음 값으로 되돌리기";
        return {label: text, input: input, slider: slider, reset: reset, min: minimum, max: maximum, step: step, decimals: decimals};
    }

    function setRowValue(controls, value) {
        value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
        controls.input.text = formatNumber(value, controls.decimals);
        try { controls.slider.value = value; } catch (e) {}
    }

    // 값이 바뀌면 상태에 쓰고 미리보기를 다시 그린다
    function bindValueRow(controls, getter, setter, getDefault) {
        function commit(value) {
            value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
            controls.input.text = formatNumber(value, controls.decimals);
            try { controls.slider.value = value; } catch (e) {}
            if (value === getter()) return;
            setter(value);
            updatePreview();
        }
        controls.slider.onChanging = function() { commit(controls.slider.value); };
        controls.slider.onChange = function() { commit(controls.slider.value); };
        controls.reset.onClick = function() { commit(getDefault()); };
        controls.input.onChange = function() {
            var value = parseNumber(controls.input.text);
            commit(value === null ? getter() : value);
        };
    }

    // 위치는 다시 만들지 않고 미리보기 그룹만 옮긴다
    function bindPositionRow(controls, getter, setter, isX, getDefault) {
        function commit(value) {
            value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
            var delta = (value - getter()) * MM;
            setter(value);
            controls.input.text = formatNumber(value, controls.decimals);
            try { controls.slider.value = value; } catch (e) {}
            if (delta === 0) return;
            movePreview(isX ? delta : 0, isX ? 0 : delta);
            app.redraw();
        }
        controls.slider.onChanging = function() { commit(controls.slider.value); };
        controls.slider.onChange = function() { commit(controls.slider.value); };
        controls.reset.onClick = function() { commit(getDefault()); };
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
    // 설정 저장 · 복원
    // -------------------------------------------------------
    function saveSettings() {
        var parts = ["v3", kind, liquidOn ? "1" : "0", levelPct, liquidK, ticksOn ? "1" : "0", tickCount,
            offsetXmm, offsetYmm, previewEnabled ? "1" : "0", glassMm,
            formatNumber(glassLinePt, 2), formatNumber(surfaceLinePt, 2), formatNumber(tickLinePt, 2)];
        try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
    }

    function readSettings() {
        var raw = "";
        try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
        if (!raw) return;
        var p = raw.split("|");
        // v2(세 선 굵기가 생기기 전)는 굵기를 기본 0.3pt로 두고 나머지를 그대로 읽는다
        if (!((p[0] === "v3" && p.length === 14) || (p[0] === "v2" && p.length === 11))) return;
        kind = restoreNumber(p[1], kind, [0, KINDS.length - 1], 1);
        liquidOn = p[2] === "1";
        levelPct = restoreNumber(p[3], levelPct, LEVEL_RANGE, 1);
        liquidK = restoreNumber(p[4], liquidK, K_RANGE, 10);
        ticksOn = p[5] === "1";
        tickCount = restoreNumber(p[6], tickCount, TICK_RANGE, 1);
        offsetXmm = restoreNumber(p[7], offsetXmm, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM], 0.1);
        offsetYmm = restoreNumber(p[8], offsetYmm, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM], 0.1);
        previewEnabled = p[9] === "1";
        glassMm = restoreNumber(p[10], glassMm, GLASS_RANGE, 0.1);
        if (p[0] === "v3") {
            glassLinePt = restoreNumber(p[11], glassLinePt, LINE_WEIGHT_RANGE, 0.05);
            surfaceLinePt = restoreNumber(p[12], surfaceLinePt, LINE_WEIGHT_RANGE, 0.05);
            tickLinePt = restoreNumber(p[13], tickLinePt, LINE_WEIGHT_RANGE, 0.05);
        }
    }

    function restoreNumber(text, fallback, range, step) {
        var value = parseNumber(text);
        if (value === null) return fallback;
        return clamp(roundTo(value, step), range[0], range[1]);
    }
})();
