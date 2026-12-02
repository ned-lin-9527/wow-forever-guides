// Usage: NODE_PATH=<directory containing marked> node build-html.cjs [file.md ...]
// Rebuild the local HTML copies from the adjacent Markdown files.
const fs = require('node:fs');
const path = require('node:path');
const { marked } = require('marked');

const root = __dirname;
const outputDir = path.join(root, 'html');
fs.mkdirSync(outputDir, { recursive: true });
marked.setOptions({ gfm: true });

const selected = process.argv.slice(2);
for (const name of fs.readdirSync(root).filter((item) => item.endsWith('.md') && item !== 'README.md' && (selected.length === 0 || selected.includes(item)))) {
  const input = fs.readFileSync(path.join(root, name), 'utf8');
  const title = input.match(/^#\s+(.+)$/m)?.[1] || name.replace(/\.md$/, '');
  const safeTitle = title.replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
  // CommonMark does not close emphasis after CJK punctuation when immediately
  // followed by CJK text or digits. These labels are intentional emphasis.
  const normalized = input.replace(/\*\*([^*\n<>]+)\*\*(?=[\p{L}\p{N}\[])/gu,
    (_, label) => `<strong>${label}</strong>`);
  let body = marked.parse(normalized)
    .replace(/href="([^"]+)\.md(#[^"]*)?"/g, 'href="$1.html$2"')
    .replace(/<table>/g, '<div class="table-wrap"><table>')
    .replace(/<\/table>/g, '</table></div>');
  const isProfessionGuide = name === 'Forever專業技能1-300升級攻略.md';
  let navigation = '';
  if (isProfessionGuide) {
    const sections = [];
    body = body.replace(/<h2>([^<]+)<\/h2>/g, (_, heading) => {
      const id = `section-${sections.length + 1}`;
      sections.push({ id, heading });
      return `<h2 id="${id}">${heading}</h2>`;
    });
    navigation = `<nav class="guide-nav" aria-label="攻略目錄"><strong>快速導覽</strong><div>${sections.map(({ id, heading }) => `<a href="#${id}">${heading}</a>`).join('')}</div></nav>`;
    body = body.replace(/<\/blockquote>/, `</blockquote>${navigation}`);
  }
  const subtitle = isProfessionGuide ? '專業技能 1–300' : '1–60 職業攻略與核對紀錄';
  const document = `<!doctype html>\n<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle}</title><link rel="stylesheet" href="style.css"></head><body><header><div class="bar"><a class="brand" href="全職業1-60升級攻略彙整.html">魔獸永恆｜升級攻略</a><span>${subtitle}</span></div></header><main>${body}\n<footer>本頁由對應 Markdown 攻略轉換，內容與來源日期請參考內文。</footer></main></body></html>\n`;
  fs.writeFileSync(path.join(outputDir, name.replace(/\.md$/, '.html')), document);
  if (name === '全職業1-60升級攻略彙整.md') {
    fs.writeFileSync(path.join(outputDir, 'index.html'), document);
  }
}
