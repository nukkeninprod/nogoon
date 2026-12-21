// Adapted from the draft in #9. Each rank compares a specific desktop setup.
// Link first-party documentation for removal rules. Recheck it before changing
// the review date. Keep the countdown, summary and structured data in sync.
export default {
  slug: 'best-porn-blocker',
  label: 'Best porn blocker',
  related: ['porn-blocker-without-subscription', 'porn-blocker-you-cant-turn-off'],
  title: '6 Best Porn Blockers Ranked by How Hard They Are to Turn Off',
  description: 'Compare six porn blockers for Mac and Windows. See what it takes to switch each one off, who it suits best and how to try nogoon free for 72 hours.',
  keywords: ['best porn blocker', 'best porn blockers', 'best porn blocker for pc', 'best porn blocker for mac'],
  subtitle: 'For permanent blocking on your own computer, choose nogoon. Cold Turkey is our pick for timed sessions, and Canopy suits in-page filtering.',
  guide: {
    heading: 'Six blockers, six ways to turn them off',
    intro: 'We ranked these desktop setups by the effort it takes to undo a decision you made yourself. We read the providers’ instructions for an adult who owns the computer, manages the account and has no partner holding a password. This is an editorial ranking of those controls, not a lab test of how many sites each service catches.',
    sections: [
      [
        'What happens in the next five minutes?',
        'Imagine you have a deadline tomorrow. You open your browser at midnight and decide you want five minutes off the block. The most useful question is what you can do from that chair, with the permissions you already have. Enter a familiar password? Ask another person? Wait until morning? Those choices feel very different when you actually want access.',
        'Start with the last blocker you stopped using. If you kept typing the password, a longer password that you also know solves very little. Cold Turkey’s timer gives you a different decision to make before the evening starts. If you kept forgetting to restart a daily timer, a permanent system block like nogoon removes that recurring task.',
        'A partner changes this ranking. Someone else holding approval in Canopy may be a more meaningful obstacle for you than editing settings on your own machine. Decide in advance whether you want that person to see activity, approve removal, or simply check in. Those are three different commitments.',
      ],
      [
        'Which sites need to stay available?',
        'Suppose you use a discussion forum for work and occasionally encounter explicit images there. Losing the entire forum would get in the way of work. A domain filter makes a decision about the site name, while Canopy offers filtering of individual images within a page. For that situation we would start with Canopy, even though it places third in the removal ranking.',
        'A different example is a specific forum you never want to open during study hours. The free CleanBrowsing Adult Filter leaves mixed-content sites such as Reddit accessible. Cold Turkey lets you name the website yourself. If your list includes a game installed on your computer, check the Pro application controls before buying a website-only solution.',
        'Write down one resource you must keep and one pattern you want to interrupt. If your proposed setup treats them exactly the same way, the fact that it is difficult to disable could become a disadvantage.',
      ],
      [
        'How to compare two finalists',
        'Try one setup at a time. First check a harmless everyday task, such as signing in to your course portal or opening a work video. Then check the boundary you chose. With a custom list, add an innocuous site for a short test. With a managed filter, use the provider’s own diagnostic if available. There is no need to visit explicit content to evaluate the controls.',
        'Repeat the check after closing the application and in the browser you use after work. Record what you had to do to change the rule, who could authorize it and whether the rule had an end time. A successful test of one address tells you about that configuration. It cannot certify every other site on the internet.',
      ],
    ],
  },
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
      off: 'With uninstall permission on an active plan, you can get a code from your Victory account and use it to remove the app. An account admin can take that permission away.',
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
      text: 'BlockSite lets you choose sites or keywords to block. Premium lets you protect settings with a password.',
      off: 'If you know the password, you can unlock the settings and change your block list. A password only a partner knows is harder to get around.',
      source: 'https://blocksite.co/',
    },
  ],
  faq: [
    { q: 'What is the best porn blocker?', a: 'For an adult managing their own Mac or Windows PC, nogoon is our pick for permanent blocking without an in-app switch. Cold Turkey suits timed sessions, and Canopy is our pick for filtering images within pages.' },
    { q: "Is there a porn blocker that I can't turn off or bypass myself?", a: 'No product in this comparison guarantees that someone with full administrator access can never bypass it. The permanent nogoon block has no off switch in the app, while Canopy can involve a partner in approving removal.' },
    { q: 'How did you rank the six blockers?', a: 'We compared the steps in each provider’s documentation for an adult managing their own computer and account. We weighted a wait or manual system changes more heavily than a password you know or a request you can approve yourself. A partner or network administrator can change the order.' },
    { q: 'Which blocker should I choose if I want a partner involved?', a: 'Consider Covenant Eyes if you want an ally to see activity reports. Choose Canopy if you want a partner to approve removal requests.' },
    { q: 'Which one is best for my kids?', a: 'Canopy offers parental controls and filtering within pages. CleanBrowsing can cover devices on your home Wi-Fi. We designed nogoon for adults who want to block sites on their own computer.' },
    { q: 'Are there free options?', a: 'CleanBrowsing offers free DNS filters and Cold Turkey Blocker has a free version. You can try nogoon for 72 hours without an account or subscription. Keeping the block permanently costs $9 once.' },
    { q: 'Is nogoon affiliated with the other blockers?', a: 'No. We make nogoon and publish this ranking ourselves. The other product names and trademarks belong to their respective owners.' },
    { q: 'Can I undo nogoon’s block?', a: 'The free block restores your settings after 72 hours. The permanent block stays on until someone manually changes the system settings. There’s no switch in the app.' },
    { q: 'Is this safe? What does the app actually do?', a: 'With your administrator approval, nogoon sets an adult-filtering DNS service and adds adult sites to your system’s hosts file. It reports installation outcomes to help us improve reliability. It does not collect your browsing history.' },
  ],
  sharedFaq: [],
};
