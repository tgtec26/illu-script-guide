# 스크립트 패널 (임시 대체 패널)

마켓플레이스의 Loader Script Panel이 일러스트레이터 2027 베타와 호환될 때까지 쓰는 CEP 패널이다.
폴더·스크립트 아이콘의 폴더 트리, 폴더 지정·새로고침 아이콘 버튼, 검색, 즐겨찾기(★, 손잡이를 끌어 순서 변경), 클릭해서 실행, 다크·화이트 테마 전환을 지원한다. 설정(폴더, 즐겨찾기, 열린 폴더, 테마)은 사용자 폴더의 `~/.illu-script-updater/panel-settings.json`에 저장된다. 패널의 localStorage는 임시 폴더에 있고 일러 버전마다 따로라서, 임시 파일 정리나 일러 업데이트 때 사라지기 때문이다. 예전에 localStorage에만 있던 값은 패널을 열 때 이 파일로 옮겨진다.

## 설치 (Mac, 한 번만)
1. 서명 없는 패널을 불러오도록 개발자 모드를 켠다: `defaults write com.adobe.CSXS.12 PlayerDebugMode 1 && defaults write com.adobe.CSXS.11 PlayerDebugMode 1`
2. 이 폴더를 확장 폴더에 연결한다: `ln -sfn "$PWD" ~/Library/Application\ Support/Adobe/CEP/extensions/com.snug.scriptpanel`
3. 일러를 껐다 켜고 `창 > 확장 프로그램 > 스크립트 패널`을 연다.

## 설치 (Windows)
`setup-windows.cmd`를 실행하면 스크립트 등록과 함께 패널도 설치된다(개발자 모드 레지스트리 + `%APPDATA%\Adobe\CEP\extensions\com.snug.scriptpanel` 폴더 연결). 일러를 다시 켜고 `창 > 확장 프로그램 > 스크립트 패널`을 연다. 처음 경로는 setup이 내려받은 사본(`~/.illu-script-updater/illu-script-guide/스크립트`)을 먼저 찾고, 없으면 `폴더 지정`으로 고른다.

처음에는 `~/agent/illu-script-guide/스크립트`가 있으면 그 폴더를 쓰고, 없으면 `폴더 지정`으로 고른다.

## 개발
- 일러 쪽 함수는 `host.jsx`(`spListScripts`, `spRun`, `spPickFolder`, `spDefaultRoot`), 화면은 `index.html`·`main.js`다.
- 패널 안을 들여다보려면 `.debug`(`<Host Name="ILST" Port="8099"/>`)를 임시로 만들고 패널을 다시 연 뒤 `localhost:8099/json`의 `webSocketDebuggerUrl`로 DevTools 프로토콜에 붙는다(DOM 읽기·스크린샷). 끝나면 지운다.

## 패널에서 업데이트

패널을 열면 현재 브랜치가 추적하는 원격을 fetch하여 업데이트 상태를 확인한다. 상태 확인은 패널을 열 때 한 번만 실행한다. 주소·버전 정보는 별도 줄로 표시하지 않는다. 폴더 주소는 폴더 지정 버튼, 업데이트 상세 상태와 로그 경로는 업데이트 버튼의 툴팁에서 확인한다. Git과 기존 GitHub 접근 권한이 필요하다.

검색창 바로 오른쪽의 `업데이트` 아이콘은 최신이면 흰색(밝은 테마에서는 흰 배경), 새 버전이나 오류가 있으면 붉은색이다. 확인 중에는 회색이며 네트워크·인증 실패를 최신 상태로 표시하지 않는다. 오류·로컬 변경 등으로 설치할 수 없는 상태에서도 아이콘을 누르면 상태를 다시 확인하고 원인을 패널 안에 표시한다. 업데이트 버튼을 누르면 Illustrator에 정상 종료를 요청한다. 저장 확인 창이 나오면 작업을 저장하고 종료한다. 종료 후 별도 프로세스가 `git pull --ff-only`와 OS별 setup을 차례로 실행한다. 끝나면 꺼졌던 Illustrator를 자동으로 다시 켠다(설치에 실패해도 다시 켜서 패널에 원인을 보여 준다). 종료하지 않으면 2분 뒤 예약이 취소된다. Windows는 설치 시 관리자 권한 확인 창에서 예를 누른다. Mac은 Terminal에서 실행하며 필요하면 관리자 암호를 입력한다.

원격에 새 커밋이 없으면 푸시 전 커밋이나 수정 파일이 있어도 정상 상태(최신 버전)로 표시한다. 수정 파일 경고는 원격 업데이트를 받아야 할 때만 표시한다. 로컬 수정(추적되지 않은 파일 포함)·로컬 단독 커밋·갈라진 커밋은 자동으로 정리하지 않는다. 예약 후 브랜치나 파일이 바뀌어도 설치 전에 중단한다. 다른 저장소의 스크립트를 선택하면 이 프로젝트의 업데이트 버튼을 사용할 수 없다.

예약·결과·로그는 `~/.illu-script-updater/panel-jobs/<저장소별 키>/`에 남고, 다음 패널 실행 시 결과를 표시한다. 로그 경로는 업데이트 버튼 툴팁에 나온다. 실패하면 원인을 해결한 뒤 패널을 다시 연다. 설치 단계에서 실패해 로컬 커밋만 최신이 된 경우에는 `설치 재시도` 버튼이 켜진다. 또는 `setup-windows.cmd` / `setup-mac.command`를 직접 다시 실행한다.

이 기능을 처음 받은 뒤에는 Illustrator를 한 번 재시작해야 한다(Node 실행 설정 적용). 설치 후 액션을 갱신해야 하는 경우의 `파일 > 스크립트 > setup` 실행 및 단축키 세트 최초 선택은 기존과 같다.
