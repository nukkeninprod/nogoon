import { dnsGuide } from './dns.mjs';
import { products } from './guide.mjs';

// Start with the same coverage, setup times and sources as the DNS comparison.
// Keep the decision column about who controls a setting, without removal steps.
const base = Object.fromEntries(dnsGuide.methods.map(row => [row.id, row]));
const mac = '/blog/how-to-block-porn-on-mac-permanently';
const windows = '/blog/how-to-block-porn-on-windows-11';
const setup = { 'Mac walkthrough': mac, 'Windows walkthrough': windows };
const cloud = products.cloudflare.sources;
const docs = {
  google: 'https://support.google.com/websearch/answer/510?hl=en',
  bing: 'https://support.microsoft.com/en-us/bing/blocking-explicit-content-with-safesearch',
  macDNS: 'https://support.apple.com/guide/mac-help/change-dns-settings-on-mac-mh14127/mac',
  macUsers: 'https://support.apple.com/en-gb/guide/mac-help/mchl3e281fc9/27/mac/27',
  pcUsers: 'https://support.microsoft.com/en-us/windows/security/identity-signin/manage-user-accounts-in-windows',
  screen26: 'https://support.apple.com/en-gb/guide/mac-help/mchlbcf0dfe2/26/mac/26',
  start26: 'https://support.apple.com/en-gb/guide/mac-help/mchle4e2edfe/26/mac/26',
  nano: 'https://www.nano-editor.org/dist/latest/cheatsheet.html',
  hosts: 'https://learn.microsoft.com/en-us/windows/powertoys/hosts-file-editor',
  leech: 'https://www.proginosko.com/leechblock/documentation/',
  firefox: 'https://support.mozilla.org/en-US/kb/find-and-install-add-ons-add-features-to-firefox',
  private: 'https://support.mozilla.org/en-US/kb/extensions-private-browsing',
  doh: 'https://support.mozilla.org/en-US/kb/dns-over-https',
  chrome: 'https://support.google.com/chrome_webstore/answer/2664769?hl=en&co=GENIE.Platform%3DDesktop',
  secure: 'https://support.google.com/chrome/answer/10468685?hl=en&co=GENIE.Platform%3DDesktop',
  safari: 'https://support.apple.com/en-us/102343',
  victory: 'https://support.covenanteyes.com/hc/en-us/articles/11849949924507-How-do-I-turn-on-filtering',
};
const search = {
  id: 'safesearch', name: 'Google and Bing SafeSearch', cost: '$0', time: '2 min',
  coverage: 'Explicit results on each search engine. Direct web addresses are outside this setting.',
  off: 'The search user or the person managing the search policy.',
  sources: { Google: docs.google, Bing: docs.bing },
};
const dns = { ...base.dns, off: 'Whoever manages DNS on the connection.' };
const hosts = { ...base.hosts, off: 'An administrator with access to the system file.' };
const nogoon = base.nogoon;
const screen = base['screen-time'];
const screenDocs = products['screen-time'].sources;
const apple27 = [
  'On macOS 27, choose Apple menu → System Settings → Screen Time. If activity is off, choose Manage Screen Time → Turn On App & Website Activity.',
  'Open Apps & Websites → Restrictions. Under Websites, click Filtering and select Limit Adult Websites. Use Customize to add a specific restricted address.',
];
const lock = 'On macOS 27, go back to Screen Time → Passcode & Management → Lock Screen Time Settings. If someone you trust agrees to hold the code, let them enter it privately.';
const trial = [
  'Download nogoon for the computer you administer. Open the app, choose Block 72 hours (free) and approve the system changes when prompted.',
  'Wait for confirmation. Close the app and check that your usual work sites, sign-ins and video calls still work. The free block ends automatically after 72 hours.',
  'Start another free block whenever you like. For continuous blocking, choose Block permanently, pay $9 once, enter the license key and select Activate. Approve the setup when prompted.',
];
const filter = 'By default, nogoon sets CleanBrowsing Adult Filter as the system DNS service, adds a list of adult hosts and sets Google and Bing SafeSearch. The hosts list also includes common encrypted DNS names such as mozilla.cloudflare-dns.com.';
const searchSteps = [
  'Open Google SafeSearch settings in the profile you use for searches. Select Filter. Blur only obscures explicit images and can still leave explicit text and links in the results.',
  'Open the Bing Settings page. Under SafeSearch, choose Strict and select Save. This covers explicit text, pictures and video in Bing results.',
  'Check the selected level on both settings pages using your everyday account. A managed setting may already be locked by the person responsible for the device or network.',
];
const macDNS = 'On macOS 27 or 26, open System Settings → Network. Select the active service, then Details → DNS. Under DNS Servers, use the plus button for each address and click OK.';
const winDNS = [
  'On Windows 11, open Settings → Network & internet and select the connected Wi-Fi network or Ethernet connection. Under DNS server assignment choose Edit → Manual. Enter the matching pairs for IPv4 and, where used, IPv6. Select Save.',
  'On Windows 10, choose Settings → Network & Internet → Change adapter options. Right-click the connected adapter and choose Properties. Open Internet Protocol Version 4 → Properties → Use the following DNS server addresses. Enter the pair and click OK. Repeat for IPv6 if used.',
];
const dnsStart = 'Open the linked DNS address table and choose one adult-filtering profile. Keep the preferred and alternate addresses together. Record your existing settings before entering each address in its own field.';
const dnsTest = 'For Cloudflare for Families, use the adult category test linked in the provider’s guide. A blocked test page checks the filter without visiting an explicit site. Run the same check in a private window.';
const macHosts = 'On a Mac you administer, keep a backup and open Terminal. Enter sudo nano /private/etc/hosts and authenticate when prompted.';
const pcHosts = 'On Windows 11 or 10, back up the file. Open Start, search for Notepad, right-click it and select Run as administrator. Open C:\\Windows\\System32\\drivers\\etc\\hosts on a typical installation.';
const hostLine = 'Keep existing entries intact. Add a line such as 0.0.0.0 example.org for a harmless test. Use one line per hostname you intend to restrict, including any www version. Omit the protocol and page path.';
const saveMac = 'In Nano, press Control-O, Return and Control-X to save and exit.';
const savePC = 'In Notepad, save the existing hosts file without adding a .txt extension.';
const hostSources = { ...hosts.sources, Microsoft: docs.hosts, Nano: docs.nano, ...setup };
const dnsSources = { 'DNS address table': '/porn-blocker-dns', 'Mac DNS': docs.macDNS, 'Windows DNS': cloud.Windows, 'Cloudflare test': cloud.Setup };

// Each record supplies a table row and its corresponding chapter in the same order.
function guide(heading, intro, choices, first = [], startLabel) {
  return {
    heading, intro, startLabel,
    methods: choices.map(([row], i) => ({
      ...row, sources: { ...row.sources, Steps: `#choice-${first.length + i + 1}` },
    })),
    sections: [...first, ...choices.map(([, ...section]) => section)],
  };
}

const browsers = {
  Firefox: {
    release: 'Firefox 162', store: 'Firefox Add-ons', listing: 'https://addons.mozilla.org/en-US/firefox/addon/',
    leech: ['leechblock-ng/', '1.8', 'September 27, 2026'],
    blocksite: ['blocksite/', '4.0.8.3resigned1', 'April 25, 2024'],
    install: 'From a regular Firefox window, open the Mozilla listing below. Choose Add to Firefox, review the permissions and confirm with Add.',
    permission: 'Open the Firefox menu → Extensions and themes (also called Add-ons and themes) → Extensions. Click the extension name and choose Allow beside Run in Private Windows if that permission is available.',
    sources: { 'Mozilla installation': docs.firefox, 'Private windows': docs.private },
  },
  Chrome: {
    release: 'Chrome 159', store: 'Chrome Web Store', listing: 'https://chromewebstore.google.com/detail/',
    leech: ['leechblock-ng/blaaajhemilngeeffpbfkdjjoefldkok?hl=en', '1.8', 'October 12, 2026'],
    stay: ['stayfocusd-%E2%80%93-website-bloc/laankejkbhbdhmipfmgcngdelahlfoji?hl=en-US', '4.8.6', 'December 17, 2026'],
    install: 'In a regular Chrome window, open the Chrome Web Store listing below. Choose Add to Chrome, read the permissions and select Add extension if prompted.',
    permission: 'Open More → Extensions → Manage extensions. Select Details for the extension, then turn on Allow in incognito if you want it to work in Incognito windows.',
    sources: { 'Chrome permissions': docs.chrome },
  },
};

function extensions(browser) {
  const b = browsers[browser];
  const chrome = browser === 'Chrome';
  const listing = item => ({ [b.store]: b.listing + item[0] });
  const version = item => `${b.store} lists version ${item[1]}, last updated ${item[2]}.`;
  const leech = {
    id: 'leechblock', name: 'LeechBlock NG', cost: '$0', time: '3–5 min',
    coverage: `Sites and hours you specify in ${browser}. Private access needs permission.`,
    off: 'Whoever controls the extension and its options.',
    sources: { ...listing(b.leech), Instructions: docs.leech },
  };
  const site = chrome ? {
    id: 'stayfocusd', name: 'StayFocusd – Website Blocker & Focus Timer & Shorts Blocker', cost: '$0', time: '3–5 min',
    coverage: 'Selected websites in Chrome with a daily allowance or a full block.',
    off: 'The person managing the extension, subject to any active lock.',
    sources: { ...listing(b.stay), 'Features and pricing': 'https://www.stayfocusd.com/' },
  } : {
    id: 'blocksite', name: 'BlockSite', cost: 'One free web rule. Paid categories and password protection.', time: '3–5 min',
    coverage: `A list of websites in ${browser}. Check access in a private window.`,
    off: 'The browser user or the password holder for protected settings.',
    sources: { ...listing(b.blocksite), Plans: products.blocksite.sources.Plans },
  };
  return [
    [leech, 'LeechBlock NG for recurring hours',
      `${version(b.leech)} Pick this free extension if you can name the sites and the hours you want covered. For example, you might want a rule every weekday between the end of work and dinner. Installation alone leaves the list empty.`,
      { steps: [
        b.install, b.permission,
        'Click the LeechBlock button → Options → Block Set 1. In What to Block, enter one domain per line. Start with a harmless test name such as example.org.',
        'Under When to Block, enter the time period you want covered and select the relevant days. Click Save Options. Include the current time in your first test.',
        chrome ? 'Under More → Extensions → Manage extensions → LeechBlock NG → Details, check Site access. The developer specifies On all sites. Only grant this if you trust the extension.'
          : 'During the selected period, visit the test address in both a regular and a private Firefox window. Look for the LeechBlock page in each one.',
      ], sources: { ...leech.sources, ...b.sources } },
      chrome ? 'Try the test address in a regular tab and in Incognito during the scheduled period. The blocked page should identify LeechBlock. A general connection error might have an unrelated cause.'
        : 'A schedule is useful for sites with a legitimate daytime purpose. If a site is always a problem, include the whole day in the rule. A list can only cover the addresses or patterns you give it.',
    ],
    chrome ? [site, 'StayFocusd for daily limits',
      `${version(b.stay)} StayFocusd is free. It lets you block sites completely or give a group of sites a daily time allowance. For an address you want off limits at all times, choose a full block. An allowance is useful for a site you still need briefly each day.`,
      { steps: [
        b.install, b.permission,
        'In StayFocusd, find Groups. Choose the group for your rule. Under Blocked Websites, use Add Blocked Websites to enter the addresses you want to restrict.',
        'For a daily limit, set Max Time Allowed per Day for that group and select Save Changes. Keep sites with different time budgets in separate groups.',
        'Use an ordinary test address in a short test group. Check the time left for that group and confirm the restriction starts when the allowance runs out.',
      ], sources: { ...site.sources, ...b.sources } },
      'The store listing also describes a timed lock called The Nuclear Option. Check any sites you need for work before committing to that interval. A group with a daily allowance has a different purpose from a continuous adult filter.',
    ] : [site, 'BlockSite for one list of websites',
      `${version(b.blocksite)} BlockSite describes one free web rule with multiple sites. Its current web plans put category blocking and password protection in the paid tier. For the free setup, collect specific website addresses first.`,
      { steps: [
        b.install,
        'Review BlockSite’s permission request. If you agree, choose I Accept when shown. Open the BlockSite toolbar icon and choose the gear for Settings.',
        'In the publisher’s desktop instructions, open Block Sites → + Add to Block List. Enter the website address and choose Done. Check that the address appears in the list.',
        b.permission,
      ], sources: { ...site.sources, 'BlockSite setup': products.blocksite.sources.Settings, ...b.sources } },
      'The Mozilla listing is older than the publisher’s current desktop instructions. Labels may differ in that build. Check the version and test a harmless address before relying on the rule. These steps use only the site list.',
    ],
  ];
}


const roadblock = {
  id: 'roadblock', name: 'Roadblock - Content Blocker', time: '5–10 min',
  cost: 'Free download. Premium $0.99/month or $5.99/year for custom rules.',
  coverage: 'Specific websites and optional subdomains in Safari on Mac.',
  off: 'The person managing the custom rule or Safari extension.',
  sources: {
    'App Store': 'https://apps.apple.com/us/app/roadblock-content-blocker/id1037709284?platform=mac',
    Plans: 'https://www.obiedcorner.com/roadblock/',
    Rules: 'https://www.obiedcorner.com/en/support/roadblock/mac/guide/',
  },
};
const safariChoices = [
  [screen, 'Screen Time on macOS 27 and 26',
    'Start with the Mac account that actually opens Safari. Screen Time can limit many adult websites automatically. That makes it useful when you want protection before you know which names to put on a list. Choose the instructions for your version of macOS.',
    { steps: [...apple27, lock], sources: { 'Apple setup': screenDocs.Setup, ...screen.sources } },
    'On macOS Tahoe 26, the web filter lives in a different part of Screen Time. The steps below lead to the Safari setting on that version.',
    { steps: [
      'Open System Settings → Screen Time. If necessary, choose App & Website Activity → Turn On App & Website Activity.',
      'Open Content & Privacy, enable the restrictions and select App Store, Media, Web & Games.',
      'In the Safari section, choose Limit Adult Websites. Review the custom list for any specific websites you need to restrict.',
    ], sources: { 'Apple setup on Tahoe': docs.start26, 'Safari settings on Tahoe': docs.screen26, 'Full Mac guide': mac } },
    'A passcode is helpful if you tend to reconsider a rule when you are tired. Agree on a way to handle mistakes before asking someone to keep it. Your Screen Time code can be different from your Mac login. Keep control of your Apple Account and your recovery information.',
  ],
  [roadblock, 'Roadblock and Safari extensions',
    'Roadblock - Content Blocker is a Safari extension for rules you write yourself. Its US Mac listing shows version 3.4.1, updated October 30, 2026. Budget for Premium if you want custom website rules. The free download alone does not give you a ready-made adult filter.',
    { steps: [
      'In Safari 27 on your Mac, choose Safari → Safari Extensions. Find Roadblock - Content Blocker in the App Store, check the developer and select Get. Open the downloaded app.',
      'Return to Safari → Settings → Extensions. Select the checkbox for the extension. If you browse with a separate profile, check Safari → Settings → Profiles and its Extensions tab as well.',
      'For an extension that needs website access, select it under Extensions. Choose Allow in Private Browsing when available, after reviewing the access you are granting.',
      'In Roadblock’s Custom Rules, use the Block Websites type. Enter a test domain in Websites, select Include Subdomains if appropriate and confirm that the rule is active.',
      'Check the same harmless address in an ordinary tab and a private window. If the results differ, review the extension’s profile and private permissions before depending on it.',
    ], sources: { Apple: docs.safari, ...roadblock.sources } },
    'The private permission matters for extensions that need website access. Apple says those extensions are off by default in private windows on macOS Sonoma 14 and later. A content blocker may expose different permissions. A check with an address you chose is more useful than looking for a single checkbox.',
  ],
];

function browserGuide(browser) {
  const safari = browser === 'Safari';
  const firefox = browser === 'Firefox';
  const name = safari ? 'Safari 27' : browsers[browser].release;
  const privateMode = safari ? 'a private Safari window' : firefox ? 'a private Firefox window' : 'an Incognito window';
  const platform = safari ? 'Mac' : 'Mac or Windows';
  const browserDNS = firefox ? [
    'In Firefox 162, open the menu → Settings → Privacy & Security. Find DNS over HTTPS and open Advanced settings. Check the protection level and the status Firefox reports.',
    'If you have set an adult filter as your computer’s default DNS service, Mozilla describes Off as the level that sends lookups to that default service. On a managed computer, ask the administrator to confirm the intended policy.',
  ] : safari ? [] : [
    'In Chrome 159, choose More → Settings → Privacy and security → Security. Under Advanced, find Use secure DNS. Check which service is responsible for filtering before assuming the computer’s DNS applies.',
    'Chrome normally uses automatic mode. Google says a managed device or parental controls can make this control unavailable. If your device is managed, confirm coverage with its administrator.',
  ];
  const policy = firefox ? [
    'On Windows, the installer also writes the Firefox DNSOverHTTPS policy with Enabled = 0 and Locked = 1. This tells Firefox to use system DNS and locks that browser setting. It does not prevent an administrator from making system changes.',
    'On Mac, the setup script writes the same Firefox policy, plus DNS preferences for Chrome, Edge and Brave. The Firefox policy was added to the Mac script on December 21, 2026. A Mac app downloaded before its next release does not include it yet. The system filter and hosts entries are present either way. Check Firefox on the Mac separately before counting on DNS coverage.',
  ] : safari ? [
    'On Mac, the installer sets no separate Safari policy, adds no Safari extension and does not create a Screen Time passcode. Safari relies on the Mac’s system lookups for this form of blocking.',
    'Use the trial to check a normal day on your Mac. Open your school or work portal, try a video meeting and check any health resources you need. A domain filter cannot tell which article on a site you meant to read.',
  ] : [
    'On Mac, the setup script writes DnsOverHttpsMode = off in the Google Chrome preferences. On Windows, it writes DnsOverHttpsMode = off under the Google Chrome machine policy. Both target Chrome’s encrypted DNS setting so Chrome can use the computer’s filtered resolver.',
    'For a check that avoids explicit sites, start with the Google and Bing SafeSearch settings in the Chrome profile you use most. Repeat the check in Incognito. This verifies the search settings only. Use the DNS provider’s own test for the filtering service.',
  ];
  return guide(
    `Six ways to block porn in ${browser}`,
    `For ${name} on ${platform}, start with the row that matches what you want to filter. Check the last column if you manage the computer yourself. A rule for search results, a list of sites and a filter for the whole computer cover different parts of a visit.`,
    [
      ...(safari ? safariChoices : extensions(browser)),
      [search, 'Google and Bing SafeSearch',
        `If an ordinary search brings up explicit previews, start here. SafeSearch is a preference on each search engine. ${browser} can open both engines, so check the one you use from the address bar as well as any search page you have bookmarked.`,
        { steps: searchSteps, sources: { 'Google settings': 'https://www.google.com/safesearch', ...search.sources } },
        `Open ${privateMode} and look at the SafeSearch setting there as well. A private session may have a different sign-in state. You can check the selected level without searching for anything explicit. A filtered results page tells you about search results alone. To restrict visits to a website, add a site rule or use a domain filter.`,
      ],
      [dns, firefox ? 'Free DNS and Firefox DNS over HTTPS' : safari ? 'Free DNS for the whole Mac' : 'Free DNS and Chrome’s Use secure DNS',
        safari ? 'A DNS filter checks the website name when your Mac looks up its address. Pick this option if you use Safari alongside another browser and want a single list maintained by a provider. The same filter can apply to private windows when the browser uses that service.'
          : 'A free DNS filter checks a website name before the browser connects. It covers browsers and private windows that send their lookups to that service. Encrypted DNS protects the lookup in transit. The service answering the request determines whether an adult category is filtered.',
        { steps: [dnsStart, macDNS, ...(safari ? [] : winDNS), ...browserDNS, dnsTest],
          sources: safari ? { 'DNS address table': '/porn-blocker-dns', Apple: docs.macDNS, 'Cloudflare test': cloud.Setup }
            : { ...dnsSources, ...(firefox ? { 'Mozilla DNS settings': docs.doh } : { 'Chrome security settings': docs.secure }) } },
        firefox ? 'Default Protection can use secure DNS where available. Mozilla also describes cases where parental controls or an enterprise policy affect that choice. This is why a successful test in another browser is useful background but still leaves the Firefox result to check.'
          : 'Cloudflare for Families has a profile for adult content and malware. CleanBrowsing Adult Filter also enforces SafeSearch on Google and Bing and allows mixed-content sites. Pick a service that matches what you want to keep available, especially if you need a site for both work and personal browsing.',
        safari ? 'Try the test on the connection you use at home and the one you rely on at work, if you manage both. A Mac with Wi-Fi and Ethernet has separate network services. Record the service name alongside the result so you know which connection you checked.' : 'For a laptop that moves between a desk and Wi-Fi, include both connections in your checks if you manage them. A result on one connection only confirms the path tested at that time.',
      ],
      [hosts, 'The hosts file for specific addresses',
        `Use the hosts file for a small number of names you already know. It gives the computer a local answer for each name. For example, a rule for example.org can serve as a safe test in ${browser} without visiting a real adult site. A short list is easier to check when an address changes.`,
        { steps: [macHosts, ...(safari ? [] : [pcHosts]), hostLine, safari ? saveMac : saveMac + ' ' + savePC,
          `Check the test name in ${browser} and in ${privateMode}. Confirm that an unrelated site still loads so you can distinguish the rule from a connection problem.`],
          sources: safari ? { ...hosts.sources, Nano: docs.nano, 'Mac walkthrough': mac } : hostSources },
        'A hostname identifies a site. Two pages at different paths on the same host receive the same answer. If you need one page on a large shared service, check the scope before listing the whole domain. Review names when a service moves or adds a new subdomain.',
      ],
      [nogoon, `What nogoon does for ${browser}`,
        filter, ...policy,
        { steps: trial, sources: nogoon.sources },
        `Permanent mode requires manual system changes. Here, permanent means the settings have no scheduled end and the app has no pause button. If you still have administrator access, you still have control of the computer. Choose based on whether you want a quick pause to be available during everyday browsing.`,
      ],
    ],
  );
}

export const firefoxGuide = browserGuide('Firefox');
export const chromeGuide = browserGuide('Chrome');
export const safariGuide = browserGuide('Safari');


const accounts = {
  id: 'standard', name: 'Standard daily account', cost: '$0', time: '10–20 min',
  coverage: 'Separates daily work from system administration. Supplies no adult filter by itself.',
  off: 'Someone with the separate administrator credentials.',
  sources: { Apple: docs.macUsers, Microsoft: docs.pcUsers },
};
const family = base['family-safety'];
const timer = { ...base['cold-turkey'], name: 'Cold Turkey with a timer lock',
  off: 'The block owner after the timer expires.' };
const victory = base['covenant-eyes'];
const procedure = [
  'You are the parent and the kid',
  'You choose the rule in the morning. At midnight you are also the person who can make an exception. Start with the decision you want to last through that moment. You can do the first three steps on your own.',
  { steps: [
    'Set a system filter on your computer. Combine adult-filtering DNS with a hosts list for particular sites, either manually or with nogoon.',
    'Choose a setup with no pause button or “15 more minutes” prompt during the hours you want covered. Check whether a free period ends on its own.',
    'Keep one working administrator account separate. Use a standard account for everyday browsing, study and work. Test both sign-ins before relying on the arrangement.',
    'If someone you trust is available, ask them to hold the Screen Time code on a Mac or take the Family Safety organizer role on Windows.',
    'Agree in advance on a legitimate exception process. Write down who will review the address, when they will check it and how to keep the rest of the block in place.',
  ], sources: { ...accounts.sources, 'Screen Time': screen.sources.Passcode, 'Family roles': products['family-safety'].sources.Roles } },
  'Suppose a course portal stops loading. Record the address and error message. Ask the school to confirm the correct domain before requesting an exception. If you live alone, schedule a daytime review of that one address.',
];
export const selfGuide = guide(
  'Who can change each block?',
  'Read the last column first. The first four options change what you see or which sites load. The next three put a separate account, code or person in charge. The final two offer a deadline or an accountability arrangement. Pick the combination that fits your day.',
  [
    [search, 'SafeSearch for search results',
      'A search for an ordinary topic can put an explicit preview in front of you. If that is a common starting point, set both engines before your next work session. You can do this while you decide which computer filter to use.',
      { steps: searchSteps, sources: { 'Google settings': 'https://www.google.com/safesearch', ...search.sources } },
      'A useful check is to reopen each settings page under the account you actually use for work. If direct visits are the bigger problem, put most of your setup time into the next two options.',
    ],
    [dns, 'Free DNS for categories of sites',
      'Pick a service that maintains a list for you. Cloudflare for Families offers an adult and malware profile. CleanBrowsing Adult Filter includes Google and Bing SafeSearch and allows mixed-content domains. That distinction matters if you use community sites for work or school.',
      { steps: [dnsStart, macDNS, ...winDNS, dnsTest], sources: dnsSources },
      'Record the result for each browser you use and the Wi-Fi or wired connection you tested. A system DNS rule applies to lookups that reach the chosen provider. It cannot evaluate individual posts on a permitted domain.',
    ],
    [hosts, 'Hosts file for recurring addresses',
      'Start with names you already know. There is no reason to browse for a list of examples. Use a harmless test name first, then add only sites you intend to cover. A local list is most useful alongside a maintained category filter.',
      { steps: [macHosts, pcHosts, hostLine, saveMac + ' ' + savePC], sources: hostSources },
      'Ask yourself whether you ever need legitimate pages at the same address. A hosts entry covers the entire hostname, so a necessary work portal deserves a careful check before you commit to the rule.',
    ],
    [nogoon, 'nogoon for a block with no pause',
      'If a pause button is the part you keep reaching for, try a configuration that has none. With administrator approval, nogoon sets CleanBrowsing Adult Filter, adds a hosts list and configures Google and Bing SafeSearch by default.',
      { steps: trial, sources: nogoon.sources },
      'Permanent mode requires manual system changes. On Mac the setup script applies a system immutable flag to the hosts file. On Windows the default setup marks the file read-only and sets access permissions. Both are protections against casual edits. An administrator still has the ability to change the computer.',
      'A trial gives you a useful deadline for testing. Pick a stretch that includes a normal workday and the evening you most want covered. If you need uninterrupted protection, plan for the automatic end of the free period.',
    ],
    [accounts, 'A standard account for everyday use',
      'Keep a working administrator login for maintenance and account recovery. A separate account creates a second decision before a system change. It cannot protect a preference your daily account is already allowed to edit.',
      { steps: [
        'On macOS 27, sign in as an administrator. Choose System Settings → Users & Groups → Add User. In New User, choose Standard, enter the account details and select Create User.',
        'On Windows 11, go to Settings → Accounts → Other users. On Windows 10, use the Other users shortcut in Microsoft’s guide. If you need a daily account, use Add account and follow the prompts.',
        'In Windows, expand the daily account. Next to Account options, select Change account type → Standard User → OK. Preserve the separate administrator account.',
        'Sign in to the standard account. Open your work files and confirm that the filter works there. Check any account-specific restrictions again under that login.',
      ], sources: accounts.sources },
      'If you manage everything alone, keep administrator credentials in secure storage you can recover. Make sure a necessary update or a lost device will not leave you locked out of your own computer.',
    ],
    [{ ...screen, name: 'Screen Time with a trusted code holder' }, 'Screen Time with a separate code',
      'Agree on the responsibilities before setting a code. Someone can help you maintain a web restriction without knowing your email password, your Mac login or the contents of your browsing history.',
      { steps: [...apple27, lock], sources: { 'Apple setup': screenDocs.Setup, ...screen.sources, 'Mac guide for both versions': mac } },
      'Choose a harmless restricted address together and test it in Safari. Decide how to reach the code holder if a necessary site is misclassified. If they will be unavailable for an extended period, plan a review before they leave.',
    ],
    [family, 'Family Safety with another organizer',
      'This fits a Windows household where the person browsing uses a member account and another person agrees to manage the group. Microsoft’s web filter requires signed-in Edge and can block unsupported browsers by default. Check that arrangement against any browser your employer or school requires.',
      { steps: [
        'Ask the organizer to sign in to their Microsoft account and open Family Safety. Confirm the correct member and choose Go to overview from that member’s menu.',
        'Select Edge as the platform and enable Filter inappropriate websites and searches.',
        'On the Windows 11 or 10 PC, sign in to Edge with the member account. Check the agreed restriction and a necessary work site together.',
      ], sources: { ...family.sources, Roles: products['family-safety'].sources.Roles } },
      'Discuss reporting separately from filtering. Decide what information, if any, you want another person to review before you start. If you have no organizer, a standard account with system filtering is a practical solo starting point.',
    ],
    [timer, 'Cold Turkey with a timer lock',
      'Pick a deadline when the problem is predictable, such as a late evening before an exam. The free desktop product includes website blocking and timed blocks. Pro adds scheduling and more locks for a one-time payment.',
      { steps: [
        'Install Cold Turkey Blocker for Mac or Windows and its extension in each supported browser you use. Follow the extension prompts for private access.',
        'Open Blocks → Add a new Block. Enter each domain in the website field and choose Add. Test the list before choosing a long interval.',
        'Use the block’s lock control, choose Timer and set an end time. Start the block and confirm it is active for the period you chose.',
      ], sources: timer.sources },
      'Leave room for tasks you know are coming. A planned call with a client may require a shared website. Check it before starting the timer, especially when you will be working alone.',
    ],
    [victory, 'Covenant Eyes with a Filter Guardian',
      'This option fits someone who also wants accountability. Victory Shield supports Mac and Windows and can capture screenshots. Agree on the privacy implications with the person helping you. Filtering is a separate choice, so confirm the blocking level as well as the subscription.',
      { steps: [
        'With Victory Shield installed on your computer, have your Filter Guardian sign in to the Victory app on a phone or tablet.',
        'Ask them to select People → Profile for the right member. Under Blocking Level, choose Standard Blocking or Strong Blocking.',
        'Wait for confirmation and refresh Victory Shield on the computer to activate the filter. Review the agreed settings with your guardian.',
      ], sources: { 'Filtering steps': docs.victory, ...victory.sources } },
      'Account administration and help with filtering are separate responsibilities. On an active plan, an authorized code is required for removal. Check who holds that authority before relying on the arrangement. If you prefer to keep browsing private, start with the solo procedure above.',
    ],
  ],
  [procedure], '5 steps',
);
