#!/usr/bin/env python3
"""prototype/assets の PNG から、ゲームが読む軽い WebP を作る (PNG は元絵として残す)。
使い方: python3 tools/build_webp.py          … 新しい/更新された PNG だけ変換
        python3 tools/build_webp.py --all    … 全部作り直す
絵を足した・差し替えたら実行し、prototype/game.js の SPRITE_VER を更新する。"""
import sys, pathlib
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'prototype' / 'assets'
OUT = ROOT / 'webp'
SKIP = ('app_icon_', 'favicon', 'apple_touch')   # OS が PNG で読む
def cap(rel):                                    # 表示の大きさに対して大きすぎる物だけ縮める (他は寸法を変えない)
    n = rel.name
    if n.startswith('icon_') and rel.parent.name != 'icons': return 128   # 右列のボタン (約30px) に 1024px を使っていた
    if n.startswith('particle_'): return 256
    return None
def conv(src):
    rel = src.relative_to(ROOT)
    dst = OUT / rel.with_suffix('.webp')
    if '--all' not in sys.argv and dst.exists() and dst.stat().st_mtime >= src.stat().st_mtime: return 0, 0
    dst.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(src); im = im.convert('RGBA' if 'A' in im.getbands() or 'transparency' in im.info else 'RGB')
    c = cap(rel)
    if c and max(im.size) > c: im.thumbnail((c, c), Image.LANCZOS)
    im.save(dst, 'WEBP', quality=86, alpha_quality=92, method=6)
    return src.stat().st_size, dst.stat().st_size
srcs = [p for p in ROOT.glob('*.png') if not p.name.startswith(SKIP)] + list((ROOT / 'parts').glob('*.png')) + list((ROOT / 'stacks').glob('*.png'))
with ThreadPoolExecutor(4) as ex: r = list(ex.map(conv, srcs))
print(len([x for x in r if x[0]]), 'files', round(sum(x[0] for x in r)/1e6, 1), 'MB ->', round(sum(x[1] for x in r)/1e6, 1), 'MB')
