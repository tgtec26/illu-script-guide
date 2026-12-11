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

// 역학: 진자 운동·수평 던지기·사인 곡선·코일 스프링·역학적 에너지를 한 창의 탭으로 묶었다.
// 어느 탭이든 선택 없이 열 수 있다. 선택하면 그에 맞춘다 (진자: 수평선 하나, 사인 곡선: 패스 하나, 코일 스프링: 원 하나).
// 선택이 없으면 진자는 화면 가운데를 고정점으로 삼고, 사인 곡선은 화면 가운데에 임의 길이의 수평 축을 만든다(길이는 조절 가능).
// 역학적 에너지 탭은 파일 끝의 '폼 탭 공용 부품'(makeFormEngine)으로 만든다. (다중 섬광은 연속 촬영 운동.jsx로 합쳤다.)
// 선택에 맞지 않는 탭은 흐리게 두고 툴팁에 이유를 적는다. 각 탭의 코드와 저장 키는 원래 스크립트 그대로다.
(function() {
    if (app.documents.length === 0) { alert("문서를 열어주세요."); return; }

    var doc = app.activeDocument;
    var TAB_PREF_KEY = "Mechanics/tab";   // 마지막에 쓴 탭. 각 탭의 옵션은 원래 스크립트의 키에 그대로 남는다

    var selectedItems = [];
    var sel = doc.selection;
    for (var selIndex = 0; sel && selIndex < sel.length; selIndex++) selectedItems.push(sel[selIndex]);

    // 엔진 인터페이스: label / addRows(page)→오류문 또는 null (탭의 컨트롤을 만들고 미리보기 훅을 api에 단다) /
    // setPreview(on) / updatePreview() / clearPreview() / commit()→확정했으면 true
    var FORM_MM = 2.834645669;
    var FORM_KOR_FONT = formFindFont(["SpoqaHanSansNeo-Regular", "GSMediumB1"]);
    var FORM_ENG_FONT = formFindFont(["GSMediumB1", "SpoqaHanSansNeo-Regular"]);
    // rangeOf는 슬라이더 범위를 코드의 값 그대로 돌려준다. 제목·범위·기본값·항목 문구의 편집은 이제 모든 대화상자 공통으로
    // 00_세팅/ui_tab_helper.jsxinc가 ui_overrides.json을 적용해서 하고, 편집은 tools/ui-admin.js(로컬 서버)로 한다.
    function rangeOf(tab, name, label, unit, min, max, step) {
        return {min: min, max: max, step: step};
    }

    var engines = [makePendulumEngine(), makeProjectileEngine(), makeSineWaveEngine(), makeCoilSpringEngine(),
        makeEnergyEngine()];

    var win = new Window("dialog", "역학");
    win.orientation = "column";
    win.alignChildren = "fill";
    win.spacing = 4;
    win.margins = 8;

    // 탭 줄(tabbedpanel)은 탭 수만큼 폭을 차지해 창이 넓어진다. 라디오 버튼 한 줄과 겹쳐 쌓은 페이지로 대신한다
    var tabBar = win.add("group");
    tabBar.alignChildren = ["left", "center"];
    tabBar.spacing = 12;
    var holder = win.add("group");
    holder.orientation = "stack";
    holder.alignChildren = ["fill", "top"];
    var radios = [];
    var pages = [];
    for (var engineIndex = 0; engineIndex < engines.length; engineIndex++) {
        var page = holder.add("group");
        page.orientation = "column";
        page.alignChildren = "fill";
        page.spacing = 4;
        pages.push(page);
        radios.push(tabBar.add("radiobutton", undefined, engines[engineIndex].label));
        engines[engineIndex].error = engines[engineIndex].addRows(page);
        if (engines[engineIndex].error) {
            page.enabled = false;
            radios[engineIndex].helpTip = engines[engineIndex].error;
        }
    }

    var footer = win.add("group");
    footer.alignChildren = ["fill", "center"];
    var previewGroup = footer.add("group");
    previewGroup.alignment = ["left", "center"];
    var previewCheck = previewGroup.add("checkbox", undefined, "미리보기");
    previewCheck.value = true;
    var buttonGroup = footer.add("group");
    buttonGroup.alignment = ["right", "center"];
    // 입력창에서 엔터를 쳐도 실행되지 않도록 기본 버튼을 두지 않는다
    var okButton = buttonGroup.add("button", undefined, "확인");
    try { win.defaultElement = null; } catch (defaultError) {}
    var cancelButton = buttonGroup.add("button", undefined, "취소", {name: "cancel"});
    // 버튼은 남는 폭을 나눠 가지며 늘어나므로 폭을 고정한다
    okButton.preferredSize.width = okButton.maximumSize.width = 64;
    cancelButton.preferredSize.width = cancelButton.maximumSize.width = 64;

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
    // 어느 탭도 선택에 맞지 않으면 여기서 끝낸다
    if (engines[tabIndex].error) {
        var problems = [];
        for (engineIndex = 0; engineIndex < engines.length; engineIndex++) problems.push("[" + engines[engineIndex].label + "] " + engines[engineIndex].error);
        alert("선택이 어느 탭에도 맞지 않습니다.\n\n" + problems.join("\n"));
        return;
    }
    var engine = engines[tabIndex];
    radios[tabIndex].value = true;

    function selectTab(next) {
        if (next === tabIndex) return;
        if (engines[next].error) {
            radios[next].value = false;
            radios[tabIndex].value = true;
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
    for (engineIndex = 0; engineIndex < engines.length; engineIndex++) radios[engineIndex].onClick = radioHandler(engineIndex);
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
    for (engineIndex = 0; engineIndex < engines.length; engineIndex++) {
        if (engines[engineIndex].dispose) engines[engineIndex].dispose();
    }
    try { app.redraw(); } catch (redrawError) {}

    // ==== 진자 운동 ====
    function makePendulumEngine() {
        var api = {label: "진자", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectPendulum/settings";
            var MM = 2.834645669;

            var doc = app.activeDocument;
            var ceiling = getSelectedLine(doc.selection);
            if (ceiling === null && doc.selection && doc.selection.length > 0) return "천장이 될 수평선 하나를 선택하거나 선택을 비워주세요. 직선 패스 하나를 선택하면 그 선의 가운데를 진자의 고정점으로 삼습니다.";

            // 선택이 없으면 화면 가운데가 고정점이다 (위치 가로·세로로 옮길 수 있다)
            var screenCenter = doc.activeView.centerPoint;
            var ceilingBounds = ceiling !== null ? ceiling.geometricBounds : [screenCenter[0], screenCenter[1], screenCenter[0], screenCenter[1]];
            var pivotX = (ceilingBounds[0] + ceilingBounds[2]) / 2;
            var pivotY = (ceilingBounds[1] + ceilingBounds[3]) / 2;

            var lengthMm = 30;
            var angleDeg = 25;
            var ballMm = 6;
            var showCeiling = true;
            var ceilingWidthPt = 0.6;
            var showTheta = true;
            var showLength = true;
            var lengthLabel = "l";
            var showTrail = true;
            var showRightAngle = true;
            var bulgePercent = 11;
            var thetaRadiusPercent = 30;
            var ball3D = true;
            var POSITION_LIMIT_MM = 100;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            var previewGroup = null;

            // 그라데이션은 문서당 한 번만 만들어 재사용한다(미리보기 반복 시 스와치 폭증 방지).
            // 미리보기가 아래 함수 선언보다 먼저 실행되므로 상태는 여기서 초기화한다.
            var _sphereGradient = null;
            var _sphereGradientReady = false;

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var defaults = {lengthMm: lengthMm, angleDeg: angleDeg, ballMm: ballMm, bulgePercent: bulgePercent,
                thetaRadiusPercent: thetaRadiusPercent, ceilingWidthPt: ceilingWidthPt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};

            applySavedSettings();

            var LABEL_WIDTH = 76;
            var RESET_BUTTON_WIDTH = 34;
            // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
            var SLIDER_WIDTH = 118;

            var dlg = page;

            var sizePanel = addPanel(dlg, "크기");
            var lengthField = addNumberField(sizePanel, "진자 길이", "mm", lengthMm, 1, 1, 500, defaults.lengthMm);
            var angleField = addNumberField(sizePanel, "진자 각도", "°", angleDeg, 1, 1, 89, defaults.angleDeg);
            var ballField = addNumberField(sizePanel, "공 크기", "mm", ballMm, 0.5, 0.5, 100, defaults.ballMm);

            var markPanel = addPanel(dlg, "표시");
            var ceilingCheck = markPanel.add("checkbox", undefined, "천장 선");
            ceilingCheck.value = showCeiling;
            var ceilingWidthField = addNumberField(markPanel, "천장 두께", "pt", ceilingWidthPt, 0.1, 0.1, 5, defaults.ceilingWidthPt);
            ceilingWidthField.row.enabled = showCeiling;
            ceilingCheck.onClick = function() {ceilingWidthField.row.enabled = ceilingCheck.value;updatePreview();};
            var thetaCheck = markPanel.add("checkbox", undefined, "각도 θ 표시");
            thetaCheck.value = showTheta;

            var thetaRadiusField = addNumberField(markPanel, "θ 호 거리", "%", thetaRadiusPercent, 1, 3, 95, defaults.thetaRadiusPercent);

            var lengthRow = markPanel.add("group");
            lengthRow.alignChildren = ["left", "center"];
            var lengthCheck = lengthRow.add("checkbox", undefined, "진자 길이 표시");
            lengthCheck.value = showLength;
            var lengthLabelInput = lengthRow.add("edittext", undefined, lengthLabel);
            lengthLabelInput.characters = 4;

            var bulgeField = addNumberField(markPanel, "묶음 부풀기", "%", bulgePercent, 1, 0, 60, defaults.bulgePercent);

            var trailCheck = markPanel.add("checkbox", undefined, "진자 궤적 표시");
            trailCheck.value = showTrail;
            var rightAngleCheck = markPanel.add("checkbox", undefined, "직각 표시");
            rightAngleCheck.value = showRightAngle;
            var ball3DCheck = markPanel.add("checkbox", undefined, "공 3D 조명 효과");
            ball3DCheck.value = ball3D;

            var positionPanel = addPanel(dlg, "위치");
            var offsetXField = addNumberField(positionPanel, "가로", "mm", offsetXmm, 0.1,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, defaults.offsetXmm);
            var offsetYField = addNumberField(positionPanel, "세로", "mm", offsetYmm, 0.1,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, defaults.offsetYmm);
            // 위치는 도형을 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindOffsetField(offsetXField, true);
            bindOffsetField(offsetYField, false);

            thetaCheck.onClick = updatePreview;
            lengthCheck.onClick = updatePreview;
            lengthLabelInput.onChanging = updatePreview;
            trailCheck.onClick = updatePreview;
            rightAngleCheck.onClick = updatePreview;
            ball3DCheck.onClick = updatePreview;
            // 탭 호스트가 부르는 훅. 미리보기 체크는 호스트 것을 쓴다
            api.setPreview = function(on) { previewEnabled = on; updatePreview(); };
            api.updatePreview = updatePreview;
            api.clearPreview = clearPreview;
            api.commit = function() {
                if (!readFields(true)) return false;
                clearPreview();
                readFields(false);
                try {
                    var finalGroup = drawPendulum();
                    moveItem(finalGroup, offsetXmm * MM, offsetYmm * MM);
                    finalGroup.name = "Pendulum";
                    saveSettings();
                    doc.selection = null;
                    finalGroup.selected = true;
                } catch (e) {
                    alert("진자를 그리는 중 오류가 발생했습니다.\n\n" +
                        "단계: " + lastStep + "\n오류: " + e + (e && e.line ? " (줄 " + e.line + ")" : ""));
                    return false;
                }
                return true;
            };


            // -------------------------------------------------------
            // 그리기
            // -------------------------------------------------------
            // 어느 단계에서 실패했는지 알 수 있도록 진행 상황을 기록한다
            var lastStep = "";

            function drawPendulum() {
                lastStep = "그룹 만들기";
                var group = doc.activeLayer.groupItems.add();
                var length = lengthMm * MM;
                var ballDia = ballMm * MM;
                var radians = angleDeg * Math.PI / 180;

                var black = makeBlack();
                var gray = makeGray(60);

                if (showCeiling) {
                    var half = Math.max(12, lengthMm * 0.6) * MM / 2;
                    var ceilingPath = drawLine(group, pivotX - half, pivotY, pivotX + half, pivotY, black);
                    ceilingPath.strokeWidth = ceilingWidthPt;
                }

                // 세 위치: 실제(왼쪽), 중앙(수직 아래), 반대편 끝(오른쪽)
                var actual = [pivotX - length * Math.sin(radians), pivotY - length * Math.cos(radians)];
                var center = [pivotX, pivotY - length];
                var opposite = [pivotX + length * Math.sin(radians), pivotY - length * Math.cos(radians)];

                // 궤적: 피벗을 중심으로 한 호. 실제 위치에서 반대편 끝까지
                if (showTrail) {
                    lastStep = "궤적 호";
                    var trail = drawArc(group, pivotX, pivotY, length,
                        -90 - angleDeg, -90 + angleDeg, black);
                    setDashed(trail);
                }

                // 반대편 끝과 중앙: 파선 줄 + 파선 원 + 중심점
                lastStep = "중앙·반대편 위치";
                drawDashedPosition(group, center, ballDia, black);
                drawDashedPosition(group, opposite, ballDia, black);

                // 실제 위치: 실선 줄 + 3D 공
                lastStep = "진자 줄";
                var rod = drawLine(group, pivotX, pivotY, actual[0], actual[1], black);
                lastStep = "공";
                drawBall(group, actual[0], actual[1], ballDia, black);

                if (showRightAngle) {
                    lastStep = "직각 표시";
                    drawRightAngleMark(group, black);
                }
                if (showTheta) {
                    lastStep = "θ 표시";
                    drawThetaMark(group, length, radians, black);
                }
                if (showLength) {
                    lastStep = "길이 표시";
                    drawLengthLabel(group, actual, radians, black);
                }

                return group;

                function drawDashedPosition(container, point, dia, color) {
                    var line = drawLine(container, pivotX, pivotY, point[0], point[1], color);
                    setDashed(line);

                    var circle = container.pathItems.ellipse(
                        point[1] + dia / 2, point[0] - dia / 2, dia, dia);
                    circle.filled = false;
                    circle.stroked = true;
                    circle.strokeColor = color;
                    circle.strokeWidth = 0.4;
                    setDashed(circle);

                    // 중심점
                    var dotDia = Math.max(0.8, dia * 0.16);
                    var dot = container.pathItems.ellipse(
                        point[1] + dotDia / 2, point[0] - dotDia / 2, dotDia, dotDia);
                    dot.filled = true;
                    dot.fillColor = color;
                    dot.stroked = false;
                }

                // 원자 모형 핵과 같은 방식: 하이라이트를 중심에 둔 큰 원을 공 크기로 클리핑
                function drawBall(container, cx, cy, dia, edgeColor) {
                    var radius = dia / 2;
                    var outline = container.pathItems.ellipse(cy + radius, cx - radius, dia, dia);
                    outline.filled = true;
                    outline.fillColor = makeGray(35);
                    outline.stroked = true;
                    outline.strokeColor = edgeColor;
                    outline.strokeWidth = 0.4;

                    if (!ball3D) return outline;

                    var gradient = getSphereGradient();
                    if (!gradient) return outline;

                    var clipGroup = container.groupItems.add();
                    var highlightX = cx - radius * 0.35;   // 좌측 상단으로 치우친 하이라이트
                    var highlightY = cy + radius * 0.35;
                    var bigRadius = radius * 1.7;

                    var big = clipGroup.pathItems.ellipse(
                        highlightY + bigRadius, highlightX - bigRadius, bigRadius * 2, bigRadius * 2);
                    big.stroked = false;

                    // 그라데이션 적용이 거부되면 단색 공으로 남긴다
                    try {
                        var gradientColor = new GradientColor();
                        gradientColor.gradient = gradient;
                        big.filled = true;
                        big.fillColor = gradientColor;
                    } catch (gradientError) {
                        clipGroup.remove();
                        return outline;
                    }

                    var mask = clipGroup.pathItems.ellipse(cy + radius, cx - radius, dia, dia);
                    mask.filled = false;
                    mask.stroked = false;
                    mask.clipping = true;
                    clipGroup.clipped = true;

                    // 테두리는 클리핑 그룹 위에 따로 둔다
                    outline.filled = false;
                    outline.zOrder(ZOrderMethod.BRINGTOFRONT);
                    return clipGroup;
                }

                function drawRightAngleMark(container, color) {
                    // 천장(수평)과 수직선이 이루는 직각. 반대편 쪽에 작은 사각형으로 표시
                    var size = 2.2 * MM;
                    var mark = container.pathItems.add();
                    mark.setEntirePath([
                        [pivotX + size, pivotY],
                        [pivotX + size, pivotY - size],
                        [pivotX, pivotY - size]
                    ]);
                    mark.closed = false;
                    mark.filled = false;
                    mark.stroked = true;
                    mark.strokeColor = color;
                    mark.strokeWidth = 0.4;
                }

                function drawThetaMark(container, length, radians, color) {
                    // 수직선과 실선 사이의 호
                    var arcRadius = length * (thetaRadiusPercent / 100);
                    var arc = drawArc(container, pivotX, pivotY, arcRadius,
                        -90 - angleDeg, -90, color);
                    arc.strokeWidth = 0.4;

                    // θ 는 호 바깥쪽, 두 선 사이 방향에 놓는다
                    var midRadians = (radians / 2);
                    var labelDistance = arcRadius + 2.6 * MM;
                    var labelX = pivotX - labelDistance * Math.sin(midRadians);
                    var labelY = pivotY - labelDistance * Math.cos(midRadians);
                    placeCenteredText(container, "θ", labelX, labelY, color, "HyhwpEQ");
                }

                function drawLengthLabel(container, actual, radians, color) {
                    // 진자 줄을 바깥쪽에서 감싸는 활 모양 파선. 이 선이 길이를 가리킨다.
                    var bulge = length * (bulgePercent / 100);
                    var brace = drawLengthBrace(container, actual, radians, bulge, color);

                    // 활은 공 중심까지 이어지므로 공보다 뒤에 둬서 공에 가려지게 한다
                    if (brace !== null) {
                        try { brace.zOrder(ZOrderMethod.SENDTOBACK); } catch (e) {}
                    }

                    // 글자는 활의 가장 부푼 지점보다 조금 더 바깥에 둔다
                    var midX = (pivotX + actual[0]) / 2;
                    var midY = (pivotY + actual[1]) / 2;
                    var offset = bulge * 0.75 + 3 * MM;
                    var labelX = midX - offset * Math.cos(radians);
                    var labelY = midY + offset * Math.sin(radians);
                    placeCenteredText(container, lengthLabel, labelX, labelY, color, "GSMediItaC1");
                    return brace;
                }

                // 고정점과 공 중심을 잇되 줄 바깥쪽으로 볼록한 3차 베지어 하나.
                // 길이를 나타내는 선이므로 양 끝은 실이 붙은 점과 공 중심에 정확히 맞춘다.
                function drawLengthBrace(container, actual, radians, bulge, color) {
                    if (bulge <= 0) return null;

                    var dirX = -Math.sin(radians);   // 고정점에서 공으로 향하는 단위 벡터
                    var dirY = -Math.cos(radians);
                    var normalX = -Math.cos(radians); // 줄 바깥쪽(왼쪽) 법선
                    var normalY = Math.sin(radians);

                    var path = container.pathItems.add();
                    var first = path.pathPoints.add();
                    first.anchor = [pivotX, pivotY];
                    first.leftDirection = [pivotX, pivotY];
                    first.rightDirection = [
                        pivotX + dirX * length / 3 + normalX * bulge,
                        pivotY + dirY * length / 3 + normalY * bulge
                    ];
                    first.pointType = PointType.CORNER;

                    var last = path.pathPoints.add();
                    last.anchor = [actual[0], actual[1]];
                    last.leftDirection = [
                        actual[0] - dirX * length / 3 + normalX * bulge,
                        actual[1] - dirY * length / 3 + normalY * bulge
                    ];
                    last.rightDirection = [actual[0], actual[1]];
                    last.pointType = PointType.CORNER;

                    path.closed = false;
                    path.filled = false;
                    path.stroked = true;
                    path.strokeColor = color;
                    setDashed(path);
                    return path;
                }
            }

            // 중심 좌표에 글자를 놓는다. 글리프의 실제 경계를 기준으로 맞춘다.
            function placeCenteredText(container, contents, cx, cy, color, fontName) {
                var frame = container.textFrames.add();
                frame.contents = contents;

                var attributes = frame.textRange.characterAttributes;
                attributes.size = 9;
                attributes.fillColor = color;
                var font = getFont(fontName);
                if (font !== null) {
                    try { attributes.textFont = font; } catch (e) {}
                }

                var duplicate = frame.duplicate();
                var outlined = duplicate.createOutline();
                var bounds = outlined.geometricBounds;
                outlined.remove();

                var glyphCx = (bounds[0] + bounds[2]) / 2;
                var glyphCy = (bounds[1] + bounds[3]) / 2;
                frame.translate(cx - glyphCx, cy - glyphCy);
                return frame;
            }

            // 시작 각도에서 끝 각도까지의 원호. 90도 이하 구간마다 3차 베지어 하나로 그린다.
            function drawArc(container, cx, cy, radius, startDeg, endDeg, color) {
                var path = container.pathItems.add();
                var segments = Math.max(1, Math.ceil(Math.abs(endDeg - startDeg) / 90));
                var stepDeg = (endDeg - startDeg) / segments;
                var handle = radius * (4 / 3) * Math.tan((stepDeg * Math.PI / 180) / 4);

                for (var i = 0; i <= segments; i++) {
                    var radians = (startDeg + stepDeg * i) * Math.PI / 180;
                    var cos = Math.cos(radians);
                    var sin = Math.sin(radians);
                    var anchorX = cx + radius * cos;
                    var anchorY = cy + radius * sin;
                    var handleX = -sin * handle;
                    var handleY = cos * handle;

                    var point = path.pathPoints.add();
                    point.anchor = [anchorX, anchorY];
                    point.leftDirection = [anchorX - handleX, anchorY - handleY];
                    point.rightDirection = [anchorX + handleX, anchorY + handleY];
                    point.pointType = PointType.SMOOTH;
                }

                path.closed = false;
                path.filled = false;
                path.stroked = true;
                path.strokeColor = color;
                path.strokeWidth = 0.4;
                return path;
            }

            function drawLine(container, x1, y1, x2, y2, color) {
                var line = container.pathItems.add();
                line.setEntirePath([[x1, y1], [x2, y2]]);
                line.closed = false;
                line.filled = false;
                line.stroked = true;
                line.strokeColor = color;
                line.strokeWidth = 0.6;
                return line;
            }

            function setDashed(item) {
                try {
                    item.strokeDashes = [2, 1.4];
                    item.strokeWidth = 0.4;
                } catch (e) {}
            }

            function getSphereGradient() {
                // 만들기를 이미 시도했으면 결과를 그대로 쓴다(성공한 그라데이션 또는 실패를 뜻하는 null).
                // 값 비교가 아니라 시도 여부로 판단해야 선언 전에 호출돼도 안전하다.
                if (_sphereGradientReady) return _sphereGradient;
                _sphereGradientReady = true;
                try {
                    // 원자 모형(Object_AtomModel)에서 검증된 순서 그대로 만든다.
                    // 그라데이션 정지점은 CMYK 색만 받으므로 문서 색상 모드와 무관하게 CMYK 로 넣는다.
                    var stops = [
                        {pos: 0, color: cmyk(0, 0, 0, 0), mid: 13.3},
                        {pos: 100, color: cmyk(0, 0, 0, 70)}
                    ];
                    var gradient = doc.gradients.add();
                    gradient.name = "PendulumSphere_" + (new Date().getTime());
                    gradient.type = GradientType.RADIAL;
                    while (gradient.gradientStops.length < stops.length) gradient.gradientStops.add();
                    for (var i = 0; i < stops.length; i++) {
                        gradient.gradientStops[i].rampPoint = stops[i].pos;
                        gradient.gradientStops[i].color = stops[i].color;
                        if (stops[i].mid) gradient.gradientStops[i].midPoint = stops[i].mid;
                    }
                    _sphereGradient = gradient;
                } catch (e) {
                    _sphereGradient = null;
                }
                return _sphereGradient;
            }

            function makeBlack() {
                return makeGray(100);
            }

            function cmyk(c, m, y, k) {
                var color = new CMYKColor();
                color.cyan = c;
                color.magenta = m;
                color.yellow = y;
                color.black = k;
                return color;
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

            function getFont(name) {
                try {
                    return app.textFonts.getByName(name);
                } catch (e) {
                    return null;
                }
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
                try {
                    previewGroup = drawPendulum();
                    moveItem(previewGroup, offsetXmm * MM, offsetYmm * MM);
                    previewGroup.name = "Pendulum Preview";
                } catch (e) {
                    clearPreview();
                    previewEnabled = false;
                    alert("미리보기를 그리는 중 오류가 발생했습니다.\n\n" +
                        "단계: " + lastStep + "\n오류: " + e + (e && e.line ? " (줄 " + e.line + ")" : "") +
                        "\n\n미리보기를 껐습니다. 옵션을 조정한 뒤 확인을 눌러보세요.");
                }
                app.redraw();
            }

            function clearPreview() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch (e) {}
                previewGroup = null;
            }

            function readFields(showAlert) {
                var ceilingWeight = parseNumber(ceilingWidthField.input.text);
                if (ceilingWeight === null || ceilingWeight < 0.1 || ceilingWeight > 5) {if (showAlert) alert("천장 두께는 0.1~5pt로 입력해주세요.");return false;}
                var length = parseNumber(lengthField.input.text);
                var angle = parseNumber(angleField.input.text);
                var ball = parseNumber(ballField.input.text);
                var bulge = parseNumber(bulgeField.input.text);
                var thetaRadius = parseNumber(thetaRadiusField.input.text);
                var offX = parseNumber(offsetXField.input.text);
                var offY = parseNumber(offsetYField.input.text);

                if (length === null || length <= 0) {
                    if (showAlert) alert("진자 길이는 0보다 큰 숫자로 입력해주세요.");
                    return false;
                }
                if (angle === null || angle <= 0 || angle >= 90) {
                    if (showAlert) alert("진자 각도는 0보다 크고 90보다 작은 숫자로 입력해주세요.");
                    return false;
                }
                if (ball === null || ball <= 0) {
                    if (showAlert) alert("공 크기는 0보다 큰 숫자로 입력해주세요.");
                    return false;
                }
                if (bulge === null || bulge < 0) {
                    if (showAlert) alert("묶음 부풀기는 0 이상의 숫자로 입력해주세요.");
                    return false;
                }
                if (thetaRadius === null || thetaRadius <= 0) {
                    if (showAlert) alert("θ 호 거리는 0보다 큰 숫자로 입력해주세요.");
                    return false;
                }

                if (offX === null || offX < -POSITION_LIMIT_MM || offX > POSITION_LIMIT_MM ||
                        offY === null || offY < -POSITION_LIMIT_MM || offY > POSITION_LIMIT_MM) {
                    if (showAlert) alert("이동은 -" + POSITION_LIMIT_MM + "부터 " +
                        POSITION_LIMIT_MM + "mm 사이로 입력해주세요.");
                    return false;
                }

                offsetXmm = offX;
                offsetYmm = offY;
                lengthMm = length;
                angleDeg = angle;
                ballMm = ball;
                bulgePercent = bulge;
                thetaRadiusPercent = thetaRadius;
                showCeiling = ceilingCheck.value;
                ceilingWidthPt = ceilingWeight;
                showTheta = thetaCheck.value;
                showLength = lengthCheck.value;
                lengthLabel = lengthLabelInput.text;
                showTrail = trailCheck.value;
                showRightAngle = rightAngleCheck.value;
                ball3D = ball3DCheck.value;
                return true;
            }

            function getSelectedLine(selection) {
                if (!selection || selection.length !== 1) return null;
                var item = selection[0];
                if (!item || item.typename !== "PathItem") return null;
                return item;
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

            // 라벨 · 입력칸 · 단위 · 슬라이더를 한 줄에 배치.
            // 슬라이더를 끌면 단위에 맞춰 연속으로 값이 바뀐다.
            function addNumberField(parent, labelText, unit, value, step, minimum, maximum, resetValue) {
                var range = rangeOf("pendulum", labelText, labelText, unit, minimum, maximum, step);
                minimum = range.min;
                maximum = range.max;
                step = range.step;
                value = Math.min(maximum, Math.max(minimum, value));
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                var label = row.add("statictext", undefined, labelText);
                if (unit) label.helpTip = unit;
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


                var field = {row: row, input: input, slider: slider, step: step, minimum: minimum, maximum: maximum, syncing: false};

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
                // 입력창에 처음 값을 쳤을 때와 같은 경로
                reset.onClick = function() {
                    input.text = formatValue(resetValue);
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
                    value = clampField(field, value);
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

            function saveSettings() {
                var parts = [
                    "v6",
                    lengthMm,
                    angleDeg,
                    ballMm,
                    showTheta ? "1" : "0",
                    showLength ? "1" : "0",
                    showTrail ? "1" : "0",
                    showRightAngle ? "1" : "0",
                    ball3D ? "1" : "0",
                    bulgePercent,
                    thetaRadiusPercent,
                    offsetXmm,
                    offsetYmm,
                    lengthLabel,
                    showCeiling ? "1" : "0",
                    ceilingWidthPt
                ];
                try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
            }

            function applySavedSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if (!((p[0] === "v5" && p.length === 14) || (p[0] === "v6" && p.length === 16))) return;
                if (p[0] === "v6") {showCeiling = p[14] === "1";var cw = parseFloat(p[15]);if (cw >= 0.1 && cw <= 5) ceilingWidthPt = cw;}

                var length = parseFloat(p[1]);
                var angle = parseFloat(p[2]);
                var ball = parseFloat(p[3]);
                if (length > 0) lengthMm = length;
                if (angle > 0 && angle < 90) angleDeg = angle;
                if (ball > 0) ballMm = ball;
                showTheta = (p[4] === "1");
                showLength = (p[5] === "1");
                showTrail = (p[6] === "1");
                showRightAngle = (p[7] === "1");
                ball3D = (p[8] === "1");
                var bulge = parseFloat(p[9]);
                if (bulge >= 0) bulgePercent = bulge;
                var thetaRadius = parseFloat(p[10]);
                if (thetaRadius > 0) thetaRadiusPercent = thetaRadius;
                var offX = parseFloat(p[11]);
                var offY = parseFloat(p[12]);
                if (offX >= -POSITION_LIMIT_MM && offX <= POSITION_LIMIT_MM) offsetXmm = offX;
                if (offY >= -POSITION_LIMIT_MM && offY <= POSITION_LIMIT_MM) offsetYmm = offY;
                if (p[13] !== "") lengthLabel = p[13];
            }
            return null;
        }
        return api;
    }

    // ==== 수평 던지기 ====
    function makeProjectileEngine() {
        var api = {label: "수평 던지기", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectHorizontalProjectile/settings";
            var MM_TO_PT = 2.834645669;
            var GRAVITY = 9.8;
            var SCALE_MM_PER_M = 2;
            var PREVIEW_INTERVAL_MS = 40;
            // 포물선은 2차 곡선이라 3차 베지어 하나로 정확히 그릴 수 있지만, 그 "정확히 2차인 3차 곡선"을
            // GPU 미리보기가 1pt 이하 얇은 선에서 잘못 그린다(현과 곡선 사이가 검게 채워짐). 그래서
            // 앵커는 2개로 두고 핸들 길이를 시작 쪽 (1+skew)배, 끝 쪽 (1−skew)배로 바꿔 2차 꼴을 깬다.
            // 접선 방향과 양 끝점은 그대로. 0.1이면 포물선과의 오차가 최대 0.13pt(0.04mm)로 눈에 띄지 않는다.
            var HANDLE_SKEW = 0.1;
            // 축·속도 화살표의 촉: 평가원 작살형 외곽(tools/arrowheads.json의 harpoon, 선 두께 1pt 기준).
            // 끝이 원점, 뒤쪽이 +y. HEAD_SCALE은 같은 목록 삼각형(길이 8.6)을 6pt로 맞추던 배율.
            // lineEnd는 선이 촉 속에서 끝나는 끝에서의 거리. AXIS_EXTRA는 축이 물체 범위 밖으로 나가는 길이(pt)
            var HARPOON = [[0, 0], [1.4, 6.1], [3.7, 12], [0, 9.9], [-3.7, 12], [-1.4, 6.1]];
            var HARPOON_LINE_END = 9;
            var HEAD_SCALE = 6 / 8.6;
            var AXIS_EXTRA = 14;
            var CHECK_KEYS = ["sphere", "separate", "axes", "guides", "vectors", "preview"];
            if (!app.documents.length) {
                alert("문서를 먼저 열어주세요.");
                return;
            }
            var doc = app.activeDocument;
            if (doc.activeLayer.locked || !doc.activeLayer.visible) return "편집할 수 있는 레이어를 선택한 뒤 실행해주세요.";
            var originalSelection = [];
            var selection = doc.selection;
            if (selection && selection.typename === "TextRange") return "텍스트 편집을 마친 뒤 실행해주세요.";
            if (selection) {
                for (var i = 0; i < selection.length; i++) originalSelection.push(selection[i]);
            }
            var fields = [
                { key: "height", label: "높이", unit: "m", min: 0.1, max: 40, step: 0.1, initial: 20 },
                { key: "speed", label: "수평 속도", unit: "m/s", min: 0, max: 20, step: 0.1, initial: 10 },
                { key: "offsetX", label: "가로", unit: "mm", min: -100, max: 100, step: 0.1, initial: 0 },
                { key: "offsetY", label: "세로", unit: "mm", min: -100, max: 100, step: 0.1, initial: 0 },
                { key: "strokeWidth", label: "선 두께", unit: "pt", min: 0.3, max: 2, step: 0.1, initial: 0.3 },
                // 물체: 같은 시간 간격으로 궤적 위에 놓는다 (섬광 사진처럼). 0이면 선만 그린다
                { key: "count", label: "물체 수", unit: "개", min: 0, max: 20, step: 1, initial: 0 },
                { key: "diameter", label: "지름", unit: "mm", min: 0.5, max: 20, step: 0.1, initial: 4 },
                // 진하기: 평면 원은 안쪽 K값, 구는 가운데 K값(밝은 쪽 −30, 어두운 쪽 +45). 10 단위
                { key: "shade", label: "진하기", unit: "%", min: 0, max: 100, step: 10, initial: 30 },
                // 분리 표시: 세로 운동 물체는 시작점에서 왼쪽으로, 가로 운동 물체는 도착 높이에서 아래로 띄운다
                { key: "gapX", label: "좌우 간격", unit: "mm", min: 0, max: 5, step: 0.1, initial: 4 },
                { key: "gapY", label: "위아래 간격", unit: "mm", min: 0, max: 5, step: 0.1, initial: 4 },
                // 속도 화살표 길이: 속력 1m/s당 mm
                { key: "arrowScale", label: "화살표 길이", unit: "mm/(m/s)", min: 0.1, max: 2, step: 0.1, initial: 0.4 }
            ];
            applyRangeOverrides(fields);
            var options = readSettings();
            var view = doc.activeView ? doc.activeView : doc.views[0];
            var viewCenter = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : view.centerPoint);
            var initial = trajectory(options.height, options.speed);
            // 시작점은 처음 배치할 때만 정한다. 값을 바꿔도 투사 지점은 움직이지 않는다.
            var originX = viewCenter[0] - initial.width / 2;
            var originY = viewCenter[1] + initial.height / 2;
            var previewGroup = null;
            var previewPath = null;
            var ballsGroup = null;
            var appliedX = 0;
            var appliedY = 0;
            var pending = false;
            var lastPreviewTime = 0;
            var committed = false;

            var win = page;
            var shapePanel = win.add("panel", undefined, "수평 던지기");
            shapePanel.alignChildren = "fill";
            addRow(shapePanel, fields[0], false);
            addRow(shapePanel, fields[1], false);
            addRow(shapePanel, fields[4], false);
            shapePanel.helpTip = "오른쪽으로 투사 · 중력 9.8m/s² · 공기 저항 없음\n도면 축척: 실제 1m = 도면 2mm (가로·세로 동일)";
            var resultText = shapePanel.add("statictext", undefined, " ");
            resultText.preferredSize.width = 330;
            var ballPanel = win.add("panel", undefined, "물체");
            ballPanel.alignChildren = "fill";
            addRow(ballPanel, fields[5], false);
            addRow(ballPanel, fields[6], false);
            addRow(ballPanel, fields[7], false);
            var sphereCheck = ballPanel.add("checkbox", undefined, "입체(구)로 그리기 (끄면 평면 원)");
            sphereCheck.value = options.sphere;
            sphereCheck.onClick = function() {
                options.sphere = sphereCheck.value;
                updatePreview(false, false);
            };
            ballPanel.helpTip = "같은 시간 간격으로 궤적 위에 놓는다 (처음과 끝 포함)";
            var extraPanel = win.add("panel", undefined, "분리·보조");
            extraPanel.alignChildren = "fill";
            var checkRow1 = extraPanel.add("group");
            var checkRow2 = extraPanel.add("group");
            addCheck(checkRow1, "separate", "수직·수평 운동 분리 표시");
            addCheck(checkRow1, "axes", "축");
            addCheck(checkRow2, "guides", "보조 점선");
            addCheck(checkRow2, "vectors", "속도 화살표");
            addRow(extraPanel, fields[8], false);
            addRow(extraPanel, fields[9], false);
            addRow(extraPanel, fields[10], false);
            extraPanel.helpTip = "분리: 왼쪽 열은 자유 낙하(등가속도), 아래쪽 줄은 등속도 운동";
            var positionPanel = win.add("panel", undefined, "위치");
            positionPanel.alignChildren = "fill";
            addRow(positionPanel, fields[2], true);
            addRow(positionPanel, fields[3], true);
            positionPanel.helpTip = "양수: 오른쪽 / 위쪽";
            var status = win.add("statictext", undefined, " ");
            status.preferredSize.width = 330;
            // 탭 호스트가 부르는 훅. 미리보기 체크는 호스트 것을 쓴다
            api.setPreview = function(on) { options.preview = on; updatePreview(false, false); };
            api.updatePreview = function() { updatePreview(false, false); };
            api.clearPreview = function() { if (!committed) clearPreview(); };
            api.commit = function() {
                if (!updatePreview(false, true)) return false;
                doc.selection = null;
                previewGroup.selected = true;
                previewGroup.name = "HorizontalProjectile";
                saveSettings();
                committed = true;
                return true;
            };

            function addCheck(row, key, label) {
                var box = row.add("checkbox", undefined, label);
                box.value = options[key];
                box.onClick = function() {
                    options[key] = box.value;
                    updatePreview(false, false);
                };
            }

            function addRow(panel, field, positionOnly) {
                var row = panel.add("group");
                var label = row.add("statictext", undefined, field.label);
                if (field.unit) label.helpTip = field.unit;
                label.preferredSize.width = 76;
                var input = row.add("edittext", undefined, String(options[field.key]));
                input.characters = 6;
                var slider = row.add("scrollbar", undefined, options[field.key], field.min, field.max);
                slider.stepdelta = field.step;
                slider.jumpdelta = field.step * 10;
                slider.preferredSize.width = 118;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = 34;
                reset.helpTip = "처음 값으로 되돌리기";
                function apply(value, dragging) {
                    if (field.key === "strokeWidth") value = Math.round(value * 10) / 10;
                    if (field.key === "count") value = Math.round(value);
                    if (field.key === "shade") value = Math.round(value / barStep(slider, 10)) * barStep(slider, 10);
                    value = Math.round(value * 100) / 100;
                    if (!isFinite(value) || value < field.min || value > field.max) {
                        input.text = String(options[field.key]);
                        return;
                    }
                    var previous = options[field.key];
                    options[field.key] = value;
                    slider.value = value;
                    input.text = String(value);
                    if (previous === value) {
                        if (!dragging && pending) updatePreview(false, false);
                        return;
                    }
                    if (positionOnly) {
                        try {
                            movePreview();
                            if (previewGroup) app.redraw();
                        } catch (e) {
                            clearPreview();
                            status.text = "이동하지 못했습니다: " + e;
                        }
                    } else updatePreview(dragging, false);
                }
                slider.onChanging = function() { apply(slider.value, true); };
                slider.onChange = function() { apply(slider.value, false); };
                reset.onClick = function() { apply(field.initial, false); };
                input.onChange = function() {
                    if (!/\S/.test(input.text)) { input.text = String(options[field.key]); return; }
                    apply(Number(input.text), false);
                };
            }

            // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계를, 아니면 스크립트의 단계를 돌려준다
            function barStep(bar, step) {
                var s = bar ? Number(bar.stepdelta) : 0;
                return s > 0 ? s : step;
            }

            // 슬라이더 범위는 rangeOf가 정한다 (파일 맨 위 설명 참고)
            function applyRangeOverrides(list) {
                for (var i = 0; i < list.length; i++) {
                    var r = rangeOf("projectile", list[i].key, list[i].label, list[i].unit, list[i].min, list[i].max, list[i].step);
                    list[i].min = r.min;
                    list[i].max = r.max;
                    list[i].step = r.step;
                    list[i].initial = Math.min(r.max, Math.max(r.min, list[i].initial));
                }
            }

            function trajectory(height, speed) {
                var time = Math.sqrt(2 * height / GRAVITY);
                var range = speed * time;
                return { time: time, range: range,
                    width: range * SCALE_MM_PER_M * MM_TO_PT,
                    height: height * SCALE_MM_PER_M * MM_TO_PT };
            }

            function updatePreview(dragging, forceVisible) {
                pending = true;
                if (dragging && new Date().getTime() - lastPreviewTime < PREVIEW_INTERVAL_MS) return true;
                var motion = trajectory(options.height, options.speed);
                resultText.text = "비행시간 " + motion.time.toFixed(2) + "s    수평 도달거리 " + motion.range.toFixed(2) + "m";
                status.text = " ";
                try {
                    if (!options.preview && !forceVisible) {
                        if (previewGroup) clearPreview();
                    } else {
                        if (!previewGroup) {
                            previewGroup = doc.activeLayer.groupItems.add();
                            previewGroup.name = "HorizontalProjectile Preview";
                            previewPath = previewGroup.pathItems.add();
                            previewPath.name = "ProjectileTrajectory";
                            previewPath.setEntirePath([[originX, originY], [originX, originY - 1]]);
                            // strokeWidth만 지정하면 물려받은 브러시/가변 폭은 남을 수 있다.
                            // 기본 그래픽 스타일로 외형을 먼저 초기화한다(생성 시 한 번만).
                            doc.graphicStyles[0].applyTo(previewPath);
                            appliedX = 0;
                            appliedY = 0;
                        }
                        movePreview();
                        writeTrajectory(previewPath, originX + appliedX, originY + appliedY, motion);
                        applyUniformStroke(previewPath);
                        drawBalls(originX + appliedX, originY + appliedY, motion);
                    }
                    pending = false;
                    app.redraw();
                    lastPreviewTime = new Date().getTime();
                    return true;
                } catch (e) {
                    clearPreview();
                    status.text = "미리보기를 만들지 못했습니다: " + e;
                    return false;
                }
            }

            function applyUniformStroke(path) {
                path.closed = false;
                path.filled = false;
                path.stroked = true;
                path.strokeColor = blackColor();
                path.strokeWidth = options.strokeWidth;
                path.strokeDashes = [];
                path.strokeDashOffset = 0;
                path.strokeCap = StrokeCap.BUTTENDCAP;
                path.strokeJoin = StrokeJoin.ROUNDENDJOIN;
                path.opacity = 100;
            }

            // 포물선 P(s) = (x + w·s, y − h·s²)는 시작·끝 접선의 교점 (x + w/2, y)를 제어점으로 둔
            // 2차 베지어와 정확히 같다. 3차로 올리면 핸들이 그 교점 쪽 2/3 지점에 오는데,
            // 시작 핸들은 (1+skew), 끝 핸들은 (1−skew)배로 늘이고 줄여 정확한 2차 꼴을 깬다.
            function trajectoryPoints(x, y, motion) {
                var w = motion.width;
                var h = motion.height;
                var start = [x, y];
                var end = [x + w, y - h];
                var control = [x + w / 2, y];
                function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; }
                return [
                    { anchor: start, left: start, right: lerp(start, control, 2 / 3 * (1 + HANDLE_SKEW)) },
                    { anchor: end, left: lerp(end, control, 2 / 3 * (1 - HANDLE_SKEW)), right: end }
                ];
            }

            function writeTrajectory(path, x, y, motion) {
                var points = trajectoryPoints(x, y, motion);
                // 경로와 미리보기 그룹을 재사용한다. 필요한 앵커 개수만 맞춘다.
                while (path.pathPoints.length > points.length) path.pathPoints[path.pathPoints.length - 1].remove();
                while (path.pathPoints.length < points.length) path.pathPoints.add();
                for (var i = 0; i < points.length; i++) {
                    var point = path.pathPoints[i];
                    point.pointType = PointType.CORNER;
                    point.anchor = points[i].anchor;
                    point.leftDirection = points[i].left;
                    point.rightDirection = points[i].right;
                }
            }

            // 궤적 위 물체 위치 (시작점 기준 pt). 같은 시간 간격: 가로는 고르게, 세로는 시간의 제곱으로 벌어진다
            function ballPositions(motion, count) {
                var out = [];
                for (var i = 0; i < count; i++) {
                    var f = count > 1 ? i / (count - 1) : 0;
                    out.push([motion.width * f, -motion.height * f * f]);
                }
                return out;
            }

            // 직선 하나. 겹치는 길이 0이면 만들지 않는다
            function drawLine(container, x0, y0, x1, y1, dashed) {
                if (Math.abs(x1 - x0) + Math.abs(y1 - y0) < 0.01) return;
                var path = container.pathItems.add();
                path.setEntirePath([[x0, y0], [x1, y1]]);
                applyUniformStroke(path);
                if (dashed) path.strokeDashes = [2, 2];
            }

            // 끝에 삼각형 촉이 달린 화살표
            function drawArrow(container, x0, y0, x1, y1) {
                var dx = x1 - x0;
                var dy = y1 - y0;
                var length = Math.sqrt(dx * dx + dy * dy);
                if (length < 0.01) return;
                var ux = dx / length;
                var uy = dy / length;
                // 선이 촉보다 짧으면 촉만 비율대로 줄인다
                var k = Math.min(HEAD_SCALE, length / HARPOON[2][1]);
                var bx = x1 - ux * HARPOON_LINE_END * k;
                var by = y1 - uy * HARPOON_LINE_END * k;
                drawLine(container, x0, y0, bx, by, false);
                var points = [];
                for (var i = 0; i < HARPOON.length; i++) {
                    points.push([x1 - ux * HARPOON[i][1] * k - uy * HARPOON[i][0] * k, y1 - uy * HARPOON[i][1] * k + ux * HARPOON[i][0] * k]);
                }
                var tip = container.pathItems.add();
                tip.setEntirePath(points);
                tip.closed = true;
                tip.stroked = false;
                tip.filled = true;
                tip.fillColor = blackColor();
                tip.opacity = 100;
            }

            // 물체·축·점선·화살표는 매번 지우고 다시 그린다 (20개 이하라 빠르다). 선 위에 쌓인다
            function drawBalls(x, y, motion) {
                if (ballsGroup) { try { ballsGroup.remove(); } catch (e) {} }
                ballsGroup = null;
                if (options.count < 1 && !options.axes) return;
                ballsGroup = previewGroup.groupItems.add();
                ballsGroup.name = "ProjectileBalls";
                var r = options.diameter * MM_TO_PT / 2;
                var spots = ballPositions(motion, options.count);
                var groundY = y - motion.height;
                // 분리하면 세로 운동 열은 x축 왼쪽, 가로 운동 줄은 도착 높이 아래에 놓인다
                var columnX = x - options.gapX * MM_TO_PT;
                var rowY = groundY - options.gapY * MM_TO_PT;
                var leftX = options.separate ? columnX : x;
                var bottomY = options.separate ? rowY : groundY;
                var i;
                if (options.axes) {
                    // 실선은 원점(x, groundY)에서 위쪽·오른쪽만. 원점 왼쪽·아래쪽 연장은 점선
                    drawArrow(ballsGroup, x, groundY, x, y + AXIS_EXTRA * 2);
                    drawArrow(ballsGroup, x, groundY, x + motion.width + AXIS_EXTRA * 2, groundY);
                    drawLine(ballsGroup, x, groundY - AXIS_EXTRA, x, groundY, true);
                    drawLine(ballsGroup, x - AXIS_EXTRA, groundY, x, groundY, true);
                }
                if (options.guides) {
                    for (i = 0; i < spots.length; i++) {
                        drawLine(ballsGroup, leftX, y + spots[i][1], x + spots[i][0], y + spots[i][1], true);
                        drawLine(ballsGroup, x + spots[i][0], y + spots[i][1], x + spots[i][0], bottomY, true);
                    }
                }
                if (options.vectors) {
                    for (i = 0; i < spots.length; i++) {
                        var t = motion.time * (spots.length > 1 ? i / (spots.length - 1) : 0);
                        var vy = GRAVITY * t;
                        var speed = Math.sqrt(options.speed * options.speed + vy * vy);
                        if (speed < 0.000001) continue;
                        var ux = options.speed / speed;
                        var uy = -vy / speed;
                        var cx = x + spots[i][0];
                        var cy = y + spots[i][1];
                        drawArrow(ballsGroup, cx + ux * r, cy + uy * r, cx + ux * (r + speed * options.arrowScale * MM_TO_PT), cy + uy * (r + speed * options.arrowScale * MM_TO_PT));
                    }
                }
                for (i = 0; i < spots.length; i++) {
                    drawBall(ballsGroup, x + spots[i][0], y + spots[i][1], r);
                    if (options.separate) {
                        drawBall(ballsGroup, columnX, y + spots[i][1], r);
                        drawBall(ballsGroup, x + spots[i][0], rowY, r);
                    }
                }
            }

            // 구: 왼쪽 위로 치우친 큰 원형 그라데이션을 공 모양으로 잘라 쓴다 (연속 촬영 운동 방식). 평면: 흰 원에 검은 테두리
            function drawBall(container, cx, cy, r) {
                if (!options.sphere) {
                    var disc = container.pathItems.ellipse(cy + r, cx - r, r * 2, r * 2);
                    disc.filled = true;
                    disc.fillColor = grayColor(options.shade);
                    disc.stroked = true;
                    disc.strokeColor = blackColor();
                    disc.strokeWidth = options.strokeWidth;
                    return disc;
                }
                var clip = container.groupItems.add();
                var big = r * 1.5;
                var light = clip.pathItems.ellipse(cy + r * 0.3 + big, cx - r * 0.3 - big, big * 2, big * 2);
                light.stroked = false;
                light.filled = true;
                var gradientColor = new GradientColor();
                gradientColor.gradient = ballGradient();
                light.fillColor = gradientColor;
                var mask = clip.pathItems.ellipse(cy + r, cx - r, r * 2, r * 2);
                mask.filled = false;
                mask.stroked = false;
                clip.clipped = true;
                return clip;
            }

            // 같은 이름 그라데이션이 문서에 있으면 다시 쓴다 (실행마다 견본이 늘지 않게). 정지점은 CMYK만 받는다
            function ballGradient() {
                var k = options.shade;
                var name = "HP_ball_" + k;
                var gradient = null;
                try { gradient = doc.gradients.getByName(name); } catch (e) { gradient = null; }
                if (gradient !== null) return gradient;
                var stops = [[0, Math.max(0, k - 30)], [30, k], [100, Math.min(100, k + 45)]];
                gradient = doc.gradients.add();
                gradient.name = name;
                gradient = doc.gradients.getByName(name);
                gradient.type = GradientType.RADIAL;
                while (gradient.gradientStops.length < stops.length) gradient.gradientStops.add();
                for (var i = 0; i < stops.length; i++) {
                    var color = new CMYKColor();
                    color.cyan = 0; color.magenta = 0; color.yellow = 0; color.black = stops[i][1];
                    gradient.gradientStops[i].rampPoint = stops[i][0];
                    gradient.gradientStops[i].color = color;
                }
                return gradient;
            }

            function grayColor(k) {
                if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
                    var cmyk = new CMYKColor();
                    cmyk.cyan = 0; cmyk.magenta = 0; cmyk.yellow = 0; cmyk.black = k;
                    return cmyk;
                }
                var value = Math.round(255 * (100 - k) / 100);
                var rgb = new RGBColor();
                rgb.red = value; rgb.green = value; rgb.blue = value;
                return rgb;
            }

            function movePreview() {
                if (!previewGroup) return;
                var x = options.offsetX * MM_TO_PT;
                var y = options.offsetY * MM_TO_PT;
                if (x !== appliedX || y !== appliedY) previewGroup.translate(x - appliedX, y - appliedY);
                appliedX = x;
                appliedY = y;
            }

            function clearPreview() {
                if (previewGroup) previewGroup.remove();
                previewGroup = null;
                previewPath = null;
                ballsGroup = null;
                pending = false;
                doc.selection = null;
                for (var i = 0; i < originalSelection.length; i++) {
                    try { originalSelection[i].selected = true; } catch (e) {}
                }
            }

            // v7: 숫자 11개(높이·속도·가로·세로·선 두께·물체 수·지름·진하기·좌우 간격·위아래 간격·화살표 길이) + 체크 6개(CHECK_KEYS 순서)
            function readSettings() {
                var result = { sphere: true, separate: false, axes: false, guides: false, vectors: false, preview: true };
                for (var i = 0; i < fields.length; i++) result[fields[i].key] = fields[i].initial;
                try {
                    var parts = app.preferences.getStringPreference(PREF_KEY).split("|");
                    if (parts[0] !== "v7" || parts.length !== 1 + fields.length + CHECK_KEYS.length) return result;
                    for (var j = 0; j < fields.length; j++) {
                        var value = Number(parts[j + 1]);
                        if (!/\S/.test(parts[j + 1]) || !isFinite(value) || value < fields[j].min || value > fields[j].max) return result;
                        if (fields[j].key === "strokeWidth" && Math.abs(value * 10 - Math.round(value * 10)) > 0.000001) return result;
                        if (fields[j].key === "count" && value !== Math.round(value)) return result;
                        if (fields[j].key === "shade" && value % 10 !== 0) return result;
                    }
                    for (var m = 0; m < CHECK_KEYS.length; m++) {
                        if (!/^[01]$/.test(parts[1 + fields.length + m])) return result;
                    }
                    for (var k = 0; k < fields.length; k++) result[fields[k].key] = Number(parts[k + 1]);
                    for (var n = 0; n < CHECK_KEYS.length; n++) result[CHECK_KEYS[n]] = parts[1 + fields.length + n] === "1";
                } catch (e) {}
                return result;
            }

            function saveSettings() {
                try {
                    var values = ["v7"];
                    for (var i = 0; i < fields.length; i++) values.push(options[fields[i].key]);
                    for (var j = 0; j < CHECK_KEYS.length; j++) values.push(options[CHECK_KEYS[j]] ? 1 : 0);
                    app.preferences.setStringPreference(PREF_KEY, values.join("|"));
                } catch (e) {}
            }

            function blackColor() {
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
            return null;
        }
        return api;
    }

    // ==== 사인 곡선 ====
    function makeSineWaveEngine() {
        var api = {label: "사인 곡선", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var PREF_KEY = "ObjectSineWave/settings";
            var MM = 2.834645669;

            // 슬라이더는 요청 범위, 입력칸은 더 큰 값도 받는다.
            var AMPLITUDE_STEP = 1;
            var AMPLITUDE_SLIDER_MAX = 30;
            var AMPLITUDE_MAX = 1000;
            var WAVELENGTH_STEP = 1;
            var WAVELENGTH_SLIDER_MAX = 30;
            var WAVELENGTH_MAX = 1000;
            var SHIFT_STEP = 1;
            var SHIFT_SLIDER_MAX = 30;
            var SHIFT_MAX = 1000;
            var WIDTH_STEP = 0.1;
            var WIDTH_SLIDER_MAX = 2;
            var WIDTH_MAX = 100;

            // 위상 90도마다 고정점 → 한 파장에 4개.
            var QUARTER_TURN = Math.PI / 2;
            // ponytail: 파장이 아주 짧으면 고정점이 폭발한다. 상한만 두고 그 위는 근사도를 포기한다.
            var MAX_ANCHORS = 2000;
            // 호길이 표 크기. 축 위 위치 ↔ 매개변수 변환에 쓴다. 표본 사이는 선형 보간이라
            // 오차는 간격의 제곱에 비례한다. 조각당 256이면 고정점 위치 오차가 0.001pt 아래다.
            // 고정점이 많은 패스에서 표가 폭발하지 않도록 전체 예산으로 나눠 쓴다.
            var ARC_SAMPLE_BUDGET = 4096;
            var MIN_SEGMENT_SAMPLES = 24;
            var MAX_SEGMENT_SAMPLES = 256;

            var doc = app.activeDocument;
            var source = getSelectedPath(doc.selection);
            if (source === null && doc.selection && doc.selection.length > 0) return "패스 하나만 선택하거나 선택을 비워주세요. 직선도 곡선도 됩니다. 문자나 그룹은 먼저 패스로 만들어주세요.";

            // 선택이 없으면 화면 가운데에 수평 직선 축을 임시로 만든다. 길이는 지난번 값(없으면 DEFAULT_AXIS_MM)이고 조절할 수 있다.
            // 확정하면 이 축은 곡선으로 바뀌며 지워지고, 취소하면 api.dispose가 지운다.
            var DEFAULT_AXIS_MM = 60;
            var AXIS_MM_MIN = 5;
            var AXIS_MM_MAX = 300;
            var FRAME_KEY = PREF_KEY + "/frame";
            var generated = source === null;
            var axisMm = DEFAULT_AXIS_MM;
            var axisCenter = null;
            if (generated) {
                try {
                    var frameParts = String(app.preferences.getStringPreference(FRAME_KEY)).split("|");
                    var savedAxis = Number(frameParts[1]);
                    if (frameParts[0] === "v1" && frameParts.length === 2 && /\S/.test(frameParts[1]) && isFinite(savedAxis) &&
                            savedAxis >= AXIS_MM_MIN && savedAxis <= AXIS_MM_MAX) axisMm = savedAxis;
                } catch (frameError) {}
                var screenCenter = doc.activeView.centerPoint;
                axisCenter = [screenCenter[0], screenCenter[1]];
                source = doc.activeLayer.pathItems.add();
                source.name = "Sine Wave Axis";
                source.filled = false;
                source.stroked = false;
                source.hidden = true;
                placeAxis();
            }

            var axis = buildAxis(source);
            if (axis === null || axis.length <= 0) return "길이가 0인 패스는 사용할 수 없습니다.";

            var amplitudeMm = 5;
            var wavelengthMm = 20;
            var shiftMm = 0;
            var strokeWidthPt = source.stroked ? clampValue(roundToStep(source.strokeWidth, WIDTH_STEP), 0, WIDTH_MAX) : 0.3;
            var POSITION_LIMIT_MM = 100;
            var OFFSET_STEP_MM = 0.1;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var previewEnabled = true;
            var previewItem = null;
            var sourceWasHidden = source.hidden;

            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var defaults = {amplitudeMm: amplitudeMm, wavelengthMm: wavelengthMm, shiftMm: shiftMm,
                strokeWidthPt: strokeWidthPt, offsetXmm: offsetXmm, offsetYmm: offsetYmm};

            applySavedSettings();

            var LABEL_WIDTH = 68;
            var INPUT_WIDTH = 54;
            // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
            var SLIDER_WIDTH = 118;
            var RESET_BUTTON_WIDTH = 34;
            var INFO_WIDTH = LABEL_WIDTH + INPUT_WIDTH + SLIDER_WIDTH;

            var dlg = page;

            var axisField = null;
            if (generated) {
                var axisPanel = addPanel(dlg, "축");
                axisField = addNumberField(axisPanel, "축 길이", "mm", axisMm, 1,
                    AXIS_MM_MIN, 100, AXIS_MM_MIN, AXIS_MM_MAX, DEFAULT_AXIS_MM);
                axisField.onCommit = function() {
                    var value = parseNumber(axisField.input.text);
                    if (value === null) return;
                    axisMm = clampValue(value, AXIS_MM_MIN, AXIS_MM_MAX);
                    placeAxis();
                    updatePreview();
                };
            }

            var wavePanel = addPanel(dlg, "파형");
            var amplitudeField = addNumberField(wavePanel, "진폭", "mm", amplitudeMm, AMPLITUDE_STEP,
                0, AMPLITUDE_SLIDER_MAX, 0, AMPLITUDE_MAX, defaults.amplitudeMm);
            var wavelengthField = addNumberField(wavePanel, "파장", "mm", wavelengthMm, WAVELENGTH_STEP,
                0, WAVELENGTH_SLIDER_MAX, 0, WAVELENGTH_MAX, defaults.wavelengthMm);
            var shiftField = addNumberField(wavePanel, "축 이동", "mm", shiftMm, SHIFT_STEP,
                -SHIFT_SLIDER_MAX, SHIFT_SLIDER_MAX, -SHIFT_MAX, SHIFT_MAX, defaults.shiftMm);
            var infoText = wavePanel.add("statictext", undefined, "");
            infoText.preferredSize.width = INFO_WIDTH;
            var warningText = wavePanel.add("statictext", undefined, "");
            warningText.preferredSize.width = INFO_WIDTH;

            var strokePanel = addPanel(dlg, "선");
            var widthField = addNumberField(strokePanel, "두께", "pt", strokeWidthPt, WIDTH_STEP,
                0, WIDTH_SLIDER_MAX, 0, WIDTH_MAX, defaults.strokeWidthPt);

            var positionPanel = addPanel(dlg, "위치");
            var offsetXField = addNumberField(positionPanel, "가로", "mm", offsetXmm, OFFSET_STEP_MM,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, defaults.offsetXmm);
            var offsetYField = addNumberField(positionPanel, "세로", "mm", offsetYmm, OFFSET_STEP_MM,
                -POSITION_LIMIT_MM, POSITION_LIMIT_MM, -POSITION_LIMIT_MM, POSITION_LIMIT_MM, defaults.offsetYmm);
            // 위치는 곡선을 다시 만들지 않고 미리보기만 옮긴다
            bindOffsetField(offsetXField, true);
            bindOffsetField(offsetYField, false);

            // 탭 호스트가 부르는 훅. 이 탭이 켜져 있는 동안만 원본 패스를 숨긴다
            api.setPreview = function(on) {
                previewEnabled = on;
                source.hidden = true;
                source.selected = false;
                updatePreview();
            };
            api.updatePreview = updatePreview;
            api.clearPreview = function() {
                clearPreview();
                if (generated) { source.hidden = true; return; }
                source.hidden = sourceWasHidden;
                source.selected = true;
            };
            // 창이 닫힌 뒤 호스트가 부른다. 만들어 둔 임시 축이 남아 있으면 지운다
            api.dispose = function() {
                if (generated) { try { source.remove(); } catch (e) {} }
            };
            api.commit = function() {
                if (!readFields(true)) return false;
                clearPreview();
                readFields(false);
                source.hidden = false;
                var curve = buildSineCurve();
                moveItem(curve, offsetXmm * MM, offsetYmm * MM);
                curve.name = "Sine Wave";
                try { curve.move(source, ElementPlacement.PLACEBEFORE); } catch (moveError) {}
                source.remove();
                saveSettings();
                if (generated) {
                    try { app.preferences.setStringPreference(FRAME_KEY, ["v1", axisMm].join("|")); } catch (e) {}
                }
                doc.selection = null;
                curve.selected = true;
                return true;
            };

            // 임시 축을 화면 가운데 수평 직선으로 (다시) 놓고 기준 축을 새로 계산한다
            function placeAxis() {
                var half = axisMm * MM / 2;
                source.setEntirePath([[axisCenter[0] - half, axisCenter[1]], [axisCenter[0] + half, axisCenter[1]]]);
                axis = buildAxis(source);
            }

            // -------------------------------------------------------
            // 곡선 만들기
            // -------------------------------------------------------
            function buildSineCurve() {
                var amplitude = amplitudeMm * MM;
                var wavelength = effectiveWavelength();
                var shift = shiftMm * MM;

                // 진폭이나 파장이 0이면 흔들 것이 없다. 기준 패스를 그대로 복제한다.
                if (amplitude === 0 || wavelength <= 0) {
                    var copy = source.duplicate();
                    applyStroke(copy);
                    return copy;
                }

                var waveNumber = Math.PI * 2 / wavelength;
                var positions = quarterPositions(wavelength, shift);
                var samples = [];
                var anchors = [];
                var index;
                for (index = 0; index < positions.length; index++) {
                    var sample = sampleWave(positions[index], amplitude, waveNumber, shift);
                    samples.push(sample);
                    anchors.push([sample.x, sample.y]);
                }

                var path = source.layer.pathItems.add();
                path.setEntirePath(anchors);
                path.closed = axis.closed;
                applyStroke(path);

                var last = anchors.length - 1;
                var handles = [];
                var segmentCount = axis.closed ? anchors.length : last;
                for (index = 0; index < segmentCount; index++) {
                    var next = (index + 1) % anchors.length;
                    var from = positions[index];
                    var to = positions[next] + (next === 0 ? axis.length : 0);
                    handles.push(solveHandles(samples[index], samples[next], from, to, amplitude, waveNumber, shift));
                }

                for (index = 0; index <= last; index++) {
                    var point = path.pathPoints[index];
                    var sampleAt = samples[index];
                    var anchor = anchors[index];
                    var incoming = axis.closed ? handles[(index + segmentCount - 1) % segmentCount] : handles[index - 1];
                    var outgoing = handles[index];
                    var left = (!axis.closed && index === 0)
                        ? [anchor[0], anchor[1]]
                        : [anchor[0] - sampleAt.dirX * incoming.into, anchor[1] - sampleAt.dirY * incoming.into];
                    var right = (!axis.closed && index === last)
                        ? [anchor[0], anchor[1]]
                        : [anchor[0] + sampleAt.dirX * outgoing.outOf, anchor[1] + sampleAt.dirY * outgoing.outOf];
                    point.leftDirection = left;
                    point.rightDirection = right;
                    point.pointType = (!axis.closed && (index === 0 || index === last))
                        ? PointType.CORNER
                        : PointType.SMOOTH;
                }
                return path;
            }

            // 닫힌 패스는 파장이 둘레의 약수여야 이음매가 매끈하다. 정수 개로 반올림한다.
            function effectiveWavelength() {
                var wavelength = wavelengthMm * MM;
                if (!axis.closed || wavelength <= 0) return wavelength;
                var count = Math.round(axis.length / wavelength);
                if (count < 1) count = 1;
                var limit = Math.floor(MAX_ANCHORS / 4);
                if (count > limit) count = limit;
                return axis.length / count;
            }

            // 축 위 고정점 위치: 위상이 90도 배수가 되는 지점(극값 · x축 교차점).
            // 열린 패스는 양 끝을 더한다. 닫힌 패스는 격자만으로 한 바퀴가 채워진다.
            function quarterPositions(wavelength, shift) {
                var stride = QUARTER_TURN / (Math.PI * 2 / wavelength);
                var positions = [];
                var s;

                if (axis.closed) {
                    var base = shift - Math.floor(shift / stride) * stride;
                    for (s = base; s < axis.length - stride * 0.001 && positions.length < MAX_ANCHORS; s += stride) {
                        positions.push(s);
                    }
                    if (positions.length === 0) positions.push(0);
                    return positions;
                }

                var epsilon = stride * 0.001;
                positions.push(0);
                var index = Math.ceil((-shift) / stride);
                s = shift + stride * index;
                while (s < axis.length - epsilon && positions.length < MAX_ANCHORS - 1) {
                    if (s > epsilon) positions.push(s);
                    index++;
                    s = shift + stride * index;
                }
                positions.push(axis.length);
                return positions;
            }

            // 파형 위 한 점과 그 접선 방향. 기준 곡선이 휘면 법선도 돌아가므로(dN/ds = −κT)
            // 접선은 T(1 − κ·A·sin) + N·A·k·cos가 된다.
            function sampleWave(s, amplitude, waveNumber, shift) {
                var frame = axis.frameAt(s);
                var phase = waveNumber * (s - shift);
                var offset = amplitude * Math.sin(phase);
                var along = 1 - frame.curvature * offset;
                var across = amplitude * waveNumber * Math.cos(phase);
                var dirX = frame.tangentX * along + frame.normalX * across;
                var dirY = frame.tangentY * along + frame.normalY * across;
                var speed = Math.sqrt(dirX * dirX + dirY * dirY);
                if (speed < 0.000001) {
                    dirX = frame.tangentX;
                    dirY = frame.tangentY;
                    speed = 1;
                }
                return {
                    x: frame.x + frame.normalX * offset,
                    y: frame.y + frame.normalY * offset,
                    dirX: dirX / speed,
                    dirY: dirY / speed,
                    speed: speed
                };
            }

            // 조각의 베지어 중점 B(0.5)가 실제 파형의 중점과 같아지도록 핸들 길이를 푼다.
            //   B(0.5) = (P0+P3)/2 + (3/8)(a·d0 − b·d1)
            // 접선이 나란하면 이 식이 풀리지 않는다(변곡점·직선). 그때만 원호 근사로 넘어간다.
            function solveHandles(from, to, fromS, toS, amplitude, waveNumber, shift) {
                var span = toS - fromS;
                var middle = sampleWave(fromS + span / 2, amplitude, waveNumber, shift);
                var wantX = (middle.x - (from.x + to.x) / 2) * 8 / 3;
                var wantY = (middle.y - (from.y + to.y) / 2) * 8 / 3;
                var determinant = to.dirX * from.dirY - from.dirX * to.dirY;

                if (Math.abs(determinant) > 0.000001) {
                    var outOf = (to.dirX * wantY - to.dirY * wantX) / determinant;
                    var into = (from.dirX * wantY - from.dirY * wantX) / determinant;
                    if (isFinite(outOf) && isFinite(into) && outOf > 0 && into > 0 &&
                            outOf < span * 2 && into < span * 2) {
                        return {outOf: outOf, into: into};
                    }
                }

                var ratio = span * handleRatio(waveNumber * span);
                return {outOf: ratio * from.speed, into: ratio * to.speed};
            }

            // 90도 조각이면 0.3516, 조각이 짧아질수록 3분의 1로 수렴한다(에르미트와 같아짐).
            function handleRatio(phaseSpan) {
                if (phaseSpan < 0.000001) return 1 / 3;
                return 4 / 3 * Math.tan(phaseSpan / 4) / phaseSpan;
            }

            function applyStroke(path) {
                path.filled = false;
                path.stroked = true;
                path.strokeWidth = strokeWidthPt;
                if (source.stroked) {
                    try { path.strokeColor = source.strokeColor; } catch (e) {}
                    try { path.strokeDashes = source.strokeDashes; } catch (e2) {}
                    try { path.strokeDashOffset = source.strokeDashOffset; } catch (e3) {}
                    try { path.strokeCap = source.strokeCap; } catch (e4) {}
                    try { path.strokeJoin = source.strokeJoin; } catch (e5) {}
                    try { path.strokeMiterLimit = source.strokeMiterLimit; } catch (e6) {}
                } else {
                    try { path.strokeColor = doc.defaultStrokeColor; } catch (e7) {}
                }
                try { path.opacity = source.opacity; } catch (e8) {}
            }

            // -------------------------------------------------------
            // 기준 축: 호길이 매개화
            // -------------------------------------------------------
            // 표본으로 길이표를 만들어 s → (조각, t)로 되돌린다. 표본 사이는 선형 보간이라
            // 위치 오차는 표본 간격의 제곱에 비례한다. 조각당 64표본이면 무시할 수준이다.
            function buildAxis(item) {
                var points = item.pathPoints;
                if (!points || points.length < 2) return null;

                var segments = [];
                var index;
                for (index = 0; index < points.length - 1; index++) {
                    segments.push(makeSegment(points[index], points[index + 1]));
                }
                if (item.closed) segments.push(makeSegment(points[points.length - 1], points[0]));

                var perSegment = clampValue(Math.ceil(ARC_SAMPLE_BUDGET / segments.length),
                    MIN_SEGMENT_SAMPLES, MAX_SEGMENT_SAMPLES);
                var samples = [];
                var total = 0;
                var maxCurvature = 0;
                for (index = 0; index < segments.length; index++) {
                    var previous = segmentPoint(segments[index], 0);
                    samples.push({segment: index, t: 0, s: total});
                    for (var step = 1; step <= perSegment; step++) {
                        var t = step / perSegment;
                        var current = segmentPoint(segments[index], t);
                        total += Math.sqrt(Math.pow(current[0] - previous[0], 2) + Math.pow(current[1] - previous[1], 2));
                        samples.push({segment: index, t: t, s: total});
                        previous = current;
                        var frame = segmentFrame(segments[index], t);
                        if (Math.abs(frame.curvature) > maxCurvature) maxCurvature = Math.abs(frame.curvature);
                    }
                }

                return {
                    length: total,
                    closed: item.closed,
                    maxCurvature: maxCurvature,
                    frameAt: function(s) {
                        var position = s;
                        if (this.closed) {
                            position = position - Math.floor(position / total) * total;
                        } else {
                            position = clampValue(position, 0, total);
                        }
                        var low = 0;
                        var high = samples.length - 1;
                        while (high - low > 1) {
                            var middle = Math.floor((low + high) / 2);
                            if (samples[middle].s <= position) low = middle;
                            else high = middle;
                        }
                        var target = samples[low];
                        var next = samples[high];
                        if (target.segment === next.segment && next.s > target.s) {
                            var ratio = (position - target.s) / (next.s - target.s);
                            return segmentFrame(segments[target.segment], target.t + (next.t - target.t) * ratio);
                        }
                        return segmentFrame(segments[next.segment], next.t);
                    }
                };
            }

            function makeSegment(fromPoint, toPoint) {
                return [
                    [fromPoint.anchor[0], fromPoint.anchor[1]],
                    [fromPoint.rightDirection[0], fromPoint.rightDirection[1]],
                    [toPoint.leftDirection[0], toPoint.leftDirection[1]],
                    [toPoint.anchor[0], toPoint.anchor[1]]
                ];
            }

            function segmentPoint(segment, t) {
                var u = 1 - t;
                return [
                    u * u * u * segment[0][0] + 3 * u * u * t * segment[1][0] +
                        3 * u * t * t * segment[2][0] + t * t * t * segment[3][0],
                    u * u * u * segment[0][1] + 3 * u * u * t * segment[1][1] +
                        3 * u * t * t * segment[2][1] + t * t * t * segment[3][1]
                ];
            }

            // 접선 · 법선 · 부호 있는 곡률. 법선은 접선을 반시계로 90도 돌린 방향이고
            // κ는 dT/ds = κN이 되도록 잡는다.
            function segmentFrame(segment, t) {
                var point = segmentPoint(segment, t);
                var first = segmentDerivative(segment, t);
                var speed = Math.sqrt(first[0] * first[0] + first[1] * first[1]);

                // 핸들이 고정점에 붙은 직선 조각은 양 끝에서 미분이 0이 된다. 그때는 이웃 점으로 방향을 잡는다.
                if (speed < 0.000001) {
                    var nudge = t < 0.5 ? 0.001 : -0.001;
                    var neighbour = segmentPoint(segment, t + nudge);
                    first = [(neighbour[0] - point[0]) / nudge, (neighbour[1] - point[1]) / nudge];
                    speed = Math.sqrt(first[0] * first[0] + first[1] * first[1]);
                    if (speed < 0.000001) speed = 1;
                }

                var second = segmentSecondDerivative(segment, t);
                var curvature = (first[0] * second[1] - first[1] * second[0]) / Math.pow(speed, 3);
                if (!isFinite(curvature)) curvature = 0;
                var tangentX = first[0] / speed;
                var tangentY = first[1] / speed;
                return {
                    x: point[0],
                    y: point[1],
                    tangentX: tangentX,
                    tangentY: tangentY,
                    normalX: -tangentY,
                    normalY: tangentX,
                    curvature: curvature
                };
            }

            function segmentDerivative(segment, t) {
                var u = 1 - t;
                return [
                    3 * u * u * (segment[1][0] - segment[0][0]) + 6 * u * t * (segment[2][0] - segment[1][0]) +
                        3 * t * t * (segment[3][0] - segment[2][0]),
                    3 * u * u * (segment[1][1] - segment[0][1]) + 6 * u * t * (segment[2][1] - segment[1][1]) +
                        3 * t * t * (segment[3][1] - segment[2][1])
                ];
            }

            function segmentSecondDerivative(segment, t) {
                var u = 1 - t;
                return [
                    6 * u * (segment[2][0] - 2 * segment[1][0] + segment[0][0]) +
                        6 * t * (segment[3][0] - 2 * segment[2][0] + segment[1][0]),
                    6 * u * (segment[2][1] - 2 * segment[1][1] + segment[0][1]) +
                        6 * t * (segment[3][1] - 2 * segment[2][1] + segment[1][1])
                ];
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
                updateInfoText();
                if (!previewEnabled) {
                    app.redraw();
                    return;
                }
                previewItem = buildSineCurve();
                moveItem(previewItem, offsetXmm * MM, offsetYmm * MM);
                previewItem.name = "Sine Wave Preview";
                try { previewItem.move(source, ElementPlacement.PLACEBEFORE); } catch (moveError) {}
                app.redraw();
            }

            function clearPreview() {
                if (previewItem === null) return;
                try { previewItem.remove(); } catch (e) {}
                previewItem = null;
            }

            function updateInfoText() {
                var lengthMm = axis.length / MM;
                var wavelength = effectiveWavelength();
                if (wavelength <= 0 || amplitudeMm === 0) {
                    infoText.text = "축 길이 " + formatValue(lengthMm) + "mm · 파동 없음";
                } else {
                    var waves = axis.length / wavelength;
                    infoText.text = "축 길이 " + formatValue(lengthMm) + "mm · 파동 " + formatValue(waves) + "개" +
                        (axis.closed ? " · 실제 파장 " + formatValue(wavelength / MM) + "mm (닫힌 패스라 정수 개로 맞춤)" : "");
                }

                // 진폭이 곡률반지름보다 크면 안쪽에서 파형이 자기를 뚫고 지나간다.
                var amplitude = amplitudeMm * MM;
                if (axis.maxCurvature > 0 && amplitude >= 1 / axis.maxCurvature) {
                    warningText.text = "진폭이 축의 곡률반지름(" +
                        formatValue(1 / axis.maxCurvature / MM) + "mm)보다 큽니다. 안쪽이 겹칩니다.";
                } else {
                    warningText.text = "";
                }
            }

            // -------------------------------------------------------
            // 입력
            // -------------------------------------------------------
            function readFields(showAlert) {
                var amplitude = parseNumber(amplitudeField.input.text);
                if (amplitude === null || amplitude < 0 || amplitude > AMPLITUDE_MAX) {
                    if (showAlert) alert("진폭은 0부터 " + AMPLITUDE_MAX + "mm 사이로 입력해주세요.");
                    return false;
                }
                var wavelength = parseNumber(wavelengthField.input.text);
                if (wavelength === null || wavelength < 0 || wavelength > WAVELENGTH_MAX) {
                    if (showAlert) alert("파장은 0부터 " + WAVELENGTH_MAX + "mm 사이로 입력해주세요.");
                    return false;
                }
                var shift = parseNumber(shiftField.input.text);
                if (shift === null || shift < -SHIFT_MAX || shift > SHIFT_MAX) {
                    if (showAlert) alert("축 이동은 -" + SHIFT_MAX + "부터 " + SHIFT_MAX + "mm 사이로 입력해주세요.");
                    return false;
                }
                var width = parseNumber(widthField.input.text);
                if (width === null || width < 0 || width > WIDTH_MAX) {
                    if (showAlert) alert("선 두께는 0부터 " + WIDTH_MAX + "pt 사이로 입력해주세요.");
                    return false;
                }
                amplitudeMm = amplitude;
                wavelengthMm = wavelength;
                shiftMm = shift;
                strokeWidthPt = width;
                return true;
            }

            // -------------------------------------------------------
            // 설정 기억
            // -------------------------------------------------------
            function saveSettings() {
                try {
                    app.preferences.setStringPreference(PREF_KEY,
                        ["v2", amplitudeMm, wavelengthMm, shiftMm, strokeWidthPt,
                            offsetXmm, offsetYmm].join("|"));
                } catch (e) {}
            }

            function applySavedSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var parts = String(raw).split("|");
                if ((parts[0] !== "v1" && parts[0] !== "v2") || parts.length < 5) return;
                var amplitude = parseNumber(parts[1]);
                var wavelength = parseNumber(parts[2]);
                var shift = parseNumber(parts[3]);
                var width = parseNumber(parts[4]);
                if (amplitude === null || amplitude < 0 || amplitude > AMPLITUDE_MAX) return;
                if (wavelength === null || wavelength < 0 || wavelength > WAVELENGTH_MAX) return;
                if (shift === null || shift < -SHIFT_MAX || shift > SHIFT_MAX) return;
                if (width === null || width < 0 || width > WIDTH_MAX) return;
                amplitudeMm = amplitude;
                wavelengthMm = wavelength;
                shiftMm = shift;
                strokeWidthPt = width;
                if (parts[0] === "v2" && parts.length >= 7) {
                    var offX = parseNumber(parts[5]);
                    var offY = parseNumber(parts[6]);
                    if (offX !== null && Math.abs(offX) <= POSITION_LIMIT_MM) offsetXmm = offX;
                    if (offY !== null && Math.abs(offY) <= POSITION_LIMIT_MM) offsetYmm = offY;
                }
            }

            // -------------------------------------------------------
            // 선택
            // -------------------------------------------------------
            function getSelectedPath(selection) {
                if (!selection || selection.length !== 1) return null;
                var item = selection[0];
                if (!item || item.typename !== "PathItem") return null;
                if (item.guides || item.clipping) return null;
                if (!item.pathPoints || item.pathPoints.length < 2) return null;
                return item;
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

            // 라벨 · 입력칸 · 단위 · 슬라이더를 한 줄에 배치.
            // 슬라이더는 요청 범위(sliderMin~sliderMax)까지만, 입력칸은 hardMin~hardMax까지 받는다.
            function addNumberField(parent, labelText, unit, value, step, sliderMin, sliderMax, hardMin, hardMax, resetValue) {
                // 범위 편집은 슬라이더 범위만 바꾼다. 입력칸이 받는 한계(hardMin·hardMax) 안에서만
                var range = rangeOf("sine", labelText, labelText, unit, sliderMin, sliderMax, step);
                sliderMin = Math.max(hardMin, range.min);
                sliderMax = Math.min(hardMax, range.max);
                if (sliderMin >= sliderMax) { sliderMin = hardMin; sliderMax = hardMax; }
                step = range.step;
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.spacing = 6;
                var label = row.add("statictext", undefined, labelText);
                if (unit) label.helpTip = unit;
                label.preferredSize.width = LABEL_WIDTH;
                var input = row.add("edittext", undefined, formatValue(value));
                input.preferredSize.width = INPUT_WIDTH;
                input.justify = "center";
                var slider = row.add("scrollbar", undefined, clampValue(value, sliderMin, sliderMax), sliderMin, sliderMax);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = SLIDER_WIDTH;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";

                var field = {
                    row: row, input: input, slider: slider, step: step,
                    sliderMinimum: sliderMin, sliderMaximum: sliderMax,
                    minimum: hardMin, maximum: hardMax, syncing: false
                };

                slider.onChanging = function() {
                    if (field.syncing) return;
                    // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계로 맞춘다
                    var sliderStep = Number(slider.stepdelta);
                    if (!(sliderStep > 0)) sliderStep = field.step;
                    var stepped = roundToStep(slider.value, sliderStep);
                    input.text = formatValue(clampValue(stepped, field.sliderMinimum, field.sliderMaximum));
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
                // 입력창에 처음 값을 쳤을 때와 같은 경로
                reset.onClick = function() {
                    input.text = formatValue(resetValue);
                    input.onChange();
                };
                return field;
            }

            // 위치 필드는 곡선을 다시 만들지 않고 미리보기만 옮기도록 갈아끼운다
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
                    if (delta === 0 || previewItem === null) return;
                    moveItem(previewItem, isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                };
            }

            function moveItem(item, deltaX, deltaY) {
                if (item === null || (deltaX === 0 && deltaY === 0)) return;
                try { item.translate(deltaX, deltaY); } catch (e) {}
            }

            // 슬라이더 범위를 넘는 값은 입력칸에만 남기고 슬라이더는 끝에 붙여 둔다.
            function syncSlider(field, value) {
                field.syncing = true;
                field.slider.value = clampValue(value, field.sliderMinimum, field.sliderMaximum);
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

    // ==== 코일 스프링 ====
    function makeCoilSpringEngine() {
        var api = {label: "스프링", error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        function addRows(page) {
            var doc = app.activeDocument;
            // 원을 선택하면 그 크기에 맞춘다. 선택이 없으면 지난번 크기로 화면 가운데에 만든다
            var source = getSelectedCircle(doc.selection);
            if (source === null && doc.selection && doc.selection.length > 0) return "원 패스 하나만 선택하거나 선택을 비워주세요.";

            var bounds, sourceWidth = 0;
            if (source !== null) {
                bounds = source.geometricBounds;
                sourceWidth = bounds[2] - bounds[0];
                var sourceHeight = bounds[1] - bounds[3];
                if (sourceWidth <= 0 ||
                        Math.abs(sourceWidth - sourceHeight) > Math.max(0.1, sourceWidth * 0.01) ||
                        !hasCircularPathPoints(source)) return "가로와 세로 크기가 같은 원을 선택해주세요.";
            } else {
                var screenCenter = doc.activeView.centerPoint;
                bounds = [screenCenter[0], screenCenter[1], screenCenter[0], screenCenter[1]];
            }

            // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
            var MM_TO_PT = 2.83464567;
            var SIZE_STEP_MM = 0.05;
            var LINE_WIDTH_PT = 0.3;
            var lineRange = rangeOf("coil", "선 굵기", "선 굵기", "pt", 0.1, 3, 0.05);
            var LINE_MIN_PT = lineRange.min, LINE_MAX_PT = lineRange.max, LINE_STEP_PT = lineRange.step;
            var loopRange = rangeOf("coil", "고리 높이", "고리 높이", "mm", 0.2, 30, 0.05);   // 고리(타원) 높이
            var LOOP_MIN_MM = loopRange.min, LOOP_MAX_MM = loopRange.max, LOOP_STEP_MM = loopRange.step;
            var POSITION_LIMIT_MM = 100;
            var OFFSET_STEP_MM = 0.1;
            var offsetXmm = 0;
            var offsetYmm = 0;
            var turnsRange = rangeOf("coil", "감는 횟수", "감는 횟수", "회", 5, 30, 1);
            var MIN_TURNS = turnsRange.min;
            var MAX_TURNS = turnsRange.max;
            var centerX = (bounds[0] + bounds[2]) / 2;
            var centerY = (bounds[1] + bounds[3]) / 2;
            var sourceDiameterMm = sourceWidth / MM_TO_PT;
            // 원이 없으면 지난번 폭·높이를 쓴다 (저장값이 없으면 10×20mm)
            var coilWidthMm = source !== null ? roundTo(sourceDiameterMm, SIZE_STEP_MM) : 10;
            var maxCoilWidthMm = source !== null ? Math.max(SIZE_STEP_MM, roundTo(sourceDiameterMm * 5, SIZE_STEP_MM)) : 100;
            var coilHeightMm = source !== null ? roundTo(sourceDiameterMm * 2, SIZE_STEP_MM) : 20;
            var maxCoilHeightMm = source !== null ? Math.max(SIZE_STEP_MM, roundTo(sourceDiameterMm * 8, SIZE_STEP_MM)) : 200;
            var turnCount = 6;
            var lineWidthPt = LINE_WIDTH_PT;
            var shadeK = 100;           // 선 회색의 K값
            // 고리(타원) 높이는 mm 절대값: 위아래 높이를 늘려도 고리는 그대로라 늘어난 용수철처럼 간격만 넓어진다.
            // 처음 값은 간격의 82 % (높이 ÷ 횟수 × 0.82)
            var loopMm = clamp(roundTo(coilHeightMm / turnCount * 0.82, LOOP_STEP_MM), LOOP_MIN_MM, LOOP_MAX_MM);
            // 폭·높이도 저장하지만 원을 선택했을 때는 원에서 계산한 값을 쓴다
            var PREF_KEY = "ObjectCoilSpring/settings";
            // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
            var defaults = {coilWidthMm: coilWidthMm, coilHeightMm: coilHeightMm, turnCount: turnCount,
                offsetXmm: offsetXmm, offsetYmm: offsetYmm, lineWidthPt: lineWidthPt, shadeK: shadeK, loopMm: loopMm};
            var RESET_BUTTON_WIDTH = 34;
            applySavedSettings();
            var previewEnabled = true;
            var previewGroup = null;
            var sourceWasHidden = source !== null ? source.hidden : false;

            var dlg = page;

            var sizePanel = dlg.add("panel", undefined, "크기");
            sizePanel.orientation = "column";
            sizePanel.alignChildren = "fill";

            var widthRow = sizePanel.add("group");
            widthRow.alignChildren = ["left", "center"];
            widthRow.add("statictext", undefined, "너비").preferredSize.width = 76;
            var widthInput = widthRow.add("edittext", undefined, formatNumber(coilWidthMm, 2));
            widthInput.characters = 6;
            var widthSlider = addSliderWithSteps(widthRow, coilWidthMm, SIZE_STEP_MM, maxCoilWidthMm, SIZE_STEP_MM);
            addResetButton(widthRow, widthInput, formatNumber(defaults.coilWidthMm, 2));

            var heightRow = sizePanel.add("group");
            heightRow.alignChildren = ["left", "center"];
            heightRow.add("statictext", undefined, "높이").preferredSize.width = 76;
            var heightInput = heightRow.add("edittext", undefined, formatNumber(coilHeightMm, 2));
            heightInput.characters = 6;
            var heightSlider = addSliderWithSteps(heightRow, coilHeightMm, SIZE_STEP_MM, maxCoilHeightMm, SIZE_STEP_MM);
            addResetButton(heightRow, heightInput, formatNumber(defaults.coilHeightMm, 2));

            var turnsPanel = dlg.add("panel", undefined, "코일");
            turnsPanel.orientation = "column";
            turnsPanel.alignChildren = "fill";
            var turnsRow = turnsPanel.add("group");
            turnsRow.alignChildren = ["left", "center"];
            var turnsLabel = turnsRow.add("statictext", undefined, "감는 횟수");
            turnsLabel.preferredSize.width = 76;
            turnsLabel.helpTip = "5 ~ 30";
            var turnsInput = turnsRow.add("edittext", undefined, String(turnCount));
            turnsInput.characters = 6;
            var turnsSlider = addSliderWithSteps(turnsRow, turnCount, MIN_TURNS, MAX_TURNS, 1);
            addResetButton(turnsRow, turnsInput, String(defaults.turnCount));

            var loopRow = turnsPanel.add("group");
            loopRow.alignChildren = ["left", "center"];
            var loopLabel = loopRow.add("statictext", undefined, "고리 높이");
            loopLabel.preferredSize.width = 76;
            loopLabel.helpTip = "고리(타원)의 세로 높이. 클수록 선이 더 내려갔다 올라온다. 높이를 늘려도 고리는 그대로";
            var loopInput = loopRow.add("edittext", undefined, formatNumber(loopMm, 2));
            loopInput.characters = 6;
            var loopSlider = addSliderWithSteps(loopRow, loopMm, LOOP_MIN_MM, LOOP_MAX_MM, LOOP_STEP_MM);
            addResetButton(loopRow, loopInput, formatNumber(defaults.loopMm, 2));

            var lineRow = turnsPanel.add("group");
            lineRow.alignChildren = ["left", "center"];
            lineRow.add("statictext", undefined, "선 굵기").preferredSize.width = 76;
            var lineInput = lineRow.add("edittext", undefined, formatNumber(lineWidthPt, 2));
            lineInput.characters = 6;
            var lineSlider = addSliderWithSteps(lineRow, lineWidthPt, LINE_MIN_PT, LINE_MAX_PT, LINE_STEP_PT);
            addResetButton(lineRow, lineInput, formatNumber(defaults.lineWidthPt, 2));

            var shadeRow = turnsPanel.add("group");
            shadeRow.alignChildren = ["left", "center"];
            var shadeLabel = shadeRow.add("statictext", undefined, "진하기");
            shadeLabel.preferredSize.width = 76;
            shadeLabel.helpTip = "선 회색의 K값. 100이 검정";
            var shadeInput = shadeRow.add("edittext", undefined, String(shadeK));
            shadeInput.characters = 6;
            var shadeSlider = addSliderWithSteps(shadeRow, shadeK, 0, 100, 1);
            addResetButton(shadeRow, shadeInput, String(defaults.shadeK));

            var positionPanel = dlg.add("panel", undefined, "위치");
            positionPanel.orientation = "column";
            positionPanel.alignChildren = "left";
            var offsetXControls = addOffsetControls(positionPanel, "가로", offsetXmm);
            var offsetYControls = addOffsetControls(positionPanel, "세로", offsetYmm);
            // 위치는 도형을 다시 만들지 않고 미리보기 그룹만 옮긴다
            bindOffsetControls(offsetXControls, true);
            bindOffsetControls(offsetYControls, false);



            widthSlider.onChanging = function() {
                coilWidthMm = roundTo(widthSlider.value, barStep(widthSlider, SIZE_STEP_MM));
                widthInput.text = formatNumber(coilWidthMm, 2);
                updatePreview();
            };
            widthInput.onChanging = function() {
                var value = parseNumber(widthInput.text);
                if (value !== null && value >= SIZE_STEP_MM && value <= maxCoilWidthMm) {
                    coilWidthMm = roundTo(value, barStep(widthSlider, SIZE_STEP_MM));
                    widthSlider.value = coilWidthMm;
                    updatePreview();
                }
            };
            widthInput.onChange = function() {
                coilWidthMm = normalizeSizeInput(widthInput, widthSlider, coilWidthMm, SIZE_STEP_MM, maxCoilWidthMm);
                updatePreview();
            };

            heightSlider.onChanging = function() {
                coilHeightMm = roundTo(heightSlider.value, barStep(heightSlider, SIZE_STEP_MM));
                heightInput.text = formatNumber(coilHeightMm, 2);
                updatePreview();
            };
            heightInput.onChanging = function() {
                var value = parseNumber(heightInput.text);
                if (value !== null && value >= SIZE_STEP_MM && value <= maxCoilHeightMm) {
                    coilHeightMm = roundTo(value, barStep(heightSlider, SIZE_STEP_MM));
                    heightSlider.value = coilHeightMm;
                    updatePreview();
                }
            };
            heightInput.onChange = function() {
                coilHeightMm = normalizeSizeInput(heightInput, heightSlider, coilHeightMm, SIZE_STEP_MM, maxCoilHeightMm);
                updatePreview();
            };

            turnsSlider.onChanging = function() {
                turnCount = Math.round(turnsSlider.value);
                turnsInput.text = String(turnCount);
                updatePreview();
            };
            turnsInput.onChanging = function() {
                var value = parseNumber(turnsInput.text);
                if (value !== null && value >= MIN_TURNS && value <= MAX_TURNS) {
                    turnCount = Math.round(value);
                    turnsSlider.value = turnCount;
                    updatePreview();
                }
            };
            turnsInput.onChange = function() {
                turnCount = normalizeIntegerInput(turnsInput, turnsSlider, turnCount, MIN_TURNS, MAX_TURNS);
                updatePreview();
            };

            loopSlider.onChanging = function() {
                loopMm = roundTo(loopSlider.value, barStep(loopSlider, LOOP_STEP_MM));
                loopInput.text = formatNumber(loopMm, 2);
                updatePreview();
            };
            loopInput.onChange = function() {
                loopMm = normalizeStepInput(loopInput, loopSlider, loopMm, LOOP_MIN_MM, LOOP_MAX_MM, LOOP_STEP_MM, 2);
                updatePreview();
            };

            lineSlider.onChanging = function() {
                lineWidthPt = roundTo(lineSlider.value, barStep(lineSlider, LINE_STEP_PT));
                lineInput.text = formatNumber(lineWidthPt, 2);
                updatePreview();
            };
            lineInput.onChange = function() {
                lineWidthPt = normalizeStepInput(lineInput, lineSlider, lineWidthPt, LINE_MIN_PT, LINE_MAX_PT, LINE_STEP_PT, 2);
                updatePreview();
            };

            shadeSlider.onChanging = function() {
                shadeK = Math.round(shadeSlider.value);
                shadeInput.text = String(shadeK);
                updatePreview();
            };
            shadeInput.onChange = function() {
                shadeK = normalizeIntegerInput(shadeInput, shadeSlider, shadeK, 0, 100);
                updatePreview();
            };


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
                var validWidth = parseNumber(widthInput.text);
                var validHeight = parseNumber(heightInput.text);
                var validTurns = parseNumber(turnsInput.text);
                if (validWidth === null || validWidth < SIZE_STEP_MM || validWidth > maxCoilWidthMm) {
                    alert("너비는 " + formatNumber(SIZE_STEP_MM, 2) + "mm부터 " +
                        formatNumber(maxCoilWidthMm, 2) + "mm 사이로 입력해주세요.");
                    return false;
                }
                if (validHeight === null || validHeight < SIZE_STEP_MM || validHeight > maxCoilHeightMm) {
                    alert("높이는 " + formatNumber(SIZE_STEP_MM, 2) + "mm부터 " +
                        formatNumber(maxCoilHeightMm, 2) + "mm 사이로 입력해주세요.");
                    return false;
                }
                if (validTurns === null || validTurns < MIN_TURNS || validTurns > MAX_TURNS) {
                    alert("코일 감는 횟수는 5부터 30 사이의 정수로 입력해주세요.");
                    return false;
                }
                coilWidthMm = roundTo(validWidth, SIZE_STEP_MM);
                coilHeightMm = roundTo(validHeight, SIZE_STEP_MM);
                turnCount = Math.round(validTurns);
                loopMm = normalizeStepInput(loopInput, loopSlider, loopMm, LOOP_MIN_MM, LOOP_MAX_MM, LOOP_STEP_MM, 2);
                lineWidthPt = normalizeStepInput(lineInput, lineSlider, lineWidthPt, LINE_MIN_PT, LINE_MAX_PT, LINE_STEP_PT, 2);
                shadeK = normalizeIntegerInput(shadeInput, shadeSlider, shadeK, 0, 100);
                saveSettings();
                clearPreview();
                if (source !== null) source.hidden = false;
                var finalGroup = createCoilSpring();
                moveItem(finalGroup, offsetXmm * MM_TO_PT, offsetYmm * MM_TO_PT);
                finalGroup.name = "Coil Spring";
                if (source !== null) {
                    try { finalGroup.move(source, ElementPlacement.PLACEBEFORE); } catch(e) {}
                    source.remove();
                }
                doc.selection = null;
                finalGroup.selected = true;
                return true;
            };

            // v4: 횟수 · 가로 · 세로 · 폭 · 높이 · 선 굵기 · 진하기 · 고리 높이(mm). v1/v2(횟수·위치)·v3(고리는 %라 버림)도 읽는다
            function saveSettings() {
                try {
                    app.preferences.setStringPreference(PREF_KEY,
                        ["v4", turnCount, offsetXmm, offsetYmm, coilWidthMm, coilHeightMm, lineWidthPt, shadeK, loopMm].join("|"));
                } catch (e) {}
            }

            function applySavedSettings() {
                var raw = "";
                try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
                if (!raw) return;
                var p = raw.split("|");
                if ((p[0] !== "v1" && p[0] !== "v2" && p[0] !== "v3" && p[0] !== "v4") || p.length < 2) return;
                var turns = parseInt(p[1], 10);
                if (turns >= MIN_TURNS && turns <= MAX_TURNS) turnCount = turns;
                if (p[0] !== "v1" && p.length >= 4) {
                    var offX = parseFloat(p[2]);
                    var offY = parseFloat(p[3]);
                    if (offX >= -POSITION_LIMIT_MM && offX <= POSITION_LIMIT_MM) offsetXmm = offX;
                    if (offY >= -POSITION_LIMIT_MM && offY <= POSITION_LIMIT_MM) offsetYmm = offY;
                }
                if ((p[0] === "v3" || p[0] === "v4") && p.length >= 9) {
                    // 폭·높이는 원이 없을 때만 되살린다. 원이 있으면 원 크기가 우선
                    var width = parseFloat(p[4]), height = parseFloat(p[5]);
                    if (source === null && width >= SIZE_STEP_MM && width <= maxCoilWidthMm) coilWidthMm = roundTo(width, SIZE_STEP_MM);
                    if (source === null && height >= SIZE_STEP_MM && height <= maxCoilHeightMm) coilHeightMm = roundTo(height, SIZE_STEP_MM);
                    var line = parseFloat(p[6]), shade = parseInt(p[7], 10), loop = parseFloat(p[8]);
                    if (line >= LINE_MIN_PT && line <= LINE_MAX_PT) lineWidthPt = roundTo(line, LINE_STEP_PT);
                    if (shade >= 0 && shade <= 100) shadeK = shade;
                    if (p[0] === "v4" && loop >= LOOP_MIN_MM && loop <= LOOP_MAX_MM) loopMm = roundTo(loop, LOOP_STEP_MM);
                }
            }


            function updatePreview() {
                clearPreview();
                if (!previewEnabled) {
                    app.redraw();
                    return;
                }
                previewGroup = createCoilSpring();
                moveItem(previewGroup, offsetXmm * MM_TO_PT, offsetYmm * MM_TO_PT);
                previewGroup.name = "Coil Spring Preview";
                if (source !== null) {
                    try { previewGroup.move(source, ElementPlacement.PLACEBEFORE); } catch(e) {}
                }
                app.redraw();
            }

            // step 단위로 움직이는 스크롤바(‹ › 내장)
            function addSliderWithSteps(row, value, minimum, maximum, step) {
                var slider = row.add("scrollbar", undefined, value, minimum, maximum);
                slider.stepdelta = step;
                slider.jumpdelta = step * 10;
                slider.preferredSize.width = 118;
                return slider;
            }

            // 입력창에 처음 값을 쳤을 때와 같은 경로로 되돌린다
            function addResetButton(row, input, resetText) {
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";
                reset.onClick = function() {
                    input.text = resetText;
                    input.onChange();
                };
            }

            // 위치 행: 라벨 · 입력칸 · 단위 · 화살표 버튼 · 슬라이더
            function addOffsetControls(parent, label, value) {
                var row = parent.add("group");
                row.alignChildren = ["left", "center"];
                row.add("statictext", undefined, label).preferredSize.width = 76;
                var input = row.add("edittext", undefined, formatNumber(value, 1));
                input.characters = 6;
                var slider = row.add("scrollbar", undefined, value,
                    -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                slider.stepdelta = OFFSET_STEP_MM;
                slider.jumpdelta = OFFSET_STEP_MM * 10;
                slider.preferredSize.width = 118;
                var reset = row.add("button", undefined, "R");
                reset.preferredSize.width = RESET_BUTTON_WIDTH;
                reset.helpTip = "처음 값으로 되돌리기";
                return {input: input, slider: slider, reset: reset};
            }

            // 값이 바뀌면 도형을 다시 만들지 않고 미리보기 그룹만 옮긴다
            function bindOffsetControls(controls, isX) {
                function current() { return isX ? offsetXmm : offsetYmm; }
                var resetValue = isX ? defaults.offsetXmm : defaults.offsetYmm;
                function commit(value) {
                    if (value === null || !isFinite(value)) return;
                    value = clamp(roundTo(value, barStep(controls.slider, OFFSET_STEP_MM)), -POSITION_LIMIT_MM, POSITION_LIMIT_MM);
                    var delta = (value - current()) * MM_TO_PT;
                    if (isX) offsetXmm = value;
                    else offsetYmm = value;
                    controls.input.text = formatNumber(value, stepDecimals(barStep(controls.slider, OFFSET_STEP_MM), 1));
                    try { controls.slider.value = value; } catch (e) {}
                    if (delta === 0 || previewGroup === null) return;
                    moveItem(previewGroup, isX ? delta : 0, isX ? 0 : delta);
                    app.redraw();
                }
                controls.slider.onChanging = function() { commit(controls.slider.value); };
                controls.slider.onChange = function() { commit(controls.slider.value); };
                controls.reset.onClick = function() { commit(resetValue); };
                controls.input.onChange = function() {
                    var value = parseNumber(controls.input.text);
                    commit(value === null ? current() : value);
                };
            }

            function moveItem(item, deltaX, deltaY) {
                if (item === null || (deltaX === 0 && deltaY === 0)) return;
                try { item.translate(deltaX, deltaY); } catch (e) {}
            }

            function clearPreview() {
                if (previewGroup === null) return;
                try { previewGroup.remove(); } catch(e) {}
                previewGroup = null;
            }

            function createCoilSpring() {
                var group = (source !== null ? source.layer : doc.activeLayer).groupItems.add();
                var width = coilWidthMm * MM_TO_PT;
                var height = coilHeightMm * MM_TO_PT;
                var radiusX = width / 2;
                var pitch = height / turnCount;
                // 고리 높이는 mm 절대값. 간격보다 크면 고리끼리 겹쳐 교재 기호처럼 보인다
                var ellipseHeight = loopMm * MM_TO_PT;
                var radiusY = Math.max(lineWidthPt * 3, ellipseHeight / 2);
                var topY = centerY + height / 2;
                var bottomY = centerY - height / 2;
                var startY = topY - radiusY;
                var endY = bottomY + radiusY;

                drawCoilSpringPath(group, radiusX, radiusY, topY, startY, endY, bottomY);
                return group;
            }

            function drawCoilSpringPath(group, radiusX, radiusY, topY, startY, endY, bottomY) {
                var startT = Math.PI / 2;
                var endT = startT + Math.PI * 2 * (turnCount - 0.5);
                var span = endT - startT;
                var segmentCount = Math.max(16, turnCount * 8);
                var delta = span / segmentCount;
                var baselineStartY = startY - radiusY * Math.sin(startT);
                var baselineEndY = endY - radiusY * Math.sin(endT);
                var ySlope = (baselineEndY - baselineStartY) / span;
                var handleFactor = 4 / 3 * Math.tan(delta / 4);
                var path = group.pathItems.add();
                var anchors = [];
                var derivatives = [];
                var i;
                anchors.push([centerX, topY]);
                derivatives.push(null);
                for (i = 0; i <= segmentCount; i++) {
                    var t = startT + delta * i;
                    anchors.push([
                        centerX + radiusX * Math.cos(t),
                        baselineStartY + ySlope * (t - startT) + radiusY * Math.sin(t)
                    ]);
                    derivatives.push({
                        x: -radiusX * Math.sin(t),
                        y: ySlope + radiusY * Math.cos(t)
                    });
                }
                anchors.push([centerX, bottomY]);
                derivatives.push(null);
                path.setEntirePath(anchors);
                path.closed = false;
                path.filled = false;
                applyStroke(path);

                for (i = 1; i < anchors.length - 1; i++) {
                    var anchor = anchors[i];
                    var left = anchor;
                    var right = anchor;
                    if (i > 1) {
                        left = [
                            anchor[0] - derivatives[i].x * handleFactor,
                            anchor[1] - derivatives[i].y * handleFactor
                        ];
                    }
                    if (i < anchors.length - 2) {
                        right = [
                            anchor[0] + derivatives[i].x * handleFactor,
                            anchor[1] + derivatives[i].y * handleFactor
                        ];
                    }
                    setSmooth(path.pathPoints[i], left, right);
                }
                path.pathPoints[0].pointType = PointType.CORNER;
                path.pathPoints[1].pointType = PointType.CORNER;
                path.pathPoints[path.pathPoints.length - 2].pointType = PointType.CORNER;
                path.pathPoints[path.pathPoints.length - 1].pointType = PointType.CORNER;
                return path;
            }

            function setSmooth(point, left, right) {
                point.leftDirection = left;
                point.rightDirection = right;
                point.pointType = PointType.SMOOTH;
            }

            // 굵기·색은 옵션(회색 K)으로 정한다. 원에 선이 있으면 파선·끝 모양·불투명도는 그대로 가져온다
            function applyStroke(path) {
                path.stroked = true;
                path.strokeWidth = lineWidthPt;
                path.strokeColor = formGray(shadeK);
                if (source !== null && source.stroked) {
                    try { path.strokeDashes = source.strokeDashes; } catch(e2) {}
                    try { path.strokeDashOffset = source.strokeDashOffset; } catch(e3) {}
                    try { path.strokeCap = source.strokeCap; } catch(e4) {}
                    try { path.strokeJoin = source.strokeJoin; } catch(e5) {}
                    try { path.strokeMiterLimit = source.strokeMiterLimit; } catch(e6) {}
                }
                if (source !== null) {
                    try { path.opacity = source.opacity; } catch(e8) {}
                }
            }

            function normalizeSizeInput(input, slider, fallback, minimum, maximum) {
                var value = parseNumber(input.text);
                if (value === null) value = fallback;
                value = clamp(roundTo(value, barStep(slider, SIZE_STEP_MM)), minimum, maximum);
                input.text = formatNumber(value, 2);
                slider.value = value;
                return value;
            }

            function normalizeStepInput(input, slider, fallback, minimum, maximum, step, decimals) {
                var value = parseNumber(input.text);
                if (value === null) value = fallback;
                value = clamp(roundTo(value, barStep(slider, step)), minimum, maximum);
                input.text = formatNumber(value, decimals);
                slider.value = value;
                return value;
            }

            function normalizeIntegerInput(input, slider, fallback, minimum, maximum) {
                var value = parseNumber(input.text);
                if (value === null) value = fallback;
                value = clamp(Math.round(value), minimum, maximum);
                input.text = String(value);
                slider.value = value;
                return value;
            }

            function parseNumber(text) {
                var normalized = String(text).replace(/,/g, ".").replace(/\s/g, "");
                if (normalized === "" || normalized === "+" || normalized === "-") return null;
                var value = Number(normalized);
                return isNaN(value) ? null : value;
            }

            function formatNumber(value, decimals) {
                return String(Math.round(value * Math.pow(10, decimals)) / Math.pow(10, decimals));
            }

            function roundTo(value, step) {
                return Math.round(value / step) * step;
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

            function clamp(value, minimum, maximum) {
                return Math.max(minimum, Math.min(maximum, value));
            }

            function getSelectedCircle(selection) {
                if (!selection || selection.length !== 1) return null;
                var item = selection[0];
                if (!item || item.typename !== "PathItem" || item.guides || item.clipping || !item.closed) return null;
                return item;
            }

            function hasCircularPathPoints(item) {
                if (!item.pathPoints || item.pathPoints.length !== 4) return false;
                for (var i = 0; i < item.pathPoints.length; i++) {
                    var point = item.pathPoints[i];
                    var leftIsAnchor = point.leftDirection[0] === point.anchor[0] &&
                        point.leftDirection[1] === point.anchor[1];
                    var rightIsAnchor = point.rightDirection[0] === point.anchor[0] &&
                        point.rightDirection[1] === point.anchor[1];
                    if (leftIsAnchor && rightIsAnchor) return false;
                }
                return true;
            }
            return null;
        }
        return api;
    }

    // ==== 역학적 에너지 ====
    // 자유 낙하하는 물체의 위치 에너지와 운동 에너지. 막대는 지점마다 쌓은 막대, 삼각형은 교과서식 비율 그림.
    function makeEnergyEngine() {
        return makeFormEngine({
            label: "에너지", name: "MechanicalEnergy", prefKey: "ObjectMechanicalEnergy/settings",
            controls: [
                {panel: "그림"},
                {key: "kind", label: "모양", items: ["막대", "삼각형"], value: 0},
                {key: "count", label: "지점 수", unit: "개", min: 3, max: 7, step: 1, value: 5},
                {key: "height", label: "높이", unit: "mm", min: 20, max: 150, step: 1, value: 50},
                {key: "width", label: "너비", unit: "mm", min: 3, max: 40, step: 0.5, value: 8},
                {key: "space", label: "막대 간격", unit: "mm", min: 0, max: 30, step: 0.5, value: 5},
                {panel: "표시"},
                {key: "balls", check: "낙하 물체", value: true},
                {key: "legend", check: "범례", value: true},
                {key: "names", check: "지점 이름", value: true},
                {key: "total", check: "역학적 에너지 선", value: false},
                {key: "font", label: "글자 크기", unit: "pt", min: 5, max: 20, step: 0.5, value: 8}
            ],
            draw: drawEnergy
        });
    }

    // 지점 i의 위치 에너지 비율 (맨 위 1 → 바닥 0)
    function energyFractions(count) {
        var list = [];
        for (var i = 0; i < count; i++) list.push(1 - i / (count - 1));
        return list;
    }

    function drawEnergy(t, o) {
        var mm = t.mm;
        var H = o.height * mm, W = o.width * mm;
        var f = energyFractions(o.count);
        var PE_K = 50, KE_K = 10;
        var letters = "ABCDEFG";
        var x0 = 0;

        if (o.balls) {
            // 낙하 경로: 점선 위에 공, 공 옆에 지점 이름, 아래는 지면
            var bx = -8 * mm;
            t.line([bx, H], [bx, 0], 0.3, 100, [1.5, 1.5]);
            for (var i = 0; i < f.length; i++) {
                t.circle(bx, f[i] * H, 1.5 * mm, 40, 100, 0.3);
                if (o.names) t.text(letters.charAt(i), bx - 4 * mm, f[i] * H, o.font);
            }
            t.line([bx - 2 * mm, 0], [bx + 4 * mm, 0], 0.5);
        }

        if (o.kind === 0) {
            for (var j = 0; j < f.length; j++) {
                var left = x0 + j * (W + o.space * mm);
                var pe = f[j] * H;
                if (pe > 0) t.rect(left, pe, left + W, 0, PE_K, 100, 0.3);
                if (pe < H) t.rect(left, H, left + W, pe, KE_K, 100, 0.3);
                if (o.names) t.text(letters.charAt(j), left + W / 2, -o.font * 0.7, o.font);
            }
            var right = x0 + f.length * W + (f.length - 1) * o.space * mm;
            t.line([x0 - 2 * mm, 0], [right + 2 * mm, 0], 0.5);
            if (o.total) t.line([x0 - 2 * mm, H], [right + 2 * mm, H], 0.5, 100, [2, 1.5]);
        } else {
            var TW = W * 3;
            t.path([[x0, 0], [x0, H], [x0 + TW, H]], true, PE_K, 100, 0.3);
            t.path([[x0, 0], [x0 + TW, 0], [x0 + TW, H]], true, KE_K, 100, 0.3);
            for (var k = 1; k < f.length - 1; k++) t.line([x0, f[k] * H], [x0 + TW, f[k] * H], 0.3, 100, [1.5, 1.5]);
            if (o.total) t.line([x0 - 2 * mm, H], [x0 + TW + 2 * mm, H], 0.5, 100, [2, 1.5]);
            if (!o.legend) {
                t.text("위치", x0 + TW * 0.3, H * 0.72, o.font, "center", 0);
                t.text("운동", x0 + TW * 0.7, H * 0.28, o.font);
            }
        }

        if (o.legend) {
            var lx = (o.kind === 0 ? x0 + f.length * (W + o.space * mm) : x0 + W * 3 + 4 * mm) + 2 * mm;
            var box = o.font * 0.9;
            t.rect(lx, H, lx + box, H - box, PE_K, 100, 0.3);
            t.text("위치 에너지", lx + box + 1.5 * mm, H - box / 2, o.font, "left");
            t.rect(lx, H - box * 2, lx + box, H - box * 3, KE_K, 100, 0.3);
            t.text("운동 에너지", lx + box + 1.5 * mm, H - box * 2.5, o.font, "left");
        }
    }

    // ==== 폼 탭 공용 부품 ====
    // spec: label(탭 이름), name(그룹 이름), prefKey, controls[], draw(tools, o), check()→오류문(선택)
    // 컨트롤: {panel: "제목"} 새 패널 / {key, label, unit, min, max, step, value} 숫자 행 /
    //         {key, check: "라벨", value: true} 체크(이어진 것은 한 행에 셋까지) / {key, label, items: [...], value} 드롭다운
    // 위치 패널(가로·세로 이동)은 끝에 저절로 붙고, 이동은 다시 그리지 않고 그룹만 옮긴다.
    // draw는 어디에 그려도 된다. 그린 뒤 그룹을 화면 가운데로 옮긴다.
    function makeFormEngine(spec) {
        var api = {label: spec.label, error: null, addRows: addRows,
            setPreview: function() {}, updatePreview: function() {}, clearPreview: function() {}, commit: function() { return false; }};
        var controls = spec.controls.concat([
            {panel: "위치"},
            {key: "offsetX", label: "가로", unit: "mm", min: -100, max: 100, step: 0.1, value: 0, move: 0},
            {key: "offsetY", label: "세로", unit: "mm", min: -100, max: 100, step: 0.1, value: 0, move: 1}
        ]);
        var o = {};
        var group = null, committed = false, previewOn = true, center = [0, 0];

        function addRows(page) {
            if (spec.check) {
                var problem = spec.check();
                if (problem) return problem;
            }
            try { center = (typeof getScriptStartCenter === "function" ? getScriptStartCenter(doc) : doc.activeView.centerPoint); } catch (viewError) {}
            for (var i = 0; i < controls.length; i++) {
                var ctl0 = controls[i];
                if (ctl0.min !== undefined) {
                    var range = rangeOf(spec.name, ctl0.key, ctl0.label, ctl0.unit || "", ctl0.min, ctl0.max, ctl0.step);
                    ctl0.min = range.min;
                    ctl0.max = range.max;
                    ctl0.step = range.step;
                    ctl0.value = Math.min(range.max, Math.max(range.min, ctl0.value));
                }
                if (ctl0.key) o[ctl0.key] = ctl0.value;
            }
            loadSettings();
            var panel = page, checkRow = null;
            for (var c = 0; c < controls.length; c++) {
                var ctl = controls[c];
                if (ctl.panel) {
                    panel = page.add("panel", undefined, ctl.panel);
                    panel.alignChildren = ["left", "top"];
                    panel.margins = [12, 16, 12, 10];
                    panel.spacing = 4;
                    checkRow = null;
                } else if (ctl.check) {
                    if (checkRow === null || checkRow.children.length >= 3) checkRow = panel.add("group");
                    addCheck(checkRow, ctl);
                } else {
                    checkRow = null;
                    if (ctl.items) addChoice(panel, ctl); else addNumber(panel, ctl);
                }
            }
            api.setPreview = function(on) { previewOn = on; redraw(); };
            api.updatePreview = redraw;
            api.clearPreview = function() { if (!committed) removeGroup(); };
            api.commit = function() {
                if (group === null) build();
                if (group === null) return false;
                saveSettings();
                committed = true;
                doc.selection = null;
                group.selected = true;
                return true;
            };
            return null;
        }

        function addNumber(panel, ctl) {
            var decimals = ctl.step < 0.1 ? 2 : (ctl.step < 1 ? 1 : 0);
            var row = panel.add("group");
            row.alignChildren = ["left", "center"];
            var label = row.add("statictext", undefined, ctl.label);
            if (ctl.unit) label.helpTip = ctl.unit;
            label.preferredSize.width = 76;
            var input = row.add("edittext", undefined, formFormat(o[ctl.key], decimals));
            input.characters = 6;
            var bar = row.add("scrollbar", undefined, o[ctl.key], ctl.min, ctl.max);
            bar.stepdelta = ctl.step;
            bar.jumpdelta = ctl.step * 10;
            bar.preferredSize.width = 118;
            var reset = row.add("button", undefined, "R");
            reset.preferredSize.width = 34;
            reset.helpTip = "처음 값으로 되돌리기";
            function apply(value) {
                if (isNaN(value)) value = o[ctl.key];
                // 단계는 스크롤바의 것을 따른다: 화면 값 덮어쓰기(ui_overrides.json)로 단계를 바꾸면 그 단계와 소수 자리로 맞춘다
                var step = Number(bar.stepdelta);
                if (!(step > 0)) step = ctl.step;
                decimals = step < 0.1 ? 2 : (step < 1 ? 1 : 0);
                value = Math.round(value / step) * step;
                value = Math.max(ctl.min, Math.min(ctl.max, Number(value.toFixed(decimals))));
                var delta = value - o[ctl.key];
                o[ctl.key] = value;
                input.text = formFormat(value, decimals);
                try { bar.value = value; } catch (e) {}
                if (delta === 0) return;
                if (ctl.move !== undefined) {
                    if (group !== null) {
                        try { group.translate(ctl.move === 0 ? delta * FORM_MM : 0, ctl.move === 1 ? delta * FORM_MM : 0); } catch (e2) {}
                        app.redraw();
                    }
                } else redraw();
            }
            bar.onChanging = function() { apply(bar.value); };
            bar.onChange = function() { apply(bar.value); };
            reset.onClick = function() { apply(ctl.value); };
            input.onChange = function() { apply(parseFloat(String(input.text).replace(",", "."))); };
        }

        // 선택지가 적고 짧으면 드롭다운 대신 한 줄 라디오 (클릭 1번)
        function fitsRadioChoice(items) {
            // 라벨 폭 어림(한글 12px, 그 밖 7px, 단추당 34px). 넘칠 만하면 드롭다운으로 둔다
            var width = items.length * 34;
            for (var i = 0; i < items.length; i++) {
                var text = String(items[i]);
                for (var c = 0; c < text.length; c++) width += text.charCodeAt(c) > 255 ? 12 : 7;
            }
            return items.length <= 3 && width <= 255;
        }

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

        function addChoice(panel, ctl) {
            var row = panel.add("group");
            row.alignChildren = ["left", "center"];
            row.add("statictext", undefined, ctl.label).preferredSize.width = 76;
            var useRadio = fitsRadioChoice(ctl.items);
            var list;
            if (useRadio) { list = addRadioChoice(row, ctl.items); setRadioChoice(list, o[ctl.key]); }
            else { list = row.add("dropdownlist", undefined, ctl.items); list.selection = o[ctl.key]; }
            list.onChange = function() {
                if (useRadio) { o[ctl.key] = list.index; redraw(); return; }
                if (list.selection === null) { list.selection = o[ctl.key]; return; }
                o[ctl.key] = list.selection.index;
                redraw();
            };
        }

        function addCheck(row, ctl) {
            var box = row.add("checkbox", undefined, ctl.check);
            box.value = o[ctl.key];
            box.onClick = function() { o[ctl.key] = box.value; redraw(); };
        }

        function redraw() {
            removeGroup();
            if (previewOn) build();
            app.redraw();
        }

        function build() {
            var layer = doc.activeLayer;
            if (layer.locked || !layer.visible) {
                for (var i = 0; i < doc.layers.length; i++) {
                    if (!doc.layers[i].locked && doc.layers[i].visible) { layer = doc.layers[i]; break; }
                }
            }
            group = layer.groupItems.add();
            group.name = spec.name;
            try {
                spec.draw(makeFormTools(group), o);
                var b = group.geometricBounds;
                group.translate(center[0] - (b[0] + b[2]) / 2 + o.offsetX * FORM_MM,
                    center[1] - (b[1] + b[3]) / 2 + o.offsetY * FORM_MM);
            } catch (e) {
                removeGroup();
                alert("그리지 못했습니다: " + e);
            }
        }

        function removeGroup() {
            if (group === null) return;
            try { group.remove(); } catch (e) {}
            group = null;
        }

        function saveSettings() {
            var parts = ["v1"];
            for (var i = 0; i < controls.length; i++) {
                var ctl = controls[i];
                if (!ctl.key) continue;
                parts.push(ctl.check ? (o[ctl.key] ? "1" : "0") : String(o[ctl.key]));
            }
            try { app.preferences.setStringPreference(spec.prefKey, parts.join("|")); } catch (e) {}
        }

        // 태그·개수가 맞고 모든 값이 범위 안일 때만 복원한다
        function loadSettings() {
            var raw = "";
            try { raw = app.preferences.getStringPreference(spec.prefKey); } catch (e) { return; }
            if (!raw) return;
            var p = String(raw).split("|");
            var keyed = [];
            for (var i = 0; i < controls.length; i++) if (controls[i].key) keyed.push(controls[i]);
            if (p[0] !== "v1" || p.length !== keyed.length + 1) return;
            var values = [];
            for (var k = 0; k < keyed.length; k++) {
                var ctl = keyed[k], text = p[k + 1];
                if (ctl.check) {
                    if (text !== "0" && text !== "1") return;
                    values.push(text === "1");
                } else {
                    var value = Number(text);
                    if (text === "" || isNaN(value)) return;
                    if (ctl.items ? (value !== Math.floor(value) || value < 0 || value >= ctl.items.length)
                        : (value < ctl.min || value > ctl.max)) return;
                    values.push(value);
                }
            }
            for (var n = 0; n < keyed.length; n++) o[keyed[n].key] = values[n];
        }
        return api;
    }

    function formFormat(value, decimals) {
        return Number(value).toFixed(decimals);
    }

    // 그리기 도구. 좌표는 pt, 크기 인자는 따로 적지 않으면 pt다
    function makeFormTools(g) {
        var t = {mm: FORM_MM, group: g};
        t.gray = formGray;
        t.path = function(points, closed, fillK, strokeK, width, dashes) {
            var p = g.pathItems.add();
            p.setEntirePath(points);
            p.closed = !!closed;
            formPaint(p, fillK, strokeK, width, dashes);
            return p;
        };
        t.line = function(a, b, width, k, dashes) {
            return t.path([a, b], false, null, k === undefined ? 100 : k, width, dashes);
        };
        t.rect = function(left, top, right, bottom, fillK, strokeK, width) {
            return t.path([[left, top], [right, top], [right, bottom], [left, bottom]], true, fillK, strokeK, width);
        };
        t.circle = function(cx, cy, r, fillK, strokeK, width) {
            var p = g.pathItems.ellipse(cy + r, cx - r, r * 2, r * 2);
            formPaint(p, fillK, strokeK, width);
            return p;
        };
        // 점들을 지나는 매끈한 곡선 (Catmull-Rom → 베지어)
        t.smooth = function(points, closed, fillK, strokeK, width) {
            var p = g.pathItems.add();
            p.setEntirePath(points);
            var n = points.length;
            for (var i = 0; i < n; i++) {
                var prev = points[closed ? (i - 1 + n) % n : Math.max(i - 1, 0)];
                var next = points[closed ? (i + 1) % n : Math.min(i + 1, n - 1)];
                var dx = (next[0] - prev[0]) / 6, dy = (next[1] - prev[1]) / 6;
                p.pathPoints[i].leftDirection = [points[i][0] - dx, points[i][1] - dy];
                p.pathPoints[i].rightDirection = [points[i][0] + dx, points[i][1] + dy];
            }
            p.closed = !!closed;
            formPaint(p, fillK, strokeK, width);
            return p;
        };
        // (x, y)가 글자 가운데(align "left"면 왼쪽 끝, "right"면 오른쪽 끝). sub: 글자 뒤 숫자를 아래 첨자로
        t.text = function(text, x, y, size, align, k, sub) {
            var frame = g.textFrames.add();
            frame.contents = String(text).replace(/°/g, "˘");
            var range = frame.textRange;
            range.characterAttributes.size = size;
            range.characterAttributes.fillColor = formGray(k === undefined ? 100 : k);
            formFonts(frame, sub);
            var b = frame.geometricBounds;
            var anchorX = align === "left" ? b[0] : (align === "right" ? b[2] : (b[0] + b[2]) / 2);
            frame.translate(x - anchorX, y - (b[1] + b[3]) / 2);
            return frame;
        };
        return t;
    }

    function formPaint(p, fillK, strokeK, width, dashes) {
        p.filled = fillK !== null && fillK !== undefined;
        if (p.filled) p.fillColor = formGray(fillK);
        p.stroked = strokeK !== null && strokeK !== undefined && width > 0;
        if (p.stroked) {
            p.strokeColor = formGray(strokeK);
            p.strokeWidth = width;
            p.strokeDashes = dashes || [];
        }
    }

    // 한글·공백은 Spoqa(기준선 0), 영문·숫자·기호는 GSMediumB1(기준선 +0.5pt) — 07_문자/한글·영문 서체 적용.jsx 규칙
    function formFonts(frame, sub) {
        var text = frame.contents;
        for (var i = 0; i < text.length; i++) {
            var code = text.charCodeAt(i);
            var attributes = frame.textRange.characters[i].characterAttributes;
            if ((code >= 0xAC00 && code <= 0xD7A3) || (code >= 0x3131 && code <= 0x318E) || code === 32) {
                attributes.textFont = FORM_KOR_FONT;
                attributes.baselineShift = 0;
            } else {
                attributes.textFont = FORM_ENG_FONT;
                attributes.baselineShift = 0.5;
                if (sub && code >= 48 && code <= 57 && i > 0 && /[A-Za-z)]/.test(text.charAt(i - 1))) {
                    attributes.baselinePosition = FontBaselineOption.SUBSCRIPT;
                } else if (sub && code >= 48 && code <= 57 && i > 0 && /[0-9]/.test(text.charAt(i - 1))
                    && frame.textRange.characters[i - 1].characterAttributes.baselinePosition === FontBaselineOption.SUBSCRIPT) {
                    attributes.baselinePosition = FontBaselineOption.SUBSCRIPT;
                }
            }
        }
    }

    function formFindFont(names) {
        for (var i = 0; i < names.length; i++) {
            try { return app.textFonts.getByName(names[i]); } catch (e) {}
        }
        return app.textFonts[0];
    }

    // K값(0~100) 회색. RGB 문서면 같은 밝기의 회색으로
    function formGray(k) {
        if (doc.documentColorSpace === DocumentColorSpace.CMYK) {
            var cmyk = new CMYKColor();
            cmyk.cyan = 0; cmyk.magenta = 0; cmyk.yellow = 0; cmyk.black = k;
            return cmyk;
        }
        var value = Math.round(255 * (100 - k) / 100);
        var rgb = new RGBColor();
        rgb.red = value; rgb.green = value; rgb.blue = value;
        return rgb;
    }
})();
