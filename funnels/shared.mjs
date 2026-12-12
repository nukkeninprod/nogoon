// FAQ answers every funnel page can reuse. They restate what the home page
// and the setup scripts already say about the product, so keep them in step
// with public/index.html and scripts/setup.sh.
export const sharedFaq = {
  undo: {
    q: 'Can I undo it when the urge hits?',
    a: 'The free trial reverts on its own after 72 hours. The paid version is locked at the system level: there is no off switch, and reversing it takes real terminal knowledge. That friction is the point: by the time you would have worked out how to undo it, the urge has usually passed.',
  },
  safe: {
    q: 'Is it safe? What does the command actually do?',
    a: 'Three things: it sets your DNS to CleanBrowsing’s adult content filter, it adds adult sites to your system hosts blocklist, and it forces SafeSearch on Google and Bing. Nothing is installed and no data is sent anywhere. You can read the whole script before you run it.',
  },
  slow: {
    q: 'Will it slow my computer or break YouTube, Netflix or games?',
    a: 'No. There is no app, no background process and no VPN. It changes system DNS settings and one text file. Only adult sites are blocked; everything else works as before.',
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
    a: 'The trial is free for 72 hours and you can re-run it as often as you like. The permanent version is $9, paid once. No subscription and no account.',
  },
  social: {
    q: 'Can it also block Reddit or X?',
    a: 'Yes. After payment you can customise your command to also block Reddit, Twitter/X and Tumblr.',
  },
};
