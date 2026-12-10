// 옵션 영역 스크롤 (ui_tab_helper.jsxinc의 bindPageScroll, 2026-12-10).
// 겹쳐 쌓은 탭 페이지(stack)를 높이를 제한한 틀로 쓰고, 넘치는 페이지를 틀 안에서 위아래로 옮긴다.
// 일러 2027(Mac)에서 잰 ScriptUI 동작을 흉내 낸 레이아웃으로 확인한다:
//   - 틀(holder)은 maximumSize.height에서 잘리고, 그 안의 페이지는 원래 높이 그대로 남는다(넘친 부분은 가려진다)
//   - 레이아웃을 다시 잡으면 페이지의 location이 [0, 0]으로 돌아간다
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync('스크립트/00_세팅/ui_tab_helper.jsxinc', 'utf8');
const graphFile = fs.readdirSync('스크립트/06_도형').find(n => n.normalize('NFC') === '그래프·표.jsx');
const graph = fs.readFileSync('스크립트/06_도형/' + graphFile, 'utf8');

const CHROME = 68;   // 탭 줄 + 확인 줄 + 창 여백 (창 높이 − 틀 높이)

function load(screens, fsName) {
  const ctx = { $: { global: {}, screens }, File: { fs: fsName || 'Macintosh' }, app: { preferences: {
    getStringPreference() { throw Error('missing'); }, setStringPreference() {} } } };
  vm.createContext(ctx);
  vm.runInContext(source, ctx);
  return ctx;
}

function control(type, text, parent) {
  const c = { type, text, parent, children: [], visible: true, enabled: true, margins: [0, 0, 0, 0], spacing: 4,
    minimumSize: { width: 0, height: 0 }, maximumSize: { width: 2950, height: 1870 },
    preferredSize: { width: -1, height: -1 }, size: { width: 300, height: 22 }, location: { x: 0, y: 0 },
    listeners: {}, addEventListener(k, f) { (this.listeners[k] = this.listeners[k] || []).push(f); },
    add(kind, bounds, value) { return control(kind, typeof value === 'string' ? value : '', this); } };
  if (parent) parent.children.push(c);
  return c;
}

// 탭 둘(긴 탭, 짧은 탭)짜리 창. natural[i]가 탭 i의 원래 높이다
function makeDialog(ctx, natural) {
  const win = control('dialog', '스크롤 시험');
  const bar = control('group', '', win);
  const radios = [control('radiobutton', '긴 탭', bar), control('radiobutton', '짧은 탭', bar)];
  const holder = control('group', '', win);
  holder.orientation = 'stack';
  const pages = natural.map(() => { const p = control('group', '', holder); p.orientation = 'column'; return p; });
  const panel = control('panel', '옵션', pages[0]);
  const rows = [];
  for (let i = 0; i < 30; i++) {
    const row = control('group', '', panel);
    row.orientation = 'row';
    row.location = { x: 8, y: 14 + i * 28 };
    control('statictext', '줄', row);
    const input = control('edittext', String(i), row);
    input.location = { x: 60, y: 0 };
    rows.push({ row, input });
  }
  control('group', '', control('panel', '다른 옵션', pages[1]));
  pages[1].visible = false;
  const footer = control('group', '', win);
  control('button', '확인', footer).onClick = function() {};
  let layouts = 0;
  win.layout = { layout() {
    layouts++;
    const shown = pages.findIndex(p => p.visible);
    pages.forEach((p, i) => {
      p.size = { width: 300 + p.margins[2], height: Math.min(natural[i], p.maximumSize.height) };
      p.location = { x: 0, y: 0 };
    });
    holder.size = { width: pages[shown].size.width, height: Math.min(pages[shown].size.height, holder.maximumSize.height) };
    win.size = { width: holder.size.width + 16, height: holder.size.height + CHROME };
  } };
  function select(index) { return function() { pages.forEach((p, i) => { p.visible = i === index; }); }; }
  radios[0].onClick = select(0);
  radios[1].onClick = select(1);
  return { win, holder, pages, rows, radios, natural, layouts: () => layouts };
}

const RETINA_800 = [{ left: 0, top: 27, right: 640, bottom: 385, primary: true }, { left: -640, top: 40, right: 0, bottom: 385, primary: false }];

// ---- 창 높이 한계 ----
// 일러 2027 Mac의 $.screens는 쓸 수 있는 화면 영역을 절반 값으로 준다(1280×800 화면 → 0,27,640,385). 두 배로 읽고 제목 줄만큼 뺀다
assert.equal(load(RETINA_800).pageScrollWindowLimit(), (385 - 27) * 2 - 60, '화면이 작으면 화면에 맞춘다');
assert.equal(load([{ left: 0, top: 27, right: 960, bottom: 525, primary: true }]).pageScrollWindowLimit(), 900, '화면이 커도 900까지 (1단 배치 규칙의 창 높이)');
assert.equal(load([{ left: 0, top: 0, right: 1280, bottom: 680, primary: true }], 'Windows').pageScrollWindowLimit(), 620, 'Windows는 읽은 값 그대로');
assert.equal(load(undefined).pageScrollWindowLimit(), 900, '화면을 못 읽으면 900');
assert.equal(load([{ left: 0, top: 0, right: 10, bottom: 20, primary: true }]).pageScrollWindowLimit(), 900, '말이 안 되는 값은 버린다');

// ---- 넘치는 탭: 틀을 제한하고 스크롤바를 보인다 ----
{
  const ctx = load(RETINA_800);
  ctx.$.global.__noCompact = true;
  const limit = ctx.pageScrollWindowLimit();   // 656
  const view = limit - CHROME;
  const d = makeDialog(ctx, [1000, 200]);
  const order = d.holder.children.slice();
  ctx.bindPageScroll(d.win, d.holder);
  assert.equal(d.pages[0].maximumSize.height, 20000, '페이지는 화면보다 길어도 잘리지 않게 최대 높이를 푼다');
  ctx.bindTabOrder(d.win);
  const state = d.win.__pageScroll;
  assert.deepEqual(d.holder.children.slice(0, order.length), order, '기존 페이지의 순번(요소 편집 경로·접기 저장 키) 유지');
  assert.equal(d.holder.children.length, order.length + 1, '스크롤바는 맨 끝에 하나만 단다');
  assert.equal(state.bar.type, 'scrollbar');
  d.win.onShow();
  assert.equal(d.holder.maximumSize.height, view, '틀 높이 = 창 한계 − 탭 줄·확인 줄');
  assert.equal(d.win.size.height, limit, '창은 한계 높이에 멈춘다');
  assert.equal(d.pages[0].size.height, 1000, '페이지는 원래 높이');
  assert.equal(state.host.visible, true, '넘치면 스크롤바를 보인다');
  assert.equal(state.bar.maxvalue, 1000 - view, '스크롤 범위 = 넘친 높이');
  assert.equal(d.pages[0].margins[2], 20, '스크롤바 자리만큼 페이지 오른쪽을 비운다');
  assert.equal(d.pages[0].location.y, 0);

  // 스크롤바를 움직이면 페이지가 올라간다
  state.bar.value = 150.4;
  state.bar.onChanging();
  assert.equal(d.pages[0].location.y, -150);
  state.bar.value = 5000;
  state.bar.onChanging();
  assert.equal(d.pages[0].location.y, -(1000 - view), '끝을 넘지 않는다');
  state.bar.value = 150;
  state.bar.onChanging();

  // 레이아웃을 다시 잡아도(패널 접기 등) 보던 자리를 지킨다
  ctx.resizeFoldDialog(d.win);
  assert.equal(d.pages[0].location.y, -150, '다시 잡은 뒤 위치 복원');
  assert.equal(state.bar.value, 150);

  // 탭 키로 화면 밖 입력칸에 가면 그 칸이 보이는 데까지 따라간다
  const below = d.rows[29].input;   // 페이지 안 y = 14 + 29×28 = 826
  below.listeners.focus.forEach(f => f());
  const y = -d.pages[0].location.y;
  assert.ok(826 >= y && 826 + 22 <= y + view, '아래쪽 입력칸이 틀 안에 들어온다: ' + y);
  const above = d.rows[0].input;
  above.listeners.focus.forEach(f => f());
  assert.equal(d.pages[0].location.y, 0, '위쪽 입력칸으로 돌아오면 맨 위');
  const before = d.pages[0].location.y;
  d.rows[3].input.listeners.focus.forEach(f => f());
  assert.equal(d.pages[0].location.y, before, '이미 보이는 칸은 움직이지 않는다');

  // 짧은 탭으로 바꾸면 스크롤바·오른쪽 자리가 사라지고, 돌아오면 보던 자리 그대로
  state.bar.value = 200;
  state.bar.onChanging();
  d.radios[1].value = true;
  d.radios[1].onClick();
  assert.equal(state.host.visible, false, '넘치지 않으면 스크롤바를 숨긴다');
  assert.equal(d.pages[1].margins[2], 0);
  assert.equal(d.pages[1].location.y, 0);
  assert.equal(d.win.size.height, 200 + CHROME, '짧은 탭은 원래 높이');
  d.radios[0].onClick();
  assert.equal(state.host.visible, true);
  assert.equal(d.pages[0].location.y, -200, '탭마다 보던 자리를 기억한다');
  assert.equal(state.host.maximumSize.height, 1870, '숨겼다 보인 스크롤바 자리의 높이 제약 복원');

  // 패널을 접어 넘치지 않게 되면 스크롤이 풀린다
  d.natural[0] = 300;
  ctx.resizeFoldDialog(d.win);
  assert.equal(state.host.visible, false);
  assert.equal(d.pages[0].margins[2], 0, '오른쪽 자리 되돌림');
  assert.equal(d.pages[0].location.y, 0);
  assert.equal(d.win.size.height, 300 + CHROME);
}

// ---- 창이 뜨기 전에도 틀을 어림값으로 제한한다 (ScriptUI가 화면보다 긴 창을 화면 밖에 놓지 않게) ----
{
  const ctx = load(RETINA_800);
  ctx.$.global.__noCompact = true;
  const d = makeDialog(ctx, [1000, 200]);
  ctx.bindPageScroll(d.win, d.holder);
  const early = d.holder.maximumSize.height;
  assert.ok(early < ctx.pageScrollWindowLimit() && early > ctx.pageScrollWindowLimit() - 120, '뜨기 전 틀 높이 ≈ 창 한계 − 탭 줄·확인 줄: ' + early);
}

// ---- 화면 밖으로 나간 창은 메뉴 막대 아래로 올린다 (Mac) ----
// 일러를 켠 뒤 화면 구성이 바뀌면 ScriptUI가 예전 화면 기준으로 자리를 잡는다. 2026-12-10: 틀이 y 69~773에 놓여 확인 줄이 독(746)에 걸렸다
function placed(fsName, x, y, before) {
  const ctx = load(RETINA_800, fsName);
  ctx.$.global.__noCompact = true;
  const d = makeDialog(ctx, [1000, 200]);
  let at = { x, y };
  Object.defineProperty(d.win, 'location', { get() { return at; }, set(v) { at = Array.isArray(v) ? { x: v[0], y: v[1] } : v; } });
  Object.defineProperty(d.win, 'frameBounds', { get() {
    return { left: at.x, top: at.y - 28, right: at.x + d.win.size.width, bottom: at.y + d.win.size.height };
  } });
  ctx.bindPageScroll(d.win, d.holder);
  ctx.bindTabOrder(d.win);
  if (before) before(ctx, d);
  d.win.onShow();
  d.win.dialog = d;
  return d.win;
}
{
  const usable = (385 - 27) * 2;   // 716
  let win = placed('Macintosh', 762, 97);
  assert.equal(win.frameBounds.top, 44, '아래가 화면 밖이면 메뉴 막대 아래로 올린다');
  assert.ok(win.frameBounds.bottom <= 24 + usable, '올린 뒤에는 독 위에 들어온다: ' + win.frameBounds.bottom);
  assert.equal(win.location.x, 762, '가로 자리는 그대로');
  win = placed('Macintosh', 400, -30);
  assert.equal(win.frameBounds.top, 44, '위가 화면 밖이어도 올린다');
  win = placed('Macintosh', 500, 60);
  assert.equal(win.location.y, 60, '화면 안에 있으면 옮기지 않는다');
  win = placed('Macintosh', -900, 400);
  assert.equal(win.location.y, 400, '다른 화면에 있는 창은 건드리지 않는다');
  win = placed('Macintosh', 500, 900);
  assert.equal(win.location.y, 900, '주 화면 아래쪽 화면에 있는 창은 건드리지 않는다');
  win = placed('Windows', 762, 400);
  assert.equal(win.location.y, 400, 'Windows는 화면 좌표를 재지 않아 옮기지 않는다');

  // 짧은 탭으로 뜬 창은 그대로 두고, 긴 탭으로 바꿔 아래로 넘치면 그때 올린다
  win = placed('Macintosh', 500, 300, (ctx, d) => { d.pages[0].visible = false; d.pages[1].visible = true; });
  assert.equal(win.location.y, 300, '짧은 탭은 화면 안에 있다');
  win.dialog.radios[0].onClick();
  assert.equal(win.size.height, (385 - 27) * 2 - 60);
  assert.equal(win.frameBounds.top, 44, '탭을 바꿔 넘치면 올린다');

  // 창이 뜨기 전에는 자리를 건드리지 않는다 (ScriptUI의 자동 배치를 막지 않게)
  let early = null;
  win = placed('Macintosh', 400, -30, (ctx, d) => { ctx.resizeFoldDialog(d.win); early = d.win.location.y; });
  assert.equal(early, -30, '뜨기 전의 재배치는 창을 옮기지 않는다');
}

// ---- 넘치지 않는 창은 그대로 ----
{
  const ctx = load(RETINA_800);
  ctx.$.global.__noCompact = true;
  const d = makeDialog(ctx, [400, 200]);
  ctx.bindPageScroll(d.win, d.holder);
  ctx.bindTabOrder(d.win);
  d.win.onShow();
  assert.equal(d.win.__pageScroll.host.visible, false);
  assert.equal(d.win.size.height, 400 + CHROME);
  assert.equal(d.pages[0].margins[2], 0);
}

// ---- bindPageScroll을 부르지 않은 창은 예전과 같다 ----
{
  const ctx = load(RETINA_800);
  ctx.$.global.__noCompact = true;
  const d = makeDialog(ctx, [1000, 200]);
  const count = d.holder.children.length;
  ctx.bindTabOrder(d.win);
  d.win.onShow();
  assert.equal(d.holder.children.length, count, '스크롤바를 달지 않는다');
  assert.equal(d.win.size.height, 1000 + CHROME);
  assert.equal(d.holder.maximumSize.height, 1870);
}

// ---- 스크롤바는 요소 목록(대화상자 요소 편집)에 들어가지 않는다 ----
{
  const ctx = load(RETINA_800);
  const d = makeDialog(ctx, [1000, 200]);
  ctx.bindPageScroll(d.win, d.holder);
  const listed = [];
  const collect = ctx.uiCollect;
  ctx.uiCatalogAndOverrides = function(win) { collect(win, '', '', listed); };
  ctx.bindTabOrder(d.win);
  assert.ok(listed.length > 0);
  assert.ok(!listed.some(e => e.type === 'scrollbar'), '세로 스크롤바는 목록을 만든 뒤에 단다');
}

// ---- 스크롤하는 창은 줄 사이를 넓힌다 (높이 여유가 생기므로) ----
{
  const ctx = load(RETINA_800);
  const plain = makeDialog(ctx, [400, 200]);
  ctx.bindTabOrder(plain.win);
  assert.equal(plain.pages[0].children[0].spacing, 1, '보통 창은 줄 사이 1');
  const roomy = makeDialog(ctx, [400, 200]);
  ctx.bindPageScroll(roomy.win, roomy.holder);
  ctx.bindTabOrder(roomy.win);
  assert.equal(roomy.pages[0].children[0].spacing, ctx.COMPACT_ROOMY_GAP, '스크롤하는 창은 패널 안 줄 사이를 넓힌다');
  assert.equal(roomy.pages[0].spacing, ctx.COMPACT_ROOMY_GAP, '패널 사이도 넓힌다');
  assert.ok(ctx.COMPACT_ROOMY_GAP >= 4 && ctx.COMPACT_ROOMY_GAP <= 10);
  const later = makeDialog(ctx, [400, 200]);
  ctx.bindTabOrder(later.win);
  assert.equal(later.pages[0].children[0].spacing, 1, '다음 창에 넓은 간격이 남지 않는다');
}

// ---- 그래프·표는 bindTabOrder 전에 스크롤을 건다 ----
const scrollCall = graph.indexOf('bindPageScroll(win, holder)');
assert.ok(scrollCall > 0, '그래프·표.jsx가 bindPageScroll을 부른다');
assert.ok(scrollCall < graph.indexOf('bindTabOrder(win);'), 'bindTabOrder보다 먼저 불러야 줄 간격·스크롤바가 맞게 들어간다');
assert.ok(/typeof bindPageScroll === "function"/.test(graph), '헬퍼가 없어도 스크립트는 동작한다');
require('./es3-lint.js')(source, 'ui_tab_helper.jsxinc');

console.log('page scroll ok');
