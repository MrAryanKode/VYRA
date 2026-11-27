import { createRoot } from "react-dom/client";
import "@fontsource/space-grotesk/400.css";
import "@fontsource/space-grotesk/500.css";
import "@fontsource/space-grotesk/600.css";
import "@fontsource/jetbrains-mono/400.css";
import "./styles.css";
import { App } from "./App";

// No StrictMode: the motion coordinator derives its spring profile from the previous layout,
// and StrictMode's double render would make that derivation run twice in development.
createRoot(document.getElementById("root")!).render(<App />);
