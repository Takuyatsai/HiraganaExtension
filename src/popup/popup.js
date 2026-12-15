const triggerRadios = document.querySelectorAll('input[name="triggerMode"]');
const displayButtons = document.querySelectorAll("#displayModeGroup .seg-btn");
const testInput = document.getElementById("testInput");
const testBtn = document.getElementById("testBtn");
const testResult = document.getElementById("testResult");

function updateDisplayButtons(mode) {
  displayButtons.forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.mode === mode);
  });
}

chrome.storage.sync.get(["triggerMode", "displayMode"], (stored) => {
  const triggerMode = stored.triggerMode || "auto";
  const displayMode = stored.displayMode || "furigana";

  triggerRadios.forEach((radio) => {
    radio.checked = radio.value === triggerMode;
  });
  updateDisplayButtons(displayMode);
});

triggerRadios.forEach((radio) => {
  radio.addEventListener("change", () => {
    if (radio.checked) {
      chrome.storage.sync.set({ triggerMode: radio.value });
    }
  });
});

displayButtons.forEach((btn) => {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    chrome.storage.sync.set({ displayMode: mode });
    updateDisplayButtons(mode);
  });
});

async function runQuickTest() {
  const text = testInput.value.trim();
  if (!text) return;

  testResult.classList.remove("hidden");
  testResult.textContent = "轉換中…";

  try {
    const response = await chrome.runtime.sendMessage({
      type: "CONVERT_TEXT",
      text,
    });

    if (!response?.ok || !response.result) {
      testResult.textContent = `轉換失敗：${response?.error || "未知錯誤"}`;
      return;
    }

    const { segments, hiragana } = response.result;
    testResult.innerHTML = "";

    const furiDiv = document.createElement("div");
    furiDiv.className = "test-furigana";
    for (const seg of segments) {
      if (seg.ruby) {
        const ruby = document.createElement("ruby");
        ruby.appendChild(document.createTextNode(seg.text));
        const rt = document.createElement("rt");
        rt.textContent = seg.ruby;
        ruby.appendChild(rt);
        furiDiv.appendChild(ruby);
      } else {
        furiDiv.appendChild(document.createTextNode(seg.text));
      }
    }

    const hiraDiv = document.createElement("div");
    hiraDiv.className = "test-hiragana";
    hiraDiv.textContent = `純平假名：${hiragana}`;

    testResult.append(furiDiv, hiraDiv);
  } catch (err) {
    testResult.textContent = `轉換失敗：${err?.message || String(err)}`;
  }
}

testBtn.addEventListener("click", runQuickTest);
testInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") runQuickTest();
});
