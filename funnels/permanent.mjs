// Original standalone landing. Keep its home canonical, SoftwareApplication and CTA events.
import { sharedFaq } from './shared.mjs';

export default {
  slug: 'block-porn-permanently',
  label: 'Ongoing desktop filtering',
  meta: `  <!-- Primary Meta -->
  <title>How to Keep Adult Sites Blocked on Mac and PC | Nogoon</title>
  <meta name="description" content="Set up a free adult website filter on Mac or Windows. Choose 72 hours or ongoing use and learn which settings an administrator can change.">
  <meta name="keywords" content="block porn, porn blocker, block pornography, quit porn, nofap, porn blocker mac, porn blocker windows, block adult sites, DNS blocker, hosts file blocker">
  <meta name="author" content="nogoon">
  <meta name="robots" content="index, follow">
  <link rel="canonical" href="https://nogoon.io/">

  <!-- Open Graph -->
  <meta property="og:type" content="website">
  <meta property="og:url" content="https://nogoon.io/">
  <meta property="og:title" content="How to Keep Adult Sites Blocked on Mac and PC | Nogoon">
  <meta property="og:description" content="Set up a free adult website filter on Mac or Windows. Choose 72 hours or ongoing use and learn which settings an administrator can change.">
  <meta property="og:image" content="https://nogoon.io/og-image.png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:site_name" content="nogoon">

  <!-- Twitter Card -->
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:url" content="https://nogoon.io/">
  <meta name="twitter:title" content="How to Keep Adult Sites Blocked on Mac and PC | Nogoon">
  <meta name="twitter:description" content="Set up a free adult website filter on Mac or Windows. Choose 72 hours or ongoing use and learn which settings an administrator can change.">
  <meta name="twitter:image" content="https://nogoon.io/og-image.png">`,
  schema: `  <!-- Structured Data -->
  <script type="application/ld+json">
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    "name": "nogoon",
    "description": "Free desktop setup for adult DNS filtering, local domain rules and SafeSearch on macOS and Windows.",
    "url": "https://nogoon.io",
    "applicationCategory": "UtilitiesApplication",
    "operatingSystem": "macOS, Windows",
    "offers": {
      "@type": "Offer",
      "price": "0.00",
      "priceCurrency": "USD"
    }
  }
  </script>`,
  h1: 'Block adult sites',
  h1Highlight: 'WITHOUT A TIMER',
  subtitle: 'Keep the free blocker on your Mac or Windows PC with no end date. For a longer-term setup across Mac, iPhone and home Wi-Fi, follow The NoGoon Method.',
  s1: {
    title: 'Start with the computer you use most',
    text: 'The app filters sites across browsers on one Mac or Windows PC. An administrator can still change those settings. Check the filter in each browser profile you use.',
  },
  s2: {
    title: 'Choose how long the rule lasts',
    text: 'Try a 72-hour block if you want the settings to expire on their own. Choose the ongoing option if you want them to stay in place after the weekend. Both options are free.',
  },
  s3: {
    title: 'Check the settings in everyday use',
    text: 'The desktop app combines filtered DNS, a local domain list and SafeSearch. Check your essential sites and any VPN you normally use. A domain filter can miss individual posts on a shared platform.',
  },
  midTitle: 'Want to check your setup first?',
  midText: 'Use the 72-hour option for a few ordinary days. You can keep filtering after that for free, without a card or a subscription.',
  faq: [
    {
      q: 'What does “Ongoing block” mean in the desktop app?',
      a: 'Your app may call this “Block permanently”. There is no expiry date. An administrator can still change the settings. If your app asks for a key, the free activation page provides it without a payment.',
    },
    sharedFaq.price,
    sharedFaq.safe,
    sharedFaq.slow,
    sharedFaq.social,
    sharedFaq.phone,
    sharedFaq.vpn,
  ],
  sharedFaq: [],
  related: ['porn-blocker-for-mac', 'porn-blocker-for-windows', 'porn-blocker-you-cant-turn-off', 'blog/how-to-block-porn-forever'],
};
