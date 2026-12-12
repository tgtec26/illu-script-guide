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
  별 내부 구조.jsx
  기능: 선택한 원을 별의 내부 구조 모식도로 바꿉니다.
    - 구에서 세로축을 모서리로 하는 쐐기(wedge)를 잘라낸 절개도
    - 절단 각도 = 쐐기의 벌어진 각 (0° = 온전한 구, 90° = 1/4 절개, 180° = 반구)
    - 회전 = 절개 방향을 세로축 중심으로 회전 (0° = 정면, 90° = 옆, 180° = 뒤)
    - 절단 위도 = 쐐기 바닥을 구 중심을 지나는 평면으로 자르고 쐐기 가운데 쪽으로 이 각도만큼 기울임
      (-90° = 극에서 극까지 통째, 0° = 적도 위쪽만)
    - 간격 = 껍질 두께 비율을 중심(가장 안쪽)부터 쉼표로 (예: 25, 25, 30, 20). 합은 아무 값이어도 된다
    - 경계선을 가장 안쪽 구까지만 = 절단면 사이 경계선이 중심까지 가지 않고 가장 안쪽 껍질 바깥에서 멈춘다
    - 시점 X/Y/Z 회전은 sphere 스크립트와 같은 방식 (Rx→Ry→Rz)
    - 절단면은 항상 구의 중심을 지나므로 모든 껍질의 단면이 보입니다
  사용법: 정원을 선택한 뒤 실행. 선택이 없으면 마지막에 쓴 크기(없으면 기본 크기)로 화면 가운데에 그린다
*/

(function() {
    if (app.documents.length === 0) {
        alert("문서를 열어주세요.");
        return;
    }

    var doc = app.activeDocument;
    var job = $.global && $.global.illuStarCutawayJob;
    if (job) {
        $.global.illuStarCutawayResult = drawProjectedOctant(job.target, job.spec);
        return;
    }

    var PREF_KEY = "ObjectStarInterior/settings";
    var FRAME_KEY = PREF_KEY + "/frame";
    var DEFAULT_FRAME_MM = {w: 50, h: 50};   // 선택이 없고 기억한 틀도 없을 때의 원 지름
    var MM_TO_PT = 2.834645669;

    // 원을 선택하면 그 크기·가운데를 쓴다. 선택이 없으면 지난번 지름으로 화면 가운데에 만든다
    var source = null;
    var diameter, centerX, centerY;
    if (isEmptySelection(doc.selection)) {
        var frame = loadFrame(DEFAULT_FRAME_MM.w, DEFAULT_FRAME_MM.h);
        var screenCenter = doc.activeView.centerPoint;
        diameter = frame.w * MM_TO_PT;
        centerX = screenCenter[0];
        centerY = screenCenter[1];
    } else {
        source = getSelectedCircle(doc.selection);
        if (source === null) {
            alert("원 패스 하나만 선택하거나 선택을 비워주세요.");
            return;
        }

        var bounds = source.geometricBounds;
        diameter = bounds[2] - bounds[0];
        var sourceHeight = bounds[1] - bounds[3];
        if (diameter <= 0 ||
                Math.abs(diameter - sourceHeight) > Math.max(0.1, diameter * 0.01) ||
                !hasCircularPathPoints(source)) {
            alert("가로와 세로 크기가 같은 원을 선택해주세요.");
            return;
        }

        centerX = (bounds[0] + bounds[2]) / 2;
        centerY = (bounds[1] + bounds[3]) / 2;
    }
    var radius = diameter / 2;
    var sizePercent = 100;

    var shellCount = 6;
    var cutDeg = 180;
    var rotationDeg = 40;
    var latDeg = -90;
    var axisLineOn = true;
    var spacingOn = false;     // 껍질 간격 직접 입력
    var spacingText = "";
    var shellWeights = null;   // 직접 준 간격(중심부터). null이면 등간격
    var edgeStopAtCore = false;
    var contrastK = 15;
    var POSITION_LIMIT_MM = 100;
    var offsetXmm = 0;
    var offsetYmm = 0;
    var viewX = 0;
    var viewY = 0;
    var viewZ = 0;
    var previewEnabled = true;
    var previewGroup = null;
    var sourceWasHidden = source !== null ? source.hidden : false;

    // 저장된 값을 덮기 전의 값이 R 버튼의 초기값이다
    var DEFAULTS = {shellCount: shellCount, cutDeg: cutDeg, rotationDeg: rotationDeg, latDeg: latDeg, contrastK: contrastK, viewX: viewX, viewY: viewY, viewZ: viewZ, offsetXmm: offsetXmm, offsetYmm: offsetYmm, sizePercent: sizePercent};
    applySavedSettings();

    var LABEL_WIDTH = 66;
    // 폭을 좁히면 둥근 모서리가 맞붙어 버튼이 타원으로 보인다. 사각 버튼이 유지되는 너비.
    var SLIDER_WIDTH = 196;
    var RESET_BUTTON_WIDTH = 34;

    var dlg = new Window("dialog", "별 내부 구조");
    dlg.orientation = "column";
    dlg.alignChildren = "fill";
    dlg.spacing = 6;
    dlg.margins = 12;

    var optionPanel = addPanel(dlg, "구조");
    var shellField = addNumberField(optionPanel, "껍질 수", "개", shellCount, 1, 2, 9, DEFAULTS.shellCount);
    var spacingRow = optionPanel.add("group");
    spacingRow.alignChildren = ["left", "center"];
    var spacingCheck = spacingRow.add("checkbox", undefined, "간격");
    spacingCheck.value = spacingOn;
    var spacingInput = spacingRow.add("edittext", undefined, spacingText);
    spacingInput.preferredSize.width = 200;
    spacingInput.enabled = spacingOn;
    spacingRow.helpTip = "껍질 두께 비율을 중심(가장 안쪽)부터 쉼표로 나눠 씁니다. 예: 25, 25, 30, 20\n" +
        "합은 100이 아니어도 됩니다(5, 5, 6, 4도 같은 그림). 껍질 수보다 적으면 마지막 값을 되풀이합니다. 끄면 등간격";
    var cutField = addNumberField(optionPanel, "절단 각도", "°", cutDeg, 5, 0, 180, DEFAULTS.cutDeg);
    var rotationField = addNumberField(optionPanel, "회전", "°", rotationDeg, 5, -180, 180, DEFAULTS.rotationDeg);
    var latField = addNumberField(optionPanel, "절단 위도", "°", latDeg, 5, -90, 90, DEFAULTS.latDeg);
    latField.row.helpTip = "쐐기 바닥이 구 중심을 지나 쐐기 가운데 쪽으로 이 각도만큼 기울어집니다. -90°는 극에서 극까지 통째로, 0°는 적도 위쪽만";
    var axisLineCheck = optionPanel.add("checkbox", undefined, "중심 축 선 표시");
    axisLineCheck.value = axisLineOn;
    var edgeStopCheck = optionPanel.add("checkbox", undefined, "경계선을 가장 안쪽 구까지만");
    edgeStopCheck.value = edgeStopAtCore;
    edgeStopCheck.helpTip = "절단면 사이 경계선이 중심까지 가지 않고 가장 안쪽 껍질의 바깥에서 멈춥니다";
    // 축 선을 감추면 두 절단면이 붙어 보이므로 왼쪽 면을 어둡게 해 대비를 준다
    var contrastField = addNumberField(optionPanel, "왼쪽 대비", "K", contrastK, 5, 0, 50, DEFAULTS.contrastK);
    contrastField.row.enabled = !axisLineOn;
    var sizeField = addNumberField(optionPanel, "별 크기", "%", sizePercent, 1, 10, 300, DEFAULTS.sizePercent);
    sizeField.input.characters = 4;
    sizeField.input.preferredSize.width = 46;
    sizeField.slider.preferredSize.width = 118;
    sizeField.row.helpTip = "기준 원의 지름에 대한 크기 (%)";

    var viewPanel = addPanel(dlg, "구를 바라보는 시점");
    var viewXField = addNumberField(viewPanel, "X축", "°", viewX, 5, -180, 180, DEFAULTS.viewX);
    var viewYField = addNumberField(viewPanel, "Y축", "°", viewY, 5, -180, 180, DEFAULTS.viewY);
    var viewZField = addNumberField(viewPanel, "Z축", "°", viewZ, 5, -180, 180, DEFAULTS.viewZ);
    var resetViewButton = viewPanel.add("button", undefined, "시점 리셋");
    resetViewButton.alignment = "right";

    var positionPanel = addPanel(dlg, "위치");
    var offsetXField = addNumberField(positionPanel, "가로", "mm", offsetXmm, 0.1,
        -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetXmm);
    var offsetYField = addNumberField(positionPanel, "세로", "mm", offsetYmm, 0.1,
        -POSITION_LIMIT_MM, POSITION_LIMIT_MM, DEFAULTS.offsetYmm);
    // 위치는 도형을 다시 만들지 않고 미리보기 그룹만 옮긴다
    bindOffsetField(offsetXField, true);
    bindOffsetField(offsetYField, false);

    var footer = dlg.add("group");
    var previewCheck = footer.add("checkbox", undefined, "미리보기");
    previewCheck.value = previewEnabled;
    var footerSpacer = footer.add("group");
    footerSpacer.alignment = ["fill", "center"];
    // 입력칸에서 엔터를 쳐도 실행되지 않도록 기본 버튼을 두지 않는다
    var okButton = footer.add("button", undefined, "확인");
    try { dlg.defaultElement = null; } catch (defaultError) {}
    var cancelButton = footer.add("button", undefined, "취소", {name: "cancel"});

    resetViewButton.onClick = function() {
        setFieldValue(viewXField, 0);
        setFieldValue(viewYField, 0);
        setFieldValue(viewZField, 0);
        updatePreview();
    };
    axisLineCheck.onClick = function() {
        axisLineOn = axisLineCheck.value;
        contrastField.row.enabled = !axisLineOn;
        updatePreview();
    };
    spacingCheck.onClick = function() {
        spacingOn = spacingCheck.value;
        spacingInput.enabled = spacingOn;
        if (spacingOn && parseSpacing(spacingInput.text) === null) {
            var equal = [];
            for (var i = 0; i < shellCount; i++) equal.push(10);
            spacingInput.text = equal.join(", ");
        }
        updatePreview();
    };
    spacingInput.onChanging = function() { updatePreview(); };
    edgeStopCheck.onClick = function() {
        edgeStopAtCore = edgeStopCheck.value;
        updatePreview();
    };
    previewCheck.onClick = function() {
        previewEnabled = previewCheck.value;
        updatePreview();
    };
    okButton.onClick = function() {
        if (!readFields(true)) return;
        dlg.close(1);
    };

    if (source !== null) {
        source.hidden = true;
        source.selected = false;
    }
    updatePreview();

    if (typeof bindTabOrder === "function") bindTabOrder(dlg);
    var result = dlg.show();
    clearPreview();

    if (result === 1) {
        readFields(false);
        var finalGroup = drawStar();
        moveItem(finalGroup, offsetXmm * MM_TO_PT, offsetYmm * MM_TO_PT);
        finalGroup.name = "Star Interior";
        if (source !== null) {
            try { finalGroup.move(source, ElementPlacement.PLACEBEFORE); } catch (e) {}
            source.remove();
            saveFrame(diameter / MM_TO_PT, diameter / MM_TO_PT);
        }
        saveSettings();
        doc.selection = null;
        finalGroup.selected = true;
    } else if (source !== null) {
        source.hidden = sourceWasHidden;
        source.selected = true;
    }
    app.redraw();

    // -------------------------------------------------------
    // 그리기
    // -------------------------------------------------------
    // 시점 좌표계: x 오른쪽, y 위, z 시청자 쪽. 좌표는 구 중심 기준, 그릴 때 centerX/Y를 더한다.
    // 쐐기: 세로축(회전 후) 둘레의 방위각이 (회전-절단/2, 회전+절단/2)인 영역을 제거.
    // 시험지 사분면 절개도용 직교 투영. 세 절단면이 하나의 중심과 같은 껍질 반경을 공유한다.
    function drawProjectedOctant(target, spec) {
        var group = target.groupItems.add();
        group.name = "별 내부 구조 · 세 절단면";
        centerX = spec.center[0];
        centerY = spec.center[1];

        var black = makeGray(100);
        var center = [0, 0];
        var facePairs = [[0, 1], [1, 2], [2, 0]];
        function scale(a, s) { return [a[0] * s, a[1] * s]; }
        function edge(points, name) {
            var mark = buildPath(group, points);
            mark.closed = false;
            mark.name = name;
            strokeOnly(mark, black);
            mark.strokeWidth = spec.stroke;
        }

        var body = buildPath(group, closedEllipsePts([spec.radius, 0], [0, spec.radius]));
        body.name = "별의 구형 표면";
        stylePath(body, black, makeGray(spec.grays[0]));
        if (spec.noOutlines) body.stroked = false;
        else body.strokeWidth = spec.stroke;
        var layer, faceIndex, pair, a, b;
        for (layer = 0; layer < spec.radii.length; layer++) {
            for (faceIndex = 0; faceIndex < facePairs.length; faceIndex++) {
                pair = facePairs[faceIndex];
                a = scale(spec.axes[pair[0]], spec.radii[layer]);
                b = scale(spec.axes[pair[1]], spec.radii[layer]);
                var points = joinLoop([segPts(center, a), paramArc(center, a, b, 0, Math.PI / 2), segPts(b, center)]);
                var face = buildPath(group, points);
                face.name = "절단면 껍질 " + (layer + 1);
                fillOnly(face, makeGray(spec.faceGrays ? spec.faceGrays[layer][faceIndex] : spec.grays[layer]));
            }
        }
        if (spec.noOutlines) return group;
        for (layer = 0; layer < spec.radii.length; layer++) {
            for (faceIndex = 0; faceIndex < facePairs.length; faceIndex++) {
                pair = facePairs[faceIndex];
                if (layer === 0 && pair[0] === 0 && pair[1] === 1) continue;
                a = scale(spec.axes[pair[0]], spec.radii[layer]);
                b = scale(spec.axes[pair[1]], spec.radii[layer]);
                edge(paramArc(center, a, b, 0, Math.PI / 2), "껍질 " + (layer + 1) + "의 경계");
            }
        }
        for (var axisIndex = 0; axisIndex < spec.axes.length; axisIndex++) {
            edge(segPts(center, spec.axes[axisIndex]), "절단면의 방사 경계");
        }
        return group;
    }

    function drawStar() {
        var group = doc.activeLayer.groupItems.add();
        var black = makeGray(100);

        var axis = projectRotated(0, 1, 0);
        var e0 = projectRotated(0, 0, 1);
        var e90 = projectRotated(1, 0, 0);
        var psi1 = (rotationDeg - cutDeg / 2) * Math.PI / 180;
        var psi2 = (rotationDeg + cutDeg / 2) * Math.PI / 180;

        function eDir(psi) {
            return [e0[0] * Math.cos(psi) + e90[0] * Math.sin(psi),
                    e0[1] * Math.cos(psi) + e90[1] * Math.sin(psi),
                    e0[2] * Math.cos(psi) + e90[2] * Math.sin(psi)];
        }
        function inWedge(azDeg) {
            var d = normalizeAngle((azDeg - rotationDeg) * Math.PI / 180);
            return Math.abs(d) < cutDeg * Math.PI / 360 - 1e-12;
        }

        if (cutDeg < 0.5) {
            drawFullCircle(group, black, makeGray(4));
            return group;
        }

        var eA = eDir(psi1);
        var eB = eDir(psi2);
        var n1 = eDir(psi1 + Math.PI / 2);
        var n2 = eDir(psi2 - Math.PI / 2);
        var f1 = n1[2] > 1e-4;
        var f2 = n2[2] > 1e-4;
        var caseB = f1 && f2;      // 절개부를 들여다보는 시점: 두 절단면 모두 보임
        var caseA = !f1 && !f2;    // 절개부가 뒤쪽: 표면만 보임
        var sinHalf = Math.sin(cutDeg * Math.PI / 360);
        var bodyGray = 4 + 36 * sinHalf * sinHalf *
            (Math.max(0, n1[2]) + Math.max(0, n2[2])) / 2;
        var bodyFill = makeGray((f1 || f2) ? bodyGray : 4);
        // 절단 위도가 -90°보다 크면 쐐기를 기울어진 바닥 평면 위쪽만 잘라낸다 (아래 drawLatitudeCut)
        if (latDeg > -90) return drawLatitudeCut();

        var Pp = [axis[0] * radius, axis[1] * radius, axis[2] * radius];
        var Pm = [-Pp[0], -Pp[1], -Pp[2]];

        // 절단면 테두리(반원 대원): q(t) = R(cos t·축 + sin t·ek), t 0=윗극점, π=아랫극점
        function rimArc(ek, tFrom, tTo) {
            return paramArc([0, 0, 0],
                [axis[0] * radius, axis[1] * radius],
                [ek[0] * radius, ek[1] * radius], tFrom, tTo - tFrom);
        }
        function facePts(ek) {
            return joinLoop([segPts(Pp, Pm), rimArc(ek, Math.PI, 0)]);
        }
        function fullFacePts() { // 180°: 두 절단면이 한 평면 → 타원 하나 (가운데 접힘선 없음)
            return closedEllipsePts(
                [axis[0] * radius, axis[1] * radius],
                [eB[0] * radius, eB[1] * radius]);
        }
        function mergedFacePts() { // 축 선 없이 두 절단면을 한 패스로
            return joinLoop([rimArc(eA, 0, Math.PI), rimArc(eB, Math.PI, 0)]);
        }

        var isFullPlane = cutDeg > 179.99;

        // ---- 윤곽선에서 사라지는 실루엣 구간과 다리(절단면 테두리) 계산 ----
        var silArcPts = null;
        var bridgeArcs = null;

        if (Math.abs(axis[2]) < 1e-6) {
            // 축이 시점 평면 안: 실루엣의 방위각은 축의 좌/우 두 값뿐
            var d3 = [-axis[1], axis[0], 0]; // 시점 평면에서 축에 수직
            var azP = Math.atan2(dot(d3, e90), dot(d3, e0)) * 180 / Math.PI;
            var plusRemoved = inWedge(azP);
            var minusRemoved = inWedge(azP + 180);
            if (plusRemoved || minusRemoved) {
                var sideDir = plusRemoved ? d3 : [-d3[0], -d3[1], 0];
                var angP = Math.atan2(Pp[1], Pp[0]);
                var angM = Math.atan2(Pm[1], Pm[0]);
                var via = Math.atan2(-sideDir[1], -sideDir[0]);
                var kStar;
                if (!caseA && !caseB) {
                    kStar = f1 ? 2 : 1; // 숨은 절단면의 테두리가 표면의 경계
                } else {
                    kStar = (dot(eA, sideDir) >= dot(eB, sideDir)) ? 1 : 2;
                }
                silArcPts = arc2d(angP, angM, via);
                bridgeArcs = [rimArc(kStar === 1 ? eA : eB, Math.PI, 0)];
            }
        } else {
            // 축이 기울어짐: 실루엣 방위각이 한 바퀴를 돌아 제거 구간이 항상 존재
            var phi1 = silCross(psi1, eA);
            var phi2 = silCross(psi2, eB);
            var viaS = pickSurvivingVia();
            var poleT = caseB ? (axis[2] > 0 ? Math.PI : 0)
                              : (axis[2] > 0 ? 0 : Math.PI);
            var t1 = tOfCross(phi1, eA);
            var t2 = tOfCross(phi2, eB);
            silArcPts = arc2d(phi2, phi1, viaS);
            bridgeArcs = [rimArc(eA, t1, poleT), rimArc(eB, poleT, t2)];
        }

        function silCross(psi, ek) { // 방위각 psi인 실루엣 점의 2D 각도
            var mx = e90[0] * Math.cos(psi) - e0[0] * Math.sin(psi);
            var my = e90[1] * Math.cos(psi) - e0[1] * Math.sin(psi);
            var phi = Math.atan2(-mx, my);
            var p = [Math.cos(phi), Math.sin(phi), 0];
            if (dot(p, ek) < 0) phi += Math.PI;
            return phi;
        }
        function tOfCross(phi, ek) {
            var p = [Math.cos(phi), Math.sin(phi), 0];
            return Math.atan2(dot(p, ek), dot(p, axis));
        }
        function pickSurvivingVia() {
            for (var i = 0; i < 72; i++) {
                var phi = i * Math.PI / 36;
                var p = [Math.cos(phi), Math.sin(phi), 0];
                var az = Math.atan2(dot(p, e90), dot(p, e0)) * 180 / Math.PI;
                if (!inWedge(az)) return phi;
            }
            return 0;
        }
        function arc2d(a1, a2, via) {
            var sweep = normalizeAngle(a2 - a1);
            var mid = normalizeAngle(via - a1);
            var inside = (sweep > 0) ? (mid > 0 && mid < sweep) : (mid < 0 && mid > sweep);
            if (!inside) sweep = (sweep > 0) ? sweep - 2 * Math.PI : sweep + 2 * Math.PI;
            return paramArc([0, 0, 0], [radius, 0], [0, radius], a1, sweep);
        }

        var bodyPts = (silArcPts !== null)
            ? joinLoop([silArcPts].concat(bridgeArcs)) : null;

        function drawBody() {
            var body = (bodyPts !== null) ? stylePath(buildPath(group, bodyPts), black, bodyFill)
                                          : drawFullCircle(group, black, bodyFill);
            body.name = "별의 표면";
        }
        function shellGray(i) {
            return (shellCount <= 1) ? 8 : 8 + (shellCount - i) / (shellCount - 1) * 36;
        }
        function drawFaceWithRings(faceBase) { // 바깥 껍질부터 (나중에 그린 것이 위)
            for (var i = shellCount; i >= 1; i--) {
                stylePath(buildPath(group, scalePts(faceBase, shellFrac(i))), black, makeGray(shellGray(i)));
            }
        }
        // 축 선 없이 두 절단면을 구분: 면은 선 없이 채우고, 바깥 윤곽만 따로 긋는다
        function drawSplitFaceWithRings(outlineBase) {
            var leftIsA = eA[0] <= eB[0];
            var faceA = facePts(eA);
            var faceB = facePts(eB);
            for (var i = shellCount; i >= 1; i--) {
                var s = shellFrac(i);
                var k = shellGray(i);
                fillOnly(buildPath(group, scalePts(faceA, s)),
                    makeGray(Math.min(100, k + (leftIsA ? contrastK : 0))));
                fillOnly(buildPath(group, scalePts(faceB, s)),
                    makeGray(Math.min(100, k + (leftIsA ? 0 : contrastK))));
                strokeOnly(buildPath(group, scalePts(outlineBase, s)), black);
            }
        }

        // 위도 절단: 쐐기(방위각 psi1~psi2)에서 바닥 평면 위쪽만 잘라낸다. 바닥 평면은 구 중심을 지나고 쐐기 가운데
        // 방향(회전)으로 절단 위도만큼 기울어 있다(0°면 적도 평면). 잘린 자리는 두 경도면과 바닥이 막는데, 셋 다 구 중심이
        // 꼭짓점인 부채꼴이라 세 경계선이 중심에서 만난다. 시청자 쪽을 향한 절단면을 그리고 남은 앞쪽 표면으로 덮는다.
        // (2026-12-12 전에는 바닥이 중심이 꼭짓점인 원뿔이라 음수 위도에서 가운데로 모이는 삼각형 줄무늬가 됐고,
        //  잠깐 쓴 수평면 바닥은 경계선이 중심 아래에서 만났다)
        // 앞쪽 표면은 구의 원판에서 '앞 반구에 있는 잘린 구면'의 투영을 뺀 모양이라 가려질 절단면을 덮고,
        // 잘린 구면 너머로 아무것도 없는 곳(윤곽이 파인 곳)은 비워 둔다.
        function drawLatitudeCut() {
            if (latDeg > 89.99) {
                drawFullCircle(group, black, makeGray(4));
                return group;
            }
            var lat = latDeg * Math.PI / 180;
            var sinL = Math.sin(lat);
            var cosL = Math.cos(lat);
            var halfCut = cutDeg * Math.PI / 360;
            var rotRad = rotationDeg * Math.PI / 180;
            var mid = eDir(rotRad);
            var floorW = eDir(rotRad + Math.PI / 2);
            var floorN = [], floorU = [];       // 바닥 평면의 법선(잘라낸 쪽) / 바닥 위에서 쐐기 가운데 방향
            for (var c = 0; c < 3; c++) {
                floorN.push(cosL * axis[c] - sinL * mid[c]);
                floorU.push(cosL * mid[c] + sinL * axis[c]);
            }
            // 경계선: 경도면에서는 북극에서 tEdge만큼 내려온 반지름, 바닥에서는 가운데 방향에서 ±phiEdge 돈 반지름
            var tEdge = Math.atan2(cosL, sinL * Math.cos(halfCut));
            var phiEdge = Math.atan2(cosL * Math.sin(halfCut), Math.cos(halfCut));
            var origin = [0, 0, 0];
            var i, k;

            function scale3(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
            function add3(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
            // 3D 원호 {C, U, W, t1, sweep}: 점(t) = C + U·cos t + W·sin t
            function arcAt(arc, t) { return add3(arc.C, add3(scale3(arc.U, Math.cos(t)), scale3(arc.W, Math.sin(t)))); }
            function arcPts(arc) { return paramArc(arc.C, arc.U, arc.W, arc.t1, arc.sweep); }
            function subArc(arc, u1, u2) {
                return {C: arc.C, U: arc.U, W: arc.W, t1: arc.t1 + arc.sweep * u1, sweep: arc.sweep * (u2 - u1)};
            }
            function reverseArc(arc) {
                return {C: arc.C, U: arc.U, W: arc.W, t1: arc.t1 + arc.sweep, sweep: -arc.sweep};
            }
            function meridianArc(psi, tFrom, tTo) {
                return {C: origin, U: scale3(axis, radius), W: scale3(eDir(psi), radius), t1: tFrom, sweep: tTo - tFrom};
            }

            // ---- 껍질(반지름 r)이 절단면에 남기는 조각: 중심이 꼭짓점인 부채꼴 ----
            function meridianSector(psi, r) { // 북극(t = 0)에서 경계선(t = tEdge)까지
                return {C: origin, U: scale3(axis, r), W: scale3(eDir(psi), r), t1: 0, sweep: tEdge};
            }
            function floorSector(r) {         // psi1 쪽 경계선에서 psi2 쪽 경계선까지
                return {C: origin, U: scale3(floorU, r), W: scale3(floorW, r), t1: -phiEdge, sweep: 2 * phiEdge};
            }
            function sectorPts(arc) {
                return joinLoop([segPts(origin, arcAt(arc, arc.t1)), arcPts(arc), segPts(arcAt(arc, arc.t1 + arc.sweep), origin)]);
            }
            function mergedSectorPts(r) {     // 두 경도면을 축 선 없이 한 패스로
                var a = reverseArc(meridianSector(psi1, r));
                var b = meridianSector(psi2, r);
                return joinLoop([segPts(origin, arcAt(a, a.t1)), arcPts(a), arcPts(b), segPts(arcAt(b, b.t1 + b.sweep), origin)]);
            }
            // 바깥 껍질부터 그려 안쪽 껍질이 위에 온다
            function drawRings(ptsFor) {
                for (var j = shellCount; j >= 1; j--) {
                    stylePath(buildPath(group, ptsFor(radius * shellFrac(j))), black, makeGray(shellGray(j)));
                }
            }
            function ringsOn(psi) {
                return function(r) { return sectorPts(meridianSector(psi, r)); };
            }
            function drawSplitRings() {
                var leftIsA = eA[0] <= eB[0];
                for (var j = shellCount; j >= 1; j--) {
                    var r = radius * shellFrac(j);
                    var gray = shellGray(j);
                    fillOnly(buildPath(group, sectorPts(meridianSector(psi1, r))), makeGray(Math.min(100, gray + (leftIsA ? contrastK : 0))));
                    fillOnly(buildPath(group, sectorPts(meridianSector(psi2, r))), makeGray(Math.min(100, gray + (leftIsA ? 0 : contrastK))));
                    strokeOnly(buildPath(group, mergedSectorPts(r)), black);
                }
            }

            // 잘린 자리(쐐기 ∩ 바닥 평면 위 ∩ 구)는 볼록해서 보이는 절단면끼리 겹치지 않는다. 그리는 순서는 상관없다.
            // ---- 경도면 (두 면이 다 보이면 축 선 설정은 통째 쐐기와 같다) ----
            if (f1 && f2) {
                if (cutDeg > 179.99 || !axisLineOn) {
                    if (!axisLineOn && contrastK > 0) drawSplitRings();
                    else drawRings(mergedSectorPts);
                } else {
                    drawRings(ringsOn(psi1));
                    drawRings(ringsOn(psi2));
                }
            } else if (f1) {
                drawRings(ringsOn(psi1));
            } else if (f2) {
                drawRings(ringsOn(psi2));
            }
            // ---- 바닥: 잘라낸 쪽(법선)이 시청자를 향할 때만 보인다 ----
            if (floorN[2] > 1e-4) drawRings(function(r) { return sectorPts(floorSector(r)); });
            // ---- 경계선을 가장 안쪽 구까지만: 보이는 면들의 가장 안쪽 조각을 합친 패스 하나로 덮는다 ----
            // 이웃한 두 면이 나눠 갖는 경계선은 윤곽에 넣지 않고, 면과 표면 사이 경계만 남긴다
            if (edgeStopAtCore) {
                var r1 = radius * shellFrac(1);
                // 북극에서 시작해 한 바퀴: psi2 경도면(북극 → 경계선) → 바닥(psi2 쪽 → psi1 쪽) → psi1 경도면(경계선 → 북극)
                var chain = [{on: f2, arc: meridianSector(psi2, r1)},
                             {on: floorN[2] > 1e-4, arc: reverseArc(floorSector(r1))},
                             {on: f1, arc: reverseArc(meridianSector(psi1, r1))}];
                var outline = coreOutline(chain);
                if (outline !== null && f1 && f2 && !axisLineOn && contrastK > 0) {
                    // 왼쪽 대비로 두 경도면 색이 다르다: 칠 두 개(전체, 어두운 면)와 윤곽선
                    var darkPsi = (eA[0] <= eB[0]) ? psi1 : psi2;
                    fillOnly(buildPath(group, outline), makeGray(shellGray(1)));
                    fillOnly(buildPath(group, sectorPts(meridianSector(darkPsi, r1))), makeGray(Math.min(100, shellGray(1) + contrastK)));
                    strokeOnly(buildPath(group, outline), black);
                } else if (outline !== null) {
                    stylePath(buildPath(group, outline), black, makeGray(shellGray(1)));
                }
            }
            // 보이는 조각이 둘 이상이면 이어진 조각들의 윤곽(나눠 갖는 경계선 제외). 하나뿐이면 가릴 경계선이 없다
            function coreOutline(chain) {
                var n = 0, start = 0, i;
                for (i = 0; i < 3; i++) if (chain[i].on) n++;
                if (n < 2) return null;
                if (n === 3) return joinLoop([arcPts(chain[0].arc), arcPts(chain[1].arc), arcPts(chain[2].arc)]);
                for (i = 0; i < 3; i++) if (chain[i].on && !chain[(i + 2) % 3].on) start = i;
                var a = chain[start].arc, b = chain[(start + 1) % 3].arc;
                return joinLoop([segPts(origin, arcAt(a, a.t1)), arcPts(a), arcPts(b), segPts(arcAt(b, b.t1 + b.sweep), origin)]);
            }

            // ---- 앞쪽 표면 = 앞 반구 − 잘린 구면 ----
            // 잘린 구면의 테두리(잘린 구면이 왼쪽): 위도 호 psi1→psi2, 경도 psi2를 따라 북극으로, 경도 psi1을 따라 내려옴.
            // 앞 반구 경계는 z = −ε로 살짝 넓혀 테두리가 윤곽에 닿기만 하는 경우(시점 0°의 북극 등)를 교차로 세지 않는다
            var zCut = -radius * 1e-6;
            var rim = [floorSector(radius), meridianArc(psi2, tEdge, 0), meridianArc(psi1, 0, tEdge)];
            function inCutSurface(p) {
                if (dot(p, floorN) <= 0) return false;
                return Math.abs(normalizeAngle(Math.atan2(dot(p, e90), dot(p, e0)) - rotRad)) < halfCut;
            }
            function isFront(arc) { return arcAt(arc, arc.t1 + arc.sweep / 2)[2] > zCut; }
            function crossingsOf(arc) {
                var out = [];
                var len = Math.sqrt(arc.U[2] * arc.U[2] + arc.W[2] * arc.W[2]);
                if (len < radius * 1e-12) return out;
                var ratio = (zCut - arc.C[2]) / len;
                if (Math.abs(ratio) >= 1 - 1e-12) return out;
                var g = Math.atan2(arc.W[2], arc.U[2]);
                var roots = [g + Math.acos(ratio), g - Math.acos(ratio)];
                for (var j = 0; j < 2; j++) {
                    var a = (roots[j] - arc.t1) * (arc.sweep < 0 ? -1 : 1);
                    a -= 2 * Math.PI * Math.floor(a / (2 * Math.PI));
                    var u = a / Math.abs(arc.sweep);
                    if (u > 1e-9 && u < 1 - 1e-9) out.push(u);
                }
                out.sort(function(x, y) { return x - y; });
                return out;
            }
            // 테두리를 교차점에서 자른 조각들. startId: 이 조각이 시작하는 교차점 번호(교차점이 아니면 null)
            var parts = [];
            var crossPoints = [];
            for (k = 0; k < rim.length; k++) {
                var us = crossingsOf(rim[k]);
                var prev = 0;
                for (i = 0; i <= us.length; i++) {
                    var next = i < us.length ? us[i] : 1;
                    var startId = null;
                    if (i > 0) {
                        startId = crossPoints.length;
                        crossPoints.push(arcAt(rim[k], rim[k].t1 + rim[k].sweep * prev));
                    }
                    parts.push({arc: subArc(rim[k], prev, next), startId: startId});
                    prev = next;
                }
            }
            var circleArc = {C: origin, U: [radius, 0, 0], W: [0, radius, 0], t1: 0, sweep: 2 * Math.PI};
            var loops = [];
            // 한 바퀴 원은 paramArc로 만들면 첫 점과 끝 점이 겹쳐 닫힌 자리에 돌기가 생기므로 네 점 원을 쓴다
            if (crossPoints.length === 0) {
                loops.push(closedEllipsePts([radius, 0], [0, radius]));
                if (isFront(parts[0].arc)) {
                    var hole = [];
                    for (i = 0; i < parts.length; i++) hole.push(arcPts(parts[i].arc));
                    loops.push(joinLoop(hole));
                }
            } else {
                loops = surfaceLoops(parts, crossPoints);
                if (loops === null) loops = [closedEllipsePts([radius, 0], [0, radius])];
            }
            // 앞에 있는 테두리 조각(거꾸로: 표면이 왼쪽)과 잘린 구면 밖의 윤곽 호를 교차점에서 이어 닫힌 고리로
            function surfaceLoops(pieceParts, points) {
                var start = 0;
                while (pieceParts[start].startId === null) start++;
                var pieces = [];
                var piece = null;
                for (var j = 0; j < pieceParts.length; j++) {
                    var part = pieceParts[(start + j) % pieceParts.length];
                    if (part.startId !== null) {
                        piece = {from: part.startId, arcs: []};
                        pieces.push(piece);
                    }
                    piece.arcs.push(part.arc);
                }
                var links = [];
                for (j = 0; j < pieces.length; j++) {
                    var to = pieces[(j + 1) % pieces.length].from;
                    if (!isFront(pieces[j].arcs[0])) continue;
                    var back = [];
                    for (var m = pieces[j].arcs.length - 1; m >= 0; m--) back.push(reverseArc(pieces[j].arcs[m]));
                    links.push({from: to, to: pieces[j].from, arcs: back});
                }
                var order = [];
                for (j = 0; j < points.length; j++) order.push({id: j, angle: Math.atan2(points[j][1], points[j][0])});
                order.sort(function(x, y) { return x.angle - y.angle; });
                for (j = 0; j < order.length; j++) {
                    var a = order[j];
                    var b = order[(j + 1) % order.length];
                    var sweep = b.angle - a.angle;
                    if (sweep <= 0) sweep += 2 * Math.PI;
                    var mid = a.angle + sweep / 2;
                    if (inCutSurface([Math.cos(mid), Math.sin(mid), 0])) continue;
                    links.push({from: a.id, to: b.id, arcs: [{C: origin, U: circleArc.U, W: circleArc.W, t1: a.angle, sweep: sweep}]});
                }
                var byFrom = {};
                for (j = 0; j < links.length; j++) {
                    if (byFrom[links[j].from]) return null;
                    byFrom[links[j].from] = links[j];
                }
                var result = [];
                for (j = 0; j < links.length; j++) {
                    if (links[j].used) continue;
                    var arcs = [];
                    var link = links[j];
                    while (link && !link.used) {
                        link.used = true;
                        for (var n = 0; n < link.arcs.length; n++) arcs.push(arcPts(link.arcs[n]));
                        link = byFrom[link.to];
                    }
                    if (link !== links[j]) return null;
                    result.push(joinLoop(arcs));
                }
                return result;
            }
            var surface;
            if (loops.length === 1) {
                surface = stylePath(buildPath(group, loops[0]), black, bodyFill);
            } else {
                surface = group.compoundPathItems.add();
                for (i = 0; i < loops.length; i++) {
                    var ring = stylePath(buildPath(surface, loops[i]), black, bodyFill);
                    ring.evenodd = true;
                }
            }
            surface.name = "별의 표면";
            return group;
        }

        if (caseA) {
            drawBody();
        } else if (caseB) {
            drawBody();
            if (isFullPlane) {
                if (!axisLineOn && contrastK > 0) drawSplitFaceWithRings(fullFacePts());
                else drawFaceWithRings(fullFacePts());
            } else if (axisLineOn) {
                drawFaceWithRings(facePts(eA));
                drawFaceWithRings(facePts(eB));
                if (edgeStopAtCore) { // 두 면이 같은 색이라 축 선 없는 한 패스로 덮는다
                    stylePath(buildPath(group, scalePts(mergedFacePts(), shellFrac(1))), black, makeGray(shellGray(1)));
                }
            } else if (contrastK > 0) {
                drawSplitFaceWithRings(mergedFacePts());
            } else {
                drawFaceWithRings(mergedFacePts());
            }
        } else {
            // 절단면 하나만 보임: 절단면을 먼저 그리고 표면(몸체)으로 덮어
            // 가려지는 부분을 정확히 감춘다. 다리 너머로 삐져나온 조각만 남는다.
            drawFaceWithRings(isFullPlane ? fullFacePts() : facePts(f1 ? eA : eB));
            drawBody();
        }
        return group;
    }

    function drawFullCircle(group, black, fill) {
        var circle = group.pathItems.ellipse(
            centerY + radius, centerX - radius, radius * 2, radius * 2);
        stylePath(circle, black, fill);
        return circle;
    }

    // -------------------------------------------------------
    // 3D 기하
    // -------------------------------------------------------
    function projectRotated(x, y, z) {
        var rx = viewX * Math.PI / 180;
        var ry = viewY * Math.PI / 180;
        var rz = viewZ * Math.PI / 180;
        var c = Math.cos(rx);
        var s = Math.sin(rx);
        var ny = y * c - z * s;
        var nz = y * s + z * c;
        y = ny;
        z = nz;
        c = Math.cos(ry);
        s = Math.sin(ry);
        var nx = x * c + z * s;
        nz = -x * s + z * c;
        x = nx;
        z = nz;
        c = Math.cos(rz);
        s = Math.sin(rz);
        nx = x * c - y * s;
        ny = x * s + y * c;
        return [nx, ny, z];
    }

    function dot(a, b) {
        return a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    }

    function normalizeAngle(a) {
        while (a <= -Math.PI) a += 2 * Math.PI;
        while (a > Math.PI) a -= 2 * Math.PI;
        return a;
    }

    // 3D 원호의 투영: point(t) = C + bu·cos t + bw·sin t (bu/bw는 2D 투영 벡터)
    function paramArc(C, bu, bw, t1, sweep) {
        var count = Math.max(1, Math.ceil(Math.abs(sweep) / (Math.PI / 2)));
        var dt = sweep / count;
        var hf = 4 / 3 * Math.tan(dt / 4);
        var pts = [];
        for (var i = 0; i <= count; i++) {
            var a = t1 + dt * i;
            var ca = Math.cos(a);
            var sa = Math.sin(a);
            var px = C[0] + bu[0] * ca + bw[0] * sa;
            var py = C[1] + bu[1] * ca + bw[1] * sa;
            var dx = (-bu[0] * sa + bw[0] * ca) * hf;
            var dy = (-bu[1] * sa + bw[1] * ca) * hf;
            pts.push({
                anchor: [px, py],
                left: [px - dx, py - dy],
                right: [px + dx, py + dy]
            });
        }
        return pts;
    }

    function closedEllipsePts(bu, bw) {
        var pts = [];
        var hf = 4 / 3 * Math.tan(Math.PI / 8);
        for (var i = 0; i < 4; i++) {
            var a = i * Math.PI / 2;
            var ca = Math.cos(a);
            var sa = Math.sin(a);
            var px = bu[0] * ca + bw[0] * sa;
            var py = bu[1] * ca + bw[1] * sa;
            var dx = (-bu[0] * sa + bw[0] * ca) * hf;
            var dy = (-bu[1] * sa + bw[1] * ca) * hf;
            pts.push({
                anchor: [px, py],
                left: [px - dx, py - dy],
                right: [px + dx, py + dy]
            });
        }
        return pts;
    }

    function segPts(a, b) {
        return [
            {anchor: [a[0], a[1]], left: [a[0], a[1]], right: [a[0], a[1]]},
            {anchor: [b[0], b[1]], left: [b[0], b[1]], right: [b[0], b[1]]}
        ];
    }

    // 이어지는 호들을 닫힌 점 목록으로. 이음매는 코너.
    function joinLoop(arcs) {
        var pts = [];
        var i, k;
        for (k = 0; k < arcs.length; k++) {
            var arc = arcs[k];
            var start = (k === 0) ? 0 : 1;
            if (k > 0) {
                var tip = pts[pts.length - 1];
                tip.right = arc[0].right;
                tip.corner = true;
            }
            for (i = start; i < arc.length; i++) pts.push(arc[i]);
        }
        var tip2 = pts[pts.length - 1];
        pts[0].left = tip2.left;
        pts[0].corner = true;
        pts.pop();
        return pts;
    }

    function scalePts(pts, s) {
        var out = [];
        for (var i = 0; i < pts.length; i++) {
            var p = pts[i];
            out.push({
                anchor: [p.anchor[0] * s, p.anchor[1] * s],
                left: [p.left[0] * s, p.left[1] * s],
                right: [p.right[0] * s, p.right[1] * s],
                corner: p.corner
            });
        }
        return out;
    }

    function buildPath(container, pts) {
        var path = container.pathItems.add();
        for (var i = 0; i < pts.length; i++) {
            var p = path.pathPoints.add();
            p.anchor = [centerX + pts[i].anchor[0], centerY + pts[i].anchor[1]];
            p.leftDirection = [centerX + pts[i].left[0], centerY + pts[i].left[1]];
            p.rightDirection = [centerX + pts[i].right[0], centerY + pts[i].right[1]];
            p.pointType = pts[i].corner ? PointType.CORNER : PointType.SMOOTH;
        }
        path.closed = true;
        return path;
    }

    function stylePath(path, strokeColor, fillColor) {
        path.stroked = true;
        path.strokeColor = strokeColor;
        path.strokeWidth = 0.3;
        path.filled = true;
        path.fillColor = fillColor;
        return path;
    }

    function moveItem(item, deltaX, deltaY) {
        if (item === null || (deltaX === 0 && deltaY === 0)) return;
        try { item.translate(deltaX, deltaY); } catch (e) {}
    }

    function fillOnly(path, fillColor) {
        path.stroked = false;
        path.filled = true;
        path.fillColor = fillColor;
        return path;
    }

    function strokeOnly(path, strokeColor) {
        path.stroked = true;
        path.strokeColor = strokeColor;
        path.strokeWidth = 0.3;
        path.filled = false;
        return path;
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
        previewGroup = drawStar();
        moveItem(previewGroup, offsetXmm * MM_TO_PT, offsetYmm * MM_TO_PT);
        previewGroup.name = "Star Interior Preview";
        app.redraw();
    }

    function clearPreview() {
        if (previewGroup === null) return;
        try { previewGroup.remove(); } catch (e) {}
        previewGroup = null;
    }

    function readFields(showAlert) {
        var size = parseNumber(sizeField.input.text);
        var shells = parseNumber(shellField.input.text);
        var cut = parseNumber(cutField.input.text);
        var rotation = parseNumber(rotationField.input.text);
        var lat = parseNumber(latField.input.text);
        var contrast = parseNumber(contrastField.input.text);
        var offX = parseNumber(offsetXField.input.text);
        var offY = parseNumber(offsetYField.input.text);
        var vx = parseNumber(viewXField.input.text);
        var vy = parseNumber(viewYField.input.text);
        var vz = parseNumber(viewZField.input.text);
        var weights = spacingOn ? parseSpacing(spacingInput.text) : null;

        if (size === null || size < 10 || size > 300) {
            if (showAlert) alert("별 크기는 10부터 300% 사이로 입력해주세요.");
            return false;
        }
        if (shells === null || shells < 2) {
            if (showAlert) alert("껍질 수는 2 이상의 정수로 입력해주세요.");
            return false;
        }
        if (spacingOn && weights === null) {
            if (showAlert) alert("간격은 0보다 큰 숫자를 쉼표로 나눠 입력해주세요. 예: 25, 25, 30, 20");
            return false;
        }
        if (cut === null || cut < 0 || cut > 180) {
            if (showAlert) alert("절단 각도는 0부터 180 사이로 입력해주세요.");
            return false;
        }
        if (lat === null || lat < -90 || lat > 90) {
            if (showAlert) alert("절단 위도는 -90부터 90 사이로 입력해주세요.");
            return false;
        }
        if (contrast === null || contrast < 0 || contrast > 50) {
            if (showAlert) alert("왼쪽 대비는 0부터 50 사이로 입력해주세요.");
            return false;
        }
        if (offX === null || offX < -POSITION_LIMIT_MM || offX > POSITION_LIMIT_MM ||
                offY === null || offY < -POSITION_LIMIT_MM || offY > POSITION_LIMIT_MM) {
            if (showAlert) alert("이동은 -" + POSITION_LIMIT_MM + "부터 " +
                POSITION_LIMIT_MM + "mm 사이로 입력해주세요.");
            return false;
        }
        if (rotation === null || rotation < -180 || rotation > 180 ||
                vx === null || vx < -180 || vx > 180 ||
                vy === null || vy < -180 || vy > 180 ||
                vz === null || vz < -180 || vz > 180) {
            if (showAlert) alert("회전 각도는 -180부터 180 사이로 입력해주세요.");
            return false;
        }

        sizePercent = size;
        radius = diameter * sizePercent / 200;
        shellCount = Math.round(shells);
        shellWeights = weights;
        spacingText = spacingInput.text;
        cutDeg = cut;
        rotationDeg = rotation;
        latDeg = lat;
        contrastK = contrast;
        offsetXmm = offX;
        offsetYmm = offY;
        viewX = vx;
        viewY = vy;
        viewZ = vz;
        return true;
    }

    // 간격 "25, 25, 30, 20" → [25, 25, 30, 20]. 비었거나 0 이하·숫자 아닌 값이 있으면 null
    function parseSpacing(text) {
        var parts = String(text).replace(/^[\s,]+|[\s,]+$/g, "").split(/[\s,]+/);
        if (parts.length === 1 && parts[0] === "") return null;
        var out = [];
        for (var i = 0; i < parts.length; i++) {
            var value = Number(parts[i]);
            if (!isFinite(value) || value <= 0) return null;
            out.push(value);
        }
        return out;
    }

    // 껍질 i(1 = 가장 안쪽)의 바깥 반지름 비율. 간격을 주면 중심부터 그 비율로 쌓고, 껍질 수보다 짧으면 마지막 값을 되풀이한다
    function shellFrac(i) {
        if (shellWeights === null) return i / shellCount;
        var sum = 0, inner = 0;
        for (var j = 0; j < shellCount; j++) {
            var w = shellWeights[Math.min(j, shellWeights.length - 1)];
            sum += w;
            if (j < i) inner += w;
        }
        return inner / sum;
    }

    function isEmptySelection(selection) {
        return !selection || (selection.typename !== "TextRange" && selection.length === 0);
    }

    // 값: "v1|너비mm|높이mm" (원은 지름을 둘 다에). 항상 {w, h}를 돌려준다
    function loadFrame(fallbackW, fallbackH) {
        try {
            var p = app.preferences.getStringPreference(FRAME_KEY).split("|");
            if (p.length === 3 && p[0] === "v1") {
                var w = parseFloat(p[1]), h = parseFloat(p[2]);
                if (w > 0.1 && h > 0.1 && w <= 2000 && h <= 2000) return {w: w, h: h};
            }
        } catch (e) {}
        return {w: fallbackW, h: fallbackH};
    }

    function saveFrame(w, h) {
        try { app.preferences.setStringPreference(FRAME_KEY, ["v1", w.toFixed(2), h.toFixed(2)].join("|")); } catch (e) {}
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

    function addNumberField(parent, labelText, unit, value, step, minimum, maximum, defaultValue) {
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

        var field = {row: row, input: input, slider: slider, step: step, minimum: minimum, maximum: maximum, syncing: false};

        slider.onChanging = function() {
            if (field.syncing) return;
            var stepped = Math.round(slider.value);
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
        var reset = row.add("button", undefined, "R");
        reset.preferredSize.width = RESET_BUTTON_WIDTH;
        reset.helpTip = "처음 값으로 되돌리기";
        reset.onClick = function() {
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
        field.onCommit = function() {
            var value = parseNumber(field.input.text);
            if (value === null) return;
            value = clampField(field, value);
            var delta = (value - (isX ? offsetXmm : offsetYmm)) * MM_TO_PT;
            if (isX) offsetXmm = value;
            else offsetYmm = value;
            if (delta === 0 || previewGroup === null) return;
            try { previewGroup.translate(isX ? delta : 0, isX ? 0 : delta); } catch (e) {}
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

    function saveSettings() {
        var parts = ["v9", shellCount, cutDeg, rotationDeg, viewX, viewY, viewZ,
            axisLineOn ? 1 : 0, contrastK, offsetXmm, offsetYmm, sizePercent, latDeg,
            spacingOn ? 1 : 0, String(spacingText).replace(/\|/g, ","), edgeStopAtCore ? 1 : 0];
        try { app.preferences.setStringPreference(PREF_KEY, parts.join("|")); } catch (e) {}
    }

    function applySavedSettings() {
        var raw = "";
        try { raw = app.preferences.getStringPreference(PREF_KEY); } catch (e) { return; }
        if (!raw) return;
        var p = raw.split("|");
        var fieldCounts = {v3: 7, v4: 8, v5: 9, v6: 11, v7: 12, v8: 13, v9: 16};
        if (!fieldCounts[p[0]] || p.length !== fieldCounts[p[0]]) return;
        var ver = parseInt(p[0].substring(1), 10);

        var shells = parseInt(p[1], 10);
        var cut = parseFloat(p[2]);
        var rotation = parseFloat(p[3]);
        var vx = parseFloat(p[4]);
        var vy = parseFloat(p[5]);
        var vz = parseFloat(p[6]);
        if (shells >= 2 && shells <= 9) shellCount = shells;
        if (cut >= 0 && cut <= 180) cutDeg = cut;
        if (rotation >= -180 && rotation <= 180) rotationDeg = rotation;
        if (vx >= -180 && vx <= 180) viewX = vx;
        if (vy >= -180 && vy <= 180) viewY = vy;
        if (vz >= -180 && vz <= 180) viewZ = vz;
        if (ver >= 4) axisLineOn = p[7] === "1";
        if (ver >= 5) {
            var contrast = parseFloat(p[8]);
            if (contrast >= 0 && contrast <= 50) contrastK = contrast;
        }
        if (ver >= 6) {
            var offX = parseFloat(p[9]);
            var offY = parseFloat(p[10]);
            if (offX >= -POSITION_LIMIT_MM && offX <= POSITION_LIMIT_MM) offsetXmm = offX;
            if (offY >= -POSITION_LIMIT_MM && offY <= POSITION_LIMIT_MM) offsetYmm = offY;
        }
        if (ver >= 7) {
            var size = parseNumber(p[11]);
            if (size !== null && size >= 10 && size <= 300) sizePercent = size;
        }
        if (ver >= 8) {
            var lat = parseNumber(p[12]);
            if (lat !== null && lat >= -90 && lat <= 90) latDeg = lat;
        }
        if (ver >= 9) {
            if (parseSpacing(p[14]) !== null) {
                spacingText = p[14];
                spacingOn = p[13] === "1";
            }
            edgeStopAtCore = p[15] === "1";
        }
    }
})();
