// FAQ answers every funnel page can reuse. They restate what the home page
// and the desktop app already say about the product, so keep them in step
// with public/index.html, wizard/src and scripts/setup.sh.
export const sharedFaq = {
  undo: {
    q: 'Can I change the settings later?',
    a: 'Yes. The temporary block ends after 72 hours. The ongoing option has no in-app pause or automatic expiry. An administrator can change the computer settings. Closing the app alone leaves them in place.',
  },
  safe: {
    q: 'What does the desktop app change?',
    a: 'With your approval, it configures CleanBrowsing’s Adult Filter, adds known adult domains to the hosts file and sets SafeSearch for Google and Bing. The app reports installation outcomes without collecting your browsing history. The DNS service processes domain lookups.',
  },
  slow: {
    q: 'Will my usual websites and apps still work?',
    a: 'You can close the app after setup. Filters can sometimes restrict a legitimate site. Check the services you rely on, including work sign-ins, games and streaming, before choosing an ongoing block.',
  },
  phone: {
    q: 'Does the desktop setup cover my phone?',
    a: 'The desktop app changes settings only on the Mac or Windows PC you configure. For iPhone, follow the separate steps in The NoGoon Method and check the apps you use there.',
  },
  browsers: {
    q: 'Does the filter work in a private window?',
    a: 'Private browsing alone leaves system settings in place. Coverage depends on how each browser looks up site addresses. Check a regular window and a private one in every browser you use.',
  },
  vpn: {
    q: 'Does using a VPN affect the filter?',
    a: 'A VPN may provide a different DNS service. The local domain list stays on the computer, but coverage can vary. Check the setup on your usual network with the VPN connected.',
  },
  price: {
    q: 'What does Nogoon cost?',
    a: 'The NoGoon Method and the desktop app are free, including the 72-hour and ongoing blocks. The only paid option is a $99 one-on-one video call. The founder spends 60 minutes guiding you through the same free setup on your devices.',
  },
  social: {
    q: 'Can it filter individual posts on Reddit or X?',
    a: 'A domain filter cannot reliably separate individual posts on a shared platform. Review the content controls in the account or app you use. The desktop tool has no optional whole-site switch for Reddit, X or Tumblr.',
  },
};
