(() => {
  const section = document.querySelector('#pricing');
  const controls = section.querySelector('.cost-years');
  const plot = section.querySelector('.cost-plot');
  const buttons = controls.querySelectorAll('button');
  const labels = { 1: 'One year', 3: 'Three years', 5: 'Five years' };
  const monthly = 10;
  const maxMonths = 60;

  // One bar per monthly payment. Keep the same dollar scale at every duration.
  const bars = Array.from({ length: maxMonths }, (_, index) => {
    const bar = document.createElement('i');
    bar.style.height = (index + 1) / maxMonths * 100 + '%';
    return bar;
  });
  plot.append(...bars);

  function show(years) {
    const months = years * 12;
    buttons.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.years) === years));
    section.querySelector('[data-horizon]').textContent = labels[years];
    section.querySelector('[data-total]').textContent = '$' + monthly * months;
    section.querySelector('[data-duration]').textContent = 'Over ' + labels[years].toLowerCase();
    bars.forEach((bar, i) => bar.classList.toggle('beyond', i >= months));
  }

  buttons.forEach(button => button.addEventListener('click', () => {
    if (button.getAttribute('aria-pressed') === 'true') return;
    const years = Number(button.dataset.years);
    show(years);
    if (typeof track === 'function') track('pricing_compare', { location: 'after_faq', comparison_years: years });
  }));
  controls.hidden = false;
})();
