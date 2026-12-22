(() => {
  for (const button of document.querySelectorAll('[data-copy]')) {
    const label = button.textContent;
    button.addEventListener('click', async () => {
      const prompt = button.dataset.copy === 'prompt';
      const share = button.closest('.share');
      const text = prompt ? button.parentElement.querySelector('p').textContent : button.dataset.copy;
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = 'Copied ✓';
        track(share ? 'method_link_copy' : prompt ? 'method_prompt_copy' : 'free_key_copy');
      } catch {
        const node = button.parentElement.querySelector(share ? 'span' : prompt ? 'p' : 'code');
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = 'Select & copy';
      }
      setTimeout(() => { button.textContent = label; }, 2200);
    });
  }
  for (const link of document.querySelectorAll('main a[href="/session"], .providers a, main a[href$=".md"]')) {
    link.addEventListener('click', () => track(link.pathname === '/session' ? 'session_click' :
      link.hostname === location.hostname ? 'method_text' : 'method_ai_open', { provider: link.hostname }));
  }
  if (!document.getElementById('calendar')) return;
  const byId = id => document.getElementById(id);
  const local = (iso, options) => new Date(iso).toLocaleString('en-GB',options);
  const day = iso => local(iso,{ dateStyle:'short' });
  const hour = iso => local(iso,{ hour:'2-digit', minute:'2-digit' });
  const full = iso => local(iso,{dateStyle:'full', timeStyle:'short'});
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const schedule = byId('schedule'), pay = byId('pay'), status = byId('status');
  let groups, dates, current = 0, selected, busy = false;

  async function api(data) {
    const res = await fetch('/api/booking', {cache:'no-store', signal: AbortSignal.timeout(18000),
      ...(data && { method:'POST', headers:{ 'Content-Type':'application/json' }, body: JSON.stringify(data) })});
    if (!res.ok) throw new Error(String(res.status));
    return res.json();
  }
  function button(label, fn, pressed) {
    const b = document.createElement('button');
    b.type = 'button';
    b.textContent = label;
    b.setAttribute('aria-pressed',String(pressed));
    b.onclick = () => { if (!busy) fn(b); };
    return b;
  }
  function chooseDay(i, focus) {
    current = i;
    const start = Math.floor(i/7)*7;
    const visible = dates.slice(start,start+7);
    selected = null;
    pay.disabled = true;
    byId('summary').textContent = 'Select a start time.';
    byId('prev').disabled = start === 0;
    byId('next').disabled = start+7 >= dates.length;
    const slots = groups.get(dates[current]);
    byId('month').textContent = local(slots[0],{month:'long',year:'numeric'});
    byId('days').replaceChildren(...visible.map((key,j) => {
      const iso = groups.get(key)[0];
      const b = button(local(iso,{weekday:'short'}), () => chooseDay(start+j,true), start+j === i);
      b.setAttribute('aria-label',local(iso,{dateStyle:'full'}));
      const d = document.createElement('b');
      d.textContent = new Date(iso).getDate();
      b.append(d);
      if (start+j === i && focus) requestAnimationFrame(()=>b.focus({preventScroll:true}));
      return b;
    }));
    byId('times').replaceChildren(...slots.map(iso => {
      // Repeated hours on a daylight-saving transition need a zone label.
      const duplicate = slots.some(s => s !== iso && hour(s) === hour(iso));
      const label = duplicate ? local(iso,{hour:'2-digit',minute:'2-digit',timeZoneName:'shortOffset'}) : hour(iso);
      return button(label, b => {
        byId('times').querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed','false');
        b.setAttribute('aria-pressed','true');
        selected = iso;
        pay.disabled = false;
        byId('summary').textContent = full(iso)+' · 60 min';
        status.textContent = '';
        track('session_time_select');
      }, false);
    }));
    byId('times').scrollTop = 0;
  }
  byId('prev').onclick = () => { if (!busy) chooseDay(Math.floor(current/7)*7-7); };
  byId('next').onclick = () => { if (!busy) chooseDay(Math.floor(current/7)*7+7); };
  function retry(fn) {
    const action = button('Try again',()=>{action.remove();fn();},false);
    action.removeAttribute('aria-pressed');
    byId('result').replaceChildren(action);
  }
  async function load(message = '') {
    schedule.hidden = true;
    status.textContent = 'Loading available times…';
    try {
      const data = await api();
      if (data.amount !== 9900 || data.currency !== 'usd' || data.durationMinutes !== 60) throw new Error('offer');
      groups = new Map();
      for (const slot of data.slots) {
        const key = day(slot);
        if (!groups.has(key)) groups.set(key,[]);
        groups.get(key).push(slot);
      }
      dates = [...groups.keys()];
      status.textContent = message;
      if (!dates.length) {
        status.textContent = 'No times available right now. Contact support for a new time.';
        return;
      }
      byId('zone').textContent = '60 minutes · '+zone.replaceAll('_',' ');
      schedule.hidden = false;
      chooseDay(0);
    } catch {
      status.textContent = 'We couldn’t load the calendar. Please retry or email us.';
      retry(load);
    }
  }
  pay.onclick = async () => {
    if (!selected || busy) return;
    busy = true;
    pay.disabled = true;
    status.textContent = 'Opening Stripe…';
    try {
      const {url} = await api({slot:selected});
      if (new URL(url).origin !== 'https://checkout.stripe.com') throw new Error('redirect');
      track('begin_checkout',{currency:'USD',value:99,product:'setup_session'});
      location.assign(url);
    } catch (e) {
      busy = false;
      await load(e.message === '409' ? 'That time was just taken. Choose a new time.' :
        e.message === '429' ? 'Too many checkout attempts. Retry in 30 minutes or email support.' :
        'Couldn’t open checkout. Refresh or contact support before trying again.');
    }
  };
  window.addEventListener('pageshow', event => { if (event.persisted && busy) { busy = false; load(); } });
  window.showBooking = async function show(token, cancel, attempt = 0) {
    const heading = byId('heading');
    heading.textContent = cancel ? 'Checking checkout…' : 'Checking payment…';
    schedule.hidden = true;
    status.textContent = '';
    try {
      const data = await api(cancel ? {cancel:token} : {token});
      if (data.status === 'expired') {
        heading.textContent = 'Choose a time';
        return load(cancel ? 'Checkout cancelled. Choose a new time below.' : 'This reservation expired.');
      }
      if (data.status === 'pending') {
        if (attempt < 5) return setTimeout(()=>show(token,false,attempt+1),2500);
        throw new Error('pending');
      }
      if (data.status !== 'confirmed' || new URL(data.meetingUrl).origin !== 'https://meet.jit.si') throw new Error('status');
      heading.textContent = 'Your call is booked.';
      byId('zone').textContent = full(data.slot)+' · '+zone.replaceAll('_',' ')+' · 60 min';
      status.textContent = 'Your private link and calendar invitation will also arrive by email.';
      const join = document.createElement('a');
      join.className = 'primary ph-no-capture';
      join.href = data.meetingUrl;
      join.target = '_blank';
      join.rel = 'noopener noreferrer';
      join.textContent = 'Join video call ↗';
      byId('result').replaceChildren(join);
      if (/^session_[0-9a-f]{24}$/.test(data.receipt)) {
        // The public receipt cannot retrieve a reservation. GA4 uses it to
        // deduplicate visits. PostHog only takes purchases from the webhook.
        track('purchase', {transaction_id:data.receipt, currency:'USD', value:99,
          items:[{item_id:'setup_session',item_name:'1:1 setup',price:99,quantity:1}]});
      }
      track('session_confirmed', {currency:'USD', value:99,product:'setup_session'});
    } catch {
      heading.textContent = 'Confirmation pending';
      status.textContent = 'Please check your email or contact us before paying again.';
      retry(()=>show(token,cancel));
    }
  };
  if (!document.documentElement.dataset.returning) load();
})();
