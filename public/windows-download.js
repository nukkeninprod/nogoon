(() => {
  const platform = new URLSearchParams(location.search).get('platform');
  const pickerIcon = document.querySelector('.platform [data-os="windows"] .os-icon');
  if (pickerIcon && platform === 'mac') return;
  if (platform !== 'windows' && !/Windows NT/.test(navigator.userAgent)) return;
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
  const version = '0.2.1';
  const file = 'Nogoon-Setup-' + version + '.exe';
  const send = (name, data) => { if (typeof window.track === 'function') window.track(name, Object.assign({ os: 'win', version }, data)); };
  // After the click the installer downloads in the background. Windows then
  // shows a blue SmartScreen warning, so the page says what to click.
  const helpCss = '.ng-wh{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(6,12,27,.78);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);overflow:auto;animation:ng-wh-in .2s ease}'
    + '@keyframes ng-wh-in{from{opacity:0}to{opacity:1}}'
    + '.ng-wh *{box-sizing:border-box}'
    + '.ng-wh-card{position:relative;width:100\x25;max-width:620px;margin:auto;padding:30px 30px 24px;border-radius:18px;background:#0f1a30;border:1px solid rgba(161,234,251,.18);color:#f4f8ff;font:400 16px/1.5 Inter,-apple-system,"Segoe UI",sans-serif;letter-spacing:-.01em;text-align:left;box-shadow:0 0 60px rgba(67,183,255,.18),0 30px 60px rgba(0,0,0,.55)}'
    + '.ng-wh-close{position:absolute;top:14px;right:14px;width:34px;height:34px;border-radius:50\x25;border:1px solid rgba(255,255,255,.22);background:transparent;color:#fff;font:400 20px/1 Inter,sans-serif;cursor:pointer}'
    + '.ng-wh-close:hover{background:rgba(255,255,255,.1)}'
    + '.ng-wh p{text-align:left}.ng-wh-tag{display:inline-flex;align-items:center;gap:8px;margin:0 0 10px;color:#a1eafb;font-size:14px;font-weight:600}'
    + '.ng-wh-tag svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}'
    + '.ng-wh h2{margin:0 40px 18px 0;padding:0;text-align:left;text-transform:none;color:#fff;font:700 24px/1.2 Inter,-apple-system,"Segoe UI",sans-serif;letter-spacing:-.03em}'
    + '.ng-wh ol{list-style:none;margin:0;padding:0;counter-reset:ngwh}'
    + '.ng-wh li{position:relative;margin:0 0 16px;padding:0 0 0 42px;text-align:left;counter-increment:ngwh}'
    + '.ng-wh li::before{content:counter(ngwh);position:absolute;left:0;top:0;width:28px;height:28px;border-radius:50\x25;background:#a1eafb;color:#081426;font-weight:700;font-size:15px;display:flex;align-items:center;justify-content:center}'
    + '.ng-wh li strong{color:#fff;font-weight:650}'
    + '.ng-wh li p{margin:2px 0 0;color:#b9c7dd;font-size:15px}'
    + '.ng-wh li b{color:#fff;font-weight:650}'
    + '.ng-wh-shots{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin:12px 0 0}'
    + '.ng-wh-shot{padding:14px 14px 12px;border-radius:4px;background:#0067c0;color:#fff;font:400 12px/1.35 "Segoe UI",Inter,sans-serif;letter-spacing:0;min-height:126px;display:flex;flex-direction:column}'
    + '.ng-wh-shot em{display:block;margin:0 0 6px;font:400 16px/1.2 "Segoe UI",Inter,sans-serif;font-style:normal}'
    + '.ng-wh-shot span{opacity:.85}'
    + '.ng-wh-shot u{align-self:flex-start;margin-top:6px}'
    + '.ng-wh-row{display:flex;gap:6px;justify-content:flex-end;margin-top:auto;padding-top:10px}'
    + '.ng-wh-row i{font-style:normal;padding:4px 10px;background:rgba(255,255,255,.22);white-space:nowrap}'
    + '.ng-wh-hit{outline:2px solid #ffe066;outline-offset:3px;border-radius:2px;animation:ng-wh-pulse 1.4s ease-in-out infinite}'
    + '@keyframes ng-wh-pulse{50\x25{outline-offset:6px}}'
    + '.ng-wh-why{margin:4px 0 0;padding:12px 14px;border-radius:10px;background:rgba(161,234,251,.07);color:#b9c7dd;font-size:14px}'
    + '.ng-wh-foot{display:flex;flex-wrap:wrap;gap:6px 18px;margin:14px 0 0;color:#8fa1bd;font-size:14px}'
    + '.ng-wh-foot a{color:#a1eafb}'
    + '@media (max-width:560px){.ng-wh{padding:10px;align-items:flex-start}.ng-wh-card{padding:24px 18px 18px}.ng-wh h2{font-size:21px}.ng-wh-shots{grid-template-columns:1fr}}'
    + '@media (prefers-reduced-motion:reduce){.ng-wh,.ng-wh-hit{animation:none}}';
  const helpHtml = '<div class="ng-wh-card" role="dialog" aria-modal="true" aria-labelledby="ng-wh-title">'
    + '<button class="ng-wh-close" type="button" aria-label="Close">\u00d7</button>'
    + '<p class="ng-wh-tag"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>Your download has started</p>'
    + '<h2 id="ng-wh-title">Here is what Windows will ask you</h2>'
    + '<ol>'
    + '<li><strong>Open ' + file + '</strong><p>It is in your browser\u2019s downloads, at the top right. If the browser asks, choose <b>Keep</b>.</p></li>'
    + '<li><strong>Windows shows a blue screen</strong><p>Click <b>More info</b>, then <b>Run anyway</b>.</p>'
    + '<div class="ng-wh-shots" aria-hidden="true">'
    + '<div class="ng-wh-shot"><em>Windows protected your PC</em><span>Microsoft Defender SmartScreen prevented an unrecognized app from starting.</span><u class="ng-wh-hit">More info</u><div class="ng-wh-row"><i>Don\u2019t run</i></div></div>'
    + '<div class="ng-wh-shot"><em>Windows protected your PC</em><span>App: ' + file + '<br>Publisher: Unknown publisher</span><div class="ng-wh-row"><i class="ng-wh-hit">Run anyway</i><i>Don\u2019t run</i></div></div>'
    + '</div></li>'
    + '<li><strong>Click Yes</strong><p>Windows asks permission to install. Then start your free 72-hour block.</p></li>'
    + '</ol>'
    + '<p class="ng-wh-why">Why the blue screen? Windows shows it for apps it does not recognise yet. Nogoon for Windows is new and not code-signed yet.</p>'
    + '<p class="ng-wh-foot"><span>Nothing downloaded? <a class="ng-wh-retry" href="/api/windows?action=download">Download again</a></span><span>Stuck? <a href="mailto:support@nogoon.io">support@nogoon.io</a></span></p>'
    + '</div>';
  let helpOpen = false;
  const showHelp = button => {
    if (helpOpen || !document.body) return;
    helpOpen = true;
    if (!document.getElementById('ng-wh-css')) {
      const style = document.createElement('style');
      style.id = 'ng-wh-css'; style.textContent = helpCss;
      document.head.appendChild(style);
    }
    const overlay = document.createElement('div');
    overlay.className = 'ng-wh';
    overlay.innerHTML = helpHtml;
    const opened = Date.now();
    const close = how => {
      if (!helpOpen) return;
      helpOpen = false;
      document.removeEventListener('keydown', onKey);
      overlay.remove();
      send('windows_help_closed', { how, seconds: Math.round((Date.now() - opened) / 1000) });
      if (button && typeof button.focus === 'function') button.focus();
    };
    const onKey = event => { if (event.key === 'Escape') close('escape'); };
    overlay.addEventListener('click', event => { if (event.target === overlay) close('backdrop'); });
    overlay.querySelector('.ng-wh-close').addEventListener('click', () => close('button'));
    overlay.querySelector('.ng-wh-retry').addEventListener('click', () => send('windows_help_retry', {}));
    document.addEventListener('keydown', onKey);
    document.body.appendChild(overlay);
    overlay.querySelector('.ng-wh-close').focus();
    send('windows_help_shown', {});
  };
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
      if (typeof window.track === 'function') window.track('windows_download_requested', { os: 'win', version });
      showHelp(button);
    });
  });
  const first = buttons[0];
  if (first) {
    // Every "Ask ChatGPT" link gets the Windows question.
    document.querySelectorAll('.ask-ai a').forEach(a => { a.href = 'https://chatgpt.com/?q=I\'m%20about%20to%20install%20Nogoon%20(nogoon.io)%2C%20a%20porn%20blocker%20app%20for%20Windows.%20It%20asks%20for%20administrator%20approval.%20According%20to%20its%20website%2C%20the%20app%20sets%20adult-filtering%20DNS%2C%20adds%20a%20hosts%20blocklist%2C%20and%20applies%20browser%20policies.%20The%20free%20block%20restores%20my%20previous%20settings%20after%2072%20hours.%20Does%20any%20of%20this%20sound%20malicious%20or%20harmful%2C%20or%20is%20it%20what%20a%20legitimate%20porn%20blocker%20would%20do%3F%20Answer%20briefly.'; });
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
