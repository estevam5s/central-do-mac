from PIL import Image, ImageDraw
import math

S = 1024
SS = 4                      # supersampling
W = S * SS
img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# ---- corpo: quadrado arredondado estilo macOS, com gradiente vertical ----
pad = int(W * 0.098)
r = int(W * 0.225)
box = (pad, pad, W - pad, W - pad)

grad = Image.new("RGBA", (1, W), (0, 0, 0, 255))
topo = (34, 38, 45)
base = (13, 14, 17)
for y in range(W):
    t = y / (W - 1)
    t = t ** 0.85
    grad.putpixel((0, y), tuple(int(topo[i] + (base[i] - topo[i]) * t) for i in range(3)) + (255,))
grad = grad.resize((W, W))

mask = Image.new("L", (W, W), 0)
ImageDraw.Draw(mask).rounded_rectangle(box, radius=r, fill=255)
img.paste(grad, (0, 0), mask)

# ---- brilho superior: gradiente que some, sem emenda ----
alfa = Image.new("L", (1, W), 0)
alcance = int(W * 0.52)
for y in range(alcance):
    t = y / alcance
    alfa.putpixel((0, y), int(20 * (1 - t) ** 2.2))
alfa = alfa.resize((W, W))
from PIL import ImageChops
luz = Image.new("RGBA", (W, W), (255, 255, 255, 255))
luz.putalpha(ImageChops.multiply(alfa, mask))
img.alpha_composite(luz)

# ---- borda interna clara ----
d.rounded_rectangle(box, radius=r, outline=(255, 255, 255, 26), width=int(W * 0.0035))

# ---- anel medidor: trilho + arco cobre em 77% ----
cx = cy = W // 2
raio = int(W * 0.255)
esp = int(W * 0.072)
cx_box = (cx - raio, cy - raio, cx + raio, cy + raio)

d.arc(cx_box, 0, 360, fill=(48, 54, 62, 255), width=esp)

inicio = 135
varredura = 270 * 0.77
COBRE = (224, 138, 76)
CLARO = (243, 176, 122)
passos = 220
for i in range(passos):
    a0 = inicio + varredura * (i / passos)
    a1 = inicio + varredura * ((i + 1.6) / passos)
    t = i / passos
    cor = tuple(int(COBRE[k] + (CLARO[k] - COBRE[k]) * t) for k in range(3))
    d.arc(cx_box, a0, a1, fill=cor + (255,), width=esp)

# pontas arredondadas do arco
for ang, cor in ((inicio, COBRE), (inicio + varredura, CLARO)):
    rad = math.radians(ang)
    px = cx + raio * math.cos(rad)
    py = cy + raio * math.sin(rad)
    d.ellipse((px - esp/2, py - esp/2, px + esp/2, py + esp/2), fill=cor + (255,))

# ---- nucleo: tres barras (as fatias de disco) ----
bw = int(W * 0.150)
bh = int(W * 0.030)
gap = int(W * 0.046)
larguras = [1.0, 0.66, 0.40]
y0 = cy - (bh * 3 + gap * 2) // 2
for i, f in enumerate(larguras):
    x0 = cx - bw // 2
    y = y0 + i * (bh + gap)
    alfa = 255 if i == 0 else 170 if i == 1 else 110
    d.rounded_rectangle((x0, y, x0 + int(bw * f), y + bh), radius=bh // 2,
                        fill=(233, 234, 237, alfa))

img = img.resize((S, S), Image.LANCZOS)
img.save("build/icone-1024.png")
print("icone-1024.png gerado")
