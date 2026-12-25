# 專案交接（dodge-99）

## 目標與使用情境
致敬經典 99 秒反應生存玩法的原創極簡幾何躲子彈靜態 Web App，面向手機單手直握與電腦鍵盤／滑鼠雙端公平競技。

## 使用者已確認的偏好、專案例外及原因
- 命名：`dodge-99`（英文 `Dodge 99`、繁中 `極限閃避 99`）。
- 操控：手機採用「限速全域 1.25× 相對拖曳＋下方天然拇指墊」，電腦支援方向鍵／WASD 與左鍵相對拖曳（`？` 可選游標直接跟隨），全平台共用 `MAX_SPEED = 315` 與連續碰撞偵測。
- 玩法：路線 2 幾何波次（直線彈→虛線狙擊→菱形分裂→缺口彈牆→99.00s 結業超頻）、一命即死零技能、擦彈輕回饋、死前 2 秒殘影與致命彈道復盤、Daily Seed 今日挑戰與 `#seed=` 分享。
- 視覺：預設深色精密儀表，於 `？` 支援淺色無印雷達／跟隨系統切換。
- 捷徑與多份安裝評估：僅支援 `#seed=` 與 `#mode=` 挑戰直達連結；不設 Siri 捷徑與多份安裝（單局反應遊戲無多組獨立紀錄需求）。

## 檔案分工、資料保存、版本與快取機制
- `index.html` / `style.css` / `app.js`：主畫面、雙端響應式儀表、Canvas 60fps 彈幕引擎與操控系統。
- `locales.js`：完整 18 語系（含 `ar` RTL 與 R034 分段加粗說明）。
- `site.js` / `sw.js` / `download.js` / `versions.js` / `version.js`：沿用 webapp-kit 雙快取隔離（瀏覽器自動／安裝版手動）、`Ctrl+S`/`⌘S` 離線單檔、歷史版本與正式站 GoatCounter。
- 資料保存：`localStorage` 僅存 `dodge-99.language` 與 `dodge-99.state`（含 `schemaVersion: 1`，全程 `try/catch` 安全降級）。

## 單檔離線版產生與驗收、授權和素材來源
- `node tools/offline.mjs` 產生完全零外部依賴的 `offline.html`，保留 MIT 全文與 `by TaiOne` 署名。
- 授權與素材詳見 `docs/RIGHTS.md`。

## 本機預覽、測試、建置及發布指令
```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```

## GitHub 儲存庫、分支、Pages 來源、正式網址
- 儲存庫：`https://github.com/peterkuo/dodge-99`（公開、`main` 根目錄）
- 正式網址：`https://peterkuo.github.io/dodge-99/`

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：19/19 PASS（0 fail, 0 skip），涵蓋 18 語系、離線單檔、雙快取隔離、GoatCounter 隱私隔離、歷史版本封存檢查與零孤兒互動控件。
- `node ../webapp-kit/tools/stability-lint.mjs dodge-99`：PASS（0 error, 0 warn）。
- `node ../webapp-kit/tools/stability-smoke.mjs dodge-99`：PASS 5/5 gates（無頭瀏覽器 0 console.error/pageerror、損毀 localStorage 容錯、3 視窗溢位檢查、`file://` 離線單檔與快速連點防呆）。
- 待實機確認：iPhone Safari / 主畫面頂端清晰度、觸覺震動手感與 iOS 邊緣手勢實際體感。

## 已知限制與下一步
- 純靜態前端無雲端排行榜，以 Daily Seed 分享連結實現零上傳公平競技。
