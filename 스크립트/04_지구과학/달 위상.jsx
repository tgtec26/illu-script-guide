// 달 위상.jsx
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

// 달의 위상·일식·월식: 화면 가운데에 그린다.
//   - 위상: 지구를 가운데 두고 공전 궤도(파선) 위에 달을 8개(또는 4개) 놓는다. 햇빛 쪽 반은 밝고 반대쪽 반은 어둡다.
//     달은 태양 쪽(0°)에서 시작해 시계 반대 방향으로 돈다. 궤도 바깥에 지구(북반구)에서 본 모양을 그리고,
//     이름(삭·초승달·상현달·망·하현달·그믐달)이나 기호를 붙인다. 햇빛은 태양 쪽에서 오는 평행 화살표(굵기·간격·수·색 K 조절).
//   - 일식: 태양–달–지구, 월식: 태양–지구–달을 일직선에 놓고 본그림자(진하게)·반그림자(연하게)를 그린다.
//     반그림자는 태양 반대쪽 가장자리에서 가려 주는 천체의 가장자리를 지나는 선, 본그림자는 같은 쪽 가장자리를 지나는 선
//     (월식). 두 경계를 태양 가장자리에서 오는 광선(선)으로도 그린다. 일식의 본그림자는 실제로는 지구에 겨우 닿으므로 그림에서는 꼭짓점을 지구 표면 조금 안쪽에 둔다.
// 크기는 실제 비율이 아닌 교과서식 모식도다.

(function() {
    if (app.documents.length === 0) {
        alert("문서를 열어주세요.");
        return;
    }

    var PREF_KEY = "ObjectMoonPhase/settings";
    var MM = 2.834645669;
    var KAPPA = 0.5522847498;
    var LINE_WIDTH_PT = 0.3;
    var ORBIT_DASH = [2, 1.5];
    var KOR_FONT_NAME = "SpoqaHanSansNeo-Regular";
    var ENG_FONT_NAME = "GSMediumB1";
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
    var HEAD_RANGE = [30, 300];
    var MODES = ["위상", "일식", "월식"];
    var LABEL_STYLES = ["없음", "기호", "이름"];
    var PHASE_NAMES = {0: "삭", 45: "초승달", 90: "상현달", 180: "망", 270: "하현달", 315: "그믐달"};
    var LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];
    var LABEL_WIDTH = 100;
    var RESET_BUTTON_WIDTH = 34;
    // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
    var SLIDER_WIDTH = 196;
    var POSITION_LIMIT_MM = 100;
    var ORBIT_RANGE = [10, 100];
    var BODY_RANGE = [2, 40];
    var WIDTH_RANGE = [40, 300];
    var K_RANGE = [0, 100];
    var FONT_RANGE = [5, 20];
    var RAY_WEIGHT_RANGE = [0.1, 3];
    var RAY_GAP_RANGE = [1, 50];
    var RAY_COUNT_RANGE = [1, 15];

    var doc = app.activeDocument;
    var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint);
    var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
    var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);
    var batangFont = findOptionalFont("Batang");
    var ENG_BASELINE_PT = 0.5;

    // 옵션
    var mode = 0;
    var positions = 8;
    var orbitMm = 28;
    var moonMm = 6;
    var earthMm = 12;
    var sunOnRight = true;
    var rayWeight = 0.3;
    var rayGapMm = 14;
    var rayCount = 5;
    var rayK = 100;
    var headShape = 3;
    var headScale = 100;
    var showApparent = true;
    var labelStyle = 2;
    var widthMm = 120;
    var darkK = 70;
    var umbraK = 60;
    var penumbraK = 20;
    var fontPt = 8;
    var offsetXmm = 0;
    var offsetYmm = 0;
    var previewEnabled = true;
    // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
    var DEFAULTS = {headScale: headScale, orbitMm: orbitMm, moonMm: moonMm, earthMm: earthMm, rayWeight: rayWeight, rayGapMm: rayGapMm, rayCount: rayCount, rayK: rayK, widthMm: widthMm, umbraK: umbraK, penumbraK: penumbraK, darkK: darkK, fontPt: fontPt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
    readSettings();

    var layer = findEditableLayer();
    var previewGroup = null;

    // -------------------------------------------------------
    // 다이얼로그
    // -------------------------------------------------------
    var dlg = new Window("dialog", "달의 위상 · 일식 · 월식");
    dlg.orientation = "column";
    dlg.alignChildren = "fill";
    dlg.spacing = 6;
    dlg.margins = 12;

    var modeRow = dlg.add("group");
    modeRow.add("statictext", undefined, "그림:").preferredSize.width = LABEL_WIDTH;
    var modeRadios = [];
    for (var m = 0; m < MODES.length; m++) modeRadios.push(modeRow.add("radiobutton", undefined, MODES[m]));

    var phasePanel = addPanel(dlg, "위상");
    var countRow = phasePanel.add("group");
    countRow.add("statictext", undefined, "달 위치:").preferredSize.width = LABEL_WIDTH;
    var count8 = countRow.add("radiobutton", undefined, "8곳");
    var count4 = countRow.add("radiobutton", undefined, "4곳");
    var sunRow = phasePanel.add("group");
    sunRow.add("statictext", undefined, "태양 쪽:").preferredSize.width = LABEL_WIDTH;
    var sunRight = sunRow.add("radiobutton", undefined, "오른쪽");
    var sunLeft = sunRow.add("radiobutton", undefined, "왼쪽");
    var orbitRow = addValueRow(phasePanel, "궤도 반지름", "mm", orbitMm, ORBIT_RANGE[0], ORBIT_RANGE[1], 0.5, 1);
    var moonRow = addValueRow(phasePanel, "달 지름", "mm", moonMm, BODY_RANGE[0], BODY_RANGE[1], 0.5, 1);
    var earthRow = addValueRow(phasePanel, "지구 지름", "mm", earthMm, BODY_RANGE[0], BODY_RANGE[1], 0.5, 1);
    var rayWeightRow = addValueRow(phasePanel, "햇빛 굵기", "pt", rayWeight, RAY_WEIGHT_RANGE[0], RAY_WEIGHT_RANGE[1], 0.1, 1);
    var rayGapRow = addValueRow(phasePanel, "햇빛 간격", "mm", rayGapMm, RAY_GAP_RANGE[0], RAY_GAP_RANGE[1], 0.5, 1);
    var rayCountRow = addValueRow(phasePanel, "햇빛 수", "개", rayCount, RAY_COUNT_RANGE[0], RAY_COUNT_RANGE[1], 1, 0);
    var rayKRow = addValueRow(phasePanel, "햇빛 색", "K", rayK, K_RANGE[0], K_RANGE[1], 10, 0);
    var headRow = addValueRow(phasePanel, "화살촉 크기", "%", headScale, HEAD_RANGE[0], HEAD_RANGE[1], 10, 0);
    var headShapeRow = phasePanel.add("group");
    headShapeRow.alignChildren = ["left", "center"];
    headShapeRow.add("statictext", undefined, "화살촉 종류:").preferredSize.width = LABEL_WIDTH;
    var headShapeList = headShapeRow.add("dropdownlist", undefined, [HEAD_SHAPES[3], HEAD_SHAPES[2], HEAD_SHAPES[0], HEAD_SHAPES[1]]);
    headShapeList.selection = [2, 3, 1, 0][headShape];
    headShapeList.helpTip = "화살촉 모양. 작살형이 평가원식(기본). 측정한 일러스트레이터 화살촉 모양을 그린다";
    headShapeList.onChange = function() {
        if (!headShapeList.selection) return;
        headShape = [3, 2, 0, 1][headShapeList.selection.index];
        updatePreview();
    };
    var apparentCheck = phasePanel.add("checkbox", undefined, "지구에서 본 모양 (궤도 바깥)");
    var labelRow = phasePanel.add("group");
    labelRow.add("statictext", undefined, "표시:").preferredSize.width = LABEL_WIDTH;
    var labelRadios = [];
    for (var l = 0; l < LABEL_STYLES.length; l++) labelRadios.push(labelRow.add("radiobutton", undefined, LABEL_STYLES[l]));

    var eclipsePanel = addPanel(dlg, "일식 · 월식");
    var widthRow = addValueRow(eclipsePanel, "너비", "mm", widthMm, WIDTH_RANGE[0], WIDTH_RANGE[1], 1, 0);
    var umbraRow = addValueRow(eclipsePanel, "본그림자 색", "K", umbraK, K_RANGE[0], K_RANGE[1], 10, 0);
    var penumbraRow = addValueRow(eclipsePanel, "반그림자 색", "K", penumbraK, K_RANGE[0], K_RANGE[1], 10, 0);

    var commonPanel = addPanel(dlg, "공통");
    var darkRow = addValueRow(commonPanel, "어두운 면 색", "K", darkK, K_RANGE[0], K_RANGE[1], 10, 0);
    var fontRow = addValueRow(commonPanel, "글자 크기", "pt", fontPt, FONT_RANGE[0], FONT_RANGE[1], 0.5, 1);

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

    modeRadios[mode].value = true;
    count8.value = positions === 8;
    count4.value = positions === 4;
    sunRight.value = sunOnRight;
    sunLeft.value = !sunOnRight;
    apparentCheck.value = showApparent;
    labelRadios[labelStyle].value = true;
    syncEnabled();

    for (var mr = 0; mr < modeRadios.length; mr++) {
        modeRadios[mr].onClick = (function(index) {
            return function() { mode = index; syncEnabled(); updatePreview(); };
        })(mr);
    }
    for (var lr = 0; lr < labelRadios.length; lr++) {
        labelRadios[lr].onClick = (function(index) {
            return function() { labelStyle = index; updatePreview(); };
        })(lr);
    }
    count8.onClick = function() { positions = 8; updatePreview(); };
    count4.onClick = function() { positions = 4; updatePreview(); };
    sunRight.onClick = function() { sunOnRight = true; updatePreview(); };
    sunLeft.onClick = function() { sunOnRight = false; updatePreview(); };
    apparentCheck.onClick = function() { showApparent = apparentCheck.value; updatePreview(); };
    bindValueRow(orbitRow, function() { return orbitMm; }, function(v) { orbitMm = v; }, function() { return DEFAULTS.orbitMm; });
    bindValueRow(moonRow, function() { return moonMm; }, function(v) { moonMm = v; }, function() { return DEFAULTS.moonMm; });
    bindValueRow(earthRow, function() { return earthMm; }, function(v) { earthMm = v; }, function() { return DEFAULTS.earthMm; });
    bindValueRow(rayWeightRow, function() { return rayWeight; }, function(v) { rayWeight = v; }, function() { return DEFAULTS.rayWeight; });
    bindValueRow(rayGapRow, function() { return rayGapMm; }, function(v) { rayGapMm = v; }, function() { return DEFAULTS.rayGapMm; });
    bindValueRow(rayCountRow, function() { return rayCount; }, function(v) { rayCount = v; }, function() { return DEFAULTS.rayCount; });
    bindValueRow(rayKRow, function() { return rayK; }, function(v) { rayK = v; }, function() { return DEFAULTS.rayK; });
    bindValueRow(headRow, function() { return headScale; }, function(v) { headScale = v; }, function() { return DEFAULTS.headScale; });
    bindValueRow(widthRow, function() { return widthMm; }, function(v) { widthMm = v; }, function() { return DEFAULTS.widthMm; });
    bindValueRow(umbraRow, function() { return umbraK; }, function(v) { umbraK = v; }, function() { return DEFAULTS.umbraK; });
    bindValueRow(penumbraRow, function() { return penumbraK; }, function(v) { penumbraK = v; }, function() { return DEFAULTS.penumbraK; });
    bindValueRow(darkRow, function() { return darkK; }, function(v) { darkK = v; }, function() { return DEFAULTS.darkK; });
    bindValueRow(fontRow, function() { return fontPt; }, function(v) { fontPt = v; }, function() { return DEFAULTS.fontPt; });
    bindPositionRow(offsetXRow, function() { return offsetXmm; }, function(v) { offsetXmm = v; }, true, function() { return DEFAULTS.offsetXmm; });
    bindPositionRow(offsetYRow, function() { return offsetYmm; }, function(v) { offsetYmm = v; }, false, function() { return DEFAULTS.offsetYmm; });
    previewCheck.onClick = function() {
        previewEnabled = previewCheck.value;
        updatePreview();
    };
    okButton.onClick = function() {
        if (previewGroup === null) buildPreview();
        saveSettings();
        dlg.close(1);
    };

    doc.selection = null;
    updatePreview();

    if (typeof bindTabOrder === "function") bindTabOrder(dlg);
    var confirmed = dlg.show() === 1;
    if (!confirmed) clearPreview();
    if (confirmed && previewGroup !== null) {
        doc.selection = null;
        try { previewGroup.selected = true; } catch (selectError) {}
    }
    app.redraw();

    function syncEnabled() {
        phasePanel.enabled = mode === 0;
        eclipsePanel.enabled = mode !== 0;
    }

    // -------------------------------------------------------
    // 미리보기
    // -------------------------------------------------------
    function updatePreview() {
        clearPreview();
        if (previewEnabled) buildPreview();
        app.redraw();
    }

    function buildPreview() {
        previewGroup = layer.groupItems.add();
        if (mode === 0) {
            previewGroup.name = "Moon Phases";
            buildPhases(viewCenter[0], viewCenter[1]);
        } else {
            previewGroup.name = mode === 1 ? "Solar Eclipse" : "Lunar Eclipse";
            buildEclipse(viewCenter[0], viewCenter[1]);
        }
        if (offsetXmm !== 0 || offsetYmm !== 0) previewGroup.translate(offsetXmm * MM, offsetYmm * MM);
    }

    function buildPhases(cx, cy) {
        var orbit = orbitMm * MM;
        var moonR = moonMm * MM / 2;
        var earthR = earthMm * MM / 2;
        var sunAngle = sunOnRight ? 0 : Math.PI;
        var black = makeGray(100);

        var orbitPath = previewGroup.pathItems.ellipse(cy + orbit, cx - orbit, 2 * orbit, 2 * orbit);
        orbitPath.filled = false;
        orbitPath.stroked = true;
        orbitPath.strokeColor = black;
        orbitPath.strokeWidth = LINE_WIDTH_PT;
        orbitPath.strokeDashes = ORBIT_DASH;
        orbitPath.name = "궤도";

        drawBody(cx, cy, earthR, sunAngle, "지구");
        var apparentR = moonR;
        var apparentDistance = orbit + moonR + Math.max(moonR * 1.6, 3 * MM);
        var labelDistance = apparentDistance + (showApparent ? apparentR : 0) + fontPt * 0.9;
        var step = 360 / positions;
        for (var i = 0; i < positions; i++) {
            var phase = i * step;                           // 0 = 태양 쪽(삭)
            var angle = sunAngle + phase * Math.PI / 180;   // 시계 반대 방향
            var dx = Math.cos(angle);
            var dy = Math.sin(angle);
            drawBody(cx + dx * orbit, cy + dy * orbit, moonR, sunAngle, "달");
            if (showApparent) drawApparent(cx + dx * apparentDistance, cy + dy * apparentDistance, apparentR, phase);
            var text = labelStyle === 1 ? LETTERS[i] : (labelStyle === 2 ? (PHASE_NAMES[phase] || "") : "");
            if (text !== "") {
                // 글자 상자의 가까운 모서리가 달 바깥에 오도록, 상자가 이 방향으로 차지하는 폭만큼 더 민다 (대각선 자리의 긴 이름이 달에 겹치지 않게)
                var edge = apparentDistance + (showApparent ? apparentR : 0) + fontPt * 0.4;
                var label = addText(text, cx + dx * edge, cy + dy * edge);
                var lb = label.geometricBounds;
                var push = Math.abs(dx) * (lb[2] - lb[0]) / 2 + Math.abs(dy) * (lb[1] - lb[3]) / 2;
                label.translate(dx * push, dy * push);
            }
        }
        drawSunlight(cx, cy, labelDistance + fontPt * 2, sunOnRight ? 1 : -1);
    }

    // 천체 하나: 흰 원 + 태양 반대쪽 반원(어두운 면)
    function drawBody(x, y, r, sunAngle, name) {
        var group = previewGroup.groupItems.add();
        group.name = name;
        var disk = group.pathItems.ellipse(y + r, x - r, 2 * r, 2 * r);
        styleFill(disk, 0, true);
        var dark = drawBezier(group, halfDisk(x, y, r, sunAngle + Math.PI), true);
        styleFill(dark, darkK, true);
    }

    // 지구에서 본 모양: 어두운 원 위에 밝은 부분
    function drawApparent(x, y, r, phase) {
        var group = previewGroup.groupItems.add();
        group.name = "보이는 모양 " + phase + "°";
        var disk = group.pathItems.ellipse(y + r, x - r, 2 * r, 2 * r);
        styleFill(disk, darkK, true);
        var lit = litShape(x, y, r, phase);
        if (lit !== null) {
            var litPath = drawBezier(group, lit, true);
            styleFill(litPath, 0, false);
            // 윤곽선은 원 하나로: 밝은 면 뒤에 원을 한 번 더 겹쳐 선을 살린다
            var outline = group.pathItems.ellipse(y + r, x - r, 2 * r, 2 * r);
            outline.filled = false;
            outline.stroked = true;
            outline.strokeColor = makeGray(100);
            outline.strokeWidth = LINE_WIDTH_PT;
        }
    }

    // 태양 쪽 바깥에서 지구 쪽으로 오는 평행 화살표(굵기·간격·수·색 조절)와 '햇빛'
    function drawSunlight(cx, cy, distance, side) {
        var gap = rayGapMm * MM;
        var spread = gap * (rayCount - 1) / 2;
        var group = previewGroup.groupItems.add();
        group.name = "햇빛";
        var length = 10 * MM;
        var paths = [];
        for (var i = 0; i < rayCount; i++) {
            var y = cy - spread + gap * i;
            var x0 = cx + side * (distance + length);
            var x1 = cx + side * distance;
            var line = group.pathItems.add();
            line.setEntirePath([[x0, y], [x1, y]]);
            line.filled = false;
            line.stroked = true;
            line.strokeColor = makeGray(rayK);
            line.strokeWidth = rayWeight;
            paths.push(line);
        }
        var label = addText("햇빛", cx + side * (distance + length / 2), cy + spread + fontPt);
        label.move(group, ElementPlacement.PLACEATEND);
        applyArrowheads(paths, rayWeight, headScale);
    }

    function buildEclipse(cx, cy) {
        var width = widthMm * MM;
        var g = eclipseGeometry(width, mode === 1);
        var left = cx - width / 2;
        var shadows = previewGroup.groupItems.add();
        shadows.name = "그림자";
        var pen = drawPolygon(shadows, offsetPoints(g.penumbra, left, cy));
        pen.name = "반그림자";
        styleFill(pen, penumbraK, false);
        var umb = drawPolygon(shadows, offsetPoints(g.umbra, left, cy));
        umb.name = "본그림자";
        styleFill(umb, umbraK, false);

        // 광선: 태양 가장자리에서 그림자 경계를 따라 가는 선
        var rays = previewGroup.groupItems.add();
        rays.name = "광선";
        for (var i = 0; i < g.rays.length; i++) {
            var ray = rays.pathItems.add();
            ray.setEntirePath(offsetPoints(g.rays[i], left, cy));
            ray.filled = false;
            ray.stroked = true;
            ray.strokeColor = makeGray(100);
            ray.strokeWidth = LINE_WIDTH_PT;
        }

        var sun = previewGroup.pathItems.ellipse(cy + g.sun.r, left + g.sun.x - g.sun.r, 2 * g.sun.r, 2 * g.sun.r);
        sun.name = "태양";
        styleFill(sun, 0, true);
        drawBody(left + g.moon.x, cy, g.moon.r, Math.PI, "달");
        drawBody(left + g.earth.x, cy, g.earth.r, Math.PI, "지구");
        var below = Math.max(g.earth.r, g.moon.r) + fontPt * 1.2;
        addText("태양", left + g.sun.x, cy - g.sun.r - fontPt * 1.2);
        addText("달", left + g.moon.x, cy - below);
        addText("지구", left + g.earth.x, cy - below);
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
    // 기하 (순수 계산)
    // -------------------------------------------------------
    // 중심 (x, y), 반지름 r인 반원: 방향 angle 쪽 절반 (지름 양 끝 → 그 방향 → 반대 끝)
    function halfDisk(x, y, r, angle) {
        var ux = Math.cos(angle);
        var uy = Math.sin(angle);
        var px = -uy;      // 지름 방향
        var py = ux;
        var k = KAPPA * r;
        var a = [x + px * r, y + py * r];
        var mid = [x + ux * r, y + uy * r];
        var b = [x - px * r, y - py * r];
        return [
            {anchor: a, left: a, right: [a[0] + ux * k, a[1] + uy * k]},
            {anchor: mid, left: [mid[0] + px * k, mid[1] + py * k], right: [mid[0] - px * k, mid[1] - py * k]},
            {anchor: b, left: [b[0] + ux * k, b[1] + uy * k], right: b}
        ];
    }

    // 지구(북반구)에서 본 달의 밝은 부분. phase: 0 삭 → 90 상현 → 180 망 → 270 하현 (도).
    // 차는 달(0~180)은 오른쪽, 기우는 달은 왼쪽이 밝다. 명암 경계는 가로 반지름 |cos phase|·r인 반타원:
    // 초승·그믐(cos > 0)은 밝은 쪽으로, 볼록한 달(cos < 0)은 어두운 쪽으로 부푼다. 삭이면 null
    function litShape(x, y, r, phase) {
        var theta = ((phase % 360) + 360) % 360;
        var c = Math.cos(theta * Math.PI / 180);
        if (c > 0.999) return null;
        var side = theta <= 180 ? 1 : -1;          // 밝은 쪽 (1 오른쪽)
        var k = KAPPA * r;
        var top = [x, y + r];
        var bottom = [x, y - r];
        var rim = [x + side * r, y];
        var term = [x + side * c * r, y];
        var kt = KAPPA * c * r * side;
        if (c < -0.999) {
            // 망: 원 전체
            return [
                {anchor: top, left: [x - k, y + r], right: [x + k, y + r]},
                {anchor: [x + r, y], left: [x + r, y + k], right: [x + r, y - k]},
                {anchor: bottom, left: [x + k, y - r], right: [x - k, y - r]},
                {anchor: [x - r, y], left: [x - r, y - k], right: [x - r, y + k]}
            ];
        }
        return [
            {anchor: top, left: [x + kt, y + r], right: [x + side * k, y + r]},
            {anchor: rim, left: [x + side * r, y + k], right: [x + side * r, y - k]},
            {anchor: bottom, left: [x + side * k, y - r], right: [x + kt, y - r]},
            {anchor: term, left: [term[0], y - k], right: [term[0], y + k]}
        ];
    }

    // 일식·월식 배치 (왼쪽 끝 x = 0, 가운데 y = 0 기준, 너비 width). 태양은 왼쪽 끝에 반쯤 걸친 큰 원.
    // 반그림자: 태양 아래(위) 가장자리에서 가리는 천체 위(아래) 가장자리를 지나는 선 사이, 오른쪽 끝까지.
    // 본그림자: 가리는 천체 위·아래 가장자리에서 꼭짓점까지 (월식은 태양·지구 바깥 접선의 교점,
    // 일식은 지구 표면을 조금 파고드는 점)
    function eclipseGeometry(width, solar) {
        var sun = {x: 0, r: width * 0.16};
        var near = {x: width * 0.55, r: solar ? width * 0.025 : width * 0.075};
        var far = {x: width * 0.85, r: solar ? width * 0.075 : width * 0.025};
        var blocker = near;
        var end = width;
        function edgeLine(fromY, throughY, x) {
            return fromY + (throughY - fromY) * x / blocker.x;
        }
        var penumbra = [[blocker.x, blocker.r], [end, edgeLine(-sun.r, blocker.r, end)],
            [end, edgeLine(sun.r, -blocker.r, end)], [blocker.x, -blocker.r]];
        var apexX;
        if (solar) {
            apexX = far.x - far.r * 0.7;
        } else {
            apexX = sun.r > blocker.r ? blocker.x + blocker.x * blocker.r / (sun.r - blocker.r) : end;
            apexX = Math.min(apexX, end);
        }
        var umbra = [[blocker.x, blocker.r], [apexX, 0], [blocker.x, -blocker.r]];
        // 광선 네 개: 태양 가장자리 → 가리는 천체 가장자리 → 반그림자 끝 / 본그림자 꼭짓점
        var rays = [
            [[0, -sun.r], penumbra[0], penumbra[1]],
            [[0, sun.r], penumbra[3], penumbra[2]],
            [[0, sun.r], umbra[0], umbra[1]],
            [[0, -sun.r], umbra[2], umbra[1]]
        ];
        return {sun: sun, moon: solar ? near : far, earth: solar ? far : near, penumbra: penumbra, umbra: umbra, rays: rays};
    }

    function offsetPoints(points, dx, dy) {
        var out = [];
        for (var i = 0; i < points.length; i++) out.push([points[i][0] + dx, points[i][1] + dy]);
        return out;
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

    function drawPolygon(container, points) {
        var path = container.pathItems.add();
        path.setEntirePath(points);
        path.closed = true;
        return path;
    }

    function styleFill(path, k, stroked) {
        path.filled = true;
        path.fillColor = makeGray(k);
        path.stroked = stroked;
        if (stroked) {
            path.strokeColor = makeGray(100);
            path.strokeWidth = LINE_WIDTH_PT;
        }
    }

    // 가운데가 (x, y)인 글자
    function addText(text, x, y) {
        var frame = previewGroup.textFrames.add();
        frame.contents = text;
        frame.textRange.characterAttributes.size = fontPt;
        frame.textRange.characterAttributes.fillColor = makeGray(100);
        applyTextFonts(frame);
        var b = frame.geometricBounds;
        frame.translate(x - (b[0] + b[2]) / 2, y - (b[1] + b[3]) / 2);
        return frame;
    }

    // -------------------------------------------------------
    // 화살촉 (측정한 일러스트레이터 화살촉을 직접 그린다)
    // -------------------------------------------------------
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

    function arrowDist(p, q) {
        return Math.sqrt((p[0] - q[0]) * (p[0] - q[0]) + (p[1] - q[1]) * (p[1] - q[1]));
    }

    function arrowLerp(p, q, t) {
        return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
    }

    // 경로 끝에서 화살촉 길이(back)만큼 선을 자른다. pts는 경로 끝쪽 점들 [{a, l, r}](마지막이 끝점).
    // 끝점에서 back 이상 떨어진 점을 찾아 그 구간을 베지어 분할한다. 못 찾으면 {found: false}.
    // 찾으면 j(남는 마지막 구간의 시작 점 번호), jRight(그 점의 새 오른쪽 핸들), cut·cutLeft(새 끝점과 왼쪽 핸들), dir(끝점 방향)
    function cutPathEnd(pts, back) {
        var e = pts[pts.length - 1].a, j = pts.length - 2, k;
        while (j >= 0 && arrowDist(pts[j].a, e) < back) j--;
        if (j < 0) return {found: false};
        var p0 = pts[j].a, p1 = pts[j].r, p2 = pts[j + 1].l, p3 = pts[j + 1].a;
        var lo = 0, hi = 1, t = 0.5;
        for (k = 0; k < 40; k++) {
            t = (lo + hi) / 2;
            var a01 = arrowLerp(p0, p1, t), a12 = arrowLerp(p1, p2, t), a23 = arrowLerp(p2, p3, t);
            var at = arrowLerp(arrowLerp(a01, a12, t), arrowLerp(a12, a23, t), t);
            if (arrowDist(at, e) > back) lo = t; else hi = t;
        }
        var b01 = arrowLerp(p0, p1, t), b12 = arrowLerp(p1, p2, t), b23 = arrowLerp(p2, p3, t);
        var b012 = arrowLerp(b01, b12, t), b123 = arrowLerp(b12, b23, t), cut = arrowLerp(b012, b123, t);
        var len = arrowDist(cut, e);
        return {found: true, j: j, jRight: b01, cut: cut, cutLeft: b012, dir: [(e[0] - cut[0]) / len, (e[1] - cut[1]) / len]};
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

    // 각 경로의 끝에 화살촉을 단다: 선 끝을 촉 속(lineEnd)까지 잘라내고 같은 그룹에 촉 도형을 더한다. 경로마다 촉 도형(못 달면 null) 목록을 돌려준다
    function applyArrowheads(paths, weight, scale) {
        var heads = [];
        for (var i = 0; i < paths.length; i++) heads.push(addArrowHead(paths[i], weight, scale));
        return heads;
    }

    function addArrowHead(path, weight, scale) {
        var pp = path.pathPoints, n = pp.length;
        if (n < 2) return null;
        var back = headBack(headShape, weight, scale), m = Math.min(n, 3), pts, k, result;
        while (true) {
            pts = [];
            for (k = n - m; k < n; k++) pts.push({a: pp[k].anchor, l: pp[k].leftDirection, r: pp[k].rightDirection});
            result = cutPathEnd(pts, back);
            if (result.found || m === n) break;
            m = Math.min(n, m * 2);
        }
        var tip = pts[pts.length - 1].a, dir;
        if (result.found) {
            var jIndex = n - m + result.j;
            for (k = n - 1; k > jIndex + 1; k--) pp[k].remove();
            pp[jIndex].rightDirection = result.jRight;
            var last = pp[jIndex + 1];
            last.anchor = result.cut;
            last.leftDirection = result.cutLeft;
            last.rightDirection = result.cut;
            dir = result.dir;
        } else {
            var dx = tip[0] - pts[0].a[0], dy = tip[1] - pts[0].a[1], len = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) return null;
            dir = [dx / len, dy / len];
        }
        var head = addHeadShape(path.parent, headShape, tip, dir, weight, scale, path.strokeColor);
        head.name = "화살촉";
        return head;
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

    // 글자 서체 (07_문자/한글·영문 서체 적용.jsx·텍스트 삽입.jsx 규칙): 한글·공백은 Spoqa(기준선 0), 영문·숫자·기호는
    // GSMediumB1(기준선 +0.5pt). 항목 기호 (가)(나)는 바탕 1.25배, ㉠·ⓐ는 바탕 1.125배 (8pt 기준 10pt·9pt).
    // 크기를 정한 뒤에 부른다
    function applyTextFonts(frame) {
        var text = frame.contents;
        for (var i = 0; i < text.length; i++) {
            var code = text.charCodeAt(i);
            var attributes = frame.textRange.characters[i].characterAttributes;
            var bracket = batangFont !== null && isBracketLabel(text, i);
            if (bracket || (batangFont !== null && isCircledLabel(code))) {
                attributes.textFont = batangFont;
                attributes.size = attributes.size * (bracket ? 1.25 : 1.125);
                attributes.baselineShift = 0;
            } else if (isKoreanOrSpace(code)) {
                attributes.textFont = korFont;
                attributes.baselineShift = 0;
            } else {
                attributes.textFont = engFont;
                attributes.baselineShift = ENG_BASELINE_PT;
            }
        }
    }

    function isKoreanOrSpace(code) {
        return (code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E) || code === 32 || code === 160;
    }

    // i번째 글자가 "(한글 한 글자)" 세 글자 안에 드는가
    // 괄호 안이 (가)~(하) 열네 글자일 때만 항목 기호다. 연도(년)·시간(분) 같은 단위는 한글로 둔다
    function isBracketLabel(text, i) {
        for (var start = i - 2; start <= i; start++) {
            if (start < 0 || start + 2 >= text.length) continue;
            if (text.charAt(start) === "(" && text.charAt(start + 2) === ")" && "가나다라마바사아자차카타파하".indexOf(text.charAt(start + 1)) >= 0) return true;
        }
        return false;
    }

    // ㉠㉡… ⓐⓑ…
    function isCircledLabel(code) {
        return (code >= 0x3260 && code <= 0x327F) || (code >= 0x24D0 && code <= 0x24E9);
    }

    // 없으면 null (바탕이 없으면 항목 기호도 Spoqa로 둔다)
    function findOptionalFont(name) {
        try { return app.textFonts.getByName(name); } catch (e) { return null; }
    }

    function findTextFont(names) {
        for (var i = 0; i < names.length; i++) {
            try { return app.textFonts.getByName(names[i]); } catch (e) {}
        }
        return app.textFonts[0];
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
        row.add("statictext", undefined, label + (unit ? " (" + unit + "):" : ":")).preferredSize.width = LABEL_WIDTH;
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
        return {input: input, slider: slider, reset: reset, min: minimum, max: maximum, step: step, decimals: decimals};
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
        var parts = ["v3", mode, positions, orbitMm, moonMm, earthMm, sunOnRight ? "1" : "0", showApparent ? "1" : "0",
            labelStyle, widthMm, darkK, umbraK, penumbraK, fontPt, offsetXmm, offsetYmm, previewEnabled ? "1" : "0",
            rayWeight, rayGapMm, rayCount, rayK, headScale, headShape];
        try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
    }

    function readSettings() {
        var raw = "";
        try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
        if (!raw) return;
        var p = raw.split("|");
        if (p[0] !== "v3" || p.length !== 23) return;
        mode = restoreNumber(p[1], mode, [0, MODES.length - 1], 1);
        positions = p[2] === "4" ? 4 : 8;
        orbitMm = restoreNumber(p[3], orbitMm, ORBIT_RANGE, 0.5);
        moonMm = restoreNumber(p[4], moonMm, BODY_RANGE, 0.5);
        earthMm = restoreNumber(p[5], earthMm, BODY_RANGE, 0.5);
        sunOnRight = p[6] === "1";
        showApparent = p[7] === "1";
        labelStyle = restoreNumber(p[8], labelStyle, [0, LABEL_STYLES.length - 1], 1);
        widthMm = restoreNumber(p[9], widthMm, WIDTH_RANGE, 1);
        darkK = restoreNumber(p[10], darkK, K_RANGE, 10);
        umbraK = restoreNumber(p[11], umbraK, K_RANGE, 10);
        penumbraK = restoreNumber(p[12], penumbraK, K_RANGE, 10);
        fontPt = restoreNumber(p[13], fontPt, FONT_RANGE, 0.5);
        offsetXmm = restoreNumber(p[14], offsetXmm, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM], 0.1);
        offsetYmm = restoreNumber(p[15], offsetYmm, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM], 0.1);
        previewEnabled = p[16] === "1";
        rayWeight = restoreNumber(p[17], rayWeight, RAY_WEIGHT_RANGE, 0.1);
        rayGapMm = restoreNumber(p[18], rayGapMm, RAY_GAP_RANGE, 0.5);
        rayCount = restoreNumber(p[19], rayCount, RAY_COUNT_RANGE, 1);
        rayK = restoreNumber(p[20], rayK, K_RANGE, 10);
        headScale = restoreNumber(p[21], headScale, HEAD_RANGE, 10);
        headShape = restoreNumber(p[22], headShape, [0, HEAD_SHAPES.length - 1], 1);
    }

    function restoreNumber(text, fallback, range, step) {
        var value = parseNumber(text);
        if (value === null) return fallback;
        return clamp(roundTo(value, step), range[0], range[1]);
    }
})();
