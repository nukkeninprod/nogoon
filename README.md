# Nogoon

[Nogoon](https://nogoon.io/) is a free adult-site blocker for Mac and Windows. Both the 72-hour block and ongoing blocking are free.

[The NoGoon Method](https://nogoon.io/method) is the founder’s free guide to blocking porn across Mac, iPhone and home Wi-Fi for the long term. Start with a recovery plan, add filters, test the gaps and decide who can change the settings. Follow it on your own or with an AI assistant.

**Can I undo it?** An administrator can change the settings. A VPN can change DNS. Erasing an iPhone can remove local restrictions. A filter cannot catch every site or every post on a social network. Read the [recovery plan](https://nogoon.io/method/recovery) before changing any settings.

## Choose a starting point

| What you want to do | Where to start |
| --- | --- |
| Download the desktop app | [Mac and Windows](https://nogoon.io/) |
| Activate an older build that still asks for a license | [Free activation key](https://nogoon.io/free) |
| Review what the app changes | [Mac setup script](https://nogoon.io/source-mac) · [Windows setup script](https://nogoon.io/source-windows) |
| Follow the founder’s setup | [Mac](https://nogoon.io/method/mac) · [iPhone](https://nogoon.io/method/iphone) · [Home network](https://nogoon.io/method/home-network) |
| Separate everyday use from administrator access | [Choosing a trusted person](https://nogoon.io/method/trusted-person) |
| Check your setup without opening adult sites | [Tests](https://nogoon.io/method/testing) · [Limitations](https://nogoon.io/method/limitations) · [What the founder tried](https://nogoon.io/method/changelog) |

The desktop app configures CleanBrowsing DNS, local hosts entries and SafeSearch settings. The founder used ChatGPT Codex and Claude Code to work through his own Mac, iPhones and home network. His setup goes beyond the app. It includes a separate administrator account and a trusted person who holds the administrator password. The advanced walkthrough covers Mac and iPhone. The Windows app is available separately. There is no tested Android walkthrough.

## Use the guide with an AI assistant

Share [the complete guide in Markdown](https://nogoon.io/method.md) with an assistant. You can also use the [short index](https://nogoon.io/llms.txt) or [full text](https://nogoon.io/llms-full.txt). Each chapter has a stable web address and a Markdown version. For example, [Mac in Markdown](https://nogoon.io/method/mac.md) covers just the Mac steps.

> Help me follow The NoGoon Method on my devices. Ask what I use and who has administrator access. Start with a recovery plan. Explain each change, its risks and how I can undo it. Wait for me to confirm before moving to the next step. Keep passwords and recovery keys out of the conversation.

## Optional one-to-one help

The **only paid option** is a [60-minute video setup session with the founder](https://nogoon.io/session) for **$99 USD once**. The founder guides you through the same public method. You control your devices and keep your passwords private. There is no subscription.

The calendar displays available times in your time zone. You choose a time and complete payment through Stripe. After payment, you receive a meeting link and a calendar invitation. See [pricing](https://nogoon.io/pricing), [refunds](https://nogoon.io/terms.html#refunds) and [privacy](https://nogoon.io/privacy.html). For help with a booking, email [support@nogoon.io](mailto:support@nogoon.io).

## Maintaining this repository

Edit the method in `funnels/method-content.mjs` and the page generator in `funnels/method.mjs`. Update generated landing pages through their sources in `funnels/`. Rebuild and check the article links, analytics and booking behavior before publishing.

```sh
npm ci
node funnels/build.mjs
node funnels/links.mjs
npm run sitemap
node --test tests/*.test.js
node --test funnels/guides.test.mjs
node seo/check.mjs
```

Booking tests simulate payment and email delivery. Local and preview deployments do not take real bookings.
