(() => {
  const HOST_ID = "hiragana-helper-shadow-host";
  const JAPANESE_AUTO_REGEX = /[\u4E00-\u9FFF\u3400-\u4DBF\u3005\u30A1-\u30F6]/;
  const MAX_AUTO_LENGTH = 200;
  const IS_GOOGLE_DOCS =
    location.hostname === "docs.google.com" &&
    location.pathname.startsWith("/document/");

  let settings = {
    triggerMode: "auto", // "auto" | "button" | "manual"
    displayMode: "furigana", // "furigana" | "hiragana"
  };

  let hostEl = null;
  let shadowRoot = null;
  let currentResult = null;
  let lastSelectionText = "";
  let lastPointer = { x: 0, y: 0 };
  let selectionTimer = null;
  let requestSeq = 0;
  let isInternalCopy = false;

  function isExtensionContextValid() {
    try {
      return Boolean(chrome?.runtime?.id);
    } catch {
      return false;
    }
  }

  function safeStorageSet(obj) {
    if (!isExtensionContextValid()) return;
    try {
      chrome.storage.sync.set(obj);
    } catch {
      // Ignore invalidated context
    }
  }

  // Load initial settings
  if (isExtensionContextValid()) {
    try {
      chrome.storage.sync.get(["triggerMode", "displayMode"], (stored) => {
        if (chrome.runtime.lastError) return;
        if (stored?.triggerMode) settings.triggerMode = stored.triggerMode;
        if (stored?.displayMode) settings.displayMode = stored.displayMode;
      });

      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "sync") return;
        if (changes.triggerMode?.newValue) {
          settings.triggerMode = changes.triggerMode.newValue;
        }
        if (changes.displayMode?.newValue) {
          settings.displayMode = changes.displayMode.newValue;
          if (currentResult && shadowRoot?.querySelector(".hh-card")) {
            renderResultContent(currentResult);
          }
        }
      });
    } catch {
      // Ignore invalidated context
    }
  }

  function ensureShadowRoot() {
    if (hostEl && document.documentElement.contains(hostEl) && shadowRoot) {
      return shadowRoot;
    }
    const existing = document.getElementById(HOST_ID);
    if (existing) existing.remove();

    hostEl = document.createElement("div");
    hostEl.id = HOST_ID;
    hostEl.style.cssText =
      "position:fixed;top:0;left:0;width:0;height:0;z-index:2147483647;pointer-events:none;";
    shadowRoot = hostEl.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = `
      * {
        box-sizing: border-box;
        font-family: -apple-system, BlinkMacSystemFont, "Hiragino Kaku Gothic ProN",
          "Hiragino Sans", "Yu Gothic", "Noto Sans JP", "Noto Sans TC", sans-serif;
      }

      .hh-trigger-btn {
        position: fixed;
        pointer-events: auto;
        display: inline-flex;
        align-items: center;
        gap: 4px;
        height: 30px;
        padding: 0 10px;
        border: 1px solid rgba(255, 255, 255, 0.16);
        border-radius: 999px;
        background: #1e2430;
        color: #f8fafc;
        font-size: 13px;
        font-weight: 600;
        line-height: 1;
        cursor: pointer;
        box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
        transition: transform 0.12s ease, background 0.12s ease;
        user-select: none;
      }

      .hh-trigger-btn:hover {
        background: #2b3446;
        transform: translateY(-1px);
      }

      .hh-trigger-badge {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #4f46e5;
        color: #fff;
        font-size: 11px;
      }

      .hh-card {
        position: fixed;
        pointer-events: auto;
        min-width: 220px;
        max-width: 420px;
        border-radius: 12px;
        background: #181c24;
        color: #f1f5f9;
        border: 1px solid rgba(255, 255, 255, 0.12);
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.36);
        overflow: hidden;
        animation: hh-fade-in 0.12s ease-out;
      }

      @keyframes hh-fade-in {
        from {
          opacity: 0;
          transform: translateY(4px);
        }
        to {
          opacity: 1;
          transform: translateY(0);
        }
      }

      .hh-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        padding: 8px 10px;
        background: rgba(255, 255, 255, 0.04);
        border-bottom: 1px solid rgba(255, 255, 255, 0.08);
      }

      .hh-tabs {
        display: inline-flex;
        background: rgba(0, 0, 0, 0.28);
        border-radius: 8px;
        padding: 2px;
        gap: 2px;
      }

      .hh-tab {
        border: none;
        background: transparent;
        color: #94a3b8;
        font-size: 12px;
        font-weight: 500;
        padding: 4px 10px;
        border-radius: 6px;
        cursor: pointer;
        transition: background 0.12s ease, color 0.12s ease;
      }

      .hh-tab:hover {
        color: #e2e8f0;
      }

      .hh-tab.active {
        background: #4f46e5;
        color: #ffffff;
      }

      .hh-close {
        border: none;
        background: transparent;
        color: #94a3b8;
        width: 24px;
        height: 24px;
        border-radius: 6px;
        font-size: 16px;
        line-height: 1;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }

      .hh-close:hover {
        background: rgba(255, 255, 255, 0.08);
        color: #fff;
      }

      .hh-body {
        padding: 14px 16px 12px;
        max-height: 240px;
        overflow-y: auto;
        word-break: break-word;
      }

      .hh-furigana {
        font-size: 20px;
        line-height: 2.15;
        color: #f8fafc;
      }

      .hh-furigana ruby {
        ruby-position: over;
      }

      .hh-furigana rt {
        font-size: 11px;
        color: #a5b4fc;
        font-weight: 500;
        letter-spacing: 0.02em;
      }

      .hh-hiragana-main {
        font-size: 20px;
        line-height: 1.6;
        color: #f8fafc;
        font-weight: 500;
      }

      .hh-hiragana-sub {
        margin-top: 8px;
        padding-top: 8px;
        border-top: 1px dashed rgba(255, 255, 255, 0.1);
        font-size: 13px;
        line-height: 1.5;
        color: #94a3b8;
      }

      .hh-status {
        font-size: 14px;
        color: #94a3b8;
        display: flex;
        align-items: center;
        gap: 8px;
      }

      .hh-error {
        font-size: 13px;
        color: #fca5a5;
      }

      .hh-footer {
        display: flex;
        align-items: center;
        justify-content: flex-end;
        gap: 8px;
        padding: 8px 12px 10px;
      }

      .hh-copy-btn {
        border: 1px solid rgba(255, 255, 255, 0.14);
        background: rgba(255, 255, 255, 0.06);
        color: #e2e8f0;
        font-size: 12px;
        font-weight: 500;
        padding: 5px 12px;
        border-radius: 7px;
        cursor: pointer;
        transition: background 0.12s ease, border-color 0.12s ease;
      }

      .hh-copy-btn:hover {
        background: rgba(255, 255, 255, 0.12);
        border-color: rgba(255, 255, 255, 0.24);
      }

      .hh-copy-btn.copied {
        background: rgba(16, 185, 129, 0.2);
        border-color: rgba(16, 185, 129, 0.5);
        color: #6ee7b7;
      }
    `;
    shadowRoot.appendChild(style);
    document.documentElement.appendChild(hostEl);
    return shadowRoot;
  }

  function clearUI() {
    if (!shadowRoot) return;
    shadowRoot.querySelectorAll(".hh-card, .hh-trigger-btn").forEach((el) => el.remove());
    currentResult = null;
  }

  function getSelectionRect() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      const range = sel.getRangeAt(0);
      const rect = range.getBoundingClientRect();
      if (rect && (rect.width > 0 || rect.height > 0)) {
        return rect;
      }
    }
    return {
      left: lastPointer.x || 24,
      right: lastPointer.x || 24,
      top: lastPointer.y || 24,
      bottom: lastPointer.y || 24,
      width: 0,
      height: 0,
    };
  }

  function positionElementNearRect(el, rect) {
    const margin = 12;
    const gap = 8;

    // Place offscreen first to measure
    el.style.left = "0px";
    el.style.top = "0px";
    const box = el.getBoundingClientRect();

    let left = rect.left;
    if (left + box.width > window.innerWidth - margin) {
      left = window.innerWidth - box.width - margin;
    }
    left = Math.max(margin, left);

    let top = rect.bottom + gap;
    if (top + box.height > window.innerHeight - margin) {
      const aboveTop = rect.top - box.height - gap;
      if (aboveTop >= margin) {
        top = aboveTop;
      } else {
        top = Math.max(margin, window.innerHeight - box.height - margin);
      }
    }

    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
  }

  function showTriggerButton(text, rect) {
    const root = ensureShadowRoot();
    clearUI();

    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "hh-trigger-btn";
    btn.innerHTML = `<span class="hh-trigger-badge">あ</span><span>平假名</span>`;
    btn.addEventListener("mousedown", (e) => {
      e.preventDefault();
      e.stopPropagation();
    });
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      convertAndShowCard(text, rect);
    });

    root.appendChild(btn);
    positionElementNearRect(btn, rect);
  }

  function createCardShell(rect) {
    const root = ensureShadowRoot();
    clearUI();

    const card = document.createElement("div");
    card.className = "hh-card";
    card.addEventListener("mousedown", (e) => e.stopPropagation());

    const header = document.createElement("div");
    header.className = "hh-header";

    const tabs = document.createElement("div");
    tabs.className = "hh-tabs";

    const tabFurigana = document.createElement("button");
    tabFurigana.type = "button";
    tabFurigana.className = "hh-tab";
    tabFurigana.dataset.mode = "furigana";
    tabFurigana.textContent = "振假名";

    const tabHiragana = document.createElement("button");
    tabHiragana.type = "button";
    tabHiragana.className = "hh-tab";
    tabHiragana.dataset.mode = "hiragana";
    tabHiragana.textContent = "純平假名";

    const switchMode = (mode) => {
      settings.displayMode = mode;
      safeStorageSet({ displayMode: mode });
      updateTabActiveState(card);
      if (currentResult) {
        renderResultContent(currentResult);
      }
    };

    tabFurigana.addEventListener("click", () => switchMode("furigana"));
    tabHiragana.addEventListener("click", () => switchMode("hiragana"));
    tabs.append(tabFurigana, tabHiragana);

    const closeBtn = document.createElement("button");
    closeBtn.type = "button";
    closeBtn.className = "hh-close";
    closeBtn.setAttribute("aria-label", "關閉");
    closeBtn.textContent = "×";
    closeBtn.addEventListener("click", clearUI);

    header.append(tabs, closeBtn);

    const body = document.createElement("div");
    body.className = "hh-body";
    body.innerHTML = `<div class="hh-status">正在解析日文讀音…</div>`;

    const footer = document.createElement("div");
    footer.className = "hh-footer";
    footer.style.display = "none";

    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "hh-copy-btn";
    copyBtn.textContent = "複製平假名";
    copyBtn.addEventListener("click", async () => {
      if (!currentResult?.hiragana) return;
      isInternalCopy = true;
      setTimeout(() => {
        isInternalCopy = false;
      }, 300);
      try {
        await navigator.clipboard.writeText(currentResult.hiragana);
        copyBtn.textContent = "✓ 已複製";
        copyBtn.classList.add("copied");
        setTimeout(() => {
          copyBtn.textContent = "複製平假名";
          copyBtn.classList.remove("copied");
        }, 1500);
      } catch {
        // Fallback for pages without clipboard API permission
        const ta = document.createElement("textarea");
        ta.value = currentResult.hiragana;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
        copyBtn.textContent = "✓ 已複製";
        copyBtn.classList.add("copied");
      }
    });
    footer.appendChild(copyBtn);

    card.append(header, body, footer);
    updateTabActiveState(card);
    root.appendChild(card);
    positionElementNearRect(card, rect);

    return card;
  }

  function updateTabActiveState(card) {
    card.querySelectorAll(".hh-tab").forEach((tab) => {
      tab.classList.toggle("active", tab.dataset.mode === settings.displayMode);
    });
  }

  function renderResultContent(result, rectForReposition) {
    const card = shadowRoot?.querySelector(".hh-card");
    if (!card) return;

    updateTabActiveState(card);
    const body = card.querySelector(".hh-body");
    const footer = card.querySelector(".hh-footer");
    body.innerHTML = "";

    if (settings.displayMode === "furigana") {
      const furiEl = document.createElement("div");
      furiEl.className = "hh-furigana";

      for (const seg of result.segments || []) {
        if (seg.ruby) {
          const ruby = document.createElement("ruby");
          ruby.appendChild(document.createTextNode(seg.text));
          const rt = document.createElement("rt");
          rt.textContent = seg.ruby;
          ruby.appendChild(rt);
          furiEl.appendChild(ruby);
        } else {
          furiEl.appendChild(document.createTextNode(seg.text));
        }
      }
      body.appendChild(furiEl);

      if (result.hiragana && result.hiragana !== result.original) {
        const sub = document.createElement("div");
        sub.className = "hh-hiragana-sub";
        sub.textContent = result.hiragana;
        body.appendChild(sub);
      }
    } else {
      const hiraEl = document.createElement("div");
      hiraEl.className = "hh-hiragana-main";
      hiraEl.textContent = result.hiragana || result.original;
      body.appendChild(hiraEl);
    }

    footer.style.display = "flex";
    if (rectForReposition) {
      positionElementNearRect(card, rectForReposition);
    }
  }

  async function convertAndShowCard(text, rect) {
    const cleaned = text.trim();
    if (!cleaned) return;

    if (!isExtensionContextValid()) {
      const card = createCardShell(rect);
      const body = card.querySelector(".hh-body");
      body.innerHTML = `<div class="hh-error">擴充功能剛剛已更新，請重新整理此分頁（Cmd+R / F5）後再試。</div>`;
      return;
    }

    const seq = ++requestSeq;
    const card = createCardShell(rect);

    try {
      const response = await chrome.runtime.sendMessage({
        type: "CONVERT_TEXT",
        text: cleaned,
      });

      if (seq !== requestSeq) return; // Stale request

      if (response?.ok && response.result) {
        currentResult = response.result;
        renderResultContent(response.result, rect);
      } else {
        const body = card.querySelector(".hh-body");
        body.innerHTML = `<div class="hh-error">轉換失敗：${escapeHtml(
          response?.error || "未知錯誤"
        )}</div>`;
      }
    } catch (err) {
      if (seq !== requestSeq) return;
      const body = card.querySelector(".hh-body");
      const msg = err?.message || "";
      if (msg.includes("Extension context invalidated")) {
        body.innerHTML = `<div class="hh-error">擴充功能剛剛已更新，請重新整理此分頁（Cmd+R / F5）後再試。</div>`;
      } else {
        body.innerHTML = `<div class="hh-error">轉換失敗：${escapeHtml(
          msg || "無法連線至轉換引擎"
        )}</div>`;
      }
    }
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function isEventInsideHost(event) {
    return hostEl && event.composedPath().includes(hostEl);
  }

  function handleSelectionChange() {
    if (settings.triggerMode === "manual") return;

    const sel = window.getSelection();
    const text = sel ? sel.toString().trim() : "";

    if (!text) {
      lastSelectionText = "";
      return;
    }

    if (text.length > MAX_AUTO_LENGTH || !JAPANESE_AUTO_REGEX.test(text)) {
      return;
    }

    // Avoid re-triggering for the exact same selection while card is already open
    if (text === lastSelectionText && shadowRoot?.querySelector(".hh-card")) {
      return;
    }

    lastSelectionText = text;
    const rect = getSelectionRect();

    if (settings.triggerMode === "auto") {
      convertAndShowCard(text, rect);
    } else if (settings.triggerMode === "button") {
      showTriggerButton(text, rect);
    }
  }

  document.addEventListener("mouseup", (e) => {
    if (isEventInsideHost(e)) return;
    lastPointer = { x: e.clientX, y: e.clientY };

    clearTimeout(selectionTimer);
    selectionTimer = setTimeout(handleSelectionChange, 120);
  });

  document.addEventListener("mousedown", (e) => {
    if (isEventInsideHost(e)) return;
    if (shadowRoot?.querySelector(".hh-card, .hh-trigger-btn")) {
      clearUI();
      lastSelectionText = "";
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      clearUI();
      lastSelectionText = "";
    }
  });

  window.addEventListener(
    "scroll",
    () => {
      if (shadowRoot?.querySelector(".hh-trigger-btn")) {
        clearUI();
      }
    },
    { passive: true }
  );

  // Google Docs renders text on <canvas>, so window.getSelection() is empty.
  // Listen to copy / Cmd+C / Ctrl+C on both document and Google Docs' hidden
  // text-event iframe, then read & convert clipboard via the Offscreen Document
  // (which uses extension clipboardRead permission without site focus issues).
  let googleDocsCopyTimer = null;
  const attachedDocsIframes = new WeakSet();

  function getGoogleDocsRect() {
    if (lastPointer.x || lastPointer.y) {
      return {
        left: lastPointer.x,
        right: lastPointer.x,
        top: lastPointer.y,
        bottom: lastPointer.y + 14,
        width: 0,
        height: 14,
      };
    }
    return {
      left: Math.round(window.innerWidth / 2 - 120),
      right: Math.round(window.innerWidth / 2 + 120),
      top: 140,
      bottom: 140,
      width: 0,
      height: 0,
    };
  }

  async function convertFromClipboard(autoOnly, showHintOnEmpty = false) {
    if (!isExtensionContextValid()) return;
    const rect = getGoogleDocsRect();
    const seq = ++requestSeq;

    try {
      const response = await chrome.runtime.sendMessage({
        type: "CONVERT_CLIPBOARD",
        autoOnly,
      });

      if (seq !== requestSeq) return;

      if (!response?.ok) {
        if (showHintOnEmpty) {
          const card = createCardShell(rect);
          card.querySelector(".hh-body").innerHTML = `<div class="hh-error">轉換失敗：${escapeHtml(
            response?.error || "無法讀取剪貼簿"
          )}</div>`;
        }
        return;
      }

      if (response.empty || response.skipped) {
        if (showHintOnEmpty && response.empty) {
          const card = createCardShell(rect);
          card.querySelector(".hh-body").innerHTML =
            `<div class="hh-status">Google Docs 請先選取文字並按 Cmd+C（或 Ctrl+C）即可顯示平假名。</div>`;
        }
        return;
      }

      if (response.result) {
        lastSelectionText = response.text || response.result.original || "";
        if (autoOnly && settings.triggerMode === "button") {
          showTriggerButton(lastSelectionText, rect);
        } else {
          createCardShell(rect);
          currentResult = response.result;
          renderResultContent(response.result, rect);
        }
      }
    } catch {
      // Ignore transient errors
    }
  }

  function scheduleGoogleDocsClipboardCheck() {
    if (isInternalCopy) return;
    if (settings.triggerMode === "manual") return;

    clearTimeout(googleDocsCopyTimer);
    googleDocsCopyTimer = setTimeout(() => {
      convertFromClipboard(true, false);
    }, 120);
  }

  function handleGoogleDocsKeydown(e) {
    if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key?.toLowerCase() === "c") {
      scheduleGoogleDocsClipboardCheck();
    }
  }

  function bindGoogleDocsIframe() {
    if (!IS_GOOGLE_DOCS) return;
    const iframe = document.querySelector("iframe.docs-texteventtarget-iframe");
    try {
      const doc = iframe?.contentDocument;
      if (doc && !attachedDocsIframes.has(doc)) {
        attachedDocsIframes.add(doc);
        doc.addEventListener("copy", scheduleGoogleDocsClipboardCheck, true);
        doc.addEventListener("keydown", handleGoogleDocsKeydown, true);
      }
    } catch {
      // Ignore cross-origin errors
    }
  }

  if (IS_GOOGLE_DOCS) {
    document.addEventListener("copy", scheduleGoogleDocsClipboardCheck, true);
    document.addEventListener("keydown", handleGoogleDocsKeydown, true);
    document.addEventListener("mouseup", bindGoogleDocsIframe, true);
    bindGoogleDocsIframe();
    const observer = new MutationObserver(bindGoogleDocsIframe);
    observer.observe(document.documentElement, { childList: true, subtree: true });
    setTimeout(() => observer.disconnect(), 15000);
  }

  // Manual triggers from Context Menu or Keyboard Shortcut
  if (isExtensionContextValid()) {
    chrome.runtime.onMessage.addListener((message) => {
      if (message?.type !== "TRIGGER_CONVERT") return;

      const selText = window.getSelection()?.toString().trim() || "";
      const text = (message.text || selText).trim();

      if (text) {
        const rect = getSelectionRect();
        lastSelectionText = text;
        convertAndShowCard(text, rect);
        return;
      }

      // Fallback for Google Docs (canvas-based) when shortcut is pressed
      if (IS_GOOGLE_DOCS) {
        (async () => {
          try {
            const iframe = document.querySelector("iframe.docs-texteventtarget-iframe");
            if (iframe?.contentDocument) {
              isInternalCopy = true;
              iframe.contentDocument.execCommand("copy");
              await new Promise((r) => setTimeout(r, 100));
              isInternalCopy = false;
            }
          } catch {
            isInternalCopy = false;
          }
          await convertFromClipboard(false, true);
        })();
      }
    });
  }
})();
