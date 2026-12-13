# ClearBrowse 淨覽 專案工作流程

## 開始工作

從含有 [AGENTS.md](../AGENTS.md) 的 `ClearBrowse` Git 儲存庫根目錄啟動 Codex。開新對話後可請它列出已讀的專案指引，確認有載入「ClearBrowse 淨覽」的規則。

依 [OpenAI 的 AGENTS.md 指南](https://learn.chatgpt.com/docs/agent-configuration/agents-md)，常駐指令放在根目錄，這裡的維護手冊由該檔連結。依 [Codex 設定指南](https://learn.chatgpt.com/docs/config-file/config-basic)，專案若需要覆寫設定，可在受信任專案使用 `.codex/config.toml`。目前沿用個人設定，無須指定模型、權限或沙箱。

本機專案已移至 `ClearBrowse`。若 Chrome 仍從舊路徑載入，請保留指向新目錄的 Windows 目錄連結。兩個路徑共用同一份原始碼。更新時在原有擴充功能卡片按「重新載入」，避免重複安裝。

## 自動驗證

在根目錄使用 Node.js 20 以上執行。安裝擴充功能本身無須 Node.js。

| 命令 | 驗證範圍 |
| --- | --- |
| `node tests/run.mjs` | 主機解析、模式、鎖站、模擬 worker、點擊遮罩與廣告規則。只需 Node.js |
| `node tests/browser.mjs` | Chromium 真實載入、DNR、網路請求、CSS、框架、面板與設定切換 |
| `node tests/demo.mjs` | 啟動本機示範頁，用 Chrome 或 Edge 進行手動驗收 |

瀏覽器測試需能從 Node.js 載入 `playwright` 並已安裝對應的 Chromium。若開發環境已有兩者，直接執行。若有 npm，可在 PowerShell 建立獨立測試工具目錄。

```powershell
$toolsDir = Join-Path $env:TEMP 'clearbrowse-playwright'
npm install --prefix $toolsDir --no-save playwright
$env:NODE_PATH = Join-Path $toolsDir 'node_modules'
node (Join-Path $env:NODE_PATH 'playwright/cli.js') install chromium --no-shell
node tests/browser.mjs
```

此測試複製擴充功能到暫存資料夾，使用全新設定檔，把測試站與模擬廣告網域解析到 127.0.0.1。核對伺服器實際收件、畫面可見性及瀏覽器的規則比對結果。通過只代表這些本機案例。

## 更新品牌圖示

修改 [ClearBrowse 淨覽 SVG 母版](../brand/clearbrowse.svg) 後，從根目錄執行以下命令。只有重新輸出或比對圖示時需要 `sharp`。若尚未安裝，可沿用上方的測試工具目錄，使用 `npm install --prefix $toolsDir --no-save playwright sharp@0.35.5`。

```powershell
node scripts/build-icons.mjs
node scripts/build-icons.mjs --check
```

腳本依 `manifest.json` 的 `icons` 和 `action.default_icon` 輸出各尺寸 PNG，24 px 以下移除外圍透明留白。工具列、管理頁和面板共用這些檔案。執行 `node tests/browser.mjs` 確認瀏覽器能解碼圖示且尺寸正確。

## 手動驗收

1. 在測試用瀏覽器設定檔載入未封裝的 `extension/`，開啟示範伺服器印出的網址。確認面板首頁顯示正確網域，「全域設定」底部版本與 manifest 一致。檢查深淺色、鍵盤焦點及返回按鈕。
2. 「測試頁面廣告」應顯示一般文字和可點擊按鈕，四個橘色版位均隱藏，廣告腳本未載入。關閉「攔截頁面廣告」並按「重新載入」，四個版位及腳本應恢復。再恢復攔截。
3. 在「加強」模式開啟「測試全頁廣告遮罩」。預期顯示 2 / 2，按鈕仍可點擊。切換全域廣告開關並重整，遮罩防護應維持。
4. 回示範首頁測試彈窗、普通連結及表單。在「網站清單」分別測試新增、移除、重複及錯誤網址。確認「放行彈窗」和「鎖定分頁」互斥，返回面板首頁的開關狀態一致。回到廣告測試頁確認廣告設定獨立。變更設定後均重整。
5. 還原測試前設定，按 Ctrl+C 結束伺服器。若圖示出現驚嘆號，檢查擴充功能頁的載入錯誤、網站存取權、worker 錯誤和面板的重試結果。

## 發布檢查

確認 [使用說明](../README.txt) 版本、權限及按鈕名稱符合實際介面。從乾淨的 `extension/` 副本載入，檢查是否缺少資源或出現規則警告。更新既有安裝時保留原載入路徑。需要更新清單時依[廣告規則維護](filters.md)操作。
