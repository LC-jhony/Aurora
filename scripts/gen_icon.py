#!/usr/bin/env python3
"""
Aurora — icon.png 512x512
Waveform simétrico, grande, perfectamente centrado.
Gradiente horizontal izq→der: índigo → violeta → lavanda.
"""

import math, struct, zlib

SIZE = 512
HALF = SIZE // 2

# ── PNG ────────────────────────────────────────────────────────────────────────

def pack_chunk(tag, data):
    crc = zlib.crc32(tag + data) & 0xFFFFFFFF
    return struct.pack('>I', len(data)) + tag + data + struct.pack('>I', crc)

def encode_png(buf):
    sig  = b'\x89PNG\r\n\x1a\n'
    ihdr = pack_chunk(b'IHDR', struct.pack('>IIBBBBB', SIZE, SIZE, 8, 6, 0, 0, 0))
    raw  = bytearray()
    for row in buf:
        raw.append(0)
        for r, g, b, a in row:
            raw += bytes([
                max(0, min(255, int(r * 255 + .5))),
                max(0, min(255, int(g * 255 + .5))),
                max(0, min(255, int(b * 255 + .5))),
                max(0, min(255, int(a * 255 + .5))),
            ])
    idat = pack_chunk(b'IDAT', zlib.compress(bytes(raw), 9))
    iend = pack_chunk(b'IEND', b'')
    return sig + ihdr + idat + iend

def over(dst, sr, sg, sb, sa):
    dr, dg, db, da = dst
    ao = sa + da * (1 - sa)
    if ao < 1e-9:
        return (0.0, 0.0, 0.0, 0.0)
    k = da * (1 - sa)
    return ((sr*sa + dr*k)/ao, (sg*sa + dg*k)/ao, (sb*sa + db*k)/ao, ao)

canvas = [[(0.0, 0.0, 0.0, 0.0)] * SIZE for _ in range(SIZE)]

def put(x, y, r, g, b, a):
    if 0 <= x < SIZE and 0 <= y < SIZE and a > 1e-4:
        canvas[y][x] = over(canvas[y][x], r, g, b, min(1.0, a))

def lerp(a, b, t): return a + (b - a) * t
def clamp01(v): return max(0.0, min(1.0, v))
def aa(d, fw=1.5): return clamp01((-d + fw * 0.5) / fw)

def sdf_rrect(x, y, cx, cy, hw, hh, r):
    qx = abs(x - cx) - hw
    qy = abs(y - cy) - hh
    return math.hypot(max(qx, 0), max(qy, 0)) + min(max(qx, qy), 0) - r

def sdf_ring(x, y, cx, cy, r_mid, r_half):
    return abs(math.hypot(x - cx, y - cy) - r_mid) - r_half

def sdf_circle(x, y, cx, cy, r):
    return math.hypot(x - cx, y - cy) - r

# ── paleta ─────────────────────────────────────────────────────────────────────
BG   = (16/255, 16/255, 26/255)
RING = (0.50, 0.38, 0.96)

# Gradiente: extremos oscuros (índigo), centro brillante (lavanda clara)
def bar_col(t):
    d = abs(t - 0.5) * 2   # 0=centro, 1=extremos
    r = lerp(0.65, 0.38, d)
    g = lerp(0.52, 0.25, d)
    b = lerp(1.00, 0.88, d)
    return (r, g, b)

# ── CAPA 1: fondo ──────────────────────────────────────────────────────────────
CORNER = 108
HW     = HALF - CORNER

for y in range(SIZE):
    for x in range(SIZE):
        d = sdf_rrect(x, y, HALF, HALF, HW, HW, CORNER)
        a = aa(d, 1.8)
        if a > 0:
            put(x, y, BG[0], BG[1], BG[2], a)

# ── CAPA 2: anillo ─────────────────────────────────────────────────────────────
for y in range(SIZE):
    for x in range(SIZE):
        if canvas[y][x][3] < 0.01:
            continue
        d = sdf_ring(x, y, HALF, HALF, 181.0, 6.0)
        a = aa(d, 1.4)
        if a > 0:
            put(x, y, RING[0], RING[1], RING[2], a)

# ── CAPA 3: waveform ───────────────────────────────────────────────────────────
# 9 cápsulas simétricas centradas exactamente en HALF,HALF
# Forma: media onda senoidal → amplitudes distintas, simétricas
N      = 11
BAR_W  = 18
GAP    = 7
TOTAL  = N * BAR_W + (N - 1) * GAP
X0     = HALF - TOTAL // 2
CY     = HALF - 22
MAX_AMP = 112
MIN_AMP = 28

for i in range(N):
    t_wave = i / (N - 1)                           # 0…1
    amp    = MIN_AMP + (MAX_AMP - MIN_AMP) * math.sin(t_wave * math.pi)
    bcx    = X0 + i * (BAR_W + GAP) + BAR_W // 2
    col    = bar_col(t_wave)
    hw_b   = BAR_W / 2
    hh_b   = amp
    r      = min(hw_b, hh_b)   # cápsula perfecta (siempre r = hw_b = 10)

    px0 = int(bcx - hw_b - 2)
    px1 = int(bcx + hw_b + 3)
    py0 = int(CY  - hh_b - 2)
    py1 = int(CY  + hh_b + 3)

    for y in range(max(0, py0), min(SIZE, py1)):
        for x in range(max(0, px0), min(SIZE, px1)):
            d = sdf_rrect(x, y, bcx, CY, hw_b - r, hh_b - r, r)
            a = aa(d, 1.2)
            if a > 0:
                put(x, y, col[0], col[1], col[2], a)

# ── CAPA 4: punto central blanco ───────────────────────────────────────────────
for y in range(HALF - 42, HALF + 43):
    for x in range(HALF - 42, HALF + 43):
        d_h = sdf_circle(x, y, HALF, HALF - 22, 26.0)
        if d_h < 0:
            t = clamp01(-d_h / 26.0)
            put(x, y, 0.75, 0.68, 1.0, 0.18 * t * t)
        d_d = sdf_circle(x, y, HALF, HALF - 22, 12.0)
        a   = aa(d_d, 1.4)
        if a > 0:
            put(x, y, 1.0, 1.0, 1.0, a)

# ── exporta ────────────────────────────────────────────────────────────────────
out = encode_png(canvas)
with open('resources/icon.png', 'wb') as f:
    f.write(out)

# Verificar centrado
print(f"icon.png  {len(out) // 1024} KB")
print(f"TOTAL barras={TOTAL}, X0={X0}, X1={X0+TOTAL}, centro_x={(X0*2+TOTAL)//2}")
print(f"Barra central bcx={X0 + (N//2)*(BAR_W+GAP) + BAR_W//2}, CY={CY}")
