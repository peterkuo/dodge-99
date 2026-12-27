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
- 本機分支與提交：`main` @ `25c54b19f1e5257916a390e5bab1405ea858c7df`（`v001` 已提交，無未驗收程式碼修改）。
- 預定儲存庫：`https://github.com/peterkuo/dodge-99`（公開、`main` 根目錄，尚未建立）
- 預定正式網址：`https://peterkuo.github.io/dodge-99/`
- 發布阻礙與恢復條件：2026-12-25 16:42 嘗試 `gh repo create` 時觸發 GitHub `createRepository` 次要速率限制（`gh-throttle.mjs` 顯示冷卻至 `2026-12-25T09:08:29.923Z`，台灣時間 **17:08:30**）。待冷卻解除後沿用已驗收的 `v001` 直接建倉、推送 `main`、啟用 Pages、驗收正式站並同步兩份清單（`webApps` 與 Local）。

## 本機預覽與實機測試
- 獨立區網預覽已啟動並實測回傳 `HTTP 200 OK`：`http://192.168.1.25:4429/`（指令：`node tools/preview.mjs --lan 192.168.1.25 4429`）。
- Local 共用清單（`http://192.168.1.25:4417/`）當時因 `@catalog` 鎖忙線尚未寫入 `dodge-99`，將於補推 GH 時一併補登與刷新。

## 已測項目與結果、實機待測項目
- `node --test tools/verify.mjs`：19/19 PASS（0 fail, 0 skip），涵蓋 18 語系、離線單檔、雙快取隔離、GoatCounter 隱私隔離、歷史版本封存檢查與零孤兒互動控件。
- `node ../webapp-kit/tools/stability-lint.mjs dodge-99`：PASS（0 error, 0 warn）。
- `node ../webapp-kit/tools/stability-smoke.mjs dodge-99`：PASS 5/5 gates（無頭瀏覽器 0 console.error/pageerror、損毀 localStorage 容錯、3 視窗溢位檢查、`file://` 離線單檔與快速連點防呆）。
- 待實機確認：iPhone Safari / 主畫面頂端清晰度、觸覺震動手感與 iOS 邊緣手勢實際體感。

## 已知限制與下一步
- 純靜態前端無雲端排行榜，以 Daily Seed 分享連結實現零上傳公平競技。
- 下一步：待 17:08:30 冷卻解除後執行 `gh repo create peterkuo/dodge-99 --public --source=. --remote=origin --push`、啟用 Pages、線上驗收並補登 Local 與 `webApps`（可採 `--sync --queue` 投遞箱模式）。

## 補推與公開上架紀錄（2026-12-26）
- **GitHub 儲存庫**：[peterkuo/dodge-99](https://github.com/peterkuo/dodge-99)（public，`main`）
- **正式網址 / Pages**：[https://peterkuo.github.io/dodge-99/](https://peterkuo.github.io/dodge-99/)（`main` / `/` 已啟用）
- **交付版本**：`v001`（程式提交 `31fb8f251d94d26dd745266b55883d1e608db139`，純交接紀錄不升版）
- **公開目錄佇列**：已投遞進 `webapp-kit` `directory-queue`，待全批補推完成後合批同步至 `webApps`。

## v002 評審修繕紀錄（2026-12-26）
- **修繕依據**：依 `docs/REVIEW.md` 完成關鍵 Bug 與 Top 3 升級並升版至 `v002`（同步重建 `offline.html`）。
- **核心修復**：
  1. 修正 `.arena-wrap` 寬高比計算（`width: min(100%, calc(min(58dvh, 540px) * 0.8))`／桌機 `74dvh`），根治筆電常見視窗高度下 `4:5` 畫布橫向拉寬變形；並調降手機 `--top-gap` 與縮窄 `<=480px` 語系選單，確保 `375×667` 不捲動且標題＋版號單列不換行。
  2. 實戰（`gameState === 'playing'`）嚴格鎖定 `#modeToggleMobile`／`#modeDailySide`／`#modeFreeSide` 防誤觸歸零，並將 `#pauseBtn`、`.pill-btn`、`.seg-btn` 統一補齊至 `>=44×44px` 觸控熱區。
  3. 死亡 2 秒軌跡改為依真實 `elapsed` 計算 `2.0s` 時間窗（120Hz/240Hz 不縮水）；`mouseFollow` 改為出界座標 `clamp` 至 `[0, W] / [0, H]` 且鍵盤移動時立即清除 `mouseTarget`；新增 `R` 鍵快速重開、Free 模式結算「重打同種子」按鈕、手機於 `#touchPad` 拖曳直開，以及 `popover="manual"` Top Layer Toast（R098）。
  4. `Share Result` 改為附帶純數值挑戰目標 `#seed=...&target=XX.XX`（開局與側欄顯示目標秒數、超越時音效＋提示），並移除桌機右側欄重複的 `#shareSideBtn`；同步補齊 18 語系 4 個新鍵值。
- **驗證結果**：`node --test tools/verify.mjs`（19/19 PASS）、`stability-lint.mjs`（0 error / 0 warn）、`stability-smoke.mjs`（5/5 gates PASS）。

- 2026-12-27 (v003): 依 R105/R154 補齊 `[hidden] { display: none !important; }` / `#toast:not(:popover-open):not(.show)` 防護，`stability-lint` 0 錯誤與 `stability-smoke` 8/8 通過。
