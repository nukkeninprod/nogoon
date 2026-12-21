(() => {
  const chapters = document.querySelector('.chapters');
  if (!chapters || !('IntersectionObserver' in window)) return;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const wide = matchMedia('(min-width: 921px) and (min-height: 600px)');
  const sections = [...chapters.querySelectorAll('.chapter')];
  const copies = sections.map(el => el.querySelector('.feature-copy'));
  const pass = document.querySelector('.pass');

  const onScreen = new IntersectionObserver(entries => {
    entries.forEach(entry => entry.target.classList.toggle('in-view', entry.isIntersecting));
  });
  document.querySelectorAll('.hero-wrapper, .pass').forEach(el => onScreen.observe(el));

  // Only the visible chapter plays. During a crossfade the old frame stays
  // frozen, then rewinds for the next visit. An explicit pause keeps its frame.
  const demos = sections.map(section => {
    const scene = section.querySelector('.scene');
    return {section, scene, button: scene.querySelector('.demo-toggle')};
  });
  const visible = new Map();
  function syncDemos() {
    for (const demo of demos) {
      const {section, scene, button} = demo;
      const active = !wide.matches || section.classList.contains('current');
      const inView = active && visible.has(scene);
      // Cue the first frame as the card enters, then play once it can be read.
      const ready = visible.get(scene) >= .4 || scene.classList.contains('running');
      const running = inView && ready && motion.matches && !document.hidden;
      scene.inert = !active;
      button.hidden = !active || !motion.matches;
      scene.classList.toggle('running', running);
      clearTimeout(demo.reset);
      if (inView) {
        scene.classList.add('started');
      } else if (scene.classList.contains('started') && !scene.classList.contains('paused')) {
        demo.reset = setTimeout(() => scene.classList.remove('started'), 600);
      }
    }
  }
  const visibility = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) visible.set(entry.target, entry.intersectionRatio);
      else visible.delete(entry.target);
    }
    syncDemos();
  }, {threshold: [0, .4]});
  for (const {scene, button} of demos) {
    visibility.observe(scene);
    button.addEventListener('click', () => {
      const paused = scene.classList.toggle('paused');
      button.setAttribute('aria-label', paused ? 'Play animation' : 'Pause animation');
    });
  }
  motion.addEventListener('change', syncDemos);
  document.addEventListener('visibilitychange', syncDemos);

  function highlight() {
    const index = copies.findIndex(el => el.getBoundingClientRect().bottom > innerHeight / 2);
    const current = index < 0 ? sections.length - 1 : index;
    sections.forEach((section, i) => section.classList.toggle('current', i === current));
    syncDemos();
  }
  let center;
  // A central strip follows the chapter being read, without taking over scrolling.
  function layout() {
    center?.disconnect();
    chapters.classList.toggle('scrolling', wide.matches);
    if (!wide.matches) return syncDemos();
    const inset = Math.max(0, Math.floor(innerHeight / 2) - 1);
    center = new IntersectionObserver(highlight, {rootMargin:'-' + inset + 'px 0px'});
    copies.forEach(el => center.observe(el));
    highlight();
  }
  layout();
  window.addEventListener('resize', layout);

  pass.addEventListener('pointermove', event => {
    if (!motion.matches || event.pointerType !== 'mouse') return;
    const box = pass.getBoundingClientRect();
    const x = (event.clientX - box.left) / box.width - .5;
    const y = (event.clientY - box.top) / box.height - .5;
    pass.style.setProperty('--turn', -9 + x * 28 + 'deg');
    pass.style.setProperty('--tilt', 7 - y * 24 + 'deg');
  });
  pass.addEventListener('pointerleave', () => {
    pass.style.removeProperty('--turn');
    pass.style.removeProperty('--tilt');
  });
})();
