# The Nogoon method · Testing

An administrator can undo a computer block. A VPN can change DNS. Erasing an iPhone can remove local restrictions. No filter catches everything.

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

[Full guide](https://nogoon.io/method.md) · [Recovery](https://nogoon.io/method/recovery.md)
