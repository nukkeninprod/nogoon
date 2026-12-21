import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

const read = file => readFileSync(new URL('../public/' + file, import.meta.url), 'utf8');
const home = read('index.html');

test('only the home page adds the price comparison and story between FAQ and footer', () => {
  const end = home.slice(home.indexOf('id="faq"'), home.indexOf('<footer'));
  assert.match(end, /data-section="pricing"[\s\S]*?href="\/pricing#compare"[\s\S]*?data-section="about"[\s\S]*?href="\/about"/);
  for (const label of ['pricing', 'about']) {
    assert.ok(end.includes("track('nav_click',{location:'after_faq',label:'" + label + "'})"));
  }
  for (const slug of ['best-porn-blocker', 'how-to-stop-gooning']) {
    const guide = read(slug + '.html');
    assert.doesNotMatch(guide, /after-faq|night-watch|cost-heading|night-heading/);
    assert.match(guide, /class="faq-list"[\s\S]*?<\/section>[\s\S]*?<footer/);
  }
});

test('the comparison totals the monthly example, keeps the one-time price and tracks period changes once', () => {
  const html = home.slice(home.indexOf('id="pricing"'), home.indexOf('id="about"'));
  const buttons = [...html.matchAll(/data-years="(\d)" aria-pressed="(\w+)"/g)].map(([, years, pressed]) => ({
    dataset: { years },
    'aria-pressed': pressed,
    setAttribute(name, value) { this[name] = String(value); },
    getAttribute(name) { return this[name]; },
    addEventListener(name, fn) { this[name] = fn; },
  }));
  const events = [];
  const controls = { hidden: true, querySelectorAll: () => buttons };
  const plot = { append(...bars) { this.bars = bars; } };
  const total = {};
  const elements = { '.cost-years': controls, '.cost-plot': plot, '[data-horizon]': {}, '[data-duration]': {}, '[data-total]': total };
  const document = {
    querySelector: () => ({ querySelector: selector => elements[selector] }),
    createElement: () => ({ style: {}, classList: { toggle(name, value) { this[name] = value; } } }),
  };
  runInNewContext(read('after-faq.js'), { document, track: (event, data) => events.push([event, data.comparison_years]) });
  assert.equal(controls.hidden, false);
  assert.match(html, /\$10\/month[\s\S]*?\$600[\s\S]*?Nogoon[\s\S]*?\$9/);
  assert.equal(buttons.find(button => button['aria-pressed'] === 'true').dataset.years, '5');
  for (const [index, years] of [1, 3, 5].entries()) {
    buttons[index].click();
    buttons[index].click();
    assert.equal(total.textContent, '$' + 120 * years);
    assert.equal(plot.bars.filter(bar => !bar.classList.beyond).length, 12 * years);
    assert.deepEqual(buttons.filter(button => button['aria-pressed'] === 'true'), [buttons[index]]);
  }
  assert.deepEqual(events, [1, 3, 5].map(years => ['pricing_compare', years]));
});
