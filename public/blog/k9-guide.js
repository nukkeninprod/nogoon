(() => {
  const guide = document.querySelector('.finder');
  const choices = [...guide.querySelectorAll('.choice')];
  const answers = choices.map(link => document.getElementById(link.hash.slice(1)));

  // Match the reader navigation to the shareable chapter links, including the artwork.
  const sections = [...document.querySelectorAll('.prose section')];
  document.querySelectorAll('.contents nav a').forEach((link, index) => {
    link.href = '#' + sections[index].id;
  });

  function select(index) {
    choices.forEach((choice, i) => {
      if (i === index) choice.setAttribute('aria-current', 'location');
      else choice.removeAttribute('aria-current');
      answers[i].hidden = i !== index;
    });
  }

  // Keep the entire guide available to readers without JS and when printed.
  function followHash() {
    const index = choices.findIndex(link => link.hash === location.hash);
    if (index < 0) return;
    select(index);
    answers[index].scrollIntoView({ block: 'start', behavior: 'instant' });
  }
  guide.classList.add('enhanced');
  select(0);
  followHash();
  window.addEventListener('hashchange', followHash);
  document.querySelectorAll('.comp-table a').forEach(link => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const index = choices.findIndex(choice => link.hash === choice.hash);
      if (index !== -1) select(index);
    });
  });
  choices.forEach((link, index) => {
    link.addEventListener('click', event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      select(index);
      history.replaceState(null, '', link.hash);
      if (matchMedia('(max-width: 959px)').matches) {
        guide.querySelector('.picker').scrollIntoView({ block: 'start' });
      } else if (answers[index].getBoundingClientRect().top < 70) {
        answers[index].scrollIntoView({ block: 'start' });
      }
    });
  });

  const print = document.querySelector('.print');
  print.hidden = false;
  print.addEventListener('click', () => window.print());

  const snippet = document.getElementById('snippet');
  const url = snippet.querySelector('a').href;
  const status = document.getElementById('copy-status');
  const manual = document.querySelector('.note textarea');
  const buttons = document.querySelector('.copy-buttons');
  buttons.hidden = false;
  buttons.addEventListener('click', async event => {
    const button = event.target.closest('button');
    if (!button) return;
    const values = {
      text: snippet.textContent + '\n' + url,
      html: '<p>' + snippet.innerHTML + '</p>',
      url
    };
    const mode = button.dataset.copy;
    const text = values[mode];
    manual.hidden = true;
    try {
      await navigator.clipboard.writeText(text);
      status.textContent = { text: 'Text and link copied.', html: 'HTML copied.', url: 'Guide link copied.' }[mode];
    } catch {
      manual.value = text;
      manual.hidden = false;
      manual.focus();
      manual.select();
      status.textContent = 'Select and copy the text above.';
    }
  });
})();
