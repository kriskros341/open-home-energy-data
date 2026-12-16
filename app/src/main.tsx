import "leaflet/dist/leaflet.css";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { takeKeyFromAddress } from "./lib/cams";
import "./styles.css";

takeKeyFromAddress();
// A link opened in a tab that already shows the app changes only the part after #, and the page does not load again.
window.addEventListener("hashchange", () => { if (takeKeyFromAddress()) location.reload(); });

createRoot(document.getElementById("root")!).render(<StrictMode><App /></StrictMode>);
