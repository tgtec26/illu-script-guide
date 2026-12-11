// 힘 화살표.jsx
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

// 힘 화살표: 선택한 물체(아무 개체 하나)의 경계 상자를 기준으로 힘 화살표를 붙인다.
//   - 중력: 가운데에서 아래로. 부력: 가운데에서 위로 (중력과 한 줄로 붙지 않게 너비의 20% 왼쪽으로 비켜서). 수직항력: 바닥에서 위로 (중력과 겹치지 않게 너비의 20% 비켜서).
//   - 마찰력: 바닥 가운데에서 운동 방향과 반대로 (경계선에 묻히지 않게 물체 안쪽으로 2mm 띄운다. 낮은 물체는 높이의 1/4). 작용한 힘: 밀기는 뒤쪽 옆면을 향해 들어오고, 당기기는 앞쪽 옆면에서 나간다.
//   - 운동 방향 화살표: 물체(와 위로 뻗은 화살표 끝) 위에 떨어져서 운동 방향으로.
//   - 화살표는 선 + 끝 화살촉(측정한 일러스트레이터 화살촉 4종을 직접 그린 도형), 이름은 화살표 끝 옆에 둔다. 결과는 물체와 따로 된 그룹 하나.
//   - 이름이 물체의 경계 상자 변·화살표(선과 촉)·다른 이름과 겹치면 가장 가까운 빈 자리로 밀어 놓는다(placeLabel).

(function() {
    if (app.documents.length === 0) {
        alert("문서를 열어주세요.");
        return;
    }

    var PREF_KEY = "ObjectForceDiagram/settings";
    var MM = 2.834645669;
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
    var headShape = 3;
    // 힘 종류: 이름, 기본 길이(mm)
    var FORCES = [
        {name: "중력", length: 12},
        {name: "부력", length: 10},
        {name: "수직항력", length: 12},
        {name: "마찰력", length: 8},
        {name: "작용한 힘", length: 12},
        {name: "운동 방향", length: 10}
    ];
    var APPLIED_MODES = ["밀기", "당기기"];
    var LABEL_WIDTH = 110;
    // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
    var SLIDER_WIDTH = 196;
    var RESET_BUTTON_WIDTH = 34;
    var POSITION_LIMIT_MM = 50;
    var LENGTH_RANGE = [1, 60];
    var WIDTH_RANGE = [0.1, 3];
    var HEAD_RANGE = [20, 300];
    var FONT_RANGE = [5, 20];
    var FRICTION_LIFT_MM = 2;    // 마찰력을 경계선에서 물체 안쪽으로 띄우는 높이 (낮은 물체는 높이의 1/4)
    var LABEL_PAD_MM = 0.4;      // 이름과 선·다른 이름 사이 최소 간격
    var LABEL_SEARCH_MM = 12;    // 이름이 겹치면 제자리에서 이 거리까지 밀어 본다

    var doc = app.activeDocument;
    if (!doc.selection || doc.selection.length !== 1) {
        alert("힘을 붙일 물체 하나를 선택해주세요.");
        return;
    }
    var target = doc.selection[0];
    var bounds = target.geometricBounds;
    var korFont = findTextFont([KOR_FONT_NAME, ENG_FONT_NAME]);
    var engFont = findTextFont([ENG_FONT_NAME, KOR_FONT_NAME]);
    var batangFont = findOptionalFont("Batang");
    var ENG_BASELINE_PT = 0.5;

    // 옵션
    var enabled = [true, false, false, false, false, false];
    var lengths = [];
    for (var f = 0; f < FORCES.length; f++) lengths.push(FORCES[f].length);
    var movingRight = true;
    var appliedMode = 0;
    var lineWidth = 0.5;
    var headScale = 60;
    var labelsOn = true;
    var fontPt = 8;
    var offsetXmm = 0;
    var offsetYmm = 0;
    var previewEnabled = true;
    // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다 (힘 길이는 FORCES[i].length)
    var DEFAULTS = {lineWidth: lineWidth, headScale: headScale, fontPt: fontPt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};
    readSettings();

    var previewGroup = null;

    // -------------------------------------------------------
    // 다이얼로그
    // -------------------------------------------------------
    var dlg = new Window("dialog", "힘 화살표");
    dlg.orientation = "column";
    dlg.alignChildren = "fill";
    dlg.spacing = 6;
    dlg.margins = 12;

    var forcePanel = addPanel(dlg, "힘 (길이 mm)");
    var forceRows = [];
    for (var r = 0; r < FORCES.length; r++) forceRows.push(addForceRow(forcePanel, FORCES[r].name, lengths[r], enabled[r]));
    var directionRow = forcePanel.add("group");
    directionRow.add("statictext", undefined, "운동 방향:").preferredSize.width = LABEL_WIDTH;
    var rightRadio = directionRow.add("radiobutton", undefined, "오른쪽");
    var leftRadio = directionRow.add("radiobutton", undefined, "왼쪽");
    var appliedRow = forcePanel.add("group");
    appliedRow.add("statictext", undefined, "작용한 힘:").preferredSize.width = LABEL_WIDTH;
    var appliedRadios = [];
    for (var a = 0; a < APPLIED_MODES.length; a++) appliedRadios.push(appliedRow.add("radiobutton", undefined, APPLIED_MODES[a]));
    directionRow.helpTip = "마찰력은 반대로, 작용한 힘·운동 방향 화살표는 이쪽으로";

    var stylePanel = addPanel(dlg, "모양");
    var widthRow = addValueRow(stylePanel, "선 두께", "pt", lineWidth, WIDTH_RANGE[0], WIDTH_RANGE[1], 0.1, 1);
    var headRow = addValueRow(stylePanel, "화살촉 크기", "%", headScale, HEAD_RANGE[0], HEAD_RANGE[1], 10, 0);
    var headShapeRow = stylePanel.add("group");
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
    var labelCheck = stylePanel.add("checkbox", undefined, "힘 이름 표시");
    var fontRow = addValueRow(stylePanel, "글자 크기", "pt", fontPt, FONT_RANGE[0], FONT_RANGE[1], 0.5, 1);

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

    rightRadio.value = movingRight;
    leftRadio.value = !movingRight;
    appliedRadios[appliedMode].value = true;
    labelCheck.value = labelsOn;
    syncEnabled();

    for (var fr = 0; fr < forceRows.length; fr++) bindForceRow(forceRows[fr], fr);
    rightRadio.onClick = function() { movingRight = true; updatePreview(); };
    leftRadio.onClick = function() { movingRight = false; updatePreview(); };
    for (var ar = 0; ar < appliedRadios.length; ar++) {
        appliedRadios[ar].onClick = (function(index) {
            return function() { appliedMode = index; updatePreview(); };
        })(ar);
    }
    labelCheck.onClick = function() { labelsOn = labelCheck.value; syncEnabled(); updatePreview(); };
    bindValueRow(widthRow, function() { return lineWidth; }, function(v) { lineWidth = v; }, DEFAULTS.lineWidth);
    bindValueRow(headRow, function() { return headScale; }, function(v) { headScale = v; }, DEFAULTS.headScale);
    bindValueRow(fontRow, function() { return fontPt; }, function(v) { fontPt = v; }, DEFAULTS.fontPt);
    bindPositionRow(offsetXRow, function() { return offsetXmm; }, function(v) { offsetXmm = v; }, true, DEFAULTS.offsetXmm);
    bindPositionRow(offsetYRow, function() { return offsetYmm; }, function(v) { offsetYmm = v; }, false, DEFAULTS.offsetYmm);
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
    doc.selection = null;
    try { (confirmed && previewGroup !== null ? previewGroup : target).selected = true; } catch (selectError) {}
    app.redraw();

    function syncEnabled() {
        for (var i = 0; i < forceRows.length; i++) {
            forceRows[i].input.enabled = enabled[i];
            forceRows[i].slider.enabled = enabled[i];
            forceRows[i].reset.enabled = enabled[i];
        }
        for (var j = 0; j < appliedRadios.length; j++) appliedRadios[j].enabled = enabled[4];
        fontRow.input.enabled = fontRow.slider.enabled = fontRow.reset.enabled = labelsOn;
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
        var lift = Math.min(FRICTION_LIFT_MM * MM, (bounds[1] - bounds[3]) / 4);
        var arrows = forceArrows(bounds, enabled, mmList(lengths), movingRight, appliedMode === 0, 1.5 * MM, labelsOn ? fontPt : 0, lift);
        if (arrows.length === 0) return;
        previewGroup = target.layer.groupItems.add();
        previewGroup.name = "힘 화살표";
        previewGroup.move(target, ElementPlacement.PLACEBEFORE);
        var black = makeGray(100);
        // 이름이 올라타지 않게 피할 선: 물체의 경계 상자 네 변과 화살표(선, 촉)
        var solids = polySegments([[bounds[0], bounds[1]], [bounds[2], bounds[1]], [bounds[2], bounds[3]], [bounds[0], bounds[3]]], true);
        for (var i = 0; i < arrows.length; i++) {
            // 선은 화살촉 속에서 끝나고, 촉은 고른 모양의 채운 도형이다
            var dx = arrows[i].to[0] - arrows[i].from[0], dy = arrows[i].to[1] - arrows[i].from[1];
            var len = Math.sqrt(dx * dx + dy * dy), dir = [dx / len, dy / len];
            var back = headBack(headShape, lineWidth, headScale);
            if (len > back) {
                var shaftEnd = [arrows[i].to[0] - dir[0] * back, arrows[i].to[1] - dir[1] * back];
                var line = previewGroup.pathItems.add();
                line.setEntirePath([arrows[i].from, shaftEnd]);
                line.name = arrows[i].name;
                line.filled = false;
                line.stroked = true;
                line.strokeColor = black;
                line.strokeWidth = lineWidth;
                solids.push([arrows[i].from, shaftEnd]);
            }
            addHeadShape(previewGroup, headShape, arrows[i].to, dir, lineWidth, headScale, black).name = arrows[i].name + " 화살촉";
            solids = solids.concat(polySegments(catalogPoints(headShape, arrows[i].to, dir, headUnit(lineWidth, headScale)), true));
        }
        if (labelsOn) {
            var placed = [];
            for (i = 0; i < arrows.length; i++) addLabel(arrows[i], solids, placed);
        }
        if (offsetXmm !== 0 || offsetYmm !== 0) previewGroup.translate(offsetXmm * MM, offsetYmm * MM);
    }

    // 이름은 화살표 끝 너머, 화살표 방향으로 조금 떨어진 곳에 가운데를 둔다 (가로 화살표는 위쪽).
    // 그 자리가 solids(피할 선)·placed(먼저 놓은 이름)와 겹치면 가장 가까운 빈 자리로 민다
    function addLabel(arrow, solids, placed) {
        var text = previewGroup.textFrames.add();
        text.contents = arrow.name;
        text.textRange.characterAttributes.size = fontPt;
        text.textRange.characterAttributes.fillColor = makeGray(100);
        applyTextFonts(text);
        var b = text.geometricBounds;
        var w = b[2] - b[0];
        var h = b[1] - b[3];
        var dx = arrow.to[0] - arrow.from[0];
        var dy = arrow.to[1] - arrow.from[1];
        var x, y;
        if (Math.abs(dy) >= Math.abs(dx)) {
            // 세로 화살표: 끝 옆(오른쪽)에
            x = arrow.to[0] + 1 * MM + w / 2;
            y = arrow.to[1] - (dy > 0 ? h / 2 : -h / 2);
        } else {
            // 가로 화살표: 가운데 위(바닥 화살표는 아래)에
            x = (arrow.from[0] + arrow.to[0]) / 2;
            y = arrow.to[1] + (arrow.below ? -h / 2 - 1 * MM : h / 2 + 1 * MM);
        }
        var spot = placeLabel([x, y], w / 2, h / 2, solids, placed, [x - arrow.to[0], y - arrow.to[1]], LABEL_PAD_MM * MM, LABEL_SEARCH_MM * MM, 0.5 * MM);
        placed.push({c: spot, hw: w / 2, hh: h / 2});
        text.translate(spot[0] - (b[0] + b[2]) / 2, spot[1] - (b[1] + b[3]) / 2);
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

    function mmList(values) {
        var out = [];
        for (var i = 0; i < values.length; i++) out.push(values[i] * MM);
        return out;
    }

    // -------------------------------------------------------
    // 화살표 위치 (순수 계산)
    // -------------------------------------------------------
    // bounds [left, top, right, bottom], on·length는 FORCES 순서. gap은 운동 방향 화살표와 그 아래 것 사이,
    // labelRoom은 위로 뻗어 물체 위로 나온 화살표 끝의 이름 자리, lift는 마찰력을 경계선에서 물체 안쪽으로 띄우는 높이(생략하면 0).
    // 돌려주는 것: [{name, from, to, below}]
    function forceArrows(b, on, length, right, push, gap, labelRoom, lift) {
        var cx = (b[0] + b[2]) / 2;
        var cy = (b[1] + b[3]) / 2;
        var sign = right ? 1 : -1;
        var back = right ? b[0] : b[2];     // 운동 방향의 뒤쪽 옆면
        var front = right ? b[2] : b[0];
        var rise = lift || 0;
        var list = [];
        if (on[0]) list.push({name: "중력", from: [cx, cy], to: [cx, cy - length[0]]});
        // 부력은 중력과 한 줄로 붙지 않게 왼쪽으로 너비의 20% 비킨다 (수직항력은 오른쪽으로 같은 만큼)
        var buoyancyX = cx - (b[2] - b[0]) * 0.2;
        if (on[1]) list.push({name: "부력", from: [buoyancyX, cy], to: [buoyancyX, cy + length[1]]});
        var normalX = cx + (b[2] - b[0]) * 0.2;
        if (on[2]) list.push({name: "수직항력", from: [normalX, b[3]], to: [normalX, b[3] + length[2]]});
        if (on[3]) list.push({name: "마찰력", from: [cx, b[3] + rise], to: [cx - sign * length[3], b[3] + rise], below: true});
        if (on[4]) {
            if (push) list.push({name: "작용한 힘", from: [back - sign * length[4], cy], to: [back, cy]});
            else list.push({name: "작용한 힘", from: [front, cy], to: [front + sign * length[4], cy]});
        }
        if (on[5]) {
            var top = b[1];
            for (var i = 0; i < list.length; i++) top = Math.max(top, list[i].to[1] + (list[i].to[1] > b[1] ? labelRoom : 0));
            var y = top + gap;
            list.push({name: "운동 방향", from: [cx - sign * length[5] / 2, y], to: [cx + sign * length[5] / 2, y]});
        }
        return list;
    }

    // -------------------------------------------------------
    // 이름 자리 (순수 계산): 이름이 선·다른 이름과 겹치지 않게
    // -------------------------------------------------------
    // 가운데 c, 반너비 hw·반높이 hh 상자가 선분 a→b와 만나는지 (Liang–Barsky)
    function boxHitsSegment(c, hw, hh, a, b) {
        var dx = b[0] - a[0], dy = b[1] - a[1];
        var p = [-dx, dx, -dy, dy];
        var q = [a[0] - (c[0] - hw), (c[0] + hw) - a[0], a[1] - (c[1] - hh), (c[1] + hh) - a[1]];
        var t0 = 0, t1 = 1;
        for (var i = 0; i < 4; i++) {
            if (p[i] === 0) {
                if (q[i] < 0) return false;
                continue;
            }
            var t = q[i] / p[i];
            if (p[i] < 0) {
                if (t > t1) return false;
                if (t > t0) t0 = t;
            } else {
                if (t < t0) return false;
                if (t < t1) t1 = t;
            }
        }
        return t0 <= t1;
    }

    // 점들을 이은 선분 목록 [[a, b], ...] (closed면 마지막과 처음도)
    function polySegments(pts, closed) {
        var out = [];
        for (var i = closed ? 0 : 1; i < pts.length; i++) out.push([pts[closed ? (i + pts.length - 1) % pts.length : i - 1], pts[i]]);
        return out;
    }

    // c에 w×h(반너비·반높이) 이름 상자를 놓아도 되는지: 어느 선분과도, 이미 놓은 이름 {c, hw, hh}와도 만나지 않으면 true
    function labelSpotFree(c, hw, hh, segments, placed) {
        var i;
        for (i = 0; i < segments.length; i++) {
            if (boxHitsSegment(c, hw, hh, segments[i][0], segments[i][1])) return false;
        }
        for (i = 0; i < placed.length; i++) {
            if (Math.abs(c[0] - placed[i].c[0]) < hw + placed[i].hw && Math.abs(c[1] - placed[i].c[1]) < hh + placed[i].hh) return false;
        }
        return true;
    }

    function angleGap(u, v) {
        return Math.abs(Math.atan2(Math.sin(u - v), Math.cos(u - v)));
    }

    // 기준 자리 base의 이름 상자(반너비 hw·반높이 hh)가 겹치면, base에서 step씩 멀어지는 둘레(16방향, 같은 거리면 prefer 쪽 먼저)를
    // reach까지 돌며 처음 비는 자리를 돌려준다. pad는 선·다른 이름과 띄울 간격. 빈 자리가 없으면 base
    function placeLabel(base, hw, hh, segments, placed, prefer, pad, reach, step) {
        var w = hw + pad, h = hh + pad;
        if (labelSpotFree(base, w, h, segments, placed)) return base;
        var first = Math.atan2(prefer[1], prefer[0]), dirs = [], k;
        for (k = 0; k < 16; k++) dirs.push(k * Math.PI / 8);
        dirs.sort(function(u, v) { return angleGap(u, first) - angleGap(v, first); });
        for (var r = step; r <= reach; r += step) {
            for (k = 0; k < dirs.length; k++) {
                var c = [base[0] + r * Math.cos(dirs[k]), base[1] + r * Math.sin(dirs[k])];
                if (labelSpotFree(c, w, h, segments, placed)) return c;
            }
        }
        return base;
    }

    // -------------------------------------------------------
    // 일러스트레이터 개체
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

    // 체크 박스 | 입력창 | 스크롤바 (힘 이름 자리에 체크 박스를 둔 값 행)
    function addForceRow(parent, label, value, on) {
        var row = parent.add("group");
        row.alignChildren = ["left", "center"];
        var check = row.add("checkbox", undefined, label);
        check.preferredSize.width = LABEL_WIDTH;
        check.value = on;
        var input = row.add("edittext", undefined, formatNumber(value, 1));
        input.characters = 6;
        input.justify = "center";
        var slider = row.add("scrollbar", undefined, value, LENGTH_RANGE[0], LENGTH_RANGE[1]);
        slider.stepdelta = 0.5;
        slider.jumpdelta = 5;
        slider.preferredSize.width = SLIDER_WIDTH;
        var reset = row.add("button", undefined, "R");
        reset.preferredSize.width = RESET_BUTTON_WIDTH;
        reset.helpTip = "처음 값으로 되돌리기";
        return {check: check, input: input, slider: slider, reset: reset, min: LENGTH_RANGE[0], max: LENGTH_RANGE[1], step: 0.5, decimals: 1};
    }

    function bindForceRow(controls, index) {
        controls.check.onClick = function() {
            enabled[index] = controls.check.value;
            syncEnabled();
            updatePreview();
        };
        bindValueRow(controls, function() { return lengths[index]; }, function(v) { lengths[index] = v; }, FORCES[index].length);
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
    function bindValueRow(controls, getter, setter, defaultValue) {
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
        controls.reset.onClick = function() { commit(defaultValue); };
        controls.input.onChange = function() {
            var value = parseNumber(controls.input.text);
            commit(value === null ? getter() : value);
        };
    }

    // 위치는 다시 만들지 않고 미리보기 그룹만 옮긴다
    function bindPositionRow(controls, getter, setter, isX, defaultValue) {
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
        controls.reset.onClick = function() { commit(defaultValue); };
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
        var flags = [];
        for (var i = 0; i < enabled.length; i++) flags.push(enabled[i] ? "1" : "0");
        var parts = ["v2", flags.join(""), lengths.join(","), movingRight ? "1" : "0", appliedMode, lineWidth, headScale,
            labelsOn ? "1" : "0", fontPt, offsetXmm, offsetYmm, previewEnabled ? "1" : "0", headShape];
        try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
    }

    function readSettings() {
        var raw = "";
        try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
        if (!raw) return;
        var p = raw.split("|");
        if (p[0] !== "v2" || p.length !== 13) return;
        var restored = p[2].split(",");
        if (p[1].length !== FORCES.length || restored.length !== FORCES.length) return;
        for (var i = 0; i < FORCES.length; i++) {
            enabled[i] = p[1].charAt(i) === "1";
            lengths[i] = restoreNumber(restored[i], lengths[i], LENGTH_RANGE, 0.5);
        }
        movingRight = p[3] === "1";
        appliedMode = restoreNumber(p[4], appliedMode, [0, APPLIED_MODES.length - 1], 1);
        lineWidth = restoreNumber(p[5], lineWidth, WIDTH_RANGE, 0.1);
        headScale = restoreNumber(p[6], headScale, HEAD_RANGE, 10);
        labelsOn = p[7] === "1";
        fontPt = restoreNumber(p[8], fontPt, FONT_RANGE, 0.5);
        offsetXmm = restoreNumber(p[9], offsetXmm, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM], 0.1);
        offsetYmm = restoreNumber(p[10], offsetYmm, [-POSITION_LIMIT_MM, POSITION_LIMIT_MM], 0.1);
        previewEnabled = p[11] === "1";
        headShape = restoreNumber(p[12], headShape, [0, HEAD_SHAPES.length - 1], 1);
    }

    function restoreNumber(text, fallback, range, step) {
        var value = parseNumber(text);
        if (value === null) return fallback;
        return clamp(roundTo(value, step), range[0], range[1]);
    }
})();
