// Supplemental web interactions. GA4 owns page_view and ph.js mirrors gtag
// events to PostHog. Do not initialize a second SDK or send conversions here.
(() => {
  if (window.ngWebContext || typeof window.gtag !== 'function') return;
  const hosts = new Set(['nogoon.io', 'www.nogoon.io']);
  if (!hosts.has(location.hostname)) return;
  const ga = 'G-0TPCRYPNQT';
  const cleanPath = path => path.replace(/\/index\.html$|\.html$|\/$/g, '') || '/';
  const page = cleanPath(location.pathname);
  const privatePages = new Set(['/reply', '/success', '/windows-stats']);
  const publicPath = path => !privatePages.has(path) && /^\/(?:(?:blog|method)\/)?[a-z0-9-]*$/.test(path) && path.length <= 100;
  if (!publicPath(page)) return;
  const routes = {
    '/': 'home', '/pricing': 'pricing', '/about': 'about', '/blog': 'blog',
    '/ios': 'ios', '/windows-install': 'windows_help', '/privacy': 'legal', '/terms': 'legal',
    '/method': 'method', '/session': 'session', '/free': 'free', '/checkout': 'checkout', '/source-mac': 'source', '/source-windows': 'source',
    '/best-porn-blocker': 'guide', '/how-to-stop-gooning': 'guide'
  };
  const group = routes[page] || (page.startsWith('/method/') ? 'method' : page.startsWith('/blog/') ? 'article' : 'landing');
  const articleTopic = group === 'article' && document.querySelector('.topic')?.dataset.topic;
  let ref;
  try { if (document.referrer) ref = new URL(document.referrer); } catch { /* Missing referrer */ }
  const internal = ref && hosts.has(ref.hostname);
  const previous = internal && cleanPath(ref.pathname);
  const qs = new URLSearchParams(location.search);
  const source = (qs.get('utm_source') || '').toLowerCase();
  const medium = (qs.get('utm_medium') || '').toLowerCase();
  const googleClick = ['gclid', 'gbraid', 'wbraid', 'gad_source', 'gad_campaignid'].some(k => qs.get(k));
  const paid = /^(cpc|ppc|paid|paid[_ -]?search|paid[_ -]?social|display|cpm|cpv)$/.test(medium);

  // A coarse, tab-local label for comparing web actions. GA4 acquisition and
  // PostHog sessions remain authoritative. Never persist URLs, click IDs or UTMs.
  function channel() {
    if (googleClick || (paid && /^(google|googleads|google_ads|adwords)$/.test(source))) return 'google_ads';
    if (paid) return 'other_paid';
    if (medium === 'organic') return 'organic_search';
    if (medium === 'email') return 'email';
    if (source || medium || qs.get('utm_campaign')) return 'campaign';
    if (!ref) return 'direct';
    if (internal || returning) return 'internal';
    if (/(^|\.)(google\.[a-z]{2,3}(\.[a-z]{2})?|bing\.com|search\.yahoo\.com|duckduckgo\.com|ecosia\.org|qwant\.com|search\.brave\.com)$/.test(ref.hostname)) return 'organic_search';
    return 'referral';
  }

  const key = 'ng_web_entry_v1';
  const now = Date.now();
  let last;
  try { last = JSON.parse(sessionStorage.getItem(key)); } catch { /* Storage is optional */ }
  const returning = ['checkout', 'session'].includes(group) && ref && /(^|\.)stripe\.com$/.test(ref.hostname);
  const signal = channel();
  const fresh = last && typeof last.page === 'string' && publicPath(last.page) &&
    /^(google_ads|other_paid|organic_search|referral|direct|email|campaign|internal)$/.test(last.channel) &&
    now >= last.time && now - last.time < 30 * 60 * 1000;
  const reload = window.performance?.getEntriesByType?.('navigation')[0]?.type === 'reload';
  const newCampaign = !['direct', 'internal', 'referral'].includes(signal);
  // OS switches preserve the URL parameters, so ignore recycled ads on
  // internal navigations. A Stripe round-trip also keeps the original entry.
  const start = !fresh || (!reload && !returning && !internal && (newCampaign || !!ref));
  const entry = start ? { channel: signal, page } : last;
  function touch() {
    try { sessionStorage.setItem(key, JSON.stringify({ channel: entry.channel, page: entry.page, time: Date.now() })); }
    catch { /* Do not block interactions when storage is disabled. */ }
  }
  touch();

  function platform() {
    if (group === 'ios') return 'ios';
    if (group === 'windows_help') return 'windows';
    const button = document.querySelector('a.download-btn');
    if (!button) return;
    return button.pathname === '/api/windows' ? 'windows' : 'mac';
  }

  const checkoutOrigin = group === 'checkout' && window.history?.state?.fromApp ? 'app' : 'web';

  // Also used by the existing track() functions. Leave GA's source, medium,
  // campaign, native page location and all advertising destinations alone.
  window.ngWebContext = (name, data) => {
    const params = {
      page_group: group, content_group: group, content_path: page,
      entry_channel: entry.channel, entry_path: entry.page
    };
    if (previous && publicPath(previous) && previous !== page) params.previous_path = previous;
    if (articleTopic) params.article_topic = articleTopic;
    if (group === 'checkout') params.checkout_origin = checkoutOrigin;
    if (name === 'download_click') {
      params.download_platform = platform();
      params.cta_position = data?.location;
    }
    if (name === 'nav_click' && data?.location) {
      params.link_area = data.location;
      // The older header and footer tags use labels, not URLs.
      if (['header', 'footer'].includes(data.location) && typeof data.label === 'string' && /^[a-z0-9-]+$/.test(data.label) &&
          !['contact', 'faq', 'top', 'comparison', 'refunds', 'trial'].includes(data.label)) {
        const path = '/' + data.label;
        if (publicPath(path)) params.target_path = path;
      }
    }
    return params;
  };

  function send(name, data = {}) {
    try {
      window.gtag('event', name, { send_to: ga, ...window.ngWebContext(name, data), ...data });
    } catch { /* Analytics must not interrupt navigation or downloads. */ }
  }

  window.ngWebEvent = send;
  if (start && signal !== 'internal') send('site_entry');
  // Preserve the existing product_view on the four pages which own it.
  // These are content milestones. Neither SDK needs an extra page_view.
  const views = { blog: 'blog_view', article: 'article_view', about: 'about_view',
    pricing: 'pricing_view', checkout: 'checkout_view', ios: 'ios_view',
    method: 'method_view', session: 'session_view', free: 'free_activation_view', windows_help: 'install_help_view', source: 'source_view' };
  if (views[group]) send(views[group]);
  if (group === 'landing' && page !== '/block-porn-permanently') send('landing_view');

  const chat = document.querySelector('#chat-panel');
  if (chat) chat.classList.add('ph-no-capture');
  function areaOf(el) {
    if (el.closest('header,.new-header,.masthead')) return 'header';
    if (el.closest('footer')) return 'footer';
    if (el.closest('.related,.fn-related')) return 'related';
    if (el.closest('.rail')) return 'sidebar';
    if (el.closest('dialog')) return 'dialog';
    return 'content';
  }

  // Single bindings for static and dynamically rendered controls. Legacy
  // onclick handlers, including all download CTAs, keep their original events.
  document.addEventListener('click', event => {
    const target = event.target.closest('a,button,#chat-bubble');
    if (!target) return;
    touch();
    if (target.matches('[onclick*="track("], .download-btn')) return;
    if (target.matches('#chat-bubble')) {
      if (chat && !chat.classList.contains('open') && chat.style.display !== 'flex') send('support_chat_open');
    } else if (target.matches('.demo-toggle')) {
      const chapter = target.closest('.chapter');
      const section = chapter?.querySelector('[data-section]')?.dataset.section;
      if (section) send('demo_control', { section, action: target.closest('.scene')?.classList.contains('paused') ? 'resume' : 'pause' });
    } else if (target.matches('.platform a[data-os]')) {
      send('platform_select', { selected_platform: target.dataset.os });
    } else if (group === 'pricing' && target.matches('button[data-years]')) {
      if (target.getAttribute('aria-pressed') !== 'true') {
        send('pricing_compare', { comparison_years: Number(target.dataset.years) });
      }
    } else if (group === 'pricing' && target.matches('#compare a')) {
      send('pricing_reference_click', { provider: target.hostname.replace(/^www\./, '') });
    } else if (group === 'windows_help' && target.matches('button[data-event]')) {
      send('install_help_click', { help_topic: target.dataset.event });
    } else if (group === 'blog' && target.matches('button.more')) {
      send('blog_show_more');
    } else if (group === 'article' && target.matches('button[data-copy]')) {
      const format = target.dataset.copy;
      if (['url', 'html', 'text'].includes(format)) send('guide_share_click', { format });
    } else if (group === 'article' && target.matches('button.print')) {
      send('guide_print_click');
    } else if (target.matches('a[href]')) {
      const area = areaOf(target);
      if (target.protocol === 'mailto:') {
        send('contact_click', { link_area: area });
      } else if (hosts.has(target.hostname)) {
        const path = cleanPath(target.pathname);
        if (group === 'source' && ['/setup.sh', '/setup.ps1'].includes(path)) {
          send('source_script_click', { selected_platform: page === '/source-mac' ? 'mac' : 'windows' });
          return;
        }
        if (!publicPath(path)) return;
        if (group === 'article' && target.closest('.contents nav')) {
          const index = Array.from(document.querySelectorAll('.contents nav a')).indexOf(target);
          if (index >= 0) send('article_toc_click', { section_number: index + 1 });
        } else if (path.startsWith('/blog/') && (target.matches('.post-card') || area === 'related')) {
          send('article_select', { target_path: path, link_area: area,
            placement: area === 'related' ? 'related' : target.matches('.featured') ? 'featured' : 'list' });
        } else if (path === page && target.hash && target.matches('.guide-jump,.guide-links a,.finder .choice,.comp-table a')) {
          const choice = /^#choice-(\d{1,2})$/.exec(target.hash);
          send('guide_jump', { section: choice ? 'choice' : ['#details', '#comparison'].includes(target.hash) ? target.hash.slice(1) : 'guide',
            ...(choice ? { section_number: Number(choice[1]) } : {}) });
        } else if ((group === 'blog' || group === 'article') && path === '/' &&
            target.matches('a[href*="nogoon.io"], a.cta-btn, a.cta-btn-primary')) {
          // blog.js already reports click_blog_cta.
          return;
        } else if (path !== page || target.hash) {
          const anchor = ['#compare', '#how', '#faq', '#trial', '#how-it-works'].includes(target.hash) ? target.hash : '';
          send('nav_click', { location: area, label: path + anchor, target_path: path });
        }
      } else if (target.protocol === 'https:' && !target.matches('.ngw-ask')) {
        // Only classify the destination. Never collect external URLs, prompts or queries.
        if (target.hostname === 'github.com') send('source_click', { link_area: area });
        else if (target.closest('.prose,.guide,.fn-extra,.cmp-entry')) send('reference_click', { link_area: area });
      }
    }
  }, true);

  // Pricing FAQ starts with one answer open. Count only user openings.
  if (group === 'pricing') {
    document.querySelectorAll('#faq details').forEach((item, index) => {
      let open = item.open;
      item.addEventListener('toggle', () => {
        if (item.open && !open) send('faq_open', { question: item.querySelector('summary').textContent.trim().slice(0, 50), faq_number: index + 1 });
        open = item.open;
      });
    });
  }

  // Only add sections that do not already have a data-section observer.
  const sections = {
    pricing: { '#compare': 'compare', '.why': 'why', '#how': 'how', '.quotes': 'reviews', '#faq': 'faq', '#trial': 'trial' },
    about: { '#vision': 'vision', '.comparison': 'comparison', '.inside': 'inside', '.behind': 'behind', '#trial': 'trial' },
    ios: { '.steps': 'steps' }, blog: { '#articles': 'articles' }, article: { '.cta-btn-primary': 'end_cta' },
    home: { '#faq': 'faq' }, guide: { '#faq': 'faq', '#comparison': 'comparison', '.guide-reading': 'guide' },
    landing: { '#faq': 'faq', '#buy': 'buy', '#details': 'details', '#comparison': 'comparison', '.guide-reading': 'guide', '.fn-next': 'related' }
  };
  if (window.IntersectionObserver && sections[group]) {
    const targets = new Map();
    const observer = new IntersectionObserver(entries => {
      for (const { target, isIntersecting } of entries) {
        if (!isIntersecting || !targets.has(target)) continue;
        send('section_view', { section: targets.get(target) });
        targets.delete(target);
        observer.unobserve(target);
      }
    }, { rootMargin: '0px 0px -15% 0px' });
    for (const [selector, name] of Object.entries(sections[group])) {
      const el = document.querySelector(selector);
      if (!el || el.hasAttribute('data-section')) continue;
      targets.set(el, name);
      observer.observe(el);
    }
  }

  // A button must be at least half in view. Use the same position as
  // download_click for the denominator, even after the platform switch.
  if (window.IntersectionObserver) {
    const positions = new Map();
    const seen = new Set();
    const impressions = new IntersectionObserver(entries => {
      for (const { target, isIntersecting, intersectionRatio } of entries) {
        if (!isIntersecting || intersectionRatio < 0.5) continue;
        impressions.unobserve(target);
        const position = positions.get(target);
        if (!position || seen.has(position)) continue;
        seen.add(position);
        send('download_cta_view', { cta_position: position, download_platform: platform() });
      }
    }, { threshold: 0.5 });
    for (const link of document.querySelectorAll('a[onclick*="download_click"]')) {
      const position = /location:\s*'([a-z0-9_]+)'/.exec(link.getAttribute('onclick'))?.[1];
      if (!position) continue;
      positions.set(link, position);
      impressions.observe(link);
    }
  }

  // Other landing pages already report these thresholds.
  if (['pricing', 'about', 'blog', 'article', 'ios', 'legal', 'source', 'windows_help'].includes(group)) {
    const depths = [25, 50, 75, 100];
    let lastY = 0;
    function scroll() {
      const previousY = lastY;
      lastY = scrollY;
      // Filtering a list can shrink the page and move the browser upwards.
      if (scrollY <= previousY) return;
      const height = document.documentElement.scrollHeight;
      const percent = Math.round((scrollY + innerHeight) / height * 100);
      while (depths.length && percent >= depths[0]) send('scroll_depth', { percent: depths.shift() });
      if (!depths.length) window.removeEventListener('scroll', scroll);
    }
    window.addEventListener('scroll', scroll, { passive: true });
  }
})();
