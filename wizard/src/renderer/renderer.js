const $ = (id) => document.getElementById(id);

let countdownInterval = null;

let trialExpiresAt = null;
let retryAction = () => startBlock(false);
let previousScreen = 'home';
let installing = false;
const isWindows = navigator.userAgent.includes('Windows');

function startCountdown() {
  const DURATION = 72 * 60 * 60 * 1000;
  const key = 'nogoon_block_start';
  if (!localStorage.getItem(key)) localStorage.setItem(key, Date.now());
  const el = $('countdown');

  function tick() {
    const elapsed = Date.now() - parseInt(localStorage.getItem(key), 10);
    const remaining = Math.max(0, trialExpiresAt ? Date.parse(trialExpiresAt) - Date.now() : DURATION - elapsed);
    const h = Math.floor(remaining / 3600000);
    const m = Math.floor((remaining % 3600000) / 60000);
    const s = Math.floor((remaining % 60000) / 1000);
    el.textContent = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}:${String(s).padStart(2,'0')}`;
    if (remaining === 0) clearInterval(countdownInterval);
  }

  tick();
  countdownInterval = setInterval(tick, 1000);
}

const screens = {
  home: $('screen-home'),
  confirm: $('screen-confirm'),
  progress: $('screen-progress'),
  done: $('screen-done'),
  error: $('screen-error')
};

function show(name) {
  Object.entries(screens).forEach(([k, el]) => {
    el.classList.toggle('hidden', k !== name);
  });
}


function showDone(permanent, expiresAt) {
  if (expiresAt) trialExpiresAt = expiresAt;
  if (permanent) {
    $('done-title').textContent = 'Ongoing block active.';
    $('done-desc').textContent = 'No timer. An admin can restore settings.';
    $('btn-permanent-2').style.display = 'none';
    $('countdown').style.display = 'none';
    $('done-shield').classList.remove('hidden');
    if (countdownInterval) { clearInterval(countdownInterval); countdownInterval = null; }
  } else {
    $('done-title').textContent = 'Porn is blocked.';
    $('done-desc').textContent = 'Unblocks in:';
    $('btn-permanent-2').style.display = '';
    $('countdown').style.display = '';
    $('done-shield').classList.add('hidden');
    startCountdown();
  }
  show('done');
}

const CIRCUMFERENCE = 314.16;

function setRingProgress(pct) {
  const fill = $('ring-fill');
  if (!fill) return;
  fill.style.strokeDashoffset = CIRCUMFERENCE * (1 - pct / 100);
  $('ring-pct').textContent = Math.round(pct) + '%';
}

let fakeProgressTimer = null;

function startFakeProgress(label) {
  setRingProgress(0);
  $('progress-label').textContent = label || 'Installing…';
  let pct = 0;
  fakeProgressTimer = setInterval(() => {
    // Ease toward 95%, slow as it approaches
    const remaining = 95 - pct;
    pct += remaining * 0.045;
    setRingProgress(Math.min(pct, 95));
  }, 80);
}

function finishProgress(cb) {
  clearInterval(fakeProgressTimer);
  setRingProgress(100);
  setTimeout(cb, 400);
}

function confirmOngoing(from) {
  previousScreen = from;
  window.nogoon.trackEvent('cta_clicked', { type: 'permanent' });
  show('confirm');
  $('btn-cancel').focus();
}

async function startBlock(ongoing) {
  if (installing) return;
  if (isWindows && !confirm('Nogoon may close your browsers to apply the block. Save any work in your browser before continuing.')) return;
  installing = true;
  retryAction = () => startBlock(ongoing);
  show('progress');
  startFakeProgress(ongoing ? 'Applying the ongoing block…' : 'Blocking for 72 hours…');
  let result;
  try {
    result = await (ongoing ? window.nogoon.installPermanent() : window.nogoon.installFree());
  } catch (error) {
    result = { ok: false, error: error.message };
  }
  finishProgress(() => {
    installing = false;
    if (result?.ok) {
      showDone(ongoing || result.state === 'permanent', result.expiresAt);
    } else {
      $('error-msg').textContent = result?.error || 'Could not apply the block.';
      show('error');
    }
  });
}

$('btn-activate').addEventListener('click', () => startBlock(true));
$('btn-cancel').addEventListener('click', () => {
  show(previousScreen);
  $(previousScreen === 'done' ? 'btn-permanent-2' : 'btn-permanent').focus();
});
$('btn-free').addEventListener('click', () => {
  window.nogoon.trackEvent('cta_clicked', { type: '72h' });
  startBlock(false);
});
$('btn-retry').addEventListener('click', () => retryAction());
$('btn-permanent').addEventListener('click', () => confirmOngoing('home'));
$('btn-permanent-2').addEventListener('click', () => confirmOngoing('done'));

document.querySelector('.support-link a').addEventListener('click', (e) => {
  e.preventDefault();
  window.nogoon.openURL('mailto:support@nogoon.io');
});

// On startup: detect existing block state and skip home screen if already installed
(async () => {
  // Show Windows window controls and flag body for CSS
  if (navigator.platform.startsWith('Win') || navigator.userAgent.includes('Windows')) {
    document.body.classList.add('is-windows');
    document.getElementById('win-minimize').addEventListener('click', () => window.nogoon.minimizeWindow());
    document.getElementById('win-close').addEventListener('click', () => window.nogoon.closeWindow());
  }

  const { state, expiresAt } = await window.nogoon.checkState();
  if (state === 'permanent') {
    showDone(true);
  } else if (state === 'free') {
    showDone(false, expiresAt);
  }
  // else: show home screen (default)
})();
