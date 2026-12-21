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
  const send = (name, data) => {
    if (typeof window.track === 'function') window.track(name, { os: 'win', version, ...data });
  };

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
          <p>If a blue Windows warning appears, <b>More info</b> shows the file name and publisher.</p>
          <details>
            <summary>Installation details ${glyph('m6 9 6 6 6-6')}</summary>
            <p>The setup wizard needs administrator access. Save your work before activating the block, as your browser may close. Nogoon changes DNS settings, the hosts file and browser policies. If Controlled Folder Access is on, Nogoon tries to turn it off while editing the hosts file, then restore it. The free block restores your settings after 72 hours.</p>
            <a class="ngw-release" href="${release}" target="_blank" rel="noopener noreferrer">Release and checksum on GitHub ↗</a>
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
    <div class="ngw-bottom">
      <a class="ngw-retry" href="/api/windows?action=download">${glyph('M3 11a9 9 0 1 1 2 7M3 4v7h7')} Download again</a>
      <a href="mailto:support@nogoon.io">${glyph('M3 14v-2a9 9 0 0 1 18 0v5q0 4-5 4h-3M3 11h4v7H5a2 2 0 0 1-2-2v-5Zm18 0h-4v7h2a2 2 0 0 0 2-2v-5Z')} 24/7 support<span>support@nogoon.io</span></a>
    </div>`;

  function showHelp(button) {
    if (!document.body || document.querySelector('dialog.ngw')) return;
    const dialog = document.createElement('dialog');
    if (!dialog.showModal) return;
    dialog.className = 'ngw';
    dialog.setAttribute('aria-labelledby', 'ngw-title');
    dialog.innerHTML = dialogContent;
    const opened = Date.now();
    setupDemo(dialog, 'windows_help');
    dialog.querySelector('.ngw-retry').addEventListener('click', () => {
      send('download_click', { location: 'windows_help_retry' });
      send('windows_help_retry');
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
    send('windows_help_shown', { source: 'download' });
  }

  if (installPage) {
    // The standalone page already records both download events inline.
    const download = document.querySelector('main a.button');
    const example = document.querySelector('main .ngw-example');
    if (example) {
      example.insertAdjacentHTML('afterbegin', smartScreen);
      setupDemo(example, 'windows_install_page');
    }
    download.addEventListener('click', () => showHelp(download));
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
