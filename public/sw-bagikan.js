// Menerima berkas yang dibagikan aplikasi lain ke LUNPIA ("Bagikan -> LUNPIA", Web Share Target).
// Dimuat oleh service worker utama lewat importScripts (vite.config.js). Berkas disimpan sementara di perangkat ini saja,
// lalu LUNPIA dibuka dan mengambilnya. Tidak ada yang dikirim ke server.
self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== "POST" || url.pathname !== "/bagikan") return;
  event.respondWith((async () => {
    try {
      const data = await event.request.formData();
      const gudang = await caches.open("lunpia-bagikan");
      for (const kunci of await gudang.keys()) await gudang.delete(kunci);
      let i = 0;
      for (const f of data.getAll("berkas")) {
        if (!f || typeof f.arrayBuffer !== "function") continue;
        await gudang.put("/bagikan-berkas/" + String(i++).padStart(3, "0"), new Response(f, { headers: { "Content-Type": f.type || "application/octet-stream", "X-Nama": encodeURIComponent(f.name || "berkas") } }));
      }
    } catch (e) { /* bila gagal, LUNPIA tetap dibuka */ }
    return Response.redirect("/?bagikan=1", 303);
  })());
});
