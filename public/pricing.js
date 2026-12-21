(() => {
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const rows = [...document.querySelectorAll('.chart .row')];
  const options = document.querySelectorAll('[data-years]');
  const dollars = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });

  function compare(years) {
    const period = years + (years === 1 ? ' year' : ' years');
    document.querySelector('[data-period]').textContent = period;
    options.forEach(button => button.setAttribute('aria-pressed', Number(button.dataset.years) === years));

    const totals = rows.map(({ dataset }) =>
      dataset.once ? Number(dataset.once) : years * Number(dataset.yearly)
    );
    const largest = Math.max(...totals);
    rows.forEach((row, i) => {
      row.querySelector('b').textContent = dollars.format(totals[i]);
      const fill = row.querySelector('.track i');
      fill.style.setProperty('--pct', (totals[i] * 100 / largest) + '%');
      if (motion.matches && row.dataset.yearly) {
        fill.animate(
          [{ transform: 'scaleX(.18)' }, { transform: 'scaleX(1)' }],
          { duration: 460, delay: (i - 1) * 40, easing: 'ease-out', fill: 'backwards' }
        );
      }
    });
    document.querySelector('#results').textContent =
      period + '. ' + rows.map(row => row.firstElementChild.innerText).join('. ');
  }

  options.forEach(button => button.addEventListener('click', () => compare(Number(button.dataset.years))));

  const pass = document.querySelector('.pass');
  const stage = document.querySelector('.stage');
  stage.addEventListener('pointermove', e => {
    if (!motion.matches || e.pointerType !== 'mouse') return;
    const rect = stage.getBoundingClientRect();
    pass.style.setProperty('--x', (6 - ((e.clientY - rect.top) / rect.height - .5) * 17) + 'deg');
    pass.style.setProperty('--y', (-14 + ((e.clientX - rect.left) / rect.width - .5) * 22) + 'deg');
  });
  stage.addEventListener('pointerleave', () => {
    pass.style.removeProperty('--x');
    pass.style.removeProperty('--y');
  });

  if ('IntersectionObserver' in window) {
    const watcher = new IntersectionObserver(entries => {
      for (const entry of entries) entry.target.classList.toggle('onscreen', entry.isIntersecting);
    });
    document.querySelectorAll('.sky, .why, .steps').forEach(el => watcher.observe(el));
  }
})();
