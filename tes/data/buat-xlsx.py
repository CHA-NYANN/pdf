# Membuat berkas Excel uji dengan openpyxl (pembuat independen) dan memeriksa berkas yang ditulis LUNPIA.
import sys, json, datetime, openpyxl
sys.stdout.reconfigure(encoding="utf-8")
mode, jalur = sys.argv[1], sys.argv[2]
if mode == "buat":
    wb = openpyxl.Workbook()
    ws = wb.active; ws.title = "Sampel Uji"
    ws.append(["No", "Nama Produk", "Tanggal Uji", "Waktu", "Kadar (%)", "Lulus", "Catatan", "Rumus"])
    ws.append([1, "Parasetamol 500 mg", datetime.datetime(2026, 3, 11), datetime.time(8, 30, 15), 99.5, True, "Tanda & <kutip> \"ganda\"", "=A2*2"])
    ws.append([2, "  Spasi di tepi  ", datetime.datetime(2026, 3, 12, 14, 5, 9), None, 0.1 + 0.2, False, "Baris\nbaru", None])
    ws.append([None, None, None, None, None, None, None, None])  # baris kosong dilewati
    ws.append([3, "Unicode: é ñ 中文 😀", None, None, 1234567890123, None, "007", "x"])
    ws.append([4, "0123", None, None, 1e-7, None, None, None])
    ws2 = wb.create_sheet("Kosong")  # lembar kosong dilewati
    ws3 = wb.create_sheet("Tersembunyi"); ws3.append(["a", "b"]); ws3.append([1, 2]); ws3.sheet_state = "hidden"
    ws4 = wb.create_sheet("Kolom Lebih"); ws4.append(["x", "y"]); ws4.append([1, 2, 3])
    wb.save(jalur)
else:
    wb = openpyxl.load_workbook(jalur, data_only=True)
    keluar = {}
    for ws in wb.worksheets:
        keluar[ws.title] = [[("" if c is None else str(c)) for c in r] for r in ws.iter_rows(values_only=True)]
    print(json.dumps(keluar, ensure_ascii=False))
