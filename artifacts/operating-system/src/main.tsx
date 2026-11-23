import { createRoot } from "react-dom/client";
import { setOrganizationIdGetter } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";
import { removeInjectedFeedback } from "./lib/removeInjectedFeedback";
import { getHubPaneLaunchTarget } from "./lib/hubPaneLaunch";

removeInjectedFeedback();

setOrganizationIdGetter(() => {
  try {
    const raw = window.localStorage.getItem("activeOrganizationId");
    if (!raw || !/^[1-9]\d*$/.test(raw)) return null;
    return Number(raw);
  } catch (error) {
    // Some browsers deny storage in a frame. The preference is optional;
    // without it, the API still chooses and validates the active organization.
    if (!(error instanceof DOMException) || error.name !== "SecurityError") throw error;
    return null;
  }
});

const paneTarget = getHubPaneLaunchTarget({
  framed: window.self !== window.top,
  href: window.location.href,
  referrer: document.referrer,
  handoffPath: `${import.meta.env.BASE_URL.replace(/\/$/, "")}/hub-handoff`,
});
if (paneTarget) {
  window.location.replace(paneTarget);
} else {
  createRoot(document.getElementById("root")!).render(<App />);
}
