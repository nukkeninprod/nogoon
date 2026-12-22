# The NoGoon Method · iPhone

An administrator can undo a computer block. A VPN can change DNS. Erasing an iPhone can remove local restrictions. No filter catches everything.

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

[Full guide](https://nogoon.io/method.md) · [Recovery](https://nogoon.io/method/recovery.md)
