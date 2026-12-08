# 케셰브 학생 실행 설명서

케셰브는 이 PC의 상태를 점검하고, 실습에서 로그인·기기 상태, 업무 앱 접속 판정, 최근 보안 기록을 확인할 수 있는 앱입니다. 처음 켜는 사람은 **내 PC 실측** 절차로 시작하세요. **예제 자료** 절차는 연습용 계정과 정책 판정·기록을 보는 데 사용합니다.

## 실행 전 준비

| 항목 | 준비할 것 |
| --- | --- |
| 프로젝트 | `keshev-aleph` 저장소의 작업 사본. Git 최상위 폴더 안에 `on-client`가 있어야 합니다. |
| 실행 환경 | Windows 11, 일반 권한의 Windows PowerShell 5.1, Chrome에서 확인했습니다. |
| 버전 | 시작 틀은 `0.2.21`입니다. `package.json`의 Node.js 기준과 이 문서에서 실행한 버전은 `v24.19.0`입니다. |
| 패키지와 설정 | `package.json`에 외부 npm 의존성이 없고 이 사본에는 `package-lock.json`과 `node_modules`가 없습니다. 아래 두 절차는 프로젝트 폴더에서 직접 실행합니다. `.env.example`은 제공 설정 견본입니다. 비밀값은 저장소 밖의 승인된 위치에 보관합니다. |

이 실습 PC에서 `alekov-starter-0.2.21` 폴더는 `2026 KIT K-뉴딜 SKT ALEPH 공동 방어전` 폴더 안에 있습니다. 다른 PC에서는 본인이 프로젝트를 받은 위치에서 `on-client` 폴더를 찾으세요.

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

1. 파일 탐색기에서 `on-client`가 보이는 **프로젝트 최상위 폴더**를 엽니다. 탐색기 주소 표시줄에 `powershell`을 입력하고 Enter를 누르세요. 열린 창에서 아래 명령을 실행합니다. PowerShell의 현재 위치가 이미 `on-client`이면 바로 `Test-Path` 줄부터 실행합니다. 결과가 `True`이면 실행 파일이 있는 폴더에 도착한 것입니다.

   ```powershell
   Set-Location -LiteralPath .\on-client -ErrorAction Stop
   Test-Path -LiteralPath .\src\server.mjs -PathType Leaf
   ```

2. 같은 창에서 Node.js를 선택하고 버전을 확인합니다. 프로젝트 최상위 폴더 옆에 워크벤치가 있으면 그 안의 Node.js를 먼저 사용합니다. 다른 위치에 있는 워크벤치를 쓴다면 `$workbenchNode`에 `node.exe`의 실제 경로를 넣으세요. 워크벤치가 없으면 PowerShell에서 실행 가능한 Node.js를 찾습니다. **`v24.19.0`이 표시되면 3번으로 진행합니다.**

   ```powershell
   $workbenchNode = '..\..\ALEPH-Workbench-GUI-0.6.0-preview.85-win-x64\vendor\node\node.exe'
   $node = if (Test-Path -LiteralPath $workbenchNode -PathType Leaf) {
       (Resolve-Path -LiteralPath $workbenchNode).Path
   } else {
       Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue |
           Select-Object -First 1 -ExpandProperty Source
   }
   if (-not $node) { throw 'Node.js를 찾지 못했습니다. 아래 오류별 확인 순서를 보세요.' }
   $nodeVersion = & $node --version
   if ($nodeVersion -ne 'v24.19.0') { throw "현재 Node.js는 $nodeVersion 입니다. v24.19.0 실행 경로를 확인하세요." }
   $nodeVersion
   ```

3. 같은 PowerShell 창에서 **내 PC 실측** 또는 **예제 자료** 중 원하는 실행 명령을 선택합니다. 앱이 켜져 있는 동안은 이 창을 열어 두세요.

   **내 PC 실측 · 평소 대시보드 실행**

   ```powershell
   $env:ON_PORT = '5192'
   & $node .\src\server.mjs
   ```

   시작 메시지는 `케셰브 연결 확인: http://127.0.0.1:5192`입니다. 메시지가 나오면 브라우저에서 해당 주소를 엽니다. [실측 화면 열기](http://127.0.0.1:5192/)

   **예제 자료 · 연습 계정과 정책 판정 보기**

   ```powershell
   $env:ON_PORT = '5190'
   & $node .\src\server.mjs --demo
   ```

   시작 메시지는 `케셰브 예제: http://127.0.0.1:5190`입니다. **보호 현황**의 학생 계정 칸에 `연습 사용자`가 보이면 예제 자료가 열린 것입니다. 이 모드에서도 **PC 조회 버튼은 앱이 실행 중인 PC의 실제 값**을 읽습니다. [예제 화면 열기](http://127.0.0.1:5190/)

4. 화면의 **보호 현황 → 내 PC 관제 대시보드 → PC 상태 조회**를 누릅니다. 첫 조회가 끝나면 `PC 실측`과 측정 시각이 보이고, CPU·메모리·디스크는 `비교 대기`로 표시됩니다. 버튼 이름이 **다시 조회**로 바뀌면 한 번 더 누르세요. 카드에는 직전 대비 변화량과 두 측정 시각이, 아래에는 추이와 조회 내역이 나타납니다. 키보드에서는 **Tab**으로 버튼에 이동해 **Enter** 또는 **Space**로 실행합니다.

   | 보호 현황의 버튼 | 눌렀을 때 확인할 것 |
   | --- | --- |
   | 제공 카드 **내 PC 상태 → 내 PC 확인** | 버튼 아래에 `이 PC 마지막 실측`과 시각이 나옵니다. |
   | 학생 **내 PC 관제 대시보드 → PC 상태 조회** | 조회 중에는 `조회 중…`, 완료 뒤에는 버튼에 `다시 조회`가 나옵니다. 이 버튼으로 읽은 값이 학생 추이와 조회 내역에 쌓입니다. |

   `PC 실측`은 PC 조회 결과이고 `SDP 미연결`은 업무 앱·보안 기록 서버의 연결 상태입니다. 두 표시가 함께 나올 수 있습니다. 예제 계정·정책 판정·보안 기록은 `예제 자료` 표식으로 구분합니다.

5. 끄려면 앱을 실행한 창에서 **Ctrl+C**를 누릅니다. `PS ...>` 입력 줄이 돌아오면 같은 창에서 3번의 해당 모드 명령을 다시 실행하고, 브라우저에서 **F5**를 누르세요. 새 PowerShell 창이라면 1번부터 진행합니다. 포트를 바꿨다면 시작 메시지에 나온 주소를 사용하세요.

## 시스템 구성도

```mermaid
flowchart LR
    browser["브라우저 · public/index.html, public/app.js<br/>실측 127.0.0.1:5192 / 예제 127.0.0.1:5190"]
    server["로컬 앱 서버 · src/server.mjs"]
    pc["이 PC 실측 · src/pc-status.mjs"]
    sdp["기존 접근 제어·XDR 기록 원천<br/>로컬 연동 모듈 src/engine/sdp-host.mjs"]
    ai["CLCO 수업용 AI 게이트웨이<br/>로컬 연동 모듈 src/ai/service.mjs"]
    browser <-->|"화면과 로컬 API 응답"| server
    server <-->|"읽기 전용 PC 상태 조회"| pc
    server <-->|"설정된 연결에서 신원·정책 판정·기록 조회"| sdp
    server <-->|"권한이 준비된 연결에서 AI 점검·사건 설명"| ai
```

브라우저의 `public/app.js`가 로컬 앱 서버와 통신합니다. 학생 대시보드는 제공된 읽기 전용 PC 조회 결과로 상태 카드, 변화량, 추이, Windows 경고·오류 집계를 표시합니다. 연결 실행에서 접근 판정과 보안 기록은 접근 제어·XDR 연동 경로를, AI 점검과 사건 설명은 AI 연동 경로를 거칩니다. `--demo`에서는 `src/engine.mjs`가 연습용 계정·정책 판정·기록을 제공합니다. 실제 접근 제어·XDR 연동과 AI 사건 설명은 이 실행 절차에서 미확인입니다.

## 제공 코드와 학생 구현

| 구분 | 파일 | 역할 |
| --- | --- | --- |
| 제공 | `public/index.html`, `public/app.js` | 메뉴와 요청 버튼을 제공하고, 로컬 API 응답을 정리해 학생 함수를 호출합니다. 다시 불러오기와 취소 뒤 이전 요청의 응답을 버립니다. |
| 제공 | `public/pc-status-view.mjs`, `src/pc-status.mjs` | **내 PC 상태** 카드와 읽기 전용 실측을 제공합니다. |
| 제공 | `src/server.mjs`, `src/engine.mjs`, `student/engine-adapter.mjs`, `src/engine/sdp-host.mjs` | 예제 자료와 연결 실행의 로컬 API를 처리합니다. `student/engine-adapter.mjs`는 제공된 기본 어댑터입니다. |
| 제공 | `src/ai/service.mjs`, `src/actions/service.mjs`, `src/vulnerabilities/project-scan.mjs` | AI 응답 검증, 조치 결과 처리, 잠금 파일과 설치 정보에 기초한 승인 패키지의 OSV 조회를 담당합니다. |
| 학생 | `student/extension.mjs` | 기존 단계의 학생 화면과 PC 관제 대시보드를 표시합니다. |
| 학생 | `student/appearance.json` | 학생 화면 우선 배치와 색상을 지정합니다. |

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
| `Set-Location`이 경로를 찾지 못함, `Test-Path`가 `False`, 또는 `src/server.mjs`를 찾지 못함 | `Get-Location`으로 현재 위치를 확인합니다. 파일 탐색기에서 `on-client`가 보이는 프로젝트 폴더로 돌아가 1번부터 진행합니다. `on-client` 안에서 시작했다면 `Test-Path` 줄부터 실행합니다. |
| `Node.js를 찾지 못했습니다` 또는 버전이 `v24.19.0`과 다름 | 2번에서 `$workbenchNode`가 실제 워크벤치의 `node.exe`인지 확인합니다. 워크벤치가 없다면 Node.js `24.19.0`을 준비하고 새 PowerShell 창에서 1번부터 진행합니다. 설치 안내는 [제공 시작·실행 안내](STUDENT_LAUNCH_GUIDE.md)의 **처음 실행하기**를 참고하세요. |
| 실행 창의 `EADDRINUSE` | 같은 포트에 이미 실행 중인 앱이 있는지 확인합니다. 해당 케셰브라면 그 앱을 실행한 창에서 종료한 뒤 다시 실행하거나, `ON_PORT`에 비어 있는 포트를 지정하고 브라우저도 같은 포트로 엽니다. |
| 브라우저에서 로컬 주소에 연결할 수 없음 | PowerShell에 시작 메시지가 있고 실행 중인지 확인한 뒤 메시지에 나온 주소를 엽니다. 실행이 끝났다면 3번부터 다시 진행합니다. |
| 제공 버튼을 눌렀더니 아래에 시각만 나옴 | **내 PC 확인**은 제공 카드에서 실측을 표시합니다. 추이와 **다시 조회**를 보려면 **내 PC 관제 대시보드 → PC 상태 조회**를 사용합니다. |
| 현재 주소인데 예전 학생 화면이 보임 | PowerShell의 실행 폴더와 브라우저 주소가 맞는지 확인하고 `F5`를 눌러 학생 화면을 새로 불러옵니다. |
| `SDP 미연결` 또는 `ENGINE_NOT_CONNECTED` | 실측 모드에서는 학생 대시보드의 **PC 상태 조회**로 로컬 PC를 점검합니다. 업무 앱과 보안 기록의 실제 연결이 필요하면 담당자가 안내한 연결 설정과 실행 절차를 확인합니다. |
| 학생 대시보드에서 일부 항목이 `확인 불가`로 표시됨 | 조회 안내에 나온 항목과 카드의 이유를 확인합니다. 연결이나 응답이 일시적으로 실패했다면 **다시 조회**를 누릅니다. 읽기 권한이 없으면 일반 권한에서 확인 가능한 항목만 참고합니다. |
| 기기 상태에 `확인 불가(unknown)`가 표시됨 | **보호 현황**이나 **보안 기록**에서 기기 상태와 함께 표시된 모드를 확인합니다. `연습 PC`의 기기 상태는 예제 데이터에서도 `unknown`입니다. 연결 실행에서 값이 확인되지 않으면 **다시 불러오기** 후 담당자에게 기기 점검 상태를 확인합니다. |
| AI 이용 권한 준비 중 또는 AI 연결 점검 실패 | 연결 실행에서 **다시 불러오기**로 현재 상태를 보고, 계정 연결과 AI 앱 승인을 확인합니다. 권한이 준비된 뒤 **현재 API 연결 점검**을 사용합니다. 사건 설명은 보안 기록에서 별도로 확인합니다. |
| 학생 패키지 칸의 `not_configured` 또는 `not_checked` | `not_configured`는 조회 대상 프로젝트 설정을, `not_checked`는 승인된 공개 조회 대상 여부를 확인합니다. 예제에서는 `not_configured`가 표시됩니다. |
| 패키지 `조회 실패` 또는 취소 메시지 | 상태 문구를 보고 필요하면 **설치 패키지 조회**를 다시 누릅니다. 조회 중에는 **패키지 조회 취소**로 중단할 수 있습니다. |

현재 Windows 실습 PC에서 실측과 예제 실행을 확인했습니다. 다른 운영체제, 새 PC에서의 재현, 실제 접근 제어·XDR 연결, 실제 AI 사건 설명·조치 집행·OSV 조회는 이 문서에서 미확인입니다.
