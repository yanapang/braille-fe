/// <reference types="node" />

import { defineConfig, loadEnv } from "vite";
import vue from "@vitejs/plugin-vue";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const translatorProxyTarget = env.VITE_TRANSLATOR_PROXY_TARGET || "http://127.0.0.1:8787";

  return {
    plugins: [vue()],
    server: {
      port: 4173,
      proxy: {
        "/api": {
          target: translatorProxyTarget,
          changeOrigin: true,
        },
      },
    },
  };
});
