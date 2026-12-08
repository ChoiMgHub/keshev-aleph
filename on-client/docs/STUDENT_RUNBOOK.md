# 케셰브 학생 실행 설명서

케셰브는 직원이 자신의 로그인·기기 상태, 업무 앱에 대한 접속 판정, 최근 보안 기록을 확인하는 실습용 보안 앱입니다. 처음 실행할 때는 예제 모드에서 화면과 오류 안내를 확인할 수 있습니다.

## 실행 전 준비

| 항목 | 준비할 것 |
| --- | --- |
| 프로젝트 | `keshev-aleph` 저장소의 작업 사본. Git 최상위 폴더 안에 `on-client`가 있어야 합니다. |
| 실행 환경 | Windows 11, Windows PowerShell 5.1, Chrome에서 확인했습니다. |
| 버전 | 시작 틀은 `0.2.21`입니다. `package.json`의 Node.js 기준과 이 문서에서 실행한 버전은 `v24.19.0`입니다. |
| 패키지와 설정 | `package.json`에 외부 npm 의존성이 없고 이 사본에는 `package-lock.json`과 `node_modules`가 없습니다. 예제 모드는 패키지 설치 명령이나 계정 설정 없이 실행합니다. `.env.example`은 제공 설정 견본입니다. 비밀값은 저장소 밖의 승인된 위치에 보관합니다. |

이 실습 PC에서 `alekov-starter-0.2.21` 폴더는 `OneDrive\문서\Aleph_Choi\SKT ALEPH\4차 방어전 · 케셰브` 아래에 있습니다. 다른 PC에서도 실행 명령은 자기 Git 작업 사본의 최상위 폴더에서 시작합니다.

```text
저장소 최상위 폴더/
└─ on-client/                 PowerShell 실행 폴더
   ├─ package.json             버전과 실행 스크립트
   ├─ .env.example             제공 설정 견본
   ├─ public/                  브라우저 화면과 API 요청 처리
   ├─ src/                     로컬 앱 서버와 연동 코드
   ├─ student/extension.mjs     학생 화면 함수
   └─ docs/STUDENT_RUNBOOK.md    이 설명서와 구성도
```

## Windows PowerShell에서 실행

1. 파일 탐색기에서 `on-client`가 보이는 **저장소 최상위 폴더**를 엽니다. 탐색기 주소 표시줄에 `powershell`을 입력해 새 창을 연 뒤 실행 폴더로 이동합니다.

   ```powershell
   Set-Location -LiteralPath .\on-client
   ```

2. 다음 명령으로 Node.js 버전을 확인합니다. 기존 실습 폴더에 워크벤치가 있으면 함께 제공된 Node.js를 선택합니다. 워크벤치 폴더가 없는 PC에서는 PowerShell에서 실행 가능한 Node.js `24.19.0`을 사용합니다.

   ```powershell
   $workbenchNode = '..\..\ALEPH-Workbench-GUI-0.6.0-preview.85-win-x64\vendor\node\node.exe'
   $node = if (Test-Path -LiteralPath $workbenchNode -PathType Leaf) { $workbenchNode } else { 'node' }
   & $node --version
   ```

3. `v24.19.0`이 표시되면 **같은 PowerShell 창**에서 예제 모드를 실행합니다.

   ```powershell
   $env:ON_PORT = '5190'
   & $node .\src\server.mjs --demo
   ```

4. `케셰브 예제: http://127.0.0.1:5190`이 보이면 Chrome에서 [로컬 예제](http://127.0.0.1:5190/)를 엽니다. **보호 현황**의 학생 구현 칸에 `연습 사용자`가 보이면 예제 데이터 로딩까지 확인한 것입니다. `5189`는 서버 코드의 기본 포트이며 이 절차에서는 `5190`을 사용합니다.
5. 종료할 때는 이 앱을 실행한 PowerShell 창에서 `Ctrl+C`를 누릅니다. 같은 창에서 다시 켤 때는 3번 명령을 반복하고 브라우저에서 `F5`를 누릅니다. 새 창이라면 1번부터 진행합니다.

## 시스템 구성도

```mermaid
flowchart LR
    browser["브라우저 · public/index.html, public/app.js<br/>http://127.0.0.1:5190/"]
    server["로컬 앱 서버 · src/server.mjs"]
    sdp["기존 접근 제어·XDR 기록 원천<br/>로컬 연동 모듈 src/engine/sdp-host.mjs"]
    ai["CLCO 수업용 AI 게이트웨이<br/>로컬 연동 모듈 src/ai/service.mjs"]
    browser <-->|"화면과 로컬 API 응답"| server
    server <-->|"설정된 연결에서 신원·정책 판정·기록 조회"| sdp
    server <-->|"권한이 준비된 연결에서 AI 점검·사건 설명"| ai
```

브라우저의 `public/app.js`가 로컬 앱 서버에 요청하고, 받은 표시용 데이터를 학생 함수에 넘깁니다. 연결 실행에서 접근 판정과 보안 기록은 서버의 접근 제어·XDR 연동 경로를 거칩니다. AI 연결 점검과 사건 설명은 서버의 AI 연동 경로가 처리합니다. `--demo`에서는 `src/engine.mjs`가 연습용 계정·정책 판정·기록을 제공합니다. 접근 제어·XDR 연동과 실제 AI 사건 설명은 이 실행 절차에서 미확인입니다.

## 제공 코드와 학생 구현

| 구분 | 파일 | 역할 |
| --- | --- | --- |
| 제공 | `public/index.html`, `public/app.js` | 메뉴와 요청 버튼을 제공하고, 로컬 API 응답을 정리해 학생 함수를 호출합니다. 다시 불러오기와 취소 뒤 이전 요청의 응답을 버립니다. |
| 제공 | `src/server.mjs`, `src/engine.mjs`, `student/engine-adapter.mjs`, `src/engine/sdp-host.mjs` | 예제 자료와 연결 실행의 로컬 API를 처리합니다. `student/engine-adapter.mjs`는 제공된 기본 어댑터입니다. |
| 제공 | `src/ai/service.mjs`, `src/actions/service.mjs`, `src/vulnerabilities/project-scan.mjs` | AI 응답 검증, 조치 결과 처리, 잠금 파일과 설치 정보에 기초한 승인 패키지의 OSV 조회를 담당합니다. |
| 학생 | `student/extension.mjs` | 전달받은 상태와 결과를 아래 함수에서 학생 화면에 표시합니다. |

| 단계·학생 함수 | 입력과 화면 | 확인 범위 |
| --- | --- | --- |
| 13 · `renderIdentity` | 계정·기기·세션의 응답과 상태를 표시합니다. | **예제 화면**에서 연습 사용자와 기기·세션 정보를 확인했습니다. |
| 14 · `renderDecision` | 앱의 접속 판정과 이유·시각을 표시합니다. | **예제 화면**의 업무 앱에서 **학습 자료실 접속 요청**을 누른 뒤 허용 표시를 확인했습니다. |
| 15 · `renderEvents` | 보안 기록 목록을 필터링하고 선택한 기록의 근거와 세 상태를 표시합니다. | **예제 화면**에서 **event-01 상세**로 기록·근거를 확인했습니다. |
| 16 · `renderStatus` | 기기·세션·알림과 진단 정보를 표시합니다. | **예제 화면**에서 상태 표시와 **도움정보 복사** 버튼을 확인했습니다. |
| 17 · `renderAiConnection` | AI 연결 점검 결과와 권한·서비스 오류를 표시합니다. | **이전 연결 실행**에서 계정 승인 후 **현재 API 연결 점검**의 `verified`와 응답 모델 1개를 확인했습니다. 예제에서는 점검 전 상태를 확인했습니다. |
| 18 · `renderExplanation` | 선택한 기록의 AI 설명, 인용 근거, 확인 불가 상태, 미실행 제안을 표시합니다. | **이전 모의 응답**으로 근거 일치와 초기화를 확인했습니다. 실제 AI 사건 설명은 **미확인**입니다. |
| 19 · `renderAction` | 조치 준비·접수·효과 확인 등을 나누어 표시합니다. | **예제 화면**에서 `아직 미실행(idle)`, **이전 모의 응답**에서 효과 확인 조건을 검증했습니다. 실제 조치 집행과 효과 관측은 **미확인**입니다. |
| 20 · `renderVulnerabilities` | 설치 패키지별 버전, 조회 출처와 시각, 취약점 ID를 표시합니다. | **예제 화면**에서 **설치 패키지 조회**의 `not_configured`, **이전 모의 응답**에서 부분 결과 보존과 취소 처리를 확인했습니다. 실제 OSV 조회와 설치 버전 대조는 **미확인**입니다. |

## 오류별 확인 순서

| 보이는 신호 | 확인하고 다시 진행하는 방법 |
| --- | --- |
| PowerShell이 `node`를 찾지 못함 | 2번에서 워크벤치의 Node.js 경로나 설치한 Node.js 버전을 확인하고 새 PowerShell 창에서 다시 시작합니다. |
| 실행 창의 `EADDRINUSE` | 같은 포트에 이미 실행 중인 앱이 있는지 확인합니다. 해당 케셰브라면 그 앱을 실행한 창에서 종료한 뒤 다시 실행하거나, `ON_PORT`에 비어 있는 포트를 지정하고 브라우저도 같은 포트로 엽니다. |
| 브라우저에서 로컬 주소에 연결할 수 없음 | PowerShell에 시작 메시지가 있고 실행 중인지 확인한 뒤, 메시지에 나온 주소로 새로고침합니다. 실행이 끝났다면 3번부터 다시 진행합니다. |
| 기존 서버·에이전트의 연결을 확인할 수 없습니다 (`ENGINE_NOT_CONNECTED`) | 연결 실행이라면 담당자에게 받은 기존 시스템 설정과 연결 실행 경로를 확인합니다. 예제 화면 점검은 이 문서의 `--demo`로 진행합니다. |
| 기기 상태에 `확인 불가(unknown)`가 표시됨 | **보호 현황**이나 **보안 기록**에서 기기 상태와 함께 표시된 모드를 확인합니다. `연습 PC`의 기기 상태는 예제 데이터에서도 `unknown`입니다. 연결 실행에서 값이 확인되지 않으면 **다시 불러오기** 후 담당자에게 기기 점검 상태를 확인합니다. |
| AI 이용 권한 준비 중 또는 AI 연결 점검 실패 | 연결 실행에서 **다시 불러오기**로 현재 상태를 보고, 계정 연결과 AI 앱 승인을 확인합니다. 권한이 준비된 뒤 **현재 API 연결 점검**을 사용합니다. 사건 설명은 보안 기록에서 별도로 확인합니다. |
| 학생 패키지 칸의 `not_configured` 또는 `not_checked` | `not_configured`는 조회 대상 프로젝트 설정을, `not_checked`는 승인된 공개 조회 대상 여부를 확인합니다. 예제에서는 `not_configured`가 표시됩니다. |
| 패키지 `조회 실패` 또는 취소 메시지 | 상태 문구를 보고 필요하면 **설치 패키지 조회**를 다시 누릅니다. 조회 중에는 **패키지 조회 취소**로 중단할 수 있습니다. |

현재 실습 사본의 예제 실행을 확인했습니다. 다른 운영체제, 새 PC에서의 재현, 실제 접근 제어·XDR 연결, 실제 AI 사건 설명·조치 집행·OSV 조회는 이 문서에서 미확인입니다.
