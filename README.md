# 平假名即時轉換 (Hiragana Helper)

[![Manifest V3](https://img.shields.io/badge/Chrome-Manifest_V3-4f46e5?style=flat-square)](manifest.json)
[![License: MIT](https://img.shields.io/badge/License-MIT-10b981?style=flat-square)](LICENSE)

在任何網頁選取日文漢字（例如 `先生`、`原因調査`），立即在旁邊顯示 **平假名（`せんせい`）與振假名（Furigana）** 的 Chrome 擴充功能。
**100% 本機離線運作**，不需要申請 API，也不會上傳任何瀏覽內容。

---

## 快速安裝（3 步驟完成，免寫程式）

### 步驟 1：下載並解壓縮
前往本頁右側的 [**Releases**](https://github.com/Takuyatsai/HiraganaExtension/releases)，下載最新版本的 `hiragana-helper-*.zip`，並**解壓縮**成資料夾。

### 步驟 2：載入到 Chrome
打開 Chrome，在網址列輸入 `chrome://extensions` 並按 Enter，接著照下圖 **1 → 2 → 3** 操作：

1. 開啟右上角的 **「開發人員模式」**
2. 點擊左上角的 **「載入未封裝項目」**，選擇剛才解壓縮出來的資料夾
3. 畫面出現 **「平假名即時轉換 (Hiragana Helper)」** 卡片即安裝完成！

![Chrome 安裝步驟教學](docs/chrome-install-guide.png)

> [!TIP]
> 原本已經開著的網頁分頁，安裝完後記得按一次重新整理（`Cmd+R` / `F5`）就會生效。

---

## 怎麼使用

- **一般網頁**：直接滑鼠反白選取日文（如 `先生`、`日本語`），旁邊就會自動跳出平假名與振假名，可一鍵複製。
- **Google Docs**：圈選日文後按 **`Cmd+C`**（Windows 按 **`Ctrl+C`**），或按快捷鍵 **`Alt+Shift+H`**。
- **切換顯示／觸發模式**：點 Chrome 右上角的「**あ**」圖示，可切換：
  - 自動彈出（預設）／選字後出現小按鈕再點開／僅右鍵或快捷鍵觸發
  - 振假名＋平假名／純平假名
- **關閉視窗**：點視窗外任意處或按 `Esc`。

> [!NOTE]
> **小提醒**：本工具是「日文漢字轉平假名」而非翻譯工具。如果框選到中文詞彙，它也會照日文漢字讀音轉換（例如框選「**公司**」會顯示 **こうし**，不會翻譯成 **かいしゃ（会社）**）。目前還稱不上非常智慧，但希望能幫助閱讀日文網頁時省下反覆查讀音的時間！

---

## 給開發者（從原始碼建置）

<details>
<summary>點此展開：本機建置、Git 安裝教學與測試指令</summary>

### 環境需求
- Node.js 18+
- Git（還沒裝或不知道怎麼確認？請看 [Git 安裝教學](docs/install-git.md)，確認 `git --version` 有跳出版本號即可）

### 下載與建置
```bash
git clone https://github.com/Takuyatsai/HiraganaExtension.git
cd HiraganaExtension
npm install
npm run build
```

建置完成後，一樣到 `chrome://extensions` 點「載入未封裝項目」，**選擇裡面的 `dist/` 資料夾**（不是專案根目錄）。

### 常用指令
```bash
npm test                     # 執行單元測試與 Kuromoji 端對端測試
node scripts/generate-icons.mjs  # 重新產生圖示
npm run build                # 重新打包 dist/
```

</details>

<details>
<summary>點此展開：技術架構、目錄結構與權限說明</summary>

### 技術架構
```mermaid
flowchart LR
  A["網頁選取文字<br/>Content Script (Shadow DOM)"] -->|"chrome.runtime.sendMessage"| B["Service Worker<br/>(右鍵選單 / 快捷鍵 / 協調)"]
  B -->|"單例轉發"| C["Offscreen Document<br/>Kuromoji + IPADIC (~17MB)"]
  C -->|"tokens → Furigana / Hiragana"| B
  B -->|"回傳結果"| A
```

- **Offscreen Document 單例快取**：整個瀏覽器只載入一次 ~17MB Kuromoji 字典，不佔用各分頁記憶體。
- **Shadow DOM 隔離**：浮動視窗樣式不受宿主網頁 CSS 影響。
- **Google Docs 整合**：針對 `<canvas>` 畫布渲染限制，透過 Offscreen Document 讀取複製的文字並即時轉換。

### 權限與隱私說明
本擴充功能 **100% 在本機執行**，不會收集或上傳任何資料至外部伺服器。

| 權限 | 用途說明 |
| --- | --- |
| `contextMenus` | 提供反白文字時的右鍵選單「轉換成平假名」 |
| `offscreen` | 在單一背景文件載入並快取 Kuromoji 字典 |
| `storage` | 儲存使用者的觸發模式與預設顯示格式設定 |
| `clipboardRead` | 僅於 Google Docs 按下複製或快捷鍵時讀取文字以進行轉換 |

### 目錄結構
```text
HiraganaExtension/
├── manifest.json
├── src/
│   ├── background/service-worker.js
│   ├── content/content.js
│   ├── engine/furigana.js
│   ├── offscreen/{offscreen.html, offscreen.js}
│   └── popup/{popup.html, popup.css, popup.js}
├── docs/
│   ├── chrome-install-guide.png
│   └── install-git.md
├── scripts/{build.mjs, generate-icons.mjs}
└── tests/furigana.test.mjs
```

</details>

---

## 授權與致謝
- 本專案採用 [MIT License](LICENSE)。
- 日文形態素分析採用 [kuromoji.js](https://github.com/takuyaa/kuromoji.js)（Apache-2.0）與 MeCab IPADIC 字典。
