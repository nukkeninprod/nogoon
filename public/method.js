(() => {
  for (const button of document.querySelectorAll('[data-copy]')) {
    const label = button.textContent;
    const icon = button.firstElementChild;
    let timer;
    button.addEventListener('click', async () => {
      const prompt = button.dataset.copy === 'prompt';
      const share = button.closest('.share');
      const text = prompt ? button.parentElement.querySelector('p').textContent : button.dataset.copy;
      if (timer) clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(text);
        button.textContent = 'Copied ✓';
        track(share ? 'method_link_copy' : prompt ? 'method_prompt_copy' : 'free_key_copy');
      } catch {
        const node = button.parentElement.querySelector(share ? 'span' : prompt ? 'p' : 'code');
        node.hidden = false;
        const range = document.createRange();
        range.selectNodeContents(node);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
        button.textContent = 'Select & copy';
      }
      timer = setTimeout(() => {
        button.textContent = label;
        if (icon) button.prepend(icon);
      }, 2200);
    });
  }
  for (const link of document.querySelectorAll('main a[href="/session"], .providers a, main a[href$=".md"]')) {
    link.addEventListener('click', () => track(link.pathname === '/session' ? 'session_click' :
      link.hostname === location.hostname ? 'method_text' : 'method_ai_open', { provider: link.hostname }));
  }
  const assistant = document.getElementById('ai');
  if (assistant) {
    // Older shared links should open the disclosure even without a click.
    const reveal = () => {
      if (location.hash === '#ai') assistant.open = true;
    };
    reveal();
    window.addEventListener('hashchange', reveal);
  }

  const progress = document.getElementById('progress');
  const begin = document.getElementById('begin');
  if (progress || begin) {
    // Checkmarks belong to this tab. The guide and all its links work without storage.
    const title = begin?.textContent;
    const links = [...document.querySelectorAll('[data-guide]')];
    const get = key => {
      try { return sessionStorage.getItem('guide:v1:' + key) || ''; }
      catch { return ''; }
    };
    const save = (key, value) => {
      try {
        if (value) sessionStorage.setItem('guide:v1:' + key, value);
        else sessionStorage.removeItem('guide:v1:' + key);
      } catch { /* Leave the controls usable for this page view. */ }
    };
    const resume = () => {
      for (const link of links) {
        const bits = get(link.dataset.guide);
        link.classList.toggle('finished', /^1+$/.test(bits));
      }
      if (!begin) return;
      const link = links.find(a => a.dataset.guide === get('last'));
      // Read the URL from a known chapter link, never directly from storage.
      const bits = link && get(link.dataset.guide);
      const resumeHere = bits && /^[01]+$/.test(bits) && bits.includes('1');
      const next = resumeHere && bits.indexOf('0');
      begin.href = resumeHere ? link.href + (next === -1 ? '#verify' : '#step-' + (next+1)) : '/method/recovery';
      begin.firstChild.textContent = resumeHere ? 'Continue guide ' : title;
    };
    if (progress) {
      const id = progress.closest('[data-page]').dataset.page;
      const boxes = [...document.querySelectorAll('.tick input')];
      const meter = progress.querySelector('progress');
      const output = progress.querySelector('output');
      const reset = progress.querySelector('button');
      const update = () => {
        const count = boxes.filter(box => box.checked).length;
        meter.value = count;
        output.textContent = count + ' of ' + boxes.length;
        reset.disabled = !count;
      };
      const record = () => {
        update();
        save(id, meter.value ? boxes.map(box => Number(box.checked)).join('') : '');
        if (meter.value) save('last',id);
        else if (get('last') === id) save('last','');
        resume();
      };
      const restore = () => {
        const stored = get(id);
        boxes.forEach((box,i) => { box.checked = stored[i] === '1'; });
        update();
      };
      boxes.forEach(box => {
        box.parentElement.hidden = false;
        box.addEventListener('change',record);
      });
      reset.onclick = () => {
        boxes.forEach(box => { box.checked = false; });
        record();
        boxes[0].focus({preventScroll:true});
      };
      progress.hidden = false;
      restore();
      window.addEventListener('pageshow', event => { if (event.persisted) restore(); });
    }
    resume();
    window.addEventListener('pageshow', resume);
  }

  if (!document.getElementById('calendar')) return;
  const byId = id => document.getElementById(id);
  const local = (iso, options) => new Date(iso).toLocaleString('en-GB',options);
  const day = iso => local(iso,{ dateStyle:'short' });
  const hour = iso => local(iso,{ hour:'2-digit', minute:'2-digit' });
  const full = iso => local(iso,{dateStyle:'full', timeStyle:'short'});
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const schedule = byId('schedule'), pay = byId('pay'), status = byId('status');
  let groups, dates, current = 0, selected, busy = false, preferredPeriod;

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
    const first = groups.get(visible[0])[0], last = groups.get(visible.at(-1))[0];
    byId('month').textContent = new Intl.DateTimeFormat('en-GB',{month:'short',year:'numeric'})
      .formatRange(new Date(first),new Date(last));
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
    const periods = [[],[]];
    slots.forEach(iso => periods[Number(new Date(iso).getHours() >= 12)].push(iso));
    byId('periods').replaceChildren(...periods.map((list, part) => {
      const tab = button(part ? '12:00 – 23:59' : '00:00 – 11:59', () => {
        if (tab.getAttribute('aria-pressed') === 'true') return;
        preferredPeriod = part;
        selected = null;
        pay.disabled = true;
        byId('summary').textContent = 'Select a start time.';
        showTimes(list);
      }, false);
      tab.disabled = !list.length;
      return tab;
    }));
    function showTimes(list) {
      [...byId('periods').children].forEach((tab,j) => tab.setAttribute('aria-pressed',String(list === periods[j])));
      byId('times').replaceChildren(...list.map(iso => {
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
    }
    const preferred = periods[preferredPeriod];
    showTimes(preferred?.length ? preferred : periods[0].length ? periods[0] : periods[1]);
  }
  byId('prev').onclick = () => { if (!busy) chooseDay(Math.floor(current/7)*7-7); };
  byId('next').onclick = () => { if (!busy) chooseDay(Math.floor(current/7)*7+7); };
  function retry(fn) {
    const action = button('Try again',()=>{action.remove();fn();},false);
    action.removeAttribute('aria-pressed');
    byId('result').replaceChildren(action);
  }
  function focusCalendar(){
    byId('heading').focus({preventScroll:true});
    byId('calendar').scrollIntoView({block:'nearest'});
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
      byId('zone').textContent = 'Local time · '+zone.replaceAll('_',' ');
      schedule.hidden = false;
      chooseDay(0);
      if (message) focusCalendar();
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
    if (!attempt) focusCalendar();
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
