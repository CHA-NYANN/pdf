# Membuat gambar uji dengan PIL (pembuat independen): JPEG ber-EXIF miring, WEBP, BMP, GIF, dan foto besar untuk uji kompres.
import sys, random, math
from PIL import Image, ImageDraw
folder = sys.argv[1]
random.seed(7)
# 1) JPEG 800x600 (mendatar) dengan EXIF Orientation=6 -> tampil tegak 600x800
im = Image.new("RGB", (800, 600), (200, 40, 40))
d = ImageDraw.Draw(im); d.rectangle([0, 0, 799, 99], fill=(0, 0, 200))  # pita biru di sisi atas piksel
exif = im.getexif(); exif[0x0112] = 6
im.save(f"{folder}/exif6.jpg", exif=exif, quality=92)
# 2) WEBP, BMP, GIF (mendatar 400x300 dan tegak 300x400)
Image.new("RGB", (400, 300), (30, 160, 70)).save(f"{folder}/hijau.webp")
Image.new("RGB", (300, 400), (240, 160, 20)).save(f"{folder}/oranye.bmp")
Image.new("P", (320, 240), 3).save(f"{folder}/abu.gif")
# 3) foto besar bernoda untuk uji kompres: gradien + derau + bentuk
W, H = 3000, 2000
foto = Image.new("RGB", (W, H))
px = foto.load()
for y in range(0, H):
    for x in range(0, W):
        px[x, y] = (int(255 * x / W), int(255 * y / H), int(127 + 127 * math.sin((x + y) / 90.0)))
dd = ImageDraw.Draw(foto)
for _ in range(400):
    x, y = random.randint(0, W), random.randint(0, H); r = random.randint(5, 60)
    dd.ellipse([x - r, y - r, x + r, y + r], fill=(random.randint(0, 255), random.randint(0, 255), random.randint(0, 255)))
# derau halus agar JPEG-nya besar
noise = Image.effect_noise((W, H), 40).convert("RGB")
foto = Image.blend(foto, noise, 0.25)
foto.save(f"{folder}/foto-besar.jpg", quality=95)
# PNG RGBA dengan gradien tembus pandang (menghasilkan SMask di PDF)
ruas = Image.blend(Image.effect_noise((1500, 1000), 60).convert("RGB"), Image.merge("RGB", [Image.linear_gradient("L").resize((1500, 1000))] * 3), 0.5)
alfa = Image.linear_gradient("L").rotate(90).resize((1500, 1000))  # tembus pandang makin pekat ke kanan
rg = ruas.convert("RGBA"); rg.putalpha(alfa)
rg.save(f"{folder}/alfa.png")
print("ok")
