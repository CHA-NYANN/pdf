const kunciTema = "lunpia.tema";
const warnaTema = { terang: "#f5f4fb", gelap: "#0c0d17" };

function temaTersimpan() {
  try {
    return localStorage.getItem(kunciTema) === "gelap" ? "gelap" : "terang";
  } catch {
    return "terang";
  }
}

export function pasangTema(wadah) {
  const pilihan = wadah.querySelectorAll("[data-tema-pilih]");
  const warna = document.querySelector('meta[name="theme-color"]');

  function terapkan(tema) {
    document.documentElement.dataset.tema = tema;
    warna?.setAttribute("content", warnaTema[tema]);
    for (const tombol of pilihan) {
      tombol.setAttribute("aria-pressed", String(tombol.dataset.temaPilih === tema));
    }
  }

  terapkan(temaTersimpan());
  for (const tombol of pilihan) {
    tombol.addEventListener("click", () => {
      const tema = tombol.dataset.temaPilih;
      terapkan(tema);
      try {
        localStorage.setItem(kunciTema, tema);
      } catch {
        // Tema tetap berlaku selama halaman ini terbuka.
      }
    });
  }
}

