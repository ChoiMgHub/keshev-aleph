// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
export function createStudentView() {
  function appendAiText(parent, tag, text) {
    const element = document.createElement(tag);
    element.textContent = text;
    parent.append(element);
  }

  function aiFailure(error) {
    const checkAccount = '계정 연결 상태를 다시 확인하고 담당자에게 앱 권한을 확인해 주세요.';
    const checkModels = '담당자에게 이 앱의 모델 허용 설정을 확인해 주세요.';
    const retry = '잠시 뒤 제공 화면의 요청 버튼을 직접 눌러 다시 시도하세요.';
    const timeout = `AI 요청 시간이 초과됐습니다. ${retry}`;
    const cancelled = 'AI 요청이 취소됐습니다. 필요하면 요청 버튼을 직접 누르세요.';
    const guidance = {
      ON_AI_PROVISIONING_PENDING: `앱 이용 권한 준비 중입니다. ${checkAccount}`,
      ON_AI_AUTHORIZATION_CHANGED: `점검 도중 앱 권한이 바뀌었습니다. ${checkAccount}`,
      WB_CLCO_AUTH_REQUIRED: `AI 인증을 확인할 수 없습니다. ${checkAccount}`,
      WB_CLCO_ACCESS_BLOCKED: `AI 접근이 제한됐습니다. ${checkAccount}`,
      SUBJECT_SCOPE_UNVERIFIED: `현재 로그인 범위를 확인할 수 없습니다. ${checkAccount}`,
      WB_CLCO_COHORT_BUDGET_EXHAUSTED: '반 사용량을 모두 사용했습니다. 담당자에게 확인해 주세요.',
      WB_CLCO_LIMIT_REACHED: '이용 한도에 도달했습니다. 담당자에게 확인해 주세요.',
      WB_CLCO_SESSION_CLOSED: '현재 AI 이용 시간이 아닙니다. 수업 이용 시간을 확인해 주세요.',
      WB_CLCO_RATE_LIMITED: `AI 요청이 잠시 제한됐습니다. ${retry}`,
      NETWORK_ERROR: `네트워크 연결을 확인해 주세요. ${retry}`,
      WB_CLCO_NETWORK_ERROR: `AI 서버 연결을 확인해 주세요. ${retry}`,
      WB_CLCO_TIMEOUT: timeout,
      REQUEST_TIMEOUT: timeout,
      ENGINE_TIMEOUT: timeout,
      TIMEOUT: timeout,
      WB_CLCO_CANCELLED: cancelled,
      REQUEST_CANCELLED: cancelled,
      CANCELLED: cancelled,
      MODEL_NOT_CONFIGURED: `사용 가능한 AI 모델이 없습니다. ${checkModels}`,
      ON_AI_MODEL_LIST_EMPTY: `사용 가능한 AI 모델이 없습니다. ${checkModels}`,
      ON_AI_INVALID_INPUT: '설명에 필요한 사건 근거와 규칙을 확인해 주세요.',
      ON_AI_INVALID_OUTPUT: 'AI 설명의 응답 형식을 확인할 수 없습니다.',
      AI_REQUEST_UNVERIFIED: `AI 연결 또는 응답을 확인할 수 없습니다. ${checkAccount}`,
    };
    const code = Object.hasOwn(guidance, error?.code) ? error.code : 'AI_REQUEST_UNVERIFIED';
    const message = error?.message;
    const containsSecret = /\bbearer\s+\S+|\b(?:sk|pk)-[\w-]{8,}|(?:api[ _-]?key|password|token|secret|authorization)\s*[:=]|https?:\/\//i;
    const safeMessage = code === error?.code && typeof message === 'string' && message.length <= 500
      && !/[\r\n]/.test(message) && !containsSecret.test(message) ? message.trim() : '';
    return { code, message: safeMessage, guidance: guidance[code] };
  }

  return {
    renderIdentity({ me, devices, sessions }) {
      const deviceStatuses = new Map([
        ['compliant', '보안 기준 충족'],
        ['noncompliant', '보안 기준 미충족'],
        ['unknown', '확인 불가'],
      ]);
      const sessionStatuses = new Map([
        ['active', '활성'],
        ['expired', '만료'],
        ['revoked', '철회됨'],
        ['unknown', '확인 불가'],
      ]);
      const modes = new Map([
        ['demo', '예제 자료'],
        ['disconnected', '연결 없음'],
        ['unknown', '확인 불가'],
      ]);
      const unverifiedCodes = ['CONTRACT_MISMATCH', 'ENGINE_RESULT_UNVERIFIED'];
      const root = document.createElement('div');

      function addText(parent, tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        parent.append(element);
      }

      function renderResource(title, resource, rows, emptyMessage) {
        const section = document.createElement('section');
        addText(section, 'h3', title);
        const mode = modes.get(resource.mode);
        if (mode) addText(section, 'p', mode);

        if (resource.status === 'loading') {
          addText(section, 'p', '불러오는 중');
        } else if (resource.status === 'error') {
          const reason = unverifiedCodes.includes(resource.error?.code) ? '확인 불가' : '연결 실패';
          const message = resource.error?.message;
          addText(section, 'p', message ? `${reason}: ${message}` : reason);
        } else if (resource.status === 'ok') {
          const lines = rows(resource.data);
          if (lines.length === 0) {
            addText(section, 'p', emptyMessage);
          } else {
            const list = document.createElement('ul');
            for (const line of lines) addText(list, 'li', line);
            section.append(list);
          }
        }
        root.append(section);
      }

      const deviceText = ({ id, label, status }) => `${label} (${id}) · ${deviceStatuses.get(status) ?? '확인 불가'}`;
      const sessionText = ({ id, status }) => `${id} · ${sessionStatuses.get(status) ?? '확인 불가'}`;

      renderResource('현재 계정·기기·세션', me, ({ user, device, session }) => [
        `사용자: ${user.label} (${user.id})`,
        `기기: ${deviceText(device)}`,
        `세션: ${sessionText(session)}`,
      ]);
      renderResource('기기 목록', devices, (list) => list.map(deviceText), '표시할 기기가 없습니다.');
      renderResource('세션 목록', sessions, (list) => list.map(sessionText), '표시할 세션이 없습니다.');
      return root;
    },
    renderDecision({ status, data, error, appId }) {
      const root = document.createElement('div');
      const summary = document.createElement('p');
      root.append(summary);

      if (status === 'idle') {
        summary.textContent = '앱을 골라 접속을 요청하세요.';
        return root;
      }

      if (status === 'loading') {
        summary.textContent = appId ? `판정 확인 중 · ${appId}` : '판정 확인 중';
        return root;
      }

      if (status === 'error') {
        const message = error?.message;
        summary.textContent = message ? `요청 실패: ${message}` : '요청 실패';
        const note = document.createElement('p');
        note.textContent = '유효한 접근 판정을 받지 못했습니다.';
        root.append(note);
        return root;
      }

      const labels = {
        allow: '접근 허용',
        deny: '접근 거부',
        challenge: '추가 확인 필요',
        unknown: '판정 확인 불가',
      };
      const decision = status === 'ok' && Object.hasOwn(labels, data?.decision) ? data.decision : 'unknown';
      summary.textContent = `${labels[decision]}(${decision})`;
      if (status !== 'ok') return root;

      const details = document.createElement('dl');
      details.className = 'kv';
      const checkedAt = data?.checkedAt;
      const date = typeof checkedAt === 'string' ? new Date(checkedAt) : null;
      const displayTime = date && !Number.isNaN(date.getTime()) ? date.toLocaleString('ko-KR') : '시각 정보 없음';
      const rows = [
        ['대상 앱', data?.appId || appId || '앱 정보 없음'],
        ['판정 이유', data?.reason || '사유 정보 없음'],
        ['판정 시각', displayTime],
      ];
      for (const [label, value] of rows) {
        const term = document.createElement('dt');
        const description = document.createElement('dd');
        term.textContent = label;
        description.textContent = value;
        details.append(term, description);
      }
      root.append(details);
      return root;
    },
    renderEvents({ status, data, error }) {
      const root = document.createElement('div');

      function appendText(parent, tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        parent.append(element);
        return element;
      }

      if (status === 'loading') {
        appendText(root, 'p', '기록을 불러오는 중입니다.');
        return root;
      }

      if (status === 'error') {
        const unverified = ['CONTRACT_MISMATCH', 'ENGINE_RESULT_UNVERIFIED'].includes(error?.code);
        const title = unverified ? '기록 확인 불가' : '기록을 불러오지 못했습니다';
        appendText(root, 'p', error?.message ? `${title}: ${error.message}` : `${title}.`);
        return root;
      }

      if (status !== 'ok' || !Array.isArray(data)) {
        appendText(root, 'p', '기록 확인 불가.');
        return root;
      }

      if (data.length === 0) {
        appendText(root, 'p', '표시할 기록이 없습니다.');
        return root;
      }

      const kindLabels = { access: '접속 기록', xdr: 'XDR 경보' };
      const accessLabels = { allowed: '허용됨', denied: '거부됨', unknown: '확인 불가' };
      const timeFormatter = new Intl.DateTimeFormat('ko-KR', {
        dateStyle: 'medium', timeStyle: 'medium', timeZone: 'Asia/Seoul',
      });
      const events = [...data].sort((left, right) => Date.parse(right.at) - Date.parse(left.at));
      const appLabel = (appId) => appId || '확인 불가';
      const filters = document.createElement('div');
      filters.className = 'event-actions';
      root.append(filters);
      const count = appendText(root, 'p', '');
      const list = document.createElement('ul');
      root.append(list);
      const filterDefinitions = [
        ['기록 종류', (event) => event.kind, (value) => kindLabels[value]],
        ['업무 앱', (event) => event.appId, appLabel],
        ['접속 상태', (event) => event.state.access, (value) => accessLabels[value]],
      ];
      const sessionLabels = { active: '활성', expired: '만료', revoked: '철회됨', unknown: '확인 불가' };
      const deviceLabels = { compliant: '보안 기준 충족', noncompliant: '보안 기준 미충족', unknown: '확인 불가' };
      const controls = filterDefinitions.map(([name, readValue, displayValue]) => {
        const label = appendText(filters, 'label', `${name} `);
        const select = document.createElement('select');
        label.append(select);
        appendText(select, 'option', '전체').value = 'all';
        const values = new Set(events.map(readValue).filter(Boolean));
        for (const value of values) appendText(select, 'option', displayValue(value)).value = value;
        return { select, readValue };
      });
      let openDetail = null;

      function toggleDetail(event, row, button) {
        const wasOpen = openDetail?.button === button;
        if (openDetail) {
          openDetail.section.remove();
          openDetail.button.setAttribute('aria-expanded', 'false');
          openDetail = null;
        }
        if (wasOpen) return;

        const section = document.createElement('section');
        section.dataset.studentEventDetail = event.id;
        appendText(section, 'h4', '기록 상세');
        const details = document.createElement('dl');
        details.className = 'kv';
        const { access, session, device } = event.state;
        const values = [
          ['기록 ID', event.id],
          ['업무 앱', appLabel(event.appId)],
          ['접속 상태', `${accessLabels[access]}(${access})`],
          ['세션 상태', `${sessionLabels[session]}(${session})`],
          ['기기 상태', `${deviceLabels[device]}(${device})`],
        ];
        for (const [name, value] of values) {
          appendText(details, 'dt', name);
          appendText(details, 'dd', value);
        }
        section.append(details);

        const references = document.createElement('div');
        references.className = 'grid-2';
        for (const [title, entries] of [['근거', event.evidence], ['규칙', event.rules]]) {
          const block = document.createElement('div');
          block.className = 'event-block';
          appendText(block, 'h5', title);
          if (entries.length === 0) {
            appendText(block, 'p', `${title} 정보 없음`);
          } else {
            const entryList = document.createElement('ul');
            for (const entry of entries) appendText(entryList, 'li', `${entry.id} · ${entry.text}`);
            block.append(entryList);
          }
          references.append(block);
        }
        section.append(references);
        if (event.supportedActions.length > 0) {
          appendText(section, 'p', '조치 실행 연결은 준비 중입니다.');
          for (const action of event.supportedActions) {
            const unavailable = appendText(section, 'button', `${action} 미지원`);
            unavailable.type = 'button';
            unavailable.className = 'btn';
            unavailable.disabled = true;
          }
        }
        row.append(section);
        button.setAttribute('aria-expanded', 'true');
        openDetail = { button, section };
      }

      function renderList() {
        const visibleEvents = events.filter((event) => controls.every(({ select, readValue }) =>
          select.selectedIndex === 0 || select.value === readValue(event)));
        count.textContent = `표시 ${visibleEvents.length}건 / 받은 기록 ${events.length}건`;
        openDetail = null;
        list.replaceChildren();
        if (visibleEvents.length === 0) {
          appendText(list, 'li', '선택한 조건에 맞는 기록이 없습니다.');
        }
        for (const event of visibleEvents) {
          const row = document.createElement('li');
          row.className = 'event';
          row.dataset.studentEventId = event.id;
          appendText(row, 'h3', event.summary || '요약 정보 없음');
          appendText(row, 'p', `기록 ${event.id} · ${timeFormatter.format(new Date(event.at))} · ${kindLabels[event.kind]} · 앱 ${appLabel(event.appId)}`);
          const button = appendText(row, 'button', `${event.id} 상세`);
          button.type = 'button';
          button.className = 'btn';
          button.setAttribute('aria-expanded', 'false');
          button.addEventListener('click', () => toggleDetail(event, row, button));
          list.append(row);
        }
      }

      for (const { select } of controls) select.addEventListener('change', renderList);
      renderList();
      return root;
    },
    renderStatus({ devices, sessions, notifications, diagnostics }) {
      const root = document.createElement('div');
      const retry = '다시 시도는 위쪽 「다시 불러오기」 버튼을 직접 누르세요.';
      const loadDiagnostics = '제공 도움정보 칸의 「도움정보 불러오기」 버튼을 직접 누르세요.';
      const deviceLabels = { compliant: '보안 기준 충족', noncompliant: '보안 기준 미충족', unknown: '확인 불가' };
      const sessionLabels = { active: '활성', expired: '만료', revoked: '철회됨', unknown: '확인 불가' };

      function appendText(parent, tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        parent.append(element);
        return element;
      }

      function createSection(title) {
        const section = document.createElement('section');
        appendText(section, 'h3', title);
        root.append(section);
        return section;
      }

      function appendFailure(section, title, error, retryHint) {
        const timedOut = ['TIMEOUT', 'REQUEST_TIMEOUT', 'ENGINE_TIMEOUT'].includes(error?.code);
        const unverified = ['CONTRACT_MISMATCH', 'ENGINE_RESULT_UNVERIFIED'].includes(error?.code);
        const prefix = unverified ? `${title} 확인 불가` : `${title} 조회에 실패했습니다${timedOut ? ' (시간 초과)' : ''}`;
        appendText(section, 'p', error?.message ? `${prefix}: ${error.message}` : `${prefix}.`);
        appendText(section, 'p', retryHint);
      }

      function appendList(section, rows, toText) {
        const list = document.createElement('ul');
        for (const row of rows) appendText(list, 'li', toText(row));
        section.append(list);
      }

      function renderCollection(section, resource, title, empty, toText) {
        if (resource.status === 'loading') {
          appendText(section, 'p', '불러오는 중입니다.');
        } else if (resource.status === 'error') {
          appendFailure(section, title, resource.error, retry);
        } else if (resource.status === 'ok' && Array.isArray(resource.data)) {
          if (resource.data.length === 0) appendText(section, 'p', empty);
          else appendList(section, resource.data, toText);
        } else {
          appendText(section, 'p', `${title} 확인 불가.`);
        }
      }

      const statusText = (labels, code) => Object.hasOwn(labels, code) ? `${labels[code]}(${code})` : '확인 불가(unknown)';
      renderCollection(createSection('등록 기기'), devices, '기기 목록', '등록된 기기가 없습니다.',
        ({ label, status }) => `${label} · ${statusText(deviceLabels, status)}`);
      const sessionSection = createSection('현재 세션');
      appendText(sessionSection, 'p', '세션 조회는 현재 검증된 연결 한 개를 대상으로 합니다.');
      renderCollection(sessionSection, sessions, '현재 세션', '현재 연결이 없습니다.',
        ({ id, status }) => `${id} · ${statusText(sessionLabels, status)}`);

      const notificationSection = createSection('알림');
      if (notifications.length === 0) appendText(notificationSection, 'p', '주의할 알림이 없습니다.');
      else appendList(notificationSection, notifications, ({ resource, code, message }) => `${resource} · ${code} · ${message}`);

      const diagnosticSection = createSection('진단 정보');
      let fields = [];
      if (diagnostics.status === 'idle') {
        appendText(diagnosticSection, 'p', loadDiagnostics);
      } else if (diagnostics.status === 'loading') {
        appendText(diagnosticSection, 'p', '도움정보를 불러오는 중입니다.');
      } else if (diagnostics.status === 'error') {
        appendFailure(diagnosticSection, '도움정보', diagnostics.error, loadDiagnostics);
      } else if (diagnostics.status === 'ok') {
        const data = diagnostics.data;
        // 화면과 클립보드에 같은 여섯 필드만 사용한다.
        fields = [
          ['requestId', data?.requestId],
          ['component', data?.component],
          ['version', data?.version],
          ['checkedAt', data?.checkedAt],
          ['engine.mode', data?.engine?.mode],
          ['engine.code', data?.engine?.code],
        ].filter(([, value]) => typeof value === 'string' && value.trim() !== '');
        if (fields.length === 0) {
          appendText(diagnosticSection, 'p', '표시할 도움정보가 없습니다.');
        } else {
          const details = document.createElement('dl');
          details.className = 'kv';
          for (const [name, value] of fields) {
            appendText(details, 'dt', name);
            appendText(details, 'dd', value);
          }
          diagnosticSection.append(details);
        }
      } else {
        appendText(diagnosticSection, 'p', '도움정보 확인 불가.');
      }

      appendText(diagnosticSection, 'p', '도움 요청에 사용할 진단 정보를 복사합니다.');
      const copy = appendText(diagnosticSection, 'button', '도움정보 복사');
      copy.type = 'button';
      copy.className = 'btn';
      copy.disabled = fields.length === 0;
      const feedback = appendText(diagnosticSection, 'p', '');
      feedback.setAttribute('role', 'status');
      copy.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(JSON.stringify(Object.fromEntries(fields), null, 2));
          feedback.textContent = '도움정보를 클립보드에 복사했습니다.';
        } catch {
          feedback.textContent = '자동 복사를 사용할 수 없습니다. 표시된 도움정보를 직접 선택해 Ctrl+C로 복사하세요.';
        }
      });
      return root;
    },
    renderVulnerabilities({ status, data, error }) {
      const root = document.createElement('div');
      root.className = 'vulnerabilities-result';

      function appendText(parent, tag, text) {
        const element = document.createElement(tag);
        element.textContent = text;
        parent.append(element);
        return element;
      }

      if (status === 'idle' || status === 'loading') {
        appendText(root, 'p', status === 'idle' ? '설치 패키지 조회 전' : '설치 패키지 조회 중');
        return root;
      }
      if (status === 'error') {
        const message = error?.message;
        appendText(root, 'p', message ? `조회 실패: ${message}` : '설치 패키지 조회에 실패했습니다.');
        return root;
      }
      if (status !== 'ok' || !data) {
        appendText(root, 'p', '조회 결과를 확인할 수 없습니다.');
        return root;
      }

      const scanLabels = {
        complete: '모두 조회(complete)',
        partial: '일부 조회 실패(partial)',
        not_checked: '아직 조회 안 함(not_checked). 승인된 공개 조회 대상이 없습니다.',
        not_configured: '조회 준비 미완료(not_configured). 조회 대상 프로젝트 설정이 필요합니다.',
        unverifiable: '잠금 파일 확인 불가(unverifiable)',
      };
      appendText(root, 'p', Object.hasOwn(scanLabels, data.status) ? scanLabels[data.status] : '조회 상태 확인 불가');

      const fields = [
        ['잠금 파일 버전', data.lockfileVersion],
        ['잠금 파일 해시', data.lockfileHash],
        ['결과 확인 시각', data.checkedAt],
      ];
      for (const [label, value] of fields) {
        if (value != null) appendText(root, 'p', `${label} · ${value}`);
      }
      if (!data.packages?.length) return root;

      const table = document.createElement('table');
      appendText(table, 'caption', '설치 패키지별 OSV 조회 결과');
      const head = document.createElement('thead');
      const header = document.createElement('tr');
      for (const label of ['패키지', '설치 버전', '조회 상태', '조회 출처', '확인 시각', '취약점 ID · 수정 시각']) {
        appendText(header, 'th', label).scope = 'col';
      }
      head.append(header);
      table.append(head);

      const rows = document.createElement('tbody');
      for (const pkg of data.packages) {
        const row = document.createElement('tr');
        row.dataset.studentPackageName = pkg.name;
        row.dataset.studentPackageVersion = pkg.version;

        const findings = pkg.vulnerabilities ?? [];
        const packageLabels = {
          known_vulnerabilities: '알려진 항목 있음',
          none_found: '이번 조회 범위에서 알려진 항목 없음',
          unverifiable: findings.length ? '일부 확인·전체 조회 확인 불가' : '조회 확인 불가',
        };
        const label = Object.hasOwn(packageLabels, pkg.status) ? packageLabels[pkg.status] : '조회 상태 확인 불가';
        appendText(row, 'th', pkg.name).scope = 'row';
        appendText(row, 'td', pkg.version);
        appendText(row, 'td', `${label}(${pkg.status})`);
        appendText(row, 'td', pkg.source ?? '');
        appendText(row, 'td', pkg.checkedAt ?? '');

        const findingsCell = document.createElement('td');
        if (findings.length) {
          const list = document.createElement('ul');
          for (const { id, modified } of findings) {
            appendText(list, 'li', modified ? `${id} · ${modified}` : id);
          }
          findingsCell.append(list);
        }
        row.append(findingsCell);
        rows.append(row);
      }
      table.append(rows);
      root.append(table);
      return root;
    },
    renderAiConnection({ status, data, error, checkedAt }) {
      const root = document.createElement('div');
      if (status === 'idle') {
        appendAiText(root, 'p', 'AI 연결 점검 전');
        appendAiText(root, 'p', '제공 화면의 AI 연결 점검 버튼을 직접 누르세요.');
      } else if (status === 'loading') {
        appendAiText(root, 'p', 'AI 연결 점검 중');
      } else if (status === 'error') {
        const failure = aiFailure(error);
        appendAiText(root, 'p', `AI 연결 점검 실패 (${failure.code})`);
        if (failure.message) appendAiText(root, 'p', failure.message);
        appendAiText(root, 'p', failure.guidance);
      } else if (status === 'ok' && data?.transportChecked === true && ['test', 'verified'].includes(data.audienceAuthorization)) {
        const result = data.audienceAuthorization === 'test' ? '시험 연결 점검(test)' : '앱 권한 확인 후 점검(verified)';
        appendAiText(root, 'p', result);
        const details = document.createElement('dl');
        details.className = 'kv';
        appendAiText(details, 'dt', '응답 모델 수');
        appendAiText(details, 'dd', `${data.modelCount}개`);
        appendAiText(details, 'dt', '점검 시각');
        appendAiText(details, 'dd', checkedAt || '시각 정보 없음');
        root.append(details);
        appendAiText(root, 'p', '사건 설명은 아직 실행하지 않았습니다.');
      } else {
        appendAiText(root, 'p', 'AI 연결 점검 결과를 확인할 수 없습니다.');
      }
      return root;
    },
    renderExplanation({ event, explanation }) {
      const root = document.createElement('div');
      const status = explanation?.status;

      function showFailure(reason, code = 'ON_AI_INVALID_OUTPUT') {
        appendAiText(root, 'p', `AI 사건 설명 실패 (${code})`);
        appendAiText(root, 'p', reason);
        appendAiText(root, 'p', '선택한 보안 기록은 그대로 유지됩니다.');
        return root;
      }

      function appendList(title, lines) {
        appendAiText(root, 'h3', title);
        const list = document.createElement('ul');
        for (const line of lines) appendAiText(list, 'li', line);
        root.append(list);
      }

      if (status === 'error') {
        const failure = aiFailure(explanation.error);
        showFailure(failure.message || failure.guidance, failure.code);
        if (failure.code === 'ON_AI_INVALID_INPUT' && failure.message && failure.message !== failure.guidance) {
          appendAiText(root, 'p', failure.guidance);
        }
        return root;
      }
      if (!event) {
        appendAiText(root, 'p', '보안 기록에서 기록을 먼저 고르세요.');
        return root;
      }
      if (status !== 'ok') {
        appendAiText(root, 'p', status === 'loading' ? 'AI 사건 설명 요청 중' : '이 기록의 AI 설명을 요청하세요.');
        return root;
      }

      const data = explanation.data;
      if (data?.executed === true) {
        return showFailure('AI가 조치를 실행했다고 응답해 이 설명을 사용할 수 없습니다.');
      }
      if (!event.id || typeof data?.summary !== 'string' || !data.summary.trim()
        || data.requiresHumanConfirmation !== true || data.executed !== false) {
        return showFailure('설명 내용이나 조치 실행 상태를 확인할 수 없습니다.');
      }
      if (!Array.isArray(event.evidence) || event.evidence.length === 0
        || !Array.isArray(event.rules) || event.rules.length === 0
        || !Array.isArray(data.evidenceIds) || data.evidenceIds.length === 0) {
        return showFailure('설명에 필요한 근거 또는 규칙이 부족합니다.', 'ON_AI_INVALID_INPUT');
      }

      const evidenceById = new Map(event.evidence.map(({ id, text }) => [id, text]));
      const matchesEvidence = (ids) => Array.isArray(ids) && ids.length > 0
        && new Set(ids).size === ids.length && ids.every((id) => evidenceById.has(id));
      if (!matchesEvidence(data.evidenceIds) || data.evidenceIds.length !== evidenceById.size) {
        return showFailure('인용된 근거 ID가 선택한 기록의 근거와 일치하지 않아 이 설명을 사용할 수 없습니다.');
      }

      const supportedActions = event.supportedActions ?? [];
      const proposals = data.proposals;
      if (!Array.isArray(proposals) || proposals.some((proposal) =>
        !supportedActions.includes(proposal?.action) || !matchesEvidence(proposal?.evidenceIds)
        || typeof proposal.reason !== 'string' || !proposal.reason.trim())) {
        return showFailure('조치 제안이나 그 근거가 선택한 기록과 일치하지 않습니다.');
      }

      root.dataset.studentExplanationEvent = event.id;
      appendAiText(root, 'p', `사건 ID ${event.id}`);
      appendAiText(root, 'h3', 'AI 설명(참고용)');
      appendAiText(root, 'p', data.summary);
      appendList('인용 근거', data.evidenceIds.map((id) => `${id} — ${evidenceById.get(id)}`));
      appendList('규칙', event.rules.map(({ id, text }) => `${id} — ${text}`));

      const stateFields = [['접속', 'access'], ['세션', 'session'], ['기기', 'device']];
      const unknownStates = stateFields.filter(([, key]) => event.state?.[key] === 'unknown')
        .map(([label]) => `${label}: 확인 불가(unknown)`);
      appendList('확인 불가 상태', unknownStates.length > 0 ? unknownStates : ['없음']);

      if (proposals.length > 0) {
        appendList('조치 제안', proposals.map(({ action, reason }) => `${action} — ${reason}`));
        appendAiText(root, 'p', '사람 확인 필요 · 조치 미실행');
      } else {
        appendAiText(root, 'h3', '조치 제안');
        appendAiText(root, 'p', supportedActions.length === 0
          ? '연동 시스템이 지원하는 조치가 없어 제안이 없습니다.' : 'AI가 제안한 조치가 없습니다.');
      }
      return root;
    },
    renderAction({ status, event, actionId, target, receipt, observation, message, confirmationExpiresAt, error }) {
      const root = document.createElement('div');
      const receiptMismatch = (event?.id && receipt?.eventId && receipt.eventId !== event.id)
        || (actionId && receipt?.actionId && receipt.actionId !== actionId);
      const currentReceipt = receiptMismatch ? null : receipt;
      const effectConfirmed = status === 'succeeded' && observation?.effectApplied === true
        && Boolean(observation.observedAt && currentReceipt?.receiptId);

      const states = {
        idle: ['아직 미실행(idle)', '연동 시스템이 지원하는 조치가 있으면 제공 화면에서 조치를 준비할 수 있습니다.'],
        loading: ['조치 준비 또는 결과 조회 중(loading)', '조회 결과를 기다리는 중입니다.'],
        prepared: ['준비됨·미실행(prepared)', '제공 화면에서 실제 대상과 조치, 사람 확인 기한을 확인하세요.'],
        executing: ['서버에 전달 중(executing)', '서버의 처리 결과를 기다리는 중입니다.'],
        pending: ['서버 접수·처리 중(pending)', '서버가 요청을 받았습니다(ACK). 연동 시스템의 효과 관측을 기다리는 중입니다.'],
        succeeded: ['효과 확인(succeeded)', '연동 시스템이 이 조치의 효과를 관측했습니다.'],
        denied: ['거절(denied)', '연동 시스템이 요청을 거절했습니다.'],
        failed: ['실패(failed)', '연동 시스템에서 요청 처리 실패를 반환했습니다.'],
        unknown: ['결과 불명(unknown)', '효과 여부를 확인하려면 제공 화면의 「원천 결과만 재조회」를 직접 누르세요.'],
        expired: ['확인 기한 지남(expired)', '현재 기록에서 다시 준비하세요.'],
        error: ['요청 처리 안 됨(error)', '아래 오류 안내를 확인하세요.'],
      };
      const shownStatus = receiptMismatch || (status === 'succeeded' && !effectConfirmed) || !Object.hasOwn(states, status)
        ? 'unknown' : status;
      const [label, guidance] = states[shownStatus];
      appendAiText(root, 'p', label);
      appendAiText(root, 'p', guidance);

      if (event?.id) root.dataset.studentActionEvent = event.id;
      if (currentReceipt?.requestId) root.dataset.studentActionRequest = currentReceipt.requestId;

      const details = document.createElement('dl');
      details.className = 'kv';
      const fields = [
        ['사건 ID', event?.id],
        ['근거 ID', event?.evidence?.map(({ id }) => id).filter(Boolean).join(', ')],
        ['조치 ID', actionId],
        ['실제 대상 ID', target?.id],
        ['대상 세대', target?.generation],
        ['요청 ID', currentReceipt?.requestId],
        ['접수 ID', currentReceipt?.receiptId],
        ['결과 버전', currentReceipt?.version],
      ];
      if (shownStatus === 'prepared' || shownStatus === 'expired') fields.push(['사람 확인 기한', confirmationExpiresAt]);
      if (effectConfirmed) fields.push(['관측 시각', observation.observedAt]);
      for (const [name, value] of fields) {
        if (value === undefined || value === null || value === '') continue;
        appendAiText(details, 'dt', name);
        appendAiText(details, 'dd', String(value));
      }
      if (details.childElementCount > 0) root.append(details);
      if (effectConfirmed) appendAiText(root, 'p', 'effectApplied: true');

      if (receiptMismatch) {
        appendAiText(root, 'p', '접수 기록의 사건 또는 조치 ID가 현재 요청과 일치하지 않습니다.');
      }
      if (shownStatus === 'loading' && ['조치 준비 중 · 미실행', '원천 결과 조회 중'].includes(message)) {
        appendAiText(root, 'p', message);
      }
      const sensitiveText = /\bbearer\s+\S+|\b(?:sk|pk)-[\w-]{8,}|ac-on-[\w-]+|(?:api[ _-]?key|password|token|secret|authorization)\s*[:=]|https?:\/\//i;
      const safeText = (value) => typeof value === 'string' && value.length <= 500
        && !/[\r\n]/.test(value) && !sensitiveText.test(value) ? value.trim() : '';
      const detailMessage = ['error', 'unknown', 'expired'].includes(shownStatus) ? safeText(error?.message) : '';
      const detailCode = ['error', 'unknown', 'expired'].includes(shownStatus)
        && typeof error?.code === 'string' && /^[A-Z][A-Z0-9_]{0,79}$/.test(error.code) ? error.code : '';
      if (detailCode || detailMessage) appendAiText(root, 'p', [detailCode, detailMessage].filter(Boolean).join(' · '));
      if (['idle', 'denied', 'failed'].includes(shownStatus)) {
        const sourceMessage = safeText(message);
        if (sourceMessage) appendAiText(root, 'p', sourceMessage);
      }
      return root;
    },
  };
}
