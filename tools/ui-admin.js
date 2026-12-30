// 대화상자 요소 편집용 로컬 서버. 실행: node tools/ui-admin.js  →  http://127.0.0.1:5200
// 일러에서 대화상자를 열면 ui_tab_helper.jsxinc가 그 창의 요소 목록을 스크립트/00_세팅/ui_catalog/<창 제목>.json에 남긴다(이 서버는 읽기만 함).
// 여기서 고친 값은 스크립트/00_세팅/ui_overrides.json에 저장하고, 일러는 대화상자를 열 때 그것을 적용한다. 원래 값과 같은 항목은 저장하지 않는다.
// 저장은 로컬 파일만 바꾼다. 공유 게시는 별도 확인 후 커밋·푸시한다. --no-push는 게시 시 커밋까지만 한다.
// 고칠 수 있는 것: 제목·단추·체크·라디오 글자, 패널 제목, 드롭다운 항목 문구(개수·순서는 그대로), 스크롤바 최솟값·최댓값·단계, R 단추가 되돌리는 값
const http = require("http");
const fs = require("fs");
const path = require("path");
const { execFile } = require("child_process");

function createAdmin(options = {}) {
const ROOT = options.root || process.env.UI_ADMIN_ROOT || path.join(__dirname, "..");
const NO_PUSH = process.argv.includes("--no-push");
const DIR = path.join(ROOT, "스크립트", "00_세팅");
const CATALOG_DIR = path.join(DIR, "ui_catalog");
const OVERRIDES = path.join(DIR, "ui_overrides.json");
// 커밋 작성자는 Vercel 배포 정책상 고정이다 (전역 지침 참고)
const GIT_USER = ["-c", "user.name=tgtec26", "-c", "user.email=tgtec26@snu-g.ms.kr"];

function readCatalogs() {
  let files = [];
  try { files = fs.readdirSync(CATALOG_DIR).filter((f) => f.endsWith(".json")); } catch { return []; }
  const out = [];
  for (const f of files) {
    try { out.push(JSON.parse(fs.readFileSync(path.join(CATALOG_DIR, f), "utf8"))); } catch { /* 깨진 파일은 건너뜀 */ }
  }
  return out.sort((a, b) => a.dialog.localeCompare(b.dialog, "ko"));
}

// 스크립트 폴더의 .jsx를 읽어, 창 제목이 큰따옴표 글자로 들어 있는 스크립트를 그 창의 스크립트로 본다
// (예: 새 Window("dialog", "대류 순환 화살표")). 파일 이름을 바꿔도 따라가고, 하나의 창을 여러 스크립트가 쓰면 모두 적는다.
function scriptsByDialog(dialogs) {
  const root = path.join(ROOT, "스크립트");
  const texts = [];
  let folders = [];
  try { folders = fs.readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name); } catch { return new Map(); }
  for (const folder of folders) {
    let names = [];
    try { names = fs.readdirSync(path.join(root, folder)).filter((f) => f.endsWith(".jsx")); } catch { continue; }
    for (const name of names) {
      try { texts.push({ folder, name: name.normalize("NFC").replace(/\.jsx$/, ""), text: fs.readFileSync(path.join(root, folder, name), "utf8") }); } catch { /* 못 읽는 파일은 건너뜀 */ }
    }
  }
  const out = new Map();
  for (const d of dialogs) {
    const quoted = JSON.stringify(d.dialog);
    out.set(d.dialog, texts.filter((t) => t.text.includes(quoted)).map((t) => ({ folder: t.folder, name: t.name })));
  }
  return out;
}

function readOverrides() {
  try { return JSON.parse(fs.readFileSync(OVERRIDES, "utf8")); } catch { return {}; }
}

// 한 대화상자의 덮어쓰기를 통째로 바꾼다. 원래 값과 같은 항목은 빼고, 목록에 없는 id는 받지 않는다
function save(dialog, rows) {
  const catalog = readCatalogs().find((c) => c.dialog === dialog);
  if (!catalog) throw new Error("목록에 없는 대화상자입니다: " + dialog);
  const byId = new Map(catalog.controls.map((c) => [c.id, c]));
  const block = {};
  for (const r of rows) {
    const c = byId.get(r.id);
    if (!c) throw new Error("목록에 없는 요소: " + r.id);
    const o = { orig: c.orig };
    if (c.type === "scrollbar") {
      for (const k of ["min", "max", "step"]) {
        const v = Number(r[k]);
        if (!isFinite(v)) throw new Error(`${r.id}: ${k}는 숫자여야 합니다`);
        if (v !== c[k]) o[k] = v;
      }
      const lo = o.min !== undefined ? o.min : c.min, hi = o.max !== undefined ? o.max : c.max;
      if (lo >= hi) throw new Error(`${r.id}: 최솟값 < 최댓값이어야 합니다`);
      const st = o.step !== undefined ? o.step : c.step;
      if (st <= 0) throw new Error(`${r.id}: 단계 > 0이어야 합니다`);
      if (r.reset !== undefined && r.reset !== "" && r.reset !== null) {
        const v = Number(r.reset);
        if (!isFinite(v)) throw new Error(`${r.id}: 기본값은 숫자여야 합니다`);
        o.reset = v;
      }
    } else if (c.type === "dropdownlist") {
      const items = (r.items || []).map((t, i) => (typeof t === "string" ? t : c.items[i]));
      if (items.length !== c.items.length) throw new Error(`${r.id}: 항목 개수는 바꿀 수 없습니다`);
      if (items.some((t, i) => t !== c.items[i])) o.items = items;
    } else if (typeof r.text === "string" && r.text !== c.text) {
      o.text = r.text;
    }
    if (Object.keys(o).length > 1) block[r.id] = o;
  }
  const all = readOverrides();
  if (Object.keys(block).length) all[dialog] = block; else delete all[dialog];
  fs.writeFileSync(OVERRIDES, JSON.stringify(all, null, 2) + "\n", "utf8");
}

function git(args) {
  return new Promise((resolve) => {
    execFile("git", args, { cwd: ROOT, timeout: 60000 }, (err, stdout, stderr) => {
      resolve({ ok: !err, code: err ? err.code : 0, out: String(stdout).trim(), err: String(stderr).trim() });
    });
  });
}

// 저장한 덮어쓰기 파일만 커밋해서 올린다. 다른 변경은 건드리지 않는다. 한 번에 하나씩 처리한다
let queue = Promise.resolve();
function publish(dialog) {
  const run = async () => {
    const rel = path.relative(ROOT, OVERRIDES);
    const add = await git(["add", "--", rel]);
    if (!add.ok) return { committed: false, pushed: false, message: "git add 실패: " + add.err };
    const diff = await git(["diff", "--cached", "--quiet", "--", rel]);
    if (diff.ok) return { committed: false, pushed: false, message: "바뀐 내용이 없어 올리지 않았습니다." };
    const commit = await git([...GIT_USER, "commit", "-m", `UI overrides: ${dialog}`, "--", rel]);
    if (!commit.ok) return { committed: false, pushed: false, message: "커밋 실패: " + (commit.err || commit.out) };
    if (NO_PUSH) return { committed: true, pushed: false, message: "커밋했습니다 (--no-push라 올리지는 않았습니다)." };
    const push = await git(["push", "origin", "HEAD"]);
    if (!push.ok) return { committed: true, pushed: false, message: "커밋은 했지만 push에 실패했습니다. 자동 병합하지 않았습니다. 원격 충돌을 직접 확인하세요: " + push.err.slice(0, 200) };
    const head = await git(["rev-parse", "--short", "HEAD"]);
    return { committed: true, pushed: true, message: "GitHub에 올렸습니다 (" + head.out + "). 동료는 git pull로 받습니다." };
  };
  const next = queue.then(run, run);
  queue = next.catch(() => {});
  return next;
}

const PAGE = `<!doctype html><meta charset="utf-8"><title>대화상자 편집</title>
<style>
body{font:14px system-ui;margin:20px;word-break:keep-all;background:#3b3b3b;color:#e4e4e4;color-scheme:dark}
select,input,button{font:inherit;background:#2b2b2b;color:#eee;border:1px solid #777;border-radius:3px}
table{border-collapse:collapse;margin:6px 0 14px}
td,th{border:.4px solid #777;padding:3px 8px;text-align:left;vertical-align:middle}
th{background:#1f5f69;color:#fff;border-color:#1f5f69;font-weight:600}
.t{width:230px}.n{width:70px}#q{width:130px}.c{background:#5c5330}.d{color:#a0a0a0}
.w{background:#4d4631;border:1px solid #8c7b3c;padding:8px 12px;margin:10px 0;max-width:900px}
.r{background:#4d3535;border-color:#8c5555}
code{background:#2b2b2b;padding:0 4px;border-radius:3px}
h3{color:#fff;margin:0 0 8px;padding-bottom:6px;border-bottom:2px solid #2f7f8a}
#save,#save2{background:#2f7f8a;color:#fff;border-color:#4aa0ab;font-weight:600}#save:hover,#save2:hover{background:#38909c}
input:focus,select:focus,button:focus-visible{outline:2px solid #4aa0ab;outline-offset:0}
#msg,#msg2{color:#fff;margin-left:6px}
button{padding:5px 14px;margin-right:8px;background:#5a5a5a;cursor:pointer}button:hover{background:#6a6a6a}
</style>
<h3>대화상자 편집</h3>
<div class="w r"><b>저장은 이 컴퓨터에만 반영됩니다. 공유 게시를 누르면 GitHub에 올라갑니다</b> (<code>git pull</code> 뒤). 되돌리려면 이 화면에서 다시 고치거나 <code>git revert</code> 하세요.</div>
<div class="w">제목·단추 글자를 바꿔도 스크립트가 글자로 항목을 구분하는 경우엔 동작이 달라질 수 있습니다. 슬라이더는 범위만 바뀌고, 입력칸이 받는 값의 한계(스크립트 안의 상수)는 그대로입니다.
기본값은 R 단추를 눌렀을 때 되돌아가는 값입니다(비우면 원래대로). 일러에서 대화상자를 처음 열어 보면 그 창이 이 목록에 나타납니다.</div>
<input id="q" type="search" placeholder="스크립트 검색" aria-label="스크립트 검색" autocomplete="off"> <select id="dlg"></select> <button id="save">저장</button><button id="clear">이 대화상자 되돌리기</button><button id="publish">공유 게시</button><span id="msg"></span><pre id="preview"></pre>
<div id="who" class="d" style="margin:8px 0 2px"></div>
<div id="body"></div>
<div><button id="save2">저장</button><button id="clear2">이 대화상자 되돌리기</button><span id="msg2"></span></div>
<script>
let data = null, cur = null;
const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
async function load() {
  data = await (await fetch("/api")).json();
  if (!data.dialogs.length) { document.getElementById("body").textContent = "목록이 없습니다. 일러에서 대화상자를 한 번 열었다 닫은 뒤 새로고침하세요."; return; }
  if (cur && data.dialogs.some((d) => d.dialog === cur.dialog)) show(cur.dialog); else cur = null;
  fill();
}
// 검색어가 들어간 대화상자만 목록에 남긴다 (띄어쓰기·대소문자 무시). 보고 있던 창이 목록에 남으면 그대로 두고, 빠지면 첫 결과를 연다
const norm = (s) => s.toLowerCase().replace(/\\s/g, "");
function fill() {
  const sel = document.getElementById("dlg");
  const q = norm(document.getElementById("q").value);
  const list = data.dialogs.filter((d) => norm(label(d)).includes(q));
  sel.style.minWidth = sel.offsetWidth + "px"; // 결과가 줄어도 목록 칸이 좁아져 단추가 밀리지 않게
  sel.textContent = "";
  for (const d of list) { const o = document.createElement("option"); o.value = d.dialog; o.textContent = label(d); sel.appendChild(o); }
  if (!list.length) { sel.add(new Option("검색 결과 없음", "")); return; }
  if (list.includes(cur)) sel.value = cur.dialog; else show(sel.value);
}
// 목록에는 "스크립트 이름  (창 제목)"으로 보인다 (스크립트 메뉴에서 보이는 이름으로 찾기 쉽게)
function label(d) {
  if (!d.scripts.length) return d.dialog + "  (스크립트 없음)";
  const names = d.scripts.map((s) => s.name).join(", ");
  return names === d.dialog ? names : names + "  (" + d.dialog + ")";
}
function show(name) {
  cur = data.dialogs.find((d) => d.dialog === name);
  document.getElementById("who").innerHTML = cur.scripts.length
    ? "스크립트: " + cur.scripts.map((s) => "<code>" + esc(s.folder + "/" + s.name + ".jsx") + "</code>").join(" ") + " · 창 제목: <code>" + esc(cur.dialog) + "</code>"
    : "이 창을 여는 스크립트를 찾지 못했습니다. 지금은 없는 옛 창일 수 있습니다. 창 제목: <code>" + esc(cur.dialog) + "</code>";
  const ov = data.overrides[name] || {};
  let html = "", last = null, open = false;
  for (const c of cur.controls) {
    const o = ov[c.id] || {};
    if (c.panel !== last) { if (open) html += "</table>"; last = c.panel; html += "<table><tr><th colspan=5>" + esc(c.panel || "(패널 밖)") + "</table><table>"; open = true; }
    let cell;
    if (c.type === "scrollbar") {
      cell = "<td>" + esc(c.label || "슬라이더") + "<td>최소 <input class=n data-k=min value='" + (o.min ?? c.min) + "'><td>최대 <input class=n data-k=max value='" + (o.max ?? c.max) + "'>" +
        "<td>단계 <input class=n data-k=step value='" + (o.step ?? c.step) + "'><td>기본값(R) <input class=n data-k=reset value='" + (o.reset ?? "") + "' placeholder='그대로'> <span class=d>열 때 " + c.value + "</span>";
    } else if (c.type === "dropdownlist") {
      cell = "<td>드롭다운<td colspan=4>" + c.items.map((t, i) => "<input class=t data-i=" + i + " value='" + esc((o.items || c.items)[i]) + "'>").join(" ");
    } else {
      cell = "<td class=d>" + c.type + "<td colspan=4><input class=t data-k=text value='" + esc(o.text ?? c.text) + "'>";
    }
    html += "<tr data-id='" + c.id + "'>" + cell + "</tr>";
  }
  document.getElementById("body").innerHTML = html + (open ? "</table>" : "");
}
function collect() {
  return [...document.querySelectorAll("tr[data-id]")].map((tr) => {
    const c = cur.controls.find((x) => x.id === tr.dataset.id);
    const r = { id: c.id };
    if (c.type === "scrollbar") tr.querySelectorAll("input").forEach((i) => (r[i.dataset.k] = i.value));
    else if (c.type === "dropdownlist") r.items = [...tr.querySelectorAll("input")].map((i) => i.value);
    else r.text = tr.querySelector("input").value;
    return r;
  });
}
async function post(rows) {
  const r = await fetch("/api", { method: "POST", body: JSON.stringify({ dialog: cur.dialog, rows }) });
  const msgs = [document.getElementById("msg"), document.getElementById("msg2")];
  const say = (t) => msgs.forEach((m) => (m.textContent = t));
  say("로컬 저장 중…");
  if (!r.ok) { say(await r.text()); return; }
  const j = await r.json();
  say("저장했습니다. " + j.message + " 일러에서 대화상자를 다시 열면 반영됩니다.");
  await load();
}
document.getElementById("dlg").onchange = (e) => show(e.target.value);
document.getElementById("q").oninput = fill;
for (const id of ["save", "save2"]) document.getElementById(id).onclick = () => post(collect());
for (const id of ["clear", "clear2"]) document.getElementById(id).onclick = () => post([]);
document.getElementById("publish").onclick = async () => {
  const preview = await (await fetch("/api/status")).json();
  document.getElementById("preview").textContent = preview.diff || preview.status || "변경 없음";
  if (!preview.ok) { alert(preview.message); return; }
  if (!confirm("위 변경을 커밋하고 GitHub에 공유 게시합니다. 동료가 git pull하면 적용되며 연결된 배포가 실행될 수 있습니다. 계속할까요?")) return;
  const response = await fetch("/api/publish", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: "publish", dialog: cur.dialog }) });
  const result = await response.json();
  document.getElementById("msg").textContent = result.message;
};
load();
</script>`;

const publishAction = options.publish || publish;
const statusAction = options.status || (async () => {
  const rel = path.relative(ROOT, OVERRIDES);
  const status = await git(["status", "--short", "--", rel]);
  const diff = await git(["diff", "HEAD", "--", rel]);
  return { ok: status.ok && diff.ok, status: status.out, diff: diff.out, validation: "자동 검증 미실행", message: status.err || diff.err };
});
// 다른 웹 페이지가 이 서버로 저장·게시(커밋·푸시) 요청을 보내지 못하게, 이 서버의 화면에서 온 요청만 받는다
function fromThisPage(req) {
  const host = req.headers.host || "";
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return false;
  return !req.headers.origin || req.headers.origin === "http://" + host;
}
return function handler(req, res) {
  try {
    if (!fromThisPage(req)) { res.writeHead(403); return res.end(JSON.stringify({ message: "이 서버의 화면에서만 사용할 수 있습니다." })); }
    if (req.method === "GET" && req.url === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" }); res.end(PAGE);
    } else if (req.method === "GET" && req.url === "/api/status") {
      statusAction().then((result) => { res.setHeader("content-type", "application/json; charset=utf-8"); res.end(JSON.stringify(result)); }).catch((e) => { res.writeHead(500); res.end(JSON.stringify({ message: e.message })); });
    } else if (req.url === "/api/publish") {
      if (req.method !== "POST") { res.writeHead(405, { Allow: "POST" }); return res.end(); }
      let body = "";
      req.on("data", (c) => body += c);
      req.on("end", async () => {
        try {
          const j = JSON.parse(body);
          if (j.confirm !== "publish") { res.writeHead(400); return res.end(JSON.stringify({ message: "명시적 게시 확인이 필요합니다." })); }
          const result = await publishAction(j.dialog || "관리자 변경");
          res.setHeader("content-type", "application/json; charset=utf-8"); res.end(JSON.stringify(result));
        } catch (e) { res.writeHead(400); res.end(JSON.stringify({ message: e.message })); }
      });
    } else if (req.method === "GET" && req.url === "/api") {
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      const dialogs = readCatalogs();
      const scripts = scriptsByDialog(dialogs);
      for (const d of dialogs) d.scripts = scripts.get(d.dialog) || [];
      // 일러 스크립트 메뉴 순서(폴더, 스크립트 이름)로 늘어놓고, 스크립트를 못 찾은 창(옛 목록)은 맨 뒤에 둔다
      const key = (d) => (d.scripts.length ? d.scripts[0].folder + "/" + d.scripts[0].name : "") + "|" + d.dialog;
      dialogs.sort((a, b) => (a.scripts.length ? 0 : 1) - (b.scripts.length ? 0 : 1) || key(a).localeCompare(key(b), "ko"));
      res.end(JSON.stringify({ dialogs, overrides: readOverrides() }));
    } else if (req.method === "POST" && req.url === "/api") {
      let body = "";
      req.on("data", (c) => (body += c));
      req.on("end", () => {
        let j;
        try { j = JSON.parse(body); save(j.dialog, j.rows); }
        catch (e) { res.writeHead(400, { "content-type": "text/plain; charset=utf-8" }); res.end(String(e.message)); return; }
        res.writeHead(200, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify({ saved: true, committed: false, pushed: false, message: "로컬 파일에만 저장했습니다." }));
      });
    } else { res.writeHead(404); res.end(); }
  } catch (e) { res.writeHead(500); res.end(String(e.message)); }
};
}
module.exports = { createAdmin };
if (require.main === module) {
  const port = Number(process.env.UI_ADMIN_PORT) || 5200;
  http.createServer(createAdmin()).listen(port, "127.0.0.1", () => console.log(`대화상자 편집: http://127.0.0.1:${port}`));
}
