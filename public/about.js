(() => {
  const sky = document.querySelector('.sky');
  const orbit = sky.querySelector('.orbit');
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const chapters = document.querySelector('.chapters');
  const sections = [...chapters.querySelectorAll('.chapter')];

  // Motion stays decorative. The static illustration uses the same SVG.
  sky.addEventListener('pointermove', event => {
    if (!motion.matches || event.pointerType !== 'mouse') return;
    const rect = sky.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - .5;
    const y = (event.clientY - rect.top) / rect.height - .5;
    orbit.style.setProperty('--yaw', x * 18 + 'deg');
    orbit.style.setProperty('--pitch', -y * 14 + 'deg');
  });
  sky.addEventListener('pointerleave', () => {
    orbit.style.removeProperty('--yaw');
    orbit.style.removeProperty('--pitch');
  });

  if (!('IntersectionObserver' in window)) return;
  new IntersectionObserver(([entry]) => {
    sky.classList.toggle('in-view', entry.isIntersecting);
  }).observe(sky);

  // Only the artwork changes. The text always stays in normal reading order.
  const copies = sections.map(section => section.querySelector('.copy'));
  function updateChapter() {
    const middle = innerHeight / 2;
    const index = copies.findIndex(copy => copy.getBoundingClientRect().bottom > middle);
    const current = index < 0 ? sections.length - 1 : index;
    sections.forEach((section, i) => section.classList.toggle('current', i === current));
  }
  chapters.classList.add('scrolling');
  let observer;
  function observeChapters() {
    observer?.disconnect();
    // Percentage root margins can be relative to width. Use a central 2px band.
    const inset = Math.max(0, Math.floor(innerHeight / 2) - 1);
    observer = new IntersectionObserver(updateChapter, { rootMargin: '-' + inset + 'px 0px' });
    copies.forEach(copy => observer.observe(copy));
    updateChapter();
  }
  observeChapters();
  window.addEventListener('resize', observeChapters);
})();
