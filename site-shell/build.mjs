import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const footer = read('./footer.html').trim();
const navigation = '<script>\n' + read('./navigation.js').trim() + '\n</script>';

// Validate newly integrated pages before updating any generated output.
const pages = readdirSync(new URL('../', import.meta.url)).filter(name => name.endsWith('.html'));
for (const page of process.argv.slice(2)) {
  if (!pages.includes(page)) throw Error('Unknown site page: ' + page);
  const html = read('../' + page);
  for (const region of ['navigation', 'footer']) {
    try { fill(html, region, ''); }
    catch (error) { throw Error(page + ': ' + error.message); }
  }
}

function fill(html, name, content) {
  const start = '<!-- shared-' + name + ' -->';
  const end = '<!-- /shared-' + name + ' -->';
  const parts = html.split(start);
  if (parts.length !== 2 || html.split(end).length !== 2 || !parts[1].includes(end)) {
    throw Error('Missing or duplicate template markers for ' + name);
  }
  return parts[0] + start + '\n' + content + '\n' + end + parts[1].split(end)[1];
}

for (const page of pages.concat('preview/luo-hao-quiz-2.html')) {
  const file = new URL('../' + page, import.meta.url);
  const original = readFileSync(file, 'utf8');
  if (!original.includes('<!-- shared-navigation -->')) continue;
  const home = page === 'index.html';
  const homeSetup = '<script src="assets/night-theme.js"></script>\n<script>\n' + read('./home-cards.js') + '</script>\n';
  let html = fill(original, 'navigation', (home ? homeSetup : '') + navigation);
  const footerClass = original.match(/<!-- footer-class: ([\w -]+) -->/)?.[1];
  const student = {'cyrus.html':'Cyrus Cheung','s2-circuit-board.html':'Charles Wan'}[page];
  const pageFooter = student ? footer.replace('Designed by Mr. Lai Ka Chun (LKU) | CPCYDSS | GPT-6.2 Astra', 'Student designer: ' + student + ' · Supporting teacher: Mr. Lai Ka Chun') : footer;
  html = fill(html, 'footer', footerClass ? pageFooter.replace('<footer ', '<footer class="' + footerClass + '" ') : pageFooter);
  if (original !== html) writeFileSync(file, html);
}

