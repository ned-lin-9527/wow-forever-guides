// Talent layout data: Zephras, CC BY 4.0, https://zephras.com/data/ (adapted).
// Game names and icons are Blizzard Entertainment's intellectual property.
const data = require('./data/zephras-talents-1.60.1.71346.json');
const iconNames = require('./data/class-icon-names.json');
function classIconUrl(id) { const name=iconNames[id]; if(!name || !/^[a-z0-9_]+$/.test(name)) throw Error(`unknown class icon ${id}`); return `https://wow.zamimg.com/images/wow/icons/large/${name}.jpg`; }
const classNames = { Arms:'武器', Fury:'狂怒', Protection:'防護', Holy:'神聖', Retribution:'懲戒', 'Beast Mastery':'野獸控制', Marksmanship:'射擊', Survival:'生存', Assassination:'刺殺', Combat:'戰鬥', Subtlety:'敏銳', Discipline:'戒律', Shadow:'暗影', 'Shadow Magic':'暗影', Elemental:'元素', 'Elemental Combat':'元素', Enhancement:'增強', Restoration:'恢復', Arcane:'秘法', Fire:'火焰', Frost:'冰霜', Affliction:'痛苦', Demonology:'惡魔學識', Destruction:'毀滅', Balance:'平衡', 'Feral Combat':'野性戰鬥' };
const legacyNames = {'Professions':'專業技能','Adventure':'冒險','Resourcefulness':'精明'};
const legacyLabels = {'Working Overtime':'加班','Bountiful Harvest':'豐碩收割','Bartering':'講價','Dedicated Study':'鑽研','Performance Bonus':'績效獎勵','Master Chef':'大廚師','Luremaster':'誘餌大師','Well Rested':'充分休息','Talented':'天分','Thrill of Adventure':'冒險快感','Field Guide':'野外指南','Frequent Flier':'飛行常客','High Alert':'高度警戒','Field Medicine':'戰地醫療','Gourmand':'美食家','The Quick and the Dead':'生者與死者','Permanence':'持久','Reinforce':'強化','Reagent Economy':'材料經濟','Diplomat':'外交官','For Great Honor':'無上的榮耀','Unknown':'未來更新'};
const esc = value => String(value).replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const text = html => html.replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&#39;/g,"'").trim();
function cells(table) { return [...table.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map(r=>[...r[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map(x=>text(x[1]))).filter(x=>x.length); }
function tree(title,nodes,arrows,ranks,labels,landscape=false){
 const valid=nodes.filter(n=>!n.notYetAvailable); const ids=new Map(valid.map(n=>[n.id,n]));
 const cols=4,rows=landscape?4:7;
 const lines=arrows.filter(a=>ids.has(a.from)&&ids.has(a.to)).map(a=>{const u=ids.get(a.from),v=ids.get(a.to);const x1=(u.column-.5)*100,y1=(u.row-1)*100+23,x2=(v.column-.5)*100,y2=(v.row-1)*100+23; const dx=x2-x1,dy=y2-y1,len=Math.hypot(dx,dy), px=x1+dx*.72,py=y1+dy*.72,ux=dx/len,uy=dy/len; return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/><polygon points="${px+ux*6},${py+uy*6} ${px-ux*6-uy*5},${py-uy*6+ux*5} ${px-ux*6+uy*5},${py-uy*6-ux*5}"/>`;}).join('');
 const points=valid.reduce((n,x)=>n+(ranks[x.id]||0),0);
 const tiles=valid.map(n=>{const rank=ranks[n.id]||0,label=labels[n.id]||legacyLabels[n.name]||n.name; return `<div class="tree-node ${rank?'is-selected':''}" style="--row:${n.row};--col:${n.column}" title="${esc(label)} (${esc(n.name)})：${rank}/${n.maxRank}"><span class="tree-icon" style="background-image:url('${landscape ? `https://zephras.com/talents/icons/${Number(n.icon)}.jpg?v=3` : classIconUrl(n.icon)}')" aria-hidden="true"></span><b>${rank}/${n.maxRank}</b><span class="tree-node-label">${esc(label)}</span></div>`;}).join('');
 return `<section class="tree-panel"><h4>${esc(title)} <span>${points} 點</span></h4><div class="tree-grid" style="--rows:${rows}"><svg viewBox="0 0 ${cols*100} ${rows*100}" preserveAspectRatio="none" aria-hidden="true">${lines}</svg>${tiles}</div></section>`;
}
function classTalentIcon(token, name){
 const c=data.classes.find(x=>x.token===token); if(!c)throw Error(`unknown class ${token}`);
 name=text(name);
 const matches=c.talents.filter(x=>x.name.toLowerCase()===name.toLowerCase());
 if(matches.length!==1 || !Number.isInteger(matches[0].icon) || matches[0].icon<=0)throw Error(`talent icon unavailable ${token}: ${name}`);
 return classIconUrl(matches[0].icon);
}
function classTree(token,table){
 const c=data.classes.find(x=>x.token===token);if(!c)throw Error(`unknown class ${token}`);
 const ranks={},labels={};let total=0;
 for(const row of cells(table)){
  const m=row[1]?.match(/^(.+?)（([^）]+)）(?:\s*×(\d+))?$/);if(!m)throw Error(`unrecognised talent ${token}: ${row[1]}`);
  const matches=c.talents.filter(x=>x.name.toLowerCase()===m[2].toLowerCase());if(matches.length!==1)throw Error(`ambiguous talent ${token}: ${m[2]}`);
  const n=matches[0], num=Number(m[3]||row[2]); if(!Number.isInteger(num)||num<1)throw Error(`invalid rank ${token}: ${row[1]}`);
  ranks[n.id]=(ranks[n.id]||0)+num; labels[n.id]=m[1]; total+=num;
  if(ranks[n.id]>n.maxRank)throw Error(`rank exceeds cap ${token}: ${n.name}`);
 }
 if(total!==51)throw Error(`class points ${token}: ${total}`);
 const panels=c.trees.map(t=>tree(`${classNames[t.name]||t.name} ${t.name}`,c.talents.filter(n=>n.tree===t.index),c.arrows,ranks,labels)).join('');
 return `<section class="talent-trees"><h3>60 級天賦樹</h3><p>亮框為攻略配置；數字為已投入／上限。箭頭表示來源資料的前置連結；可左右滑動查看三系，逐級點法請看上方順序。未啟用傳承「天分」。</p><div class="trees-scroll"><div class="trees-row">${panels}</div></div>${credit(true)}${token === 'warrior' ? '<p class="tree-credit">戰士 Iron Will 上限依<a href="https://us.forums.blizzard.com/en/wow/t/wow-forever-hotfixes-december-15-2026/2403040">官方 12 月 15 日 Hotfix</a>單獨調整為 3 點；其餘樹狀資料仍以基礎版本為準。</p>' : ''}<p><a href="https://www.wowhead.com/forever/tw/talent-calc/${token}">前往 Wowhead 天賦模擬器</a>（需自行輸入配點）</p></section>`;
}
function legacyTree(table,mode){
 const all=data.legacy.trees.flatMap(t=>t.perks);const ranks={},labels={};let total=0;
 for(const row of cells(table)){
  const m=mode==='legacy-range'?row[1].match(/^(.+?)\s+(\d+)$/):null; const label=m?m[1]:row[1], num=Number(m?m[2]:row[2]);
  const matches=all.filter(x=>legacyLabels[x.name]===label&&!x.notYetAvailable);if(matches.length!==1||!Number.isInteger(num))throw Error(`legacy mapping: ${label}`);
  const n=matches[0];ranks[n.id]=(ranks[n.id]||0)+num;labels[n.id]=label;total+=num;if(ranks[n.id]>n.maxRank)throw Error(`legacy rank: ${label}`);
 }
 if(total!==16)throw Error(`legacy points: ${total}`);
 const panels=data.legacy.trees.map(t=>tree(legacyNames[t.name]||t.name,t.perks,t.arrows,ranks,labels,true)).join('');
 return `<section class="talent-trees"><h3>傳承天賦樹</h3><p>亮框為本方案；數字為已投入／上限，箭頭為資料中的前置關係，可左右滑動查看三系；請依下表順序投入。</p><div class="trees-scroll"><div class="trees-row">${panels}</div></div>${credit()}<p><a href="https://www.x1x.tw/wow/legacy/">前往傳承規劃器</a>（需自行輸入配點）</p></section>`;
}
function credit(isClass=false){return '<p class="tree-credit">樹狀資料：<a href="https://zephras.com/data/">Zephras</a>，<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>，已依攻略配點及繁中名稱改編；資料版本 1.60.1.71346。'+(isClass ? '職業圖示由 Wowhead CDN 載入，檔名依 <a href="https://github.com/wowdev/wow-listfile">wowdev listfile</a> 對照。' : '圖示由 Zephras 載入。')+'遊戲圖示及名稱 © Blizzard Entertainment。資料未經遊戲內實測。</p>';}
module.exports={classTree,legacyTree,classTalentIcon};
