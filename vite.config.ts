import path from "node:path";
import { fileURLToPath } from "node:url";
import { reactRouter } from "@react-router/dev/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import tsconfigPaths from "vite-tsconfig-paths";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    reactRouter(),
    tsconfigPaths(),
  ],
  resolve: {
    // Single React instance (avoids "Invalid hook call" / Headless UI + useRef errors with pnpm)
    dedupe: ["react", "react-dom", "react/jsx-runtime"],
    alias: {
      "react-router-dom": path.resolve(__dirname, "node_modules/react-router"),
      "@remix-run/router": path.resolve(__dirname, "node_modules/react-router"),
    },
  },
  ssr: {
    // Bundle Headless UI with app React instead of a nested copy
    noExternal: ["@headlessui/react"],
  },
});
