// Read Stripe's private return fragment before any analytics or outbound requests.
(() => {
  const match = /^#(booking|cancelled)=([a-f0-9]{64})$/.exec(location.hash);
  if (!match) return;
  history.replaceState(null, '', location.pathname);
  document.addEventListener('DOMContentLoaded', () => {
    window.showBooking?.(match[2], match[1] === 'cancelled');
  }, { once: true });
  document.documentElement.dataset.returning = 'true';
})();
