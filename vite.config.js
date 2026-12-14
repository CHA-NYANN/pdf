import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  build: { target: "es2019", chunkSizeWarningLimit: 3000 },
  plugins: [
    VitePWA({
      registerType: "prompt",
      injectRegister: false,
      includeAssets: ["ikon/*.png"],
      manifest: {
        id: "/",
        name: "LUNPIA - Layanan Unit PDF Integrasi Akurat",
        short_name: "LUNPIA",
        description: "Gabung, pisah, putar, nomor halaman, tanda tangan, password, dan kunci PDF. Semua diproses di perangkat. Balai Besar POM di Semarang.",
        lang: "id",
        start_url: "/",
        scope: "/",
        display: "standalone",
        background_color: "#f5f4fb",
        theme_color: "#f5f4fb",
        categories: ["productivity", "utilities"],
        icons: [
          { src: "/ikon/ikon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
          { src: "/ikon/ikon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
          { src: "/ikon/ikon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
        ],
        // "Buka dengan LUNPIA" untuk berkas PDF setelah aplikasi dipasang di PC (Chrome/Edge)
        file_handlers: [{ action: "/", accept: { "application/pdf": [".pdf"] } }],
        launch_handler: { client_mode: "focus-existing" },
        // "Bagikan -> LUNPIA" dari WhatsApp dan aplikasi lain (Android). Ditangani public/sw-bagikan.js.
        share_target: {
          action: "/bagikan",
          method: "POST",
          enctype: "multipart/form-data",
          params: { files: [{ name: "berkas", accept: ["application/pdf", ".pdf", "image/jpeg", "image/png", "image/webp", ".jpg", ".jpeg", ".png", ".webp"] }] },
        },
      },
      workbox: {
        importScripts: ["sw-bagikan.js"],
        globPatterns: ["**/*.{js,mjs,css,html,png,svg,ico,pfb,ttf}"],
        globIgnores: ["**/unduh/**", "**/pdfjs/cmaps/**"],
        maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        navigateFallback: "/index.html",
        navigateFallbackDenylist: [/^\/unduh\//, /^\/\.well-known\//],
        runtimeCaching: [{ urlPattern: /\/pdfjs\/cmaps\//, handler: "CacheFirst", options: { cacheName: "pdfjs-cmaps", expiration: { maxEntries: 200 } } }],
      },
    }),
  ],
});
