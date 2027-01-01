# 업데이트 노트 관리

새 글은 `updates/index.html`의 `.board-list` 맨 앞에 추가합니다. 공개 주소는 `/updates/?post=글ID`이며, 이미 발행한 글의 ID는 유지합니다.

## 글 양식

- `div.note`에 중복되지 않는 영문 소문자·숫자·하이픈 ID와 `data-category`를 지정합니다. 분류는 페이지의 필터 버튼과 같은 이름을 씁니다.
- `a.entry`는 `?post=글ID`로 연결합니다. `.note-category`, `.note-title > strong` 제목, `.note-title > span` 한 문장 요약, `time[datetime]` 날짜를 넣습니다.
- 날짜는 실제 배포 기록을 확인해 한국 시간으로 적습니다. 속성은 YYYY-MM-DD, 화면은 YYYY.MM.DD를 사용합니다.
- `div.note-body`에는 무엇이 달라졌는지, 어떤 상황에서 어떻게 쓰는지를 소제목과 문단으로 나눠 적습니다. 끝에는 실제 안내 화면으로 연결하는 `a.note-link`를 넣습니다. 목록, 링크 복사, 인접 글은 공통 스크립트가 표시합니다.
- 종료된 기능은 요약과 본문 첫 부분에 현재 규칙을 먼저 설명합니다. 이전 기록은 `details.post-archive`에 당시 기준을 밝힌 `summary`와 함께 보존합니다. 아직 배포하지 않은 기능이나 측정하지 않은 성능은 확정적으로 안내하지 않습니다.

## 발행 전 확인

1. 새 글과 기존 글의 제목·ID가 겹치지 않는지 확인하고 정적 `#note-count`를 실제 건수에 맞춥니다.
2. 홈페이지는 최신 세 건을 게시판에서 읽습니다. 네트워크 오류나 스크립트 비활성화에 대비해 루트 `index.html`의 `#latest-updates`도 같은 순서와 내용으로 갱신합니다.
3. 로컬 사이트를 8765 포트에서 실행하고 `node tests/portal-post-browser.test.mjs`와 `node tests/portal-integrity-browser.test.mjs`로 목록, 상세, 검색, 모바일 배치와 링크를 확인합니다.
