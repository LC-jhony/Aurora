#!/usr/bin/env python3
"""
Aurora — genera los iconos de empaquetado a partir del icono de la app.

Toma resources/icon.png (512x512, generado por scripts/gen_icon.py) y produce
los formatos que electron-builder espera en build/:
  - build/icon.png   (512x512, PNG base)
  - build/icon.ico   (Windows: 16/24/32/48/64/128/256, multiresolución)
  - build/icon.icns  (macOS: Apple Icon Image 'ic09' con representaciones Retina)

Uso:  python3 scripts/gen_build_icons.py
"""
import io
import struct
from pathlib import Path

from PIL import Image

SRC = Path('resources/icon.png')
DEST_PNG = Path('build/icon.png')
DEST_ICO = Path('build/icon.ico')
DEST_ICNS = Path('build/icon.icns')

# Tamaños que electron-builder / Windows esperan en un .ico
ICO_SIZES = [256, 128, 64, 48, 32, 24, 16]

# Tipo icns -> (píxeles lógicos, densidad Retina). El pixel real = logical * density.
ICNS_TYPES = [
    ('icp4', 16, 1),   # 16
    ('icp5', 32, 1),   # 32
    ('ic07', 128, 1),  # 128
    ('ic08', 256, 1),  # 256
    ('ic09', 512, 1),  # 512 (portada)
    ('ic11', 16, 2),   # 32 Retina
    ('ic12', 32, 2),   # 64 Retina
    ('ic13', 128, 2),  # 256 Retina
    ('ic14', 256, 2),  # 512 Retina
    ('ic10', 512, 2),  # 1024 Retina
]


def resize_rgba(img: Image.Image, size: int) -> Image.Image:
    """Redimensiona preservando el alpha, con suavizado Lanczos."""
    if img.size == (size, size):
        return img
    return img.resize((size, size), Image.LANCZOS)


def encode_png(img: Image.Image) -> bytes:
    out = io.BytesIO()
    img.save(out, format='PNG', optimize=True)
    return out.getvalue()


def build_icns(img: Image.Image) -> bytes:
    chunks = b''
    for ictype, logical, density in ICNS_TYPES:
        pixel = logical * density
        png = encode_png(resize_rgba(img, pixel))
        chunks += ictype.encode('ascii') + struct.pack('>I', 8 + len(png)) + png
    return b'icns' + struct.pack('>I', 8 + len(chunks)) + chunks


def main() -> None:
    img = Image.open(SRC).convert('RGBA')
    if img.size != (512, 512):
        print(f'Aviso: {SRC} es {img.size}, se espera 512x512')

    img.save(DEST_PNG)
    print(f'OK  {DEST_PNG}  {img.size}')

    img.save(DEST_ICO, format='ICO', sizes=[(s, s) for s in ICO_SIZES])
    print(f'OK  {DEST_ICO}  tamaños={ICO_SIZES}')

    icns = build_icns(img)
    DEST_ICNS.write_bytes(icns)
    print(f'OK  {DEST_ICNS}  {len(icns)} bytes ({len(ICNS_TYPES)} representaciones)')


if __name__ == '__main__':
    main()
