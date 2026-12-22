# The NoGoon Method · Mac

An administrator can undo a computer block. A VPN can change DNS. Erasing an iPhone can remove local restrictions. No filter catches everything.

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

[Full guide](https://nogoon.io/method.md) · [Recovery](https://nogoon.io/method/recovery.md)
