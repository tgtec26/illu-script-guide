(function () {
    var file = new File($.fileName), dir = file.parent.fsName;
    try { $.evalFile(new File(file.parent.parent.fsName + "/00_세팅/ui_tab_helper.jsxinc")); } catch (e) {}
    if (!app.documents.length) { alert("세계지도를 넣을 문서를 열어 주세요."); return; }
    var doc = app.activeDocument, layer = doc.activeLayer;
    if (layer.locked || !layer.visible) { alert("보이고 잠금이 풀린 레이어를 선택해 주세요."); return; }
    $.evalFile(new File(dir + "/world-map/world-map-core.jsxinc"));
    $.evalFile(new File(dir + "/world-map/world-land.jsxinc"));
    var isKorea = $.global.worldMapPreset === "korea";
    if (isKorea) $.evalFile(new File(dir + "/world-map/korea-detail.jsxinc"));
    function mapGeometry(view) {
        if (!isKorea) return worldMapLandGeometry(worldMapLand, view, true);
        var right = view.left + view.width / view.scale;
        var bottom = view.top + view.height / view.scale;
        var detailLeft = Math.max(view.left, koreaDetailBounds[0]), detailRight = Math.min(right, koreaDetailBounds[2]);
        var detailTop = Math.max(view.top, koreaDetailBounds[1]), detailBottom = Math.min(bottom, koreaDetailBounds[3]);
        if (detailLeft >= detailRight || detailTop >= detailBottom) {
            return worldMapLandGeometry(worldMapLand, view, true);
        }
        if (detailLeft === view.left && detailTop === view.top && detailRight === right && detailBottom === bottom) {
            return worldMapLandGeometry(koreaDetailLand, view, true);
        }
        var result = [];
        function append(land, left, top, edge, base) {
            if (left >= edge || top >= base) return;
            var x = (left - view.left) * view.scale, y = (top - view.top) * view.scale;
            var part = worldMapLandGeometry(land, {
                left: left, top: top, scale: view.scale,
                width: (edge - left) * view.scale, height: (base - top) * view.scale
            }, true);
            for (var i = 0; i < part.length; i++) {
                var polygon = part[i];
                for (var j = 0; j < polygon.length; j++) {
                    var ring = polygon[j];
                    for (var k = 0; k < ring.length; k++) {
                        ring[k][0] += x; ring[k][1] += y;
                    }
                }
                result.push(polygon);
            }
        }
        append(koreaDetailLand, detailLeft, detailTop, detailRight, detailBottom);
        append(worldMapLand, view.left, view.top, right, detailTop);
        append(worldMapLand, view.left, detailBottom, right, bottom);
        append(worldMapLand, view.left, detailTop, detailLeft, detailBottom);
        append(worldMapLand, detailRight, detailTop, right, detailBottom);
        return result;
    }
    var PREF = isKorea ? "KoreaMap/settings" : "WorldMap/settings", MM = 72 / 25.4;
    var defaults = isKorea ? { width: 65, height: 58, zoom: 21, longitude: 127.7, latitude: 37.3 } : null;
    var initial = worldMapOptions(defaults);
    var settings = worldMapOptions(defaults), selected = doc.selection;
    var artboard = doc.artboards[doc.artboards.getActiveArtboardIndex()].artboardRect;
    var x0 = (artboard[0] + artboard[2]) / 2, y0 = (artboard[1] + artboard[3]) / 2;
    var xLimit = Math.ceil((artboard[2] - artboard[0]) / MM / 2);
    var yLimit = Math.ceil((artboard[1] - artboard[3]) / MM / 2);
    var dx = 0, dy = 0, enabled = true, accepted = false, result = null, built = "", lastX = 0, lastY = 0;
    try {
        var stored = app.preferences.getStringPreference(PREF).split("|"), keys = ["width","height","zoom","longitude","latitude"], restored = {};
        if (stored.length === 9 && stored[0] === "v1" && /^[01]$/.test(stored[8])) {
            var valid = true;
            for (var i = 0; i < keys.length; i++) {
                var key = keys[i], n = Number(stored[i + 1]), range = WORLD_MAP_RANGES[key];
                if (!stored[i + 1] || !isFinite(n) || n < range[0] || n > range[1]) valid = false;
                restored[key] = n;
            }
            var savedX = Number(stored[6]), savedY = Number(stored[7]);
            if (valid && isFinite(savedX) && isFinite(savedY) && Math.abs(savedX) <= xLimit && Math.abs(savedY) <= yLimit) {
                settings = restored; dx = savedX; dy = savedY; enabled = stored[8] === "1";
            }
        }
    } catch (e) {}

    function tone(k) {
        var c = new CMYKColor(); c.cyan = c.magenta = c.yellow = 0; c.black = k; return c;
    }
    function paint(p, f, s) {
        p.filled = f !== null; if (p.filled) p.fillColor = tone(f);
        p.stroked = s; if (s) { p.strokeColor = tone(100); p.strokeWidth = 0.3; }
    }
    function createMap(options, x, y) {
        var w = options.width * MM, h = options.height * MM;
        var left = x - w / 2, top = y + h / 2;
        var geometry = mapGeometry(worldMapViewport(options, w, h));
        var g = layer.groupItems.add();
        try {
            g.name = isKorea ? "한반도 주변 지도" : "세계지도 · Natural Earth";
            var ocean = g.pathItems.rectangle(top, left, w, h); paint(ocean, 0, false); ocean.name = "바다";
            var land = g.groupItems.add(); land.name = "육지";
            for (var i = 0; i < geometry.length; i++) {
                var polygon = geometry[i], parent = polygon.length === 1 ? land : land.compoundPathItems.add();
                for (var j = 0; j < polygon.length; j++) {
                    var ring = polygon[j], points = [];
                    for (var k = 0; k < ring.length; k++) points.push([left + ring[k][0], top - ring[k][1]]);
                    var p = parent.pathItems.add();
                    setLandPathPoints(p, points);
                    p.closed = true; p.evenodd = true;
                    paint(p, 19, false);
                }
            }
            var mask = land.pathItems.rectangle(top, left, w, h); paint(mask, null, false);
            mask.name = "크롭"; mask.clipping = true; land.clipped = true;
            var frame = g.pathItems.rectangle(top, left, w, h); paint(frame, null, true); frame.name = "테두리";
            return g;
        } catch (e) { g.remove(); throw e; }
    }

    function setLandPathPoints(path, points) {
        // setEntirePath는 한 번에 앵커를 1000개까지만 받는다.
        var limit = 1000;
        if (points.length <= limit) {
            path.setEntirePath(points);
            return;
        }
        path.setEntirePath(points.slice(0, limit));
        var pathPoints = path.pathPoints;
        for (var i = limit; i < points.length; i++) {
            var point = pathPoints.add(), anchor = points[i];
            point.anchor = anchor;
            point.leftDirection = anchor;
            point.rightDirection = anchor;
        }
    }

    function clear() { if (result) result.remove(); result = null; built = ""; }
    function update(force) {
        if (!enabled && !force) { clear(); app.redraw(); return; }
        var id = [settings.width, settings.height, settings.zoom, settings.longitude, settings.latitude].join("|");
        if (built === id) {
            if (dx !== lastX || dy !== lastY) result.translate((dx - lastX) * MM, (dy - lastY) * MM);
        } else {
            var next = createMap(settings, x0 + dx * MM, y0 + dy * MM);
            clear(); result = next; built = id;
        }
        lastX = dx; lastY = dy; app.redraw();
    }
    function preview() { try { update(false); } catch (e) { alert(String(e)); } }

    var win = new Window("dialog", isKorea ? "한반도 주변 지도" : "세계지도");
    win.orientation = "column"; win.alignChildren = "fill";
    var crop = win.add("panel", undefined, "크롭 범위");
    var pos = win.add("panel", undefined, "대지 중심에서 이동");
    var map = crop.add("group"); map.preferredSize = [272, 150]; map.alignment = "center";
    var controls = {}, drag = null;
    function redrawMap() { map.notify("onDraw"); }
    function numeric(parent, text, value, range, tip, commit, change, resetValue) {
        var row = parent.add("group");
        row.add("statictext", undefined, text);
        var input = row.add("edittext", undefined, String(value)); input.characters = 6;
        var slider = row.add("scrollbar", undefined, value, range[0], range[1]);
        slider.preferredSize.width = 118;
        slider.stepdelta = 0.1; slider.jumpdelta = 1;
        var reset = row.add("button", undefined, "R");
        reset.preferredSize.width = 34;
        reset.helpTip = "처음 값으로 되돌리기";
        reset.onClick = function () { set(resetValue, true); };
        input.helpTip = slider.helpTip = tip;
        function reflect(n) { input.text = String(n); slider.value = n; value = n; }
        function set(n, finished) {
            n = isFinite(n) ? Math.max(range[0], Math.min(range[1], n)) : value;
            n = Math.round(n * 10) / 10;
            reflect(n); change(n); if (finished) commit();
        }
        slider.onChanging = function () { set(slider.value, false); };
        slider.onChange = function () { set(slider.value, true); };
        input.onChange = function () { set(input.text.replace(/\s/g,"") ? Number(input.text) : value, true); };
        return reflect;
    }
    function option(key, label, tip) {
        controls[key] = numeric(crop, label, settings[key], WORLD_MAP_RANGES[key], tip, preview, function (n) {
            settings[key] = n; redrawMap();
        }, initial[key]);
    }
    option("width", "크롭 너비", "최종 너비 (mm)");
    option("height", "크롭 높이", "최종 높이 (mm)");
    option("zoom", "줌", "세계지도의 표시 배율");
    option("longitude", "중심 경도", "경도 (°), 서경은 음수");
    option("latitude", "중심 위도", "위도 (°), 남위는 음수");
    numeric(pos, "가로", dx, [-xLimit, xLimit], "대지 중심에서 이동 (mm)", preview, function (n) { dx = n; }, 0);
    numeric(pos, "세로", dy, [-yLimit, yLimit], "대지 중심에서 이동 (mm)", preview, function (n) { dy = n; }, 0);
    function viewBox() {
        var width = map.size[0] - 2, height = map.size[1] - 2;
        var ratio = Math.min(width / settings.width, height / settings.height);
        var w = settings.width * ratio, h = settings.height * ratio;
        return { x: (width - w) / 2 + 1, y: (height - h) / 2 + 1, w: w, h: h };
    }
    map.helpTip = "드래그해 크롭할 지역을 이동합니다.";
    map.onDraw = function () {
        var box = viewBox(), g = this.graphics;
        if (box.w <= 0 || box.h <= 0) return;
        var white = g.newBrush(g.BrushType.SOLID_COLOR, [1,1,1,1]);
        var gray = g.newBrush(g.BrushType.SOLID_COLOR, [0.81,0.81,0.81,1]);
        var edge = g.newPen(g.PenType.SOLID_COLOR,[0.45,0.45,0.45,1],1);
        g.newPath(); g.rectPath(box.x,box.y,box.w,box.h); g.fillPath(white); g.strokePath(edge);
        var poly = mapGeometry(worldMapViewport(settings, box.w, box.h));
        g.newPath();
        for (var i = 0; i < poly.length; i++) {
            for (var j = 0; j < poly[i].length; j++) {
                var r = poly[i][j];
                g.moveTo(box.x+r[0][0],box.y+r[0][1]);
                for (var k = 1; k < r.length; k++) g.lineTo(box.x+r[k][0],box.y+r[k][1]);
                g.closePath();
            }
        }
        g.fillPath(gray);
    };
    map.addEventListener("mousedown", function (e) {
        var box = viewBox();
        if (e.clientX < box.x || e.clientX > box.x+box.w || e.clientY < box.y || e.clientY > box.y+box.h) return;
        drag = { x: e.clientX, y: e.clientY, view: worldMapViewport(settings, box.w, box.h) };
    });
    function pan(e) {
        var p = worldMapPan(drag.view, e.clientX - drag.x, e.clientY - drag.y);
        settings.longitude = Math.round(p.longitude * 10) / 10;
        settings.latitude = Math.round(p.latitude * 10) / 10;
        controls.longitude(settings.longitude); controls.latitude(settings.latitude); redrawMap();
    }
    map.addEventListener("mousemove", function (e) { if (drag) pan(e); });
    win.addEventListener("mouseup", function (e) {
        if (!drag) return;
        if (e.target === map) pan(e);
        drag = null; preview();
    });
    var check = win.add("checkbox", undefined, "미리보기"); check.value = enabled;
    check.onClick = function () { enabled = check.value; preview(); };
    var buttons = win.add("group"); buttons.alignment = "right";
    buttons.add("button", undefined, "취소", { name: "cancel" });
    var ok = buttons.add("button", undefined, "대지에 넣기", { name: "ok" });
    win.defaultElement = null;
    ok.onClick = function () {
        try {
            update(true); doc.selection = null; result.selected = true; accepted = true;
            try {
                app.preferences.setStringPreference(PREF, ["v1",settings.width,settings.height,settings.zoom,
                    settings.longitude,settings.latitude,dx,dy,enabled ? 1 : 0].join("|"));
                var memo = new File(Folder.temp + "/illu_last_script.txt");
                if (memo.open("w")) { memo.encoding = "UTF-8"; memo.write(isKorea ? new File(dir + "/한반도 주변 지도.jsx").fsName : file.fsName); memo.close(); }
            } catch (e) {}
            win.close(1);
        } catch (e) { alert(String(e)); }
    };
    try {
        if (typeof bindTabOrder === "function") bindTabOrder(win);
        preview(); win.show();
    } finally {
        if (!accepted) { clear(); doc.selection = selected; app.redraw(); }
    }
})();
