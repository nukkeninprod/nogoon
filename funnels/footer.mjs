import { readFileSync } from 'node:fs';

// Like the two guides, use the home page as the source for the whole footer.
// Keep insertion markers out of copies: blog articles use the same markers
// for their separate, editorial "Related pages" section.
export function homeFooter() {
  const home = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const footer = home.match(/<footer id="footer">[\s\S]*?<\/footer>/)?.[0];
  if (!footer?.includes('<nav class="footer-dir"')) throw new Error('Missing home footer directory');
  return footer.replace(/^ +<!-- funnel-links:(start|end) -->\n/gm, '');
}
