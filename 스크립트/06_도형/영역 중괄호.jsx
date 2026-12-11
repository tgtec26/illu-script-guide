// 영역 중괄호.jsx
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

// 어떤 영역을 묶어서 가리키는 중괄호 선을 만든다.
// 직선 선택 → 0.5pt로 맞추고 가운데를 잘라 두 선으로 나눈 뒤,
// 바깥 끝에는 일러스트레이터 화살표 7, 가운데(자른) 끝에는 화살표 6을 획 화살촉으로 붙이고 그룹으로 묶는다.
// 미리보기는 같은 모양(측정한 갈고리)을 직접 그려 보여 주고, 확인으로 닫은 뒤 액션 한 번으로 획 화살촉으로 바꾼다.
// 화살촉 이름이 한글판 이름이라 다른 언어판이거나 액션이 실패하면 그린 갈고리를 그대로 둔다.
// 가로선은 왼쪽·오른쪽, 세로선은 위쪽·아래쪽을 바깥으로 본다.

(function() {
    if (app.documents.length === 0) {
        alert("문서를 열어주세요.");
        return;
    }

    var PREF_KEY = "RegionBrace/settings";
    var STROKE_WIDTH = 0.5;
    var ARROW_SCALE = 100.0;
    var MM_TO_PT = 2.834645669;
    var POSITION_LIMIT_MM = 30;
    var LABEL_WIDTH = 70;
    var INPUT_WIDTH = 50;
    var SLIDER_WIDTH = 196;
    var RESET_BUTTON_WIDTH = 34;

    var doc = app.activeDocument;

    var targets = [];
    collectStraightPaths(doc.selection, targets);

    if (targets.length === 0) {
        alert("점 2개짜리 직선을 선택해주세요.");
        return;
    }

    // 원래 표시 상태를 기억해 두고 미리보기 동안만 숨긴다
    var originalHidden = [];
    for (var t = 0; t < targets.length; t++) {
        originalHidden.push(targets[t].hidden);
    }

    // 중괄호 끝의 갈고리 촉: 일러스트레이터 화살표 6(안쪽 끝)·7(바깥 끝)의 아트워크를 선 두께 1pt·100%로 잰 베지어(화살표.ai).
    // 좌표는 (옆, 뒤) pt이고 끝(tip)이 원점, 뒤쪽이 +뒤, 옆은 진행 방향의 왼쪽이 +다. 선은 촉 뿌리(뒤 BRACE_HEAD_BACK)에서 끝난다
    var BRACE_HEAD_BACK = 2.1707;
    var BRACE_HEADS = {
        inner: [{a: [0.4988, 2.1707], l: [0.4988, 2.1707], r: [0.4988, 2.1707]}, {a: [-0.4988, 2.1707], l: [-0.4988, 2.1707], r: [-0.4988, 2.1707]}, {a: [-0.4988, 2.0155], l: [-0.4988, 2.0155], r: [-0.4988, 1.4577]}, {a: [2.8881, 0.0], l: [-0.1797, 0.3105], r: [2.8881, 0.0]}, {a: [2.8881, 0.1668], l: [2.8881, 0.1668], r: [0.9962, 0.4744]}, {a: [0.4988, 2.1679], l: [0.4988, 1.127], r: [0.4988, 2.1679]}],
        outer: [{a: [-0.4934, 2.1707], l: [-0.4934, 2.1707], r: [-0.4934, 2.1707]}, {a: [0.5043, 2.1707], l: [0.5043, 2.1707], r: [0.5043, 2.1707]}, {a: [0.5043, 2.0155], l: [0.5043, 2.0155], r: [0.5043, 1.4577]}, {a: [-2.8826, 0.0], l: [0.1851, 0.3105], r: [-2.8826, 0.0]}, {a: [-2.8826, 0.1668], l: [-2.8826, 0.1668], r: [-0.9908, 0.4744]}, {a: [-0.4934, 2.1679], l: [-0.4934, 1.127], r: [-0.4934, 2.1679]}]
    };
    var HEAD_RANGE = [30, 300];
    // 확인 뒤 붙이는 획 화살촉(획 패널 이름, 한글판). 파일 인코딩을 타지 않게 이스케이프로 적는다: "화살표 7"·"화살표 6"
    var NATIVE_ARROW_NAMES = {outer: "\uD654\uC0B4\uD45C 7", inner: "\uD654\uC0B4\uD45C 6"};
    var BRACE_ACTION_SET = "RegionBrace_Arrowheads";

    // 다이얼로그가 다루는 옵션 값
    // 가로선은 상하로, 세로선은 좌우로 뒤집힌다
    var flipHorizontalLine = false;
    var flipVerticalLine = false;
    var offsetXmm = 0;
    var offsetYmm = 0;
    var previewEnabled = true;
    var headScale = ARROW_SCALE;

    var previewGroups = [];
    var previewParts = [];   // 조각마다 {segment, heads, startKind, endKind, back}: 확인 뒤 획 화살촉으로 바꿀 때 쓴다

    // -------------------------------------------------------
    // 다이얼로그
    // -------------------------------------------------------
    var dlg = new Window("dialog", "영역 중괄호");
    dlg.alignChildren = "fill";

    dlg.add("statictext", undefined, "대상: " + targets.length + "개");

    var flipPanel = addPanel(dlg, "화살표 반전");
    var flipHorizontalCheck = flipPanel.add("checkbox", undefined, "상하 반전 (가로선)");
    var flipVerticalCheck = flipPanel.add("checkbox", undefined, "좌우 반전 (세로선)");

    var headPanel = addPanel(dlg, "화살촉");
    var headScaleControls = addValueRow(headPanel, "크기", "%", headScale, HEAD_RANGE[0], HEAD_RANGE[1], 10, 0);

    var positionPanel = addPanel(dlg, "위치");
    var offsetXControls = addValueRow(positionPanel, "가로", "mm", offsetXmm,
        -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.1, 1);
    var offsetYControls = addValueRow(positionPanel, "세로", "mm", offsetYmm,
        -POSITION_LIMIT_MM, POSITION_LIMIT_MM, 0.1, 1);

    var footer = dlg.add("group");
    var previewCheck = footer.add("checkbox", undefined, "미리보기");
    var footerSpacer = footer.add("group");
    footerSpacer.alignment = ["fill", "center"];
    // 입력칸에서 엔터를 쳐도 실행되지 않도록 기본 버튼을 두지 않는다
    var okButton = footer.add("button", undefined, "확인");
    try { dlg.defaultElement = null; } catch (defaultError) {}
    footer.add("button", undefined, "취소", { name: "cancel" });

    // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
    var DEFAULTS = {offsetXmm: offsetXmm, offsetYmm: offsetYmm, headScale: headScale};
    applySettings();
    flipHorizontalCheck.value = flipHorizontalLine;
    flipVerticalCheck.value = flipVerticalLine;
    previewCheck.value = previewEnabled;
    setRowValue(offsetXControls, offsetXmm);
    setRowValue(offsetYControls, offsetYmm);
    setRowValue(headScaleControls, headScale);

    flipHorizontalCheck.onClick = function() {
        flipHorizontalLine = flipHorizontalCheck.value;
        updatePreview();
    };
    flipVerticalCheck.onClick = function() {
        flipVerticalLine = flipVerticalCheck.value;
        updatePreview();
    };
    previewCheck.onClick = function() {
        previewEnabled = previewCheck.value;
        updatePreview();
    };

    bindScaleRow(headScaleControls, function() { return headScale; }, function(v) { headScale = v; }, DEFAULTS.headScale);

    // 위치는 다시 만들지 않고 미리보기 그룹만 옮긴다
    bindPositionRow(offsetXControls, function() { return offsetXmm; },
        function(v) { offsetXmm = v; }, true, DEFAULTS.offsetXmm);
    bindPositionRow(offsetYControls, function() { return offsetYmm; },
        function(v) { offsetYmm = v; }, false, DEFAULTS.offsetYmm);

    okButton.onClick = function() {
        if (previewGroups.length === 0) {
            setOriginalsHidden(true);
            buildPreview();
        }
        for (var i = 0; i < targets.length; i++) {
            try { targets[i].remove(); } catch (removeError) {}
        }
        saveSettings();
        doc.selection = null;
        for (var g = 0; g < previewGroups.length; g++) {
            try { previewGroups[g].selected = true; } catch (selectError) {}
        }
        dlg.close(1);
    };

    updatePreview();

    if (typeof bindTabOrder === "function") bindTabOrder(dlg);
    if (dlg.show() !== 1) {
        clearPreview();
        restoreOriginals();
        app.redraw();
    } else {
        applyNativeBraceHeads();
        doc.selection = null;
        for (var s = 0; s < previewGroups.length; s++) {
            try { previewGroups[s].selected = true; } catch (reselectError) {}
        }
    }

    // -------------------------------------------------------
    // 미리보기
    // -------------------------------------------------------
    function updatePreview() {
        clearPreview();
        if (previewEnabled) {
            setOriginalsHidden(true);
            buildPreview();
        } else {
            restoreOriginals();
        }
        app.redraw();
    }

    function buildPreview() {
        for (var i = 0; i < targets.length; i++) {
            var group = makeBrace(targets[i]);
            if (group === null) continue;
            moveItem(group, offsetXmm * MM_TO_PT, offsetYmm * MM_TO_PT);
            previewGroups.push(group);
        }
    }

    function clearPreview() {
        for (var i = 0; i < previewGroups.length; i++) {
            try { previewGroups[i].remove(); } catch (e) {}
        }
        previewGroups = [];
        previewParts = [];
    }

    function movePreview(deltaX, deltaY) {
        for (var i = 0; i < previewGroups.length; i++) {
            moveItem(previewGroups[i], deltaX, deltaY);
        }
    }

    function moveItem(item, deltaX, deltaY) {
        if (item === null || (deltaX === 0 && deltaY === 0)) return;
        try { item.translate(deltaX, deltaY); } catch (e) {}
    }

    function setOriginalsHidden(hidden) {
        for (var i = 0; i < targets.length; i++) {
            try { targets[i].hidden = hidden; } catch (e) {}
        }
    }

    function restoreOriginals() {
        for (var i = 0; i < targets.length; i++) {
            try { targets[i].hidden = originalHidden[i]; } catch (e) {}
        }
    }

    // -------------------------------------------------------
    // 한 직선을 두 조각으로 나누고 화살표를 붙인다 (원본은 그대로 둔다)
    // -------------------------------------------------------
    function makeBrace(path) {
        var a, b;
        try {
            a = path.pathPoints[0].anchor;
            b = path.pathPoints[1].anchor;
        } catch (pointError) {
            return null;
        }

        // 가로/세로 판정은 더 긴 축을 따른다 (사선은 가까운 쪽으로 본다)
        var horizontal = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]);

        // 바깥 → 안쪽 순서가 되도록 시작점을 왼쪽(가로) 또는 위쪽(세로)으로 맞춘다
        var first = a, second = b;
        if (horizontal ? (a[0] > b[0]) : (a[1] < b[1])) {
            first = b;
            second = a;
        }

        var swap = horizontal ? flipHorizontalLine : flipVerticalLine;
        var outerKind = swap ? "inner" : "outer";
        var innerKind = swap ? "outer" : "inner";

        var mid = [(first[0] + second[0]) / 2, (first[1] + second[1]) / 2];

        var group = path.parent.groupItems.add();
        group.move(path, ElementPlacement.PLACEBEFORE);

        // 원본을 복제해 색·레이어 같은 나머지 속성을 그대로 물려받는다
        var head = makeSegment(path, group, first, mid);
        var tail = makeSegment(path, group, mid, second);

        // 시작점이 바깥, 끝점이 가운데인 조각 / 그 반대인 조각
        var parts = [addBraceHeads(group, head, outerKind, innerKind), addBraceHeads(group, tail, innerKind, outerKind)];
        for (var p = 0; p < parts.length; p++) {
            if (parts[p] !== null) previewParts.push(parts[p]);
        }

        return group;
    }

    function makeSegment(path, group, startPoint, endPoint) {
        var segment = path.duplicate(group, ElementPlacement.PLACEATEND);
        segment.setEntirePath([[startPoint[0], startPoint[1]], [endPoint[0], endPoint[1]]]);
        segment.closed = false;
        segment.hidden = false;
        segment.stroked = true;
        segment.strokeWidth = STROKE_WIDTH;
        return segment;
    }

    // -------------------------------------------------------
    // 대상 수집
    // -------------------------------------------------------
    function collectStraightPaths(items, out) {
        if (!items) return;
        for (var i = 0; i < items.length; i++) {
            collectStraightPath(items[i], out);
        }
    }

    function collectStraightPath(item, out) {
        if (!item) return;

        if (item.typename === "GroupItem") {
            for (var i = 0; i < item.pageItems.length; i++) {
                collectStraightPath(item.pageItems[i], out);
            }
        } else if (item.typename === "CompoundPathItem") {
            for (var j = 0; j < item.pathItems.length; j++) {
                collectStraightPath(item.pathItems[j], out);
            }
        } else if (item.typename === "PathItem" && !item.closed && item.pathPoints.length === 2) {
            out.push(item);
        }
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
        input.preferredSize.width = INPUT_WIDTH;
        var slider = row.add("scrollbar", undefined, value, minimum, maximum);
        slider.stepdelta = step;
        slider.jumpdelta = step * 10;
        slider.preferredSize.width = SLIDER_WIDTH;
        var reset = row.add("button", undefined, "R");
        reset.preferredSize.width = RESET_BUTTON_WIDTH;
        reset.helpTip = "처음 값으로 되돌리기";
        return {
            input: input, slider: slider, reset: reset,
            min: minimum, max: maximum, step: step, decimals: decimals
        };
    }

    function setRowValue(controls, value) {
        value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
        controls.input.text = formatNumber(value, controls.decimals);
        try { controls.slider.value = value; } catch (e) {}
    }

    function bindPositionRow(controls, getter, setter, isX, initial) {
        function commit(value) {
            value = clamp(roundTo(value, rowStep(controls)), controls.min, controls.max);
            var delta = (value - getter()) * MM_TO_PT;
            setter(value);
            controls.input.text = formatNumber(value, controls.decimals);
            try { controls.slider.value = value; } catch (e) {}
            if (delta === 0) return;
            movePreview(isX ? delta : 0, isX ? 0 : delta);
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

    // 값이 바뀌면 옵션에 쓰고 미리보기를 다시 그린다
    function bindScaleRow(controls, getter, setter, initial) {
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
        var parts = [
            "v3",
            flipHorizontalLine ? "1" : "0",
            flipVerticalLine ? "1" : "0",
            offsetXmm,
            offsetYmm,
            previewEnabled ? "1" : "0",
            headScale
        ];
        try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
    }

    function applySettings() {
        var raw = "";
        try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
        if (!raw) return;
        var p = raw.split("|");
        if (p[0] !== "v3" || p.length < 7) return;
        flipHorizontalLine = (p[1] === "1");
        flipVerticalLine = (p[2] === "1");
        offsetXmm = restoreNumber(p[3], offsetXmm);
        offsetYmm = restoreNumber(p[4], offsetYmm);
        previewEnabled = (p[5] === "1");
        var scale = parseNumber(p[6]);
        if (scale !== null) headScale = clamp(roundTo(scale, 10), HEAD_RANGE[0], HEAD_RANGE[1]);
    }

    function restoreNumber(text, fallback) {
        var value = parseNumber(text);
        if (value === null) return fallback;
        return clamp(value, -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
    }

    // 끝 tip, 방향 단위 벡터 d(바깥쪽), 배율 k로 갈고리 촉의 베지어 점 [{a, l, r}].
    // 일러스트레이터는 시작 화살촉을 끝 화살촉의 거울상으로 놓으므로 패스의 시작 끝(mirror)은 옆 방향을 뒤집는다
    function braceHeadPoints(kind, tip, d, k, mirror) {
        var n = mirror ? [d[1], -d[0]] : [-d[1], d[0]], poly = BRACE_HEADS[kind], out = [];
        function at(p) {
            return [tip[0] - d[0] * p[1] * k + n[0] * p[0] * k, tip[1] - d[1] * p[1] * k + n[1] * p[0] * k];
        }
        for (var i = 0; i < poly.length; i++) out.push({a: at(poly[i].a), l: at(poly[i].l), r: at(poly[i].r)});
        return out;
    }

    // 갈고리 촉 도형 하나를 group에 채워 그린다
    function addBraceHead(group, kind, tip, d, k, color, mirror) {
        var pts = braceHeadPoints(kind, tip, d, k, mirror), anchors = [], i;
        for (i = 0; i < pts.length; i++) anchors.push(pts[i].a);
        var head = group.pathItems.add();
        head.setEntirePath(anchors);
        for (i = 0; i < pts.length; i++) {
            head.pathPoints[i].leftDirection = pts[i].l;
            head.pathPoints[i].rightDirection = pts[i].r;
        }
        head.closed = true;
        head.stroked = false;
        head.filled = true;
        head.fillColor = color;
        return head;
    }

    // 두 점 직선(segment)의 양 끝에 갈고리 촉을 단다: 선 끝을 촉 뿌리까지 줄이고 같은 그룹에 촉 도형을 더한다.
    // 확인 뒤 획 화살촉으로 바꿀 때 쓰도록 조각 정보(줄인 길이 back, 그린 촉)를 돌려준다
    function addBraceHeads(group, segment, startKind, endKind) {
        var a = segment.pathPoints[0].anchor, b = segment.pathPoints[1].anchor;
        var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy);
        if (len === 0) return null;
        var u = [dx / len, dy / len], k = STROKE_WIDTH * headScale / 100, back = BRACE_HEAD_BACK * k;
        var color = segment.strokeColor;
        if (len > 2 * back) {
            var first = [a[0] + u[0] * back, a[1] + u[1] * back], last = [b[0] - u[0] * back, b[1] - u[1] * back];
            segment.pathPoints[0].anchor = first;
            segment.pathPoints[0].leftDirection = first;
            segment.pathPoints[0].rightDirection = first;
            segment.pathPoints[1].anchor = last;
            segment.pathPoints[1].leftDirection = last;
            segment.pathPoints[1].rightDirection = last;
        }
        var startHead = addBraceHead(group, startKind, a, [-u[0], -u[1]], k, color, true);
        var endHead = addBraceHead(group, endKind, b, u, k, color, false);
        startHead.name = "중괄호 촉";
        endHead.name = "중괄호 촉";
        return {segment: segment, heads: [startHead, endHead], startKind: startKind, endKind: endKind, back: len > 2 * back ? back : 0};
    }

    // -------------------------------------------------------
    // 확인 뒤: 그린 갈고리를 일러스트레이터 화살표 7·6(획 화살촉)으로 바꾼다 (2026-12-11)
    // 일러는 시작 화살촉을 끝 화살촉의 거울상으로 놓아 화살표 6은 두 끝 모두 진행 방향 왼쪽, 7은 오른쪽으로 굽는다.
    // 그래서 그린 갈고리의 종류(바깥 7·가운데 6)를 시작·끝 그대로 획 화살촉 이름으로 쓴다
    // -------------------------------------------------------
    function applyNativeBraceHeads() {
        if (previewParts.length === 0 || String(app.locale).indexOf("ko") !== 0) return;
        var actions = [], byName = {}, i, j;
        for (i = 0; i < previewParts.length; i++) {
            var name = previewParts[i].startKind + "_" + previewParts[i].endKind;
            if (!byName[name]) {
                byName[name] = {name: name, start: NATIVE_ARROW_NAMES[previewParts[i].startKind], end: NATIVE_ARROW_NAMES[previewParts[i].endKind], parts: []};
                actions.push(byName[name]);
            }
            byName[name].parts.push(previewParts[i]);
        }
        // 획 화살촉은 끝이 패스 끝에 오므로 뿌리까지 줄였던 선을 원래 끝까지 늘린다
        for (i = 0; i < previewParts.length; i++) {
            previewParts[i].done = false;
            extendSegment(previewParts[i].segment, previewParts[i].back);
        }
        var file = new File(Folder.temp + "/RegionBrace_Arrowheads.aia");
        try {
            try { app.unloadAction(BRACE_ACTION_SET, ""); } catch (staleError) {}
            file.encoding = "UTF-8";
            file.lineFeed = "Unix";
            if (!file.open("w")) throw new Error("action file");
            file.write(braceActionText(BRACE_ACTION_SET, actions, headScale));
            file.close();
            app.loadAction(file);
            for (i = 0; i < actions.length; i++) {
                doc.selection = null;
                for (j = 0; j < actions[i].parts.length; j++) actions[i].parts[j].segment.selected = true;
                app.doScript(actions[i].name, BRACE_ACTION_SET);
                for (j = 0; j < actions[i].parts.length; j++) actions[i].parts[j].done = true;
            }
        } catch (actionError) {
            // 실패한 조각은 아래에서 그린 갈고리로 되돌린다
        } finally {
            try { app.unloadAction(BRACE_ACTION_SET, ""); } catch (unloadError) {}
            try { file.remove(); } catch (removeError) {}
        }
        for (i = 0; i < previewParts.length; i++) {
            var part = previewParts[i];
            if (part.done) {
                for (j = 0; j < part.heads.length; j++) {
                    try { part.heads[j].remove(); } catch (headError) {}
                }
            } else {
                extendSegment(part.segment, -part.back);
            }
        }
    }

    // 두 점 직선의 양 끝을 방향을 따라 back만큼 늘인다(음수면 줄인다)
    function extendSegment(segment, back) {
        if (!back) return;
        var a = segment.pathPoints[0].anchor, b = segment.pathPoints[1].anchor;
        var dx = b[0] - a[0], dy = b[1] - a[1], len = Math.sqrt(dx * dx + dy * dy);
        if (len === 0) return;
        var u = [dx / len, dy / len];
        setSegmentPoint(segment.pathPoints[0], [a[0] - u[0] * back, a[1] - u[1] * back]);
        setSegmentPoint(segment.pathPoints[1], [b[0] + u[0] * back, b[1] + u[1] * back]);
    }

    function setSegmentPoint(point, p) {
        point.anchor = p;
        point.leftDirection = p;
        point.rightDirection = p;
    }

    // 획 설정 액션(.aia) 글: 액션마다 시작·끝 화살촉 이름, 크기 %, 촉 정렬 "패스 끝의 팁"(0)
    function braceActionText(setName, actions, scale) {
        var lines = ["/version 3", "/name [ " + utf8Hex(setName).bytes, "\t" + utf8Hex(setName).hex, "]", "/isOpen 1", "/actionCount " + actions.length];
        function ustring(index, key, text) {
            var u = utf8Hex(text);
            lines.push("\t\t/parameter-" + index + " {", "\t\t\t/key " + key, "\t\t\t/showInPalette -1", "\t\t\t/type (ustring)",
                "\t\t\t/value [ " + u.bytes, "\t\t\t\t" + u.hex, "\t\t\t]", "\t\t}");
        }
        function real(index, key, value) {
            lines.push("\t\t/parameter-" + index + " {", "\t\t\t/key " + key, "\t\t\t/showInPalette -1", "\t\t\t/type (real)", "\t\t\t/value " + value, "\t\t}");
        }
        for (var i = 0; i < actions.length; i++) {
            var actionName = utf8Hex(actions[i].name), tip = utf8Hex("\uD328\uC2A4 \uB05D\uC758 \uD301");   // 패스 끝의 팁
            lines.push("/action-" + (i + 1) + " {", "\t/name [ " + actionName.bytes, "\t\t" + actionName.hex, "\t]",
                "\t/keyIndex 0", "\t/colorIndex 0", "\t/isOpen 1", "\t/eventCount 1", "\t/event-1 {",
                "\t\t/useRulersIn1stQuadrant 0", "\t\t/internalName (ai_plugin_setStroke)", "\t\t/localizedName [ 10", "\t\t\t536574205374726f6b65", "\t\t]",
                "\t\t/isOpen 1", "\t\t/isOn 1", "\t\t/hasDialog 0", "\t\t/parameterCount 5");
            ustring(1, 1634231345, actions[i].start);   // 시작 화살촉
            ustring(2, 1634231346, actions[i].end);     // 끝 화살촉
            real(3, 1634951985, scale);                 // 시작 크기 %
            real(4, 1634951986, scale);                 // 끝 크기 %
            lines.push("\t\t/parameter-5 {", "\t\t\t/key 1634230636", "\t\t\t/showInPalette -1", "\t\t\t/type (enumerated)",
                "\t\t\t/name [ " + tip.bytes, "\t\t\t\t" + tip.hex, "\t\t\t]", "\t\t\t/value 0", "\t\t}");
            lines.push("\t}", "}");
        }
        return lines.join("\n") + "\n";
    }

    // 문자열의 UTF-8 바이트를 소문자 hex로 (액션 파일의 이름·문자열 값 형식)
    function utf8Hex(text) {
        var encoded = encodeURIComponent(text), hex = "", bytes = 0;
        for (var i = 0; i < encoded.length; i++) {
            if (encoded.charAt(i) === "%") {
                hex += encoded.substr(i + 1, 2);
                i += 2;
            } else {
                var h = encoded.charCodeAt(i).toString(16);
                hex += (h.length < 2 ? "0" : "") + h;
            }
            bytes++;
        }
        return {hex: hex.toLowerCase(), bytes: bytes};
    }

})();
