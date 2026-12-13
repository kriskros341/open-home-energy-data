import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The app is a static site on GitHub Pages. On http://localhost the finished files of CAMS have to go
// through this server, because theirs answers only the pages of some domains. The key never goes this way.
const proxy = {
  "/cams-files": {
    target: "https://object-store.os-api.cci2.ecmwf.int",
    changeOrigin: true,
    rewrite: (path: string) => path.replace("/cams-files", ""),
  },
};

export default defineConfig({
  base: "./", // works in any folder of a site
  plugins: [react()],
  server: { proxy, fs: { allow: [".."] } }, // the defaults are read from ../common
  preview: { proxy },
});
