(() => {
  const platform = document.querySelector('.platform');
  if (!platform) return;
  const menu = document.querySelector('.nav-toggle');
  const header = document.querySelector('.header-inner');
  const closeMenu = () => menu.setAttribute('aria-expanded', 'false');
  const current = document.querySelector('.hero .download-btn').pathname === '/api/windows' ? 'windows' : 'mac';
  // Only carry an explicit OS choice across pages. Keep the canonical link otherwise.
  if (new URLSearchParams(location.search).has('platform')) {
    document.querySelectorAll('.header-inner a:is([href="/pricing"], [href="/about"]), .closing-link').forEach(link => {
      link.search = '?platform=' + current;
    });
  }
  const selected = platform.querySelector('[data-os="' + current + '"]');
  const summary = platform.querySelector('summary');

  platform.querySelectorAll('a').forEach(link => {
    const url = new URL(location.href);
    url.searchParams.set('platform', link.dataset.os);
    link.href = url.href;
  });
  summary.querySelector('.os-icon').replaceWith(selected.querySelector('.os-icon').cloneNode(true));
  summary.querySelector('span').textContent = selected.textContent;
  summary.setAttribute('aria-label', selected.textContent + ', select operating system');
  selected.setAttribute('aria-current', 'true');
  menu.addEventListener('click', () => {
    platform.open = false;
    menu.setAttribute('aria-expanded', String(menu.getAttribute('aria-expanded') !== 'true'));
  });
  document.addEventListener('click', e => {
    if (!platform.contains(e.target)) platform.open = false;
    if (!menu.contains(e.target)) closeMenu();
  });
  header.addEventListener('focusout', e => {
    if (!header.contains(e.relatedTarget)) closeMenu();
    if (!platform.contains(e.relatedTarget)) platform.open = false;
  });
  document.addEventListener('keydown', e => {
    if (e.key !== 'Escape') return;
    if (menu.getAttribute('aria-expanded') === 'true') { closeMenu(); menu.focus(); }
    if (platform.open) { platform.open = false; summary.focus(); }
    const chat = document.querySelector('#chat-bubble');
    if (chat?.getAttribute('aria-expanded') === 'true') { chat.click(); chat.focus(); }
  });
})();

// Shared by the landing pages and the blog. Only the landing has a tilting disk.
(() => {
  const canvas = document.querySelector('.signal');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const hero = canvas.parentElement;
  const disk = hero.querySelector('.disk');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let frame, last = 0, visible = false, width, height, stars;
  function size() {
    width = hero.clientWidth;
    height = hero.clientHeight;
    const density = Math.min(devicePixelRatio, 2);
    canvas.width = width * density;
    canvas.height = height * density;
    ctx.setTransform(density, 0, 0, density, 0, 0);
    stars = Array.from({length:Math.round(width * height / 4200)}, () =>
      [Math.random() * width, Math.random() * height, Math.random(), Math.random() * 6.28]);
    draw(0);
  }
  function draw(t) {
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle = '#b7eaff';
    for (const [x,y,intensity,phase] of stars) {
      ctx.globalAlpha = (.36 + .23 * Math.sin(t + phase)) * intensity;
      const r = intensity * 1.6;
      ctx.fillRect(x,y,r,r);
    }
    const mobile = width < 740;
    const reach = width * .51;
    const rows = mobile ? 29 : 53;
    const cols = Math.min(210, Math.ceil(reach / (mobile ? 4 : 5)));
    for (const side of [-1,1]) {
      const color = ctx.createLinearGradient(0,height*.48,0,height*.94);
      color.addColorStop(0,'#426aff');
      color.addColorStop(.58,'#369aff');
      color.addColorStop(1,'#83ecff');
      ctx.fillStyle = color;
      for (let i=0; i<=cols; i++) {
        const u = i/cols;
        const x = width/2 + side*(1-u)*reach;
        const a = 5.3*u + .32*Math.sin(t*.46+side) + side*.41;
        const crest = height * (.84 - (.25 + .075*Math.cos(a*1.6))*(1-u));
        const amp = height * (.038 + .13 * (1-u));
        const fade = Math.min(1, (1-u)*3.2) * (mobile ? .6 : 1);
        for (let j=0; j<rows; j++) {
          const v = j/rows;
          const y = crest + amp*(v*1.55 - .8 + .73*Math.sin(a + v*3.4 + t*.2));
          const pulse = .5 + .5*Math.sin(10*u - t*.66 + v*3 + side);
          ctx.globalAlpha = (.16 + .48*pulse) * Math.sin(Math.PI * v) * fade;
          const r = (mobile ? .72 : 1.1) + .5*pulse;
          ctx.fillRect(x,y,r,r);
        }
      }
    }
    ctx.globalAlpha = 1;
  }
  function animate(now) {
    if (now-last > 48) { draw(now/1000); last=now; }
    frame = requestAnimationFrame(animate);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !reduced.matches && !document.hidden) frame=requestAnimationFrame(animate);
  }
  new ResizeObserver(size).observe(hero);
  new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }).observe(hero);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  if (!disk) return;
  hero.addEventListener('pointermove', e => {
    if (reduced.matches || e.pointerType !== 'mouse') return;
    disk.style.setProperty('--tilt', (e.clientY/height-.6)*12 + 'deg');
    disk.style.setProperty('--spin', (e.clientX/width-.5)*24 + 'deg');
  });
  hero.addEventListener('pointerleave', () => {
    disk.style.removeProperty('--tilt');
    disk.style.removeProperty('--spin');
  });
})();

// Keep the story buttons in sync with touch, keyboard and window resizing.
(() => {
  const row = document.getElementById('story-row');
  if (!row) return;
  const nav = document.querySelector('#stories .story-nav');
  const [prev, next] = nav.querySelectorAll('button');
  const count = nav.querySelector('span');
  const cards = [...row.children];
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let step = 0;
  let current = 0;
  function update() {
    if (nav.hidden || step !== cards[1].offsetLeft - cards[0].offsetLeft) return;
    current = Math.max(0, Math.min(cards.length - 1, Math.round(row.scrollLeft / step)));
    prev.disabled = current === 0;
    next.disabled = current === cards.length - 1;
    const value = (current + 1) + ' / ' + cards.length;
    if (count.textContent !== value) count.textContent = value;
  }
  function show(index) {
    row.scrollTo({ left: index * step, behavior: reduced.matches ? 'instant' : 'smooth' });
  }
  prev.addEventListener('click', () => show(current - 1));
  next.addEventListener('click', () => show(current + 1));
  row.addEventListener('scroll', update, { passive:true });
  new ResizeObserver(() => {
    step = cards[1].offsetLeft - cards[0].offsetLeft;
    nav.hidden = !step || row.scrollWidth <= row.clientWidth;
    if (nav.hidden) return;
    // Rotation changes the distance between cards. Keep the same story centered.
    row.scrollTo({ left: current * step, behavior:'instant' });
    update();
  }).observe(row);
})();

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
