// Source review for the desktop comparisons. A row describes one setup,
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

// Keep the plan and the account permissions explicit when comparing several
// configurations of the same product. The HTML anchors still use product IDs.
const billing = 'https://support.canopy.us/portal/en/kb/articles/how-much-does-canopy-cost-can-i-try-it-for-free';
const setups = {
  'blockerx-lifetime': {
    id: 'blockerx', price: 'Chrome extension Lifetime, $199.97 once',
    off: 'Chrome manages extension access. A buddy can protect settings and receive removal notifications.',
  },
  'cloudflare-home': {
    id: 'cloudflare', off: 'The person managing the DNS setting controls the filter.',
  },
  'cleanbrowsing-home': {
    id: 'cleanbrowsing', off: 'The person managing the DNS setting controls the filter.',
    sources: { Filters: products.cleanbrowsing.sources.Filters, Setup: 'https://cleanbrowsing.org/setup' },
  },
  'screen-time-locked': {
    id: 'screen-time', off: 'Changing locked settings requires the Screen Time passcode.',
  },
  'family-safety-managed': {
    id: 'family-safety', off: 'A family organizer manages the member’s web filter.',
  },
  'canopy-partner': {
    id: 'canopy', price: 'Essential, $99.99/year for one device',
    off: 'With an accountability partner connected, removal needs their approval.',
    sources: { ...products.canopy.sources, Billing: billing },
  },
  'covenant-eyes-admin': {
    id: 'covenant-eyes', off: 'On an active plan, an uninstall code is required. The admin controls who can obtain it.',
  },
};

// The cost example cites two subscriptions outside the no-subscription list.
export const victoryCosts = {
  'Covenant Eyes plans': products['covenant-eyes'].sources.Pricing,
  'Victory Shield coverage': products['covenant-eyes'].sources.Coverage,
};
export const canopyCosts = {
  'Canopy plans': products.canopy.sources.Pricing,
  'Annual billing': billing,
  'Content filtering': products.canopy.sources.Filtering,
};

function entries(page) {
  if (page.guide.methods) return page.guide.methods;
  const keys = page.ranking ? page.ranking.map(item => item.id) : page.guide.products;
  const rows = keys.map(key => {
    const setup = setups[key] ?? { id: key };
    if (!products[setup.id]) throw new Error(`${page.slug}: unknown product ${key}`);
    return { ...products[setup.id], ...setup };
  });
  const ids = rows.map(row => row.id);
  if (new Set(ids).size !== ids.length || ids.length < 5 || ids.length > 7 || !ids.includes('nogoon')) {
    throw new Error(`${page.slug}: invalid product selection`);
  }
  return rows;
}

export function guideSchema(page, url) {
  const publisher = { '@type': 'Organization', name: 'nogoon', url: 'https://nogoon.io/' };
  const article = {
    '@type': 'Article', headline: page.title, datePublished: page.guide.published ?? published, dateModified: reviewed,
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
  // Put the deciding factor beside the sticky product name on a phone.
  const labels = { type: 'Type of blocking', platform: 'Mac / Windows', price: 'Pricing (USD)', off: 'What turns it off?' };
  const { focus } = page.guide;
  const columns = Object.keys(labels);
  if (focus) {
    if (!columns.includes(focus)) throw new Error(`${page.slug}: unknown comparison column ${focus}`);
    columns.unshift(...columns.splice(columns.indexOf(focus), 1));
  }
  const sourceLinks = (sources, prefix = '') => Object.entries(sources).map(([label, url]) =>
    `<a href="${esc(url)}" aria-label="${esc(prefix + label)}">${esc(label)}</a>`).join(' ');
  const { resolvers, methods } = page.guide;
  const disclosure = resolvers ? 'These are public filters for home use. Setup times are estimates. No DNS service blocks every adult page.'
    : methods ? 'Setup times are our estimates for one computer with the necessary permissions. Prices are in US dollars unless marked otherwise.'
    : 'The links under each product lead to its official documentation. Platform coverage here refers to desktop computers.';
  const table = (heading, headings, data, keys) => {
    const cell = value => Array.isArray(value)
      ? value.map(address => `<code>${esc(address)}</code>`).join('<br>')
      : esc(value);
    const rows = data.map(row => {
      const { id, name, sources } = row;
      const links = sourceLinks(sources, name + ' ');
      return `          <tr${page.ranking || !id ? '' : ` id="${id}"`}${id === 'nogoon' ? ' class="guide-us"' : ''}>
            <th scope="row">${esc(name)}<div class="guide-links">${links}</div></th>
            ${keys.map(key => `<td>${cell(row[key])}</td>`).join('')}
          </tr>`;
    }).join('\n');
    return `<p class="guide-swipe">${focus || methods ? 'Swipe to compare all five columns' : 'Scroll across for pricing and removal'} →</p>
      <div class="guide-scroll" tabindex="0" role="region" aria-labelledby="${heading}">
        <table aria-labelledby="${heading}">
          <thead><tr>${headings.map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
          <tbody>
${rows}
          </tbody>
        </table>
      </div>`;
  };
  const methodTable = (heading, label) => table(heading,
    [label, 'Cost', 'Setup time', 'What it covers', 'What undoes it'], methods, ['cost', 'time', 'coverage', 'off']);
  const comparison = resolvers
    ? table('comparison-title', ['Service', 'IPv4', 'IPv6', 'What it blocks', 'Cost'],
      resolvers.map(r => ({ ...r, cost: '$0' })), ['ipv4', 'ipv6', 'blocks', 'cost'])
    : methods ? methodTable('comparison-title', 'Option')
    : table('comparison-title', ['Product', ...columns.map(key => labels[key])], entries(page), columns);
  const costs = resolvers && methods ? `
      <div class="guide-head" id="costs">
        <h2 id="cost-title">Compare the cost of seven methods</h2>
        <p>Setup times are our estimates for one laptop with the necessary permissions. Prices are in US dollars except for the local Cold Turkey quote.</p>
      </div>
      ${methodTable('cost-title', 'Method')}` : '';
  const paragraph = p => {
    if (typeof p === 'string') return `<p>${esc(p)}</p>`;
    const body = p.steps
      ? `<ol>\n${p.steps.map(step => `          <li>${esc(step)}</li>`).join('\n')}\n        </ol>`
      : `<p>${esc(p.text)}</p>`;
    return `${body}\n        <div class="guide-links">${sourceLinks(p.sources)}</div>`;
  };
  const sections = page.guide.sections.map(([title, ...paragraphs], i) =>
    `      <div class="guide-chapter" id="choice-${i + 1}">
        <h2>${esc(title)}</h2>
        ${paragraphs.map(paragraph).join('\n        ')}
      </div>`).join('\n');
  return `    <div class="guide" id="comparison">
      <div class="guide-head">
        <time datetime="${reviewed}">Reviewed ${date}</time>
        <h2 id="comparison-title">${esc(page.guide.heading)}</h2>
        <p>${esc(page.guide.intro)}</p>
      </div>
      ${comparison}
      <p class="guide-disclosure">We make nogoon and are not affiliated with the other providers. ${disclosure}</p>
      <div class="guide-reading">
        <nav aria-label="In this guide">
          <strong>In this guide</strong>
          ${page.guide.sections.map(([title], i) => `<a href="#choice-${i + 1}">${esc(title)}</a>`).join('\n          ')}
          ${costs ? '<a href="#costs">Compare all seven methods</a>\n          ' : ''}<a href="#faq">Frequently asked questions</a>
        </nav>
        <div>
${sections}
          <div class="guide-identity">
            <img src="/shield.svg" width="38" height="38" alt="">
            <p>${identity}</p>
            <p>The 72-hour trial ends automatically. Permanent mode has no built-in pause or expiry. An administrator can still reverse it by changing system settings manually.</p>
          </div>
        </div>
      </div>${costs}
    </div>`;
}
