import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "node:path";

// Only this isolated test server substitutes identity. Production auth is untouched.
export default defineConfig({
  root: import.meta.dirname,
  cacheDir: path.resolve(import.meta.dirname, "../../node_modules/.vite-delivery-review"),
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "../../src"),
      "@clerk/react": path.resolve(import.meta.dirname, "identity.ts"),
    },
    dedupe: ["react", "react-dom"],
  },
  server: { host: "127.0.0.1", port: 4179, strictPort: true },
});