// Opens the OpsFix "Ask the Playbook" page in a single reusable popup window.
// The popup loads <your OpsFix URL>/ask as a normal first-party page, so the
// user's existing OpsFix login is reused automatically (no tokens needed).
let popupWindowId = null;

chrome.runtime.onInstalled.addListener(function (details) {
  if (details.reason === "install") {
    chrome.runtime.openOptionsPage();
  }
});

chrome.runtime.onMessage.addListener(function (message) {
  if (message && message.type === "OPEN_ASK") {
    openChat();
  }
});

chrome.action.onClicked.addListener(function () {
  openChat();
});

chrome.windows.onRemoved.addListener(function (windowId) {
  if (windowId === popupWindowId) {
    popupWindowId = null;
  }
});

function openChat() {
  chrome.storage.sync.get(["baseUrl"], function (cfg) {
    const baseUrl = cfg && cfg.baseUrl;
    if (!baseUrl) {
      chrome.runtime.openOptionsPage();
      return;
    }
    const url = baseUrl.replace(/\/+$/, "") + "/ask";

    if (popupWindowId !== null) {
      chrome.windows.get(popupWindowId, {}, function (win) {
        if (chrome.runtime.lastError || !win) {
          createPopup(url);
        } else {
          chrome.windows.update(popupWindowId, { focused: true });
        }
      });
    } else {
      createPopup(url);
    }
  });
}

function createPopup(url) {
  chrome.windows.create(
    { url: url, type: "popup", width: 440, height: 760 },
    function (win) {
      if (win) popupWindowId = win.id;
    },
  );
}
