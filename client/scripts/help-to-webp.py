"""Converte os prints de public/help/*.png (gerados por capture-help.mjs) para .webp leves."""
from pathlib import Path
from PIL import Image

folder = Path(__file__).resolve().parent.parent / 'public' / 'help'
total = 0
for png in sorted(folder.glob('*.png')):
    im = Image.open(png).convert('RGB')
    if im.width > 1000:
        im = im.resize((1000, round(im.height * 1000 / im.width)), Image.LANCZOS)
    out = png.with_suffix('.webp')
    im.save(out, 'WEBP', quality=78, method=6)
    total += out.stat().st_size
    png.unlink()
print(f'{len(list(folder.glob("*.webp")))} prints, {total // 1024} KB')
