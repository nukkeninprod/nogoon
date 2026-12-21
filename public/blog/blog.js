(() => {
  // A new card only needs its existing slug, heading, summary and publication date.
  const topics = {
    guides: 'Blocking guides',
    quitting: 'Quitting porn',
    compare: 'Comparisons',
    family: 'For families'
  };
  function topicFor(slug) {
    if (/parents|kids|couples/.test(slug)) return 'family';
    if (/-vs-|alternative|^best-(?!way)/.test(slug)) return 'compare';
    if (/quit|stop-watching|addiction/.test(slug)) return 'quitting';
    return 'guides';
  }
  function symbolFor(slug, topic) {
    if (slug.includes('covenant-eyes')) return 'eye';
    if (slug.includes('cold-turkey')) return 'timer';
    if (slug.includes('blocksite')) return 'browser';
    if (slug.includes('hosts-file')) return 'code';
    if (slug.includes('bark')) return 'chat';
    if (slug.includes('net-nanny')) return 'globe';
    if (slug.includes('qustodio')) return 'people';
    if (slug.includes('parents')) return 'lock';
    if (slug.includes('chrome')) return 'globe';
    if (slug.includes('firefox')) return 'flame';
    if (slug.includes('safari')) return 'compass';
    if (slug.includes('forever')) return 'infinity';
    if (slug.includes('stop-watching')) return 'eye';
    if (slug.includes('break-porn')) return 'link';
    if (slug.includes('on-mac')) return 'apple-icon';
    if (slug.includes('on-windows')) return 'windows-icon';
    if (slug.includes('cleanbrowsing')) return 'browser';
    if (slug.includes('pause')) return 'power';
    if (slug.includes('couples')) return 'heart';
    if (slug.includes('science')) return 'brain';
    if (slug.includes('easy-peasy')) return 'book';
    if (slug.includes('benefits')) return 'spark';
    if (slug.startsWith('best-')) return 'layers';
    return { guides: 'lock', compare: 'compare', quitting: 'target', family: 'people' }[topic];
  }
  function icon(id) {
    return '<svg aria-hidden="true" class="' + (id.endsWith('-icon') ? 'os' : 'line') +
      '"><use href="/blog/symbols.svg#' + id + '"/></svg>';
  }
  function preview(slug, topic) {
    const cover = document.createElement('span');
    cover.className = 'cover';
    cover.setAttribute('aria-hidden', 'true');
    const art = slug.includes('cleanbrowsing-family-filter-setup')
      ? '<span class="orbit"></span><img src="/shield.svg" alt="" width="140" height="148">' +
        '<span class="tile mac">' + icon('apple-icon') + '</span><span class="tile windows">' + icon('windows-icon') + '</span>'
      : '<span class="tile">' + icon(symbolFor(slug, topic)) + '</span>';
    cover.innerHTML = art;
    if (topic === 'compare' && !slug.startsWith('best-')) {
      cover.classList.add('duo');
      const shield = new Image(88, 92);
      shield.src = '/shield.svg';
      shield.alt = '';
      cover.append(shield);
    }
    return cover;
  }
  function label(name, text) {
    const el = document.createElement('span');
    el.className = name;
    el.textContent = text;
    return el;
  }

  function library() {
    const search = document.querySelector('.search');
    const input = search.querySelector('input');
    search.classList.add('ph-no-capture');
    const filters = document.querySelector('.topics');
    const count = document.querySelector('.count');
    const more = document.querySelector('.more');
    const empty = document.querySelector('.empty');
    const posts = [...document.querySelectorAll('.post-card')].map((link, index) => {
      const slug = link.pathname.split('/').pop();
      const topic = topicFor(slug);
      const meta = link.querySelector('.post-meta');
      const title = link.querySelector('h2');
      const text = [title.textContent, link.querySelector('p')?.textContent, topics[topic]].join(' ').toLowerCase();
      link.dataset.topic = topic;
      const [date, time] = meta.textContent.split('·').map(part => part.trim());
      meta.replaceChildren(label('date', date));
      if (time) meta.append(label('time', time.replace(/ min$/, ' min read')));
      const caption = document.createElement('div');
      caption.className = 'caption';
      caption.append(label('kicker', topics[topic]), title);
      const summary = link.querySelector('p');
      if (summary) caption.append(summary);
      caption.append(meta);
      if (index === 0) caption.append(label('read-link', 'Read article'));
      link.replaceChildren(preview(slug, topic), caption);
      return { link, topic, text };
    });
    let selected = Object.hasOwn(topics, location.hash.slice(1)) ? location.hash.slice(1) : 'all';
    const page = 9;
    let limit = page + 1;
    let searchTimer;
    const buttons = new Map();
    for (const [key, name] of Object.entries({ all: 'All articles', ...topics })) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = name;
      button.addEventListener('click', () => {
        if (key !== selected && typeof window.ngWebEvent === 'function') {
          window.ngWebEvent('blog_filter', { topic: key });
        }
        clearTimeout(searchTimer);
        selected = key;
        history.replaceState(null, '', key === 'all' ? location.pathname + location.search : '#' + key);
        update();
      });
      filters.append(button);
      buttons.set(key, button);
    }
    function update(extend = false) {
      const query = input.value.toLowerCase().trim();
      const terms = query.split(/\s+/);
      const defaultView = !query && selected === 'all';
      if (!extend) limit = page + Number(defaultView);
      let total = 0;
      let firstNew;
      for (const [key, button] of buttons) button.setAttribute('aria-pressed', String(key === selected));
      for (const { link, topic, text } of posts) {
        const match = (selected === 'all' || selected === topic) && terms.every(term => text.includes(term));
        if (match) total++;
        const visible = match && total <= limit;
        if (extend && visible && link.hidden && !firstNew) firstNew = link;
        link.hidden = !visible;
      }
      posts[0]?.link.classList.toggle('featured', defaultView);
      count.textContent = total + (total === 1 ? ' article' : ' articles');
      more.hidden = total <= limit;
      empty.hidden = total !== 0;
      if (firstNew) firstNew.focus({ preventScroll: true });
      return total;
    }
    more.addEventListener('click', () => { limit += page; update(true); });
    input.addEventListener('input', () => {
      clearTimeout(searchTimer);
      const total = update();
      if (!input.value.trim()) return;
      // Count a pause in typing, never the reader's search terms.
      searchTimer = setTimeout(() => {
        window.ngWebEvent?.('blog_search', { result_count: total, has_results: total > 0 });
      }, 800);
    });
    document.addEventListener('keydown', event => {
      if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && event.target !== input) {
        event.preventDefault();
        input.focus();
      }
    });
    empty.querySelector('button').addEventListener('click', () => {
      input.value = '';
      buttons.get('all').click();
      input.focus();
    });
    update();
    search.hidden = false;
    filters.parentElement.hidden = false;
  }

  function reader() {
    const topic = topicFor(location.pathname.split('/').pop());
    const category = document.querySelector('.topic');
    category.dataset.topic = topic;
    category.textContent = topics[topic];
    category.href = '/blog/#' + topic;
    for (const table of document.querySelectorAll('.comp-table')) {
      // Preserve table semantics in browsers that expose the narrow grid as generic blocks.
      table.setAttribute('role', 'table');
      for (const row of table.rows) {
        row.setAttribute('role', 'row');
        for (const cell of row.cells) {
          const column = cell.tagName === 'TH';
          const criterion = cell.cellIndex === 0 && row.cells.length === 3;
          cell.setAttribute('role', column ? 'columnheader' : criterion ? 'rowheader' : 'cell');
        }
      }
    }
    const contents = document.querySelector('.contents');
    const nav = contents.querySelector('nav');
    const bar = document.getElementById('progress-bar');
    const trial = document.querySelector('.mobile-trial');
    const headings = [...document.querySelectorAll('.prose h2')];
    const links = headings.map((heading, i) => {
      heading.id ||= 'section-' + (i + 1);
      const a = document.createElement('a');
      a.href = '#' + heading.id;
      a.textContent = heading.textContent;
      nav.append(a);
      return a;
    });
    const desktop = matchMedia('(min-width: 960px)');
    function layout() { contents.open = desktop.matches; }
    layout();
    desktop.addEventListener('change', layout);
    contents.hidden = !headings.length;
    function closeOutside(event) {
      if (!desktop.matches && contents.open && !contents.contains(event.target)) contents.open = false;
    }
    document.addEventListener('click', closeOutside);
    document.addEventListener('focusin', closeOutside);
    nav.addEventListener('click', () => { if (!desktop.matches) contents.open = false; });
    contents.addEventListener('keydown', e => {
      if (e.key === 'Escape') { contents.open = false; contents.querySelector('summary').focus(); }
    });
    let ticking = false;
    let current = -1;
    // Both conditions must be true. Passing the midpoint instantly, or
    // opening an article in a background tab, does not count as engagement.
    const prose = document.querySelector('.prose');
    let halfway = false;
    let engaged = false;
    let remaining = 30000;
    let since;
    let readingTimer;
    function reportReading() {
      if (!engaged && !document.hidden && halfway && remaining <= 0) {
        engaged = true;
        window.ngWebEvent?.('article_engaged');
        document.removeEventListener('visibilitychange', readingTime);
      }
    }
    function readingTime() {
      clearTimeout(readingTimer);
      if (since !== undefined) remaining -= performance.now() - since;
      since = undefined;
      if (document.hidden) return;
      if (remaining <= 0) return reportReading();
      since = performance.now();
      readingTimer = setTimeout(readingTime, Math.ceil(remaining));
    }
    document.addEventListener('visibilitychange', readingTime);
    readingTime();
    function scroll() {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const max = document.documentElement.scrollHeight - innerHeight;
        const progress = max > 0 ? Math.max(0, Math.min(scrollY / max, 1)) : 0;
        bar.style.transform = 'scaleX(' + progress + ')';
        trial.hidden = progress < 0.5;
        if (!halfway && !document.hidden && prose) {
          const rect = prose.getBoundingClientRect();
          halfway = rect.height > 0 && rect.top + rect.height / 2 <= innerHeight;
          if (halfway) reportReading();
        }
        const index = headings.findLastIndex(h => h.getBoundingClientRect().top <= 130);
        if (index !== current) {
          links[current]?.removeAttribute('aria-current');
          links[index]?.setAttribute('aria-current', 'location');
          current = index;
        }
      });
    }
    window.addEventListener('scroll', scroll, { passive: true });
    window.addEventListener('resize', scroll);
    scroll();
  }

  function positionOf(a) {
    if (a.closest('.finder')) return 'guide';
    if (a.matches('.cta-btn-primary')) return 'bottom';
    if (a.matches('.mobile-trial')) return 'mobile';
    if (a.closest('header')) return 'header';
    return a.closest('.rail') ? 'sidebar' : 'article';
  }
  const actionLinks = 'a[href*="nogoon.io"], a.cta-btn, a.cta-btn-primary';
  const isHome = a => ['nogoon.io', 'www.nogoon.io'].includes(a.hostname) && a.pathname === '/';
  if (window.IntersectionObserver) {
    const seen = new Set();
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || intersectionRatio < 0.5) continue;
        observer.unobserve(target);
        const position = positionOf(target);
        if (seen.has(position)) continue;
        seen.add(position);
        window.ngWebEvent?.('blog_cta_view', { cta_position: position });
      }
    }, { threshold: 0.5 });
    document.querySelectorAll(actionLinks).forEach(a => { if (isHome(a)) observer.observe(a); });
  }

  document.addEventListener('click', event => {
    const a = event.target.closest(actionLinks);
    if (!a || !isHome(a) || typeof track !== 'function') return;
    if (a.matches('[onclick*="track("]')) return;
    track('click_blog_cta', { href: '/', cta_position: positionOf(a) });
  });
  if (document.querySelector('.post-list')) library();
  else reader();
})();
