const input = document.getElementById("baseUrl");
const saveBtn = document.getElementById("save");
const saved = document.getElementById("saved");

chrome.storage.sync.get(["baseUrl"], function (cfg) {
  if (cfg && cfg.baseUrl) {
    input.value = cfg.baseUrl;
  }
});

function normalize(value) {
  let v = value.trim();
  if (!v) return "";
  if (!/^https?:\/\//i.test(v)) {
    v = "https://" + v;
  }
  return v.replace(/\/+$/, "");
}

saveBtn.addEventListener("click", function () {
  const baseUrl = normalize(input.value);
  if (!baseUrl) {
    input.focus();
    return;
  }
  input.value = baseUrl;
  chrome.storage.sync.set({ baseUrl: baseUrl }, function () {
    saved.classList.add("show");
    setTimeout(function () {
      saved.classList.remove("show");
    }, 2500);
  });
});
