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
  const sections = [];
  body = body.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, heading) => {
    const id = `section-${sections.length + 1}`;
    sections.push({ id, heading: heading.replace(/<[^>]*>/g, '') });
    return `<h2 id="${id}">${heading}</h2>`;
  });
  const contents = sections.length ? `<details class="contents" open><summary>本頁目錄</summary><nav aria-label="本頁目錄">${sections.map(({ id, heading }) => `<a href="#${id}">${heading}</a>`).join('')}</nav></details>` : '';
  const classLinks = ['戰士', '聖騎士', '獵人', '盜賊', '牧師', '薩滿', '法師', '術士', '德魯伊'];
  const classNav = classLinks.map((role) => `<a href="${role}升級攻略.html">${role}</a>`).join('');
  const document = `<!doctype html>\n<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle}</title><link rel="stylesheet" href="style.css"></head><body><a class="skip-link" href="#article">跳到攻略內容</a><header class="site-header"><div class="bar"><a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true">W</span><span>魔獸永恆<small>攻略手札</small></span></a><nav class="primary-nav" aria-label="主要導覽"><a href="index.html">職業總覽</a><a href="Forever專業技能1-300升級攻略.html">專業技能</a><a href="攻略核對紀錄.html">核對紀錄</a></nav></div><nav class="class-nav" aria-label="職業攻略"><div><span>職業攻略</span>${classNav}<a href="牧師戒律副本治療升級攻略.html">戒律治療</a></div></nav></header><div class="layout"><aside class="sidebar">${contents}</aside><main id="article" tabindex="-1"><article>${body}</article><footer><a href="index.html">回到職業總覽</a><p>內容與來源日期請參考各篇攻略。</p></footer></main></div></body></html>\n`;
  fs.writeFileSync(path.join(outputDir, name.replace(/\.md$/, '.html')), document);
  if (name === '全職業1-60升級攻略彙整.md') {
    fs.writeFileSync(path.join(outputDir, 'index.html'), document);
  }
}
