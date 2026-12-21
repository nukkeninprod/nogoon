import { products, victoryCosts } from './guide.mjs';

// Each address pair belongs to one filtering profile. Never mix profiles
// between protocols, even when a provider also offers unfiltered DNS.
const { cloudflare, cleanbrowsing, 'cold-turkey': turkey, 'covenant-eyes': victory } = products;
const cleanSetup = 'https://cleanbrowsing.org/support/getting-started/set-up-free-filter';
const cloud = cloudflare.sources;
const familyShield = {
  IPv4: 'https://www.opendns.com/setupguide/?url=familyshield',
  IPv6: 'https://umbrella.cisco.com/blog/enhancing-support-dns-encryption-with-dns-over-https',
  Plan: 'https://www.opendns.com/home-internet-security/',
};
const resolvers = [
  {
    name: 'Cloudflare for Families',
    ipv4: ['1.1.1.3', '1.0.0.3'],
    ipv6: ['2606:4700:4700::1113', '2606:4700:4700::1003'],
    blocks: 'Adult domains and malware, including phishing.',
    sources: { Addresses: cloud.Setup, Cost: cloud.Cost },
  },
  {
    name: 'CleanBrowsing Adult Filter',
    ipv4: ['185.228.168.10', '185.228.169.11'],
    ipv6: ['2a0d:2a00:1::1', '2a0d:2a00:2::1'],
    blocks: 'Adult, malicious and phishing domains. Enforces Google and Bing SafeSearch. Allows mixed-content sites.',
    sources: { Addresses: cleanbrowsing.sources.Filters, Setup: cleanSetup },
  },
  {
    name: 'OpenDNS FamilyShield',
    ipv4: ['208.67.222.123', '208.67.220.123'],
    ipv6: ['2620:119:35::123', '2620:119:53::123'],
    blocks: 'Adult content using a preset home policy.',
    sources: familyShield,
  },
];

const methods = [
  {
    id: 'dns', name: 'Free DNS', cost: '$0', time: '5 min',
    coverage: 'Domains in browsers using the selected resolver, including private windows.',
    off: 'A change in the same DNS setting.',
    sources: { Profiles: cloud.Setup, 'Adult Filter': cleanbrowsing.sources.Filters, FamilyShield: familyShield.Plan },
  },
  {
    id: 'hosts', name: 'Hosts file', cost: '$0', time: '10–15 min',
    coverage: 'Listed names in regular and private windows using system lookups.',
    off: 'An administrator edits the file.',
    sources: { Instructions: 'https://support.google.com/websearch/answer/186669?hl=en' },
  },
  {
    id: 'screen-time', name: 'Screen Time', cost: '$0', time: '3–5 min',
    coverage: 'Safari web access on the selected Mac account. Check private coverage.',
    off: 'Changing a locked rule requires the passcode.',
    sources: { Websites: 'https://support.apple.com/guide/mac-help/change-apps-websites-restrictions-egx28nwl2h1k/mac', Passcode: products['screen-time'].sources.Passcode },
  },
  {
    id: 'family-safety', name: 'Family Safety', cost: '$0', time: '5–10 min with a family group',
    coverage: 'Signed-in Microsoft Edge and Bing. No general private-window guarantee.',
    off: 'The family organizer changes the policy.',
    sources: { Filtering: products['family-safety'].sources.Filtering, Cost: products['family-safety'].sources.Cost },
  },
  {
    id: 'nogoon', name: 'nogoon', cost: '72 h free, repeatable. $9 once to keep', time: '5–10 min',
    coverage: 'System DNS and listed hosts in regular and private windows, plus Google and Bing SafeSearch.',
    off: products.nogoon.off,
    sources: { ...products.nogoon.sources, Pricing: '/pricing' },
  },
  {
    id: 'cold-turkey', name: turkey.name, cost: 'Free basic plan. Pro €39 once (local price)', time: '10–15 min',
    coverage: 'Selected sites in supported browsers with the extension and private-window access.',
    off: turkey.off,
    sources: { ...turkey.sources, Extensions: 'https://getcoldturkey.com/support/user-guide/' },
  },
  {
    id: 'covenant-eyes', name: 'Covenant Eyes (Victory)', cost: '$19 × 12 = $228 or $209 annually', time: '15–30 min',
    coverage: 'Accountability and optional website filtering on Mac and Windows. Check private coverage on your device.',
    off: 'On an active plan, removal requires an authorized uninstall code.',
    sources: { ...victoryCosts, Permissions: victory.sources.Removal },
  },
];

const v4 = resolvers[0].ipv4.join(' and ');
const v6 = resolvers[0].ipv6.join(' and ');
export const dnsGuide = {
  published: '2026-12-13',
  heading: 'Which free DNS addresses block adult sites?',
  intro: 'Pick one row for your laptop. Each address goes in a separate field. The first number in each pair is the preferred server and the second is the alternate. Use the same service for both IPv4 and IPv6 so the policy stays consistent.',
  resolvers, methods,
  sections: [
    [
      'Choose a free filter for your laptop',
      'When you click a link, your browser needs a network address for the website. A Domain Name System (DNS) service normally supplies it. A filtering service checks the name against its categories first. For a known adult domain, it can keep the browser from getting the address it needs to connect.',
      'This makes DNS a useful first step when you want to cover a large number of sites for free. It has a specific limit. The service sees a domain such as a discussion forum. It cannot decide which individual posts on that forum you should see. No provider can promise to catch every adult site, especially new ones.',
      'For a first setup with a simple category test, choose Cloudflare for Families. Use the adult and malware profile shown above. The last digit matters because Cloudflare publishes several profiles. If you also want Google and Bing results filtered, CleanBrowsing Adult Filter includes SafeSearch. Its policy allows mixed-content domains, which can be useful on a laptop you also use for research.',
      'OpenDNS FamilyShield is another free option for home use if you want a preset policy. The OpenDNS setup guide lists the two IPv4 addresses. Cisco publishes the corresponding IPv6 pair in its resolver table. The links under each service lead to those exact references.',
      { text: 'Start on the connection you use most. Take a note of existing DNS settings, especially if you see custom addresses. On a company or school laptop, ask the administrator to set the policy. For a personal laptop, allow about five minutes per connection and a little longer to check the result.', sources: { 'Cloudflare profiles': cloud.Setup, 'CleanBrowsing profiles': cleanbrowsing.sources.Filters, 'Cisco addresses': familyShield.IPv6 } },
    ],
    [
      'Set up DNS on Windows 11',
      'These steps use the first row as an example. If you choose CleanBrowsing or FamilyShield, use the two pairs from that row throughout. The address of the computer itself stays the same.',
      { steps: [
        'Open Start → Settings → Network & internet. For Wi-Fi, select Wi-Fi and open the connected network or Hardware properties. For a wired connection, select Ethernet.',
        'Next to DNS server assignment, choose Edit. In the menu that shows Automatic (DHCP) on a typical home setup, select Manual.',
        'Turn on IPv4. For Cloudflare for Families, enter ' + v4 + ' in the preferred and alternate DNS boxes, in that order.',
        'For a connection using IPv6, turn on its fields. Enter ' + v6 + '. Copy each address in full, including the double colon.',
        'Choose Save. Check that the selected adapter now shows the addresses you intended. If you also use a wired dock, repeat the setup for that connection.',
      ], sources: { 'Cloudflare for Windows': cloud.Windows, 'CleanBrowsing network menus': 'https://cleanbrowsing.org/support/operating-systems/windows-doh' } },
    ],
    [
      'Set up DNS on Windows 10',
      'Windows 10 puts the two protocols in separate properties windows. Keep the table handy so you can match each address to the right protocol. Check that the connection is active before you edit it.',
      { steps: [
        'Go to Start → Settings → Network & Internet → Change adapter options.',
        'Right-click your active Wi-Fi or Ethernet adapter and select Properties. Choose Internet Protocol Version 4 (TCP/IPv4) and select Properties again.',
        'Select Use the following DNS server addresses. Type the preferred and alternate IPv4 entries from your chosen row. For Cloudflare these are ' + v4 + '. Select OK.',
        'For IPv6, choose Internet Protocol Version 6 (TCP/IPv6) on the same adapter and open Properties. Choose the option to enter DNS server addresses.',
        'Enter the matching IPv6 pair. For Cloudflare, use ' + v6 + '. Confirm with OK.',
      ], sources: { 'Windows 10 adapter settings': cloud.Windows } },
    ],
    [
      'Set up DNS on macOS',
      'On a Mac, DNS Servers is a list. A MacBook may have one network service for wireless browsing and another for an Ethernet adapter connected to a monitor. Set up each service you actually use.',
      { steps: [
        'Open System Settings and choose Network. Select the active service, such as Wi-Fi. Click Details and select DNS.',
        'Find DNS Servers. Click the plus button below that list and enter the first IPv4 address. Add the second address as a separate entry. For Cloudflare the pair is ' + v4 + '.',
        'For IPv6, add each of the two longer entries using the same button. With Cloudflare, enter ' + v6 + '. Keep the Search Domains list separate.',
        'Review the entries for typing errors and click OK. Check the result in Safari and the other browsers you use on this Mac.',
      ], sources: { 'Apple DNS settings': 'https://support.apple.com/guide/mac-help/change-dns-settings-on-mac-mh14127/mac', 'Cloudflare for macOS': cloud.Mac } },
    ],
    [
      'Check the filter without opening an adult site',
      'A web page failing to load can mean either a working filter or a broken connection. Use a comparison that lets you tell the difference. A search results page alone cannot establish that the domain filter is active.',
      { steps: [
        'Load an ordinary site you expect to reach. If it fails, check your connection and compare the saved addresses with the table before going further.',
        'For Cloudflare, open the adult category test linked below. The test domain should be blocked while ordinary sites load. A browser may show a connection error instead of a branded warning.',
        'For CleanBrowsing, run the DNS Leak Test linked from its setup guide. Check that the reported servers belong to CleanBrowsing. That result identifies the service. Compare the saved addresses with the Adult Filter row to confirm your chosen profile.',
        'Repeat the check in the browser you use for work and in a private window where available. A private window using the same DNS service receives the same domain policy. Only count the connections and browsers you have checked.',
      ], sources: { 'Cloudflare adult category test': 'https://nudity.testcategory.com/', 'Cloudflare instructions': cloud.Setup, 'CleanBrowsing verification': cleanSetup } },
      'Think about a laptop that spends mornings on a desk and evenings on the sofa. Testing both connections takes an extra minute and gives you much more useful information than a long list of sites you could try to open. After a hardware change, make the same two checks on the new connection.',
    ],
    [
      'When is a free rule enough?',
      'If a whole category is the problem and your checks pass, you can stop at $0. A paid product may be worth considering for a different need, such as setting a schedule, handing control to someone else or removing the pause button from your daily routine.',
      'For a short, predictable list of names, a hosts file can be enough. It maps each listed name locally on the laptop, so you decide exactly which names to include. Allow time to maintain it. Each new name needs its own entry, and the rule covers the whole hostname.',
      { text: 'For a Mac used mainly with Safari, Screen Time lets you restrict adult websites and manage exceptions. For a family using Windows, a family organizer can apply a web filter to a member signed in to Edge. Microsoft says enabling that filter also blocks unsupported browsers by default. Check which browser a child needs for class before choosing this option.', sources: { 'Mac steps and hosts file': '/blog/how-to-block-porn-on-mac-permanently', 'Windows steps and hosts file': '/blog/how-to-block-porn-on-windows-11', 'Keeping a rule in place': '/blog/how-to-block-porn-forever' } },
    ],
    [
      'What does a year of blocking cost?',
      'With nogoon, the first 72 hours are free and you can start another free block when it ends. The app applies CleanBrowsing Adult Filter, adds a hosts list and sets Google and Bing SafeSearch in one operation with administrator approval. The $9 option keeps that setup without an expiry date. Permanent mode requires manual system changes.',
      { text: 'Cold Turkey lets you block websites for a set time on its free plan. Pro adds scheduling and application blocks. Its pricing page displayed €39 for lifetime access in our local currency on the review date. The table keeps that local price in euros so you can distinguish it from the US dollar examples.', sources: { 'Cold Turkey pricing': turkey.sources.Pricing, 'Timer locks': turkey.sources.Locks } },
      { text: 'Covenant Eyes includes accountability with optional filtering. Victory costs $19 per month after a seven-day free trial. Twelve paid months come to $228. Its separate annual plan is $209, or $19 less than twelve monthly payments. A household that wants reports shared with an ally is paying for a service that a free DNS setting does not provide.', sources: victoryCosts },
    ],
  ],
};
