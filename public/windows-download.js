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
      if (typeof window.track === 'function') window.track('windows_download_requested', { os: 'win', version: '0.2.1' });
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
