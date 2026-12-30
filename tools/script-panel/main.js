// 스크립트 패널: 폴더를 지정하면 안의 .jsx를 목록으로 보여 주고, 클릭하면 실행한다.
(function () {
    "use strict";
    var cep = window.__adobe_cep__;
    var $ = function (id) { return document.getElementById(id); };
    var S = { root: "", scripts: [], favOrder: [], folded: false, open: Object.create(null), query: "", busy: false, theme: "dark" };

    // 아이콘은 고정된 SVG 문자열이다 (사용자 글자는 넣지 않는다)
    var ICON = {
        folder: '<svg class="ico folder" viewBox="0 0 24 24"><path d="M3 6.5A1.5 1.5 0 0 1 4.5 5h4.6l2 2.2h8.4A1.5 1.5 0 0 1 21 8.7v9.8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z"/></svg>',
        grip: '<svg class="grip" viewBox="0 0 10 16"><circle cx="3" cy="3" r="1.3"/><circle cx="7" cy="3" r="1.3"/><circle cx="3" cy="8" r="1.3"/><circle cx="7" cy="8" r="1.3"/><circle cx="3" cy="13" r="1.3"/><circle cx="7" cy="13" r="1.3"/></svg>',
        chev: '<svg class="chev" viewBox="0 0 10 10"><path d="M3 1.5l4 3.5-4 3.5z"/></svg>',
        star: '<svg viewBox="0 0 24 24"><path d="M12 2.8l2.8 5.9 6.4.9-4.7 4.5 1.2 6.4L12 17.4l-5.7 3.1 1.2-6.4-4.7-4.5 6.4-.9z"/></svg>',
        update: '<svg viewBox="0 0 24 24"><path d="M12 3v12M7 10l5 5 5-5M4 16v4h16v-4"/></svg>',
        sun: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
        moon: '<svg viewBox="0 0 24 24"><path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/></svg>'
    };
    function icon(name) {
        var t = document.createElement("span");
        t.style.display = "contents";
        t.innerHTML = ICON[name];
        var svg = t.firstChild;
        svg.setAttribute("aria-hidden", "true");
        return svg;
    }

    // 설정은 사용자 폴더의 파일에 둔다. 패널의 localStorage는 임시 폴더(cep_cache) 안에 있고 폴더 이름에
    // 일러 버전이 들어 있어, 임시 파일 정리나 일러 업데이트 때 즐겨찾기·폴더 지정이 사라진다.
    // Node를 쓸 수 없으면 예전처럼 localStorage만 쓴다.
    var nodeFs = null, settingsFile = null;
    try {
        nodeFs = window.cep_node.require("fs");
        var settingsDir = window.cep_node.require("path").join(window.cep_node.require("os").homedir(), ".illu-script-updater");
        nodeFs.mkdirSync(settingsDir, { recursive: true });
        settingsFile = window.cep_node.require("path").join(settingsDir, "panel-settings.json");
    } catch (e) { settingsFile = null; }
    function readSettings() {
        try {
            var all = JSON.parse(nodeFs.readFileSync(settingsFile, "utf8"));
            return all && typeof all === "object" && !Array.isArray(all) ? all : {};
        } catch (e) { return {}; }
    }
    function writeSetting(key, value) {
        if (!settingsFile) return;
        try {
            // 다른 일러 창의 패널이 쓴 값을 덮지 않도록 매번 다시 읽어 이 항목만 바꾸고, 통째로 바꿔치기한다
            var all = readSettings();
            all[key] = value;
            var tmp = settingsFile + "." + Date.now() + ".tmp";
            nodeFs.writeFileSync(tmp, JSON.stringify(all));
            nodeFs.renameSync(tmp, settingsFile);
        } catch (e) {}
    }
    // 시작할 때는 파일을 한 번만 읽는다. 저장할 때는 다른 창의 변경을 보존하려고 다시 읽는다.
    var initialSettings = settingsFile ? readSettings() : {};
    function load(key, fallback) {
        if (Object.prototype.hasOwnProperty.call(initialSettings, key)) return initialSettings[key];
        try {
            var v = localStorage.getItem("sp." + key);
            if (v === null) return fallback;
            var value = JSON.parse(v);
            writeSetting(key, value); // 예전 저장소에만 있던 값은 파일로 옮겨 둔다
            return value;
        } catch (e) { return fallback; }
    }
    function save(key, value) {
        try { localStorage.setItem("sp." + key, JSON.stringify(value)); } catch (e) {}
        writeSetting(key, value);
    }

    // 일러 쪽 함수(host.jsx)를 부르고 결과 문자열을 돌려준다
    function host(fn, arg) {
        return new Promise(function (resolve) {
            var call = fn + "(" + (arg === undefined ? "" : JSON.stringify(arg)) + ")";
            try { cep.evalScript(call, function (r) { resolve(r); }); } catch (e) { resolve("ERR:" + e); }
        });
    }

    function status(text, isError) {
        var el = $("status");
        el.textContent = text || "";
        el.className = isError ? "err" : "";
    }

    function errorText(code) {
        if (code === "ERR:nofolder") return "폴더를 찾을 수 없습니다. 폴더를 다시 지정해 주세요.";
        if (code === "ERR:nofile") return "파일이 없습니다. 새로고침해 주세요.";
        if (typeof code !== "string" || !code || code === "EvalScript error.") return "Illustrator 연결을 확인한 뒤 새로고침해 주세요.";
        return "새로고침 후 다시 시도해 주세요. " + code.replace(/^ERR:/, "");
    }

    // 파일 경로는 그대로 실행·저장한다. 검색용 문자열만 읽을 때 한 번 조합한다.
    function normalize(text) {
        return text.normalize("NFC").toLowerCase().trim();
    }
    function initials(text) {
        return text.replace(/[가-힣]/g, function (c) {
            return "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ".charAt(Math.floor((c.charCodeAt(0) - 44032) / 588));
        });
    }
    // 폴더 이름 앞의 번호("01_물리학")는 순서를 정하는 데만 쓰므로 화면에는 빼고 보여 준다
    function folderLabel(dir) {
        return dir.replace(/(^|\/)\d+_/g, "$1");
    }
    function parse(text) {
        var list = [];
        text.split(/\r?\n/).forEach(function (line) {
            var p = line.split("\t");
            if (p.length !== 4 || p[0] !== "F" || !p[1] || !p[3]) return;
            var title = p[3].normalize("NFC").replace(/\.(jsx|jsxbin|js)$/i, ""), dir = p[2].normalize("NFC");
            var key = normalize(title + "\n" + dir).replace(/[ \t]+/g, "");
            // 실행은 받은 경로 그대로 하고, 즐겨찾기·펼친 폴더는 NFC로 맞춘 이름(id·dir)으로 기억한다.
            // HFS+ 볼륨은 한글 이름을 자모 분리형(NFD)으로 돌려줘, 볼륨을 옮기면 같은 파일을 못 찾는다.
            list.push({ path: p[1], id: p[1].normalize("NFC"), dir: dir, folder: folderLabel(dir),
                title: title, key: key, initials: initials(key) });
        });
        return list;
    }

    function search(query) {
        var terms = query.split(/\s+/).map(function (word) {
            return { key: /^[ㄱ-ㅎ]+$/.test(word) ? "initials" : "key", word: word };
        });
        return S.scripts.filter(function (it) {
            return terms.every(function (term) { return it[term.key].indexOf(term.word) >= 0; });
        });
    }

    var listRequest = 0, byPath = Object.create(null), tree = null, listStars = Object.create(null);
    function setListing(text, message) {
        S.message = message;
        S.scripts = parse(text);
        byPath = Object.create(null);
        var names = Object.create(null);
        S.scripts.forEach(function (it) {
            byPath[it.id] = it;
            // 화학·문자의 '루이스 전자점식'처럼 이름이 겹치면 즐겨찾기에도 폴더가 필요하다.
            var title = normalize(it.title);
            if (names[title]) names[title].duplicate = it.duplicate = true;
            names[title] = it;
        });
        tree = buildTree(S.scripts);
        render();
    }
    function refresh() {
        var request = ++listRequest;
        syncFavs();
        $("pick").title = "스크립트 폴더 지정" + (S.root ? "\n" + S.root : "");
        if (!S.root) {
            setListing("", "폴더 지정 버튼으로 스크립트 폴더를 선택하세요.");
            return Promise.resolve();
        }
        setListing("", "스크립트를 읽고 있습니다…");
        return host("spListScripts", S.root).then(function (r) {
            if (request !== listRequest) return;
            if (typeof r !== "string" || r.indexOf("ERR:") === 0 || r === "EvalScript error.") {
                setListing("", errorText(r));
            } else {
                setListing(r, "스크립트가 없습니다. 다른 폴더를 선택하세요.");
            }
        });
    }

    function run(item) {
        if (S.busy || byPath[item.id] !== item) return;
        S.busy = true;
        status(item.title + " 실행 중…");
        host("spRun", item.path).then(function (r) {
            S.busy = false;
            if (r === "OK") status(""); else status(item.title + " 실행 실패. " + errorText(r), true);
        });
    }

    // 예전 형식(경로: true)도 읽는다.
    function favList(stored) {
        if (!stored || typeof stored !== "object") return [];
        return (Array.isArray(stored) ? stored : Object.keys(stored)).filter(function (p) {
            return typeof p === "string";
        }).map(function (p) { return p.normalize("NFC"); }).filter(function (p, i, all) { return all.indexOf(p) === i; });
    }
    // 정식판과 Beta의 패널이 같은 설정 파일을 쓴다. 바꾸기 전에 다른 창이 저장한 즐겨찾기를 먼저 받는다.
    function syncFavs() {
        var stored = settingsFile ? readSettings().favs : null;
        if (!Array.isArray(stored)) return false;
        var before = S.favOrder.join("\n");
        S.favOrder = favList(stored);
        return S.favOrder.join("\n") !== before;
    }
    function updateStar(star, item) {
        var saved = S.favOrder.indexOf(item.id) >= 0;
        star.title = saved ? "즐겨찾기 해제" : "즐겨찾기에 추가";
        star.setAttribute("aria-label", item.title + " 즐겨찾기" + (item.duplicate ? " (" + item.folder + ")" : ""));
        star.setAttribute("aria-pressed", String(saved));
    }
    function updateListStars() {
        Object.keys(listStars).forEach(function (id) { updateStar(listStars[id], byPath[id]); });
    }
    function toggleFav(item, fromFavorites) {
        var add = S.favOrder.indexOf(item.id) < 0;
        var visibleIndex = fromFavorites ? visibleFavs().indexOf(item) : -1;
        syncFavs();
        S.favOrder = S.favOrder.filter(function (id) { return id !== item.id; });
        if (add) S.favOrder.push(item.id);
        save("favs", S.favOrder);
        updateListStars();
        renderFavorites();
        if (fromFavorites) {
            var stars = $("favs").querySelectorAll(".star");
            var next = stars[Math.min(visibleIndex, stars.length - 1)];
            (next || listStars[item.id] || $("q")).focus();
        }
    }

    function visibleFavs() {
        return S.favOrder.map(function (p) { return byPath[p]; }).filter(function (it) { return it; });
    }

    // 다른 폴더에 있는 즐겨찾기는 제자리에 두고, 보이는 항목의 순서만 바꾼다.
    function moveFavorite(from, to) {
        // 다른 창에서 목록이 바뀌었으면 번호가 어긋난다. 옮기지 않고 바뀐 목록을 보여 준다.
        if (syncFavs()) { updateListStars(); renderFavorites(); return; }
        var paths = visibleFavs().map(function (it) { return it.id; });
        if (from < 0 || to < 0 || to >= paths.length || from === to) return;
        paths.splice(to, 0, paths.splice(from, 1)[0]);
        var index = 0;
        S.favOrder = S.favOrder.map(function (p) { return byPath[p] ? paths[index++] : p; });
        save("favs", S.favOrder);
        renderFavorites();
        $("favs").querySelectorAll(".gripButton")[to].focus();
    }

    function startDrag(ev, from) {
        if (ev.button !== 0) return;
        var rows = $("favs").querySelectorAll(".row"), target = from;
        if (rows.length < 2) return;
        function clearMarks() {
            rows[from].classList.remove("dragging");
            rows[target].classList.remove("drop-before", "drop-after");
        }
        function onMove(e) {
            var i = 0;
            while (i < rows.length - 1 && e.clientY >= rows[i].getBoundingClientRect().bottom) i++;
            if (target === i) return;
            clearMarks();
            target = i;
            if (target !== from) {
                rows[from].classList.add("dragging");
                rows[target].classList.add(target > from ? "drop-after" : "drop-before");
            }
        }
        function finish(e) {
            document.removeEventListener("mousemove", onMove);
            document.removeEventListener("mouseup", finish);
            window.removeEventListener("blur", finish);
            clearMarks();
            if (e.type === "mouseup" && rows[from].isConnected) moveFavorite(from, target);
        }
        document.addEventListener("mousemove", onMove);
        document.addEventListener("mouseup", finish);
        window.addEventListener("blur", finish);
    }

    // 같은 손잡이에서 드래그, 클릭 후 위·아래 버튼, 키보드 방향키를 모두 지원한다.
    function addGrip(row, item, index, total, box) {
        var grip = document.createElement("button");
        grip.className = "gripButton";
        grip.title = "끌거나 눌러서 순서 변경 (↑ ↓)";
        grip.setAttribute("aria-label", item.title + " 순서 변경" + (item.duplicate ? " (" + item.folder + ")" : ""));
        grip.setAttribute("aria-expanded", "false");
        grip.appendChild(icon("grip"));
        grip.disabled = total < 2;
        row.insertBefore(grip, row.firstChild);
        var controls = document.createElement("div");
        controls.className = "reorder";
        controls.hidden = true;
        [-1, 1].forEach(function (step) {
            var btn = document.createElement("button");
            btn.textContent = step < 0 ? "위로" : "아래로";
            btn.disabled = index + step < 0 || index + step >= total;
            btn.onclick = function () { moveFavorite(index, index + step); };
            controls.appendChild(btn);
        });
        grip.onmousedown = function (ev) { startDrag(ev, index); };
        grip.onclick = function () {
            controls.hidden = !controls.hidden;
            grip.setAttribute("aria-expanded", String(!controls.hidden));
            if (!controls.hidden) controls.querySelector("button:enabled").focus();
        };
        grip.onkeydown = function (ev) {
            if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
            ev.preventDefault();
            moveFavorite(index, index + (ev.key === "ArrowUp" ? -1 : 1));
        };
        controls.onkeydown = function (ev) {
            if (ev.key === "Escape") { grip.onclick(); grip.focus(); }
        };
        box.appendChild(controls);
    }

    function makeRow(item, showDir, depth, fav) {
        var row = document.createElement("div");
        row.className = "row";
        if (depth) row.style.paddingInlineStart = (34 + Math.min(depth, 3) * 14) + "px"; // 폴더 이름과 세로줄을 맞춘다
        var launch = document.createElement("button");
        launch.className = "launch" + (showDir ? " result" : "");
        launch.title = item.path;
        launch.setAttribute("aria-label", item.title + " 실행" + (item.dir ? " (" + item.folder + ")" : ""));
        launch.onclick = function () { run(item); };
        var name = document.createElement("span");
        name.className = "name";
        name.textContent = item.title;
        launch.appendChild(name);
        if (showDir && item.dir) {
            var dir = document.createElement("span");
            dir.className = "dir";
            dir.textContent = item.folder;
            launch.appendChild(dir);
        }
        row.appendChild(launch);
        var star = document.createElement("button");
        star.className = "star";
        star.appendChild(icon("star"));
        updateStar(star, item);
        star.onclick = function () { toggleFav(item, fav); };
        if (!fav) listStars[item.id] = star;
        row.appendChild(star);
        return row;
    }

    function renderFavorites() {
        var box = $("favs"), items = S.query ? [] : visibleFavs();
        $("favorites").hidden = !items.length;
        $("fold").setAttribute("aria-expanded", String(!S.folded));
        $("favLabel").textContent = "즐겨찾기 " + items.length;
        box.hidden = S.folded;
        box.textContent = "";
        if (S.folded) return;
        items.forEach(function (item, i) {
            var row = makeRow(item, item.duplicate, 0, true);
            box.appendChild(row);
            addGrip(row, item, i, items.length, box);
        });
    }

    function syncCollapse() {
        $("collapse").disabled = !!S.query || !tree || !tree.order.some(function (name) { return S.open[name]; });
    }

    // 처음 열 때만 하위 행을 만든다. 클릭한 버튼과 형제 폴더의 포커스·스크롤은 유지한다.
    // 폴더마다 구역으로 묶어, 스크롤해도 보고 있는 폴더의 제목 줄이 위에 남는다(panel.css의 .group).
    function appendFolder(list, node, depth) {
        var group = document.createElement("div");
        group.className = "group";
        var row = document.createElement("button");
        row.className = "row folderRow";
        row.style.paddingInlineStart = (9 + Math.min(depth, 3) * 14) + "px";
        row.title = node.path;
        row.appendChild(icon("chev"));
        row.appendChild(icon("folder"));
        var name = document.createElement("span");
        name.className = "name";
        name.textContent = folderLabel(node.name);
        row.appendChild(name);
        var n = document.createElement("span");
        n.className = "cnt";
        n.textContent = node.count;
        row.appendChild(n);
        var children = document.createElement("div"), built = false;
        function show(open) {
            row.setAttribute("aria-expanded", String(open));
            children.hidden = !open;
            if (open && !built) {
                renderNode(node, depth + 1, children);
                built = true;
            }
        }
        row.onclick = function () {
            S.open[node.path] = !S.open[node.path];
            save("open", S.open);
            show(S.open[node.path]);
            if (!S.open[node.path]) row.scrollIntoView({ block: "nearest" }); // 위에 남아 있던 제목 줄로 접은 경우
            syncCollapse();
        };
        show(!!S.open[node.path]);
        group.appendChild(row);
        group.appendChild(children);
        list.appendChild(group);
    }

    // 상대 폴더 경로("06_도형/하위")로 폴더 트리를 만든다
    function buildTree(items) {
        var root = { name: "", path: "", dirs: Object.create(null), order: [], files: [], count: 0 };
        items.forEach(function (it) {
            var node = root, path = "";
            (it.dir ? it.dir.split("/") : []).forEach(function (part) {
                path = path ? path + "/" + part : part;
                if (!node.dirs[part]) {
                    node.dirs[part] = { name: part, path: path, dirs: Object.create(null), order: [], files: [], count: 0 };
                    node.order.push(part);
                }
                node = node.dirs[part];
            });
            node.files.push(it);
        });
        (function count(n) {
            n.count = n.files.length;
            n.order.forEach(function (k) { n.count += count(n.dirs[k]); });
            return n.count;
        })(root);
        return root;
    }

    function renderNode(node, depth, list) {
        node.order.forEach(function (k) {
            appendFolder(list, node.dirs[k], depth);
        });
        node.files.forEach(function (it) { list.appendChild(makeRow(it, false, depth)); });
    }

    function emptyMessage(list, text) {
        var e = document.createElement("div");
        e.className = "empty";
        e.textContent = text;
        list.appendChild(e);
    }

    function render() {
        var list = $("list");
        list.textContent = "";
        listStars = Object.create(null);
        renderFavorites();
        syncCollapse();
        $("clear").hidden = !$("q").value;
        var items = S.query ? search(S.query) : S.scripts;
        $("count").textContent = items.length + "개";
        list.className = S.query ? "results" : "";
        if (!S.scripts.length) { emptyMessage(list, S.message); return; }
        if (S.query) {
            if (!items.length) emptyMessage(list, "검색 결과가 없습니다. 이름이나 폴더의 일부만 입력해 보세요.");
            items.forEach(function (it) { list.appendChild(makeRow(it, true, 0)); });
        } else {
            renderNode(tree, 0, list);
        }
    }

    var folderScroll = 0;
    function changeQuery() {
        var query = normalize($("q").value);
        $("clear").hidden = !$("q").value;
        if (query === S.query) return;
        if (!S.query) folderScroll = $("list").scrollTop;
        S.query = query;
        render();
        $("list").scrollTop = query ? 0 : folderScroll;
    }

    function applyTheme() {
        document.documentElement.className = S.theme;
        var t = $("theme");
        t.textContent = "";
        t.appendChild(icon(S.theme === "light" ? "moon" : "sun"));
        var label = document.createElement("span");
        label.textContent = S.theme === "light" ? "어두운 테마로 전환" : "밝은 테마로 전환";
        t.appendChild(label);
    }

    // Node runs Git in a separate process; no shell commands go through evalScript.
    var updater = null, updateBusy = false, updateReady = false, updateNoticeTimer = null;
    function updateMessage(text, detail, error, indicator, notice) {
        if (updateNoticeTimer !== null) { clearTimeout(updateNoticeTimer); updateNoticeTimer = null; }
        var button = $("updateNow");
        var label = [text, detail].filter(function (part) { return part; }).join("\n");
        var action = updateReady ? "Illustrator 종료 후 업데이트" : "업데이트 상태 확인";
        button.title = action + (label ? "\n" + label : "");
        button.setAttribute("aria-label", button.title);
        button.className = "ib" + (indicator ? " " + indicator : error ? " attention" : "");
        $("updateText").textContent = notice ? label : "";
        $("updates").hidden = !notice;
        $("updates").className = error ? "error" : "";
        $("updateNow").disabled = updateBusy;
    }
    function initUpdater() {
        if (updater) return;
        var node = window.cep_node;
        if (!node || !node.require) throw new Error("업데이트 기능을 사용하려면 Illustrator를 재시작해 패널을 다시 여세요.");
        var path = node.require("path");
        var file = node.require("url").fileURLToPath(window.location.href);
        var panelDir = path.dirname(file);
        updater = node.require(path.join(panelDir, "updater.js")).createUpdater(panelDir);
    }
    function checkUpdate(notice) {
        if (updateBusy || S.busy) return;
        updateBusy = true; updateReady = false;
        updateMessage("원격 상태 확인 중…", "", false, "", notice);
        try {
            initUpdater();
            var job = updater.readJob();
            if (job && (job.state === "waiting" || job.state === "running")) {
                updateBusy = false;
                updateMessage(job.message, "저장 확인 창을 확인하세요.", false, "attention", true);
                return;
            }
        } catch (e) {
            updateBusy = false; updateMessage(e.message, "Git 설치와 패널 연결 상태를 확인하세요.", true, "", notice); return;
        }
        var checkedRoot = S.root;
        updater.check(checkedRoot).then(function (state) {
            if (checkedRoot !== S.root) { updateBusy = false; $("updateNow").disabled = false; return; }
            updateBusy = false; updateReady = state.canUpdate;
            var messages = {
                current: "최신 버전입니다.",
                behind: "원격에 새 버전이 있습니다. 업데이트해 주세요.",
                ahead: "최신 버전입니다.",
                diverged: "로컬과 원격의 변경이 갈라져 있습니다. Git에서 먼저 정리하세요.",
                dirty: "로컬 수정 파일이 있습니다. 변경을 정리한 뒤 업데이트하세요."
            };
            var detail = "";
            var last = updater.readJob();
            var retry = last && last.state === "failed" && (state.kind === "current" || state.kind === "ahead") && !state.dirty;
            if (retry) updateReady = true;
            if (last && (last.state === "failed" || last.state === "done" && !state.behind)) {
                detail = last.message + (last.log ? "\n업데이트 로그: " + last.log : "");
            }
            updateMessage(retry ? "설치 재시도" : messages[state.kind], detail,
                retry || state.kind === "diverged" || state.kind === "dirty",
                retry || state.behind ? "attention" : "current", notice);
            if (notice && !retry && (state.kind === "current" || state.kind === "ahead")) {
                updateNoticeTimer = setTimeout(function () {
                    $("updates").hidden = true;
                    $("updateText").textContent = "";
                    updateNoticeTimer = null;
                }, 8000);
            }
        }).catch(function (e) {
            updateBusy = false; updateReady = false;
            if (checkedRoot !== S.root) { $("updateNow").disabled = false; return; }
            updateMessage("원격 상태를 확인하지 못했습니다. 연결을 확인하고 다시 시도하세요.", e.message, true, "", notice);
        });
    }
    $("updateNow").onclick = function () {
        if (updateBusy || S.busy) return;
        if (!updateReady) { checkUpdate(true); return; }
        updateBusy = true; updateReady = false;
        updateMessage("업데이트 준비 중…");
        updater.schedule(S.root).then(function (job) {
            updateBusy = false;
            updateMessage(job.message, "저장 확인 창을 확인하세요.", false, "attention", true);
            // Windows: the update worker asks Illustrator to quit. app.quit() inside this panel's own script
            // call left Illustrator and the panel waiting on each other when a document had to be saved.
            if (updater.workerQuitsApp) return;
            host("spQuitForUpdate").then(function (result) {
                if (result && result.indexOf("ERR:") === 0 || result === "EvalScript error.") {
                    updateMessage("Illustrator를 종료하지 못했습니다.", "업데이트는 잠시 후 취소됩니다. " + result, true, "attention", true);
                }
            });
        }).catch(function (e) {
            updateBusy = false;
            updateMessage("업데이트를 시작하지 못했습니다. 상태를 다시 확인하세요.", e.message, true, "", true);
        });
    };

    // 가끔 쓰는 명령은 팝오버에 이름과 함께 모아 둔다. 고르거나, 밖을 누르거나, Esc를 누르면 닫힌다.
    function showMenu(open) {
        if (!open && $("menu").contains(document.activeElement)) $("more").focus();
        $("menu").hidden = !open;
        $("more").setAttribute("aria-expanded", String(open));
    }
    $("more").onclick = function () { showMenu($("menu").hidden); };
    $("menu").onclick = function (ev) { if (ev.target !== this) showMenu(false); };
    $("menu").onkeydown = $("more").onkeydown = function (ev) { if (ev.key === "Escape") showMenu(false); };
    document.onmousedown = function (ev) {
        if (!$("menu").hidden && !$("menu").contains(ev.target) && !$("more").contains(ev.target)) showMenu(false);
    };
    window.onblur = function () { showMenu(false); };

    $("pick").onclick = function () {
        host("spPickFolder", S.root).then(function (r) {
            if (!r) return;
            if (r === "EvalScript error." || r.indexOf("ERR:") === 0) { status(errorText(r), true); return; }
            S.root = r;
            save("root", r);
            folderScroll = 0;
            status("");
            refresh();
            updateReady = false;
            updateMessage("폴더를 변경했습니다. 눌러서 업데이트 상태를 확인하세요.");
        });
    };
    $("refresh").onclick = function () { status(""); refresh(); };
    $("dismiss").onclick = function () { $("updates").hidden = true; $("updateNow").focus(); };
    $("theme").onclick = function () {
        S.theme = S.theme === "light" ? "dark" : "light";
        save("theme", S.theme);
        applyTheme();
    };
    $("fold").onclick = function () {
        S.folded = !S.folded;
        save("folded", S.folded);
        renderFavorites();
    };
    $("collapse").onclick = function () {
        S.open = Object.create(null);
        save("open", S.open);
        render();
        $("list").scrollTop = 0;
        var first = $("list").querySelector(".folderRow");
        if (first) first.focus();
    };
    $("q").oninput = changeQuery;
    $("clear").onclick = function () {
        $("q").value = "";
        changeQuery();
        $("q").focus();
    };
    $("q").onkeydown = function (ev) {
        if (ev.isComposing || ev.keyCode === 229) return;
        if (ev.key === "Escape") { ev.preventDefault(); $("clear").onclick(); }
        if (ev.key === "ArrowDown") {
            var first = $("list").querySelector(".folderRow, .launch");
            if (first) { ev.preventDefault(); first.focus(); }
        }
        if (ev.key === "Enter" && S.query && !ev.repeat) {
            var top = $("list").querySelector(".launch");
            if (top) { ev.preventDefault(); top.onclick(); }
        }
    };

    $("list").onkeydown = function (ev) {
        if (ev.isComposing || ev.keyCode === 229 || ev.altKey || ev.ctrlKey || ev.metaKey) return;
        if (ev.key === "Escape" && S.query) { ev.preventDefault(); $("clear").onclick(); return; }
        if (ev.key !== "ArrowUp" && ev.key !== "ArrowDown") return;
        var buttons = this.querySelectorAll(".folderRow, .launch");
        var i = Array.prototype.indexOf.call(buttons, ev.target);
        if (i < 0) return;
        ev.preventDefault();
        var step = ev.key === "ArrowUp" ? -1 : 1;
        // 접힌 그룹의 자식은 DOM에 남아 있으므로 건너뛴다.
        do { i += step; } while (buttons[i] && !buttons[i].offsetHeight);
        if (i < 0) $("q").focus();
        else if (buttons[i]) buttons[i].focus();
    };

    var root = load("root", "");
    S.root = typeof root === "string" ? root : "";
    S.favOrder = favList(load("favs", []));
    var open = load("open", {});
    if (open && typeof open === "object" && !Array.isArray(open)) {
        // 같은 폴더가 NFC와 NFD로 두 번 저장돼 있으면 나중 것을 쓴다
        Object.keys(open).forEach(function (p) { S.open[p.normalize("NFC")] = open[p] === true; });
    }
    S.folded = load("folded", false) === true;
    S.theme = load("theme", "dark") === "light" ? "light" : "dark";
    initialSettings = null;
    $("fold").insertBefore(icon("star"), $("favLabel"));
    $("fold").appendChild(icon("chev"));
    $("updateNow").appendChild(icon("update"));
    applyTheme();

    (S.root ? Promise.resolve("") : host("spDefaultRoot")).then(function (r) {
        if (S.root === "" && r && r !== "EvalScript error." && r.indexOf("ERR:") !== 0) {
            S.root = r;
            save("root", r);
        }
        refresh();
        checkUpdate();
    });
})();
