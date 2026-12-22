(() => {
  const platform = document.querySelector('.platform');
  if (!platform) return;
  const menu = document.querySelector('.nav-toggle');
  const header = document.querySelector('.header-inner');
  const closeMenu = () => menu.setAttribute('aria-expanded', 'false');
  const current = document.querySelector('.hero .download-btn').pathname === '/api/windows' ? 'windows' : 'mac';
  // Only carry an explicit OS choice across pages. Keep the canonical link otherwise.
  if (new URLSearchParams(location.search).has('platform')) {
    header.querySelectorAll('a[href="/pricing"], a[href="/about"]').forEach(link => {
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

// Rotate the actual reviews so the last and first can share the same frame.
(() => {
  const section = document.getElementById('stories');
  if (!section) return;
  const row = section.querySelector('.story-row');
  const reviews = [...row.children];
  const nav = section.querySelector('.story-nav');
  const [prev, next, playback] = nav.querySelectorAll('button');
  const status = nav.querySelector('.story-status');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const dots = reviews.map(() => document.createElement('span'));
  nav.querySelector('.story-dots').append(...dots);
  let inView = false;
  let paused = reduced.matches;
  let touch = null;
  let timer, slide, progress;
  const dwell = 5000;

  function stopTimer() {
    clearTimeout(timer);
    progress?.cancel();
  }

  function schedule() {
    stopTimer();
    if (paused || !inView || document.hidden || touch || slide) return;
    timer = setTimeout(() => move(1, true), dwell);
    if (!reduced.matches) {
      const current = dots[reviews.indexOf(row.firstElementChild)];
      progress = current.animate?.(
        [{ backgroundSize: '15% 100%' }, { backgroundSize: '100% 100%' }],
        dwell
      );
    }
  }

  function setPaused(value) {
    paused = value;
    playback.classList.toggle('paused', paused);
    playback.setAttribute('aria-label', paused ? 'Play reviews' : 'Pause reviews');
    schedule();
  }

  function update(announce = false) {
    const visible = Number(getComputedStyle(row).getPropertyValue('--visible'));
    const index = reviews.indexOf(row.firstElementChild);
    dots.forEach((dot, i) => dot.classList.toggle('current', i === index));
    [...row.children].forEach((review, i) => review.setAttribute('aria-hidden', i >= visible));
    status.textContent = announce ? 'Review ' + (index + 1) + ' of ' + reviews.length : '';
  }

  function move(direction, automatic = false) {
    if (slide) return;
    stopTimer();
    if (direction < 0) row.prepend(row.lastElementChild);
    function finish() {
      if (direction > 0) row.append(row.firstElementChild);
      slide = null;
      update(!automatic);
      schedule();
    }
    if (reduced.matches || !row.animate) return finish();
    slide = row.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(calc(-1 * var(--step)))' }],
      { direction: direction > 0 ? 'normal' : 'reverse', duration: automatic ? 740 : 460, easing: 'cubic-bezier(.22,.7,.21,1)' }
    );
    slide.onfinish = finish;
  }

  row.classList.add('is-ready');
  section.setAttribute('aria-roledescription', 'carousel');
  nav.hidden = false;
  setPaused(paused);
  update();
  prev.addEventListener('click', () => move(-1));
  next.addEventListener('click', () => move(1));
  playback.addEventListener('click', () => setPaused(!paused));
  nav.addEventListener('focusin', e => {
    if (e.target.matches(':focus-visible')) setPaused(true);
  });
  nav.addEventListener('keydown', e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      move(e.key === 'ArrowLeft' ? -1 : 1);
    }
  });

  row.addEventListener('pointerdown', e => {
    if (e.pointerType === 'mouse' || !e.isPrimary) return;
    touch = e;
    row.setPointerCapture(e.pointerId);
    schedule();
  });
  row.addEventListener('pointerup', e => {
    if (!touch || e.pointerId !== touch.pointerId) return;
    const dx = e.clientX - touch.clientX;
    const dy = e.clientY - touch.clientY;
    touch = null;
    if (Math.abs(dx) > Math.max(36, Math.abs(dy))) move(dx < 0 ? 1 : -1);
    schedule();
  });
  row.addEventListener('lostpointercapture', e => {
    if (touch?.pointerId !== e.pointerId) return;
    touch = null;
    schedule();
  });
  reduced.addEventListener('change', () => { if (reduced.matches) setPaused(true); });
  document.addEventListener('visibilitychange', schedule);
  new ResizeObserver(() => update()).observe(row);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    schedule();
  }).observe(row);
})();
