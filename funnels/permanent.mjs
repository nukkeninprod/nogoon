// Original standalone landing. Keep its home canonical, SoftwareApplication and CTA events.
export default {
  slug: 'block-porn-permanently',
  label: 'Block porn permanently',
  meta: `  <!-- Primary Meta -->
  <title>nogoon — Block Porn on Your PC Permanently</title>
  <meta name="description" content="Block porn permanently on your Mac or Windows PC. Install the app, click one button, done. Free for 72 hours. No account, no subscription.">
  <meta name="keywords" content="block porn, porn blocker, block pornography, quit porn, nofap, porn blocker mac, porn blocker windows, block adult sites, DNS blocker, hosts file blocker">
  <meta name="author" content="nogoon">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="https://nogoon.io/">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://nogoon.io/">
  <meta property="og:title" content="nogoon Block Porn on Your PC Permanently">
  <meta property="og:description" content="Install the app. Click one button. No account. Done.">
  <meta property="og:image" content="https://nogoon.io/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="nogoon">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="https://nogoon.io/">
  <meta name="twitter:title" content="nogoon Block Porn on Your PC Permanently">
  <meta name="twitter:description" content="Install the app. Click one button. No account. Done.">
  <meta name="twitter:image" content="https://nogoon.io/og-image.png">`,
  schema: `  <!-- Structured Data -->
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": "nogoon",
    "description": "Block porn permanently on macOS and Windows with one app and one click.",
    "url": "https://nogoon.io",
    "applicationCategory": "UtilitiesApplication",
    "operatingSystem": "macOS, Windows",
    "offers": {
      "@type": "Offer",
      "price": "9.00",
      "priceCurrency": "USD"
    }
  }
  </script>`,
  h1: 'Block porn on your PC',
  h1Highlight: 'PERMANENTLY',
  subtitle: 'Install the app. Click one button. Done.',
  s1: {"title":"Resisting is never enough","text":"You work on your computer, everything is fine, then suddenly, you find yourself opening a tab, typing the first initials, hitting enter and you wake up after the act, with shame."},
  s2: {"title":"Limiters do not work","text":"Limiters give you the possibility to reverse it. Temptation will always get the best of you when deactivation is just one click away."},
  s3: {"title":"Blocking them all is hard","text":"Configuring DNS servers, manually editing hosts files, and running flush commands is incredibly tedious. Even if you manage to block a single domain, missing subdomains, alternative routing protocols, and encrypted HTTPS SNI bypasses render your hard work useless."},
  midTitle: 'Not ready to block permanently yet?',
  midText: 'Block it for 72 hours to get yourself used to it before taking the big step of blocking permanently. Repeat it as much as you want.',
  faq: [
    {
      "q": "Can I really not undo this?",
      "a": "The 72h block reverts automatically. The permanent block is locked at the system level you'd need advanced terminal knowledge to reverse it, and that friction is the whole point. The urge to watch porn lasts ~15 minutes. By the time you'd figure out how to undo it, the urge is gone."
    },
    {
      "q": "Does this slow down my Mac?",
      "a": "No. You can close the app once the block is on. There's no VPN and nothing filtering your traffic in the background. It changes system-level DNS settings and a text file. Zero performance impact."
    },
    {
      "q": "Will it affect YouTube, Netflix, or gaming?",
      "a": "No. Only dedicated porn sites are blocked. YouTube, Netflix, Twitch, Steam, and every other normal site works exactly as before."
    },
    {
      "q": "Can I also block Reddit or Twitter?",
      "a": "Not yet. The app uses its built-in adult-site blocklist. Optional blocking of Reddit, Twitter/X, and Tumblr is not included in this version."
    },
    {
      "q": "What about my phone?",
      "a": "This works on Mac and Windows computers only. For your phone, use the built-in Screen Time settings on iOS or Digital Wellbeing on Android."
    },
    {
      "q": "Does it work with VPNs?",
      "a": "The hosts file blocks work even with a VPN active. The DNS filtering works when the VPN is off. For full coverage, make sure your VPN's own DNS settings also use family-safe filters."
    },
    {
      "q": "Is this safe? What does the app actually do?",
      "a": "With your administrator password, the app does three things: (1) sets your DNS to CleanBrowsing's adult content filter, (2) adds adult sites to your system hosts blocklist, (3) forces SafeSearch on Google/Bing. The app sends installation outcomes to help us improve reliability; it does not collect your browsing history."
    }
  ],
  sharedFaq: [],
  related: ['porn-blocker-for-mac', 'porn-blocker-for-windows', 'porn-blocker-you-cant-turn-off', 'blog/how-to-block-porn-forever'],
};
