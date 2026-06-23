// Injects a floating "Ask the Playbook" button into the bottom-right corner of
// every page. Clicking it asks the background worker to open the OpsFix chat in
// a popup window. The button lives inside a shadow root so host-page styles
// cannot affect it (and vice versa).
(function () {
  if (window.top !== window) return; // top-level frame only

  const HOST_ID = "opsfix-ask-launcher";
  if (document.getElementById(HOST_ID)) return;

  chrome.storage.sync.get(["baseUrl"], function (cfg) {
    const baseUrl = (cfg && cfg.baseUrl) || "";
    // Don't show the button on the OpsFix app itself.
    if (baseUrl) {
      try {
        if (new URL(baseUrl).host === window.location.host) return;
      } catch (e) {
        /* ignore malformed stored url */
      }
    }
    mountButton();
  });

  function mountButton() {
    const host = document.createElement("div");
    host.id = HOST_ID;
    host.style.cssText =
      "position:fixed;bottom:20px;right:20px;z-index:2147483647;";
    const shadow = host.attachShadow({ mode: "open" });

    const style = document.createElement("style");
    style.textContent = [
      ".btn{display:flex;align-items:center;gap:8px;border:none;cursor:pointer;",
      "background:#4F46E5;color:#fff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;",
      "font-size:14px;font-weight:600;line-height:1;padding:12px 16px;border-radius:999px;",
      "box-shadow:0 8px 24px rgba(79,70,229,.35);transition:transform .12s ease,box-shadow .12s ease;}",
      ".btn:hover{transform:translateY(-1px);box-shadow:0 10px 28px rgba(79,70,229,.45);}",
      ".btn:active{transform:translateY(0);}",
      ".btn svg{display:block;}",
      ".label{white-space:nowrap;}",
      "@media (max-width:560px){.label{display:none;}.btn{padding:14px;}}",
    ].join("");

    const btn = document.createElement("button");
    btn.className = "btn";
    btn.type = "button";
    btn.title = "Ask the Playbook";
    btn.setAttribute("aria-label", "Ask the Playbook");
    btn.innerHTML =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="M12 2l2.39 4.84L19.8 7.6l-3.9 3.8.92 5.36L12 14.9l-4.82 1.86.92-5.36-3.9-3.8 5.41-.76L12 2z" fill="#fff"/>' +
      "</svg>" +
      '<span class="label">Ask the Playbook</span>';
    btn.addEventListener("click", function () {
      chrome.runtime.sendMessage({ type: "OPEN_ASK" });
    });

    shadow.appendChild(style);
    shadow.appendChild(btn);
    document.documentElement.appendChild(host);
  }
})();
