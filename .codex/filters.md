# 廣告規則維護

## 分辨漏擋與誤擋

| 問題 | 修改位置 | 應確認的行為 |
| --- | --- | --- |
| 廣告請求仍送出 | `extension/placements.json` | 優先限定來源、資源類型或特定路徑。保留頂層導覽及一般 API |
| 廣告已攔截但版位留白 | `extension/placements.css` | 找最小且穩定的廣告容器，測試動態插入和正常鄰近內容 |
| 本站放行或全域開關異常 | `extension/ads.mjs`、`worker.js` | 比對儲存值、已啟用規則集、動態規則和已註冊的 CSS |
| 近透明遮罩攔走點擊 | `extension/overlay.js`、`overlay.css` | 同時測試真正遮罩和正常按鈕、框架 |
| 內嵌播放器另開廣告 | `extension/placements.css`、`player.js`、`ads.mjs`、`target.mjs` | 確認頂層來源、播放器來源與空白子框架的歸屬，保留其他嵌入站的正常連結 |

播放器測試使用 `tests/player-demo.html`，由 `tests/browser.mjs` 在本機模擬跨網域框架。檢查重建的透明層、兩種提示、同頁導覽、表單及新分頁。實站播放器會拒絕帶 sandbox 限制的文件，請維持原始 CSP。處理來源事件時，`tabs.onCreated` 可能先於含來源框架的 `webNavigation.onCreatedNavigationTarget` 抵達，需保留後者的來源資訊。

瀏覽器依 [Chrome declarativeNetRequest 文件](https://developer.chrome.com/docs/extensions/reference/api/declarativeNetRequest/) 套用兩個靜態規則集。安裝或升級時 worker 重新套用開關。動態規則保留給本站廣告放行，使用優先級 2 的 `allowAllRequests`，限頂層 HTTP(S) 完整主機。封鎖規則使用預設優先級 1。CSS 在文件開始時注入，每個框架各自比對網址。修改後要重新載入頁面。

## 更新 EasyList 快照

由開發者更新，擴充功能執行時不抓清單。更新前查看 [EasyList 授權](https://easylist.to/pages/licence.html)。保留衍生檔的作者、來源、修改方式及 CC BY-SA 3.0 標示。

```powershell
$list = Join-Path $env:TEMP 'clearbrowse-easylist.txt'
curl.exe -fLsS https://easylist.to/easylist/easylist.txt -o $list
node scripts/build-filters.mjs $list
node scripts/build-filters.mjs $list --check
node tests/run.mjs
node tests/browser.mjs
```

建置只接收本機文字檔。只轉換純網域與第三方限定網域，保留第三方條件，排除整頁導覽。隱藏規則只採用含廣告特徵的簡單通用 ID 或 class，遇到相同的簡單例外選擇器會整條略過。未實作完整的站點例外、腳本或進階語法。原始清單內容不會直接當作可執行程式或任意 CSS。

檢查 `extension/filters/NOTICE.txt` 的版本、SHA-256 和數量變化，以及新增網域是否涵蓋一般 CDN、登入或付款服務。上游檔案會改變，重現舊版需使用雜湊相同的快照。`--check` 只比對三個產物，沒有寫入動作。若規則有問題，修正轉換腳本或自訂規則後重跑驗證。
