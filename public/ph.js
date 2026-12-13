// PostHog on every page of the site: page views, clicks, and the events the
// pages already send to Google Analytics (product_view, download_click, ...).
// Loaded after the gtag block. The server side of the funnel (trial, checkout,
// purchase) is in lib/posthog.js.
(function () {
  // Project token: write-only and public by design.
  var KEY = 'phc_yCAEMDDSJUSfp38jZXNhy7CFXQRfXohPUzy3AvN6oQZq';

  // Official loader snippet, unchanged.
  !function(t,e){var o,n,p,r;e.__SV||(window.posthog=e,e._i=[],e.init=function(i,s,a){function g(t,e){var o=e.split(".");2==o.length&&(t=t[o[0]],e=o[1]),t[e]=function(){t.push([e].concat(Array.prototype.slice.call(arguments,0)))}}(p=t.createElement("script")).type="text/javascript",p.crossOrigin="anonymous",p.async=!0,p.src=s.api_host.replace(".i.posthog.com","-assets.i.posthog.com")+"/static/array.js",(r=t.getElementsByTagName("script")[0]).parentNode.insertBefore(p,r);var u=e;for(void 0!==a?u=e[a]=[]:a="posthog",u.people=u.people||[],Object.defineProperty(u,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(t){var e="posthog";return"posthog"!==a&&(e+="."+a),t||(e+=" (stub)"),e}}),Object.defineProperty(u.people,"toString",{configurable:!0,enumerable:!0,writable:!0,value:function(){return u.toString(1)+".people (stub)"}}),o="init capture register register_once register_for_session unregister unregister_for_session getFeatureFlag getFeatureFlagResult isFeatureEnabled reloadFeatureFlags updateEarlyAccessFeatureEnrollment getEarlyAccessFeatures on onFeatureFlags onSessionId getSurveys getActiveMatchingSurveys renderSurvey canRenderSurvey getNextSurveyStep identify setPersonProperties group resetGroups setPersonPropertiesForFlags resetPersonPropertiesForFlags setGroupPropertiesForFlags resetGroupPropertiesForFlags reset get_distinct_id getGroups get_session_id get_session_replay_url alias set_config startSessionRecording stopSessionRecording sessionRecordingStarted captureException loadToolbar get_property getSessionProperty createPersonProfile opt_in_capturing opt_out_capturing has_opted_in_capturing has_opted_out_capturing clear_opt_in_out_capturing debug".split(" "),n=0;n<o.length;n++)g(u,o[n]);e._i.push([i,s,a])},e.__SV=1)}(document,window.posthog||[]);

  // Tells the server which visitor is on this connection, so the trial and
  // the purchase made from the desktop app land on the same person.
  function linkVisitor(ph) {
    try {
      var id = ph.get_distinct_id();
      if (!id || sessionStorage.getItem('ng_ph_linked') === id) return;
      fetch('/api/visitor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: id }),
        keepalive: true
      }).then(function (r) {
        if (r.ok) sessionStorage.setItem('ng_ph_linked', id);
      }).catch(function () { /* best effort */ });
    } catch (e) { /* ignore */ }
  }

  // Ad blockers drop any request whose path looks like PostHog's capture
  // endpoint (/i/v0/e/, /e/), even on our own domain. Events go to /relay/in/
  // instead, which vercel.json rewrites to that endpoint. If PostHog renames
  // the property, events fall back to the standard path.
  function onLoaded(ph) {
    try {
      Object.defineProperty(ph, 'analyticsDefaultEndpoint', {
        configurable: true,
        get: function () { return '/in/'; },
        set: function () { /* keep ours when the remote config arrives */ }
      });
    } catch (e) { /* ignore */ }
    linkVisitor(ph);
  }

  posthog.init(KEY, {
    // Same-origin path, rewritten to PostHog in vercel.json.
    api_host: '/relay',
    ui_host: 'https://us.posthog.com',
    defaults: '2026-08-30',
    person_profiles: 'always',
    disable_session_recording: true,
    loaded: onLoaded
  });

  // Mirror the Google Analytics events into PostHog, so each page keeps one
  // track() call. "purchase" is left out: the Stripe webhook reports it.
  var SKIP = { conversion: 1, page_view: 1, purchase: 1 };
  function mirror(args) {
    if (!args || args[0] !== 'event' || typeof args[1] !== 'string' || SKIP[args[1]]) return;
    var props = {};
    var src = args[2] || {};
    for (var k in src) {
      if (Object.prototype.hasOwnProperty.call(src, k) && k !== 'send_to' && typeof src[k] !== 'function') props[k] = src[k];
    }
    posthog.capture(args[1], props);
  }
  try {
    // Events sent before this file ran.
    (window.dataLayer || []).forEach(function (entry) {
      try { mirror(entry); } catch (e) { /* ignore */ }
    });
    var original = window.gtag;
    if (typeof original === 'function') {
      window.gtag = function () {
        try { mirror(arguments); } catch (e) { /* ignore */ }
        return original.apply(this, arguments);
      };
    }
  } catch (e) { /* ignore */ }
})();
