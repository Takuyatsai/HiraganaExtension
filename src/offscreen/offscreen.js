import { tokensToResult, shouldAutoConvert } from "../engine/furigana.js";

let tokenizerPromise = null;

function getTokenizer() {
  if (!tokenizerPromise) {
    tokenizerPromise = new Promise((resolve, reject) => {
      // Use root-relative "/dict/" because kuromoji's browserified path.join()
      // strips "//" from "chrome-extension://..." URLs.
      const dicPath = "/dict/";
      window.kuromoji.builder({ dicPath }).build((err, tokenizer) => {
        if (err) {
          tokenizerPromise = null;
          reject(err);
          return;
        }
        resolve(tokenizer);
      });
    });
  }
  return tokenizerPromise;
}

function readClipboardText() {
  const helper = document.getElementById("clipboard-helper");
  if (!helper) return "";
  helper.value = "";
  helper.focus();
  document.execCommand("paste");
  const text = helper.value || "";
  helper.value = "";
  return text.trim();
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.target !== "offscreen") return;

  if (message.type === "OFFSCREEN_CONVERT") {
    const text = typeof message.text === "string" ? message.text : "";

    getTokenizer()
      .then((tokenizer) => {
        const tokens = tokenizer.tokenize(text);
        const result = tokensToResult(tokens);
        sendResponse({ ok: true, result });
      })
      .catch((err) => {
        sendResponse({ ok: false, error: err?.message || String(err) });
      });

    return true;
  }

  if (message.type === "OFFSCREEN_CONVERT_CLIPBOARD") {
    const text = readClipboardText();
    if (!text) {
      sendResponse({ ok: true, empty: true });
      return;
    }

    if (message.autoOnly && !shouldAutoConvert(text)) {
      sendResponse({ ok: true, skipped: true });
      return;
    }

    getTokenizer()
      .then((tokenizer) => {
        const tokens = tokenizer.tokenize(text);
        const result = tokensToResult(tokens);
        sendResponse({ ok: true, text, result });
      })
      .catch((err) => {
        sendResponse({ ok: false, error: err?.message || String(err) });
      });

    return true;
  }
});
