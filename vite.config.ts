import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

// Strict CSP only for production builds (the dev server needs inline HMR scripts).
const csp: Plugin = {
  name: "vyra-csp",
  apply: "build",
  transformIndexHtml(html) {
    const policy =
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
      "img-src 'self' data:; font-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'";
    return html.replace("<head>", `<head>\n    <meta http-equiv="Content-Security-Policy" content="${policy}" />`);
  }
};

export default defineConfig({
  base: "./",
  plugins: [react(), csp],
  server: { host: "127.0.0.1", port: 5173, strictPort: true },
  build: { outDir: "dist", emptyOutDir: true, target: "chrome130" }
});
