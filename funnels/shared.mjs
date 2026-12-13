// FAQ answers every funnel page can reuse. They restate what the home page
// and the desktop app already say about the product, so keep them in step
// with public/index.html, wizard/src and scripts/setup.sh.
export const sharedFaq = {
  undo: {
    q: 'Can I undo it when the urge hits?',
    a: 'The free trial reverts on its own after 72 hours. The permanent version is locked at the system level: the app has no off switch, and reversing it takes real terminal knowledge. That friction is the point: by the time you would have worked out how to undo it, the urge has usually passed.',
  },
  safe: {
    q: 'Is it safe? What does the app actually do?',
    a: 'With your administrator approval it sets your DNS to CleanBrowsing’s adult content filter, adds adult sites to your system hosts blocklist, and forces SafeSearch on Google and Bing. The app sends installation outcomes to help us improve reliability; it does not collect your browsing history.',
  },
  slow: {
    q: 'Will it slow my computer or break YouTube, Netflix or games?',
    a: 'No. You can close the app once the block is on. There is no VPN and nothing filtering your traffic in the background. It changes system DNS settings and one text file. Only adult sites are blocked; everything else works as before.',
  },
  phone: {
    q: 'What about my phone?',
    a: 'nogoon works on Mac and Windows computers. For an iPhone there is a free profile at nogoon.io/ios; on Android, use the Digital Wellbeing settings.',
  },
  browsers: {
    q: 'Does it work in every browser, and in private windows?',
    a: 'Yes. The block sits in the system itself (DNS and the hosts file), not in a browser, so Chrome, Safari, Firefox, Edge and Brave are all covered, incognito and private windows included.',
  },
  vpn: {
    q: 'Does it still work with a VPN?',
    a: 'The hosts file block works even with a VPN on. The DNS filter works when the VPN is off. For full coverage, set your VPN’s own DNS to a family-safe filter too.',
  },
  price: {
    q: 'What does it cost?',
    a: 'The trial is free for 72 hours and you can start it as often as you like. The permanent version is $9, paid once from inside the app. No subscription and no account.',
  },
  social: {
    q: 'Can it also block Reddit or X?',
    a: 'Not yet. The app uses its built-in adult-site blocklist; optional blocking of Reddit, Twitter/X and Tumblr is not included in this version.',
  },
};
