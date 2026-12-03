// Construye una vista previa de un solo archivo HTML (sin servidor) con los mismos componentes de la app.
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { viteSingleFile } from "vite-plugin-singlefile";
import path from "node:path";

const r = (p: string) => path.resolve(__dirname, p);

export default defineConfig({
  root: r("."),
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@": r("../src"),
      "next/link": r("shims/next-link.tsx"),
      "next/navigation": r("shims/next-navigation.ts"),
    },
  },
  build: { outDir: r("dist"), emptyOutDir: true },
});
