# ClearBrowse 淨覽 開發指引

「ClearBrowse 淨覽」是免建置的 Manifest V3 擴充功能。從包含本檔的目錄執行命令。使用者介面、操作文件及交付摘要使用繁體中文。

## 修改前先定位

- `extension/` 是完整載入目錄，`manifest.json` 決定版本、最低 Chromium 版本和權限。操作與升級說明在 `README.txt`。
- 設定與腳本註冊由 `rules.mjs`、`ads.mjs` 描述，`worker.js` 負責循序套用、儲存及失敗復原。新增欄位需有舊設定的預設值，修改其他選項時也要保留。
- `guard.js`、`links.js` 處理彈窗與連結，`target.mjs` 只根據瀏覽器回報的來源關閉鎖站開出的目標分頁。保留手動點擊、登入、付款與正常表單的回歸測試。
- `overlay.js` 和 `overlay.css` 處理全頁點擊遮罩。兩者的特徵要一致。遮罩數字只計本頁遮罩。
- `panel.*` 是工具列介面。彈窗白名單、鎖站、廣告放行的語意不同。加入彈窗白名單會解除該站鎖定，廣告設定獨立。
- 修改廣告規則先讀 [.codex/filters.md](.codex/filters.md)。自訂規則改 `extension/placements.*`。由 `scripts/build-filters.mjs` 產生的 `extension/filters/` 請透過腳本更新。

## 驗證與交付

- 使用 Node.js 20 以上，在根目錄執行 `node tests/run.mjs`。動到瀏覽器 API、CSS、規則或面板時，另跑 `node tests/browser.mjs`。環境準備及手動測試見 [.codex/README.md](.codex/README.md)。
- 新增規則同時測試命中與近似但正常的內容。廣告封鎖排除頂層導覽，本站放行逐一比對完整主機名稱。避免新增不必要的權限、遠端程式碼或瀏覽紀錄。
- 變更安裝流程、權限或面板操作時同步更新 `README.txt`。打包保留 `filters/NOTICE.txt`，排除瀏覽器產生的 `_metadata/`。
- 回報實際執行的測試，分清 Node 模擬、隔離瀏覽器與真實網站觀察。寫明未驗證範圍。
