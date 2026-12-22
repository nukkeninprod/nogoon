// Take the visual components from the live home at build time. The page copy,
// tracking scripts and structured data stay independent of the home page.
export function landingLayout(home, esc) {
  function block(start, end, source = home) {
    const i = source.indexOf(start);
    const j = source.indexOf(end, i + start.length);
    if (i < 0 || j < 0) throw new Error(`Landing markup missing: ${start} … ${end}`);
    return source.slice(i, j);
  }

  const body = block('<body class="landing">', '</body>');
  const header = block('  <svg width="0"', '    <h1>', body);
  const heroAction = block('    <div class="hero-download">', '\n  </div>\n\n  <!-- Stylish');
  const disk = block('      <div class="floppy-wrap">', '      <div class="hero-license">');
  const license = block('      <div class="hero-license">', '\n    </div>\n\n    <div class="hero-download">');
  const arc = block('  <div class="arc-separator-container"', '  <div class="page-content">');
  const intro = block('    <div class="pm-header">', '      <svg width="0"');
  // The earlier home reviews also define SVG symbols. Only take the demo set.
  const symbols = block(intro, '      <div class="chapters layout">').slice(intro.length);
  const chapters = [...home.matchAll(/<section class="chapter">([\s\S]*?)<\/section>/g)].map(m => m[1]);
  if (chapters.length !== 3) throw new Error('Expected three home demonstrations');
  const trial = block('      <section id="install"', '  </main>');
  const faqIntro = block('    <div class="faq-intro">', '    <div class="faq-list">');
  const action = block('              <div class="download-btn-wrapper">', '              <p class="ask-ai">', chapters[0]);

  function hero(page, jump) {
    const nav = page.guide ? header.replace('#how-it-works', '#comparison')
      .replace('>How it works</a>', '>Compare</a>').replace("label:'how_it_works'", "label:'comparison'") : header;
    return `${nav}    <h1><span class="lead">${esc(page.h1)}</span> <span class="highlight">${esc(page.h1Highlight)}</span></h1>
    <p class="subtitle">${esc(page.subtitle)}</p>
${heroAction}
    <div class="hero-product" role="group" aria-label="Free for 72 hours. Then $9 once.">
${license}
${disk}    </div>
${jump}  </div>
${arc}`;
  }

  function story(page, standalone) {
    const sections = chapters.map((chapter, i) => {
      const { title, text, punch } = page['s' + (i + 1)];
      const visual = block('          <div class="scene ', '            <h2>', chapter);
      const actionStart = chapter.indexOf('            <div class="feature-action">');
      if (standalone && actionStart < 0) throw new Error('Missing download in chapter ' + (i + 1));
      const cta = standalone ? chapter.slice(actionStart).trimEnd() : '          </div>';
      return `        <section class="chapter">
${visual}            <h2>${esc(title)}</h2>
            <p>${esc(text)}</p>${punch ? `\n            <strong class="takeaway">${esc(punch)}</strong>` : ''}
${cta}
        </section>`;
    });
    return `    <div id="how-it-works">
${standalone ? intro : ''}${symbols}      <div class="chapters layout">
${sections.join('\n')}
      </div>
    </div>`;
  }

  function install(page, standalone) {
    const copy = page.midText || 'The block lifts automatically after 72 hours. Repeat it for free or pay $9 once to keep it on.';
    const content = trial.replace(/<h2>[\s\S]*?<\/h2>\s*<p>[\s\S]*?<\/p>/,
      () => `<h2>${esc(page.midTitle)}</h2>\n            <p>${esc(copy)}</p>`);
    return standalone ? content : content.replaceAll("location:'section_install'", "location:'mid'");
  }

  function finalOffer(page) {
    if (!page.finalTitle) return '';
    return `  <section id="buy" class="premium-mid layout">
    <div>
      <h2>${esc(page.finalTitle)}</h2>
      <p>${esc(page.finalText).replace(/\n/g, '<br>')}</p>
    </div>
    <div class="feature-action">
${action.replace("location:'section_resisting'", "location:'footer'")}    </div>
  </section>`;
  }

  return { hero, story, install, faqIntro, finalOffer };
}
