// The directory is visible without JavaScript. Fold groups on narrow screens.
(() => {
  const groups = document.querySelectorAll('.footer-dir details');
  if (!groups.length) return;
  const compact = matchMedia('(max-width: 1019px)');
  function layout() {
    for (const group of groups) group.open = !compact.matches || group.contains(document.activeElement);
  }
  layout();
  compact.addEventListener('change', layout);
})();
