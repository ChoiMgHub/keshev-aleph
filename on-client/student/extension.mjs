// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
function createPcDashboard(api) {
  const capacity = 12;
  const samples = [];
  const records = [];
  let previousAttempt = null;
  let lastMeasuredAt = -Infinity;
  const titles = ['CPU', '메모리', '디스크 여유', 'Windows 방화벽'];
  const comparisonUnits = [
    { label: '사용률', unit: '%p', divisor: 1, digits: 1 },
    { label: '사용량', unit: 'GiB', divisor: 1024 ** 3, digits: 2 },
    { label: '여유 공간', unit: 'GiB', divisor: 1024 ** 3, digits: 2 },
  ];
  const profiles = { Domain: '도메인', Private: '개인', Public: '공용' };
  const percent = value => `${value.toFixed(1)}%`;
  const gibibytes = value => `${(value / 1024 ** 3).toFixed(2)} GiB`;
  const timeOptions = { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false };
  const time = new Intl.DateTimeFormat('ko-KR', timeOptions);
  const preciseTime = new Intl.DateTimeFormat('ko-KR', { ...timeOptions, fractionalSecondDigits: 3 });
  const dateTime = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'medium', timeStyle: 'medium' });

  function add(parent, tag, text = '', className = '') {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    parent.append(element);
    return element;
  }

  const root = document.createElement('section');
  root.dataset.studentPcDashboard = '';
  root.setAttribute('aria-label', '케셰브 관제 대시보드');
  add(root, 'h3', '내 PC 관제 대시보드');
  add(root, 'p', 'PC 실측 · CPU·메모리·디스크는 직전 조회와 비교합니다. 현재 측정값은 제공 카드 「내 PC 상태」에서 확인할 수 있습니다.', 'muted');
  const connection = add(root, 'p', '', 'muted');
  const sdpLabel = add(connection, 'strong', 'SDP 상태 확인 불가', 'tag');
  add(connection, 'span', ' 업무 앱·보안 기록의 서버 연결 상태입니다.');
  const demoNotice = add(root, 'p', '', 'muted');
  demoNotice.hidden = true;
  add(demoNotice, 'span', '예제 자료', 'tag tag-demo');
  add(demoNotice, 'span', ' 계정·업무 앱·보안 기록은 실습 예제입니다.');

  const refresh = add(root, 'button', 'PC 상태 조회', 'btn');
  refresh.type = 'button';
  const feedback = add(root, 'p', '', 'state');
  feedback.setAttribute('role', 'status');

  const overview = add(root, 'section');
  add(overview, 'h4', '상태 요약');
  const grid = add(overview, 'div', '', 'grid-2');
  const pairs = [add(grid, 'div', '', 'grid-2'), add(grid, 'div', '', 'grid-2')];
  const cards = titles.map((title, index) => {
    const card = add(pairs[Math.floor(index / 2)], 'article', '', 'card');
    card.dataset.pcMetric = title;
    add(card, 'h5', title);
    return { value: add(card, 'strong'), detail: add(card, 'p', '', 'muted'), measured: add(card, 'p', '', 'muted') };
  });

  const lower = add(root, 'div', '', 'grid-2');
  const trend = add(lower, 'section', '', 'card');
  add(trend, 'h4', 'CPU·메모리 실측 추이');
  const trendHint = add(trend, 'p', '', 'muted');
  const chart = add(trend, 'canvas', '', 'start-picture-image');
  chart.width = 720;
  chart.height = 180;
  chart.setAttribute('aria-hidden', 'true');
  const sampleDetails = add(trend, 'details');
  add(sampleDetails, 'summary', '측정값 표로 보기');
  const sampleTable = add(add(sampleDetails, 'div', '', 'vulnerabilities-result'), 'table');
  const columnHeaders = add(add(sampleTable, 'thead'), 'tr');
  for (const title of ['측정 시각', 'CPU 사용률', '메모리 사용률']) add(columnHeaders, 'th', title).scope = 'col';
  const sampleRows = add(sampleTable, 'tbody');

  const journal = add(lower, 'section', '', 'card');
  add(journal, 'h4', '네트워크 구성과 Windows 기록');
  add(journal, 'h5', '이 PC의 네트워크 구성');
  const networkConfig = add(journal, 'p');
  add(journal, 'h5', 'Windows 기록 · System·Application');
  const windowsRecord = add(journal, 'p');
  add(journal, 'p', '경고·오류 건수는 Windows 운영 상태 참고용입니다. 침해·공격 여부는 별도 근거로 확인해야 합니다.', 'muted');
  add(journal, 'h5', 'PC 조회 내역');
  const log = add(journal, 'ul', '', 'plain-list');

  const nonnegative = value => Number.isFinite(value) && value >= 0;
  const part = (value, total) => nonnegative(value) && Number.isFinite(total) && total > 0 && value <= total;
  const count = value => Number.isSafeInteger(value) && value >= 0;

  function unavailable(metric) {
    const reasons = {
      permission_denied: '이 항목을 읽을 권한이 없습니다.',
      unsupported: '이 운영체제에서는 조회할 수 없습니다.',
      timeout: '이 항목의 조회 시간이 초과됐습니다.',
    };
    return { value: '확인 불가', detail: Object.hasOwn(reasons, metric?.reason) ? reasons[metric.reason] : '응답에서 값을 확인하지 못했습니다.' };
  }

  function readSample(data) {
    const at = typeof data?.measuredAt === 'string' ? Date.parse(data.measuredAt) : NaN;
    if (data?.schema !== 'aleph.on.pc-status.v1' || data.source !== 'local-pc' || !Number.isFinite(at)
        || Math.abs(Date.now() - at) > 60_000 || at <= lastMeasuredAt) return null;

    const { cpu, memory, disk, network, firewall, events } = data.metrics ?? {};
    const cpuPercent = cpu?.state === 'ok' && part(cpu.usagePercent, 100) ? cpu.usagePercent : null;
    const memoryReadable = memory?.state === 'ok' && part(memory.usedBytes, memory.totalBytes);
    const memoryPercent = memoryReadable ? memory.usedBytes / memory.totalBytes * 100 : null;
    const diskReadable = disk?.state === 'ok' && part(disk.freeBytes, disk.totalBytes);
    const networkReadable = network?.state === 'ok' && count(network.interfaceCount) && count(network.ipv4Count);
    const firewallProfiles = firewall?.state === 'ok' && Array.isArray(firewall.profiles) && firewall.profiles.length === 3
      ? Object.keys(profiles).map(name => firewall.profiles.find(profile => profile?.name === name && typeof profile.enabled === 'boolean'))
      : [];
    const firewallReadable = firewallProfiles.length === 3 && firewallProfiles.every(Boolean);
    const eventLimit = 5000;
    const eventStart = typeof events?.since === 'string' ? Date.parse(events.since) : NaN;
    const eventsReadable = events?.state === 'ok' && count(events.warningCount) && count(events.errorCount)
      && events.warningCount + events.errorCount <= eventLimit && events.sampleLimit === eventLimit
      && typeof events.truncated === 'boolean' && Number.isFinite(eventStart) && eventStart <= at;
    const readings = [
      cpuPercent === null ? { amount: null, ...unavailable(cpu) } : { amount: cpuPercent, value: percent(cpuPercent) },
      memoryReadable ? { amount: memory.usedBytes, value: gibibytes(memory.usedBytes) } : { amount: null, ...unavailable(memory) },
      diskReadable ? { amount: disk.freeBytes, value: gibibytes(disk.freeBytes) } : { amount: null, ...unavailable(disk) },
    ];
    const firewallCard = firewallReadable ? {
      value: `3개 프로필 중 ${firewallProfiles.filter(profile => profile.enabled).length}개 켜짐`,
      detail: firewallProfiles.map(({ name, enabled }) => `${profiles[name]} ${enabled ? '켜짐' : '꺼짐'}`).join(' · '),
      measured: `측정 ${time.format(at)}`,
    } : unavailable(firewall);
    const networkText = networkReadable
      ? `인터페이스 ${network.interfaceCount}개 · IPv4 구성 ${network.ipv4Count}개 · 측정 ${time.format(at)}`
      : `확인 불가 · ${unavailable(network).detail}`;
    const eventText = eventsReadable
      ? `최근 24시간 · 경고 ${events.warningCount}건 · 오류 ${events.errorCount}건${events.truncated ? ' · 최근 5,000건만 집계' : ''} · 집계 ${comparedAt(eventStart, at, '기준')}`
      : `확인 불가 · ${unavailable(events).detail}`;
    const missing = [
      ...titles.slice(0, readings.length).filter((_, index) => readings[index].amount === null),
      !firewallReadable && titles[3],
      !networkReadable && '네트워크 구성',
      !eventsReadable && 'Windows 기록',
    ].filter(Boolean);
    return { at, cpuPercent, memoryPercent, readings, firewallCard, networkText, eventText, missing };
  }

  function comparedAt(previous, current, label = '측정') {
    const a = new Date(previous);
    const b = new Date(current);
    const formatter = a.toDateString() !== b.toDateString() ? dateTime
      : time.format(a) === time.format(b) ? preciseTime : time;
    return `${label} ${formatter.format(a)} → ${formatter.format(b)}`;
  }

  function differenceText(change, { unit, divisor, digits }) {
    const magnitude = Math.abs(change) / divisor;
    if (magnitude > 0 && magnitude < 10 ** -digits) {
      return `${(10 ** -digits).toFixed(digits)} ${unit} 미만 ${change > 0 ? '증가' : '감소'}`;
    }
    const sign = change > 0 ? '+' : change < 0 ? '−' : '';
    return `${sign}${magnitude.toFixed(digits)} ${unit}`;
  }

  function compareReading(current, index, at) {
    if (current.amount === null) return { value: '확인 불가', detail: `이번 조회 · ${current.detail}` };

    const measured = `현재 측정 ${time.format(at)}`;
    if (!previousAttempt) return { value: '비교 대기', detail: `${current.value} · 한 번 더 조회하세요.`, measured };
    if (previousAttempt.failure) return { value: '확인 불가', detail: `직전 조회 · ${previousAttempt.failure}`, measured };

    const previous = previousAttempt.sample.readings[index];
    if (previous.amount === null) return { value: '확인 불가', detail: `직전 조회 · ${previous.detail}`, measured };

    const format = comparisonUnits[index];
    return {
      value: differenceText(current.amount - previous.amount, format),
      detail: `${format.label} ${previous.value} → ${current.value}`,
      measured: comparedAt(previousAttempt.sample.at, at),
    };
  }

  function showCurrent(state, message, sample) {
    root.dataset.pcState = state;
    feedback.className = `state state-${state}`;
    feedback.textContent = message;
    const readings = sample ? [
      ...sample.readings.map((reading, index) => compareReading(reading, index, sample.at)),
      sample.firewallCard,
    ] : [];
    cards.forEach(({ value, detail, measured }, index) => {
      const reading = readings[index];
      value.textContent = reading?.value ?? (state === 'loading' ? '조회 중' : state === 'error' ? '확인 불가' : '조회 전');
      detail.textContent = reading?.detail ?? '';
      measured.textContent = reading?.measured ?? '';
      measured.hidden = !reading?.measured;
    });
    const pending = state === 'error' ? '확인 불가 · 위 PC 조회 메시지를 확인하세요.'
      : state === 'loading' ? '조회 중' : '조회 전';
    networkConfig.textContent = sample?.networkText ?? pending;
    windowsRecord.textContent = sample?.eventText ?? pending;
  }

  function showTrend() {
    trendHint.textContent = samples.length < 2
      ? '두 번 이상 조회하면 추이가 표시됩니다.'
      : `실측 이력 · 최근 ${samples.length}개 표본 · CPU는 파란 실선, 메모리는 보라 점선`;
    chart.hidden = samples.length < 2;
    sampleDetails.hidden = samples.length === 0;
    sampleRows.replaceChildren();
    for (const sample of samples) {
      const row = add(sampleRows, 'tr');
      const heading = add(row, 'th');
      heading.scope = 'row';
      add(heading, 'time', dateTime.format(sample.at)).dateTime = new Date(sample.at).toISOString();
      add(row, 'td', sample.cpuPercent === null ? '확인 불가' : percent(sample.cpuPercent));
      add(row, 'td', sample.memoryPercent === null ? '확인 불가' : percent(sample.memoryPercent));
    }
    if (chart.hidden) return;

    const ctx = chart.getContext('2d');
    if (!ctx) return;
    const left = 52;
    const right = chart.width - 16;
    const top = 12;
    const bottom = chart.height - 30;
    const first = samples[0].at;
    const last = samples.at(-1).at;
    const x = at => left + (at - first) / (last - first) * (right - left);
    const y = value => bottom - value / 100 * (bottom - top);
    ctx.clearRect(0, 0, chart.width, chart.height);
    ctx.font = '14px system-ui';
    ctx.fillStyle = '#45556a';
    ctx.strokeStyle = '#ccd5e1';
    ctx.lineWidth = 1;
    for (const value of [0, 50, 100]) {
      ctx.fillText(`${value}%`, 0, y(value) + 4);
      ctx.beginPath();
      ctx.moveTo(left, y(value));
      ctx.lineTo(right, y(value));
      ctx.stroke();
    }
    ctx.fillText(time.format(first), left, chart.height - 8);
    ctx.textAlign = 'right';
    ctx.fillText(time.format(last), right, chart.height - 8);
    ctx.textAlign = 'left';
    for (const [key, color, dash] of [['cpuPercent', '#2357c6', []], ['memoryPercent', '#6b3fb3', [8, 6]]]) {
      ctx.strokeStyle = color;
      ctx.fillStyle = color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash(dash);
      ctx.beginPath();
      let previousAvailable = false;
      for (const sample of samples) {
        const value = sample[key];
        if (value !== null) {
          if (previousAvailable) ctx.lineTo(x(sample.at), y(value));
          else ctx.moveTo(x(sample.at), y(value));
        }
        previousAvailable = value !== null;
      }
      ctx.stroke();
      for (const sample of samples) {
        if (sample[key] === null) continue;
        ctx.beginPath();
        ctx.arc(x(sample.at), y(sample[key]), 3, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.setLineDash([]);
  }

  function remember(at, message) {
    records.unshift({ at, message });
    records.length = Math.min(records.length, capacity);
    log.replaceChildren();
    for (const record of records) {
      const row = add(log, 'li');
      add(row, 'span', record.message, 'item-title');
      add(row, 'time', time.format(record.at), 'muted').dateTime = new Date(record.at).toISOString();
    }
  }

  function showFailure(reason, nextAction = '「다시 조회」를 눌러 확인하세요.') {
    previousAttempt = { failure: reason };
    showCurrent('error', `PC 조회 실패 · ${reason} ${nextAction}`);
    remember(Date.now(), reason);
  }

  refresh.addEventListener('click', async () => {
    if (refresh.getAttribute('aria-disabled') === 'true') return;
    refresh.setAttribute('aria-disabled', 'true');
    refresh.textContent = '조회 중…';
    grid.setAttribute('aria-busy', 'true');
    lower.setAttribute('aria-busy', 'true');
    showCurrent('loading', '조회 중… 이 PC의 상태를 읽고 있습니다.');
    try {
      const response = await api.get('/api/pc/status');
      const sample = response?.ok === true ? readSample(response.data) : null;
      if (!sample) {
        const code = response?.error?.code;
        const message = response?.ok ? '응답의 실측 출처 또는 측정 시각을 확인할 수 없습니다.'
          : code === 'NOT_ALLOWED' ? '이 앱 버전에서는 학생 PC 조회를 지원하지 않습니다.'
            : ['TIMEOUT', 'REQUEST_TIMEOUT'].includes(code) ? 'PC 조회 시간이 초과됐습니다.'
              : '이번 PC 상태를 확인하지 못했습니다.';
        showFailure(message, code === 'NOT_ALLOWED' ? '제공 카드 「내 PC 상태」에서 확인하세요.' : undefined);
        return;
      }
      const measuredAt = dateTime.format(sample.at);
      const summary = sample.missing.length === titles.length + 2 ? '모든 항목 확인 불가'
        : sample.missing.length ? '일부 항목 확인 불가' : '표시 항목 모두 조회';
      const nextAction = sample.missing.length
        ? ` · ${sample.missing.join(', ')}. 해당 항목의 이유를 확인한 뒤 「다시 조회」를 누르세요.` : '';
      showCurrent(sample.missing.length ? 'empty' : 'ok', `PC 실측 · ${measuredAt} · ${summary}${nextAction}`, sample);
      previousAttempt = { sample };
      lastMeasuredAt = sample.at;
      remember(sample.at, `PC 실측 · ${summary}${sample.missing.length ? ` · ${sample.missing.join(', ')}` : ''}`);
      if (sample.cpuPercent !== null || sample.memoryPercent !== null || samples.length) {
        samples.push(sample);
        if (samples.length > capacity) samples.shift();
        showTrend();
      }
    } catch {
      showFailure('이번 PC 상태를 확인하지 못했습니다.');
    } finally {
      refresh.textContent = '다시 조회';
      refresh.removeAttribute('aria-disabled');
      grid.removeAttribute('aria-busy');
      lower.removeAttribute('aria-busy');
    }
  });

  refresh.disabled = typeof api?.get !== 'function';
  showCurrent('empty', '아직 조회하지 않았습니다.');
  if (refresh.disabled) feedback.textContent = '이 앱 버전에서는 학생 PC 조회를 지원하지 않습니다.';
  showTrend();
  add(log, 'li', '이 탭에서 조회한 기록이 여기에 쌓입니다.');

  return {
    root,
    showMode(mode) {
      demoNotice.hidden = mode !== 'demo';
      sdpLabel.textContent = mode === 'disconnected' || mode === 'demo' ? 'SDP 미연결' : 'SDP 상태 확인 불가';
    },
  };
}

export function createStudentView({ api } = {}) {
  let pcDashboard;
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
    renderStatus({ devices, sessions, notifications, diagnostics, mode }) {
      const root = document.createElement('div');
      pcDashboard ??= createPcDashboard(api);
      pcDashboard.showMode(mode);
      root.append(pcDashboard.root);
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
