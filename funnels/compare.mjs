// The comparison shares the home page's header, sky, CTA, install section,
// analytics and footer. Fail the build if a home edit moves a required marker.
const icons = {
  'cold-turkey': 'M9 2h6m-3 4V2m6 6 2-2M12 10v4l3 2M20 14a8 8 0 1 1-16 0 8 8 0 1 1 16 0Z',
  canopy: 'M8 3h8v4H8zM7 5H5a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-2M8 14l3 3 5-6',
  'covenant-eyes': 'M21 7a5 5 0 0 1-6.7 4.7L10 16H7v3H4v2H2v-5l9.3-9.3A5 5 0 0 1 21 7ZM17 6h.01',
  cleanbrowsing: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM2 12h20M12 2c6 5 6 15 0 20-6-5-6-15 0-20Z',
  blocksite: 'M7 10V7a5 5 0 1 1 10 0v3M5 10h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1ZM12 15v2',
};
function icon(id) {
  if (id === 'nogoon') return '<img src="/shield.svg" width="24" height="24" alt="">';
  if (!icons[id]) throw new Error(`compare: unknown blocker ${id}`);
  return `<svg width="22" height="22" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]}"/></svg>`;
}

// Illustrations of the different barriers, not screenshots or interactive controls.
function diagram(id) {
  const visual = {
    blocksite: '<span class="cmp-password">••••••••</span>',
    cleanbrowsing: '<span class="cmp-network"><i></i><i></i><i></i></span>',
    'covenant-eyes': '<span class="cmp-code"><b>•</b><b>•</b><b>•</b><b>•</b></span>',
    canopy: '<span class="cmp-request">Removal requested</span><span class="cmp-approval">Awaiting approval</span>',
    'cold-turkey': '<span class="cmp-time">07:00<span>AM</span></span><span class="cmp-until">Locked until morning</span>',
  };
  return id === 'nogoon'
    ? '<img src="/floppy.png" loading="lazy" alt="" width="1184" height="1040">'
    : `<span class="cmp-symbol">${icon(id)}</span>${visual[id]}`;
}

export function renderComparison(page, { home, css, meta, faq, schema, esc }) {
  let html = home;
  function replace(start, end, content) {
    const a = html.indexOf(start);
    const b = end ? html.indexOf(end, a + start.length) : a + start.length;
    if (a < 0 || b < 0 || html.indexOf(start, a + start.length) !== -1) {
      throw new Error(`compare: check home markers "${start}" to "${end}"`);
    }
    html = html.slice(0, a) + content + html.slice(b);
  }

  const entries = page.ranking.map((item, index) => ({ ...item, rank: index + 1 }));
  const list = {
    '@context': 'https://schema.org', '@type': 'ItemList', name: page.title,
    itemListElement: entries.map(({ rank, name, id }) => ({
      '@type': 'ListItem', position: rank, name, url: `https://nogoon.io/${page.slug}#${id}`,
    })),
  };
  replace('  <!-- Primary Meta -->', '  <!-- Favicon -->', meta + '\n\n');
  replace('  <!-- Structured Data -->', '  <link rel="preconnect"', `${schema}
  <script type="application/ld+json">
${JSON.stringify(list, null, 2).replace(/</g, '\\u003c')}
  </script>

`);
  // No Tailwind utilities or full-size disk in the first viewport here.
  replace('  <link rel="preload" href="/floppy.png"', '  <!-- Google tag', `  <style>
${css}
  </style>

`);
  replace('>How it works</a>', null, '>The ranking</a>');

  const rows = entries.map(({ id, rank, name, short }) => `          <li>
            <a href="#${id}" class="cmp-row">
              <span class="cmp-rank">${rank}</span>${icon(id)}
              <strong>${esc(name)}${id === 'nogoon' ? ' <small>Permanent</small>' : ''}</strong>
              <span class="cmp-short">${esc(short)}</span>
            </a>
          </li>`).join('\n');

  replace('  <div class="hero">', null, `  <div class="hero cmp-hero">
    <div class="cmp-intro">`);
  // Keep the home page's social proof immediately before the custom heading.
  replace('    <h1>', '    <div class="download-btn-wrapper">', `      <h1><span class="lead">6 porn blockers,</span> <span class="highlight">ONE TEST.</span></h1>
      <p class="subtitle">It’s 1 a.m. You want to turn yours off.<br>How many steps does it take?</p>
    </div>
    <div class="cmp-board">
      <div class="cmp-caption">
        <h2>Our ranking</h2>
        <span>Hardest to turn off first</span>
      </div>
      <ol>
${rows}
      </ol>
    </div>
    <div class="cmp-action">
`);
  replace('    <div class="floppy-wrap">', '  <!-- Stylish Netflix', `    </div>
  </div>

`);
  for (const [from, to] of [['hero', 'compare_hero'], ['section_install', 'compare_install']]) {
    for (const event of ['download_click', 'click_ask_gpt']) {
      replace(`track('${event}',{location:'${from}'})`, null, `track('${event}',{location:'${to}'})`);
    }
  }

  const reviews = entries.reverse().map(item => `        <article class="cmp-entry" id="${item.id}" data-section="compare_${item.id}">
          <div class="cmp-visual" aria-hidden="true">${diagram(item.id)}</div>
          <div class="cmp-copy">
            <div class="feature-kicker"><span>#${item.rank}</span> ${esc(item.kind)}</div>
            <h3>${esc(item.name)}${item.id === 'cold-turkey' ? ' Blocker' : ''}</h3>
            <p>${esc(item.text)}</p>
            <p><strong>To turn it off</strong> ${esc(item.off)}</p>
            <p><strong>Best for</strong> ${esc(item.best)}</p>
            ${item.source
              ? `<a class="cmp-source" href="${esc(item.source)}" target="_blank" rel="noopener noreferrer">${esc(item.name)} documentation <span aria-hidden="true">↗</span></a>`
              : '<a class="cmp-source" href="#install">Try nogoon free for 72 hours <span aria-hidden="true">↓</span></a>'}
          </div>
        </article>`).join('\n');

  replace('  <!-- ============================================================\n       PREMIUM MID SECTION', '      <!-- SECTION 4: Install / Pricing -->', `  <div class="premium-mid" id="how-it-works">
    <div class="pm-header">
      <h2 class="pm-headline">What keeps the block <span class="pm-gradient">IN PLACE?</span></h2>
      <p class="cmp-method">We make nogoon. We ranked these setups for someone managing their own computer, from easiest to hardest to turn off. We’re independent of the other five companies.</p>
      <p class="cmp-date">Based on official product guides reviewed in ${esc(page.reviewed)}</p>
    </div>
    <main>
      <div class="cmp-reviews">
${reviews}
      </div>

`);
  replace('<h2>Not ready to block', '          <div class="download-btn-wrapper">', `<h2>Try nogoon free<br>for 72 hours</h2>
          <p>The block lifts automatically. <br>Repeat it anytime or pay $9 once to keep it on.</p>
`);
  replace('    <div class="faq-list">', '  </section>\n\n  </div> <!-- End page-content -->', `    <div class="faq-list">
${faq.map(f => `      <div class="faq-item">
        <button type="button" class="faq-q" aria-expanded="false">${esc(f.q)}</button>
        <div class="faq-a">
          <p>${esc(f.a)}</p>
        </div>
      </div>`).join('\n')}
    </div>
`);
  // The chat launcher can stick below the hero without covering the phone CTA.
  const launcher = html.match(/<button [^>]+id="chat-bubble"[\s\S]*?<\/button>/)?.[0];
  if (!launcher) throw new Error('compare: missing chat launcher');
  replace('  ' + launcher + '\n', null, '');
  replace('  <div class="page-content">', null, '  ' + launcher + '\n\n  <div class="page-content">');

  // A direct visit with only the campaign tag is a valid signal too.
  replace('const hasSignal = payload.utm_source || hasAdClick', null,
    'const hasSignal = payload.utm_source || payload.utm_campaign || hasAdClick');
  return html;
}
