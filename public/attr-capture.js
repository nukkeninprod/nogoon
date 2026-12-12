// Attribution capture for landing pages that do not inline it.
// Posts UTMs / ad click IDs / referrer to /api/attr once per tab session
// (and again whenever the URL carries a new ad click ID). /api/attr stores
// them in a first-party cookie and by IP, and /api/checkout attaches them to
// the Stripe session so a purchase can be reported to the ad platform.
(function captureAttribution() {
  try {
    var qs = new URLSearchParams(window.location.search);
    var hasAdClick = qs.get('gclid') || qs.get('gbraid') || qs.get('wbraid');
    if (sessionStorage.getItem('nogoon_attr_sent') && !hasAdClick) return;
    var payload = {
      utm_source:   qs.get('utm_source')   || '',
      utm_medium:   qs.get('utm_medium')   || '',
      utm_campaign: qs.get('utm_campaign') || '',
      utm_content:  qs.get('utm_content')  || '',
      utm_term:     qs.get('utm_term')     || '',
      gclid:        qs.get('gclid')        || '',
      gbraid:       qs.get('gbraid')       || '',
      wbraid:       qs.get('wbraid')       || '',
      fbclid:       qs.get('fbclid')       || '',
      rdt_cid:      qs.get('rdt_cid')      || '',
      ttclid:       qs.get('ttclid')       || '',
      referrer:     document.referrer      || '',
      landing_path: window.location.pathname || '/'
    };
    var hasSignal = payload.utm_source || hasAdClick || payload.fbclid ||
                    payload.rdt_cid || payload.ttclid || payload.referrer;
    if (!hasSignal) {
      sessionStorage.setItem('nogoon_attr_sent', '1');
      return;
    }
    fetch('/api/attr', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true
    }).then(function () {
      sessionStorage.setItem('nogoon_attr_sent', '1');
    }).catch(function () { /* attribution is best-effort */ });
  } catch (e) { /* ignore */ }
})();
