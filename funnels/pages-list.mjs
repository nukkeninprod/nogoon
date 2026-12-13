// Funnel pages built as a ranked list, in the home page's design.
//
// A list page answers a search with a numbered list and ends on the same
// 72-hour free trial and $9 checkout as the home page. The list counts down:
// each entry fails the page's one test a little less than the one before,
// and the last entry (nogoon) sits right above the install block.
//
// Rules for anything said about another product (same as pages-brands.mjs):
// only what its own website says, as read on FACTS_CHECKED; no prices, only
// the pricing model; name what it is better at; say nogoon is not affiliated.
import { FACTS_CHECKED } from './pages-brands.mjs';

export { FACTS_CHECKED };

export default [
  {
    slug: 'best-porn-blocker',
    label: 'Best porn blocker',
    title: '6 Best Porn Blockers, Ranked by How Hard They Are to Turn Off',
    description: 'Six porn blockers put through one test: how fast can you switch it off yourself? An extension, a DNS filter, three apps, and one with no off switch.',
    keywords: ['best porn blocker', 'best porn blockers', 'best porn blocker 2026', 'best porn blocking software', 'best porn blocker for pc', 'best porn blocker for mac'],
    navLabel: 'The ranking',
    h1: '6 best porn blockers',
    h1Highlight: 'ONE REAL TEST',
    subtitle: 'The test: at 1 a.m., how fast can you switch it off? Number one is right here, free for 72 hours.',

    list: {
      title: 'Six blockers,',
      titleHighlight: 'ONE QUESTION.',
      lead: 'Every blocker works on a good day. This ranking asks about the bad one: you, alone, wanting it gone. How many steps does that take?',
      offLabel: 'To switch it off',
      disclosure: 'nogoon is ours, so read this as our ranking. It uses that one question and nothing else, and each entry says what the other product is better at. What we say about them comes from their own websites, read in December 2026.',
      countdown: 'The long version, counting down',
      // Ordered from last place to first. The short version shows them reversed.
      items: [
        {
          name: 'BlockSite',
          kind: 'Browser extension',
          text: 'A productivity blocker for websites and apps. It blocks by site list, by keyword or by category, and adult content is one of the categories.',
          off: 'Its settings can be locked with a password, and you are the one who chooses it.',
          short: 'A password you chose yourself',
          best: 'keeping social media and news out of your work day, on your phone as well.',
          visual: 'password',
          more: { slug: 'blocksite-alternative', text: 'BlockSite or nogoon?' },
        },
        {
          name: 'CleanBrowsing',
          kind: 'DNS filter',
          text: 'Point your DNS at it and adult domains stop resolving, in every browser, with nothing to install. Its basic filters are free.',
          off: 'Open network settings and put the DNS back. CleanBrowsing’s own guide describes this, and recommends router and firewall rules to prevent it. Its Windows app adds a PIN, which you also choose.',
          short: 'Two fields in network settings',
          best: 'a whole home network, set once on the router. nogoon uses its adult filter as one of its own layers.',
          visual: 'dns',
          more: { slug: 'cleanbrowsing-alternative', text: 'CleanBrowsing or nogoon?' },
        },
        {
          name: 'Covenant Eyes',
          kind: 'Accountability app',
          text: 'Now sold as Victory. It takes periodic screenshots, flags explicit content and reports to an ally you invite. Porn blocking is offered alongside.',
          off: 'It works by being seen more than by a wall: the report reaches your ally after you looked. It needs that ally, and a paid plan.',
          short: 'It reports to an ally, after the fact',
          best: 'people who want another person involved, on their phone as well as their computer.',
          visual: 'report',
          more: { slug: 'covenant-eyes-alternative', text: 'Covenant Eyes or nogoon?' },
        },
        {
          name: 'Canopy',
          kind: 'Filtering app',
          text: 'It filters explicit images, video and text inside pages in real time, on phones and computers. It is made mainly for parents and billed by the year.',
          off: 'Removing it goes through a request, approved in the Canopy app or dashboard, or by an accountability partner if you set one.',
          short: 'A removal request, approved in its app or by a partner',
          best: 'families, and anyone with a partner willing to hold the approval.',
          visual: 'approval',
          more: { slug: 'canopy-alternative', text: 'Canopy or nogoon?' },
        },
        {
          name: 'Cold Turkey Blocker',
          kind: 'Lockable blocker app',
          text: 'A website and app blocker for Windows and macOS. You build the block list, then lock it with a timer, a schedule or a restart.',
          off: 'During a locked block it is almost impossible to stop, by its own description, and the uninstaller is blocked too. But the list is the one you wrote, and the lock ends when you set it to.',
          short: 'Almost impossible while locked, until the lock ends',
          best: 'blocking distractions in general. If your problem is also games and YouTube, start here.',
          visual: 'timer',
          more: { slug: 'cold-turkey-alternative', text: 'Cold Turkey or nogoon?' },
        },
        {
          us: true,
          name: 'nogoon',
          kind: 'One command, no app',
          text: 'One command sets a DNS filter, adds a hosts blocklist, forces SafeSearch, turns off the browsers’ encrypted-DNS shortcuts and locks the hosts file. Then it leaves: nothing stays installed.',
          off: 'There is no off switch, no password and no timer. Reversing the permanent block takes advanced terminal knowledge.',
          short: 'No off switch',
          best: 'one adult who wants porn gone from their own Mac or PC. It blocks adult sites and nothing else, and it does not cover phones.',
          visual: 'blocked',
        },
      ],
    },

    installTitle: 'Try number one free for 72 hours',
    faq: [
      { q: 'How did you rank them?', a: 'On one question: when you are the person who installed it, how hard is it to switch off in a weak moment? That is the only thing this ranking measures. Rank them on phone coverage, on price or on how many things they block and the order changes. nogoon is our product, so check our reasoning against each product’s own website.' },
      { q: 'Which one is best if I want a partner involved?', a: 'An accountability app. Covenant Eyes, Accountable2You and Ever Accountable are built around a person who sees what you do. You can run one next to nogoon: the block stops the page on your computer, the app keeps someone in the loop.' },
      { q: 'Which one is best for my kids?', a: 'A parental-control product such as Canopy, or CleanBrowsing set on your home router so every device is filtered. nogoon is made for an adult blocking porn on their own computer.' },
      { q: 'Is there a free porn blocker on this list?', a: 'CleanBrowsing’s basic filters are free, and Cold Turkey Blocker has a free version. nogoon is free for 72 hours and can be run again; keeping the block permanently costs $9, once.' },
      { q: 'Is nogoon affiliated with any of these products?', a: 'No. nogoon is independent, and each name on this page is a trademark of its owner. What this page says about them comes from their own websites as read in December 2026; check there for current details.' },
    ],
    sharedFaq: ['undo', 'safe', 'phone'],
    finalTitle: 'Pick the one you can’t turn off',
    finalText: 'The free trial reverts after 72 hours. The permanent version never does.\nOne payment. One command.',
    related: ['porn-blocker', 'free-porn-blocker', 'porn-blocker-for-mac', 'porn-blocker-for-windows', 'block-porn-from-yourself', 'accountability-app-alternative'],
  },
];
