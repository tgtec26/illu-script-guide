# Working Preferences

> 새 세션·다른 기기에서 시작하면 먼저 `HANDOFF.md`(이어갈 작업·확정된 규칙·다음 작업)를 읽는다.

## Lightweight Illustrator Script Workflow

For contained Adobe Illustrator JSX requests, default to direct implementation in the current checkout.

- Do not create design documents, implementation plans, worktrees, or subagents unless the user explicitly asks for them or the change affects a shared contract with material risk.
- Treat requests such as `바로 구현`, `진행해`, and `마무리` as authorization to implement without approval loops.
- Make reasonable UI and geometry assumptions from existing repository patterns; state only material assumptions in the final handoff.
- Verify with focused safety tests, JSX syntax check, and `git diff --check`. Broaden tests only when a failure or shared behavior requires it.
- Commit automatically when a unit of work is done and its tests pass. Push automatically only after the script was actually run in Illustrator and the PNG checked (Node tests alone are not enough); ask first if Illustrator verification was not possible, or if the change touches `setup-*`/`UPDATE.md`/shared `.jsxinc` files or deletes/renames scripts colleagues use (they receive pushes via `git pull`). Report what was pushed in one line.
- `스크립트/` is mirrored into Illustrator's scripts folder, so edits reach Illustrator immediately. Never copy scripts or ask whether to copy them.
- `완성 그림 삽입.jsx`에 추가하는 그림은 Mac·Windows에서 함께 쓰도록 `스크립트/09_삽입/완성 그림/`에 넣고 스크립트와 함께 공개 저장소에 커밋·푸시한다(2026-12-13 사용자 승인).
- Keep progress updates short. Do not pause for process-only choices.

## Script File Names (2026-10-10)

스크립트 파일 이름은 **한글**이고 `Object_`·`Text_` 같은 접두사가 없다(폴더가 분류를 맡는다). 옛 이름과 새 이름은 `docs/script-rename-table.md`에 있다.

- 새 스크립트는 대화상자 제목과 같거나 가까운 한글 이름으로 짓는다(예: `대류.jsx`). 폴더 안에서 겹치면 안 되고 `/ : * ? " < > |`는 쓰지 않는다. 이름은 NFC로 둔다.
- **저장 키(`PREF_KEY`)는 이름을 따라 바꾸지 않는다.** 옛 스크립트의 키는 옛 영문 이름 그대로다(`Object_MeterScale/settings` 등). 바꾸면 저장된 옵션이 사라진다. 새 스크립트는 영문 키를 따로 짓는다(예: `ObjectSphere/settings`).
- 홈페이지 `docs/assets/app.js`의 `file`은 새 파일명, `id`와 탭 `id`는 영문 그대로다.
- 파일을 더하거나 이름을 바꾸면 일러에 한 줄짜리 로더를 다시 등록해야 한다: `./setup-mac.command`(설치된 정식판·Beta 모두 등록; `ILLUSTRATOR_APP_DIR`를 지정하면 해당 앱만).
- 한글 이름은 일러(`$.evalFile`)와 헬퍼 로드가 된다고 베타 Mac에서 확인했다. Windows에서는 아직 확인하지 않았다.
- JSX 실행 검증은 2027 정식판에서 CEP MCP(`snug-illustrator`의 `illustrator_execute_script`)나, Mac이면 직접 `osascript`로 한다(2026-11-17 CEP로 돌아감, 2026-12-10 osascript 허용. 아래 "Verifying in Illustrator" 문단 참고). 옛 osascript 기반 MCP의 경로 제한 때문에 AppleScript 기반 MCP로 우회하지 않는다(직접 `osascript`는 아래 "Verifying in Illustrator"의 실행 규칙을 지킨다).

## Dialog Option Persistence (required)

Any script with a dialog must remember the options from the last run and preselect them next time. Apply this to every new script and to any existing script whose dialog gains options.

- Store with `app.preferences.setStringPreference(PREF_KEY, ...)` and read back with `getStringPreference`. No settings files.
- `PREF_KEY` is `"<ScriptName>/settings"` (e.g. `"ObjectSphere/settings"`).
- Serialize as a `|`-joined string starting with a version tag: `["v1", countA, countB, angle].join("|")`. Bump the tag whenever the field layout changes; on load, ignore any value whose tag or field count does not match, so an old string falls back to defaults instead of corrupting the dialog.
- Save on confirm only. Cancel must not overwrite the stored options.
- Validate every restored value against the same range the dialog enforces before applying it.
- Wrap reads and writes in `try/catch`; a preference failure must never block the script.

Reference implementations: `스크립트/06_도형/원 입체.jsx`(구 탭), `스크립트/06_도형/그래프·표.jsx`(축 눈금 탭), `스크립트/02_화학/입자 모형.jsx`(원자 탭).

## Movable Preview (required)

옵션을 조절해서 결과를 최종 결정하는 다이얼로그는 예외 없이 미리보기를 가진다. 체크박스 하나짜리 모달도 마찬가지다.

- 다이얼로그를 여는 즉시 미리보기를 그리고, 옵션이 바뀔 때마다 다시 그린다. 확인을 눌러야 결과를 볼 수 있는 다이얼로그는 만들지 않는다.
- `미리보기` 체크박스를 두어 끌 수 있게 한다. 끄면 미리보기를 지우고 원본을 원래 상태로 되돌린다.
- **미리보기는 반드시 옮길 수 있어야 한다.** 작업 대부분이 트레이싱이라, 밑그림과 겹쳐 놓고 맞춰봐야 위치를 정할 수 있다. `위치` 패널에 `가로`·`세로`(mm) 행을 넣는다.
- 위치 이동은 도형을 다시 만들지 않고 미리보기 그룹만 `translate()`로 옮긴다. 다시 만들면 느리고, 액션을 쓰는 스크립트는 눈에 띄게 끊긴다.
- 취소하거나 창을 닫으면 미리보기를 모두 지우고 원본을 되돌린다. 확인을 누르면 미리보기가 그대로 결과가 된다.
- 이동값도 다이얼로그 옵션이므로 Dialog Option Persistence 규칙대로 저장한다.
- **위치 행의 한 단계는 0.5로 통일한다(2026-12-10).** `bindTabOrder`가 부르는 `unifyPositionStep`(`ui_tab_helper.jsxinc`)이 `위치` 패널의 가로·세로 행 가운데 0.5보다 잘게 만든 행의 `stepdelta`를 0.5로 올린다(더 큰 단계는 그대로). `rowStep`이 스크롤바의 단계를 읽으므로 입력창에 친 값도 0.5 단위로 맞춰진다. 테스트는 `tests/check-position-step.js`.

Reference implementations: `스크립트/03_생명과학/가계도.jsx`(`bindPositionRow`), `스크립트/06_도형/영역 중괄호.jsx`.

## Dialog Layout (required)

- **새 Illustrator 스크립트의 단일 선택 옵션(2026-11-29)**: 새로 만드는 스크립트에서 선택지가 4개 이하이면 라디오 버튼, 6개 이상이면 드롭다운을 사용한다. 정확히 5개는 사용자 기준이 아직 정해지지 않았다. 이 규칙 때문에 기존 스크립트를 소급 변경하지 않는다. 해안선 지구본의 지름 라디오 버튼과 중심 지역 드롭다운은 별도로 요청받아 적용한 기존 사례다.
- 라디오 버튼을 적용할 때는 항목 수뿐 아니라 같은 줄의 다른 컨트롤과 패널 너비도 확인한다. 긴 이름 때문에 패널이 과도하게 넓어진다면 원래 이름과 짧은 후보를 사용자에게 제시하고 답변을 받은 뒤 이름을 바꾼다. 사용자 답변 전에는 임의로 축약·말줄임하지 않는다.

일러스트레이터 패널처럼 **1단**으로 쌓는다. 패널을 좌우로 나란히 두지 않는다.

- 창 높이는 `win.layout.layout(true)` 뒤 `win.size.height` 기준 900 이하. 넘으면 체크박스를 한 행에 2~3개씩 묶거나 설명문을 `helpTip`으로 옮겨 줄인다. 그래도 넘는 경우에만 2단 유지(현재 `가계도.jsx` 하나).
- **옵션 영역 스크롤(2026-12-10, `그래프·표.jsx`에 처음 적용)**: 겹쳐 쌓은 탭 페이지(stack 그룹)를 쓰는 창은 `bindTabOrder(win)` **앞에** `if (typeof bindPageScroll === "function") bindPageScroll(win, holder);`를 부르면, 창이 높이 한계를 넘는 탭에서 페이지만 세로로 스크롤된다. 탭 줄과 미리보기·확인·취소 줄은 늘 보인다. 구현은 `ui_tab_helper.jsxinc`의 "옵션 영역 스크롤" 절이다.
  - 높이 한계(`pageScrollWindowLimit`)는 주 화면에서 쓸 수 있는 높이에서 60(제목 줄 28 + 위아래 여유)을 뺀 값과 900 중 작은 값이다. 넘치지 않는 탭은 예전과 똑같이 뜬다. 창이 뜨기 전에도 holder를 어림값으로 제한해 둔다(ScriptUI가 화면보다 긴 원래 높이로 창 자리를 잡지 않게).
  - 창 틀(`frameBounds`)이 주 화면의 쓸 수 있는 영역을 위나 아래로 벗어나면 메뉴 막대 아래(틀 위쪽 y 44)로 올린다(`keepPageScrollOnScreen`, Mac만, 창이 뜬 뒤와 탭 전환·접기 뒤). ScriptUI는 일러를 켠 뒤 화면 구성이 바뀌면 예전 화면 기준으로 창을 놓고(2026-12-10: 1280×800 화면에서 틀이 y 69~773, 독은 746부터), 짧은 탭에서 긴 탭으로 가면 창이 아래로만 자라기 때문이다. 다른 화면에 있는 창과 Windows는 건드리지 않는다.
  - 이 창은 높이를 줄일 필요가 없어 다이어트가 세로 줄 사이·패널 사이를 6으로 **넓힌다**(`COMPACT_ROOMY_GAP`). 줄 높이 22와 가로 간격은 그대로다.
  - 원리: ScriptUI에는 스크롤되는 패널이 없다. holder의 `maximumSize.height`를 제한하면 holder만 잘리고 그 안의 페이지는 원래 높이로 남으며 넘친 부분은 가려진다. 페이지의 `location.y`를 옮기면 스크롤이다. 페이지의 `maximumSize.height` 기본값은 화면 크기라 풀어 줘야 화면보다 긴 페이지의 아래가 잘리지 않는다(2026-12-10 일러 2027 Mac 시험 창에서 확인).
  - 세로 스크롤바는 holder의 **맨 끝 자식**으로, 요소 목록(`uiCatalogAndOverrides`)을 만든 뒤에 단다. 그래서 요소 경로(`ui_overrides.json`)·접기 저장 키가 바뀌지 않고 UI 관리 목록에도 나오지 않는다. 옵션을 새 그룹으로 감싸는 방식은 경로가 전부 밀리므로 쓰지 않는다.
  - 레이아웃을 다시 잡으면(패널 접기, 탭 전환) 페이지가 맨 위로 돌아가므로 `resizeFoldDialog`가 끝에서 보던 자리로 되돌린다. 자리는 탭마다 기억한다. 스크립트가 직접 `win.layout.layout(true)`를 부르면 되돌려지지 않으니 그 뒤에 `resizeFoldDialog(win)`을 부른다.
  - 탭 키로 화면 밖 입력칸에 가면 그 칸이 보이는 데까지 따라간다(입력칸의 `focus` 이벤트). 마우스 휠은 ScriptUI가 받지 못해 스크롤바를 끌거나 화살표를 눌러야 한다.
  - `$.screens`는 일러 2027 Mac에서 메뉴 막대·독을 뺀 영역을 **절반 값**으로 준다(1280×800 화면 → `0,27,640,385`). 그래서 Mac은 두 배로 읽는다. 절반이 아닌 환경에서는 화면보다 크게 읽혀 900으로 떨어진다(예전과 같은 높이). Windows 값은 아직 재지 않았다.
  - 검증용으로 `$.global.__noPageScroll = true`면 끈다. 테스트는 `tests/check-page-scroll.js`.
- 체크박스·버튼 격자(원소 기호, 정렬 위치 등)는 1단 규칙과 무관하다.
- 숫자 조절 행은 예외 없이 `라벨 | 입력창 | 스크롤바` 순서다(`등각 투상도 상자.jsx`가 기준). 라벨에는 단위·콜론을 붙이지 않는다(2026-10-09 변경: 단위는 마우스를 올리면 뜨는 툴팁). 별도 단위 텍스트도 두지 않는다. 숫자 입력창은 기본 4자·46px이고 부호·소수·큰 범위가 필요한 칸만 해당 범위의 값을 표시할 만큼 늘린다. 가장 넓은 숫자 칸에 맞춰 다른 칸까지 늘리지 않는다. 스크롤바 폭은 118px. 입력창 왼쪽 라벨은 공백을 0.5자로 계산해 6자 이하로 줄인다(패널 제목·독립 체크박스는 제외). 원래 문구는 툴팁에 남기고 `00_세팅/ui_label_aliases.json`에서 짧은 이름을 관리한다. UI 관리 카탈로그·덮어쓰기를 적용한 뒤 축약해 기존 `orig`·경로는 유지한다. 전체 점검은 `python3 tools/audit-input-labels.py`.
- 대화상자 다이어트는 `ui_tab_helper.jsxinc`의 `compactDialog`가 `bindTabOrder(win)` 안에서 한다: 라벨의 `(단위)`·콜론 제거(툴팁으로), 스크롤바 폭 118 이하, 라벨 칸을 글자 폭에 맞춤, 창·패널 여백과 간격 축소, 확인·취소 폭 64 고정·오른쪽 정렬. 그래서 새 스크립트는 예전 방식(`크기 (mm):`, 196)으로 써도 창은 줄어들지만, 처음부터 위 기준으로 쓰는 게 좋다. 줄이기만 하고 늘리지는 않는다. 끄려면 `$.global.__noCompact = true`(검증용).
- 좌우 여백 맞추기(2026-10-14): 창 폭은 가장 넓은 줄(겹쳐 쌓은 탭 페이지는 가장 넓은 페이지)이 정해서 좁은 줄은 오른쪽이 빈다. 그래서 `bindTabOrder`가 부르는 `stretchRowsOnShow`가 창이 뜬 뒤 숫자 행의 스크롤바, 폭 200 이상으로 지정한 입력칸·안내문, 아래 줄의 가운데 빈칸(`alignment` fill인 빈 그룹)을 패널 안쪽 오른쪽 끝까지 늘린다. 창 폭은 바꾸지 않고, 가로로 나란히 놓인 줄은 건드리지 않는다. 첫 칸이 체크박스인 숫자 행도 숫자 행으로 보아 라벨 칸·`(단위)` 정리·R 정렬을 같이 한다. ScriptUI는 레이아웃이 한 번 잡히면 `preferredSize`로 늘어나지 않으므로 `maximumSize` → `minimumSize` 순서로 건다(최소폭이 최대폭에 잘린다). 패널은 margins보다 오른쪽을 조금 더 남기므로(Mac 4pt) 패널을 채우는 높이 0 그룹으로 잰다. 이 그룹은 첫 패널에만 있어 그 탭이 숨으면 폭이 0이라 잴 수 없으므로, 보일 때 잰 값을 기억해 쓴다(2026-12-10. 전에는 0으로 보아 첫 탭이 아닌 탭에서 창이 4pt 넓어지고 확인·취소가 찌그러졌다).
- 스크롤바 오른쪽에는 예외 없이 `R` 버튼(폭 34, `helpTip` "처음 값으로 되돌리기")을 둬 그 행을 처음 값으로 되돌린다. 처음 값은 **저장값을 복원하기 전의 값**이라, `readSettings`/`applySettings` 호출 직전에 따로 잡아 둔다(`전자기 유도.jsx`의 `DEFAULTS`). 클릭은 입력창에 같은 숫자를 친 것과 같은 `commit` 경로를 탄다. 선택한 개체에서 계산되는 값은 계산식을 복원 전 값으로 재현하고, 재현할 수 없으면 `R`을 만들지 않는다. 입력창·스크롤바를 끄고 켜는 코드는 `R`도 같이 처리한다. `0` 버튼은 쓰지 않는다.
- **제목이 있는 모든 옵션 패널은 접을 수 있다(2026-10-16).** `bindTabOrder(win)`이 `bindPanelFolds(win)`을 불러 제목 줄 오른쪽에 삼각형 아이콘을 그린다(펼침 ▼ / 접힘 ▶). 제목 줄을 클릭하면 전환되고 별도 버튼 행은 없다. 입력칸이 없어 `bindTabOrder`를 쓰지 않는 창도 헬퍼를 읽고 `show()` 직전에 `bindPanelFolds(win)`을 부른다. 접힌 상태는 `app.preferences`의 `Fold/Auto/<창 제목>/<요소 경로>`에 즉시 저장한다. 기존 `makeCollapsiblePanel(parent, 제목, 기본으로 접힘, 저장키)` 호출·`Fold/<키>`·body 구조·UI 덮어쓰기 경로는 유지한다. 접으면 자식의 표시·높이 제약을 보관하고 패널 높이를 22로 줄이며, 펼치면 복원한다. 탭 없는 창의 폭은 유지한다. 탭이 있는 창은 현재 탭의 내용에 맞춰 가로·세로를 함께 다시 계산한다. 겹쳐 쌓은 페이지(`stack`)와 기본 `tabbedpanel` 모두 현재 탭만 높이에 포함한다. 숨긴 페이지는 높이를 0으로, 자손의 너비도 0으로 제한하고 선택하면 원래 제약·실제 컨트롤 크기를 복원한다. 드롭다운의 ListItem은 크기 저장에서 제외한다. 0폭에서 복원된 macOS 스크롤바는 visible을 잠깐 껐다 켜 다시 그린다. 탭 전환 직후에도 창·하단 버튼 위치를 다시 계산한다. 최초 접기 상태는 기존 `onShow`가 비활성 탭을 숨기기 전에 적용해야 자식 표시 상태가 올바르게 복원된다. 패널의 `onDraw`는 바꾸지 않는다. Illustrator에서 내부 그룹의 라벨·체크박스·스크롤바가 사라지므로 기본 렌더링을 유지하고 제목 문자열 오른쪽에 삼각형을 붙인다. 검증용으로 `$.global.__noPanelFolds = true`면 끈다.
- 드물게 쓰는 패널은 **쓰는 값이 없을 때만** 접어 둔다(2026-12-11, `그래프·표.jsx`): 저장값을 되살린 뒤 `panel.__foldDefault = <쓰는 값이 없다>`를 준다(축 탭 `축 생략`, 표 탭 `행 높이`·`열 너비`, 원 탭 `입체`). 사용자가 직접 접거나 편 상태가 저장돼 있으면 그쪽이 이긴다. 패널을 새로 끼워 넣어 순번이 밀릴 때는 `__foldKey`를 직접 줘서 예전 순번에 저장된 상태를 물려받지 않게 한다. `위치` 패널과 내용 입력칸이 있는 패널은 접어 두지 않는다.
- 같은 종류의 값을 축마다 되풀이하는 곳은 **표처럼** 한 줄에 묶는다(2026-12-11, `그래프·표.jsx` 축 탭 `눈금`: 머리줄 + 축마다 한 줄, 칸은 눈금 수·시작값·간격·축–숫자·보조선). 고르는 값이 몇 개뿐이면 라디오 줄 대신 드롭다운을 쓴다. 드롭다운은 코드로 `selection`을 넣어도 `onChange`가 불리므로 저장값을 되살린 뒤에 핸들러를 건다.
- **대화상자 요소 편집(2026-10-09)**: `ui_tab_helper.jsxinc`의 `uiCatalogAndOverrides`가 `bindTabOrder(win)` 안에서 창 안의 요소(패널 제목, 라벨, 체크·라디오·단추 글자, 드롭다운 항목, 스크롤바 범위·단계)를 훑어 `00_세팅/ui_catalog/<창 제목>.json`에 목록을 남기고(gitignore), `00_세팅/ui_overrides.json`의 덮어쓰기를 적용한다. `node tools/ui-admin.js`(http://127.0.0.1:5200)에서 제목·슬라이더 최솟값·최댓값·단계·R 단추 기본값·드롭다운 항목 문구를 고치고, 저장하면 `ui_overrides.json`만 커밋해 GitHub에 올린다(작성자 tgtec26, `--no-push`면 커밋까지만; 동료는 `git pull`로 받는다). 예전 `range-admin`(slider_ranges.json)은 이 서버로 합쳤다. 요소는 창에서 시작하는 children 순번 경로로 가리키므로, 대화상자를 만들 때 요소의 생성 순서를 바꾸면 기존 덮어쓰기는 `orig`가 어긋나 적용되지 않는다. 그래서 `bindTabOrder(win)`을 부르는 스크립트(97개 중 87개)는 모두 편집 대상이다. 창 제목(`new Window(…, 제목)`)이 목록의 이름이므로 바꾸면 새 목록이 생긴다.
- 슬라이더 대신 `scrollbar`를 쓴다. 양끝 ‹ › 화살표가 내장되어 있어 ◀▶ 버튼을 따로 만들지 않는다. `stepdelta`에 한 단계 값(0.1, 0.5, 10 등 소수도 됨), `jumpdelta`에 트랙 클릭 이동량(보통 step × 10)을 준다. 화살표·트랙 클릭·드래그 모두 `onChanging`을 부르므로 값 반영은 `onChanging`에 건다(`onChange`도 같이 걸면 마지막 값 확정용).
- 입력창에서 엔터를 쳐도 실행되지 않도록 `win.defaultElement = null`로 기본 버튼을 없앤다.
- 탭 순서는 생성 순서라 입력창 다음이 스크롤바로 간다. 입력창이 있는 다이얼로그는 파일 맨 위(메모 조각 앞)에 아래 로더를 넣고, `win.show()` 직전에 `if (typeof bindTabOrder === "function") bindTabOrder(win);`를 부른다. 헬퍼(`스크립트/00_세팅/ui_tab_helper.jsxinc`)가 창 안의 모든 edittext를 모아 탭·Shift+탭이 켜진 입력창끼리만 오가게 한다. 스크립트마다 탭 핸들러를 따로 만들지 않는다.

```jsx
// 입력창 사이 탭 이동 (00_세팅/ui_tab_helper.jsxinc). 파일이 없어도 스크립트는 동작한다
try { $.evalFile(new File(new File($.fileName).parent.parent.fsName + "/00_세팅/ui_tab_helper.jsxinc")); } catch (e) {}
```
- 글자 크기는 바꾸지 않는다. `graphics.font`를 바꿔도 일러는 화면에 반영하지 않는다(2026-12-10 일러 2027 31.0 Mac 재확인: 라벨·체크박스·라디오·버튼·입력창·드롭다운·패널 제목 모두 무시, `measureString`에 넘긴 글꼴도 무시). 라벨(statictext)만은 `onDraw`에서 `drawString`에 글꼴을 넘겨 직접 그리면 크기가 바뀐다. `그래프·표`에 9pt로 시안을 만들어 봤으나 체크박스·라디오·패널 제목은 11pt 그대로라 크기가 섞이고 창 크기도 줄지 않아 쓰지 않기로 했다(사용자 결정).

## Optional Frame Selection (required)

원·사각형을 틀(크기·가운데)로만 쓰는 스크립트는 선택이 비어 있어도 실행된다. 사용자의 그림을 가공하는 스크립트(열린 패스, 직선, 임의 모양, 글자)는 해당하지 않는다.

- 선택이 비면 알림 없이 마지막에 쓴 틀 크기, 없으면 기본 크기로 지금 보고 있는 화면 가운데에 그린다. 선택 없는 실행에서는 저장된 `위치` 이동값을 적용하지 않고 가로·세로 0으로 시작한다. 취소하면 저장값은 유지하고 확인할 때만 0 또는 이번에 조절한 값을 저장한다.
- 선택이 비어 있지 않은데 맞지 않으면(원이 아닌 타원, 사각형 둘 등) 이유를 알리고 끝낸다.
- 틀 크기는 `PREF_KEY + "/frame"` 키에 `v1|너비mm|높이mm`(원은 지름을 둘 다에)로 저장한다. 확인할 때만, 틀이 실제 선택에서 왔을 때만 저장한다. 기존 설정 문자열 형식은 건드리지 않는다.
- **시작 자리는 보고 있는 화면 가운데다(2026-12-11 사용자 결정, 그 전 2026-10-04~12-10에는 활성 대지 가운데).** 화면을 다른 곳에 옮겨 둔 채 실행하면 미리보기가 보이지 않았다(별 내부 구조). 공통 헬퍼의 `getScriptStartCenter(doc)`는 `doc.activeView.centerPoint`를 돌려주고, 헬퍼를 쓰지 않는 스크립트도 `doc.activeView.centerPoint`를 쓴다. 활성 대지를 읽는 곳은 위치 범위를 대지 크기로 잡는 세계지도·해안선 지구본과 대지를 다루는 도구뿐이다(`tests/check-unselected-origin.js`가 검사). `bindTabOrder`가 선택 없는 실행의 위치 행을 0으로 초기화하며 미리보기가 선택을 바꾸기 전의 상태로 판단한다.
- 원본을 숨기거나 지우거나 되살리는 코드는 원본이 `null`이어도 안전해야 한다. 기본 크기는 상수 하나(`DEFAULT_FRAME_MM`)로 둔다.
- 참고 구현: `스크립트/03_생명과학/방형구.jsx`, `스크립트/03_생명과학/사람의 핵형.jsx`.

## Last-Script Memo (required)

Every runnable `.jsx` under `스크립트/` records its own path so `스크립트/12_기타/마지막 실행 반복.jsx`(F4)가 그 스크립트를 다시 실행할 수 있다. 새 스크립트를 만들면 파일 맨 위(단, `#target`/`#include` 지시문 뒤)에 아래 조각을 그대로 넣는다. `마지막 실행 반복.jsx` 자신만 예외다.

```jsx
// 마지막 실행 스크립트 기록 → 12_기타/마지막 실행 반복.jsx(F4)가 다시 실행
try {
    var __memo = new File(Folder.temp + "/illu_last_script.txt");
    __memo.encoding = "UTF-8";
    __memo.open("w");
    __memo.write($.fileName);
    __memo.close();
} catch (e) {}
```

## Stroke Properties Missing From the DOM

Arrowheads and dash corner alignment are not exposed on `PathItem`, but they can still be set from a script: write a temporary `.aia` action, then `app.loadAction` → `app.doScript` → `app.unloadAction`. This is verified working, not a workaround to avoid.

Parameter keys for the `ai_plugin_setStroke` event (integer form of the four-character OSType):

| Key | OSType | Meaning |
| --- | --- | --- |
| 2003072104 | `wdth` | stroke width (unit real, unit `592476268` = pt) |
| 1634231345 / 1634231346 | `ahd1` / `ahd2` | start / end arrowhead name |
| 1634951985 / 1634951986 | `asc1` / `asc2` | start / end arrowhead scale % |
| 1634230636 | `ahal` | arrowhead alignment |
| 1684104298 | `dadj` | align dashes to corners and path ends |
| 1667330094 / 1785686382 / 1634494318 | `cap.` / `join` / `algn` | cap, join, stroke alignment |
| 1684825454 / 1836344690 | `dlen` / `mter` | dash length, miter limit |

- Strings in an action file are UTF-8 bytes written as uppercase hex, and the declared length is the **byte** count, not the character count.
- Arrowhead names and the `/name` of enumerated parameters follow the Illustrator UI language. Keep them in one named constant per script so another language only needs that constant changed (Korean build: `화살표 1` = `ED9994EC82B4ED919C2031`, 11 bytes).
- Wrap the whole action call in `try/catch` so the artwork survives a failure, and always unload the action set and delete the temporary file afterwards.
- Reference implementations: `스크립트/06_도형/그래프·표.jsx` (축 눈금 탭의 `applyAxisArrowheads`), `스크립트/06_도형/Object_setdash_align_helper.jsxinc`. To find more keys, parse `스크립트/00_세팅/cjhaction_261022.aia` — it holds real recorded values.

## Expand and Pathfinder Must Go Through the Installed Action Set

`app.executeMenuCommand` does not work for expand or pathfinder operations here. Verified failing on stroked paths: `outline`, `OffsetPath v22`, `Expand3`, and `Live Pathfinder Add` — each runs without error and changes nothing. Rebuilding the recorded `ai_plugin_expand` event as a temporary `.aia` fails the same way, so this is not the arrowhead pattern above.

What works is calling the actions `setup.jsx` installs from `스크립트/00_세팅/cjhaction_261022.aia`:

```javascript
app.doScript("확장", "최종훈");        // Object > Expand  (ai_plugin_expand + 그룹 풀기)
app.doScript("도형 합치기", "최종훈");  // Pathfinder Unite (ai_plugin_pathfinder, 추가)
```

- `expandStyle` (Object > Expand Appearance) is the one exception: the menu command works, so keep using it.
- `executeMenuCommand("ungroup")` is unreliable on nested groups: with the inner groups selected it worked on a 3-cell test but dissolved the *outer* cell groups on the real periodic table. Ungroup by script instead — move each path out bottom-most first so stacking order is kept, then remove the empty group (`flattenShapes` in `스크립트/02_화학/주기율표.jsx`):

```javascript
while (shape.pathItems.length > 0) {
    shape.pathItems[shape.pathItems.length - 1].move(shape, ElementPlacement.PLACEAFTER);
}
shape.remove();
```
- Wrap each call in `try/catch` and tell the user to re-run setup if the action set is missing.
- Do the whole chain one object at a time. Expanding several objects together leaves the selection as a flat list of all the pieces, and the later merge then has nothing meaningful to work on.
- Other useful actions in the same set: `선 두께 0.3`, `0.3 화살촉 넣기`, `화살표 확장`. Decode `cjhaction_261022.aia` (UTF-8 hex) to see the full list.
- Reference implementation: `스크립트/03_생명과학/세포분열.jsx` (세포 주기 탭의 `outlineArrows`, `applyExpandAction`).

When a step-by-step diagnosis is needed, put the stage limit constant at the **top** of the IIFE, not next to the function it guards — a `var` declared after the dialog code runs too late to take effect, and the resulting tests silently exercise the full pipeline.

## Gradient Angle Must Be Read Back, Not Set

`GradientColor.angle` and `GradientColor.matrix` are ignored when a script assigns a fill (verified on Illustrator 2026: angle 0/30/-45/90 and rotation matrices all render the same). Illustrator stamps its last-used gradient angle (Gradient panel state, a previous `rotate()`, etc.) onto every new fill, so `path.rotate(angle, ...)` alone gives a different result on every run.

Read the stamped angle back and rotate only by the difference:

```javascript
path.fillColor = gradientColor;
path.rotate(angle - path.fillColor.angle, false, false, true, false, Transformation.CENTER);
```

- Rotating the whole shape and rotating it back leaves hairlines between adjoining faces; rotate the fill only.
- Assigning `gradientStops[i].color` re-renders every object using that gradient on the next `app.redraw()`, even with the same value. Write stop colors only when they change.
- Reference implementation: `스크립트/02_화학/주기율표.jsx` (`applyGradientFill`, `tintBevelGradients`).

## Preview Performance

One DOM call costs 0.1-0.25 ms and `app.redraw()` over a few hundred gradient paths costs ~50 ms, so a preview that rewrites every path on each slider tick lags. Measured on 주기율표: 150-280 ms per tick before, ~60 ms after.

- Draw one prototype per distinct shape and `duplicate(target, ElementPlacement.PLACEATEND).translate(dx, dy)` the rest (3 calls per copy). Keeping the shape in its own subgroup lets text frames stay while the shape is swapped.
- Use `pathItems.roundedRectangle()` / `rectangle()` instead of writing anchors and handles point by point (1 call vs 30+).
- Read a group's parts into a name → item map in one pass instead of scanning by name for each part. Re-read after `add`/`move`/`remove`; references can go stale.
- Skip work when the value did not change (gradient tint, text size, path geometry). Cache the last drawn key per object.
- Benchmark in Illustrator (2027 through the CEP MCP's `illustrator_execute_script`): copy the script, replace `win.show()` with a short option sweep timed by `new Date().getTime()` (not `$.hiresTimer`), run it through whatever JSX-capable tool the session has, and compare PNG exports. Split cases into short calls; do not use AppleScript-based MCP runners (direct `osascript` is fine under the rules in "Verifying in Illustrator").

## Tabbed Script Bundles

관련 스크립트는 한 창의 탭으로 묶는다(`3D.jsx`, `입자 모형.jsx`, `결정 구조.jsx`, `DNA 모형.jsx`, `역학.jsx`, `그래프·표.jsx`, `반복 배열.jsx`). 두 가지 구조가 있다.

- 옵션을 공유하는 묶음(3D 라인·입자 모형·결정 구조): 공용 상태·패널은 IIFE 최상위, 탭별 상태·행·기하는 `makeXEngine()` 클로저 안. 엔진 인터페이스는 파일 머리 주석에 있다.
- 서로 다른 다이얼로그를 그대로 담는 묶음(DNA 모형·역학·그래프·표·반복 배열): 원본 스크립트 본문이 `addRows(page)` 안에 그대로 들어가고, 창·푸터·show 부분만 `api.setPreview/updatePreview/clearPreview/commit` 훅으로 바뀐다. 각 탭의 저장 키(`PREF_KEY`)는 원래 것을 그대로 쓴다. 선택이 맞지 않는 탭은 `addRows`가 안내문을 돌려주고 호스트가 탭을 끈다.
- 탭 줄(`tabbedpanel`)은 탭 수만큼 폭을 차지해 창이 넓어진다(5개면 약 500, 11개면 1000 넘게). 2026-10-09부터 새 묶음은 `tabbedpanel` 대신 선택 줄 + 겹쳐 쌓은 페이지를 쓴다: 탭 선택 줄은 라디오 버튼이 기본이고, 라디오 줄이 너무 넓을 때만 드롭다운(판정은 `ui_tab_helper.jsxinc`의 `tabSelectorNeedsDropdown(labels)`, 글자 수로 600px 넘는지 어림, 2026-10-16), 페이지는 `stack` 그룹에 쌓고 레이아웃을 잡은 뒤 선택되지 않은 페이지를 숨긴다(`역학.jsx`, `공통수학.jsx` 참고). 기존 묶음은 `tools/tabs-to-selector.py`로 호스트 틀이 같은 것만 변환했다.
- ScriptUI `tabbedpanel.selection`(Tab)에는 `index`가 없다. 제목(`text`)을 라벨과 비교해 찾는다.
- Node 테스트는 스코프를 평탄화해 공통 함수가 엔진 상수를 쓰는 오류를 못 잡는다. 통합 뒤에는 일러에서 탭마다 미리보기를 그려 확인한다.
- **창을 줄일 때 `layout()`을 미리 부르지 말 것**: 한 번 레이아웃이 잡히면 ScriptUI가 늘어난 크기를 `preferredSize`로 굳혀서 이후에 줄여도 창이 줄지 않는다(2026-10-09 측정: 탭 호스트가 먼저 레이아웃을 잡아 `compactDialog`가 스크롤바·버튼을 줄이지 못함). 선택되지 않은 페이지는 `win.onShow`에서 숨긴다. 크기를 줄이는 속성은 `preferredSize`와 `maximumSize`를 함께 건다.
- 안내 홈페이지도 같은 구조다. 묶음을 만들거나 탭을 더하면 `docs/assets/app.js`의 그 항목에 `tabs`(필요하면 묶음 공통 옵션 `shared`, 선택 조건 `requires`)를 맞춘다. 목록 → 묶음 안내(`#script/<id>`) → 탭 세부(`#script/<id>/<탭id>`) 세 단계로 그려지고, 탭 이름(`name`)은 스크립트의 탭 라벨과 같게 둔다. 어드민의 세부 설명·이미지는 탭까지 따로 저장하므로(`content.json`의 `details["<id>/<탭id>"]`) 탭 `id`는 바꾸지 않는다.

## Verifying in Illustrator Without Freezing It (required)

**2026-12-27 변경(사용자): CEP MCP를 `snug-illustrator`(https://github.com/tgtec26/snug-illustrator-mcp)로 바꿨다.** Windows 기기에서는 이전 `illustrator-cep`·`illustrator-run`의 등록과 폴더를 삭제했다. Mac의 구성은 이때 확인하지 않았으니 등록된 이름을 먼저 확인하고, `illustrator-cep`만 있으면 그것을 그대로 쓴다. 도구 이름(`illustrator_*`)과 아래 사용 규칙은 같다. 아래 기록에 나오는 `illustrator-cep`·MCP Control은 바뀌기 전 이름이다. 새 패널은 Windows 2027 정식판(31.0.0)에서 연결과 상태 조회까지 확인했고, 그리기·PNG 내보내기는 아직 시험하지 않았다.

**2026-12-10 변경(사용자): Mac에서는 직접 `osascript`(`do javascript`)도 CEP와 나란히 기본으로 쓴다.** 예전에는 프리징이 잦아 금지했지만 지금은 무리 없이 된다는 사용자의 판단이다. CEP가 연결되지 않을 때까지 기다릴 필요가 없다. 두 판이 함께 켜져 있으면 CEP는 한 판에만 붙으니(`illustrator_connection_status`의 `version`으로 확인) 다른 판은 osascript로 확인한다. 아래 osascript 실행 규칙 1~6은 그대로 지킨다.

**2026-11-17 변경(사용자): CEP MCP(`illustrator-cep`)로 돌아간다. 검증 대상은 2027 정식판, 연결은 CEP가 우선이다.** 네이티브 MCP에는 JSX 실행 도구가 없어 실행 검증을 못 하기 때문이다. CEP 패널 manifest는 `ILST [25.0,99.9]`라 2027에서도 열리고, 2026-11-17 Windows 2027 정식판(31.0.0)에서 패널 자동 연결 → 새 문서 1.9초 → 원·한글 글자 JSX 0.19초 → PNG 0.23초 → 시험 문서 닫기까지 정상 확인했다. Mac의 2027 + CEP는 아직 확인하지 않았다. 아래 불릿의 CEP 사용법(`illustrator_*` 도구, MCP Control 패널, 짧은 실행·결과 조회·PNG 분리)은 다시 유효하고, "2026"을 "2027"로 읽는다. 네이티브 `illustrator` MCP는 문서 조회·내보내기 보조용이다. 아래 2026-11-10 문단은 바뀌기 전의 기록이다.

(옛 기록) 2026-11-10 변경(사용자): **Illustrator 2026과 CEP MCP(`illustrator-cep`)는 더 쓰지 않는다. 앞으로 검증 대상은 2027 Beta 하나이고, 연결은 Beta가 제공하는 네이티브 MCP(`illustrator`, `http://localhost:18412/v1/mcp`)다.** 2026-10-14의 "CEP 직접 연결 우선"과 "2027 Beta는 기본 대상에서 제외"(새 문서 생성 실패, 2026-10-18에 해결됨)는 폐기됐다. 아래 불릿 중 `illustrator-cep`·MCP Control 패널·8081/8083·`illustrator_*` 도구를 말하는 것은 폐기된 CEP 경로의 기록이다. 짧게 나눠 실행, 테스트 문서 재사용, 모달·액션 자동 검증 금지, 복사본 훅 같은 일반 규칙은 연결 방식과 상관없이 그대로 유효하다. CLI-Anything도 CEP 서버를 쓰는 도구라 같이 폐기된다.

네이티브 `illustrator` MCP는 사용자 설정(user scope)에 등록돼 있고 Bearer 토큰이 필요하다. 토큰이 만료되면 `AUTH_HEADER_REJECTED`(401)로 연결되지 않는다(2026-11-10 Mac Studio: 서버는 18412에서 응답했지만 `~/.claude.json`의 토큰이 만료돼 도구 목록을 못 봤다). 토큰 재발급과 갱신은 사용자만 할 수 있으니 401이면 CEP를 되살리지 말고 재발급을 부탁한다. 열린 모달 대화상자가 있으면 문서 조회가 막힌다. 2026-10-18·10-28 확인 기준 이 MCP에는 임의 JSX를 실행하는 도구가 없어 문서 조회·미리보기·내보내기에만 쓴다. 토큰을 새로 받은 뒤 도구 목록을 다시 확인하고 JSX 실행 도구가 생겼으면 이 문단을 고친다. 없을 때 Mac의 실행 검증은 CEP나 아래 실행 규칙을 지킨 osascript `do javascript`로 한다.

- **직접 `osascript` 실행 규칙(2026-12-10 사용자 결정으로 "기본 금지, 조건부 허용"을 풂).** `tools/illu-probe.sh`, `illustrator-run` 등 내부에서 AppleScript/`do javascript`를 사용하는 MCP는 여전히 실행·조회·PNG 검증에 쓰지 않는다. 직접 `osascript`로 JSX를 돌릴 때는 다음을 모두 지킨다(2026-11-10 시험에서 어긴 곳마다 일러가 응답하지 않았다).
  1. 앱은 경로로 지정한다: 정식판 `/Applications/Adobe Illustrator 2027/Adobe Illustrator.app`, 베타 `/Applications/Adobe Illustrator (Beta)/Adobe Illustrator.app`(앱 이름·번들 ID만 쓰면 -1728). 실행 직전에 `open -a`로 맨 앞에 둔다. 일러가 뒤에 있으면 `executeMenuCommand` 등에서 응답이 멈춘다.
  2. 실행은 백그라운드로 하고 `with timeout of 900 seconds`를 건다. AppleEvent 기본 타임아웃(약 2분)이 나도 스크립트는 계속 도니, 재전송하지 말고 일러 CPU·열린 문서로 상태를 본다. **결과는 반환값이 아니라 파일에 쓴다**(타임아웃이면 반환값이 사라진다). 한 번에 한 경우씩 짧게.
  3. 시험 문서는 `addDocument`가 돌려준 핸들로만 다루고 `app.activeDocument`를 믿지 않는다(다른 에이전트가 활성 문서를 바꾼다). 끝나면 만든 문서만 `DONOTSAVECHANGES`로 닫고, 사용자·다른 에이전트의 문서는 건드리지 않는다. 만든 뒤 못 닫은 빈 문서는 보고한다.
  4. 모달(`win.show()`)과 `app.doScript` 액션은 자동으로 돌리지 않는다. 대화상자는 복사본에서 `show`를 훅으로 바꾸고 `alert`를 가로챈다. 바꾼 환경설정(예: `rulerType`)은 원래대로 되돌린다.
  5. 실패한 `artboards.add`처럼 문서를 되돌리는 오류는 try/catch로 삼키고 이어 가지 않는다(J17).
  6. 시험 창이 뜨기 전에 사용자에게 한 줄로 알리고, 보고에 "osascript로 검증"이라고 적는다.
- MCP 등록 이름은 `snug-illustrator`, 소스는 https://github.com/tgtec26/snug-illustrator-mcp (jinkeda/Illustrator_MCP 기반)이다. Windows 구성: 서버 `~/.snug-mcp/server/Scripts/illustrator-mcp.exe`(4.1.0), 패널 ID `com.snug.illustrator.mcp.preview.panel`(1.0.10), 정식판 WS `127.0.0.1:8081`·HTTP `18091`, Beta 기본 WS `8082`. 설치·업데이트는 저장소 소스가 아니라 릴리스 ZIP의 `setup_snug.py`(업데이트는 `--upgrade`)로 한다. 한글 Windows에서는 패널의 `jsx/host.jsx`에 ASCII가 아닌 문자(긴 대시)가 있으면 모든 호출이 `[C014] invalid_file_handoff`로 실패하므로, 설치·업데이트 뒤 `-`로 바뀌어 있는지 확인한다. 2026 번들 ID는 `com.adobe.illustrator`.
- 등록된 `snug-illustrator` MCP를 직접 호출하고 Illustrator의 `창 → 확장 프로그램 → SNUG MCP Preview` 패널을 열어 같은 주소(정식판 8081)를 고르고 ▶를 누른다. 서버 하나에는 패널 하나만 연결된다. 패널이 처음 열 때 빈 회색으로 보이면 X로 닫고 같은 메뉴로 다시 연다(2026-12-27 2027·Beta에서 확인: 패널은 돌고 있고 첫 화면만 안 그려진 상태). 도구 인자는 `{"params": {...}}` 안에 넣는다. Mac에서 전에 쓰던 경로는 MCP HTTP `http://127.0.0.1:8083/mcp` → `ws://127.0.0.1:8081` → CEP `evalScript`다. 공유 서버는 `~/agent/illustrator-cli/CEP 서버.command`로 시작한다. Codex와 CLI는 이 서버를 공유하며 8081을 사용하는 별도 stdio 서버·임시 클라이언트를 동시에 띄우지 않는다. 다른 기기는 등록된 연결 구성을 먼저 확인한다.
- 먼저 `illustrator_connection_status`에 `probe:true`를 주어 2026 버전·패널 응답·대기 작업을 확인한다. 문서 조회는 `illustrator_document`(list)/`illustrator_get_document`, JSX는 `illustrator_execute_script`, PNG는 `illustrator_export_document`를 쓴다. 실행과 결과 조회를 별도 호출로 나눈다.
- 일반 JSX 검증은 `expected_document_token`으로 테스트 문서를 지정하고 `auto_assign_ids:"off"`, `return_preview:false`를 명시한다. 상태만 읽는 JSX는 `read_only:true`로 선언한다. 자동 ID가 필요한 고수준 개체 편집에는 `off`를 일괄 적용하지 않는다. 코드는 짧은 IIFE로 감싸고 반환값은 문자열이나 작은 JSON으로 제한한다. **짧은 JSX 실행 → 결과 조회 → 별도 PNG 내보내기** 순서로 검증한다.
- 한 번에 한 경우만 짧게 실행한다(목표 5초 이내). 테스트 문서 하나를 재사용하고 사용자 문서는 수정·종료하지 않는다. PNG는 150~200%로 내보내 실제 이미지를 확인한다. 경고창은 막고 알림은 수집한다.
- 타임아웃은 실행 취소가 아니다. 응답이 없으면 후속 요청이나 같은 변경을 다시 보내지 말고 `illustrator_job_status`와 연결 상태로 미완료 작업을 확인한다. CPU가 계속 높으면 `sample`로 원인을 확인한다. 재시작이 필요하고 사용자 문서가 열려 있으면 먼저 묻는다.
- CEP도 Illustrator 내부에서 JSX를 실행하므로 긴 작업·액션·모달의 안정성을 보장하지 않는다. **`app.doScript` 액션 체인은 자동 검증하지 않고 사용자가 직접 확인**한다. ScriptUI 모달을 자동 호출해 대기하지 않는다. 레이아웃 검증은 복사본의 `onShow`에서 컨트롤 위치를 기록한 뒤 `close(2)`로 닫는다.
- 대화상자 결과 검증은 원본 대신 복사본에서 `win.show()`를 미리보기/확인 훅 실행으로 바꿔 CEP로 실행한다. 탭별로 선택을 준비하고 따로 확인한다. `setStringPreference`는 복사본에서 막아 사용자 옵션을 덮지 않는다. 전역 변수는 항상 초기화하거나 IIFE 안에 둔다.
- 과거 osascript 검증은 `AIHangMonitor`가 CPU를 계속 쓰는 프리징을 일으켰다. 2026-10-13 CEP 검증(2026 30.8.2, 서버 3.0.0/패널 1.0.2): 문서 생성 1.42초, 조회 0.09초, 짧은 JSX 0.07초, PNG 1.93초. PNG와 실행 후 재조회 정상, 감시 스레드는 대기 상태였다. 장시간 작업은 아직 미검증.
- 검증 기록: `~/agent/illustrator-mcp-install/cep-test/README.md`, PNG: 같은 폴더의 `result.png`. 설치기는 미서명 CEP 확장 로딩을 위해 CEP 10/11/12의 `PlayerDebugMode`를 1로 설정했다.
- 2026-10-14 비교: 직접 MCP 조회·짧은 읽기 JSX 각 3회 약 0.16~0.21초, PNG 약 0.20초. CLI는 같은 호출에 프로그램 시작 포함 약 0.59~0.61초였다. 위 옵션으로 삼각형 생성·글자 생성·JSON 조회·PNG를 분리 실행해 정상 응답과 마지막 미완료 작업 없음이 확인됐다. 앞선 삼각형+글자 JSX는 타임아웃이 재현됐으며 원인은 미확정이다. 자동 ID/미리보기가 원인이라고 단정하거나 장시간·모든 JSX의 안정성을 보장하지 않는다. 비교 기록: `~/agent/illustrator-cli/agent-harness/evidence/connection-comparison.md`.
- 다른 기기에서도 먼저 등록된 CEP MCP(`snug-illustrator`, 없으면 `illustrator-cep`)의 연결을 확인한다. 사용할 수 없으면 사용자에게 직접 실행·PNG 확인을 부탁한다.
- **Windows(2026-10-16 측정, 이 Windows 기기)**: 대화상자 레이아웃 검증은 **COM**(`New-Object -ComObject Illustrator.Application` → `DoJavaScript(코드)`)으로 **2027 Beta**(31.0)에 보낸다. 짧게 끝나고 20회 이상 무사고(창 하나 0.3~8초). 공식 `illustrator` MCP(2027 Beta)는 연결·문서 조회는 빠르나 **임의 JSX 실행 도구가 없어** ScriptUI 검증에는 못 쓰고 조회·내보내기용이다. `illustrator-cep`(2026)는 JSX 0.4초로 되지만 "패널 busy/미해결 요청"으로 막혔다가 몇 분 뒤 스스로 풀린 적이 있어 보조용이다. CLI-Anything은 Windows에 없고 pip에도 없다. 하니스 주의: 2027 Beta Windows에서 `show`는 `Window.prototype`이 아니라 창 인스턴스 속성이라 덮어쓰기가 먹지 않는다(창이 열린 채 멈춤). 사본 파일의 `win.show()`를 `$.global.__hookShow(win)`(onShow에서 기록 후 `close(2)`)으로 치환한다. `windowBounds`는 원점에만 화면 배율이 곱해지므로 `bounds`를 부모 따라 합산한다. 전역 `alert`를 덮어쓴 뒤 `delete`하면 원본이 사라지니 `Window.alert`로 되돌린다. ScriptUI에는 `moveAfter`/`moveBefore`가 없다(2027 Beta Windows 확인).
- **2027 정식판 전환(2026-11-17)**: 2027 정식판(31.0, Windows 설정 폴더 `Adobe Illustrator 31 Settings`)이 나와 앞으로 작업·검증의 기본 대상은 2027 정식판이다. 위의 2026·2027 Beta 기록은 전환 전 측정이다. setup은 설치된 판을 모두 찾아 등록하므로 코드는 고칠 것이 없다. 다만 **새 판을 설치하면 일러를 끄고 setup을 다시 실행**해야 한다. 안 하면 스크립트 메뉴가 비어서 스크립트 메뉴 항목을 녹화한 액션(`수능서체` 등)이 "현재 사용할 수 없습니다"로 실패한다. 검증 연결은 CEP MCP가 우선이다(2027에서도 `창 → 확장 프로그램 → SNUG MCP Preview`를 열어 둔다). Windows에서 CEP 패널이 막히면 COM을 2027 정식판에 보내 보조로 쓴다(Beta도 같이 켜져 있으면 COM이 어느 쪽에 붙는지 먼저 확인).

## Escalation

Ask before expanding scope, changing unrelated files, using multiple agents, or starting a formal design workflow.
