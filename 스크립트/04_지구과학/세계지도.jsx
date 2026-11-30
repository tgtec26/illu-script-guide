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
function koreaMapLandGeometry(worldMapLand, koreaDetailLand, koreaDetailBounds, view) {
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
// Map annotations use [longitude, latitude] or a named anchor.
function mapOverlayData(input, view) {
    var output = [], features = input && input.features;
    if (!features) return output;
    if (!(features instanceof Array) || features.length > 200) throw new Error("지도 자료의 features는 최대 200개입니다.");
    function project(raw) {
        var co = typeof raw === "string" && input.anchors ? input.anchors[raw] : raw;
        if (!(co instanceof Array) || co.length !== 2 || typeof co[0] !== "number" || typeof co[1] !== "number" ||
                Math.abs(co[0]) > 180 || Math.abs(co[1]) > 90 || !isFinite(co[0]) || !isFinite(co[1]))
            throw new Error("경도·위도 좌표 또는 좌표 이름을 확인하세요.");
        var lon = co[0] + 360 * Math.round((view.longitude - co[0]) / 360);
        return [(lon - view.left) * view.scale, (-co[1] - view.top) * view.scale];
    }
    function vertices(raw, minimum) {
        if (!(raw instanceof Array) || raw.length < minimum) throw new Error("지도 선 또는 영역에 좌표가 부족합니다.");
        var points = [];
        for (var i = 0; i < raw.length; i++) points.push(project(raw[i]));
        return points;
    }
    for (var i = 0; i < features.length; i++) {
        var f = features[i], clip = f.clip || "map";
        if (clip !== "map" && clip !== "land" && clip !== "sea") throw new Error("clip은 map, land, sea 중 하나입니다.");
        var item = {type:f.type, clip:clip, tone:typeof f.k === "number" && isFinite(f.k) ? Math.max(0,Math.min(100,f.k)) : 35,
            dashed:!!f.dashed, label:typeof f.label === "string" ? f.label : "",
            angle:typeof f.angle === "number" && isFinite(f.angle) ? f.angle : 0,
            legend:typeof f.legend === "string" ? f.legend : ""};
        if (item.type === "line") item.points = vertices(f.coordinates, 2);
        else if (item.type === "point") item.point = project(f.coordinates);
        else if (item.type === "area" && f.coordinates && f.coordinates.length) {
            item.rings = [];
            for (var j = 0; j < f.coordinates.length; j++) item.rings.push(vertices(f.coordinates[j], 3));
        } else throw new Error("지도 자료 종류를 area, line, point 중에서 고르세요.");
        if (item.label) item.labelPoint = f.labelAt ? project(f.labelAt) : item.point;
        output.push(item);
    }
    return output;
}
// Split lines at the full rotated ink rectangle, including spaces between digits and units.
function mapLineOutsideLabelBoxes(points, boxes) {
    if (!boxes.length) return [points];
    var paths = [], chain = null;
    function coordinates(point, box) {
        var x = point[0]-box.x, y = point[1]-box.y;
        return [x*box.cos+y*box.sin, -x*box.sin+y*box.cos];
    }
    for (var i = 1; i < points.length; i++) {
        var a = points[i-1], b = points[i], cuts = [];
        for (var j = 0; j < boxes.length; j++) {
            var box = boxes[j], p = coordinates(a, box), q = coordinates(b, box), lo = 0, hi = 1;
            var limits = [box.width/2,box.height/2];
            for (var dim = 0; dim < 2; dim++) {
                var d = q[dim]-p[dim], limit = limits[dim];
                if (Math.abs(d) < 1e-9) {
                    if (Math.abs(p[dim]) >= limit) { lo = 1; hi = 0; break; }
                } else {
                    var t1 = (-limit-p[dim])/d, t2 = (limit-p[dim])/d;
                    lo = Math.max(lo,Math.min(t1,t2)); hi = Math.min(hi,Math.max(t1,t2));
                }
            }
            if (lo < hi) cuts.push([lo,hi]);
        }
        cuts.sort(function (a,b) { return a[0]-b[0]; });
        function point(t) { return [a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]; }
        var start = 0;
        for (var j = 0; j <= cuts.length && start < 1; j++) {
            var stop = j < cuts.length ? cuts[j][0] : 1;
            if (stop > start) {
                if (!chain) { chain = [point(start)]; paths.push(chain); }
                chain.push(point(stop));
            }
            if (j === cuts.length) break;
            if (cuts[j][1] >= start) { start = cuts[j][1]; chain = null; }
        }
    }
    return paths;
}

function mapLabelBox(x, y, width, height, angle, pad) {
    var radians = angle*Math.PI/180;
    return {x:x,y:y,width:width+pad*2,height:height+pad*2,cos:Math.cos(radians),sin:Math.sin(radians)};
}

    function mapGeometry(view) {
        return isKorea ? koreaMapLandGeometry(worldMapLand, koreaDetailLand, koreaDetailBounds, view)
                       : worldMapLandGeometry(worldMapLand, view, true);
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
    function createMap(options, x, y, data) {
        var w = options.width * MM, h = options.height * MM;
        var left = x - w / 2, top = y + h / 2;
        var view = worldMapViewport(options, w, h);
        var geometry = mapGeometry(view), overlays = mapOverlayData(data, view);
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
            if (overlays.length) drawMapLayers(g, frame, land, geometry, overlays, left, top, w, h);
            return g;
        } catch (e) { g.remove(); throw e; }
    }

    function drawMapLayers(g, frame, baseLand, geometry, overlays, left, top, w, h) {
        var masks = {}, legend = [], boxes = [], panel = [[0,0],[w,0],[w,h],[0,h]];
        function polygon(parent, points, closed) {
            var anchors = [];
            for (var i = 0; i < points.length; i++) anchors.push([left+points[i][0], top-points[i][1]]);
            var path = parent.pathItems.add();
            setLandPathPoints(path, anchors);
            path.closed = closed;
            path.evenodd = true;
            return path;
        }
        function clip(parent, points) {
            var boundary = polygon(parent, points, true);
            paint(boundary, null, false);
            boundary.zOrder(ZOrderMethod.BRINGTOFRONT);
            boundary.clipping = true;
            parent.clipped = true;
        }
        function maskLayer(name) {
            if (masks[name]) return masks[name];
            if (name === "land" && !geometry.length) return null;
            var group = g.groupItems.add(), items = group.groupItems.add();
            group.name = "지도 자료 · " + name;
            if (name !== "land") clip(group, panel);
            // The real coast covers sea-only annotations. A single frame path
            // clips their outside edges, leaving the coast itself intact.
            if (name === "sea") group.move(baseLand, ElementPlacement.PLACEAFTER);
            masks[name] = items;
            return items;
        }
        function clipLandData() {
            var contents = masks.land;
            if (!contents) return;
            var bounds = contents.visibleBounds, host = contents.parent;
            for (var i = 0; i < geometry.length; i++) {
                var shape = geometry[i], outside = shape[0];
                var x0 = w, y0 = h, x1 = 0, y1 = 0;
                for (var j = 0; j < outside.length; j++) {
                    x0 = Math.min(x0,outside[j][0]); y0 = Math.min(y0,outside[j][1]);
                    x1 = Math.max(x1,outside[j][0]); y1 = Math.max(y1,outside[j][1]);
                }
                if (x1+left < bounds[0] || x0+left > bounds[2] || top-y0 < bounds[3] || top-y1 > bounds[1]) continue;
                var points = outside.slice(0);
                if (shape.length > 1) {
                    // For lakes, join each inner ring to its nearest point on
                    // the outer path and traverse the connecting edge twice.
                    var holes = {};
                    for (var j = 1; j < shape.length; j++) {
                        var ring = shape[j], outerIndex = 0, innerIndex = 0, distance = Infinity;
                        for (var k = 0; k < outside.length; k++) for (var n = 0; n < ring.length; n++) {
                            var dx = outside[k][0]-ring[n][0], dy = outside[k][1]-ring[n][1], square = dx*dx+dy*dy;
                            if (square < distance) { distance = square; outerIndex = k; innerIndex = n; }
                        }
                        if (!holes[outerIndex]) holes[outerIndex] = [];
                        var route = [];
                        for (var n = 0; n <= ring.length; n++) route.push(ring[(innerIndex+n)%ring.length]);
                        holes[outerIndex].push(route);
                    }
                    points = [];
                    for (var j = 0; j < outside.length; j++) {
                        points.push(outside[j]);
                        var branches = holes[j] || [];
                        for (var k = 0; k < branches.length; k++) {
                            points = points.concat(branches[k]);
                            points.push(outside[j]);
                        }
                    }
                }
                var region = host.groupItems.add();
                contents.duplicate(region, ElementPlacement.PLACEATEND);
                clip(region, points);
            }
            contents.remove();
        }
        function label(parent, value, point, angle) {
            var t = parent.textFrames.add(); t.contents = value;
            t.textRange.characterAttributes.size = 8;
            t.textRange.characterAttributes.textFont = app.textFonts.getByName(/[가-힣]/.test(value) ? "SpoqaHanSansNeo-Regular" : "GSMediumB1");
            t.textRange.characterAttributes.fillColor = tone(100);
            var outline = t.duplicate().createOutline(), b = outline.geometricBounds;
            outline.remove();
            var position = t.position;
            t.position = [position[0]+left+point[0]-(b[0]+b[2])/2, position[1]+top-point[1]-(b[1]+b[3])/2];
            if (angle) t.rotate(-angle);
            return { item:t, width:b[2]-b[0], height:b[1]-b[3] };
        }
        var captions = [];
        for (var i = 0; i < overlays.length; i++) {
            var item = overlays[i];
            if (!item.label || !item.labelPoint) continue;
            var parent = maskLayer(item.clip);
            if (!parent) continue;
            var offset = item.type === "point" && item.labelPoint === item.point ? 8 : 0;
            var at = [item.labelPoint[0]+offset,item.labelPoint[1]-offset];
            var caption = label(parent, item.label, at, item.angle);
            captions.push(caption.item);
            boxes.push(mapLabelBox(at[0],at[1],caption.width,caption.height,item.angle,0.65));
        }
        for (var i = 0; i < overlays.length; i++) {
            var item = overlays[i], group = maskLayer(item.clip);
            if (!group) continue;
            if (item.type === "area") {
                var parent = item.rings.length > 1 ? group.compoundPathItems.add() : group;
                for (var j = 0; j < item.rings.length; j++) paint(polygon(parent, item.rings[j], true), item.tone, false);
            } else if (item.type === "line") {
                var pieces = item.dashed ? mapLineOutsideLabelBoxes(item.points, boxes) : [item.points];
                for (var j = 0; j < pieces.length; j++) {
                    var line = polygon(group, pieces[j], false); paint(line, null, true);
                    if (item.dashed) line.strokeDashes = [2,1];
                }
            } else {
                var dot = group.pathItems.ellipse(top-item.point[1]+1.4, left+item.point[0]-1.4, 2.8, 2.8);
                paint(dot, 100, false);
            }
            if (item.legend) legend.push(item);
        }
        for (var i = 0; i < captions.length; i++) captions[i].zOrder(ZOrderMethod.BRINGTOFRONT);
        clipLandData();
        frame.zOrder(ZOrderMethod.BRINGTOFRONT);
        for (var i = 0; i < legend.length; i++) {
            var item = legend[i], y = h + 10 + 12*i;
            if (item.type === "area") paint(polygon(g, [[0,y-3],[10,y-3],[10,y+3],[0,y+3]], true), item.tone, true);
            else if (item.type === "point") paint(g.pathItems.ellipse(top-y+1.4,left+3.6,2.8,2.8),100,false);
            else {
                var key = polygon(g, [[0,y],[10,y]], false); paint(key, null, true);
                if (item.dashed) key.strokeDashes = [2,1];
            }
            var entry = label(g, item.legend, [15,y], 0);
            entry.item.translate(entry.width/2, 0);
        }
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

    // Data layers use the same map and origin as the standalone preview.
    var mapJob = $.global && $.global.illuMapDataJob;
    if (mapJob) {
        $.global.illuMapDataJob = null;
        var mapOrigin = mapJob.origin || [x0, y0];
        $.global.illuMapDataResult = createMap(worldMapOptions(mapJob.options || defaults), mapOrigin[0], mapOrigin[1], mapJob.data);
        return;
    }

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
