// Usage: NODE_PATH=<directory containing marked> node build-html.cjs [file.md ...]
// Rebuild the local HTML copies from the adjacent Markdown files.
const fs = require('node:fs');
const path = require('node:path');
const { marked } = require('marked');
const { classTree, legacyTree, classTalentIcon } = require('./talent-trees.cjs');

const root = __dirname;
const outputDir = path.join(root, 'html');
fs.mkdirSync(outputDir, { recursive: true });
marked.setOptions({ gfm: true });

const selected = process.argv.slice(2);
let overviewDocument;
let professionDocument;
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
  // Derive visual sequences from the guide tables; never infer in-game tree positions.
  const classPages = {
    '戰士升級攻略.md': 'warrior', '戰士深防護升級攻略.md': 'warrior', '聖騎士升級攻略.md': 'paladin',
    '獵人升級攻略.md': 'hunter', '盜賊升級攻略.md': 'rogue',
    '牧師升級攻略.md': 'priest', '牧師戒律副本治療升級攻略.md': 'priest',
    '薩滿升級攻略.md': 'shaman', '薩滿元素升級攻略.md': 'shaman', '法師升級攻略.md': 'mage', '法師冰霜AOE刷怪升級攻略.md': 'mage',
    '術士升級攻略.md': 'warlock', '德魯伊升級攻略.md': 'druid',
  };
  // Fold update announcements while retaining source, scope and playstyle notes.
  if (classPages[name] || name === '全職業1-60升級攻略彙整.md') {
    const isUpdate = (block) => {
      const label = block.match(/^<blockquote>\s*<p>\s*<strong>([^<]+)<\/strong>/)?.[1] || '';
      return (block.match(/<p>/g) || []).length === 1 &&
        /Hotfix|官方.*(?:調整|公告|熱修|更新)|公告複核|第三方資料觀察|^\d{4}-\d{2}-\d{2}\s*(?:複核|更新)/i.test(label);
    };
    const firstSection = body.indexOf('<h2>');
    if (firstSection !== -1) {
      let intro = body.slice(0, firstSection);
      const notes = [...intro.matchAll(/<blockquote>[\s\S]*?<\/blockquote>/g)].map(x => x[0]).filter(isUpdate);
      if (notes.length) {
        let inserted = false;
        intro = intro.replace(/<blockquote>[\s\S]*?<\/blockquote>/g, block => {
          if (!isUpdate(block)) return block;
          if (inserted) return '';
          inserted = true;
          return `<details class="update-history"><summary>更新歷程（${notes.length} 筆）</summary><div class="update-history-content">${notes.join('')}</div></details>`;
        });
      }
      const rest = body.slice(firstSection).replace(/<blockquote>[\s\S]*?<\/blockquote>/g, block =>
        isUpdate(block) ? `<details class="update-history"><summary>查看相關更新</summary><div class="update-history-content">${block}</div></details>` : block);
      body = intro + rest;
    }
  }
  const plain = (html) => html.replace(/<[^>]*>/g, '').trim();
  const visualSteps = (table, mode) => {
    const rows = [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((row) =>
      [...row[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((cell) => plain(cell[1]))).filter((cells) => cells.length);
    const steps = rows.map((cells) => {
      if (mode === 'class') {
        const match = cells[1]?.match(/^(.+?)\s*×(\d+)$/);
        return { level: cells[0], name: match ? match[1] : cells[1], points: match ? match[2] : cells[2], note: match ? cells[2] : cells[3] };
      }
      if (mode === 'legacy-range') {
        const match = cells[1]?.match(/^(.+?)\s+(\d+)$/);
        return { level: `第 ${cells[0]} 點`, name: match?.[1], points: match?.[2] };
      }
      return { level: `步驟 ${cells[0]}`, name: cells[1], points: cells[2] };
    });
    if (!steps.length || steps.some((step) => !step.name || !/^\d+$/.test(step.points))) throw new Error(`無法解析配點表：${name}`);
    const total = steps.reduce((sum, step) => sum + Number(step.points), 0);
    if (total !== (mode === 'class' ? 51 : 16)) throw new Error(`配點總數不符：${name} ${total}`);
    if (mode === 'class') {
      return `<ol class="class-talent-steps">${steps.map((step) => {
        const match = step.name.match(/（([^）]+)）/);
        if (!match) throw new Error(`無法對照技能圖示：${name} ${step.name}`);
        const icon = classTalentIcon(classPages[name], match[1]);
        return `<li><span class="class-step-level">${step.level} 級</span><span class="class-step-icon" aria-hidden="true" style="background-image:url('${icon}')"></span><strong>${step.name}</strong><span class="class-step-points">投入 ${step.points} 點</span>${step.note ? `<span class="class-step-note">${step.note}</span>` : ''}</li>`;
      }).join('')}</ol>`;
    }
    return `<ol class="talent-steps">${steps.map((step, i) => `<li><span class="talent-step-icon" aria-hidden="true">${i + 1}</span><span class="talent-step-copy"><span class="talent-step-level">${step.level}</span><strong>${step.name}</strong><span class="talent-step-points">投入 ${step.points} 點</span></span></li>`).join('')}</ol>`;
  };
  if (classPages[name]) {
    const tablePattern = /<div class="table-wrap"><table>\s*<thead>\s*<tr>\s*<th[^>]*>等級<\/th>[\s\S]*?<\/table><\/div>/;
    let found = false;
    body = body.replace(name === '德魯伊升級攻略.md' ? new RegExp(tablePattern.source, 'g') : tablePattern, (table) => {
      found = true;
      return `<section class="talent-visual class-talent-guide" aria-label="逐級天賦圖解"><h3>逐級天賦圖解</h3><p>由上往下依等級投入；每列點數為該階段新增點數。圖示由 Wowhead CDN 載入，檔名參考 <a href="https://github.com/wowdev/wow-listfile">wowdev listfile</a>，無法載入時仍可依名稱配點。</p>${visualSteps(table, 'class')}<details class="talent-reference"><summary>查看 60 級完整天賦樹</summary>${classTree(classPages[name], table)}</details><details class="talent-reference"><summary>查看原始逐級配點表</summary>${table}</details></section>`;
    });
    if (!found) throw new Error(`找不到逐級天賦表：${name}`);
  }
  if (name === '傳承點數配點攻略.md') {
    let count = 0;
    body = body.replace(/<div class="table-wrap"><table>\s*<thead>\s*<tr>\s*<th[^>]*>(?:可用點數|順序)<\/th>[\s\S]*?<\/table><\/div>/g, (table) => {
      count++;
      const visual = visualSteps(table, count === 1 ? 'legacy-range' : 'legacy');
      return `${legacyTree(table, count === 1 ? 'legacy-range' : 'legacy')}<section class="talent-visual" aria-label="傳承配點圖解"><h3>傳承配點圖解</h3><p>依序投入；圖中數字代表步驟，並非遊戲內圖示或樹狀位置。<a href="https://www.x1x.tw/wow/legacy/">開啟完整傳承樹規劃器</a>，依本方案自行配點。</p>${visual}</section>${table}`;
    });
    if (count !== 3) throw new Error(`傳承配點表數量不符：${count}`);
  }
  const sections = [];
  body = body.replace(/<h2>([\s\S]*?)<\/h2>/g, (_, heading) => {
    const id = `section-${sections.length + 1}`;
    sections.push({ id, heading: heading.replace(/<[^>]*>/g, '') });
    return `<h2 id="${id}">${heading}</h2>`;
  });
  const contents = sections.length ? `<details class="contents" open><summary>本頁目錄</summary><nav aria-label="本頁目錄">${sections.map(({ id, heading }) => `<a href="#${id}">${heading}</a>`).join('')}</nav></details>` : '';
  const classLinks = ['戰士', '聖騎士', '獵人', '盜賊', '牧師', '薩滿', '法師', '術士', '德魯伊'];
  const classNav = classLinks.map((role) => `<a href="${role}升級攻略.html">${role}</a>`).join('');
  const document = `<!doctype html>\n<html lang="zh-Hant"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${safeTitle}</title><link rel="stylesheet" href="style.css"></head><body><a class="skip-link" href="#article">跳到攻略內容</a><header class="site-header"><div class="bar"><a class="brand" href="index.html"><span class="brand-mark" aria-hidden="true">W</span><span>魔獸永恆<small>攻略手札</small></span></a><nav class="primary-nav" aria-label="主要導覽"><a href="index.html#classes">職業攻略</a><a href="professions.html">專業技能</a><a href="index.html#resources">查證資料</a></nav></div></header><div class="layout"><aside class="sidebar">${contents}</aside><main id="article" tabindex="-1"><nav class="breadcrumbs" aria-label="所在位置"><a href="index.html">首頁</a><span aria-hidden="true">/</span><span>攻略內容</span></nav><article>${body}</article><footer><a href="index.html">回到攻略首頁</a><p>內容與來源日期請參考各篇攻略。</p></footer></main></div></body></html>\n`;
  fs.writeFileSync(path.join(outputDir, name.replace(/\.md$/, '.html')), document);
  if (name === 'Hotfix-官方熱修.md') {
    const dates = [
      ['2026-12-18', null, 'https://news.blizzard.com/en-gb/article/24315281/wow-forever-hotfixes-december-18-2026'], ['2026-12-17', null], ['2026-12-16', null], ['2026-12-15', null], ['2026-12-14', null], ['2026-12-11', null], ['2026-12-10', null, 'https://us.forums.blizzard.com/en/wow/t/wow-forever-raid-adjustments-%E2%80%93-december-10/2446356/1'], ['2026-12-09', null], ['2026-12-08', null], ['2026-12-07', 20], ['2026-12-04', 19], ['2026-12-03', 18], ['2026-12-01', 17], ['2026-11-25', 16], ['2026-11-23', 15],
      ['2026-11-20', 14], ['2026-11-19', 13], ['2026-11-17', 12],
      ['2026-11-16', 11], ['2026-11-13', 10], ['2026-11-12', 9],
      ['2026-11-11', 8], ['2026-11-10', 6], ['2026-11-09', 5],
      ['2026-11-06', 4], ['2026-11-05', 1],
    ];
    const entries = [...body.matchAll(/<h2 id="(section-\d+)">(\d{4}-\d{2}-\d{2})<\/h2>/g)];
    const official = 'https://us.forums.blizzard.com/en/wow/t/wow-forever-hotfixes-december-1-2026/2403040';
    for (let i = 0; i < dates.length; i++) {
      const [date, post, sourceUrl] = dates[i];
      const entryIndex = entries.findIndex((entry) => entry[2] === date);
      let summary = entryIndex < 0 ? '<p>此日期尚未整理中文重點，請直接查看官方完整公告。</p>' : body.slice(entries[entryIndex].index, entries[entryIndex + 1]?.index ?? body.length);
      summary = summary.replace(/<h2 id="section-\d+">\d{4}-\d{2}-\d{2}<\/h2>/, '<h2 id="summary">中文重點</h2>');
      const categories = [];
      summary = summary.replace(/<h3>([^<]+)<\/h3>/g, (_, heading) => {
        const id = `category-${categories.length + 1}`;
        categories.push({ id, heading });
        return `<h3 id="${id}">${heading}</h3>`;
      });
      const categoryNav = categories.length ? `<details class="contents" open><summary>本日分類</summary><nav aria-label="本日分類">${categories.map(({ id, heading }) => `<a href="#${id}">${heading}</a>`).join('')}</nav></details>` : '';
      const neighbors = [i > 0 ? `<a href="hotfix-${dates[i - 1][0]}.html">較新：${dates[i - 1][0]}</a>` : '', i + 1 < dates.length ? `<a href="hotfix-${dates[i + 1][0]}.html">較早：${dates[i + 1][0]}</a>` : ''].filter(Boolean).join('');
      const dateNote = date === '2026-11-12' ? '<p>此日期依官方論壇發文日期標示；該帖說明調整當日延後上線。</p>' : '';
      const article = `<h1>${date} 官方 Hotfix</h1><p>官方公告日期：${date}；實際生效時間請依所在地區與官方說明確認。</p>${dateNote}<p class="notice-link"><a href="${sourceUrl || `${official}${post ? `/${post}` : ''}`}">閱讀此日期的官方完整更新（英文）</a>。以下為網站已整理的部分中文重點。</p>${summary}<nav class="hotfix-pagination" aria-label="其他日期">${neighbors}</nav>`;
      const page = document.replace(`<aside class="sidebar">${contents}</aside>`, `<aside class="sidebar"><a href="Hotfix-官方熱修.html">查看所有日期</a>${categoryNav}</aside>`).replace(`<article>${body}</article>`, `<article>${article}</article>`).replace(`<title>${safeTitle}</title>`, `<title>${date} Hotfix｜魔獸永恆攻略</title>`).replace('<span>攻略內容</span></nav>', `<a href="Hotfix-官方熱修.html">Hotfix 日期索引</a><span aria-hidden="true">/</span><span>${date}</span></nav>`);
      fs.writeFileSync(path.join(outputDir, `hotfix-${date}.html`), page);
    }
    // Preserve links published before the missing dates were added.
    const legacyAnchors = ['2026-12-01', '2026-11-25', '2026-11-23', '2026-11-20', '2026-11-16', '2026-11-13', '2026-11-10'];
    const list = dates.map(([date], i) => {
      const legacyIndex = legacyAnchors.indexOf(date);
      return `<li${legacyIndex >= 0 ? ` id="section-${legacyIndex + 1}"` : ''}><a href="hotfix-${date}.html"><time datetime="${date}">${date}</time><span>${i === 0 ? '最新公告' : '查看當日公告'}</span></a></li>`;
    }).join('');
    const index = `<h1>官方 Hotfix 日期索引</h1><p>依公告日期由新到舊排列。選擇日期後可查看本站已整理的重點，並連至該日官方完整公告。</p><blockquote><p>查核日期：2026-12-28（台灣時間）。實際生效時間可能依地區與例行維護而不同。11 月 12 日依官方論壇發文日期標示。</p></blockquote><p class="notice-link"><a href="法師升級攻略.html">12 月 22 日法師調整：有客戶端資料比對，各區生效待確認</a></p><p class="notice-link"><a href="職業調整預告-20261207.html">12 月 4 日與 7 日職業調整：官方已確認上線</a></p><p class="notice-link"><a href="套裝效果變動-20261204.html">12 月 4 日團隊套裝變動：第三方報導，待驗證</a></p><ol class="hotfix-list">${list}</ol><p><a href="${official}">查看暴雪官方累積公告</a></p>`;
    const indexPage = document.replace(`<aside class="sidebar">${contents}</aside>`, '<aside class="sidebar"></aside>').replace(`<article>${body}</article>`, `<article>${index}</article>`).replace(`<title>${safeTitle}</title>`, '<title>官方 Hotfix 日期索引｜魔獸永恆攻略</title>');
    fs.writeFileSync(path.join(outputDir, 'Hotfix-官方熱修.html'), indexPage);
  }
  if (name === '全職業1-60升級攻略彙整.md') {
    overviewDocument = document;
  }
  if (name === 'Forever專業技能1-300升級攻略.md') {
    professionDocument = document;
    const sectionsHtml = [...body.matchAll(/<h2 id="(section-\d+)">([^<]+)<\/h2>/g)];
    const intro = body.slice(body.indexOf('</h1>') + 5, sectionsHtml[0].index);
    const professions = ['裁縫', '鍛造', '附魔', '工程學', '鍊金術', '烹飪', '製皮'];
    for (const profession of professions) {
      const index = sectionsHtml.findIndex((entry) => entry[2] === profession);
      if (index < 0 || !sectionsHtml[index + 1]) throw new Error(`找不到專業技能章節：${profession}`);
      let content = body.slice(sectionsHtml[index].index, sectionsHtml[index + 1].index);
      let count = 0;
      const subheadings = [];
      content = content.replace(/<h3>([\s\S]*?)<\/h3>/g, (_, heading) => {
        const id = `topic-${++count}`;
        subheadings.push({ id, heading: heading.replace(/<[^>]*>/g, '') });
        return `<h3 id="${id}">${heading}</h3>`;
      });
      const subnav = subheadings.length ? `<details class="contents" open><summary>本篇目錄</summary><nav aria-label="本篇目錄">${subheadings.map(({ id, heading }) => `<a href="#${id}">${heading}</a>`).join('')}</nav></details>` : '';
      const article = `<h1>${profession} 1～300 升級攻略</h1>${intro}<p class="notice-link">閱讀前請確認 <a href="Forever專業技能1-300升級攻略.html#section-1">官方熱修補充</a>與<a href="Forever專業技能1-300升級攻略.html#section-9">共通檢查</a>。</p>${content}`;
      const page = document.replace(`<aside class="sidebar">${contents}</aside>`, `<aside class="sidebar">${subnav}</aside>`).replace(`<article>${body}</article>`, `<article>${article}</article>`).replace(`<title>${safeTitle}</title>`, `<title>${profession} 1～300 升級攻略｜魔獸永恆</title>`).replace('<span>攻略內容</span></nav>', `<a href="professions.html">專業技能</a><span aria-hidden="true">/</span><span>${profession}</span></nav>`);
      fs.writeFileSync(path.join(outputDir, `profession-${profession}.html`), page);
    }
  }
}

const roleCards = [
  ['戰士', '武器 32／19／0', '雙手武器、近戰任務'], ['聖騎士', '懲戒 12／8／31', '穩健單練、祝福與聖印'],
  ['獵人', '野獸控制 31／20／0', '遠程作戰與寵物管理'], ['盜賊', '戰鬥 16／35／0', '近戰、潛行與控制'],
  ['牧師', '暗影升級', '野外傷害與法力管理'], ['薩滿', '增強 4／36／11', '近戰、圖騰與治療'],
  ['法師', '冰霜 12／0／39', '遠程控制與風箏'], ['術士', '痛苦 40／11／0', '持續傷害、汲取與惡魔'],
  ['德魯伊', '野性與平衡／恢復', '近戰、遠程與副本治療'],
];
const professions = ['裁縫', '鍛造', '附魔', '工程學', '鍊金術', '烹飪', '製皮'];
const cards = (items) => items.map(([title, subtitle, description, href]) => `<a class="directory-card" href="${href}"><span>${subtitle}</span><h3>${title}</h3><p>${description}</p><b>閱讀攻略</b></a>`).join('');
const professionCards = cards(professions.map((name) => [name, '專業技能 1～300', '查看訓練師、升級路線與待核對事項。', `profession-${name}.html`]));
const roleGrid = cards([...roleCards.map(([name, route, description]) => [name, route, description, `${name}升級攻略.html`]), ['深防護戰士', '任務與副本坦克', '逐級天賦、坦克手法與裝備建議。', '戰士深防護升級攻略.html'], ['戒律牧師', '副本治療', '逐級天賦、治療手法與裝備建議。', '牧師戒律副本治療升級攻略.html'], ['元素薩滿', '遠程法術升級', '逐級天賦、法力管理與圖騰建議。', '薩滿元素升級攻略.html'], ['冰霜 AOE 法師', '野外刷怪升級', '逐級天賦、拉怪操作與候選練等地點。', '法師冰霜AOE刷怪升級攻略.html']]);
function directoryPage(template, title, content) {
  return template.replace(/<title>[^<]*<\/title>/, `<title>${title}｜魔獸永恆攻略</title>`).replace(/<div class="layout">[\s\S]*<\/div><\/body>/, `<main class="directory" id="article">${content}</main><footer class="directory-footer">非官方玩家整理。請依攻略內的日期、來源與遊戲現況判斷。</footer></body>`);
}
if (overviewDocument) {
  const home = `<section class="directory-hero"><div><p class="overline">非官方玩家攻略</p><h1>選擇你的路線，<br>開始下一段冒險。</h1><p>依職業、玩法與專業技能找到適合的升級攻略。每篇都保留來源、適用條件與待確認事項。</p><div class="hero-actions"><a class="button-primary" href="#classes">瀏覽職業攻略</a><a class="button-secondary" href="professions.html">查看專業技能</a></div></div><aside class="hero-note"><strong>閱讀攻略之前</strong><p>天賦路線是各作者的建議，請留意遊戲版本、角色條件與來源日期。</p><a href="全職業1-60升級攻略彙整.html">比較九職業路線</a></aside></section><section class="directory-section" id="classes"><div class="section-heading"><div><p class="overline">1～60 級</p><h2>職業攻略</h2><p>選擇職業，查看完整天賦順序、玩法與升級建議。</p></div><a href="全職業1-60升級攻略彙整.html">查看九職業比較</a></div><div class="directory-grid">${roleGrid}</div></section><section class="directory-section" id="professions"><div class="section-heading"><div><p class="overline">1～300 級</p><h2>專業技能</h2><p>依專業查閱路線與材料，先確認遊戲內配方。</p></div><a href="professions.html">瀏覽全部專業</a></div><div class="profession-links">${professions.map(name => `<a href="profession-${name}.html">${name}</a>`).join('')}</div></section><section class="directory-section" id="resources"><div class="section-heading"><div><p class="overline">來源與查證</p><h2>資料如何整理</h2><p>攻略依據與尚未確認的項目，請參考核對紀錄。</p></div></div><div class="directory-grid">${cards([['傳承點數配點攻略', '帳號成長', '依練級、採集製作與滿級活動選擇傳承特長。', '傳承點數配點攻略.html'], ['官方 Hotfix 重點', '官方更新', '依公告日期由新到舊查看職業、專業與遊戲調整。', 'Hotfix-官方熱修.html'], ['首個團隊副本套裝變動', '第三方報導・待驗證', '查看 12 月 4 日套裝效果觀察及來源狀態。', '套裝效果變動-20261204.html'], ['攻略核對紀錄', '查證資料', '查閱來源、核對範圍與尚未確認的事項。', '攻略核對紀錄.html'], ['雙來源核對報告', '歷史紀錄', '查看職業攻略的來源比較與差異。', '全職業攻略雙來源核對報告-20261125.html']])}</div></section>`;
  fs.writeFileSync(path.join(outputDir, 'index.html'), directoryPage(overviewDocument, '攻略首頁', home));
}
if (professionDocument) {
  const home = `<section class="subpage-intro"><nav class="breadcrumbs" aria-label="所在位置"><a href="index.html">首頁</a><span aria-hidden="true">/</span><span>專業技能</span></nav><p class="overline">專業技能 1～300</p><h1>選擇你的專業</h1><p>選擇一個專業，查看訓練師、升級路線與材料。製作次數及配方需以遊戲內現況確認。</p><a href="Forever專業技能1-300升級攻略.html">查看完整攻略、官方熱修與共通檢查</a></section><section class="directory-section"><div class="directory-grid">${professionCards}</div></section>`;
  fs.writeFileSync(path.join(outputDir, 'professions.html'), directoryPage(professionDocument, '專業技能', home));
}
