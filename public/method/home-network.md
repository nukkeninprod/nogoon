# The Nogoon method · Home Wi-Fi

An administrator can undo a computer block. A VPN can change DNS. Erasing an iPhone can remove local restrictions. No filter catches everything.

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

[Full guide](https://nogoon.io/method.md) · [Recovery](https://nogoon.io/method/recovery.md)
