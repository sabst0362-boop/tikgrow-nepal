import { resolve } from "node:path";
import { defineConfig } from "vite";

export default defineConfig({
  build: {
    outDir: "dist",
    rolldownOptions: {
      input: { home: resolve(import.meta.dirname, "index.html") },
    },
  },
});
