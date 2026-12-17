// Adapted from the draft in #9. Each rank compares a specific desktop setup.
// Link first-party documentation for removal rules. Recheck it before changing
// the review date. Keep the countdown, summary and structured data in sync.
export default {
  slug: 'best-porn-blocker',
  label: 'Best porn blocker',
  title: '6 Best Porn Blockers Ranked by How Hard They Are to Turn Off',
  description: 'Compare six porn blockers for Mac and Windows. See what it takes to switch each one off, who it suits best and how to try nogoon free for 72 hours.',
  keywords: ['best porn blocker', 'best porn blockers', 'best porn blocker for pc', 'best porn blocker for mac'],
  reviewed: 'December 2026',
  ranking: [
    {
      id: 'nogoon', name: 'nogoon', kind: 'Permanent block', short: 'No off switch',
      best: 'Blocking adult sites on your own Mac or PC without asking someone else to hold a password.',
      text: 'The app sets up DNS filtering and a system blocklist. Closing or deleting the app leaves the block in place.',
      off: 'There’s no pause button or expiry date on the permanent block. Undoing it takes manual changes to system settings. The free trial lifts itself after 72 hours.',
    },
    {
      id: 'cold-turkey', name: 'Cold Turkey', kind: 'Timer lock', short: 'Wait for the timer',
      best: 'Blocking games, apps and distracting websites during study or work hours.',
      text: 'Cold Turkey Blocker lets you choose which sites and apps to block and how long to lock them.',
      off: 'A timer lock stops you from disabling the extension or uninstalling the app while it runs. Once the timer ends, you get control back.',
      source: 'https://getcoldturkey.com/features/',
    },
    {
      id: 'canopy', name: 'Canopy', kind: 'Removal prevention', short: 'Removal approval',
      best: 'Families who want to filter explicit images within a page while keeping the rest visible.',
      text: 'Canopy Shield can require approval before you remove it from a Mac or PC.',
      off: 'With removal prevention on, you request removal, approve it in the app or dashboard, then finish uninstalling. If you have an accountability partner, only they can approve.',
      source: 'https://support.canopy.us/portal/en/kb/articles/uninstall-canopy-for-mac-or-windows',
    },
    {
      id: 'covenant-eyes', name: 'Covenant Eyes', kind: 'Accountability', short: 'Uninstall code',
      best: 'Sharing activity with someone you trust so you can talk about what happened.',
      text: 'Covenant Eyes uses periodic screenshots to flag activity for an ally. Its desktop app is called Victory Shield.',
      off: 'With uninstall permission, you can get a code from your Victory account and use it to remove the app. An account admin can take that permission away.',
      source: 'https://support.covenanteyes.com/hc/en-us/articles/28605077372571-How-do-I-get-an-Uninstall-Code',
    },
    {
      id: 'cleanbrowsing', name: 'CleanBrowsing', kind: 'DNS filter', short: 'DNS settings',
      best: 'Filtering multiple devices on a home network through one router.',
      text: 'CleanBrowsing’s Adult Filter blocks requests for adult domains. You can set it up on a single computer or on a router.',
      off: 'With a basic setup on your computer, changing the DNS settings removes the filter. A router with firewall rules can make that harder.',
      source: 'https://cleanbrowsing.org/support/troubleshooting/block-dns-bypasses-firewall',
    },
    {
      id: 'blocksite', name: 'BlockSite', kind: 'Browser extension', short: 'Your password',
      best: 'Keeping social feeds and other distracting sites out of your workday on a schedule.',
      text: 'BlockSite lets you choose sites or keywords to block. You can protect the settings with a password.',
      off: 'If you know the password, you can unlock the settings and change your block list. A password only a partner knows is harder to get around.',
      source: 'https://blocksite.co/',
    },
  ],
  faq: [
    { q: 'How did you rank the six blockers?', a: 'We compared the steps in each provider’s documentation for an adult managing their own computer and account. A password you know ranks below a second approval step. We rated a timer you have to wait out above either, and a permanent block with no built-in switch highest. A partner or network administrator can change the order.' },
    { q: 'Which blocker should I choose if I want a partner involved?', a: 'Consider Covenant Eyes if you want an ally to see activity reports. Choose Canopy if you want a partner to approve removal requests.' },
    { q: 'Which one is best for my kids?', a: 'Canopy offers parental controls and filtering within pages. CleanBrowsing can cover devices on your home Wi-Fi. We designed nogoon for adults who want to block sites on their own computer.' },
    { q: 'Are there free options?', a: 'CleanBrowsing offers free DNS filters and Cold Turkey Blocker has a free version. You can try nogoon for 72 hours without an account or subscription. Keeping the block permanently costs $9 once.' },
    { q: 'Is nogoon affiliated with the other blockers?', a: 'No. We make nogoon and publish this ranking ourselves. The other product names and trademarks belong to their respective owners.' },
    { q: 'Can I undo nogoon’s block?', a: 'The free block restores your settings after 72 hours. The permanent block stays on until someone manually changes the system settings. There’s no switch in the app.' },
    { q: 'Is this safe? What does the app actually do?', a: 'With your administrator approval, nogoon sets an adult-filtering DNS service and adds adult sites to your system’s hosts file. It reports installation outcomes to help us improve reliability. It does not collect your browsing history.' },
  ],
  sharedFaq: ['phone'],
};
