// Adapted from the draft in #9. Each rank compares a specific desktop setup.
// Link first-party documentation for removal rules. Recheck it before changing
// the review date. Keep the countdown, summary and structured data in sync.
export default {
  slug: 'best-porn-blocker',
  label: 'Best porn blocker',
  related: ['porn-blocker-without-subscription', 'porn-blocker-you-cant-turn-off'],
  title: '6 Porn Blockers Compared by How Easy It Is to Change a Rule',
  description: 'Compare six desktop porn blockers by timing, removal controls and privacy. See which free options fit a Mac or Windows PC and when to involve a partner.',
  keywords: ['best porn blocker', 'best porn blockers', 'best porn blocker for pc', 'best porn blocker for mac'],
  subtitle: 'Use Nogoon for a free ongoing desktop filter, Cold Turkey for timed sessions or Canopy for filtering images within a page. An administrator can still change computer settings.',
  guide: {
    heading: 'Six desktop setups and who controls them',
    intro: 'We publish Nogoon and put together this ranking. We compared the providers’ instructions for an adult who owns the computer, manages the account and has no partner holding a password. The ranking reflects the effort involved in changing a rule. We did not measure how many sites each service catches.',
    sections: [
      [
        'What happens in the next five minutes?',
        'Imagine you have a deadline tomorrow. You open your browser at midnight and decide you want five minutes off the block. The most useful question is what you can do from that chair, with the permissions you already have. Enter a familiar password? Ask another person? Wait until morning? Those choices feel very different when you actually want access.',
        'Start with the last blocker you stopped using. If a password you know made it too easy to change the rule, a timer could help. If you kept forgetting to restart a daily timer, Nogoon’s free ongoing option removes that recurring task.',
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
      id: 'nogoon', name: 'nogoon', kind: 'Ongoing filter', short: 'System settings',
      best: 'Filtering adult domains on your Mac or Windows PC without asking a partner to manage a password.',
      text: 'The free desktop app sets up DNS filtering, a local domain list and SafeSearch. Closing the app leaves the settings in place.',
      off: 'Choose 72 hours or ongoing use for free. Ongoing mode has no in-app pause or automatic expiry. An administrator can change the settings.',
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
    { q: 'What is the best porn blocker?', a: 'Consider Nogoon for free ongoing filtering on your own Mac or Windows PC. Cold Turkey fits timed sessions, and Canopy is worth considering for images inside pages.' },
    { q: 'Is there a porn blocker that I can\'t turn off or bypass myself?', a: 'No option here can promise that to someone with full administrator access. Nogoon has no in-app pause button. Canopy lets you involve a partner in approving removal.' },
    { q: 'How did you rank the six blockers?', a: 'We compared the steps in each provider’s documentation for an adult managing their own computer and account. We weighted a wait or manual system changes more heavily than a password you know or a request you can approve yourself. A partner or network administrator can change the order.' },
    { q: 'Which blocker should I choose if I want a partner involved?', a: 'Consider Covenant Eyes if you want an ally to see activity reports. Choose Canopy if you want a partner to approve removal requests.' },
    { q: 'Which one is best for my kids?', a: 'Canopy offers parental controls and filtering within pages. CleanBrowsing can cover devices on your home Wi-Fi. We designed Nogoon for adults who want to block sites on their own computer.' },
    { q: 'Which options are free?', a: 'CleanBrowsing offers free DNS filters and Cold Turkey has a free version. Nogoon’s method and software are free, including the ongoing block. For $99, you can book an optional 60-minute video call with the founder for 1:1 help applying the same free method.' },
    { q: 'Is Nogoon affiliated with the other blockers?', a: 'No. We make Nogoon and publish this ranking ourselves. The other product names and trademarks belong to their respective owners.' },
    { q: 'Can I undo Nogoon’s block?', a: 'Yes. The temporary mode ends after 72 hours. An administrator can change the ongoing setup manually. Deleting the desktop app alone leaves those settings in place.' },
    { q: 'What does the app change?', a: 'After administrator approval, the app configures an adult DNS filter, a local list of domains and SafeSearch. It reports installation outcomes without collecting browsing history. The selected DNS provider still handles domain lookups.' },
  ],
  sharedFaq: [],
};
