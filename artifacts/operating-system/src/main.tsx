import { createRoot } from "react-dom/client";
import { setOrganizationIdGetter } from "@workspace/api-client-react";
import App from "./App";
import "./index.css";
import { removeInjectedFeedback } from "./lib/removeInjectedFeedback";

removeInjectedFeedback();

setOrganizationIdGetter(() => {
  const raw = window.localStorage.getItem("activeOrganizationId");
  if (!raw || !/^[1-9]\d*$/.test(raw)) return null;
  return Number(raw);
});

createRoot(document.getElementById("root")!).render(<App />);
