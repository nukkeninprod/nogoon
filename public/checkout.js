(() => {
  const find = (selector) => document.querySelector(selector);
  const pay = find('#form button');
  const recover = find('#recover');
  const message = find('#error');
  const status = find('#status');
  let token = history.state?.order;
  let busy = false;
  let failed = false;
  let label = 'Pay';

  async function post(url, body) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify(body),
    });
    if (!response.ok) throw new Error(response.status === 410 ? 'expired' : 'unavailable');
    return response.json();
  }

  function go(url) {
    const next = new URL(url, location.origin);
    if (
      next.origin !== 'https://checkout.stripe.com' &&
      !(next.origin === location.origin && next.pathname === '/success')
    ) {
      throw new Error('Invalid redirect');
    }
    location.replace(next.href);
  }

  async function order(hosted = false) {
    if (!token) {
      // Direct visits have no desktop handoff. The server owns product and price.
      const start = await post('/api/checkout?app=1&json=1' + (hosted ? '&hosted=1' : ''), {});
      const next = new URL(start.url);
      if (next.origin === 'https://checkout.stripe.com') return start;
      if (next.origin !== location.origin || !next.hash) throw new Error('Invalid checkout link');
      token = next.hash.slice(1);
      history.replaceState({ order: token }, '', location.pathname);
    }
    return post('/api/checkout?resume=1', { token, hosted });
  }

  function failure(error) {
    if (failed || busy) return;
    failed = true;
    find('#elements').hidden = true;
    const expired = error?.message === 'expired';
    status.hidden = false;
    status.textContent = expired
      ? 'This checkout link has expired. Return to Nogoon for a new one.'
      : 'The payment form couldn’t load. You can continue securely on Stripe.';
    recover.hidden = expired;
    track('checkout_load_error', { reason: expired ? 'expired' : 'unavailable' });
  }

  recover.addEventListener('click', async () => {
    recover.disabled = true;
    window.ngWebEvent?.('checkout_recovery', { step: 'requested' });
    try {
      const result = await order(true);
      go(result.url);
    } catch {
      window.ngWebEvent?.('checkout_recovery', { step: 'failed' });
      recover.hidden = true;
      status.textContent = 'Please reopen checkout from the app or contact support@nogoon.io.';
    }
  });

  function render(session) {
    const amount = session.total.total.amount;
    find('#price').textContent = amount;
    find('#total').textContent = amount + ' ' + session.currency.toUpperCase();
    label = 'Pay ' + amount;
    if (!busy) pay.textContent = label;
  }

  async function start() {
    const timer = setTimeout(failure, 18000);
    const data = await order();
    if (data.url) {
      clearTimeout(timer);
      if (new URL(data.url, location.origin).origin === 'https://checkout.stripe.com') {
        window.ngWebEvent?.('checkout_hosted_redirect');
      }
      return go(data.url);
    }
    if (!window.Stripe) {
      await new Promise((resolve, reject) => {
        const sdk = find('script[src^="https://js.stripe.com/"]');
        sdk.addEventListener('load', resolve, { once: true });
        sdk.addEventListener('error', reject, { once: true });
      });
    }
    if (failed) return;
    const checkout = window.Stripe(data.publishableKey).initCheckoutElementsSdk({
      clientSecret: data.clientSecret,
      adaptivePricing: { allowed: true },
      elementsOptions: {
        appearance: {
          theme: 'stripe',
          variables: {
            colorPrimary: '#125bea',
            colorText: '#101933',
            colorDanger: '#a62339',
            fontFamily: 'system-ui, sans-serif',
            borderRadius: '12px',
            spacingUnit: '4px',
          },
        },
      },
    });
    const result = await checkout.loadActions();
    if (result.type !== 'success') throw new Error('Stripe unavailable');
    if (failed) return;
    const { actions } = result;
    const session = actions.getSession();
    render(session);
    checkout.on('change', render);
    if (session.currencyOptions?.length > 1) {
      checkout.createCurrencySelectorElement().mount('#currency');
    }

    async function confirm(event) {
      if (busy || failed) return;
      busy = pay.disabled = true;
      pay.textContent = 'Processing…';
      message.textContent = '';
      track('checkout_submit', { method: event ? 'express' : 'form' });
      try {
        const response = await actions.confirm(event ? { expressCheckoutConfirmEvent: event } : {});
        if (response.type === 'success') {
          go('/success?session_id=' + encodeURIComponent(session.id) + '&source=app');
          return;
        }
        message.textContent = response.error.message || 'Check your payment details and try again.';
      } catch {
        message.textContent =
          'Couldn’t confirm the payment. Check your connection and refresh for the latest status.';
      }
      track('checkout_payment_error', { method: event ? 'express' : 'form' });
      busy = pay.disabled = false;
      pay.textContent = label;
    }

    find('#form').addEventListener('submit', (event) => {
      event.preventDefault();
      if (!pay.disabled) confirm();
    });
    const wallet = checkout.createExpressCheckoutElement({
      buttonHeight: 48,
      layout: { maxColumns: 3, maxRows: 1 },
      // Desktop browsers outside Safari require this opt-in. Keep Apple Pay out of overflow.
      paymentMethods: { applePay: 'always' },
      paymentMethodOrder: ['apple_pay'],
    });
    wallet.on('ready', (event) => {
      find('#divider').hidden = !event.availablePaymentMethods;
    });
    wallet.on('confirm', confirm);
    wallet.mount('#express');
    const contact = checkout.createContactDetailsElement();
    const payment = checkout.createPaymentElement({ layout: 'accordion' });
    let ready = 0;
    for (const [element, target] of [
      [contact, '#contact'],
      [payment, '#payment'],
    ]) {
      element.on('loaderror', failure);
      element.once('ready', () => {
        if (++ready !== 2 || failed) return;
        clearTimeout(timer);
        status.hidden = true;
        find('.summary').hidden = pay.hidden = pay.disabled = false;
        track('checkout_ready', { currency: session.currency });
        // The server owns checkout_started. This is the first usable Stripe
        // form per order, including a refresh of the same history entry.
        if (!history.state?.beganCheckout && window.ngWebEvent) {
          window.ngWebEvent('begin_checkout', {
            items: [{ item_id: 'nogoon_permanent', item_name: 'nogoon permanent block', quantity: 1 }]
          });
          try { history.replaceState({ ...history.state, beganCheckout: true }, ''); }
          catch { /* Optional deduplication must not block payment. */ }
        }
      });
      element.mount(target);
    }
  }
  start().catch(failure);
})();
