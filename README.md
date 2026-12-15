# 平假名即時轉換 (Hiragana Helper)

[![CI & Release](https://img.shields.io/badge/Manifest-V3-4f46e5?style=flat-square)](manifest.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=flat-square)](LICENSE)

一個 **100% 本機離線運作** 的 Google Chrome 擴充功能（Manifest V3）：在任何網頁選取日文漢字或詞彙（例如 `先生`、`原因調査`），立即在選取處旁顯示 **平假名（`せんせい`）與振假名（Furigana）**，不必切換分頁搜尋，也不會將任何文字傳送到外部伺服器。

> A lightweight, 100% offline Chrome Extension (Manifest V3) that instantly displays Hiragana & Furigana readings for selected Japanese text — including Google Docs support.

---

## 功能特色 (Features)

- **完全離線解析**：內建 `kuromoji.js`（IPADIC 形態素分析引擎），無須 API Key、零延遲、無隱私外洩風險。
- **振假名＋純平假名一鍵切換**：自動拆分送假名（送り仮名），例如 `新しい本を読む` → `<ruby>新<rt>あたら</rt></ruby>しい<ruby>本<rt>ほん</rt></ruby>を<ruby>読<rt>よ</rt></ruby>む`，並提供一鍵複製純平假名。
- **三種觸發模式自由切換**：
  1. **自動彈出（預設）**：反白選取含漢字或片假名的文字時自動顯示（選取純英文或數字不會干擾）。
  2. **小按鈕展開**：選取處旁顯示「あ 平假名」小按鈕，點擊才展開。
  3. **僅手動觸發**：透過右鍵選單「轉換成平假名」或快捷鍵 `Alt+Shift+H` 觸發（三種模式皆支援右鍵與快捷鍵）。
- **Google Docs 支援**：針對 Google Docs `<canvas>` 畫布渲染限制，提供 `Cmd+C` / `Ctrl+C` 或 `Alt+Shift+H` 觸發轉換。
- **Shadow DOM 樣式隔離**：浮動視窗封裝於 Shadow DOM 中，不會被宿主網頁 CSS 破壞版面。

---

## 技術架構 (Architecture)

```mermaid
flowchart LR
  A["網頁選取文字<br/>Content Script (Shadow DOM)"] -->|"chrome.runtime.sendMessage"| B["Service Worker<br/>(右鍵選單 / 快捷鍵 / 協調)"]
  B -->|"單例轉發"| C["Offscreen Document<br/>Kuromoji + IPADIC (~17MB)"]
  C -->|"tokens → Furigana / Hiragana"| B
  B -->|"回傳結果"| A
```

### 設計考量
- **為什麼使用 Offscreen Document 載入 Kuromoji？**
  - Kuromoji 字典約 17MB 且內部依賴 `XMLHttpRequest`（MV3 Service Worker 不支援 XHR）。透過單一 Offscreen Document 載入並快取字典，整個瀏覽器只佔用一份記憶體，且不需對每個分頁重複載入。
- **為什麼需要 Google Docs 專用處理？**
  - Google Docs 以 `<canvas>` 繪製文件，原生的 `window.getSelection()` 會回傳空字串。本擴充在 `docs.google.com/document/*` 監聽複製事件並透過 Offscreen Document 讀取剪貼簿進行轉換。

---

## 安裝方式 (Installation)

### 方法 A：從本機建置（開發者）

需求：Node.js 18+、Git（還沒安裝 Git 或不確定有沒有裝？請先看 [Git 安裝與檢查教學](docs/install-git.md)，確認 `git --version` 有跳出版本號再繼續）

```bash
git clone https://github.com/Takuyatsai/HiraganaExtension.git
cd HiraganaExtension
npm install
npm run build
```

建置完成後，產出位於 `dist/` 資料夾：
1. 在 Chrome 開啟 `chrome://extensions`
2. 開啟右上角 **「開發人員模式」**
3. 點擊 **「載入未封裝項目」**，選擇裡面的 **`dist/`** 資料夾（注意不是專案根目錄）即可使用

### 方法 B：從 GitHub Releases 下載（一般使用者）

1. 前往本專案的 **Releases** 頁面，下載最新的 `hiragana-helper-*.zip` 並解壓縮。
2. 開啟 `chrome://extensions` → 開啟 **開發人員模式** → **載入未封裝項目** → 選擇解壓縮後的資料夾。

---

## 使用方式 (Usage)

- **一般網頁**：直接反白選取日文文字（如 `先生`、`日本語`），浮動視窗即會彈出；點選工具列圖示可切換觸發模式或使用內建快速測試框。
- **Google Docs**：圈選日文文字後按 `Cmd+C`（Windows 為 `Ctrl+C`），或按 `Alt+Shift+H`，即會在游標旁彈出讀音視窗。
- **關閉視窗**：點擊視窗外任意處或按 `Esc`。

> [!NOTE]
> **使用限制與注意事項（關於中文與其他語言）**
> 本擴充功能是透過本機日文形態素分析引擎（Kuromoji）將 **日文漢字** 轉換成平假名讀音，並**不是**翻譯工具。
> 由於繁／簡體中文與日文漢字共用 Unicode 字元範圍，如果你框選的是中文或其他語言的漢字詞彙，它同樣會依日文漢字讀音嘗試轉換，結果可能不符合原本的中文意思——例如框選中文的「**公司**」，會轉成日文漢字讀音「**こうし**」，而不會翻譯成日文公司的說法「**かいしゃ（会社）**」。
> 目前還稱不上非常智慧，但希望能幫助同樣在閱讀日文網頁、文件時常需要查讀音的人省下反覆搜尋的時間！

---

## 開發與測試 (Development & Testing)

```bash
# 執行單元測試與 Kuromoji 端對端轉換測試
npm test

# 重新產生擴充圖示（如有修改 icons）
node scripts/generate-icons.mjs

# 建置 dist/
npm run build
```

### 目錄結構

```text
HiraganaExtension/
├── manifest.json                 # Chrome Extension Manifest V3 設定
├── src/
│   ├── background/
│   │   └── service-worker.js     # 右鍵選單、快捷鍵與 Offscreen 管理
│   ├── content/
│   │   └── content.js            # 選字偵測、Google Docs 整合與 Shadow DOM UI
│   ├── engine/
│   │   └── furigana.js           # 片假名轉平假名與送假名拆分引擎
│   ├── offscreen/
│   │   ├── offscreen.html
│   │   └── offscreen.js          # Kuromoji 字典載入與剪貼簿讀取
│   └── popup/
│       ├── popup.html            # 擴充設定面板與快速測試
│       ├── popup.css
│       └── popup.js
├── docs/
│   └── install-git.md            # Git 安裝與版本檢查教學
├── scripts/
│   ├── build.mjs                 # 打包腳本（複製檔案與 Kuromoji 字典至 dist/）
│   └── generate-icons.mjs        # PNG 圖示產生腳本
└── tests/
    └── furigana.test.mjs         # Node 內建測試套件
```

---

## 權限與隱私說明 (Permissions & Privacy)

本擴充功能 **100% 在本機瀏覽器執行**，不會收集、儲存或上傳任何使用者的網頁內容或剪貼簿資料至外部伺服器。

| 權限 | 用途說明 |
| --- | --- |
| `contextMenus` | 提供反白文字時的右鍵選單「轉換成平假名」 |
| `offscreen` | 在單一背景文件載入 Kuromoji 字典並快取於記憶體 |
| `storage` | 儲存使用者的觸發模式與預設顯示格式設定 |
| `clipboardRead` | 僅於 Google Docs 按下複製或快捷鍵時讀取文字以進行轉換 |

---

## 授權與致謝 (License & Acknowledgements)

- 本專案程式碼採用 [MIT License](LICENSE)。
- 日文形態素分析採用 [kuromoji.js](https://github.com/takuyaa/kuromoji.js)（Apache License 2.0）與 MeCab IPADIC 字典。
