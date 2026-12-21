(() => {
  const platform = new URLSearchParams(location.search).get('platform');
  const installPage = /^\/windows-install(?:\.html)?\/?$/.test(location.pathname);
  const pickerIcon = document.querySelector('.platform [data-os="windows"] .os-icon');
  if (pickerIcon && platform === 'mac') return;
  if (!installPage && platform !== 'windows' && !/Windows NT/.test(navigator.userAgent)) return;
  const icon = '<svg width="24" height="24" style="flex-shrink:0" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 3h9v8H2zm11 0h9v8h-9zM2 13h9v8H2zm11 0h9v8h-9z"/></svg>';
  const buttons = document.querySelectorAll('a.download-btn');
  const windowsAnswers = {
    'Does this slow down my Mac?': ['Does the app need to stay open?', 'No. Once installed, the protection uses Windows network settings and a hosts blocklist. You can close Nogoon. Windows automatically removes the free block after 72 hours.'],
    'Can I also block Reddit or Twitter?': ['Can I also block Reddit or Twitter?', 'The Windows app currently uses its built-in adult-site blocklist. Optional blocking of Reddit, Twitter/X, and Tumblr is not included in this version.'],
    'Is this safe? What does the app actually do?': ['What does Nogoon change on Windows?', 'With your administrator approval, Nogoon sets adult-filtering DNS, adds a hosts blocklist, and applies browser policies. The free block restores your previous settings after 72 hours. The app sends installation outcomes to help us improve reliability; it does not collect your browsing history.']
  };
  document.querySelectorAll('.faq-item').forEach(item => {
    const question = item.querySelector('.faq-q');
    const answer = item.querySelector('.faq-a p');
    const content = windowsAnswers[question?.textContent.trim()];
    if (content && answer) { question.textContent = content[0]; answer.textContent = content[1]; }
  });
  // Match the exact Windows release. The browser only sees a download request,
  // so never report a completed transfer or installation from this dialog.
  const version = '0.2.1';
  const installer = 'Nogoon-Setup-' + version + '.exe';
  const release = 'https://github.com/nukkeninprod/nogoon/releases/tag/v' + version;
  const bytes = 78521580;
  const sha256 = '8aaa2003de773489c99c07c03e9ed66daddfae6c5540e06a0ae64b81962a37ef';
  const send = (name, data) => {
    if (typeof window.track === 'function') window.track(name, { os: 'win', version, ...data });
  };

  function fileChecker(dialog) {
    const input = dialog.querySelector('.ngw-input');
    const picker = dialog.querySelector('.ngw-picker');
    const status = dialog.querySelector('.ngw-status');
    const choose = dialog.querySelector('.ngw-choose');
    const messages = {
      checking: 'Comparing with the GitHub release…',
      match: 'Your file matches Nogoon ' + version + ' on GitHub. A match confirms the file contents. It can’t guarantee safety.',
      mismatch: 'This file does not match. Don’t run it. Check the version or contact support.',
      error: 'Couldn’t check the file. Try again or compare the SHA-256 below.',
    };
    function report(state) {
      status.dataset.state = state;
      status.textContent = messages[state];
      picker.disabled = state === 'checking';
      choose.textContent = picker.disabled ? 'Checking file…' : 'Choose another file';
    }
    // A retry starts a new download. Discard any result for the previous file.
    let revision = 0;
    dialog.querySelector('.ngw-retry').addEventListener('click', () => {
      revision++;
      status.textContent = '';
      delete status.dataset.state;
      picker.disabled = false;
      choose.textContent = 'Choose installer';
    });
    // Never upload the file or send its name, size, hash or result to analytics.
    async function check(file) {
      if (!file || picker.disabled) return;
      if (file.size !== bytes) return report('mismatch');
      const current = revision;
      report('checking');
      try {
        const digest = await window.crypto.subtle.digest('SHA-256', await file.arrayBuffer());
        const hex = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
        if (current === revision) report(hex === sha256 ? 'match' : 'mismatch');
      } catch {
        if (current === revision) report('error');
      }
    }
    picker.addEventListener('click', () => input.click());
    input.addEventListener('change', () => {
      check(input.files[0]);
      input.value = '';
    });
    picker.addEventListener('dragover', event => {
      event.preventDefault();
      picker.classList.add('ngw-over');
    });
    picker.addEventListener('dragleave', () => picker.classList.remove('ngw-over'));
    picker.addEventListener('drop', event => {
      event.preventDefault();
      picker.classList.remove('ngw-over');
      check(event.dataTransfer.files[0]);
    });
  }

  const glyph = path => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${path}"/></svg>`;
  const askWindows = 'https://chatgpt.com/?q=I\'m%20about%20to%20install%20Nogoon%20(nogoon.io)%2C%20a%20porn%20blocker%20app%20for%20Windows.%20It%20asks%20for%20administrator%20approval.%20According%20to%20its%20website%2C%20the%20app%20sets%20adult-filtering%20DNS%2C%20adds%20a%20hosts%20blocklist%2C%20and%20applies%20browser%20policies.%20The%20free%20block%20restores%20my%20previous%20settings%20after%2072%20hours.%20Does%20any%20of%20this%20sound%20malicious%20or%20harmful%2C%20or%20is%20it%20what%20a%20legitimate%20porn%20blocker%20would%20do%3F%20Answer%20briefly.';
  // The example is an animation, not an interactive Windows prompt.
  const smartScreen = `
    <div class="ngw-demo-bar">
      <span>Windows setup demo</span>
      <button type="button" class="ngw-motion" hidden></button>
    </div>
    <img class="ngw-movie" width="920" height="652"
      alt="Windows protected your PC. More info shows the app name and publisher. After installation, choose Block permanently or Block 72 hours (free) in Nogoon.">`;

  function setupDemo(panel, source) {
    const ask = panel.querySelector('.ngw-ask');
    if (ask) {
      ask.href = askWindows;
      ask.hidden = false;
      ask.addEventListener('click', () => send('click_ask_gpt', { location: source }));
    }
    const movie = panel.querySelector('.ngw-movie');
    const control = panel.querySelector('.ngw-motion');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let playing = false;
    function play(on) {
      playing = on;
      movie.src = on ? '/windows-smartscreen.gif' : '/windows-smartscreen.png';
      control.innerHTML = on
        ? glyph('M6 6h12v12H6z') + ' Stop GIF'
        : glyph('M6 4v16l13-8z') + ' Play GIF';
    }
    control.hidden = false;
    control.addEventListener('click', () => play(!playing));
    play(!reduced.matches);
  }

  const dialogContent = `
    <div class="ngw-top">
      <div class="ngw-stars" aria-hidden="true"></div>
      <div class="ngw-illustration" aria-hidden="true">
        <img src="/windows-folder.svg" alt="" width="270" height="200">
        <img src="/shield.svg" alt="" width="55" height="55">
      </div>
      <button type="button" class="ngw-close" aria-label="Close installation guide" autofocus>${glyph('M6 6l12 12M6 18 18 6')}</button>
      <div class="ngw-os">${icon} Windows 10 &amp; 11 <i></i> 64-bit</div>
      <h2 id="ngw-title">Install Nogoon</h2>
      <div class="ngw-file">${glyph('M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4')} ${installer}</div>
    </div>
    <div class="ngw-steps ngw-guide">
      <ol>
        <li>
          <h3>Open the installer</h3>
          <p>Open your <b>Downloads</b> folder and double-click <b>${installer}</b>.</p>
        </li>
        <li>
          <h3>Follow the setup wizard</h3>
          <p>If Windows shows the blue warning, select <b>More info</b> to see the file and publisher. If you’re unsure, choose <b>Don’t run</b>.</p>
          <details>
            <summary>Permissions &amp; file verification ${glyph('m6 9 6 6 6-6')}</summary>
            <p>The setup wizard needs administrator access. Save your work before activating the block, as your browser may close. Nogoon changes DNS settings, the hosts file and browser policies. If Controlled Folder Access is on, Nogoon tries to turn it off while editing the hosts file, then restore it. The free block restores your settings after 72 hours.</p>
            <button type="button" class="ngw-check">Verify installer</button>
          </details>
        </li>
        <li>
          <h3>Choose your block</h3>
          <p>In Nogoon, choose <b>Block permanently</b> ($9 once) or <b>Block 72 hours (free)</b>.</p>
          <p>Both options block porn sites on this PC.</p>
        </li>
      </ol>
      <div class="ngw-example">
        ${smartScreen}
        <h3>Why does Windows show this?</h3>
        <p>Nogoon for Windows is new, so SmartScreen may not recognize it yet. This installer isn’t digitally signed.</p>
        <p class="ngw-questions"><a class="ngw-ask" hidden target="_blank" rel="noopener noreferrer">Ask ChatGPT if it’s safe</a><span>or</span><a href="mailto:support@nogoon.io">Contact support</a></p>
      </div>
    </div>
    <div class="ngw-verify ph-no-capture" hidden>
      <button type="button" class="ngw-back">${glyph('M19 12H5m6-6-6 6 6 6')} Back to installation</button>
      <h3>Does your copy match?</h3>
      <p>Choose your installer to compare it with <a href="${release}" target="_blank" rel="noopener noreferrer">Nogoon ${version} on GitHub ↗</a>. Your browser checks the file on this device. Nothing is uploaded.</p>
      <input class="ngw-input ph-no-capture" type="file" accept=".exe" hidden>
      <button class="ngw-picker" type="button">
        ${glyph('M2 7V5a2 2 0 0 1 2-2h5l3 3h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V7Zm6 6h8m-4-4v8')}
        <span class="ngw-choose">Choose installer</span>
        <span>or drop the .exe file here</span>
      </button>
      <p class="ngw-status" role="status" aria-live="polite"></p>
      <details>
        <summary>Show expected SHA-256 ${glyph('m6 9 6 6 6-6')}</summary>
        <code>${sha256}</code>
      </details>
      <p class="ngw-info"><a href="https://learn.microsoft.com/en-us/windows/security/operating-system-security/virus-and-threat-protection/microsoft-defender-smartscreen/" target="_blank" rel="noopener noreferrer">Microsoft Defender SmartScreen</a> can warn about unfamiliar apps. This version is unsigned, so Windows can’t verify the publisher. If Windows blocks the file or you’re unsure, stop and contact support.</p>
    </div>
    <div class="ngw-bottom">
      <a class="ngw-retry" href="/api/windows?action=download">${glyph('M3 11a9 9 0 1 1 2 7M3 4v7h7')} Download again</a>
      <a href="mailto:support@nogoon.io">${glyph('M3 14v-2a9 9 0 0 1 18 0v5q0 4-5 4h-3M3 11h4v7H5a2 2 0 0 1-2-2v-5Zm18 0h-4v7h2a2 2 0 0 0 2-2v-5Z')} 24/7 support<span>support@nogoon.io</span></a>
    </div>`;

  function showHelp(button, startWithCheck = false) {
    if (!document.body || document.querySelector('dialog.ngw')) return;
    const dialog = document.createElement('dialog');
    if (!dialog.showModal) return;
    dialog.className = 'ngw';
    dialog.setAttribute('aria-labelledby', 'ngw-title');
    dialog.innerHTML = dialogContent;
    const steps = dialog.querySelector('.ngw-steps');
    const verify = dialog.querySelector('.ngw-verify');
    const check = dialog.querySelector('.ngw-check');
    const back = dialog.querySelector('.ngw-back');
    const opened = Date.now();
    function switchView(checking) {
      steps.hidden = checking;
      verify.hidden = !checking;
      dialog.querySelector('#ngw-title').textContent = checking ? 'Check your file' : 'Install Nogoon';
      dialog.scrollTop = 0;
      (checking ? back : check).focus({ preventScroll: true });
    }
    fileChecker(dialog);
    setupDemo(dialog, 'windows_help');
    check.addEventListener('click', () => switchView(true));
    back.addEventListener('click', () => switchView(false));
    dialog.querySelector('.ngw-retry').addEventListener('click', () => {
      send('download_click', { location: 'windows_help_retry' });
      send('windows_help_retry');
      if (!verify.hidden) switchView(false);
    });
    dialog.querySelector('.ngw-close').addEventListener('click', () => dialog.close('button'));
    dialog.addEventListener('click', event => {
      if (event.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close('backdrop');
    });
    dialog.addEventListener('close', () => {
      dialog.remove();
      button.focus({ preventScroll: true });
      send('windows_help_closed', { how: dialog.returnValue || 'escape', seconds: Math.round((Date.now() - opened) / 1000) });
    });
    document.body.appendChild(dialog);
    dialog.showModal();
    if (startWithCheck) switchView(true);
    send('windows_help_shown', { source: startWithCheck ? 'check_file' : 'download' });
  }

  if (installPage) {
    // The standalone page already records both download events inline.
    const download = document.querySelector('main a.button');
    const check = document.querySelector('[data-check-file]');
    const example = document.querySelector('main .ngw-example');
    if (example) {
      example.insertAdjacentHTML('afterbegin', smartScreen);
      setupDemo(example, 'windows_install_page');
    }
    download.addEventListener('click', () => showHelp(download));
    if (typeof document.createElement('dialog').showModal === 'function') {
      check.hidden = false;
      check.addEventListener('click', () => showHelp(check, true));
    }
    return;
  }

  if (buttons.length && document.head) {
    const css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = '/windows-help.css';
    document.head.appendChild(css);
  }
  const downloadLabel = 'Download for Windows Free';
  buttons.forEach(button => {
    button.href = '/api/windows?action=download';
    const osIcon = button.querySelector('.os-icon');
    if (osIcon && pickerIcon) {
      osIcon.replaceWith(pickerIcon.cloneNode(true));
      button.querySelector('span').textContent = downloadLabel;
    } else {
      button.innerHTML = icon + ' <span>' + downloadLabel + '</span>';
    }
    button.addEventListener('click', () => {
      send('windows_download_requested');
      showHelp(button);
    });
  });
  const first = buttons[0];
  if (first) {
    // Every "Ask ChatGPT" link gets the Windows question.
    document.querySelectorAll('.ask-ai a').forEach(a => { a.href = askWindows; });
    // The compact home row has room for the ChatGPT prompt and two checks.
    if (first.closest('.hero-download')) return;
    const help = document.createElement('p');
    help.style.cssText = 'font-size:13px;opacity:.75;margin-top:12px;text-align:center';
    const link = document.createElement('a');
    link.href = '/windows-install.html'; link.textContent = 'Windows installation help';
    link.style.cssText = 'color:inherit;text-decoration:underline';
    const ask = first.closest('.hero')?.querySelector('.ask-ai');
    if (ask) {
      ask.append(' \u00b7 ', link);
    } else {
      help.append(link); (first.closest('.download-btn-wrapper') || first).after(help);
    }
  }
})();
