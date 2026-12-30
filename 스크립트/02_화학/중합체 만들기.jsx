// PolymerMaker.jsx ─ Illustrator ExtendScript (Standalone UI Version + Grouping + Multi-Path + Save Settings + Extra Options + UI Aligned + Centered Radios)
#target illustrator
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
    // ── 1. 사전 확인 ────────────────────────
    if (app.documents.length === 0) {
        alert("열려있는 문서가 없습니다.");
        return;
    }
    
    var doc = app.activeDocument;
    var sel = doc.selection;
    
    // 선택된 객체 중 일반 패스(PathItem)만 배열로 수집
    var selectedPaths = [];
    if (sel && sel.length > 0) {
        for (var i = 0; i < sel.length; i++) {
            if (sel[i].typename === "PathItem") {
                selectedPaths.push(sel[i]);
            }
        }
    }
    
    if (selectedPaths.length === 0) {
        alert("선택 툴(까만 화살표)로 곡선(Path)을 하나 이상 선택한 후 실행하세요.");
        return;
    }

    // ── 1-5. 저장된 환경설정 불러오기 ────────────────────────
    var PREF_PREFIX = "PolymerMaker_";
    // 처음 값: R 버튼이 되돌아가는 값이자 저장값이 없을 때 쓰는 값
    var DEFAULTS = {width: 6, rectH: 4, rectR: 0.7, gap: 1, shapeStroke: 1, connStroke: 1, innerK: 0, offsetX: 0, offsetY: 0};
    function readOption(key) {
        try { return app.preferences.getStringPreference(PREF_PREFIX + key); }
        catch (e) { return ""; }
    }
    function writeOption(key, value) {
        try { app.preferences.setStringPreference(PREF_PREFIX + key, value); } catch (e) {}
    }
    function restoreAminoMode() {
        try {
            var value = app.preferences.getStringPreference("PolymerMaker/AminoSettings");
            if (value === "v1|monomer") return "monomer";
        } catch (preferenceError) {}
        return "residue";
    }
    var savedAminoMode = restoreAminoMode();
    var savedShape = readOption("Shape") || "circle";
    var savedWidth = readOption("Width") || String(DEFAULTS.width);
    var savedGap = readOption("Gap") || String(DEFAULTS.gap);
    var savedShapeStroke = readOption("ShapeStroke") || String(DEFAULTS.shapeStroke);
    var savedConnStroke = readOption("ConnStroke") || String(DEFAULTS.connStroke);
    var savedInnerK = readOption("InnerK") || String(DEFAULTS.innerK);
    // 헥사 코드는 특수한 경우에만 쓰므로 기본은 빈 값(= K값 사용)
    var savedHexColor = readOption("InnerHex") || "";
    var savedShade = readOption("Shade") === "true";
    // 둥근 사각형 높이·모서리 둥글기: 저장값이 없는 옛 사용자는 예전 모양(너비의 2/3, 너비의 0.11배) 그대로 시작한다
    var legacyRectWidth = parseFloat(readOption("Width"));
    var savedRectH = readOption("RectH") ||
        (isNaN(legacyRectWidth) ? String(DEFAULTS.rectH) : formatValue(legacyRectWidth * 2 / 3));
    var savedRectR = readOption("RectR") ||
        (isNaN(legacyRectWidth) ? String(DEFAULTS.rectR) : formatValue(legacyRectWidth * 0.11));

    var MM = 2.834645; // mm to points conversion
    var SAMPLES = 2000;
    var savedOffsetX = readOption("OffsetX") || String(DEFAULTS.offsetX);
    var savedOffsetY = readOption("OffsetY") || String(DEFAULTS.offsetY);

    var POSITION_LIMIT_MM = 100;
    var OFFSET_STEP_MM = 0.1;
    var offsetXmm = restoreOffset(savedOffsetX);
    var offsetYmm = restoreOffset(savedOffsetY);
    var previewEnabled = true;
    var preview = null;
    var previewAminoPalette;
    var pathMetrics = [];      // 패스는 변하지 않으므로 길이 계산은 한 번만 하고 재사용
    var originalHidden = [];

    // ── 2. ScriptUI 창 구성 ────────────────────────────────────────────
    var win = new Window("dialog", "중합체 생성기");
    win.orientation = "column";
    win.alignChildren = ["fill", "top"];
    
    // 단위체 모양 선택 패널 (중앙 정렬 및 일정 간격 배분)
    var panelShape = win.add("panel", undefined, "단위체 모양 선택");
    panelShape.orientation = "row";
    panelShape.alignChildren = ["center", "center"]; // 중앙 정렬
    panelShape.margins = 15;
    panelShape.spacing = 20; // 라디오 버튼 사이의 일정 간격

    var rCircle = panelShape.add("radiobutton", undefined, "원");
    var rRect = panelShape.add("radiobutton", undefined, "둥근 사각형");
    var rHex = panelShape.add("radiobutton", undefined, "육각형");
    var rRandom = panelShape.add("radiobutton", undefined, "랜덤");
    var rAmino = panelShape.add("radiobutton", undefined, "아미노산");
    var btnShuffle = panelShape.add("button", undefined, "랜덤 재배치");

    if (savedShape === "rect") rRect.value = true;
    else if (savedShape === "hex") rHex.value = true;
    else if (savedShape === "random") rRandom.value = true;
    else if (savedShape === "amino") rAmino.value = true;
    else rCircle.value = true;

    // 크기, 간격 및 굵기 패널 (2줄 배치, 좌우 버튼으로 증감)
    var panelSize = win.add("panel", undefined, "크기 및 굵기 설정");
    panelSize.orientation = "column";
    panelSize.alignChildren = ["left", "top"];
    panelSize.margins = 15;
    panelSize.spacing = 10;

    var aminoRow = panelSize.add("group");
    aminoRow.add("statictext", undefined, "아미노산 형태");
    var aminoMode = aminoRow.add("dropdownlist", undefined, ["연결된 잔기", "개별 단위체"]);
    aminoMode.selection = savedAminoMode === "monomer" ? 1 : 0;
    aminoMode.helpTip = "단위체는 양끝 돌출부를 표시합니다. 잔기는 결합된 방향으로 배열합니다.";

    var fieldW = addNumberField(panelSize, "단위체 너비 (mm):", 120, savedWidth, 0.2, 1, 100, DEFAULTS.width);
    // 둥근 사각형일 때만 쓰는 행. 둥글기의 최댓값은 너비·높이 중 짧은 쪽의 절반이라 syncRadiusLimit이 맞춘다
    var fieldRH = addNumberField(panelSize, "단위체 높이 (mm):", 120, savedRectH, 0.1, 1, 100, DEFAULTS.rectH);
    var fieldRR = addNumberField(panelSize, "모서리 둥글기 (mm):", 120, savedRectR, 0.1, 0, 50, DEFAULTS.rectR);
    var fieldSW = addNumberField(panelSize, "단위체 선 굵기 (pt):", 120, savedShapeStroke, 0.1, 0, 20, DEFAULTS.shapeStroke);
    var fieldG = addNumberField(panelSize, "연결선 길이 (mm):", 120, savedGap, 0.1, 0, 50, DEFAULTS.gap);
    var fieldCSW = addNumberField(panelSize, "연결선 굵기 (pt):", 120, savedConnStroke, 0.1, 0, 20, DEFAULTS.connStroke);

    var inW = fieldW.input;
    var inRH = fieldRH.input;
    var inRR = fieldRR.input;
    var inSW = fieldSW.input;
    var inG = fieldG.input;
    var inCSW = fieldCSW.input;

    // 옵션 및 색상 패널
    var panelOpt = win.add("panel", undefined, "색상 옵션");
    panelOpt.orientation = "column";
    panelOpt.alignChildren = ["left", "center"];
    panelOpt.margins = 15;

    var groupColor = panelOpt.add("group");
    var fieldK = addNumberField(groupColor, "내부 컬러 (K):", 90, savedInnerK, 10, 0, 100, DEFAULTS.innerK);

    var groupHex = groupColor.add("group");
    groupHex.margins = [15, 0, 0, 0];
    groupHex.add("statictext", undefined, "특수 색상 Hex (비우면 K값): #");
    var inHexColor = groupHex.add("edittext", undefined, savedHexColor);
    inHexColor.characters = 8;

    var groupShade = panelOpt.add("group");
    groupShade.alignChildren = ["left", "center"];
    var chkShade = groupShade.add("checkbox", undefined, "내부 컬러 무시하고 단위체 내부 랜덤 음영(그레이스케일) 적용");
    chkShade.value = savedShade;
    var btnShadeShuffle = groupShade.add("button", undefined, "음영 재배치");

    // 위치 이동 패널
    var panelPosition = win.add("panel", undefined, "위치");
    panelPosition.orientation = "column";
    panelPosition.alignChildren = ["left", "top"];
    panelPosition.margins = 15;
    panelPosition.spacing = 10;
    var fieldOffsetX = addNumberField(panelPosition, "가로 (mm):", 120, offsetXmm,
        OFFSET_STEP_MM, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetX);
    var fieldOffsetY = addNumberField(panelPosition, "세로 (mm):", 120, offsetYmm,
        OFFSET_STEP_MM, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetY);
    // 위치는 도형을 다시 만들지 않고 미리보기만 옮긴다
    bindOffsetField(fieldOffsetX, true);
    bindOffsetField(fieldOffsetY, false);

    // 하단 버튼
    var groupBtn = win.add("group");
    groupBtn.alignment = ["right", "top"];
    var chkPreview = groupBtn.add("checkbox", undefined, "미리보기");
    chkPreview.value = true;
    // 입력칸에서 엔터를 쳐도 실행되지 않도록 기본 버튼을 두지 않는다
    var btnOk = groupBtn.add("button", undefined, "중합체 생성기");
    try { win.defaultElement = null; } catch (defaultError) {}
    var btnCancel = groupBtn.add("button", undefined, "취소", {name: "cancel"});

    function onShapeChange() {
        syncRectFields();
        updatePreview();
    }
    rCircle.onClick = onShapeChange;
    rRect.onClick = onShapeChange;
    rHex.onClick = onShapeChange;
    rRandom.onClick = onShapeChange;
    rAmino.onClick = onShapeChange;
    aminoMode.onChange = onShapeChange;
    fieldW.onCommit = fieldRH.onCommit = function () {
        syncRadiusLimit();
        updatePreview();
    };
    syncRadiusLimit();
    syncRectFields();
    btnShuffle.onClick = function () {
        rollShapeSequence();
        updatePreview();
    };
    btnShadeShuffle.onClick = function () {
        rollShadeSequence();
        updatePreview();
    };
    inHexColor.onChanging = updatePreview;
    chkShade.onClick = updatePreview;
    chkPreview.onClick = function () {
        previewEnabled = chkPreview.value;
        updatePreview();
    };

    // 라벨 · 입력칸 · 슬라이더를 한 줄에 배치. 슬라이더를 끌면 step 단위로 값이 바뀐다.
    function addNumberField(parent, labelText, labelWidth, initialValue, step, minimum, maximum, defaultValue) {
        // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
        var group = parent.add("group");
        group.orientation = "row";
        group.alignChildren = ["left", "center"];
        var label = group.add("statictext", undefined, labelText);
        label.preferredSize.width = labelWidth;
        var initial = parseFloat(initialValue);
        if (!isFinite(initial) || initial < minimum || initial > maximum) initial = defaultValue;
        var field = {group: group, step: step, minimum: minimum, maximum: maximum, syncing: false};
        initial = clampField(field, initial);
        var input = group.add("edittext", undefined, formatValue(initial));
        input.characters = 5;
        input.justify = "center";
        var slider = group.add("scrollbar", undefined, initial, minimum, maximum);
        slider.stepdelta = step;
        slider.jumpdelta = step * 10;
        slider.preferredSize.width = 196;
        field.input = input;
        field.slider = slider;

        slider.onChanging = function () {
            if (field.syncing) return;
            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
            var sliderStep = Number(slider.stepdelta);
            if (!(sliderStep > 0)) sliderStep = field.step;
            var stepped = Math.round(slider.value / sliderStep) * sliderStep;
            input.text = formatValue(clampField(field, stepped));
            commitField(field);
        };
        input.onChanging = function () { commitField(field); };
        input.onChange = function () {
            var value = parseFloat(input.text);
            if (isNaN(value)) value = field.minimum;
            value = clampField(field, value);
            input.text = formatValue(value);
            field.syncing = true;
            slider.value = value;
            field.syncing = false;
            commitField(field);
        };
        var reset = group.add("button", undefined, "R");
        reset.preferredSize.width = 34;
        reset.helpTip = "처음 값으로 되돌리기";
        reset.onClick = function () {
            input.text = formatValue(defaultValue);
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
        field.onCommit = function () {
            var value = parseFloat(field.input.text);
            if (isNaN(value)) return;
            value = clampField(field, value);
            var delta = (value - (isX ? offsetXmm : offsetYmm)) * MM;
            if (isX) offsetXmm = value;
            else offsetYmm = value;
            if (delta === 0) return;
            if (!preview) return;
            moveGroups(preview.groups, isX ? delta : 0, isX ? 0 : delta);
            app.redraw();
        };
    }

    function moveGroups(groups, deltaX, deltaY) {
        if (!groups || (deltaX === 0 && deltaY === 0)) return;
        for (var i = 0; i < groups.length; i++) {
            try { groups[i].translate(deltaX, deltaY); } catch (e) {}
        }
    }

    function restoreOffset(text) {
        var value = parseFloat(text);
        if (isNaN(value) || Math.abs(value) > 100) return 0;
        return value;
    }

    // 둥글기는 너비·높이 중 짧은 쪽의 절반까지만 된다. 슬라이더 끝과 입력값을 그 한계에 맞춘다
    function syncRadiusLimit() {
        var w = parseFloat(inW.text), h = parseFloat(inRH.text);
        if (isNaN(w) || isNaN(h)) return;
        var limit = Math.min(w, h) / 2;
        fieldRR.maximum = limit;
        fieldRR.slider.maxvalue = limit;
        var r = parseFloat(inRR.text);
        if (!isNaN(r) && r > limit) {
            inRR.text = formatValue(limit);
            fieldRR.slider.value = limit;
        }
    }

    // 둥근 사각형과 아미노산 몸체는 높이와 둥글기 설정을 공유한다.
    function syncRectFields() {
        fieldRH.group.enabled = rRect.value || rAmino.value;
        fieldRR.group.enabled = rRect.value || rAmino.value;
        aminoRow.enabled = rAmino.value;
        fieldCSW.group.enabled = !rAmino.value || aminoMode.selection.index === 0;
        panelOpt.enabled = !rAmino.value;
    }

    function clampField(field, value) {
        if (value < field.minimum) value = field.minimum;
        if (field.maximum !== undefined && value > field.maximum) value = field.maximum;
        return value;
    }

    function formatValue(value) {
        if (isNaN(value)) return "0";
        return String(Math.round(value * 100) / 100);
    }

    // ── 3. 수학 및 그리기 로직 함수 ────────────────────────────────────
    function cubicBezier(t, p0, p1, p2, p3) {
        var u = 1 - t;
        return u*u*u*p0 + 3*u*u*t*p1 + 3*u*t*t*p2 + t*t*t*p3;
    }
    function cubicBezierDeriv(t, p0, p1, p2, p3) {
        var u = 1 - t;
        return 3*(u*u*(p1-p0) + 2*u*t*(p2-p1) + t*t*(p3-p2));
    }
    function getPointOnPath(pathItem, t) {
        var pts    = pathItem.pathPoints;
        var numSeg = pathItem.closed ? pts.length : pts.length - 1;
        if (numSeg <= 0) return { x: pts[0].anchor[0], y: pts[0].anchor[1], angle: 0 };
        var scaled = t * numSeg;
        var segIdx = Math.floor(scaled);
        if (segIdx >= numSeg) segIdx = numSeg - 1;
        var lt = scaled - segIdx;
        var p0 = pts[segIdx];
        var p1 = pts[(segIdx + 1) % pts.length];
        var x  = cubicBezier(lt, p0.anchor[0], p0.rightDirection[0], p1.leftDirection[0], p1.anchor[0]);
        var y  = cubicBezier(lt, p0.anchor[1], p0.rightDirection[1], p1.leftDirection[1], p1.anchor[1]);
        var dx = cubicBezierDeriv(lt, p0.anchor[0], p0.rightDirection[0], p1.leftDirection[0], p1.anchor[0]);
        var dy = cubicBezierDeriv(lt, p0.anchor[1], p0.rightDirection[1], p1.leftDirection[1], p1.anchor[1]);
        if (dx === 0 && dy === 0) {
            dx = p1.anchor[0] - p0.anchor[0];
            dy = p1.anchor[1] - p0.anchor[1];
        }
        return { x: x, y: y, angle: Math.atan2(dy, dx) * 180 / Math.PI };
    }
    function buildCumLen(pathItem, SAMPLES) {
        var cum = [0], prev = getPointOnPath(pathItem, 0), total = 0;
        for (var i = 1; i <= SAMPLES; i++) {
            var cur = getPointOnPath(pathItem, i / SAMPLES);
            var dx = cur.x - prev.x, dy = cur.y - prev.y;
            total += Math.sqrt(dx*dx + dy*dy);
            cum.push(total);
            prev = cur;
        }
        return { cum: cum, total: total };
    }
    function getTAtLength(cum, SAMPLES, target) {
        var lo = 0, hi = SAMPLES;
        while (lo < hi) {
            var mid = Math.floor((lo + hi) / 2);
            if (cum[mid] < target) lo = mid + 1; else hi = mid;
        }
        if (lo === 0) return 0;
        if (lo > SAMPLES) return 1;
        var p = cum[lo-1], n = cum[lo];
        return (lo - 1 + ((n > p) ? (target - p) / (n - p) : 0)) / SAMPLES;
    }
    function rotatePoint(x, y, cx, cy, angleDeg) {
        var rad = angleDeg * Math.PI / 180;
        var cos = Math.cos(rad), sin = Math.sin(rad);
        return [cos*(x-cx) - sin*(y-cy) + cx, sin*(x-cx) + cos*(y-cy) + cy];
    }
    
    // 색상 관련 함수
    var graySteps = [10, 20, 30, 40, 50, 60, 70, 80];
    // 음영·랜덤 모양 순서를 미리 뽑아두고 매번 같은 순서로 쓴다.
    // 미리보기를 갱신할 때마다 새로 섞이면 결과를 판단할 수 없기 때문이다.
    // "랜덤 재배치" 버튼이 이 순서를 새로 뽑는다.
    var randomShapePool = ["circle", "tri", "square", "penta", "hexa"];
    var shadeSequence = [];
    var shapeSequence = [];
    rollShadeSequence();
    rollShapeSequence();

    function rollShadeSequence() {
        shadeSequence = [];
        for (var s = 0; s < 512; s++) {
            shadeSequence.push(graySteps[Math.floor(Math.random() * graySteps.length)]);
        }
    }

    function rollShapeSequence() {
        shapeSequence = [];
        for (var s = 0; s < 512; s++) {
            shapeSequence.push(randomShapePool[Math.floor(Math.random() * randomShapePool.length)]);
        }
    }
    // 회색을 문서 색상 모드에 맞춰 만든다.
    // GrayColor를 쓰면 개체 색 공간이 그레이스케일이 되어, 나중에 색상 피커로
    // 색을 바꿀 때 회색으로 되돌아간다(견본은 정상). 그래서 쓰지 않는다.
    function makeGray(k) {
        if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
            var cmyk = new CMYKColor();
            cmyk.cyan = 0; cmyk.magenta = 0; cmyk.yellow = 0; cmyk.black = k;
            return cmyk;
        }
        var v = Math.round(255 * (1 - k / 100));
        var rgb = new RGBColor();
        rgb.red = v; rgb.green = v; rgb.blue = v;
        return rgb;
    }

    function getShadeFill(index) {
        return makeGray(shadeSequence[index % shadeSequence.length]);
    }
    // 내부 색: 헥사 코드가 비어 있으면 K값, 값이 있으면 헥사 코드를 쓴다
    function getInnerFill(innerK, hexCode) {
        var hex = String(hexCode).replace(/^\s+|\s+$/g, "").replace(/^#/, "");
        if (hex !== "") return getHexFill(hex);
        return makeGray(innerK);
    }

    function getHexFill(hex) {
        hex = hex.replace(/^#/, '');
        if (hex.length === 3) hex = hex[0]+hex[0]+hex[1]+hex[1]+hex[2]+hex[2];
        if (!/^[0-9a-f]{6}$/i.test(hex)) hex = "FFFFFF"; // 형식이 맞지 않으면 기본 흰색
        var c = new RGBColor();
        c.red = parseInt(hex.substring(0, 2), 16);
        c.green = parseInt(hex.substring(2, 4), 16);
        c.blue = parseInt(hex.substring(4, 6), 16);
        return c;
    }

    // 그리기 함수들
    function drawLine(container, x0, y0, x1, y1, strokeW, strokeColor) {
        var line = container.pathItems.add();
        line.setEntirePath([[x0, y0], [x1, y1]]);
        line.closed      = false;
        line.filled      = false;
        line.stroked     = true;
        line.strokeColor = strokeColor;
        line.strokeWidth = strokeW;
        line.zOrder(ZOrderMethod.SENDTOBACK);
        return line;
    }
    function drawCircle(container, cx, cy, d, strokeW, strokeColor, fillColor) {
        var r = d / 2;
        var item = container.pathItems.ellipse(cy + r, cx - r, d, d);
        item.closed      = true;
        item.filled      = true;
        item.fillColor   = fillColor;
        item.stroked     = true;
        item.strokeColor = strokeColor;
        item.strokeWidth = strokeW;
        return item;
    }
    function drawRotatedHexagon(container, cx, cy, w, h, angleDeg, strokeW, strokeColor, fillColor) {
        var w2 = w / 2, h2 = h / 2;
        var sideW = w2 * 0.53;
        var localPts = [ [-sideW, h2], [sideW, h2], [w2, 0], [sideW, -h2], [-sideW, -h2], [-w2, 0] ];
        var item = container.pathItems.add();
        item.closed      = true;
        item.filled      = true;
        item.fillColor   = fillColor;
        item.stroked     = true;
        item.strokeColor = strokeColor;
        item.strokeWidth = strokeW;
        for (var i = 0; i < localPts.length; i++) {
            var lp = localPts[i];
            var rotated = rotatePoint(cx + lp[0], cy + lp[1], cx, cy, angleDeg);
            var pp = item.pathPoints.add();
            pp.anchor = rotated;
            pp.leftDirection = rotated;
            pp.rightDirection = rotated;
            pp.pointType = PointType.CORNER;
        }
        return item;
    }
    // 정다각형: 외접원 지름 d, 꼭짓점 하나가 진행 방향(+x)을 향하도록 배치 후 경로 각도만큼 회전.
    // 홀수 다각형은 반대쪽이 변의 중심이 되고, 짝수 다각형은 반대쪽도 꼭짓점이 된다.
    // (정사각형은 마름모 방향) 연결선 접점 계산은 getAttachHalfWidth와 짝을 이룬다.
    function drawRegularPolygon(container, cx, cy, d, sides, angleDeg, strokeW, strokeColor, fillColor) {
        var radius = d / 2;
        var startDeg = 0; // 꼭짓점을 진행 방향으로
        var item = container.pathItems.add();
        item.closed      = true;
        item.filled      = true;
        item.fillColor   = fillColor;
        item.stroked     = true;
        item.strokeColor = strokeColor;
        item.strokeWidth = strokeW;
        for (var i = 0; i < sides; i++) {
            var vertexRad = (startDeg + (360 / sides) * i) * Math.PI / 180;
            var local = [cx + radius * Math.cos(vertexRad), cy + radius * Math.sin(vertexRad)];
            var rotated = rotatePoint(local[0], local[1], cx, cy, angleDeg);
            var pp = item.pathPoints.add();
            pp.anchor = rotated;
            pp.leftDirection = rotated;
            pp.rightDirection = rotated;
            pp.pointType = PointType.CORNER;
        }
        return item;
    }

    var K_BEZIER = 0.5522847;
    function drawRoundedRotatedRect(container, cx, cy, w, h, r, angleDeg, strokeW, strokeColor, fillColor) {
        var hw = w / 2, hh = h / 2;
        var localPts = [
            { ax:  hw-r,  ay:  hh,   lx:  hw-r-K_BEZIER*r, ly:  hh,        rx:  hw-r+K_BEZIER*r, ry:  hh       },
            { ax:  hw,    ay:  hh-r, lx:  hw,        ly:  hh-r+K_BEZIER*r,  rx:  hw,       ry:  hh-r-K_BEZIER*r },
            { ax:  hw,    ay: -hh+r, lx:  hw,        ly: -hh+r+K_BEZIER*r,  rx:  hw,       ry: -hh+r-K_BEZIER*r },
            { ax:  hw-r,  ay: -hh,   lx:  hw-r+K_BEZIER*r,  ly: -hh,        rx:  hw-r-K_BEZIER*r, ry: -hh       },
            { ax: -hw+r,  ay: -hh,   lx: -hw+r+K_BEZIER*r,  ly: -hh,        rx: -hw+r-K_BEZIER*r, ry: -hh       },
            { ax: -hw,    ay: -hh+r, lx: -hw,        ly: -hh+r-K_BEZIER*r,  rx: -hw,       ry: -hh+r+K_BEZIER*r },
            { ax: -hw,    ay:  hh-r, lx: -hw,        ly:  hh-r-K_BEZIER*r,  rx: -hw,       ry:  hh-r+K_BEZIER*r },
            { ax: -hw+r,  ay:  hh,   lx: -hw+r-K_BEZIER*r,  ly:  hh,        rx: -hw+r+K_BEZIER*r, ry:  hh       }
        ];
        // 둥글기가 0이거나 짧은 변의 절반이면 이웃한 두 점이 같은 자리에 겹친다. 하나로 합쳐 앵커가 겹치지 않게 한다
        var merged = [];
        for (var m = 0; m < localPts.length; m++) {
            var prev = merged.length ? merged[merged.length - 1] : null;
            if (prev && samePoint(prev, localPts[m])) {
                prev.rx = localPts[m].rx;
                prev.ry = localPts[m].ry;
            } else {
                merged.push(localPts[m]);
            }
        }
        if (merged.length > 1 && samePoint(merged[0], merged[merged.length - 1])) {
            var tail = merged.pop();
            merged[0].lx = tail.lx;
            merged[0].ly = tail.ly;
        }
        var item = container.pathItems.add();
        item.closed      = true;
        item.filled      = true;
        item.fillColor   = fillColor;
        item.stroked     = true;
        item.strokeColor = strokeColor;
        item.strokeWidth = strokeW;
        for (var i = 0; i < merged.length; i++) {
            var lp     = merged[i];
            var anchor = rotatePoint(cx + lp.ax, cy + lp.ay, cx, cy, angleDeg);
            var left   = rotatePoint(cx + lp.lx, cy + lp.ly, cx, cy, angleDeg);
            var right  = rotatePoint(cx + lp.rx, cy + lp.ry, cx, cy, angleDeg);
            var pp            = item.pathPoints.add();
            pp.anchor         = anchor;
            pp.leftDirection  = left;
            pp.rightDirection = right;
            pp.pointType      = (lp.lx !== lp.ax || lp.ly !== lp.ay) ? PointType.SMOOTH : PointType.CORNER; // 손잡이가 없으면 모서리점
        }
        return item;
    }
    function samePoint(a, b) {
        return Math.abs(a.ax - b.ax) < 1e-6 && Math.abs(a.ay - b.ay) < 1e-6;
    }

    // AMINO MODEL START
    function aminoPalette(document, gray) {
        var name = "Polymer Amino Body";
        var gradient, created = false;
        try { gradient = document.gradients.getByName(name); }
        catch (missingGradient) {
            gradient = document.gradients.add();
            created = true;
            gradient.type = GradientType.LINEAR;
            gradient.gradientStops[0].color = gray(14);
            gradient.gradientStops[1].color = gray(43);
            gradient.name = name;
        }
        var body = new GradientColor();
        body.gradient = gradient;
        return {body: body, gradient: gradient, created: created,
                rim: gray(44), stroke: gray(76), joint: gray(45),
                pale: gray(12), light: gray(27), medium: gray(42), dark: gray(59)};
    }

    function drawAminoUnit(parent, u, colors) {
        var group = parent.groupItems.add();
        group.name = u.monomer ? "아미노산 단위체" : "아미노산 잔기";
        var rad = u.angle*Math.PI/180;
        var cos = Math.cos(rad), sin = Math.sin(rad), s = u.side;
        var k = .5522847498;

        function point(x, y) {
            var a = x*u.w, b = y*u.h;
            return [u.x+a*cos-b*sin,u.y+a*sin+b*cos];
        }
        function draw(nodes, fill, strokeWidth, lineColor, open) {
            var item = group.pathItems.add();
            for (var i=0; i<nodes.length; i++) {
                var n = nodes[i], p = item.pathPoints.add();
                p.anchor = point(n[0],n[1]);
                p.leftDirection = n.length>2 ? point(n[2],n[3]) : p.anchor;
                p.rightDirection = n.length>4 ? point(n[4],n[5]) : p.anchor;
            }
            item.closed = !open;
            item.filled = fill !== null;
            if (item.filled) item.fillColor = fill;
            item.stroked = strokeWidth > 0;
            if (item.stroked) {
                item.strokeColor = lineColor || colors.stroke;
                item.strokeWidth = strokeWidth;
                if (open) { item.strokeCap = StrokeCap.ROUNDENDCAP; item.strokeJoin = StrokeJoin.ROUNDENDJOIN; }
            }
            return item;
        }
        function oval(x,y,a,b,fill,sw) {
            draw([[x+a,y,x+a,y-b*k,x+a,y+b*k],[x,y+b,x+a*k,y+b,x-a*k,y+b],
                  [x-a,y,x-a,y+b*k,x-a,y-b*k],[x,y-b,x-a*k,y-b,x+a*k,y-b]],fill,sw);
        }
        function body(x,y,w,h,round,fill,sw) {
            var l=x-w/2,r=x+w/2,b=y-h/2,t=y+h/2;
            var a=Math.min(w/2,round/u.w),v=Math.min(h/2,round/u.h);
            return draw([[l+a,t,l+a-a*k,t,l+a,t],[r-a,t,r-a,t,r-a+a*k,t],
                         [r,t-v,r,t-v+v*k,r,t-v],[r,b+v,r,b+v,r,b+v-v*k],
                         [r-a,b,r-a+a*k,b,r-a,b],[l+a,b,l+a,b,l+a-a*k,b],
                         [l,b+v,l,b+v-v*k,l,b+v],[l,t-v,l,t-v,l,t-v+v*k]],fill,sw);
        }
        if (u.leftEnd) oval(-.48,-.025,.085,.28,colors.joint,u.stroke*.65);
        if (u.rightEnd) oval(.52,.015,.135,.145,colors.light,u.stroke*.65);
        body(0,0,1,1,u.radius,colors.rim,u.stroke);
        body(-.025,.045,.91,.88,u.radius*.9,colors.body,0);

        var edge = u.stroke*.62, w = Math.min(u.w,u.h);
        switch (u.variant % 7) {
        case 0:
            oval(-.03,.61*s,.198,.25,colors.medium,edge);
            oval(-.074,.68*s,.053,.062,colors.light,0);
            break;
        case 1:
            oval(-.035,.59*s,.275,.165,colors.light,edge);
            oval(-.075,.635*s,.118,.063,colors.pale,0);
            break;
        case 2:
            body(-.01,.61*s,.235,.39,w*.07,colors.light,edge);
            oval(-.01,.87*s,.20,.26,colors.light,edge);
            oval(-.055,.95*s,.059,.067,colors.pale,0);
            break;
        case 3:
            draw([[-.2,.53*s,-.2,.53*s,-.12,.74*s],[.07,.67*s,-.06,.70*s,.17,.64*s],
                  [.22,.55*s,.19,.61*s,.22,.55*s]],null,w*.15,colors.medium,true);
            break;
        case 4:
            draw([[-.16,.56*s],[.13,.51*s],[.20,.74*s],[-.085,.81*s]],colors.dark,edge);
            oval(.052,.74*s,.10,.039,colors.medium,0);
            break;
        case 5:
            draw([[0,.50*s],[.01,.66*s],[.16,.71*s]],null,w*.116,colors.medium,true);
            draw([[.01,.66*s],[-.10,.82*s]],null,w*.116,colors.medium,true);
            break;
        case 6:
            oval(-.08,.58*s,.137,.151,colors.light,edge);
            oval(.07,.65*s,.112,.148,colors.light,edge);
            break;
        }
        return group;
    }
    // AMINO MODEL END

    // ── 4. 옵션 읽기 · 생성 · 미리보기 ────────────────────────────────
    function readOptions(showAlert) {
        var wVal = parseFloat(inW.text);
        var gVal = parseFloat(inG.text);
        var swVal = parseFloat(inSW.text);
        var cswVal = parseFloat(inCSW.text);
        var rhVal = parseFloat(inRH.text);
        var rrVal = parseFloat(inRR.text);

        if (isNaN(wVal) || isNaN(gVal) || wVal <= 0 || gVal < 0 || isNaN(swVal) || isNaN(cswVal) ||
            isNaN(rhVal) || rhVal <= 0 || isNaN(rrVal) || rrVal < 0) {
            if (showAlert) alert("올바른 숫자(0 이상)를 입력해주세요.");
            return null;
        }

        var shapeType = "circle";
        if (rRect.value) shapeType = "rect";
        if (rHex.value)  shapeType = "hex";
        if (rRandom.value) shapeType = "random";
        if (rAmino.value) shapeType = "amino";

        var kVal = parseFloat(fieldK.input.text);
        if (isNaN(kVal) || kVal < 0 || kVal > 100) {
            if (showAlert) alert("내부 컬러 K값은 0부터 100 사이로 입력해주세요.");
            return null;
        }

        return {
            shapeType: shapeType,
            aminoMode: aminoMode.selection.index === 1 ? "monomer" : "residue",
            width: wVal,
            rectH: rhVal,
            rectR: rrVal,
            gap: gVal,
            shapeStroke: swVal,
            connStroke: cswVal,
            innerK: kVal,
            hexCode: inHexColor.text,
            useShading: chkShade.value
        };
    }

    function saveOptions(options) {
        writeOption("Shape", options.shapeType);
        if (options.shapeType === "amino") {
            try { app.preferences.setStringPreference("PolymerMaker/AminoSettings", "v1|" + options.aminoMode); }
            catch (preferenceError) {}
        }
        writeOption("Width", inW.text);
        writeOption("RectH", inRH.text);
        writeOption("RectR", inRR.text);
        writeOption("Gap", inG.text);
        writeOption("ShapeStroke", inSW.text);
        writeOption("ConnStroke", inCSW.text);
        writeOption("InnerK", fieldK.input.text);
        writeOption("InnerHex", options.hexCode);
        writeOption("Shade", options.useShading ? "true" : "false");
    }

    function saveOffset() {
        writeOption("OffsetX", String(offsetXmm));
        writeOption("OffsetY", String(offsetYmm));
    }

    // 연결선이 도형 외곽에 닿는 거리(중심 기준).
    // side가 "front"면 진행 방향(꼭짓점), "back"이면 반대쪽.
    // 홀수 다각형(삼각형·오각형)의 반대쪽은 변의 중심이므로 내접원 반지름을 쓴다.
    // 랜덤 모드에서는 원이 다각형보다 커 보여 90%로 줄인다 (단일 원 모드는 그대로)
    var RANDOM_CIRCLE_SCALE = 0.9;
    function getUnitWidth(modeShape, unitShape, shapeWidth) {
        if (modeShape === "random" && unitShape === "circle") {
            return shapeWidth * RANDOM_CIRCLE_SCALE;
        }
        return shapeWidth;
    }

    function getAttachHalfWidth(shape, shapeWidth, side) {
        var radius = shapeWidth / 2;
        if (side === "back") {
            if (shape === "tri") return radius * Math.cos(Math.PI / 3);
            if (shape === "penta") return radius * Math.cos(Math.PI / 5);
        }
        return radius;
    }

    // 패스 좌표를 한 번만 읽어 샘플 2,000개와 이후 미리보기가 함께 쓴다.
    function getPathMetrics(index) {
        if (!pathMetrics[index]) {
            var source = selectedPaths[index], points = source.pathPoints, count = points.length;
            var path = {closed: source.closed, pathPoints: []};
            for (var i = 0; i < count; i++) {
                var point = points[i];
                path.pathPoints.push({anchor: point.anchor, leftDirection: point.leftDirection, rightDirection: point.rightDirection});
            }
            var metrics = buildCumLen(path, SAMPLES);
            metrics.path = path;
            pathMetrics[index] = metrics;
        }
        return pathMetrics[index];
    }

    // 그룹 생성 직후 기록해 그리기에 실패한 경우에도 부분 결과를 지울 수 있게 한다.
    function buildPolymers(options, result) {
        var SHAPE_W  = options.width * MM;
        var CONN_LEN = options.gap * MM;
        var isAmino = options.shapeType === "amino";
        var monomer = isAmino && options.aminoMode === "monomer";
        var unitSpan = monomer ? SHAPE_W*1.225 : SHAPE_W;
        var UNIT     = unitSpan + CONN_LEN;
        var FIRST_OFFSET = unitSpan / 2;
        var RECT_H   = options.rectH * MM;
        var RECT_R   = Math.min(options.rectR * MM, SHAPE_W / 2, RECT_H / 2); // 둥글기는 짧은 쪽의 절반까지
        var SW       = options.shapeStroke; // 외곽선 굵기는 pt 단위
        var CONN_SW  = options.connStroke;  // 연결선 굵기는 pt 단위

        var layer = doc.activeLayer;

        // 공통 선 색상 (검은색) — 문서 색상 모드에 맞춰 만든다
        var black = makeGray(100);

        // 선택된 커스텀 채우기 색상 준비
        var customFillColor = isAmino ? null : getInnerFill(options.innerK, options.hexCode);
        if (isAmino && !previewAminoPalette) previewAminoPalette = aminoPalette(doc, makeGray);
        var aminoColors = previewAminoPalette;

        var shadeIndex = 0;
        for (var p = 0; p < selectedPaths.length; p++) {
            var metrics = getPathMetrics(p);
            var path = metrics.path, cum = metrics.cum, total = metrics.total;
            var n = Math.floor((total - unitSpan + CONN_LEN) / UNIT) + 1;
            if (total < unitSpan || n < 1) continue;

            var polymerGroup = layer.groupItems.add();
            result.groups.push(polymerGroup);
            polymerGroup.name = options.shapeType + " 중합체";

            for (var i = 0; i < n; i++) {
                var centerLen = FIRST_OFFSET + UNIT * i;
                if (centerLen + unitSpan/2 > total) break;

                var tC  = getTAtLength(cum, SAMPLES, centerLen);
                var ptC = getPointOnPath(path, tC);
                var ang = ptC.angle;

                // 랜덤 음영을 선택했으면 미리 뽑아둔 음영, 아니면 지정한 헥사 코드 색상 사용
                var currentFill = options.useShading ? getShadeFill(shadeIndex) : customFillColor;

                var unitShape = options.shapeType;
                if (unitShape === "random") {
                    unitShape = shapeSequence[shadeIndex % shapeSequence.length];
                }
                shadeIndex++;

                var unitW = getUnitWidth(options.shapeType, unitShape, SHAPE_W);

                if (unitShape === "amino") {
                    drawAminoUnit(polymerGroup, {x:ptC.x,y:ptC.y,angle:ang,w:SHAPE_W,h:RECT_H,
                        radius:RECT_R,stroke:SW,variant:i,side:monomer || (i%4<2) ? 1 : -1,
                        monomer:monomer,leftEnd:monomer || i===0,rightEnd:monomer || i===n-1},aminoColors);
                } else if (unitShape === "circle") {
                    drawCircle(polymerGroup, ptC.x, ptC.y, unitW, SW, black, currentFill);
                } else if (unitShape === "hex") {
                    var HEX_H = SHAPE_W / 1.5;
                    drawRotatedHexagon(polymerGroup, ptC.x, ptC.y, SHAPE_W, HEX_H, ang, SW, black, currentFill);
                } else if (unitShape === "rect") {
                    drawRoundedRotatedRect(polymerGroup, ptC.x, ptC.y, SHAPE_W, RECT_H, RECT_R, ang, SW, black, currentFill);
                } else if (unitShape === "tri") {
                    drawRegularPolygon(polymerGroup, ptC.x, ptC.y, SHAPE_W, 3, ang, SW, black, currentFill);
                } else if (unitShape === "square") {
                    drawRegularPolygon(polymerGroup, ptC.x, ptC.y, SHAPE_W, 4, ang, SW, black, currentFill);
                } else if (unitShape === "penta") {
                    drawRegularPolygon(polymerGroup, ptC.x, ptC.y, SHAPE_W, 5, ang, SW, black, currentFill);
                } else if (unitShape === "hexa") {
                    drawRegularPolygon(polymerGroup, ptC.x, ptC.y, SHAPE_W, 6, ang, SW, black, currentFill);
                }

                // 연결선 그리기: 도형마다 외곽 접점 거리가 다르므로 개별 계산
                if (!monomer && CONN_LEN > 0) {
                    var frontHalf = getAttachHalfWidth(unitShape, unitW, "front");
                    var rightVertex = rotatePoint(ptC.x + frontHalf, ptC.y, ptC.x, ptC.y, ang);
                    var nextCenterLen = centerLen + UNIT;

                    if (nextCenterLen + SHAPE_W/2 <= total) {
                        var nextShape = options.shapeType;
                        if (nextShape === "random") {
                            nextShape = shapeSequence[shadeIndex % shapeSequence.length];
                        }
                        var backHalf = getAttachHalfWidth(nextShape, getUnitWidth(options.shapeType, nextShape, SHAPE_W), "back");

                        var tN          = getTAtLength(cum, SAMPLES, nextCenterLen);
                        var ptN         = getPointOnPath(path, tN);
                        var leftVertexN = rotatePoint(ptN.x - backHalf, ptN.y, ptN.x, ptN.y, ptN.angle);

                        drawLine(polymerGroup, rightVertex[0], rightVertex[1], leftVertexN[0], leftVertexN[1], CONN_SW, black);
                    }
                }
            }

            result.converted.push(p);
        }
    }

    function clearPreview() {
        if (!preview) return;
        for (var i = preview.groups.length - 1; i >= 0; i--) {
            try { preview.groups[i].remove(); } catch (e) {}
        }
        preview = null;
    }

    // 짧아서 건너뛴 패스는 미리보기에서도 그대로 보여주고 확인해도 지우지 않는다.
    function showOriginal(index) {
        try {
            selectedPaths[index].hidden = originalHidden[index];
            if (!originalHidden[index]) selectedPaths[index].selected = true;
        } catch (e) {}
    }

    function drawPreview(options) {
        clearPreview();
        if (options) {
            preview = {groups: [], converted: [], options: options};
            buildPolymers(options, preview);
            moveGroups(preview.groups, offsetXmm * MM, offsetYmm * MM);
        }
        var next = 0;
        for (var i = 0; i < selectedPaths.length; i++) {
            if (preview && preview.converted[next] === i) {
                selectedPaths[i].hidden = true;
                next++;
            } else showOriginal(i);
        }
    }

    function updatePreview() {
        if (!previewEnabled && !preview) return;
        try {
            drawPreview(previewEnabled ? readOptions(false) : null);
        } catch (e) {
            drawPreview(null);
            alert("중합체를 그리지 못했습니다. 패스와 레이어 상태를 확인하세요.\n" + e);
        }
        app.redraw();
    }

    // 위치는 이미 translate로 반영된다. 입력 확정으로 값이 달라졌을 때만 다시 그린다.
    function matchesPreview(options) {
        if (!preview) return false;
        for (var key in options) {
            if (options.hasOwnProperty(key) && preview.options[key] !== options[key]) return false;
        }
        return true;
    }

    var confirmedOptions = null;
    btnOk.onClick = function () {
        confirmedOptions = readOptions(true);
        if (confirmedOptions === null) return;
        win.close(1);
    };

    for (var h = 0; h < selectedPaths.length; h++) originalHidden.push(selectedPaths[h].hidden);
    var accepted = false;
    try {
        updatePreview();
        if (typeof bindTabOrder === "function") bindTabOrder(win);
        var result = win.show();
        if (result === 1 && confirmedOptions !== null) {
            if (!matchesPreview(confirmedOptions)) drawPreview(confirmedOptions);
            var skipped = selectedPaths.length - preview.converted.length;
            accepted = true;
            for (var r = 0; r < preview.converted.length; r++) {
                var index = preview.converted[r];
                try { selectedPaths[index].remove(); }
                catch (removeError) { showOriginal(index); }
            }
            saveOptions(confirmedOptions);
            saveOffset();
            if (skipped) alert("길이가 짧은 패스 " + skipped + "개는 원본을 남겼습니다.");
        }
    } finally {
        if (!accepted) drawPreview(null);
        if (previewAminoPalette && previewAminoPalette.created &&
            (!accepted || confirmedOptions.shapeType !== "amino" || !preview.groups.length)) {
            previewAminoPalette.gradient.remove();
        }
        app.redraw();
    }
}());