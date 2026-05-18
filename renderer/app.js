// ── State ─────────────────────────────────────────────────────────────────────

const TIMEZONES = [
  { value: 'America/New_York',    label: 'Eastern Time (ET)' },
  { value: 'America/Chicago',     label: 'Central Time (CT)' },
  { value: 'America/Denver',      label: 'Mountain Time (MT)' },
  { value: 'America/Los_Angeles', label: 'Pacific Time (PT)' },
  { value: 'America/Anchorage',   label: 'Alaska Time' },
  { value: 'Pacific/Honolulu',    label: 'Hawaii Time' },
  { value: 'Europe/London',       label: 'London (GMT/BST)' },
  { value: 'Europe/Paris',        label: 'Central Europe (CET)' },
  { value: 'Asia/Riyadh',        label: 'Riyadh (AST)' },
  { value: 'Asia/Kolkata',       label: 'India (IST)' },
  { value: 'Asia/Tokyo',         label: 'Japan (JST)' },
  { value: 'Australia/Sydney',   label: 'Sydney (AEST)' },
];

// Steps used in the new-user flow (in order).
// Phone/verify skipped until Twilio is active.
const NEW_USER_STEPS  = ['name-school', 'timezone', 'phone', 'canvas', 'scraping', 'confirm'];
const RESYNC_STEPS    = ['canvas', 'scraping', 'confirm'];

let state = {
  step:      'welcome',
  isResync:  false,
  name:      '',
  school:    '',
  timezone:  '',
  phone:     '',
  courses:   [],    // [{ id, name, selected }]
  icalUrl:   '',
  results:   [],    // [{ id, name, courseName, assignments[], status }]
};

// ── Router ────────────────────────────────────────────────────────────────────

const screens = {
  welcome:     renderWelcome,
  'name-school': renderNameSchool,
  timezone:    renderTimezone,
  phone:       renderPhone,
  verify:      renderVerify,
  canvas:      renderCanvas,
  'course-select': renderCourseSelect,
  scraping:    renderScraping,
  confirm:     renderConfirm,
  done:        renderDone,
};

function render() {
  const root = document.getElementById('app');
  root.innerHTML = screens[state.step]();
  attachListeners();
}

// ── Progress dots ─────────────────────────────────────────────────────────────

function progressDots() {
  const steps = state.isResync ? RESYNC_STEPS : NEW_USER_STEPS;
  const idx   = steps.indexOf(state.step);
  if (idx === -1) return '';
  return `<div class="progress-bar">
    ${steps.map((_, i) => `<div class="progress-dot ${i < idx ? 'complete' : i === idx ? 'active' : ''}"></div>`).join('')}
  </div>`;
}

// ── Screens ───────────────────────────────────────────────────────────────────

function renderWelcome() {
  return `
    <div class="drag-region"></div>
    <div class="content">
      <div class="welcome-hero">
        <div class="welcome-leaf">🌿</div>
        <div class="welcome-tagline">Your semester,<br>handled.</div>
        <div class="welcome-sub">Remi reads your syllabi and Canvas calendar, then texts you before every deadline. Set it up once — relax all semester.</div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-new">Get started</button>
        <button class="btn btn-secondary" id="btn-resync">Resync my courses</button>
      </div>
    </div>`;
}

function renderNameSchool() {
  const schools = [
    { key: 'gmu', label: 'George Mason University' },
    { key: 'psu', label: 'Penn State' },
  ];
  return `
    <div class="drag-region"></div>
    ${progressDots()}
    <div class="content">
      <div class="step-title">Hey, what's your name?</div>
      <div class="step-sub">This is how Remi will address you in every text.</div>
      <div class="field">
        <label>First name</label>
        <input id="inp-name" type="text" placeholder="Alex" value="${esc(state.name)}" autocomplete="off" />
        <div class="error-msg" id="err-name">Please enter your first name.</div>
      </div>
      <div class="field">
        <label>Your school</label>
        <div class="school-cards">
          ${schools.map(s => `
            <div class="school-card ${state.school === s.key ? 'active' : ''}" data-school="${s.key}">
              <div class="school-name">${s.label}</div>
              <div class="school-radio"><div class="school-radio-dot"></div></div>
            </div>`).join('')}
        </div>
        <div class="error-msg" id="err-school">Please select your school.</div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-next">Continue</button>
      </div>
    </div>`;
}

function renderTimezone() {
  const detected = window.remi.getTimezone();
  const tz = state.timezone || detected;
  const options = TIMEZONES.map(t =>
    `<option value="${t.value}" ${t.value === tz ? 'selected' : ''}>${t.label}</option>`
  ).join('');
  return `
    <div class="drag-region"></div>
    ${progressDots()}
    <div class="content">
      <div class="step-title">Your timezone</div>
      <div class="step-sub">Remi uses this to show deadlines in your local time.</div>
      <div class="field">
        <label>Timezone</label>
        <select id="inp-timezone">${options}</select>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-next">Continue</button>
        <button class="btn btn-secondary" id="btn-back">Back</button>
      </div>
    </div>`;
}

function renderPhone() {
  return `
    <div class="drag-region"></div>
    ${progressDots()}
    <div class="content">
      <div class="step-title">Your phone number</div>
      <div class="step-sub">Remi sends reminders by text.</div>
      <div class="field">
        <label>Phone number</label>
        <input id="inp-phone" type="tel" placeholder="+1 (555) 555-5555" value="${esc(state.phone)}" autocomplete="tel" />
        <div class="field-hint">Include country code — e.g. +1 for US, +966 for Saudi Arabia.</div>
        <div class="error-msg" id="err-phone"></div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-next">Continue</button>
        ${!state.isResync ? `<button class="btn btn-secondary" id="btn-back">Back</button>` : ''}
      </div>
    </div>`;
}

function renderVerify() {
  return `
    <div class="drag-region"></div>
    ${progressDots()}
    <div class="content">
      <div class="step-title">Check your texts</div>
      <div class="step-sub">We sent a 6-digit code to ${esc(state.phone)}.</div>
      <div class="field">
        <label>Verification code</label>
        <input id="inp-code" class="code-input" type="text" inputmode="numeric" maxlength="6" placeholder="——————" autocomplete="one-time-code" />
        <div class="error-msg" id="err-code"></div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-next" disabled>Verify</button>
        <button class="btn btn-secondary" id="btn-back">Change number</button>
      </div>
    </div>`;
}

function renderCanvas() {
  return `
    <div class="drag-region"></div>
    ${progressDots()}
    <div class="content">
      <div class="step-title">Log into Canvas</div>
      <div class="step-sub">A window will open with your university's real login page. Sign in normally — your credentials never touch Remi.</div>
      <div class="canvas-waiting" id="canvas-waiting" style="display:none">
        <div class="spinner"></div>
        <p>Waiting for Canvas login to complete…</p>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-canvas-login">Open Canvas login</button>
      </div>
    </div>`;
}

function renderCourseSelect() {
  const items = state.courses.map(c => `
    <div class="course-item ${c.selected ? 'checked' : ''}" data-id="${c.id}">
      <div class="course-checkbox">
        <svg width="10" height="8" viewBox="0 0 10 8" fill="none">
          <path d="M1 4L3.5 6.5L9 1" stroke="white" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </div>
      <div class="course-item-name">${esc(c.name)}</div>
    </div>`).join('');
  const selectedCount = state.courses.filter(c => c.selected).length;
  return `
    <div class="drag-region"></div>
    ${progressDots()}
    <div class="content">
      <div class="step-title">Your courses</div>
      <div class="step-sub">Remi found these courses on Canvas. Uncheck any you want to exclude.</div>
      <div class="course-list">${items}</div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-next" ${selectedCount === 0 ? 'disabled' : ''}>
          Continue with ${selectedCount} course${selectedCount !== 1 ? 's' : ''}
        </button>
      </div>
    </div>`;
}

function renderScraping() {
  const items = state.results.map(r => {
    let icon, count;
    if (r.status === 'pending')  { icon = '○'; count = ''; }
    if (r.status === 'working')  { icon = '⟳'; count = ''; }
    if (r.status === 'done')     { icon = '✓'; count = `${r.assignments.length} assignment${r.assignments.length !== 1 ? 's' : ''}`; }
    if (r.status === 'no-file')  { icon = '–'; count = 'No syllabus found'; }
    if (r.status === 'error')    { icon = '!'; count = 'Error'; }
    const spinning = r.status === 'working' ? 'spinning' : '';
    return `
      <div class="scrape-item" id="scrape-${r.id}">
        <div class="scrape-icon ${spinning}">${icon}</div>
        <div class="scrape-item-name">${esc(r.name)}</div>
        <div class="scrape-item-count">${count}</div>
      </div>`;
  }).join('');
  return `
    <div class="drag-region"></div>
    ${progressDots()}
    <div class="content">
      <div class="step-title">Reading your syllabi</div>
      <div class="step-sub">Remi is looking for assignments in each course's syllabus.</div>
      <div class="scrape-list">${items}</div>
    </div>`;
}

function renderConfirm() {
  const courseBlocks = state.results.map((r, i) => {
    const assignments = r.assignments.length > 0
      ? r.assignments.map(a => `
          <div class="confirm-assignment">
            <div class="confirm-assignment-title">${esc(a.title)}</div>
            <div class="confirm-assignment-date">${formatDate(a.due_date)}</div>
          </div>`).join('')
      : `<div class="confirm-empty">Covered by Canvas calendar — no syllabus assignments found.</div>`;
    return `
      <div class="confirm-course" id="confirm-course-${i}">
        <div class="confirm-course-header" data-idx="${i}">
          <div class="confirm-course-name">${esc(r.name)}</div>
          <div class="confirm-chevron">▼</div>
        </div>
        <div class="confirm-course-body">
          ${assignments}
        </div>
      </div>`;
  }).join('');
  const total = state.results.reduce((n, r) => n + r.assignments.length, 0);
  return `
    <div class="drag-region"></div>
    ${progressDots()}
    <div class="content">
      <div class="step-title">Here's what Remi found</div>
      <div class="step-sub">${total} assignment${total !== 1 ? 's' : ''} across ${state.results.length} course${state.results.length !== 1 ? 's' : ''}. Remi will remind you before each one.</div>
      ${courseBlocks}
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-submit">Looks good — I'm in</button>
        <div class="error-msg" id="err-submit"></div>
      </div>
    </div>`;
}

function renderDone() {
  return `
    <div class="drag-region"></div>
    <div class="content">
      <div class="done-hero">
        <div class="done-icon">🌿</div>
        <div class="done-title">You're all set.</div>
        <div class="done-sub">Remi's got your semester. Check your texts — your first weekly digest is on its way.</div>
      </div>
      <div class="btn-row">
        <button class="btn btn-primary" id="btn-close">Close</button>
      </div>
    </div>`;
}

// ── Event listeners ───────────────────────────────────────────────────────────

function attachListeners() {
  switch (state.step) {
    case 'welcome':        return attachWelcome();
    case 'name-school':    return attachNameSchool();
    case 'timezone':       return attachTimezone();
    case 'phone':          return attachPhone();
    case 'verify':         return attachVerify();
    case 'canvas':         return attachCanvas();
    case 'course-select':  return attachCourseSelect();
    case 'scraping':       return startScraping();
    case 'confirm':        return attachConfirm();
    case 'done':           return attachDone();
  }
}

function attachWelcome() {
  document.getElementById('btn-new').onclick = async () => {
    const stored = await window.remi.loadStore();
    state.isResync = false;
    state.name     = stored.name     || '';
    state.school   = stored.school   || '';
    state.timezone = stored.timezone || '';
    state.step = 'name-school';
    render();
  };
  document.getElementById('btn-resync').onclick = async () => {
    const stored = await window.remi.loadStore();
    state.isResync = true;
    state.name     = stored.name     || '';
    state.school   = stored.school   || '';
    state.timezone = stored.timezone || '';
    state.phone    = stored.phone    || '';
    state.step = 'canvas';
    render();
  };
}

function attachNameSchool() {
  document.querySelectorAll('.school-card').forEach(card => {
    card.onclick = () => {
      state.school = card.dataset.school;
      document.querySelectorAll('.school-card').forEach(c => c.classList.remove('active'));
      card.classList.add('active');
    };
  });
  document.getElementById('btn-next').onclick = () => {
    const name = document.getElementById('inp-name').value.trim();
    let valid = true;
    if (!name) { showError('err-name'); valid = false; }
    if (!state.school) { showError('err-school'); valid = false; }
    if (!valid) return;
    state.name = name;
    state.step = 'timezone';
    render();
  };
}

function attachTimezone() {
  document.getElementById('btn-next').onclick = () => {
    state.timezone = document.getElementById('inp-timezone').value;
    state.step = 'phone';
    render();
  };
  document.getElementById('btn-back').onclick = () => { state.step = 'name-school'; render(); };
}

function attachPhone() {
  const btn = document.getElementById('btn-next');
  btn.onclick = () => {
    const raw   = document.getElementById('inp-phone').value.trim();
    const phone = raw.replace(/[\s\-().]/g, '');
    if (!phone.startsWith('+') || phone.length < 8) {
      showError('err-phone', 'Enter a valid phone number with country code (e.g. +17031234567).');
      return;
    }
    state.phone = phone;
    state.step = 'canvas';
    render();
  };
  const back = document.getElementById('btn-back');
  if (back) back.onclick = () => { state.step = 'timezone'; render(); };
}

function attachVerify() {
  const inp = document.getElementById('inp-code');
  const btn = document.getElementById('btn-next');

  inp.oninput = () => {
    const val = inp.value.replace(/\D/g, '').slice(0, 6);
    inp.value = val;
    btn.disabled = val.length < 6;
    if (val.length === 6) btn.click();
  };

  btn.onclick = async () => {
    const code = inp.value.trim();
    btn.disabled = true;
    btn.textContent = 'Verifying…';
    const res = await window.remi.verifyConfirm(state.phone, code);
    if (res.error || !res.verified) {
      btn.disabled = false;
      btn.textContent = 'Verify';
      showError('err-code', 'Incorrect code. Try again.');
      return;
    }
    state.step = 'canvas';
    render();
  };

  document.getElementById('btn-back').onclick = () => { state.step = 'phone'; render(); };
}

function attachCanvas() {
  document.getElementById('btn-canvas-login').onclick = async () => {
    document.getElementById('btn-canvas-login').style.display = 'none';
    document.getElementById('canvas-waiting').style.display = 'flex';
    try {
      await window.remi.loginCanvas(state.school);
      const courses = await window.remi.fetchCourses();
      state.courses = courses.map(c => ({ ...c, selected: true }));
      state.step = 'course-select';
      render();
    } catch (err) {
      document.getElementById('canvas-waiting').style.display = 'none';
      document.getElementById('btn-canvas-login').style.display = 'block';
      document.getElementById('btn-canvas-login').textContent = 'Try again';
    }
  };
}

function attachCourseSelect() {
  document.querySelectorAll('.course-item').forEach(item => {
    item.onclick = () => {
      const id  = item.dataset.id;
      const course = state.courses.find(c => c.id === id);
      course.selected = !course.selected;
      item.classList.toggle('checked', course.selected);
      const selected = state.courses.filter(c => c.selected).length;
      const btn = document.getElementById('btn-next');
      btn.disabled = selected === 0;
      btn.textContent = `Continue with ${selected} course${selected !== 1 ? 's' : ''}`;
    };
  });
  document.getElementById('btn-next').onclick = () => {
    const selected = state.courses.filter(c => c.selected);
    state.results = selected.map(c => ({ ...c, courseName: null, assignments: [], status: 'pending' }));
    state.step = 'scraping';
    render();
  };
}

async function startScraping() {
  // Fetch iCal URL in parallel with the first course scrape
  const icalPromise = window.remi.fetchIcalUrl().then(url => { state.icalUrl = url || ''; });

  for (const result of state.results) {
    updateScrapeItem(result.id, 'working');
    try {
      const data = await window.remi.scrapeCourse(result.id);
      result.courseName  = data.courseName || result.name;
      result.assignments = data.assignments || [];
      result.status      = data.assignments && data.assignments.length > 0 ? 'done' : 'no-file';
    } catch {
      result.status = 'error';
    }
    updateScrapeItem(result.id, result.status, result.assignments.length);
  }

  await icalPromise;
  state.step = 'confirm';
  render();
}

function updateScrapeItem(id, status, count) {
  const el = document.getElementById(`scrape-${id}`);
  if (!el) return;
  const icons = { pending: '○', working: '⟳', done: '✓', 'no-file': '–', error: '!' };
  el.querySelector('.scrape-icon').textContent = icons[status] || '○';
  el.querySelector('.scrape-icon').className = `scrape-icon${status === 'working' ? ' spinning' : ''}`;
  if (count !== undefined) {
    el.querySelector('.scrape-item-count').textContent =
      status === 'no-file' ? 'No syllabus found' : `${count} assignment${count !== 1 ? 's' : ''}`;
  }
}

function attachConfirm() {
  document.querySelectorAll('.confirm-course-header').forEach(header => {
    header.onclick = () => {
      const course = document.getElementById(`confirm-course-${header.dataset.idx}`);
      course.classList.toggle('collapsed');
    };
  });

  document.getElementById('btn-submit').onclick = async () => {
    const btn = document.getElementById('btn-submit');
    btn.disabled = true;
    btn.textContent = 'Setting up Remi…';

    const payload = {
      phone:    state.phone,
      name:     state.name,
      school:   state.school,
      timezone: state.timezone,
      icalUrl:  state.icalUrl,
      courses:  state.results.map(r => ({
        canvasCourseId: r.id,
        courseName:     r.courseName || r.name,
        assignments:    r.assignments,
      })),
    };

    const res = await window.remi.onboard(payload);
    if (res.error) {
      btn.disabled = false;
      btn.textContent = 'Looks good — I\'m in';
      showError('err-submit', res.error);
      return;
    }

    // Persist name/school/timezone for future resyncs
    await window.remi.saveStore({ name: state.name, school: state.school, timezone: state.timezone, phone: state.phone });

    state.step = 'done';
    render();
  };
}

function attachDone() {
  document.getElementById('btn-close').onclick = () => window.close();
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showError(id, msg) {
  const el = document.getElementById(id);
  if (!el) return;
  if (msg) el.textContent = msg;
  el.classList.add('visible');
}

function formatDate(iso) {
  if (!iso) return 'TBD';
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
  });
}

// ── Boot ──────────────────────────────────────────────────────────────────────

render();
