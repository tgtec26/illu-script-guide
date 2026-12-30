// 안내 페이지에서 빠진 JSX, 옛 경로, 중복된 상세 페이지 주소를 검출한다.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = path.resolve(__dirname, "..");
const source = fs.readFileSync(path.join(root, "docs/assets/app.js"), "utf8");
const catalog = vm.runInNewContext(source.slice(0, source.indexOf("const categoryOrder")) + "\n({ scripts, categoryColors })");
const files = [];
function walk(folder, prefix) {
    for (const entry of fs.readdirSync(folder, {withFileTypes:true})) {
        if (entry.name.startsWith(".") || entry.name.startsWith("_")) continue;
        const name = prefix + entry.name.normalize("NFC");
        if (entry.isDirectory()) walk(path.join(folder,entry.name), name + "/");
        else if (/\.jsx$/i.test(name)) files.push(name);
    }
}
walk(path.join(root, "스크립트"), "");
const listed = [], routes = new Set();
function unique(route) {
    assert.ok(!routes.has(route), "중복된 상세 주소 " + route);
    routes.add(route);
}
for (const script of catalog.scripts) {
    assert.ok(catalog.categoryColors[script.category], script.file);
    unique(script.id);
    listed.push(script.file);
    for (const tab of script.tabs || []) unique(script.id + "/" + tab.id);
}
assert.deepEqual(listed.sort(), files.sort(), "안내 목록과 실행 스크립트 경로가 다름");
console.log("PASS: JSX " + files.length + "개와 안내 경로 일치, 상세 주소 " + routes.size + "개 고유");
