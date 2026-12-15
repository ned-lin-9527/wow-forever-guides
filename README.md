# 魔獸世界：永恆攻略

繁體中文職業升級與專業技能攻略。內容、查核日期與適用限制請參閱各篇攻略。

- [全職業 1–60 升級攻略彙整](全職業1-60升級攻略彙整.md)
- [戰士深防護 1–60 升級攻略](戰士深防護升級攻略.md)
- [專業技能 1–300 升級攻略](Forever專業技能1-300升級攻略.md)
- [傳承點數配點攻略](傳承點數配點攻略.md)
- [攻略核對紀錄](攻略核對紀錄.md)
- [官方 Hotfix 重點（新至舊）](Hotfix-官方熱修.md)
- [12 月 4 日與 7 日職業調整（官方已確認上線）](職業調整預告-20261207.md)
- [12 月 4 日套裝效果變動（第三方報導、待驗證）](套裝效果變動-20261204.md)

網站將 Hotfix 整理為日期索引及獨立分頁。中文重點由上述 Markdown 建置，每頁另連至當日官方完整英文公告；更新時同步維護 `build-html.cjs` 的日期與官方文章連結。
- [專案交接與維護說明](docs/AI-Agent-專案交接.md)

## 本機建置

需要 Node.js 22.12 或更新版本。專案內附建置所需的 marked 套件封存檔，可離線安裝。

```sh
npm ci --offline --ignore-scripts --no-audit --no-fund
npm run build
```

開啟 `html/index.html` 即可瀏覽。首頁提供職業索引與專業分類；職業及傳承攻略的天賦樹依 `data/zephras-talents-1.60.1.71346.json` 與各攻略表格建置，圖示從 Zephras 載入，離線或外站無法連線時可能不顯示；各專業分頁由同一份「專業技能攻略」自動產生，請修改 Markdown 原稿後重新建置，勿直接修改產生的分頁。原攻略完整頁面與既有網址仍保留。建置不會刪除已移除來源的舊 HTML，需自行核對。

## 網站發佈

GitHub Pages 使用 GitHub Actions 發佈：在儲存庫的 Settings → Pages 將 Build and deployment 的 Source 設為 GitHub Actions。推送至 `main` 後，工作流程會重新建置並部署 `html/`；也可從 Actions 手動執行。
