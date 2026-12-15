const OFFSCREEN_PATH = "offscreen/offscreen.html";
const DEFAULT_SETTINGS = {
  triggerMode: "auto", // "auto" | "button" | "manual"
  displayMode: "furigana", // "furigana" | "hiragana"
};

let creatingOffscreen = null;

async function ensureOffscreenDocument() {
  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_PATH);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: ["OFFSCREEN_DOCUMENT"],
    documentUrls: [offscreenUrl],
  });

  if (existingContexts.length > 0) {
    return;
  }

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen.createDocument({
    url: OFFSCREEN_PATH,
    reasons: ["WORKERS", "CLIPBOARD"],
    justification:
      "Load Kuromoji IPADIC dictionary, read clipboard for Google Docs support, and convert Japanese text to Hiragana locally.",
  });

  try {
    await creatingOffscreen;
  } finally {
    creatingOffscreen = null;
  }
}

async function convertViaOffscreen(text) {
  await ensureOffscreenDocument();
  return await chrome.runtime.sendMessage({
    target: "offscreen",
    type: "OFFSCREEN_CONVERT",
    text,
  });
}

chrome.runtime.onInstalled.addListener(async () => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: "convert-hiragana",
      title: "轉換成平假名",
      contexts: ["selection"],
    });
  });

  const stored = await chrome.storage.sync.get(Object.keys(DEFAULT_SETTINGS));
  const toSet = {};
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    if (stored[key] === undefined) {
      toSet[key] = value;
    }
  }
  if (Object.keys(toSet).length > 0) {
    await chrome.storage.sync.set(toSet);
  }
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (info.menuItemId === "convert-hiragana" && tab?.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: "TRIGGER_CONVERT",
      text: info.selectionText || "",
      source: "contextMenu",
    }).catch(() => {
      // Ignore pages where content scripts cannot run (e.g. chrome://)
    });
  }
});

chrome.commands.onCommand.addListener(async (command) => {
  if (command !== "convert-selection") return;
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.id) {
    chrome.tabs.sendMessage(tab.id, {
      type: "TRIGGER_CONVERT",
      source: "shortcut",
    }).catch(() => {
      // Ignore restricted pages
    });
  }
});

async function convertClipboardViaOffscreen(autoOnly) {
  await ensureOffscreenDocument();
  return await chrome.runtime.sendMessage({
    target: "offscreen",
    type: "OFFSCREEN_CONVERT_CLIPBOARD",
    autoOnly: Boolean(autoOnly),
  });
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "CONVERT_TEXT") {
    const text = typeof message.text === "string" ? message.text : "";
    if (!text.trim()) {
      sendResponse({ ok: false, error: "Empty text" });
      return;
    }

    convertViaOffscreen(text)
      .then((res) => {
        if (res && res.ok) {
          sendResponse(res);
        } else {
          sendResponse({ ok: false, error: res?.error || "Conversion failed" });
        }
      })
      .catch((err) => {
        sendResponse({ ok: false, error: err?.message || String(err) });
      });

    return true;
  }

  if (message?.type === "CONVERT_CLIPBOARD") {
    convertClipboardViaOffscreen(message.autoOnly)
      .then((res) => {
        sendResponse(res || { ok: false, error: "Clipboard read failed" });
      })
      .catch((err) => {
        sendResponse({ ok: false, error: err?.message || String(err) });
      });

    return true;
  }
});
