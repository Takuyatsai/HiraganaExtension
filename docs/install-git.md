# Git 安裝教學（給尚未安裝 Git 的使用者）

如果你想透過 `git clone` 下載本專案，但電腦還沒安裝 Git，請先依照以下步驟安裝並確認 `git --version` 可以正常顯示版本號。

> [!TIP]
> 如果你完全不想安裝 Git 或 Node.js，也可以直接到本專案的 **Releases** 頁面下載打包好的 `.zip` 檔案解壓縮使用（參考 [README 安裝方式](../README.md#方法-b從-github-releases-下載一般使用者)）。

---

## 1. 先確認電腦是不是已經有 Git

打開終端機（macOS 為「終端機 / Terminal」，Windows 為「PowerShell」或「命令提示字元 CMD」），輸入：

```bash
git --version
```

- 如果畫面有跳出類似 **`git version 2.4x.x`** 的版本號，代表你已經裝好了，可以直接回到 [README](../README.md#安裝方式-installation) 繼續下一步！
- 如果沒有跳出版本號（或出現 `command not found`、跳出安裝提示視窗），請繼續往下安裝。

---

## 2. 安裝 Git

### macOS

**方法 A：使用系統內建指令安裝（最推薦，免裝其他工具）**
1. 打開 **終端機（Terminal）**。
2. 輸入以下指令並按 Enter：
   ```bash
   xcode-select --install
   ```
3. 系統會彈出「Command Line Developer Tools」安裝視窗，點擊 **「安裝」** 並同意條款，等待下載完成（約 2～5 分鐘）。

**方法 B：使用 Homebrew（如果平常已有使用 Homebrew）**
```bash
brew install git
```

---

### Windows

1. 前往 Git 官方下載頁：[https://git-scm.com/download/win](https://git-scm.com/download/win)
2. 下載 **64-bit Git for Windows Setup** 安裝檔並執行。
3. 安裝過程一路點 **「Next」**（保持預設選項即可），最後點 **「Install」** 完成安裝。
4. 安裝完成後，請**關閉原本的終端機視窗並重新開啟** PowerShell 或命令提示字元（也可以直接使用剛裝好的 **Git Bash**）。

---

### Linux (Ubuntu / Debian)

```bash
sudo apt update && sudo apt install -y git
```

---

## 3. 確認安裝成功（必做檢查）

安裝完成後，**重新開啟一個新的終端機視窗**，輸入：

```bash
git --version
```

只要終端機有跳出類似以下的版本資訊，就代表安裝成功：

```text
git version 2.47.0
```

### 如果還是沒有跳出版本號怎麼辦？
- **請先完全關閉終端機再重新開啟**：剛安裝完 Git 時，舊的終端機視窗可能還沒讀到新的環境變數（PATH）。
- **macOS**：確認剛才彈出的「Command Line Developer Tools」視窗確實已經安裝完成。
- **Windows**：若 PowerShell 仍找不到，可直接從開始選單開啟 **Git Bash**，在裡面輸入 `git --version` 並執行後續的 `git clone` 指令。

確認 `git --version` 正常顯示後，就可以回到 [README.md](../README.md#方法-a從本機建置開發者) 繼續下載與建置擴充功能！
