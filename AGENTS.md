# dodge-99 專案規範

本專案遵循同層共用庫 `../webapp-kit/AGENTS.md`、`design.md`、`languages.md`、`legal.md`、`publishing.md` 與 `docs/TASTE.md`。

## 專案專屬設計與例外
- **預設深色精密儀表風格**：預設 `data-theme="dark"`，並在 `？` 偏好設定提供「深色精密儀表 / 淺色無印雷達 / 跟隨系統」切換。
- **跨裝置公平場域**：邏輯場域鎖定 `400×500`（`4:5` 比例）與統一 `MAX_SPEED = 315`（配合子步連續碰撞偵測），確保手機相對拖曳與電腦鍵盤／滑鼠在相同 Daily Seed 下完全公平。
- **觸控選字範圍限制**：僅在遊戲場 `#arenaWrap` 與底部觸控墊 `#touchPad` 停用選字與預設觸控捲動，其餘文字、版號署名與說明皆維持自由選取與複製。
- **R053 分享歸類**：屬成果／挑戰型遊戲，分享按鈕置於主頁（挑戰連結）與結算畫面（戰績＋同種子連結）。

## 常用指令
```powershell
node tools/icons.mjs
node tools/prepare-preview.mjs
node --test tools/verify.mjs
node tools/preview.mjs
```
