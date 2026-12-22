# The NoGoon Method

https://nogoon.io/method

A free, step-by-step guide to blocking porn across your Mac, iPhone and home Wi-Fi for the long term.

- One computer: [free Mac or Windows app](https://nogoon.io/). Choose 72 hours or ongoing blocking. Both are free. [Free activation key for older apps](https://nogoon.io/free).
- Across devices: follow the steps below. Start with recovery. Choose the chapters for your own devices, test the gaps and decide whether to involve someone you trust. The founder’s advanced walkthrough covers Mac and iPhone. No tested Android or advanced Windows walkthrough.

## Why I put this together

I could turn off the filter on my Mac in seconds. And even when I left it on, I still had my phone. I used ChatGPT Codex and Claude Code to work through my Mac, two iPhones and home Wi-Fi. What made the biggest difference was using a standard account every day and asking someone I trust to keep the separate admin password.

An administrator can undo a computer block. A VPN can change DNS. Erasing an iPhone can remove local restrictions. No filter catches everything.

## Plan your way back

https://nogoon.io/method/recovery

I wrote down how to get back into my devices before I made access harder. A backup I could not open would be no help.

**Recovery first.** If a change goes wrong, stop at the last working step. Use the independent admin or recovery path you tested. Keep your only working account and your backup intact.

1. **Keep a record.** Use only devices you own and control. Record your original DNS, browser policies, network settings and account roles privately. Save a copy of the original hosts file. Record changes in order, including who can undo each one.

2. **Test access first.** Open a second admin session on the Mac and confirm you can unlock settings. Keep disk recovery keys and two-factor recovery methods somewhere accessible even if you lose your phone. Never paste secrets into a chat.

3. **Protect the phone.** Before supervision, create an encrypted local backup in Finder. Check its date and encryption indicator, preserve the password separately and independently export photos, files and authenticator recovery codes. Check eSIM recovery with your carrier. Verify you can retrieve a sample file. A backup listing alone does not prove a restore.

4. **Undo one layer at a time.** On Mac or Windows use your administrator to restore only the settings changed during setup. Remove the Nogoon rules from your hosts file and browser policies, restore the previous DNS for each adapter and check for a scheduled reset. Preserve unrelated rules. Check managed settings with your administrator.

5. **Restore the phone or router.** On iPhone return the Wi-Fi network to its old DNS, or remove a removable profile under Settings → General → VPN & Device Management. A supervised restriction may need the original supervising Mac or an erase and restore. For the router, put back the saved DNS and reconnect one device first.

**Check.** Confirm you can sign in without the daily account, reach support and retrieve files. If you cannot, stop here.

Reference · [Apple · Encrypted backups](https://support.apple.com/en-us/108353)

## Set up your Mac

https://nogoon.io/method/mac

I started with filtered DNS. Browser extensions and proxy sites still opened other routes. I narrowed those down before changing my everyday account.

**Recovery first.** Keep a working administrator and a backup of the original settings. As that administrator, remove only the rules you added, restore each previous DNS value and test again. Do this before removing any admin rights.

1. **Start with one network.** In System Settings → Network choose your active connection and open Details → DNS. Save its existing values. Choose one family DNS provider. I used CleanBrowsing Adult Filter on Mac. Use its current IPv4 and IPv6 values. Or use the free Nogoon app to apply DNS and a local list together. [Get the free desktop app](https://nogoon.io/)

2. **Check the local list.** The app adds entries to /etc/hosts. Compare it with your saved copy. An exact hostname entry is narrow. It does not cover every subdomain. The timed option restores settings after 72 hours. The ongoing option has no timer and can be reversed by an administrator. Both are free.

3. **Check each browser.** In Chrome, Brave and Firefox check whether secure DNS overrides the system resolver. Test a private window too. I used managed URL rules for known proxy sites. Review the active lists in chrome://policy, brave://policy or about:policies. Keep work and sign-in sites working.

4. **Limit extensions deliberately.** I used an allowlist for Chrome and Firefox. Inventory password managers, accessibility and work extensions first. Preserve their exact IDs and test before limiting new installations. My Chrome list had 14 exceptions in December 2026. A managed list alone does not prove every store install is blocked.

5. **Decide who can make changes.** Standalone VPN apps can still work. I tested specific app rules separately. I also used a timed reset after an approved pause. Only after testing did I change my daily account to Standard. Follow the trusted-person chapter if you choose that arrangement.

**Check.** Reconnect, then restart. Check the provider test, private windows, a work sign-in and a video call. Try changing a protected setting from the standard account and cancel at the password prompt.

Reference · [CleanBrowsing · DNS filters](https://cleanbrowsing.org/filters/)

## Set up your iPhone

https://nogoon.io/method/iphone

On two iPhones I tested Wi-Fi and mobile data separately. Restricting adult sites alone still left search thumbnails and some apps. I added layers only after each test.

**Recovery first.** Start with a removable setting. A supervised profile may require the supervising Mac or erasing the phone to remove. A full restore is not guaranteed. Stop before supervision if recovery is uncertain.

1. **Try Wi-Fi first.** In Settings → Wi-Fi tap the information button next to your network. Record Configure DNS. Choose Manual and enter the adult and malware filter from Cloudflare for Families, 1.1.1.3 and 1.0.0.3. Test, then return to the original setting to check recovery. This covers that network only.

2. **Check mobile data.** For device-wide DNS I used a DNS configuration profile. Review the provider, DNS payload and removability before installing. Only use a profile from a source you trust. Test on Wi-Fi, then switch Wi-Fi off and test again. Check both IPv4 and IPv6. [View the removable iPhone profile](https://nogoon.io/ios)

3. **Add Apple’s filter.** Under Screen Time → Content & Privacy Restrictions look for Web Content and choose Limit Adult Websites. The labels depend on the iOS version. Turn on strict SafeSearch in each search engine you use. Test image search with a neutral query and check the setting itself.

4. **Consider supervision separately.** I used Apple Configurator on a Mac for my own phones. Preparing a device for supervision can erase it. Read the recovery chapter first. Check Apple Account access, independent backups and cellular recovery. Follow Apple’s current Prepare guide for a device you own. Preserve the supervising identity and keep access to the Mac.

5. **Review additional profiles.** On supervised devices I applied managed DNS and web content settings, limited VPN changes and restricted selected apps. I tested removable versions before locking a profile. My list targeted 114 app identifiers and a separate filter contained 16,289 names. These historical lists change and I did not verify every entry.

**Check.** Test Wi-Fi and cellular again after restarting. Check normal websites, banking and calls. Confirm who can remove each profile before relying on it.

Reference · [Apple · Prepare an iPhone in Configurator](https://support.apple.com/guide/apple-configurator-mac/prepare-an-iphone-ipad-or-apple-tv-manually-cad99bc2a859/mac)

## Cover your home Wi-Fi

https://nogoon.io/method/home-network

My router only accepted DNS server addresses. I kept its settings separate from my phone profiles and used NextDNS for the home network.

**Recovery first.** Save the existing router DNS and access instructions locally. Restore those addresses or automatic DNS, reconnect and retest. Never reset a shared router as a first step.

1. **Agree on the scope.** Changing router DNS can affect everyone on the network. Get their agreement first. Start on one device when you cannot isolate the test.

2. **Configure the resolver.** Choose the adult category in your DNS provider. In the router’s Internet or DHCP settings, record the previous servers. Enter the provider’s current addresses for the router. For NextDNS with plain IPv4, check that your public IP is linked to your configuration. Review IPv6 separately.

3. **Reconnect one client.** Reconnect to Wi-Fi to refresh the settings. Check the provider’s status and test page. Repeat on a second device. A browser, VPN or app with its own resolver may use a different path.

4. **Check after changes.** Test again after an IP change or restart. My October 2026 list had 18,211 active entries. I sampled 361 checks. That sample cannot establish coverage of every site or device.

**Check.** Compare home Wi-Fi and mobile data. An existing connection can keep working after a DNS rule changes. Check a fresh connection.

Reference · [Cloudflare · Family DNS](https://developers.cloudflare.com/1.1.1.1/setup/)

## Choose who holds the key

https://nogoon.io/method/trusted-person

I chose relatives who understood why I wanted a pause before I could change a setting. I can ask for access when I want it. The delay gives me time to decide.

**Recovery first.** Agree in advance how to get the password back immediately, including emergencies. With your working administrator, restore the daily account to Administrator and rotate the password privately. Keep independent recovery access throughout.

1. **Decide together.** Choose someone you trust and who agrees freely. Decide how to reach them, a backup contact and when the arrangement ends. If access could be used to pressure you or the person is unavailable, skip this part. [Plan independent recovery](https://nogoon.io/method/recovery)

2. **Separate admin from everyday use.** On a personal Mac open System Settings → Users & Groups. Add a separate administrator. Sign in to it and confirm it can unlock settings and that you can restart the Mac. Confirm disk recovery works independently. Never demote your only administrator.

3. **Switch only when ready.** From the working admin account change the everyday account to Standard. Check it can still run the apps you need. Confirm a protected change asks for admin approval. Keep the new administrator separate from your email, Apple Account and primary login.

4. **Agree on a return path.** I arranged for a trusted person to hold a long, unique password for that separate account. I avoided leaving a copy in everyday messages. Prefer a secure handoff, rotate it after use and test emergency access. Never share passwords with Nogoon, a guide or an AI.

**Check.** Ask for a practice handoff while you still have access. Verify you can make an update and return to normal use. Skip the arrangement if recovery is uncertain.

Reference · [Apple · Mac user accounts](https://support.apple.com/guide/mac-help/add-a-user-or-group-mchl3e281fc9/mac)

## Test without opening adult sites

https://nogoon.io/method/testing

I kept a small record of the checks I actually ran. A successful DNS lookup test told me little about a mobile app or a different browser.

**Recovery first.** When a test fails, reverse the most recent setting and repeat the same test. Restore normal network access before adding another layer.

1. **Check a harmless test page.** For Cloudflare’s adult-content family resolver use its synthetic test at https://nudity.testcategory.com. Follow the provider’s expected result. For a different resolver use its own diagnostic. A connection error alone is inconclusive.

2. **Compare routes.** Repeat in a new tab, a private window and another browser. On a phone try both Wi-Fi and cellular. Check the actual DNS resolver after changing network or VPN settings.

3. **Verify daily essentials.** Open a work sign-in, a video call and a normal search. Confirm your password manager, software updates and recovery tools still work. Restart, then repeat.

4. **Record only what matters.** Keep a private note with the date, device, setting, expected result and outcome. Leave out browsing history, passwords, account IDs and personal screenshots.

**Check.** Mark each check as worked, missed or untested. A missed check is a reason to investigate that route, never to assume the whole setup works.

Reference · [Cloudflare · Testing and DNS setup](https://developers.cloudflare.com/1.1.1.1/setup/)

## What can still get through

https://nogoon.io/method/limitations

I found that the same tool that helped me configure a filter could explain how to remove it. That is why I changed who could approve admin changes.

**Recovery first.** You can keep the simple filter and skip the advanced layers. Remove one change at a time using your saved settings and the recovery guide.

1. **Computer access.** An administrator can reverse DNS, hosts and browser policies. Reinstalling an operating system can undo local changes. A standard account makes some changes harder.

2. **Apps and content.** A VPN, an app using a separate resolver, browser extensions or mobile data can bypass a filter. A DNS filter sees domains. It cannot reliably separate individual images, posts or videos on the same site.

3. **Device coverage.** The free app runs on Mac and Windows. The advanced personal walkthrough covers Mac and iPhone. I have not validated an equivalent advanced setup on Windows or Android. iPhone supervision needs a Mac for this route.

4. **Costs and privacy.** The full Nogoon guide and app are free. Third-party providers can have their own prices and policies. A DNS provider handles the domain requests sent to it. Review its terms. The optional session is technical help and does not provide therapy.

**Check.** List your devices, networks and browsers. Mark anything you have not tested as uncovered.

## What I actually tested

https://nogoon.io/method/changelog

These are snapshots from my own devices. They measure different things and should never be added together as a coverage claim.

**Recovery first.** Keep your last known working configuration. Historical lists and counts are not installation instructions.

1. **6 October 2026 · Home.** 18,211 active entries in a home filter and 361 sample checks. Devices using a different resolver were outside that test.

2. **17–18 November 2026 · Mac.** Two recorded app decisions for one VPN and 45 proxy names listed in browser or host rules. Two name lookups were checked. No universal VPN test.

3. **15 December 2026 · Browsers.** 14 Chrome extension exceptions were listed. A policy entry cannot prove every store install was tested.

4. **December 2026 · iPhone.** Two phones, a list of 16,289 DNS names and a separate profile targeting 114 app identifiers. No claim that all items were blocked in every app.

**Check.** Use today’s tests on your own device. A past count cannot tell you whether your settings work now.


## Optional personal guidance

The desktop app and The NoGoon Method are free. The only paid option is a 60-minute, one-to-one video session with the founder for $99 USD, paid once. You follow this same guide together. You operate your own device. Nogoon never holds your password. [See availability](https://nogoon.io/session)
