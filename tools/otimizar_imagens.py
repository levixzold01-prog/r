#!/usr/bin/env python3
"""Gera as versões otimizadas (WebP) das fotos do site.

Uso:  pip install pillow
      python3 tools/otimizar_imagens.py PASTA_COM_FOTOS

O nome do arquivo define onde a foto aparece. Exemplo:
  PASTA_COM_FOTOS/galeria-corte.jpg  ->  assets/img/galeria-corte-480.webp, -800 e -1200
"""
import sys
from pathlib import Path
from PIL import Image, ImageOps

OUT = Path(__file__).resolve().parent.parent / "assets" / "img"

def main(folder):
    for src in sorted(Path(folder).iterdir()):
        if src.suffix.lower() not in {".jpg", ".jpeg", ".png", ".webp"}:
            continue
        # exif_transpose corrige fotos de celular; salvar sem exif remove dados de GPS
        img = ImageOps.exif_transpose(Image.open(src)).convert("RGB")
        for w in ((800, 1200, 2000) if src.stem == "hero" else (480, 800, 1200)):
            size = (w, round(img.height * w / img.width))
            out = OUT / f"{src.stem}-{w}.webp"
            img.resize(size, Image.LANCZOS).save(out, "WEBP", quality=74, method=6)
            print(f"{out.name}: {out.stat().st_size // 1024} KB")
        if src.stem == "hero":
            ImageOps.fit(img, (1200, 630), Image.LANCZOS).save(OUT / "og.jpg", quality=82, optimize=True)

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(__doc__)
    main(sys.argv[1])
