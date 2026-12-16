// The one page of the Nogoon CRM. It holds no customer data: everything is
// fetched from /api/crm once signed in. Sending a message takes two clicks on
// purpose: an e-mail to a customer cannot be taken back. No outside script, style, font or image
// (the Content-Security-Policy set by lib/crm.js forbids them), and every value
// from the server is written with textContent, never as HTML.

export function page(nonce) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Nogoon CRM</title>
<style nonce="${nonce}">
:root{--ink:#0c1528;--accent:#1555b8;--line:#dfe5ef;--soft:#f4f7fb;--mute:#5b6880;--ok:#0b7a53;--warn:#a15c00;--bad:#b3261e}
*{box-sizing:border-box}
html,body{margin:0}
body{font:15px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:var(--ink);background:var(--soft)}
[hidden]{display:none!important}
button,input,select,textarea{font:inherit;color:inherit}
button{cursor:pointer;border:1px solid var(--line);background:#fff;border-radius:8px;padding:7px 12px}
button:hover{border-color:#b9c4d6}
button.primary{background:var(--accent);border-color:var(--accent);color:#fff;font-weight:600}
button.primary:hover{background:#0f4699}
button:disabled{opacity:.55;cursor:default}
button.link{border:0;background:none;padding:0;color:var(--accent);text-decoration:underline}
input,select,textarea{border:1px solid var(--line);border-radius:8px;padding:8px 10px;background:#fff}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
.card{background:#fff;border:1px solid var(--line);border-radius:14px}
.gate{max-width:400px;margin:12vh auto 0;padding:28px}
.gate h1{margin:0 0 4px;font-size:22px}
.gate p{margin:0 0 18px;color:var(--mute)}
.gate input{width:100%;margin-bottom:12px}
.gate button{width:100%}
.msg{margin-top:14px;color:var(--mute);min-height:1.4em}
.msg.bad{color:var(--bad)}
header{display:flex;align-items:center;gap:12px;padding:14px 22px;background:var(--ink);color:#fff}
header b{font-size:17px;letter-spacing:.2px}
header .who{margin-left:auto;color:#b8c6de;font-size:13px}
header button{background:transparent;border-color:#3a4763;color:#fff}
main{max-width:1180px;margin:0 auto;padding:20px 22px 60px}
.bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:14px}
.chip{border-radius:999px;padding:6px 13px;background:#fff}
.chip.on{background:var(--ink);border-color:var(--ink);color:#fff}
.chip i{font-style:normal;opacity:.65;margin-left:6px}
.bar input{margin-left:auto;min-width:220px}
.note{font-size:13px;color:var(--mute);margin:0 0 12px}
.note.bad{color:var(--warn)}
.wrap{overflow-x:auto}
table{width:100%;border-collapse:collapse}
th,td{text-align:left;padding:11px 14px;border-bottom:1px solid var(--line);vertical-align:top}
th{font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:var(--mute);font-weight:600;white-space:nowrap}
tr:last-child td{border-bottom:0}
td.mail{font-weight:600;word-break:break-all}
td small{display:block;color:var(--mute);font-weight:400}
td.act{white-space:nowrap}
td.act button{margin-right:6px}
tr.notes td{background:var(--soft);padding-top:0}
tr.notes textarea{width:100%;min-height:84px;resize:vertical}
tr.notes .row{display:flex;gap:10px;align-items:center;margin-top:8px}
.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--accent);margin-left:6px;vertical-align:middle}
.empty{padding:34px;text-align:center;color:var(--mute)}
dialog{border:1px solid var(--line);border-radius:14px;padding:22px;width:min(640px,94vw)}
dialog::backdrop{background:rgba(12,21,40,.45)}
dialog h2{margin:0 0 4px;font-size:18px}
dialog .to{color:var(--mute);margin:0 0 14px;word-break:break-all}
dialog label{display:block;font-size:12px;text-transform:uppercase;letter-spacing:.5px;color:var(--mute);margin:12px 0 5px}
dialog select,dialog input,dialog textarea{width:100%}
dialog textarea{min-height:230px;resize:vertical}
dialog .row{display:flex;flex-wrap:wrap;gap:8px;margin-top:16px}
dialog .row .sp{margin-left:auto}
.rules{font-size:13px;color:var(--mute);margin:12px 0 0}
.sent{list-style:none;margin:0 0 4px;padding:0;font-size:13px;color:var(--mute)}
.sent li{padding:3px 0}
.sent b{color:var(--ink);font-weight:600}
.seen{color:var(--ok);font-weight:600}
button.sure{background:var(--warn);border-color:var(--warn)}
button.sure:hover{background:#8a4e00}
dialog .msg{margin-top:10px}
dialog .msg.ok{color:var(--ok)}
</style>
</head>
<body>

<section id="login" class="gate card" hidden>
  <h1>Nogoon CRM</h1>
  <p>Enter your work e-mail. If it has access, a sign-in link arrives in a minute.</p>
  <input id="email" type="email" autocomplete="email" placeholder="you@nogoon.io" aria-label="Work e-mail">
  <button id="ask" class="primary">E-mail me a sign-in link</button>
  <div id="login-msg" class="msg" role="status"></div>
</section>

<section id="confirm" class="gate card" hidden>
  <h1>Nogoon CRM</h1>
  <p>This link signs you in on this device. It works once.</p>
  <button id="enter" class="primary">Sign in</button>
  <div id="confirm-msg" class="msg" role="status"></div>
</section>

<div id="app" hidden>
  <header>
    <b>Nogoon CRM</b>
    <span class="who" id="who"></span>
    <button id="sync">Refresh from Stripe</button>
    <button id="out">Sign out</button>
  </header>
  <main>
    <div class="bar" id="chips"></div>
    <p class="note" id="sync-note"></p>
    <div class="card wrap">
      <table>
        <thead><tr><th>Customer</th><th>Bought</th><th>Paid</th><th>Status</th><th>Last e-mail</th><th></th></tr></thead>
        <tbody id="rows"></tbody>
      </table>
      <div class="empty" id="empty" hidden></div>
    </div>
  </main>
</div>

<dialog id="write">
  <h2>Write to this customer</h2>
  <p class="to" id="w-to"></p>
  <ul class="sent" id="w-sent" hidden></ul>
  <label for="w-tpl">Message</label>
  <select id="w-tpl"></select>
  <label for="w-sub">Subject</label>
  <input id="w-sub">
  <label for="w-body">Text</label>
  <textarea id="w-body"></textarea>
  <p class="rules" id="w-rules"></p>
  <div class="row">
    <button id="w-send" class="primary">Send</button>
    <button id="w-test">Send me a test</button>
    <button id="w-mail">Open in mail app</button>
    <button id="w-copy">Copy text</button>
    <button id="w-done" class="sp">Mark as contacted</button>
    <button id="w-close">Close</button>
  </div>
  <div id="w-msg" class="msg" role="status"></div>
</dialog>

<script nonce="${nonce}">
(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const LABEL = { new: 'To contact', contacted: 'Contacted', replied: 'Replied', reviewed: 'Review given', support: 'Support case', closed: 'Do not contact' };
  const SEND_ERROR = {
    placeholder: 'Replace [review link] with the real link first.',
    do_not_contact: 'This customer is marked Do not contact. Nothing was sent.',
    just_sent: 'A message just went to this customer. Wait a minute before sending another.',
    slow_down: 'Too many messages in a short time. Try again later.',
    bad_subject: 'The subject is empty or too long.',
    bad_text: 'The text is empty or too long.',
    sending_off: 'Sending is not set up here. Use "Open in mail app".',
    send_failed: 'The mail service refused it. Nothing was sent.',
  };
  const state = { customers: [], templates: [], statuses: [], filter: 'all', q: '', open: new Set(), current: null, canSend: false, mailbox: '', me: '', loadedAt: 0, armed: 0 };

  async function api(action, body) {
    const res = await fetch('/api/crm?a=' + action, body === undefined
      ? { credentials: 'same-origin', cache: 'no-store' }
      : { method: 'POST', credentials: 'same-origin', cache: 'no-store', headers: { 'Content-Type': 'application/json', 'X-Nogoon-CRM': '1' }, body: JSON.stringify(body) });
    let data = {};
    try { data = await res.json(); } catch { /* empty */ }
    if (res.status === 401) { show('login'); throw new Error('signed_out'); }
    if (!res.ok) throw new Error(data.error || 'error');
    return data;
  }

  function show(name) {
    for (const id of ['login', 'confirm', 'app']) $(id).hidden = id !== name;
  }
  function el(tag, props, ...kids) {
    const n = document.createElement(tag);
    if (props) for (const [k, v] of Object.entries(props)) {
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n[k] = v;
    }
    for (const k of kids) if (k != null) n.append(k);
    return n;
  }
  const day = (t) => (t ? new Date(t).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) : '');
  const when = (t) => (t ? new Date(t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) : '');
  const opened = (m) => (m.opens ? 'Opened' + (m.opens > 1 ? ' ' + m.opens + ' times' : '') : 'Not opened yet');
  const money = (c) => {
    if (c.amount == null || !c.currency) return '';
    try { return new Intl.NumberFormat(undefined, { style: 'currency', currency: c.currency.toUpperCase() }).format(c.amount / 100); }
    catch { return (c.amount / 100).toFixed(2) + ' ' + c.currency.toUpperCase(); }
  };
  async function copy(text, btn) {
    try { await navigator.clipboard.writeText(text); flash(btn, 'Copied'); } catch { flash(btn, 'Copy failed'); }
  }
  function flash(btn, text) {
    const was = btn.textContent; btn.textContent = text; btn.disabled = true;
    setTimeout(() => { btn.textContent = was; btn.disabled = false; }, 1200);
  }

  // ── Sign-in ───────────────────────────────────────────────────────────
  $('ask').addEventListener('click', async () => {
    const email = $('email').value.trim();
    const msg = $('login-msg');
    msg.className = 'msg';
    if (!email.includes('@')) { msg.className = 'msg bad'; msg.textContent = 'Enter an e-mail address.'; return; }
    $('ask').disabled = true;
    try {
      await api('request', { email });
      msg.textContent = 'If this address has access, the link is on its way. It works for 15 minutes.';
    } catch { msg.className = 'msg bad'; msg.textContent = 'Could not send. Try again in a minute.'; }
    $('ask').disabled = false;
  });
  $('email').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('ask').click(); });

  $('enter').addEventListener('click', async () => {
    const token = new URLSearchParams(location.hash.slice(1)).get('t') || '';
    $('enter').disabled = true;
    try {
      await api('verify', { token });
      history.replaceState(null, '', location.pathname);
      await load();
    } catch {
      history.replaceState(null, '', location.pathname);
      show('login');
      $('login-msg').className = 'msg bad';
      $('login-msg').textContent = 'That link was already used or has expired. Ask for a new one.';
    }
    $('enter').disabled = false;
  });

  $('out').addEventListener('click', async () => {
    try { await api('logout', {}); } catch { /* already out */ }
    state.customers = [];
    $('rows').replaceChildren();
    show('login');
  });

  // ── List ──────────────────────────────────────────────────────────────
  function apply(data) {
    state.customers = data.customers; state.templates = data.templates; state.statuses = data.statuses;
    state.canSend = Boolean(data.canSend); state.mailbox = data.mailbox || ''; state.me = data.me; state.loadedAt = Date.now();
    $('who').textContent = data.me;
    const note = $('sync-note');
    note.className = data.sync && data.sync.error ? 'note bad' : 'note';
    note.textContent = data.sync && data.sync.error
      ? 'Stripe could not be reached just now. The list below is the last one saved.'
      : 'Customers come from Stripe payments. Last checked ' + (data.sync && data.sync.at ? new Date(data.sync.at).toLocaleString() : 'never') + '.';
    render();
  }
  async function load() {
    const data = await api('list');
    show('app');
    apply(data);
  }
  // Coming back to the tab shows who has opened since.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && !$('app').hidden && !$('write').open && Date.now() - state.loadedAt > 60000) load().catch(() => {});
  });
  $('sync').addEventListener('click', async () => {
    $('sync').disabled = true;
    try { apply(await api('sync', {})); } catch { /* handled by api() */ }
    $('sync').disabled = false;
  });

  function render() {
    const counts = { all: state.customers.length };
    for (const s of state.statuses) counts[s] = 0;
    for (const c of state.customers) counts[c.status] = (counts[c.status] || 0) + 1;

    const chips = $('chips');
    chips.replaceChildren();
    for (const key of ['all', ...state.statuses]) {
      const b = el('button', { class: 'chip' + (state.filter === key ? ' on' : ''), text: key === 'all' ? 'All' : LABEL[key] }, el('i', { text: String(counts[key] || 0) }));
      b.addEventListener('click', () => { state.filter = key; render(); });
      chips.append(b);
    }
    const search = el('input', { type: 'search', placeholder: 'Search e-mail or notes', value: state.q });
    search.setAttribute('aria-label', 'Search');
    search.addEventListener('input', () => { state.q = search.value; renderRows(); });
    chips.append(search);
    renderRows();
  }

  function renderRows() {
    const q = state.q.trim().toLowerCase();
    const list = state.customers.filter((c) => (state.filter === 'all' || c.status === state.filter)
      && (!q || c.email.includes(q) || c.notes.toLowerCase().includes(q)));
    const rows = $('rows');
    rows.replaceChildren();
    $('empty').hidden = list.length > 0;
    $('empty').textContent = state.customers.length ? 'Nobody matches.' : 'No paid customer yet.';

    for (const c of list) {
      const sel = el('select');
      sel.setAttribute('aria-label', 'Status');
      for (const s of state.statuses) sel.append(el('option', { value: s, text: LABEL[s], selected: s === c.status }));
      sel.addEventListener('change', () => save(c, { status: sel.value }));

      const write = el('button', { class: 'primary', text: 'Write' });
      write.addEventListener('click', () => openWrite(c));
      const notesBtn = el('button', { text: 'Notes' }, c.notes ? el('span', { class: 'dot' }) : null);
      notesBtn.addEventListener('click', () => { state.open.has(c.id) ? state.open.delete(c.id) : state.open.add(c.id); renderRows(); });

      const where = [c.platform === 'win' ? 'Windows' : '', c.country].filter(Boolean).join(' · ');
      rows.append(el('tr', null,
        el('td', { class: 'mail', text: c.email }, where ? el('small', { text: where }) : null),
        el('td', { text: day(c.lastAt) }, c.purchases > 1 ? el('small', { text: c.purchases + ' purchases' }) : null),
        el('td', { text: money(c) }),
        el('td', null, sel),
        lastMail(c),
        el('td', { class: 'act' }, write, notesBtn)));

      if (state.open.has(c.id)) {
        const ta = el('textarea', { value: c.notes, maxLength: 4000, placeholder: 'What they said, what was agreed, anything to remember.' });
        const saveBtn = el('button', { class: 'primary', text: 'Save notes' });
        const info = el('small', { text: c.updatedAt ? 'Last change ' + new Date(c.updatedAt).toLocaleString() + (c.updatedBy ? ' by ' + c.updatedBy : '') : '' });
        saveBtn.addEventListener('click', async () => { if (await save(c, { notes: ta.value })) flash(saveBtn, 'Saved'); });
        rows.append(el('tr', { class: 'notes' }, el('td', { colSpan: 6 }, ta, el('div', { class: 'row' }, saveBtn, info))));
      }
    }
  }

  function lastMail(c) {
    const m = c.messages[c.messages.length - 1];
    if (!m) return el('td', { text: day(c.contactedAt) });
    return el('td', { text: day(m.at) }, el('small', { class: m.opens ? 'seen' : '', text: opened(m) }));
  }

  function put(c) {
    const i = state.customers.findIndex((x) => x.id === c.id);
    if (i >= 0) state.customers[i] = c;
    if (state.current && state.current.id === c.id) state.current = c;
    render();
  }

  async function save(c, patch) {
    try {
      const data = await api('update', { id: c.id, ...patch });
      put(data.customer);
      return true;
    } catch (e) {
      if (e.message !== 'signed_out') alert('Could not save. Try again.');
      render();
      return false;
    }
  }

  // ── Write dialog ──────────────────────────────────────────────────────
  function fill() {
    const t = state.templates.find((x) => x.id === $('w-tpl').value) || state.templates[0];
    if (!t) return;
    $('w-sub').value = t.subject; $('w-body').value = t.body;
  }
  function say(text, kind) {
    $('w-msg').className = 'msg' + (kind ? ' ' + kind : '');
    $('w-msg').textContent = text || '';
  }
  function disarm() {
    clearTimeout(state.armed); state.armed = 0;
    $('w-send').className = 'primary'; $('w-send').textContent = 'Send';
  }
  function showSent(c) {
    const list = $('w-sent');
    list.replaceChildren();
    list.hidden = c.messages.length === 0;
    for (const m of c.messages) {
      list.append(el('li', null, el('b', { text: when(m.at) }), ' · ' + m.subject + ' · ',
        el('span', { class: m.opens ? 'seen' : '', text: opened(m) + (m.openedAt ? ', first on ' + when(m.openedAt) : '') })));
    }
  }
  function openWrite(c) {
    state.current = c;
    $('w-to').textContent = c.email;
    showSent(c);
    say('');
    disarm();
    $('w-send').hidden = $('w-test').hidden = !state.canSend;
    $('w-mail').className = state.canSend ? '' : 'primary';
    $('w-rules').textContent = (state.canSend
      ? 'Send delivers it from ' + state.mailbox + ' as Bruce from Nogoon. Replies and a copy arrive in that mailbox. '
      : 'Send it from the ' + (state.mailbox || 'support') + ' mailbox. ')
      + 'Real reviews only, nothing offered in exchange for a good one, no health claims.';
    const sel = $('w-tpl');
    sel.replaceChildren();
    for (const t of state.templates) sel.append(el('option', { value: t.id, text: t.label }));
    sel.value = c.status === 'replied' ? 'share' : c.status === 'contacted' ? 'nudge' : 'first';
    fill();
    if (c.status === 'support') {
      $('w-sub').value = ''; $('w-body').value = '';
      say('Support case: no review is asked for yet. Write your own message, or pick a template once the case is resolved.');
    }
    $('write').showModal();
  }
  $('w-tpl').addEventListener('change', () => { fill(); disarm(); });
  $('w-sub').addEventListener('input', disarm);
  $('w-body').addEventListener('input', disarm);
  $('w-close').addEventListener('click', () => $('write').close());
  $('w-copy').addEventListener('click', (e) => copy($('w-body').value, e.currentTarget));

  async function deliver(btn, extra) {
    const c = state.current;
    if (!c) return null;
    btn.disabled = true;
    say('Sending…');
    try {
      return await api('send', { subject: $('w-sub').value, text: $('w-body').value, ...extra });
    } catch (e) {
      if (e.message === 'signed_out') $('write').close();
      else say(SEND_ERROR[e.message] || 'Could not send. Nothing was sent. Try again.', 'bad');
      return null;
    } finally { btn.disabled = false; }
  }
  // First click arms the button and names the recipient, second click sends.
  $('w-send').addEventListener('click', async () => {
    const c = state.current;
    if (!c) return;
    if (!state.armed) {
      $('w-send').className = 'primary sure';
      $('w-send').textContent = 'Confirm: send to ' + c.email;
      say('');
      state.armed = setTimeout(disarm, 10000);
      return;
    }
    disarm();
    const data = await deliver($('w-send'), { id: c.id });
    if (!data) return;
    put(data.customer);
    showSent(data.customer);
    say('Sent to ' + c.email + '.', 'ok');
  });
  $('w-test').addEventListener('click', async () => {
    disarm();
    const data = await deliver($('w-test'), { test: true });
    if (data) say('Test sent to ' + data.to + '. The customer received nothing.', 'ok');
  });
  $('w-mail').addEventListener('click', () => {
    if (!state.current) return;
    location.href = 'mailto:' + encodeURIComponent(state.current.email)
      + '?subject=' + encodeURIComponent($('w-sub').value) + '&body=' + encodeURIComponent($('w-body').value);
  });
  $('w-done').addEventListener('click', async () => {
    if (state.current && await save(state.current, { status: 'contacted' })) $('write').close();
  });

  // ── Start ─────────────────────────────────────────────────────────────
  if (new URLSearchParams(location.hash.slice(1)).get('t')) show('confirm');
  else load().catch(() => show('login'));
})();
</script>
</body>
</html>`;
}
