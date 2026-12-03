// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
export function createStudentView() {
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
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
