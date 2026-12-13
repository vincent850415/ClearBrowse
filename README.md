# ClearBrowse 淨覽

適用於 Chrome 與 Microsoft Edge 的 Manifest V3 擴充功能。攔截廣告請求、隱藏廣告版位與全頁點擊遮罩，並可針對個別網站調整彈窗及新分頁防護。

![淨覽工具列面板的淺色與深色外觀](brand/panel-preview.png)

## 安裝

1. 下載並解壓縮此儲存庫，或使用 Git 複製到本機。
2. 在 Chrome 開啟 `chrome://extensions/`，或在 Edge 開啟 `edge://extensions/`，啟用開發人員模式。
3. 選擇「載入未封裝項目」，指定含有 `manifest.json` 的 [extension](extension/) 資料夾。
4. 釘選淨覽並重新整理已開啟的網頁。

需要 Chromium 120 以上版本，安裝時無須建置。更新既有安裝時請保留原資料夾，在原擴充功能卡片按「重新載入」。

## 使用與開發

- [操作說明、權限與隱私](README.txt)
- [開發與測試流程](.codex/README.md)
- [廣告規則維護](.codex/filters.md)

本專案使用 The EasyList authors 的部分 EasyList 規則。衍生規則依 CC BY-SA 3.0 發布，詳見[來源與授權聲明](extension/filters/NOTICE.txt)。
