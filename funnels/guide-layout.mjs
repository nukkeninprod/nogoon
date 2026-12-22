// The ranking and five-step guide share the home page's navigation, downloads,
// tracking and footer. Keep their compact trial and FAQ independent of the
// home page's price, animated artwork and illustrated license.
export function guideLayout(home, { title, copy }) {
  function block(start, end, after = '') {
    const from = home.indexOf(after);
    const left = from < 0 ? -1 : home.indexOf(start, from);
    const right = home.indexOf(end, left + start.length);
    if (left < 0 || right < 0) throw new Error(`guide: missing home block ${start} … ${end}`);
    return home.slice(left, right);
  }

  const heroButton = block('      <div class="download-btn-wrapper">', '      <div class="hero-download-meta">');
  const prompt = block('        <p class="ask-ai">', '        <ul class="assurances">');
  const action = block('            <div class="download-btn-wrapper">', '          </div>\n          <div class="pass"', '<section id="install"');
  const disk = block('      <div class="floppy-wrap">', '        <svg class="orbit-art"').replace(/^  /gm, '');
  const hero = `${heroButton.replace(/^  /gm, '')}${prompt.replace(/^    /gm, '')}    <ul class="assurances">
      <li>Full app free</li>
      <li>No account</li>
      <li>No subscription</li>
    </ul>
    <div class="offer-links">
      <a href="/free">Key for older versions</a>
      <a href="mailto:support@nogoon.io">24/7 support</a>
    </div>
${disk}      <div class="halo" aria-hidden="true"></div>
    </div>
`;
  const trial = `      <!-- SECTION 4: Install / Pricing -->
      <section id="install" data-section="install">
        <div class="trial">
          <div class="cyber-bg" aria-hidden="true" data-us-project="nqjFCHlAg41OBQKXsVqT" style="inset: -50% -25%; width: 150%; height: 200%;"></div>

          <div class="trial-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2 3.5 5v6c0 5 4 9 8.5 11 4.5-2 8.5-6 8.5-11V5Z"/><path d="m8 12 2.5 2.5L16 9"/></svg>
          </div>
          <h2>${title}</h2>
          <p>${copy}</p>
${action.replace(/^  /gm, '')}        </div>
      </section>
    </main>
  </div>

  <!-- FAQ -->
  <section id="faq">
    <h2>Frequently asked questions</h2>
`;

  return home.replace('<body class="landing">', '<body>')
    .replace('href="/method" class="header-item"', 'href="#how-it-works" class="header-item"')
    .replace('>The method</a>', '>How it works</a>').replace("label:'method'", "label:'how_it_works'")
    // Skip home-only content (reviews) between the shared hero and the guide.
    .replace(block('  <div class="page-content">', '  <main class="premium-mid"'), '  <div class="page-content">\n\n')
    .replace(block('    <div class="hero-product">', '  <!-- Stylish Netflix'), () => hero + '  </div>\n\n')
    .replace(block('      <section id="install" data-section="install">', '    <div class="faq-list">'), () => trial);
}
