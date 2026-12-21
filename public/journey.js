// Supplemental web interactions. GA4 owns page_view and ph.js mirrors gtag
// events to PostHog. Do not initialize a second SDK or send conversions here.
(() => {
  if (window.ngWebContext || typeof window.gtag !== 'function') return;
  const hosts = new Set(['nogoon.io', 'www.nogoon.io']);
  if (!hosts.has(location.hostname)) return;
  const ga = 'G-0TPCRYPNQT';
  const cleanPath = path => path.replace(/\/index\.html$|\.html$|\/$/g, '') || '/';
  const page = cleanPath(location.pathname);
  const publicPath = path => /^\/(?:blog\/)?[a-z0-9-]*$/.test(path) && path.length <= 100;
  if (!publicPath(page)) return;
  const routes = {
    '/': 'home', '/pricing': 'pricing', '/about': 'about', '/blog': 'blog',
    '/ios': 'ios', '/windows-install': 'windows_help', '/privacy': 'legal', '/terms': 'legal',
    '/source-mac': 'source', '/source-windows': 'source',
    '/best-porn-blocker': 'guide', '/how-to-stop-gooning': 'guide'
  };
  const group = routes[page] || (page.startsWith('/blog/') ? 'article' : 'landing');
  let ref;
  try { if (document.referrer) ref = new URL(document.referrer); } catch { /* Missing referrer */ }
  const internal = ref && hosts.has(ref.hostname);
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
    if (internal) return 'internal';
    if (/(^|\.)(google\.[a-z]{2,3}(\.[a-z]{2})?|bing\.com|search\.yahoo\.com|duckduckgo\.com|ecosia\.org|qwant\.com|search\.brave\.com)$/.test(ref.hostname)) return 'organic_search';
    return 'referral';
  }

  const key = 'ng_web_entry_v1';
  const now = Date.now();
  let last;
  try { last = JSON.parse(sessionStorage.getItem(key)); } catch { /* Storage is optional */ }
  const signal = channel();
  const fresh = last && typeof last.page === 'string' && publicPath(last.page) &&
    /^(google_ads|other_paid|organic_search|referral|direct|email|campaign|internal)$/.test(last.channel) &&
    now >= last.time && now - last.time < 30 * 60 * 1000;
  const reload = window.performance?.getEntriesByType?.('navigation')[0]?.type === 'reload';
  const newCampaign = !['direct', 'internal', 'referral'].includes(signal);
  const start = !fresh || (!reload && !internal && (!!ref || newCampaign));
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

  // Also used by the existing track() functions. Leave GA's source, medium,
  // campaign, native page location and all advertising destinations alone.
  window.ngWebContext = (name, data) => {
    const params = { page_group: group, entry_channel: entry.channel, entry_path: entry.page };
    if (name === 'download_click') {
      params.download_platform = platform();
      params.cta_position = data?.location;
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
  if (group === 'pricing') send('pricing_view');

  // Single bindings for static and dynamically rendered controls. Legacy
  // onclick handlers, including all download CTAs, keep their original events.
  document.addEventListener('click', event => {
    const target = event.target.closest('a,button');
    if (!target) return;
    touch();
    if (target.matches('[onclick*="track("], .download-btn')) return;
    if (target.matches('.platform a[data-os]')) {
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
    } else if (target.matches('a[href]')) {
      const area = target.closest('header,.new-header') ? 'header' : target.closest('footer') ? 'footer' : 'content';
      if (target.protocol === 'mailto:') {
        send('contact_click', { link_area: area });
      } else if (hosts.has(target.hostname)) {
        const path = cleanPath(target.pathname);
        if (!publicPath(path)) return;
        if (target.matches('.post-card')) {
          send('article_select', { target_path: path });
        } else if ((group === 'blog' || group === 'article') && path === '/' &&
            target.matches('a[href*="nogoon.io"], a.cta-btn, a.cta-btn-primary')) {
          // blog.js already reports click_blog_cta.
          return;
        } else if (path !== page || target.hash) {
          const anchor = ['#compare', '#how', '#faq', '#trial', '#how-it-works'].includes(target.hash) ? target.hash : '';
          send('nav_click', { location: area, label: path + anchor });
        }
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
    home: { '#faq': 'faq' }, guide: { '#faq': 'faq' }, landing: { '#faq': 'faq', '#buy': 'buy' }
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

  // Other landing pages already report these thresholds.
  if (['pricing', 'about', 'blog', 'article', 'ios', 'legal', 'source', 'windows_help'].includes(group)) {
    const depths = [25, 50, 75, 100];
    function scroll() {
      const height = document.documentElement.scrollHeight;
      const percent = Math.round((scrollY + innerHeight) / height * 100);
      while (depths.length && percent >= depths[0]) send('scroll_depth', { percent: depths.shift() });
      if (!depths.length) window.removeEventListener('scroll', scroll);
    }
    window.addEventListener('scroll', scroll, { passive: true });
  }
})();
