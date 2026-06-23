// Injects a floating "Ask the Playbook" button into the bottom-right corner of
// every page. Clicking it pops up an in-page question box right there on the
// page. Typing a question and pressing Ask opens the OpsFix chat in a popup
// window with the question prefilled and answered automatically. Everything
// lives inside a shadow root so host-page styles cannot affect it.
(function () {
  if (window.top !== window) return; // top-level frame only

  const HOST_ID = "opsfix-ask-launcher";
  if (document.getElementById(HOST_ID)) return;

  chrome.storage.sync.get(["baseUrl", "askPos"], function (cfg) {
    const baseUrl = (cfg && cfg.baseUrl) || "";
    // Don't show the button on the OpsFix app itself.
    if (baseUrl) {
      try {
        if (new URL(baseUrl).host === window.location.host) return;
      } catch (e) {
        /* ignore malformed stored url */
      }
    }
    mount(cfg && cfg.askPos);
  });

  function mount(savedPos) {
    const host = document.createElement("div");
    host.id = HOST_ID;
    host.style.cssText = "position:fixed;z-index:2147483647;";
    const shadow = host.attachShadow({ mode: "open" });

    // Place the launcher at a saved spot, or default to the bottom-right.
    function applyPosition(pos) {
      if (pos && typeof pos.left === "number" && typeof pos.top === "number") {
        const w = host.offsetWidth || 180;
        const h = host.offsetHeight || 48;
        const left = Math.max(0, Math.min(pos.left, window.innerWidth - w));
        const top = Math.max(0, Math.min(pos.top, window.innerHeight - h));
        host.style.left = left + "px";
        host.style.top = top + "px";
        host.style.right = "auto";
        host.style.bottom = "auto";
      } else {
        host.style.right = "20px";
        host.style.bottom = "20px";
        host.style.left = "auto";
        host.style.top = "auto";
      }
    }

    const style = document.createElement("style");
    style.textContent = [
      ":host{all:initial;}",
      "*{box-sizing:border-box;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;}",
      ".wrap{position:relative;display:flex;flex-direction:column;align-items:flex-end;}",
      ".btn{display:flex;align-items:center;gap:8px;border:none;cursor:pointer;",
      "background:#4F46E5;color:#fff;font-size:14px;font-weight:600;line-height:1;",
      "padding:12px 16px;border-radius:999px;box-shadow:0 8px 24px rgba(79,70,229,.35);",
      "touch-action:none;user-select:none;",
      "transition:transform .12s ease,box-shadow .12s ease;}",
      ".btn:hover{transform:translateY(-1px);box-shadow:0 10px 28px rgba(79,70,229,.45);}",
      ".btn:active{transform:translateY(0);}",
      ".btn svg{display:block;}",
      ".label{white-space:nowrap;}",
      ".panel{position:absolute;bottom:calc(100% + 12px);right:0;",
      "width:340px;max-width:calc(100vw - 40px);background:#fff;color:#0f172a;",
      "border:1px solid #e2e8f0;border-radius:16px;box-shadow:0 18px 48px rgba(15,23,42,.22);",
      "overflow:hidden;display:none;}",
      ".panel.open{display:block;}",
      ".phead{display:flex;align-items:center;gap:8px;padding:14px 16px;",
      "background:#4F46E5;color:#fff;}",
      ".phead .t{font-size:14px;font-weight:700;}",
      ".phead .x{margin-left:auto;background:transparent;border:none;color:#fff;",
      "cursor:pointer;font-size:18px;line-height:1;padding:2px 4px;border-radius:6px;}",
      ".phead .x:hover{background:rgba(255,255,255,.18);}",
      ".pbody{padding:14px 16px;}",
      "textarea{width:100%;min-height:84px;resize:none;border:1px solid #cbd5e1;",
      "border-radius:10px;padding:10px 12px;font-size:14px;color:#0f172a;}",
      "textarea:focus{outline:none;border-color:#4F46E5;box-shadow:0 0 0 3px rgba(79,70,229,.15);}",
      ".chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;}",
      ".chip{font-size:12px;border:1px solid #e2e8f0;background:#f8fafc;border-radius:999px;",
      "padding:5px 10px;cursor:pointer;color:#334155;}",
      ".chip:hover{border-color:#4F46E5;color:#4F46E5;}",
      ".ask{margin-top:12px;width:100%;display:flex;align-items:center;justify-content:center;gap:8px;",
      "background:#4F46E5;color:#fff;border:none;border-radius:10px;padding:11px 14px;",
      "font-size:14px;font-weight:600;cursor:pointer;}",
      ".ask:hover{opacity:.93;}",
      ".ask:disabled{opacity:.5;cursor:not-allowed;}",
      ".hint{margin-top:8px;font-size:11px;color:#64748b;text-align:center;}",
    ].join("");

    const wrap = document.createElement("div");
    wrap.className = "wrap";

    const panel = document.createElement("div");
    panel.className = "panel";

    const sparkle =
      '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<path d="M12 2l2.39 4.84L19.8 7.6l-3.9 3.8.92 5.36L12 14.9l-4.82 1.86.92-5.36-3.9-3.8 5.41-.76L12 2z" fill="#fff"/>' +
      "</svg>";

    const phead = document.createElement("div");
    phead.className = "phead";
    phead.innerHTML = sparkle + '<span class="t">Ask the Playbook</span>';
    const closeBtn = document.createElement("button");
    closeBtn.className = "x";
    closeBtn.type = "button";
    closeBtn.setAttribute("aria-label", "Close");
    closeBtn.textContent = "\u00d7";
    phead.appendChild(closeBtn);

    const pbody = document.createElement("div");
    pbody.className = "pbody";

    const textarea = document.createElement("textarea");
    textarea.placeholder = "Ask anything about how we do things here...";

    const chipsWrap = document.createElement("div");
    chipsWrap.className = "chips";
    const SUGGESTIONS = [
      "How do I request time off?",
      "What are the 3Cs?",
      "Board time rules for inspections?",
    ];
    SUGGESTIONS.forEach(function (s) {
      const chip = document.createElement("button");
      chip.className = "chip";
      chip.type = "button";
      chip.textContent = s;
      chip.addEventListener("click", function () {
        textarea.value = s;
        send();
      });
      chipsWrap.appendChild(chip);
    });

    const askBtn = document.createElement("button");
    askBtn.className = "ask";
    askBtn.type = "button";
    askBtn.innerHTML = sparkle + "<span>Ask</span>";
    askBtn.addEventListener("click", send);

    const hint = document.createElement("div");
    hint.className = "hint";
    hint.textContent = "Press Enter to ask. Opens your OpsFix answer window.";

    pbody.appendChild(textarea);
    pbody.appendChild(chipsWrap);
    pbody.appendChild(askBtn);
    pbody.appendChild(hint);
    panel.appendChild(phead);
    panel.appendChild(pbody);

    const btn = document.createElement("button");
    btn.className = "btn";
    btn.type = "button";
    btn.title = "Ask the Playbook";
    btn.setAttribute("aria-label", "Ask the Playbook");
    btn.innerHTML = sparkle + '<span class="label">Ask the Playbook</span>';

    function openPanel() {
      panel.classList.add("open");
      setTimeout(function () {
        textarea.focus();
      }, 0);
    }
    function closePanel() {
      panel.classList.remove("open");
    }
    function togglePanel() {
      if (panel.classList.contains("open")) closePanel();
      else openPanel();
    }
    function send() {
      const q = textarea.value.trim();
      if (!q) {
        textarea.focus();
        return;
      }
      chrome.runtime.sendMessage({ type: "OPEN_ASK", question: q });
      textarea.value = "";
      closePanel();
    }

    // Drag-to-move. A small movement threshold separates a drag from a click so
    // that simply tapping the button still opens the panel.
    let dragging = false;
    let moved = false;
    let startX = 0;
    let startY = 0;
    let originLeft = 0;
    let originTop = 0;

    btn.addEventListener("pointerdown", function (e) {
      if (e.button !== 0) return;
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      const rect = host.getBoundingClientRect();
      originLeft = rect.left;
      originTop = rect.top;
      try {
        btn.setPointerCapture(e.pointerId);
      } catch (_) {
        /* ignore */
      }
    });

    btn.addEventListener("pointermove", function (e) {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 5) return;
      moved = true;
      const w = host.offsetWidth;
      const h = host.offsetHeight;
      const left = Math.max(0, Math.min(originLeft + dx, window.innerWidth - w));
      const top = Math.max(0, Math.min(originTop + dy, window.innerHeight - h));
      host.style.left = left + "px";
      host.style.top = top + "px";
      host.style.right = "auto";
      host.style.bottom = "auto";
    });

    btn.addEventListener("pointerup", function (e) {
      if (!dragging) return;
      dragging = false;
      try {
        btn.releasePointerCapture(e.pointerId);
      } catch (_) {
        /* ignore */
      }
      if (moved) {
        const rect = host.getBoundingClientRect();
        chrome.storage.sync.set({
          askPos: { left: rect.left, top: rect.top },
        });
      }
    });

    btn.addEventListener("click", function () {
      // Swallow the click that ends a drag so it doesn't toggle the panel.
      if (moved) {
        moved = false;
        return;
      }
      togglePanel();
    });
    closeBtn.addEventListener("click", closePanel);
    textarea.addEventListener("keydown", function (e) {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        send();
      }
    });

    wrap.appendChild(panel);
    wrap.appendChild(btn);
    shadow.appendChild(style);
    shadow.appendChild(wrap);
    document.documentElement.appendChild(host);

    // Apply the saved/default position now that the host has real dimensions.
    applyPosition(savedPos);

    // Keep the launcher on-screen if the window is resized.
    window.addEventListener("resize", function () {
      const rect = host.getBoundingClientRect();
      applyPosition({ left: rect.left, top: rect.top });
    });
  }
})();
