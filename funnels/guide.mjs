// Source review for the six desktop comparisons. A row describes one setup,
// not every tier or platform offered by that provider.
export const reviewed = '2026-12-21';
const published = '2026-12-13';
export const identity = 'nogoon is a porn blocker for Mac and Windows with no off switch: one click, $9 once, no subscription.';
const chrome = 'https://support.google.com/chrome/answer/95346?hl=en';
const both = 'Mac and Windows';

export const products = {
  nogoon: {
    name: 'nogoon', type: 'DNS filter and local blocklist', platform: both,
    price: '72 h free, then $9 once for permanent blocking',
    off: 'Trial expires automatically. Permanent mode requires manual system changes.',
    sources: { 'Mac setup': '/source-mac', 'Windows setup': '/source-windows' },
  },
  'cold-turkey': {
    name: 'Cold Turkey', type: 'Timed website block', platform: both,
    price: 'Free basic plan, one-time Pro purchase',
    off: 'With a timer lock, wait for the deadline before editing the block.',
    sources: { Pricing: 'https://getcoldturkey.com/pricing/', Locks: 'https://getcoldturkey.com/features/' },
  },
  canopy: {
    name: 'Canopy', type: 'In-page content filter', platform: 'Mac and Windows (no Windows ARM)',
    price: 'Essential $8.33/month, billed annually',
    off: 'With removal prevention, approve the request. A connected partner must approve it for you.',
    sources: { Pricing: 'https://canopy.us/pricing/', Removal: 'https://support.canopy.us/portal/en/kb/articles/uninstall-canopy-for-mac-or-windows', Filtering: 'https://canopy.us/' },
  },
  'covenant-eyes': {
    name: 'Covenant Eyes', type: 'Victory Shield screenshots and optional filtering', platform: both,
    price: '$19/month after a 7-day trial',
    off: 'On an active plan, get an uninstall code with permission or ask the account admin.',
    sources: { Pricing: 'https://www.covenanteyes.com/victory/', Removal: 'https://support.covenanteyes.com/hc/en-us/articles/28605077372571-How-do-I-get-an-Uninstall-Code', Coverage: 'https://support.covenanteyes.com/hc/en-us/articles/11980844648987-What-devices-does-Victory-Shield-work-on' },
  },
  cleanbrowsing: {
    name: 'CleanBrowsing', type: 'Adult or Family DNS filter', platform: both,
    price: 'Free public filters for home use',
    off: 'Change the DNS setting if you control it and the network permits it.',
    sources: { Filters: 'https://cleanbrowsing.org/filters', Controls: 'https://cleanbrowsing.org/support/troubleshooting/block-dns-bypasses-firewall' },
  },
  blocksite: {
    name: 'BlockSite', type: 'Browser extension with a block list', platform: 'Mac and Windows via Chrome',
    price: 'Free basic rule, paid password protection',
    off: 'Enter the password to edit protected settings.',
    sources: { Plans: 'https://blocksite.co/ai-info', Settings: 'https://blocksite.co/blog/digital-mindfulness/block-websites-on-windows-pc', Chrome: chrome },
  },
  cloudflare: {
    name: 'Cloudflare 1.1.1.3', type: 'Family DNS for adult content and malware', platform: both,
    price: 'Free for home use',
    off: 'Change the resolver on an unmanaged network if you have permission.',
    sources: { Cost: 'https://blog.cloudflare.com/introducing-1-1-1-1-for-families/', Setup: 'https://developers.cloudflare.com/1.1.1.1/setup/', Mac: 'https://developers.cloudflare.com/1.1.1.1/setup/macos/', Windows: 'https://developers.cloudflare.com/1.1.1.1/setup/windows/' },
  },
  'screen-time': {
    name: 'Apple Screen Time', type: 'Safari web content restrictions', platform: 'Mac only',
    price: 'Included with macOS',
    off: 'Change the web content setting. A locked setup requires the Screen Time passcode.',
    sources: { Settings: 'https://support.apple.com/guide/mac-help/change-app-store-media-web-games-settings-mchlbcf0dfe2/mac', Passcode: 'https://support.apple.com/guide/mac-help/change-passcode-management-settings-screen-wrp2jwrzghnm/mac', Setup: 'https://support.apple.com/guide/mac-help/set-up-screen-time-for-yourself-mchle4e2edfe/mac' },
  },
  'family-safety': {
    name: 'Microsoft Family Safety', type: 'Family web and search filter in Edge', platform: 'Windows only',
    price: 'Free with a Microsoft account',
    off: 'A family organizer can switch off the filter for the member.',
    sources: { Cost: 'https://www.microsoft.com/en-us/privacyoobe/oobe-account-type', Filtering: 'https://support.microsoft.com/en-us/family-safety/filter-websites-and-searches-using-microsoft-family-safety', Roles: 'https://support.microsoft.com/en-us/family-safety/roles-permissions-and-data-sharing-in-family-safety', Devices: 'https://www.microsoft.com/en-us/microsoft-365/family-safety' },
  },
  blockerx: {
    name: 'BlockerX', type: 'Chrome extension for sites and keywords', platform: 'Mac and Windows via Chrome',
    price: 'Free tier, annual or lifetime Premium',
    off: 'For a self-managed installation without protection, disable the extension in Chrome.',
    sources: { Plans: 'https://blockerx.net/porn-blocker-extension', Terms: 'https://blockerx.net/terms-of-usage', Apps: 'https://blockerx.net/products', Controls: 'https://support.google.com/chrome_webstore/answer/2664769?hl=en', Chrome: chrome },
  },
  accountable2you: {
    name: 'Accountable2You', type: 'Activity reports and alerts only', platform: both,
    price: 'Personal $11/month',
    off: 'Uninstall from the app menu. Partners receive an email.',
    sources: { Pricing: 'https://www.accountable2you.com/pricing', Mac: 'https://support.accountable2you.com/article/775-uninstall-accountable2you-for-apple-mac', Windows: 'https://support.accountable2you.com/article/779-uninstall-accountable2you-for-windows' },
  },
};

function entries(page) {
  const ids = page.ranking ? page.ranking.map(item => item.id) : page.guide.products;
  if (new Set(ids).size !== ids.length || ids.length < 5 || ids.length > 7 || !ids.includes('nogoon')) {
    throw new Error(`${page.slug}: invalid product selection`);
  }
  return ids.map(id => {
    if (!products[id]) throw new Error(`${page.slug}: unknown product ${id}`);
    return { id, ...products[id] };
  });
}

export function guideSchema(page, url) {
  const publisher = { '@type': 'Organization', name: 'nogoon', url: 'https://nogoon.io/' };
  const article = {
    '@type': 'Article', headline: page.title, datePublished: published, dateModified: reviewed,
    author: publisher, publisher, mainEntityOfPage: url, image: 'https://nogoon.io/og-image.png',
  };
  const crumbs = {
    '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: publisher.url },
      { '@type': 'ListItem', position: 2, name: page.label, item: url },
    ],
  };
  const list = {
    '@type': 'ItemList', name: page.title,
    itemListElement: entries(page).map(({ id, name }, index) => ({
      '@type': 'ListItem', position: index + 1, name, url: `${url}#${id}`,
    })),
  };
  return [list, article, crumbs].map(data => ({ '@context': 'https://schema.org', ...data }));
}

export function guideHtml(page, esc) {
  const date = new Date(reviewed).toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const rows = entries(page).map(({ id, name, type, platform, price, off, sources }) => {
    const links = Object.entries(sources).map(([label, url]) =>
      `<a href="${esc(url)}" aria-label="${esc(name + ' ' + label)}">${esc(label)}</a>`).join(' ');
    return `          <tr${page.ranking ? '' : ` id="${id}"`}${id === 'nogoon' ? ' class="guide-us"' : ''}>
            <th scope="row">${esc(name)}<div class="guide-links">${links}</div></th>
            <td>${esc(type)}</td><td>${esc(platform)}</td><td>${esc(price)}</td><td>${esc(off)}</td>
          </tr>`;
  }).join('\n');
  const sections = page.guide.sections.map(([title, ...paragraphs], i) =>
    `      <div class="guide-chapter" id="choice-${i + 1}">
        <h2>${esc(title)}</h2>
        ${paragraphs.map(p => `<p>${esc(p)}</p>`).join('\n        ')}
      </div>`).join('\n');
  return `    <div class="guide" id="comparison">
      <div class="guide-head">
        <time datetime="${reviewed}">Reviewed ${date}</time>
        <h2 id="comparison-title">${esc(page.guide.heading)}</h2>
        <p>${esc(page.guide.intro)}</p>
      </div>
      <p class="guide-swipe">Scroll across for pricing and removal →</p>
      <div class="guide-scroll" tabindex="0" role="region" aria-labelledby="comparison-title">
        <table aria-labelledby="comparison-title">
          <thead><tr><th scope="col">Product</th><th scope="col">Type of blocking</th><th scope="col">Mac / Windows</th><th scope="col">Pricing (USD)</th><th scope="col">What turns it off?</th></tr></thead>
          <tbody>
${rows}
          </tbody>
        </table>
      </div>
      <p class="guide-disclosure">We make nogoon and are not affiliated with the other providers. The links under each product lead to its official documentation. Platform coverage here refers to desktop computers.</p>
      <div class="guide-reading">
        <nav aria-label="In this guide">
          <strong>In this guide</strong>
          ${page.guide.sections.map(([title], i) => `<a href="#choice-${i + 1}">${esc(title)}</a>`).join('\n          ')}
          <a href="#faq">Frequently asked questions</a>
        </nav>
        <div>
${sections}
          <div class="guide-identity">
            <img src="/shield.svg" width="38" height="38" alt="">
            <p>${identity}</p>
            <p>The 72-hour trial ends automatically. Permanent mode has no built-in pause or expiry. An administrator can still reverse it by changing system settings manually.</p>
          </div>
        </div>
      </div>
    </div>`;
}
