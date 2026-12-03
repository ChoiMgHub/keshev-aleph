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
    renderEvents() { return '학생 구현 대기: 본인 접속·XDR 기록을 연결하세요.'; },
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
